import { Capacitor } from '@capacitor/core'
import { getAudio } from './db'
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

class AudioEngine {
  audio: HTMLAudioElement
  private ctx: AudioContext | null = null
  private filters: BiquadFilterNode[] = []
  private bassNode: BiquadFilterNode | null = null
  private wide: { ll: GainNode; lr: GainNode; rl: GainNode; rr: GainNode } | null = null
  private master: GainNode | null = null
  private urls = new Map<string, string>()
  private volume = 0.8
  private eq: EqState = DEFAULT_EQ

  constructor() {
    this.audio = new Audio()
    this.audio.preload = 'auto'
  }

  private ensureGraph() {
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
    this.ctx = ctx
    this.applyEq(this.eq)
    this.setVolume(this.volume)
  }

  applyEq(eq: EqState) {
    this.eq = eq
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

  forget(id: string) {
    const u = this.urls.get(id)
    if (u) URL.revokeObjectURL(u)
    this.urls.delete(id)
  }

  async load(song: Song) {
    const url = await this.resolveUrl(song)
    if (!url) return false
    this.audio.src = url
    return true
  }

  async play() {
    this.ensureGraph()
    try {
      await this.audio.play()
      return true
    } catch {
      return false
    }
  }

  pause() {
    this.audio.pause()
  }

  stop() {
    this.audio.pause()
    this.audio.removeAttribute('src')
    this.audio.load()
  }

  seek(t: number) {
    if (Number.isFinite(t)) this.audio.currentTime = Math.max(0, t)
  }
}

let instance: AudioEngine | null = null
export function getEngine() {
  if (!instance) instance = new AudioEngine()
  return instance
}
