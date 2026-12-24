'use client'

// Minimal White theme: flat white player
import { useRef } from 'react'
import { ChevronDown, CirclePlus, ListMusic, MessageSquareText, Moon, MoreHorizontal, Pause, Play, Repeat, Repeat1, Share2, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Speaker } from 'lucide-react'
import { fmtTime } from '@/lib/bee/format'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import { Cover, IconBtn } from './primitives'
import { Bar } from './seek'
import { shareSong } from './share'
import { VolumeBar } from './player'
import { useGesture } from './gesture'

export function MinimalPlayer() {
  const song = useCurrentSong()
  const s = useBee()
  const t = useClock((c) => c.currentTime)
  const d = useClock((c) => c.duration) || song?.duration || 0
  const artRef = useRef<HTMLDivElement>(null)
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
  const flat = 'mn-btn rounded-full flex size-12 items-center justify-center text-[#0c0c0c]'
  const circle = 'mn-btn flex size-[52px] items-center justify-center rounded-full border border-[#e5e7eb]'
  const side = 'mn-btn flex size-[52px] items-center justify-center rounded-full border border-[#e5e7eb] bg-[#f3f4f6]'
  const actions = [
    { label: 'Sleep', icon: Moon, on: () => s.openSheet({ type: 'sleep' }) },
    { label: 'Equalizer', icon: SlidersHorizontal, on: () => s.openOverlay({ name: 'equalizer' }) },
    { label: 'Lyrics', icon: MessageSquareText, on: () => s.openOverlay({ name: 'lyrics' }) },
    { label: 'Queue', icon: ListMusic, on: () => s.openOverlay({ name: 'queue' }) },
  ]

  return (
    <div className="mn-player fixed inset-0 touch-none overflow-y-auto bg-white text-[#0c0c0c]" {...gesture}>
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-between gap-3 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <IconBtn label="Close player" onClick={s.closeOverlay} className={flat}><ChevronDown className="size-6" strokeWidth={3} /></IconBtn>
          <button type="button" onClick={() => s.openSheet({ type: 'output' })} className="mn-btn flex h-8 items-center gap-2 rounded-full border border-[#e5e7eb] px-4 text-[13px] font-semibold"><Speaker className="size-4" /> Phone speaker</button>
          <IconBtn label="More options" onClick={() => s.openSheet({ type: 'player-menu' })} className={flat}><MoreHorizontal className="size-6" strokeWidth={3} /></IconBtn>
        </div>

        <div ref={artRef} className="px-[18px]">
          <Cover song={song} className="aspect-square w-full shadow-[0_14px_36px_-10px_rgba(0,0,0,0.3)]" rounded="rounded-[18px]" />
        </div>

        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[26px] font-bold leading-tight">{song.title}</h1>
            <p className="truncate text-[13px] text-[#6b7280]">{song.artist} · {song.album}</p>
          </div>
          <IconBtn label="Add to playlist" onClick={() => s.openSheet({ type: 'add-to-playlist', songIds: [song.id] })} className={circle}><CirclePlus className="size-5" strokeWidth={2.5} /></IconBtn>
          <IconBtn label="Share" onClick={() => void shareSong(song, s.showToast)} className={circle}><Share2 className="size-5" strokeWidth={2.5} /></IconBtn>
        </div>

        <div>
          <Bar value={d ? t / d : 0} onCommit={(r) => s.seek(r * d)} label="Seek" />
          <div className="mt-1 flex justify-between text-xs tabular-nums text-[#6b7280]"><span>{fmtTime(t)}</span><span>-{fmtTime(d - t)}</span></div>
        </div>

        <div className="flex items-center justify-between px-6">
          <IconBtn label="Shuffle" aria-pressed={s.shuffle} onClick={s.toggleShuffle} className="relative flex size-9 items-center justify-center">
            <Shuffle className="size-5" strokeWidth={2.5} />
            {s.shuffle && <span className="absolute bottom-0 size-1 rounded-full bg-[#0c0c0c]" />}
          </IconBtn>
          <IconBtn label="Previous" onClick={() => void s.prev()} className={side}><SkipBack className="size-5 fill-current" /></IconBtn>
          <IconBtn label={s.isPlaying ? 'Pause' : 'Play'} onClick={() => void s.togglePlay()} className="flex size-[68px] items-center justify-center rounded-full bg-[#0c0c0c] text-white shadow-lg">
            {s.isPlaying ? <Pause className="size-7 fill-current" /> : <Play className="ml-1 size-7 fill-current" />}
          </IconBtn>
          <IconBtn label="Next" onClick={() => void s.next()} className={side}><SkipForward className="size-5 fill-current" /></IconBtn>
          <IconBtn label="Repeat" onClick={s.cycleRepeat} className="relative flex size-9 items-center justify-center">
            {s.repeat === 'one' ? <Repeat1 className="size-5" strokeWidth={2.5} /> : <Repeat className="size-5" strokeWidth={2.5} />}
            {s.repeat !== 'off' && <span className="absolute bottom-0 size-1 rounded-full bg-[#0c0c0c]" />}
          </IconBtn>
        </div>

        <VolumeBar />

        <div className="flex justify-between">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.on} className="mn-card flex w-[72px] flex-col items-center gap-1.5 rounded-2xl py-2 text-xs">
              <a.icon className="size-6" strokeWidth={2.5} />
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
