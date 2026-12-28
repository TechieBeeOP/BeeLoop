import type { Song } from '@/lib/bee/types'
import { Capacitor, registerPlugin } from '@capacitor/core'

interface BeeSharePlugin {
  shareFile(p: { uri: string; title: string; mime: string }): Promise<{ ok: boolean }>
}
const BeeShare = registerPlugin<BeeSharePlugin>('BeeShare')

function mimeFor(fileName?: string): string {
  const ext = (fileName ?? '').split('.').pop()?.toLowerCase()
  const map: Record<string, string> = { mp3: 'audio/mpeg', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav', opus: 'audio/opus' }
  return (ext && map[ext]) || 'audio/*'
}

/** Shares the actual song file on Android. Falls back to sharing text where a file cannot be shared. */
export async function shareSong(song: Song, toast: (t: string) => void) {
  if (Capacitor.isNativePlatform() && song.deviceUri) {
    try {
      await BeeShare.shareFile({ uri: song.deviceUri, title: song.title, mime: mimeFor(song.fileName) })
      return
    } catch {
      toast('Could not share the song file')
      return
    }
  }
  const text = `I'm listening to "${song.title}" by ${song.artist} on BeeMusic`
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
