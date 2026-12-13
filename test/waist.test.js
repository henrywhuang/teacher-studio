import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Quaternion, Vector3 } from 'three'
import { createActor } from '../src/actor.js'
import { defaults } from '../src/model.js'
import { readPack } from '../src/pack.js'

test('the ivory shirt stays tucked as the waist turns and the stance changes', async (t) => {
  const root = new URL('../public/', import.meta.url)
  const original = { fetch: globalThis.fetch, document: globalThis.document }
  globalThis.document = { baseURI: root.href }
  globalThis.fetch = async (url) => {
    const path = new URL(url)
    assert(path.href.startsWith(root.href))
    return new Response(await readFile(path))
  }
  t.after(() => {
    globalThis.fetch = original.fetch
    if (original.document) globalThis.document = original.document
    else delete globalThis.document
  })
  const scene = JSON.parse(await readFile(new URL('assets/scene.json', root)))
  const pelvis = scene.bones.indexOf('Pelvis') * 7
  assert(pelvis >= 0)
  const { blocks } = await readPack('surface/ivory.bin')
  const base = blocks['p93.position']
  const indices = []
  for (const [v, bone] of blocks['p93.bone'].entries()) {
    if (bone <= 3 && base[3 * v + 2] <= 1.037) indices.push(v * 3)
  }
  assert(indices.length >= 350)
  const model = await createActor()
  t.after(() => model.dispose())
  const a = defaults().actor
  a.animate = a.autoBlink = false
  a.wind.Wind = 0
  const point = new Vector3()
  const poses = ['Rest', 'Mountain', 'Tree', 'Star', 'Warrior', 'WarriorShort',
    'Warrior3', 'Goddess', 'Triangle', 'Chair', 'SideBend']
  for (const name of poses) {
    const { blocks: pose } = await readPack('poses/' + name + '.bin')
    const rotation = new Quaternion().fromArray(pose.rig, pelvis).normalize().invert()
    const translation = new Vector3().fromArray(pose.rig, pelvis + 4)
    a.shortStep = name === 'WarriorShort'
    a.pose = a.shortStep ? 'Warrior' : name
    for (const pants of ['navy', 'grey']) {
      Object.assign(a.outfit, { suit: '', top: 'ivory', pants })
      await model.setActor(a)
      model.update(0, 0, 0)
      const top = model.surfaces.find((s) => s.id === 'p93')
      assert(top.mesh.visible)
      const positions = top.mesh.geometry.attributes.position.array
      for (const offset of indices) {
        point.fromArray(positions, offset).sub(translation).applyQuaternion(rotation)
        // Check in pelvis coordinates, even when the whole body pitches.
        // The rear panel may follow the trousers in depth under load.
        assert(Math.abs(point.x - base[offset]) < 0.00001, name + ' lateral')
        assert(Math.abs(point.z - base[offset + 2]) < 0.00001, name + ' vertical')
        const dy = point.y - base[offset + 1]
        assert(dy >= -0.00001 && dy < (base[offset + 1] <= 0.004 ? 0.00001 : 0.004), name + ' depth')
      }
    }
  }
})
