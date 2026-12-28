'use client'

// Live music visualizer, landscape only. Own dark canvas: it never reads or changes the app theme.
// Bars use REAL frequency data, synchronised with the song:
//   1. Native Android: BeeVisualizerPlugin (android.media.audiofx.Visualizer on the player's
//      audioSessionId) -> lib/bee/spectrum.ts -> readNativeSpectrum() below.
//   2. Web: engine.hasSpectrum/readSpectrum() (Web Audio AnalyserNode), when available.
//   3. Only if neither delivers frames: fast pseudo-beat fallback (NOT song-synced).
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react'
import { ChevronDown, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { artworkDataUrl } from '@/lib/bee/artwork'
import { getEngine } from '@/lib/bee/engine'
import { fmtTime } from '@/lib/bee/format'
import { paletteFor } from '@/lib/bee/palette'
import { hasNativeSpectrum, readNativeSpectrum, startNativeSpectrum, stopNativeSpectrum } from '@/lib/bee/spectrum'
import { useBee, useClock, useCover, useCurrentSong } from '@/lib/bee/store'
import { Cover } from './primitives'

const BARS = 64
const FALLBACK = ['rgb(255,122,64)', 'rgb(255,190,110)', 'rgb(255,70,40)']

export function VisualizerScreen() {
  const song = useCurrentSong()
  const isPlaying = useBee((x) => x.isPlaying)
  const closeOverlay = useBee((x) => x.closeOverlay)
  const seek = useBee((x) => x.seek)
  const prev = useBee((x) => x.prev)
  const next = useBee((x) => x.next)
  const togglePlay = useBee((x) => x.togglePlay)
  const t = useClock((c) => c.currentTime)
  const d = useClock((c) => c.duration) || song?.duration || 0
  const cover = useCover(song)
  const [pal, setPal] = useState<string[]>(FALLBACK)
  const palRef = useRef<string[]>(FALLBACK)
  const playingRef = useRef(isPlaying)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const seekRef = useRef<HTMLDivElement>(null)
  playingRef.current = isPlaying
  palRef.current = pal

  // hide the mini player and the nav while this screen is open (same as the full player)
  useEffect(() => {
    document.body.setAttribute('data-player-open', '')
    return () => document.body.removeAttribute('data-player-open')
  }, [])

  // native FFT capture while this screen is open; re-attach on track change
  // (the player may recreate its audio session for a new song)
  useEffect(() => {
    void startNativeSpectrum()
    return () => {
      void stopNativeSpectrum()
    }
  }, [song?.id])

  // landscape: request the lock where the platform allows it; the layout itself is landscape-only
  useEffect(() => {
    const o = (screen as unknown as { orientation?: { lock?: (x: string) => Promise<void>; unlock?: () => void } }).orientation
    void o?.lock?.('landscape').catch(() => {})
    return () => {
      try {
        o?.unlock?.()
      } catch {}
    }
  }, [])

  // album-art colours on every track change (artwork read from a data URL, cached)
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

  // animation loop: runs only while mounted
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
    let lastTs = 0
    let beatClock = 0
    let bassAvg = 0
    let beatPulse = 0
    const peaks = new Float32Array(BARS)

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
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

    // sparks rising from the base and soft light streaks (decorative, cheap: fixed pool)
    const SPARKS = 70
    const sx = new Float32Array(SPARKS)
    const sy = new Float32Array(SPARKS)
    const sv = new Float32Array(SPARKS)
    for (let k = 0; k < SPARKS; k++) {
      sx[k] = Math.random()
      sy[k] = Math.random()
      sv[k] = 0.3 + Math.random() * 0.7
    }

    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame)
      const dt = lastTs ? Math.min(50, Math.max(1, ts - lastTs)) : 16.7
      lastTs = ts
      const step = dt / 16.7 // 1 = one 60fps frame; keeps motion speed frame-rate independent
      // real data first: native FFT plugin, then web analyser, else fallback
      const nativeLive = hasNativeSpectrum()
      const engineLive = !nativeLive && typeof engine.hasSpectrum === 'function' && engine.hasSpectrum()
      const live = nativeLive || engineLive
      if (nativeLive) readNativeSpectrum(bins)
      else if (engineLive) engine.readSpectrum(bins)
      const playing = playingRef.current
      phase += (playing ? 0.09 : 0.01) * step
      if (playing) beatClock += dt

      // Real-spectrum beat detection: low-frequency energy vs its rolling average.
      if (live && playing) {
        let bass = 0
        for (let k = 1; k <= 8; k++) bass += bins[k] / 255
        bass /= 8
        if (bass > bassAvg * 1.35 && bass > 0.22) beatPulse = 0.7
        bassAvg += (bass - bassAvg) * 0.04 * step
      }
      beatPulse *= Math.pow(0.88, step) // gentle pulse, smooth decay

      for (let i = 0; i < BARS; i++) {
        let target: number
        if (live) {
          // Log-frequency mapping, averaging the bin range each bar covers (real song data).
          const lo = Math.floor(Math.pow(i / BARS, 1.7) * (bins.length - 2)) + 1
          const hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / BARS, 1.7) * (bins.length - 2)) + 1)
          let sum = 0
          let peak = 0
          for (let k = lo; k < hi && k < bins.length; k++) {
            sum += bins[k]
            if (bins[k] > peak) peak = bins[k]
          }
          const v = Math.max(sum / Math.max(1, hi - lo), peak * 0.75) / 255
          target = playing ? Math.min(0.88, Math.pow(Math.max(0, v - 0.08) / 0.92, 0.95) * 0.92 * (1 + beatPulse * 0.08)) : 0.04
        } else if (playing) {
          // Fast pseudo-beat fallback ONLY (not song-synced): ~132 BPM kick + 8th-note hats,
          // per-bar deterministic variation, sharp attack and exponential decay like a real meter.
          const beatMs = 60000 / 132
          const beatPos = (beatClock % beatMs) / beatMs
          const eighthPos = (beatClock % (beatMs / 2)) / (beatMs / 2)
          const beatIndex = Math.floor(beatClock / beatMs)
          const hash = Math.abs(Math.sin(beatIndex * 127.1 + i * 311.7) * 43758.5453) % 1
          const hash2 = Math.abs(Math.sin(beatIndex * 269.5 + i * 183.3) * 28001.8384) % 1
          const kick = Math.exp(-beatPos * 7) * (i < BARS * 0.45 ? 1 : 0.35)
          const hat = Math.exp(-eighthPos * 10) * (i >= BARS * 0.4 ? 0.75 : 0.25)
          const body = 0.18 + 0.5 * hash * Math.exp(-beatPos * 3.5) + 0.28 * hash2 * Math.exp(-eighthPos * 5)
          target = Math.min(1, 0.08 + body + kick * 0.42 + hat * 0.3)
        } else {
          target = 0.04
        }
        // Fast attack, fast-but-visible decay (was 0.55 / 0.14 — the slow, floaty look).
        const rate = target > levels[i] ? 0.55 : 0.18 // Poweramp-like smooth attack/decay, less jumping
        levels[i] += (target - levels[i]) * (1 - Math.pow(1 - rate, step))
        peaks[i] = Math.max(levels[i], peaks[i] * Math.pow(0.97, step))
      }

      // neighbour smoothing: bars move as a wave, not individually jumping
      for (let i = 1; i < BARS - 1; i++) levels[i] = levels[i] * 0.7 + (levels[i - 1] + levels[i + 1]) * 0.15
      ctx.clearRect(0, 0, w, h)
      const [c1, c2, c3] = palRef.current
      const base = h * 0.98

      // soft light streaks sweeping across the horizon
      ctx.lineWidth = 2
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 1 ? c3 : c2
        ctx.globalAlpha = 0.12
        ctx.shadowColor = c2
        ctx.shadowBlur = 24
        ctx.beginPath()
        for (let x = 0; x <= w; x += 12) {
          const y = base - h * (0.28 + 0.06 * k) + Math.sin(x / w * 5 + phase * (0.6 + k * 0.2) + k) * h * 0.07
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0

      // glass tubes
      const gap = w / BARS
      const bw = gap * 0.62
      for (let i = 0; i < BARS; i++) {
        const bh = Math.max(5, levels[i] * h * 0.9)
        const x = i * gap + (gap - bw) / 2
        const y = base - bh
        const g = ctx.createLinearGradient(0, y, 0, base)
        g.addColorStop(0, '#fff4e6')
        g.addColorStop(0.25, c2)
        g.addColorStop(1, c1)
        ctx.shadowColor = c2
        ctx.shadowBlur = 18
        ctx.fillStyle = g
        ctx.beginPath()
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, bw, bh, bw / 2)
        else ctx.rect(x, y, bw, bh)
        ctx.fill()
        ctx.shadowBlur = 0
        // inner specular stripe
        ctx.fillStyle = 'rgba(255,255,255,0.5)'
        ctx.fillRect(x + bw * 0.2, y + bw * 0.6, bw * 0.14, Math.max(0, bh - bw * 1.2))
      }

      // sparks
      for (let k = 0; k < SPARKS; k++) {
        sy[k] -= 0.002 * sv[k] * (playing ? 1.6 : 0.3)
        if (sy[k] < 0) {
          sy[k] = 1
          sx[k] = Math.random()
        }
        const px = sx[k] * w
        const py = base - sy[k] * h * 0.9
        ctx.fillStyle = k % 3 === 0 ? c2 : c3
        ctx.globalAlpha = 0.35 + 0.5 * (1 - sy[k])
        ctx.beginPath()
        ctx.arc(px, py, 1 + sv[k] * 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  const seekFrom = (e: RPE<HTMLDivElement>) => {
    const r = seekRef.current?.getBoundingClientRect()
    if (!r || !d) return
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    seek(ratio * d)
  }

  if (!song) return null
  const [c1, c2, c3] = pal
  const progress = d ? Math.min(1, t / d) : 0
  const aura: CSSProperties = {
    background: `radial-gradient(45% 55% at 50% 30%, color-mix(in srgb, ${c3} 34%, transparent) 0%, transparent 70%),
      radial-gradient(35% 40% at 12% 85%, color-mix(in srgb, ${c1} 20%, transparent) 0%, transparent 70%),
      radial-gradient(35% 40% at 88% 85%, color-mix(in srgb, ${c2} 18%, transparent) 0%, transparent 70%)`,
  }
  // glass panel: translucent body, bright top rim, tinted bottom light, soft shadow
  const panel: CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0.05) 60%, rgba(255,255,255,0.14))',
    backdropFilter: 'blur(18px) saturate(180%)',
    WebkitBackdropFilter: 'blur(18px) saturate(180%)',
    border: '1px solid rgba(255,255,255,0.12)',
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -8px 18px -10px color-mix(in srgb, ${c3} 55%, transparent), 0 24px 48px -22px color-mix(in srgb, ${c3} 60%, transparent)`,
  }
  const btn = 'flex items-center justify-center rounded-full text-white'
  const btnStyle: CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,255,255,0.28), rgba(255,255,255,0.06))',
    backdropFilter: 'blur(14px) saturate(180%)',
    WebkitBackdropFilter: 'blur(14px) saturate(180%)',
    border: '1.5px solid rgba(255,255,255,0.45)',
    boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.6), 0 12px 24px -12px rgba(0,0,0,0.6)',
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#06070c] text-white" style={{ userSelect: 'none' }}>
      <div className="pointer-events-none absolute inset-0" style={aura} aria-hidden />

      {/* portrait is not supported: ask for landscape instead of showing a broken layout */}
      <div className="absolute inset-0 z-[60] hidden flex-col items-center justify-center gap-4 bg-[#06070c] text-center portrait:flex">
        <div className="text-lg font-semibold">Rotate your phone</div>
        <div className="text-sm text-white/60">The visualizer works in landscape only.</div>
      </div>

      <div className="absolute inset-0 hidden landscape:block">
        {/* top bar */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" aria-label="Close visualizer" onClick={closeOverlay} className={`${btn} size-12`} style={btnStyle}>
            <ChevronDown className="size-6" />
          </button>
          <span className="text-[11px] tracking-[0.35em] text-white/55">VISUALIZER</span>
          <span className="size-12" aria-hidden />
        </div>

        {/* artwork in a glass frame, top centre */}
        <div className="absolute left-1/2 top-[11%] h-[40%] -translate-x-1/2" style={{ aspectRatio: '1 / 1' }}>
          <div className="h-full w-full rounded-[36px] p-2.5" style={{ ...panel, boxShadow: `${panel.boxShadow}, 0 0 80px 8px color-mix(in srgb, ${c3} 40%, transparent)` }}>
            <Cover song={song} className="h-full w-full" rounded="rounded-[28px]" />
          </div>
        </div>

        {/* bars across the horizon */}
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-x-0 bottom-[25%] h-[40%] w-full" aria-hidden />

        {/* bottom: no panel/bar at all — only title (left), buttons (centre), progress (right) */}
        <div
          className="absolute inset-x-6 bottom-[max(1rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-6 px-6 py-4"
          style={{ background: 'transparent', border: 'none', boxShadow: 'none', backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.25em]" style={{ color: c2 }}>
              NOW PLAYING
            </p>
            <h1 className="truncate text-[22px] font-semibold leading-tight">{song.title}</h1>
            <p className="truncate text-sm text-white/65">{song.artist}</p>
          </div>

            <div className="mt-2 flex items-center justify-center gap-4">
              <button type="button" aria-label="Previous" onClick={() => void prev()} className={`${btn} size-11`} style={btnStyle}>
                <SkipBack className="size-4 fill-current" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                onClick={() => void togglePlay()}
                className={`${btn} size-13`}
                style={{ ...btnStyle, background: `linear-gradient(160deg, ${c2}, ${c1})`, border: '1.5px solid rgba(255,255,255,0.55)' }}
              >
                {isPlaying ? <Pause className="size-5 fill-current" /> : <Play className="ml-1 size-5 fill-current" />}
              </button>
              <button type="button" aria-label="Next" onClick={() => void next()} className={`${btn} size-11`} style={btnStyle}>
                <SkipForward className="size-4 fill-current" />
              </button>
            </div>
          <div className="w-[46%] min-w-[260px]">
            <div
              ref={seekRef}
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
            <div className="mt-1 flex justify-between text-xs tabular-nums text-white/55">
              <span>{fmtTime(t)}</span>
              <span>{fmtTime(d)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
