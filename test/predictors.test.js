import { test } from 'node:test'
import assert from 'node:assert/strict'
import { undoPredictor } from '../src/pack.js'

function reference(raw, step, order, groups) {
  const size = raw.BYTES_PER_ELEMENT
  const data = new DataView(raw.slice().buffer)
  const read = (i) => data['getUint' + size * 8](i * size, true)
  const write = (i, x) => data['setUint' + size * 8](i * size, x, true)
  if (step)
    for (let n = 0; n < order; n++)
      for (let i = raw.length - 1; i >= step; i--) write(i, read(i) - read(i - step))
  const output = []
  for (let k = 0; k < size; k++)
    for (let c = 0; c < groups; c++)
      for (let i = c; i < raw.length; i += groups) output.push(data.getUint8(i * size + k))
  return Uint8Array.from(output)
}
const fail = () => { throw new Error('bad predictor') }

test('restore compressed 8/16/32 bit mesh components and float bit patterns', () => {
  for (const Type of [Uint8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array]) {
    const original = Type.from({ length: 336 }, (_, i) => Math.sin(i) * 0x7fffffff)
    if (Type === Float32Array) original.set([0, -0, 1 / 3, 1e-44, -1e-41, 1.6323, -0.0021])
    for (const step of [0, 1, 2, 3, 16, 42]) {
      for (const order of [1, 2]) {
        for (const groups of [1, 2, 3, 7, 16]) {
          const encoded = reference(original, step, order, groups)
          const restored = undoPredictor(encoded, Type, [step, order, groups], fail)
          assert.deepEqual(Buffer.from(restored.buffer), Buffer.from(original.buffer))
          if (groups === 1 && order === 1)
            assert.deepEqual(undoPredictor(encoded, Type, step, fail), original)
        }
      }
    }
  }
})

test('reject unsupported order, truncated planes, invalid stride and invalid channel count', () => {
  const bytes = new Uint8Array(12)
  for (const bad of [[1, 7, 1], [1, 1, 2], [4, 1, 1], [-1, 1, 1], [1, 1, 0], [1, 1, 19], null])
    assert.throws(() => undoPredictor(bytes, Float32Array, bad, fail), /bad predictor/)
})
