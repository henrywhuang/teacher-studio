import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planLook } from '../src/resources.js'
import { defaults, rituals, decode } from '../src/model.js'

const manifest = JSON.parse(readFileSync(new URL('../public/assets/scene.json', import.meta.url)))
test('first request fetches the selected wardrobe, pose, and eyes without dialogue or other clothes', () => {
  const { urls } = planLook(defaults().actor, manifest, true)
  assert.deepEqual(new Set(Object.values(urls)), new Set([
    'poses/Portrait.bin', 'eyes.bin', 'surface/core.bin', 'surface/hair.bin',
    'surface/coat.bin', 'surface/watch.bin', 'surface/grey.bin', 'support.bin', manifest.atlas,
  ]))
})

test('manual hands and lips load their tracks independently from clothing', () => {
  const state = decode('#c=Warrior&s=1&set=yoga&w=0&l=fist&Spread=0.15').actor
  const { key, manualLips, urls } = planLook(state, manifest, false)
  assert.equal(key, 'WarriorShort')
  assert(manualLips)
  assert(!urls['support'])
  assert(!urls['voice'])
  assert(!urls['cuffs'])
  assert.equal(urls.action, 'takes/WarriorShort/rig.bin')
  assert.equal(urls.face, 'expressions.bin')
  assert.equal(urls.hands, 'gestures.bin')
  state.outfit.watch = true
  assert.equal(planLook(state, manifest, true).urls.cuffs, undefined)
})

test('switching a yoga camera never requests another performance', () => {
  for (const name of rituals) {
    const plan = (az) => planLook(decode('#p=' + name + '&az=' + az + '&set=yoga&w=0').actor, manifest, true)
    assert.deepEqual(plan(0), plan(145))
    assert(!plan(45).urls.face)
    assert(!plan(45).urls.cuffs)
  }
})

test('retry a truncated track once, never repeat a missing file', async t => {
  const { fetchAsset } = await import('../src/resources.js')
  const prior = globalThis.document
  globalThis.document = { baseURI: 'https://example.invalid/studio/' }
  t.after(() => {
    if (prior) globalThis.document = prior
    else delete globalThis.document
  })
  const options = []
  const f = t.mock.method(globalThis, 'fetch', async (url, config) => {
    if (url.pathname.endsWith('missing.bin')) return new Response(null, { status: 404 })
    options.push(config)
    if (options.length === 1)
      return { ok: true, arrayBuffer: async () => { throw new TypeError('network') } }
    return new Response(new Uint8Array([33]))
  })
  const buf = await fetchAsset('takes/Explain/rig.bin', 'arrayBuffer')
  assert.deepEqual([...new Uint8Array(buf)], [33])
  assert.deepEqual(options, [undefined, { cache: 'reload' }])
  await assert.rejects(fetchAsset('missing.bin', 'arrayBuffer'), /404/)
  assert.equal(f.mock.callCount(), 3)
})
