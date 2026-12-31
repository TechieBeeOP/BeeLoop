'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clearDb, getCover, removeSongFiles, saveAudio, saveCover } from './db'
import { DEFAULT_EQ, EQ_PRESETS, getEngine } from './engine'
import { uid } from './format'
import { readMetadata, titleFromFileName } from './metadata'
import { artworkDataUrl } from './artwork'
import { SAMPLE_LYRICS, SAMPLE_SONGS, SEED_PLAYLISTS } from './samples'
import type {
  AppNotification,
  EqState,
  FilterKey,
  HistoryEntry,
  Mode,
  Overlay,
  PillKey,
  Playlist,
  RepeatMode,
  Route,
  Sheet,
  SleepState,
  Song,
  SortKey,
  TabName,
  ThemeId,
} from './types'

interface Clock {
  currentTime: number
  duration: number
}
export const useClock = create<Clock>(() => ({ currentTime: 0, duration: 0 }))

interface Data {
  songs: Song[]
  playlists: Playlist[]
  favourites: string[]
  playCounts: Record<string, number>
  history: HistoryEntry[]
  lyrics: Record<string, string>
  positions: Record<string, number>
  notifications: AppNotification[]
  theme: ThemeId
  mode: Mode
  volume: number
  eq: EqState
  sort: SortKey
  filter: FilterKey
  shuffle: boolean
  repeat: RepeatMode
  queue: string[]
  queueIndex: number
  currentId: string | null
}

interface Ui {
  ready: boolean
  covers: Record<string, string>
  isPlaying: boolean
  sleep: SleepState
  routes: Route[]
  overlays: Overlay[]
  sheet: Sheet | null
  toast: { id: number; text: string } | null
  query: string
  pill: PillKey
  importing: number
}

interface Actions {
  hydrate: () => Promise<void>
  addFiles: (files: File[]) => Promise<void>
  removeSong: (id: string) => Promise<void>
  playSong: (id: string, context?: string[]) => Promise<void>
  playList: (ids: string[], shuffle?: boolean) => Promise<void>
  shuffleAll: (ids?: string[]) => Promise<void>
  togglePlay: () => Promise<void>
  next: (auto?: boolean) => Promise<void>
  prev: () => Promise<void>
  seek: (t: number) => void
  setVolume: (v: number) => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  playNext: (id: string) => void
  addToQueue: (ids: string[]) => void
  removeFromQueue: (index: number) => void
  moveInQueue: (from: number, to: number) => void
  clearQueue: () => void
  toggleFavourite: (id: string) => void
  updateSong: (id: string, patch: Partial<Song>) => void
  setFavourites: (ids: string[], on: boolean) => void
  createPlaylist: (name: string, songIds?: string[]) => string
  renamePlaylist: (id: string, name: string) => void
  deletePlaylist: (id: string) => void
  addToPlaylist: (pid: string, ids: string[]) => void
  removeFromPlaylist: (pid: string, id: string) => void
  setLyrics: (id: string, text: string) => void
  clearHistory: () => void
  resetAll: () => Promise<void>
  setTheme: (t: ThemeId) => void
  setMode: (m: Mode) => void
  setEq: (p: Partial<EqState>) => void
  applyPreset: (name: string) => void
  resetEq: () => void
  setSort: (s: SortKey) => void
  setFilter: (f: FilterKey) => void
  setSleep: (mode: SleepState['mode'], minutes?: number) => void
  go: (tab: TabName) => void
  push: (r: Route) => void
  back: () => void
  openOverlay: (o: Overlay) => void
  closeOverlay: () => void
  openSheet: (s: Sheet) => void
  closeSheet: () => void
  showToast: (text: string) => void
  notify: (title: string, body: string) => void
  markRead: () => void
  clearNotifications: () => void
  setQuery: (q: string) => void
  setPill: (p: PillKey) => void
}

export type BeeState = Data & Ui & Actions

const defaultData = (): Data => ({
  songs: SAMPLE_SONGS.map((s) => ({ ...s })),
  playlists: SEED_PLAYLISTS.map((p) => ({ ...p, songIds: [...p.songIds] })),
  favourites: ['s-golden', 's-midnight'],
  playCounts: {},
  history: [],
  lyrics: { ...SAMPLE_LYRICS },
  positions: {},
  notifications: [
    { id: 'n-welcome', title: 'Welcome to BeeMusic', body: 'Tap "Add songs" in Settings to import music from your device. Everything stays offline on this device.', at: Date.now(), read: false },
  ],
  theme: 'beeop',
  mode: 'light',
  volume: 0.8,
  eq: { ...DEFAULT_EQ, bands: [...DEFAULT_EQ.bands] },
  sort: 'added',
  filter: 'all',
  shuffle: false,
  repeat: 'off',
  queue: [],
  queueIndex: 0,
  currentId: null,
})

let sleepTimer: ReturnType<typeof setTimeout> | null = null
let wired = false
let lastPosSave = 0
const POS_KEY = 'beemusic-pos'

function loadPositions(): Record<string, number> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(POS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, number>) : {}
  } catch {
    return {}
  }
}

function savePositions(positions: Record<string, number>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(POS_KEY, JSON.stringify(positions))
  } catch {}
}

function shuffled<T>(arr: T[]) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const filePickers: { files?: HTMLInputElement | null; folder?: HTMLInputElement | null } = {}
export function registerPickers(files: HTMLInputElement | null, folder: HTMLInputElement | null) {
  filePickers.files = files
  filePickers.folder = folder
}
export function openFilePicker(folder = false) {
  const el = folder ? filePickers.folder : filePickers.files
  el?.click()
}

export const useBee = create<BeeState>()(
  persist(
    (set, get) => {
      const songById = (id: string | null) => (id ? get().songs.find((s) => s.id === id) : undefined)

      const updateMediaSession = (song: Song) => {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
        const apply = (artwork: MediaImage[]) => {
          if (get().currentId !== song.id) return // track changed while artwork loaded
          navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title,
            artist: song.artist,
            album: song.album,
            artwork,
          })
        }
        // set text right away, then add artwork as a data URL once it is ready
        apply([])
        void artworkDataUrl(song.id, get().covers[song.id] ?? song.cover).then((src) => {
          if (src) apply([{ src, sizes: '512x512', type: 'image/jpeg' }])
        })
      }

      const loadAndPlay = async (id: string, autoplay = true, startAt = 0) => {
        const song = songById(id)
        if (!song) return
        const engine = getEngine()
        const prev = get().currentId
        if (prev) {
          set((s) => ({ positions: { ...s.positions, [prev]: engine.audio.currentTime || 0 } }))
        }
        const ok = await engine.load(song, get().covers[id] ?? song.cover)
        if (!ok) {
          get().showToast('Audio file not found on this device.')
          return
        }
        useClock.setState({ currentTime: startAt, duration: song.duration })
        if (startAt) engine.seek(startAt)
        set((s) => ({ currentId: id }))
        updateMediaSession(song)
        if (autoplay) {
          set((s) => ({
            playCounts: { ...s.playCounts, [id]: (s.playCounts[id] ?? 0) + 1 },
            history: [{ id, at: Date.now() }, ...s.history].slice(0, 200),
          }))
          const played = await engine.play()
          if (!played) get().showToast('Tap play to start audio.')
        }
      }

      const wire = () => {
        if (wired) return
        wired = true
        const engine = getEngine()
        const a = engine.audio
        a.addEventListener('timeupdate', () => {
          useClock.setState({ currentTime: a.currentTime })
          const now = Date.now()
          const cur = get().currentId
          if (cur && now - lastPosSave > 10000) {
            lastPosSave = now
            const nextPos = { ...get().positions, [cur]: a.currentTime }
            get().positions = nextPos
            savePositions(nextPos)
          }
        })
        a.addEventListener('loadedmetadata', () => {
          const d = a.duration
          if (!Number.isFinite(d)) return
          useClock.setState({ duration: d })
          const cur = get().currentId
          set((s) => ({ songs: s.songs.map((x) => (x.id === cur && Math.abs(x.duration - d) > 1 ? { ...x, duration: d } : x)) }))
        })
        a.addEventListener('play', () => set({ isPlaying: true }))
        a.addEventListener('pause', () => set({ isPlaying: false }))
        a.addEventListener('ended', () => {
          if (get().sleep.mode === 'end') {
            set({ sleep: { mode: 'off' } })
            get().notify('Sleep timer', 'Playback stopped at the end of the song.')
            return
          }
          void get().next(true)
        })
        if ('mediaSession' in navigator) {
          const ms = navigator.mediaSession
          ms.setActionHandler('play', () => void get().togglePlay())
          ms.setActionHandler('pause', () => void get().togglePlay())
          ms.setActionHandler('previoustrack', () => void get().prev())
          ms.setActionHandler('nexttrack', () => void get().next())
          try {
            ms.setActionHandler('seekto', (d) => d.seekTime != null && get().seek(d.seekTime))
          } catch {}
        }
      }

      return {
        ...defaultData(),
        ready: false,
        covers: {},
        isPlaying: false,
        sleep: { mode: 'off' },
        routes: [{ name: 'home' }],
        overlays: [],
        sheet: null,
        toast: null,
        query: '',
        pill: 'all',
        importing: 0,

        hydrate: async () => {
          wire()
          const engine = getEngine()
          engine.setVolume(get().volume)
          engine.applyEq(get().eq)
          const covers: Record<string, string> = {}
          await Promise.all(
            get()
              .songs.filter((s) => s.hasStoredCover)
              .map(async (s) => {
                const b = await getCover(s.id).catch(() => undefined)
                if (b) covers[s.id] = URL.createObjectURL(b)
              }),
          )
          const storedPos = loadPositions()
          if (Object.keys(storedPos).length) set({ positions: { ...storedPos, ...get().positions } })
          set({ covers, ready: true })
          const cur = get().currentId
          if (cur && songById(cur)) {
            await loadAndPlay(cur, false, get().positions[cur] ?? 0)
          }
        },

        addFiles: async (files) => {
          const audioFiles = files.filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|webm)$/i.test(f.name))
          if (!audioFiles.length) {
            get().showToast('No audio files selected.')
            return
          }
          set({ importing: audioFiles.length })
          const added: Song[] = []
          const newCovers: Record<string, string> = {}
          const newLyrics: Record<string, string> = {}
          for (const file of audioFiles) {
            try {
              const meta = await readMetadata(file)
              const fallback = titleFromFileName(file.name)
              const id = uid('song')
              await saveAudio(id, file)
              let hasStoredCover = false
              if (meta.cover && meta.cover.size > 0) {
                await saveCover(id, meta.cover)
                newCovers[id] = URL.createObjectURL(meta.cover)
                hasStoredCover = true
              }
              if (meta.lyrics) newLyrics[id] = meta.lyrics
              const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath
              const folder = rel && rel.includes('/') ? rel.split('/').slice(-2, -1)[0] : 'Imported'
              added.push({
                id,
                title: meta.title || fallback.title || file.name,
                artist: meta.artist || fallback.artist || 'Unknown Artist',
                album: meta.album || 'Unknown Album',
                genre: meta.genre || 'Unknown',
                duration: meta.duration,
                addedAt: Date.now(),
                isSample: false,
                folder,
                hasStoredCover,
                fileName: file.name,
              })
            } catch {
              get().showToast(`Could not import ${file.name}`)
            }
            set((s) => ({ importing: Math.max(0, s.importing - 1) }))
          }
          set((s) => ({
            songs: [...added, ...s.songs],
            covers: { ...s.covers, ...newCovers },
            lyrics: { ...s.lyrics, ...newLyrics },
            importing: 0,
          }))
          if (added.length) {
            get().notify('Songs added', `${added.length} song${added.length > 1 ? 's' : ''} added to your library.`)
            get().showToast(`Added ${added.length} song${added.length > 1 ? 's' : ''}`)
          }
        },

        removeSong: async (id) => {
          const engine = getEngine()
          if (get().currentId === id) {
            engine.stop()
            set({ currentId: null, isPlaying: false })
          }
          engine.forget(id)
          await removeSongFiles(id).catch(() => undefined)
          set((s) => {
            const qi = s.queue.indexOf(id)
            const queue = s.queue.filter((x) => x !== id)
            return {
              songs: s.songs.filter((x) => x.id !== id),
              playlists: s.playlists.map((p) => ({ ...p, songIds: p.songIds.filter((x) => x !== id) })),
              favourites: s.favourites.filter((x) => x !== id),
              history: s.history.filter((h) => h.id !== id),
              queue,
              queueIndex: qi >= 0 && qi < s.queueIndex ? s.queueIndex - 1 : Math.min(s.queueIndex, Math.max(0, queue.length - 1)),
            }
          })
          get().showToast('Removed from library')
        },

        playSong: async (id, context) => {
          const s = get()
          if (s.currentId === id) {
            await s.togglePlay()
            return
          }
          let queue = context && context.length ? [...context] : s.queue.includes(id) ? [...s.queue] : s.songs.map((x) => x.id)
          if (!queue.includes(id)) queue = [id, ...queue]
          let index = queue.indexOf(id)
          if (s.shuffle && context) {
            queue = [id, ...shuffled(queue.filter((x) => x !== id))]
            index = 0
          }
          set({ queue, queueIndex: index })
          await loadAndPlay(id)
        },

        playList: async (ids, shuffle = false) => {
          if (!ids.length) {
            get().showToast('Nothing to play yet.')
            return
          }
          const queue = shuffle ? shuffled(ids) : [...ids]
          set({ queue, queueIndex: 0, shuffle: shuffle || get().shuffle })
          await loadAndPlay(queue[0])
        },

        shuffleAll: async (ids) => {
          const list = ids ?? get().songs.map((s) => s.id)
          if (!list.length) {
            get().showToast('Your library is empty. Add songs first.')
            return
          }
          const queue = shuffled(list)
          set({ queue, queueIndex: 0, shuffle: true })
          await loadAndPlay(queue[0])
        },

        togglePlay: async () => {
          const s = get()
          const engine = getEngine()
          if (!s.currentId) {
            const first = s.queue[s.queueIndex] ?? s.songs[0]?.id
            if (!first) {
              s.showToast('Add songs to start listening.')
              return
            }
            if (!s.queue.length) set({ queue: s.songs.map((x) => x.id), queueIndex: 0 })
            await loadAndPlay(first)
            return
          }
          if (!engine.audio.src) {
            await loadAndPlay(s.currentId, true, s.positions[s.currentId] ?? 0)
            return
          }
          if (engine.audio.paused) await engine.play()
          else engine.pause()
        },

        next: async (auto = false) => {
          const { queue, queueIndex, repeat } = get()
          const engine = getEngine()
          if (!queue.length) return
          if (auto && repeat === 'one') {
            engine.seek(0)
            await engine.play()
            return
          }
          let i = queueIndex + 1
          if (i >= queue.length) {
            if (auto && repeat === 'off') {
              engine.pause()
              engine.seek(0)
              return
            }
            i = 0
          }
          set({ queueIndex: i })
          await loadAndPlay(queue[i])
        },

        prev: async () => {
          const { queue, queueIndex, repeat } = get()
          const engine = getEngine()
          if (engine.audio.currentTime > 3 || !queue.length) {
            engine.seek(0)
            return
          }
          let i = queueIndex - 1
          if (i < 0) i = repeat === 'all' ? queue.length - 1 : 0
          set({ queueIndex: i })
          await loadAndPlay(queue[i])
        },

        seek: (t) => {
          getEngine().seek(t)
          useClock.setState({ currentTime: t })
        },

        setVolume: (v) => {
          const vol = Math.max(0, Math.min(1, v))
          getEngine().setVolume(vol)
          set({ volume: vol })
        },

        toggleShuffle: () => {
          const s = get()
          const on = !s.shuffle
          if (on && s.queue.length > 1) {
            const head = s.queue.slice(0, s.queueIndex + 1)
            const rest = shuffled(s.queue.slice(s.queueIndex + 1))
            set({ shuffle: true, queue: [...head, ...rest] })
          } else set({ shuffle: on })
          s.showToast(on ? 'Shuffle on' : 'Shuffle off')
        },

        cycleRepeat: () => {
          const order: RepeatMode[] = ['off', 'all', 'one']
          const r = order[(order.indexOf(get().repeat) + 1) % 3]
          set({ repeat: r })
          get().showToast(r === 'off' ? 'Repeat off' : r === 'all' ? 'Repeat all' : 'Repeat one')
        },

        playNext: (id) => {
          set((s) => {
            if (!s.queue.length) return { queue: [id], queueIndex: 0 }
            const cur = s.queue[s.queueIndex]
            const q = s.queue.filter((x, i) => !(x === id && i !== s.queueIndex))
            const ci = q.indexOf(cur)
            q.splice(ci + 1, 0, id)
            return { queue: q, queueIndex: ci }
          })
          get().showToast('Will play next')
        },

        addToQueue: (ids) => {
          set((s) => ({ queue: [...s.queue, ...ids] }))
          get().showToast(ids.length > 1 ? `Added ${ids.length} songs to queue` : 'Added to queue')
        },

        removeFromQueue: (index) => {
          set((s) => {
            if (index === s.queueIndex) return {}
            const q = s.queue.filter((_, i) => i !== index)
            return { queue: q, queueIndex: index < s.queueIndex ? s.queueIndex - 1 : s.queueIndex }
          })
        },

        moveInQueue: (from, to) => {
          set((s) => {
            if (to < 0 || to >= s.queue.length) return {}
            const q = [...s.queue]
            const [item] = q.splice(from, 1)
            q.splice(to, 0, item)
            let qi = s.queueIndex
            if (from === s.queueIndex) qi = to
            else if (from < s.queueIndex && to >= s.queueIndex) qi--
            else if (from > s.queueIndex && to <= s.queueIndex) qi++
            return { queue: q, queueIndex: qi }
          })
        },

        clearQueue: () => {
          set((s) => {
            const cur = s.queue[s.queueIndex]
            return cur ? { queue: [cur], queueIndex: 0 } : { queue: [], queueIndex: 0 }
          })
          get().showToast('Up next cleared')
        },

        updateSong: (id, patch) => {
          set((s) => ({ songs: s.songs.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
        },

        toggleFavourite: (id) => {
          const on = !get().favourites.includes(id)
          set((s) => ({ favourites: on ? [id, ...s.favourites] : s.favourites.filter((x) => x !== id) }))
          get().showToast(on ? 'Added to Favourites' : 'Removed from Favourites')
        },

        setFavourites: (ids, on) => {
          set((s) => ({
            favourites: on ? [...new Set([...ids, ...s.favourites])] : s.favourites.filter((x) => !ids.includes(x)),
          }))
          get().showToast(on ? 'Added to Favourites' : 'Removed from Favourites')
        },

        createPlaylist: (name, songIds = []) => {
          const id = uid('pl')
          set((s) => ({ playlists: [{ id, name, songIds: [...new Set(songIds)], createdAt: Date.now() }, ...s.playlists] }))
          get().showToast(`Created "${name}"`)
          return id
        },

        renamePlaylist: (id, name) => {
          set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? { ...p, name } : p)) }))
          get().showToast('Playlist renamed')
        },

        deletePlaylist: (id) => {
          set((s) => ({
            playlists: s.playlists.filter((p) => p.id !== id),
            routes: s.routes.filter((r) => !(r.name === 'playlist' && r.id === id)).length
              ? s.routes.filter((r) => !(r.name === 'playlist' && r.id === id))
              : [{ name: 'home' }],
          }))
          get().showToast('Playlist deleted')
        },

        addToPlaylist: (pid, ids) => {
          set((s) => ({ playlists: s.playlists.map((p) => (p.id === pid ? { ...p, songIds: [...new Set([...p.songIds, ...ids])] } : p)) }))
          const name = get().playlists.find((p) => p.id === pid)?.name
          get().showToast(`Added to ${name ?? 'playlist'}`)
        },

        removeFromPlaylist: (pid, id) => {
          set((s) => ({ playlists: s.playlists.map((p) => (p.id === pid ? { ...p, songIds: p.songIds.filter((x) => x !== id) } : p)) }))
          get().showToast('Removed from playlist')
        },

        setLyrics: (id, text) => {
          set((s) => ({ lyrics: { ...s.lyrics, [id]: text } }))
          get().showToast('Lyrics saved')
        },

        clearHistory: () => {
          savePositions({})
          set({ history: [], playCounts: {}, positions: {} })
          get().showToast('History cleared')
        },

        resetAll: async () => {
          const engine = getEngine()
          engine.stop()
          for (const s of get().songs) engine.forget(s.id)
          await clearDb().catch(() => undefined)
          if (sleepTimer) clearTimeout(sleepTimer)
          set({ ...defaultData(), covers: {}, isPlaying: false, sleep: { mode: 'off' }, routes: [{ name: 'home' }], overlays: [], sheet: null, query: '', pill: 'all' })
          engine.applyEq(get().eq)
          engine.setVolume(get().volume)
          useClock.setState({ currentTime: 0, duration: 0 })
          get().showToast('App data reset')
        },

        setTheme: (t) => set({ theme: t }),
        setMode: (m) => set({ mode: m }),

        setEq: (p) => {
          const eq = { ...get().eq, ...p }
          if (p.bands) eq.preset = 'Custom'
          set({ eq })
          getEngine().applyEq(eq)
        },

        applyPreset: (name) => {
          const bands = EQ_PRESETS[name]
          if (!bands) return
          const eq = { ...get().eq, bands: [...bands], preset: name, enabled: true }
          set({ eq })
          getEngine().applyEq(eq)
        },

        resetEq: () => {
          const eq = { ...DEFAULT_EQ, bands: [...DEFAULT_EQ.bands] }
          set({ eq })
          getEngine().applyEq(eq)
          get().showToast('Equalizer reset')
        },

        setSort: (sort) => set({ sort }),
        setFilter: (filter) => set({ filter }),

        setSleep: (mode, minutes) => {
          if (sleepTimer) clearTimeout(sleepTimer)
          sleepTimer = null
          if (mode === 'timer' && minutes) {
            const endsAt = Date.now() + minutes * 60000
            sleepTimer = setTimeout(() => {
              getEngine().pause()
              set({ sleep: { mode: 'off' } })
              get().notify('Sleep timer', `Playback stopped after ${minutes} minutes.`)
              get().showToast('Sleep timer ended')
            }, minutes * 60000)
            set({ sleep: { mode, endsAt, minutes } })
            get().showToast(`Music will stop in ${minutes} min`)
          } else if (mode === 'end') {
            set({ sleep: { mode: 'end' } })
            get().showToast('Music will stop at the end of this song')
          } else {
            set({ sleep: { mode: 'off' } })
            get().showToast('Sleep timer off')
          }
        },

        go: (tab) =>
          set((s) => {
            const cur = s.routes[s.routes.length - 1]
            if (cur.name === tab) return { overlays: [], sheet: null }
            return { routes: [...s.routes.slice(-19), { name: tab }], overlays: [], sheet: null }
          }),
        push: (r) => set((s) => ({ routes: [...s.routes, r], overlays: [], sheet: null })),
        back: () => set((s) => ({ routes: s.routes.length > 1 ? s.routes.slice(0, -1) : [{ name: 'home' }] })),
        openOverlay: (o) => set((s) => ({ overlays: [...s.overlays.filter((x) => x.name !== o.name), o], sheet: null })),
        closeOverlay: () => set((s) => ({ overlays: s.overlays.slice(0, -1) })),
        openSheet: (sheet) => set({ sheet }),
        closeSheet: () => set({ sheet: null }),
        showToast: (text) => set({ toast: { id: Date.now(), text } }),
        notify: (title, body) =>
          set((s) => ({ notifications: [{ id: uid('n'), title, body, at: Date.now(), read: false }, ...s.notifications].slice(0, 50) })),
        markRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
        clearNotifications: () => set({ notifications: [] }),
        setQuery: (query) => set({ query }),
        setPill: (pill) => set({ pill }),
      }
    },
    {
      name: 'beemusic-v1',
      partialize: (s): Data => ({
        songs: s.songs,
        playlists: s.playlists,
        favourites: s.favourites,
        playCounts: s.playCounts,
        history: s.history,
        lyrics: s.lyrics,
        positions: {},
        notifications: s.notifications,
        theme: s.theme,
        mode: s.mode,
        volume: s.volume,
        eq: s.eq,
        sort: s.sort,
        filter: s.filter,
        shuffle: s.shuffle,
        repeat: s.repeat,
        queue: s.queue,
        queueIndex: s.queueIndex,
        currentId: s.currentId,
      }),
    },
  ),
)

export function useCurrentSong() {
  return useBee((s) => (s.currentId ? s.songs.find((x) => x.id === s.currentId) : undefined))
}

export function useCover(song?: Song) {
  return useBee((s) => (song ? s.covers[song.id] ?? song.cover : undefined))
}

export function sortFilter(songs: Song[], sort: SortKey, filter: FilterKey, favs: string[], counts: Record<string, number>) {
  let list = songs
  if (filter === 'favourites') list = list.filter((s) => favs.includes(s.id))
  else if (filter === 'imported') list = list.filter((s) => !s.isSample)
  else if (filter === 'samples') list = list.filter((s) => s.isSample)
  const sorted = [...list]
  if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title))
  else if (sort === 'artist') sorted.sort((a, b) => a.artist.localeCompare(b.artist))
  else if (sort === 'duration') sorted.sort((a, b) => b.duration - a.duration)
  else if (sort === 'plays') sorted.sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0))
  else sorted.sort((a, b) => b.addedAt - a.addedAt)
  return sorted
}

export function searchSongs(songs: Song[], q: string) {
  const t = q.trim().toLowerCase()
  if (!t) return songs
  return songs.filter((s) => `${s.title} ${s.artist} ${s.album} ${s.genre}`.toLowerCase().includes(t))
}

export function uniqueHistory(history: HistoryEntry[]) {
  const seen = new Set<string>()
  const out: HistoryEntry[] = []
  for (const h of history) {
    if (seen.has(h.id)) continue
    seen.add(h.id)
    out.push(h)
  }
  return out
}
