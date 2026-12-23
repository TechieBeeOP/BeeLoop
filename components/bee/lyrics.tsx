'use client'

import { cn } from '@/lib/utils'
import { parseLyrics } from '@/lib/bee/format'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import { ChevronDown, Pencil } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Cover, EmptyState, IconBtn } from './primitives'

function LyricsEditor({ songId, initial, onDone }: { songId: string; initial: string; onDone: () => void }) {
  const setLyrics = useBee((s) => s.setLyrics)
  const [text, setText] = useState(initial)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="lyrics-editor" className="text-xs font-semibold text-bm-fg">
        Paste or type lyrics
      </label>
      <textarea
        id="lyrics-editor"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        placeholder={'Plain text, one line per row.\nOr timed LRC format:\n[00:12.00] First line\n[00:18.50] Second line'}
        className="glass w-full resize-none rounded-2xl p-3 text-[13px] leading-relaxed text-bm-fg outline-none placeholder:text-bm-muted focus:ring-2 focus:ring-bm-primary"
      />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onDone} className="glass h-10 rounded-full text-xs font-semibold text-bm-fg">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            setLyrics(songId, text.trim())
            onDone()
          }}
          className="h-10 rounded-full bg-bm-primary text-xs font-semibold text-bm-primary-fg"
        >
          Save lyrics
        </button>
      </div>
    </div>
  )
}

export function LyricsScreen({ songId, edit }: { songId?: string; edit?: boolean }) {
  const current = useCurrentSong()
  const song = useBee((s) => (songId ? s.songs.find((x) => x.id === songId) : undefined)) ?? current
  const raw = useBee((s) => (song ? s.lyrics[song.id] ?? '' : ''))
  const closeOverlay = useBee((s) => s.closeOverlay)
  const seek = useBee((s) => s.seek)
  const isCurrent = useBee((s) => s.currentId === song?.id)
  const t = useClock((s) => s.currentTime)
  const [editing, setEditing] = useState(!!edit || !raw)
  const { lines, timed } = useMemo(() => parseLyrics(raw), [raw])
  const activeIdx = timed && isCurrent ? lines.findLastIndex((l) => (l.time ?? 0) <= t) : -1
  const refs = useRef<(HTMLParagraphElement | null)[]>([])

  useEffect(() => {
    if (activeIdx >= 0) refs.current[activeIdx]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeIdx])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <IconBtn label="Close lyrics" onClick={closeOverlay} className="glass size-10 text-bm-fg">
          <ChevronDown className="size-5" />
        </IconBtn>
        <h1 className="text-base font-bold text-bm-fg">Lyrics</h1>
        <IconBtn label="Edit lyrics" disabled={!song} onClick={() => setEditing(true)} className="glass size-10 text-bm-fg">
          <Pencil className="size-4" />
        </IconBtn>
      </div>
      {!song ? (
        <EmptyState icon={<Pencil className="size-5" />} title="No song selected" body="Play a song to see or add its lyrics." />
      ) : (
        <>
          <div className="glass flex items-center gap-3 rounded-2xl p-2.5">
            <Cover song={song} className="size-14" rounded="rounded-xl" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-bm-fg">{song.title}</p>
              <p className="truncate text-xs text-bm-muted">{song.artist}</p>
              <p className="text-[10px] text-bm-primary">{raw ? (timed ? 'Synced lyrics' : 'Plain lyrics') : 'No lyrics yet'}</p>
            </div>
          </div>
          {editing ? (
            <LyricsEditor key={song.id} songId={song.id} initial={raw} onDone={() => setEditing(false)} />
          ) : (
            <div className="flex flex-col gap-3 px-1 py-2">
              {lines.map((l, i) => (
                <p
                  key={i}
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  onClick={() => timed && isCurrent && l.time != null && seek(l.time)}
                  className={cn(
                    'text-pretty text-lg font-semibold leading-snug transition-all',
                    timed ? (i === activeIdx ? 'scale-[1.02] text-bm-fg' : 'text-bm-muted/60') : 'text-bm-fg',
                    timed && isCurrent && 'cursor-pointer',
                  )}
                >
                  {l.text || '♪'}
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
