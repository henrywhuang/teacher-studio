import { Scene, Sphere, WebGLRenderer } from 'three'
import { createActor } from './actor.js'
import { prepareGroom } from './stage/groom.js'
import { prepareFibres } from './stage/fibres.js'
import { Framing } from './stage/camera.js'
import { Composite } from './stage/composite.js'
import { Softbox } from './stage/light.js'
import { makeUniforms, dressSurface } from './stage/surface.js'

function webgl(canvas) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  })
  if (!context) throw new Error('無法啟動 3D 舞台，請使用支援 WebGL 2 的瀏覽器並開啟硬體加速。')
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  renderer.setClearColor(0, 0)
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const detail = [
      gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment),
    ]
    throw new Error('3D 材質載入失敗。' + detail.filter(Boolean).join('\n'))
  }
  return renderer
}

/**
 * The caller owns gesture decoding, the viewport rect and the RAF clock.
 * The avatar owns its deformation buffers. The stage owns only its lighting,
 * material instances and GPU framebuffers.
 * @param {HTMLCanvasElement} canvas
 * @param {import('./contract').Options} options
 * @returns {Promise<import('./contract').Stage>}
 */
export async function createStage(canvas, options) {
  let renderer,
    avatar,
    composite,
    light,
    disposed = false,
    lost = false
  let request = 0
  const scene = new Scene()
  const shot = new Framing()
  const uniforms = makeUniforms()
  const materials = new Set()
  const fibres = new Map()
  const gather = prepareGroom()
  const skin = []
  const mobile = window.matchMedia('(pointer: coarse)').matches
  const onLost = () => {
    lost = true
  }
  const onRestored = () => {
    lost = false
    shot.dirty = true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    avatar?.dispose()
    for (const material of materials) material.dispose()
    materials.clear()
    uniforms.uYarn.value.dispose()
    fibres.clear()
    skin.length = 0
    scene.clear()
    composite?.dispose()
    light?.dispose()
    renderer?.dispose()
  }

  let quality = options.quality || 'auto'
  function resize(w, h, dpr = 1) {
    if (disposed || w < 1 || h < 1) return
    const maxPixels =
      quality === 'detail' ? (mobile ? 2_800_000 : 5_500_000) : mobile ? 1_700_000 : 3_150_000
    const scale = Math.min(
      Math.max(dpr, quality === 'detail' ? 2.65 : 2),
      Math.sqrt(maxPixels / (w * h)),
      4096 / Math.max(w, h),
    )
    const width = Math.max(1, Math.round(w * scale))
    const height = Math.max(1, Math.round(h * scale))
    if (
      width !== canvas.width ||
      height !== canvas.height ||
      composite.frame.width !== width ||
      composite.frame.height !== height
    ) {
      renderer.setSize(width, height, false)
      composite.resize(width, height)
    }
    shot.resize(w, h)
  }

  try {
    renderer = webgl(canvas)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    light = new Softbox(uniforms, mobile ? 1024 : 1536)
    composite = new Composite(Math.min(renderer.capabilities.maxSamples, mobile ? 2 : 4), uniforms)
    avatar = await createActor(options, (surface) => {
      if (disposed) return
      gather(surface)
      const update = prepareFibres(surface)
      if (update) fibres.set(surface.mesh, update)
      const material = dressSurface(surface, uniforms)
      if (surface.area === 'head') skin.push({ surface, material, texture: null })
      materials.add(material)
    })
    scene.add(avatar.group)
    resize(
      canvas.clientWidth || canvas.width,
      canvas.clientHeight || canvas.height,
      window.devicePixelRatio,
    )
  } catch (error) {
    dispose()
    throw error
  }

  return {
    get controls() {
      return avatar?.controls
    },
    setQuality(value) {
      quality = value
      shot.dirty = true
    },
    setCamera(state) {
      shot.setCamera(state)
    },
    async setActor(state) {
      if (disposed) return
      const token = ++request
      try {
        await avatar.setActor(state)
        if (disposed || token !== request) return
        shot.setActor(state)
      } catch (error) {
        if (!disposed && token === request) throw error
      }
    },
    resize,
    blink(side = 'LR') {
      if (disposed) return
      avatar.blink(side)
      shot.dirty = true
    },
    get tongueSection() {
      return avatar.tongueSection
    },
    get lipSection() {
      return avatar.lipSection
    },
    render(time, elapsed, delta, reading) {
      if (disposed || lost) return
      const tick = avatar.update(time, elapsed, delta, reading)
      for (const layer of skin) {
        const { surface, material } = layer
        if (surface.map === layer.texture) continue
        layer.texture = surface.map
        if (surface.map) {
          surface.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          surface.map.needsUpdate = true
        }
        material.uniforms.uAtlas.value = surface.map
        material.uniforms.uPaint.value = surface.map ? 1 : 0
        shot.dirty = true
      }
      if (!tick || (!tick.moved && !shot.dirty)) return
      // Keep culling conservative as the rig bends. Without refreshing the
      // sphere Three would keep testing the neutral pose after a costume edit.
      for (const { mesh } of avatar.surfaces) {
        const geo = mesh.geometry
        if (mesh.visible && geo.boundingBox && (tick.moved || !geo.boundingSphere)) {
          geo.boundingBox.getBoundingSphere((geo.boundingSphere ||= new Sphere()))
        }
      }
      shot.fit(avatar.surfaces, tick)
      uniforms.uGroom.value = avatar.surfaces.some((s) => s.area === 'crown' && s.mesh.visible) ? 1 : 0
      uniforms.uFootprint.value = (0.88 * shot.height) / composite.frame.height
      for (const [mesh, update] of fibres) if (mesh.visible) update()
      light.draw(renderer, scene, shot, tick)
      renderer.setRenderTarget(composite.frame)
      renderer.render(scene, shot.camera)
      composite.resolve(renderer, shot, tick, avatar.surfaces)
    },
    dispose,
  }
}
