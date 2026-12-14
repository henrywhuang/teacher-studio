// Sparse bind-space tissue fields from the editable rig. An opening round
// vowel and a closed pucker have different rim rolls even when they share
// the same lip protrusion. Evaluate those drivers before the jaw DQ blend.
import { retraction } from '../jaw.js'
import { articulation } from './tongue.js'
import { neckMotors } from './junction.js'

const unit = (x) => Math.max(0, Math.min(1, x))
export function activation(v) {
  const { Jaw: j, Seal: s, Spread: e, Smile: m, Funnel: f, LowerLip: l } = v
  const t = unit((f - 0.055) / 0.775)
  const round = t * t * (3 - 2 * t) * (1 - unit(1.8 * l))
  const hinge = j * (1 - s) * round
  const roll = (i) => {
    const d = 2 * unit(0.5 + (0.5 * (j - 0.22 - 0.065 * i)) / 0.065) - 1
    return hinge * 0.5 * (1 + d * (2 - Math.abs(d)))
  }
  const smile = Math.max(0, m)
  return [
    j * (1 - s) * (1 - round),
    s,
    f * (1 - round),
    f * Math.min(0.2, j) * (1 - s) * (1 - round),
    l * (1 - s) * (1 - Math.max(0, 1 - 250 * l * (1 - s)) ** 2),
    e,
    m,
    smile * (1 - v['Blink.L']),
    smile * (1 - v['Blink.R']),
    retraction(v),
    round,
    hinge,
    roll(1),
    roll(2),
    roll(3),
    roll(4),
    roll(5),
    // Orbicularis oris (deep and marginal), cheek elevators, levator,
    // risorius, buccinator, depressors, mentalis and the corner junction.
    ...[
      f * (0.92 + 0.08 * j),
      s + 0.24 * f * (1 - j) + 0.45 * l,
      0.94 * smile + 0.13 * e,
      0.64 * smile + 0.21 * e + 0.21 * j,
      0.32 * j + 0.28 * e + 0.41 * l,
      0.91 * e + 0.27 * smile,
      0.25 * e + 0.7 * f + 0.09 * j,
      0.3 * j + 0.18 * l + 0.71 * Math.max(0, -m),
      0.54 * j * (1 - s) + 0.2 * e,
      0.68 * l + 0.46 * s + 0.49 * f,
      0.2 * e + 0.23 * smile + 0.14 * f,
    ].map(unit),
    // Same physical lower-rim release as the native rig. No tooth scales
    // or translations change as the tongue approaches the alveolar ridge.
    unit(0.22 * (v.Extend ?? 0)) * unit(9 * j) * (1 - s) * unit(1 - 1.8 * f) * unit(1 - 2 * l),
  ]
}
export function oralMotion(pack, v, matrices, names) {
  const { meta, blocks } = pack
  const amounts = activation(v)
  if (meta.schema !== 2 || amounts.length !== meta.layers.length) throw Error('發音肌群的版本不符')
  const motors = neckMotors(matrices, names)
  const { jaw } = articulation(v)
  const h = Math.sin(0.5 * jaw.angle),
    r = Math.cos(0.5 * jaw.angle)
  const dr = (jaw.y * r + jaw.z * h) * 0.001,
    di = (jaw.z * r - jaw.y * h) * 0.001
  return function move(id, p, transition) {
    const part = meta.parts[id]
    if (!part) return
    if (p.length !== 3 * part.n) throw Error('唇部拓撲不符')
    transition?.retain(p)
    for (const n of part.layers) {
      const f = amounts[n]
      if (Math.abs(f) < 1e-5) continue
      const prefix = id + '_' + n
      const ids = blocks[prefix + 'i'],
        moves = blocks[prefix + 'v'],
        k = f / meta.units
      for (let i = 0, j = 0; i < ids.length; i++, j += 3) {
        const a = 3 * ids[i]
        p[a] += k * moves[j]
        p[a + 1] += k * moves[j + 1]
        p[a + 2] += k * moves[j + 2]
      }
    }
    transition?.resolve(p, motors)
    if (jaw.angle === 0) return
    const ids = blocks[id + 'i'],
      weights = blocks[id + 'w']
    for (let i = 0; i < ids.length; i++) {
      const w = weights[i],
        u = 1 + w * (r - 1),
        b = w * h,
        inv = 1 / (u * u + b * b)
      const c = (u * u - b * b) * inv,
        s = 2 * u * b * inv
      const a = 3 * ids[i],
        y = p[a + 1],
        z = p[a + 2] - 1.45652
      p[a + 1] = c * y - s * z + w * (dr * u - di * b) * inv
      p[a + 2] = s * y + c * z + w * (dr * b + di * u) * inv + 1.45652
    }
  }
}
