import { catalog, groupFilms, pickView, selectLink } from './catalog.js'
import { icon } from './icons.js'

const id = (name) => document.getElementById(name)
const element = (tag, text) => {
  const n = document.createElement(tag)
  n.textContent = text
  return n
}

export function cinema({ actor, share, perform, showDialog }) {
  const screen = id('screen')
  const video = id('film')
  const warning = screen.querySelector('.film-error')
  const loading = screen.querySelector('.film-wait')
  let waiting, recovery, activeURL, retrying = false, resume
  function buffered() {
    clearTimeout(waiting)
    loading.hidden = true
  }
  // WebKit can stay at HAVE_CURRENT_DATA when paused after a seek.
  // The current frame is ready even if playback has no future frames yet.
  function enoughData() {
    const pausedFrame = video.paused && !video.seeking
    return video.readyState >= (pausedFrame ? video.HAVE_CURRENT_DATA : video.HAVE_FUTURE_DATA)
  }
  function buffering() {
    buffered()
    waiting = setTimeout(() => {
      if (screen.open && current && warning.hidden && !enoughData()) loading.hidden = false
    }, 300)
  }
  video.onwaiting = buffering
  video.oncanplay = video.onplaying = buffered
  video.onloadeddata = video.onseeked = video.onpause = video.onplay = video.ontimeupdate = () => {
    if (enoughData()) buffered()
    if (!intent && !video.error && !video.seeking && matches() && Number.isFinite(video.duration))
      resume = { progress: position(), run: !video.paused }
  }
  const base = new URL('films/', document.baseURI)
  const mediaPath = (name) => {
    const address = new URL(name, base)
    if (typeof __FILMS_REVISION__ !== 'undefined') address.searchParams.set('v', __FILMS_REVISION__)
    return address
  }
  let current,
    intent,
    films = [],
    groups = new Map(),
    continuous = true
  const srcOf = (item) => mediaPath(item.src).href
  const belongs = () => current && video.currentSrc === activeURL
  const position = () =>
    video.duration && belongs() ? video.currentTime / video.duration : (intent?.progress ?? 0)
  const matches = () => screen.open && belongs()
  const hasMotion = () => !!current?.clip

  async function load(name, kind) {
    try {
      const response = await fetch(new URL(name, base), { cache: 'no-cache' })
      if (!response.ok) return []
      return catalog(await response.json(), kind)
    } catch {
      // The 3D experience works independently of optional media catalogs.
      return []
    }
  }
  function showOptions(row, items, selected, label, choose) {
    const retained = row.contains(document.activeElement)
    row.hidden = items.length < 2
    row.replaceChildren(
      ...items.map((item) => {
        const button = element('button', label(item))
        button.setAttribute('aria-pressed', String(item === selected))
        button.onclick = () => {
          if (item !== selected) choose(item)
        }
        return button
      }),
    )
    const active = row.querySelector('button[aria-pressed="true"]')
    if (retained) active?.focus({ preventScroll: true })
    active?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function title() {
    const options = groups.get(current.group)
    const all = [...groups.values()]
    id('film-title').textContent = current.title
    video.setAttribute('aria-label', current.caption + '，' + current.label)
    id('film-act').hidden = !hasMotion()
    id('film-next').hidden = all.length < 2
    showOptions(
      id('cuts'),
      all,
      options,
      (g) => g[0].caption,
      (g) => play(pickView(g, current.angle)),
    )
    showOptions(
      id('angles'),
      options,
      current,
      (item) => item.label,
      (item) => play(item, position(), !video.paused || !!intent?.run),
    )
  }
  function start() {
    video.play().catch(() => {
      // Browsers can decline autoplay. The native controls remain available.
    })
  }
  function play(item, progress = 0, run = true, retry = false) {
    if (!item) return
    clearTimeout(recovery)
    if (!screen.open) screen.showModal()
    current = item
    retrying = retry
    resume = intent = { progress, run }
    warning.hidden = true
    buffering()
    video.controls = true
    title()
    const address = mediaPath(item.src)
    if (retry) address.searchParams.set('retry', '1')
    video.src = activeURL = address.href
    video.preload = 'auto'
    video.load()
    if (run) start()
  }
  function open() {
    const a = actor()
    const key = a.pose === 'Warrior' && a.shortStep ? 'WarriorShort' : a.clip || a.pose
    play(pickView(groups.get(key)) || pickView(groups.get('Speech')) || pickView([...groups.values()][0]))
  }
  function route() {
    const match = selectLink(films, location.hash)
    if (match) play(match.item, match.progress)
    else if (screen.open) screen.close()
    return !!match
  }
  video.onloadedmetadata = () => {
    if (!matches() || !intent) return
    const { progress, run } = intent
    intent = null
    if (Number.isFinite(video.duration) && progress > 0) video.currentTime = video.duration * progress
    if (run && video.paused) start()
  }
  video.onended = () => {
    if (!matches() || !continuous || groups.size < 2) return
    const list = [...groups.keys()]
    const next = list[list.indexOf(current.group) + 1]
    if (next) play(pickView(groups.get(next), current.angle))
  }
  video.onerror = () => {
    if (!screen.open || !current || !video.error) return
    // WebKit may report a failed initial range request as unsupported media.
    // Retry once and retain the chosen angle, time and paused/playing state.
    if (!retrying && [2, 4].includes(video.error.code)) {
      retrying = true
      buffering()
      const item = current
      recovery = setTimeout(() => {
        if (screen.open && current === item) play(item, resume.progress, resume.run, true)
      }, 400)
      return
    }
    intent = null
    buffered()
    warning.hidden = false
    video.controls = false
  }
  id('film-retry').onclick = () => play(current, resume.progress, resume.run)
  id('film-close').onclick = () => screen.close()
  screen.onclose = () => {
    if (screen.open) return
    buffered()
    clearTimeout(recovery)
    video.pause()
    video.removeAttribute('src')
    video.preload = 'none'
    video.load()
    current = null
    activeURL = null
    intent = null
    if (selectLink(films, location.hash))
      history.replaceState(null, '', location.pathname + location.search)
  }
  id('film-next').onclick = () => {
    continuous = !continuous
    id('film-next').setAttribute('aria-pressed', String(continuous))
  }
  id('film-act').onclick = () => {
    if (!hasMotion()) return
    const t = position()
    const resume = video.ended || !video.paused
    const chosen = current
    screen.close()
    perform(chosen, t >= 0.999 ? 0 : t, resume)
  }
  id('film-share').onclick = () => {
    if (!current) return
    const fraction = position()
    video.pause()
    const params = new URLSearchParams({ film: current.id })
    if (fraction > 0 && fraction < 0.999) params.set('at', String(+fraction.toFixed(4)))
    share(params.toString(), '分享短片', '開啟連結，即可從目前的視角和時間點觀看。')
  }
  id('watch-now').onclick = id('cinema').onclick = open
  const ready = load('index.json', 'film').then((list) => {
    if (!list.length) return
    films = list
    groups = groupFilms(list)
    id('watch-now').hidden = id('cinema').hidden = false
    if (location.hash) route()
  })
  load('models.json', 'model').then((items) => {
    if (!items.length) return
    const button = id('models')
    button.hidden = false
    button.onclick = () => {
      showDialog('下載模型', '<p>每個 GLB 都包含一段動畫、骨架與材質。</p><div id="downloads"></div>')
      for (const item of items) {
        const parts = item.title.match(/^(.+?)\s+([\d.]+\s*[KMG]B)$/iu)
        const link = element('a', '')
        link.href = srcOf(item)
        link.download = item.src.split('/').at(-1)
        link.append(element('span', parts?.[1] ?? item.title))
        link.append(element('small', parts ? parts[2] : 'GLB'))
        link.insertAdjacentHTML('beforeend', icon('download', 18))
        id('downloads').append(link)
      }
    }
  })
  return { route, ready }
}
