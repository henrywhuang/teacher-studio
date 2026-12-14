import { createRenderer } from './gpu/renderer.js'
import { createActor } from './actor.js'
import { Framing } from './stage/camera.js'
import { createDeformer } from './deform/index.js'

async function openDevice() {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter || adapter.info?.isFallbackAdapter || adapter.isFallbackAdapter)
    throw Error('沒有可用的硬體介面')
  const features = adapter.features.has('timestamp-query') ? ['timestamp-query'] : []
  return adapter.requestDevice({ label: 'Teacher Studio', requiredFeatures: features })
}

export async function createDirect(canvas, options) {
  const shot = new Framing()
  let device,
    deformer,
    renderer,
    actor,
    error = null
  let disposed = false,
    started = false,
    serial = 0,
    editing = false
  function recover(reason) {
    if (disposed || error) return
    error = reason
    if (started) options.onLost?.(reason)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    serial++
    renderer?.dispose()
    actor?.dispose()
    deformer?.dispose()
    device?.destroy()
  }
  function resize(w, h, dpr = 1) {
    if (disposed || w < 1 || h < 1) return
    shot.resize(w, h)
    renderer.resize(w, h, dpr)
  }
  try {
    device = await openDevice()
    device.lost.then(({ reason, message }) => recover(Error(message || 'GPU ' + reason)))
    device.addEventListener('uncapturederror', (event) => {
      event.preventDefault()
      recover(event.error)
    })
    deformer = await createDeformer(device)
    renderer = await createRenderer(canvas, {
      device,
      deformer,
      onError: recover,
      quality: options.quality,
    })
    actor = await createActor({ ...options, deformer }, (surface) => renderer.attach(surface))
    if (options.initialActor) shot.setActor(options.initialActor)
    resize(
      canvas.clientWidth || canvas.width,
      canvas.clientHeight || canvas.height,
      window.devicePixelRatio,
    )
    if (error) throw error
    canvas.dataset.engine = 'WebGPU'
    started = true
  } catch (err) {
    dispose()
    throw err
  }
  return {
    get controls() {
      return actor?.controls
    },
    get tongueSection() {
      return actor?.tongueSection
    },
    get lipSection() {
      return actor?.lipSection
    },
    resize,
    dispose,
    stats: renderer.stats,
    geometryStats: deformer.stats,
    setCamera(view) {
      shot.setCamera(view)
    },
    setQuality(quality) {
      renderer.setQuality?.(quality)
      shot.dirty = true
    },
    async setActor(state) {
      const id = ++serial
      try {
        await actor.setActor(state)
        if (disposed || id !== serial) return
        shot.setActor(state)
        editing = true
      } catch (err) {
        if (!disposed && id === serial) throw err
      }
    },
    blink(side = 'LR') {
      if (disposed) return
      actor.blink(side)
      shot.dirty = true
    },
    render(time, elapsed, delta, reading) {
      if (disposed || error) return
      try {
        const tick = actor.update(time, elapsed, delta, reading)
        if (!tick || (!tick.moved && !shot.dirty && !renderer.needsRender())) return
        const moving = editing || shot.dirty || tick.motionChanged
        shot.fit(actor.surfaces, tick)
        renderer.draw(shot, tick, actor.surfaces, delta, moving)
        editing = false
      } catch (err) {
        recover(err)
      }
    },
  }
}
