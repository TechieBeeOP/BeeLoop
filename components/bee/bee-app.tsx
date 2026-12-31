'use client'

import { THEMES } from '@/lib/bee/themes'
import { registerPickers, useBee } from '@/lib/bee/store'
import { useEffect, useRef } from 'react'
import { BottomNav, MiniPlayer } from './chrome'
import { EqualizerScreen } from './equalizer'
import { HomeScreen } from './home'
import { LyricsScreen } from './lyrics'
import { PlayerScreen } from './player'
import { QueueScreen } from './queue'
import { VisualizerScreen } from './visualizer'
import { TagEditorScreen } from './tag-editor'
import { BrowseScreen, FavouritesScreen, LibraryScreen, ListScreen, PlaylistScreen, PlaylistsScreen, SongsScreen } from './screens'
import { SettingsScreen } from './settings'
import { SheetHost } from './sheets'
import { initNative } from '@/lib/bee/native'
import './liquid-glass.css'

function RouteView() {
  const route = useBee((s) => s.routes[s.routes.length - 1])
  switch (route.name) {
    case 'home':
      return <HomeScreen />
    case 'browse':
      return <BrowseScreen />
    case 'library':
      return <LibraryScreen />
    case 'playlists':
      return <PlaylistsScreen />
    case 'favourites':
      return <FavouritesScreen />
    case 'songs':
      return <SongsScreen />
    case 'settings':
      return <SettingsScreen />
    case 'list':
      return <ListScreen key={route.kind + route.title} kind={route.kind} title={route.title} ids={route.ids} />
    case 'playlist':
      return <PlaylistScreen id={route.id} />
  }
}

function OverlayView() {
  const overlay = useBee((s) => s.overlays[s.overlays.length - 1])
  const theme = useBee((s) => s.theme)
  if (!overlay) return null
  const ownFullBg = overlay.name === 'player' && (theme === 'beeop' || theme === 'aurora')
  return (
    <div className={ownFullBg ? 'fixed inset-0 z-40 overflow-y-auto' : 'bm-backdrop fixed inset-0 z-40 overflow-y-auto'}>
      <div className="mx-auto min-h-dvh w-full max-w-md px-4 pb-32 pt-[max(1rem,env(safe-area-inset-top))]">
        {overlay.name === 'player' && <PlayerScreen />}
        {overlay.name === 'equalizer' && <EqualizerScreen />}
        {overlay.name === 'lyrics' && <LyricsScreen key={overlay.songId ?? 'cur'} songId={overlay.songId} edit={overlay.edit} />}
        {overlay.name === 'queue' && <QueueScreen />}
        {overlay.name === 'visualizer' && <VisualizerScreen />}
        {overlay.name === 'tagEditor' && <TagEditorScreen songId={overlay.songId} />}
      </div>
    </div>
  )
}

function Toast() {
  const toast = useBee((s) => s.toast)
  const clear = () => useBee.setState({ toast: null })
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(clear, 2600)
    return () => clearTimeout(t)
  }, [toast])
  if (!toast) return null
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex justify-center px-4">
      <div className="max-w-sm rounded-full bg-bm-fg px-4 py-2 text-center text-xs font-medium text-bm-bg shadow-xl">{toast.text}</div>
    </div>
  )
}

export function BeeApp() {
  const theme = useBee((s) => s.theme)
  const mode = useBee((s) => s.mode)
  const ready = useBee((s) => s.ready)
  const hasOverlay = useBee((s) => s.overlays.length > 0)
  const routeKey = useBee((s) => JSON.stringify(s.routes[s.routes.length - 1]))
  const addFiles = useBee((s) => s.addFiles)
  const filesRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void useBee.getState().hydrate()
    initNative()
  }, [])

  useEffect(() => {
    registerPickers(filesRef.current, folderRef.current)
    folderRef.current?.setAttribute('webkitdirectory', '')
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.mode = theme === 'aurora' ? 'dark' : mode
    const bg = getComputedStyle(root).getPropertyValue('--bm-bg').trim() || THEMES[theme].themeColor
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  }, [theme, mode])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [routeKey])

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i.test(f.name))
    e.target.value = ''
    if (!files.length) {
      useBee.getState().showToast('No audio files found in your selection')
      return
    }
    void addFiles(files)
  }

  return (
    <div className="bm-backdrop min-h-dvh">
      <input ref={filesRef} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" multiple hidden onChange={onPick} />
      <input ref={folderRef} type="file" multiple hidden onChange={onPick} />
      <main
        aria-hidden={hasOverlay || undefined}
        style={hasOverlay ? { visibility: 'hidden', pointerEvents: 'none', contain: 'strict' } : undefined}
        className="mx-auto w-full max-w-md px-4 pb-48 pt-[max(1rem,env(safe-area-inset-top))]"
      >
        {ready ? (
          <RouteView />
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center">
            <img src={THEMES[theme].logo || '/placeholder.svg'} alt="Loading BeeMusic" className="size-14 animate-pulse rounded-2xl" />
          </div>
        )}
      </main>
      <OverlayView />
      <div className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-md flex-col gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <MiniPlayer />
        {!hasOverlay && <BottomNav />}
      </div>
      <SheetHost />
      <Toast />
    </div>
  )
}
