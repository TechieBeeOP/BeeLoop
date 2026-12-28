// Bridge to the native tag writer (BeeTagsPlugin.java). Writes tags into the real audio file.
import { registerPlugin } from '@capacitor/core'

export interface TagWritePayload {
  uri: string
  fileName: string
  title: string
  album: string
  artist: string
  albumArtist: string
  composer: string
  genre: string
  year: string
  trackNumber: string
  trackTotal: string
  discNumber: string
  discTotal: string
  coverBase64?: string
  removeCover?: boolean
}

interface BeeTagsPlugin {
  write(payload: TagWritePayload): Promise<{ ok: boolean }>
}

const BeeTags = registerPlugin<BeeTagsPlugin>('BeeTags')

/** Resolves when the file is written. Rejects with the reason (no native writer on web, no write access, unsupported format). */
export async function writeSongTags(payload: TagWritePayload): Promise<void> {
  await BeeTags.write(payload)
}
