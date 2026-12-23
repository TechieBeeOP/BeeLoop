'use client'

import { cn } from '@/lib/utils'
import { fmtTotal } from '@/lib/bee/format'
import { useBee } from '@/lib/bee/store'
import type { Playlist } from '@/lib/bee/types'
import { Heart, ListMusic, Music, Plus } from 'lucide-react'
import { EmptyState, useTheme } from './primitives'

function usePlaylistInfo(pl: Playlist) {
  const songs = useBee((s) => s.songs)
  const covers = useBee((s) => s.covers)
  const list = pl.songIds.map((id) => songs.find((x) => x.id === id)).filter(Boolean)
  const total = list.reduce((a, s) => a + (s?.duration ?? 0), 0)
  const first = list[0]
  const cover = pl.cover ?? (first ? covers[first.id] ?? first.cover : undefined)
  return { count: list.length, total, cover }
}

export function PlaylistCard({ pl, index, grid }: { pl: Playlist; index: number; grid?: boolean }) {
  const theme = useTheme()
  const push = useBee((s) => s.push)
  const { count, total, cover } = usePlaylistInfo(pl)
  const open = () => push({ name: 'playlist', id: pl.id })
  const w = grid ? 'w-full' : 'w-32 shrink-0'

  if (theme.id === 'terracotta') {
    const tone = ['bg-bm-primary/80 text-bm-primary-fg', 'bg-bm-alt/80 text-bm-alt-fg', 'bg-[#f2a07c]/80 text-[#4a1d10]'][index % 3]
    return (
      <button type="button" onClick={open} className={cn('glass-strong flex flex-col overflow-hidden rounded-2xl text-left', w)}>
        <div className="h-12 w-full overflow-hidden">
          {cover ? <img src={cover || '/placeholder.svg'} alt="" className="size-full object-cover opacity-80 mix-blend-luminosity" /> : null}
        </div>
        <div className={cn('px-2.5 py-1.5 backdrop-blur-sm', tone)}>
          <p className="truncate text-[13px] font-semibold">{pl.name}</p>
          <p className="text-[11px] opacity-80">{count} songs</p>
        </div>
      </button>
    )
  }

  if (theme.id === 'teal') {
    const tile = ['bg-bm-primary text-bm-primary-fg', 'bg-bm-alt text-bm-alt-fg', 'bg-bm-badge text-bm-badge-fg'][index % 3]
    return (
      <button type="button" onClick={open} className={cn('glass-strong flex flex-col gap-2 rounded-2xl p-2.5 text-left', grid ? 'w-full' : 'w-32 shrink-0')}>
        <div className={cn('flex size-9 items-center justify-center overflow-hidden rounded-xl shadow-md', tile)}>
          {cover ? <img src={cover || '/placeholder.svg'} alt="" className="size-full object-cover" /> : <ListMusic className="size-4" />}
        </div>
        <div>
          <p className="truncate text-[13px] font-semibold text-bm-fg">{pl.name}</p>
          <p className="truncate text-[11px] text-bm-muted">
            {count} songs • {fmtTotal(total)}
          </p>
        </div>
      </button>
    )
  }

  return (
    <button type="button" onClick={open} className={cn('flex flex-col gap-1 text-left', w)}>
      <div className="glass aspect-[16/10] w-full overflow-hidden rounded-2xl p-1">
        {cover ? (
          <img src={cover || '/placeholder.svg'} alt="" className="size-full rounded-xl object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center rounded-xl bg-bm-primary text-bm-primary-fg">
            <Music className="size-5" />
          </div>
        )}
      </div>
      <div className="px-0.5">
        <p className="truncate text-[13px] font-semibold text-bm-fg">{pl.name}</p>
        <p className="text-[11px] text-bm-muted">{count} songs</p>
      </div>
    </button>
  )
}

export function PlaylistGrid({ playlists, row, withCreate }: { playlists: Playlist[]; row?: boolean; withCreate?: boolean }) {
  const openSheet = useBee((s) => s.openSheet)
  const create = (
    <button
      type="button"
      onClick={() => openSheet({ type: 'prompt', title: 'New playlist', action: 'create-playlist' })}
      className={cn('glass flex flex-col items-center justify-center gap-1 rounded-2xl text-bm-fg', row ? 'h-24 w-28 shrink-0' : 'min-h-24 w-full')}
    >
      <Plus className="size-5" />
      <span className="text-xs font-semibold">New playlist</span>
    </button>
  )
  if (!playlists.length && !withCreate)
    return <EmptyState icon={<ListMusic className="size-5" />} title="No playlists" body="Create a playlist and add songs to it." />
  if (row) {
    return (
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {playlists.map((p, i) => (
          <PlaylistCard key={p.id} pl={p} index={i} />
        ))}
        {withCreate && create}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {withCreate && create}
      {playlists.map((p, i) => (
        <PlaylistCard key={p.id} pl={p} index={i} grid />
      ))}
    </div>
  )
}

export function SmartPlaylists() {
  const push = useBee((s) => s.push)
  const favs = useBee((s) => s.favourites.length)
  const played = useBee((s) => Object.keys(s.playCounts).length)
  const total = useBee((s) => s.songs.length)
  const items = [
    { key: 'favourites' as const, title: 'Favourites', count: favs, icon: <Heart className="size-6 fill-[#e5484d] text-[#e5484d]" />, cls: 'glass-strong' },
    { key: 'most-played' as const, title: 'Most Played', count: played, icon: <img src="/covers/golden-hour-vibes.png" alt="" className="size-full object-cover" />, cls: 'glass-strong overflow-hidden' },
    { key: 'recently-added' as const, title: 'Recently Added', count: Math.min(total, 24), icon: <Music className="size-6 text-bm-fg" />, cls: 'glass-strong' },
  ]
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <button key={it.key} type="button" onClick={() => push({ name: 'list', kind: it.key, title: it.title })} className="flex flex-col gap-1 text-left">
          <div className={cn('flex aspect-[4/3] w-full items-center justify-center rounded-2xl', it.cls)}>{it.icon}</div>
          <div>
            <p className="truncate text-xs font-semibold text-bm-fg">{it.title}</p>
            <p className="text-[11px] text-bm-muted">{it.count} songs</p>
          </div>
        </button>
      ))}
    </div>
  )
}
