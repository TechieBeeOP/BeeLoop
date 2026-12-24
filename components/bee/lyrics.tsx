'use client'

import { cn } from '@/lib/utils'
import { fmtTime, parseLyrics } from '@/lib/bee/format'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import { ChevronDown, Heart, Pause, Pencil, Play, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Cover, IconBtn } from './primitives'
import { Bar } from './seek'

function LyricsEditor({ songId, initial, onDone }: { songId: string; initial: string; onDone: () => void }) {
  const setLyrics = useBee((s) => s.setLyrics)
  const [text, setText] = useState(initial)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <label htmlFor="lyrics-editor" className="text-xs font-semibold text-white/80">
        Paste or type lyrics
      </label>
      <textarea
        id="lyrics-editor"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Plain text, one line per row.\nOr timed LRC format:\n[00:12.00] First line\n[00:18.50] Second line'}
        className="min-h-0 flex-1 resize-none rounded-2xl bg-white/10 p-3 text-[15px] leading-relaxed text-white outline-none placeholder:text-white/50 focus:ring-2 focus:ring-white/40"
      />
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <button type="button" onClick={onDone} className="au-btn h-11 rounded-2xl text-sm font-semibold">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            setLyrics(songId, text.trim())
            onDone()
          }}
          className="h-11 rounded-2xl bg-white/85 text-sm font-semibold text-black"
        >
          Save lyrics
        </button>
      </div>
    </div>
  )
}

/**
 * Lyrics overlay laid out like the player: lyrics fill the top area,
 * the song info and controls stay at the bottom.
 */
export function LyricsScreen({ songId, edit }: { songId?: string; edit?: boolean }) {
  const current = useCurrentSong()
  const song = useBee((s) => (songId ? s.songs.find((x) => x.id === songId) : undefined)) ?? current
  const raw = useBee((s) => (song ? s.lyrics[song.id] ?? '' : ''))
  const isCurrent = useBee((s) => s.currentId === song?.id)
  const isPlaying = useBee((s) => s.isPlaying)
  const fav = useBee((s) => (song ? s.favourites.includes(song.id) : false))
  const closeOverlay = useBee((s) => s.closeOverlay)
  const togglePlay = useBee((s) => s.togglePlay)
  const next = useBee((s) => s.next)
  const prev = useBee((s) => s.prev)
  const seek = useBee((s) => s.seek)
  const toggleFavourite = useBee((s) => s.toggleFavourite)
  const t = useClock((s) => s.currentTime)
  const d = useClock((s) => s.duration) || song?.duration || 0

  const [editing, setEditing] = useState(!!edit || !raw)
  const { lines, timed } = useMemo(() => parseLyrics(raw), [raw])
  const activeIdx = timed && isCurrent ? lines.findLastIndex((l) => (l.time ?? 0) <= t) : -1
  const scroller = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLParagraphElement | null)[]>([])

  useEffect(() => {
    document.body.setAttribute('data-player-open', '')
    return () => document.body.removeAttribute('data-player-open')
  }, [])

  // keep the active line centred inside the lyrics area
  useEffect(() => {
    const box = scroller.current
    const el = refs.current[activeIdx]
    if (!box || !el) return
    box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' })
  }, [activeIdx])

  const round = 'au-btn flex shrink-0 items-center justify-center'

  return (
    <div className="au-player fixed inset-0 overflow-hidden text-white">
      {song && <Cover key={song.id} song={song} className="absolute inset-0 size-full scale-150 blur-3xl" rounded="rounded-none" />}
      <div className="absolute inset-0 bg-black/45" />
      <div className="relative mx-auto flex h-full max-w-md flex-col gap-3 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex shrink-0 items-center justify-between">
          <IconBtn label="Close lyrics" onClick={closeOverlay} className={`${round} size-11`}>
            <ChevronDown className="size-6" />
          </IconBtn>
          <h1 className="text-base font-bold">Lyrics</h1>
          <IconBtn label="Edit lyrics" disabled={!song} onClick={() => setEditing(true)} className={`${round} size-11`}>
            <Pencil className="size-4" />
          </IconBtn>
        </div>

        {/* Lyrics area (top) */}
        <div className="flex min-h-0 flex-1 flex-col">
          {!song ? (
            <p className="m-auto text-sm text-white/70">Play a song to see or add its lyrics.</p>
          ) : editing ? (
            <LyricsEditor key={song.id} songId={song.id} initial={raw} onDone={() => setEditing(false)} />
          ) : !raw ? (
            <div className="m-auto flex flex-col items-center gap-3 text-center">
              <p className="text-sm text-white/70">No lyrics for this song yet.</p>
              <button type="button" onClick={() => setEditing(true)} className="au-btn h-10 rounded-2xl px-4 text-sm font-medium">
                Add lyrics
              </button>
            </div>
          ) : (
            <div
              ref={scroller}
              className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto py-[30vh] [mask-image:linear-gradient(transparent,black_12%,black_88%,transparent)]"
            >
              {lines.map((l, i) => (
                <p
                  key={i}
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  onClick={() => timed && isCurrent && l.time != null && seek(l.time)}
                  className={cn(
                    'mb-5 text-pretty text-[26px] font-bold leading-tight transition-all duration-300',
                    timed ? (i === activeIdx ? 'text-white' : 'text-white/30') : 'text-white/90',
                    timed && isCurrent && 'cursor-pointer',
                  )}
                >
                  {l.text || '♪'}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Controls (bottom) */}
        <div className="shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{song?.title ?? 'Nothing playing'}</p>
              <p className="truncate text-sm text-white/75">{song?.artist}</p>
            </div>
            {song && (
              <IconBtn
                label={fav ? 'Remove from favourites' : 'Add to favourites'}
                aria-pressed={fav}
                onClick={() => toggleFavourite(song.id)}
                className={`${round} size-11 shrink-0 rounded-2xl`}
              >
                <Heart className={`size-5 ${fav ? 'fill-current' : ''}`} />
              </IconBtn>
            )}
          </div>
          <div className="mt-3">
            <Bar value={d ? (isCurrent ? t : 0) / d : 0} onCommit={(r) => seek(r * d)} label="Seek" />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-white/70">
              <span>{fmtTime(isCurrent ? t : 0)}</span>
              <span>{fmtTime(d)}</span>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-[1fr_1.2fr_1fr] gap-3">
            <IconBtn label="Previous" onClick={() => void prev()} className={`${round} h-20 w-full rounded-[28px]`}>
              <SkipBack className="size-7 fill-current" />
            </IconBtn>
            <IconBtn
              label={isPlaying ? 'Pause' : 'Play'}
              onClick={() => void togglePlay()}
              className="flex h-20 w-full items-center justify-center rounded-[28px] bg-white/85 text-black shadow-xl"
            >
              {isPlaying ? <Pause className="size-9 fill-current" /> : <Play className="size-9 fill-current" />}
            </IconBtn>
            <IconBtn label="Next" onClick={() => void next()} className={`${round} h-20 w-full rounded-[28px]`}>
              <SkipForward className="size-7 fill-current" />
            </IconBtn>
          </div>
        </div>
      </div>
    </div>
  )
}
