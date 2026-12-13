// Broad occlusion from the roots is stable in the head's bind frame. Build
// the field from the actual two main sweeps. Wind on loose ends still uses
// the current-frame light and camera depth. No portrait or camera coordinates
// are involved. A compact grid keeps this a one-time operation.
function penumbra(locks) {
  const step = 0.004
  const radius = 7
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity]
  for (const p of locks) {
    for (let i = 0; i < p.length; i++) {
      const axis = i % 3
      lo[axis] = Math.min(lo[axis], p[i])
      hi[axis] = Math.max(hi[axis], p[i])
    }
  }
  const [x0, y0, z0] = lo.map((v) => v / step - radius - 1)
  const [w, h, d] = hi.map((v, i) => Math.ceil((v - lo[i]) / step) + 2 * radius + 3)
  const plane = w * h
  const grid = new Uint8Array(plane * d),
    roots = []
  for (const p of locks) {
    for (let i = 0; i < p.length; i += 3) {
      const x = Math.round(p[i] / step - x0),
        y = Math.round(p[i + 1] / step - y0)
      const z = Math.round(p[i + 2] / step - z0)
      const cell = x + y * w + z * plane
      if (grid[cell]) continue
      grid[cell] = 255
      roots.push(cell)
    }
  }
  for (let z = -radius; z <= radius; ++z) {
    for (let y = -radius; y <= radius; ++y) {
      for (let x = -radius; x <= radius; ++x) {
        const r = Math.sqrt(x * x + y * y + z * z) / radius
        if (r >= 1) continue
        const shade = Math.round(255 * (1 - r * r * (3 - 2 * r)))
        const off = x + y * w + z * plane
        for (let i = 0; i < roots.length; i++) {
          const cell = roots[i] + off
          if (shade > grid[cell]) grid[cell] = shade
        }
      }
    }
  }
  return (a, b, c) => {
    const x = a / step - x0,
      y = b / step - y0,
      z = c / step - z0
    if (x < 0 || y < 0 || z < 0 || x >= w - 1 || y >= h - 1 || z >= d - 1) return 0
    const u = x | 0,
      v = y | 0,
      t = z | 0
    const dx = x - u,
      dy = y - v,
      dz = z - t,
      i = u + v * w + t * plane
    const row = (k) => (1 - dx) * grid[k] + dx * grid[k + 1]
    return Math.round(
      (1 - dz) * ((1 - dy) * row(i) + dy * row(i + w)) +
        dz * ((1 - dy) * row(i + plane) + dy * row(i + plane + w)),
    )
  }
}

export function prepareGroom() {
  const skin = [],
    locks = []
  return ({ id, area, mesh }) => {
    const geo = mesh.geometry
    if (area === 'head' || area === 'ear') {
      skin.push([geo, geo.attributes.position.array.slice()])
    }
    if (id !== 'p39' && id !== 'p43') return
    locks.push(geo.attributes.position.array)
    if (locks.length !== 2) return
    const sample = penumbra(locks)
    for (const [surface, p] of skin) {
      // Preserve the other two channels: oral pigment and relief.
      const channels = surface.attributes.stitch.clone()
      for (let i = 0; i < p.length; i += 3) channels.array[i] = sample(p[i], p[i + 1], p[i + 2]) / 255
      surface.setAttribute('stitch', channels)
    }
    skin.length = locks.length = 0
  }
}
