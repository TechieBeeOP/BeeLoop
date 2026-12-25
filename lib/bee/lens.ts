'use client'

// Liquid lens: bends the artwork like light through a thick glass drop.
// Pure canvas maths, so it works in any WebView (no SVG filters needed).
const cache = new Map<string, string>()

export async function lensDataUrl(src: string, alpha = 1, size = 256): Promise<string | undefined> {
  const key = `${src.slice(0, 80)}|${src.length}|${alpha}|${size}`
  const hit = cache.get(key)
  if (hit) return hit
  try {
    const img = new Image()
    img.src = src
    await img.decode()

    // square centre crop of the artwork
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2
    const srcCanvas = document.createElement('canvas')
    srcCanvas.width = srcCanvas.height = size
    const sctx = srcCanvas.getContext('2d', { willReadFrequently: true })
    if (!sctx) return undefined
    sctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    const srcData = sctx.getImageData(0, 0, size, size).data

    const out = document.createElement('canvas')
    out.width = out.height = size
    const octx = out.getContext('2d')
    if (!octx) return undefined
    const dst = octx.createImageData(size, size)
    const d = dst.data

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = ((x + 0.5) / size) * 2 - 1
        const ny = ((y + 0.5) / size) * 2 - 1
        const r = Math.sqrt(nx * nx + ny * ny)
        const o = (y * size + x) * 4
        if (r >= 1) {
          d[o + 3] = 0
          continue
        }
        // refraction: centre is magnified, edge is pulled and bent
        const rs = r * (0.62 + 0.38 * r * r)
        const ux = r > 0 ? nx / r : 0
        const uy = r > 0 ? ny / r : 0
        const px = Math.min(size - 1, Math.max(0, Math.round(((ux * rs + 1) / 2) * size)))
        const py = Math.min(size - 1, Math.max(0, Math.round(((uy * rs + 1) / 2) * size)))
        const s = (py * size + px) * 4
        // soft anti-aliased edge
        const edge = Math.min(1, (1 - r) * (size / 2))
        // thick glass: a bright fresnel rim near the edge, slightly darker core
        const rim = r > 0.86 ? (r - 0.86) / 0.14 : 0
        const lift = rim * 70
        d[o] = Math.min(255, srcData[s] + lift)
        d[o + 1] = Math.min(255, srcData[s + 1] + lift)
        d[o + 2] = Math.min(255, srcData[s + 2] + lift)
        d[o + 3] = Math.round(255 * edge * alpha)
      }
    }
    octx.putImageData(dst, 0, 0)
    const url = out.toDataURL('image/png')
    cache.set(key, url)
    return url
  } catch {
    return undefined
  }
}
