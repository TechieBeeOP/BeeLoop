'use client'

import { cn } from '@/lib/utils'
import { useBee, useClock, useCurrentSong } from '@/lib/bee/store'
import type { TabName } from '@/lib/bee/types'
import { fmtTime } from '@/lib/bee/format'
import type { MouseEvent as ReactMouseEvent, CSSProperties } from 'react'
import {
  Bookmark,
  Cast,
  Compass,
  Folder,
  Heart,
  Home,
  LayoutGrid,
  ListMusic,
  Music,
  Pause,
  Play,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  User,
} from 'lucide-react'
import { useTheme, Cover, IconBtn } from './primitives'
import { Bar } from './seek'
import { focusSearch } from './home-parts'

export function MiniPlayer() {
  const theme = useTheme()
  const song = useCurrentSong()
  const isPlaying = useBee((s) => s.isPlaying)
  const togglePlay = useBee((s) => s.togglePlay)
  const next = useBee((s) => s.next)
  const prev = useBee((s) => s.prev)
  const seek = useBee((s) => s.seek)
  const openOverlay = useBee((s) => s.openOverlay)
  const toggleFavourite = useBee((s) => s.toggleFavourite)
  const openSheet = useBee((s) => s.openSheet)
  const fav = useBee((s) => (song ? s.favourites.includes(song.id) : false))
  const t = useClock((s) => s.currentTime)
  const d = useClock((s) => s.duration) || song?.duration || 0

  if (!song) return null

  const p = d ? t / d : 0
  const stop = (fn: () => void) => (e: ReactMouseEvent) => {
    e.stopPropagation()
    fn()
  }
  const limeMeta: CSSProperties | undefined =
    theme.id === 'lime' ? ({ '--bm-wave': 'var(--bm-primary)' } as CSSProperties) : undefined

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open player: ${song.title}`}
      onClick={() => openOverlay({ name: 'player' })}
      onKeyDown={(e) => e.key === 'Enter' && openOverlay({ name: 'player' })}
      className="bm-mini-player glass flex cursor-pointer items-center gap-2.5 rounded-full p-2 pr-3 text-bm-fg shadow-lg"
    >
      <Cover song={song} className="size-11 ring-1 ring-white/55" rounded="rounded-full" />

      <div className="min-w-0 flex-1">
        {(theme.id === 'terracotta' || theme.id === 'teal') && (
          <p
            className={cn(
              'text-[9px] font-medium opacity-80',
              theme.id === 'teal' && 'text-bm-primary opacity-100',
            )}
          >
            Now Playing
          </p>
        )}
        <p className="truncate text-[13px] font-semibold">{song.title}</p>
        <p className="truncate text-[11px] opacity-75">
          {song.artist}
          {theme.id === 'lime' && ` • ${fmtTime(t)} / ${fmtTime(d)}`}
        </p>
        <div className="mt-1 [--bm-wave-rest:rgba(127,127,127,0.3)]" style={limeMeta}>
          <Bar value={p} onCommit={(r) => seek(r * d)} label="Seek" thumb={false} className="h-2" />
        </div>
      </div>

      <IconBtn label="Previous" onClick={stop(() => void prev())} className="size-8">
        <SkipBack className="size-4 fill-current" />
      </IconBtn>
      <IconBtn
        label={isPlaying ? 'Pause' : 'Play'}
        onClick={stop(() => void togglePlay())}
        className="glass size-10 text-bm-fg shadow-md ring-1 ring-white/55"
      >
        {isPlaying ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="ml-0.5 size-4 fill-current" />
        )}
      </IconBtn>
      <IconBtn label="Next" onClick={stop(() => void next())} className="size-8">
        <SkipForward className="size-4 fill-current" />
      </IconBtn>

      {theme.id === 'terracotta' && (
        <IconBtn
          label={fav ? 'Remove from favourites' : 'Add to favourites'}
          onClick={stop(() => toggleFavourite(song.id))}
          className="size-8"
        >
          <Heart className={cn('size-4', fav && 'fill-current')} />
        </IconBtn>
      )}
      {(theme.id === 'navy' || theme.id === 'minimal') && (
        <IconBtn
          label="Open queue"
          onClick={stop(() => openOverlay({ name: 'queue' }))}
          className="size-8"
        >
          <ListMusic className="size-4" />
        </IconBtn>
      )}
      {theme.id === 'teal' && (
        <IconBtn
          label="Output device"
          onClick={stop(() => openSheet({ type: 'output' }))}
          className="size-8 rounded-full border border-current/25"
        >
          <Cast className="size-3.5" />
        </IconBtn>
      )}
    </div>
  )
}

const ICONS: Record<TabName, Record<string, typeof Home>> = {
  home: { default: Home },
  browse: { default: LayoutGrid, terracotta: Compass, navy: Compass, teal: Search },
  library: { default: Bookmark, terracotta: Folder },
  playlists: { default: ListMusic },
  favourites: { default: Heart },
  songs: { default: Music },
  settings: { default: User, minimal: Settings },
}

interface SpeechRecognitionLike {
  lang: string
  onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void
  onerror: () => void
  start: () => void
}

export function BottomNav() {
  const theme = useTheme()
  const routes = useBee((s) => s.routes)
  const go = useBee((s) => s.go)
  const showToast = useBee((s) => s.showToast)
  const items = theme.nav
  const active =
    [...routes].reverse().find((r) => items.some((it) => it.tab === r.name))?.name ??
    routes[routes.length - 1].name

  const voiceSearch = () => {
    const W = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike
      webkitSpeechRecognition?: new () => SpeechRecognitionLike
    }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) {
      showToast('Voice search is not supported in this browser. Type in the search bar instead.')
      go('home')
      setTimeout(focusSearch, 50)
      return
    }
    const rec = new Ctor()
    rec.lang = 'en-US'
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript
      go('home')
      useBee.getState().setQuery(text)
      showToast(`Searching “${text}”`)
    }
    rec.onerror = () => showToast('Could not hear you. Check microphone permission.')
    rec.start()
    showToast('Listening…')
  }

  const render = (it: (typeof items)[number]) => {
    const Icon = ICONS[it.tab][theme.id] ?? ICONS[it.tab].default
    const on = active === it.tab
    return (
      <button
        key={it.tab}
        type="button"
        aria-current={on ? 'page' : undefined}
        onClick={() => go(it.tab)}
        className={cn(
          'relative flex size-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors',
          on ? 'bg-bm-nav text-bm-nav-fg shadow-md ring-1 ring-white/45' : 'text-bm-muted',
        )}
      >
        <Icon className={cn('size-5', on && 'stroke-[2.5]')} />
        {it.label}
        {on && theme.id === 'teal' && (
          <span className="absolute bottom-1 size-1 rounded-full bg-bm-alt" />
        )}
      </button>
    )
  }

  return (
    <nav aria-label="Main" className="glass flex items-center justify-around rounded-full p-1.5 shadow-lg">
      {theme.micCenter ? (
        <>
          {items.slice(0, 2).map(render)}
          <button
            type="button"
            aria-label="Favourites"
            onClick={() => go('favourites')}
            className="flex size-12 shrink-0 items-center justify-center self-center rounded-full bg-bm-alt text-bm-alt-fg shadow-lg ring-4 ring-white/70"
          >
            <Heart className="size-5" />
          </button>
          {items.slice(2).map(render)}
        </>
      ) : (
        items.map(render)
      )}
    </nav>
  )
}
