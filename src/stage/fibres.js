import { BufferAttribute, DynamicDrawUsage } from 'three'

// A true hair filament can be much narrower than a single sample. Its mesh
// is a run of three-point sections. Filter only these fine swept tubes, never
// the eyelid, lash line or main locks. This also accepts new swept filaments
// in a later groom without relying on the order of its meshes.
export function prepareFibres({ area, mesh }) {
  if (!['fringe', 'crown', 'ponytail', 'lash', 'brow'].includes(area)) return null
  const { geometry } = mesh
  const positions = geometry.attributes.position
  const index = geometry.index.array
  // Sweeps emit one pair of triangles for every edge around a section.
  // A single mesh may include both filaments and a wider root underneath.
  const rings = []
  for (let i = 0; i < index.length; ) {
    const base = index[i],
      sides = index[i + 2] - base - 1
    if (
      sides < 3 ||
      sides > 64 ||
      index[i + 1] !== base + 1 ||
      index[i + 3] !== base ||
      index[i + 5] !== base + sides ||
      index[i + 6 * sides - 5] !== base
    )
      return null
    if (sides === 3) {
      if (rings[rings.length - 1] !== base) rings.push(base)
      rings.push(base + 3)
    }
    i += 6 * sides
  }
  if (!rings.length) return null
  const attr = new BufferAttribute(new Float32Array(positions.count * 4), 4)
  for (let i = 3; i < attr.array.length; i += 4) attr.array[i] = 1
  geometry.setAttribute('radial', attr.setUsage(DynamicDrawUsage))
  let version = -1
  return function update() {
    if (version === positions.version) return
    version = positions.version
    // Recover the actual radial directions after the current pose, blink,
    // or gust of wind. The original skinned positions remain unchanged.
    const p = positions.array,
      r = attr.array
    for (let t = 0; t < rings.length; t++) {
      const i = rings[t] * 3
      let j = rings[t] * 4
      const x = (p[i] + p[i + 3] + p[i + 6]) / 3
      const y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3
      const z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3
      for (let k = i; k < i + 9; k += 3) {
        const dx = p[k] - x,
          dy = p[k + 1] - y,
          dz = p[k + 2] - z
        r[j++] = dx
        r[j++] = dy
        r[j++] = dz
        r[j++] = Math.sqrt(dx * dx + dy * dy + dz * dz)
      }
    }
    attr.needsUpdate = true
  }
}
