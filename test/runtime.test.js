import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createActor } from '../src/actor.js'
import { defaults } from '../src/model.js'

test('clip and outfit changes keep the same articulated face and hands', async (t) => {
  const root = new URL('../public/', import.meta.url)
  globalThis.document = { baseURI: root.href }
  const loaded = new Set()
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url) => {
    const f = new URL(url)
    f.search = ''
    assert(f.href.startsWith(root.href))
    loaded.add(f.href.slice(root.href.length))
    return new Response(await readFile(f))
  }
  t.after(() => {
    globalThis.fetch = originalFetch
    delete globalThis.document
  })
  const model = await createActor()
  t.after(() => model.dispose())
  const pose = defaults().actor
  pose.animate = false
  pose.wind.Wind = 0
  const get = (key) => model.surfaces.find((s) => s.id === key).mesh.geometry.attributes.position.array
  async function frame(at = 0) {
    await model.setActor(pose)
    model.update(at, 0, 0)
  }
  function difference(a, b) {
    assert.equal(a.length, b.length)
    let m = 0
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]))
    return m
  }
  assert(!loaded.has('assets/expressions.bin'))
  const neutral = get('p0').slice()
  pose.viseme = 'A'
  await frame()
  assert(difference(get('p0'), neutral) > 0.005)
  pose.viseme = null
  pose.pose = 'Goddess'
  pose.outfit.suit = 'yoga'
  pose.outfit.watch = false
  await frame()
  const wrist = get('p89').slice(),
    face = get('p0').slice()
  pose.outfit.watch = true
  await frame()
  assert(!loaded.has('assets/cuffs.bin'))
  assert.equal(difference(get('p89'), wrist), 0)
  assert.equal(difference(get('p0'), face), 0)
  pose.outfit.suit = ''
  pose.outfit.top = 'knit'
  await frame()
  const sleeve = get('p94')
  const ix = model.surfaces.find((s) => s.id === 'p94').mesh.geometry.index.array
  let edge = 0
  for (let j = 0; j < ix.length; j++) {
    const u = 3 * ix[j],
      v = 3 * ix[j % 3 === 2 ? j - 2 : j + 1]
    edge = Math.max(
      edge,
      Math.hypot(sleeve[u] - sleeve[v], sleeve[u + 1] - sleeve[v + 1], sleeve[u + 2] - sleeve[v + 2]),
    )
  }
  assert(edge < 0.105)
  pose.pose = 'Front'
  pose.outfit.top = 'coat'
  pose.clip = 'Speech'
  await frame(0)
  const rest = get('p0').slice()
  await frame(126 / 215)
  assert(difference(get('p0'), rest) > 0.005)
  const teeth = get('p17').slice()
  pose.face['Blink.L'] = 1
  await frame(126 / 215)
  assert.equal(difference(get('p17'), teeth), 0)
  for (const s of model.surfaces)
    if (s.mesh.visible) {
      const p = s.mesh.geometry
      assert(p.attributes.position.array.every(Number.isFinite), s.id)
      assert(p.attributes.normal.array.every(Number.isFinite), s.id)
    }
})
