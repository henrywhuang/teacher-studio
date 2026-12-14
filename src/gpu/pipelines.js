import { FRAME_FLOATS } from './frame.js'
import frame from './frame.wgsl?raw'
import mesh from './mesh.wgsl?raw'
import fabric from './fabric.wgsl?raw'
import surface from './surface.wgsl?raw'
import film from './film.wgsl?raw'
import diffusion from './diffusion.wgsl?raw'

export const samples = 4
export const filmFormat = 'rgba8unorm'
export const depthFormat = 'depth24plus'
export const shadowFormat = 'depth32float'

// Slot 0 is the compute shader's output. Slot 1 is immutable artwork.
const position = { shaderLocation: 0, offset: 0, format: 'float32x3' }
const skin = {
  arrayStride: 40,
  attributes: [
    position,
    { shaderLocation: 1, offset: 12, format: 'float32x3' },
    { shaderLocation: 2, offset: 24, format: 'float32x4' },
  ],
}
const pigment = {
  arrayStride: 56,
  attributes: [
    { shaderLocation: 3, offset: 0, format: 'unorm8x4' },
    { shaderLocation: 4, offset: 4, format: 'unorm8x4' },
    { shaderLocation: 5, offset: 8, format: 'float32x3' },
    { shaderLocation: 6, offset: 20, format: 'float32x3' },
    { shaderLocation: 7, offset: 32, format: 'float32x3' },
    { shaderLocation: 8, offset: 44, format: 'float32x3' },
  ],
}
const over = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }
const blended = { color: over, alpha: over }

function bindings(device) {
  const fragment = GPUShaderStage.FRAGMENT
  const both = GPUShaderStage.VERTEX | fragment
  const layout = (label, entries) => device.createBindGroupLayout({ label, entries })
  const sampler = (binding) => ({ binding, visibility: fragment, sampler: {} })
  const texture = (binding, extra = {}) => ({ binding, visibility: fragment, texture: extra })
  const optics = { binding: 0, visibility: both, buffer: { minBindingSize: 4 * FRAME_FLOATS } }
  const depth = texture(2, { sampleType: 'depth', multisampled: true })
  return {
    frame: layout('Camera and light', [optics]),
    model: layout('Skin and weave', [
      optics,
      sampler(1),
      texture(2),
      sampler(3),
      texture(4, { viewDimension: '3d' }),
    ]),
    paint: layout('Material parameters', [
      {
        binding: 0,
        visibility: both,
        buffer: { minBindingSize: 16, hasDynamicOffset: true },
      },
    ]),
    estimate: layout('Shadow inputs', [sampler(0), texture(1), depth, texture(3, { sampleType: 'depth' })]),
    resolve: layout('Compositing inputs', [sampler(0), texture(1), depth, texture(4)]),
    taps: layout('Softbox integration', [sampler(0), texture(1)]),
  }
}

export function bind(device, layout, label, entries) {
  return device.createBindGroup({
    label,
    layout,
    entries: Object.entries(entries).map(([key, resource]) => ({ binding: Number(key), resource })),
  })
}

async function program(device, label, ...sources) {
  const module = device.createShaderModule({ label, code: sources.join('\n') })
  if (module.getCompilationInfo) {
    const report = await module.getCompilationInfo()
    const errors = report.messages.filter((item) => item.type === 'error')
    if (errors.length) {
      throw new Error(label + ' ' + errors.map((msg) => msg.lineNum + ' ' + msg.message).join('\n'))
    }
  }
  return module
}

export async function pipelines(device, format) {
  const group = bindings(device)
  const [character, post, filter] = await Promise.all([
    program(device, 'Teacher', frame, mesh, fabric, surface),
    program(device, 'Light field', frame, film),
    program(device, 'Diffusion', frame, diffusion),
  ])
  const layout = (...bindGroupLayouts) => device.createPipelineLayout({ bindGroupLayouts })
  const model = layout(group.model, group.paint)
  const taps = layout(group.frame, group.taps)
  const make = (descriptor) => device.createRenderPipelineAsync(descriptor)
  function material(label, cullMode, transparent = false, entryPoint = 'shade') {
    const target = { format: filmFormat }
    if (transparent) target.blend = blended
    return make({
      label,
      layout: model,
      vertex: { module: character, entryPoint: 'character', buffers: [skin, pigment] },
      fragment: { module: character, entryPoint, targets: [target] },
      primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode },
      depthStencil: { format: depthFormat, depthCompare: 'less-equal', depthWriteEnabled: !transparent },
      multisample: { count: samples },
    })
  }
  const fullscreen = (module, entryPoint, pipelineLayout, target = filmFormat) =>
    make({
      label: entryPoint,
      layout: pipelineLayout,
      vertex: { module, entryPoint: 'screen' },
      fragment: { module, entryPoint, targets: [{ format: target }] },
    })
  const shadow = make({
    label: 'Shadow map',
    layout: layout(group.frame),
    vertex: {
      module: character,
      entryPoint: 'shadowVertex',
      buffers: [{ arrayStride: 40, attributes: [position] }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: shadowFormat, depthCompare: 'less', depthWriteEnabled: true },
  })
  const jobs = {
    shadow,
    opaque: material('Opaque', 'none'),
    lining: material('Inside cheeks', 'back'),
    fine: material('Filtered fibres', 'back', true),
    sapphire: material('Crystal', 'back', true, 'sapphire'),
    estimate: fullscreen(post, 'estimate', layout(group.frame, group.estimate)),
    horizontal: fullscreen(filter, 'horizontal', taps),
    vertical: fullscreen(filter, 'vertical', taps),
    mip: fullscreen(filter, 'mip', taps),
    present: fullscreen(post, 'present', layout(group.frame, group.resolve), format),
  }
  const programs = await Promise.all(Object.values(jobs))
  return { ...Object.fromEntries(Object.keys(jobs).map((key, i) => [key, programs[i]])), group }
}
