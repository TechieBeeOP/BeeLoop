import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { getAudio } from './db'
import { notificationArtwork } from './artwork'
import { synthTrack } from './synth'
import type { EqState, Song } from './types'

export const EQ_BANDS = [60, 150, 400, 1000, 2400, 6000, 12000, 16000]
export const EQ_LABELS = ['60Hz', '150Hz', '400Hz', '1kHz', '2.4kHz', '6kHz', '12kHz', '16kHz']

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0],
  Pop: [-1, 2, 4, 4, 2, 0, -1, -1],
  Rock: [5, 3, -1, -2, 1, 3, 5, 5],
  Jazz: [3, 2, 1, 2, -1, -1, 1, 3],
  Classical: [4, 3, -1, -1, 0, 2, 3, 4],
  'Bass Boost': [7, 5, 2, 0, 0, 0, 0, 0],
  Vocal: [-2, -1, 2, 4, 4, 2, 0, -1],
}

export const DEFAULT_EQ: EqState = { enabled: true, bands: [...EQ_PRESETS.Flat], bass: 0, virtualizer: 0, preset: 'Flat' }

/* ---------- native (Android) player bridge ---------- */

export interface NativeQueueTrack {
  id: string
  source: 'uri' | 'file'
  value: string
  title: string
  artist: string
  album: string
  duration: number
}

interface BeePlayerPlugin {
  hasFile(o: { id: string }): Promise<{ exists: boolean; path: string }>
  writeFile(o: { id: string; base64: string }): Promise<{ path: string }>
  open(o: { id?: string; source: 'uri' | 'file'; value: string; title: string; artist: string; album: string; duration: number; artwork?: string }): Promise<void>
  setQueue(o: { tracks: NativeQueueTrack[]; index: number }): Promise<void>
  setRepeat(o: { mode: 'off' | 'all' | 'one' }): Promise<void>
  play(): Promise<void>
  pause(): Promise<void>
  stop(): Promise<void>
  seek(o: { ms: number }): Promise<void>
  setVolume(o: { value: number }): Promise<void>
  setEq(o: { enabled: boolean; bands: number[]; bass: number; virtualizer: number }): Promise<void>
  addListener(
    event: 'timeupdate' | 'loaded' | 'playstate' | 'ended' | 'control' | 'trackchanged',
    cb: (d: Record<string, unknown>) => void,
  ): Promise<PluginListenerHandle>
}

const BeePlayer = registerPlugin<BeePlayerPlugin>('BeePlayer')
const NATIVE = Capacitor.isNativePlatform()

/** Same events and fields as HTMLAudioElement, so store.ts works unchanged. Fed by the native service. */
class NativeAudio extends EventTarget {
  currentTime = 0
  duration = 0
  paused = true
  src = ''
  private wired = false

  wire() {
    if (this.wired) return
    this.wired = true
    void BeePlayer.addListener('timeupdate', (d) => {
      this.currentTime = Number(d.position) || 0
      if (Number(d.duration)) this.duration = Number(d.duration)
      this.paused = !d.playing
      this.emit('timeupdate')
    })
    void BeePlayer.addListener('loaded', (d) => {
      this.duration = Number(d.duration) || 0
      this.emit('loadedmetadata')
    })
    void BeePlayer.addListener('playstate', (d) => {
      this.paused = !d.playing
      this.emit(d.playing ? 'play' : 'pause')
    })
    void BeePlayer.addListener('ended', () => {
      this.paused = true
      this.emit('ended')
    })
    void BeePlayer.addListener('control', (d) => {
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('bee-control', { detail: d.action }))
    })
    void BeePlayer.addListener('trackchanged', (d) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bee-trackchanged', { detail: { id: String(d.id ?? ''), index: Number(d.index ?? -1) } }))
      }
    })
  }

  private emit(type: string) {
    this.dispatchEvent(new Event(type))
  }
}

async function blobToBase64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer())
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(s)
}

/* ---------- audio engine ---------- */

class AudioEngine {
  audio: HTMLAudioElement
  private native: NativeAudio | null = null
  private ctx: AudioContext | null = null
  private filters: BiquadFilterNode[] = []
  private bassNode: BiquadFilterNode | null = null
  private wide: { ll: GainNode; lr: GainNode; rl: GainNode; rr: GainNode } | null = null
  private master: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private urls = new Map<string, string>()
  private volume = 0.8
  private eq: EqState = DEFAULT_EQ

  constructor() {
    if (NATIVE) {
      const n = new NativeAudio()
      n.wire()
      this.native = n
      this.audio = n as unknown as HTMLAudioElement
    } else {
      this.audio = new Audio()
      this.audio.preload = 'auto'
    }
  }

  private ensureGraph() {
    if (NATIVE) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const src = ctx.createMediaElementSource(this.audio)
    this.filters = EQ_BANDS.map((f, i) => {
      const b = ctx.createBiquadFilter()
      b.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking'
      b.frequency.value = f
      b.Q.value = 1.1
      return b
    })
    this.bassNode = ctx.createBiquadFilter()
    this.bassNode.type = 'lowshelf'
    this.bassNode.frequency.value = 110
    const splitter = ctx.createChannelSplitter(2)
    const merger = ctx.createChannelMerger(2)
    const g = () => ctx.createGain()
    this.wide = { ll: g(), lr: g(), rl: g(), rr: g() }
    this.master = ctx.createGain()
    let node: AudioNode = src
    for (const f of this.filters) {
      node.connect(f)
      node = f
    }
    node.connect(this.bassNode)
    this.bassNode.connect(splitter)
    splitter.connect(this.wide.ll, 0)
    splitter.connect(this.wide.lr, 0)
    splitter.connect(this.wide.rr, 1)
    splitter.connect(this.wide.rl, 1)
    this.wide.ll.connect(merger, 0, 0)
    this.wide.rl.connect(merger, 0, 0)
    this.wide.rr.connect(merger, 0, 1)
    this.wide.lr.connect(merger, 0, 1)
    merger.connect(this.master)
    this.master.connect(ctx.destination)
    // read-only tap for the visualizer: the analyser has no output, so sound is unchanged
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 256
    this.analyser.smoothingTimeConstant = 0.8
    this.master.connect(this.analyser)
    this.ctx = ctx
    this.applyEq(this.eq)
    this.setVolume(this.volume)
  }

  /** True when raw frequency data is available (web audio). Native Android returns false. */
  hasSpectrum(): boolean {
    return this.analyser !== null
  }

  /** Fills `out` with 0-255 frequency magnitudes. Only call when hasSpectrum() is true. */
  readSpectrum(out: Uint8Array<ArrayBuffer>): void {
    this.analyser?.getByteFrequencyData(out)
  }

  applyEq(eq: EqState) {
    this.eq = eq
    if (NATIVE) {
      void BeePlayer.setEq({ enabled: eq.enabled, bands: eq.bands, bass: eq.bass, virtualizer: eq.virtualizer }).catch(() => {})
      return
    }
    if (!this.ctx || !this.wide || !this.bassNode) return
    const t = this.ctx.currentTime
    this.filters.forEach((f, i) => f.gain.setTargetAtTime(eq.enabled ? eq.bands[i] : 0, t, 0.05))
    this.bassNode.gain.setTargetAtTime(eq.enabled ? (eq.bass / 100) * 14 : 0, t, 0.05)
    const w = eq.enabled ? (eq.virtualizer / 100) * 0.7 : 0
    this.wide.ll.gain.setTargetAtTime(1 + w, t, 0.05)
    this.wide.rr.gain.setTargetAtTime(1 + w, t, 0.05)
    this.wide.lr.gain.setTargetAtTime(-w, t, 0.05)
    this.wide.rl.gain.setTargetAtTime(-w, t, 0.05)
  }

  setVolume(v: number) {
    this.volume = v
    if (NATIVE) {
      void BeePlayer.setVolume({ value: v }).catch(() => {})
      return
    }
    if (this.master) {
      this.master.gain.value = v
      this.audio.volume = 1
    } else {
      this.audio.volume = v
    }
  }

  async resolveUrl(song: Song): Promise<string | null> {
    const cached = this.urls.get(song.id)
    if (cached) return cached
    if (song.deviceUri) {
      const url = Capacitor.convertFileSrc(song.deviceUri)
      this.urls.set(song.id, url)
      return url
    }
    let blob: Blob | undefined
    if (song.isSample) blob = synthTrack(song.sampleSeed ?? 1, song.duration || 40)
    else blob = await getAudio(song.id)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    this.urls.set(song.id, url)
    return url
  }

  /** Android: returns the file the native player should open. Copies the audio to the app cache once. */
  private async resolveNativeSource(song: Song): Promise<{ source: 'uri' | 'file'; value: string } | null> {
    if (song.deviceUri) return { source: 'uri', value: song.deviceUri }
    const cached = this.urls.get(song.id)
    if (cached) return { source: 'file', value: cached }
    const has = await BeePlayer.hasFile({ id: song.id })
    if (has.exists) {
      this.urls.set(song.id, has.path)
      return { source: 'file', value: has.path }
    }
    let blob: Blob | undefined
    if (song.isSample) blob = synthTrack(song.sampleSeed ?? 1, song.duration || 40)
    else blob = await getAudio(song.id)
    if (!blob) return null
    const written = await BeePlayer.writeFile({ id: song.id, base64: await blobToBase64(blob) })
    this.urls.set(song.id, written.path)
    return { source: 'file', value: written.path }
  }

  /** Returns a native source only if it is already directly playable (no file encoding). */
  getCachedNativeSource(song: Song): { source: 'uri' | 'file'; value: string } | null {
    if (song.deviceUri) return { source: 'uri', value: song.deviceUri }
    const cached = this.urls.get(song.id)
    if (cached && !cached.startsWith('blob:')) return { source: 'file', value: cached }
    return null
  }

  syncQueue(tracks: NativeQueueTrack[], index: number) {
    if (!NATIVE) return
    void BeePlayer.setQueue({ tracks, index }).catch(() => {})
  }

  syncRepeat(mode: 'off' | 'all' | 'one') {
    if (!NATIVE) return
    void BeePlayer.setRepeat({ mode }).catch(() => {})
  }

  forget(id: string) {
    const u = this.urls.get(id)
    if (u && !NATIVE) URL.revokeObjectURL(u)
    this.urls.delete(id)
  }

  async load(song: Song, cover?: string) {
    if (NATIVE && this.native) {
      const src = await this.resolveNativeSource(song)
      if (!src) return false
      const artwork = await notificationArtwork(song.id, cover ?? song.cover)
      if (this.native.src !== src.value) {
        this.native.currentTime = 0
        this.native.paused = true
      }
      this.native.src = src.value
      await BeePlayer.open({
        id: song.id,
        source: src.source,
        value: src.value,
        title: song.title,
        artist: song.artist,
        album: song.album,
        duration: song.duration,
        artwork,
      })
      return true
    }
    const url = await this.resolveUrl(song)
    if (!url) return false
    this.audio.src = url
    return true
  }

  async play() {
    if (NATIVE) {
      await BeePlayer.play().catch(() => {})
      return true
    }
    this.ensureGraph()
    try {
      await this.audio.play()
      return true
    } catch {
      return false
    }
  }

  pause() {
    if (NATIVE) {
      void BeePlayer.pause().catch(() => {})
      return
    }
    this.audio.pause()
  }

  stop() {
    if (NATIVE && this.native) {
      void BeePlayer.stop().catch(() => {})
      this.native.src = ''
      this.native.paused = true
      return
    }
    this.audio.pause()
    this.audio.removeAttribute('src')
    this.audio.load()
  }

  seek(t: number) {
    if (!Number.isFinite(t)) return
    if (NATIVE && this.native) {
      this.native.currentTime = Math.max(0, t)
      void BeePlayer.seek({ ms: Math.max(0, t) * 1000 }).catch(() => {})
      return
    }
    this.audio.currentTime = Math.max(0, t)
  }
}

let instance: AudioEngine | null = null
export function getEngine() {
  if (!instance) instance = new AudioEngine()
  return instance
}
