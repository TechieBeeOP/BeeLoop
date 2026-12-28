'use client'

// Full tag editor, opened from the player menu (replaces Share). Save writes the tags into the real song file
// through the native tag writer, then updates the app's copy. Songs with no device file are saved in the app only.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, Download, Pencil, Save, Trash2 } from 'lucide-react'
import { useBee, useCover } from '@/lib/bee/store'
import { writeSongTags } from '@/lib/bee/tags'
import type { Song } from '@/lib/bee/types'
import { Cover } from './primitives'

type Field = { key: string; label: string }
const FIELDS: Field[] = [
  { key: 'title', label: 'Title' },
  { key: 'album', label: 'Album' },
  { key: 'artist', label: 'Artist' },
  { key: 'albumArtist', label: 'Album artist' },
  { key: 'composer', label: 'Composer' },
  { key: 'genre', label: 'Genres' },
  { key: 'year', label: 'Year' },
  { key: 'trackNumber', label: 'Track number' },
  { key: 'trackTotal', label: 'Track total' },
  { key: 'discNumber', label: 'Disc number' },
  { key: 'discTotal', label: 'Disc total' },
]

const iconBtn: CSSProperties = {
  background: 'rgba(20,20,20,0.6)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
}

export function TagEditorScreen({ songId }: { songId: string }) {
  const song = useBee((st) => st.songs.find((x) => x.id === songId))
  const s = useBee()
  const cover = useCover(song)
  const fileRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, String(((song as unknown as Record<string, string | undefined>) ?? {})[f.key] ?? '')])),
  )
  const [dirty, setDirty] = useState(false)
  const [pendingCover, setPendingCover] = useState<string | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.body.setAttribute('data-player-open', '')
    return () => document.body.removeAttribute('data-player-open')
  }, [])

  if (!song) return null

  const save = async () => {
    const patch: Partial<Song> = {}
    for (const f of FIELDS) (patch as Record<string, string>)[f.key] = draft[f.key] ?? ''
    const g = (k: string) => draft[k] ?? ''
    const coverBase64 = pendingCover ? pendingCover.split(',')[1] : undefined
    const isMp3 = /\.mp3$/i.test(song.fileName ?? '')
    if (song.deviceUri && !isMp3) {
      s.updateSong(song.id, patch)
      s.showToast('Only MP3 tags are saved to the file for now. Saved in the app.')
      setDirty(false)
      return
    }
    if (!song.deviceUri) {
      s.updateSong(song.id, patch)
      s.showToast('Saved in the app only (this song is not on device storage)')
      setDirty(false)
      return
    }
    setSaving(true)
    try {
      await writeSongTags({
        uri: song.deviceUri,
        fileName: song.fileName ?? 'track.mp3',
        title: g('title'),
        album: g('album'),
        artist: g('artist'),
        albumArtist: g('albumArtist'),
        composer: g('composer'),
        genre: g('genre'),
        year: g('year'),
        trackNumber: g('trackNumber'),
        trackTotal: g('trackTotal'),
        discNumber: g('discNumber'),
        discTotal: g('discTotal'),
        coverBase64,
        removeCover,
      })
      s.updateSong(song.id, { ...patch, ...(removeCover ? { cover: undefined, hasStoredCover: false } : {}), ...(pendingCover ? { cover: pendingCover, hasStoredCover: true } : {}) })
      setPendingCover(null)
      setRemoveCover(false)
      setDirty(false)
      s.showToast('Tags saved to the song file')
    } catch (e) {
      s.showToast(`Could not save to the file: ${e instanceof Error ? e.message : 'unknown error'}`)
    } finally {
      setSaving(false)
    }
  }

  const onPickCover = (file: File | undefined) => {
    if (!file) return
    const r = new FileReader()
    r.onload = () => {
      setPendingCover(String(r.result))
      setRemoveCover(false)
      setDirty(true)
    }
    r.readAsDataURL(file)
  }

  const deleteCover = () => {
    setPendingCover(null)
    setRemoveCover(true)
    setDirty(true)
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#121212] text-white">
      <div className="sticky top-0 z-10 flex items-center gap-4 bg-[#121212]/95 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <button type="button" aria-label="Back" onClick={s.closeOverlay} className="flex size-10 items-center justify-center rounded-full">
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 text-[22px] font-semibold">Tag editor</h1>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="flex h-10 items-center gap-2 rounded-full bg-[#e4e4e4] px-5 text-[15px] font-bold text-black disabled:opacity-40"
        >
          <Save className="size-4" /> {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <div className="px-6 pb-40">
        {/* cover with edit / delete */}
        <div className="relative mx-auto mt-3 aspect-square w-[min(70vw,300px)] overflow-hidden rounded-[22px]">
          {pendingCover ? (
            <img src={pendingCover} alt="" className="h-full w-full object-cover" />
          ) : cover && !removeCover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" />
          ) : (
            <Cover song={song} className="h-full w-full" rounded="rounded-[22px]" />
          )}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-3">
            <button type="button" aria-label="Edit cover" onClick={() => fileRef.current?.click()} className="flex size-12 items-center justify-center rounded-2xl text-white" style={iconBtn}>
              <Pencil className="size-5" />
            </button>
            <button type="button" aria-label="Delete cover" onClick={deleteCover} className="flex size-12 items-center justify-center rounded-2xl text-rose-300" style={iconBtn}>
              <Trash2 className="size-5" />
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPickCover(e.target.files?.[0])} />
        </div>

        {/* download tags: needs an online metadata source, not available yet */}
        <button
          type="button"
          onClick={() => s.showToast('Online tag lookup is not available yet')}
          className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#e4e4e4] text-[17px] font-bold text-black"
        >
          <Download className="size-5" /> Download tags
        </button>

        <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-white/50">METADATA · {FIELDS.length} FIELDS</p>
        <div className="mt-3 space-y-3">
          {FIELDS.map((f) => (
            <label key={f.key} className="block rounded-2xl border border-[#8f8f8f] px-4 py-3 focus-within:border-white">
              <span className="block text-xs text-white/50">{f.label}</span>
              <input
                value={draft[f.key] ?? ''}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                  setDirty(true)
                }}
                className="w-full bg-transparent pt-0.5 text-[17px] outline-none"
              />
            </label>
          ))}
        </div>

        {/* Save at the end of the form: always visible, not hidden by the mini player */}
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#9b9b9b] text-[17px] font-bold text-black disabled:opacity-40"
        >
          <Save className="size-5" /> {saving ? 'Saving…' : 'Save tags to file'}
        </button>
      </div>

    </div>
  )
}
