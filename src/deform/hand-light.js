// Compact occluders fitted once to the actual bind coordinates. One capsule
// for each of the 19 metacarpals/phalanges plus the central palm. Their only
// output is incident-light attenuation. They never drive or move a vertex.
export const PALM_FLOATS = 20 * 8

function fit(points, joint, bind, limit) {
  const count = points.length
  const a = [0, 0, 0], b = [0, 0, 0]
  let depth = 0
  for (const k of points) depth += bind[k + 2]
  depth /= count
  let low = 0
  for (const k of points) {
    const first = bind[k + 2] < depth
    if (first) low++
    const centre = first ? a : b
    for (let j = 0; j < 3; j++) centre[j] += bind[k + j]
  }
  if (!low || low === count) throw Error('手部骨段缺少縱向範圍')
  for (let j = 0; j < 3; j++) {
    a[j] /= low
    b[j] /= count - low
  }
  // RMS distance to the anatomical axis. The short terminal phalanges
  // retain a nonzero radius even with a small number of fingertip vertices.
  const d = b.map((value, k) => value - a[k])
  const den = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
  let sum = 0
  for (const k of points) {
    const x = bind[k] - a[0], y = bind[k + 1] - a[1], z = bind[k + 2] - a[2]
    const dot = x * d[0] + y * d[1] + z * d[2]
    sum += x * x + y * y + z * z - dot * dot / den
  }
  const radius = Math.min(limit, Math.sqrt(sum / count))
  return { joint, a, b, radius }
}

export function handLight(bind, bone, names, side) {
  const slots = new Map()
  for (let i = 0; i < bone.length; i++) {
    const j = bone[i]
    if (!names[j].endsWith('.' + side) || !/^(Hand|Thumb|Index|Middle|Ring|Little)\./.test(names[j])) continue
    if (!slots.has(j)) slots.set(j, [])
    slots.get(j).push(3 * i)
  }
  const guides = []
  for (const [id, points] of slots) {
    const limit = names[id].startsWith('Hand.') ? 0.016 : 0.0105
    guides.push(fit(points, 12 * id, bind, limit))
  }
  if (guides.length * 8 !== PALM_FLOATS) throw Error('掌指遮蔽資料不完整')
  const field = new Float32Array(PALM_FLOATS)
  function transform(m, j, p, id) {
    for (let r = 0; r < 3; r++, j += 4)
      field[id + r] = m[j] * p[0] + m[j + 1] * p[1] + m[j + 2] * p[2] + m[j + 3]
  }
  return {
    field,
    update(m) {
      for (let i = 0; i < guides.length; i++) {
        const g = guides[i], k = i * 8
        transform(m, g.joint, g.a, k)
        transform(m, g.joint, g.b, k + 4)
        field[k + 3] = g.radius * g.radius
        field[k + 7] = 1 / Math.max(1e-10,
          (field[k] - field[k + 4]) ** 2 + (field[k + 1] - field[k + 5]) ** 2 + (field[k + 2] - field[k + 6]) ** 2)
      }
    },
  }
}
