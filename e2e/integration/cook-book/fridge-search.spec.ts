import { randomUUID } from 'node:crypto'
import { test, expect, loginViaApi, BACKEND_URL, apiRequest } from '../fixtures'

type CreatedRecipe = { id: string; name: string }

test.describe('Cook Book — fridge search integration', () => {
  test('ranks matches correctly and applies recipe filters in the UI and API', async ({ page }) => {
    const token = await loginViaApi(page)
    const suffix = randomUUID()
    // Keep ingredient names unrelated so fuzzy normalization cannot treat the
    // shared test prefix as a match for every ingredient.
    const commonIngredient = `olive-${suffix}`
    const secondIngredient = `pear-${randomUUID()}`
    const missingIngredient = `kiwi-${randomUUID()}`
    const createdRecipes: CreatedRecipe[] = []

    const createRecipe = async (name: string, fields: Record<string, unknown>, ingredients: string[], rating: number) => {
      const createResponse = await apiRequest(page.request, 'POST', '/api/cook-book/recipes', token, {
        name, ...fields,
      })
      expect(createResponse.ok(), await createResponse.text()).toBeTruthy()
      const recipe = await createResponse.json() as CreatedRecipe
      createdRecipes.push(recipe)

      for (const ingredientName of ingredients) {
        const ingredientResponse = await apiRequest(
          page.request,
          'POST',
          `/api/cook-book/recipes/${recipe.id}/ingredients`,
          token,
          { ingredientName, quantity: 1, unit: 'PIECE', originalText: ingredientName },
        )
        expect(ingredientResponse.ok(), await ingredientResponse.text()).toBeTruthy()
      }

      const ratingResponse = await apiRequest(
        page.request,
        'POST',
        `/api/cook-book/recipes/${recipe.id}/rate?rating=${rating}`,
        token,
      )
      expect(ratingResponse.ok(), await ratingResponse.text()).toBeTruthy()
      return recipe
    }

    try {
      const manyMatches = await createRecipe(`E2E many ${suffix}`, {
        prepTime: 45, cookTime: 35, totalCalories: 700, requiredEquipment: 'Oven',
      }, [commonIngredient, secondIngredient], 2)
      const perfectHighlyRated = await createRecipe(`E2E perfect high ${suffix}`, {
        prepTime: 5, cookTime: 10, totalCalories: 250, requiredEquipment: 'Oven',
      }, [commonIngredient], 5)
      const perfectLowerRated = await createRecipe(`E2E perfect low ${suffix}`, {
        prepTime: 10, cookTime: 10, totalCalories: 300, requiredEquipment: 'Blender',
      }, [commonIngredient], 3)
      const partialMatch = await createRecipe(`E2E partial ${suffix}`, {
        prepTime: 20, cookTime: 10, totalCalories: 450, requiredEquipment: 'Oven',
      }, [commonIngredient, missingIngredient], 4)

      const searchResponse = await apiRequest(page.request, 'POST', '/api/cook-book/search', token, {
        ingredients: [commonIngredient, secondIngredient], minCoverage: 0,
      })
      expect(searchResponse.ok(), await searchResponse.text()).toBeTruthy()
      const ranked = await searchResponse.json() as Array<{ id: string }>
      expect(ranked.slice(0, 4).map(recipe => recipe.id)).toEqual([
        manyMatches.id,
        perfectHighlyRated.id,
        perfectLowerRated.id,
        partialMatch.id,
      ])

      const filteredResponse = await apiRequest(page.request, 'POST', '/api/cook-book/search', token, {
        ingredients: [commonIngredient, secondIngredient],
        minCoverage: 0,
        maxPrepTime: 30,
        maxCookTime: 20,
        maxCalories: 500,
        requiredEquipment: 'oven',
        minRating: 4,
      })
      expect(filteredResponse.ok(), await filteredResponse.text()).toBeTruthy()
      const filtered = await filteredResponse.json() as Array<{ id: string }>
      expect(filtered.map(recipe => recipe.id)).toEqual([perfectHighlyRated.id, partialMatch.id])

      await page.goto('/cook-book/search')
      await page.getByPlaceholder('Type ingredient name and press Enter').fill(commonIngredient)
      await page.getByRole('button', { name: 'Add' }).click()
      await page.getByLabel('Max prep time (min)').fill('30')
      await page.getByLabel('Max cook time (min)').fill('20')
      await page.getByLabel('Max calories').fill('500')
      await page.getByLabel('Required equipment').fill('oven')
      await page.getByLabel('Minimum rating').fill('4')
      await page.getByRole('button', { name: 'Search Recipes' }).click()

      await expect(page.getByText(`E2E perfect high ${suffix}`)).toBeVisible()
      await expect(page.getByText(`E2E partial ${suffix}`)).toBeVisible()
      await expect(page.getByText(`E2E many ${suffix}`)).toHaveCount(0)
      await expect(page.getByText(`E2E perfect low ${suffix}`)).toHaveCount(0)
    } finally {
      for (const recipe of createdRecipes) {
        await apiRequest(page.request, 'DELETE', `/api/cook-book/recipes/${recipe.id}`, token).catch(() => undefined)
      }
    }
  })
})
