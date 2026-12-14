// DQ skinning in the sagittal plane. The jaw and all three lingual joints
// share an X axis at bind. Millimetres relative to the base keep the
// dual part small. A ring has one exact set of weights for all 40 points.
const rings = [47.5,48.2,49,50.5,51,53,54,55,57,59,61,63,64,65,67,69,
  71,73,75,76,77,79,81,82,83,85,87,87.5,89.5,90.7,91.25,91.36]
const count = 40, stride = 3 * count, last = 31, origin = 1456.52
const smooth = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)
const weights = rings.map(d => {
  const s = smooth((d - 61.5) / 11.5), t = smooth((d - 70) / 11.1)
  return [1 - s, s * (1 - t), s * t]
})

function joint(parent, y, z, angle, dy = 0, dz = 0) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const u = y * (1 - c) + z * s + dy, v = z * (1 - c) - y * s + dz
  if (!parent) return { c, s, y: u, z: v, angle }
  const a = parent.c * u - parent.s * v + parent.y
  const b = parent.s * u + parent.c * v + parent.z
  const theta = angle + parent.angle
  const r = Math.cos(theta * .5), i = Math.sin(theta * .5)
  return { c: Math.cos(theta), s: Math.sin(theta), y: a, z: b, angle: theta,
    r, i, dr: a * r + b * i, di: b * r - a * i }
}

export function articulation(v) {
  const q = v.Jaw * (1 - v.Seal), u = v.Tongue || 0
  const rad = Math.PI / 180
  const jaw = joint(null, -3, 70.5, .163 * q, -(5.45 + 1.45 * q) * q, -(1.05 + .85 * q) * q)
  const base = joint(jaw, -38.5, 0, -.084 * q - .113 * u - rad * (v.Dorsum || 0),
    -q - (v.Advance || 0), v.Elevation || 0)
  const mid = joint(base, -57, 0, -.051 * q - .143 * u - rad * (v.Blade || 0), 0, v.Arch || 0)
  const tip = joint(mid, -71, 1, -.020 * q - .183 * u - rad * (v.Apex || 0), -(v.Extend || 0))
  return { jaw, bones: [base, mid, tip] }
}

// Recover ring coordinates before the longitudinal Catmull-Clark limit
// stencil. The circumferential filter commutes with the common ring transform.
// End caps live in rigid skin zones. Keep their original limit positions.
function longitudinal(base) {
  const values = new Float64Array(base.length)
  for (let j = 0; j < base.length; j += 3) {
    values[j+1] = 1000 * base[j+1]
    values[j+2] = 1000 * base[j+2] - origin
  }
  const upper = new Float64Array(last)
  for (let i = 1; i < last; ++i) {
    const f = upper[i] = 1 / (4 - upper[i-1])
    for (let j = i * stride; j < (i + 1) * stride; ++j)
      values[j] = f * (6 * values[j] - values[j - stride])
  }
  for (let i = last - 1; i > 0; --i)
    for (let j = i * stride; j < (i + 1) * stride; ++j)
      values[j] -= upper[i] * values[j + stride]
  return values
}

export function tongueSkin(base) {
  if (base.length !== rings.length * stride || Math.abs(base[1] + .04767) > .0005)
    throw Error('舌部曲面與骨架版本不符')
  const cage = longitudinal(base), posed = new Float64Array(base.length)
  return (out, controls) => {
    const { bones } = articulation(controls)
    for (let i = 0; i <= last; i++) {
      let r = 0, h = 0, a = 0, b = 0
      for (let k = 0; k < 3; k++) {
        const w = weights[i][k], q = bones[k]
        r += w * q.r
        h += w * q.i
        a += w * q.dr
        b += w * q.di
      }
      const n = 1 / (r * r + h * h)
      const c = (r * r - h * h) * n, s = 2 * r * h * n
      const ty = (r * a - h * b) * n, tz = (h * a + r * b) * n
      for (let j = i * stride; j < (i + 1) * stride; j += 3) {
        const y = cage[j+1], z = cage[j+2]
        posed[j+1] = y * c - z * s + ty
        posed[j+2] = z * c + y * s + tz
      }
    }
    for (let j = 0; j < out.length; j += 3) {
      out[j] = base[j]
      const edge = j < stride || j >= last * stride
      const y = edge ? posed[j+1] : (posed[j+1-stride] + 4 * posed[j+1] + posed[j+1+stride]) / 6
      const z = edge ? posed[j+2] : (posed[j+2-stride] + 4 * posed[j+2] + posed[j+2+stride]) / 6
      out[j+1] = y * .001
      out[j+2] = (z + origin) * .001
    }
    return out
  }
}

// Read the actual centreline for the teaching view. The section is
// carried in bind-head coordinates so it still works on a turning head.
export function section(points, out = new Float32Array(4 * rings.length)) {
  for (let i = 0; i < 32; ++i) {
    const j = i * stride, k = (63 - i) * 2
    out[2*i] = -points[j+1] * 1000
    out[2*i+1] = points[j+2] * 1000 - origin
    out[k] = -points[j+61] * 1000
    out[k+1] = points[j+62] * 1000 - origin
  }
  return out
}
