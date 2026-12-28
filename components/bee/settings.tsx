'use client'

import { cn } from '@/lib/utils'
import { THEMES, THEME_ORDER } from '@/lib/bee/themes'
import { openFilePicker, useBee } from '@/lib/bee/store'
import { GLASS_DEFAULTS, GLASS_STYLE_LABEL, useGlass, type GlassStyle } from '@/lib/bee/glass'
import { BEEOP_GLASS_DEFAULTS, useBeeOpGlass } from '@/lib/bee/beeop-glass'
import { Check, ChevronLeft, ChevronRight, Droplets, FolderPlus, History, Info, ListMusic, Moon, Music, RotateCcw, SlidersHorizontal, Sun, Timer } from 'lucide-react'
import { scanDeviceMusic } from '@/lib/bee/native'
import { useState, type ReactNode } from 'react'
import { GlassBtn, IconBtn, ScreenHeader } from './primitives'
import { Bar } from './seek'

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

function Switch({ on }: { on: boolean }) {
  return (
    <span role="switch" aria-checked={on} className={cn('flex h-6 w-10 items-center rounded-full p-0.5 transition', on ? 'bg-bm-primary' : 'bg-bm-wave-rest')}>
      <span className={cn('size-5 rounded-full bg-white shadow transition', on && 'translate-x-4')} />
    </span>
  )
}

function SliderRow({ title, value, min, max, unit, def, onChange }: { title: string; value: number; min: number; max: number; unit: string; def: number; onChange: (n: number) => void }) {
  const ratio = (value - min) / (max - min)
  const fromRatio = (r: number) => onChange(Math.round(min + Math.min(1, Math.max(0, r)) * (max - min)))
  return (
    <div className="glass flex flex-col gap-3 rounded-3xl p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold text-bm-fg">{title}</span>
        <span className="flex items-center gap-1 rounded-full bg-bm-badge px-2.5 py-1 text-xs font-semibold tabular-nums text-bm-badge-fg">
          {Math.round(value)}
          {unit}
          <IconBtn label={`Reset ${title}`} onClick={() => onChange(def)} className="size-5">
            <RotateCcw className="size-3" />
          </IconBtn>
        </span>
      </div>
      <Bar value={ratio} thick label={title} onChange={fromRatio} />
    </div>
  )
}

function GlassScreen({ onBack }: { onBack: () => void }) {
  const v = useGlass()
  const update = useGlass((s) => s.update)
  const reset = useGlass((s) => s.reset)
  const showToast = useBee((s) => s.showToast)
  const theme = useBee((s) => s.theme)
  const beeOpGlass = useBeeOpGlass()
  const updateBeeOpGlass = useBeeOpGlass((s) => s.update)
  const resetBeeOpGlass = useBeeOpGlass((s) => s.reset)
  const now = new Date()
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <GlassBtn label="Back" onClick={onBack}>
          <ChevronLeft className="size-4" />
        </GlassBtn>
        <h1 className="text-lg font-bold tracking-tight text-bm-fg">Glass and blur</h1>
      </div>

      <div className="relative h-44 overflow-hidden rounded-3xl">
        <img src="/placeholder.svg" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-x-4 bottom-4 top-6">
          <div className="glass flex h-full items-center rounded-3xl px-5">
            <span className="text-4xl font-semibold tabular-nums text-bm-fg">{clock}</span>
          </div>
        </div>
      </div>

      {theme === 'beeop' ? (
        <>
          <h2 className="px-1 text-sm font-semibold text-bm-primary">BeeOP Advanced Liquid Glass</h2>
          <section className="glass overflow-hidden rounded-3xl">
            <Row
              icon={<Droplets className="size-4" />}
              title="Advanced Reflection"
              detail={beeOpGlass.enabled ? 'On • Independent crystal lens' : 'Off • Standard soft glass'}
              onClick={() => updateBeeOpGlass({ enabled: !beeOpGlass.enabled })}
              right={<Switch on={beeOpGlass.enabled} />}
            />
          </section>
          <SliderRow title="Lens Refraction" value={beeOpGlass.refraction} min={0} max={100} unit="%" def={BEEOP_GLASS_DEFAULTS.refraction} onChange={(n) => updateBeeOpGlass({ refraction: n })} />
          <SliderRow title="Light Reflection" value={beeOpGlass.reflection} min={0} max={100} unit="%" def={BEEOP_GLASS_DEFAULTS.reflection} onChange={(n) => updateBeeOpGlass({ reflection: n })} />
          <SliderRow title="Crystal Depth" value={beeOpGlass.depth} min={0} max={100} unit="%" def={BEEOP_GLASS_DEFAULTS.depth} onChange={(n) => updateBeeOpGlass({ depth: n })} />
          <button
            type="button"
            onClick={() => {
              resetBeeOpGlass()
              showToast('BeeOP Liquid Glass settings reset')
            }}
            className="glass rounded-full py-2.5 text-center text-sm font-semibold text-bm-fg"
          >
            Reset BeeOP glass
          </button>
        </>
      ) : (
        <>
          <section className="glass overflow-hidden rounded-3xl">
            <Row
              icon={<Droplets className="size-4" />}
              title="Glass effect"
              detail={v.enabled ? 'On' : 'Off (solid cards)'}
              onClick={() => update({ enabled: !v.enabled })}
              right={<Switch on={v.enabled} />}
            />
          </section>

          <p className="mb-2 mt-5 px-1 text-xs font-semibold tracking-wide text-bm-muted">Glass style</p>
          <section className="glass overflow-hidden rounded-3xl">
            {(['liquid', 'frosted', 'material'] as GlassStyle[]).map((k) => (
              <Row
                key={k}
                icon={<Droplets className="size-4" />}
                title={GLASS_STYLE_LABEL[k]}
                detail={k === 'liquid' ? 'Lens, rim and refraction' : k === 'frosted' ? 'Soft frosted blur, flat light' : 'Solid surfaces, Material elevation'}
                onClick={() => update({ style: k })}
                right={<Switch on={v.style === k} />}
              />
            ))}
          </section>

          <h2 className="px-1 text-sm font-semibold text-bm-primary">Widgets</h2>
          <SliderRow title="Blur" value={v.blur} min={0} max={24} unit="px" def={GLASS_DEFAULTS.blur} onChange={(n) => update({ blur: n })} />
          <SliderRow title="Tint" value={v.tint} min={0} max={60} unit="%" def={GLASS_DEFAULTS.tint} onChange={(n) => update({ tint: n })} />
          <SliderRow title="Background" value={v.background} min={0} max={100} unit="%" def={GLASS_DEFAULTS.background} onChange={(n) => update({ background: n })} />

          <h2 className="px-1 text-sm font-semibold text-bm-primary">Advanced</h2>
          <SliderRow title="Refraction" value={v.refraction} min={0} max={300} unit="%" def={GLASS_DEFAULTS.refraction} onChange={(n) => update({ refraction: n })} />
          <SliderRow title="Depth" value={v.depth} min={0} max={200} unit="%" def={GLASS_DEFAULTS.depth} onChange={(n) => update({ depth: n })} />
          <button
            type="button"
            onClick={() => {
              reset()
              showToast('Glass settings reset')
            }}
            className="glass rounded-full py-2.5 text-center text-sm font-semibold text-bm-fg"
          >
            Reset all
          </button>
        </>
      )}
    </div>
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
  const [view, setView] = useState<'main' | 'glass'>('main')
  const glassOn = useGlass((s) => s.enabled)
  const glassBlur = useGlass((s) => s.blur)
  const glassTint = useGlass((s) => s.tint)

  if (view === 'glass') return <GlassScreen onBack={() => setView('main')} />

  const sleepDetail = sleep.mode === 'end' ? 'Stops at end of song' : sleep.mode === 'timer' && sleep.endsAt ? `Stops at ${new Date(sleep.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Off'

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title="Profile & Settings" subtitle="Everything is stored on this device" />

      <div className="glass flex items-center gap-3 rounded-3xl p-3">
        <img src="/placeholder.svg" alt="" className="size-14 rounded-full object-cover ring-2 ring-bm-primary" />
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

      <section className="glass overflow-hidden rounded-3xl" aria-label="Appearance">
        <Row
          icon={<Droplets className="size-4" />}
          title="Glass and blur"
          detail={glassOn ? `Blur ${glassBlur}px • Tint ${glassTint}%` : 'Off'}
          onClick={() => setView('glass')}
        />
      </section>

      <section className="glass divide-y divide-bm-line overflow-hidden rounded-3xl" aria-label="Playback">
        <Row
          icon={mode === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}
          title="Dark mode"
          detail={mode === 'dark' ? 'Dark' : 'Day'}
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
          right={<Switch on={mode === 'dark'} />}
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
