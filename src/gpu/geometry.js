import { lensCoordinates } from '../stage/accessories.js'
import { prepareGroom } from '../stage/groom.js'
import { pattern } from '../stage/textiles.js'
import { bind, samples, filmFormat, depthFormat, shadowFormat } from './pipelines.js'

const kinds = {
  head: 1,
  ear: 2,
  hand: 3,
  foot: 3,
  nail: 4,
  sclera: 5,
  iris: 6,
  lash: 7,
  brow: 7,
  lid: 8,
  teeth: 9,
  tongue: 21,
  mouth: 10,
  crown: 11,
  fringe: 11,
  ponytail: 11,
  tie: 12,
  yoga: 13,
  coat: 14,
  pants: 14,
  top: 14,
  lining: 14,
  form: 14,
  shoe: 15,
  sole: 16,
  watch: 17,
  button: 18,
  pin: 19,
  detail: 20,
}
const transmit = new Set(['lash', 'brow', 'lid', 'mouth', 'tongue', 'teeth', 'iris', 'sclera'])
const stride = 56
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

function weaveRate(geometry) {
  const uv = geometry.attributes.uv.array,
    p = geometry.attributes.position.array
  const faces = geometry.index.array,
    rates = []
  const step = 3 * Math.max(1, Math.floor(faces.length / 480))
  for (let i = 0; i < faces.length; i += step) {
    const a = faces[i],
      b = faces[i + 1]
    const distance = Math.hypot(
      p[a * 3] - p[b * 3],
      p[a * 3 + 1] - p[b * 3 + 1],
      p[a * 3 + 2] - p[b * 3 + 2],
    )
    const delta = Math.hypot(uv[a * 2] - uv[b * 2], uv[a * 2 + 1] - uv[b * 2 + 1])
    if (distance > 1e-6 && delta > 1e-7) rates.push(delta / distance)
  }
  rates.sort((a, b) => a - b)
  return rates.length ? 3950 / rates[Math.floor(rates.length * 0.64)] : 0
}

// Bind-space charts are packed once. The mesh object stays owned by the
// actor; no dynamic position or normal is ever read back from the GPU.
function pack(buffer, attributes, surface) {
  const bytes = new Uint8Array(buffer)
  const out = new Float32Array(buffer)
  const colours = attributes.color.array,
    lids = attributes.lidColor.array
  const cloth = attributes.cloth.array,
    cut = attributes.cut.array
  const stitch = attributes.stitch.array,
    uv = attributes.uv.array
  const mask = attributes.mask.array,
    p = attributes.position.array
  const skin = surface.area === 'head'
  for (let i = 0, j = 0, k = 0; i < mask.length; i++, j += 3, k += 14) {
    const b = 4 * k
    bytes[b] = colours[j]
    bytes[b + 1] = colours[j + 1]
    bytes[b + 2] = colours[j + 2]
    bytes[b + 3] = 255
    bytes[b + 4] = lids[j]
    bytes[b + 5] = lids[j + 1]
    bytes[b + 6] = lids[j + 2]
    bytes[b + 7] = 255
    out[k + 2] = cloth[j]
    out[k + 3] = cloth[j + 1]
    out[k + 4] = cloth[j + 2]
    out[k + 5] = cut[j]
    out[k + 6] = cut[j + 1]
    out[k + 7] = cut[j + 2]
    out[k + 8] = stitch[j]
    out[k + 9] = stitch[j + 1]
    out[k + 10] = stitch[j + 2]
    out[k + 11] = uv[i * 2]
    out[k + 12] = uv[i * 2 + 1]
    out[k + 13] = mask[i]
    if (skin) {
      const lower = 1.436 + 0.018 * smooth((Math.abs(p[j]) - 0.016) / 0.03)
      out[k + 7] = smooth((1.463 - p[j + 2]) / 0.1)
      out[k + 13] *= smooth((p[j + 2] - lower) / 0.015)
    }
  }
}

function triangles(device, surface) {
  const g = surface.mesh.geometry
  const index = g.index.array
  const gpu = device.createBuffer({
    label: surface.id + ' topology',
    size: Math.ceil(index.byteLength / 4) * 4,
    usage: GPUBufferUsage.INDEX,
    mappedAtCreation: true,
  })
  const data = new index.constructor(gpu.getMappedRange(), 0, index.length)
  let solid = index.length
  if (surface.id === 'p91') {
    const c = g.attributes.color.array
    const isGlass = (j) => c[j * 3] === 251 && c[j * 3 + 1] === 253 && c[j * 3 + 2] === 255
    let end = index.length
    solid = 0
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        d = index[i + 2]
      const glass = isGlass(a) && isGlass(b) && isGlass(d)
      const slot = glass ? (end -= 3) : solid
      data[slot] = a
      data[slot + 1] = b
      data[slot + 2] = d
      if (!glass) solid += 3
    }
  } else {
    data.set(index)
  }
  gpu.unmap()
  return {
    gpu,
    format: index.BYTES_PER_ELEMENT === 2 ? 'uint16' : 'uint32',
    solid,
    glass: index.length - solid,
  }
}

function position(pass, state) {
  pass.setVertexBuffer(0, state.vertex, state.offset || 0, state.count * state.stride)
}

export class Geometry {
  gather = prepareGroom()
  parts = []
  layers = []
  pending = true

  constructor(device, programs, textures, deformer) {
    this.device = device
    this.programs = programs
    this.textures = textures
    this.deformer = deformer
    this.step = Math.max(16, device.limits.minUniformBufferOffsetAlignment)
    this.table = device.createBuffer({
      label: 'Material table',
      size: 256 * this.step,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
    this.paint = bind(device, programs.group.paint, 'Surface', [{ buffer: this.table, size: 16 }])
  }

  attach(surface) {
    const state = this.deformer.get(surface)
    if (!state || state.stride !== 40) throw new Error('角色 GPU 頂點結構不符。' + surface.id)
    const { device } = this
    const { geometry } = surface.mesh
    // Derived charts have their own attribute dictionary so the direct
    // and compatibility paths can read exactly the same source data.
    const charts = {
      attributes: { ...geometry.attributes },
      setAttribute(key, attr) {
        this.attributes[key] = attr
      },
    }
    const model = { id: surface.id, area: surface.area, mesh: { geometry: charts } }
    // Author the brooch chart before any pose updates its world bounds.
    // Otherwise the first pose selected changes the centre of the jewel.
    if (surface.id === 'p64') {
      charts.boundingBox = geometry.boundingBox
      lensCoordinates(charts)
    }
    const cut = pattern(model)
    this.gather(model)
    const kind = kinds[surface.area] ?? 20
    const paint = new Uint32Array([kind, cut, Number(state.fine), 0])
    if (surface.area === 'hand') paint[1] = surface.side === 'L' ? 40 : 0
    if (kind === 14 && !cut) new Float32Array(paint.buffer)[3] = weaveRate(geometry)
    const offset = this.parts.length * this.step
    if (offset + 16 > this.table.size) throw new Error('角色材質數量超出上限。')
    device.queue.writeBuffer(this.table, offset, paint)
    const index = triangles(device, surface)
    const part = {
      surface,
      state,
      offset,
      index,
      charts,
      casts: !state.fine && !transmit.has(surface.area),
      mode: state.fine ? 'fine' : surface.id === 'p26' ? 'lining' : 'opaque',
      visible: false,
      vertex: null,
      stitch: null,
    }
    this.parts.push(part)
    if (kind === 1) this.head = surface
    this.pending = true
  }

  upload(part) {
    const { device } = this
    const attributes = part.charts.attributes
    if (!part.vertex) {
      const gpu = device.createBuffer({
        label: part.surface.id + ' pigment',
        size: part.state.count * stride,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        mappedAtCreation: true,
      })
      pack(gpu.getMappedRange(), attributes, part.surface)
      gpu.unmap()
      part.vertex = gpu
    } else if (part.stitch !== attributes.stitch) {
      // If the groom was loaded later, the head acquired its root shadow.
      const data = new ArrayBuffer(part.state.count * stride)
      pack(data, attributes, part.surface)
      device.queue.writeBuffer(part.vertex, 0, data)
    }
    part.stitch = attributes.stitch
  }

  prepare() {
    const { textures } = this
    const image = this.head?.map?.image || null
    if (image !== textures.image) {
      textures.setImage(image)
      this.pending = true
    }
    let changed = this.pending
    this.hasHair = false
    for (const p of this.parts) {
      if (this.pending) this.upload(p)
      if (p.visible !== p.surface.mesh.visible) {
        p.visible = p.surface.mesh.visible
        changed = true
      }
      if (p.visible && p.surface.area === 'crown') this.hasHair = true
    }
    this.pending = false
    if (changed) this.record()
  }

  record() {
    const { device, programs, textures } = this
    const shadow = device.createRenderBundleEncoder({
      label: 'Casters',
      colorFormats: [],
      depthStencilFormat: shadowFormat,
    })
    const model = device.createRenderBundleEncoder({
      label: 'Character',
      colorFormats: [filmFormat],
      depthStencilFormat: depthFormat,
      sampleCount: samples,
    })
    shadow.setPipeline(programs.shadow)
    shadow.setBindGroup(0, textures.scene)
    model.setBindGroup(0, textures.character)
    let draws = 0
    const visible = this.parts.filter((p) => p.visible)
    for (const p of visible) {
      if (!p.casts) continue
      position(shadow, p.state)
      shadow.setIndexBuffer(p.index.gpu, p.index.format)
      shadow.drawIndexed(p.index.solid)
      draws++
    }
    // Run opaque surfaces first for early depth rejection. Ordered,
    // premultiplied thin fibres and sapphire follow without depth writes.
    for (const mode of ['opaque', 'lining', 'fine', 'sapphire']) {
      model.setPipeline(programs[mode])
      const pane = mode === 'sapphire'
      for (const p of visible) {
        if (pane ? !p.index.glass : p.mode !== mode) continue
        position(model, p.state)
        model.setVertexBuffer(1, p.vertex)
        model.setIndexBuffer(p.index.gpu, p.index.format)
        model.setBindGroup(1, this.paint, [p.offset])
        model.drawIndexed(pane ? p.index.glass : p.index.solid, 1, pane ? p.index.solid : 0)
        draws++
      }
    }
    this.shadow = [shadow.finish()]
    this.model = [model.finish()]
    this.draws = draws
  }

  dispose() {
    for (const p of this.parts) {
      p.index.gpu.destroy()
      p.vertex?.destroy()
    }
    this.parts.length = 0
    this.shadow = this.model = null
    this.table.destroy()
  }
}
