export const sections = [
  { name: 'Dashboard', links: [['diet-dashboard', 'Overview']] },
  {
    name: 'Nutrition',
    links: [
      ['diet', 'Diet'],
      ['recipes', 'Recipes'],
      ['search', 'Fridge Search'],
      ['shopping-cart', 'Shopping Cart'],
      ['ingredients', 'Ingredients'],
    ],
  },
  {
    name: 'Fitness',
    links: [
      ['workouts', 'Workouts'],
      ['plans', 'Plans'],
      ['exercises', 'Exercises'],
      ['history', 'History'],
    ],
  },
  {
    name: 'Health',
    links: [
      ['health', 'Check-in'],
      ['goals', 'Goals'],
    ],
  },
  { name: 'Statistics', links: [['progress', 'Progress']] },
]
export const currentSection = (pathname: string) =>
  sections.findIndex((group) => group.links.some(([route]) => pathname.split('/')[2] === route))
