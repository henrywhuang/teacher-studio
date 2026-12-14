// Row-major bind-to-world matrices. Compose the single mandibular joint
// with the live cranium after the clip and all manual edits have resolved.
// The two translations are the linear and quadratic condylar glide in m.
export function articulateJaw(matrices, rig, controls) {
  const q = controls.Jaw * (1 - controls.Seal)
  const s = Math.sin(rig.angle * q)
  const c = Math.cos(rig.angle * q)
  const [, y, z] = rig.pivot
  const [a, b] = rig.glide
  const ty = y * (1 - c) + z * s - (a[0] + b[0] * q) * q
  const tz = z * (1 - c) - y * s - (a[1] + b[1] * q) * q
  for (let row = 0; row < 12; row += 4) {
    const head = rig.upper * 12 + row
    const jaw = rig.lower * 12 + row
    const d = matrices[head + 1]
    const h = matrices[head + 2]
    matrices[jaw] = matrices[head]
    matrices[jaw + 1] = d * c + h * s
    matrices[jaw + 2] = h * c - d * s
    matrices[jaw + 3] = matrices[head + 3] + d * ty + h * tz
  }
}

// The neutral exercise looks retain a soft smile. A wider lateral pull
// rolls out the labial margin, unless the mouth is compressed or sealed.
export function retraction({ Jaw, Spread, Seal, Funnel, LowerLip }) {
  const u = Math.max(0, Math.min(1, (Spread - 0.45) / 0.55))
  return (1 - Seal) * (1 - LowerLip) * (1 - Funnel) * (1 - 0.54 * Jaw) * u * u * (3 - 2 * u)
}
