import {
  DepthTexture,
  DoubleSide,
  MeshBasicMaterial,
  OrthographicCamera,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import { aim, far, near } from './camera.js'

export class Softbox {
  camera = new OrthographicCamera(-1, 1, 1, -1, near, far)
  blocker = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide })
  target = new Vector3()
  right = new Vector3()
  up = new Vector3()

  constructor(uniforms, size) {
    this.camera.layers.set(1)
    this.light = uniforms
    this.buffer = new WebGLRenderTarget(size, size, {
      depthTexture: new DepthTexture(size, size),
      generateMipmaps: false,
    })
    this.buffer.depthTexture.name = 'Northlight'
    uniforms.uShadow.value = this.buffer.depthTexture
    uniforms.uShadowScale.value.x = 1 / size
  }

  draw(renderer, scene, shot, tick) {
    const u = this.light
    const { points } = tick
    const { right, up, towards, view } = shot
    u.uView.value.copy(towards)
    u.uRight.value.copy(right)
    u.uUp.value.copy(up)
    u.uHead.value.copy(points.head)
    u.uCrown.value.copy(points.up)
    u.uFunnel.value = tick.funnel ?? 0
    u.uMouth.value.set(tick.lipDepth ?? 0.097, tick.lipLevel ?? -0.073, tick.aperture ?? 0)
    u.uLeft.value.crossVectors(points.up, points.forward).normalize()
    u.uClosed.value.set(tick.blinkL, tick.blinkR)
    // The large warm key follows the viewing arc. Floor bounce and
    // the top of the light bank retain their world-space orientation.
    const direction = (axis, x, y, z, ceiling) =>
      axis
        .set(0, 0, ceiling)
        .addScaledVector(right, x)
        .addScaledVector(up, y)
        .addScaledVector(towards, z)
        .normalize()
    const key = direction(u.uKey.value, 0.49, 0.48, 1.03, 0.15)
    direction(u.uFill.value, -0.68, 0.24, 0.58, 0.07)
    direction(u.uRim.value, 0.67, 0.49, -0.37, 0.12)
    const { target } = this
    let span
    switch (view.focus) {
      case 'head':
        target.copy(points.head)
        span = 0.85
        break
      case 'bust':
        target.copy(points.head).addScaledVector(up, -0.28)
        span = 1.49
        break
      case 'hand.L':
      case 'hand.R':
        target.copy(points[view.focus])
        span = 0.72
        break
      default:
        target.copy(points.head).lerp(points['foot.L'], 0.25).lerp(points['foot.R'], 0.25)
        span = 2.76
    }
    this.right.crossVectors(up, key).normalize()
    this.up.crossVectors(key, this.right)
    aim(this.camera, target, this.right, this.up, key, span, span)
    u.uShadowScale.value.y = span
    u.uLightMatrix.value.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    renderer.setRenderTarget(this.buffer)
    scene.overrideMaterial = this.blocker
    try {
      renderer.render(scene, this.camera)
    } finally {
      scene.overrideMaterial = null
    }
  }

  dispose() {
    this.blocker.dispose()
    this.buffer.dispose()
  }
}
