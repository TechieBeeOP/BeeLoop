'use client'

import { cn } from '@/lib/utils'
import { greeting, todayLabel } from '@/lib/bee/format'
import { pillLabel } from '@/lib/bee/themes'
import { searchSongs, sortFilter, useBee } from '@/lib/bee/store'
import type { PillKey, Song } from '@/lib/bee/types'
import {
  Clock,
  Disc3,
  Folder,
  Globe,
  Headphones,
  Heart,
  Home as HomeIcon,
  LayoutGrid,
  Leaf,
  ListMusic,
  Mic2,
  Music,
  Search,
  Shuffle,
  SlidersHorizontal,
  TrendingUp,
  User,
  X,
} from 'lucide-react'
import { useMemo } from 'react'
import { Avatar, BeeLogo, BellBtn, EmptyState, GlassBtn, SectionHeader, useTheme } from './primitives'
import { SongList } from './song-row'
import { PlaylistGrid } from './playlist-cards'

export function focusSearch() {
  const el = document.getElementById('bm-search') as HTMLInputElement | null
  el?.focus()
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

export function HomeHeader() {
  const theme = useTheme()
  const g = greeting()

  if (theme.id === 'minimal') {
    return (
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-bm-muted">{todayLabel()}</p>
          <h1 className="text-xl font-bold tracking-tight text-bm-fg">{g}</h1>
          <p className="text-xs text-bm-muted">Bee Music • Your Library</p>
        </div>
        <div className="flex items-center gap-2">
          <GlassBtn label="Search" className="size-9" onClick={focusSearch}>
            <Search className="size-4" />
          </GlassBtn>
          <Avatar />
        </div>
      </div>
    )
  }

  if (theme.id === 'navy') {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <BeeLogo />
          <div className="flex items-center gap-2">
            <GlassBtn label="Search" className="size-9" onClick={focusSearch}>
              <Search className="size-4" />
            </GlassBtn>
            <BellBtn />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-bm-accent">{todayLabel()}</p>
            <h1 className="text-balance text-lg font-bold leading-tight tracking-tight text-bm-fg">
              {g}, <br />
              let&apos;s <span className="text-bm-accent">listen.</span>
            </h1>
          </div>
          <Avatar className="size-12" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <BeeLogo />
        <div className="flex items-center gap-2">
          <BellBtn />
          <Avatar />
        </div>
      </div>
      {theme.id === 'terracotta' ? (
        <TerracottaGreeting greet={g} />
      ) : (
        <div>
          <p className="text-xs text-bm-muted">{g},</p>
          <h1 className="text-balance text-lg font-bold tracking-tight text-bm-fg">
            {theme.id === 'teal' ? (
              <>
                What will you <span className="underline decoration-bm-alt decoration-2 underline-offset-4">listen</span> to today?
              </>
            ) : (
              'What do you want to hear?'
            )}
          </h1>
        </div>
      )}
    </div>
  )
}

function TerracottaGreeting({ greet }: { greet: string }) {
  const favCount = useBee((s) => s.favourites.length)
  const go = useBee((s) => s.go)
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="flex items-center gap-1 text-xs font-medium text-bm-primary">
          {greet} <Headphones className="size-3.5" />
        </p>
        <h1 className="text-balance text-lg font-bold leading-tight tracking-tight text-bm-fg">
          Feel the <span className="underline decoration-bm-primary decoration-2 underline-offset-4">music,</span>
          <br />
          every day.
        </h1>
        <p className="mt-0.5 text-xs text-bm-muted">Your favourite songs in one place.</p>
      </div>
      <button
        type="button"
        onClick={() => go('favourites')}
        className="glass flex shrink-0 items-center gap-2 rounded-2xl px-3 py-1.5 text-left text-bm-primary shadow-md shadow-bm-primary/15"
      >
        <Heart className="size-4 fill-current" />
        <span className="leading-tight">
          <span className="block text-sm font-bold">{favCount}</span>
          <span className="block text-[10px] text-bm-muted">Liked songs</span>
        </span>
      </button>
    </div>
  )
}

export function SearchBar() {
  const theme = useTheme()
  const query = useBee((s) => s.query)
  const setQuery = useBee((s) => s.setQuery)
  const openSheet = useBee((s) => s.openSheet)
  const placeholder =
    theme.id === 'terracotta'
      ? 'Search songs, artists, playlists...'
      : theme.id === 'teal'
        ? 'Search songs, playlists, artists...'
        : theme.id === 'navy'
          ? 'Search songs, artists...'
          : 'Search songs, artists, albums...'
  const inner = theme.id === 'teal'
  const big = theme.id === 'aurora'
  return (
    <div className={cn('flex items-center', big ? 'gap-1.5' : 'gap-2')}>
      <label className={cn('glass relative flex flex-1 items-center rounded-full pr-1', big ? 'h-14 gap-3 pl-5' : 'h-10 gap-2 pl-3.5')}>
        <Search className={cn('shrink-0 text-bm-muted', big ? 'size-5' : 'size-4')} aria-hidden />
        <span className="sr-only">Search</span>
        <input
          id="bm-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className={cn('h-full min-w-0 flex-1 bg-transparent text-bm-fg outline-none placeholder:text-bm-muted', big ? 'text-[15px]' : 'text-[13px]')}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="p-1 text-bm-muted">
            <X className="size-3.5" />
          </button>
        )}
        {inner && (
          <button
            type="button"
            aria-label="Sort and filter"
            onClick={() => openSheet({ type: 'sort-filter' })}
            className="flex size-8 items-center justify-center rounded-full bg-bm-filter text-bm-filter-fg shadow-md ring-1 ring-white/55"
          >
            <SlidersHorizontal className="size-4" />
          </button>
        )}
      </label>
      {!inner && (
        <button
          type="button"
          aria-label="Sort and filter"
          onClick={() => openSheet({ type: 'sort-filter' })}
          className={cn(
            'glass flex shrink-0 items-center justify-center text-bm-fg',
            big ? 'size-12 [&_svg]:size-6' : 'size-10',
            theme.id === 'minimal' || big ? 'rounded-full' : 'rounded-xl',
          )}
        >
          <SlidersHorizontal className="size-4" />
        </button>
      )}
    </div>
  )
}

const PILL_ICONS: Record<string, typeof Music> = {
  all: LayoutGrid,
  songs: Music,
  playlists: ListMusic,
  favourites: Heart,
  artists: User,
  albums: Disc3,
  genres: Globe,
  folders: Folder,
  'genre:Pop': Music,
  'genre:Lo-Fi': Headphones,
  'genre:Jazz': Mic2,
  'genre:Chill': Leaf,
  'genre:Workout': TrendingUp,
}

export function Pills() {
  const theme = useTheme()
  const pill = useBee((s) => s.pill)
  const setPill = useBee((s) => s.setPill)
  const showIcons = theme.id === 'teal' || theme.id === 'terracotta' || theme.id === 'minimal'
  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4" role="tablist" aria-label="Categories">
      {theme.pills.map((p) => {
        const active = pill === p
        const Icon = p === 'all' && theme.id === 'terracotta' ? HomeIcon : PILL_ICONS[p] ?? Music
        return (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setPill(p)}
            className={cn(
              'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition',
              active ? 'bg-bm-pill text-bm-pill-fg shadow-md ring-1 ring-white/45' : 'glass text-bm-fg',
            )}
          >
            {active && !showIcons && <span className="size-1.5 rounded-full bg-current" />}
            {showIcons && !(theme.id === 'minimal' && p === 'all') && <Icon className="size-3.5" aria-hidden />}
            {theme.id === 'minimal' && p === 'all' && active && <span className="size-1.5 rounded-full bg-current" />}
            {pillLabel(p)}
            {theme.id === 'navy' && p === 'favourites' && <Heart className="size-3 fill-current opacity-60" />}
          </button>
        )
      })}
    </div>
  )
}

export function ActionRow() {
  const shuffleAll = useBee((s) => s.shuffleAll)
  const push = useBee((s) => s.push)
  return (
    <div className="grid grid-cols-[1fr_1.1fr_1.1fr] gap-2">
      <button
        type="button"
        onClick={() => void shuffleAll()}
        className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-bm-cta text-xs font-semibold text-bm-cta-fg shadow-lg shadow-bm-cta/25 ring-1 ring-white/55"
      >
        <Shuffle className="size-4" /> Shuffle All
      </button>
      <button
        type="button"
        onClick={() => push({ name: 'list', kind: 'most-played', title: 'Most Played' })}
        className="glass flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-bm-fg"
      >
        <TrendingUp className="size-4" /> Most Played
      </button>
      <button
        type="button"
        onClick={() => push({ name: 'list', kind: 'recently-added', title: 'Recently Added' })}
        className="glass flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-bm-fg"
      >
        <Clock className="size-4" /> Last Added
      </button>
    </div>
  )
}

export function groupSongs(songs: Song[], key: 'artist' | 'album' | 'genre' | 'folder') {
  const map = new Map<string, Song[]>()
  for (const s of songs) {
    const k = s[key] || 'Unknown'
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(s)
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}

export function GroupList({ songs, by }: { songs: Song[]; by: 'artist' | 'album' | 'genre' | 'folder' }) {
  const push = useBee((s) => s.push)
  const playList = useBee((s) => s.playList)
  const groups = groupSongs(songs, by)
  const Icon = by === 'artist' ? User : by === 'album' ? Disc3 : by === 'genre' ? Globe : Folder
  if (!groups.length) {
    return (
      <EmptyState
        icon={<Icon className="size-5" />}
        title="Nothing here yet"
        body="Add songs to see them grouped here."
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {groups.map(([name, list]) => (
        <div key={name} className="glass flex items-center gap-3 rounded-2xl p-2">
          <button
            type="button"
            onClick={() =>
              push({ name: 'list', kind: 'group', title: name, ids: list.map((s) => s.id) })
            }
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-bm-badge text-bm-badge-fg">
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-bm-fg">{name}</p>
              <p className="text-xs text-bm-muted">
                {list.length} song{list.length > 1 ? 's' : ''}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => void playList(list.map((s) => s.id))}
            className="rounded-full bg-bm-primary px-3 py-1.5 text-[11px] font-semibold text-bm-primary-fg shadow-md ring-1 ring-white/45"
          >
            Play
          </button>
        </div>
      ))}
    </div>
  )
}

export function FilteredContent() {
  const pill = useBee((s) => s.pill)
  const query = useBee((s) => s.query)
  const songs = useBee((s) => s.songs)
  const sort = useBee((s) => s.sort)
  const filter = useBee((s) => s.filter)
  const favs = useBee((s) => s.favourites)
  const counts = useBee((s) => s.playCounts)
  const playlists = useBee((s) => s.playlists)

  const base = useMemo(
    () => sortFilter(searchSongs(songs, query), sort, filter, favs, counts),
    [songs, query, sort, filter, favs, counts],
  )

  const p: PillKey = pill
  if (p === 'playlists') {
    const q = query.trim().toLowerCase()
    return <PlaylistGrid playlists={playlists.filter((pl) => pl.name.toLowerCase().includes(q))} />
  }
  if (p === 'artists') return <GroupList songs={base} by="artist" />
  if (p === 'albums') return <GroupList songs={base} by="album" />
  if (p === 'genres') return <GroupList songs={base} by="genre" />
  if (p === 'folders') return <GroupList songs={base} by="folder" />
  let list = base
  let title = query ? `Results for "${query}"` : 'All Songs'
  if (p === 'favourites') {
    list = base.filter((s) => favs.includes(s.id))
    title = 'Favourites'
  } else if (p.startsWith('genre:')) {
    const g = p.slice(6).toLowerCase()
    list = base.filter((s) => s.genre.toLowerCase() === g)
    title = p.slice(6)
  } else if (p === 'songs') title = query ? title : 'Songs'
  const matchedPlaylists = query
    ? playlists.filter((pl) => pl.name.toLowerCase().includes(query.trim().toLowerCase()))
    : []
  return (
    <div className="flex flex-col gap-2">
      <SectionHeader title={`${title} · ${list.length}`} />
      {list.length ? (
        <SongList songs={list} />
      ) : (
        <EmptyState
          icon={<Search className="size-5" />}
          title="No songs found"
          body="Try another search, a different category, or add songs from your device."
        />
      )}
      {matchedPlaylists.length > 0 && (
        <>
          <SectionHeader title="Playlists" />
          <PlaylistGrid playlists={matchedPlaylists} />
        </>
      )}
    </div>
  )
}
