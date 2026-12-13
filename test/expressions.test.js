import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { lenses, headLenses } from '../src/lenses.js'
import { decode, defaults, encode, rituals } from '../src/model.js'
import { createActor } from '../src/actor.js'

test('each exercise has three repeatable camera axes and preserves the face in shared links', () => {
  assert.deepEqual(new Set(Object.keys(lenses)), new Set(rituals))
  for (const pose of rituals) {
    const angles = headLenses(pose)
    assert.equal(new Set(angles.map((row) => row[1])).size, 3)
    for (const [title, yaw, pitch] of angles) {
      assert(title && Number.isFinite(yaw) && Number.isFinite(pitch))
      const s = defaults()
      s.actor.pose = pose
      s.actor.face.LidLift = 0.83
      Object.assign(s.camera, { yaw, pitch, focus: 'head' })
      const restored = decode(encode(s))
      assert.deepEqual(restored.camera, s.camera)
      assert.equal(restored.actor.face.LidLift, 0.83)
      assert.equal(restored.actor.pose, pose)
    }
  }
})

async function localActor(t) {
  const base = new URL('../public/', import.meta.url)
  const original = globalThis.fetch
  globalThis.document = { baseURI: base.href }
  globalThis.fetch = async (request) => {
    const url = new URL(request)
    assert(url.href.startsWith(base.href))
    return new Response(await readFile(url))
  }
  t.after(() => {
    globalThis.fetch = original
    delete globalThis.document
  })
  const initialActor = defaults().actor
  initialActor.pose = 'Goddess'
  initialActor.outfit.suit = 'yoga'
  initialActor.outfit.watch = false
  initialActor.animate = initialActor.autoBlink = false
  initialActor.wind.Wind = 0
  const model = await createActor({ initialActor })
  t.after(() => model.dispose())
  const frame = async (face) => {
    await model.setActor({ ...initialActor, face })
    model.update(0, 0, 0)
    const result = {}
    for (const id of ['p0', 'p30', 'p33', 'p35', 'p38']) {
      const { mesh } = model.surfaces.find((s) => s.id === id)
      result[id] = mesh.geometry.attributes.position.array.slice()
    }
    return result
  }
  return { frame, model }
}

function maximum(a, b) {
  assert.equal(a.length, b.length)
  let peak = 0
  for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i] - b[i]))
  assert(Number.isFinite(peak))
  return peak
}

test('both eyelashes track the lifted rims independently and fully close without moving the irises', async (t) => {
  const { frame, model } = await localActor(t)
  const lifted = await frame({})
  assert.equal(model.controls.LidLift, 1)
  assert(Math.abs(model.controls.Spread - 0.43) < 0.0001)
  const rest = await frame({ LidLift: 0 })
  assert(maximum(rest.p0, lifted.p0) > 0.00045)
  for (const id of ['p30', 'p35']) assert.equal(maximum(rest[id], lifted[id]), 0)
  for (const id of ['p33', 'p38']) assert(maximum(rest[id], lifted[id]) > 0.0003)
  const left = await frame({ 'Blink.L': 1 })
  const leftPlain = await frame({ 'Blink.L': 1, LidLift: 0 })
  assert.equal(maximum(left.p38, leftPlain.p38), 0)
  assert.equal(maximum(left.p33, lifted.p33), 0)
  const both = await frame({ 'Blink.L': 1, 'Blink.R': 1 })
  const plain = await frame({ 'Blink.L': 1, 'Blink.R': 1, LidLift: 0 })
  for (const id of ['p0', 'p33', 'p38']) assert.equal(maximum(both[id], plain[id]), 0)
  const narrow = await frame({ Spread: 0 })
  assert(maximum(narrow.p0, lifted.p0) > 0.0005)
  assert.equal(maximum(narrow.p38, lifted.p38), 0)
  const reset = await frame({})
  assert.equal(maximum(reset.p0, lifted.p0), 0)
})
