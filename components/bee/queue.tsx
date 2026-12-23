'use client'

import { cn } from '@/lib/utils'
import { fmtTime } from '@/lib/bee/format'
import { useBee } from '@/lib/bee/store'
import { ArrowDown, ArrowUp, ChevronDown, ListX, X } from 'lucide-react'
import { Cover, EmptyState, EqBars, IconBtn } from './primitives'

export function QueueScreen() {
  const queue = useBee((s) => s.queue)
  const qi = useBee((s) => s.queueIndex)
  const songs = useBee((s) => s.songs)
  const isPlaying = useBee((s) => s.isPlaying)
  const closeOverlay = useBee((s) => s.closeOverlay)
  const moveInQueue = useBee((s) => s.moveInQueue)
  const removeFromQueue = useBee((s) => s.removeFromQueue)
  const clearQueue = useBee((s) => s.clearQueue)
  const playSong = useBee((s) => s.playSong)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <IconBtn label="Close queue" onClick={closeOverlay} className="glass size-10 text-bm-fg">
          <ChevronDown className="size-5" />
        </IconBtn>
        <div className="text-center">
          <h1 className="text-base font-bold text-bm-fg">Queue</h1>
          <p className="text-[11px] text-bm-muted">{Math.max(0, queue.length - qi - 1)} up next</p>
        </div>
        <IconBtn label="Clear up next" onClick={clearQueue} className="glass size-10 text-bm-fg">
          <ListX className="size-4" />
        </IconBtn>
      </div>
      {!queue.length ? (
        <EmptyState icon={<ListX className="size-5" />} title="Queue is empty" body="Play a song or use “Add to queue” from any song menu." />
      ) : (
        <ol className="flex flex-col gap-1.5">
          {queue.map((id, i) => {
            const s = songs.find((x) => x.id === id)
            if (!s) return null
            const current = i === qi
            return (
              <li key={`${id}-${i}`} className={cn('glass flex items-center gap-2 rounded-xl p-1.5', current && 'ring-2 ring-bm-primary', i < qi && 'opacity-50')}>
                <button type="button" onClick={() => void playSong(id, queue)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <Cover song={s} className="size-10" rounded="rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-bm-fg">{s.title}</span>
                    <span className="block truncate text-[11px] text-bm-muted">
                      {current ? 'Now playing' : s.artist} • {fmtTime(s.duration)}
                    </span>
                  </span>
                  {current && <EqBars active={isPlaying} className="mr-1 text-bm-primary" />}
                </button>
                <IconBtn label="Move up" disabled={i === 0} onClick={() => moveInQueue(i, i - 1)} className="size-7 text-bm-fg disabled:opacity-30">
                  <ArrowUp className="size-3.5" />
                </IconBtn>
                <IconBtn label="Move down" disabled={i === queue.length - 1} onClick={() => moveInQueue(i, i + 1)} className="size-7 text-bm-fg disabled:opacity-30">
                  <ArrowDown className="size-3.5" />
                </IconBtn>
                <IconBtn label="Remove from queue" disabled={current} onClick={() => removeFromQueue(i)} className="size-7 text-bm-muted disabled:opacity-30">
                  <X className="size-3.5" />
                </IconBtn>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
