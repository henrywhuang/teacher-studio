import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poseSampler, sampleRows } from '../src/kinematics.js'

const close = (a, b) => {
  assert.equal(a.length, b.length)
  for (let i = 0; i < a.length; i++)
    assert.ok(Math.abs(a[i] - b[i]) < 2e-6, [i, a[i], b[i]].join(' '))
}
const map = (m, k, x, y, z) =>
  [0, 4, 8].map(j => {
    const i = k * 12 + j
    return m[i] * x + m[i + 1] * y + m[i + 2] * z + m[i + 3]
  })

test('a hand rotating about its carpus keeps the wrist and the finger root joined', () => {
  const joints = [[-1, 0, 0, 0], [0, 1, 0, 0], [1, 2, 0, 0]]
  const sample = poseSampler(joints, 3), a = Math.SQRT1_2
  const source = new Float32Array([
    0, 0, 0, 1, 0, 0, 0,  0, 0, 0, 1, 0, 0, 0,  0, 0, 0, 1, 0, 0, 0,
    0, 0, a, a, 2, 0, 0,  0, 0, -1, 0, 3, 1, 0,  0, 0, 1, 0, 3, 1, 0,
  ])
  const before = source.slice(), m = new Float32Array(36), keyed = m.slice()
  for (const f of [0, 1, .5, .25, .75, 1, .3, .5, 0]) {
    sample(m, source, f)
    close(map(m, 0, 1, 0, 0), map(m, 1, 1, 0, 0))
    close(map(m, 1, 2, 0, 0), map(m, 2, 2, 0, 0))
    if (f === .5) close(map(m, 2, 2, 0, 0), [1+a, 1+a, 0])
    if (Number.isInteger(f)) {
      sampleRows(keyed, source, f, 3)
      assert.deepEqual(m, keyed)
    }
  }
  assert.deepEqual(source, before)
})

test('changing tracks and scrubbing preserve independent child translations', () => {
  const sample = poseSampler([[-1, 0, 0, 0], [0, .2, .3, .4]], 2)
  const make = delta => new Float32Array([0, 1, 2, 3].flatMap(i => [
    0, 0, 0, 1, i, 0, 0,    0, 0, 0, 1, i, i * delta, 0,
  ]))
  const a = make(.02), b = make(-.015), out = new Float32Array(24)
  for (const [track, delta] of [[a, .02], [b, -.015], [a, .02]]) {
    for (const frame of [.75, 1.5, 2.25, 2.5, .125, 2.5]) {
      sample(out, track, frame)
      close(map(out, 1, .2, .3, .4), [.2 + frame, .3 + delta * frame, .4])
    }
  }
})

test('a broken parent order or nonfinite joint is rejected', () => {
  assert.throws(() => poseSampler([[0, 0, 0, 0]], 1))
  assert.throws(() => poseSampler([[-1, 0, 0, NaN]], 1))
  assert.throws(() => poseSampler([[-1, 0, 0, 0]], 2))
})

test('the six shipped lessons keep hands connected and lift the thumb on the intended side', async t => {
  const { readFile } = await import('node:fs/promises')
  const { readPack } = await import('../src/pack.js')
  const { lessons } = await import('../src/model.js')
  const { Vector3 } = await import('three')
  const base = new URL('../public/', import.meta.url)
  globalThis.document = { baseURI: base.href }
  t.after(() => { delete globalThis.document })
  t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(url)))
  const { joints, bones } = JSON.parse(await readFile(new URL('assets/scene.json', base)))
  assert.equal(joints.length, bones.length)
  const m = new Float32Array(joints.length * 12)
  const sample = poseSampler(joints, bones.length)
  const offsets = joints.map(row => row.slice(1))
  const limbs = bones.flatMap((name, i) =>
    /^(Clavicle|UpperArm|Forearm|Hand|Thumb|Index|Middle|Ring|Little)\./.test(name) ? [i] : [])
  const point = name => {
    const i = bones.indexOf(name)
    return new Vector3(...map(m, i, ...offsets[i]))
  }
  assert.equal(limbs.length, 46)
  let total = 0
  for (const [name, { frames }] of Object.entries(lessons)) {
    const { blocks } = await readPack('takes/' + name + '/rig.bin')
    const previous = {}
    for (let f = 0; f < frames - .5; f += .5) {
      sample(m, blocks.rig, f)
      total++
      for (const i of limbs) {
        const p = map(m, i, ...offsets[i]), q = map(m, joints[i][0], ...offsets[i])
        assert.ok(Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]) < 0.000005, name + ' ' + bones[i] + ' @' + f)
      }
      for (const side of ['.R', '.L']) {
        if (name !== 'Explain' && !(name === 'Encourage' && side === '.R')) continue
        const long = point('Middle.1'+side).sub(point('Hand'+side)).normalize()
        const across = point('Index.1'+side).sub(point('Little.1'+side))
        const radial = across.addScaledVector(long, -across.dot(long)).normalize()
        assert.ok(radial.z > 0, name + side + ' inverted at ' + f)
        if (previous[side]) assert.ok(radial.dot(previous[side]) > .99, name + side + ' jumped at ' + f)
        previous[side] = radial
      }
    }
  }
  assert.equal(total, 1350)
})
