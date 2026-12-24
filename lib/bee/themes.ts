import type { PillKey, TabName, ThemeId } from './types'

export type PlayerAction = 'sleep' | 'equalizer' | 'lyrics' | 'queue' | 'share'

export interface ThemeConfig {
  id: ThemeId
  name: string
  description: string
  swatches: [string, string, string]
  logo: string
  themeColor: string
  nav: { tab: TabName; label: string }[]
  micCenter: boolean
  pills: PillKey[]
  featured: {
    playlistId: string
    tag: string
    title: string
    titleAccent?: string
    subtitle: string
    art: string
  }
  player: {
    art: 'circle' | 'square'
    actions: PlayerAction[]
    volume: 'above' | 'below'
    extra: 'none' | 'up-next' | 'lyrics-card' | 'lyrics-pill'
    waveform: boolean
    actionStatus: boolean
  }
}

export const THEME_ORDER: ThemeId[] = ['lime', 'terracotta', 'teal', 'navy', 'minimal', 'aurora', 'beeop']

export const THEMES: Record<ThemeId, ThemeConfig> = {
  lime: {
    id: 'lime',
    name: 'Lime Charcoal',
    description: 'Neon lime on charcoal glass',
    swatches: ['#c8f031', '#2a2d2b', '#eef0ea'],
    logo: '/brand/bee-charcoal.png',
    themeColor: '#eef0ea',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'browse', label: 'Browse' },
      { tab: 'library', label: 'Library' },
      { tab: 'favourites', label: 'Favourites' },
      { tab: 'settings', label: 'Profile' },
    ],
    micCenter: false,
    pills: ['all', 'playlists', 'albums', 'songs', 'artists', 'favourites', 'genres', 'folders'],
    featured: {
      playlistId: 'pl-feel-beat',
      tag: 'FEATURED • NEW RELEASE',
      title: 'Feel the Beat',
      titleAccent: 'All Day Long',
      subtitle: 'Curated hits, fresh albums and top charts.',
      art: '/art/featured-lime.png',
    },
    player: {
      art: 'circle',
      actions: ['sleep', 'equalizer', 'lyrics', 'queue'],
      volume: 'below',
      extra: 'none',
      waveform: true,
      actionStatus: true,
    },
  },
  terracotta: {
    id: 'terracotta',
    name: 'Terracotta Brown',
    description: 'Warm clay tones on cream',
    swatches: ['#d4572e', '#5a2618', '#fbf0e6'],
    logo: '/brand/bee-charcoal.png',
    themeColor: '#fbf0e6',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'browse', label: 'Discover' },
      { tab: 'library', label: 'Library' },
      { tab: 'favourites', label: 'Favourites' },
    ],
    micCenter: false,
    pills: ['all', 'genre:Pop', 'genre:Lo-Fi', 'genre:Jazz', 'genre:Chill', 'genre:Workout', 'songs', 'playlists', 'artists', 'albums', 'folders'],
    featured: {
      playlistId: 'pl-evening-chill',
      tag: 'FEATURED • TOP MIX',
      title: 'Evening Chill Mix',
      subtitle: 'Relaxing beats for your night',
      art: '/art/featured-terracotta.png',
    },
    player: {
      art: 'circle',
      actions: ['sleep', 'equalizer', 'lyrics', 'share'],
      volume: 'above',
      extra: 'up-next',
      waveform: true,
      actionStatus: false,
    },
  },
  teal: {
    id: 'teal',
    name: 'Teal Yellow',
    description: 'Fresh teal with sunny yellow',
    swatches: ['#149a92', '#f7cf2e', '#f3f1e8'],
    logo: '/brand/bee-teal.png',
    themeColor: '#f3f1e8',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'browse', label: 'Browse' },
      { tab: 'library', label: 'Library' },
      { tab: 'settings', label: 'Profile' },
    ],
    micCenter: true,
    pills: ['all', 'songs', 'playlists', 'favourites', 'artists', 'genres', 'albums', 'folders'],
    featured: {
      playlistId: 'pl-golden-hour',
      tag: 'FEATURED PLAYLIST',
      title: 'Golden Hour Vibes',
      subtitle: 'Chill Beats for Your Day',
      art: '/covers/golden-hour-vibes.png',
    },
    player: {
      art: 'circle',
      actions: ['sleep', 'equalizer', 'share', 'queue'],
      volume: 'below',
      extra: 'lyrics-card',
      waveform: true,
      actionStatus: true,
    },
  },
  navy: {
    id: 'navy',
    name: 'Navy Coral',
    description: 'Deep navy with coral glow',
    swatches: ['#1f2f73', '#f26b45', '#f8efe6'],
    logo: '/brand/bee-navy.png',
    themeColor: '#f8efe6',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'browse', label: 'Discover' },
      { tab: 'playlists', label: 'Playlists' },
      { tab: 'favourites', label: 'Favourites' },
    ],
    micCenter: false,
    pills: ['all', 'songs', 'playlists', 'favourites', 'artists', 'albums', 'genres', 'folders'],
    featured: {
      playlistId: 'pl-golden-hour',
      tag: 'FEATURED',
      title: 'Golden Hour Vibes',
      subtitle: 'BeeMusic Picks',
      art: '/art/featured-navy.png',
    },
    player: {
      art: 'circle',
      actions: ['sleep', 'equalizer', 'share', 'queue'],
      volume: 'above',
      extra: 'lyrics-pill',
      waveform: true,
      actionStatus: true,
    },
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal White',
    description: 'Clean white, pure black',
    swatches: ['#141414', '#ffffff', '#e7e7ea'],
    logo: '/brand/bee-charcoal.png',
    themeColor: '#f6f6f7',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'songs', label: 'Songs' },
      { tab: 'playlists', label: 'Playlists' },
      { tab: 'settings', label: 'Settings' },
    ],
    micCenter: false,
    pills: ['all', 'songs', 'albums', 'artists', 'folders', 'playlists', 'favourites', 'genres'],
    featured: {
      playlistId: 'pl-golden-hour',
      tag: '',
      title: 'Golden Hour Vibes',
      subtitle: '',
      art: '/covers/golden-hour-vibes.png',
    },
    player: {
      art: 'square',
      actions: [],
      volume: 'below',
      extra: 'none',
      waveform: false,
      actionStatus: false,
    },
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora Night',
    description: 'Dark glass with a green glow',
    swatches: ['#3ddc84', '#0b1110', '#1c6f9c'],
    logo: '/brand/bee-charcoal.png',
    themeColor: '#0b1110',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'songs', label: 'Songs' },
      { tab: 'browse', label: 'Browse' },
      { tab: 'playlists', label: 'Playlists' },
    ],
    micCenter: false,
    pills: ['all', 'folders', 'albums', 'artists'],
    featured: { playlistId: 'pl-golden-hour', tag: '', title: '', subtitle: '', art: '/covers/golden-hour-vibes.png' },
    player: { art: 'square', actions: [], volume: 'below', extra: 'none', waveform: false, actionStatus: false },
  },
  beeop: {
    id: 'beeop',
    name: 'BeeOP Liquid Glass',
    description: 'Glass bubbles that take colour from the artwork',
    swatches: ['#4f8cff', '#ffd23f', '#f5f7ff'],
    logo: '/brand/bee-charcoal.png',
    themeColor: '#f5f7ff',
    nav: [
      { tab: 'home', label: 'Home' },
      { tab: 'browse', label: 'Search' },
      { tab: 'playlists', label: 'Playlists' },
      { tab: 'settings', label: 'Settings' },
    ],
    micCenter: false,
    pills: ['all', 'playlists', 'albums', 'songs', 'artists', 'favourites', 'genres', 'folders'],
    featured: {
      playlistId: 'pl-feel-beat',
      tag: 'FEATURED',
      title: 'Feel the Beat',
      subtitle: 'Curated hits and fresh albums.',
      art: '/art/featured-lime.png',
    },
    player: {
      art: 'circle',
      actions: ['sleep', 'equalizer', 'lyrics', 'queue'],
      volume: 'below',
      extra: 'lyrics-pill',
      waveform: false,
      actionStatus: true,
    },
  },
}

export const PILL_LABELS: Record<string, string> = {
  all: 'All',
  songs: 'Songs',
  playlists: 'Playlists',
  favourites: 'Favourites',
  artists: 'Artists',
  albums: 'Albums',
  genres: 'Genres',
  folders: 'Folders',
}

export function pillLabel(p: PillKey) {
  if (p.startsWith('genre:')) return p.slice(6)
  return PILL_LABELS[p] ?? p
}
