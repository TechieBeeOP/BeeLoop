'use client'

// Live ring around the album art (Lime theme). Bars jump with the music:
// real frequency data via the engine's AnalyserNode on web; on native Android (no FFT in the WebView)
// a smooth playback-driven animation is used, so the ring never looks dead.
import { useEffect, useRef } from 'react'
import { getEngine } from '@/lib/bee/engine'
import { useBee } from '@/lib/bee/store'

const BARS = 72

export function LiveRing() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playingRef = useRef(false)
  playingRef.current = useBee((s) => s.isPlaying)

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
    let frame = 0
    let accent = '#c6f500'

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

    let settled = false
    const schedule = () => {
      // while paused and settled, run at ~8 fps instead of every frame
      if (settled && !playingRef.current) raf = window.setTimeout(tick, 120) as unknown as number
      else raf = requestAnimationFrame(tick)
    }
    const tick = () => {
      schedule()
      if (document.hidden) return
      frame++
      if (frame === 1 || frame % 120 === 0) {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--bm-primary').trim()
        if (v) accent = v
      }
      const live = engine.hasSpectrum()
      if (live) engine.readSpectrum(bins)
      const playing = playingRef.current
      phase += playing ? 0.04 : 0.006

      for (let i = 0; i < BARS; i++) {
        let target: number
        if (live) {
          // wrap the spectrum around the ring so the bass sits at the top
          const idx = Math.min(bins.length - 1, Math.floor(Math.pow(Math.abs(i - BARS / 2) / (BARS / 2), 1.4) * bins.length))
          target = bins[idx] / 255
        } else {
          target = playing
            ? 0.14 + 0.62 * Math.abs(Math.sin(phase * 1.9 + i * 0.37) * Math.cos(phase * 0.8 + i * 0.19))
            : 0.04
        }
        levels[i] += (target - levels[i]) * (target > levels[i] ? 0.6 : 0.16)
      }

      settled = !playing && levels.every((l) => l < 0.06)
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const inner = Math.min(w, h) * 0.3 // radius of the artwork circle inside the canvas
      const maxLen = Math.min(w, h) * 0.2
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.max(2, (2 * Math.PI * inner) / BARS * 0.42)
      ctx.strokeStyle = 'rgba(0,0,0,0.14)'
      ctx.beginPath()
      for (let i = 0; i < BARS; i++) {
        if (levels[i] > 0.2) continue
        const a = (i / BARS) * Math.PI * 2 - Math.PI / 2
        const len = 4 + levels[i] * maxLen
        ctx.moveTo(cx + Math.cos(a) * (inner + 6), cy + Math.sin(a) * (inner + 6))
        ctx.lineTo(cx + Math.cos(a) * (inner + 6 + len), cy + Math.sin(a) * (inner + 6 + len))
      }
      ctx.stroke()
      ctx.strokeStyle = accent
      ctx.beginPath()
      for (let i = 0; i < BARS; i++) {
        if (levels[i] <= 0.2) continue
        const a = (i / BARS) * Math.PI * 2 - Math.PI / 2
        const len = 4 + levels[i] * maxLen
        ctx.moveTo(cx + Math.cos(a) * (inner + 6), cy + Math.sin(a) * (inner + 6))
        ctx.lineTo(cx + Math.cos(a) * (inner + 6 + len), cy + Math.sin(a) * (inner + 6 + len))
      }
      ctx.stroke()
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(raf)
      ro.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute -inset-[22%] h-[144%] w-[144%]" />
}
