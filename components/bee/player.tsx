'use client'

import { useEffect, useRef, useState } from 'react'
import { registerPlugin } from '@capacitor/core'
import { isNative } from '@/lib/bee/native'
import { cn } from '@/lib/utils'
import { fmtTime, parseLyrics } from '@/lib/bee/format'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import type { PlayerAction } from '@/lib/bee/themes'
import {
  AudioLines,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListMusic,
  Mic2,
  Moon,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Share,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Volume1,
  Volume2,
} from 'lucide-react'
import { Cover, IconBtn, useTheme } from './primitives'
import { Bar, Waveform } from './seek'
import { shareSong } from './share'
import { AuroraPlayer } from './aurora'
import { MinimalPlayer } from './minimal'
import { useGesture } from './gesture'
import { BeeOpPlayer } from './beeop-player'
import { LiveRing } from './live-ring'

export function Transport({ big }: { big?: boolean }) {
  const theme = useTheme()
  const isPlaying = useBee((s) => s.isPlaying)
  const shuffle = useBee((s) => s.shuffle)
  const repeat = useBee((s) => s.repeat)
  const togglePlay = useBee((s) => s.togglePlay)
  const next = useBee((s) => s.next)
  const prev = useBee((s) => s.prev)
  const toggleShuffle = useBee((s) => s.toggleShuffle)
  const cycleRepeat = useBee((s) => s.cycleRepeat)

  const square = theme.id === 'teal' || theme.id === 'navy'
  const pill = theme.id === 'terracotta'

  const ctrl = cn(
    'glass flex shrink-0 items-center justify-center text-bm-fg',
    square
      ? 'size-[66px] rounded-full'
      : pill
        ? 'h-[66px] w-[72px] rounded-full'
        : 'size-[66px] rounded-full',
  )
  const main = cn(
    'glow-play flex shrink-0 items-center justify-center bg-bm-play text-bm-play-fg',
    square && theme.id === 'teal' ? 'size-[88px] rounded-[28px]' : 'size-[88px] rounded-full',
  )
  const toggleCls = (on: boolean) =>
    cn(
      'glass relative flex size-12 shrink-0 items-center justify-center rounded-full',
      on ? 'text-bm-accent' : 'text-bm-fg',
    )

  return (
    <div className="flex items-center justify-between">
      <IconBtn
        label={shuffle ? 'Shuffle on' : 'Shuffle off'}
        aria-pressed={shuffle}
        onClick={toggleShuffle}
        className={toggleCls(shuffle)}
      >
        <Shuffle className="size-6" />
        {shuffle && <span className="absolute -bottom-0.5 size-1 rounded-full bg-bm-accent" />}
      </IconBtn>

      <IconBtn label="Previous" onClick={() => void prev()} className={ctrl}>
        <SkipBack className="size-7 fill-current" />
      </IconBtn>

      <IconBtn label={isPlaying ? 'Pause' : 'Play'} onClick={() => void togglePlay()} className={main}>
        {isPlaying ? <Pause className="size-9 fill-current" /> : <Play className="ml-0.5 size-9 fill-current" />}
      </IconBtn>

      <IconBtn label="Next" onClick={() => void next()} className={ctrl}>
        <SkipForward className="size-7 fill-current" />
      </IconBtn>

      <IconBtn
        label={`Repeat ${repeat}`}
        aria-pressed={repeat !== 'off'}
        onClick={cycleRepeat}
        className={toggleCls(repeat !== 'off')}
      >
        {repeat === 'one' ? <Repeat1 className="size-6" /> : <Repeat className="size-6" />}
        {repeat !== 'off' && <span className="absolute -bottom-0.5 size-1 rounded-full bg-bm-accent" />}
      </IconBtn>
    </div>
  )
}

// Native Android plugin, added to the APK by the release workflow.
export const SystemVolume = registerPlugin<{
  get: () => Promise<{ value: number }>
  set: (options: { value: number }) => Promise<void>
}>('BeeVolume')

export function VolumeBar() {
  const appVolume = useBee((s) => s.volume)
  const setAppVolume = useBee((s) => s.setVolume)
  const [systemVolume, setSystemVolume] = useState(0.5)
  const native = isNative()

  useEffect(() => {
    if (!native) return
    // Keep the app at full level so the phone volume is the only control.
    setAppVolume(1)
    const read = () => {
      if (document.hidden) return
      void SystemVolume.get().then((r) => setSystemVolume(r.value)).catch(() => {})
    }
    read()
    // Picks up changes made with the hardware volume keys.
    const timer = setInterval(read, 1200)
    return () => clearInterval(timer)
  }, [native, setAppVolume])

  const volume = native ? systemVolume : appVolume
  const setVolume = (v: number) => {
    if (!native) return setAppVolume(v)
    const value = Math.max(0, Math.min(1, v))
    setSystemVolume(value)
    void SystemVolume.set({ value }).catch(() => {})
  }

  return (
    <div className="glass flex items-center gap-2.5 rounded-full px-3 py-2 text-bm-fg">
      <IconBtn label="Volume down" onClick={() => setVolume(volume - 0.1)} className="size-6">
        <Volume1 className="size-[18px]" />
      </IconBtn>
      <Bar value={volume} onChange={setVolume} label="Volume" />
      <IconBtn label="Volume up" onClick={() => setVolume(volume + 0.1)} className="size-6">
        <Volume2 className="size-[18px]" />
      </IconBtn>
    </div>
  )
}

function Seek() {
  const theme = useTheme()
  const song = useCurrentSong()
  const t = useClock((s) => s.currentTime)
  const d = useClock((s) => s.duration) || song?.duration || 0
  const seek = useBee((s) => s.seek)
  const p = d ? t / d : 0
  const right = theme.id === 'lime' || theme.id === 'minimal' ? `-${fmtTime(d - t)}` : fmtTime(d)

  return (
    <div className="flex flex-col gap-1.5">
      {theme.player.waveform ? (
        <Waveform seed={song?.id ?? 'x'} progress={p} onSeek={(r) => seek(r * d)} label="Seek" bars={48} height={40}
          variant={theme.id === 'teal' ? 'wave' : theme.id === 'terracotta' ? 'thick' : theme.id === 'navy' ? 'dots' : 'bars'}
        />
      ) : (
        <Bar value={p} onCommit={(r) => seek(r * d)} label="Seek" />
      )}
      <div className="flex justify-between text-xs tabular-nums text-bm-muted">
        <span>{fmtTime(t)}</span>
        <span>{right}</span>
      </div>
    </div>
  )
}

function ActionButtons() {
  const theme = useTheme()
  const song = useCurrentSong()
  const openSheet = useBee((s) => s.openSheet)
  const openOverlay = useBee((s) => s.openOverlay)
  const sleep = useBee((s) => s.sleep)
  const eq = useBee((s) => s.eq)
  const queueLen = useBee((s) => s.queue.length)
  const showToast = useBee((s) => s.showToast)

  const meta: Record<
    PlayerAction,
    { icon: typeof Moon; label: string; status: string; on: () => void; active?: boolean }
  > = {
    sleep: {
      icon: Moon,
      label: 'Sleep',
      status: sleep.mode === 'off' ? 'Off' : sleep.mode === 'end' ? 'End' : `${sleep.minutes}m`,
      on: () => openSheet({ type: 'sleep' }),
      active: sleep.mode !== 'off',
    },
    equalizer: {
      icon: SlidersHorizontal,
      label: 'Equalizer',
      status: eq.enabled ? 'On' : 'Off',
      on: () => openOverlay({ name: 'equalizer' }),
      active: eq.enabled && eq.preset !== 'Flat',
    },
    lyrics: { icon: Mic2, label: 'Lyrics', status: 'View', on: () => openOverlay({ name: 'lyrics' }) },
    queue: { icon: ListMusic, label: 'Queue', status: `${queueLen} songs`, on: () => openOverlay({ name: 'queue' }) },
    share: {
      icon: theme.id === 'terracotta' ? Share : Share2,
      label: 'Share',
      status: 'Send',
      on: () => song && void shareSong(song, showToast),
    },
  }

  return (
    <div className="grid grid-cols-4 gap-2">
      {theme.player.actions.map((a) => {
        const m = meta[a]
        const Icon = m.icon
        return (
          <button
            key={a}
            type="button"
            onClick={m.on}
            className={cn(
              'glass-strong flex min-h-[74px] flex-col items-center justify-center gap-0.5 rounded-[20px] px-1.5 py-1.5 text-bm-fg',
              m.active && 'ring-1 ring-bm-accent',
            )}
          >
            <Icon className={cn('size-7', m.active && 'text-bm-accent')} strokeWidth={2.5} />
            <span className="mt-0.5 text-xs font-medium leading-tight">{m.label}</span>
            {theme.player.actionStatus && (
              <span className={cn('text-[11px] leading-tight', a === 'sleep' ? 'text-bm-accent' : 'text-bm-muted')}>
                {m.status}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function UpNextCard() {
  const queue = useBee((s) => s.queue)
  const qi = useBee((s) => s.queueIndex)
  const songs = useBee((s) => s.songs)
  const openOverlay = useBee((s) => s.openOverlay)
  const upcoming = queue
    .slice(qi + 1, qi + 4)
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)
  const first = upcoming[0]

  return (
    <button
      type="button"
      onClick={() => openOverlay({ name: 'queue' })}
      className="glass-strong mx-auto flex w-[70%] items-center gap-2.5 rounded-2xl px-3 py-1.5 text-left"
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-bm-fg">Up Next</p>
        <p className="truncate text-[11px] text-bm-primary">{first?.title ?? 'End of queue'}</p>
        <p className="truncate text-[10px] text-bm-muted">{first?.artist ?? 'Tap to manage queue'}</p>
      </div>
      <div className="flex -space-x-1">
        {upcoming.map((s) => (
          <Cover key={s!.id} song={s!} className="size-7 ring-2 ring-white/50" rounded="rounded-lg" />
        ))}
      </div>
      <ChevronRight className="size-3.5 text-bm-fg" />
    </button>
  )
}

function LyricsCard({ pill }: { pill?: boolean }) {
  const song = useCurrentSong()
  const lyrics = useBee((s) => (song ? s.lyrics[song.id] : undefined))
  const openOverlay = useBee((s) => s.openOverlay)
  const t = useClock((s) => s.currentTime)

  let preview = 'No lyrics yet — tap to add'
  if (lyrics) {
    const { lines, timed } = parseLyrics(lyrics)
    const cur = timed ? [...lines].reverse().find((l) => (l.time ?? 0) <= t) ?? lines[0] : lines[0]
    preview = cur?.text || lines.find((l) => l.text)?.text || preview
  }

  if (pill) {
    return (
      <button
        type="button"
        onClick={() => openOverlay({ name: 'lyrics' })}
        className="glass-strong mx-auto flex h-8 shrink-0 items-center gap-2.5 rounded-full px-5 text-[13px] font-semibold text-bm-fg"
      >
        <Music className="size-4" /> Lyrics <ChevronRight className="size-4 text-bm-accent" />
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => openOverlay({ name: 'lyrics' })}
      className="glass-strong flex items-center gap-2.5 rounded-2xl px-3 py-1.5 text-left"
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-bm-surface-2 text-bm-primary">
        <AudioLines className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold leading-tight text-bm-fg">Lyrics</span>
        <span className="block truncate text-[11px] leading-tight text-bm-muted">{preview}</span>
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-bm-primary" />
    </button>
  )
}

export function PlayerScreen() {
  const theme = useTheme()
  const song = useCurrentSong()
  const isPlaying = useBee((s) => s.isPlaying)
  const fav = useBee((s) => (song ? s.favourites.includes(song.id) : false))
  const toggleFavourite = useBee((s) => s.toggleFavourite)
  const closeOverlay = useBee((s) => s.closeOverlay)
  const openSheet = useBee((s) => s.openSheet)
  const openOverlay = useBee((s) => s.openOverlay)
  const showToast = useBee((s) => s.showToast)
  const next = useBee((s) => s.next)
  const prev = useBee((s) => s.prev)
  const cfg = theme.player
  // per-theme artwork style (only these three themes change)
  const artStyle = theme.id === 'terracotta' ? 'bleed' : theme.id === 'teal' ? 'frame' : theme.id === 'navy' ? 'polaroid' : null

  useEffect(() => {
    document.body.setAttribute('data-player-open', '')
    return () => document.body.removeAttribute('data-player-open')
  }, [])

  // swipe on the album art: left/right = prev/next, down = back to menu, up = queue
  const artRef = useRef<HTMLDivElement>(null)
  const gesture = useGesture(
    {
      onLeft: () => void next(),
      onRight: () => void prev(),
      onDown: closeOverlay,
      onUp: () => openOverlay({ name: 'queue' }),
    },
    artRef,
  )

  if (!song) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-bm-muted">Nothing is playing.</p>
        <button
          type="button"
          onClick={closeOverlay}
          className="rounded-full bg-bm-primary px-4 py-2 text-xs font-semibold text-bm-primary-fg"
        >
          Back to Home
        </button>
      </div>
    )
  }

  if (theme.id === 'aurora') return <AuroraPlayer />

  if (theme.id === 'minimal') return <MinimalPlayer />

  if (theme.id === 'beeop') return <BeeOpPlayer />

  const BackIcon = theme.id === 'terracotta' ? ChevronLeft : ChevronDown
  const center = theme.id !== 'lime' && theme.id !== 'minimal'
  const albumName = song.album && !/unknown/i.test(song.album) ? song.album : null
  const genre = song.genre && !/unknown/i.test(song.genre) ? song.genre : null

  return (
    <div
      className="fixed inset-0 mx-auto flex w-full max-w-md touch-none flex-col justify-between gap-2 overflow-hidden px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]"
      {...gesture}
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between">
        <IconBtn label="Close player" onClick={closeOverlay} className="glass size-[46px] text-bm-fg">
          <BackIcon className="size-5" />
        </IconBtn>

        <button
          type="button"
          onClick={() => openSheet({ type: 'output' })}
          className="glass-strong flex min-h-[30px] flex-col items-center justify-center rounded-full px-4 py-1 text-[13px] font-medium text-bm-fg"
        >
          {theme.id === 'teal' && (
            <span className="text-[9px] font-bold tracking-wider text-bm-primary">NOW PLAYING</span>
          )}
          <span className="flex items-center gap-2">
            {theme.id === 'lime' || theme.id === 'minimal' ? (
              <Smartphone className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
            Phone speaker
            {theme.id === 'lime' && <ChevronDown className="size-3" />}
          </span>
        </button>

        <IconBtn label="More options" onClick={() => openSheet({ type: 'player-menu' })} className="glass size-[46px] text-bm-fg">
          <MoreHorizontal className="size-5" />
        </IconBtn>
      </div>

      {/* Album Art */}
      <div ref={artRef} className="flex min-h-0 shrink items-center justify-center pb-3 pt-[5dvh]">
        {artStyle === 'bleed' ? (
          // Terracotta: warm photo that fades into the background behind the controls
          <div className="relative aspect-[4/5] w-[min(86vw,22rem)] max-h-full overflow-hidden rounded-[28px] [mask-image:linear-gradient(black_72%,transparent)]">
            <Cover song={song} className="size-full shadow-2xl" rounded="rounded-[28px]" />
          </div>
        ) : artStyle === 'frame' ? (
          // Teal: square artwork inside a glass frame with a teal edge
          <div className="relative w-[min(86vw,clamp(14rem,36dvh,23rem))]">
            {/* green glass glow around the artwork */}
            <div aria-hidden className="pointer-events-none absolute -inset-[14%] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.55),rgba(45,212,191,0.12)_55%,transparent_72%)] blur-xl" />
            <div className="relative rounded-[36px] border-[3px] border-[#14b8a6]/80 bg-white/45 p-2.5 shadow-[0_18px_40px_-14px_rgba(20,184,166,0.55)] backdrop-blur-md">
              <Cover song={song} className="aspect-square w-full shadow-lg" rounded="rounded-[26px]" />
            </div>
          </div>
        ) : artStyle === 'polaroid' ? (
          // Navy: tilted photo print with a navy tape strip on top
          <div className="relative w-[min(66vw,clamp(10rem,25dvh,15.5rem))] -rotate-6 bg-white p-2.5 pb-8 shadow-[0_18px_36px_-12px_rgba(31,42,107,0.45)]">
            <span aria-hidden className="absolute -top-3 left-3 h-6 w-24 -rotate-12 rounded-sm bg-[#1f2a6b]/90" />
            <Cover song={song} className="aspect-square w-full" rounded="rounded-none" />
          </div>
        ) : cfg.art === 'circle' ? (
          <div className="relative aspect-square max-h-full w-[min(70vw,clamp(10.5rem,26dvh,16.5rem))]">
            {theme.id === 'lime' && <LiveRing />}
            <div data-shape={theme.id} className="glass-ring h-full w-full">
              <Cover
                song={song}
                className={cn('h-full w-full', theme.id === 'lime' && 'bm-spin', !isPlaying && 'bm-paused')}
                rounded="rounded-[inherit]"
              />
            </div>
          </div>
        ) : (
          <Cover
            song={song}
            className="aspect-square max-h-full w-[min(70vw,clamp(10.5rem,26dvh,16.5rem))] shadow-2xl"
            rounded="rounded-3xl"
          />
        )}
      </div>

      {/* Bottom Stack */}
      <div
        className={cn(
          'flex flex-1 shrink-0 flex-col justify-between gap-3',
          theme.id === 'terracotta' &&
            'rounded-[36px] border border-white/75 bg-gradient-to-b from-white/55 via-white/30 to-white/15 px-4 pb-4 pt-4 ring-1 ring-inset ring-white/50 shadow-[0_18px_44px_-18px_rgba(120,50,30,0.4),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-[3px] saturate-150',
        )}
      >
        <div
          className={cn(
            'grid items-center gap-2',
            center ? 'grid-cols-[46px_minmax(0,1fr)_46px] text-center' : 'flex items-start',
          )}
        >
          {center && <span className="size-[46px] shrink-0" aria-hidden />}
          <div className={cn('min-w-0', !center && 'flex-1')}>
            {theme.id === 'lime' && (
              <span className="glass mb-0.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-bm-fg">
                NOW PLAYING
              </span>
            )}
            <h1 className="line-clamp-1 text-balance text-[26px] font-bold leading-tight tracking-tight text-bm-fg">
              {song.title}
            </h1>
            <div
              className={cn(
                'mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-snug text-bm-muted',
                center && 'justify-center',
              )}
            >
              <span className="max-w-full truncate">{song.artist}</span>
              {albumName && (
                <>
                  <span aria-hidden>•</span>
                  <span className="max-w-[12rem] truncate">{albumName}</span>
                </>
              )}
              {genre && (
                <>
                  <span aria-hidden>•</span>
                  <span className="glass-strong rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-snug text-bm-primary">
                    {genre}
                  </span>
                </>
              )}
            </div>
          </div>

          {theme.id === 'minimal' ? (
            <div className="flex gap-1.5">
              <IconBtn
                label="Add to playlist"
                onClick={() => openSheet({ type: 'add-to-playlist', songIds: [song.id] })}
                className="glass size-[46px] text-bm-fg"
              >
                <Plus className="size-5" />
              </IconBtn>
              <IconBtn label="Share" onClick={() => void shareSong(song, showToast)} className="glass size-[46px] text-bm-fg">
                <Share className="size-5" />
              </IconBtn>
            </div>
          ) : (
            <IconBtn
              label={fav ? 'Remove from favourites' : 'Add to favourites'}
              aria-pressed={fav}
              onClick={() => toggleFavourite(song.id)}
              className="glass-strong size-[46px] shrink-0 justify-self-end text-bm-accent"
            >
              <Heart className={cn('size-5', fav ? 'fill-current' : 'text-bm-fg')} />
            </IconBtn>
          )}
        </div>

        <Seek />
        {cfg.volume === 'above' && <VolumeBar />}
        <Transport />
        {cfg.volume === 'below' && <VolumeBar />}
        {cfg.actions.length > 0 && <ActionButtons />}
        {cfg.extra === 'up-next' && <UpNextCard />}
        {cfg.extra === 'lyrics-card' && <LyricsCard />}
        {cfg.extra === 'lyrics-pill' && <LyricsCard pill />}
      </div>
    </div>
  )
}