import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { createActor } from '../src/actor.js'
import { defaults, sequences } from '../src/model.js'
import { planLook } from '../src/resources.js'
import { channels, compile, symbols, target } from '../src/diction/score.js'
import { words, groups } from '../src/diction/words.js'
import { activation } from '../src/diction/oral.js'
import { dictionDeck, readingLink } from '../src/diction/deck.js'

const publicRoot = new URL('../public/', import.meta.url)
const reading = (id) => compile(words[id].events, words[id].duration)
const near = (a, b, epsilon = 1e-6) => assert(Math.abs(a - b) < epsilon, a + ' vs ' + b)
function files(t) {
  const fetch0 = globalThis.fetch
  globalThis.document = { baseURI: publicRoot.href }
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    assert(u.href.startsWith(publicRoot.href))
    return new Response(await readFile(u))
  }
  t.after(() => {
    delete globalThis.document
    globalThis.fetch = fetch0
  })
}

test('all forty recordings, cues, accents and actions stay on the same clock', async () => {
  const ids = []
  for (const lang of ['ru', 'kk']) {
    const pairs = groups[lang]
    assert.equal(pairs.length, 10)
    for (const [title, description, examples] of pairs) {
      assert(title && description)
      assert.equal(examples.length, 2)
      for (const id of examples) {
        assert(!ids.includes(id))
        ids.push(id)
        const w = words[id]
        assert.equal(w.lang, lang)
        const wave = await readFile(new URL('diction/' + id + '.wav', publicRoot))
        assert.equal(wave.toString('ascii', 0, 4), 'RIFF')
        assert.equal(wave.toString('ascii', 8, 12), 'WAVE')
        assert.equal(wave.readUInt16LE(22), 1)
        assert.equal(wave.readUInt32LE(24), 24000)
        assert.equal(wave.readUInt16LE(34), 16)
        assert.equal(wave.length, 44 + Math.round(48000 * w.duration))
        assert(wave.subarray(44).some((n) => n !== 0))
        const a = reading(id)
        assert(a.sounds[w.focus].symbol !== '|')
        if (w.clip) near(sequences[w.clip].duration, a.duration)
        for (const sound of a.sounds) {
          assert(!['ь', 'ъ'].includes(sound.glyph))
          assert.equal(a.active(sound.center), sound.index)
          if (sound.kind === 'seal') near(a.at(sound.center).Seal, 1)
        }
        for (let k = 0; k <= Math.ceil(w.duration * 120); k++) {
          const control = a.at(k / 120)
          assert.equal(Object.keys(control).length, channels.length)
          for (const key of channels) assert(Number.isFinite(control[key]))
          assert(
            activation({ ...control, 'Blink.L': 0, 'Blink.R': 0 }).every(
              (n) => Number.isFinite(n) && n >= 0 && n <= 1,
            ),
          )
          assert(control.Jaw >= 0 && control.Jaw <= 1 && control.Seal >= 0 && control.Seal <= 1)
        }
        assert.deepEqual(a.at(0), target('|'))
        assert.deepEqual(a.at(a.duration), target('|'))
      }
    }
  }
  assert.deepEqual(ids.sort(), Object.keys(words).sort())
  assert.deepEqual(
    reading('ru-moloko').sounds.map((s) => s.symbol),
    ['m', 'ə', 'ɫ', 'ɐ', 'k', 'o'],
  )
  assert.deepEqual(
    reading('ru-matj').sounds.map((s) => s.symbol),
    ['m', 'a', 'tʲ'],
  )
})

test('articulation rejects overlapping spans and distinguishes soft lips and high vowels', () => {
  assert.throws(() =>
    compile(
      [
        ['a', 'a', 0, 0.4],
        ['e', 'e', 0.3, 0.6],
      ],
      1,
    ),
  )
  assert.throws(() => compile([['O', 'o', 0, 2]], 1))
  assert.throws(() => compile([['x', 'constructor', 0, 0.5]], 1))
  assert.throws(() => compile([['x', 't', 0, NaN]], 1))
  assert(new Set(symbols).size >= 45)
  const a = target('b'),
    b = target('bʲ')
  near(a.Seal, 1)
  near(b.Seal, 1)
  assert(b.Arch > a.Arch)
  assert(target('ʉ').Funnel > 0.8 && target('ʊ').Funnel > 0.8)
  assert(target('ʉ').Advance > target('ʊ').Advance)
  assert(target('q').Advance < target('k').Advance)
  for (const s of symbols) assert(Object.values(target(s)).every(Number.isFinite))
})

test('reading keeps sample time, ignores superseded audio and restores a paused link', async (t) => {
  files(t)
  const sounds = []
  const player = dictionDeck({
    onControls() {},
    onWord() {},
    notify() {},
    makeAudio: () => {
      const x = {
        currentTime: 0,
        pause() {},
        play() {
          return Promise.resolve()
        },
        removeAttribute() {},
        load() {},
      }
      sounds.push(x)
      return x
    },
  })
  player.select('ru-luk')
  const initial = player.controls
  assert.equal(player.controls, initial)
  assert.equal(player.current.symbol, 'ɫ')
  player.setSpeed(0.5)
  player.toggle()
  const first = sounds.at(-1)
  assert.equal(first.preservesPitch, true)
  assert.equal(first.playbackRate, 0.5)
  first.currentTime = 0.46
  player.tick(0.01)
  near(player.time, 0.46)
  const stale = first.onended
  player.hold(0)
  assert.equal(player.current.symbol, 'ɫ')
  assert(!player.playing)
  player.select('kk-cheer')
  player.language('ru')
  assert.equal(player.id, 'ru-cheer')
  player.seek(0.4)
  const time = player.time
  const hash = player.hash('lens=head')
  player.restore(readingLink(hash))
  assert.equal(player.id, 'ru-cheer')
  assert(!player.playing)
  near(player.speed, 0.5)
  near(player.time, time)
  stale()
  near(player.time, time)
  assert.equal(readingLink('#say=__proto__'), null)
  assert.equal(readingLink('#say=kk-uen&soundAt=NaN').at, null)
})

test('the live rig shapes its tongue, keeps enamel rigid and releases all overrides', async (t) => {
  files(t)
  const a = defaults().actor
  Object.assign(a, { pose: 'Front', animate: false, autoBlink: false })
  a.wind.Wind = 0
  const layer = { eyeLayer: 'eyes.bin' }
  assert(!planLook(a, layer, false).urls.oral)
  const avatar = await createActor({ initialActor: a })
  t.after(() => avatar.dispose())
  const grab = (id) =>
    avatar.surfaces.find((s) => s.id === id).mesh.geometry.attributes.position.array.slice()
  avatar.update(0, 0, 0)
  const rest = ['p0', 'p3', 'p5', 'p6', 'p16'].map(grab)
  a.diction = true
  assert.equal(planLook(a, layer, false).urls.oral, 'diction/oral.bin')
  await avatar.setActor(a)
  function show(id) {
    const score = reading(id)
    const controls = score.at(score.sounds[words[id].focus].center)
    assert(avatar.update(0, 0, 0, controls).moved)
    assert(!avatar.update(0, 0, 0, controls).moved)
    assert.equal(avatar.tongueSection.length, 128)
    near(avatar.lipSection[28], -grab('p0')[15061 * 3 + 1] * 1000, 0.02)
    assert.deepEqual(grab('p6'), rest[3])
    return avatar.tongueSection.slice()
  }
  const back = show('kk-un'),
    front = show('kk-uen')
  assert(front[35] > back[35] + 2)
  const hard = show('ru-luk'),
    soft = show('ru-lyuk')
  assert(soft[35] > hard[35] + 2)
  const n = show('kk-on'),
    ng = show('kk-ong')
  assert(n[55] > ng[55] + 6)
  const closed = reading('ru-mama')
  avatar.update(0, 0, 0, closed.at(closed.sounds[0].center))
  near(avatar.lipSection[29], avatar.lipSection[31], 0.025)
  assert(avatar.controls.Seal > 0.999)
  const reach = (i) => Math.hypot(i[3] - i[0], i[4] - i[1], i[5] - i[2])
  show('ru-moloko')
  near(reach(grab('p16')), reach(rest[4]), 0.000002)
  a.diction = false
  await avatar.setActor(a)
  avatar.update(0, 0, 0)
  assert.equal(avatar.tongueSection, null)
  assert.deepEqual(['p0', 'p3', 'p5', 'p6', 'p16'].map(grab), rest)
})

test('recorded course audio is sample-clocked and grouped by the exact spoken words', async () => {
  const { readings, classroom } = await import('../src/diction/recordings.js')
  const { delivery } = await import('../src/diction/delivery.js')
  const { words } = await import('../src/diction/library.js')
  const { dictionPanel } = await import('../src/diction/panel.js')
  const ids = classroom.flatMap((v) => v[2])
  assert.equal(ids.length, 8)
  assert.deepEqual(new Set(ids), new Set(Object.keys(readings)))
  const deck = dictionDeck({ onControls() {}, onWord() {}, notify() {} })
  for (const id of ids) {
    const w = words[id]
    assert.equal(w.source, 'course')
    assert.equal(w.lang, 'kk')
    assert.equal(sequences[w.clip].duration, w.duration)
    const wav = await readFile(new URL('diction/' + id + '.wav', publicRoot))
    assert.equal(wav.readUInt32LE(24), 24000)
    assert.equal(wav.length, 44 + w.duration * 48000)
    assert(wav.subarray(44, 1000).every((v) => v === 0))
    assert(wav.subarray(1000).some((v) => v !== 0))
    const score = delivery(w)
    assert.deepEqual(w.phrases.map(([title]) => title).join(' '), w.label)
    const covered = new Set()
    deck.select(id)
    assert.equal(deck.bank, 'course')
    assert.equal(deck.current.symbol, w.events[w.focus][1])
    const markup = dictionPanel(null, { deck })
    assert(markup.includes('課件原聲') && !markup.includes('Silero'))
    assert.equal((markup.match(/data-part=/g) || []).length, w.phrases.length)
    for (const [idx, [title, from, to]] of w.phrases.entries()) {
      assert(title.length > 0 && from <= to)
      for (let j = from; j <= to; j++) {
        assert(!covered.has(j))
        assert.notEqual(score.sounds[j].symbol, '|')
        covered.add(j)
      }
      deck.holdWord(idx)
      assert(deck.active >= from && deck.active <= to)
    }
    assert.equal(covered.size, score.sounds.filter((s) => s.kind !== 'pause').length)
    for (let i = 0; i <= w.duration * 120; i++) {
      const a = score.at(i / 120)
      assert(Object.values(a).every(Number.isFinite))
      for (const k of ['Jaw', 'Seal', 'Funnel', 'LowerLip', 'Spread'])
        assert(a[k] >= 0 && a[k] <= 1.0000001)
    }
    for (const sound of score.sounds.filter((s) => s.kind === 'seal')) {
      const span = Math.floor((sound.end - sound.start) * 240) + 1
      assert(
        Array.from({ length: span }, (_, j) => score.at(sound.start + j / 240).Seal).some(
          (v) => v > 0.96,
        ),
      )
    }
  }
})

test('switching audio source cannot put a course recording on a Russian exercise', () => {
  const deck = dictionDeck({ onControls() {}, onWord() {}, notify() {} })
  deck.select('kk-dombra')
  deck.language('ru')
  assert.equal(deck.word.lang, 'ru')
  assert.equal(deck.bank, 'ru')
  deck.language('kk')
  assert.equal(deck.id, 'kk-dombra')
  deck.chooseBank('kk')
  assert(!deck.word.source)
  deck.chooseBank('course')
  assert.equal(deck.id, 'kk-dombra')
  deck.advance(1)
  assert.equal(deck.bank, 'course')
})
