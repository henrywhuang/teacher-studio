import { ringChanges } from './fringe-data.js'
import { clearance } from './fringe-limits.js'

// One bound per physical take and outer garment. Camera changes and
// expression updates do not alter the measured travel of either side.
export function fringeTravel(key, garment, moving) {
  const entry = clearance[(moving ? 'take-' : '') + key + '-' + garment]
  if (!entry) throw Error('沒有這組動作與服裝的鬢髮間距')
  const [right, left, riseR, riseL] = entry
  const sample = new Float32Array([right / 1000, left / 1000, 0, 0])
  // Lift a free tip only when the raised shoulder or collar reaches it.
  // The support follows the action's clock, including reverse scrubbing.
  const lift = (curve, frame) => {
    if (!Array.isArray(curve)) return curve * 0.001
    const t = Math.min(curve.length - 1, Math.max(0, frame / 6))
    const i = Math.floor(t), x = t - i
    // Uniform cubic B-spline. Preserve both velocity and acceleration
    // across the knots, without overshooting neighbouring samples.
    const b = curve[i], a = curve[i - 1] ?? b
    const c = curve[i + 1] ?? b, d = curve[i + 2] ?? c
    const x2 = x * x, x3 = x2 * x
    return ((1-x)**3 * a + (4-6*x2+3*x3) * b +
      (1+3*x+3*x2-3*x3) * c + x3 * d) / 6000
  }
  return frame => {
    sample[2] = lift(riseR, frame)
    sample[3] = lift(riseL, frame)
    return sample
  }
}

// Free travel for the first half of the clearance. Match velocity at
// the transition and approach the limit without a hard impact.
export function travelScale(x, y, z, radius) {
  const d2 = x*x + y*y + z*z
  const half = 0.5 * radius
  if (d2 <= half*half) return 1
  const d = Math.sqrt(d2), over = d - half
  return half * (1 + over / Math.sqrt(over*over + half*half)) / d
}

// Both layers of the cheek locks have a cyclic vertex layout. Each changed
// section stores its first vertex, that vertex's three offsets in micrometres
// and its fractional change in radius (Q15). Reconstruct once in bind space.
// Applying the field before the joint palette keeps the tips attached through
// a turn or a gust, with no view-dependent corrections.
export function fringeGuide(id, base) {
  const layer = ringChanges[id]
  if (!layer || layer.vertices * 3 !== base.length) throw Error('鬢髮截面與模型不符')
  const { width, data } = layer
  const result = new Float32Array(base.length)
  for (let i = 0; i < data.length; i += 5) {
    const start = 3 * data[i]
    const change = data[i + 4] / 32768
    for (let axis = 0; axis < 3; axis++) {
      const shift = data[i + axis + 1] * 1e-6
      const pivot = base[start + axis]
      for (let k = start + axis; k < start + width * 3; k += 3)
        result[k] = shift + change * (base[k] - pivot)
    }
  }
  return result
}
