// Time coefficients from the solved native performance. Spatial bases are
// grouped into non-overlapping parts to keep the full 30 fps track compact.
export function unpackVoice({ meta, blocks }) {
  const { tiles, frames, units, ids } = meta
  const parts = new Map()
  for (const [id, count] of Object.entries(ids)) {
    const index = blocks[id + 'i'],
      values = blocks[id + 'v'],
      basis = blocks[id + 'a']
    let begin = 0,
      vector = 0,
      time = 0
    const groups = []
    for (const [n, rank] of tiles[id]) {
      if (
        !Number.isSafeInteger(n) ||
        !Number.isSafeInteger(rank) ||
        n < 1 ||
        rank < 1 ||
        rank > frames.length
      )
        throw Error('口型資料格式不符')
      groups.push({ begin, end: begin + n, vector, time, rank, weights: new Float32Array(rank) })
      begin += n
      vector += n * rank * 3
      time += rank * frames.length
    }
    if (index.length !== count || begin !== count || vector !== values.length || time !== basis.length)
      throw Error('口型資料長度不符')
    parts.set(id, { index, values, basis, groups })
  }
  return { frames, parts, units }
}

export function addVoice(out, part, track) {
  const { index, values, basis, groups } = part
  const { i, w, scale } = track
  for (const { begin, end, vector, time, rank, weights } of groups) {
    let low = time + i * rank
    const high = w ? low + rank : low
    for (let d = 0; d < rank; d++) weights[d] = ((1 - w) * basis[low + d] + w * basis[high + d]) * scale
    let src = vector
    for (let v = begin; v < end; v++) {
      const p = index[v] * 3
      for (let axis = 0; axis < 3; axis++) {
        let value = 0
        for (let k = 0; k < rank; k++) value += values[src++] * weights[k]
        out[p + axis] += value
      }
    }
  }
}
