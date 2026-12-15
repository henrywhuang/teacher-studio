import { poseSampler } from './kinematics.js'
import { prepareNormalSupport, localNormals } from './deform/adjacency.js'
import { handLight } from './deform/hand-light.js'
import { crownGuide } from './crown.js'
import { fringeGuide, fringeTravel, travelScale } from './fringe.js'
import { cameraSupport } from './bounds.js'
import { fitGarment } from './fit/index.js'
import { armholes } from './tailoring.js'
import { planLook, fetchAsset, getAtlas, bytesFor } from './resources.js'
import { unpackVoice, addVoice } from './voice.js'
import { Group, Vector3, Texture } from 'three'
import { makeSurface, readPack } from './pack.js'
import { defaults, oral, isLesson } from './model.js'
import { teachingPath } from './stage/teaching.js'
import { Grip } from './grip.js'
import { fingerSolver } from './fingers.js'
import { articulateJaw, retraction } from './jaw.js'
import { section, tongueSkin } from './diction/tongue.js'
import { oralMotion } from './diction/oral.js'
import { junction } from './diction/junction.js'
import { armChains, adjustReach, glove, placeGlove } from './clearance.js'

const clamp = (x, l, h) => Math.min(h, Math.max(l, x))
const lerp = (a, b, t) => a + (b - a) * t
const num = (x) => Number(x.toFixed(4)).toString()
const unitFrame = (v, n) => clamp(Number(v) || 0, 0, 1) * (n - 1)
const defer = () => new Promise((resolve) => setTimeout(resolve, 0))

// The animation stream stores rigid bind-to-current transforms and the
// post-skinning residual in each vertex's joint frame. Reconstruct the two
// temporal differences modulo 2^16, undoing the byte planes only once.
function decodeTrack({ meta, blocks }) {
  if (meta.tiles) return unpackVoice({ meta, blocks })
  const frames = meta.frames,
    parts = new Map()
  for (const [id, count] of Object.entries(meta.ids)) {
    const ids = blocks[id + 'i'],
      bytes = blocks[id + 'v']
    const stride = count * 3,
      n = frames.length * stride
    if (ids.length !== count || bytes.length !== n * 2) throw Error('動作檔案長度不符')
    const values = new Int16Array(n)
    for (let i = 0; i < n; i++) values[i] = bytes[i] | (bytes[i + n] << 8)
    for (let i = stride; i < stride * 2 && i < n; i++) values[i] += values[i - stride]
    for (let i = stride * 2; i < n; i++) values[i] += 2 * values[i - stride] - values[i - stride * 2]
    parts.set(id, { index: ids.slice(), values, stride })
  }
  return { frames, parts, units: meta.units }
}
function seek(track, f) {
  const s = track.frames
  let i = 0
  while (i < s.length - 2 && s[i + 1] < f) i++
  const w = s.length === 1 ? 0 : clamp((f - s[i]) / (s[i + 1] - s[i]), 0, 1)
  return { parts: track.parts, i, w, scale: 1 / track.units }
}
function addPacked(out, raw, id, k) {
  const idx = raw[id + 'i'],
    v = raw[id + 'v']
  if (!idx || k === 0) return
  for (let j = 0; j < idx.length; j++) {
    const p = idx[j] * 3,
      b = j * 3
    out[p] += k * v[b]
    out[p + 1] += k * v[b + 1]
    out[p + 2] += k * v[b + 2]
  }
}
function addFrame(out, id, t) {
  const data = t.parts.get(id)
  if (!data) return
  if (data.groups) return addVoice(out, data, t)
  const { index: idx, values: v, stride } = data,
    lo = stride * t.i,
    hi = t.w ? lo + stride : lo
  const a = (1 - t.w) * t.scale,
    b = t.w * t.scale
  for (let j = 0; j < idx.length; j++) {
    const p = idx[j] * 3,
      i = lo + j * 3,
      h = hi + j * 3
    out[p] += a * v[i] + b * v[h]
    out[p + 1] += a * v[i + 1] + b * v[h + 1]
    out[p + 2] += a * v[i + 2] + b * v[h + 2]
  }
}
function anchors(points, meta, M) {
  for (const [label, [b, x, y, z]] of Object.entries(meta.marks)) {
    const i = 12 * b
    points[label].set(
      M[i] * x + M[i + 1] * y + M[i + 2] * z + M[i + 3],
      M[i + 4] * x + M[i + 5] * y + M[i + 6] * z + M[i + 7],
      M[i + 8] * x + M[i + 9] * y + M[i + 10] * z + M[i + 11],
    )
  }
  const i = meta.marks.head[0] * 12
  points.forward.set(-M[i + 1], -M[i + 5], -M[i + 9])
  points.up.set(M[i + 2], M[i + 6], M[i + 10])
}
const blinkLut = [0, 0.151204, 0.775973, 1, 0.956103, 0.667809, 0.343143, 0.156391, 0.065397, 0.020789, 0]
function blinkCurve(age) {
  const t = age * 30
  return t >= 0 && t < 10 ? lerp(blinkLut[t | 0], blinkLut[(t | 0) + 1], t % 1) : 0
}
// Resolve authored lip movement even without a manual slider. The common
// layer has the first jaw basis. A wider motion or an earlier pack without
// that basis still needs the full expression library.
const extended = new Set(['Jaw','Seal','Funnel','LowerLip','Tongue','Corner.L','Corner.R'])
function needsExpressionPack(keys, action, common) {
  const samples = action.blocks.channels ?? action.meta.channels
  const quarter = common?.meta.sets?.['Jaw@0.25']
  return samples.some((value, i) => {
    if (Math.abs(value) <= 1e-6) return false
    const key = keys[i % keys.length]
    if (key === 'Jaw' && quarter && value > 0 && value <= .25) return false
    return extended.has(key)
  })
}

function facialWeights(s, ac, v) {
  const table = new Map()
  const add = (name, q) => {
    if (Math.abs(q) > 1e-5) table.set(name, (table.get(name) || 0) + q)
  }
  function basis(name, q, step = 1) {
    const a = Math.abs(q) / step,
      l = Math.floor(a),
      w = a - l,
      sign = Math.sign(q)
    if (l > 0) add(name + '@' + num(sign * step * l), 1 - w)
    if (w > 1e-6) add(name + '@' + num(sign * step * (l + 1)), w)
  }
  const set = new Set(Object.keys(ac.face))
  for (const side of ['L', 'R']) {
    const t = v['Blink.' + side]
    add('Blink.' + side + '@1', t * (2 * t - 1))
    add('Blink.' + side + '@0.5', 4 * t * (1 - t))
    // The moving lash line must meet the opposing lid throughout a blink.
    // Each half acts on both the head and the attached eyelashes.
    // At closure the cheek no longer lifts the lower lid. Diction moves
    // the facial surface directly but the lash and waterline meshes still
    // need the same change. Apply the correction before subtracting any
    // recorded speech, so a manual blink can interrupt a captured smile.
    add('SmileLid.' + side + '@1', Math.max(0, v.Smile) * ((ac.diction ? 1 : 0) - t))
    add('GazeLid.' + side + '@1', -t * v.GazeY)
    if (side === 'R') {
      const pressure = (1 - t) * (0.63 + 0.37 * Math.max(0, v.GazeY))
      add('LashFold.R@1', Math.max(0, -v['Brow.R']) * (pressure / 0.63 - 1))
    }
    const open = (v.LidLift || 0) * (1 - t) ** 2 * clamp(1.35 + 1.9 * v['Brow.' + side], 0, 1)
    add('LidLift.' + side + '@1', open)
    basis('Brow.' + side, v['Brow.' + side])
    basis('Corner.' + side, v['Corner.' + side])
  }
  basis('GazeX', v.GazeX, 0.25)
  basis('GazeY', v.GazeY, 0.25)
  if (ac.diction) return table
  if (ac.viseme && !oral.some((key) => set.has(key))) {
    if (ac.viseme !== 'Rest') add('v' + ac.viseme, 1)
  } else {
    const jaw = v.Jaw * (1 - v.Seal),
      p = v.Funnel
    if (p > 0.001 && jaw > 0.001) {
      const blend = (x, t) => {
        let k = 0
        while (k < t.length - 2 && x > t[k + 1]) k++
        const f = (x - t[k]) / (t[k + 1] - t[k])
        return [
          [t[k], 1 - f],
          [t[k + 1], f],
        ]
      }
      for (const [f, fm] of blend(p, [0, 0.25, 0.5, 0.75, 1])) {
        for (const [j, jm] of blend(jaw, [0, 0.3, 0.6, 1])) {
          if (f && j) add('round@' + num(f) + ',' + num(j), fm * jm)
          else if (f) add('Funnel@' + num(f), fm * jm)
          else if (j) {
            const a = Math.floor(j * 4),
              frac = j * 4 - a
            if (a) add('Jaw@' + num(a / 4), fm * jm * (1 - frac))
            if (frac) add('Jaw@' + num((a + 1) / 4), fm * jm * frac)
          }
        }
      }
    } else {
      basis('Jaw', jaw, 0.25)
      basis('Funnel', p, 0.25)
    }
    if (s.dentition) add('Retraction@1', retraction(v))
    basis('Seal', v.Seal)
    basis('LowerLip', v.LowerLip * (1 - v.Seal))
    for (const key of ['Smile', 'Spread', 'Tongue']) basis(key, v[key])
  }
  return table
}

// Sum triangle area vectors and normalize once. No mesh allocations are
// needed on the hot path, including for eye and face close-ups.
function normals(geo, p, matrix, joint) {
  const n = geo.attributes.normal.array,
    T = geo.index.array
  n.fill(0)
  for (let j = 0; j < T.length; j += 3) {
    const a = T[j] * 3,
      b = T[j + 1] * 3,
      c = T[j + 2] * 3
    const u = p[b] - p[a],
      v = p[b + 1] - p[a + 1],
      w = p[b + 2] - p[a + 2]
    const s = p[c] - p[a],
      t = p[c + 1] - p[a + 1],
      r = p[c + 2] - p[a + 2]
    const x = v * r - w * t,
      y = w * s - u * r,
      z = u * t - v * s
    n[a] += x
    n[a + 1] += y
    n[a + 2] += z
    n[b] += x
    n[b + 1] += y
    n[b + 2] += z
    n[c] += x
    n[c + 1] += y
    n[c + 2] += z
  }
  for (let k = 0; k < n.length; k += 3) {
    const v = n[k],
      u = n[k + 1],
      w = n[k + 2],
      d = 1 / Math.sqrt(v * v + u * u + w * w + 1e-36)
    if (matrix) {
      n[k] = d * (v * matrix[joint] + u * matrix[joint+1] + w * matrix[joint+2])
      n[k+1] = d * (v * matrix[joint+4] + u * matrix[joint+5] + w * matrix[joint+6])
      n[k+2] = d * (v * matrix[joint+8] + u * matrix[joint+9] + w * matrix[joint+10])
    } else {
      n[k] *= d
      n[k+1] *= d
      n[k+2] *= d
    }
  }
  geo.attributes.position.needsUpdate = true
  geo.attributes.normal.needsUpdate = true
}
function poseSurface(item, M, wind, phase, fan, actor, solver, upload, torso, limits) {
  const geo = item.s.mesh.geometry,
    p = item.working
  const support = item.s.support
  const A = support ? support.position.array : geo.attributes.position.array
  const ids = support?.ids
  const bone = item.bone,
    area = item.s.area
  const tail = area === 'ponytail',
    fringe = area === 'fringe',
    hair = tail || fringe
  const a = (wind.Heading * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  // Posterior direction of the current thorax, including deep forward
  // bends. Only the inward component compresses against the back.
  const nx = M[torso + 1], ny = M[torso + 5], nz = M[torso + 9]
  const l = wind.Wind * (fringe ? 0.018 : 0.089),
    omega = phase * wind.Tempo * 2.4
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity
  const count = ids ? ids.length : bone.length
  for (let q = 0; q < count; q++) {
    const j = ids ? ids[q] : q
    const k = j * 3,
      b = bone[j] * 12
    const x = p[k],
      y = p[k + 1],
      z = p[k + 2]
    let u = M[b] * x + M[b + 1] * y + M[b + 2] * z + M[b + 3]
    let v = M[b + 4] * x + M[b + 5] * y + M[b + 6] * z + M[b + 7]
    let w = M[b + 8] * x + M[b + 9] * y + M[b + 10] * z + M[b + 11]
    if (hair) {
      const t = clamp(tail ? (1.515 - z) * 2.53 : (1.553 - z) * 7.45, 0, 1)
      const bend = t * t
      if (t > 0.001) {
        const q = omega - 1.26 * t + 1.7 * x
        const wave =
          (0.54 + 0.65 * Math.sin(q) + 0.22 * Math.sin(1.73 * q + 0.41) + 0.079 * Math.cos(3.1 * q)) *
          l *
          bend
        const lift = (1 - (tail ? wind.Drape : wind.LockGuide)) * bend
        if (tail) {
          const fanOut = x * ((wind.Fan - fan) * 0.66) * t
          const du = wave * c + M[b] * fanOut + nx * lift * 0.047
          const dv = wave * s + M[b + 4] * fanOut + ny * lift * 0.047
          const dw = wave * wave * 1.25 + M[b + 8] * fanOut + nz * lift * 0.047 + lift * 0.026
          const inward = Math.max(0, -(nx * du + ny * dv + nz * dw))
          // Measure free travel in the same local coordinate frame as
          // the jacket. Its deepest upper-back sample is about 111 mm behind
          // the thorax; leave 5 mm for surface curvature and interpolation.
          const rear = (u - M[torso + 3]) * nx + (v - M[torso + 7]) * ny + (w - M[torso + 11]) * nz
          const travel = Math.max(0, rear - 0.116)
          const ratio = inward / (0.0003 + 0.0018 * bend + travel)
          // A lock travelling along a raised seam must clear its curved
          // edge. This extra offset fades both at rest and in free air.
          const close = clamp((0.130 - rear) / 0.036, 0, 1)
          const sweep = du * du + dv * dv + dw * dw
          const glide = 0.008 * close * close * sweep / (sweep + 0.000625)
          const release = glide + inward - inward / Math.sqrt(1 + ratio * ratio)
          u += du + nx * release
          v += dv + ny * release
          w += dw + nz * release
        } else {
          const dx = wave * c + M[b] * Math.sign(x) * lift * 0.009
          const dy = wave * s - lift * 0.018
          const dz = wave * wave * 3.1 + lift * 0.006
          const side = x < 0 ? 0 : 1
          const scale = travelScale(dx, dy, dz, limits[side] * bend)
          u += dx * scale
          v += dy * scale
          w += dz * scale + limits[side + 2] * bend
        }
      }
    }
    const dest = q * 3
    A[dest] = u
    A[dest + 1] = v
    A[dest + 2] = w
    if (u < x0) x0 = u
    if (u > x1) x1 = u
    if (v < y0) y0 = v
    if (v > y1) y1 = v
    if (w < z0) z0 = w
    if (w > z1) z1 = w
  }
  item.tailor?.(A)
  item.fit?.(A, M, actor)
  geo.boundingBox.min.set(x0, y0, z0)
  geo.boundingBox.max.set(x1, y1, z1)
  if (solver) {
    // Seam constraints operate in world space. Their normals still run
    // in the same GPU pass as the rest of the body.
    if (support) solver.move(item.s, p, upload, false)
    else solver.move(item.s, A, true, true)
  } else {
    if (item.localNormals) normals(geo, p, M, bone[0] * 12)
    else normals(geo, geo.attributes.position.array, null, 0)
    item.repair?.(p, M, bone)
  }
}

export async function createActor(options = {}, onSurface = () => {}) {
  const meta = await fetchAsset('scene.json', 'json'),
    n = meta.bones.length,
    M = new Float32Array(n * 12)
  const solver = options.deformer
  const matrices = poseSampler(meta.joints, n)
  const arms = armChains(meta.bones)
  const poseDigits = fingerSolver(n)
  const thorax = meta.bones.indexOf('Thorax')
  if (thorax < 0) throw Error('角色缺少胸椎關節。')
  const surfaces = [],
    items = [],
    group = new Group(),
    loaded = new Set(),
    cache = new Map()
  const marks = Object.fromEntries(
    [...Object.keys(meta.marks), 'up', 'forward'].map((k) => [k, new Vector3()]),
  )
  let serial = 0,
    disposed = false,
    active = null,
    rebuild = true,
    lastFrame = -1,
    priorL = -1,
    priorR = -1,
    lastClock = -1,
    windTime = 0
  const grip = { L: new Grip(), R: new Grip() }
  const blinkStart = { L: -20, R: -20 }
  let queued = null,
    dirty = true
  // A dressed lesson uses six files. Nine slots evicted the first half
  // of the previous performance and caused cascading re-decodes on A/B.
  // Keep two full performances only on higher-memory, non-touch desktops.
  const trackSlots = globalThis.navigator?.deviceMemory >= 8 &&
    !globalThis.matchMedia?.('(pointer: coarse)').matches ? 13 : 9
  const request = (path) => {
    const old = cache.get(path)
    if (old) {
      cache.delete(path)
      cache.set(path, old)
      return old
    }
    const loading =
      path === meta.atlas
        ? typeof Image === 'function'
          ? getAtlas(path).then((image) => {
              const map = new Texture(image)
              map.needsUpdate = true
              return map
            })
          : Promise.resolve(null)
        : readPack(path)
    const job = loading
      .then((pack) => {
        if (path.startsWith('takes/') && !path.endsWith('/rig.bin'))
          return decodeTrack(pack)
        return pack
      })
      .catch((err) => {
        cache.delete(path)
        throw err
      })
    cache.set(path, job)
    const tracks = [...cache.keys()].filter((k) => k.startsWith('takes/'))
    while (tracks.length > trackSlots) cache.delete(tracks.shift())
    return job
  }
  function attach(g, source, atlas, support) {
    if (loaded.has(g)) return
    for (const id of Object.keys(source.meta)) {
      const surf = makeSurface(id, g, source)
      const base = source.blocks[id + '.position']
      if (surf.area === 'head' && atlas) surf.map = atlas
      const hand = surf.area === 'hand' ? glove(base, meta.marks['hand.' + surf.side][3]) : null
      if (hand) {
        // A point rigidly attached to the wrist. Capture the centre once
        // in bind space so opening the fingers cannot reframe the palm.
        const centre = surf.mesh.geometry.boundingBox.getCenter(new Vector3())
        const key = 'palm.' + surf.side
        meta.marks[key] = [meta.marks['hand.' + surf.side][0], ...centre.toArray()]
        marks[key] = new Vector3()
      }
      const bone = source.blocks[id + '.bone']
      if (hand) surf.occluders = handLight(base, bone, meta.bones, surf.side)
      const tailor = armholes(surf)
      const fit = fitGarment(surf, base, bone, meta, source)
      if (solver) {
        if (!tailor && !fit) surf.support = cameraSupport(surf, support)
        solver.attach(surf, bone)
      }
      const index = Number(id.slice(1))
      const expressive =
        index === 0 ||
        index === 3 ||
        index === 5 ||
        (index >= 16 && index < 39 && index !== 29 && index !== 34)
      items.push({
        s: surf,
        base,
        tailor,
        fit,
        bone,
        hand,
        expressive,
        localNormals: !solver && localNormals(surf, bone),
        repair: solver ? null : prepareNormalSupport(surf),
        working: solver?.get(surf)?.working ?? base.slice(),
        ordinal: Number(id.slice(1)),
      })
      surf.mesh.visible = false
      group.add(surf.mesh)
      surfaces.push(surf)
      onSurface(surf)
    }
    loaded.add(g)
  }
  async function setActor(actor) {
    if (disposed) return
    const id = ++serial
    const state = structuredClone(actor)
    const { groups, key, manualLips, urls } = planLook(state, meta, !!solver)
    const packs = {}
    let total = Object.values(urls).reduce((sum, path) => sum + bytesFor(path), 0)
    let done = 0
    await Promise.all(
      Object.entries(urls).map(async ([name, path]) => {
        packs[name] = await request(path)
        if (id !== serial || disposed) return
        if (name === 'action' && !state.diction && !urls.voice && !urls.face &&
            needsExpressionPack(meta.keys, packs.action, await request(urls.eyes))) {
          const extra = 'expressions.bin'
          total += bytesFor(extra)
          packs.face = await request(extra)
          done += bytesFor(extra)
        }
        done += bytesFor(path)
        if (id === serial && !disposed)
          options.onProgress?.({ progress: done / total, label: '準備角色' })
      }),
    )
    if (disposed || id !== serial) return
    for (const g of groups) attach(g, packs[g], packs.atlas, packs.support)
    if (packs.eyes) {
      const face = packs.face || packs.eyes
      if (face.meta.units !== packs.eyes.meta.units) throw Error('表情比例不符')
      packs.face = { meta: face.meta, blocks: { ...face.blocks, ...packs.eyes.blocks } }
    }
    for (const item of items) item.s.mesh.visible = groups.includes(item.s.wardrobe)
    const track = isLesson(state.clip) ? teachingPath(state.clip, meta, packs.action, matrices) : null
    const animateHands = state.animate && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!packs.hands && animateHands && (grip.L.active || grip.R.active)) packs.hands = active?.packs.hands
    for (const side of ['L', 'R'])
      grip[side].set(state.hands[side], packs.hands?.meta.fistPath, animateHands, state['curl' + side])
    const limits = fringeTravel(key, groups[1], !!state.clip)
    active = { state, packs, groups, manualLips, key, track, limits }
    dirty = rebuild = true
  }
  let controls = {}, lastReading = null, tongueSection = null
  const lipSection = new Float32Array(58)
  function update(time, elapsed, delta, reading = null) {
    if (!active || disposed) return null
    const { state: ac, packs: a, groups } = active,
      motion = !!ac.clip,
      act = a.action
    const f = motion ? unitFrame(time, act.meta.frames) : 0
    const changing = rebuild || f !== lastFrame
    const oldClock = lastClock
    lastClock = elapsed
    if (ac.animate) windTime += clamp(oldClock >= 0 ? elapsed - oldClock : delta, 0, 0.12)
    const flowing = ac.outfit.hair && ac.animate && ac.wind.Wind > 0.0001 && lastClock !== oldClock
    if (queued) {
      for (const s of queued) blinkStart[s] = elapsed
      queued = null
    }
    const channels = motion ? act.blocks.channels : act.meta.channels
    const lo = Math.floor(f),
      j = lo * meta.keys.length,
      k = Math.ceil(f) * meta.keys.length
    const v = {}
    for (let i = 0; i < meta.keys.length; i++)
      v[meta.keys[i]] = lerp(channels[j + i], channels[k + i], f - lo)
    // Keep the complete captured jaw and tongue performance during a
    // manual blink. Only replace channels the visitor actually changed.
    const speech = !!a.voice && !active.manualLips
    const recorded = speech ? { ...v } : null
    if (ac.viseme)
      oral.forEach((key, i) => {
        v[key] = meta.visemes[ac.viseme][i]
      })
    Object.assign(v, ac.face)
    const spoken = ac.diction ? reading : null
    const speaking = spoken !== lastReading
    if (spoken) {
      Object.assign(v, spoken)
      v['Corner.L'] = v['Corner.R'] = 0
    }
    const timed = ac.autoBlink && ac.animate && !motion ? blinkCurve((windTime + 1.13) % 4.27) : 0
    for (const s of ['L', 'R']) {
      const b = 'Blink.' + s,
        t = Math.max(blinkCurve(elapsed - blinkStart[s]), ac.face[b] == null ? timed : 0)
      v[b] = Math.max(v[b], t)
    }
    controls = v
    const faceChange = changing || dirty || speaking || priorL !== v['Blink.L'] || priorR !== v['Blink.R']
    const dt = oldClock < 0 ? 0 : Math.max(0, elapsed - oldClock)
    const left = grip.L.advance(dt), right = grip.R.advance(dt)
    const gripping = left || right
    const moved = faceChange || flowing || gripping
    const motionChanged = motion && lastFrame !== f
    if (moved) {
      if (changing || gripping) {
        matrices(M, act.blocks.rig, f, n)
        adjustReach(M, arms, ac, grip)
        poseDigits(M, a.hands, grip)
      }
      if (changing || gripping || speaking) {
        if (meta.dentition) articulateJaw(M, meta.dentition, v)
        anchors(marks, meta, M)
      }
      const weights = facialWeights(meta, ac, v)
      const oralMove = spoken && faceChange ? oralMotion(a.oral, v, M, meta.bones) : null
      if (speech) {
        for (const [name, k] of facialWeights(meta, ac, recorded)) {
          weights.set(name, (weights.get(name) || 0) - k)
        }
        for (const [name, k] of weights) if (Math.abs(k) < 1e-6) weights.delete(name)
      }
      const tracks = {}
      if (motion) for (const g of groups) tracks[g] = seek(a['@' + g], f)
      if (speech) tracks.voice = seek(a.voice, f)
      const fan = ac.pose === 'Portrait' ? 1 : ac.pose === 'Back' ? 0 : 0.75
      const travel = active.limits(f)
      if (solver) solver.begin(M, ac.wind, windTime, fan, thorax, travel)
      for (const x of items) {
        const s = x.s
        if (!s.mesh.visible) continue
        const facial = x.ordinal < 39,
          windable = s.area === 'ponytail' || s.area === 'fringe'
        if (!changing && !gripping && !(facial && faceChange) && !(windable && flowing)) continue
        const p = x.working
        const localChanged =
          rebuild ||
          (x.hand && (s.side === 'L' ? left : right)) ||
          (facial && faceChange && x.expressive) ||
          (motionChanged && tracks[s.wardrobe].parts.has(s.id))
        if (localChanged) {
          p.set(x.base)
          if (facial && speech) addFrame(p, s.id, tracks.voice)
          else if (motion) addFrame(p, s.id, tracks[s.wardrobe])
          else addPacked(p, act.blocks, s.id, 1 / meta.units)
          // Only the swept locks and their fine fibres share the crown.
          // Lazy construction keeps the neutral cut free of extra uploads.
          if (ac.wind.CrownLift && (s.id === 'p39' || s.id === 'p40')) {
            const guide = (x.crown ??= crownGuide(x.base))
            const amount = clamp(ac.wind.CrownLift, -1, 1)
            for (let j = 0; j < p.length; j++) p[j] += amount * guide[j]
          }
          if (ac.wind.FringeTaper && (s.id === 'p43' || s.id === 'p44')) {
            const guide = (x.fringe ??= fringeGuide(s.id, x.base))
            const amount = clamp(ac.wind.FringeTaper, 0, 1)
            for (let j = 0; j < p.length; j++) p[j] += amount * guide[j]
          }
          if (x.hand && grip[s.side].active) {
            const target = x.hand.work
            target.set(x.base)
            grip[s.side].pose(target, a.hands, s.id, addPacked)
            placeGlove(x.hand, p, grip[s.side].palmWeight())
          }
          // Named GLB sliders also carry a neutral-jaw dental delta.
          // In this player all enamel is rigid on the actual joint.
          if (facial && !(meta.dentition && s.area === 'teeth'))
            for (const [key, val] of weights) {
              if (spoken && s.id === 'p0' && key.startsWith('SmileLid.')) continue
              const q =
                !a.eyes?.meta.sets?.['GazeLid.L@1'] && key.startsWith('GazeY') && s.area !== 'iris'
                  ? val * (1 - (s.side ? v['Blink.' + s.side] : (v['Blink.L'] + v['Blink.R']) * 0.5))
                  : val
              addPacked(p, a.face.blocks, key + '.' + s.id, q / a.face.meta.units)
            }
          if (oralMove && facial) {
            if (x.junction === undefined) x.junction = junction(s.id, a.oral.blocks, x.bone)
            oralMove(s.id, p, x.junction)
            if (s.id === 'p0') {
              // Contiguous central meridian, split at the paired lip seam.
              for (let k = 0, r = 15047 * 3; k < lipSection.length; k += 2, r += 3) {
                lipSection[k] = -p[r + 1] * 1000
                lipSection[k + 1] = p[r + 2] * 1000 - 1456.52
              }
            }
          }
          if (spoken && s.id === 'p5') {
            // Analytic tongue overrides the coarse single-axis legacy delta.
            // The rig still carries the result through every head and pose.
            const skin = x.tongueSkin ??= tongueSkin(x.base)
            skin(p, v)
            tongueSection = section(p, tongueSection ?? undefined)
          }
        }
        if (x.hand) s.occluders.update(M)
        poseSurface(x, M, ac.wind, windTime, fan, ac, solver, !!localChanged, thorax * 12, travel)
      }
      dirty = rebuild = false
      lastReading = spoken
      if (!spoken) tongueSection = null
      lastFrame = f
      priorL = v['Blink.L']
      priorR = v['Blink.R']
    }
    // Mouth window in head-local metres. Diction reads both actual lip
    // margins. Other actions use their jaw and funnel when no section exists.
    const hinge = clamp((v.Jaw ?? 0) * (1 - (v.Seal ?? 0)), 0, 1)
    const aperture = spoken
      ? Math.max(0, (lipSection[29] - lipSection[31]) * 0.0005)
      : hinge * 0.012 * (1 - 0.46 * (v.Funnel ?? 0))
    const lipDepth = spoken
      ? (lipSection[28] + lipSection[30]) * 0.0005 + meta.marks.head[2]
      : 0.097 + 0.008 * (v.Funnel ?? 0)
    const lipLevel = spoken
      ? 1.45652 + (lipSection[29] + lipSection[31]) * 0.0005 - meta.marks.head[3]
      : -0.073 - hinge * 0.009
    return {
      moved,
      aperture, lipDepth, lipLevel,
      motionChanged: motionChanged || gripping || speaking,
      track: active.track,
      frame: f,
      points: marks,
      funnel: v.Funnel,
      blinkL: v['Blink.L'],
      blinkR: v['Blink.R'],
    }
  }
  function dispose() {
    disposed = true
    serial++
    for (const s of surfaces) {
      s.mesh.geometry.dispose()
      s.map?.dispose()
    }
    group.clear()
    surfaces.length = 0
    items.length = 0
    active = null
    cache.clear()
  }
  const api = {
    lipSection,
    get tongueSection() {
      return tongueSection
    },
    get controls() {
      return controls
    },
    group,
    surfaces,
    setActor,
    update,
    dispose,
    blink(side = 'LR') {
      queued = side
      dirty = true
    },
  }
  try {
    await setActor(options.initialActor || defaults().actor)
    await defer()
    if (!solver) update(0, 0, 0)
    return api
  } catch (err) {
    dispose()
    throw err
  }
}
