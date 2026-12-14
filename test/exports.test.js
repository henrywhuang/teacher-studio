import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { openSync, closeSync, readFileSync, readSync, statSync } from 'node:fs'
import { lessons } from '../src/model.js'
import { catalog, groupFilms } from '../src/catalog.js'

const media = new URL('../public/films/', import.meta.url)
const manifest = (name) => JSON.parse(readFileSync(new URL(name, media)))
const original = ['Speech', 'Goddess', 'Warrior', 'WarriorShort', 'Chair']
const lessonIDs = Object.keys(lessons)
const expected = [...original, ...lessonIDs]
test('the film shelf has a local main shot for every finished take', () => {
  const raw = manifest('index.json'),
    entries = catalog(raw),
    films = groupFilms(entries)
  assert.equal(entries.length, 23)
  assert.equal(raw.length, entries.length)
  for (const key of expected) {
    assert.ok(films.get(key)?.some((row) => row.angle === 'main'))
    for (const { src } of films.get(key)) {
      const path = new URL(src, media)
      const header = Buffer.alloc(32),
        fd = openSync(path)
      try {
        readSync(fd, header)
      } finally {
        closeSync(fd)
      }
      assert.equal(header.toString('ascii', 4, 8), 'ftyp', src)
      assert.ok(statSync(path).size > 10000)
    }
  }
})
test('independently playable exports include the skeleton and embedded textures', () => {
  const files = catalog(manifest('models.json'), 'model')
  assert.deepEqual(files.map((f) => f.id).sort(), expected.slice().sort())
  for (const { src, id } of files) {
    const file = new URL(src, media),
      fd = openSync(file)
    const buf = Buffer.alloc(20)
    try {
      readSync(fd, buf)
      assert.equal(buf.toString('ascii', 0, 4), 'glTF')
      assert.equal(buf.readUInt32LE(4), 2)
      assert.equal(buf.readUInt32LE(8), statSync(file).size)
      const meta = Buffer.alloc(buf.readUInt32LE(12))
      readSync(fd, meta)
      const g = JSON.parse(meta.toString('utf8'))
      assert.equal(g.skins[0].joints.length, 99, id)
      assert.equal(g.animations.length, 1, id)
      assert(g.images.every((image) => !image.uri && image.bufferView != null))
      assert(g.buffers.every((buffer) => !buffer.uri))
      if (id === 'Speech') {
        const names = g.meshes.flatMap((mesh) => mesh.extras?.targetNames || [])
        assert.equal(new Set(names.filter((key) => key.startsWith('Viseme_'))).size, 9)
      }
    } finally {
      closeSync(fd)
    }
  }
})
