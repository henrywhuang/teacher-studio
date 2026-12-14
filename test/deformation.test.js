import test from 'node:test'
import assert from 'node:assert/strict'
import { adjacency, fibreRings, prepareNormalSupport, localNormals } from '../src/deform/adjacency.js'
import { createDeformer } from '../src/deform/index.js'

function surface(id, positions, indices, area = 'head') {
  const mesh = {
    geometry: {
      attributes: {
        position: { count: positions.length / 3, array: new Float32Array(positions) },
        normal: { array: new Float32Array(positions.length) },
      },
      index: { array: new Uint16Array(indices) },
    },
  }
  return { id, area, mesh }
}

test('every incident triangle keeps winding and input order at each corner', () => {
  const patch = surface('patch', [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3])
  const { meta, pairs, maxBone, fine } = adjacency(patch, new Uint8Array([0, 1, 5, 3]), 17)
  assert.equal(maxBone, 5)
  assert.equal(fine, false)
  assert.deepEqual([...meta.filter((v, i) => i % 2 === 0)], [17, 19, 20, 22])
  assert.deepEqual(
    [...meta.filter((v, i) => i % 2 === 1)].map((x) => x & 255),
    [2, 1, 2, 1],
  )
  assert.deepEqual(
    [...pairs].map((q) => [q & 65535, q >>> 16]),
    [
      [1, 2],
      [2, 3],
      [2, 0],
      [0, 1],
      [3, 0],
      [0, 2],
    ],
  )
  assert.throws(() => adjacency(patch, new Uint8Array(3)))
  const broken = surface('bad', [0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 4])
  assert.throws(() => adjacency(broken, new Uint8Array(3)))
})

test('triangular filaments in a mixed sweep preserve their own ring origins', () => {
  const indices = []
  function sweep(base, sides) {
    for (let k = 0; k < sides; k++) {
      const a = base + k,
        b = base + ((k + 1) % sides)
      indices.push(a, b, b + sides, a, b + sides, a + sides)
    }
  }
  sweep(0, 4)
  sweep(8, 3)
  sweep(11, 3)
  const rings = fibreRings('fringe', indices, 17)
  assert.deepEqual([...rings.slice(0, 8)], Array(8).fill(65535))
  assert.deepEqual([...rings.slice(8)], [8, 8, 8, 11, 11, 11, 14, 14, 14])
  assert.equal(fibreRings('head', indices, 17), null)
  assert.equal(fibreRings('crown', indices.slice(0, -1), 17), null)
})

test('a cancelled area sum uses the same adjacent normal on both backends', () => {
  const folded = surface('turn', [0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 2, 0, 1, 0, 0], [0, 1, 2, 0, 3, 4])
  const { meta, repaired } = adjacency(folded, new Uint8Array(5))
  assert.equal(repaired, 1)
  assert.equal(meta[0] >>> 31, 1)
  const donor = meta[0] & 65535
  assert.ok(donor > 0)
  const normal = folded.mesh.geometry.attributes.normal.array
  normal.set([0, 0, 1], donor * 3)
  prepareNormalSupport(folded)()
  assert.deepEqual([...normal.slice(0, 3)], [0, 0, 1])
})

test('static poses, in-place edits and wind reuse the same GPU slots without stale data', async (t) => {
  // Exercise queue scheduling without requiring a browser or a GPU in CI.
  const oldFlags = globalThis.GPUBufferUsage,
    oldStage = globalThis.GPUShaderStage
  globalThis.GPUBufferUsage = { STORAGE: 1, UNIFORM: 2, COPY_DST: 4, COPY_SRC: 8, VERTEX: 16 }
  globalThis.GPUShaderStage = { COMPUTE: 4 }
  t.after(() => {
    if (oldFlags === undefined) delete globalThis.GPUBufferUsage
    else globalThis.GPUBufferUsage = oldFlags
    if (oldStage === undefined) delete globalThis.GPUShaderStage
    else globalThis.GPUShaderStage = oldStage
  })
  let dispatches = 0
  const writes = []
  const device = {
    createShaderModule: () => ({}),
    createBindGroupLayout: () => ({}),
    createPipelineLayout: () => ({}),
    createComputePipelineAsync: async () => ({}),
    createBindGroup: () => ({}),
    createBuffer: (desc) => ({ ...desc, destroy() {} }),
    queue: {
      writeBuffer(buffer, off, data, at = 0, n = data.byteLength) {
        assert.ok(off >= 0 && off + n <= buffer.size)
        writes.push({ label: buffer.label, off, n })
      },
    },
  }
  const encoder = {
    beginComputePass: () => ({
      setPipeline() {},
      setBindGroup() {},
      dispatchWorkgroups() {
        dispatches++
      },
      end() {},
    }),
  }
  const solver = await createDeformer(device, { source: '' })
  t.after(() => solver.dispose())
  const vertices = [0, 0, 1, 1, 0, 1, 0, 1, 1],
    tri = [0, 1, 2]
  const head = surface('face', vertices, tri),
    hair = surface('tips', vertices, tri, 'fringe')
  const a = solver.attach(head, new Uint8Array(3)),
    b = solver.attach(hair, new Uint8Array(3))
  assert.equal(a.vertex, b.vertex)
  assert.equal(b.offset, 3 * 40)
  const M = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
  const wind = { Wind: 1, Heading: 90, Tempo: 1, Drape: 1, LockGuide: 1, Fan: 0.75 }
  const submit = (time = 0) => {
    solver.begin(M, wind, time, 0.75)
    solver.move(head, a.working)
    solver.move(hair, b.working)
    return solver.encode(encoder)
  }
  assert.equal(submit(), true)
  assert.equal(dispatches, 2)
  assert.equal(solver.stats.positionBytes, 72)
  assert.equal(writes.filter((r) => r.label.endsWith('joint space')).length, 1)
  assert.equal(submit(), false)
  assert.equal(solver.stats.uploadBytes, 0)
  a.working[2] += 0.2
  assert.equal(submit(), true)
  assert.equal(solver.stats.positionBytes, 36)
  assert.equal(submit(1), true)
  assert.equal(submit(2), true)
  assert.equal(solver.stats.positionBytes, 0)
  assert.equal(solver.stats.uploadBytes, 32)
  // A previously hidden surface must catch up to a newer rig on re-entry.
  M[3] = 0.35
  solver.begin(M, wind, 2, 0.75)
  solver.move(hair, b.working, false)
  assert.equal(solver.encode(encoder), true)
  solver.begin(M, wind, 2, 0.75)
  solver.move(head, a.working, false)
  assert.equal(solver.encode(encoder), true)
  assert.equal(solver.stats.positionBytes, 0)
  // A seam-solved part can switch modes even if its floats did not change.
  solver.move(head, a.working, true, true)
  assert.equal(solver.encode(encoder), true)
  assert.equal(solver.get(head).offset, 0)
  assert.equal(solver.encode(encoder), false)
})

test('only rigidly attached fine facial fibres transport their local normals', () => {
  const carried = new Uint8Array([5, 5, 5])
  const blended = new Uint8Array([5, 5, 4])
  for (const area of ['brow', 'lash']) {
    assert(localNormals({ area }, carried))
    assert(!localNormals({ area }, blended))
  }
  for (const area of ['fringe', 'head', 'ponytail', 'hand', 'coat'])
    assert(!localNormals({ area }, carried))
})
