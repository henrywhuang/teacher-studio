import { ease } from './frame.js'

// The outside and inside leg seams share the pattern's zero-depth edge.
// A gentle bias turns the training seam toward the knee. Reconstruct a
// narrow valley with a raised edge, filtered to the local stitch spacing.
const bell = (x) => (x < -3 || x > 3 ? 0 : Math.exp(-x * x))

function legTone(x, y, z, navy) {
  const station = (1.71052 - z) / 0.00082
  const front = navy ? 0.00082 * (22 * bell((station - 1140) / 185) + 14 * bell((station - 1500) / 230)) : 0
  const width = 0.0035 + 0.0027 * ease((z - 0.19) / 0.64)
  const d = Math.abs(y + front) / width
  const fold = (navy ? 0.122 : 0.067) * bell(d * 1.08) - 0.048 * bell((d - 1.46) / 0.7)
  const fade = ease((0.965 - z) / 0.12)
  const fly = ease((z - 0.837) / 0.061) * bell((x - 0.003) / 0.0046) * ease(-y / 0.051)
  return 1 - fold * fade - 0.13 * fly
}

function topTone(bone, h) {
  if (bone > 3) return 1
  return 1 - 0.21 * ease((h - 920) / 12) + 0.045 * bell((h - 919) / 5) - 0.085 * bell((h - 376) / 9)
}

// Copy the pigment attribute on attach. No per-frame texture uploads, no
// editing the shared source buffers, and both renderers use this attribute.
export function applyTrim(surface, base, bone, source) {
  const { mesh, wardrobe, area, id } = surface
  const geometry = mesh.geometry,
    ink = geometry.attributes.color
  const uv = source.blocks[id + '.uv']
  const dye = ink.clone(),
    values = dye.array
  for (let i = 0, j = 0; i < bone.length; i++, j += 3) {
    const weight =
      area === 'pants'
        ? legTone(base[j], base[j + 1], base[j + 2], wardrobe === 'navy')
        : topTone(bone[i], uv[i * 2 + 1])
    for (let k = j; k < j + 3; k++) values[k] = Math.min(255, Math.round(values[k] * weight))
  }
  geometry.setAttribute('color', dye)
  if (geometry.attributes.lidColor === ink) geometry.setAttribute('lidColor', dye)
}
