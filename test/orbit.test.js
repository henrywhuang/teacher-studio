import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { defaults, decode, encode } from '../src/model.js'
import { Framing } from '../src/stage/camera.js'

test('the two vertical views retain the horizontal axis, stay right-handed and round-trip', () => {
  const state = defaults()
  state.camera.focus = 'body'
  const framing = new Framing()
  framing.resize(900, 960)
  const tick = { moved: true, points: { head: new Vector3(0, 0, 1.52) } }
  let count = 0
  for (let pitch = -90; pitch <= 90; pitch += 5) {
    for (let yaw = 0; yaw < 360; yaw += 5) {
      Object.assign(state.camera, { pitch, yaw })
      const { camera } = decode(encode(state))
      assert.equal(camera.pitch, pitch)
      assert.equal(camera.yaw, yaw)
      framing.setCamera(camera)
      framing.fit([], tick)
      const { right, up, towards } = framing
      assert(right.clone().cross(up).distanceTo(towards) < 1e-8)
      assert(Math.abs(right.length() - 1) < 1e-8)
      assert(Math.abs(up.length() - 1) < 1e-8)
      assert(framing.camera.matrixWorld.elements.every(Number.isFinite))
      if (Math.abs(pitch) === 90) {
        assert(Math.abs(towards.z - Math.sign(pitch)) < 1e-8)
        assert(Math.abs(right.x - Math.cos(yaw * Math.PI / 180)) < 1e-8)
      }
      count++
    }
  }
  assert.equal(count, 37 * 72)
})
