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

test('manual hands, lips and cuff corrections use only the matching tracks', () => {
  const state = decode('#c=Warrior&s=1&set=yoga&w=0&l=fist&Spread=0.15').actor
  const { key, exercise, manualLips, urls } = planLook(state, manifest, false)
  assert.equal(key, 'WarriorShort')
  assert(exercise && manualLips)
  assert(!urls['support'])
  assert(!urls['voice'])
  assert(!urls['cuffs'])
  assert.equal(urls.action, 'takes/WarriorShort/rig.bin')
  assert.equal(urls.face, 'expressions.bin')
  assert.equal(urls.hands, 'gestures.bin')
  state.outfit.watch = true
  assert.equal(planLook(state, manifest, true).urls.cuffs, 'takes/WarriorShort/cuffs.bin')
})

test('switching a yoga camera never requests another performance', () => {
  for (const name of rituals) {
    const plan = (az) => planLook(decode('#p=' + name + '&az=' + az + '&set=yoga&w=0').actor, manifest, true)
    assert.deepEqual(plan(0), plan(145))
    assert(!plan(45).urls.face)
    assert(!plan(45).urls.cuffs)
  }
})
