// Framing is computed once per take from the recorded joint transforms.
// All support radii are in metres. Nothing here changes a bone or a pose.
const landmarks = [
  ['head', 0.17],
  ['hand.L', 0.19], ['hand.R', 0.19],
  ['foot.L', 0.106], ['foot.R', 0.106],
  ['toe.L', 0.058], ['toe.R', 0.058],
]
const cache = new WeakMap()

export function teachingPath(clip, meta, action, matrices) {
  const { frames } = action.meta
  const { rig } = action.blocks
  if (cache.has(rig)) return cache.get(rig)
  const count = meta.bones.length, root = meta.bones.indexOf('Root')
  const bones = new Float32Array(12 * count)
  const path = new Float32Array(frames * 2)
  const stride = landmarks.length * 3
  const points = new Float32Array(stride * frames)
  for (let frame = 0; frame < frames; frame++) {
    matrices(bones, rig, frame, count)
    let at = frame * stride
    for (const [label] of landmarks) {
      const [index, x, y, z] = meta.marks[label]
      for (let row = 0; row < 3; row++) {
        const i = index * 12 + row * 4
        points[at++] = bones[i] * x + bones[i + 1] * y + bones[i + 2] * z + bones[i + 3]
      }
    }
    if (clip === 'Walk' && root >= 0) {
      path[2 * frame] = bones[root * 12 + 3]
      path[2 * frame + 1] = bones[root * 12 + 7]
    }
  }

  // Some Blender rigs keep the world root still and move the pelvis.
  // In that case take the floor-plane route from the smoothed head,
  // rejecting footfall bob and retaining all source mesh translations.
  if (clip === 'Walk' && Math.hypot(path.at(-2) - path[0], path.at(-1) - path[1]) < 0.1) {
    const radius = 10
    for (let frame = 0; frame < frames; frame++) {
      let x = 0, y = 0
      for (let i = -radius; i <= radius; i++) {
        const j = Math.min(frames - 1, Math.max(0, frame + i)) * stride
        x += points[j]
        y += points[j + 1]
      }
      path[frame * 2] = x / (radius * 2 + 1)
      path[frame * 2 + 1] = y / (radius * 2 + 1)
    }
  }
  const result = { clip, frames, points, stride, path }
  cache.set(rig, result)
  return result
}

function envelope(take, feet, right, up, follow) {
  const { points, frames, stride, path } = take
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let f = 0; f < frames; f++) {
    const tx = follow * path[f * 2], ty = follow * path[f * 2 + 1]
    for (let k = feet ? 3 : 0; k < landmarks.length; k++) {
      const i = stride * f + 3 * k
      const x = points[i] - tx, y = points[i + 1] - ty
      const a = x * right.x + y * right.y
      const b = x * up.x + y * up.y + points[i + 2] * up.z
      const radius = landmarks[k][1]
      x0 = Math.min(x0, a - radius)
      x1 = Math.max(x1, a + radius)
      y0 = Math.min(y0, b - radius)
      y1 = Math.max(y1, b + radius)
    }
  }
  return { x0, y0, x1, y1 }
}

// Keep the entire walk in frame on wide stages. A phone follows its
// recorded path rather than zooming between the left and right stride.
// The blend keeps framing continuous on resize, orbit and split screen.
export function teachingBounds(take, frame, focus, right, up, aspect, live) {
  const feet = focus === 'feet'
  // Match the square master camera's 65% tracking. Use a fixed stage
  // at 1.65:1 or wider, and follow fully for a very narrow portrait.
  const follow = take.clip !== 'Walk' ? 0 : feet ? 1 : Math.max(0, Math.min(1, 1.65 - aspect))
  const box = envelope(take, feet, right, up, follow)
  if (follow > 0) {
    const a = Math.floor(frame) * 2, b = Math.ceil(frame) * 2, mix = frame - Math.floor(frame)
    const x = (take.path[a] * (1 - mix) + take.path[b] * mix) * follow
    const y = (take.path[a + 1] * (1 - mix) + take.path[b + 1] * mix) * follow
    const dx = right.x * x + right.y * y, dy = up.x * x + up.y * y
    box.x0 += dx
    box.x1 += dx
    box.y0 += dy
    box.y1 += dy
  }
  if (live) {
    const dx = (box.x1 - box.x0) * 0.025
    const dy = (box.y1 - box.y0) * 0.025
    box.x0 = Math.min(box.x0, live.x0 + dx)
    box.x1 = Math.max(box.x1, live.x1 - dx)
    box.y0 = Math.min(box.y0, live.y0 + dy)
    box.y1 = Math.max(box.y1, live.y1 - dy)
  }
  return box
}

// The shoe rolls from the heel to the ball of the foot. Measure both
// contact heights on actual sole vertices, including GPU support points.
function contact(surfaces, side, ankle, toe, a, b) {
  let heel = Infinity, fore = Infinity
  for (const { area, side: label, mesh, support } of surfaces) {
    if (area !== 'sole' || label !== side || !mesh.visible) continue
    const p = (support || mesh.geometry.attributes).position.array
    for (let i = 0; i < p.length; i += 3) {
      const reach = (p[i] - ankle.x) * a + (p[i + 1] - ankle.y) * b
      if (reach < 0.05) heel = Math.min(heel, p[i + 2])
      else if (reach > 0.065) fore = Math.min(fore, p[i + 2])
    }
  }
  return [
    Math.max(0, Number.isFinite(heel) ? heel : ankle.z - 0.1),
    Math.max(0, Number.isFinite(fore) ? fore : toe.z - 0.024),
  ]
}

// Seven world-space ellipses feed both native WebGPU and WebGL2. On a
// jump the tight contacts lift, while a broader shadow remains on z=0.
export function teachingShadows(points, surfaces, emit) {
  let i = 0, x = 0, y = 0, low = Infinity
  for (const side of ['L', 'R']) {
    const ankle = points['foot.' + side], toe = points['toe.' + side]
    const ex = toe.x - ankle.x, ey = toe.y - ankle.y
    const length = Math.max(0.001, Math.hypot(ex, ey))
    const a = ex / length, b = ey / length
    const [heel, fore] = contact(surfaces, side, ankle, toe, a, b)
    const ground = Math.min(heel, fore)
    low = Math.min(low, ground)
    const x0 = ankle.x - 0.018 * a, y0 = ankle.y - 0.018 * b
    const x1 = toe.x - 0.038 * a, y1 = toe.y - 0.038 * b
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    emit(i++, x0, y0, a, b, 0.035, 0.025, 0.0035 + heel * 0.2, 0.54 * Math.exp(-65 * heel))
    emit(i++, x1, y1, a, b, 0.051, 0.035, 0.0033 + fore * 0.2, 0.56 * Math.exp(-65 * fore))
    emit(i++, cx, cy, a, b, 0.122, 0.066, 0.015 + ground * 0.38, 0.192 * Math.exp(-14 * ground))
    x += cx
    y += cy
  }
  const l = points['foot.L'], r = points['foot.R']
  const width = Math.min(0.58, 0.29 + Math.hypot(l.x - r.x, l.y - r.y) * 0.16)
  emit(6, x * 0.5, y * 0.5, 1, 0, width, 0.195, 0.044 + low * 0.32, 0.142 * Math.exp(-4 * low))
}
