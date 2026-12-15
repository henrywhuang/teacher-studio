import { prepareLook, prepareNext, retainNext } from './resources.js'
import { nextPartner } from './ahead.js'
import { words } from './diction/library.js'
import { cinema } from './cinema.js'
import { icon } from './icons.js'
import { tools, panel, format, tabs } from './panels.js'
import { viewport, installDrawer } from './camera.js'
import { dictionDeck, readingLink, speeds } from './diction/deck.js'
import { attachReading } from './diction/panel.js'
import './diction/panel.css'
import {
  defaults,
  decode,
  encode,
  sequences,
  enterClip,
  rates,
  ranges,
  rituals,
  value,
  oral,
  eyes,
  corners,
  wind,
  clamp,
} from './model.js'

const id = (name) => document.getElementById(name)
let canvas = id('view')
const aside = id('panel'),
  modal = id('dialog'),
  loading = id('loading')
const screen = id('screen')
const toolstrip = document.querySelector('.tools')
const media = matchMedia('(prefers-reduced-motion: reduce)')
const ui = { tab: 'motion', hand: 'LR', open: new Set(), pages: {}, playlist: false }
const list = Object.keys(sequences)
let state = decode(location.hash),
  stage,
  ready = false,
  waiting = false,
  failed = false
let entered = false
let pending = 0,
  spinner,
  noticeId,
  elapsed = 0,
  lastTime = 0,
  raf = 0
let scene = viewport(canvas, () => state)
const drawer = installDrawer()
const speaking = () => ui.tab === 'diction'
let refreshReading = null
const deck = (ui.deck = dictionDeck({
  notify: notice,
  onControls: () => {
    if (speaking()) player()
  },
  onWord: (previous, priorLanguage) => {
    const changed = previous !== deck.word.clip
    // Keep the selected mouth or profile close-up across teaching gestures.
    if (deck.word.lang === 'zh') {
      if (priorLanguage !== 'zh') frameReading()
      else if (changed && state.camera.focus === 'bust') frameReading(false, true)
    } else if (changed || priorLanguage === 'zh') {
      frameReading()
    }
    if (changed) syncActor()
    renderPanel()
    aside.scrollTop = 0
    player()
  },
}))
const actorTime = () => (speaking() && deck.word.clip ? deck.progress : state.progress)
function frameReading(immediate = false, showGesture = false) {
  const talking = deck.word.lang === 'zh' && !showGesture ? null : deck.word.clip
  scene.spin(false)
  const wide = talking === 'Point'
  scene.camera(
    {
      focus: talking ? 'bust' : 'head',
      yaw: wide ? -16 : talking === 'Encourage' ? -8 : 0,
      pitch: talking ? 3 : 0,
      zoom: wide ? 0.765 : talking === 'Wave' ? 0.88 : 1,
      x: wide ? 0.09 : 0,
      y: wide ? 0.046 : 0,
    },
    immediate,
  )
}
function startTab(hash) {
  const link = readingLink(hash)
  deck.restore(link)
  if (!link) return openTab('motion', false)
  if (!new URLSearchParams(hash.slice(1)).has('lens')) frameReading(true)
  state.playing = false
  ui.playlist = false
  deck.warm()
  openTab('diction', false)
}
function shareCode() {
  if (!speaking()) return encode(state)
  const base = new URLSearchParams(encode(state))
  base.set('lens', state.camera.focus)
  return deck.hash(base)
}
if (media.matches && !location.hash) {
  state.actor.wind.Wind = 0
  state.actor.autoBlink = false
}
function button(el, kind, label, title = label) {
  el.innerHTML = icon(kind)
  el.title = title
  el.setAttribute('aria-label', label)
}
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
function notice(text) {
  const e = id('feedback')
  e.textContent = text
  e.hidden = false
  clearTimeout(noticeId)
  noticeId = setTimeout(() => (e.hidden = true), 2300)
}
// Display the evaluated pose, including its inherited smile and eye aim.
// Reading the animation must never author overrides or modify a share link.
let lastControls = -Infinity
let readouts = []
function showControls(now) {
  if (ui.tab !== 'face' || !stage?.controls || now - lastControls < 80 || waiting) return
  lastControls = now
  const live = stage.controls
  for (const { key, slider, label } of readouts) {
    const v = live[key]
    if (!Number.isFinite(v) || state.actor.face[key] != null) continue
    const [, lo, hi] = ranges[key]
    const pct = Math.round(100 * clamp(v, lo, hi)) / 100
    if (+slider.value === pct) continue
    slider.value = pct
    slider.style.setProperty('--pct', ((pct - lo) * 100) / (hi - lo) + '%')
    label.textContent = format(pct, key)
  }
  refreshGaze()
}
function faceValue(key) {
  return state.actor.face[key] ?? stage?.controls?.[key] ?? value(state.actor, key)
}
function refreshGaze() {
  const knob = aside.querySelector('.gaze-knob')
  if (!knob) return
  const x = (1 + faceValue('GazeX')) * 50 + '%'
  const y = (1 - faceValue('GazeY')) * 50 + '%'
  if (knob.style.left !== x) knob.style.left = x
  if (knob.style.top !== y) knob.style.top = y
}
function renderPanel({ keep = true } = {}) {
  const tab = ui.tab
  const old = keep ? aside.scrollTop : ui.pages[tab] || 0
  // Keep keyboard focus usable when a picker transitions to a new state.
  const active = aside.contains(document.activeElement) ? document.activeElement : null
  const selector =
    active?.tagName === 'BUTTON' ? [...active.attributes].find((v) => v.name.startsWith('data-')) : null
  aside.setAttribute('aria-labelledby', 'tab-' + tab)
  aside.innerHTML = panel(state, ui)
  refreshReading = speaking() ? attachReading(aside, deck) : null
  refreshReading?.(null)
  updateTransport()
  readouts = []
  if (tab === 'face') {
    for (const slider of aside.querySelectorAll('[data-param]')) {
      readouts.push({
        key: slider.dataset.param,
        slider,
        label: slider.closest('label').querySelector('output'),
      })
    }
    lastControls = -Infinity
    showControls(performance.now())
    scene.show()
  }
  aside.scrollTop = old
  if (selector)
    aside
      .querySelector('[' + selector.name + '="' + CSS.escape(selector.value) + '"]')
      ?.focus({ preventScroll: true })
  if (ui.playlist) {
    const playAll = aside.querySelector('[data-action=playAll]')
    if (playAll) playAll.innerHTML = '停止連播 ' + icon('pause', 12)
  }
}
function openTab(tab, frame = true) {
  const wasSpeaking = speaking()
  ui.pages[ui.tab] = aside.scrollTop
  ui.tab = tab
  if (wasSpeaking !== speaking()) {
    if (speaking()) {
      state.playing = false
      ui.playlist = false
      deck.warm()
      if (frame) frameReading()
    } else deck.stop()
    speedMenu(false)
    player()
    if (stage) syncActor()
  }
  for (const btn of toolstrip.children) {
    btn.tabIndex = btn.dataset.tab === tab ? 0 : -1
    btn.setAttribute('aria-selected', String(btn.dataset.tab === tab))
  }
  if (frame) {
    const c = state.camera
    if (tab === 'face' && c.focus !== 'head') scene.refocus('head')
    else if (tab === 'clothes' && c.focus !== 'body') scene.refocus('body')
    // Keep a selected facial close-up in place while comparing haircuts.
    else if (tab === 'hair' && c.focus !== 'head')
      scene.reset('bust', Math.abs(c.yaw) < 40 ? 135 : c.yaw)
    else if (tab === 'motion' && ['hand.L', 'hand.R', 'feet'].includes(c.focus)) scene.reset('body')
    else if (tab === 'hands' && c.focus !== 'body' && !c.focus.startsWith('hand.')) scene.reset('body')
  }
  renderPanel({ keep: false })
}
toolstrip.innerHTML = tools(ui.tab)
toolstrip.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]')
  if (b) openTab(b.dataset.tab)
})
toolstrip.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
  e.preventDefault()
  e.stopPropagation()
  const names = Object.keys(tabs)
  const i =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? names.length - 1
        : (names.indexOf(ui.tab) + (e.key === 'ArrowRight' ? 1 : -1) + names.length) % names.length
  drawer.set(Math.max(1, drawer.mode))
  openTab(names[i])
  id('tab-' + names[i]).focus()
})
aside.addEventListener(
  'toggle',
  (e) => {
    const key = e.target.dataset.box
    if (!key) return
    if (e.target.open) {
      ui.open.add(key)
      e.target.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    } else ui.open.delete(key)
  },
  true,
)
function actorSnapshot() {
  const a = state.actor
  if (speaking()) {
    const face = { ...a.face }
    for (const key of [...oral, ...corners]) delete face[key]
    if (deck.word.clip) {
      const staged = {
        ...a,
        clip: deck.word.clip,
        pose: 'Rest',
        viseme: null,
        diction: true,
        face,
        hands: { L: 'rest', R: 'rest' },
      }
      delete staged.curlL
      delete staged.curlR
      return staged
    }
    const pose = !a.clip && a.pose === 'Portrait' ? 'Front' : a.pose
    return { ...a, pose, viseme: null, diction: true, face }
  }
  return {
    ...a,
    outfit: { ...a.outfit },
    hands: { ...a.hands },
    wind: { ...a.wind },
    face: { ...a.face },
  }
}
function stageError(error) {
  deck.stop()
  if (failed) return
  failed = true
  waiting = false
  ready = false
  cancelAnimationFrame(raf)
  clearTimeout(spinner)
  loading.hidden = false
  loading.classList.remove('leaving')
  id('buffer').hidden = true
  id('progress').hidden = true
  const label = String(error?.message || '')
  id('load-label').textContent = label.includes('WebGL')
    ? '請開啟硬體加速，並使用支援 WebGL 2 的瀏覽器。'
    : label.includes('解壓縮')
      ? '這個瀏覽器無法解壓縮角色資料，請更新瀏覽器後重試。'
      : '角色載入失敗，請檢查連線後重試。'
  id('retry').hidden = false
  console.error(error)
}
function updateSize() {
  if (!stage) return
  const r = canvas.getBoundingClientRect()
  if (r.width && r.height) stage.resize(r.width, r.height, Math.min(2, window.devicePixelRatio || 1))
}
const monitor = new ResizeObserver(() => {
  try {
    updateSize()
  } catch (error) {
    stageError(error)
  }
})
monitor.observe(canvas)
window.addEventListener('resize', updateSize)
let readyLabel = ''
function showProgress({ progress }) {
  if (failed) return
  if (ready) {
    if (waiting && Number.isFinite(progress)) {
      const label = progress >= 0.995 ? '正在套用動作' : readyLabel + ' · ' + Math.floor(100 * progress) + '%'
      id('buffer').querySelector('span').textContent = label
    }
    return
  }
  if (Number.isFinite(progress)) {
    id('progress').value = clamp(progress, 0, 1)
    id('load-label').textContent = progress >= 0.99 ? '正在準備燈光' : '正在載入角色'
  }
}
function updateTransport() {
  const busy = speaking() && (waiting || queued || !ready)
  id('stage').setAttribute('aria-busy', String(busy))
  id('play').disabled = busy
  const cue = aside.querySelector('[data-voice-play]')
  if (cue) cue.disabled = busy
}
async function sendActor() {
  if (!stage || failed) return
  const version = ++pending
  lookahead = null
  const shot = actorSnapshot()
  retainNext(shot)
  readyLabel = shot.clip && sequences[shot.clip] ? '準備' + sequences[shot.clip].title : '正在載入'
  id('buffer').querySelector('span').textContent = readyLabel
  waiting = true
  updateTransport()
  clearTimeout(spinner)
  if (ready)
    spinner = setTimeout(() => {
      id('buffer').hidden = false
    }, 280)
  try {
    await stage.setActor(shot)
    if (version !== pending || failed) return
    if (!ready) {
      updateSize()
      stage.setCamera(scene.tick(0, true))
      stage.render(actorTime(), elapsed, 0, speaking() ? deck.controls : null)
      ready = true
      id('progress').value = 1
      loading.classList.add('leaving')
      setTimeout(() => {
        if (ready) loading.hidden = true
      }, 240)
      setTimeout(() => id('tip').classList.add('dismiss'), 5500)
      lastTime = performance.now()
      raf = requestAnimationFrame(frame)
    }
  } catch (error) {
    if (version === pending) stageError(error)
  } finally {
    if (version === pending) {
      waiting = false
      updateTransport()
      clearTimeout(spinner)
      id('buffer').hidden = true
    }
  }
}
let queued = false
function syncActor() {
  if (queued) return
  queued = true
  updateTransport()
  requestAnimationFrame(() => {
    queued = false
    sendActor()
  })
}
const requested = new URLSearchParams(location.search)
let quality = requested.get('quality') === 'detail' ? 'detail' : 'auto'
let fallback = false
function syncQuality() {
  const button = id('quality')
  button.setAttribute('aria-pressed', String(quality === 'detail'))
  button.title =
    (quality === 'detail' ? '固定精細畫質' : '自動調整畫質') + ' · ' + (canvas.dataset.engine || '3D')
}
id('quality').onclick = () => {
  quality = quality === 'detail' ? 'auto' : 'detail'
  stage?.setQuality?.(quality)
  updateSize()
  syncQuality()
  notice(quality === 'detail' ? '精細畫質 · 優先保留材質與髮絲細節' : '自動畫質 · 依裝置負載調整')
}
syncQuality()

function bindContextEvents() {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    notice('3D 舞台暫停，等待圖形服務恢復')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    updateSize()
    notice('已恢復舞台')
  })
}
bindContextEvents()
function renewCanvas() {
  // A canvas cannot switch its context type after creation. Only replace
  // this element; the current playhead, outfit and pose live in the shell.
  const node = canvas.cloneNode(false)
  monitor.unobserve(canvas)
  canvas.replaceWith(node)
  canvas = node
  delete canvas.dataset.engine
  monitor.observe(node)
  bindContextEvents()
  scene = viewport(node, () => state)
  scene.show()
}

async function createGraphics(forceLegacy = false) {
  const options = {
    initialActor: actorSnapshot(),
    onProgress: showProgress,
    onError: stageError,
    onLost: restoreGraphics,
    quality,
  }
  if (!forceLegacy && requested.get('renderer') !== 'webgl2' && navigator.gpu) {
    try {
      const { createDirect } = await import('./direct.js')
      const active = await createDirect(canvas, options)
      syncQuality()
      return active
    } catch (error) {
      console.warn('WebGPU 初始化失敗，改用 WebGL 2。', error)
      renewCanvas()
    }
  }
  const { createStage } = await import('./stage.js')
  const active = await createStage(canvas, options)
  canvas.dataset.engine = 'WebGL2'
  syncQuality()
  return active
}
async function restoreGraphics(error) {
  if (fallback || failed) return
  fallback = true
  ready = false
  pending++
  cancelAnimationFrame(raf)
  console.warn('正在重新連接繪圖裝置。', error)
  try {
    stage?.dispose()
    stage = null
    renewCanvas()
    loading.hidden = false
    loading.classList.remove('leaving')
    stage = await createGraphics(true)
    await sendActor()
  } catch (e) {
    stageError(e)
  }
}
async function enter() {
  if (entered) return
  entered = true
  try {
    const graphics = createGraphics()
    prepareLook(actorSnapshot(), requested.get('renderer') !== 'webgl2' && !!navigator.gpu)
    stage = await graphics
    await sendActor()
  } catch (error) {
    stageError(error)
  }
}
id('retry').onclick = () => {
  const url = new URL(location.href)
  url.hash = shareCode()
  history.replaceState(null, '', url)
  location.reload()
}
window.addEventListener('pagehide', (e) => {
  retainNext(null)
  if (speaking()) deck.pause()
  if (!e.persisted) {
    cancelAnimationFrame(raf)
    stage?.dispose()
  }
})
const sequence = () => (speaking() ? deck.info : sequences[state.queued])
const playbackState = () => (speaking() ? deck : state)
function clock(t) {
  const n = Math.floor(t * 10 + 0.0001)
  return Math.floor(n / 600) + ':' + String(Math.floor(n / 10) % 60).padStart(2, '0') + '.' + (n % 10)
}
function progress() {
  const seq = sequence(),
    range = id('seek')
  const fraction = playbackState().progress
  const current = clock(seq.duration * fraction)
  range.max = seq.frames - 1
  range.value = Math.round((seq.frames - 1) * fraction)
  range.style.setProperty('--pct', fraction * 100 + '%')
  range.setAttribute('aria-valuetext', current)
  id('at').textContent = current
}
function player() {
  const view = playbackState()
  button(
    id('play'),
    view.playing ? 'pause' : 'play',
    view.playing ? '暫停' : '播放',
    (view.playing ? '暫停' : '播放') + '（空白鍵）',
  )
  id('repeat').setAttribute('aria-pressed', String(view.repeat))
  id('speed').textContent = view.speed + '×'
  id('seek').setAttribute('aria-label', speaking() ? '發音進度' : '動作進度')
  id('clip-name').textContent = sequence().title
  id('clip-name').classList.toggle(
    'queued',
    !speaking() &&
      !state.actor.clip &&
      !['Portrait', 'Front', 'Rest', 'Back'].includes(state.actor.pose) &&
      state.actor.pose !== state.queued,
  )
  id('silent').hidden = speaking() ? !deck.muted : state.queued !== 'Speech'
  id('length').textContent = clock(sequence().duration)
  progress()
}
function wardrobe(sport) {
  const o = state.actor.outfit
  Object.assign(
    o,
    sport ? { suit: 'yoga', watch: false } : { top: 'coat', pants: 'grey', suit: '', watch: true },
  )
}
function perform(clip, { run = true, t = 0, restyle = true, reframe = true, all = false } = {}) {
  const a = state.actor,
    info = sequences[clip]
  if (!info) return
  const change = enterClip(state, clip, restyle)
  const followSpeech =
    clip === 'Speech' && (a.viseme || [...oral, ...corners].some((k) => Object.hasOwn(a.face, k)))
  ui.playlist = all
  state.queued = clip
  state.progress = t
  state.playing = run
  if (change && reframe) scene.reset(info.focus, info.yaw, info.pitch)
  if (followSpeech) {
    clear([...oral, ...corners])
    a.viseme = null
  }
  if (change || followSpeech) syncActor()
  player()
  renderPanel()
}
function choosePose(name) {
  const a = state.actor
  state.playing = false
  state.progress = 0
  ui.playlist = false
  a.pose = name
  a.clip = null
  state.queued = Object.hasOwn(sequences, name) ? name : 'Speech'
  if (!state.keepOutfit) wardrobe(rituals.includes(name))
  scene.reset(
    name === 'Portrait' ? 'bust' : 'body',
    name === 'Back' ? 180 : name === 'Chair' ? -35 : name === 'Warrior3' ? -68 : 0,
  )
  syncActor()
  player()
  renderPanel()
}
function playback() {
  if (speaking()) {
    if (waiting || !ready) return notice('正在準備發音模型')
    return deck.toggle()
  }
  if (!state.actor.clip) {
    perform(state.queued, {
      restyle: ui.tab !== 'clothes' && state.queued !== state.actor.pose,
      reframe: ui.tab !== 'face',
    })
  } else {
    if (state.progress >= 1) state.progress = 0
    state.playing = !state.playing
    player()
  }
}
function step(dir) {
  if (speaking()) return deck.advance(dir)
  const i = list.indexOf(state.queued)
  perform(list[(i + dir + list.length) % list.length], { all: ui.playlist })
}
function seek(normalized) {
  if (speaking()) return deck.seek(normalized)
  const t = clamp(normalized, 0, 1)
  if (!state.actor.clip)
    perform(state.queued, { run: false, t, restyle: ui.tab !== 'clothes', reframe: ui.tab !== 'face' })
  else {
    state.progress = t
    state.playing = false
    player()
  }
}
let lookahead = null
function cueNext() {
  // Use a real playback gesture, not page load, a paused deep link or a
  // hover. Switching the outfit or entering a new take resets this key.
  const voice = speaking()
  const token = voice && deck.playing && deck.time > 0.1
    ? deck.id
    : !voice && ui.playlist && state.playing && state.progress > 0.035 ? state.queued : null
  if (token === null || token === lookahead || queued) return
  lookahead = token
  if (voice) {
    const clip = nextPartner(deck, words)
    if (clip) prepareNext({ ...actorSnapshot(), clip })
    return
  }
  const i = list.indexOf(token)
  if (i < 0 || (!state.repeat && i === list.length - 1)) return
  const copy = { actor: structuredClone(state.actor), keepOutfit: state.keepOutfit }
  enterClip(copy, list[(i + 1) % list.length])
  prepareNext(copy.actor)
}

function frame(now) {
  if (failed || !ready) return
  try {
    const dt = clamp((now - lastTime) * 0.001, 0, 0.18)
    lastTime = now
    if (speaking() && deck.playing && (document.hidden || modal.open || screen.open || waiting))
      deck.pause()
    if (!document.hidden && !modal.open && !screen.open && !waiting && !(speaking() && queued)) {
      if (state.actor.animate) elapsed += dt
      if (speaking()) {
        if (deck.tick(dt)) progress()
      } else if (state.playing) {
        state.progress += (dt * state.speed) / sequence().duration
        if (state.progress >= 1) {
          if (ui.playlist && (state.repeat || state.queued !== list.at(-1))) step(1)
          else if (state.repeat) state.progress %= 1
          else {
            state.playing = false
            state.progress = 1
            ui.playlist = false
            player()
            renderPanel()
          }
        }
        progress()
      }
      if (!waiting) {
        stage.setCamera(scene.tick(dt, media.matches))
        stage.render(actorTime(), elapsed, dt, speaking() ? deck.controls : null)
        refreshReading?.(stage)
        showControls(now)
        cueNext()
      }
    }
    raf = requestAnimationFrame(frame)
  } catch (error) {
    stageError(error)
  }
}
document.addEventListener('visibilitychange', () => {
  lastTime = performance.now()
  if (document.hidden) {
    retainNext(null)
    lookahead = null
  }
})
id('previous').onclick = () => step(-1)
id('next').onclick = () => step(1)
id('play').onclick = playback
id('repeat').onclick = () => {
  const view = playbackState()
  view.repeat = !view.repeat
  player()
}
id('seek').oninput = (e) => seek(+e.target.value / +e.target.max)
function speedMenu(open) {
  id('speed').setAttribute('aria-expanded', String(open))
  id('speeds').hidden = !open
  if (!open) return
  const current = playbackState().speed
  id('speeds').innerHTML = (speaking() ? speeds : rates)
    .map(
      (n) =>
        '<button data-speed="' +
        n +
        '" aria-pressed="' +
        (current === n) +
        '">' +
        n +
        '×' +
        (current === n ? icon('check', 16) : '') +
        '</button>',
    )
    .join('')
}
id('speed').onclick = () => speedMenu(id('speeds').hidden)
id('speeds').onclick = (e) => {
  const b = e.target.closest('[data-speed]')
  if (!b) return
  if (speaking()) deck.setSpeed(+b.dataset.speed)
  else state.speed = +b.dataset.speed
  player()
  speedMenu(false)
  id('speed').focus()
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.chooser')) speedMenu(false)
})
document.querySelector('.chooser').addEventListener('focusout', (e) => {
  if (!e.currentTarget.contains(e.relatedTarget)) speedMenu(false)
})
function clear(names) {
  for (const k of names) delete state.actor.face[k]
}
function updateParam(name, n) {
  const [, lo, hi] = Object.hasOwn(ranges, name) ? ranges[name] : []
  if (lo === undefined) return
  const v = clamp(n, lo, hi)
  const a = state.actor
  const isWind = Object.hasOwn(a.wind, name)
  ;(isWind ? a.wind : a.face)[name] = v
  const slider = aside.querySelector('[data-param="' + name + '"]')
  if (slider) {
    slider.value = v
    slider.style.setProperty('--pct', (100 * (v - lo)) / (hi - lo) + '%')
  }
  const out = aside.querySelector('[data-output="' + name + '"]')
  if (out) out.textContent = format(v, name)
  if (name === 'Heading') {
    const d = id('compass')
    if (d) {
      d.setAttribute('aria-valuenow', v)
      d.querySelector('.needle').style.transform = 'rotate(' + v + 'deg)'
    }
  }
  if (name === 'CrownLift')
    for (const el of aside.querySelectorAll('[data-crown]'))
      el.setAttribute('aria-pressed', +el.dataset.crown === v)
  if (name === 'FringeTaper')
    for (const el of aside.querySelectorAll('[data-fringe]'))
      el.setAttribute('aria-pressed', +el.dataset.fringe === v)
  if (name === 'Wind')
    for (const el of aside.querySelectorAll('[data-wind-level]'))
      el.setAttribute('aria-pressed', +el.dataset.windLevel === v)
  if ((name === 'GazeX' || name === 'GazeY') && id('gaze')) {
    refreshGaze()
  }
  syncActor()
}
function pointing(el, event) {
  const b = el.getBoundingClientRect()
  const x = (event.clientX - b.left) / b.width - 0.5
  const y = (event.clientY - b.top) / b.height - 0.5
  if (el.id === 'gaze') {
    updateParam('GazeX', Math.round(200 * x) / 100)
    updateParam('GazeY', Math.round(-200 * y) / 100)
  } else if (Math.hypot(x, y) > 0.024)
    updateParam('Heading', Math.round((180 / Math.PI) * Math.atan2(x, -y)))
}
aside.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('#gaze,#compass')
  if (!el) return
  el.setPointerCapture(e.pointerId)
  pointing(el, e)
})
aside.addEventListener('pointermove', (e) => {
  const el = e.target.closest('#gaze,#compass')
  if (el?.hasPointerCapture(e.pointerId)) pointing(el, e)
})
aside.addEventListener('keydown', (e) => {
  const box = e.target.closest('#gaze,#compass')
  if (!box || (!e.key.startsWith('Arrow') && e.key !== 'Enter')) return
  e.preventDefault()
  e.stopPropagation()
  const sign = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1
  if (e.key === 'Enter') {
    if (box.id === 'compass') updateParam('Heading', 0)
    else {
      updateParam('GazeX', 0)
      updateParam('GazeY', 0)
    }
  } else if (box.id === 'compass') updateParam('Heading', state.actor.wind.Heading + sign * 5)
  else {
    const axis = ['ArrowUp', 'ArrowDown'].includes(e.key) ? 'GazeY' : 'GazeX'
    updateParam(axis, Math.round(100 * faceValue(axis) + sign * 10) / 100)
  }
})
aside.addEventListener('input', (e) => {
  if (e.target.hasAttribute('data-grip')) {
    const percent = clamp(e.target.valueAsNumber, 0, 100)
    for (const side of ui.hand) {
      state.actor.hands[side] = 'fist'
      state.actor['curl' + side] = percent / 100
    }
    e.target.style.setProperty('--pct', percent + '%')
    aside.querySelector('[data-grip-label]').textContent = percent + '%'
    for (const tile of aside.querySelectorAll('[data-gesture]'))
      tile.setAttribute('aria-pressed', tile.dataset.gesture === 'fist')
    syncActor()
    return
  }
  const name = e.target.dataset.param
  if (name) updateParam(name, +e.target.value)
})
id('lens').onclick = (e) => {
  const name = e.target.closest('[data-focus]')?.dataset.focus
  if (name) scene.refocus(name)
}
function handCamera(focus) {
  const c = state.camera
  if (!focus.startsWith('hand.') || !c.focus.startsWith('hand.')) return scene.refocus(focus)
  if (c.focus === focus) return
  // Keep a side view on the near hand, at the current pitch and scale.
  scene.spin(false)
  scene.camera({ focus, yaw: -c.yaw, x: -c.x }, true)
}
aside.addEventListener('click', (e) => {
  const btn = e.target.closest('button')
  if (!btn) return
  const d = btn.dataset,
    a = state.actor,
    o = a.outfit
  if (d.action === 'voiceClass' || d.action === 'voiceMandarin') {
    const topic = { Wave: 'greeting', Explain: 'dombra', Point: 'folder', Encourage: 'bravo' }[a.clip] || 'bravo'
    const lang = d.action === 'voiceMandarin' ? 'zh' : 'kk'
    deck.restore({ id: lang + '-' + topic })
    return openTab('diction')
  }
  if (speaking()) {
    if (d.bank) return deck.chooseBank(d.bank)
    if (d.articulation) return deck.setStyle(d.articulation)
    if (d.part != null) return deck.holdWord(+d.part)
    if (d.language) return deck.language(d.language)
    if (d.word || d.pair) return deck.select(d.word || d.pair)
    if (d.speechView) {
      const view = d.speechView
      if (view === 'class') return frameReading(false, true)
      scene.spin(false)
      if (view === 'lips') {
        scene.camera({ focus: 'head', yaw: 0, pitch: 0, zoom: 2.65, x: 0, y: -0.28 })
      } else scene.reset('head', view === 'profile' ? -90 : view === 'quarter' ? -45 : 0)
      return
    }
    if (d.classroom) {
      const lang = deck.word.lang
      return deck.select(deck.word.clip ? (lang === 'kk' ? 'kk-un' : 'ru-luk') : lang + '-cheer')
    }
    if (d.voicePlay) return playback()
    if (d.mute) return deck.mute()
    if (d.half) return deck.setSpeed(deck.speed === 0.5 ? 1 : 0.5)
    if (d.sound != null) return deck.hold(+d.sound)
    if (d.list) {
      const library = aside.querySelector('.speech-library')
      library.focus({ preventScroll: true })
      return library.scrollIntoView({ block: 'start' })
    }
  }
  if (d.clip) return perform(d.clip)
  if (d.pose) return choosePose(d.pose)
  if (d.focus) {
    handCamera(d.focus)
    return
  }
  if (d.portraitView !== undefined) {
    scene.spin(false)
    scene.camera({ focus: 'head', yaw: +d.portraitView, pitch: +d.elevation, zoom: 1, x: 0, y: 0 })
    return
  }
  if (d.view !== undefined) {
    scene.reset('bust', +d.view)
    return
  }
  if (d.blink) {
    stage?.blink(d.blink)
    return
  }
  if (d.top || d.pants || d.suit || d.switch === 'watch') state.keepOutfit = true
  if (d.step) a.shortStep = d.step === 'short'
  else if (d.top) {
    o.suit = ''
    o.top = d.top
    if (!['body', 'bust'].includes(state.camera.focus)) scene.refocus('bust')
  } else if (d.pants) {
    o.suit = ''
    o.pants = d.pants
    scene.refocus('body')
  } else if (d.suit) {
    o.suit = d.suit
    o.watch = false
    scene.refocus('body')
  } else if (d.switch) {
    const group = d.switch === 'autoBlink' ? a : d.switch === 'keepOutfit' ? state : o
    group[d.switch] = !group[d.switch]
  } else if (d.viseme) {
    a.viseme = d.viseme
    clear([...oral, ...corners])
  } else if (d.handSide) {
    ui.hand = d.handSide
    if (state.camera.focus.startsWith('hand.'))
      handCamera(ui.hand === 'LR' ? 'body' : 'hand.' + ui.hand)
  } else if (d.gesture) {
    for (const side of ui.hand) {
      a.hands[side] = d.gesture
      delete a['curl' + side]
    }
    if (ui.hand !== 'LR' && state.camera.focus !== 'hand.' + ui.hand) handCamera('hand.' + ui.hand)
  } else if (d.crown !== undefined) return updateParam('CrownLift', +d.crown)
  else if (d.fringe !== undefined) return updateParam('FringeTaper', +d.fringe)
  else if (d.windLevel !== undefined) a.wind.Wind = +d.windLevel
  else if (d.action === 'stand') return choosePose('Rest')
  else if (d.action === 'playAll') {
    if (ui.playlist) {
      ui.playlist = false
      state.playing = false
      player()
      renderPanel()
      return
    }
    return perform(list[0], { all: true })
  } else if (d.action === 'dress') {
    state.keepOutfit = false
    wardrobe(rituals.includes(a.pose))
    scene.refocus('body')
  } else if (d.action === 'clearMouth') {
    clear([...oral, ...corners])
    a.viseme = null
  } else if (d.action === 'clearEyes') {
    a.face.GazeX = 0
    a.face.GazeY = 0
  } else if (d.action === 'followEyes') clear(eyes)
  else if (d.action === 'relax') {
    a.hands = { L: 'rest', R: 'rest' }
    delete a.curlL
    delete a.curlR
  } else if (d.action === 'resetWind') {
    a.wind = { ...wind, CrownLift: a.wind.CrownLift, FringeTaper: a.wind.FringeTaper }
  } else return
  syncActor()
  renderPanel()
})
function showDialog(name, body) {
  id('dialog-title').textContent = name
  id('dialog-content').innerHTML = body
  modal.showModal()
}
id('dismiss').onclick = () => modal.close()
modal.onclick = (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      modal.close()
  }
}
id('guide').onclick = () =>
  showDialog(
    '舞台操作',
    `<dl>
<div><dt>旋轉與縮放</dt><dd>拖曳角色旋轉視角，用滑輪或雙指縮放。雙擊畫面回正。</dd></div>
<div><dt>平移鏡頭</dt><dd>按住 Shift 拖曳、使用滑鼠右鍵拖曳，或用雙指一起移動。</dd></div>
<div><dt>動作與姿勢</dt><dd>片段點一次就會播放。瑜伽姿勢可以自由轉動欣賞，播放列會標示下一段可播的動作。</dd></div>
<div><dt>自由換裝</dt><dd>替換上衣、長褲與配件後，換動作也會保留穿搭。在「穿搭」關閉保留，即可依動作自動換裝。</dd></div>
<div><dt>三語發音</dt><dd>選擇「發音」，切換哈薩克語、中文或俄語。中文可點選拼音或漢字，哈薩克語可切換「課堂女聲」與「詞句練習」。點音段可定格。深綠色圓點標示舌尖，紅色圓點標示舌面。</dd></div>
<div><dt>表情與口型</dt><dd>在「表情」拖動視線或手動調整嘴型。「動作」中的原始發音練習為無聲，選「跟隨動作」即可恢復片段的表情。</dd></div>
<div><dt>畫質</dt><dd>「精細」固定較高解析度。關閉時，畫面在停止操作後會恢復細節。目前使用 ${canvas.dataset.engine || '硬體加速'}。</dd></div>
<div><dt>快捷鍵</dt><dd>空白鍵播放或暫停。點選舞台後用方向鍵轉動，按 0 回正。Esc 離開專注模式。</dd></div>
</dl>`,
  )
id('share').onclick = () => {
  if (speaking()) {
    deck.pause()
    return share(
      shareCode(),
      '分享這個發音',
      '連結會保留例詞、時間點、語速與鏡頭。按下播放才會發出聲音。',
    )
  }
  share(encode(state), '分享這個演出', '連結會保留動作進度、穿搭、表情和鏡頭，對方可繼續編排。')
}
function share(hash, title, text) {
  const url = new URL(location.href)
  url.hash = hash
  showDialog(
    title,
    `<p>${text}</p>
 <input id="address" readonly aria-label="舞台連結"><button id="copy" class="dialog-primary">${icon('copy', 17)}複製連結</button>`,
  )
  const field = id('address')
  field.value = url.href
  field.onclick = () => field.select()
  id('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(field.value)
      modal.close()
      if (screen.open) {
        const b = id('film-share')
        b.innerHTML = icon('check')
        setTimeout(() => {
          b.innerHTML = icon('share')
        }, 1800)
      } else notice('舞台連結已複製')
    } catch {
      field.focus()
      field.select()
      id('copy').textContent = '已選取連結，請手動複製'
    }
  }
}
function focusMode(active) {
  speedMenu(false)
  document.body.classList.toggle('focus', active)
  const btn = id('expand')
  btn.setAttribute('aria-pressed', active)
  button(btn, active ? 'exitFull' : 'full', active ? '離開專注模式' : '專注模式')
}
id('expand').onclick = () => focusMode(!document.body.classList.contains('focus'))
function restore(next) {
  state = next
  ui.hand = 'LR'
  ui.pages = {}
  ui.playlist = false
  ui.open.clear()
  elapsed = 0
  drawer.set(1)
  scene.show()
  syncActor()
  startTab(location.hash)
  aside.scrollTop = 0
  player()
}
id('undo').onclick = () => {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  restore(defaults())
}
const theater = cinema({
  actor: () => state.actor,
  share,
  showDialog,
  perform(item, t, run) {
    // Only the explicit hand-off adopts the film's wardrobe and camera.
    // Dismissing the player leaves the visitor's live setup untouched.
    state.actor = defaults().actor
    if (media.matches) {
      state.actor.autoBlink = false
      state.actor.wind.Wind = 0
    }
    state.keepOutfit = false
    state.actor.shortStep = item.group === 'WarriorShort'
    state.speed = 1
    ui.hand = 'LR'
    openTab('motion', false)
    perform(item.clip, { t, run })
    scene.camera({ yaw: item.yaw ?? state.camera.yaw, pitch: item.pitch }, true)
  },
})
window.addEventListener('hashchange', () => {
  if (modal.open) modal.close()
  if (!theater.route()) restore(decode(location.hash))
})
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || modal.open || screen.open) return
  if (e.key === 'Escape') {
    if (!id('speeds').hidden) {
      speedMenu(false)
      id('speed').focus()
      return
    }
    focusMode(false)
    return
  }
  if (e.target.matches('input,textarea,select')) return
  if (e.key === ' ' && !e.target.matches('button,summary')) {
    e.preventDefault()
    playback()
  }
  if (e.key === '0') scene.reset()
  if (e.key === '=' || e.key === '+') scene.zoom(state.camera.zoom * 1.2)
  if (e.key === '-') scene.zoom(state.camera.zoom / 1.2)
})
screen.addEventListener('close', enter)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && speaking() && deck.playing) deck.pause()
})
player()
startTab(location.hash)
if (new URLSearchParams(location.hash.slice(1)).has('film')) {
  theater.ready.then(() => {
    if (!screen.open) enter()
  })
} else enter()
