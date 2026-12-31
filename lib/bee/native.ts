import { Capacitor } from '@capacitor/core'
import type { Song } from './types'
import { useBee, useClock } from './store'
import { artworkDataUrl } from './artwork'
import { readLyricsFromFile } from './metadata'
import { getEngine, type NativeQueueTrack } from './engine'

export const isNative = () => Capacitor.isNativePlatform()

let started = false

export async function scanDeviceMusic(manual = false) {
  if (!isNative()) {
    if (manual) useBee.getState().showToast('Device scan works in the Android app.')
    return
  }
  try {
    const { CapacitorMediaStore } = await import('@odion-cloud/capacitor-mediastore')
    const perm = await CapacitorMediaStore.requestPermissions({ types: ['audio'] })
    const granted = Object.values(perm as unknown as Record<string, string>).some((v) => v === 'granted')
    if (!granted && manual) {
      useBee.getState().showToast('Music permission was not granted.')
    }
    const res = await CapacitorMediaStore.getMediasByType({ mediaType: 'audio' as never, includeExternal: true, limit: 3000, sortBy: 'TITLE', sortOrder: 'ASC' })
    const deviceSongs: Song[] = (res.media ?? [])
      .filter((m) => m.uri && (m.duration ?? 0) > 10000)
      .map((m) => ({
        id: `device-${m.id}`,
        title: m.title || m.displayName?.replace(/\.[^.]+$/, '') || 'Unknown Title',
        artist: m.artist && m.artist !== '<unknown>' ? m.artist : 'Unknown Artist',
        album: m.album && m.album !== '<unknown>' ? m.album : 'Unknown Album',
        genre: m.genre || 'Unknown',
        duration: Math.round((m.duration ?? 0) / 1000),
        addedAt: m.dateAdded ? m.dateAdded * 1000 : Date.now(),
        isSample: false,
        folder: 'Device Music',
        fileName: m.displayName,
        deviceUri: m.uri,
        cover: m.albumArtUri ? Capacitor.convertFileSrc(m.albumArtUri) : undefined,
      }))
    if (!deviceSongs.length) {
      if (manual) useBee.getState().showToast('No music found on this device.')
      return
    }
    useBee.setState((s) => ({
      songs: [...deviceSongs, ...s.songs.filter((x) => !x.id.startsWith('device-'))],
    }))
    if (manual) useBee.getState().showToast(`Found ${deviceSongs.length} songs on your device`)
  } catch {
    if (manual) useBee.getState().showToast('Could not scan device music.')
  }
}

async function initBackButton() {
  const { App } = await import('@capacitor/app')
  await App.addListener('backButton', () => {
    const s = useBee.getState()
    if (s.sheet) return s.closeSheet()
    if (s.overlays.length) return s.closeOverlay()
    if (s.routes.length > 1) return s.back()
    void App.minimizeApp()
  })
}

async function initMediaSession() {
  const { MediaSession } = await import('@capgo/capacitor-media-session')
  const act = (fn: (s: ReturnType<typeof useBee.getState>) => void) => () => fn(useBee.getState())
  await MediaSession.setActionHandler({ action: 'play' }, act((s) => { if (!s.isPlaying) void s.togglePlay() }))
  await MediaSession.setActionHandler({ action: 'pause' }, act((s) => { if (s.isPlaying) void s.togglePlay() }))
  await MediaSession.setActionHandler({ action: 'nexttrack' }, act((s) => void s.next()))
  await MediaSession.setActionHandler({ action: 'previoustrack' }, act((s) => void s.prev()))
  await MediaSession.setActionHandler({ action: 'seekto' }, (d) => { if (d.seekTime != null) useBee.getState().seek(d.seekTime) })
  await MediaSession.setActionHandler({ action: 'seekforward' }, act((s) => s.seek(Math.min(useClock.getState().duration || 0, useClock.getState().currentTime + 10))))
  await MediaSession.setActionHandler({ action: 'seekbackward' }, act((s) => s.seek(Math.max(0, useClock.getState().currentTime - 10))))
  let lastKey = ''
  const sync = () => {
    const s = useBee.getState()
    const song = s.songs.find((x) => x.id === s.currentId)
    const key = `${song?.id ?? ''}|${s.isPlaying}`
    if (key === lastKey) return
    lastKey = key
    if (song) {
      const meta = { title: song.title, artist: song.artist, album: song.album }
      void MediaSession.setMetadata(meta).catch(() => {})
      void artworkDataUrl(song.id, s.covers[song.id] ?? song.cover).then((src) => {
        if (!src || useBee.getState().currentId !== song.id) return
        void MediaSession.setMetadata({ ...meta, artwork: [{ src, sizes: '512x512', type: 'image/jpeg' }] } as never).catch(() => {})
      })
    }
    void MediaSession.setPlaybackState({ playbackState: song ? (s.isPlaying ? 'playing' : 'paused') : 'none' }).catch(() => {})
  }
  useBee.subscribe(sync)
  sync()
}

// Device songs are not tag-scanned by MediaStore, so read their embedded lyrics once, on first play.
const deviceLyricsTried = new Set<string>()
async function ensureDeviceLyrics(id: string) {
  const song = useBee.getState().songs.find((x) => x.id === id)
  if (!song?.deviceUri || deviceLyricsTried.has(id) || useBee.getState().lyrics[id]) return
  deviceLyricsTried.add(id)
  try {
    const res = await fetch(Capacitor.convertFileSrc(song.deviceUri))
    if (!res.ok) return
    const blob = await res.blob()
    const file = new File([blob], song.fileName ?? 'track', { type: blob.type })
    const lyrics = await readLyricsFromFile(file)
    if (lyrics) useBee.setState((st) => ({ lyrics: { ...st.lyrics, [id]: lyrics } }))
  } catch {
    // no embedded lyrics or file not readable
  }
}

let lastQueueSig = ''
let lastRepeat = ''

function pushNativeQueue(force = false) {
  const s = useBee.getState()
  const engine = getEngine()
  if (s.repeat !== lastRepeat) {
    lastRepeat = s.repeat
    engine.syncRepeat(s.repeat)
  }
  const sig = `${s.queueIndex}|${s.queue.join(',')}|${s.songs.length}`
  if (!force && sig === lastQueueSig) return
  lastQueueSig = sig
  if (!s.queue.length) {
    engine.syncQueue([], -1)
    return
  }
  const byId = new Map<string, Song>()
  for (const song of s.songs) byId.set(song.id, song)
  const tracks: NativeQueueTrack[] = []
  let nativeIndex = -1
  for (let i = 0; i < s.queue.length; i++) {
    const song = byId.get(s.queue[i])
    if (!song) continue
    const src = engine.getCachedNativeSource(song)
    if (!src) continue
    if (i === s.queueIndex) nativeIndex = tracks.length
    tracks.push({
      id: song.id,
      source: src.source,
      value: src.value,
      title: song.title,
      artist: song.artist,
      album: song.album,
      duration: song.duration,
    })
  }
  if (tracks.length) engine.syncQueue(tracks, nativeIndex >= 0 ? nativeIndex : 0)
}

export function initNative() {
  if (started || !isNative()) return
  started = true
  useBee.subscribe((s, prev) => {
    if (s.currentId && s.currentId !== prev.currentId) void ensureDeviceLyrics(s.currentId)
    if (
      s.queue !== prev.queue ||
      s.queueIndex !== prev.queueIndex ||
      s.repeat !== prev.repeat ||
      s.songs !== prev.songs
    ) {
      pushNativeQueue()
    }
  })
  void initBackButton().catch(() => {})
  // Lock-screen, notification, and auto-next are handled natively inside BeePlaybackService.
  // These listeners keep the UI store in sync when the app is open or resumed.
  window.addEventListener('bee-control', (e) => {
    const action = (e as CustomEvent<string>).detail
    if (action === 'next') void useBee.getState().next()
    else if (action === 'prev') void useBee.getState().prev()
  })
  window.addEventListener('bee-trackchanged', (e) => {
    const detail = (e as CustomEvent<{ id: string; index: number }>).detail
    if (!detail?.id) return
    const s = useBee.getState()
    const song = s.songs.find((x) => x.id === detail.id)
    if (!song) return
    const qIdx = s.queue.indexOf(detail.id)
    useClock.setState({ currentTime: 0, duration: song.duration })
    useBee.setState((st) => ({
      currentId: detail.id,
      queueIndex: qIdx >= 0 ? qIdx : st.queueIndex,
      playCounts: { ...st.playCounts, [detail.id]: (st.playCounts[detail.id] ?? 0) + 1 },
      history: [{ id: detail.id, at: Date.now() }, ...st.history].slice(0, 200),
    }))
    // Refresh notification artwork asynchronously without blocking playback.
    void getEngine().load(song, useBee.getState().covers[song.id] ?? song.cover).catch(() => {})
  })
  pushNativeQueue(true)
  void scanDeviceMusic(false)
}
