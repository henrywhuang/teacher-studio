import { bankFor, banks, words } from './library.js'
import { delivery } from './delivery.js'
import { resource } from '../resources.js'

export const speeds = [0.5, 0.75, 1, 1.25]
const limit = (x, max) => Math.min(max, Math.max(0, x))
const ids = (bank) => banks[bank].flatMap((entry) => entry[2])
const has = (id) => Object.hasOwn(words, id)

export function readingLink(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const id = params.get('say')
  if (!has(id)) return null
  const at = params.get('soundAt')
  return {
    id,
    at: at && Number.isFinite(+at) ? limit(+at, words[id].duration) : null,
    speed: speeds.includes(+params.get('tempo')) ? +params.get('tempo') : 1,
    repeat: params.get('again') === '1',
    style: ['flow', 'clear'].includes(params.get('style')) ? params.get('style') : null,
  }
}

// The recorded audio clock drives the face. No setInterval, no request
// for microphone access, no calls to a speech service while browsing.
export function dictionDeck({ onControls, onWord, notify, makeAudio = () => new Audio() }) {
  let sound = null,
    serial = 0,
    silent = false,
    pinned = true,
    last = -1,
    sample = null
  const remembered = Object.fromEntries(Object.keys(banks).map((bank) => [bank, ids(bank)[0]]))
  let lastKazakh = 'course'
  const state = {
    id: null,
    word: null,
    time: 0,
    score: null,
    style: null,
    get flowing() {
      return this.style !== 'clear'
    },
    playing: false,
    repeat: false,
    speed: 1,
    muted: false,
    get progress() {
      return this.time / this.word.duration
    },
    get info() {
      return {
        duration: this.word.duration,
        frames: Math.ceil(this.word.duration * 120) + 1,
        title: this.word.short ?? this.word.label,
      }
    },
    get active() {
      return this.score.active(this.time)
    },
    get group() {
      return banks[this.bank].find((g) => g[2].includes(this.id))
    },
    get bank() {
      return bankFor(this.word)
    },
    get current() {
      return this.score.sounds[this.active]
    },
    // Return the exact same controls object while paused. A static frame
    // then needs neither a new mesh transfer nor a new set of normals.
    get controls() {
      if (this.time !== last) {
        last = this.time
        sample = this.score.at(this.time)
      }
      return sample
    },
    hash(base) {
      const p = new URLSearchParams(base)
      p.set('say', this.id)
      p.set('soundAt', String(+this.time.toFixed(5)))
      p.set('tempo', String(this.speed))
      if (this.style) p.set('style', this.style)
      if (this.repeat) p.set('again', '1')
      return p.toString()
    },
    restore(link) {
      stop()
      this.repeat = !!link?.repeat
      this.speed = link?.speed ?? 1
      this.muted = false
      this.style = link?.style ?? null
      select(link?.id ?? ids('course')[0], false)
      if (link?.at != null) this.time = link.at
    },
    select(id) {
      if (has(id)) select(id, true)
    },
    language(lang) {
      if (!['kk', 'zh', 'ru'].includes(lang) || lang === this.word.lang) return
      const parallel = lang + this.id.slice(2)
      const prior = remembered[lang === 'kk' ? lastKazakh : lang]
      this.select(this.word.clip && has(parallel) ? parallel : prior)
    },
    chooseBank(name) {
      if (Object.hasOwn(banks, name)) this.select(remembered[name])
    },
    advance(direction) {
      const list = ids(this.bank)
      this.select(list[(list.indexOf(this.id) + direction + list.length) % list.length])
    },
    hold(index) {
      const s = this.score.sounds[index]
      if (!s) return
      pause()
      pinned = true
      this.time = s.center
      onControls()
    },
    holdWord(index) {
      const span = this.word.phrases?.[index]
      if (!span) return
      const [, first, last] = span
      const nucleus = this.score.sounds.slice(first, last + 1).find((s) => s.kind === 'vowel')
      this.hold(nucleus?.index ?? first)
    },
    seek(fraction) {
      pause()
      pinned = false
      this.time = limit(fraction, 1) * this.word.duration
      onControls()
    },
    setSpeed(rate) {
      if (!speeds.includes(rate)) return
      this.speed = rate
      if (sound) sound.playbackRate = rate
      onControls()
    },
    setStyle(style) {
      if (!this.word || !['flow', 'clear'].includes(style) || this.style === style) return
      // Reuse the exact same audio clock, pose, word and playhead when
      // comparing the reduced speech gesture and the isolated sound target.
      this.style = style
      this.score = delivery(this.word, this.flowing)
      last = -1
      onControls()
    },
    mute() {
      this.muted = !this.muted
      if (sound) sound.muted = this.muted
      onControls()
    },
    warm() {
      // Decode just the visible example. Never start playback from a link.
      if (sound) return
      try {
        sound = makeAudio()
        sound.preload = 'auto'
        sound.src = resource('diction/' + this.id + '.wav').href
      } catch {
        sound = null
      }
    },
    toggle() {
      if (this.playing) {
        pause()
        return
      }
      if (pinned || this.progress >= 0.999) this.time = 0
      pinned = false
      this.playing = true
      const revision = ++serial
      silent = false
      try {
        const el = (sound ??= makeAudio())
        const source = resource('diction/' + this.id + '.wav').href
        if (el.src !== source) el.src = source
        if (Math.abs(el.currentTime - this.time) > 0.001) el.currentTime = this.time
        el.defaultPlaybackRate = el.playbackRate = this.speed
        el.preservesPitch = true
        el.muted = this.muted
        el.onended = () => {
          if (revision === serial) ended()
        }
        el.onerror = () => fail(revision)
        el.play()?.catch(() => fail(revision))
      } catch {
        fail(revision)
      }
      onControls()
    },
    pause,
    stop,
    tick(dt) {
      if (!this.playing) return false
      const n = silent ? this.time + dt * this.speed : sound.currentTime
      this.time = limit(n, this.word.duration)
      if (silent && this.progress >= 1) ended()
      return true
    },
  }
  function select(id, update) {
    const previous = state.word?.clip
    const language = state.word?.lang
    stop()
    const word = words[id]
    const bank = bankFor(word)
    remembered[bank] = id
    if (word.lang === 'kk') lastKazakh = bank
    state.id = id
    state.word = word
    state.score = delivery(word, state.flowing)
    state.time = state.score.sounds[word.focus].center
    last = -1
    pinned = true
    if (update) {
      state.warm()
      onWord(previous, language)
    }
  }
  function pause(redraw = true) {
    serial++
    if (sound) {
      sound.onended = null
      sound.onerror = null
      sound.pause()
    }
    state.playing = false
    if (redraw) onControls()
  }
  function stop() {
    pause(false)
    if (sound) {
      sound.removeAttribute('src')
      sound.load()
      sound = null
    }
    silent = false
  }
  function fail(revision) {
    if (revision !== serial || silent) return
    silent = true
    sound?.pause()
    notify('音檔無法播放，繼續顯示無聲口型')
  }
  function ended() {
    if (state.repeat) {
      state.time = 0
      if (!silent) {
        state.playing = false
        state.toggle()
      }
    } else {
      pause(false)
      state.time = state.word.duration
      onControls()
    }
  }
  state.restore(null)
  return state
}
