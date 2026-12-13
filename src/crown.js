// Work in bind space. The two groom layers share one displacement field
// before bone transforms. All dimensions below refer to millimetres.
function smooth(t) {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}

// A cubic fit to the upper scalp. A separate margin protects the wider
// root triangles near the temple, and the frontal hairline stays pinned.
export function crownGuide(points) {
  const delta = new Float32Array(points.length)
  for (let i = 0; i < points.length; i += 3) {
    const h = 1000 * points[i + 2] - 1550
    const d = 1000 * points[i + 1] - 4
    if (h <= 16 || d <= -95) continue
    const x = 1000 * points[i]
    const r = Math.sqrt(x * x + d * d + h * h)
    const y = d / r
    const z = h / r
    const scalp =
      81.1 + z * (7.67 + z * (44.05 - 6.16 * z)) +
      y * (11.46 + z * (-33.23 + 32.63 * z) + y * (27.07 + 21.03 * z - 8.44 * y))
    const guard = 5.5 + 3.55 * smooth((108 - h) / 46) + 6.7 * smooth((50 - h) / 34)
    const gap = r - scalp - guard
    if (gap <= 0) continue
    const t = Math.min(1, (d + 95) / 56)
    const release = smooth((h - 16) / 64) * t ** 3 * (10 + t * (-15 + 6 * t))
    const factor = (0.012 * Math.tanh((0.52 * gap * gap) / (12 * (gap + 3))) * release) / r
    delta[i] = factor * x
    delta[i + 1] = factor * d
    delta[i + 2] = factor * h
  }
  return delta
}
