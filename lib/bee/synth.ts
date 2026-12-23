// Generates short royalty-free sample tracks in the browser as WAV blobs so the demo library plays offline.
const RATE = 22050

const PROGRESSIONS = [
  [57, 53, 60, 55],
  [50, 55, 52, 57],
  [53, 50, 55, 48],
  [52, 48, 55, 50],
  [55, 52, 48, 50],
  [48, 57, 53, 55],
]

function midi(n: number) {
  return 440 * Math.pow(2, (n - 69) / 12)
}

export function synthTrack(seed: number, seconds: number): Blob {
  const total = Math.floor(RATE * seconds)
  const data = new Float32Array(total)
  const prog = PROGRESSIONS[(seed - 1) % PROGRESSIONS.length]
  const bpm = 78 + seed * 7
  const beat = 60 / bpm
  const bar = beat * 4

  for (let i = 0; i < total; i++) {
    const t = i / RATE
    const barIdx = Math.floor(t / bar) % prog.length
    const root = prog[barIdx]
    const chord = [root, root + 4 - (barIdx % 2), root + 7]
    let s = 0
    for (const n of chord) {
      const f = midi(n)
      s += Math.sin(2 * Math.PI * f * t) * 0.05 + Math.sin(2 * Math.PI * f * 2 * t) * 0.01
    }
    const step = beat / 2
    const stepIdx = Math.floor(t / step)
    const stepT = t - stepIdx * step
    const arpNote = chord[stepIdx % 3] + 12 + ((stepIdx >> 2) % 2) * 12
    s += Math.sin(2 * Math.PI * midi(arpNote) * t) * Math.exp(-stepT * 6) * 0.12
    const beatT = t % beat
    const beatIdx = Math.floor(t / beat)
    if (beatIdx % 2 === 0) s += Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-beatT * 30)) * beatT) * Math.exp(-beatT * 9) * 0.35
    if (beatIdx % 2 === 1 && seed % 2 === 0) s += (Math.random() * 2 - 1) * Math.exp(-beatT * 25) * 0.06
    s += (Math.random() * 2 - 1) * Math.exp(-(t % step) * 60) * 0.025
    const fade = Math.min(1, t / 1.5, (seconds - t) / 2)
    data[i] = Math.max(-1, Math.min(1, s * fade))
  }
  return encodeWav(data)
}

function encodeWav(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let o = 44
  for (let i = 0; i < samples.length; i++, o += 2) view.setInt16(o, samples[i] * 0x7fff, true)
  return new Blob([buffer], { type: 'audio/wav' })
}
