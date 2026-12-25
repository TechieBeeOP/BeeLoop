'use client'

// BeeOP home screen (light glass). Lists and playback use the same store actions as the other themes.
import { useMemo, type CSSProperties } from 'react'
import { Bell, Clock, Folder, Heart, Play, Shuffle, Sparkles } from 'lucide-react'
import { sortFilter, useBee } from '@/lib/bee/store'
import { Cover, IconBtn } from './primitives'
import { SongList } from './song-row'
import './beeop-home.css'
import './beeop-glass.css'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

// tile background (glass tint) and icon colour, per bubble
const TILE_COLORS = [
  { bg: '#ffd84d', ico: '#e08a00' },
  { bg: '#ff8fae', ico: '#e0325f' },
  { bg: '#b9a4ff', ico: '#6a4bf0' },
  { bg: '#8fd0ff', ico: '#1f7fe0' },
]

export function BeeOpHome() {
  const songs = useBee((s) => s.songs)
  const sort = useBee((s) => s.sort)
  const filter = useBee((s) => s.filter)
  const favs = useBee((s) => s.favourites)
  const counts = useBee((s) => s.playCounts)
  const shuffleAll = useBee((s) => s.shuffleAll)
  const playList = useBee((s) => s.playList)
  const push = useBee((s) => s.push)
  const go = useBee((s) => s.go)
  const setPill = useBee((s) => s.setPill)
  const openSheet = useBee((s) => s.openSheet)

  const sorted = useMemo(() => sortFilter(songs, sort, filter, favs, counts), [songs, sort, filter, favs, counts])
  const forYou = sorted.slice(0, 8)
  const library = sorted.slice(0, 6)

  const tiles = [
    { label: 'Shuffle', icon: Shuffle, on: () => void shuffleAll() },
    { label: 'Favourites', icon: Heart, on: () => go('favourites') },
    { label: 'History', icon: Clock, on: () => push({ name: 'list', kind: 'history', title: 'Recently Played' }) },
    { label: 'Folders', icon: Folder, on: () => { setPill('folders'); go('library') } },
  ]

  return (
    <div className="bo-home">
      <div className="bo-glow" aria-hidden />

      {/* header */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <span className="bo-glass flex size-11 items-center justify-center rounded-full">
            <span className="text-lg">🐝</span>
          </span>
          <div>
            <p className="text-[19px] font-bold leading-none text-bm-fg">BeeLoop</p>
            <p className="mt-0.5 text-[11px] text-bm-muted">Universal Music</p>
          </div>
        </div>
        <IconBtn label="Notifications" onClick={() => openSheet({ type: 'notifications' })} className="bo-glass size-11 text-bm-fg">
          <Bell className="size-5" />
        </IconBtn>
      </div>

      {/* greeting + Day Mix */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-bm-muted">{greeting()}</p>
          <h1 className="mt-0.5 text-[26px] font-bold leading-tight text-bm-fg">
            Let&apos;s find your <span className="relative whitespace-nowrap">loop<span className="absolute -bottom-1 left-0 h-1.5 w-full rounded-full bg-[#ffd23f]" /></span>.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void shuffleAll()}
          className="bo-glass mt-1 flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-bm-fg"
        >
          <Sparkles className="size-4 text-[#f5b400]" /> Day Mix
        </button>
      </div>

      {/* bubble actions */}
      <div className="flex justify-between px-1">
        {tiles.map((t, i) => (
          <button key={t.label} type="button" onClick={t.on} className="flex flex-col items-center gap-2">
            <span className="bo-tile" style={{ '--tile': TILE_COLORS[i].bg, '--ico': TILE_COLORS[i].ico } as CSSProperties}>
              <t.icon className="size-7" />
            </span>
            <span className="text-[13px] font-medium text-bm-fg">{t.label}</span>
          </button>
        ))}
      </div>

      {/* For You */}
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-semibold text-bm-fg">For You</h2>
        <button type="button" onClick={() => push({ name: 'list', kind: 'all-songs', title: 'All Songs' })} className="text-[13px] text-bm-muted">See all ›</button>
      </div>
      <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
        {forYou.map((song) => (
          <button
            key={song.id}
            type="button"
            onClick={() => void playList([song.id, ...sorted.filter((x) => x.id !== song.id).map((x) => x.id)])}
            className="bo-card"
          >
            <span className="absolute inset-0"><Cover song={song} className="size-full" rounded="rounded-none" /></span>
            <span className="bo-card-shade" aria-hidden />
            <span className="bo-card-text">
              <span className="block truncate text-[14px] font-semibold text-white">{song.title}</span>
              <span className="block truncate text-[12px] text-white/85">{song.artist}</span>
            </span>
            <span className="bo-play-dot" aria-hidden>
              <Play className="ml-0.5 size-4 fill-current" />
            </span>
          </button>
        ))}
      </div>

      {/* Your Library */}
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-semibold text-bm-fg">Your Library</h2>
        <button type="button" onClick={() => go('songs')} className="text-[13px] text-bm-muted">See all ›</button>
      </div>
      <SongList songs={library} context={sorted.map((s) => s.id)} />

      {!songs.length && <p className="py-6 text-center text-sm text-bm-muted">Add songs from Settings to start listening.</p>}
    </div>
  )
}
