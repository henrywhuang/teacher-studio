import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { defaults, visemes, decode, encode, enterClip } from '../src/model.js'
import { createActor } from '../src/actor.js'
import { articulateJaw, retraction } from '../src/jaw.js'
import { Grip, gripSeconds, poseToGripSeconds } from '../src/grip.js'
import { readPack } from '../src/pack.js'
import { Framing } from '../src/stage/camera.js'

const root = new URL('../public/', import.meta.url)
test('transport preserves the palm topology and projected details without collapsing vertices', async (t) => {
  const fetch = globalThis.fetch
  globalThis.document = { baseURI: root.href }
  globalThis.fetch = async (url) => new Response(await readFile(url))
  t.after(() => {
    globalThis.fetch = fetch
    delete globalThis.document
  })
  const groups = { core: [1, 2, 29, 34, 80, 84, 88, 89], coat: [53, 54], watch: [90, 91] }
  for (const [group, ids] of Object.entries(groups)) {
    const { blocks } = await readPack('surface/' + group + '.bin')
    for (const i of ids) {
      const xyz = blocks['p' + i + '.position']
      const index = blocks['p' + i + '.index']
      const positions = new Set()
      for (let j = 0; j < xyz.length; j += 3) {
        positions.add(xyz[j] + '/' + xyz[j + 1] + '/' + xyz[j + 2])
      }
      assert.equal(positions.size, xyz.length / 3, 'overlapping projected vertices p' + i)
      if (i !== 88 && i !== 89) continue
      assert.equal(positions.size, 14474)
      assert.equal(index.length, 3 * 28944)
      // Each edge of a closed palm belongs to two opposite triangle loops.
      const edges = new Map()
      for (let j = 0; j < index.length; j += 3) {
        for (let k = 0; k < 3; k++) {
          const a = index[j + k], b = index[j + (k + 1) % 3]
          assert(a !== b && a < positions.size && b < positions.size)
          const key = Math.min(a, b) * positions.size + Math.max(a, b)
          edges.set(key, (edges.get(key) || 0) + (a < b ? 1 : -1))
        }
      }
      assert.equal(edges.size, index.length / 2)
      assert([...edges.values()].every((winding) => winding === 0))
    }
  }
})
async function activate(t) {
  const fetch = globalThis.fetch
  globalThis.document = { baseURI: root.href }
  globalThis.fetch = async (url) => new Response(await readFile(url))
  const actor = defaults().actor
  actor.autoBlink = actor.animate = false
  actor.wind.Wind = 0
  const model = await createActor({ initialActor: actor })
  t.after(() => {
    model.dispose()
    delete globalThis.document
    globalThis.fetch = fetch
  })
  const points = (id) => model.surfaces.find((s) => s.id === 'p' + id).mesh.geometry.attributes.position.array
  return { actor, model, points }
}
function maxError(a, b) {
  assert.equal(a.length, b.length)
  let error = 0
  for (let i = 0; i < a.length; i++) error = Math.max(error, Math.abs(a[i] - b[i]))
  return error
}
function jointDistance(p, left, right) {
  return Math.hypot(p[left] - p[right], p[left + 1] - p[right + 1], p[left + 2] - p[right + 2])
}

test('opposition is reversible on the actual articulated fingers and never changes the other hand', async (t) => {
  const { model, actor, points } = await activate(t)
  actor.pose = 'Goddess'
  actor.hands.L = 'relax'
  await model.setActor(actor)
  model.update(0, 0, 0)
  const still = points(88).slice()
  const samples = []
  actor.animate = true
  actor.hands.L = 'fist'
  await model.setActor(actor)
  const dt = gripSeconds / 24
  for (let i = 0; i <= 24; i++) {
    model.update(0, dt * i, i ? dt : 0)
    assert.equal(maxError(points(88), still), 0)
    samples.push(points(89).slice())
    if (i) assert(maxError(samples[i - 1], samples[i]) < 0.025)
  }
  assert(maxError(samples[0], samples[24]) > 0.060)
  actor.hands.L = 'relax'
  await model.setActor(actor)
  for (let i = 0; i <= 24; i++) {
    model.update(0, dt * (24 + i), i ? dt : 0)
    assert(maxError(samples[24 - i], points(89)) < 1e-6)
  }
})

test('a paused hand slider replays the same 25 skeletal positions and shares each side independently', async (t) => {
  const { model, actor, points } = await activate(t)
  actor.pose = 'Warrior'
  actor.hands.R = 'relax'
  await model.setActor(actor)
  model.update(0, 0, 0)
  const base = points(89).slice()
  actor.animate = true
  actor.hands.R = 'fist'
  await model.setActor(actor)
  const poses = []
  for (let i = 0; i <= 24; ++i) {
    model.update(0, i * gripSeconds / 24, i ? gripSeconds / 24 : 0)
    poses.push(points(88).slice())
  }
  actor.animate = false
  for (let i = 24; i >= 0; --i) {
    actor.curlR = i / 24
    await model.setActor(actor)
    model.update(0, 27 - i, 1)
    assert.equal(maxError(points(88), poses[i]), 0)
    assert.equal(maxError(points(89), base), 0)
  }
  const scene = decode('#p=Goddess&curlL=.62&curlR=.07&lens=hand.L')
  assert.deepEqual(scene.actor.hands, { L: 'fist', R: 'fist' })
  assert.equal(decode(encode(scene)).actor.curlL, .62)
  assert.equal(decode(encode(scene)).actor.curlR, .07)
  assert.equal(decode('#curlR=3').actor.curlR, 1)
  assert.equal(decode('#curlR=invalid').actor.curlR, undefined)
  enterClip(scene, 'Encourage')
  assert.equal(scene.actor.curlL, undefined)
  assert.equal(scene.actor.curlR, undefined)
  assert.deepEqual(scene.actor.hands, { L: 'rest', R: 'rest' })
})

test('a hand camera stays locked to the wrist at constant scale during a grip', async (t) => {
  const { model, actor } = await activate(t)
  actor.pose = 'Goddess'
  actor.hands.L = actor.hands.R = 'relax'
  await model.setActor(actor)
  model.update(0, 0, 0)
  actor.animate = true
  actor.hands.L = actor.hands.R = 'fist'
  await model.setActor(actor)
  const views = []
  for (const side of ['R', 'L']) {
    for (const [width, height] of [[925, 680], [380, 627]]) {
      for (const yaw of [0, 45, 90, 180, -90]) {
        const shot = new Framing()
        shot.resize(width, height)
        shot.setCamera({ ...defaults().camera, focus: 'hand.' + side, yaw, pitch: 6 })
        views.push({ shot, side })
      }
    }
  }
  for (let i = 0; i <= 24; i++) {
    const tick = model.update(0, (i * gripSeconds) / 24, i ? gripSeconds / 24 : 0)
    for (const v of views) {
      const { shot, side } = v
      shot.fit(model.surfaces, tick)
      const wrist = tick.points['hand.' + side].clone().project(shot.camera)
      if (!i) {
        v.origin = wrist
        v.size = shot.height
      }
      assert.equal(shot.height, v.size)
      assert(wrist.distanceTo(v.origin) < 1e-6)
      const { x0, x1, y0, y1 } = shot.bounds
      const x = shot.target.dot(shot.right), y = shot.target.dot(shot.up)
      assert(Math.max(x1 - x, x - x0) < shot.width / 2)
      assert(Math.max(y1 - y, y - y0) < shot.height / 2)
    }
  }
})

test('the captured pose, relaxed palm and fist share a continuous, reversible path', () => {
  const motion = new Grip()
  const keys = ['relax', 'half', 'fist']
  const snapshot = () => [motion.separation, motion.palmWeight(), motion.value]
  motion.set('fist', keys, true)
  assert.deepEqual(snapshot(), [0, 0, 0])
  motion.advance(.059)
  assert(motion.separation > motion.palmWeight() && motion.value === 0)
  const before = snapshot()
  motion.set('rest', keys, true)
  assert.deepEqual(snapshot(), before)
  motion.advance(.059)
  assert.equal(motion.active, false)
  motion.set('fist', keys, true)
  motion.advance(poseToGripSeconds)
  assert.deepEqual(snapshot(), [1, 1, 1])
  motion.set('relax', keys, true)
  motion.advance(gripSeconds)
  assert.deepEqual(snapshot(), [1, 1, 0])
})

test('tree pose separates the palms without a one-frame shoulder jump', async (t) => {
  const { actor, model, points } = await activate(t)
  actor.pose = 'Tree'
  actor.outfit.suit = 'yoga'
  await model.setActor(actor)
  model.update(0, 0, 0)
  const initial = points(89).slice(), dt = poseToGripSeconds / 34
  actor.animate = true
  const samples = []
  for (const target of ['fist', 'rest']) {
    actor.hands.L = actor.hands.R = target
    await model.setActor(actor)
    const closing = target === 'fist'
    for (let i = 0; i <= 34; i++) {
      model.update(0, ((closing ? 0 : 34) + i) * dt, i ? dt : 0)
      if (closing) {
        if (!i) assert(maxError(initial, points(89)) < 1e-6)
        else assert(maxError(samples[i - 1], points(89)) < .02)
        samples.push(points(89).slice())
      } else assert(maxError(samples[34 - i], points(89)) < 1e-6)
    }
  }
})

test('all speech presets and intermediate jaw rotations preserve each arch', async (t) => {
  const { model, actor, points } = await activate(t)
  actor.pose = 'Front'
  await model.setActor(actor)
  model.update(0, 0, 0)
  const upper = points(6).slice()
  const lower = points(16).slice()
  const pairs = [[16, 18], [16, 21], [18, 25], [20, 23], [21, 25]]
  function lengths() {
    return pairs.map(([i, j]) => {
      const a = points(i), b = points(j)
      return jointDistance([...a.slice(0, 3), ...b.slice(-3)], 0, 3)
    })
  }
  const rigid = lengths()
  let travel = 0
  for (const id of Object.keys(visemes)) {
    actor.viseme = id
    await model.setActor(actor)
    model.update(0, 0, 0)
    assert(maxError(upper, points(6)) < 1e-6, id)
    assert(maxError(rigid, lengths()) < 1e-6, id)
    travel = Math.max(travel, maxError(lower, points(16)))
  }
  assert(travel > 0.01)
  actor.viseme = null
  for (const q of [0, 0.13, 0.38, 0.6, 0.92, 1]) {
    actor.face = { Jaw: q, Spread: 0.87 }
    await model.setActor(actor)
    model.update(0, 0, 0)
    assert(maxError(rigid, lengths()) < 1e-6)
  }
})

test('joint-local slide is independent of head yaw and a pressed lip blocks retraction', () => {
  const rig = { upper: 0, lower: 1, pivot: [0, -0.003, 1.52702], angle: 0.163, glide: [[0.00545, 0.00105], [0.00145, 0.00085]] }
  const matrix = new Float64Array(24)
  matrix.set([0, -1, 0, 0.1, 1, 0, 0, -0.2, 0, 0, 1, 0.04])
  const open = { Jaw: 1, Seal: 0, Spread: 1, LowerLip: 0, Funnel: 0 }
  articulateJaw(matrix, rig, open)
  const y = matrix[13] * rig.pivot[1] + matrix[14] * rig.pivot[2] + matrix[15]
  assert(Math.abs(y - (0.1 + 0.003 + 0.0069)) < 1e-10)
  articulateJaw(matrix, rig, { ...open, Seal: 1 })
  assert.deepEqual(matrix.slice(12), matrix.slice(0, 12))
  assert.equal(retraction({ ...open, Seal: 1 }), 0)
  assert.equal(retraction({ ...open, Spread: 0.43 }), 0)
  assert(retraction(open) > 0)
})
