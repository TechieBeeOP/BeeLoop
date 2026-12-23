'use client'

import { cn } from '@/lib/utils'
import { seededBars } from '@/lib/bee/format'
import { useMemo, useRef, useState, type PointerEvent } from 'react'

function useDrag(onChange: (ratio: number) => void, onCommit?: (ratio: number) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const ratioAt = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
  }
  return {
    ref,
    drag,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        const v = ratioAt(e)
        setDrag(v)
        onChange(v)
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (drag === null) return
        const v = ratioAt(e)
        setDrag(v)
        onChange(v)
      },
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
        if (drag === null) return
        const v = ratioAt(e)
        setDrag(null)
        onCommit?.(v)
      },
      onClick: (e: React.MouseEvent) => e.stopPropagation(),
    },
  }
}

export function Waveform({ seed, progress, onSeek, bars = 56, height = 44, label }: { seed: string; progress: number; onSeek: (r: number) => void; bars?: number; height?: number; label: string }) {
  const heights = useMemo(() => seededBars(seed, bars), [seed, bars])
  const { ref, drag, handlers } = useDrag(() => {}, onSeek)
  const p = drag ?? progress
  return (
    <div
      ref={ref}
      {...handlers}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onSeek(Math.min(1, progress + 0.03))
        if (e.key === 'ArrowLeft') onSeek(Math.max(0, progress - 0.03))
      }}
      className="relative flex w-full cursor-pointer touch-none select-none items-center justify-between outline-none"
      style={{ height }}
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-full transition-colors', i / bars < p ? 'bg-bm-wave' : 'bg-bm-wave-rest')}
          style={{ height: `${h * 100}%` }}
        />
      ))}
      <span
        className="pointer-events-none absolute top-1/2 flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-bm-wave bg-white/40 shadow-md backdrop-blur-md"
        style={{ left: `${p * 100}%` }}
      >
        <span className="size-1.5 rounded-full bg-bm-wave" />
      </span>
    </div>
  )
}

export function Bar({ value, onChange, onCommit, label, className, thumb = true, thick = false }: { value: number; onChange?: (r: number) => void; onCommit?: (r: number) => void; label: string; className?: string; thumb?: boolean; thick?: boolean }) {
  const { ref, drag, handlers } = useDrag((v) => onChange?.(v), (v) => (onCommit ?? onChange)?.(v))
  const v = drag ?? value
  return (
    <div
      ref={ref}
      {...handlers}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      onKeyDown={(e) => {
        const f = onCommit ?? onChange
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') f?.(Math.min(1, value + 0.05))
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') f?.(Math.max(0, value - 0.05))
      }}
      className={cn('relative flex h-5 w-full cursor-pointer touch-none select-none items-center outline-none', className)}
    >
      <div className={cn('w-full overflow-hidden rounded-full bg-bm-wave-rest', thick ? 'h-1.5' : 'h-1')}>
        <div className="h-full rounded-full bg-bm-wave" style={{ width: `${v * 100}%` }} />
      </div>
      {thumb && (
        <span className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bm-surface-2 bg-bm-wave shadow" style={{ left: `${v * 100}%` }} />
      )}
    </div>
  )
}

export function VerticalBand({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const set = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const ratio = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    onChange(Math.round(min + ratio * (max - min)))
  }
  const ratio = (value - min) / (max - min)
  const mid = (0 - min) / (max - min)
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') onChange(Math.min(max, value + 1))
        if (e.key === 'ArrowDown') onChange(Math.max(min, value - 1))
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setActive(true)
        set(e)
      }}
      onPointerMove={(e) => active && set(e)}
      onPointerUp={() => setActive(false)}
      className="relative flex h-40 w-8 cursor-pointer touch-none select-none justify-center outline-none"
    >
      <div className="relative h-full w-1.5 rounded-full bg-bm-wave-rest">
        <div
          className="absolute left-0 w-full rounded-full bg-bm-wave"
          style={{ bottom: `${Math.min(ratio, mid) * 100}%`, height: `${Math.abs(ratio - mid) * 100}%` }}
        />
      </div>
      <span className="pointer-events-none absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-bm-surface-2 bg-bm-wave shadow-md" style={{ bottom: `${ratio * 100}%` }} />
    </div>
  )
}
