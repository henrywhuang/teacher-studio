// The renderer never waits for a GPU readback to move the camera. Compact
// support points are selected on the hulls of bind and posed poses, including
// hand gestures and the part of the ponytail used to frame a profile.
export function cameraSupport(surface, archive) {
  const ids = archive.blocks[surface.id]
  const attrs = surface.mesh.geometry.attributes
  if (!ids?.length || archive.meta[surface.id] !== attrs.position.count)
    throw Error('視角資料與角色網格不符')
  const uv = new Float32Array(2 * ids.length)
  for (let i = 0; i < ids.length; i++) {
    const j = ids[i] * 2
    uv[i * 2] = attrs.uv.array[j]
    uv[i * 2 + 1] = attrs.uv.array[j + 1]
  }
  return {
    ids,
    position: { array: new Float32Array(ids.length * 3), count: ids.length },
    uv: { array: uv },
  }
}
