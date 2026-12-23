'use client'

import { cn } from '@/lib/utils'
import { EQ_LABELS, EQ_PRESETS } from '@/lib/bee/engine'
import { useBee } from '@/lib/bee/store'
import { ChevronDown, RotateCcw } from 'lucide-react'
import { IconBtn } from './primitives'
import { Bar, VerticalBand } from './seek'

export function EqualizerScreen() {
  const eq = useBee((s) => s.eq)
  const setEq = useBee((s) => s.setEq)
  const applyPreset = useBee((s) => s.applyPreset)
  const resetEq = useBee((s) => s.resetEq)
  const closeOverlay = useBee((s) => s.closeOverlay)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <IconBtn label="Close equalizer" onClick={closeOverlay} className="glass size-10 text-bm-fg">
          <ChevronDown className="size-5" />
        </IconBtn>
        <h1 className="text-base font-bold text-bm-fg">Equalizer</h1>
        <IconBtn label="Reset equalizer" onClick={resetEq} className="glass size-10 text-bm-fg">
          <RotateCcw className="size-4" />
        </IconBtn>
      </div>

      <div className="glass flex items-center justify-between rounded-2xl p-3">
        <div>
          <p className="text-sm font-semibold text-bm-fg">8-band Equalizer</p>
          <p className="text-[11px] text-bm-muted">{eq.enabled ? `On • ${eq.preset}` : 'Off — audio plays unprocessed'}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={eq.enabled}
          aria-label="Equalizer on or off"
          onClick={() => setEq({ enabled: !eq.enabled })}
          className={cn('flex h-7 w-12 items-center rounded-full p-0.5 transition', eq.enabled ? 'bg-bm-primary' : 'bg-bm-wave-rest')}
        >
          <span className={cn('size-6 rounded-full bg-white shadow transition', eq.enabled && 'translate-x-5')} />
        </button>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {Object.keys(EQ_PRESETS).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={eq.preset === p}
            onClick={() => applyPreset(p)}
            className={cn('h-8 shrink-0 rounded-full px-3 text-xs font-medium', eq.preset === p ? 'bg-bm-pill text-bm-pill-fg shadow-md' : 'glass text-bm-fg')}
          >
            {p}
          </button>
        ))}
      </div>

      <div className={cn('glass rounded-3xl px-2 py-4 transition', !eq.enabled && 'opacity-50')}>
        <div className="mb-1 flex justify-between px-1 text-[9px] text-bm-muted">
          <span>+12</span>
          <span>0 dB</span>
          <span>-12</span>
        </div>
        <div className="flex justify-between">
          {eq.bands.map((v, i) => (
            <div key={EQ_LABELS[i]} className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-semibold tabular-nums text-bm-fg">{v > 0 ? `+${v}` : v}</span>
              <VerticalBand
                value={v}
                min={-12}
                max={12}
                label={`${EQ_LABELS[i]} gain`}
                onChange={(nv) => {
                  const bands = [...eq.bands]
                  bands[i] = nv
                  setEq({ bands, enabled: true })
                }}
              />
              <span className="text-[9px] text-bm-muted">{EQ_LABELS[i]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={cn('grid grid-cols-2 gap-2', !eq.enabled && 'opacity-50')}>
        {(
          [
            { key: 'bass', label: 'Bass Boost' },
            { key: 'virtualizer', label: 'Virtualizer' },
          ] as const
        ).map((k) => (
          <div key={k.key} className="glass flex flex-col items-center gap-2 rounded-2xl p-3">
            <div
              className="flex size-16 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(var(--bm-wave) ${eq[k.key] * 3.6}deg, var(--bm-wave-rest) 0deg)` }}
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-bm-bg text-xs font-bold text-bm-fg">{eq[k.key]}%</span>
            </div>
            <p className="text-xs font-semibold text-bm-fg">{k.label}</p>
            <Bar value={eq[k.key] / 100} onChange={(r) => setEq({ [k.key]: Math.round(r * 100), enabled: true })} label={k.label} />
          </div>
        ))}
      </div>
      <p className="text-center text-[11px] leading-relaxed text-bm-muted">Changes apply live to the playing song and are remembered on this device.</p>
    </div>
  )
}
