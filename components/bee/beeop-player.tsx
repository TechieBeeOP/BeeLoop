'use client'

// BeeOP "Liquid Glass" player. Colours come from the current artwork (lib/bee/beeop-palette.ts).
// Styles: components/bee/beeop-player.css (all rules scoped under .bo-player).
import { useEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown, Heart, ListMusic, Mic2, MoreHorizontal, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Timer, Volume1, Volume2 } from 'lucide-react'
import { fmtTime } from '@/lib/bee/format'
import { paletteFor, vividArtworkColor } from '@/lib/bee/beeop-palette'
import { artworkDataUrl } from '@/lib/bee/artwork'
import { isNative } from '@/lib/bee/native'
import { useBee, useClock, useCover, useCurrentSong } from '@/lib/bee/store'
import { cn } from '@/lib/utils'
import { Cover, IconBtn } from './primitives'
import { useGesture } from './gesture'
import { SystemVolume } from './player'
import './beeop-player.css'
import './beeop-glass.css'
import './beeop-look.css'

const FALLBACK = ['rgb(150,150,150)', 'rgb(184,184,184)', 'rgb(126,126,126)']

function BoIconBtn({ label, className, children, ...rest }: ComponentProps<typeof IconBtn>) {
  return (
    <IconBtn label={label} className={cn('relative isolate', className)} {...rest}>
      {children}
    </IconBtn>
  )
}

/** Thick glass bar: fill follows the artwork colour, thumb is a glass ball. */
function BeeBar({
  value,
  onChange,
  onCommit,
  label,
}: {
  value: number
  onChange?: (r: number) => void
  onCommit?: (r: number) => void
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const last = useRef(value)

  const ratioAt = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = ref.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
  }
  const move = (v: number) => {
    last.current = v
    onChange?.(v)
  }

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="bo-bar"
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        move(ratioAt(e))
      }}
      onPointerMove={(e) => {
        if (dragging.current) move(ratioAt(e))
      }}
      onPointerUp={() => {
        if (!dragging.current) return
        dragging.current = false
        onCommit?.(last.current)
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
    >
      <div className="bo-track">
        <div className="bo-fill" style={{ width: `${value * 100}%` }} />
      </div>
      <span className="bo-thumb" style={{ left: `${value * 100}%` }} />
    </div>
  )
}

/** Volume: speaker icons + BeeBar, no extra box. Native uses the phone volume like the other themes. */
function BeeVolume() {
  const appVolume = useBee((s) => s.volume)
  const setAppVolume = useBee((s) => s.setVolume)
  const native = isNative()
  const [sys, setSys] = useState(0.5)

  useEffect(() => {
    if (!native) return
    setAppVolume(1)
    const read = () => {
      if (document.hidden) return
      void SystemVolume.get().then((r) => setSys(r.value)).catch(() => {})
    }
    read()
    const timer = setInterval(read, 1200)
    return () => clearInterval(timer)
  }, [native, setAppVolume])

  const volume = native ? sys : appVolume
  const setVolume = (v: number) => {
    if (!native) return setAppVolume(v)
    const value = Math.max(0, Math.min(1, v))
    setSys(value)
    void SystemVolume.set({ value }).catch(() => {})
  }

  return (
    <div className="flex items-center gap-3">
      <Volume1 className="bo-volume-icon size-6 shrink-0" />
      <div className="min-w-0 flex-1">
        <BeeBar value={volume} onChange={setVolume} label="Volume" />
      </div>
      <Volume2 className="bo-volume-icon size-6 shrink-0" />
    </div>
  )
}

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
    if (!cover || !song) {
      setPal(FALLBACK)
      return
    }
    // device covers come from a local URL that canvas refuses to read; turn it into a data: URL first
    const timer = window.setTimeout(() => {
      void artworkDataUrl(song.id, cover).then((data) => {
        if (!alive || !data) return
        void paletteFor(data).then((p) => alive && setPal(p))
      })
    }, 120)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cover, song?.id])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--bo-root-a', pal[0])
    root.style.setProperty('--bo-root-b', pal[1])
    root.style.setProperty('--bo-root-c', pal[2])
  }, [pal])

  const gesture = useGesture(
    {
      onLeft: () => void s.next(),
      onRight: () => void s.prev(),
      onDown: s.closeOverlay,
      onUp: () => s.openOverlay({ name: 'queue' }),
    },
    artRef,
  )

  const barPal = useMemo(() => [
    vividArtworkColor(pal[0], pal[1]),
    vividArtworkColor(pal[1], pal[0]),
    vividArtworkColor(pal[2], pal[0]),
  ], [pal])

  if (!song) return null
  const fav = s.favourites.includes(song.id)
  const vars = {
    '--bo-a': pal[0],
    '--bo-b': pal[1],
    '--bo-c': pal[2],
    '--bo-bar-a': barPal[0],
    '--bo-bar-b': barPal[1],
    '--bo-bar-c': barPal[2],
    '--bo-art': cover ? `url("${cover}")` : 'none',
  } as CSSProperties

  return (
    <div className="bo-player fixed inset-0 touch-none overflow-hidden" style={vars} {...gesture}>
      <div className="bo-bg" aria-hidden />
      <div className="relative mx-auto flex h-full max-w-md flex-col gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[max(0.75rem,env(safe-area-inset-top))]">
        {/* top bar: big glass bubbles */}
        <div className="flex shrink-0 items-center justify-between">
          <BoIconBtn label="Close player" onClick={s.closeOverlay} className="bo-bubble size-16">
            <ChevronDown className="size-7" />
          </BoIconBtn>
          <button
            type="button"
            onClick={() => s.openSheet({ type: 'output' })}
            className="bo-bubble flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-medium"
          >
            <Volume2 className="size-3" /> Phone speaker
          </button>
          <BoIconBtn label="More options" onClick={() => s.openSheet({ type: 'player-menu' })} className="bo-bubble size-16">
            <MoreHorizontal className="size-7" />
          </BoIconBtn>
        </div>

        {/* artwork in a thick glass frame; gestures start anywhere around it */}
        <div ref={artRef} className="flex min-h-0 flex-1 items-center justify-center">
          <div className="bo-frame w-[min(80vw,clamp(12rem,34dvh,21rem))]">
            <Cover song={song} className="aspect-square w-full" rounded="rounded-[28px]" />
          </div>
        </div>

        {/* glass panel: title, seek, transport, volume, actions, lyrics */}
        <div className="bo-panel flex shrink-0 flex-col gap-2.5 rounded-[36px] px-4 pb-3 pt-3.5">
        {/* title + favourite */}
        <div className="flex shrink-0 items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-[28px] font-bold leading-tight text-bm-fg">{song.title}</h1>
            <p className="truncate text-[15px] text-bm-muted">{song.artist} · {song.album}</p>
          </div>
          <BoIconBtn
            label={fav ? 'Remove from favourites' : 'Add to favourites'}
            aria-pressed={fav}
            onClick={() => s.toggleFavourite(song.id)}
            className="bo-bubble size-14 shrink-0"
          >
            <Heart className={cn('size-6', fav && 'fill-current')} />
          </BoIconBtn>
        </div>

        {/* seek */}
        <div className="shrink-0">
          <BeeBar
            value={d ? t / d : 0}
            onCommit={(r) => s.seek(r * d)}
            label="Seek"
          />
          <div className="mt-1 flex justify-between text-sm tabular-nums text-bm-muted">
            <span>{fmtTime(t)}</span>
            <span>{fmtTime(d)}</span>
          </div>
        </div>

        {/* transport: big glass bubbles, glossy play ball */}
        <div className="flex shrink-0 items-center justify-between">
          <BoIconBtn label="Shuffle" aria-pressed={s.shuffle} onClick={s.toggleShuffle} className={cn('bo-bubble size-[46px]', s.shuffle && 'bo-on')}>
            <Shuffle className="size-5" />
          </BoIconBtn>
          <BoIconBtn label="Previous" onClick={() => void s.prev()} className="bo-bubble size-[72px]">
            <SkipBack className="size-7 fill-current" />
          </BoIconBtn>
          <BoIconBtn label={s.isPlaying ? 'Pause' : 'Play'} onClick={() => void s.togglePlay()} className="bo-play size-[104px]">
            {s.isPlaying ? <Pause className="size-10 fill-current" /> : <Play className="ml-1 size-10 fill-current" />}
          </BoIconBtn>
          <BoIconBtn label="Next" onClick={() => void s.next()} className="bo-bubble size-[72px]">
            <SkipForward className="size-7 fill-current" />
          </BoIconBtn>
          <BoIconBtn label="Repeat" onClick={s.cycleRepeat} className={cn('bo-bubble size-[46px]', s.repeat !== 'off' && 'bo-on')}>
            {s.repeat === 'one' ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}
          </BoIconBtn>
        </div>

        {/* volume */}
        <div className="shrink-0 px-1">
          <BeeVolume />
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
              <span className="bo-bubble relative flex size-[72px] items-center justify-center rounded-full">
                <a.icon className="relative z-[3] size-7" />
              </span>
              <span className="text-xs font-medium leading-tight">{a.label}</span>
              <span className="text-[11px] leading-tight text-bm-muted">{a.sub}</span>
            </button>
          ))}
        </div>

        <div className="flex shrink-0 justify-center">
          <button type="button" onClick={() => s.openOverlay({ name: 'lyrics' })} className="bo-bubble flex h-7 items-center gap-1 rounded-full px-4 text-[11px] font-medium">
            <Mic2 className="size-3" /> Lyrics <span aria-hidden>›</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  )
}
