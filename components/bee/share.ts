import type { Song } from '@/lib/bee/types'

export async function shareSong(song: Song, toast: (t: string) => void) {
  const text = `I'm listening to "${song.title}" by ${song.artist} on BeeMusic 🐝`
  const url = typeof window !== 'undefined' ? window.location.origin : ''
  if (navigator.share) {
    try {
      await navigator.share({ title: song.title, text, url })
      return
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    toast('Copied to clipboard')
  } catch {
    toast('Sharing is not supported in this browser')
  }
}
