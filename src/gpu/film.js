import { bind, samples, filmFormat, depthFormat, shadowFormat } from './pipelines.js'

const attachment = (view, storeOp = 'store') => ({
  view,
  loadOp: 'clear',
  clearValue: [0, 0, 0, 0],
  storeOp,
})
const depth = (view) => ({ view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' })
const sampled = () => GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING

function drawQuad(encoder, desc, pipeline, scene, textures) {
  const pass = encoder.beginRenderPass(desc)
  pass.setPipeline(pipeline)
  pass.setBindGroup(0, scene)
  pass.setBindGroup(1, textures)
  pass.draw(3)
  pass.end()
}

// The swap chain is kept at display resolution. Only the offscreen targets
// vary under load. All views, passes, and texture bindings are cached between
// resizes; the four-sample colour attachment can be discarded after resolve.
export class Film {
  w = 0
  h = 0
  allocated = []

  constructor(device, programs, textures, shadowSize) {
    this.device = device
    this.programs = programs
    this.textures = textures
    this.shadowSize = shadowSize
    this.shadowMap = device.createTexture({
      label: 'Softbox depth',
      format: shadowFormat,
      size: [shadowSize, shadowSize],
      usage: sampled(),
    })
    this.shadow = this.shadowMap.createView()
    this.shadowPass = {
      label: 'Cast',
      colorAttachments: [],
      depthStencilAttachment: depth(this.shadow),
    }
  }

  view(label, width, height, format = filmFormat, sampleCount = 1, transient = false) {
    const texture = this.device.createTexture({
      label,
      format,
      size: [width, height],
      sampleCount,
      usage: transient ? GPUTextureUsage.RENDER_ATTACHMENT : sampled(),
    })
    this.allocated.push(texture)
    return texture.createView()
  }

  free() {
    for (const texture of this.allocated) texture.destroy()
    this.allocated.length = 0
  }

  resize(screenW, screenH, scale) {
    this.screenW = screenW
    this.screenH = screenH
    const w = Math.max(1, Math.round(screenW * scale)),
      h = Math.max(1, Math.round(screenH * scale))
    if (w === this.w && h === this.h) return
    this.free()
    this.w = w
    this.h = h
    const { device, programs, textures } = this
    this.lw = Math.ceil(0.38 * w)
    this.lh = Math.ceil(0.38 * h)
    const film = this.view('Film', w, h)
    const surface = this.view('Edge samples', w, h, filmFormat, samples, true)
    const range = this.view('Camera depth', w, h, depthFormat, samples)
    const light = this.view('Illumination', this.lw, this.lh)
    const work = this.view('Diffusion', this.lw, this.lh)
    this.scenePass = {
      label: 'Surface',
      depthStencilAttachment: depth(range),
      colorAttachments: [{ ...attachment(surface, 'discard'), resolveTarget: film }],
    }
    this.estimate = bind(device, programs.group.estimate, 'Incident light', [
      textures.soft,
      film,
      range,
      this.shadow,
    ])
    this.resolve = bind(device, programs.group.resolve, 'Composite', {
      0: textures.soft,
      1: film,
      2: range,
      4: light,
    })
    this.lightPass = { label: 'Illumination', colorAttachments: [attachment(light)] }
    this.workPass = { label: 'Diffusion', colorAttachments: [attachment(work)] }
    this.along = textures.taps(light)
    this.across = textures.taps(work)
    this.screenPass = { label: 'Presentation', colorAttachments: [attachment(null)] }
  }

  encode(encoder, geometry, output, stamps) {
    const { programs, textures } = this
    this.shadowPass.timestampWrites = stamps?.shadow
    const cast = encoder.beginRenderPass(this.shadowPass)
    cast.executeBundles(geometry.shadow)
    cast.end()
    const model = encoder.beginRenderPass(this.scenePass)
    model.executeBundles(geometry.model)
    model.end()
    drawQuad(encoder, this.lightPass, programs.estimate, textures.scene, this.estimate)
    drawQuad(encoder, this.workPass, programs.horizontal, textures.scene, this.along)
    drawQuad(encoder, this.lightPass, programs.vertical, textures.scene, this.across)
    this.screenPass.colorAttachments[0].view = output
    this.screenPass.timestampWrites = stamps?.present
    drawQuad(encoder, this.screenPass, programs.present, textures.scene, this.resolve)
    this.screenPass.colorAttachments[0].view = null
  }

  dispose() {
    this.free()
    this.shadowMap.destroy()
  }
}
