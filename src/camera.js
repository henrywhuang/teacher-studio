import { clamp, limits } from './model.js'

export const roundYaw = (value) => ((((value + 180) % 360) + 360) % 360) - 180
const point = (e) => ({ x: e.clientX, y: e.clientY })
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const midpoint = (a, b) => ({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 })
const get = (id) => document.getElementById(id)
export function viewport(canvas, session) {
  const points = new Map()
  const current = () => session().camera
  const hideTip = () => get('tip').classList.add('dismiss')
  const within = (key, v) => clamp(v, ...limits[key])
  let display = { ...current() },
    prevTap,
    press = null,
    manipulated = false
  const show = () => {
    const c = current()
    get('normal').textContent = Math.round(100 * c.zoom) + '%'
    get('less').disabled = c.zoom <= limits.zoom[0] + 0.001
    get('more').disabled = c.zoom >= limits.zoom[1] - 0.001
    get('stage').classList.toggle('full-body', c.focus === 'body')
    get('stage').dataset.lens = c.focus
    for (const button of document.querySelectorAll('[data-view]')) {
      const active = Math.abs(roundYaw(c.yaw - Number(button.dataset.view))) < 0.05
      button.setAttribute('aria-pressed', String(active))
    }
    for (const button of document.querySelectorAll('[data-portrait-view]')) {
      const active = !session().spin && c.focus === 'head' &&
        Math.abs(roundYaw(c.yaw - Number(button.dataset.portraitView))) < 0.05 &&
        Math.abs(c.pitch - Number(button.dataset.elevation)) < 0.05
      button.setAttribute('aria-pressed', String(active))
    }
    for (const el of document.querySelectorAll('[data-focus]'))
      el.setAttribute('aria-pressed', String(el.dataset.focus === c.focus))
    get('spin').setAttribute('aria-pressed', String(session().spin))
  }
  const camera = (q, instant = false) => {
    Object.assign(current(), q)
    if (instant) display = { ...current() }
    hideTip()
    show()
  }
  function spin(value) {
    session().spin = value
    if (value) hideTip()
    show()
  }
  function reset(focus = current().focus, yaw = 0, pitch = 0) {
    spin(false)
    camera({ focus, yaw, pitch, zoom: 1, x: 0, y: 0 })
  }
  // A new crop of the current camera keeps both axes, including top
  // and underside views. Only choosing a different pose resets the orbit.
  function refocus(focus) {
    spin(false)
    camera({ focus, zoom: 1, x: 0, y: 0 })
  }
  function zoom(value, frame) {
    const c = current(),
      z = within('zoom', value),
      ratio = z / c.zoom
    if (frame) {
      const b = canvas.getBoundingClientRect()
      const x = (frame.x - b.left) / b.width - 0.5,
        y = (frame.y - b.top) / b.height - 0.5
      camera({ zoom: z, x: within('x', x - (x - c.x) * ratio), y: within('y', y - (y - c.y) * ratio) })
    } else camera({ zoom: z })
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : 1
      zoom(current().zoom * Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.007 : 0.0014)), point(e))
    },
    { passive: false },
  )
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 2) return
    canvas.setPointerCapture(e.pointerId)
    if (!points.size) {
      manipulated = false
      press = point(e)
    }
    points.set(e.pointerId, point(e))
    if (points.size > 1) manipulated = true
    spin(false)
    hideTip()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!points.has(e.pointerId)) return
    const here = point(e),
      old = points.get(e.pointerId)
    if (distance(here, press) > 4) manipulated = true
    const rect = canvas.getBoundingClientRect()
    const c = current()
    if (points.size === 1) {
      const dx = (here.x - old.x) / rect.width,
        dy = (here.y - old.y) / rect.height
      if (e.buttons & 6 || e.shiftKey) {
        camera({ x: within('x', c.x + dx), y: within('y', c.y + dy) }, true)
      } else {
        const factor = clamp(1 / Math.sqrt(c.zoom), 0.55, 1)
        camera(
          { yaw: roundYaw(c.yaw - 230 * dx * factor), pitch: within('pitch', c.pitch + dy * 145 * factor) },
          true,
        )
      }
    } else if (points.size === 2) {
      const other = [...points.values()].find((p) => p !== old)
      const m = midpoint(old, other),
        n = midpoint(here, other)
      const before = distance(old, other),
        after = distance(here, other)
      if (before > 3 && after > 3) {
        const z = within('zoom', (c.zoom * after) / before)
        const ratio = z / c.zoom
        const x = (m.x - rect.left) / rect.width - 0.5,
          y = (m.y - rect.top) / rect.height - 0.5
        camera(
          {
            zoom: z,
            x: within('x', x + (n.x - m.x) / rect.width - (x - c.x) * ratio),
            y: within('y', y + (n.y - m.y) / rect.height - (y - c.y) * ratio),
          },
          true,
        )
      }
    }
    points.set(e.pointerId, here)
  })
  const leave = (e) => {
    if (!points.has(e.pointerId)) return
    points.delete(e.pointerId)
    if (!manipulated && e.type === 'pointerup' && e.button === 0) {
      const now = performance.now()
      if (prevTap && now - prevTap.time < 365 && distance(prevTap, point(e)) < 18) {
        reset()
        prevTap = null
      } else prevTap = { ...point(e), time: now }
    } else prevTap = null
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, leave)
  canvas.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    const c = current()
    if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      e.stopPropagation()
      spin(false)
      const d = e.shiftKey ? 15 : 5
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        camera({ yaw: roundYaw(c.yaw + (e.key === 'ArrowLeft' ? d : -d)) })
      } else camera({ pitch: within('pitch', c.pitch + (e.key === 'ArrowUp' ? d : -d)) })
    }
  })
  get('spin').onclick = () => spin(!session().spin)
  get('home').onclick = () => reset()
  get('normal').onclick = () => camera({ zoom: 1, x: 0, y: 0 })
  get('less').onclick = () => zoom(current().zoom / 1.2)
  get('more').onclick = () => zoom(current().zoom * 1.2)
  function tick(dt, snap = false) {
    const c = current()
    if (session().spin) c.yaw = roundYaw(c.yaw + 18 * dt)
    if (snap || (display.focus !== c.focus && current().zoom === 1 && Math.abs(display.zoom - 1) > 0.2)) {
      display = { ...c }
    } else {
      const blend = 1 - Math.exp(-dt * 21)
      for (const key of ['x', 'y', 'pitch', 'yaw', 'zoom']) {
        const d = key === 'yaw' ? roundYaw(c[key] - display[key]) : c[key] - display[key]
        display[key] = Math.abs(d) < 0.0005 ? c[key] : display[key] + d * blend
      }
      display.focus = c.focus
    }
    return display
  }
  show()
  return { camera, zoom, spin, reset, refocus, show, tick }
}

export function installDrawer() {
  const button = get('resize'),
    sheet = get('inspector')
  const mobile = matchMedia('(max-width:820px) and (min-height:591px), (max-width:640px)')
  let mode = 1,
    start = 0,
    last = 0,
    ignore = false
  function set(value) {
    mode = mobile.matches ? clamp(value, 0, 2) : 1
    document.body.classList.toggle('collapsed', mode === 0)
    document.body.classList.toggle('enlarged', mode === 2)
    button.setAttribute('aria-expanded', String(mode > 0))
    get('panel').inert = mode === 0
  }
  button.addEventListener('pointerdown', (e) => {
    button.setPointerCapture(e.pointerId)
    start = last = e.clientY
    ignore = false
  })
  button.addEventListener('pointermove', (e) => {
    if (button.hasPointerCapture(e.pointerId)) last = e.clientY
  })
  button.addEventListener('pointerup', () => {
    if (Math.abs(last - start) > 22) {
      set(mode + (last < start ? 1 : -1))
      ignore = true
    }
  })
  button.onclick = (e) => {
    if (!ignore || e.detail === 0) set(mode ? 0 : 1)
    ignore = false
  }
  mobile.addEventListener('change', () => set(1))
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-tab]') && mode === 0) set(1)
  })
  return {
    set,
    get mode() {
      return mode
    },
  }
}
