import { bind, filmFormat } from './pipelines.js'

function noiseVolume(device) {
  const size = 64
  const texture = device.createTexture({
    label: 'Fibre field',
    dimension: '3d',
    size: [size, size, size],
    format: 'r8unorm',
    mipLevelCount: 7,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  let state = 0x8fac691e
  let voxels = new Uint8Array(size ** 3)
  for (let i = 0; i < voxels.length; i++) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    voxels[i] = state & 255
  }
  // Generate this tiny, deterministic volume just once. Mips prevent the
  // weave and root fibres from crawling as they turn through a pixel.
  for (let n = size, level = 0; n >= 1; n >>= 1, level++) {
    device.queue.writeTexture({ texture, mipLevel: level }, voxels, { bytesPerRow: n, rowsPerImage: n }, [
      n,
      n,
      n,
    ])
    if (n === 1) break
    const next = new Uint8Array((n >> 1) ** 3),
      plane = n * n
    let j = 0
    for (let z = 0; z < n; z += 2)
      for (let y = 0; y < n; y += 2)
        for (let x = 0; x < n; x += 2) {
          const a = x + y * n + z * plane,
            b = a + plane
          next[j++] =
            (voxels[a] +
              voxels[a + 1] +
              voxels[a + n] +
              voxels[a + n + 1] +
              voxels[b] +
              voxels[b + 1] +
              voxels[b + n] +
              voxels[b + n + 1] +
              4) >>
            3
        }
    voxels = next
  }
  return texture
}

export class Textures {
  image = null
  version = 0

  constructor(device, programs, frame) {
    this.device = device
    this.programs = programs
    this.optics = { buffer: frame.uniform }
    this.scene = bind(device, programs.group.frame, 'Frame', [this.optics])
    const linear = { minFilter: 'linear', magFilter: 'linear' }
    this.soft = device.createSampler(linear)
    this.anisotropic = device.createSampler({ ...linear, mipmapFilter: 'linear', maxAnisotropy: 8 })
    this.repeat = device.createSampler({
      ...linear,
      mipmapFilter: 'linear',
      addressModeU: 'repeat',
      addressModeV: 'repeat',
      addressModeW: 'repeat',
    })
    this.noise = noiseVolume(device)
    this.weave = this.noise.createView()
    this.setImage(null)
  }

  taps(view) {
    return bind(this.device, this.programs.group.taps, 'Filter', [this.soft, view])
  }

  setImage(image) {
    if (image === this.image && this.atlas) return
    const { device, programs } = this
    const width = image?.naturalWidth || image?.width || 1
    const height = image?.naturalHeight || image?.height || 1
    const levels = 1 + Math.floor(Math.log2(Math.max(width, height)))
    const texture = device.createTexture({
      label: 'Facial pigment',
      size: [width, height],
      format: filmFormat,
      mipLevelCount: levels,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    })
    try {
      if (image) {
        // Authoring UVs have their origin at the bottom of the image.
        device.queue.copyExternalImageToTexture({ source: image, flipY: true }, { texture }, [
          width,
          height,
        ])
        const encoder = device.createCommandEncoder({ label: 'Skin mip chain' })
        let previous = texture.createView({ baseMipLevel: 0, mipLevelCount: 1 })
        for (let level = 1; level < levels; level++) {
          const view = texture.createView({ baseMipLevel: level, mipLevelCount: 1 })
          const pass = encoder.beginRenderPass({
            colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }],
          })
          pass.setPipeline(programs.mip)
          pass.setBindGroup(0, this.scene)
          pass.setBindGroup(1, this.taps(previous))
          pass.draw(3)
          pass.end()
          previous = view
        }
        device.queue.submit([encoder.finish()])
      }
      this.character = bind(device, programs.group.model, 'Character light and colour', [
        this.optics,
        this.anisotropic,
        texture.createView(),
        this.repeat,
        this.weave,
      ])
      this.atlas?.destroy()
      this.atlas = texture
      this.image = image
      this.version++
    } catch (error) {
      texture.destroy()
      throw error
    }
  }

  dispose() {
    this.atlas?.destroy()
    this.noise.destroy()
  }
}
