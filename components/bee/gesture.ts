'use client'

import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'

export interface GestureHandlers {
  onLeft?: () => void
  onRight?: () => void
  onUp?: () => void
  onDown?: () => void
}

const INTERACTIVE = 'button,input,textarea,a,select,[role=slider],[data-no-swipe]'
const SLOP = 40 // how far around the artwork a swipe may start and still count as "on the artwork"

/**
 * Player gestures, attached to the whole player screen.
 *  - Start anywhere around the album artwork: left/right = prev/next, down = close, up = queue.
 *  - Start below the artwork (controls area): up = queue.
 * Taps and drags on buttons or sliders (seek bar, volume) are ignored.
 */
export function useGesture(h: GestureHandlers, artRef: RefObject<HTMLElement | null>) {
  const start = useRef<{ x: number; y: number; inArt: boolean; below: boolean } | null>(null)
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const target = e.target as HTMLElement
      if (target.closest?.(INTERACTIVE)) {
        start.current = null
        return
      }
      const r = artRef.current?.getBoundingClientRect()
      const inArt = !!r && e.clientX >= r.left - SLOP && e.clientX <= r.right + SLOP && e.clientY >= r.top - SLOP && e.clientY <= r.bottom + SLOP
      const below = !!r && e.clientY > r.bottom + SLOP
      start.current = { x: e.clientX, y: e.clientY, inArt, below }
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const s = start.current
      start.current = null
      if (!s) return
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      const ax = Math.abs(dx)
      const ay = Math.abs(dy)
      if (ax < 50 && ay < 50) return // a tap
      if (s.inArt) {
        if (ax > ay) {
          if (dx < 0) h.onLeft?.()
          else h.onRight?.()
        } else if (dy > 0) {
          h.onDown?.()
        } else {
          h.onUp?.()
        }
      } else if (s.below && dy < 0 && ay > ax) {
        h.onUp?.()
      }
    },
    onPointerCancel: () => {
      start.current = null
    },
  }
}
