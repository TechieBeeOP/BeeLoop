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
