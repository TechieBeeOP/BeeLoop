// Liquid Glass for the BeeOP theme: real edge refraction (no frosted blur).
// Uses an SVG displacement map as backdrop-filter. Works in Chromium / Android WebView;
// other browsers keep the CSS glass from beeop-glass.css.
const TARGETS =
  ".bo-player .bo-bubble, .bo-player .bo-play, .bo-home .bo-tile, .bm-mini-player.glass, nav[aria-label='Main']"
const NS = 'http://www.w3.org/2000/svg'
const made = new Set<string>()
const applied = new Set<HTMLElement>()
let defs: SVGSVGElement | null = null

// Red/green channels say how far each pixel bends: strong at the rim, zero in the middle.
function lensMap(w: number, h: number, r: number, bezel: number): string {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2
      const py = y + 0.5 - h / 2
      const qx = Math.abs(px) - (w / 2 - r)
      const qy = Math.abs(py) - (h / 2 - r)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const len = Math.hypot(ox, oy)
      const inside = r - len - Math.min(Math.max(qx, qy), 0)
      let nx = 0
      let ny = 0
      if (len > 0) {
        nx = (ox / len) * Math.sign(px)
        ny = (oy / len) * Math.sign(py)
      } else if (qx > qy) nx = Math.sign(px)
      else ny = Math.sign(py)
      const t = Math.pow(Math.max(0, 1 - Math.max(0, inside) / bezel), 2)
      const i = (y * w + x) * 4
      img.data[i] = 128 - nx * t * 127
      img.data[i + 1] = 128 - ny * t * 127
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

function filterFor(w: number, h: number, r: number): string {
  const id = `bo-lq-${w}-${h}-${r}`
  if (made.has(id)) return id
  if (!defs) {
    defs = document.createElementNS(NS, 'svg')
    defs.setAttribute('aria-hidden', 'true')
    defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'
    document.body.appendChild(defs)
  }
  const bezel = Math.max(6, Math.min(26, Math.min(w, h) * 0.3))
  const f = document.createElementNS(NS, 'filter')
  const box = { x: '0', y: '0', width: String(w), height: String(h) }
  Object.entries({ ...box, id, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }).forEach(
    ([k, v]) => f.setAttribute(k, v),
  )
  const map = document.createElementNS(NS, 'feImage')
  Object.entries({ ...box, result: 'map', preserveAspectRatio: 'none', href: lensMap(w, h, r, bezel) }).forEach(
    ([k, v]) => map.setAttribute(k, v),
  )
  const bend = document.createElementNS(NS, 'feDisplacementMap')
  Object.entries({
    in: 'SourceGraphic',
    in2: 'map',
    scale: String(Math.round(bezel * 1.8)),
    xChannelSelector: 'R',
    yChannelSelector: 'G',
  }).forEach(([k, v]) => bend.setAttribute(k, v))
  f.append(map, bend)
  defs.appendChild(f)
  made.add(id)
  return id
}

function clear(el: HTMLElement) {
  el.style.removeProperty('backdrop-filter')
  el.style.removeProperty('-webkit-backdrop-filter')
  applied.delete(el)
}

function paint() {
  const root = document.documentElement
  if (root.dataset.theme !== 'beeop' || root.dataset.glass === 'off') {
    applied.forEach(clear)
    return
  }
  applied.forEach((el) => !el.isConnected && applied.delete(el))
  document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (!w || !h) return
    const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2))
    // light mode: no extra saturation, or dark covers turn the glass into solid discs
    const tone = root.dataset.mode === 'dark' ? 'saturate(170%) brightness(1.04)' : 'saturate(108%) brightness(1.03)'
    const sliders = 'blur(var(--bm-blur, 0px)) contrast(calc(100% + var(--bm-refraction, 0) * 8%))'
    const value = `url(#${filterFor(w, h, r)}) ${tone} ${sliders}`
    if (el.style.getPropertyValue('backdrop-filter') === value) return
    el.style.setProperty('backdrop-filter', value, 'important')
    el.style.setProperty('-webkit-backdrop-filter', value, 'important')
    applied.add(el)
  })
}

let started = false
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
    attributeFilter: ['class', 'data-theme', 'data-glass', 'data-mode'],
  })
  window.addEventListener('resize', queue)
  queue()
}
