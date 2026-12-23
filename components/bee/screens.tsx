'use client'

import { cn } from '@/lib/utils'
import { fmtTotal, relativeDay } from '@/lib/bee/format'
import { openFilePicker, searchSongs, sortFilter, uniqueHistory, useBee } from '@/lib/bee/store'
import type { ListKind, Song } from '@/lib/bee/types'
import { FolderPlus, Heart, History, ListMusic, Music, Pencil, Play, Plus, Shuffle, SlidersHorizontal, Trash2, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { GroupList, SearchBar } from './home-parts'
import { PlaylistGrid } from './playlist-cards'
import { Cover, EmptyState, GlassBtn, ScreenHeader, SectionHeader } from './primitives'
import { SongList } from './song-row'

function PlayBar({ ids }: { ids: string[] }) {
  const playList = useBee((s) => s.playList)
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => void playList(ids)} className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-bm-cta text-xs font-semibold text-bm-cta-fg shadow-md">
        <Play className="size-4 fill-current" /> Play
      </button>
      <button type="button" onClick={() => void playList(ids, true)} className="glass flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-bm-fg">
        <Shuffle className="size-4" /> Shuffle
      </button>
    </div>
  )
}

function AddSongsButton({ compact }: { compact?: boolean }) {
  const importing = useBee((s) => s.importing)
  return (
    <button type="button" onClick={() => openFilePicker()} className={cn('flex items-center gap-1.5 rounded-full bg-bm-primary font-semibold text-bm-primary-fg shadow-md', compact ? 'h-9 px-3 text-xs' : 'h-10 justify-center px-4 text-xs')}>
      <Plus className="size-4" /> {importing ? `Importing ${importing}…` : 'Add songs'}
    </button>
  )
}

function useSorted(list: Song[]) {
  const sort = useBee((s) => s.sort)
  const filter = useBee((s) => s.filter)
  const favs = useBee((s) => s.favourites)
  const counts = useBee((s) => s.playCounts)
  const query = useBee((s) => s.query)
  return useMemo(() => sortFilter(searchSongs(list, query), sort, filter, favs, counts), [list, sort, filter, favs, counts, query])
}

const Segments = <T extends string>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) => (
  <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4" role="tablist">
    {items.map((it) => (
      <button
        key={it.key}
        type="button"
        role="tab"
        aria-selected={value === it.key}
        onClick={() => onChange(it.key)}
        className={cn('h-8 shrink-0 rounded-full px-3 text-xs font-medium', value === it.key ? 'bg-bm-pill text-bm-pill-fg shadow-md' : 'glass text-bm-fg')}
      >
        {it.label}
      </button>
    ))}
  </div>
)

export function BrowseScreen() {
  const songs = useBee((s) => s.songs)
  const playlists = useBee((s) => s.playlists)
  const query = useBee((s) => s.query)
  const [tab, setTab] = useState<'genre' | 'artist' | 'album' | 'folder'>('genre')
  const results = useMemo(() => searchSongs(songs, query), [songs, query])
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title="Browse" subtitle={`${songs.length} songs • ${playlists.length} playlists`} />
      <SearchBar />
      {query.trim() ? (
        <>
          <SectionHeader title={`Results · ${results.length}`} />
          {results.length ? <SongList songs={results} /> : <EmptyState icon={<Music className="size-5" />} title="No results" body="Try a different title or artist." />}
        </>
      ) : (
        <>
          <Segments
            value={tab}
            onChange={setTab}
            items={[
              { key: 'genre', label: 'Genres' },
              { key: 'artist', label: 'Artists' },
              { key: 'album', label: 'Albums' },
              { key: 'folder', label: 'Folders' },
            ]}
          />
          <GroupList songs={songs} by={tab} />
          <SectionHeader title="Playlists" />
          <PlaylistGrid playlists={playlists} row withCreate />
        </>
      )}
    </div>
  )
}

export function LibraryScreen() {
  const songs = useBee((s) => s.songs)
  const playlists = useBee((s) => s.playlists)
  const openSheet = useBee((s) => s.openSheet)
  const [tab, setTab] = useState<'songs' | 'playlists' | 'artist' | 'album' | 'folder'>('songs')
  const sorted = useSorted(songs)
  const total = songs.reduce((a, s) => a + s.duration, 0)
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title="Library"
        subtitle={`${songs.length} songs • ${fmtTotal(total)} • ${songs.filter((s) => !s.isSample).length} imported`}
        right={
          <GlassBtn label="Sort and filter" onClick={() => openSheet({ type: 'sort-filter' })}>
            <SlidersHorizontal className="size-4" />
          </GlassBtn>
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <AddSongsButton />
        <button type="button" onClick={() => openFilePicker(true)} className="glass flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-bm-fg">
          <FolderPlus className="size-4" /> Add folder
        </button>
      </div>
      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { key: 'songs', label: 'Songs' },
          { key: 'playlists', label: 'Playlists' },
          { key: 'artist', label: 'Artists' },
          { key: 'album', label: 'Albums' },
          { key: 'folder', label: 'Folders' },
        ]}
      />
      {tab === 'songs' ? (
        sorted.length ? <SongList songs={sorted} /> : <EmptyState icon={<Music className="size-5" />} title="No songs" body="Add audio files from your device to build your library." action={<AddSongsButton compact />} />
      ) : tab === 'playlists' ? (
        <PlaylistGrid playlists={playlists} withCreate />
      ) : (
        <GroupList songs={songs} by={tab} />
      )}
    </div>
  )
}

export function PlaylistsScreen() {
  const playlists = useBee((s) => s.playlists)
  const openSheet = useBee((s) => s.openSheet)
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title="Playlists"
        subtitle={`${playlists.length} playlists`}
        right={
          <GlassBtn label="New playlist" onClick={() => openSheet({ type: 'prompt', title: 'New playlist', action: 'create-playlist' })}>
            <Plus className="size-4" />
          </GlassBtn>
        }
      />
      <PlaylistGrid playlists={playlists} withCreate />
    </div>
  )
}

export function FavouritesScreen() {
  const songs = useBee((s) => s.songs)
  const favs = useBee((s) => s.favourites)
  const list = favs.map((id) => songs.find((s) => s.id === id)).filter(Boolean) as Song[]
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title="Favourites" subtitle={`${list.length} liked songs`} />
      {list.length ? (
        <>
          <PlayBar ids={list.map((s) => s.id)} />
          <SongList songs={list} />
        </>
      ) : (
        <EmptyState icon={<Heart className="size-5" />} title="No favourites yet" body="Tap the heart on any song to save it here." />
      )}
    </div>
  )
}

export function SongsScreen() {
  const songs = useBee((s) => s.songs)
  const sorted = useSorted(songs)
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title="Songs" subtitle={`${songs.length} songs on this device`} right={<AddSongsButton compact />} />
      <SearchBar />
      {sorted.length ? (
        <>
          <PlayBar ids={sorted.map((s) => s.id)} />
          <SongList songs={sorted} />
        </>
      ) : (
        <EmptyState icon={<Music className="size-5" />} title="No songs" body="Add audio files from your device." />
      )}
    </div>
  )
}

export function ListScreen({ kind, title, ids }: { kind: ListKind; title: string; ids?: string[] }) {
  const songs = useBee((s) => s.songs)
  const counts = useBee((s) => s.playCounts)
  const history = useBee((s) => s.history)
  const favs = useBee((s) => s.favourites)
  const openSheet = useBee((s) => s.openSheet)
  const byId = (id: string) => songs.find((s) => s.id === id)

  let list: Song[] = []
  let subtitle = ''
  let icon = <Music className="size-5" />
  let emptyBody = 'Nothing here yet.'
  if (kind === 'most-played') {
    list = songs.filter((s) => counts[s.id]).sort((a, b) => counts[b.id] - counts[a.id])
    subtitle = 'Based on your play counts'
    icon = <TrendingUp className="size-5" />
    emptyBody = 'Play some songs and your most played tracks will show up here.'
  } else if (kind === 'history') {
    list = uniqueHistory(history).map((h) => byId(h.id)).filter(Boolean) as Song[]
    subtitle = `${history.length} plays`
    icon = <History className="size-5" />
    emptyBody = 'Songs you play will appear here.'
  } else if (kind === 'recently-added') {
    list = [...songs].sort((a, b) => b.addedAt - a.addedAt).slice(0, 24)
    subtitle = 'Newest in your library'
  } else if (kind === 'favourites') {
    list = favs.map(byId).filter(Boolean) as Song[]
    subtitle = 'Your liked songs'
    icon = <Heart className="size-5" />
  } else if (kind === 'group') {
    list = (ids ?? []).map(byId).filter(Boolean) as Song[]
    subtitle = `${list.length} songs`
  } else {
    list = sortFilter(songs, useBee.getState().sort, useBee.getState().filter, favs, counts)
    subtitle = `${list.length} songs`
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        right={
          kind === 'history' && list.length ? (
            <GlassBtn label="Clear history" onClick={() => openSheet({ type: 'confirm', title: 'Clear history?', body: 'This clears recently played and play counts.', action: 'clear-history' })}>
              <Trash2 className="size-4" />
            </GlassBtn>
          ) : undefined
        }
      />
      {list.length ? (
        <>
          <PlayBar ids={list.map((s) => s.id)} />
          {kind === 'history' ? (
            <div className="flex flex-col gap-2">
              {uniqueHistory(history)
                .slice(0, 100)
                .map((h) => {
                  const s = byId(h.id)
                  if (!s) return null
                  return (
                    <div key={h.id} className="flex flex-col gap-0.5">
                      <span className="px-1 text-[10px] font-medium uppercase tracking-wider text-bm-muted">
                        {relativeDay(h.at)} · {new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <SongList songs={[s]} context={list.map((x) => x.id)} />
                    </div>
                  )
                })}
            </div>
          ) : kind === 'most-played' ? (
            <div className="flex flex-col gap-2">
              {list.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span className="w-5 text-center text-xs font-bold text-bm-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <SongList songs={[s]} context={list.map((x) => x.id)} />
                  </div>
                  <span className="w-10 text-right text-[10px] text-bm-muted">{counts[s.id]}×</span>
                </div>
              ))}
            </div>
          ) : (
            <SongList songs={list} />
          )}
        </>
      ) : (
        <EmptyState icon={icon} title="Nothing here yet" body={emptyBody} />
      )}
    </div>
  )
}

export function PlaylistScreen({ id }: { id: string }) {
  const pl = useBee((s) => s.playlists.find((p) => p.id === id))
  const songs = useBee((s) => s.songs)
  const covers = useBee((s) => s.covers)
  const openSheet = useBee((s) => s.openSheet)
  if (!pl) return <EmptyState icon={<ListMusic className="size-5" />} title="Playlist not found" body="It may have been deleted." />
  const list = pl.songIds.map((sid) => songs.find((s) => s.id === sid)).filter(Boolean) as Song[]
  const total = list.reduce((a, s) => a + s.duration, 0)
  const cover = pl.cover ?? (list[0] ? covers[list[0].id] ?? list[0].cover : undefined)
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title={pl.name}
        subtitle={`${list.length} songs • ${fmtTotal(total)}`}
        right={
          <div className="flex gap-1.5">
            <GlassBtn label="Rename playlist" onClick={() => openSheet({ type: 'prompt', title: 'Rename playlist', initial: pl.name, action: 'rename-playlist', playlistId: pl.id })}>
              <Pencil className="size-4" />
            </GlassBtn>
            <GlassBtn label="Delete playlist" onClick={() => openSheet({ type: 'confirm', title: `Delete "${pl.name}"?`, body: 'Songs stay in your library.', action: 'delete-playlist', targetId: pl.id })}>
              <Trash2 className="size-4" />
            </GlassBtn>
          </div>
        }
      />
      <div className="glass flex items-center gap-3 rounded-3xl p-3">
        {cover ? <img src={cover || '/placeholder.svg'} alt="" className="size-24 rounded-2xl object-cover shadow-md" /> : <Cover className="size-24" rounded="rounded-2xl" />}
        <div className="min-w-0">
          <p className="text-base font-bold text-bm-fg">{pl.name}</p>
          {pl.description && <p className="text-xs leading-relaxed text-bm-muted">{pl.description}</p>}
          <button type="button" onClick={() => openSheet({ type: 'pick-songs', playlistId: pl.id })} className="mt-2 flex h-8 items-center gap-1 rounded-full bg-bm-badge px-3 text-xs font-semibold text-bm-badge-fg">
            <Plus className="size-3.5" /> Add songs
          </button>
        </div>
      </div>
      {list.length ? (
        <>
          <PlayBar ids={list.map((s) => s.id)} />
          <SongList songs={list} playlistId={pl.id} />
        </>
      ) : (
        <EmptyState icon={<ListMusic className="size-5" />} title="Empty playlist" body="Add songs from your library to this playlist." />
      )}
    </div>
  )
}
