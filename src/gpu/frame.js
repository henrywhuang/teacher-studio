import { teachingShadows } from '../stage/teaching.js'
import { PALM_FLOATS } from '../deform/hand-light.js'
import { Vector3 } from 'three'
import { far, near } from '../stage/camera.js'

// Orthographic transforms in Blender coordinates. WebGPU depth is [0,1].
// Matrices are column-major and the projection is centred at half depth.
function projection(data, at, target, right, up, toward, width, height) {
  const x = 2 / width,
    y = 2 / height,
    z = -1 / (far - near)
  data[at] = right.x * x
  data[at + 1] = up.x * y
  data[at + 2] = toward.x * z
  data[at + 4] = right.y * x
  data[at + 5] = up.y * y
  data[at + 6] = toward.y * z
  data[at + 8] = right.z * x
  data[at + 9] = up.z * y
  data[at + 10] = toward.z * z
  data[at + 12] = -target.dot(right) * x
  data[at + 13] = -target.dot(up) * y
  data[at + 14] = 0.5 - target.dot(toward) * z
  data[at + 15] = 1
}

function lowPoint(surfaces, side, ankle) {
  let z = Infinity
  for (const { area, side: s, mesh } of surfaces) {
    if (!mesh.visible || side !== s || (area !== 'sole' && area !== 'shoe')) continue
    if (mesh.geometry.boundingBox) z = Math.min(z, mesh.geometry.boundingBox.min.z)
  }
  return Number.isFinite(z) ? z : ankle.z - 0.1
}

// The contact shadows are projected into a Y-up plane. Their ellipses turn
// with each foot, leave the floor when lifted and foreshorten with the orbit.
function footprint(data, i, shot, x, y, a, b, length, breadth, blur, amount) {
  const { right, up, target, width, height } = shot
  const start = 88 + i * 4,
    matrix = 116 + i * 4
  data[start] = 0.5 + ((x - target.x) * right.x + (y - target.y) * right.y) / width
  data[start + 1] = 0.5 + ((x - target.x) * up.x + (y - target.y) * up.y - target.z * up.z) / height
  data[start + 2] = amount
  const u = (a * right.x + b * right.y) * length
  const v = (a * up.x + b * up.y) * length
  const r = (a * right.y - b * right.x) * breadth
  const s = (a * up.y - b * up.x) * breadth
  const g = blur * blur + 0.57 * (height / data[79]) ** 2
  const xx = (u * u + r * r + g) / (width * width)
  const yy = (v * v + s * s + g) / (height * height)
  const xy = (u * v + r * s) / (width * height)
  const det = Math.max(1e-16, xx * yy - xy * xy)
  data[matrix] = (0.5 * yy) / det
  data[matrix + 1] = -xy / det
  data[matrix + 2] = (0.5 * xx) / det
}

function floor(data, shot, points, surfaces) {
  let sum = 0,
    x = 0,
    y = 0,
    i = 0
  for (const side of ['L', 'R']) {
    const ankle = points['foot.' + side],
      toe = points['toe.' + side]
    const ex = toe.x - ankle.x,
      ey = toe.y - ankle.y
    const len = Math.max(0.001, Math.hypot(ex, ey))
    const a = ex / len,
      b = ey / len
    const z = Math.max(0, lowPoint(surfaces, side, ankle))
    const support = Math.exp(-Math.min(0.8, z) * 65)
    footprint(
      data,
      i++,
      shot,
      ankle.x - 0.018 * a,
      ankle.y - 0.018 * b,
      a,
      b,
      0.035,
      0.025,
      0.0035,
      support * 0.54,
    )
    footprint(
      data,
      i++,
      shot,
      ankle.x + 0.121 * a,
      ankle.y + 0.121 * b,
      a,
      b,
      0.051,
      0.035,
      0.0033,
      support * 0.56,
    )
    footprint(
      data,
      i++,
      shot,
      ankle.x + 0.064 * a,
      ankle.y + 0.064 * b,
      a,
      b,
      0.122,
      0.066,
      0.015,
      support * 0.192,
    )
    x += support * (ankle.x + 0.058 * a)
    y += support * (ankle.y + 0.058 * b)
    sum += support
  }
  const l = points['foot.L'],
    r = points['foot.R']
  const width = Math.min(0.58, 0.29 + Math.hypot(l.x - r.x, l.y - r.y) * 0.16)
  const centre = 1 / Math.max(0.0001, sum)
  footprint(data, 6, shot, x * centre, y * centre, 1, 0, width, 0.195, 0.044, Math.min(0.142, sum * 0.141))
}

export const FRAME_FLOATS = 144 + 2 * PALM_FLOATS
export class Frame {
  data = new Float32Array(FRAME_FLOATS)
  key = new Vector3()
  vector = new Vector3()
  origin = new Vector3()
  right = new Vector3()
  up = new Vector3()

  constructor(device) {
    this.uniform = device.createBuffer({
      label: 'Optics',
      size: this.data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
  }

  write(queue, shot, tick, surfaces, resolution, hasHair, shadowSize, hasAtlas) {
    const { data, key, vector, origin } = this
    const { right, up, target, towards, width, height } = shot
    const { points } = tick
    const { w, h, screenW, screenH, lw, lh } = resolution
    projection(data, 0, target, right, up, towards, width, height)
    right.toArray(data, 32)
    up.toArray(data, 36)
    towards.toArray(data, 40)
    target.toArray(data, 44)
    key
      .set(0, 0, 0.15)
      .addScaledVector(right, 0.49)
      .addScaledVector(up, 0.48)
      .addScaledVector(towards, 1.03)
      .normalize()
      .toArray(data, 48)
    vector
      .set(0, 0, 0.07)
      .addScaledVector(right, -0.68)
      .addScaledVector(up, 0.24)
      .addScaledVector(towards, 0.58)
      .normalize()
      .toArray(data, 52)
    vector
      .set(0, 0, 0.12)
      .addScaledVector(right, 0.67)
      .addScaledVector(up, 0.49)
      .addScaledVector(towards, -0.37)
      .normalize()
      .toArray(data, 56)
    points.head.toArray(data, 60)
    data[63] = Number(hasAtlas)
    vector.crossVectors(points.up, points.forward).normalize().toArray(data, 64)
    points.up.toArray(data, 68)
    // The fourth lanes of the three frame vectors carry the oral window.
    data[59] = tick.lipDepth ?? 0.097
    data[67] = tick.lipLevel ?? -0.073
    data[71] = tick.aperture ?? 0
    let span
    switch (shot.view.focus) {
      case 'head':
        origin.copy(points.head)
        span = 0.85
        break
      case 'bust':
        origin.copy(points.head).addScaledVector(up, -0.28)
        span = 1.49
        break
      case 'hand.L':
      case 'hand.R':
        origin.copy(points[shot.view.focus])
        span = 0.72
        break
      default:
        origin.copy(points.head).lerp(points['foot.L'], 0.25).lerp(points['foot.R'], 0.25)
        span = 2.76
    }
    this.right.crossVectors(up, key).normalize()
    this.up.crossVectors(key, this.right)
    projection(data, 16, origin, this.right, this.up, key, span, span)
    data[72] = tick.blinkL
    data[73] = tick.blinkR
    data[74] = tick.funnel ?? 0
    data[75] = Number(hasHair)
    data[76] = width
    data[77] = height
    data[78] = w
    data[79] = h
    data[80] = screenW
    data[81] = screenH
    data[82] = lw
    data[83] = lh
    data[84] = span
    data[85] = 1 / shadowSize
    data[86] = (0.88 * height) / h
    data[87] = Math.max(0.96, Math.min(2.7, (0.00245 * lh) / height))
    if (tick.track) teachingShadows(points, surfaces, (i, ...args) => footprint(data, i, shot, ...args))
    else floor(data, shot, points, surfaces)
    for (const s of surfaces) {
      if (s.occluders) data.set(s.occluders.field, 144 + (s.side === 'L' ? PALM_FLOATS : 0))
    }
    queue.writeBuffer(this.uniform, 0, data)
  }

  dispose() {
    this.uniform.destroy()
  }
}
