import { dictionDeck } from '../src/diction/deck.js'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  defaults,
  encode,
  decode,
  poses,
  gestures,
  visemes,
  sequences,
  rates,
  wind,
  lenses,
  value,
} from '../src/model.js'
import { tools, tabs, panel } from '../src/panels.js'

test('new scenes never inherit previous user settings', () => {
  const a = defaults(),
    b = defaults()
  a.actor.wind.Wind = 1
  a.actor.face.Jaw = 0.25
  a.actor.hands.L = 'fist'
  a.camera.yaw = 108
  assert.equal(b.actor.wind.Wind, wind.Wind)
  assert.deepEqual(b, decode(encode(b)))
  assert.deepEqual(b.actor.face, {})
  assert.equal(b.actor.hands.L, 'rest')
  assert.equal(b.camera.yaw, 0)
})
test('shared scenes preserve wardrobe, body, hands, eyes, animation phase, wind and camera', () => {
  for (const [clip, seq] of Object.entries(sequences))
    for (const focus of lenses) {
      const s = defaults()
      s.actor.pose = seq.pose
      s.actor.clip = clip
      s.queued = clip
      s.playing = true
      s.progress = 0.7312
      s.speed = 0.75
      s.repeat = false
      s.keepOutfit = true
      s.spin = true
      s.actor.autoBlink = false
      s.actor.wind = { ...wind, Wind: 0, Heading: -157, Tempo: 2.45 }
      s.actor.shortStep = true
      s.actor.face = { 'Brow.L': -0.11, 'Brow.R': 0.09, Smile: 0, Jaw: 0.1, GazeX: 0.34, GazeY: -0.29 }
      s.actor.viseme = 'U'
      s.actor.outfit = { top: 'ivory', pants: 'navy', suit: '', watch: false, hair: false }
      s.actor.hands = { L: 'wave', R: 'point' }
      s.camera = { focus, pitch: -34, yaw: 154.5, x: -0.1, y: 0.25, zoom: 1.5 }
      const slug = encode(s)
      assert.deepEqual(decode('#' + slug), s)
      assert.equal(slug, encode(decode(slug)))
    }
  for (const pose of Object.keys(poses)) {
    const s = defaults()
    s.actor.pose = pose
    s.queued = sequences[pose] ? pose : 'Speech'
    assert.deepEqual(decode(encode(s)), s)
  }
})
test('unsupported URL controls and out-of-range values are handled safely', () => {
  const out = decode(
    '#z=999&el=-901&az=Infinity&go=1&rate=0&v=unknown&Jaw=NaN&Seal=-1&l=__proto__&top=constructor&c=../../demo&lens=<img>&x=0.02',
  )
  assert.equal(out.camera.zoom, 2.8)
  assert.equal(out.camera.pitch, -90)
  assert.equal(out.camera.yaw, 0)
  assert.equal(out.actor.face.Seal, 0)
  assert.equal(out.actor.face.Jaw, undefined)
  assert.equal(out.actor.hands.L, 'rest')
  assert.equal(out.actor.outfit.top, 'coat')
  assert.equal(out.actor.viseme, null)
  assert.equal(out.playing, false)
  assert.equal(out.speed, 1)
  assert.equal(out.camera.focus, 'bust')
  assert.equal(out.camera.x, 0.02)
})
test('manual channel offsets override the selected expression', () => {
  const a = defaults().actor
  a.viseme = 'A'
  assert.equal(value(a, 'Jaw'), 0.85)
  a.face.Jaw = 0
  assert.equal(value(a, 'Jaw'), 0)
  assert.equal(value(a, 'Tongue'), 0.06)
})
test('all six selectors have a valid layout for every pose', () => {
  assert.equal(Object.keys(tabs).length, 6)
  assert.equal(Object.keys(gestures).length, 8)
  assert.equal(Object.keys(visemes).length, 10)
  assert.equal(Object.keys(poses).length, 13)
  assert.ok(rates.every((v) => v > 0))
  for (const tab of Object.keys(tabs))
    for (const pose of Object.keys(poses)) {
      const s = defaults()
      s.actor.pose = pose
      const markup = panel(s, { tab, deck: dictionDeck({}), hand: 'LR', open: new Set() }) + tools(tab)
      assert.doesNotMatch(markup, /undefined|NaN|Infinity|<script|https?:\/\/(?!www\.w3\.org)/)
      assert.ok(markup.includes('aria-selected="true"'))
    }
})
test('generated picker attributes survive HTML name normalization', () => {
  const scene = defaults()
  for (const tab of Object.keys(tabs)) {
    const markup = panel(scene, { tab, deck: dictionDeck({}), hand: 'LR', open: new Set() })
    for (const [, key] of markup.matchAll(/\sdata-([a-zA-Z-]+)=/g)) {
      assert.equal(key, key.toLowerCase())
    }
    if (tab === 'hands') {
      assert.match(markup, /data-hand-side="L"/)
      assert.match(markup, /data-hand-side="R"/)
    }
    if (tab === 'hair') assert.match(markup, /data-wind-level="0.85"/)
  }
})
