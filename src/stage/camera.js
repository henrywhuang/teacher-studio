import { Matrix4, OrthographicCamera, Vector3 } from 'three'
import { travel } from './travel.js'
import { teachingBounds } from './teaching.js'

const radians = Math.PI / 180
export const near = 0.1,
  far = 8.1
const centreDepth = (near + far) / 2
const feet = new Set(['foot', 'shoe', 'sole'])
const skull = new Set(['head', 'ear', 'crown', 'brow'])
const fingers = new Set(['hand', 'nail', 'watch'])
const basis = new Matrix4()

export function aim(camera, position, right, up, towards, width, height) {
  camera.position.copy(position).addScaledVector(towards, centreDepth)
  camera.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, towards))
  camera.left = -width / 2
  camera.right = width / 2
  camera.top = height / 2
  camera.bottom = -height / 2
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
}

/**
 * Read the projected silhouettes from the active geometry, including
 * fingertips. A rectangular 3-D bounding box would leave wide, empty
 * corners at oblique views and pull the camera too far back.
 */
export function frameBounds(surfaces, focus, right, up) {
  const rx = right.x,
    ry = right.y
  const ux = up.x,
    uy = up.y,
    uz = up.z
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity
  let tail0 = Infinity,
    tail1 = -Infinity
  const hand = focus.startsWith('hand.')
  for (const { mesh, area, side, support } of surfaces) {
    if (!mesh.visible) continue
    if (focus === 'head' && area === 'ponytail') {
      // The tied section belongs in a profile. Keep a gust at the loose
      // ends from pulling a close-up off the eyes.
      const { position, uv } = support || mesh.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        if (uv.array[i * 2] > 0.44) continue
        const r = position.array[i * 3] * rx + position.array[i * 3 + 1] * ry
        if (r < tail0) tail0 = r
        if (r > tail1) tail1 = r
      }
      continue
    }
    if (hand && !(fingers.has(area) && focus.endsWith(side))) continue
    if (focus === 'feet' && !feet.has(area)) continue
    if ((focus === 'head' || focus === 'bust') && !skull.has(area)) continue
    const box = mesh.geometry.boundingBox
    if (box && !box.isEmpty()) {
      // Project each cheap box first. For level cardinal views these are
      // exact. Else only the meshes that might extend the current outline
      // need a full vertex scan.
      const a = box.min,
        b = box.max
      const left = rx * (rx < 0 ? b.x : a.x) + ry * (ry < 0 ? b.y : a.y)
      const right = rx * (rx < 0 ? a.x : b.x) + ry * (ry < 0 ? a.y : b.y)
      const bottom = ux * (ux < 0 ? b.x : a.x) + uy * (uy < 0 ? b.y : a.y) + uz * (uz < 0 ? b.z : a.z)
      const top = ux * (ux < 0 ? a.x : b.x) + uy * (uy < 0 ? a.y : b.y) + uz * (uz < 0 ? a.z : b.z)
      if (left >= x0 && right <= x1 && bottom >= y0 && top <= y1) continue
      if (Math.abs(rx * ry) < 1e-9 && Math.abs(uz) > 0.99999999) {
        x0 = Math.min(x0, left)
        x1 = Math.max(x1, right)
        y0 = Math.min(y0, bottom)
        y1 = Math.max(y1, top)
        continue
      }
    }
    const p = (support || mesh.geometry.attributes).position.array
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i],
        y = p[i + 1]
      const r = x * rx + y * ry
      const u = x * ux + y * uy + p[i + 2] * uz
      if (r < x0) x0 = r
      if (r > x1) x1 = r
      if (u < y0) y0 = u
      if (u > y1) y1 = u
    }
  }
  return x0 > x1 ? null : { x0, x1, y0, y1, tail0, tail1 }
}

// Give the complete take one composition. When the actor stands up or
// crouches her feet stay planted and her head moves through the shot.
// The live mesh still guards against new wardrobe or gesture extrema.
function takeBounds(cloud, right, up, actual) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity
  for (let i = 0; i < cloud.length; i += 3) {
    const x = cloud[i],
      y = cloud[i + 1],
      z = cloud[i + 2]
    const r = (x * right.x + y * right.y) * 0.001
    const u = (x * up.x + y * up.y + z * up.z) * 0.001
    x0 = Math.min(x0, r)
    x1 = Math.max(x1, r)
    y0 = Math.min(y0, u)
    y1 = Math.max(y1, u)
  }
  if (actual) {
    // Preserve at least 4% headroom if a limb extends beyond the baked
    // support points. Small differences need no visible camera correction.
    const dx = (x1 - x0) * 0.028,
      dy = (y1 - y0) * 0.028
    x0 = Math.min(x0, actual.x0 + dx)
    x1 = Math.max(x1, actual.x1 - dx)
    y0 = Math.min(y0, actual.y0 + dy)
    y1 = Math.max(y1, actual.y1 - dy)
  }
  return { x0, x1, y0, y1 }
}

function orbit(yaw, pitch, right, up, towards) {
  const a = radians * yaw
  const e = radians * pitch
  const ca = Math.cos(a),
    sa = Math.sin(a)
  right.set(ca, sa, 0)
  towards.set(sa * Math.cos(e), -ca * Math.cos(e), Math.sin(e))
  up.crossVectors(towards, right)
}

function framePortrait(bounds, points, focus, right, up, towards, aspect) {
  const head = points.head
  const isBust = focus === 'bust'
  const pivot = head.dot(up)
  const crown = bounds?.y1 ?? pivot + 0.18
  const x0 = head.dot(right)
  const forward = right.dot(points.forward)
  // Preserve a little look room, then bound that shift on narrow screens.
  let x = x0 + forward * (isBust ? 0.012 : 0.023)
  const top = Math.max(pivot + 0.114, crown)
  const minWidth = isBust ? 0.59 : 0.368
  const side = Math.max(0, Math.abs(forward) - 0.33)
  let h = Math.max(isBust ? 1.005 : 0.403, (minWidth + 0.055 * side) / aspect)
  if (!isBust && bounds) {
    const left = Math.min(bounds.x0, Math.max(x0 - 0.29, bounds.tail0 ?? Infinity))
    const rightEdge = Math.max(bounds.x1, Math.min(x0 + 0.29, bounds.tail1 ?? -Infinity))
    h = Math.max(h, (rightEdge - left) / (0.91 * aspect))
    const room = 0.455 * h * aspect
    x = Math.min(left + room, Math.max(x, rightEdge - room))
  }
  const highView = towards.z * towards.z
  const y = isBust ? top - (0.415 - 0.19 * highView) * Math.min(h, 1.22) : top - 0.432 * Math.min(h, 0.454)
  return { x, y, h }
}

export function chooseShot(bounds, points, focus, right, up, towards, aspect) {
  if (focus === 'head' || focus === 'bust') {
    return framePortrait(bounds, points, focus, right, up, towards, aspect)
  }
  const wrist = focus.startsWith('hand.')
  const palm = wrist && points['palm.' + focus.at(-1)]
  if (palm) {
    // Hold the same physical field across the full curl, long fingers
    // through fist. A guard covers unusual combinations of wrist and cuff.
    const x = palm.dot(right), y = palm.dot(up)
    const size = 0.344 / Math.min(1, aspect)
    const reach = bounds ? Math.max(
      (bounds.x1 - x) / aspect, (x - bounds.x0) / aspect, bounds.y1 - y, y - bounds.y0,
    ) : 0
    return { x, y, h: Math.max(size, reach * 2.1) }
  }
  if (!bounds) {
    const anchor = points[focus] || points.head
    return { x: anchor.dot(right), y: anchor.dot(up), h: wrist ? 0.245 : 1.02 }
  }
  const { x0, x1, y0, y1 } = bounds
  const shoes = focus === 'feet'
  const footRise = shoes ? 0.088 * Math.abs(up.z) : 0
  const x = (x1 + x0) / 2
  const y = (y1 + y0 + footRise) / 2
  const margin = wrist ? 0.76 : shoes ? 0.79 : 0.865
  const h = Math.max(
    wrist ? 0.205 : shoes ? 0.325 : 0.61,
    Math.max((x1 - x0) / aspect, y1 + footRise - y0) / margin,
  )
  return { x, y, h }
}

export class Framing {
  camera = new OrthographicCamera(-1, 1, 1, -1, near, far)
  right = new Vector3()
  up = new Vector3()
  towards = new Vector3()
  target = new Vector3()
  view = { yaw: 0, pitch: 0, focus: 'bust', zoom: 1, x: 0, y: 0 }
  aspect = 1
  width = 1
  height = 1
  dirty = true
  bounds = null
  take = null
  spokenGesture = false

  resize(width, height) {
    this.aspect = width / height
    this.dirty = true
    this.bounds = null
  }

  setActor({ clip, shortStep, diction }) {
    this.take = travel[clip === 'Warrior' && shortStep ? 'WarriorShort' : clip] || null
    this.spokenGesture = !!(diction && clip)
    this.bounds = null
    this.dirty = true
  }

  setCamera(v) {
    const old = this.view
    if (v.yaw !== old.yaw || v.pitch !== old.pitch || v.focus !== old.focus) this.bounds = null
    if (!this.bounds || v.zoom !== old.zoom || v.x !== old.x || v.y !== old.y) {
      this.view = { ...v }
      this.dirty = true
    }
  }

  fit(surfaces, tick) {
    const { yaw, pitch, focus, zoom, x, y } = this.view
    const { right, up, towards, aspect } = this
    // On a pointing or explanatory gesture the speaker turns away from
    // the torso. Measure the pronunciation view from the head's horizontal
    // axis so that a profile stays side-on. Preserve nods, tilt and horizon.
    const forward = tick.points.forward
    const heading = this.spokenGesture && focus === 'head' && forward &&
      Math.hypot(forward.x, forward.y) > 1e-4 ? Math.atan2(forward.x, -forward.y) / radians : 0
    orbit(yaw + heading, pitch, right, up, towards)
    if (tick.moved || !this.bounds) {
      const actual = frameBounds(surfaces, focus, right, up)
      if (tick.track && (focus === 'body' || focus === 'feet'))
        this.bounds = teachingBounds(tick.track, tick.frame, focus, right, up, aspect, actual)
      else this.bounds = this.take && focus === 'body' ? takeBounds(this.take, right, up, actual) : actual
    }
    const shot = chooseShot(this.bounds, tick.points, focus, right, up, towards, aspect)
    this.height = shot.h / Math.max(0.05, zoom)
    this.width = this.height * aspect
    // The camera orbits in the model's +Z-up frame. Constructing its
    // basis explicitly keeps it upright even at the two vertical poles.
    this.target
      .copy(right)
      .multiplyScalar(shot.x - x * this.width)
      .addScaledVector(up, shot.y + y * this.height)
      .addScaledVector(towards, towards.dot(tick.points.head) * 0.7)
    aim(this.camera, this.target, right, up, towards, this.width, this.height)
    this.dirty = false
  }
}
