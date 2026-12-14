import lesson from './lessons.js'

const { clips, fps, frames, revision } = lesson
const byId = (name) => document.getElementById(name)
const film = byId('film')
const links = []
const pad = (value) => String(value).padStart(2, '0')
const current = (el, value) => el.setAttribute('aria-current', String(value))
const limit = (v, a, b) => Math.min(b, Math.max(a, v))
const indexOf = (time) => Math.max(0, clips.findLastIndex((c) => c.at <= time + 0.0001))
const nextTime = (i) => clips[i + 1]?.at ?? frames / fps
let selected = -1, active = -2, repeat = false, focus = null, endedByLoop = false
let inspection = null, still = 0, presented = -1, savePosition = 0
const frameAt = (seconds) => Math.floor(seconds * fps + .0001)
const selectedTime = () => focus ?? inspection?.at ?? film.currentTime

function make(tag, text) {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  return element
}

function jumpTo3D(time) {
  const clip = clips[selected]
  if (!clip) return
  const query = new URLSearchParams({ lens: 'head', say: clip.id })
  const at = time - clip.at
  // Outside speech, use the authored focus. Inside it, seek on the sound clock.
  if (at > 0 && at < clip.duration) query.set('soundAt', Number(at.toFixed(5)))
  if (film.playbackRate === 0.5) query.set('tempo', '0.5')
  byId('live').href = '../?quality=detail#' + query
  if (inspection) {
    // Keep an inspected sound shareable without modifying browser history
    // on every animation frame or on every tap in a burst of frame steps.
    query.delete('lens')
    const selection = inspection
    clearTimeout(savePosition)
    savePosition = setTimeout(() => {
      if (selection === inspection && film.paused && location.hash !== '#' + query)
        history.replaceState(null, '', '#' + query)
    }, 300)
  }
}

function swapLine(i) {
  if (selected >= 0 && location.hash !== '#' + clips[i].id)
    history.replaceState(null, '', '#' + clips[i].id)
  selected = i
  active = -2
  const clip = clips[i]
  for (const [k, el] of links.entries()) current(el, i === k)
  byId('count').textContent = pad(i + 1) + ' / ' + pad(clips.length)
  byId('words').replaceChildren(...clip.parts.map(([han, pinyin], j) => {
    const b = make('button')
    const caption = make('small', pinyin)
    caption.lang = 'zh-Latn'
    b.append(caption, document.createTextNode(han))
    b.setAttribute('aria-label', han + ' ' + pinyin)
    b.onclick = () => freeze(clip.stops[j].vowel)
    return b
  }))
}

function sync(seconds) {
  const i = indexOf(seconds)
  if (i !== selected) swapLine(i)
  const local = seconds - clips[i].at
  const part = clips[i].parts.findIndex(([, , start, end]) => local >= start && local < end)
  if (active !== part) {
    active = part
    Array.from(byId('words').children, (el, k) => current(el, k === part))
  }
  updateFrames(local)
  jumpTo3D(seconds)
}

// A syllable can be shorter than the video player's progress-bar precision.
// Seek just inside the decoded frame. The 3D link keeps the same audio time.
function freeze(frame) {
  const last = Math.round(clips[selected].duration * fps) - 1
  seek(selected, (limit(frame, 0, last) + .06) / fps, false)
}
function updateFrames(time) {
  byId('frameTools').hidden = !inspection
  if (!inspection) return
  const clip = clips[selected]
  const stop = clip.stops[active]
  still = frameAt(time)
  byId('frameBack').disabled = still <= 0
  byId('frameAhead').disabled = still >= Math.round(clip.duration * fps) - 1
  byId('initial').textContent = stop?.contact ? '合唇' : '起音'
  byId('initial').disabled = byId('vowel').disabled = !stop
  toggle('initial', still === stop?.start)
  toggle('vowel', still === stop?.vowel)
}

// After a fast chapter change and pause, WebKit may finish a seek without
// presenting the new frame. Check the compositor timestamp and retry once
// inside that same frame. A new selection or playback cancels the retry.
function checkPresentation() {
  const request = inspection
  if (!request || request.checked || !film.requestVideoFrameCallback) return
  request.checked = true
  setTimeout(() => {
    if (request !== inspection || !film.paused || film.seeking || film.error) return
    const frame = frameAt(request.at)
    if (presented === frame) return
    const nudge = request.at * fps - frame < .5 ? .0015 : -.0015
    film.currentTime = request.at + nudge
  }, 60)
}

function controls() {
  if (inspection && location.hash.includes('soundAt=')) {
    history.replaceState(null, '', '#' + clips[selected].id)
  }
  inspection = null
  byId('frameTools').hidden = true
  byId('start').hidden = true
  film.controls = true
}
function play() {
  controls()
  film.play().catch((e) => {
    if (e.name !== 'AbortError' && !film.error) {
      film.controls = false
      byId('start').hidden = false
    }
  })
}

function seek(i, offset, run) {
  const clip = clips[i]
  const at = clip.at + limit(offset, 0, clip.duration - 1 / fps)
  if (!run) {
    film.pause()
    inspection = { at }
    film.controls = false
    byId('start').hidden = false
  }
  if (film.readyState < 1) focus = at
  else film.currentTime = at
  sync(at)
  if (run) play()
}

function replayCheck(now) {
  if (film.seeking || focus !== null || !clips[selected]) return
  if (repeat && !film.paused && now >= nextTime(selected) - 0.5 / fps) {
    endedByLoop = true
    seek(selected, 0, true)
    return
  }
  sync(now)
}

function toggle(id, enabled) {
  byId(id).setAttribute('aria-pressed', String(enabled))
}

for (const [i, clip] of clips.entries()) {
  const item = make('button')
  item.type = 'button'
  const name = make('span')
  const sentence = make('small', clip.parts.map(([c]) => c).join(''))
  sentence.lang = 'zh-Hans'
  name.append(make('b', clip.label), sentence)
  item.append(make('i', pad(i + 1)), name)
  item.onclick = () => {
    seek(i, 0, true)
  }
  links.push(item)
  byId('clips').append(item)
}

byId('replay').onclick = () => seek(selected, 0, true)
byId('initial').onclick = () => freeze(clips[selected].stops[active].start)
byId('vowel').onclick = () => freeze(clips[selected].stops[active].vowel)
byId('frameBack').onclick = () => freeze(still - 1)
byId('frameAhead').onclick = () => freeze(still + 1)
byId('previousLine').onclick = () => seek((selected + clips.length - 1) % clips.length, 0, true)
byId('nextLine').onclick = () => seek((selected + 1) % clips.length, 0, true)
byId('loop').onclick = () => {
  repeat = !repeat
  toggle('loop', repeat)
}
byId('slow').onclick = () => {
  film.playbackRate = film.playbackRate === 0.5 ? 1 : 0.5
  showRate()
}
function showRate() {
  toggle('slow', film.playbackRate === 0.5)
  jumpTo3D(selectedTime())
}
film.onratechange = showRate
byId('start').onclick = play
byId('live').addEventListener('click', () => {
  film.pause()
  sync(selectedTime())
})
film.onplay = () => { if (!film.paused) controls() }
film.onseeked = () => {
  endedByLoop = false
  sync(selectedTime())
  checkPresentation()
}
film.onpause = () => {
  if (focus === null && !film.seeking) sync(selectedTime())
}
film.onended = () => {
  if (repeat && !endedByLoop) seek(selected, 0, true)
}
film.onerror = () => {
  byId('start').hidden = true
  byId('fault').hidden = false
}
byId('retry').onclick = () => {
  focus = clips[selected].at
  byId('fault').hidden = true
  film.load()
  play()
}
film.onloadedmetadata = () => {
  if (focus !== null) {
    film.currentTime = focus
    focus = null
  }
}
if (film.requestVideoFrameCallback) {
  const onFrame = (_, { mediaTime }) => {
    presented = Math.round(mediaTime * fps)
    if (!film.paused) replayCheck(mediaTime)
    film.requestVideoFrameCallback(onFrame)
  }
  film.requestVideoFrameCallback(onFrame)
} else {
  film.ontimeupdate = () => { if (!film.paused) replayCheck(film.currentTime) }
}
function requested() {
  const tag = location.hash.slice(1)
  const query = new URLSearchParams(tag)
  const key = query.get('say') || tag
  const slot = clips.findIndex((clip) => clip.id === key)
  if (slot < 0) return { slot: 0, offset: 0, rate: 1 }
  const offset = limit(Number(query.get('soundAt')) || 0, 0, clips[slot].duration - 1 / fps)
  return { slot, offset, rate: query.get('tempo') === '0.5' ? 0.5 : 1 }
}

const first = requested()
const start = clips[first.slot].at + first.offset
if (first.offset > 0) inspection = { at: start }
sync(start)
if (start) focus = start
window.addEventListener('hashchange', () => {
  const step = requested()
  seek(step.slot, step.offset, false)
  film.playbackRate = step.rate
})
film.controls = false
film.defaultPlaybackRate = first.rate
film.src = './class.mp4?v=' + revision
film.playbackRate = first.rate
showRate()
byId('start').hidden = false
