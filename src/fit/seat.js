import { ease } from './frame.js'

// A wide stance transfers volume behind the pelvis. Apply the same
// continuous support to each layer, including the lining. At fixed lateral
// position and height, the map is monotonic in depth, so two cloth layers
// keep their original ordering through the seat.
export function seatSupport(surface, base, bone, frame) {
  const samples = []
  const legs = surface.area === 'pants'
  for (let v = 0; v < bone.length; v++) {
    if (!legs && bone[v] > 3) continue
    const h = base[3 * v + 2]
    const mask = ease((h - 0.555) / 0.13) * ease((1.14 - h) / 0.07)
    if (mask > 0) samples.push(3 * v, mask)
  }
  if (!samples.length) return null
  const rows = new Float32Array(samples)
  const axis = frame.pelvis
  return (p, m) => {
    const l = frame.left.load,
      r = frame.right.load
    const spread = Math.max(l, r)
    if (spread < 1e-6) return
    for (let k = 0; k < rows.length; k += 2) {
      const i = rows[k]
      const px = p[i] - m[axis + 3]
      const py = p[i + 1] - m[axis + 7]
      const pz = p[i + 2] - m[axis + 11]
      const depth = px * m[axis + 1] + py * m[axis + 5] + pz * m[axis + 9]
      if (depth <= 0.004) continue
      const x = px * m[axis] + py * m[axis + 4] + pz * m[axis + 8]
      const a = Math.abs(x)
      if (a >= 0.189) continue
      const z = px * m[axis + 2] + py * m[axis + 6] + pz * m[axis + 10] - 0.8938
      if (z <= -0.11 || z >= 0.124) continue
      const local = r + (l - r) * ease(0.5 + x / 0.153)
      const load = 0.52 * spread + 0.48 * local
      const lateral = (1 - ease((a - 0.074) / 0.115)) * (0.9 + 0.1 * ease(a / 0.049))
      const support = ease((0.124 - z) / 0.144) * ease((z + 0.11) / 0.058) * ease((depth - 0.004) / 0.066)
      const amount = 0.066 * lateral * load * support * rows[k + 1]
      p[i] += amount * m[axis + 1]
      p[i + 1] += amount * m[axis + 5]
      p[i + 2] += amount * m[axis + 9]
    }
  }
}
