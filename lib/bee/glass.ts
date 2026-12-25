'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { startLiquid } from './liquid'

export interface GlassValues {
  enabled: boolean
  blur: number // px
  tint: number // %
  refraction: number // %
  depth: number // %
  background: number // %, strength of the shapes behind the app
}

export const GLASS_DEFAULTS: GlassValues = {
  enabled: true,
  blur: 0,
  tint: 0,
  refraction: 0,
  depth: 0,
  background: 100,
}

// Bump this whenever the defaults change, so saved old values are replaced on update.
const GLASS_VERSION = 2

export function applyGlass(v: GlassValues) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.glass = v.enabled ? 'on' : 'off'
  root.style.setProperty('--bm-blur', `${v.blur}px`)
  root.style.setProperty('--bm-tint', `${v.tint}%`)
  root.style.setProperty('--bm-refraction', String(v.refraction / 100))
  root.style.setProperty('--bm-depth', String(v.depth / 100))
  // Background slider: the colour shapes always stay visible (minimum 75%), and the slider now drives the blur.
  // 0% = fully clear, 100% = the softest background.
  root.style.setProperty('--bm-bg-strength', String(Math.max(0.75, v.background / 100)))
  root.style.setProperty('--bm-bg-blur', `${(v.background / 100) * 12}px`)
}

interface GlassStore extends GlassValues {
  update: (p: Partial<GlassValues>) => void
  reset: () => void
}

export const useGlass = create<GlassStore>()(
  persist(
    (set) => ({
      ...GLASS_DEFAULTS,
      update: (p) => set(p),
      reset: () => set({ ...GLASS_DEFAULTS }),
    }),
    {
      name: 'beemusic-glass-v1',
      version: GLASS_VERSION,
      // Old saved values (from before this version) are dropped and the new defaults are used.
      migrate: () => ({ ...GLASS_DEFAULTS }),
      partialize: (s): GlassValues => ({
        enabled: s.enabled,
        blur: s.blur,
        tint: s.tint,
        refraction: s.refraction,
        depth: s.depth,
        background: s.background,
      }),
    },
  ),
)

useGlass.subscribe((s) => applyGlass(s))
applyGlass(useGlass.getState())
startLiquid()
