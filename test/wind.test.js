import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Quaternion, Vector3 } from 'three'
import { createActor } from '../src/actor.js'
import { defaults } from '../src/model.js'
import { readPack } from '../src/pack.js'

test('the tail can swing, but an inward gust respects the moving upper back', async (t) => {
  const root = new URL('../public/', import.meta.url)
  const prior = { fetch: globalThis.fetch, document: globalThis.document }
  globalThis.document = { baseURI: root.href }
  globalThis.fetch = async (url) => {
    const path = new URL(url)
    assert(path.href.startsWith(root.href))
    return new Response(await readFile(path))
  }
  t.after(() => {
    globalThis.fetch = prior.fetch
    if (prior.document) globalThis.document = prior.document
    else delete globalThis.document
  })
  const model = await createActor()
  t.after(() => model.dispose())
  const scene = JSON.parse(await readFile(new URL('assets/scene.json', root)))
  const thorax = scene.bones.indexOf('Thorax') * 7
  assert(thorax >= 0)
  const actor = defaults().actor
  actor.wind.Tempo = 1
  actor.wind.Fan = 0.75
  actor.wind.Drape = 1
  actor.autoBlink = false
  const p = new Vector3()
  const r = new Vector3()
  let seconds = 0
  for (const name of ['Rest', 'WarriorShort', 'Chair', 'Triangle', 'Warrior3']) {
    const { blocks } = await readPack('poses/' + name + '.bin')
    const origin = new Vector3().fromArray(blocks.rig, thorax + 4)
    const back = new Vector3(0, 1, 0).applyQuaternion(new Quaternion().fromArray(blocks.rig, thorax).normalize())
    actor.pose = name === 'WarriorShort' ? 'Warrior' : name
    actor.shortStep = name === 'WarriorShort'
    actor.animate = false
    actor.wind.Wind = 0
    await model.setActor(actor)
    model.update(0, seconds, 0)
    const locks = model.surfaces.filter((s) => s.area === 'ponytail')
    assert.equal(locks.length, 2)
    const positions = (s) => s.mesh.geometry.attributes.position.array
    const rest = locks.map((s) => positions(s).slice())
    actor.animate = true
    actor.wind.Wind = 1
    let peak = 0
    for (const angle of [-90, 0, 90]) {
      actor.wind.Heading = angle
      await model.setActor(actor)
      for (let k = 0; k < 12; k++) {
        seconds += 0.1
        model.update(0, seconds, 0.1)
        for (const [i, s] of locks.entries()) {
          const a = positions(s)
          for (let v = 0; v < a.length; v += 51) {
            p.fromArray(a, v)
            r.fromArray(rest[i], v)
            peak = Math.max(peak, p.distanceTo(r))
            const base = r.sub(origin).dot(back)
            const current = p.sub(origin).dot(back)
            assert(current >= Math.min(base, 0.116) - 0.00211, name)
          }
        }
      }
    }
    assert(peak > 0.01, name + ' wind is not moving the tips')
  }
})
