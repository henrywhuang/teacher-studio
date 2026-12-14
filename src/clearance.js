// Clearance is applied to the arm at the shoulder. Cuffs, watch, fingers and
// the wrist use one rigid turn, preserving the FK chain and its bone lengths.
const centers = { R: [-0.164, 0, 1.32184], L: [0.16482, 0, 1.32184] }
const DEG = Math.PI / 180
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

export function armChains(names) {
  const arms = {}
  for (const side of ['L', 'R']) {
    const start = names.indexOf('UpperArm.' + side)
    const end = names.indexOf('Roll.Forearm.' + side)
    arms[side] = { start, end }
  }
  return arms
}

export function adjustReach(m, arms, actor, grip) {
  const pose = actor.pose
  for (const side of ['L', 'R']) {
    const gesture = actor.hands[side],
      altered = gesture !== 'rest'
    const sign = side === 'L' ? 1 : -1
    let angle = 0,
      forward = false
    const hand = grip?.[side]
    // The two palms must part before their knuckles roll. Use one
    // reversible shoulder arc when entering or leaving a captured pose.
    const lift = hand?.separation ?? Number(altered)
    if (pose === 'Tree') angle = sign * 6.2 * lift
    if (pose === 'SideBend') angle = sign * 2.7 * lift
    if (pose === 'Triangle' && side === 'R') {
      const trousers = !actor.outfit.suit && actor.outfit.pants === 'navy'
      angle = -3.6 * (trousers ? 1 : lift)
      forward = true
    }
    if (actor.clip === 'Speech' || ['Rest', 'Front', 'Back', 'Portrait', 'Mountain'].includes(pose)) {
      const reach = gesture === 'point' ? 1 : smooth((grip?.[side].value ?? Number(gesture === 'fist')) / 0.36)
      angle = -sign * 2 * reach
    }
    if (!angle) continue
    const { start, end } = arms[side]
    const p = start * 12
    const [x, y, z] = centers[side]
    const first = forward ? 4 : 0
    const o = p + first
    const u = m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3]
    const v = m[p + 8] * x + m[p + 9] * y + m[p + 10] * z + m[p + 11]
    const a = angle * DEG * (forward ? -1 : 1),
      c = Math.cos(a),
      s = Math.sin(a)
    for (let j = start; j <= end; j++) {
      for (let k = 0; k < 4; k++) {
        const i = j * 12 + first + k,
          h = j * 12 + 8 + k
        const ux = k === 3 ? u : 0,
          vz = k === 3 ? v : 0
        const X = m[i] - ux,
          Z = m[h] - vz
        m[i] = c * X + s * Z + ux
        m[h] = c * Z - s * X + vz
      }
    }
  }
}

// Hand meshes extend back under the sleeve. Preserve the existing wrist
// deformation there. Only the free part of the palm and fingers take the
// new gesture, blended in the hand's bind frame to avoid a cut at the wrist.
export function glove(base, z) {
  const falloff = new Float32Array(base.length / 3)
  // Measured from the carpal pivot (metres). The 2–7 mm ramp stays
  // clear of the cuff while preserving the first metacarpal rotation.
  for (let i = 0; i < falloff.length; i++) falloff[i] = smooth((z - base[3 * i + 2] - 0.002) / 0.005)
  return { work: base.slice(), falloff }
}

export function placeGlove(fingers, current, weight = 1) {
  const { work, falloff } = fingers
  for (let i = 0; i < falloff.length; i++) {
    const j = i * 3,
      t = falloff[i] * weight
    current[j] += (work[j] - current[j]) * t
    current[j + 1] += (work[j + 1] - current[j + 1]) * t
    current[j + 2] += (work[j + 2] - current[j + 2]) * t
  }
}
