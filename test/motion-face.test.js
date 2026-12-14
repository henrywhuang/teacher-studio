import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createActor } from '../src/actor.js'
import { defaults, enterClip, sequences } from '../src/model.js'
import { target } from '../src/diction/score.js'

async function stage(t) {
  const base = new URL('../public/', import.meta.url)
  const requested = []
  const previous = globalThis.fetch
  globalThis.document = { baseURI: base.href }
  globalThis.fetch = async url => {
    const u = new URL(url)
    assert(u.href.startsWith(base.href))
    requested.push(u.pathname)
    return new Response(await readFile(u))
  }
  const actor = await createActor()
  t.after(() => {
    actor.dispose()
    delete globalThis.document
    globalThis.fetch = previous
  })
  return {
    actor,
    requested,
    array: id => actor.surfaces.find(s => s.id === 'p' + id).mesh.geometry.attributes.position.array
  }
}

test('ordinary gestures retain the lip opening measured in the master timeline without manual sliders', async t => {
  const { actor, requested, array } = await stage(t)
  // Blender lip-margin measurements in the local head frame, millimetres.
  for (const [clip, frame, reference] of [
    ['Jump', 38, 1.91152], ['Explain', 74, 4.26364], ['Wave', 42, 3.30836],
    ['Encourage', 35, 2.57307], ['Point', 40, 0], ['Walk', 17, 0]
  ]) {
    const state = defaults()
    enterClip(state, clip)
    state.actor.animate = state.actor.autoBlink = false
    await actor.setActor(state.actor)
    const tick = actor.update(frame / (sequences[clip].frames - 1), frame / 30, 0)
    const up = tick.points.up.toArray()
    const a = array(3)
    let gap = 0
    for (let j = 0; j < 3; j++) {
      gap += (a[42*3+j] + a[43*3+j] - a[130*3+j] - a[129*3+j]) * up[j] * 500
    }
    assert(Math.abs(gap - reference) < .01, clip + ' gap ' + gap)
  }
  assert.equal(requested.filter(p => p.endsWith('/eyes.bin')).length, 1)
  assert(!requested.some(p => p.endsWith('/expressions.bin') || p.endsWith('/oral.bin')))
  const override = defaults().actor
  override.face.Jaw = .72
  await actor.setActor(override)
  assert.equal(requested.filter(p => p.endsWith('/expressions.bin')).length, 1)
})

test('one eye can close over a smile without relaxing the other waterline or its lashes', async t => {
  const { actor, array } = await stage(t)
  const state = defaults().actor
  Object.assign(state, { pose:'Front', animate:false, autoBlink:false })
  const pose = async (controls, speech) => {
    state.face = controls
    state.diction = speech
    const reading = speech ? { ...target('|'), Jaw:0, Spread:0, Funnel:0, Smile:controls.Smile } : null
    await actor.setActor(state)
    actor.update(0,0,0,reading)
    return Object.fromEntries([31,33,36,38].map(i => [i,array(i).slice()]))
  }
  function difference(a,b) {
    let d = 0
    for (let i = 0; i < a.length; i+=3)
      d = Math.max(d, Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]))
    return d * 1000
  }
  for (const speech of [false,true]) {
    for (const side of ['L','R']) {
      const close = { ['Blink.'+side]:1, Smile:0, GazeY:.45 }
      const base = await pose(close,speech)
      const smiling = await pose({ ...close, Smile:.55 },speech)
      const lookingDown = await pose({ ...close, Smile:.55, GazeY:-.5 },speech)
      for (const [key, ids] of [['R',[31,33]],['L',[36,38]]]) {
        for (const i of ids) {
          const lift = difference(base[i],smiling[i])
          const follow = difference(smiling[i],lookingDown[i])
          if (side === key) {
            assert(lift < .02 && follow < .02, [i,'closed',lift,follow])
          } else {
            assert(lift > .45 && follow > .15, [i,'open',lift,follow])
          }
        }
      }
    }
  }
})
