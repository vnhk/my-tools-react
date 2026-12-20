export interface ArtworkPalette {
  accent: string
  deep: string
  glow: string
}

export function extractArtworkPalette(imageUrl: string): Promise<ArtworkPalette | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) {
          resolve(null)
          return
        }

        canvas.width = 32
        canvas.height = 32
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        const colors: Array<{ r: number; g: number; b: number; score: number }> = []

        for (let i = 0; i < pixels.length; i += 16) {
          const r = pixels[i]
          const g = pixels[i + 1]
          const b = pixels[i + 2]
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const lightness = (max + min) / 510
          const saturation = max === 0 ? 0 : (max - min) / max
          if (lightness < 0.12 || lightness > 0.88 || saturation < 0.2) continue
          colors.push({ r, g, b, score: saturation * (1 - Math.abs(lightness - 0.55)) })
        }

        if (colors.length === 0) {
          resolve(null)
          return
        }

        colors.sort((a, b) => b.score - a.score)
        const sample = colors.slice(0, Math.max(1, Math.ceil(colors.length * 0.12)))
        const average = sample.reduce((total, color) => ({
          r: total.r + color.r / sample.length,
          g: total.g + color.g / sample.length,
          b: total.b + color.b / sample.length,
        }), { r: 0, g: 0, b: 0 })
        const hue = rgbToHue(average.r, average.g, average.b)

        resolve({
          accent: `hsl(${hue} 76% 62%)`,
          deep: `hsl(${hue} 46% 8%)`,
          glow: `hsl(${hue} 58% 20%)`,
        })
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = imageUrl
  })
}

function rgbToHue(r: number, g: number, b: number): number {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  if (delta === 0) return 270

  let hue: number
  if (max === red) hue = ((green - blue) / delta) % 6
  else if (max === green) hue = (blue - red) / delta + 2
  else hue = (red - green) / delta + 4
  return Math.round((hue * 60 + 360) % 360)
}
