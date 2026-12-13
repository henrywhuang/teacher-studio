import { pipelines } from './pipelines.js'
import { Frame } from './frame.js'
import { Textures } from './textures.js'
import { Geometry } from './geometry.js'
import { Film } from './film.js'
import { Quality, Timer } from './quality.js'

/**
 * Native WebGPU stage. The caller owns the device, deformer and animation
 * clock. The stage owns the presentation context and its render resources.
 * Shader compilation precedes canvas acquisition to preserve the WebGL2
 * fallback if an adapter cannot support the complete drawing pipeline.
 */
export async function createRenderer(canvas, { device, deformer, quality = 'auto' }) {
  let context, frame, textures, geometry, film, timer
  let disposed = false,
    width = 1,
    height = 1
  let cssWidth = 0,
    cssHeight = 0,
    pixelRatio = 1
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const maxPixels = coarse ? 2_500_000 : 7_500_000
  const maxEdge = Math.min(6144, device.limits.maxTextureDimension2D)
  const format = navigator.gpu.getPreferredCanvasFormat()
  const stats = { frames: 0, draws: 0, width: 0, height: 0, computeMs: 0, gpuMs: 0 }
  const detail = new Quality(quality, stats)

  function dispose() {
    if (disposed) return
    disposed = true
    context?.unconfigure()
    timer?.dispose()
    geometry?.dispose()
    film?.dispose()
    textures?.dispose()
    frame?.dispose()
  }

  function resize(w, h, dpr = 1) {
    if (disposed || w < 1 || h < 1) return
    cssWidth = w
    cssHeight = h
    pixelRatio = dpr
    const native = Math.min(3, Math.max(2, dpr, window.devicePixelRatio || 1))
    const density = detail.mode === 'detail' ? 3 : native
    const ratio = Math.min(density, Math.sqrt(maxPixels / (w * h)), maxEdge / Math.max(w, h))
    const nextW = Math.max(1, Math.round(w * ratio))
    const nextH = Math.max(1, Math.round(h * ratio))
    if (nextW === canvas.width && nextH === canvas.height && width === nextW && height === nextH) return
    width = canvas.width = nextW
    height = canvas.height = nextH
    detail.dirty = true
  }

  try {
    device.pushErrorScope('validation')
    let fault
    try {
      const programs = await pipelines(device, format)
      frame = new Frame(device)
      textures = new Textures(device, programs, frame)
      geometry = new Geometry(device, programs, textures, deformer)
      film = new Film(device, programs, textures, coarse ? 1024 : 1536)
      timer = new Timer(device, detail, stats)
    } finally {
      fault = await device.popErrorScope()
    }
    if (fault) throw new Error(fault.message)
    context = canvas.getContext('webgpu')
    if (!context) throw new Error('無法啟用 WebGPU 畫布。')
    context.configure({ device, format, alphaMode: 'premultiplied' })
    resize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height)
  } catch (error) {
    dispose()
    throw error
  }

  return {
    stats,
    resize,
    dispose,
    setQuality(mode) {
      detail.set(mode)
      resize(cssWidth, cssHeight, pixelRatio)
    },
    needsRender() {
      return !disposed && detail.needsRender()
    },
    attach(surface) {
      if (disposed) return
      geometry.attach(surface)
      detail.dirty = true
    },
    draw(shot, tick, surfaces, delta = 0, moving = false) {
      if (disposed) return
      geometry.prepare()
      film.resize(width, height, detail.choose(moving))
      frame.write(
        device.queue,
        shot,
        tick,
        surfaces,
        film,
        geometry.hasHair,
        film.shadowSize,
        !!textures.image,
      )
      // Pose, normals, shadows, materials, diffusion and final compositing
      // share a command encoder and one queue submission on every frame.
      const sample = timer.begin(moving, delta)
      const encoder = device.createCommandEncoder({ label: 'Teacher Studio' })
      const computed = deformer.encode(encoder, sample?.stamps?.pose)
      film.encode(encoder, geometry, context.getCurrentTexture().createView(), sample?.stamps)
      timer.finish(encoder, sample, computed)
      device.queue.submit([encoder.finish()])
      timer.measure(sample)
      stats.frames++
      stats.draws = geometry.draws + 4
      stats.width = film.w
      stats.height = film.h
    },
  }
}
