import { fetchAsset } from './resources.js'
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three'

const formats = {
  uint8: Uint8Array,
  int16: Int16Array,
  uint16: Uint16Array,
  int32: Int32Array,
  uint32: Uint32Array,
  float32: Float32Array,
}

async function inflate(data) {
  const bytes = new Uint8Array(data)
  // GitHub Pages and development servers may apply another transfer
  // encoding. Fetch decodes that layer before exposing the response.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return data
  if (typeof DecompressionStream !== 'function') {
    throw new Error('瀏覽器無法解壓縮角色資料，請更新後重試。')
  }
  const input = new Blob([data]).stream()
  return new Response(input.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/** The small header names immutable typed arrays in one aligned buffer. */
export async function readPack(path) {
  const response = await fetchAsset(path)
  if (!response.ok) throw new Error('角色資料載入失敗。' + response.status + ' ' + path)
  const data = await inflate(await response.arrayBuffer())
  const fail = () => {
    throw new Error('角色資料不完整。' + path)
  }
  if (data.byteLength < 8) fail()
  const size = new DataView(data).getUint32(0, true)
  const origin = size + 4
  if (origin > data.byteLength || origin % 4 !== 0) fail()
  const header = new TextDecoder().decode(new Uint8Array(data, 4, size))
  const { meta, blocks: table, delta = {} } = JSON.parse(header)
  const blocks = Object.create(null)
  for (const [name, [type, offset, count]] of Object.entries(table)) {
    const ArrayType = formats[type]
    if (
      !ArrayType?.BYTES_PER_ELEMENT ||
      offset % 4 ||
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      origin + offset + count * ArrayType.BYTES_PER_ELEMENT > data.byteLength
    )
      fail()
    const step = delta[name]
    if (step === undefined) {
      blocks[name] = new ArrayType(data, origin + offset, count)
    } else {
      // Reassemble byte planes and reverse the integer predictor on raw
      // words. IEEE-754 values remain bit-exact, down to the finest fibres.
      const width = ArrayType.BYTES_PER_ELEMENT
      if (!Number.isSafeInteger(step) || step < 0 || step > count || (width !== 4 && width !== 2)) fail()
      const planes = new Uint8Array(data, origin + offset, count * width)
      const dst = width === 2 ? new Uint16Array(count) : new Uint32Array(count)
      for (let i = 0; i < count; i++) {
        let code = planes[i] | (planes[i + count] << 8)
        if (width === 4) code |= (planes[i + count * 2] << 16) | (planes[i + count * 3] << 24)
        dst[i] = code + (step && i >= step ? dst[i - step] : 0)
      }
      blocks[name] = new ArrayType(dst.buffer)
    }
  }
  return { meta, blocks }
}

/** @returns {import('./actor').Surface} */
export function makeSurface(id, wardrobe, pack) {
  const { n, area, side } = pack.meta[id]
  const field = (name) => pack.blocks[id + '.' + name]
  const pos = field('position')
  const color = field('color')
  const index = field('index')
  if (!pos || pos.length !== 3 * n || !color || color.length !== 3 * n || !index || index.length % 3 !== 0)
    throw new Error('無效的幾何部件 ' + id)
  const geometry = new BufferGeometry()
  geometry.setIndex(new BufferAttribute(index, 1))
  // Only the posed coordinates and normals can change. Retain the
  // corresponding bind coordinates intact for the next pose evaluation.
  geometry.setAttribute('position', new BufferAttribute(pos.slice(), 3).setUsage(DynamicDrawUsage))
  const dye = new BufferAttribute(color, 3, true)
  geometry.setAttribute('color', dye)
  geometry.setAttribute(
    'lidColor',
    field('lidColor') ? new BufferAttribute(field('lidColor'), 3, true) : dye,
  )
  geometry.setAttribute('uv', new BufferAttribute(field('uv') || new Float32Array(2 * n), 2))
  geometry.setAttribute('mask', new BufferAttribute(field('mask') || new Float32Array(n), 1))
  let blank
  for (const name of ['cloth', 'cut', 'stitch']) {
    const data = field(name)
    if (!data && !blank) blank = new BufferAttribute(new Float32Array(3 * n), 3)
    geometry.setAttribute(name, data ? new BufferAttribute(data, 3) : blank)
  }
  geometry.computeVertexNormals()
  geometry.attributes.normal.setUsage(DynamicDrawUsage)
  geometry.computeBoundingBox()
  const mesh = new Mesh(geometry)
  mesh.name = id
  mesh.frustumCulled = false
  return { id, area, side, wardrobe, mesh, map: null }
}
