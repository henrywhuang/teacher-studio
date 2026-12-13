import { seatSupport } from './seat.js'
import { cuffs } from './cuffs.js'
import { applyTrim } from './seams.js'
import { bodyFrame, ease } from './frame.js'

// All distances are metres in the rig bind space. Texture V is measured in
// the pattern maker's coordinates, with 0.82 mm per pattern unit.
const kneeZ = 0.48872,
  hipZ = 0.8938

// The inside layer shares the belt's rigid pelvis frame below the waist.
// Blend that constraint out above the belt, before the ribs and the armhole.
// The last ring otherwise rises with the loaded thigh and escapes the band.
function tuckedEdge(base, bone, frame) {
  const rows = []
  for (let i = 0; i < bone.length; i++) {
    if (bone[i] > 3) continue
    const pin = ease((1.115 - base[i * 3 + 2]) / 0.078)
    if (pin) rows.push(i * 3, pin)
  }
  const data = new Float32Array(rows)
  const b = frame.pelvis
  return (p, m) => {
    for (let j = 0; j < data.length; j += 2) {
      const k = data[j], pin = data[j + 1]
      const x = base[k], y = base[k + 1], z = base[k + 2]
      for (let c = 0, a = b; c < 3; c++, a += 4) {
        const waist = x * m[a] + y * m[a + 1] + z * m[a + 2] + m[a + 3]
        p[k + c] += (waist - p[k + c]) * pin
      }
    }
  }
}

// Grade the lower bodice in pattern coordinates, keeping the original thread
// lines. Selecting by bone excludes the wrist when it passes waist height.
function hem(base, bone, uv, frame) {
  const rows = []
  for (let i = 0; i < bone.length; i++) {
    if (bone[i] > 3) continue
    const h = uv[2 * i + 1]
    if (h < 705) continue
    const x = base[i * 3] - 0.003
    const side = x / Math.max(0.115, 0.19 - Math.max(0, 935 - h) * 0.00037)
    const gather = ease((h - 711) / 119)
    const fall = ease((h - 841) / 91)
    const shape = gather * (0.026 - 0.01 * fall)
    const roll = ease((h - 887) / 48)
    const depth = base[3 * i + 1]
    const rear = ease((h - 876) / 60) * ease((depth - 0.042) / 0.06)
    rows.push([3 * i, side, shape, fall, roll, depth, h, rear])
  }
  const B = frame.pelvis
  return (p, m, ac) => {
    const r = frame.right.load,
      l = frame.left.load,
      wide = Math.max(r, l)
    if (Math.max(wide, frame.left.forward, frame.right.forward) < 1e-6) return
    for (const [k, side, shape, fall, roll, depth, h, rear] of rows) {
      const weight = r + (l - r) * ease(0.5 + side * 0.72)
      const gain = wide * 0.35 + weight * 0.65
      const dx = side * (-shape - 0.003 * fall - 0.015 * roll) * gain
      let dy = -depth * (depth > 0 ? 0.112 : 0.04) * gain * fall
      let dz = -fall * (0.011 + 0.016 * side * side) * gain
      if (h > 810) {
        const leg = side > 0 ? frame.left : frame.right
        const px = p[k] - m[B + 3],
          py = p[k + 1] - m[B + 7],
          pz = p[k + 2] - m[B + 11]
        const x = Math.abs(px * m[B] + py * m[B + 4] + pz * m[B + 8] + dx)
        let y = px * m[B + 1] + py * m[B + 5] + pz * m[B + 9] + dy
        if (rear > 0) {
          const room = y - 0.102 + 0.012 * ease((x - 0.022) / 0.1)
          const excess = room < -0.008 ? 0 : room > 0.008 ? room : ((room + 0.008) * (room + 0.008)) / 0.032
          const gather = rear * weight * excess
          dy -= gather
          y -= gather
        }
        const z = px * m[B + 2] + py * m[B + 6] + pz * m[B + 10] + dz
        const offset = x - 0.0857
        const grey = ac.outfit.pants === 'grey'
        // The hem glides over an elliptical support following the femur.
        // Dress pants and the narrower knit have different ease allowances.
        const spread = grey ? 0.121 : 0.103
        const t = (y - offset * leg.depthSlope - 0.006) / spread
        const surface =
          hipZ - offset * leg.fallSlope + (grey ? 0.098 : 0.096) * Math.sqrt(Math.max(0, 1 - t * t))
        const delta =
          surface +
          0.0016 +
          (grey ? 0.003 * ease((leg.fallSlope - 0.2) / 0.14) : 0) +
          (934 - h) * 0.000135 -
          z
        const contact =
          delta < -0.006 ? 0 : delta > 0.006 ? delta : ((delta + 0.006) * (delta + 0.006)) / 0.024
        const flexion = ease((x - 0.016) / 0.067) * ease((0.185 - x) / 0.057) * ease((-0.034 - y) / 0.042)
        dz += ease((x - 0.095) / 0.037) * ease(leg.load * 2) * contact
        dz -= (grey ? 0.01 : 0.013) * ease((x - 0.086) / 0.056) * ease((h - 886) / 48) * leg.load
        dz += leg.forward * flexion * ease((h - 858) / 73) * (grey ? 0.016 : 0.012)
      }
      p[k] += m[B] * dx + m[B + 1] * dy + m[B + 2] * dz
      p[k + 1] += m[B + 4] * dx + m[B + 5] * dy + m[B + 6] * dz
      p[k + 2] += m[B + 8] * dx + m[B + 9] * dy + m[B + 10] * dz
    }
  }
}

// A narrow material band on the rear panel will fold back on itself under
// ordinary skinning. Redistribute the cloth along the flexion bisector,
// maintaining the tube radius over the calf and a smooth popliteal hollow.
function flexion(base, frame, navy) {
  const entries = [[], []]
  for (let i = 0; i < base.length; i += 3) {
    const s = kneeZ - base[i + 2]
    if (s < -0.32 || s > 0.332) continue
    const y = base[i + 1] + 0.00738 * (1 - Math.abs(s) / 0.4)
    const band = ease((s + 0.295) / 0.118) * ease((0.332 - s) / 0.155)
    const rear = ease((y - 0.006) / 0.053)
    const front = ease((-y - 0.01) / 0.041)
    const calf = ease((s + 0.01) / 0.136)
    const thigh = ease((-s - 0.01) / 0.17)
    const radius = 0.054 + 0.014 * calf + 0.0295 * thigh
    const crown = front * (0.004 + 0.003 * calf) * band
    const extension = front * ease((-s - 0.018) / 0.104) * ease((s + 0.32) / 0.135) * 0.0175
    entries[base[i] > 0 ? 1 : 0].push(i, s, rear * band, radius, crown, extension)
  }
  const right = new Float32Array(entries[0]),
    left = new Float32Array(entries[1])
  function bend(p, leg, data) {
    const { K, U, V, cos, sin, flex } = leg
    if (flex === 0) return
    for (let n = 0; n < data.length; n += 6) {
      const i = data[n],
        s = data[n + 1],
        rear = data[n + 2],
        radius = data[n + 3],
        front = data[n + 4]
      const x = p[i] - K[0],
        y = p[i + 1] - K[1],
        z = p[i + 2] - K[2]
      let du = 0,
        dv = front * flex * (navy ? 1 : 0.44)
      if (rear > 0) {
        const u = x * U[0] + y * U[1] + z * U[2]
        const v = x * V[0] + y * V[1] + z * V[2]
        const a = s * (cos - (radius * sin) / Math.sqrt(0.128 * 0.128 + s * s))
        const h = -(radius + sin * (Math.sqrt(0.0001 + a * a) - 0.005)) / cos
        const t = flex * rear
        du = (a - u) * t
        dv = (h - v) * t
      }
      const lift = flex * data[n + 5]
      du -= sin * lift
      dv += cos * lift
      if (s < -0.072 && leg.load) {
        const expansion = ease((s + 0.302) / 0.084) * ease((-s - 0.116) / 0.085) * leg.load * rear
        du += sin * 0.005 * expansion
        dv -= cos * 0.005 * expansion
      }
      p[i] += U[0] * du + V[0] * dv
      p[i + 1] += U[1] * du + V[1] * dv
      p[i + 2] += U[2] * du + V[2] * dv
    }
  }
  return (p) => {
    bend(p, frame.right, right)
    bend(p, frame.left, left)
  }
}

// The waistband follows the pelvis. The saddle carries tension from both
// thigh panels, with the unsupported cloth draping between them.
function rise(base, frame, navy) {
  const active = []
  for (let i = 0; i < base.length; i += 3) {
    const z = base[i + 2]
    if (z < 0.568) continue
    const taper = ease((z - 0.568) / 0.115)
    const belt = ease((z - 0.895) / 0.096)
    const crest = ease((0.908 - z) / 0.081) * taper
    active.push(i, taper, belt, crest)
  }
  const rows = new Float32Array(active),
    B = frame.pelvis
  return (p, m, ac) => {
    const r = frame.right.load,
      l = frame.left.load,
      wide = Math.max(r, l)
    if (wide < 1e-6) return
    const unilateral = Math.abs(r - l)
    const outside = ac.outfit.top === 'knit'
    for (let n = 0; n < rows.length; n += 4) {
      const i = rows[n]
      const px = p[i] - m[B + 3],
        py = p[i + 1] - m[B + 7],
        pz = p[i + 2] - m[B + 11]
      const x = m[B] * px + m[B + 4] * py + m[B + 8] * pz
      const z = m[B + 2] * px + m[B + 6] * py + m[B + 10] * pz - hipZ
      const a = Math.abs(x)
      const w = r + (l - r) * ease(0.5 + x / 0.18)
      const gain = wide * 0.35 + w * 0.65
      let dx = 0,
        dz = 0
      if (outside && rows[n + 2] > 0) dx = -x * 0.119 * rows[n + 2] * gain
      if (rows[n + 3] > 0) {
        const top = ease((z - 0.002) / 0.06) * ease((a - 0.06) / 0.098) * ease((0.31 - a) / 0.114)
        dz += top * 0.0052 * rows[n + 3] * w
      }
      if (z < -0.018 && a < 0.322) {
        const under = ease((-0.018 - z) / 0.059) * rows[n + 1]
        const support = 1 - ease((a - 0.069) / 0.092)
        const roll = ease(a / 0.043) * ease((0.096 - a) / 0.05)
        const middle = 1 - ease(a / 0.105)
        const drape = ease((a - 0.115) / 0.076) * ease((0.302 - a) / 0.056)
        dz +=
          under *
          (gain *
            (support * (navy ? 0.02 : 0.019) +
              roll * (navy ? 0.012 : 0.0045) +
              unilateral * 0.022 * middle) -
            w * drape * (navy ? 0.022 : 0.0167))
      }
      p[i] += m[B] * dx + m[B + 2] * dz
      p[i + 1] += m[B + 4] * dx + m[B + 6] * dz
      p[i + 2] += m[B + 8] * dx + m[B + 10] * dz
    }
  }
}

// Fair the saddle over material-neighbour edges. A stitched side remains
// connected to its own pattern even where the two legs come into contact.
function fairSaddle(base, index, frame) {
  // One outgoing edge per oriented triangle, stored in a compact adjacency
  // list. Construction happens once, when this garment is first selected.
  const n = base.length / 3
  const offsets = new Uint32Array(n + 1),
    adj = new Uint32Array(index.length)
  for (const i of index) offsets[i + 1]++
  for (let i = 1; i <= n; i++) offsets[i] += offsets[i - 1]
  const next = offsets.slice()
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2]
    adj[next[a]++] = 3 * b
    adj[next[b]++] = 3 * c
    adj[next[c]++] = 3 * a
  }
  const weights = [],
    links = []
  for (let i = 0; i < n; i++) {
    const z = base[i * 3 + 2]
    const t = ease((z - 0.611) / 0.113) * ease((0.919 - z) / 0.063)
    const degree = offsets[i + 1] - offsets[i]
    if (!t || degree < 3) continue
    weights.push(3 * i, degree, t * 0.68)
    for (let j = offsets[i]; j < offsets[i + 1]; j++) links.push(adj[j])
  }
  const rows = new Float32Array(weights),
    graph = new Uint32Array(links),
    tmp = new Float32Array(weights.length)
  return (p) => {
    const amount = Math.max(frame.left.load, frame.right.load, frame.left.forward, frame.right.forward)
    if (amount < 1e-6) return
    for (let run = 0; run < 8; run++) {
      let cursor = 0
      for (let j = 0; j < rows.length; j += 3) {
        const own = rows[j],
          neighbors = rows[j + 1],
          a = rows[j + 2] * amount
        let x = 0,
          y = 0,
          z = 0
        const end = cursor + neighbors
        while (cursor < end) {
          const i = graph[cursor++]
          x += p[i]
          y += p[i + 1]
          z += p[i + 2]
        }
        tmp[j] = p[own] + a * (x / neighbors - p[own])
        tmp[j + 1] = p[own + 1] + a * (y / neighbors - p[own + 1])
        tmp[j + 2] = p[own + 2] + a * (z / neighbors - p[own + 2])
      }
      for (let j = 0; j < rows.length; j += 3) {
        const i = rows[j]
        p[i] = tmp[j]
        p[i + 1] = tmp[j + 1]
        p[i + 2] = tmp[j + 2]
      }
    }
  }
}

// Relax compressive inversion along a hip's own bend plane. Allow the
// cloth to slide along that plane without inflating the seat or waistband.
function unfold(base, frame) {
  const active = []
  for (let i = 0; i < base.length; i += 3) {
    const s = hipZ - base[i + 2]
    const w = ease((s + 0.134) / 0.062) * ease((0.192 - s) / 0.1)
    if (w > 0) active.push(i, s, w, ease(0.5 + base[i] / 0.075))
  }
  const data = new Float32Array(active)
  function slide(p, leg, right) {
    const { hipOrigin: H, along: U, across: V } = leg
    const bend = leg.forward
    if (bend < 1e-6) return
    for (let k = 0; k < data.length; k += 4) {
      const i = data[k],
        side = right ? 1 - data[k + 3] : data[k + 3]
      if (!side) continue
      const x = p[i] - H[0],
        y = p[i + 1] - H[1],
        z = p[i + 2] - H[2]
      const distance = x * V[0] + y * V[1] + z * V[2]
      if (distance <= 0.047) continue
      const q = x * U[0] + y * U[1] + z * U[2]
      const target = 0.265 * data[k + 1] - q
      const allowance = 0.043
      const small = target / allowance
      const delta =
        (target / Math.sqrt(1 + small * small)) *
        ease((distance - 0.047) / 0.032) *
        bend *
        side *
        data[k + 2]
      p[i] += U[0] * delta
      p[i + 1] += U[1] * delta
      p[i + 2] += U[2] * delta
    }
  }
  return (p) => {
    slide(p, frame.left, false)
    slide(p, frame.right, true)
  }
}

/**
 * Register a real garment against the bind skeleton. Each callback consumes
 * fresh world coordinates and the current rig. It can be sampled or scrubbed
 * in any order, before CPU or GPU normals are rebuilt.
 */
export function fitGarment(surface, base, bone, meta, source) {
  const trousers = surface.area === 'pants'
  const pullover = surface.wardrobe === 'knit' && surface.area === 'top'
  const upper = surface.wardrobe === 'coat' || surface.wardrobe === 'ivory'
  if (!trousers && !pullover && !upper) return null
  if (trousers || pullover) applyTrim(surface, base, bone, source)
  const frame = bodyFrame(meta)
  const support = seatSupport(surface, base, bone, frame)
  if (upper && !support) return null
  if (!trousers) {
    const edge = pullover
      ? hem(base, bone, source.blocks[surface.id + '.uv'], frame)
      : surface.wardrobe === 'ivory'
        ? tuckedEdge(base, bone, frame)
        : null
    return (p, m, ac) => {
      frame.update(m)
      edge?.(p, m, ac)
      support?.(p, m)
    }
  }
  const navy = surface.wardrobe === 'navy'
  const release = unfold(base, frame)
  const clearance = cuffs(base, frame)
  const relax = fairSaddle(base, source.blocks[surface.id + '.index'], frame)
  const hips = rise(base, frame, navy),
    knees = flexion(base, frame, navy)
  return (p, m, ac) => {
    frame.update(m)
    hips(p, m, ac)
    knees(p)
    relax(p)
    release(p)
    clearance(p, m)
    support?.(p, m)
  }
}
