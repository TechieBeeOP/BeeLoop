// Real FFT spectrum bridge for the visualizer.
//
// Native Android: BeeVisualizerPlugin (android-src/com/beeloop/app/) attaches
// android.media.audiofx.Visualizer to BeeLoop's own MediaPlayer session and
// emits "fft" events with 128 bins (0..255). This module keeps the latest
// frame so the canvas loop can read it synchronously every animation frame —
// bars then move with the song's actual beat/rhythm, not a fake animation.
//
// Web / no plugin / permission denied: hasNativeSpectrum() stays false and
// visualizer.tsx falls back to engine.hasSpectrum() (Web Audio analyser,
// when the engine provides it) and finally to the pseudo-beat fallback.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface BeeVisualizerPlugin {
  start(options?: { sessionId?: number }): Promise<{ started: boolean; reason?: string; sessionId?: number }>
  stop(): Promise<void>
  isRunning(): Promise<{ running: boolean; sessionId: number; serviceSessionId: number }>
  addListener(
    eventName: 'fft',
    listenerFunc: (data: { bins: number[]; sessionId: number }) => void,
  ): Promise<PluginListenerHandle>
}

const BeeVisualizer = registerPlugin<BeeVisualizerPlugin>('BeeVisualizer')

const BIN_COUNT = 128
const latest = new Uint8Array(BIN_COUNT)
let lastFrameAt = 0
let listener: PluginListenerHandle | null = null
let starting: Promise<boolean> | null = null
let running = false

/**
 * Start native FFT capture. Safe to call repeatedly (visualizer mount, track
 * change): if already running on the same session it is a no-op; if the
 * player recreated its session, the plugin re-attaches. Resolves false when
 * unavailable (web, permission denied, stale session) — never throws.
 */
export function startNativeSpectrum(sessionId?: number): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(false)
  if (starting) return starting
  starting = (async () => {
    try {
      if (!listener) {
        listener = await BeeVisualizer.addListener('fft', (data) => {
          const bins = data?.bins
          if (!bins || bins.length === 0) return
          const n = Math.min(BIN_COUNT, bins.length)
          for (let i = 0; i < n; i++) latest[i] = Math.max(0, Math.min(255, bins[i] | 0))
          lastFrameAt = performance.now()
        })
      }
      const res = await BeeVisualizer.start(sessionId ? { sessionId } : undefined)
      running = !!res?.started
      if (!running) {
        // eslint-disable-next-line no-console
        console.warn('[BeeVisualizer] not started:', res?.reason ?? 'unknown')
      }
      return running
    } catch (e) {
      running = false
      // eslint-disable-next-line no-console
      console.warn('[BeeVisualizer] start failed:', e)
      return false
    } finally {
      starting = null
    }
  })()
  return starting
}

export async function stopNativeSpectrum(): Promise<void> {
  running = false
  lastFrameAt = 0
  try {
    await listener?.remove()
  } catch {}
  listener = null
  if (!Capacitor.isNativePlatform()) return
  try {
    await BeeVisualizer.stop()
  } catch {}
}

/**
 * True only while real FFT frames are actually arriving (fresh within
 * 300 ms). If the song is paused the Visualizer may stop emitting; the
 * canvas then treats it as no-live-data and bars settle instead of freezing
 * mid-height on a stale frame.
 */
export function hasNativeSpectrum(): boolean {
  return running && lastFrameAt > 0 && performance.now() - lastFrameAt < 300
}

/** Copy the latest 128 FFT bins (0..255, low -> high) into `out`. */
export function readNativeSpectrum(out: Uint8Array): void {
  const n = Math.min(out.length, BIN_COUNT)
  for (let i = 0; i < n; i++) out[i] = latest[i]
  for (let i = n; i < out.length; i++) out[i] = 0
}
