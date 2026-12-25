'use client'

import { cn } from '@/lib/utils'
import { THEMES } from '@/lib/bee/themes'
import { useBee, useCover } from '@/lib/bee/store'
import type { Song } from '@/lib/bee/types'
import { Bell, ChevronLeft, Music2, Pause, Play, Settings } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function useTheme() {
  return THEMES[useBee((s) => s.theme)]
}

export function Cover({
  song,
  className,
  rounded = 'rounded-xl',
}: {
  song?: Song
  className?: string
  rounded?: string
}) {
  const src = useCover(song)
  return (
    <div className={cn('relative shrink-0 overflow-hidden bg-bm-surface-2', rounded, className)}>
      {src ? (
        <img
          src={src || '/placeholder.svg'}
          alt={song ? `${song.title} cover` : ''}
          className="size-full object-cover"
          draggable={false}
        />
      ) : (
        <div className="flex size-full items-center justify-center bg-bm-primary text-bm-primary-fg">
          <Music2 className="size-1/2" aria-hidden />
        </div>
      )}
    </div>
  )
}

export function IconBtn({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'flex items-center justify-center rounded-full transition active:scale-95',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function GlassBtn({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <IconBtn label={label} className={cn('glass size-9 text-bm-fg', className)} {...rest}>
      {children}
    </IconBtn>
  )
}

export function PlayButton({
  playing,
  onClick,
  size = 'md',
  filled,
  className,
  label,
}: {
  playing: boolean
  onClick: () => void
  size?: 'sm' | 'md' | 'lg'
  filled?: boolean
  className?: string
  label?: string
}) {
  const sz = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-12' : 'size-10'
  const ic = size === 'sm' ? 'size-3.5' : size === 'lg' ? 'size-5' : 'size-4'
  return (
    <IconBtn
      label={label ?? (playing ? 'Pause' : 'Play')}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        sz,
        filled
          ? 'bg-bm-primary text-bm-primary-fg shadow-md ring-1 ring-white/50'
          : 'glass text-bm-fg',
        className,
      )}
    >
      {playing ? (
        <Pause className={cn(ic, 'fill-current')} />
      ) : (
        <Play className={cn(ic, 'ml-0.5 fill-current')} />
      )}
    </IconBtn>
  )
}

export function SectionHeader({
  title,
  onSeeAll,
  action,
}: {
  title: string
  onSeeAll?: () => void
  action?: ReactNode
}) {
  const theme = useTheme()
  return (
    <div className="flex items-center justify-between px-0.5">
      <h2 className="text-[15px] font-semibold tracking-tight text-bm-fg">{title}</h2>
      {action}
      {onSeeAll && !action && (
        <button
          type="button"
          onClick={onSeeAll}
          className={cn(
            'text-xs font-medium',
            theme.id === 'minimal' ? 'text-bm-muted' : 'text-bm-nav-fg',
            theme.id === 'lime' && 'text-bm-fg',
          )}
        >
          See all <span aria-hidden>{theme.id === 'lime' ? '→' : '›'}</span>
        </button>
      )}
    </div>
  )
}

export function BeeLogo() {
  const theme = useTheme()
  return (
    <div className="flex items-center gap-2">
      <img
        src={theme.logo || '/placeholder.svg'}
        alt=""
        className="size-10 rounded-xl object-cover shadow-md ring-1 ring-white/60"
      />
      <div className="leading-none">
        <div className="text-2xl font-bold tracking-tight text-bm-fg">Bee</div>
        <div
          className={cn(
            'mt-0.5 text-[10px] font-semibold',
            theme.id === 'lime' && 'tracking-[0.25em] text-bm-accent',
            theme.id === 'terracotta' && 'tracking-[0.35em] text-bm-primary',
            theme.id === 'teal' && 'text-bm-primary',
            theme.id === 'navy' && 'text-bm-accent',
            theme.id === 'minimal' && 'tracking-widest text-bm-muted',
          )}
        >
          {theme.id === 'lime' ? 'MUSIC' : 'Music'}
        </div>
      </div>
    </div>
  )
}

export function Avatar({ className }: { className?: string }) {
  const go = useBee((s) => s.go)
  return (
    <button
      type="button"
      onClick={() => go('settings')}
      aria-label="Open profile and settings"
      className={cn('glass size-10 overflow-hidden rounded-full p-0.5', className)}
    >
      <span className="flex size-full items-center justify-center rounded-full text-bm-fg">
        <Settings className="size-5" aria-hidden />
      </span>
    </button>
  )
}

export function BellBtn() {
  const openSheet = useBee((s) => s.openSheet)
  const unread = useBee((s) => s.notifications.some((n) => !n.read))
  return (
    <GlassBtn
      label="Notifications"
      className="relative size-10"
      onClick={() => openSheet({ type: 'notifications' })}
    >
      <Bell className="size-4" />
      {unread && (
        <span className="absolute right-2 top-2 size-2 rounded-full bg-bm-accent ring-2 ring-bm-surface-2" />
      )}
    </GlassBtn>
  )
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  const back = useBee((s) => s.back)
  const canBack = useBee((s) => s.routes.length > 1)
  return (
    <div className="flex items-center gap-3">
      {canBack && (
        <GlassBtn label="Back" onClick={back}>
          <ChevronLeft className="size-4" />
        </GlassBtn>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold tracking-tight text-bm-fg">{title}</h1>
        {subtitle && <p className="truncate text-xs text-bm-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="glass flex flex-col items-center gap-2 rounded-2xl px-6 py-8 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-bm-badge text-bm-badge-fg">
        {icon}
      </div>
      <p className="text-sm font-semibold text-bm-fg">{title}</p>
      <p className="text-pretty text-xs leading-relaxed text-bm-muted">{body}</p>
      {action}
    </div>
  )
}

export function EqBars({ active, className }: { active: boolean; className?: string }) {
  return (
    <span className={cn('flex h-3.5 items-end gap-0.5', className)} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn('w-0.5 rounded-full bg-current', active ? 'bm-eq-bar' : '')}
          style={{
            height: active ? '100%' : `${[50, 90, 60, 80][i]}%`,
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </span>
  )
}
