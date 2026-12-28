'use client'

import { cn } from '@/lib/utils'
import { fmtTime, relativeDay } from '@/lib/bee/format'
import { useBee, useCurrentSong } from '@/lib/bee/store'
import { THEMES, THEME_ORDER } from '@/lib/bee/themes'
import type { FilterKey, Sheet, SortKey } from '@/lib/bee/types'
import { Activity, Bell, Check, Headphones, Heart, Info, ListEnd, ListPlus, Mic2, Moon, Pencil, Plus, Share2, Smartphone, Trash2, X, Bluetooth } from 'lucide-react'
import { shareSong } from './share'
import { useEffect, useState, type ReactNode } from 'react'
import { Cover } from './primitives'

function Item({ icon, label, onClick, danger, right }: { icon: ReactNode; label: string; onClick: () => void; danger?: boolean; right?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-[13px] font-medium hover:bg-bm-surface', danger ? 'text-red-600' : 'text-bm-fg')}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-bm-badge text-bm-badge-fg">{icon}</span>
      <span className="flex-1">{label}</span>
      {right}
    </button>
  )
}

function SongMenu({ sheet }: { sheet: Extract<Sheet, { type: 'song-menu' }> }) {
  const s = useBee()
  const song = s.songs.find((x) => x.id === sheet.songId)
  if (!song) return null
  const fav = s.favourites.includes(song.id)
  return (
    <>
      <div className="mb-2 flex items-center gap-3">
        <Cover song={song} className="size-12" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-bm-fg">{song.title}</p>
          <p className="truncate text-xs text-bm-muted">
            {song.artist} • {fmtTime(song.duration)}
          </p>
        </div>
      </div>
      <Item icon={<ListPlus className="size-4" />} label="Play next" onClick={() => (s.playNext(song.id), s.closeSheet(), s.showToast('Will play next'))} />
      <Item icon={<ListEnd className="size-4" />} label="Add to queue" onClick={() => (s.addToQueue([song.id]), s.closeSheet(), s.showToast('Added to queue'))} />
      <Item icon={<Plus className="size-4" />} label="Add to playlist" onClick={() => s.openSheet({ type: 'add-to-playlist', songIds: [song.id] })} />
      <Item icon={<Heart className={cn('size-4', fav && 'fill-current')} />} label={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={() => (s.toggleFavourite(song.id), s.closeSheet())} />
      <Item icon={<Mic2 className="size-4" />} label="Edit lyrics" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'lyrics', songId: song.id, edit: true }))} />
      <Item icon={<Pencil className="size-4" />} label="Tag editor" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'tagEditor', songId: song.id }))} />
      <Item icon={<Info className="size-4" />} label="Song info" onClick={() => s.openSheet({ type: 'song-info', songId: song.id })} />
      {sheet.playlistId && <Item icon={<X className="size-4" />} label="Remove from this playlist" onClick={() => (s.removeFromPlaylist(sheet.playlistId!, song.id), s.closeSheet())} />}
      <Item
        danger
        icon={<Trash2 className="size-4" />}
        label="Remove from library"
        onClick={() => s.openSheet({ type: 'confirm', title: `Remove "${song.title}"?`, body: 'The song file will be deleted from this browser’s storage.', action: 'remove-song', targetId: song.id })}
      />
    </>
  )
}

function SortFilter() {
  const sort = useBee((s) => s.sort)
  const filter = useBee((s) => s.filter)
  const setSort = useBee((s) => s.setSort)
  const setFilter = useBee((s) => s.setFilter)
  const close = useBee((s) => s.closeSheet)
  const chip = (on: boolean) => cn('h-8 rounded-full px-3 text-xs font-medium', on ? 'bg-bm-pill text-bm-pill-fg' : 'glass text-bm-fg')
  const sorts: [SortKey, string][] = [
    ['added', 'Recently added'],
    ['title', 'Title A–Z'],
    ['artist', 'Artist'],
    ['duration', 'Duration'],
    ['plays', 'Most played'],
  ]
  const filters: [FilterKey, string][] = [
    ['all', 'All songs'],
    ['favourites', 'Favourites'],
    ['imported', 'Imported'],
    ['samples', 'Samples'],
  ]
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-semibold text-bm-muted">Sort by</p>
      <div className="flex flex-wrap gap-1.5">
        {sorts.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={chip(sort === k)}>
            {l}
          </button>
        ))}
      </div>
      <p className="text-xs font-semibold text-bm-muted">Show</p>
      <div className="flex flex-wrap gap-1.5">
        {filters.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={chip(filter === k)}>
            {l}
          </button>
        ))}
      </div>
      <button type="button" onClick={close} className="mt-1 h-10 rounded-full bg-bm-primary text-xs font-semibold text-bm-primary-fg">
        Done
      </button>
    </div>
  )
}

function SleepSheet() {
  const sleep = useBee((s) => s.sleep)
  const setSleep = useBee((s) => s.setSleep)
  const close = useBee((s) => s.closeSheet)
  const showToast = useBee((s) => s.showToast)
  const opts = [5, 10, 15, 30, 60]
  const pick = (mode: 'off' | 'timer' | 'end', m?: number) => {
    setSleep(mode, m)
    showToast(mode === 'off' ? 'Sleep timer off' : mode === 'end' ? 'Will stop at end of song' : `Will stop in ${m} min`)
    close()
  }
  return (
    <div className="flex flex-col gap-1">
      {opts.map((m) => (
        <Item key={m} icon={<Moon className="size-4" />} label={`${m} minutes`} onClick={() => pick('timer', m)} right={sleep.mode === 'timer' && sleep.minutes === m ? <Check className="size-4 text-bm-accent" /> : undefined} />
      ))}
      <Item icon={<Moon className="size-4" />} label="End of song" onClick={() => pick('end')} right={sleep.mode === 'end' ? <Check className="size-4 text-bm-accent" /> : undefined} />
      <Item icon={<X className="size-4" />} label="Turn off" onClick={() => pick('off')} right={sleep.mode === 'off' ? <Check className="size-4 text-bm-accent" /> : undefined} />
      {sleep.mode === 'timer' && sleep.endsAt && <p className="pt-1 text-center text-[11px] text-bm-muted">Stops at {new Date(sleep.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
    </div>
  )
}

function OutputSheet() {
  const [sinkSupported] = useState(() => typeof window !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype)
  return (
    <div className="flex flex-col gap-2">
      <div className="glass flex items-center gap-3 rounded-2xl p-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-bm-primary text-bm-primary-fg">
          <Smartphone className="size-4" />
        </span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-bm-fg">Phone speaker</p>
          <p className="text-[11px] text-bm-muted">System default output • active</p>
        </div>
        <Check className="size-4 text-bm-accent" />
      </div>
      <div className="flex items-start gap-3 rounded-2xl p-3 text-bm-muted">
        <Bluetooth className="mt-0.5 size-4 shrink-0" />
        <p className="text-[11px] leading-relaxed">
          Browsers play audio through your system&apos;s current output. To use headphones or a Bluetooth speaker, connect it in your device settings — BeeMusic follows automatically.
          {sinkSupported ? '' : ' Choosing a specific device inside the app is not supported in this browser.'}
        </p>
      </div>
    </div>
  )
}

function ThemeSection() {
  const theme = useBee((s) => s.theme)
  const setTheme = useBee((s) => s.setTheme)
  const showToast = useBee((s) => s.showToast)
  const go = useBee((s) => s.go)
  const closeSheet = useBee((s) => s.closeSheet)
  const cur = THEMES[theme]
  // open Settings and scroll to the Theme list
  const openThemeSettings = () => {
    closeSheet()
    go('settings')
    setTimeout(() => document.getElementById('theme-h')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250)
  }
  return (
    <div className="mb-2 flex flex-col gap-2 rounded-2xl border border-bm-line p-2.5">
      <button type="button" onClick={openThemeSettings} className="flex items-center gap-3 rounded-xl px-1 py-1 text-left">
        <span className="flex h-9 w-12 overflow-hidden rounded-lg" style={{ background: cur.swatches[2] }}>
          <span className="m-1 flex-1 rounded-md" style={{ background: cur.swatches[1] }} />
          <span className="my-1 mr-1 w-3 rounded-md" style={{ background: cur.swatches[0] }} />
        </span>
        <span className="flex-1">
          <span className="block text-[11px] text-bm-muted">Theme</span>
          <span className="block text-[13px] font-semibold text-bm-fg">{cur.name}</span>
        </span>
        <span className="text-xs text-bm-primary">All themes ›</span>
      </button>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {THEME_ORDER.map((id) => {
          const t = THEMES[id]
          const active = theme === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              aria-label={t.name}
              onClick={() => {
                setTheme(id)
                showToast(`${t.name} theme applied`)
              }}
              className={cn('flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl p-1', active && 'ring-2 ring-bm-primary')}
            >
              <span className="flex h-9 w-full overflow-hidden rounded-lg" style={{ background: t.swatches[2] }}>
                <span className="m-1 flex-1 rounded-md" style={{ background: t.swatches[1] }} />
                <span className="my-1 mr-1 w-2.5 rounded-md" style={{ background: t.swatches[0] }} />
              </span>
              <span className="w-full truncate text-center text-[10px] text-bm-fg">{t.name.split(' ')[0]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MenuRow({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 px-4 py-3.5 text-left text-[15px] font-medium text-bm-fg hover:bg-bm-surface">
      <span className="flex size-6 items-center justify-center text-bm-fg/80">{icon}</span>
      <span className="flex-1">{label}</span>
    </button>
  )
}

function MenuGroup({ children }: { children: ReactNode }) {
  return <div className="mb-3 overflow-hidden rounded-2xl border border-bm-line bg-bm-surface/60 [&>button+button]:border-t [&>button+button]:border-bm-line">{children}</div>
}

function PlayerMenu() {
  const song = useCurrentSong()
  const s = useBee()
  if (!song) return <p className="text-xs text-bm-muted">Nothing is playing.</p>
  return (
    <>
      <ThemeSection />
      <MenuGroup>
        <MenuRow icon={<Activity className="size-5" />} label="Visualizer" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'visualizer' }))} />
        <MenuRow icon={<Moon className="size-5" />} label="Sleep timer" onClick={() => s.openSheet({ type: 'sleep' })} />
        <MenuRow icon={<Mic2 className="size-5" />} label="Lyrics" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'lyrics' }))} />
      </MenuGroup>
      <MenuGroup>
        <MenuRow icon={<Plus className="size-5" />} label="Add to playlist" onClick={() => s.openSheet({ type: 'add-to-playlist', songIds: [song.id] })} />
        <MenuRow icon={<Pencil className="size-5" />} label="Tag editor" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'tagEditor', songId: song.id }))} />
        <MenuRow icon={<Mic2 className="size-5" />} label="Edit lyrics" onClick={() => (s.closeSheet(), s.openOverlay({ name: 'lyrics', songId: song.id, edit: true }))} />
      </MenuGroup>
      <MenuGroup>
        <MenuRow icon={<Info className="size-5" />} label="Song info" onClick={() => s.openSheet({ type: 'song-info', songId: song.id })} />
        <MenuRow icon={<Share2 className="size-5" />} label="Share song file" onClick={() => (s.closeSheet(), void shareSong(song, s.showToast))} />
      </MenuGroup>
    </>
  )
}

function AddToPlaylist({ songIds }: { songIds: string[] }) {
  const playlists = useBee((s) => s.playlists)
  const add = useBee((s) => s.addToPlaylist)
  const openSheet = useBee((s) => s.openSheet)
  const close = useBee((s) => s.closeSheet)
  const showToast = useBee((s) => s.showToast)
  return (
    <>
      <Item icon={<Plus className="size-4" />} label="New playlist" onClick={() => openSheet({ type: 'prompt', title: 'New playlist', action: 'create-playlist', songIds })} />
      {playlists.map((p) => {
        const has = songIds.every((id) => p.songIds.includes(id))
        return (
          <Item
            key={p.id}
            icon={<ListPlus className="size-4" />}
            label={`${p.name} (${p.songIds.length})`}
            right={has ? <Check className="size-4 text-bm-accent" /> : undefined}
            onClick={() => {
              add(p.id, songIds)
              showToast(`Added to ${p.name}`)
              close()
            }}
          />
        )
      })}
    </>
  )
}

function SongInfo({ id }: { id: string }) {
  const song = useBee((s) => s.songs.find((x) => x.id === id))
  const plays = useBee((s) => s.playCounts[id] ?? 0)
  if (!song) return null
  const rows: [string, string][] = [
    ['Title', song.title],
    ['Artist', song.artist],
    ['Album', song.album],
    ['Genre', song.genre],
    ['Duration', fmtTime(song.duration)],
    ['Folder', song.folder],
    ['File', song.fileName ?? (song.isSample ? 'Built-in sample tone' : '—')],
    ['Plays', String(plays)],
    ['Added', new Date(song.addedAt).toLocaleDateString()],
  ]
  return (
    <div className="flex flex-col gap-3">
      <Cover song={song} className="mx-auto size-32" rounded="rounded-2xl" />
      <dl className="glass divide-y divide-bm-line rounded-2xl">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-3 py-2 text-xs">
            <dt className="text-bm-muted">{k}</dt>
            <dd className="truncate text-right font-medium text-bm-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Prompt({ sheet }: { sheet: Extract<Sheet, { type: 'prompt' }> }) {
  const [v, setV] = useState(sheet.initial ?? '')
  const s = useBee()
  const submit = () => {
    const name = v.trim()
    if (!name) return
    if (sheet.action === 'create-playlist') {
      const id = s.createPlaylist(name, sheet.songIds)
      s.closeSheet()
      s.showToast(`Created “${name}”`)
      if (!sheet.songIds?.length) s.push({ name: 'playlist', id })
    } else if (sheet.playlistId) {
      s.renamePlaylist(sheet.playlistId, name)
      s.closeSheet()
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="flex flex-col gap-3"
    >
      <label htmlFor="bm-prompt" className="sr-only">
        Playlist name
      </label>
      <input
        id="bm-prompt"
        autoFocus
        maxLength={60}
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Playlist name"
        className="glass h-11 rounded-xl px-3 text-sm text-bm-fg outline-none focus:ring-2 focus:ring-bm-primary"
      />
      <button type="submit" disabled={!v.trim()} className="h-10 rounded-full bg-bm-primary text-xs font-semibold text-bm-primary-fg disabled:opacity-50">
        {sheet.action === 'create-playlist' ? 'Create' : 'Save'}
      </button>
    </form>
  )
}

function Confirm({ sheet }: { sheet: Extract<Sheet, { type: 'confirm' }> }) {
  const s = useBee()
  const run = async () => {
    if (sheet.action === 'reset') {
      await s.resetAll()
      s.showToast('BeeMusic was reset')
    } else if (sheet.action === 'clear-history') {
      s.clearHistory()
      s.showToast('History cleared')
    } else if (sheet.action === 'delete-playlist' && sheet.targetId) {
      s.deletePlaylist(sheet.targetId)
      s.back()
    } else if (sheet.action === 'remove-song' && sheet.targetId) {
      await s.removeSong(sheet.targetId)
      s.showToast('Song removed')
    }
    s.closeSheet()
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-pretty text-xs leading-relaxed text-bm-muted">{sheet.body}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={s.closeSheet} className="glass h-10 rounded-full text-xs font-semibold text-bm-fg">
          Cancel
        </button>
        <button type="button" onClick={() => void run()} className="h-10 rounded-full bg-red-600 text-xs font-semibold text-white">
          Confirm
        </button>
      </div>
    </div>
  )
}

function Notifications() {
  const items = useBee((s) => s.notifications)
  const markRead = useBee((s) => s.markRead)
  const clear = useBee((s) => s.clearNotifications)
  useEffect(() => {
    const t = setTimeout(markRead, 600)
    return () => clearTimeout(t)
  }, [markRead])
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-bm-badge text-bm-badge-fg">
          <Bell className="size-5" />
        </span>
        <p className="text-sm font-semibold text-bm-fg">No notifications</p>
        <p className="text-xs text-bm-muted">Imports and timer events will appear here.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {items.map((n) => (
        <div key={n.id} className={cn('glass rounded-xl p-2.5', !n.read && 'ring-1 ring-bm-accent')}>
          <p className="text-[13px] font-semibold text-bm-fg">{n.title}</p>
          <p className="text-xs text-bm-muted">{n.body}</p>
          <p className="mt-0.5 text-[10px] text-bm-muted">{relativeDay(n.at)}</p>
        </div>
      ))}
      <button type="button" onClick={clear} className="glass mt-1 h-9 rounded-full text-xs font-semibold text-bm-fg">
        Clear all
      </button>
    </div>
  )
}

function PickSongs({ playlistId }: { playlistId: string }) {
  const songs = useBee((s) => s.songs)
  const pl = useBee((s) => s.playlists.find((p) => p.id === playlistId))
  const add = useBee((s) => s.addToPlaylist)
  const close = useBee((s) => s.closeSheet)
  const [sel, setSel] = useState<string[]>([])
  if (!pl) return null
  const avail = songs.filter((s) => !pl.songIds.includes(s.id))
  return (
    <div className="flex flex-col gap-2">
      {!avail.length && <p className="text-xs text-bm-muted">All songs are already in this playlist.</p>}
      <div className="flex max-h-[45vh] flex-col gap-1 overflow-y-auto">
        {avail.map((s) => {
          const on = sel.includes(s.id)
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== s.id) : [...sel, s.id])} className="flex items-center gap-2.5 rounded-xl p-1.5 text-left hover:bg-bm-surface">
              <Cover song={s} className="size-9" rounded="rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-bm-fg">{s.title}</span>
                <span className="block truncate text-[11px] text-bm-muted">{s.artist}</span>
              </span>
              <span className={cn('flex size-5 items-center justify-center rounded-full border', on ? 'border-bm-primary bg-bm-primary text-bm-primary-fg' : 'border-bm-muted')}>{on && <Check className="size-3" />}</span>
            </button>
          )
        })}
      </div>
      <button
        type="button"
        disabled={!sel.length}
        onClick={() => {
          add(playlistId, sel)
          close()
        }}
        className="h-10 rounded-full bg-bm-primary text-xs font-semibold text-bm-primary-fg disabled:opacity-50"
      >
        Add {sel.length || ''} song{sel.length === 1 ? '' : 's'}
      </button>
    </div>
  )
}

function About() {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <img src="/bee.svg" alt="" className="size-16 rounded-2xl" />
      <p className="text-sm font-bold text-bm-fg">BeeMusic 1.0</p>
      <p className="text-pretty text-xs leading-relaxed text-bm-muted">
        An offline music player that runs entirely in your browser. Songs you add are stored in this browser (IndexedDB) and never uploaded. No account, no server.
      </p>
      <p className="text-pretty text-[11px] leading-relaxed text-bm-muted">
        Note: automatic scanning of device folders and background playback with the screen off need a native wrapper (e.g. Capacitor) — see the README.
      </p>
      <p className="flex items-center gap-1 text-[11px] text-bm-muted">
        <Headphones className="size-3" /> Made with care for music lovers
      </p>
    </div>
  )
}

const TITLES: Partial<Record<Sheet['type'], string>> = {
  'song-menu': 'Song options',
  'sort-filter': 'Sort & filter',
  sleep: 'Sleep timer',
  output: 'Audio output',
  'player-menu': 'More',
  'add-to-playlist': 'Add to playlist',
  'song-info': 'Song info',
  notifications: 'Notifications',
  about: 'About BeeMusic',
  'pick-songs': 'Add songs',
}

export function SheetHost() {
  const sheet = useBee((s) => s.sheet)
  const close = useBee((s) => s.closeSheet)
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, close])
  if (!sheet) return null
  const title = sheet.type === 'prompt' || sheet.type === 'confirm' ? sheet.title : TITLES[sheet.type]
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-bm-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl" style={{ background: 'var(--bm-bg)' }}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-bm-wave-rest" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-bm-fg">{title}</h2>
          <button type="button" aria-label="Close" onClick={close} className="glass flex size-7 items-center justify-center rounded-full text-bm-fg">
            <X className="size-3.5" />
          </button>
        </div>
        {sheet.type === 'song-menu' && <SongMenu sheet={sheet} />}
        {sheet.type === 'sort-filter' && <SortFilter />}
        {sheet.type === 'sleep' && <SleepSheet />}
        {sheet.type === 'output' && <OutputSheet />}
        {sheet.type === 'player-menu' && <PlayerMenu />}
        {sheet.type === 'add-to-playlist' && <AddToPlaylist songIds={sheet.songIds} />}
        {sheet.type === 'song-info' && <SongInfo id={sheet.songId} />}
        {sheet.type === 'prompt' && <Prompt key={sheet.title} sheet={sheet} />}
        {sheet.type === 'confirm' && <Confirm sheet={sheet} />}
        {sheet.type === 'notifications' && <Notifications />}
        {sheet.type === 'about' && <About />}
        {sheet.type === 'pick-songs' && <PickSongs playlistId={sheet.playlistId} />}
      </div>
    </div>
  )
}

export { Pencil }
