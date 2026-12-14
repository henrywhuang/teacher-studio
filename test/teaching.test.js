import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { lessons, defaults, enterClip, decode, encode } from '../src/model.js'
import { panel } from '../src/panels.js'
import { catalog } from '../src/catalog.js'
import { planLook } from '../src/resources.js'
import { createActor } from '../src/actor.js'
import { Framing } from '../src/stage/camera.js'
import { teachingShadows } from '../src/stage/teaching.js'
import { Grip, gripSeconds, poseToGripSeconds } from '../src/grip.js'

const ids = ['Walk', 'Jump', 'Explain', 'Point', 'Wave', 'Encourage']
const frames = [121, 73, 151, 121, 121, 91]
const root = new URL('../public/', import.meta.url)
const controls = { hand: 'LR', open: new Set(), tab: 'motion' }
const core = ['rig', 'core', 'coat', 'grey', 'hair', 'watch']

test('lesson controls use the source names, costume, entry camera and exact end frames', () => {
  const blank = defaults()
  const buttons = [...panel(blank, controls).matchAll(/data-clip="(\w+)"/g)].map((m) => m[1])
  assert.deepEqual(buttons.slice(0, 6), ids)
  assert.equal(new Set(buttons).size, buttons.length)
  for (const [i, name] of ids.entries()) {
    const { actor, camera } = decode('#c=' + name)
    assert.equal(actor.pose, 'Rest')
    assert.equal(actor.clip, name)
    assert.deepEqual(actor.outfit, blank.actor.outfit)
    assert.equal(camera.focus, 'body')
    assert.equal(camera.yaw, lessons[name].yaw)
    assert.equal(camera.pitch, lessons[name].pitch)
    assert.equal(lessons[name].frames, frames[i])
    assert.equal(lessons[name].duration * 30, frames[i] - 1)
    const [film] = catalog([{ id: name + '-main', group: name, title: name, src: name + '/main.mp4' }])
    assert.equal(film.clip, name)
    assert.equal(film.yaw, camera.yaw)
    assert.equal(film.pitch, camera.pitch)
    actor.shortStep = true
    const { urls } = planLook(actor, {}, false)
    const takes = Object.values(urls).filter((u) => u.startsWith('takes/'))
    assert.deepEqual(takes.sort(), core.map(k => 'takes/' + name + '/' + k + '.bin').sort())
  }
})

test('lesson entry restores authored gestures and preserves explicit clothing choices', () => {
  const s = defaults()
  enterClip(s, 'Goddess')
  s.actor.hands.R = 'wave'
  enterClip(s, 'Point')
  assert.deepEqual(s.actor.hands, defaults().actor.hands)
  assert.deepEqual(s.actor.outfit, defaults().actor.outfit)
  s.actor.hands.R = 'relax'
  assert.equal(enterClip(s, 'Point'), false)
  assert.equal(s.actor.hands.R, 'relax')
  s.keepOutfit = true
  Object.assign(s.actor.outfit, { top: 'knit', pants: 'navy', watch: false })
  enterClip(s, 'Wave')
  assert.equal(s.actor.hands.R, 'rest')
  assert.equal(s.actor.outfit.top, 'knit')
  assert.equal(s.actor.outfit.pants, 'navy')
  s.queued = 'Wave'
  assert.deepEqual(decode(encode(s)), s)
})

test('the grip transition visits 25 authored samples, reverses and returns to the clip', () => {
  const hand = new Grip()
  const path = ['relax', ...Array.from({ length: 23 }, (_, i) => 'grip' + (i + 1)), 'fist']
  const pack = { blocks: {}, meta: { units: 100 } }
  const sample = () => {
    let offset = 0
    hand.pose([], pack, 'p88', (_, _b, id, value) => {
      offset += value * 100 * path.indexOf(id.split('.')[0])
    })
    return offset
  }
  hand.set('relax', path, true)
  // Coming from the authored pose first releases the arm and palm.
  assert.equal(hand.palmWeight(), 0)
  assert(hand.advance(poseToGripSeconds - gripSeconds))
  assert.equal(hand.palmWeight(), 1)
  assert.equal(hand.separation, 1)
  assert.equal(hand.advance(.01), false)
  hand.set('fist', path, true)
  for (let i = 0; i < 25; i++) {
    assert(Math.abs(sample() - i) < 1e-10)
    if (i < 24) assert(hand.advance(gripSeconds / 24))
  }
  assert.equal(hand.advance(1), false)
  hand.set('relax', path, true)
  hand.advance(gripSeconds * 0.375)
  assert.equal(sample(), 15)
  hand.set('fist', path, true)
  assert.equal(sample(), 15)
  hand.advance(gripSeconds / 8)
  assert.equal(sample(), 18)
  hand.set('rest', path, true)
  assert.equal(hand.advance(0.08), true)
  assert(hand.value > 0 && hand.value < 0.75)
  assert.equal(hand.advance(1), true)
  assert.equal(hand.advance(1), false)
  assert.equal(hand.value, 0)
  assert.equal(hand.active, false)
  assert.equal(hand.separation, 0)
  hand.set('fist', undefined, true)
  hand.set('relax', path, false)
  assert.equal(hand.value, 0)
})

test('a rolling foot and a jump use distinct heel, forefoot and ground shadows', () => {
  const points = {}, soles = []
  for (const side of ['R','L']) {
    points['foot.' + side] = { x: 0, y: 0, z: 0.1 }
    points['toe.' + side] = { x: 0, y: -0.17, z: 0.024 }
    soles.push({ area: 'sole', side, mesh: { visible: true },
      support: { position: { array: new Float32Array([0, 0, 0.09, 0, -0.13, 0]) } } })
  }
  const weights = []
  const emit = (i,...params) => { weights[i] = params.at(-1) }
  teachingShadows(points, soles, emit)
  assert.equal(weights.length, 7)
  assert(weights[0] < 0.005 && weights[1] > 0.5)
  const contact = weights[6]
  for (const sole of soles) sole.support.position.array[5] = 0.09
  teachingShadows(points, soles, emit)
  assert(weights[0] < 0.005 && weights[1] < 0.005)
  assert(weights[6] > 0 && weights[6] < contact)
})

test('played lesson meshes fit the frame in real costumes, with or without tracking', async (t) => {
  const fetch = globalThis.fetch
  globalThis.document = { baseURI: root.href }
  globalThis.fetch = async (url) => new Response(await readFile(url))
  t.after(() => { globalThis.fetch = fetch; delete globalThis.document })
  const avatar = await createActor()
  t.after(() => avatar.dispose())
  const s = defaults()
  s.actor.animate = false
  s.actor.wind.Wind = 0
  const frame = new Framing()
  for (const name of ids) {
    enterClip(s, name)
    const info = lessons[name]
    const outfits = [
      { top: 'coat', pants: 'grey', suit: '', watch: true },
      { top: 'ivory', pants: 'navy', suit: '', watch: false },
      { top: 'knit', pants: 'grey', suit: '', watch: true },
      { suit: 'yoga', watch: false },
      { suit: 'form', watch: false },
    ]
    for (const [i, look] of outfits.entries()) {
      Object.assign(s.actor.outfit,look)
      await avatar.setActor(s.actor)
      frame.setActor(s.actor)
      let firstHeight, lastY, firstY
      for (const at of i === 0 ? [0, .25, .5, .75, 1] : [.5]) {
        const tick = avatar.update(at, 0, 0)
        assert.equal(tick.track.clip, name)
        assert.equal(tick.track.frames, info.frames)
        firstY ??= tick.points.head.y
        lastY = tick.points.head.y
        for (const aspect of [1, 1.8, .7]) {
          frame.resize(aspect*600, 600)
          frame.setCamera({ ...s.camera, ...info })
          frame.fit(avatar.surfaces, tick)
          assert(Number.isFinite(frame.height) && frame.height > 1.8)
          if (aspect === 1) {
            firstHeight ??= frame.height
            assert(Math.abs(frame.height - firstHeight) < 0.004, name)
          }
          assert(frame.bounds.y1 <= frame.target.dot(frame.up) + frame.height * .5)
          assert(frame.bounds.x1 <= frame.target.dot(frame.right) + frame.width * .5)
        }
        for (const { mesh, wardrobe } of avatar.surfaces) {
          if (!mesh.visible) continue
          const box=mesh.geometry.boundingBox
          assert(!box.isEmpty(), name + ' ' + wardrobe)
          assert(Number.isFinite(box.min.z + box.max.z))
        }
      }
      if (i === 0 && name === 'Walk') assert(lastY-firstY < -2.3)
    }
  }
})
