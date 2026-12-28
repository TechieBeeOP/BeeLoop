export type ThemeId = 'lime' | 'terracotta' | 'teal' | 'navy' | 'minimal' | 'aurora' | 'beeop'
export type Mode = 'light' | 'dark'

export interface Song {
  id: string
  title: string
  artist: string
  album: string
  genre: string
  duration: number
  addedAt: number
  isSample: boolean
  folder: string
  cover?: string
  hasStoredCover?: boolean
  fileName?: string
  deviceUri?: string
  sampleSeed?: number
}

export interface Playlist {
  id: string
  name: string
  description?: string
  songIds: string[]
  cover?: string
  createdAt: number
}

export interface HistoryEntry {
  id: string
  at: number
}

export interface AppNotification {
  id: string
  title: string
  body: string
  at: number
  read: boolean
}

export type RepeatMode = 'off' | 'all' | 'one'

export type SortKey = 'added' | 'title' | 'artist' | 'duration' | 'plays'
export type FilterKey = 'all' | 'favourites' | 'imported' | 'samples'

export interface EqState {
  enabled: boolean
  bands: number[]
  bass: number
  virtualizer: number
  preset: string
}

export interface SleepState {
  mode: 'off' | 'timer' | 'end'
  endsAt?: number
  minutes?: number
}

export type TabName = 'home' | 'browse' | 'library' | 'playlists' | 'favourites' | 'songs' | 'settings'

export type ListKind =
  | 'most-played'
  | 'history'
  | 'all-songs'
  | 'recently-added'
  | 'favourites'
  | 'group'

export type Route =
  | { name: TabName }
  | { name: 'list'; kind: ListKind; title: string; ids?: string[] }
  | { name: 'playlist'; id: string }

export type Overlay =
  | { name: 'player' }
  | { name: 'equalizer' }
  | { name: 'lyrics'; songId?: string; edit?: boolean }
  | { name: 'queue' }
  | { name: 'visualizer' }
| { name: 'tagEditor'; songId: string }

export type Sheet =
  | { type: 'song-menu'; songId: string; playlistId?: string }
  | { type: 'sort-filter' }
  | { type: 'sleep' }
  | { type: 'output' }
  | { type: 'player-menu' }
  | { type: 'add-to-playlist'; songIds: string[] }
  | { type: 'song-info'; songId: string }
  | { type: 'prompt'; title: string; initial?: string; action: 'create-playlist' | 'rename-playlist'; playlistId?: string; songIds?: string[] }
  | { type: 'confirm'; title: string; body: string; action: 'reset' | 'clear-history' | 'delete-playlist' | 'remove-song'; targetId?: string }
  | { type: 'notifications' }
  | { type: 'about' }
  | { type: 'pick-songs'; playlistId: string }

export type PillKey =
  | 'all'
  | 'songs'
  | 'playlists'
  | 'favourites'
  | 'artists'
  | 'albums'
  | 'genres'
  | 'folders'
  | `genre:${string}`
