// Lock-screen / Dynamic Island / notification artwork must be a data: URL.
// blob: URLs and in-app paths are not loadable by the OS media session.
const cache = new Map<string, string>()

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export async function artworkDataUrl(id: string, src?: string): Promise<string | undefined> {
  if (!src) return undefined
  const hit = cache.get(id)
  if (hit) return hit
  try {
    const blob = await (await fetch(src)).blob()
    const url = await blobToDataUrl(blob)
    cache.set(id, url)
    return url
  } catch {
    return undefined
  }
}

// Notification / Dynamic Island artwork: a 512px JPEG, base64 only (no data: prefix).
const notifCache = new Map<string, string>()
export async function notificationArtwork(id: string, src?: string): Promise<string | undefined> {
  const hit = notifCache.get(id)
  if (hit) return hit
  const data = await artworkDataUrl(id, src)
  if (!data || typeof document === 'undefined') return undefined
  try {
    const img = new Image()
    img.src = data
    await img.decode()
    const size = 512
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    const b64 = canvas.toDataURL('image/jpeg', 0.86).split(',')[1]
    if (b64) notifCache.set(id, b64)
    return b64
  } catch {
    return undefined
  }
}
