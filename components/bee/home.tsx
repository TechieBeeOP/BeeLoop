'use client'

import { fmtTotal } from '@/lib/bee/format'
import { sortFilter, uniqueHistory, useBee } from '@/lib/bee/store'
import { ChevronDown, Headphones, Play } from 'lucide-react'
import { useMemo } from 'react'
import { AuroraHome } from './aurora'
import { BeeOpHome } from './beeop-home'
import { ActionRow, FilteredContent, HomeHeader, Pills, SearchBar } from './home-parts'
import { PlaylistGrid, SmartPlaylists } from './playlist-cards'
import { EmptyState, SectionHeader, useTheme } from './primitives'
import { SongList, SongRow } from './song-row'

function useFeatured() {
  const theme = useTheme()
  const pl = useBee(
    (s) => s.playlists.find((p) => p.id === theme.featured.playlistId) ?? s.playlists[0],
  )
  const songs = useBee((s) => s.songs)
  const ids = (pl?.songIds ?? []).filter((id) => songs.some((x) => x.id === id))
  const total = ids.reduce(
    (a, id) => a + (songs.find((x) => x.id === id)?.duration ?? 0),
    0,
  )
  return { pl, ids, total, theme }
}

// One card layout for all five themes. Art, text and accent colour come from the theme.
function FeaturedCard() {
  const { pl, ids, total, theme } = useFeatured()
  const playList = useBee((s) => s.playList)
  const push = useBee((s) => s.push)
  if (!pl) return null
  const f = theme.featured
  const play = (e: React.MouseEvent) => {
    e.stopPropagation()
    void playList(ids)
  }
  const open = () => push({ name: 'playlist', id: pl.id })

  return (
    <div
      onClick={open}
      className="relative h-[170px] shrink-0 cursor-pointer overflow-hidden rounded-3xl bm-card text-white"
    >
      <img
        src={f.art || '/placeholder.svg'}
        alt=""
        className="absolute inset-y-0 right-0 h-full w-[62%] object-cover [mask-image:linear-gradient(to_right,transparent,black_40%)]"
      />
      <div className="relative flex h-full flex-col justify-center px-[18px]">
        <span className="w-fit rounded-full bg-bm-hero-accent px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-bm-hero-accent-fg">
          {f.tag}
        </span>
        <h3 className="mt-2 max-w-[65%] text-xl font-bold leading-tight">
          {f.title}
          {f.titleAccent && (
            <span className="block text-bm-hero-accent">{f.titleAccent}</span>
          )}
        </h3>
        <p className="mt-1 max-w-[65%] truncate text-xs text-white/80">{f.subtitle}</p>
        <div className="mt-2 flex items-center gap-3 text-xs">
          <button
            type="button"
            aria-label={`Play ${pl.name}`}
            onClick={play}
            className="flex size-9 items-center justify-center rounded-full bg-bm-hero-accent text-bm-hero-accent-fg ring-1 ring-white/60"
          >
            <Play className="ml-0.5 size-4 fill-current" />
          </button>
          <span>
            {ids.length} Songs • {fmtTotal(total)}
          </span>
          <Headphones className="size-3.5" />
        </div>
      </div>
    </div>
  )
}

function HomeSections() {
  const theme = useTheme()
  const songs = useBee((s) => s.songs)
  const playlists = useBee((s) => s.playlists)
  const counts = useBee((s) => s.playCounts)
  const history = useBee((s) => s.history)
  const sort = useBee((s) => s.sort)
  const filter = useBee((s) => s.filter)
  const favs = useBee((s) => s.favourites)
  const push = useBee((s) => s.push)
  const setSort = useBee((s) => s.setSort)
  const openSheet = useBee((s) => s.openSheet)

  const sorted = useMemo(
    () => sortFilter(songs, sort, filter, favs, counts),
    [songs, sort, filter, favs, counts],
  )
  const recent = useMemo(() => {
    const h = uniqueHistory(history)
      .map((e) => ({ song: songs.find((x) => x.id === e.id), at: e.at }))
      .filter((x) => x.song)
    if (h.length >= 3) return h.slice(0, 4)
    const extra = songs.filter((s) => !h.some((x) => x.song!.id === s.id)).slice(0, 4 - h.length)
    return [...h, ...extra.map((s) => ({ song: s, at: 0 }))]
  }, [history, songs])
  const seeAllSongs = () => push({ name: 'list', kind: 'all-songs', title: 'All Songs' })
  const seeHistory = () => push({ name: 'list', kind: 'history', title: 'Recently Played' })
  const seePlaylists = () => push({ name: 'playlists' })
  const userPlaylists = playlists.filter((p) => p.id !== theme.featured.playlistId)

  if (!songs.length) {
    return (
      <EmptyState
        icon={<Headphones className="size-5" />}
        title="Your library is empty"
        body="Add songs from your device in Settings → Add Songs. They are stored offline in this browser."
      />
    )
  }

  if (theme.id === 'lime') {
    return (
      <>
        <FeaturedCard />
        <SectionHeader title="Top Songs" onSeeAll={seeAllSongs} />
        <div className="-mt-1.5">
          <SongList songs={sorted.slice(0, 4)} context={sorted.map((s) => s.id)} />
        </div>
        <SectionHeader title="Popular Playlists" onSeeAll={seePlaylists} />
        <PlaylistGrid playlists={userPlaylists} row />
      </>
    )
  }
  if (theme.id === 'terracotta') {
    return (
      <>
        <FeaturedCard />
        <SectionHeader title="Playlists" onSeeAll={seePlaylists} />
        <PlaylistGrid playlists={userPlaylists} row />
        <SectionHeader title="Songs" onSeeAll={seeAllSongs} />
        <SongList songs={sorted.slice(0, 5)} context={sorted.map((s) => s.id)} />
      </>
    )
  }
  if (theme.id === 'teal') {
    return (
      <>
        <FeaturedCard />
        <SectionHeader title="Recently Played" onSeeAll={seeHistory} />
        <div className="flex flex-col gap-1.5">
          {recent.slice(0, 3).map((r, i) => (
            <SongRow
              key={r.song!.id}
              song={r.song!}
              index={i}
              context={recent.map((x) => x.song!.id)}
              lastPlayed={r.at || undefined}
            />
          ))}
        </div>
        <SectionHeader title="Playlists For You" onSeeAll={seePlaylists} />
        <PlaylistGrid playlists={userPlaylists} row />
      </>
    )
  }
  if (theme.id === 'navy') {
    const sortLabel =
      sort === 'added'
        ? 'Newest'
        : sort === 'title'
          ? 'A–Z'
          : sort === 'artist'
            ? 'Artist'
            : sort === 'plays'
              ? 'Popular'
              : 'Longest'
    return (
      <>
        <SectionHeader title="Featured Playlist" onSeeAll={seePlaylists} />
        <FeaturedCard />
        <SectionHeader
          title="Popular Songs"
          action={
            <button
              type="button"
              onClick={() => {
                const order = ['added', 'plays', 'title', 'artist', 'duration'] as const
                setSort(order[(order.indexOf(sort) + 1) % order.length])
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                openSheet({ type: 'sort-filter' })
              }}
              className="glass flex items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-medium text-bm-accent"
              aria-label={`Sort order: ${sortLabel}. Tap to change`}
            >
              {sortLabel} <ChevronDown className="size-3.5" />
            </button>
          }
        />
        <SongList songs={sorted.slice(0, 6)} context={sorted.map((s) => s.id)} />
      </>
    )
  }
  return (
    <>
      <SectionHeader title="Recently Played" onSeeAll={seeHistory} />
      <div className="flex flex-col gap-1.5">
        {recent.map((r, i) => (
          <SongRow key={r.song!.id} song={r.song!} index={i} context={recent.map((x) => x.song!.id)} />
        ))}
      </div>
      <SectionHeader title="Your Playlists" onSeeAll={seePlaylists} />
      <SmartPlaylists />
    </>
  )
}

export function HomeScreen() {
  const theme = useTheme()
  const pill = useBee((s) => s.pill)
  const query = useBee((s) => s.query)
  const showSections = pill === 'all' && !query.trim()
  if (theme.id === 'aurora') return <AuroraHome />
  if (theme.id === 'beeop') return <BeeOpHome />
  return (
    <div className="flex flex-col gap-3">
      <HomeHeader />
      {theme.id !== 'minimal' && <SearchBar />}
      <Pills />
      <ActionRow />
      {theme.id === 'minimal' && <SearchBar />}
      {showSections ? <HomeSections /> : <FilteredContent />}
    </div>
  )
}
