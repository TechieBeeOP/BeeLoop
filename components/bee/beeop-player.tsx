'use client'

// BeeOP "Liquid Glass" player. Colours come from the current artwork (lib/bee/palette.ts).
// Day/Night is handled by CSS (html[data-mode='dark']), see globals.css `.bo-*` rules.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, Heart, ListMusic, Mic2, MoreHorizontal, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Timer, Volume2 } from 'lucide-react'
import { fmtTime } from '@/lib/bee/format'
import { paletteFor } from '@/lib/bee/palette'
import { useBee, useClock, useCover, useCurrentSong } from '@/lib/bee/store'
import { Cover, IconBtn } from './primitives'
import { Bar } from './seek'
import { VolumeBar } from './player'
import { useGesture } from './gesture'
import { cn } from '@/lib/utils'

const FALLBACK = ['rgb(79,140,255)', 'rgb(255,210,63)', 'rgb(160,190,255)']

export function BeeOpPlayer() {
  const song = useCurrentSong()
  const s = useBee()
  const t = useClock((c) => c.currentTime)
  const d = useClock((c) => c.duration) || song?.duration || 0
  const cover = useCover(song)
  const [pal, setPal] = useState<string[]>(FALLBACK)
  const artRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    if (cover) void paletteFor(cover).then((p) => alive && setPal(p))
    else setPal(FALLBACK)
    return () => {
      alive = false
    }
  }, [cover])

  const gesture = useGesture(
    {
      onLeft: () => void s.next(),
      onRight: () => void s.prev(),
      onDown: s.closeOverlay,
      onUp: () => s.openOverlay({ name: 'queue' }),
    },
    artRef,
  )

  if (!song) return null
  const fav = s.favourites.includes(song.id)
  const vars = {
    '--bm-primary': pal[0],
    '--bo-a': pal[0],
    '--bo-b': pal[1],
    '--bo-c': pal[2],
  } as CSSProperties

  return (
    <div className="bo-player fixed inset-0 touch-none overflow-hidden" style={vars} {...gesture}>
      <div className="bo-bg" aria-hidden />
      <div className="relative mx-auto flex h-full max-w-md flex-col gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        {/* top bar */}
        <div className="flex shrink-0 items-center justify-between">
          <IconBtn label="Close player" onClick={s.closeOverlay} className="bo-bubble size-14 text-bm-fg">
            <ChevronDown className="size-6" />
          </IconBtn>
          <button type="button" onClick={() => s.openSheet({ type: 'output' })} className="bo-bubble flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium text-bm-fg">
            <Volume2 className="size-4" /> Phone speaker
          </button>
          <IconBtn label="More options" onClick={() => s.openSheet({ type: 'player-menu' })} className="bo-bubble size-14 text-bm-fg">
            <MoreHorizontal className="size-6" />
          </IconBtn>
        </div>

        {/* artwork inside a glass frame; gestures start anywhere around it */}
        <div ref={artRef} className="flex min-h-0 flex-1 items-center justify-center">
          <div className="bo-frame w-[min(78vw,clamp(12rem,32dvh,20rem))]">
            <Cover song={song} className="aspect-square w-full" rounded="rounded-[26px]" />
          </div>
        </div>

        {/* title + favourite */}
        <div className="flex shrink-0 items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-tight text-bm-fg">{song.title}</h1>
            <p className="truncate text-sm text-bm-muted">{song.artist} · {song.album}</p>
          </div>
          <IconBtn label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav} onClick={() => s.toggleFavourite(song.id)} className="bo-bubble size-12 shrink-0 text-bm-fg">
            <Heart className={cn('size-5', fav && 'fill-current')} />
          </IconBtn>
        </div>

        {/* seek bar (fill = artwork colour) */}
        <div className="shrink-0">
          <Bar value={d ? t / d : 0} onCommit={(r) => s.seek(r * d)} label="Seek" />
          <div className="mt-1 flex justify-between text-xs tabular-nums text-bm-muted">
            <span>{fmtTime(t)}</span>
            <span>{fmtTime(d)}</span>
          </div>
        </div>

        {/* transport */}
        <div className="flex shrink-0 items-center justify-between">
          <IconBtn label="Shuffle" aria-pressed={s.shuffle} onClick={s.toggleShuffle} className={cn('bo-bubble size-14 text-bm-fg', s.shuffle && 'bo-on')}>
            <Shuffle className="size-5" />
          </IconBtn>
          <IconBtn label="Previous" onClick={() => void s.prev()} className="bo-bubble size-16 text-bm-fg">
            <SkipBack className="size-6 fill-current" />
          </IconBtn>
          <IconBtn label={s.isPlaying ? 'Pause' : 'Play'} onClick={() => void s.togglePlay()} className="bo-play size-[92px] text-white">
            {s.isPlaying ? <Pause className="size-9 fill-current" /> : <Play className="ml-1 size-9 fill-current" />}
          </IconBtn>
          <IconBtn label="Next" onClick={() => void s.next()} className="bo-bubble size-16 text-bm-fg">
            <SkipForward className="size-6 fill-current" />
          </IconBtn>
          <IconBtn label="Repeat" onClick={s.cycleRepeat} className={cn('bo-bubble size-14 text-bm-fg', s.repeat !== 'off' && 'bo-on')}>
            {s.repeat === 'one' ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}
          </IconBtn>
        </div>

        {/* volume (fill = artwork colour) */}
        <div className="shrink-0 px-1">
          <VolumeBar />
        </div>

        {/* actions */}
        <div className="grid shrink-0 grid-cols-4 gap-2">
          {[
            { label: 'Sleep', sub: s.sleep.mode === 'off' ? 'Off' : 'On', icon: Moon, on: () => s.openSheet({ type: 'sleep' }) },
            { label: 'Equalizer', sub: 'On', icon: SlidersHorizontal, on: () => s.openOverlay({ name: 'equalizer' }) },
            { label: 'Sleep Timer', sub: s.sleep.mode === 'off' ? 'Off' : 'On', icon: Timer, on: () => s.openSheet({ type: 'sleep' }) },
            { label: 'Queue', sub: `${s.queue.length} songs`, icon: ListMusic, on: () => s.openOverlay({ name: 'queue' }) },
          ].map((a) => (
            <button key={a.label} type="button" onClick={a.on} className="flex flex-col items-center gap-1 text-center text-bm-fg">
              <span className="bo-bubble flex size-16 items-center justify-center rounded-full">
                <a.icon className="size-6" />
              </span>
              <span className="text-[11px] font-medium leading-tight">{a.label}</span>
              <span className="text-[10px] leading-tight text-bm-muted">{a.sub}</span>
            </button>
          ))}
        </div>

        <div className="flex shrink-0 justify-center">
          <button type="button" onClick={() => s.openOverlay({ name: 'lyrics' })} className="bo-bubble flex h-11 items-center gap-2 rounded-full px-6 text-sm font-medium text-bm-fg">
            <Mic2 className="size-4" /> Lyrics <span aria-hidden>›</span>
          </button>
        </div>
      </div>
    </div>
  )
}
