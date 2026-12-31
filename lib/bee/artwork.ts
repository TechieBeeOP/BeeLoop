// Lock-screen / Dynamic Island / notification artwork must be a data: URL.
// blob: URLs and in-app paths are not loadable by the OS media session.
// Bounded LRU maps keep memory usage low on budget devices.
const MAX_ARTWORK_CACHE = 30
const MAX_NOTIF_CACHE = 24
const cache = new Map<string, string>()
const notifCache = new Map<string, string>()

function lruGet(map: Map<string, string>, key: string): string | undefined {
  const val = map.get(key)
  if (val === undefined) return undefined
  map.delete(key)
  map.set(key, val)
  return val
}

function lruSet(map: Map<string, string>, key: string, value: string, max: number) {
  if (map.has(key)) map.delete(key)
  map.set(key, value)
  if (map.size > max) {
    const oldest = map.keys().next().value
    if (oldest !== undefined) map.delete(oldest)
  }
}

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
  const hit = lruGet(cache, id)
  if (hit) return hit
  try {
    const blob = await (await fetch(src)).blob()
    const url = await blobToDataUrl(blob)
    lruSet(cache, id, url, MAX_ARTWORK_CACHE)
    return url
  } catch {
    return undefined
  }
}

// Notification / Dynamic Island artwork: a 512px JPEG, base64 only (no data: prefix).
export async function notificationArtwork(id: string, src?: string): Promise<string | undefined> {
  const hit = lruGet(notifCache, id)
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
    if (b64) lruSet(notifCache, id, b64, MAX_NOTIF_CACHE)
    return b64
  } catch {
    return undefined
  }
}
