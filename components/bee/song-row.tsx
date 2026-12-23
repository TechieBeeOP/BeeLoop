'use client'

import { cn } from '@/lib/utils'
import { fmtTime, relativeDay } from '@/lib/bee/format'
import { useBee } from '@/lib/bee/store'
import type { Song } from '@/lib/bee/types'
import { Clock, EllipsisVertical, MoreHorizontal, PlayCircle } from 'lucide-react'
import { Cover, EqBars, IconBtn, PlayButton, useTheme } from './primitives'

interface Props {
  song: Song
  context: string[]
  index?: number
  playlistId?: string
  lastPlayed?: number
}

export function SongRow({ song, context, index = 0, playlistId, lastPlayed }: Props) {
  const theme = useTheme()
  const isCurrent = useBee((s) => s.currentId === song.id)
  const isPlaying = useBee((s) => s.isPlaying && s.currentId === song.id)
  const playSong = useBee((s) => s.playSong)
  const openSheet = useBee((s) => s.openSheet)
  const openOverlay = useBee((s) => s.openOverlay)
  const position = useBee((s) => s.positions[song.id] ?? 0)

  const play = () => void playSong(song.id, context)
  const menu = (e: React.MouseEvent) => {
    e.stopPropagation()
    openSheet({ type: 'song-menu', songId: song.id, playlistId })
  }
  const openPlayer = () => {
    if (isCurrent) openOverlay({ name: 'player' })
    else play()
  }

  if (theme.id === 'terracotta') {
    return (
      <div onClick={openPlayer} className="glass flex cursor-pointer items-center gap-2.5 rounded-2xl px-2.5 py-1.5">
        <Cover song={song} className="size-9" rounded="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-bm-fg">{song.title}</p>
          <p className="truncate text-[11px] text-bm-muted">{song.artist}</p>
        </div>
        <EqBars active={isPlaying} className="text-bm-primary" />
        <span className="w-9 text-right text-[11px] tabular-nums text-bm-muted">{fmtTime(song.duration)}</span>
        <PlayButton playing={isPlaying} onClick={play} size="sm" filled={isCurrent} />
        <IconBtn label="More options" onClick={menu} className="glass size-7 text-bm-muted">
          <EllipsisVertical className="size-4" />
        </IconBtn>
      </div>
    )
  }

  if (theme.id === 'teal') {
    const badge = index % 2 === 0 ? 'bg-bm-primary text-bm-primary-fg' : 'bg-bm-alt text-bm-alt-fg'
    const progress = song.duration ? Math.min(1, position / song.duration) : 0
    return (
      <div onClick={openPlayer} className="glass-strong flex cursor-pointer items-center gap-3 rounded-2xl p-2 pr-2.5">
        <Cover song={song} className="size-14 shadow-md" rounded="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-bm-fg">{song.title}</p>
          <p className="truncate text-xs text-bm-muted">{song.artist}</p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-bm-muted">
            <span className={cn('rounded-md px-1.5 py-px font-medium tabular-nums shadow-sm', badge)}>{fmtTime(song.duration)}</span>
            <span>• {lastPlayed ? relativeDay(lastPlayed) : song.genre}</span>
          </div>
          {progress > 0.01 && (
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-bm-wave-rest">
              <div className="h-full rounded-full bg-bm-primary" style={{ width: `${progress * 100}%` }} />
            </div>
          )}
        </div>
        <div className="flex flex-col items-center gap-1">
          <PlayButton playing={isPlaying} onClick={play} filled={isCurrent} className={cn('shadow-md', !isCurrent && 'glass')} />
          <IconBtn label="More options" onClick={menu} className="h-4 w-8 text-bm-muted">
            <MoreHorizontal className="size-4" />
          </IconBtn>
        </div>
      </div>
    )
  }

  if (theme.id === 'navy') {
    return (
      <div onClick={openPlayer} className="glass-strong flex cursor-pointer items-center gap-3 rounded-2xl p-2 pr-2.5">
        <Cover song={song} className="size-14 shadow-md" rounded="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-bm-fg">{song.title}</p>
          <p className="truncate text-xs text-bm-muted">
            {song.artist} • {song.album}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-bm-muted">
            <Clock className="size-3" /> {fmtTime(song.duration)} • {song.genre}
          </p>
        </div>
        <PlayButton playing={isPlaying} onClick={play} filled={isCurrent} />
        <IconBtn label="More options" onClick={menu} className="glass size-7 text-bm-fg">
          <EllipsisVertical className="size-4" />
        </IconBtn>
      </div>
    )
  }

  if (theme.id === 'minimal') {
    return (
      <div onClick={openPlayer} className="glass flex cursor-pointer items-center gap-3 rounded-2xl p-1.5 pr-3">
        <Cover song={song} className="size-14 shadow-md" rounded="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-bm-muted">{song.album}</p>
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-bm-fg">{song.title}</p>
          <p className="truncate text-xs text-bm-muted">
            {song.artist} • {fmtTime(song.duration)}
          </p>
        </div>
        <div className="flex flex-col items-center gap-1">
          <PlayButton playing={isPlaying} onClick={play} filled={isCurrent} className={cn(!isCurrent && 'glass')} />
          <IconBtn label="More options" onClick={menu} className="h-4 w-8 text-bm-muted">
            <MoreHorizontal className="size-4" />
          </IconBtn>
        </div>
      </div>
    )
  }

  // lime (default)
  return (
    <div onClick={openPlayer} className="glass flex cursor-pointer items-center gap-2.5 rounded-2xl p-1.5 pr-2">
      <Cover song={song} className="size-12 shadow-md" rounded="rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-bm-fg">{song.title}</p>
        <p className="truncate text-xs text-bm-muted">{song.artist}</p>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[11px] text-bm-muted">
            <PlayCircle className="size-3" /> {fmtTime(song.duration)}
          </span>
          <span className="glass rounded-full px-2 py-px text-[10px] font-medium text-bm-badge-fg">{song.genre}</span>
        </div>
      </div>
      <PlayButton playing={isPlaying} onClick={play} filled={isCurrent} className={cn(isCurrent && 'glow-play')} />
      <IconBtn label="More options" onClick={menu} className="glass size-7 text-bm-fg">
        <MoreHorizontal className="size-4" />
      </IconBtn>
    </div>
  )
}

export function SongList({ songs, context, playlistId, gap }: { songs: Song[]; context?: string[]; playlistId?: string; gap?: string }) {
  const theme = useTheme()
  const ctx = context ?? songs.map((s) => s.id)
  return (
    <div className={cn('flex flex-col', gap ?? (theme.id === 'lime' ? 'gap-1.5' : theme.id === 'terracotta' ? 'gap-1.5' : 'gap-2'))}>
      {songs.map((s, i) => (
        <SongRow key={s.id} song={s} context={ctx} index={i} playlistId={playlistId} />
      ))}
    </div>
  )
}
