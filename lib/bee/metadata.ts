export interface ParsedMeta {
  title?: string
  artist?: string
  album?: string
  genre?: string
  lyrics?: string
  cover?: Blob
  duration: number
}

function decodeText(bytes: Uint8Array, enc: number) {
  try {
    if (enc === 0) return new TextDecoder('latin1').decode(bytes)
    if (enc === 1) return new TextDecoder('utf-16').decode(bytes)
    if (enc === 2) return new TextDecoder('utf-16be').decode(bytes)
    return new TextDecoder('utf-8').decode(bytes)
  } catch {
    return ''
  }
}

function clean(s: string) {
  return s.replace(/\u0000/g, '').trim()
}

function syncsafe(b: Uint8Array, o: number) {
  return ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f)
}

function findTerminator(b: Uint8Array, start: number, enc: number) {
  const wide = enc === 1 || enc === 2
  for (let i = start; i < b.length - (wide ? 1 : 0); i += wide ? 2 : 1) {
    if (b[i] === 0 && (!wide || b[i + 1] === 0)) return i
  }
  return b.length
}

async function parseId3(file: File): Promise<Omit<ParsedMeta, 'duration'>> {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
  if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {}
  const version = head[3]
  const size = syncsafe(head, 6)
  const tag = new Uint8Array(await file.slice(10, 10 + size).arrayBuffer())
  const out: Omit<ParsedMeta, 'duration'> = {}
  let o = 0
  const idLen = version === 2 ? 3 : 4
  const hdrLen = version === 2 ? 6 : 10
  while (o + hdrLen < tag.length) {
    const id = String.fromCharCode(...tag.slice(o, o + idLen))
    if (!/^[A-Z0-9]+$/.test(id)) break
    let fsize: number
    if (version === 2) fsize = (tag[o + 3] << 16) | (tag[o + 4] << 8) | tag[o + 5]
    else if (version === 4) fsize = syncsafe(tag, o + 4)
    else fsize = (tag[o + 4] << 24) | (tag[o + 5] << 16) | (tag[o + 6] << 8) | tag[o + 7]
    if (fsize <= 0 || o + hdrLen + fsize > tag.length) break
    const body = tag.slice(o + hdrLen, o + hdrLen + fsize)
    const enc = body[0]
    const text = () => clean(decodeText(body.slice(1), enc))
    if (id === 'TIT2' || id === 'TT2') out.title = text()
    else if (id === 'TPE1' || id === 'TP1') out.artist = text()
    else if (id === 'TALB' || id === 'TAL') out.album = text()
    else if (id === 'TCON' || id === 'TCO') out.genre = text().replace(/^\(\d+\)/, '') || undefined
    else if (id === 'USLT' || id === 'ULT') {
      const descEnd = findTerminator(body, 4, enc)
      out.lyrics = clean(decodeText(body.slice(descEnd + (enc === 1 || enc === 2 ? 2 : 1)), enc))
    } else if (id === 'APIC' || id === 'PIC') {
      let p = 1
      let mime = 'image/jpeg'
      if (id === 'APIC') {
        const mEnd = findTerminator(body, 1, 0)
        mime = decodeText(body.slice(1, mEnd), 0) || mime
        p = mEnd + 1
      } else {
        const fmt = decodeText(body.slice(1, 4), 0)
        mime = fmt.toUpperCase() === 'PNG' ? 'image/png' : 'image/jpeg'
        p = 4
      }
      p += 1
      const dEnd = findTerminator(body, p, enc)
      p = dEnd + (enc === 1 || enc === 2 ? 2 : 1)
      if (!out.cover) out.cover = new Blob([body.slice(p)], { type: mime.includes('/') ? mime : `image/${mime}` })
    }
    o += hdrLen + fsize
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
  const [tags, duration] = await Promise.all([parseId3(file).catch(() => ({})), readDuration(file)])
  return { ...tags, duration }
}

export function titleFromFileName(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim()
  const parts = base.split(' - ')
  if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
  return { title: base, artist: '' }
}
