import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { defaults, encode, decode } from '../src/model.js'
import { createActor } from '../src/actor.js'
import { readPack } from '../src/pack.js'
import { crownGuide } from '../src/crown.js'

test('one haircut control is shared between views and independent of wind', () => {
  const s = defaults()
  s.actor.wind.Wind = 0
  for (const x of [-1, -0.29, 0, 0.57, 1]) {
    s.actor.wind.CrownLift = x
    s.camera.yaw += 45
    assert.deepEqual(decode(encode(s)), s)
  }
  assert.equal(decode('CrownLift=-7').actor.wind.CrownLift, -1)
  assert.equal(decode('CrownLift=3').actor.wind.CrownLift, 1)
  assert.equal(defaults().actor.wind.CrownLift, 0)
})

test('both hair layers move on the skull and return to the exact pose after a reset', async (t) => {
  const home = new URL('../public/', import.meta.url)
  const prior = { document: globalThis.document, fetch: globalThis.fetch }
  globalThis.document = { baseURI: home.href }
  globalThis.fetch = async url => {
    assert(new URL(url).href.startsWith(home.href))
    return new Response(await readFile(new URL(url)))
  }
  t.after(() => {
    globalThis.fetch = prior.fetch
    if (prior.document) globalThis.document = prior.document
    else delete globalThis.document
  })
  const m = await createActor()
  t.after(() => m.dispose())
  const { blocks } = await readPack('surface/hair.bin')
  const actor = defaults().actor
  actor.outfit.suit = 'yoga'
  actor.animate = actor.autoBlink = false
  actor.wind.Wind = 0
  const sample = async amount => {
    actor.wind.CrownLift = amount
    await m.setActor(actor)
    m.update(0, 0, 0)
    const maps = new Map()
    for (const s of m.surfaces) {
      if (s.mesh.visible) maps.set(s.id, s.mesh.geometry.attributes.position.array.slice())
    }
    return maps
  }
  for (const pose of ['Tree', 'Goddess', 'Triangle', 'Warrior3']) {
    actor.pose = pose
    const base = await sample(0)
    const low = await sample(-1)
    const high = await sample(1)
    const reset = await sample(0)
    for (const [id, p] of base) {
      assert.deepEqual(reset.get(id), p, id + ' reset')
      if (!['p39', 'p40'].includes(id)) {
        assert.deepEqual(high.get(id), p, id + ' must stay fixed')
        assert.deepEqual(low.get(id), p, id + ' must stay fixed')
        continue
      }
      const q = blocks[id + '.position']
      const offsets = crownGuide(q)
      let peak = 0, mobile = 0
      for (let i = 0; i < p.length; i += 3) {
        const radius = Math.hypot(offsets[i], offsets[i + 1], offsets[i + 2])
        if (q[i + 1] < -0.091 || q[i + 2] < 1.566) assert.equal(radius, 0)
        const dist = arr => Math.hypot(arr[i] - p[i], arr[i + 1] - p[i + 1], arr[i + 2] - p[i + 2])
        assert(Math.abs(dist(low.get(id)) - radius) < 0.000001)
        assert(Math.abs(dist(high.get(id)) - radius) < 0.000001)
        if (radius > 0.0001) mobile++
        peak = Math.max(peak, radius)
      }
      assert(peak > 0.005 && peak < 0.012)
      assert(mobile > 2500)
    }
  }
})
