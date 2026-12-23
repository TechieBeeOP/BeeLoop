'use client'

import { cn } from '@/lib/utils'
import { fmtTime, fmtTotal } from '@/lib/bee/format'
import { sortFilter, uniqueHistory, useBee, useClock } from '@/lib/bee/store'
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Clock,
  Headphones,
  Heart,
  Play,
  Plus,
  Star,
} from 'lucide-react'
import { useMemo } from 'react'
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

function FeaturedCard() {
  const { pl, ids, total, theme } = useFeatured()
  const playList = useBee((s) => s.playList)
  const push = useBee((s) => s.push)
  const favourites = useBee((s) => s.favourites)
  const setFavourites = useBee((s) => s.setFavourites)
  const addToQueue = useBee((s) => s.addToQueue)
  const currentId = useBee((s) => s.currentId)
  const isPlaying = useBee((s) => s.isPlaying)
  const time = useClock((s) => s.currentTime)
  const dur = useClock((s) => s.duration)
  if (!pl) return null
  const f = theme.featured
  const play = (e: React.MouseEvent) => {
    e.stopPropagation()
    void playList(ids)
  }
  const open = () => push({ name: 'playlist', id: pl.id })
  const allFav = ids.length > 0 && ids.every((id) => favourites.includes(id))
  const playingHere = currentId && ids.includes(currentId)

  if (theme.id === 'lime') {
    return (
      <div
        onClick={open}
        className="glass-strong relative cursor-pointer overflow-hidden rounded-3xl p-3 text-bm-fg shadow-lg"
      >
        <img
          src={f.art || '/placeholder.svg'}
          alt=""
          className="absolute inset-y-0 right-0 h-full w-1/2 object-cover opacity-90 [mask-image:linear-gradient(to_right,transparent,black_35%)]"
        />
        <div className="relative flex max-w-[62%] flex-col gap-1">
          <span className="w-fit rounded-md bg-bm-hero-accent px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-bm-hero-accent-fg">
            {f.tag}
          </span>
          <h3 className="text-base font-bold leading-tight">
            {f.title}
            <br />
            <span className="text-bm-hero-accent">{f.titleAccent}</span>
          </h3>
          <p className="text-[11px] opacity-80">{f.subtitle}</p>
          <div className="mt-0.5 flex items-center gap-2 text-[11px]">
            <button
              type="button"
              aria-label={`Play ${pl.name}`}
              onClick={play}
              className="glass-btn-play flex size-8 items-center justify-center rounded-full bg-bm-hero-accent text-bm-hero-accent-fg ring-1 ring-white/50"
            >
              <Play className="ml-0.5 size-3.5 fill-current" />
            </button>
            {ids.length} Songs • {fmtTotal(total)} <Headphones className="size-3.5" />
          </div>
        </div>
      </div>
    )
  }

  if (theme.id === 'terracotta') {
    const prog = playingHere && dur ? time / dur : 0
    return (
      <div
        onClick={open}
        className="glass-strong relative cursor-pointer overflow-hidden rounded-3xl p-3 text-bm-fg shadow-lg shadow-bm-primary/20"
      >
        <img
          src={f.art || '/placeholder.svg'}
          alt=""
          className="absolute inset-y-0 right-0 h-full w-1/2 object-cover [mask-image:linear-gradient(to_right,transparent,black_35%)]"
        />
        <button
          type="button"
          aria-label={allFav ? 'Remove mix from favourites' : 'Save mix to favourites'}
          onClick={(e) => {
            e.stopPropagation()
            setFavourites(ids, !allFav)
          }}
          className="glass absolute right-3 top-3 z-10 flex size-7 items-center justify-center rounded-full text-bm-fg"
        >
          {allFav ? (
            <BookmarkCheck className="size-3.5 fill-current" />
          ) : (
            <Bookmark className="size-3.5" />
          )}
        </button>
        <div className="relative flex max-w-[62%] flex-col gap-1">
          <span className="w-fit rounded-md bg-white/35 px-1.5 py-0.5 text-[9px] font-bold tracking-wide ring-1 ring-white/50">
            {f.tag}
          </span>
          <h3 className="text-base font-bold leading-tight">{f.title}</h3>
          <p className="text-[11px] opacity-85">{f.subtitle}</p>
          <div className="flex gap-1.5 text-[10px]">
            <span className="glass flex items-center gap-1 rounded-md px-1.5 py-0.5">
              <Clock className="size-3" /> Lo-Fi
            </span>
            <span className="glass flex items-center gap-1 rounded-md px-1.5 py-0.5">
              <Clock className="size-3" /> {fmtTotal(total)}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <button
              type="button"
              aria-label={`Play ${pl.name}`}
              onClick={play}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bm-hero-accent text-bm-hero-accent-fg ring-1 ring-white/60"
            >
              <Play className="ml-0.5 size-3.5 fill-current" />
            </button>
            <div className="flex-1">
              <p className="text-xs font-medium">
                {playingHere ? (isPlaying ? 'Playing' : 'Paused') : 'Play now'}
              </p>
              <div className="mt-1 h-1 w-full rounded-full bg-white/40">
                <div
                  className="h-full rounded-full bg-white"
                  style={{ width: `${prog * 100}%` }}
                />
              </div>
              <p className="mt-0.5 text-[10px] opacity-80">
                {fmtTime(playingHere ? time : 0)} / {fmtTime(playingHere ? dur : total)}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (theme.id === 'teal') {
    return (
      <div
        onClick={open}
        className="glass-strong relative cursor-pointer overflow-hidden rounded-3xl p-3.5 text-bm-fg shadow-lg shadow-bm-primary/20"
      >
        <div
          className="absolute -right-8 -top-8 size-28 rounded-full bg-bm-hero-accent/80"
          aria-hidden
        />
        <button
          type="button"
          aria-label={allFav ? 'Remove from favourites' : 'Save to favourites'}
          onClick={(e) => {
            e.stopPropagation()
            setFavourites(ids, !allFav)
          }}
          className="glass absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full text-bm-fg"
        >
          {allFav ? (
            <BookmarkCheck className="size-4 fill-current" />
          ) : (
            <Bookmark className="size-4" />
          )}
        </button>
        <span className="relative w-fit rounded-full bg-bm-hero-accent px-2 py-0.5 text-[9px] font-bold tracking-wide text-bm-hero-accent-fg">
          {f.tag}
        </span>
        <div className="relative mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={play}
            aria-label={`Play ${pl.name}`}
            className="relative size-20 shrink-0 overflow-hidden rounded-2xl shadow-lg ring-2 ring-white/55"
          >
            <img src={f.art || '/placeholder.svg'} alt="" className="size-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/10">
              <Play className="size-6 fill-white text-white" />
            </span>
          </button>
          <div className="min-w-0">
            <h3 className="text-lg font-bold leading-tight">{f.title}</h3>
            <p className="text-xs opacity-85">{f.subtitle}</p>
            <div className="mt-1.5 flex items-center gap-2 text-[11px]">
              <span className="glass flex items-center gap-1 rounded-full px-2 py-0.5">
                <span className="size-2 rounded-full bg-bm-hero-accent" /> {ids.length} songs
              </span>
              <span className="glass rounded-md px-1.5 py-0.5">Chill · Pop</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      onClick={open}
      className="glass-strong relative cursor-pointer overflow-hidden rounded-3xl p-3 text-bm-fg shadow-lg shadow-bm-primary/20"
    >
      <div
        className="absolute -bottom-10 -right-10 size-32 rounded-full bg-bm-hero-accent/70"
        aria-hidden
      />
      <div className="relative flex gap-3">
        <img
          src={f.art || '/placeholder.svg'}
          alt=""
          className="size-20 shrink-0 rounded-2xl object-cover ring-2 ring-white/55"
        />
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 rounded-md bg-bm-hero-accent px-1.5 py-0.5 text-[9px] font-bold text-bm-hero-accent-fg">
            {f.tag} <Star className="size-2.5 fill-current" />
          </span>
          <h3 className="mt-1 truncate text-sm font-bold">{f.title}</h3>
          <p className="text-[11px] opacity-85">
            {f.subtitle} • {ids.length} Songs
          </p>
          <p className="mt-0.5 text-[11px] opacity-75">{fmtTotal(total)} • Pop • Chill</p>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              aria-label={`Play ${pl.name}`}
              onClick={play}
              className="flex size-7 items-center justify-center rounded-full bg-bm-hero-accent text-bm-hero-accent-fg ring-1 ring-white/50"
            >
              <Play className="ml-0.5 size-3 fill-current" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                addToQueue(ids)
              }}
              className="glass flex h-7 items-center gap-1 rounded-full px-2.5 text-xs text-bm-fg"
            >
              <Plus className="size-3" /> Add
            </button>
            <button
              type="button"
              aria-label={allFav ? 'Remove from favourites' : 'Add to favourites'}
              onClick={(e) => {
                e.stopPropagation()
                setFavourites(ids, !allFav)
              }}
              className="glass relative ml-auto flex size-7 items-center justify-center rounded-full text-bm-fg"
            >
              <Heart className={cn('size-3.5', allFav && 'fill-current')} />
            </button>
          </div>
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
