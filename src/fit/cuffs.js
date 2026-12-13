import { ease } from './frame.js'

// Stand-off from the heel counter and pressure of the other sole. All
// clearances are evaluated in a joint frame, never in projected coordinates.
function panels(base, side) {
  const turn = [],
    shin = []
  for (let i = 0; i < base.length; i += 3) {
    if (base[i] * side < 0) continue
    const z = base[i + 2]
    if (z < 0.192 && base[i + 1] > 0.006) {
      const w = ease((0.192 - z) / 0.059) * ease((base[i + 1] - 0.006) / 0.037)
      turn.push(i, w)
    }
    if (z > 0.192 && z < 0.655) shin.push(i, ease((z - 0.192) / 0.105) * ease((0.655 - z) / 0.086))
  }
  return [new Float32Array(turn), new Float32Array(shin)]
}
function leg(base, side, frame, other) {
  const [turn, shin] = panels(base, side)
  const calf = frame.calf,
    shoe = frame.foot,
    mate = other.foot
  const shoeX = side > 0 ? -0.0738 : 0.0533
  return (p, m) => {
    // During plantar flexion the back of the shoe approaches the turned
    // hem. Let that sector ride up the calf, leaving the toe side free.
    const angle = m[shoe + 1] * m[calf + 2] + m[shoe + 5] * m[calf + 6] + m[shoe + 9] * m[calf + 10]
    const lift = 0.014 * ease((angle - 0.325) / 0.29)
    if (lift > 0)
      for (let k = 0; k < turn.length; k += 2) {
        const i = turn[k],
          h = turn[k + 1] * lift
        p[i] += h * m[calf + 2]
        p[i + 1] += h * m[calf + 6]
        p[i + 2] += h * m[calf + 10]
      }
    const x0 = frame.K[0] - m[mate + 3],
      y0 = frame.K[1] - m[mate + 7],
      z0 = frame.K[2] - m[mate + 11]
    const d = x0 * m[mate + 2] + y0 * m[mate + 6] + z0 * m[mate + 10]
    const axial = Math.abs(
      m[calf + 2] * m[mate + 2] + m[calf + 6] * m[mate + 6] + m[calf + 10] * m[mate + 10],
    )
    const contact = ease((0.68 - axial) / 0.29) * ease((0.27 - Math.abs(d)) / 0.1)
    if (contact === 0) return
    for (let k = 0; k < shin.length; k += 2) {
      const i = shin[k],
        x = p[i] - m[mate + 3],
        y = p[i + 1] - m[mate + 7],
        z = p[i + 2] - m[mate + 11]
      const height = m[mate + 2] * x + m[mate + 6] * y + m[mate + 10] * z
      if (height < -0.008 || height > 0.05) continue
      const toe = m[mate + 1] * x + m[mate + 5] * y + m[mate + 9] * z
      if (toe > 0.084 || toe < -0.219) continue
      const lateral = m[mate] * x + m[mate + 4] * y + m[mate + 8] * z - shoeX
      const across = ease((0.061 - Math.abs(lateral)) / 0.021)
      const length = ease((0.084 - toe) / 0.042) * ease((toe + 0.219) / 0.04)
      const depth = height < 0.004 ? ((height + 0.008) * (height + 0.008)) / 0.024 : height + 0.002
      const shift = depth * across * length * contact * shin[k + 1] * ease((0.05 - height) / 0.026)
      p[i] -= shift * m[mate + 2]
      p[i + 1] -= shift * m[mate + 6]
      p[i + 2] -= shift * m[mate + 10]
    }
  }
}

export function cuffs(base, frame) {
  const left = leg(base, 1, frame.left, frame.right)
  const right = leg(base, -1, frame.right, frame.left)
  return (p, m) => {
    left(p, m)
    right(p, m)
  }
}
