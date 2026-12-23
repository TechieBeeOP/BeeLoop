export interface ParsedMeta {
  title?: string
  artist?: string
  album?: string
  genre?: string
  lyrics?: string
  cover?: Blob
  duration: number
}

type TagFields = Omit<ParsedMeta, 'duration'>

interface LyricsAcc {
  synced: { ms: number; text: string }[]
  uslt?: string
  txxx?: string
}

interface FrameHeader {
  id: string
  size: number
  hdr: number
  flags: number
}

const BOM = /^\uFEFF/
const NUL = /\u0000/g
const LYRIC_TXXX_KEYS = new Set(['LYRICS', 'UNSYNCEDLYRICS', 'LYRIC', 'LYRICS_SYNC'])

function termLen(enc: number) {
  return enc === 1 || enc === 2 ? 2 : 1
}

function decodeText(bytes: Uint8Array, enc: number): string {
  try {
    const label = enc === 1 ? 'utf-16' : enc === 2 ? 'utf-16be' : enc === 3 ? 'utf-8' : 'windows-1252'
    return new TextDecoder(label).decode(bytes).replace(BOM, '').replace(NUL, '').trim()
  } catch {
    return ''
  }
}

function findTerminator(b: Uint8Array, start: number, enc: number): number {
  const step = termLen(enc)
  for (let i = start; i + step <= b.length; i += step) {
    let zero = true
    for (let k = 0; k < step; k++) {
      if (b[i + k] !== 0) {
        zero = false
        break
      }
    }
    if (zero) return i
  }
  return b.length
}

function syncsafe(b: Uint8Array, o: number) {
  return ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f)
}

function u32(b: Uint8Array, o: number) {
  return b[o] * 0x1000000 + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]
}

function ascii(b: Uint8Array, o: number, n: number) {
  return String.fromCharCode(...b.subarray(o, o + n))
}

function pad2(n: number) {
  return n.toString().padStart(2, '0')
}

function lrcStamp(ms: number) {
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const cs = Math.floor((ms % 1000) / 10)
  return `[${pad2(m)}:${pad2(s)}.${pad2(cs)}]`
}

function readFrameHeader(tag: Uint8Array, o: number, version: number): FrameHeader | null {
  if (version === 2) {
    if (o + 6 > tag.length) return null
    return {
      id: ascii(tag, o, 3),
      size: (tag[o + 3] << 16) | (tag[o + 4] << 8) | tag[o + 5],
      hdr: 6,
      flags: 0,
    }
  }
  if (o + 10 > tag.length) return null
  return {
    id: ascii(tag, o, 4),
    size: version === 4 ? syncsafe(tag, o + 4) : u32(tag, o + 4),
    hdr: 10,
    flags: tag[o + 9],
  }
}

// Returns the usable body, or null for compressed / encrypted frames we cannot read.
function frameBody(raw: Uint8Array, flags: number, version: number): Uint8Array | null {
  if (version === 3 && flags & 0xc0) return null
  if (version === 4 && flags & 0x0c) return null
  if (version === 4 && flags & 0x01) return raw.subarray(4) // data length indicator
  return raw
}

function setText(out: TagFields, key: keyof TagFields, value: string) {
  if (value) (out as Record<string, unknown>)[key] = value
}

function handleFrame(id: string, body: Uint8Array, out: TagFields, acc: LyricsAcc) {
  if (!body.length) return
  const enc = body[0]
  const rest = body.subarray(1)

  if (id === 'TIT2' || id === 'TT2') {
    setText(out, 'title', decodeText(rest, enc))
  } else if (id === 'TPE1' || id === 'TP1') {
    setText(out, 'artist', decodeText(rest, enc))
  } else if (id === 'TALB' || id === 'TAL') {
    setText(out, 'album', decodeText(rest, enc))
  } else if (id === 'TCON' || id === 'TCO') {
    setText(out, 'genre', decodeText(rest, enc).replace(/^\(\d+\)/, '').trim())
  } else if (id === 'TXXX' || id === 'TXX') {
    const dEnd = findTerminator(body, 1, enc)
    const desc = decodeText(body.subarray(1, dEnd), enc).toUpperCase()
    const val = decodeText(body.subarray(Math.min(body.length, dEnd + termLen(enc))), enc)
    if (val && LYRIC_TXXX_KEYS.has(desc)) acc.txxx = val
  } else if (id === 'USLT' || id === 'ULT') {
    // enc(1) + language(3) + descriptor(terminated) + lyrics
    const dEnd = findTerminator(body, 4, enc)
    const val = decodeText(body.subarray(Math.min(body.length, dEnd + termLen(enc))), enc)
    if (val) acc.uslt = val
  } else if (id === 'SYLT' || id === 'SLT') {
    // enc(1) + language(3) + timestamp format(1) + content type(1) + descriptor(terminated)
    // then repeated: text(terminated) + timestamp(4 bytes)
    const tsf = body[4] // 1 = MPEG frames, 2 = milliseconds
    let p = 6
    const dEnd = findTerminator(body, p, enc)
    p = dEnd + termLen(enc)
    while (p < body.length) {
      const tEnd = findTerminator(body, p, enc)
      const text = decodeText(body.subarray(p, tEnd), enc)
      p = tEnd + termLen(enc)
      if (p + 4 > body.length) break
      const ts = u32(body, p)
      p += 4
      // MPEG frames: approximate at 44.1 kHz, 1152 samples per frame
      const ms = tsf === 2 ? ts : Math.round((ts * 1152 * 1000) / 44100)
      if (text) acc.synced.push({ ms, text })
    }
  } else if (id === 'APIC' || id === 'PIC') {
    if (out.cover) return
    let p: number
    let mime: string
    if (id === 'APIC') {
      const mEnd = findTerminator(body, 1, 0)
      mime = decodeText(body.subarray(1, mEnd), 0).toLowerCase()
      p = mEnd + 1
    } else {
      const fmt = decodeText(body.subarray(1, 4), 0).toUpperCase()
      mime = fmt === 'PNG' ? 'image/png' : 'image/jpeg'
      p = 4
    }
    p += 1 // picture type byte
    if (p >= body.length) return
    const dEnd = findTerminator(body, p, enc)
    p = dEnd + termLen(enc)
    if (p >= body.length) return
    out.cover = new Blob([body.subarray(p)], { type: mime.includes('/') ? mime : 'image/jpeg' })
  }
}

async function parseId3(file: File): Promise<TagFields> {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
  if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {}
  const version = head[3]
  if (version < 2 || version > 4) return {}
  const tagFlags = head[5]
  const tagSize = syncsafe(head, 6)
  const tag = new Uint8Array(await file.slice(10, 10 + tagSize).arrayBuffer())

  const out: TagFields = {}
  const acc: LyricsAcc = { synced: [] }

  // skip extended header if present
  let o = 0
  if (version >= 3 && tagFlags & 0x40 && tag.length >= 4) {
    o = version === 4 ? syncsafe(tag, 0) : 4 + u32(tag, 0)
  }

  while (o < tag.length) {
    const h = readFrameHeader(tag, o, version)
    if (!h) break
    // zero padding or garbage: nothing more to read
    if (!/^[A-Z0-9]{3,4}$/.test(h.id)) break

    const dataStart = o + h.hdr
    if (h.size === 0) {
      o = dataStart
      continue
    }
    if (dataStart + h.size > tag.length) break

    const raw = tag.subarray(dataStart, dataStart + h.size)
    const body = frameBody(raw, h.flags, version)
    if (body) {
      try {
        handleFrame(h.id, body, out, acc)
      } catch {
        // a broken frame should not stop the rest of the tag
      }
    }
    o = dataStart + h.size
  }

  // prefer synced lyrics, then plain USLT, then TXXX
  if (acc.synced.length) {
    acc.synced.sort((a, b) => a.ms - b.ms)
    out.lyrics = acc.synced.map((l) => `${lrcStamp(l.ms)}${l.text}`).join('\n')
  } else {
    out.lyrics = acc.uslt || acc.txxx || undefined
  }

  return out
}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const a = new Audio()
    const done = (d: number) => {
      URL.revokeObjectURL(url)
      resolve(Number.isFinite(d) ? d : 0)
    }
    const timer = setTimeout(() => done(0), 6000)
    a.preload = 'metadata'
    a.onloadedmetadata = () => {
      clearTimeout(timer)
      done(a.duration)
    }
    a.onerror = () => {
      clearTimeout(timer)
      done(0)
    }
    a.src = url
  })
}

export async function readMetadata(file: File): Promise<ParsedMeta> {
  const [tags, duration] = await Promise.all([
    parseId3(file).catch((): TagFields => ({})),
    readDuration(file),
  ])
  return { ...tags, duration }
}

export function titleFromFileName(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim()
  const parts = base.split(' - ')
  if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
  return { title: base, artist: '' }
}
