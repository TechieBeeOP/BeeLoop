'use client'

import { cn } from '@/lib/utils'
import { seededBars } from '@/lib/bee/format'
import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'

function useDrag(onChange: (ratio: number) => void, onCommit?: (ratio: number) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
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
        dragging.current = true
        const v = ratioAt(e)
        setDrag(v)
        onChange(v)
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return
        const v = ratioAt(e)
        setDrag(v)
        onChange(v)
      },
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
        if (!dragging.current) return
        dragging.current = false
        const v = ratioAt(e)
        setDrag(null)
        onCommit?.(v)
      },
      onPointerCancel: () => {
        dragging.current = false
        setDrag(null)
      },
      onClick: (e: MouseEvent) => e.stopPropagation(),
    },
  }
}

// Ten even waves across a 400 x 40 box
const WAVE_PATH = `M0 20 Q10 6 20 20 ${Array.from({ length: 19 }, (_, i) => `T${(i + 2) * 20} 20`).join(' ')}`

export function Waveform({
  seed,
  progress,
  onSeek,
  bars = 56,
  height = 44,
  label,
  variant = 'bars',
}: {
  variant?: 'bars' | 'wave' | 'thick' | 'dots'
  seed: string
  progress: number
  onSeek: (r: number) => void
  bars?: number
  height?: number
  label: string
}) {
  const heights = useMemo(() => seededBars(seed, bars), [seed, bars])
  const { ref, drag, handlers } = useDrag(() => {}, onSeek)
  const p = drag ?? progress

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (e.key === 'ArrowRight') onSeek(Math.min(1, progress + 0.03))
    if (e.key === 'ArrowLeft') onSeek(Math.max(0, progress - 0.03))
  }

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
      onKeyDown={onKey}
      className="relative flex w-full cursor-pointer touch-none select-none items-center justify-between outline-none"
      style={{ height }}
    >
      {variant === 'wave' && (
        // Teal: one smooth wavy line
        <>
          {[false, true].map((played) => (
            <svg
              key={String(played)}
              viewBox="0 0 400 40"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full"
              style={{ clipPath: played ? `inset(0 ${(1 - p) * 100}% 0 0)` : undefined }}
              aria-hidden
            >
              <path
                d={WAVE_PATH}
                fill="none"
                stroke={played ? 'var(--bm-wave)' : 'var(--bm-wave-rest)'}
                strokeWidth={4}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ))}
        </>
      )}
      {variant === 'thick' && (
        // Terracotta: a thick flat track
        <div className="h-3 w-full overflow-hidden rounded-full bg-bm-wave-rest">
          <div className="h-full rounded-full bg-bm-wave" style={{ width: `${p * 100}%` }} />
        </div>
      )}
      {variant === 'dots' &&
        // Navy: a row of beads that grow with the song's shape
        heights.filter((_, i) => i % 2 === 0).map((h, i, all) => (
          <span
            key={i}
            className={cn('rounded-full', i / all.length < p ? 'bg-bm-wave' : 'bg-bm-wave-rest')}
            style={{ width: 4 + h * 5, height: 4 + h * 5 }}
          />
        ))}
      {variant === 'bars' &&
        heights.map((h, i) => {
        const played = i / bars < p
        return (
          <span
            key={i}
            className={cn(
              'w-[3px] rounded-full transition-colors duration-200',
              played ? 'bg-bm-wave' : 'bg-bm-wave-rest',
            )}
            style={{
              height: `${Math.max(14, h * 100)}%`,
              boxShadow: played
                ? '0 0 8px color-mix(in srgb, var(--bm-wave) 38%, transparent)'
                : undefined,
            }}
          />
        )
      })}
      <span
        className="glass-thumb pointer-events-none absolute top-1/2 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ring-1 ring-white/75"
        style={{ left: `${p * 100}%` }}
      >
        <span className="size-2 rounded-full bg-bm-wave shadow-sm" />
      </span>
    </div>
  )
}

export function Bar({
  value,
  onChange,
  onCommit,
  label,
  className,
  thumb = true,
  thick = false,
}: {
  value: number
  onChange?: (r: number) => void
  onCommit?: (r: number) => void
  label: string
  className?: string
  thumb?: boolean
  thick?: boolean
}) {
  const { ref, drag, handlers } = useDrag(
    (v) => onChange?.(v),
    (v) => (onCommit ?? onChange)?.(v),
  )
  const v = drag ?? value

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const f = onCommit ?? onChange
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') f?.(Math.min(1, value + 0.05))
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') f?.(Math.max(0, value - 0.05))
  }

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
      onKeyDown={onKey}
      className={cn('relative flex h-5 w-full cursor-pointer touch-none select-none items-center outline-none', className)}
    >
      <div className={cn('w-full overflow-hidden rounded-full bg-bm-wave-rest', thick ? 'h-1.5' : 'h-1')}>
        <div
          className="h-full rounded-full bg-bm-wave"
          style={{
            width: `${v * 100}%`,
            boxShadow: '0 0 6px color-mix(in srgb, var(--bm-wave) 35%, transparent)',
          }}
        />
      </div>
      {thumb && (
        <span
          className="glass-thumb pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-white/75"
          style={{ left: `${v * 100}%` }}
        />
      )}
    </div>
  )
}

export function VerticalBand({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const setFromPointer = (e: PointerEvent) => {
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
        e.stopPropagation()
        if (e.key === 'ArrowUp') onChange(Math.min(max, value + 1))
        if (e.key === 'ArrowDown') onChange(Math.max(min, value - 1))
      }}
      onPointerDown={(e) => {
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        setFromPointer(e)
      }}
      onPointerMove={(e) => {
        if (dragging.current) setFromPointer(e)
      }}
      onPointerUp={() => {
        dragging.current = false
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
      className="relative flex h-40 w-8 cursor-pointer touch-none select-none justify-center outline-none"
    >
      <div className="relative h-full w-1.5 rounded-full bg-bm-wave-rest">
        <div
          className="absolute left-0 w-full rounded-full bg-bm-wave"
          style={{
            bottom: `${Math.min(ratio, mid) * 100}%`,
            height: `${Math.abs(ratio - mid) * 100}%`,
          }}
        />
      </div>
      <span
        className="glass-thumb pointer-events-none absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full ring-1 ring-white/75"
        style={{ bottom: `${ratio * 100}%` }}
      />
    </div>
  )
}
