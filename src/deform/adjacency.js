// Every swept triangle ring keeps its own start. Some hair meshes mix thick
// sweeps with very fine fibres, so taking (vertexID / 3) globally is unsafe.
const strands = new Set(['fringe', 'crown', 'ponytail', 'lash', 'brow'])
const noRing = 0xffff

// Subpixel eyelashes can have submicrometre edges. On a rigidly carried
// surface the final, rounded world positions are a poor normal source.
// Work on the deformed local points instead, then rotate the normal once.
export function localNormals(surface, bones) {
  return (surface.area === 'lash' || surface.area === 'brow') &&
    bones.length > 0 && bones.every(bone => bone === bones[0])
}

export function fibreRings(area, indices, count) {
  if (!strands.has(area)) return null
  let starts = null
  for (let i = 0; i < indices.length; ) {
    const base = indices[i],
      sides = indices[i + 2] - base - 1
    const end = i + 6 * sides
    if (
      sides < 3 ||
      sides > 64 ||
      end > indices.length ||
      base + 2 * sides > count ||
      indices[i + 1] !== base + 1 ||
      indices[i + 3] !== base ||
      indices[i + 5] !== base + sides ||
      indices[end - 5] !== base
    )
      return null
    if (sides === 3) {
      starts ??= new Uint16Array(count).fill(noRing)
      starts.fill(base, base, base + 3)
      starts.fill(base + 3, base + 3, base + 6)
    }
    i = end
  }
  return starts
}

// CSR with cyclic pairs (B,C), (C,A), (A,B). Each lane can recover the
// consistently oriented area vectors of its incident triangles directly.
// Monotonic insertion preserves source triangle order in the sum. No
// atomics, index search, normal clear, or temporary face buffer per frame.
export function adjacency(surface, bones, pairOffset = 0) {
  const geo = surface.mesh.geometry
  const count = geo.attributes.position.count,
    index = geo.index.array
  if (!count || count > 65535 || index.length % 3 || bones.length !== count) {
    throw new Error('模型分件與骨架的頂點數不符。' + surface.id)
  }
  const start = new Uint32Array(count)
  for (let k = 0; k < index.length; k++) start[index[k]]++
  const radial = fibreRings(surface.area, index, count)
  const meta = new Uint32Array(2 * count)
  let n = 0,
    maxBone = 0
  for (let i = 0; i < count; i++) {
    const degree = start[i],
      bone = bones[i]
    if (degree > 255 || bone > 255 || bone < 0) throw new Error('模型分件的鄰接資料超出範圍。' + surface.id)
    if (bone > maxBone) maxBone = bone
    start[i] = n
    meta[2 * i] = pairOffset + n
    meta[2 * i + 1] = ((radial ? radial[i] : noRing) << 16) | (bone << 8) | degree
    n += degree
  }
  if (n !== index.length) throw new Error('模型三角面索引超出範圍。' + surface.id)
  const pairs = new Uint32Array(n)
  for (let k = 0; k < n; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2]
    pairs[start[a]++] = b | (c << 16)
    pairs[start[b]++] = c | (a << 16)
    pairs[start[c]++] = a | (b << 16)
  }
  const links = normalLinks(surface)
  if (links) for (let i = 0; i < links.length; i += 2) meta[2 * links[i]] = 0x80000000 | links[i + 1]
  return { meta, pairs, fine: radial !== null, maxBone, repaired: links ? links.length / 2 : 0 }
}

// At a closed seam the two sides can coincide perfectly, cancelling the
// entire signed area vector. Near a tapered tip, adjacent points may be
// separated by only a few nanometres. Normalizing rounding noise creates
// changing speckles. Choose a reliable support once, in the bind geometry,
// and use its *current* normal for both rendering backends. No geometry or
// fibre width ever moves. A connection never crosses to a different mesh.
function normalLinks(surface) {
  const g = surface.mesh.geometry
  const p = g.attributes.position.array,
    t = g.index.array,
    n = p.length / 3
  const sum = new Float32Array(n * 4)
  for (let i = 0; i < t.length; i += 3) {
    const a = 3 * t[i],
      b = 3 * t[i + 1],
      c = 3 * t[i + 2]
    const x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2]
    const s = p[c] - p[a],
      u = p[c + 1] - p[a + 1],
      v = p[c + 2] - p[a + 2]
    const nx = y * v - z * u,
      ny = z * s - x * v,
      nz = x * u - y * s
    const length2 = Math.max(
      x * x + y * y + z * z,
      s * s + u * u + v * v,
      (s - x) * (s - x) + (u - y) * (u - y) + (v - z) * (v - z),
    )
    for (let k = i; k < i + 3; k++) {
      const at = 4 * t[k]
      sum[at] += nx
      sum[at + 1] += ny
      sum[at + 2] += nz
      if (sum[at + 3] < length2) sum[at + 3] = length2
    }
  }
  // |sum of oriented areas| / longest incident edge has units of length.
  // Below two micrometres it can be dominated by the f32 world-space ULP.
  // Fine three-sided fibres use the radius fallback in the normal pass.
  // The denser guide clumps have more sides and can pinch under wind. In
  // their last, narrow sections a small f32 error can invert the oriented
  // area. Select support on the same longitudinal strand before that point.
  const ringSides = t[2] - t[0] - 1
  const guided = ringSides > 4 && ringSides <= 64 && t[0] + 1 === t[1] && t[5] === t[0] + ringSides
  const minimum = surface.area === 'fringe' ? (guided ? 48e-6 : 8e-6) : 2e-6
  const limit2 = minimum * minimum
  const donor = new Int32Array(n)
  let bad = 0
  for (let j = 0; j < n; j++) {
    const k = j * 4
    const area2 = sum[k] ** 2 + sum[k + 1] ** 2 + sum[k + 2] ** 2
    if (area2 <= limit2 * sum[k + 3]) {
      donor[j] = -1
      bad++
    } else donor[j] = j
  }
  if (!bad) return null

  // For a clump, walk along the same longitudinal fibre to the nearest
  // well-conditioned section. This keeps the cross-section orientation.
  if (strands.has(surface.area)) {
    for (let i = 0; i < t.length; ) {
      const base = t[i],
        width = t[i + 2] - base - 1
      if (width < 3 || width > 64 || t[i + 1] !== base + 1 || t[i + 5] !== base + width) break
      let last = base
      do {
        last += width
        i += 6 * width
      } while (i < t.length && t[i] === last && t[i + 2] - last === width + 1)
      for (let j = base; j < last + width; j++) {
        if (donor[j] !== -1) continue
        for (let d = width; d <= last - base; d += width) {
          if (j - d >= base && donor[j - d] === j - d) {
            donor[j] = j - d
            break
          }
          if (j + d < last + width && donor[j + d] === j + d) {
            donor[j] = j + d
            break
          }
        }
      }
    }
  }
  // Other singularities use the closest stable point on an incident face.
  const nearest = new Int32Array(n).fill(-1),
    dist = new Float64Array(n).fill(Infinity)
  for (let i = 0; i < t.length; i++) {
    const j = t[i]
    if (donor[j] !== -1) continue
    const face = i - (i % 3)
    for (let k = face; k < face + 3; k++) {
      const q = t[k]
      if (donor[q] !== q) continue
      const a = 3 * j,
        b = 3 * q
      const d = (p[a] - p[b]) ** 2 + (p[a + 1] - p[b + 1]) ** 2 + (p[a + 2] - p[b + 2]) ** 2
      if (d < dist[j]) {
        nearest[j] = q
        dist[j] = d
      }
    }
  }
  const result = []
  for (let i = 0; i < n; i++)
    if (donor[i] !== i) {
      const j = donor[i] === -1 ? nearest[i] : donor[i]
      if (j >= 0) result.push(i, j)
    }
  return result.length ? new Uint32Array(result) : null
}

// A bending single strand can dynamically pinch at a twist even when the
// bind topology is sound. Where adjacent faces almost perfectly cancel,
// use the physical section radius as a smooth limit of the swept normal.
// Only the very fine face-framing tubes need this extra fallback.
function taperedNormals(surface) {
  if (surface.area !== 'fringe') return null
  const g = surface.mesh.geometry,
    p = g.attributes.position.array,
    t = g.index.array
  const starts = fibreRings(surface.area, t, g.attributes.position.count)
  if (!starts) return null
  const sums = new Float32Array(starts.length * 4)
  return (n) => {
    sums.fill(0)
    for (let i = 0; i < t.length; i += 3) {
      const a = 3 * t[i],
        b = 3 * t[i + 1],
        c = 3 * t[i + 2]
      const x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2]
      const s = p[c] - p[a],
        u = p[c + 1] - p[a + 1],
        v = p[c + 2] - p[a + 2]
      const nx = y * v - z * u,
        ny = z * s - x * v,
        nz = x * u - y * s
      const scale = nx * nx + ny * ny + nz * nz
      for (let k = i; k < i + 3; k++) {
        const h = 4 * t[k]
        sums[h] += nx
        sums[h + 1] += ny
        sums[h + 2] += nz
        sums[h + 3] += scale
      }
    }
    for (let j = 0; j < starts.length; j++) {
      const at = j * 4,
        scale = sums[at + 3]
      const area = sums[at] ** 2 + sums[at + 1] ** 2 + sums[at + 2] ** 2
      if (starts[j] === noRing || area >= 0.01 * scale) continue
      const i = 3 * j,
        k = 3 * starts[j]
      const x = p[i] - (p[k] + p[k + 3] + p[k + 6]) / 3
      const y = p[i + 1] - (p[k + 1] + p[k + 4] + p[k + 7]) / 3
      const z = p[i + 2] - (p[k + 2] + p[k + 5] + p[k + 8]) / 3
      const r = Math.sqrt(x * x + y * y + z * z)
      if (r <= 0.000003) continue
      const f = Math.max(0, (area / scale - 0.0015) / 0.0085),
        w = f * f * (3 - 2 * f)
      const dx = (x * (1 - w)) / r + n[i] * w,
        dy = (y * (1 - w)) / r + n[i + 1] * w,
        dz = (z * (1 - w)) / r + n[i + 2] * w
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-36)
      n[i] = dx * inv
      n[i + 1] = dy * inv
      n[i + 2] = dz * inv
    }
  }
}

export function prepareNormalSupport(surface) {
  const links = normalLinks(surface),
    tapered = taperedNormals(surface)
  if (!links && !tapered) return null
  const { normal } = surface.mesh.geometry.attributes
  return () => {
    const n = normal.array
    if (links)
      for (let i = 0; i < links.length; i += 2) {
        const a = 3 * links[i],
          b = 3 * links[i + 1]
        n[a] = n[b]
        n[a + 1] = n[b + 1]
        n[a + 2] = n[b + 2]
      }
    tapered?.(n)
  }
}
