'use client'

// Aurora theme: its own home sections and player layout
import { ChevronDown, ChevronRight, Folder, Heart, ListMusic, Mic2, Moon, MoreHorizontal, Pause, Play, Repeat, Repeat1, Settings, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Volume2 } from 'lucide-react'
import { useRef } from 'react'
import { fmtTime } from '@/lib/bee/format'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import type { Song } from '@/lib/bee/types'
import { ActionRow, FilteredContent, Pills, SearchBar, groupSongs } from './home-parts'
import { Cover, IconBtn, SectionHeader } from './primitives'
import { Bar } from './seek'
import { VolumeBar } from './player'
import { useGesture } from './gesture'

export function AuroraHome() {
  const songs = useBee((s) => s.songs)
  const playList = useBee((s) => s.playList)
  const push = useBee((s) => s.push)
  const go = useBee((s) => s.go)
  const showSections = useBee((s) => s.pill === 'all' && !s.query.trim())
  const picks = songs.slice(0, 4)
  const folders = groupSongs(songs, 'folder').slice(0, 3)
  const albums = groupSongs(songs, 'album').filter(([n]) => !/unknown/i.test(n)).slice(0, 8)
  const open = (title: string, list: Song[]) =>
    push({ name: 'list', kind: 'group', title, ids: list.map((s) => s.id) })

  return (
    // On the default view the content is pushed down so Recent Albums sits just above the mini player.
    // 174px = mini player + nav + a small gap; 12rem = the bottom padding of <main>.
    <div
      className={`flex flex-col gap-3 ${showSections ? 'mb-[calc(174px+env(safe-area-inset-bottom)-12rem)] min-h-[calc(100dvh-174px-env(safe-area-inset-bottom)-max(1rem,env(safe-area-inset-top)))]' : ''}`}
    >
      {showSections && <div className="grow-[3]" aria-hidden />}
      <div className="-mx-2 flex items-center gap-1.5">
        <div className="min-w-0 flex-1"><SearchBar /></div>
        <IconBtn label="Settings" onClick={() => go('settings')} className="glass size-12 shrink-0 text-bm-fg">
          <Settings className="size-6" />
        </IconBtn>
      </div>
      <Pills />
      <ActionRow />
      {!showSections ? (
        <FilteredContent />
      ) : (
        <>
          <div className="grow" aria-hidden />
          <SectionHeader title="Quick Picks" />
          <div className="grid grid-cols-2 gap-2">
            {picks.map((s) => (
              <button key={s.id} type="button" onClick={() => void playList([s.id, ...songs.filter((x) => x.id !== s.id).map((x) => x.id)])} className="flex min-w-0 items-center gap-2.5 text-left text-bm-fg">
                <Cover song={s} className="size-12" />
                <span className="line-clamp-2 text-[13px] font-medium">{s.title}</span>
              </button>
            ))}
          </div>
          <div className="grow" aria-hidden />
          <SectionHeader title="Folders" />
          {folders.map(([name, list]) => (
            <button key={name} type="button" onClick={() => open(name, list)} className="glass flex items-center gap-4 rounded-2xl px-4 py-3 text-left text-bm-fg">
              <Folder className="size-5 text-bm-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{name}</span>
                <span className="block text-xs text-bm-muted">{list.length} songs</span>
              </span>
              <ChevronRight className="size-4" />
            </button>
          ))}
          <div className="grow" aria-hidden />
          <SectionHeader title="Recent Albums" />
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
            {albums.map(([name, list]) => (
              <button key={name} type="button" aria-label={name} onClick={() => open(name, list)} className="shrink-0">
                <Cover song={list[0]} className="size-28" rounded="rounded-2xl" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function AuroraPlayer() {
  const song = useCurrentSong()
  const s = useBee()
  const t = useClock((c) => c.currentTime)
  const d = useClock((c) => c.duration) || song?.duration || 0
  const artRef = useRef<HTMLDivElement>(null)
  const gesture = useGesture(
    {
      onLeft: () => void s.next(),
      onRight: () => void s.prev(),
      onDown: s.closeOverlay,
      onUp: () => s.openOverlay({ name: 'queue' }),
    },
    artRef,
  )
  if (!song) return null
  const fav = s.favourites.includes(song.id)
  const round = 'au-btn flex shrink-0 items-center justify-center'
  const chips = [
    { label: 'Playing queue', icon: ListMusic, on: () => s.openOverlay({ name: 'queue' }) },
    { label: 'Lyrics', icon: Mic2, on: () => s.openOverlay({ name: 'lyrics' }) },
    { label: 'Sleep timer', icon: Moon, on: () => s.openSheet({ type: 'sleep' }) },
    { label: 'Equalizer', icon: SlidersHorizontal, on: () => s.openOverlay({ name: 'equalizer' }) },
  ]

  return (
    <div className="au-player fixed inset-0 touch-none overflow-hidden text-white" {...gesture}>
      <Cover key={song.id} song={song} className="absolute inset-0 size-full scale-150 blur-3xl" rounded="rounded-none" />
      <div className="absolute inset-0 bg-black/35" />
      <div className="relative mx-auto flex h-full max-w-md flex-col gap-3 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <IconBtn label="Close player" onClick={s.closeOverlay} className={`${round} size-11`}><ChevronDown className="size-6" /></IconBtn>
          <button type="button" onClick={() => s.openSheet({ type: 'output' })} className="au-btn flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-medium"><Volume2 className="size-4" /> Phone speaker</button>
          <IconBtn label="More options" onClick={() => s.openSheet({ type: 'player-menu' })} className={`${round} size-11`}><MoreHorizontal className="size-6" /></IconBtn>
        </div>
        <div ref={artRef} className="flex min-h-0 flex-1 items-center justify-center">
          <Cover song={song} className="aspect-square max-h-full w-full shadow-2xl" rounded="rounded-[28px]" />
        </div>
        <div>
          <h1 className="truncate text-3xl font-bold">{song.title}</h1>
          <p className="truncate text-sm text-white/75">{song.artist} · {song.album}</p>
        </div>
        <div>
          <Bar value={d ? t / d : 0} onCommit={(r) => s.seek(r * d)} label="Seek" />
          <div className="mt-1 flex justify-between text-xs tabular-nums text-white/70"><span>{fmtTime(t)}</span><span>{fmtTime(d)}</span></div>
        </div>
        <div className="grid grid-cols-[1fr_1.2fr_1fr] gap-3">
          <IconBtn label="Previous" onClick={() => void s.prev()} className={`${round} h-24 w-full rounded-[32px]`}><SkipBack className="size-8 fill-current" /></IconBtn>
          <IconBtn label={s.isPlaying ? 'Pause' : 'Play'} onClick={() => void s.togglePlay()} className="flex h-24 w-full items-center justify-center rounded-[32px] bg-white/85 text-black shadow-xl">
            {s.isPlaying ? <Pause className="size-10 fill-current" /> : <Play className="size-10 fill-current" />}
          </IconBtn>
          <IconBtn label="Next" onClick={() => void s.next()} className={`${round} h-24 w-full rounded-[32px]`}><SkipForward className="size-8 fill-current" /></IconBtn>
        </div>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><VolumeBar /></div>
          <IconBtn label="Shuffle" aria-pressed={s.shuffle} onClick={s.toggleShuffle} className={`${round} size-11 rounded-2xl ${s.shuffle ? 'au-on' : ''}`}><Shuffle className="size-5" /></IconBtn>
          <IconBtn label="Repeat" onClick={s.cycleRepeat} className={`${round} size-11 rounded-2xl ${s.repeat !== 'off' ? 'au-on' : ''}`}>{s.repeat === 'one' ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}</IconBtn>
          <IconBtn label="Favourite" aria-pressed={fav} onClick={() => s.toggleFavourite(song.id)} className={`${round} size-11 rounded-2xl`}><Heart className={`size-5 ${fav ? 'fill-current' : ''}`} /></IconBtn>
        </div>
        <div className="no-scrollbar -mx-5 flex shrink-0 gap-2 overflow-x-auto px-5">
          {chips.map((c) => (
            <button key={c.label} type="button" onClick={c.on} className="au-btn flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-sm font-medium"><c.icon className="size-4" /> {c.label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
