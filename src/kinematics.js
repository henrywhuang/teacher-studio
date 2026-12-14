import { Quaternion, Vector3 } from 'three'

const lerp = (a, b, t) => a + (b - a) * t

// Write a row-major 3x4 palette. Quaternions on a track can have either
// sign, so choose the short arc before interpolating their components.
export function sampleRows(out, array, frame, count) {
  const lo = Math.floor(frame),
    a = lo * count * 7,
    f = frame - lo
  const b = f ? a + count * 7 : a
  for (let k = 0; k < count; k++) {
    let i = a + 7 * k,
      j = b + 7 * k,
      h = 12 * k
    const dot =
      array[i] * array[j] +
      array[i + 1] * array[j + 1] +
      array[i + 2] * array[j + 2] +
      array[i + 3] * array[j + 3]
    const v = 1 - f,
      u = dot < 0 ? -f : f
    let x = v * array[i] + u * array[j],
      y = v * array[i + 1] + u * array[j + 1],
      z = v * array[i + 2] + u * array[j + 2],
      w = v * array[i + 3] + u * array[j + 3]
    const d = 2 / (x * x + y * y + z * z + w * w)
    out[h] = 1 - d * (y * y + z * z)
    out[h + 1] = d * (x * y - w * z)
    out[h + 2] = d * (x * z + w * y)
    out[h + 4] = d * (x * y + w * z)
    out[h + 5] = 1 - d * (x * x + z * z)
    out[h + 6] = d * (y * z - w * x)
    out[h + 8] = d * (x * z - w * y)
    out[h + 9] = d * (y * z + w * x)
    out[h + 10] = 1 - d * (x * x + y * y)
    out[h + 3] = lerp(array[i + 4], array[j + 4], f)
    out[h + 7] = lerp(array[i + 5], array[j + 5], f)
    out[h + 11] = lerp(array[i + 6], array[j + 6], f)
  }
}

// The recorded palette maps bind-space mesh coordinates to the world.
// An interpolated world-space translation lets the hand leave its parent's
// endpoint. Decode just two rows of time into local rotations and parent-
// relative joint positions. Animated root motion and jaw slides are retained.
export function poseSampler(joints, count) {
  if (!joints) return sampleRows
  if (joints.length !== count) throw Error('骨架與關節資料不符。')
  for (let k = 0; k < count; k++) {
    const row = joints[k]
    if (row.length !== 4 || !row.every(Number.isFinite) ||
        !Number.isInteger(row[0]) || row[0] < -1 || row[0] >= k)
      throw Error('關節順序錯誤。')
  }
  const q = new Quaternion(), inverse = new Quaternion(), p = new Vector3()
  const stride = count * 7
  const pair = new Float64Array(2 * stride), local = new Float64Array(count * 12)
  let source, start = -2
  function decode(rig, frame, dest) {
    const base = frame * stride
    for (let k = 0; k < count; k++) {
      const pivot = joints[k], parent = pivot[0]
      const i = base + k * 7, j = dest + k * 7
      q.fromArray(rig, i).normalize()
      p.fromArray(pivot, 1).applyQuaternion(q)
      p.x += rig[i + 4]
      p.y += rig[i + 5]
      p.z += rig[i + 6]
      if (parent !== -1) {
        const h = base + parent * 7
        inverse.fromArray(rig, h).normalize().conjugate()
        q.premultiply(inverse)
        p.x -= rig[h + 4]
        p.y -= rig[h + 5]
        p.z -= rig[h + 6]
        p.applyQuaternion(inverse)
      }
      q.toArray(pair, j)
      p.toArray(pair, j + 4)
    }
  }
  return function sample(out, rig, frame) {
    const nearest = Math.round(frame)
    if (Math.abs(frame - nearest) < 1e-9) {
      sampleRows(out, rig, nearest, count)
      return
    }
    const lo = Math.floor(frame)
    if (rig !== source || lo !== start) {
      if (rig === source && lo === start + 1) pair.copyWithin(0, stride)
      else decode(rig, lo, 0)
      decode(rig, lo + 1, stride)
      source = rig
      start = lo
    }
    sampleRows(local, pair, frame - lo, count)
    for (let k = 0; k < count; k++) {
      const pivot = joints[k], h = k * 12, parent = pivot[0] * 12
      // Map the pivot exactly to the interpolated joint. Rotations affect
      // vectors from this point, never the distance to the parent joint.
      for (let r = h; r < h + 12; r += 4) {
        local[r + 3] -= local[r] * pivot[1] + local[r + 1] * pivot[2] + local[r + 2] * pivot[3]
      }
      if (parent < 0) {
        for (let i = 0; i < 12; i++) out[h + i] = local[h + i]
        continue
      }
      for (let r = 0; r < 12; r += 4) {
        const a = out[parent + r], b = out[parent + r + 1], c = out[parent + r + 2]
        for (let i = h; i < h + 4; i++) out[r + i] = a * local[i] + b * local[i + 4] + c * local[i + 8]
        out[h + r + 3] += out[parent + r + 3]
      }
    }
  }
}
