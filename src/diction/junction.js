import { Matrix4, Quaternion } from 'three'

// Use the same four-influence dual-quaternion blend across the transition
// from the mandibular ramus to the neck. The ordinary clip already contains
// the zero-opening solution. Add only the change due to the current voice.
function motor(m, index, reference) {
  const i = index * 12
  const matrix = new Matrix4().set(
    m[i],
    m[i + 1],
    m[i + 2],
    0,
    m[i + 4],
    m[i + 5],
    m[i + 6],
    0,
    m[i + 8],
    m[i + 9],
    m[i + 10],
    0,
    0,
    0,
    0,
    1,
  )
  const q = new Quaternion().setFromRotationMatrix(matrix).normalize()
  const tx = 0.5 * m[i + 3],
    ty = 0.5 * m[i + 7],
    tz = 0.5 * m[i + 11]
  const { x, y, z, w } = q
  const sign =
    reference && reference[0] * x + reference[1] * y + reference[2] * z + reference[3] * w < 0 ? -1 : 1
  return [
    x,
    y,
    z,
    w,
    tx * w + ty * z - tz * y,
    ty * w + tz * x - tx * z,
    tz * w + tx * y - ty * x,
    -tx * x - ty * y - tz * z,
  ].map((t) => t * sign)
}
function point(q, x, y, z, result) {
  const a = q[0],
    b = q[1],
    c = q[2],
    w = q[3],
    i = q[4],
    j = q[5],
    k = q[6],
    d = q[7]
  const scale = 2 / (a * a + b * b + c * c + w * w)
  const u = b * z - c * y + w * x + i,
    v = c * x - a * z + w * y + j,
    r = a * y - b * x + w * z + k
  result[0] = x + scale * (b * r - c * v + w * i - d * a)
  result[1] = y + scale * (c * u - a * r + w * j - d * b)
  result[2] = z + scale * (a * v - b * u + w * k - d * c)
}
export function neckMotors(palette, names) {
  const head = motor(palette, names.indexOf('Head'))
  const jaw = motor(palette, names.indexOf('Jaw'), head)
  return {
    head,
    advance: jaw.map((x, i) => x - head[i]),
    neck: motor(palette, names.indexOf('Neck'), head),
    thorax: motor(palette, names.indexOf('Thorax'), head),
    palette,
  }
}
export function junction(id, packet, dominant) {
  const ids = packet[id + 'blend']
  if (!ids) return null
  const weights = packet[id + 'weights'],
    bind = packet[id + 'bind']
  const before = new Float32Array(bind.length)
  const a = new Float64Array(8),
    b = new Float64Array(8)
  const rest = new Float64Array(3),
    live = new Float64Array(3)
  return {
    retain(p) {
      for (let j = 0, k = 0; j < ids.length; j++, k += 3) {
        const pos = 3 * ids[j]
        before[k] = p[pos]
        before[k + 1] = p[pos + 1]
        before[k + 2] = p[pos + 2]
      }
    },
    resolve(p, { head, advance, neck, thorax, palette: m }) {
      for (let j = 0, k = 0, h = 0; j < ids.length; j++, k += 3, h += 4) {
        const v = ids[j],
          pos = 3 * v,
          i = dominant[v] * 12
        const jaw = weights[h + 1],
          upper = weights[h] + jaw,
          n = weights[h + 2],
          t = weights[h + 3]
        for (let l = 0; l < 8; l++) {
          a[l] = head[l] * upper + neck[l] * n + thorax[l] * t
          b[l] = a[l] + advance[l] * jaw
        }
        point(a, bind[k], bind[k + 1], bind[k + 2], rest)
        point(
          b,
          bind[k] + p[pos] - before[k],
          bind[k + 1] + p[pos + 1] - before[k + 1],
          bind[k + 2] + p[pos + 2] - before[k + 2],
          live,
        )
        const x = live[0] - rest[0],
          y = live[1] - rest[1],
          z = live[2] - rest[2]
        p[pos] = before[k] + m[i] * x + m[i + 4] * y + m[i + 8] * z
        p[pos + 1] = before[k + 1] + m[i + 1] * x + m[i + 5] * y + m[i + 9] * z
        p[pos + 2] = before[k + 2] + m[i + 2] * x + m[i + 6] * y + m[i + 10] * z
      }
    },
  }
}
