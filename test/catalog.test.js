import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { statSync, readFileSync } from 'node:fs'
import { catalog, groupFilms, pickView, selectLink } from '../src/catalog.js'
import { sequences } from '../src/model.js'

const sample = [
  { id: 'voice-main', title: '發音', group: 'Speech', angle: 'main', src: 'Speech/main.mp4' },
  { id: 'voice-side', title: '發音 · 側面', group: 'Speech', angle: 'side', src: 'Speech/side.mp4' },
  {
    id: 'small',
    title: '戰士縮步',
    group: 'WarriorShort',
    angle: 'main',
    src: 'short.mp4',
    yaw: -27,
    pitch: 4,
  },
]
test('a missing view falls back to the primary camera, including the short step', () => {
  const films = catalog(sample)
  const shots = groupFilms(films)
  assert.equal(shots.size, 2)
  assert.equal(pickView(shots.get('Speech'), 'side').yaw, -90)
  const entry = pickView(shots.get('WarriorShort'), 'side')
  assert.equal(entry.id, 'small')
  assert.equal(entry.clip, 'Warrior')
  assert.equal(entry.yaw, -27)
  assert.equal(entry.pitch, 4)
  assert.equal(pickView(shots.get('Speech'), 'side').pitch, 0)
  assert.equal(catalog([{ ...sample[0], pitch: 104 }])[0].pitch, 84)
  assert.ok(Object.hasOwn(sequences, entry.clip))
})
test('film sharing preserves the selected camera and a bounded timeline', () => {
  const films = catalog(sample)
  assert.deepEqual(selectLink(films, '#film=voice-side&at=0.72'), { item: films[1], progress: 0.72 })
  assert.equal(selectLink(films, 'film=small&at=1.25').progress, 1)
  assert.equal(selectLink(films, '#film=small&at=-Infinity').progress, 0)
  assert.equal(selectLink(films, '#c=Warrior'), null)
})
test('malformed entries, duplicate IDs, and foreign URLs do not become assets', () => {
  const bad = [
    '../a.mp4',
    '//host/a.mp4',
    '/abs.mp4',
    '..%2Fsecret.mp4',
    'https://host/path.mp4',
    'a.mp4?b',
    'a.js',
    'dir/../../a.mp4',
  ]
  assert.deepEqual(
    catalog([...sample, sample[0], null, {}, ...bad.map((src, i) => ({ id: 'x' + i, title: 'X', src }))]),
    catalog(sample),
  )
  assert.equal(catalog([{ id: 'a', src: '角色/老師.glb', title: '角色' }], 'model').length, 1)
  assert.equal(catalog(sample, 'model').length, 0)
})
test('indexed films and downloads are complete local files', () => {
  const base = new URL('../public/films/', import.meta.url)
  for (const [kind, name] of [
    ['film', 'index'],
    ['model', 'models'],
  ]) {
    const items = JSON.parse(readFileSync(new URL(name + '.json', base), 'utf8'))
    const list = catalog(items, kind)
    assert.equal(list.length, items.length, name)
    for (const item of list) {
      const actual = new URL(item.src, base)
      const stat = statSync(actual)
      assert.ok(stat.isFile() && stat.size > 20, item.src)
    }
  }
})
