'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { applyBeeOpLiquid, startLiquid, type BeeOpLiquidValues } from './liquid'

export interface BeeOpGlassState extends BeeOpLiquidValues {
  update: (patch: Partial<BeeOpLiquidValues>) => void
  reset: () => void
}

export const BEEOP_GLASS_DEFAULTS: BeeOpLiquidValues = {
  enabled: true,
  refraction: 78,
  reflection: 76,
  depth: 68,
}

export const useBeeOpGlass = create<BeeOpGlassState>()(
  persist(
    (set) => ({
      ...BEEOP_GLASS_DEFAULTS,
      update: (patch) => set(patch),
      reset: () => set({ ...BEEOP_GLASS_DEFAULTS }),
    }),
    {
      name: 'beeloop-beeop-liquid-glass-v1',
      version: 1,
      partialize: (state) => ({
        enabled: state.enabled,
        refraction: state.refraction,
        reflection: state.reflection,
        depth: state.depth,
      }),
    },
  ),
)

useBeeOpGlass.subscribe((state) => applyBeeOpLiquid(state))
applyBeeOpLiquid(useBeeOpGlass.getState())
startLiquid()
