import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { poses, gestures, visemes, sequences, eyes, oral, corners } from '../src/model.js'
import { PAGE_VERTICES } from '../src/deform/index.js'

const base = new URL('../public/assets/', import.meta.url)
const scene = JSON.parse(readFileSync(new URL('scene.json', base), 'utf8'))
const types = { int16: 2, float32: 4, uint16: 2, uint8: 1, int32: 4, uint32: 4 }
function read(name) {
  let b = readFileSync(new URL(name + '.bin', base))
  if (b[0] === 31 && b[1] === 139) b = gunzipSync(b)
  const end = 4 + b.readUInt32LE(0)
  assert.equal(end % 4, 0, name)
  const { blocks, meta } = JSON.parse(b.toString('utf8', 4, end))
  for (const [key, [type, start, count]] of Object.entries(blocks)) {
    assert.ok(Number.isInteger(start) && start >= 0 && start % 4 === 0, name + ' / ' + key)
    assert.ok(
      Number.isInteger(count) && count >= 0 && start + types[type] * count <= b.length - end,
      name + ' / ' + key,
    )
  }
  return { meta, blocks }
}
test('manifest includes every selectable performance', () => {
  assert.equal(scene.fps, 30)
  assert.deepEqual(new Set(scene.poses), new Set([...Object.keys(poses), 'WarriorShort']))
  assert.deepEqual(new Set(scene.gestures), new Set(Object.keys(gestures)))
  assert.deepEqual(new Set(scene.keys), new Set([...eyes, ...oral, ...corners]))
  for (const [key, v] of Object.entries(visemes)) assert.deepEqual(scene.visemes[key], v.slice(1))
  for (const k of ['core', 'coat', 'ivory', 'knit', 'grey', 'navy', 'hair', 'watch', 'yoga', 'form'])
    assert.ok(scene.wardrobe.includes(k), k)
})
test('all surface groups and poses have complete vertex and skeleton channels', () => {
  let vertices = 0, corners = 0
  for (const group of scene.wardrobe) {
    const { meta, blocks } = read('surface/' + group)
    for (const [id, { n }] of Object.entries(meta)) {
      assert.equal(blocks[id + '.position'][2], 3 * n, id)
      assert.ok(blocks[id + '.index'][2] > 0, id)
      assert.equal(blocks[id + '.color'][2], 3 * n, id)
      vertices += n
      corners += blocks[id + '.index'][2]
    }
  }
  assert.ok(vertices <= PAGE_VERTICES, 'switching outfits would open another GPU page')
  assert.ok(corners <= 6 * PAGE_VERTICES, 'triangle adjacency exceeds the first GPU page')
  for (const pose of scene.poses) {
    const { meta, blocks } = read('poses/' + pose)
    assert.equal(blocks.rig[2], scene.bones.length * 7, pose)
    assert.equal(meta.channels.length, scene.keys.length, pose)
  }
})
test('every motion has full 30 fps rig, face and garment tracks', () => {
  assert.equal(scene.wrist, 'anatomical')
  assert.equal(scene.cuffs, undefined)
  assert.equal(scene.dentition.teethPerArch, 14)
  assert.equal(scene.dentition.bands, 2)
  assert.equal(scene.bones[scene.dentition.lower], 'Jaw')
  assert.equal(scene.bones[scene.dentition.upper], 'Head')
  for (const [clip, frames] of [
    ...Object.entries(sequences).map(([id, x]) => [id, x.frames]),
    ['WarriorShort', 151],
  ]) {
    const { meta, blocks } = read('takes/' + clip + '/rig')
    assert.equal(meta.frames, frames, clip)
    assert.equal(meta.fps, scene.fps, clip)
    assert.equal(blocks.rig[2], scene.bones.length * 7 * frames, clip)
    assert.equal(blocks.channels[2], scene.keys.length * frames, clip)
    for (const k of scene.wardrobe) {
      const p = read('takes/' + clip + '/' + k)
      assert.equal(p.meta.frames[0], 0, clip + ' / ' + k)
      assert.equal(p.meta.frames.at(-1), frames - 1, clip + ' / ' + k)
    }
  }
})
test('all non-neutral mouth shapes and finger presets are available', () => {
  const expressions = read('expressions').meta.sets
  const { meta, blocks } = read('gestures')
  const hands = meta.sets
  assert.equal(meta.fistPath.length, 25)
  for (const side of ['R', 'L']) {
    assert.equal(meta.chains[side].length, 19)
    const seen = new Set([scene.bones.indexOf('Hand.' + side)])
    for (const [child, parent, ...pivot] of meta.chains[side]) {
      assert.ok(seen.has(parent))
      assert.ok(!seen.has(child))
      assert.equal(pivot.length, 3)
      assert.ok(pivot.every(Number.isFinite))
      seen.add(child)
    }
    for (const label of [...Object.keys(hands), ...meta.fistPath])
      assert.equal(blocks[label + '.rot.' + side][2], 19 * 4)
  }
  for (const id of Object.keys(visemes)) if (id !== 'Rest') assert.ok(expressions['v' + id], id)
  for (const id of Object.keys(gestures)) if (id !== 'rest') assert.ok(hands[id], id)
})
test('speech has an aligned sample for every lip and expression frame', () => {
  const { meta, blocks } = read('takes/Speech/voice')
  const n = sequences.Speech.frames
  assert.deepEqual(
    meta.frames,
    Array.from({ length: n }, (_, i) => i),
  )
  assert.ok(meta.units > 0)
  assert.ok(Object.keys(meta.ids).length > 0)
  for (const [id, count] of Object.entries(meta.ids)) {
    assert.equal(blocks[id + 'i'][2], count, id)
    if (meta.tiles) {
      const groups = meta.tiles[id]
      assert.equal(
        groups.reduce((total, [size]) => total + size, 0),
        count,
      )
      assert.equal(
        blocks[id + 'v'][2],
        groups.reduce((total, [size, rank]) => total + 3 * size * rank, 0),
        id,
      )
      assert.equal(
        blocks[id + 'a'][2],
        groups.reduce((total, [, rank]) => total + n * rank, 0),
        id,
      )
    } else assert.equal(blocks[id + 'v'][2], count * n * 6, id)
  }
})
