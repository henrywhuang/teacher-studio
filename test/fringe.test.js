import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createActor } from '../src/actor.js'
import { encode, decode, defaults, poses, sequences, tops, suits } from '../src/model.js'
import { fringeGuide, fringeTravel, travelScale } from '../src/fringe.js'
import { clearance } from '../src/fringe-limits.js'
import { ringChanges } from '../src/fringe-data.js'
import { readPack } from '../src/pack.js'

test('the cheek lock setting is a bounded independent part of a shared look', () => {
  const s = defaults()
  assert.equal(s.actor.wind.FringeTaper, 0)
  assert(!encode(s).includes('FringeTaper'))
  s.actor.wind.CrownLift = -0.45
  for (const amount of [0, 0.25, 0.5, 0.75, 1]) {
    s.actor.wind.FringeTaper = amount
    assert.deepEqual(decode(encode(s)), s)
  }
  assert.equal(decode('FringeTaper=25').actor.wind.FringeTaper, 1)
  assert.equal(decode('FringeTaper=-1').actor.wind.FringeTaper, 0)
  assert.throws(() => fringeGuide('p43', new Float32Array(1)))
})

test('every top and motion has camera-independent travel, including short stance', () => {
  const all = [...Object.keys(tops), ...Object.keys(suits)]
  const visited = new Set()
  for (const [choices, moving] of [[poses, false], [sequences, true]]) {
    for (const id of [...Object.keys(choices), 'WarriorShort']) {
      const count = moving ? sequences[id === 'WarriorShort' ? 'Warrior' : id].frames : 1
      for (const top of all) {
        const sample = fringeTravel(id, top, moving)
        const tag = (moving ? 'take-' : '') + id + '-' + top
        visited.add(tag)
        const first = sample(0).slice()
        let prior = first
        for (let n = 0; n < count; n += 0.5) {
          const limits = sample(n).slice()
          for (let h = 0; h < 2; h++) {
            assert(limits[h] > .0005 && limits[h] <= .0301, tag)
            assert(limits[h + 2] >= 0 && limits[h + 2] < .0241)
            assert(Math.abs(limits[h + 2] - prior[h + 2]) < .00051, tag)
          }
          prior = limits
        }
        assert.deepEqual(sample(0), first)
      }
    }
  }
  assert.deepEqual(visited, new Set(Object.keys(clearance)))
})

test('gentle motion passes unchanged, stronger gusts approach the measured limit smoothly', () => {
  for (const radius of [.001, .004, .012, .027]) {
    let prior = 0
    for (let n = 0; n < 500; n++) {
      const dist = n * radius / 100
      const scale = travelScale(.6 * dist, -.8 * dist, 0, radius)
      if (dist <= radius / 2) {
        assert.equal(travelScale(dist, 0, 0, radius), 1)
        // At the boundary .6² + .8² may round just above one.
        assert(Math.abs(scale - 1) <= 4 * Number.EPSILON)
      }
      assert(scale * dist >= prior && scale * dist <= radius)
      assert(scale * dist - prior < radius * .01001)
      prior = scale * dist
    }
  }
})

test('the moving shoulder supports the locks even when its peak falls between knots', () => {
  const point = fringeTravel('Point', 'form', true)
  const elsewhere = fringeTravel('Point', 'coat', true)
  // Frame 87 of the 121-frame take. Nearby frames 85 and 91 alone
  // underestimate how far the sleeve rises as the arm comes back.
  const peak = point(86).slice()
  assert(peak[2] >= .0115 && peak[2] < .0161)
  assert.equal(peak[3], 0)
  assert.equal(elsewhere(86)[2], 0)
  assert.equal(point(120)[2], 0)
  for (let n = 6; n < 120; n += 6) {
    const left = point(n - .1)[2], mid = point(n)[2], right = point(n + .1)[2]
    assert(Math.abs(left + right - 2 * mid) < 2e-6)
  }
  assert.deepEqual(point(86), peak)
})

test('only the free ends move, and the neutral pose is recoverable after skinning', async t => {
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
  const player = await createActor()
  t.after(() => player.dispose())
  const { blocks } = await readPack('surface/hair.bin')
  const offsets = {}
  for (const [id, guides, long, skip, step] of [
    ['p43', 19, 12, 1, 2],
    ['p44', 329, 252, 6, 3],
  ]) {
    const { width, vertices } = ringChanges[id]
    const d = (offsets[id] = fringeGuide(id, blocks[id + '.position']))
    let changed = 0
    const length = 72 / step + 1
    for (let i = 0; i < vertices; i++) {
      const ring = Math.floor(i / width)
      const strand = (Math.floor(ring / length) * skip) % guides
      const moved = Math.hypot(d[3 * i], d[3 * i + 1], d[3 * i + 2])
      assert(Number.isFinite(moved) && moved < 0.020)
      if (strand >= long || (ring % length) * step < 43) assert.equal(moved, 0)
      if (moved > 0) changed++
    }
    assert.equal(changed, id === 'p43' ? 3960 : 2520)
  }

  const actor = defaults().actor
  actor.animate = actor.autoBlink = false
  actor.wind.Wind = 0
  const sample = async amount => {
    actor.wind.FringeTaper = amount
    await player.setActor(actor)
    player.update(0, 0, 0)
    return new Map(player.surfaces.filter(s => s.mesh.visible).map(s =>
      [s.id, s.mesh.geometry.attributes.position.array.slice()]))
  }
  for (const pose of ['Portrait', 'Tree', 'Goddess', 'Warrior3']) {
    actor.pose = pose
    actor.outfit.suit = pose === 'Portrait' ? '' : 'yoga'
    const zero = await sample(0)
    const half = await sample(0.5)
    const full = await sample(1)
    const back = await sample(0)
    for (const [id, start] of zero) {
      assert.deepEqual(back.get(id), start, id + ' reset')
      if (!offsets[id]) {
        assert.deepEqual(full.get(id), start, id + ' unaffected')
        continue
      }
      const end = full.get(id), middle = half.get(id)
      let peak = 0
      for (let i = 0; i < start.length; i++) {
        assert(Math.abs(2 * middle[i] - start[i] - end[i]) < 1e-6)
        peak = Math.max(peak, Math.abs(start[i] - end[i]))
      }
      assert(peak > .004 && peak < .020, id)
    }
  }
})
