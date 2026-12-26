'use client'

/**
 * BeeOP-only real backdrop refraction for Chromium / Android WebView.
 *
 * The displacement image is neutral outside the rounded-rectangle silhouette.
 * That is important: a rectangular SVG filter region must not bend pixels in
 * the transparent corner area, otherwise round controls show square patches.
 *
 * This engine deliberately reads data-bo-liquid, never data-glass. The shared
 * Glass Effect setting therefore cannot switch BeeOP's independent engine off.
 */

export interface BeeOpLiquidValues {
  enabled: boolean
  refraction: number
  reflection: number
  depth: number
}

const TARGETS = [
  '.bo-player .bo-bubble',
  '.bo-player .bo-play',
  '.bo-player .bo-frame',
  '.bo-player .bo-panel',
  '.bo-home .bo-tile',
  'body .bm-mini-player.glass',
  "body nav[aria-label='Main']",
].join(',')

const NS = 'http://www.w3.org/2000/svg'
const XLINK = 'http://www.w3.org/1999/xlink'
const made = new Set<string>()
const applied = new Set<HTMLElement>()
let defs: SVGSVGElement | null = null
let started = false

const clamp01 = (value: number) => Math.max(0, Math.min(1, value / 100))

export function applyBeeOpLiquid(values: BeeOpLiquidValues) {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const enabled = values.enabled
  const refraction = enabled ? clamp01(values.refraction) : 0
  const reflection = enabled ? clamp01(values.reflection) : 0
  const depth = enabled ? clamp01(values.depth) : 0

  root.dataset.boLiquid = enabled
    ? `on-${Math.round(refraction * 100)}-${Math.round(reflection * 100)}-${Math.round(depth * 100)}`
    : 'off'
  root.style.setProperty('--bo-refraction', String(refraction))
  root.style.setProperty('--bo-reflection', String(reflection))
  root.style.setProperty('--bo-depth', String(depth))
}

/** Signed-distance lens map for a rounded rectangle. Outside = neutral map. */
function lensMap(width: number, height: number, radius: number, bezel: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return ''

  const image = context.createImageData(width, height)
  const data = image.data
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - width / 2
      const py = y + 0.5 - height / 2
      const qx = Math.abs(px) - (width / 2 - r)
      const qy = Math.abs(py) - (height / 2 - r)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const outsideCorner = Math.hypot(ox, oy)
      const signedDistance = outsideCorner + Math.min(Math.max(qx, qy), 0) - r

      // Pixels beyond the rounded silhouette get a neutral 128/128 map.
      // The earlier map clamped negative distance to zero, creating maximum
      // displacement in the square corners — the visible artefact in the UI.
      let nx = 0
      let ny = 0
      let amount = 0
      if (signedDistance <= 0) {
        if (outsideCorner > 0) {
          nx = (ox / outsideCorner) * Math.sign(px)
          ny = (oy / outsideCorner) * Math.sign(py)
        } else if (qx > qy) {
          nx = Math.sign(px)
        } else {
          ny = Math.sign(py)
        }
        const distanceToEdge = Math.max(0, -signedDistance)
        amount = Math.pow(Math.max(0, 1 - distanceToEdge / bezel), 2)
      }

      const index = (y * width + x) * 4
      data[index] = Math.round(128 - nx * amount * 127)
      data[index + 1] = Math.round(128 - ny * amount * 127)
      data[index + 2] = 128
      data[index + 3] = 255
    }
  }

  context.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

function filterFor(width: number, height: number, radius: number, strength: number): string {
  const level = Math.round(Math.max(0, Math.min(1, strength)) * 100)
  const id = `beeop-lens-${width}-${height}-${radius}`
  if (made.has(id)) {
    const existing = defs?.querySelector<SVGFEDisplacementMapElement>(`#${id} feDisplacementMap`)
    existing?.setAttribute('scale', String(Math.round(Math.max(0, Math.min(16, Math.min(width, height) * 0.18)) * (level / 100))))
    return id
  }

  if (!defs) {
    defs = document.createElementNS(NS, 'svg')
    defs.setAttribute('aria-hidden', 'true')
    defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'
    document.body.appendChild(defs)
  }

  const bezel = Math.max(5, Math.min(24, Math.min(width, height) * 0.28))
  const mapUrl = lensMap(width, height, radius, bezel)
  if (!mapUrl) return ''

  const filter = document.createElementNS(NS, 'filter')
  filter.setAttribute('id', id)
  filter.setAttribute('x', '0')
  filter.setAttribute('y', '0')
  filter.setAttribute('width', String(width))
  filter.setAttribute('height', String(height))
  filter.setAttribute('filterUnits', 'userSpaceOnUse')
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse')
  filter.setAttribute('color-interpolation-filters', 'sRGB')

  const map = document.createElementNS(NS, 'feImage')
  map.setAttribute('x', '0')
  map.setAttribute('y', '0')
  map.setAttribute('width', String(width))
  map.setAttribute('height', String(height))
  map.setAttribute('preserveAspectRatio', 'none')
  map.setAttribute('href', mapUrl)
  map.setAttributeNS(XLINK, 'xlink:href', mapUrl)
  map.setAttribute('result', 'beeopDisplacementMap')

  const displacement = document.createElementNS(NS, 'feDisplacementMap')
  displacement.setAttribute('in', 'SourceGraphic')
  displacement.setAttribute('in2', 'beeopDisplacementMap')
  displacement.setAttribute('scale', String(Math.round(Math.max(0, Math.min(16, Math.min(width, height) * 0.18)) * (level / 100))))
  displacement.setAttribute('xChannelSelector', 'R')
  displacement.setAttribute('yChannelSelector', 'G')

  filter.append(map, displacement)
  defs.appendChild(filter)
  made.add(id)
  return id
}

function clear(element: HTMLElement) {
  element.style.removeProperty('backdrop-filter')
  element.style.removeProperty('-webkit-backdrop-filter')
  element.style.removeProperty('clip-path')
  element.style.removeProperty('-webkit-clip-path')
  applied.delete(element)
}

function readSettings(root: HTMLElement) {
  const match = /^on-(\d+)-(\d+)-(\d+)$/.exec(root.dataset.boLiquid ?? '')
  if (!match) return null
  return {
    refraction: Math.max(0, Math.min(100, Number(match[1]))) / 100,
    reflection: Math.max(0, Math.min(100, Number(match[2]))) / 100,
    depth: Math.max(0, Math.min(100, Number(match[3]))) / 100,
  }
}

function paint() {
  const root = document.documentElement
  const settings = root.dataset.theme === 'beeop' ? readSettings(root) : null
  if (!settings || settings.refraction <= 0 || !document.body) {
    applied.forEach(clear)
    return
  }

  applied.forEach((element) => !element.isConnected && applied.delete(element))

  document.querySelectorAll<HTMLElement>(TARGETS).forEach((element) => {
    const width = element.offsetWidth
    const height = element.offsetHeight
    if (!width || !height) return

    const computed = getComputedStyle(element)
    const radius = Math.round(Math.min(
      Number.parseFloat(computed.borderTopLeftRadius) || 0,
      width / 2,
      height / 2,
    ))
    // A broad player sheet receives a gentler lens so text stays crisp; small
    // crystal controls and the album frame get the full edge refraction.
    const isPanel = element.classList.contains('bo-panel')
    const localRefraction = settings.refraction * (isPanel ? 0.34 : 1)
    const id = filterFor(width, height, radius, localRefraction)
    if (!id) return

    const tone = root.dataset.mode === 'dark'
      ? 'brightness(1.045) saturate(1.24)'
      : 'brightness(1.018) saturate(1.12)'
    const contrast = 1 + settings.refraction * 0.08 + settings.depth * 0.025
    const saturation = 1 + settings.reflection * 0.22
    const blur = isPanel ? 18 : 1
    const value = `url(#${id}) blur(${blur}px) ${tone} contrast(${contrast.toFixed(3)}) saturate(${saturation.toFixed(3)})`
    // Chromium can expose a backdrop-filter's rectangular offscreen surface
    // around rounded controls. Clip the filtered output to the actual radius.
    // This is the key guard against the square patches seen in the previous build.
    const hardClip = element.matches('.bo-player .bo-bubble, .bo-player .bo-play, .bo-home .bo-tile')
    const clip = hardClip ? `inset(0 round ${radius}px)` : ''

    if (element.style.getPropertyValue('backdrop-filter') === value && element.style.getPropertyValue('clip-path') === clip) return
    element.style.setProperty('backdrop-filter', value, 'important')
    element.style.setProperty('-webkit-backdrop-filter', value, 'important')
    if (clip) {
      element.style.setProperty('clip-path', clip, 'important')
      element.style.setProperty('-webkit-clip-path', clip, 'important')
    } else {
      element.style.removeProperty('clip-path')
      element.style.removeProperty('-webkit-clip-path')
    }
    applied.add(element)
  })
}

export function startLiquid() {
  if (started || typeof window === 'undefined' || !/Chrome\//.test(navigator.userAgent)) return
  started = true
  let queued = false

  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      paint()
    })
  }

  new MutationObserver(queue).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'data-theme', 'data-bo-liquid', 'data-mode'],
  })
  window.addEventListener('resize', queue)
  queue()
}
