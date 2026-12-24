// Pulls 3 vivid colours out of an artwork so the BeeOP player can match it.
const FALLBACK = ['rgb(79,140,255)', 'rgb(255,210,63)', 'rgb(160,190,255)']
const cache = new Map<string, string[]>()

function dist(a: number[], b: number[]) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
}

export async function paletteFor(src: string): Promise<string[]> {
  const hit = cache.get(src)
  if (hit) return hit
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const size = 40
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return FALLBACK
    ctx.drawImage(img, 0, 0, size, size)
    const px = ctx.getImageData(0, 0, size, size).data
    const buckets = new Map<number, { rgb: number[]; n: number }>()
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue
      const r = px[i], g = px[i + 1], b = px[i + 2]
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      const sat = max === 0 ? 0 : (max - min) / max
      const lum = (r + g + b) / 3
      if (lum < 25 || lum > 245) continue // skip near-black and near-white
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
      const cur = buckets.get(key)
      if (cur) cur.n += 1 + sat
      else buckets.set(key, { rgb: [r, g, b], n: 1 + sat })
    }
    const ranked = [...buckets.values()].sort((a, b) => b.n - a.n)
    const picked: number[][] = []
    for (const c of ranked) {
      if (picked.every((p) => dist(p, c.rgb) > 90)) picked.push(c.rgb)
      if (picked.length === 3) break
    }
    const out = [...picked.map(([r, g, b]) => `rgb(${r},${g},${b})`), ...FALLBACK].slice(0, 3)
    cache.set(src, out)
    return out
  } catch {
    return FALLBACK
  }
}
