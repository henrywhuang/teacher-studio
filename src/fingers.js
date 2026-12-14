import { Matrix4, Quaternion } from 'three'

// The gesture pack stores a hierarchy, bind centres and LOCAL quaternions.
// Compose them after reaching and before skinning. No segment can change
// length because each operation is a pure rotation about its own pivot.
export function fingerSolver(count) {
  const local = new Matrix4(), prior = new Matrix4(), base = new Matrix4()
  const first = new Quaternion(), second = new Quaternion(), initial = new Quaternion()
  const raw = new Float32Array(count * 12)
  function read(m, i, out) {
    return out.set(
      m[i], m[i + 1], m[i + 2], m[i + 3],
      m[i + 4], m[i + 5], m[i + 6], m[i + 7],
      m[i + 8], m[i + 9], m[i + 10], m[i + 11],
      0, 0, 0, 1,
    )
  }
  return (m, pack, grip) => {
    if (!pack?.meta.chains) return
    raw.set(m)
    for (const side of ['L', 'R']) {
      const hand = grip[side]
      const weight = hand.palmWeight()
      if (!hand.active || !weight) continue
      const [start, end, t] = hand.sample()
      const a = pack.blocks[start + '.rot.' + side]
      const b = pack.blocks[end + '.rot.' + side]
      const nodes = pack.meta.chains[side]
      for (let k = 0; k < nodes.length; k++) {
        const [joint, parent, x, y, z] = nodes[k]
        first.fromArray(a, k * 4).normalize()
        if (t) first.slerp(second.fromArray(b, k * 4).normalize(), t)
        const child = joint * 12, up = parent * 12
        if (weight < 1) {
          read(raw, up, prior).invert().multiply(read(raw, child, base))
          initial.setFromRotationMatrix(prior).normalize().slerp(first, weight)
          first.copy(initial)
        }
        const r = local.makeRotationFromQuaternion(first).elements
        const dx = x - r[0] * x - r[4] * y - r[8] * z
        const dy = y - r[1] * x - r[5] * y - r[9] * z
        const dz = z - r[2] * x - r[6] * y - r[10] * z
        for (let row = 0; row < 12; row += 4) {
          const i = up + row, j = child + row
          const u = m[i], v = m[i + 1], w = m[i + 2]
          m[j] = u * r[0] + v * r[1] + w * r[2]
          m[j + 1] = u * r[4] + v * r[5] + w * r[6]
          m[j + 2] = u * r[8] + v * r[9] + w * r[10]
          m[j + 3] = u * dx + v * dy + w * dz + m[i + 3]
        }
      }
    }
  }
}
