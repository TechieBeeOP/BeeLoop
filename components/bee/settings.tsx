'use client'

import { cn } from '@/lib/utils'
import { THEMES, THEME_ORDER } from '@/lib/bee/themes'
import { openFilePicker, useBee } from '@/lib/bee/store'
import { Check, ChevronRight, FolderPlus, History, Info, ListMusic, Moon, Music, RotateCcw, SlidersHorizontal, Sun, Timer } from 'lucide-react'
import { scanDeviceMusic } from '@/lib/bee/native'
import type { ReactNode } from 'react'
import { ScreenHeader } from './primitives'

function Row({ icon, title, detail, onClick, right, danger }: { icon: ReactNode; title: string; detail?: string; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
      <span className={cn('flex size-8 items-center justify-center rounded-xl', danger ? 'bg-red-500/10 text-red-600' : 'bg-bm-badge text-bm-badge-fg')}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[13px] font-semibold', danger ? 'text-red-600' : 'text-bm-fg')}>{title}</span>
        {detail && <span className="block truncate text-[11px] text-bm-muted">{detail}</span>}
      </span>
      {right ?? <ChevronRight className="size-4 text-bm-muted" />}
    </button>
  )
}

export function SettingsScreen() {
  const theme = useBee((s) => s.theme)
  const setTheme = useBee((s) => s.setTheme)
  const mode = useBee((s) => s.mode)
  const setMode = useBee((s) => s.setMode)
  const openOverlay = useBee((s) => s.openOverlay)
  const openSheet = useBee((s) => s.openSheet)
  const sleep = useBee((s) => s.sleep)
  const eq = useBee((s) => s.eq)
  const songs = useBee((s) => s.songs)
  const favs = useBee((s) => s.favourites.length)
  const playlists = useBee((s) => s.playlists.length)
  const history = useBee((s) => s.history.length)
  const importing = useBee((s) => s.importing)
  const go = useBee((s) => s.go)
  const showToast = useBee((s) => s.showToast)

  const sleepDetail = sleep.mode === 'end' ? 'Stops at end of song' : sleep.mode === 'timer' && sleep.endsAt ? `Stops at ${new Date(sleep.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Off'

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title="Profile & Settings" subtitle="Everything is stored on this device" />

      <div className="glass flex items-center gap-3 rounded-3xl p-3">
        <img src="/brand/avatar.png" alt="" className="size-14 rounded-full object-cover ring-2 ring-bm-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-bm-fg">Bee Listener</p>
          <p className="text-[11px] text-bm-muted">Offline profile • no account needed</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Songs', value: songs.length, on: () => go('songs') },
          { label: 'Favourites', value: favs, on: () => go('favourites') },
          { label: 'Playlists', value: playlists, on: () => go('playlists') },
        ].map((s) => (
          <button key={s.label} type="button" onClick={s.on} className="glass rounded-2xl py-2.5 text-center">
            <span className="block text-base font-bold text-bm-fg">{s.value}</span>
            <span className="text-[11px] text-bm-muted">{s.label}</span>
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="theme-h">
        <h2 id="theme-h" className="px-0.5 text-[15px] font-semibold text-bm-fg">Theme</h2>
        <div className="grid grid-cols-2 gap-2">
          {THEME_ORDER.map((id) => {
            const t = THEMES[id]
            const active = theme === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTheme(id)
                  showToast(`${t.name} theme applied`)
                }}
                className={cn('glass relative flex flex-col gap-2 rounded-2xl p-2.5 text-left transition', active && 'ring-2 ring-bm-primary')}
              >
                <div className="flex h-12 overflow-hidden rounded-xl" style={{ background: t.swatches[2] }}>
                  <div className="m-1.5 flex flex-1 flex-col justify-between rounded-lg p-1.5" style={{ background: t.swatches[1] }}>
                    <span className="h-1.5 w-8 rounded-full" style={{ background: t.swatches[0] }} />
                    <span className="h-1 w-12 rounded-full opacity-60" style={{ background: t.swatches[2] }} />
                  </div>
                  <div className="my-1.5 mr-1.5 flex w-6 items-center justify-center rounded-lg" style={{ background: t.swatches[0] }}>
                    <span className="size-2 rounded-full" style={{ background: t.swatches[1] }} />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-bm-fg">{t.name}</p>
                  <p className="truncate text-[10px] text-bm-muted">{t.description}</p>
                </div>
                {active && (
                  <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-bm-primary text-bm-primary-fg">
                    <Check className="size-3" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="glass divide-y divide-bm-line overflow-hidden rounded-3xl" aria-label="Playback">
        <Row
          icon={mode === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}
          title="Dark mode"
          detail={mode === 'dark' ? 'Dark' : 'Day'}
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
          right={
            <span role="switch" aria-checked={mode === 'dark'} className={cn('flex h-6 w-10 items-center rounded-full p-0.5 transition', mode === 'dark' ? 'bg-bm-primary' : 'bg-bm-wave-rest')}>
              <span className={cn('size-5 rounded-full bg-white shadow transition', mode === 'dark' && 'translate-x-4')} />
            </span>
          }
        />
        <Row icon={<SlidersHorizontal className="size-4" />} title="Equalizer" detail={eq.enabled ? `On • ${eq.preset}` : 'Off'} onClick={() => openOverlay({ name: 'equalizer' })} />
        <Row icon={<Timer className="size-4" />} title="Sleep Timer" detail={sleepDetail} onClick={() => openSheet({ type: 'sleep' })} />
      </section>

      <section className="glass divide-y divide-bm-line overflow-hidden rounded-3xl" aria-label="Library">
        <Row icon={<Music className="size-4" />} title="Scan Device Music" detail="Find all songs on your phone automatically" onClick={() => void scanDeviceMusic(true)} />
        <Row icon={<Music className="size-4" />} title={importing ? `Importing ${importing} songs…` : 'Add Songs'} detail="Pick audio files from your device" onClick={() => openFilePicker()} />
        <Row icon={<FolderPlus className="size-4" />} title="Add Folder" detail="Import a whole music folder" onClick={() => openFilePicker(true)} />
        <Row icon={<ListMusic className="size-4" />} title="Manage Library" detail={`${songs.length} songs • ${songs.filter((s) => !s.isSample).length} imported`} onClick={() => go('library')} />
        <Row icon={<History className="size-4" />} title="Clear History" detail={`${history} plays recorded`} onClick={() => openSheet({ type: 'confirm', title: 'Clear history?', body: 'Recently played, play counts and resume positions will be cleared.', action: 'clear-history' })} />
        <Row danger icon={<RotateCcw className="size-4" />} title="Reset App Data" detail="Delete imported songs, playlists and settings" onClick={() => openSheet({ type: 'confirm', title: 'Reset BeeMusic?', body: 'This deletes all imported songs, playlists, favourites, history and settings from this device. This cannot be undone.', action: 'reset' })} />
      </section>

      <section className="glass overflow-hidden rounded-3xl">
        <Row icon={<Info className="size-4" />} title="About BeeMusic" detail="Version 1.0 • Offline web player" onClick={() => openSheet({ type: 'about' })} />
      </section>
    </div>
  )
}
