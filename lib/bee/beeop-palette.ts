'use client'

/** Artwork palette used only by BeeOP Liquid Glass surfaces and progress bars. */
const NEUTRAL = ['rgb(150,150,150)', 'rgb(184,184,184)', 'rgb(126,126,126)']
const cache = new Map<string, string[]>()

function distance(a: number[], b: number[]) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
}

function rgbString([r, g, b]: number[]) {
  return `rgb(${r},${g},${b})`
}

function mix(a: number[], b: number[], ratio: number) {
  return a.map((value, index) => Math.round(value * (1 - ratio) + b[index] * ratio))
}

function parseRgb(value: string): number[] {
  const match = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  return match ? match.slice(1, 4).map(Number) : [150, 150, 150]
}

export async function paletteFor(src: string): Promise<string[]> {
  const hit = cache.get(src)
  if (hit) return hit

  try {
    const image = new Image()
    image.src = src
    await image.decode()

    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return NEUTRAL

    context.drawImage(image, 0, 0, 48, 48)
    const pixels = context.getImageData(0, 0, 48, 48).data
    const buckets = new Map<number, { rgb: number[]; score: number }>()

    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < 128) continue
      const rgb = [pixels[index], pixels[index + 1], pixels[index + 2]]
      const max = Math.max(...rgb)
      const min = Math.min(...rgb)
      const saturation = max === 0 ? 0 : (max - min) / max
      const luminance = (rgb[0] + rgb[1] + rgb[2]) / 3
      if (luminance < 18 || luminance > 248) continue

      const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4)
      const current = buckets.get(key)
      if (current) current.score += 1 + saturation * 1.8
      else buckets.set(key, { rgb, score: 1 + saturation * 1.8 })
    }

    const ranked = [...buckets.values()].sort((a, b) => b.score - a.score)
    const picked: number[][] = []
    for (const item of ranked) {
      if (picked.every((color) => distance(color, item.rgb) > 72)) picked.push(item.rgb)
      if (picked.length === 3) break
    }

    let result: string[]
    if (picked.length >= 3) result = picked.slice(0, 3).map(rgbString)
    else if (picked.length === 2) result = [picked[0], mix(picked[0], picked[1], 0.5), picked[1]].map(rgbString)
    else if (picked.length === 1) result = [picked[0], picked[0], picked[0]].map(rgbString)
    else result = [...NEUTRAL]

    cache.set(src, result)
    return result
  } catch {
    return [...NEUTRAL]
  }
}

/** Lift artwork colours into a luminous bar while keeping their original hue. */
export function vividArtworkColor(input: string, fallback: string): string {
  const toHsl = (rgb: number[]) => {
    const [r8, g8, b8] = rgb
    const r = r8 / 255, g = g8 / 255, b = b8 / 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    const delta = max - min
    const l = (max + min) / 2
    let h = 0
    let s = max === 0 ? 0 : delta / max
    if (delta > 0) {
      if (max === r) h = ((g - b) / delta) % 6
      else if (max === g) h = (b - r) / delta + 2
      else h = (r - g) / delta + 4
      h = (h * 60 + 360) % 360
    }
    return { h, s, l, chroma: delta }
  }

  const source = toHsl(parseRgb(input))
  const backup = toHsl(parseRgb(fallback))
  const hasHue = source.chroma > 0.045 || backup.chroma > 0.045
  const hue = source.chroma > 0.045 ? source.h : backup.chroma > 0.045 ? backup.h : 0
  const saturation = hasHue ? Math.max(0.74, Math.min(0.96, source.s * 1.55 + 0.16)) : 0.055
  // Raise dark cover colours into a luminous liquid fill while retaining hue.
  // Monochrome artwork remains neutral silver rather than receiving a fake accent.
  const lightness = Math.max(0.62, Math.min(0.74, source.l * 0.20 + 0.62))

  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = lightness - chroma / 2
  let r = 0, g = 0, b = 0
  if (hue < 60) [r, g, b] = [chroma, x, 0]
  else if (hue < 120) [r, g, b] = [x, chroma, 0]
  else if (hue < 180) [r, g, b] = [0, chroma, x]
  else if (hue < 240) [r, g, b] = [0, x, chroma]
  else if (hue < 300) [r, g, b] = [x, 0, chroma]
  else [r, g, b] = [chroma, 0, x]

  const channel = (value: number) => Math.round((value + m) * 255)
  return `rgb(${channel(r)},${channel(g)},${channel(b)})`
}
