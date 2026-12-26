'use client'

// Live music visualizer. Its own dark canvas: it never reads or changes the app theme.
// Bars use real frequency data (Web Audio AnalyserNode) when available. On native Android,
// where raw FFT is not exposed to the WebView, a smooth playback-driven animation is used instead.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react'
import { ChevronDown, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { artworkDataUrl } from '@/lib/bee/artwork'
import { getEngine } from '@/lib/bee/engine'
import { fmtTime } from '@/lib/bee/format'
import { paletteFor } from '@/lib/bee/palette'
import { useBee, useClock, useCover, useCurrentSong } from '@/lib/bee/store'
import { Cover } from './primitives'

const BARS = 56
const FALLBACK = ['rgb(255,122,64)', 'rgb(255,190,110)', 'rgb(255,70,40)']

export function VisualizerScreen() {
  const song = useCurrentSong()
  const s = useBee()
  const t = useClock((c) => c.currentTime)
  const d = useClock((c) => c.duration) || song?.duration || 0
  const cover = useCover(song)
  const [pal, setPal] = useState<string[]>(FALLBACK)
  const palRef = useRef<string[]>(FALLBACK)
  const playingRef = useRef(s.isPlaying)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  playingRef.current = s.isPlaying
  palRef.current = pal

  // album-art colours on every track change (cached artwork data, so no repeated loads)
  useEffect(() => {
    let alive = true
    if (!song || !cover) {
      setPal(FALLBACK)
      return
    }
    void artworkDataUrl(song.id, cover).then((data) => {
      if (!alive || !data) return
      void paletteFor(data).then((p) => {
        if (alive) setPal(p)
      })
    })
    return () => {
      alive = false
    }
  }, [song?.id, cover])

  // animation loop: draws only while this screen is mounted; stops on unmount
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const engine = getEngine()
    const bins = new Uint8Array(128)
    const levels = new Float32Array(BARS)
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let phase = 0

    const size = () => {
      dpr = window.devicePixelRatio || 1
      const r = canvas.getBoundingClientRect()
      w = r.width
      h = r.height
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const ro = new ResizeObserver(size)
    ro.observe(canvas)
    size()

    const frame = () => {
      raf = requestAnimationFrame(frame)
      const live = engine.hasSpectrum()
      if (live) engine.readSpectrum(bins)
      phase += playingRef.current ? 0.035 : 0.006
      for (let i = 0; i < BARS; i++) {
        let target: number
        if (live) {
          const idx = Math.min(bins.length - 1, Math.floor(Math.pow(i / BARS, 1.6) * bins.length))
          target = bins[idx] / 255
        } else {
          target = playingRef.current
            ? 0.16 + 0.6 * Math.abs(Math.sin(phase * 1.7 + i * 0.45) * Math.cos(phase * 0.9 + i * 0.21))
            : 0.05
        }
        levels[i] += (target - levels[i]) * (target > levels[i] ? 0.55 : 0.14)
      }

      ctx.clearRect(0, 0, w, h)
      const [c1, c2, c3] = palRef.current
      const base = h * 0.92
      const gap = w / BARS
      const bw = gap * 0.56
      const grad = ctx.createLinearGradient(0, base - h * 0.7, 0, base)
      grad.addColorStop(0, c2)
      grad.addColorStop(1, c1)
      ctx.shadowColor = c3
      ctx.shadowBlur = 16
      ctx.fillStyle = grad
      for (let i = 0; i < BARS; i++) {
        const bh = Math.max(3, levels[i] * h * 0.78)
        const x = i * gap + (gap - bw) / 2
        ctx.beginPath()
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, base - bh, bw, bh, bw / 2)
        else ctx.rect(x, base - bh, bw, bh)
        ctx.fill()
      }
      ctx.shadowBlur = 0
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  const seekFrom = (e: RPE<HTMLDivElement>) => {
    const r = barRef.current?.getBoundingClientRect()
    if (!r || !d) return
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    s.seek(ratio * d)
  }

  const [c1, c2, c3] = pal
  const aura: CSSProperties = {
    background: `radial-gradient(70% 55% at 50% 42%, color-mix(in srgb, ${c3} 38%, transparent) 0%, transparent 70%),
      radial-gradient(60% 40% at 15% 80%, color-mix(in srgb, ${c1} 22%, transparent) 0%, transparent 70%),
      radial-gradient(60% 40% at 85% 75%, color-mix(in srgb, ${c2} 20%, transparent) 0%, transparent 70%)`,
  }
  const glass =
    'flex items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)]'
  const progress = d ? Math.min(1, t / d) : 0

  if (!song) return null
  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#06070c] text-white" style={{ userSelect: 'none' }}>
      <div className="pointer-events-none absolute inset-0" style={aura} aria-hidden />

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" aria-label="Close visualizer" onClick={s.closeOverlay} className={`${glass} size-12`}>
          <ChevronDown className="size-6" />
        </button>
        <span className="text-xs tracking-[0.3em] text-white/60">VISUALIZER</span>
        <span className="size-12" aria-hidden />
      </div>

      {/* centred artwork with an aura */}
      <div className="absolute left-1/2 top-[13%] -translate-x-1/2">
        <div
          className="rounded-[28px] p-1.5"
          style={{ boxShadow: `0 0 90px 10px color-mix(in srgb, ${c3} 45%, transparent)`, background: 'rgba(255,255,255,0.06)' }}
        >
          <Cover song={song} className="aspect-square w-[min(56vw,240px)]" rounded="rounded-[24px]" />
        </div>
      </div>

      {/* bars across the horizon */}
      <canvas ref={canvasRef} className="absolute inset-x-0 bottom-[28%] h-[38%] w-full" aria-hidden />

      {/* bottom: info, seek, controls */}
      <div className="absolute inset-x-0 bottom-0 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-[11px] font-semibold tracking-[0.2em]" style={{ color: c2 }}>
          NOW PLAYING
        </p>
        <h1 className="truncate text-[26px] font-semibold leading-tight">{song.title}</h1>
        <p className="truncate text-sm text-white/65">{song.artist}</p>

        <div className="mt-4">
          <div
            ref={barRef}
            role="slider"
            aria-label="Seek"
            aria-valuenow={Math.round(progress * 100)}
            className="relative h-2 w-full cursor-pointer touch-none rounded-full bg-white/15"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              seekFrom(e)
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) seekFrom(e)
            }}
          >
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${progress * 100}%`, background: `linear-gradient(90deg, ${c1}, ${c2})` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs tabular-nums text-white/55">
            <span>{fmtTime(t)}</span>
            <span>{fmtTime(d)}</span>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-6">
          <button type="button" aria-label="Previous" onClick={() => void s.prev()} className={`${glass} size-14`}>
            <SkipBack className="size-6 fill-current" />
          </button>
          <button
            type="button"
            aria-label={s.isPlaying ? 'Pause' : 'Play'}
            onClick={() => void s.togglePlay()}
            className={`${glass} size-20`}
            style={{ background: `linear-gradient(135deg, ${c1}, ${c2})`, borderColor: 'rgba(255,255,255,0.3)' }}
          >
            {s.isPlaying ? <Pause className="size-8 fill-current" /> : <Play className="ml-1 size-8 fill-current" />}
          </button>
          <button type="button" aria-label="Next" onClick={() => void s.next()} className={`${glass} size-14`}>
            <SkipForward className="size-6 fill-current" />
          </button>
        </div>
      </div>
    </div>
  )
}
