export function fmtTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function fmtTotal(sec: number) {
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m} min`
}

export function relativeDay(ts: number) {
  const now = new Date()
  const d = new Date(ts)
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (ts >= startToday) return 'Today'
  if (ts >= startToday - 86400000) return 'Yesterday'
  const days = Math.ceil((startToday - ts) / 86400000)
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function todayLabel() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function seededBars(seed: string, count: number) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const bars: number[] = []
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    const r = ((h >>> 0) % 1000) / 1000
    const env = 0.45 + 0.55 * Math.sin((i / count) * Math.PI)
    bars.push(Math.max(0.12, Math.min(1, r * env + 0.1)))
  }
  return bars
}

export interface LyricLine {
  time: number | null
  text: string
}

export function parseLyrics(raw: string): { lines: LyricLine[]; timed: boolean } {
  const lines: LyricLine[] = []
  let timed = false
  for (const row of raw.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]/g)]
    const text = row.replace(/\[[^\]]*\]/g, '').trim()
    if (stamps.length) {
      timed = true
      for (const s of stamps) lines.push({ time: Number(s[1]) * 60 + Number(s[2]), text })
    } else if (text) {
      lines.push({ time: null, text })
    }
  }
  if (timed) lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
  return { lines, timed }
}
