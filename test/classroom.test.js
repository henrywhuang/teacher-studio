import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chinese } from '../src/diction/mandarin.js'
import { delivery } from '../src/diction/delivery.js'
import lesson from '../public/mandarin/lessons.js'

const asset = (file) => readFile(new URL('../public/mandarin/' + file, import.meta.url))

test('the Mandarin film uses the native 60 fps clock and every spoken glyph', () => {
  assert.equal(lesson.frames, 2072)
  assert.equal(lesson.fps, 60)
  assert.deepEqual(lesson.clips.map((c) => c.id), Object.keys(chinese))
  let start = 0, characters = 0
  for (const clip of lesson.clips) {
    const word = chinese[clip.id]
    const score = delivery(word, true)
    assert.equal(clip.duration, word.duration)
    assert.equal(clip.label, word.short)
    assert(Math.abs(clip.at * 60 - start) < 0.001)
    assert.equal(clip.parts.length, word.phrases.length)
    for (const [n, [text, pinyin, begin, end, landmark]] of clip.parts.entries()) {
      const [glyph, a, b, caption] = word.phrases[n]
      const zone = score.sounds.slice(a, b + 1)
      const sound = zone.find((s) => s.kind === 'vowel') || zone[0]
      assert.equal(text, glyph)
      assert.equal(pinyin, caption)
      assert.equal(begin, word.events[a][2])
      assert.equal(end, word.events[b][3])
      assert(landmark >= begin && landmark < end)
      assert(Math.abs(landmark - sound.center) < 0.0042)
      characters++
    }
    start += Math.round(word.duration * 60) + 13
  }
  assert.equal(start - 12, lesson.frames)
  assert.equal(characters, 72)
})

test('frame navigation visits the onset and vowel on real movie frames, including 12 closed lips', () => {
  let closed = 0
  for (const clip of lesson.clips) {
    const word = chinese[clip.id]
    const score = delivery(word, true)
    assert.equal(clip.stops.length, word.phrases.length)
    for (const [j, { start, vowel, contact }] of clip.stops.entries()) {
      const [, a, b] = word.phrases[j]
      const initial = score.sounds[a]
      const target = score.sounds.slice(a, b + 1).find((s) => s.kind === 'vowel')
      assert(target)
      assert(Number.isInteger(start) && Number.isInteger(vowel) && start < vowel)
      assert(start / 60 >= initial.start && (start + .06) / 60 < initial.end)
      assert(vowel / 60 >= target.start && (vowel + .06) / 60 < target.end)
      assert.equal(contact, initial.kind === 'seal')
      if (contact) {
        closed++
        assert(score.at(start / 60).Seal > .99)
      }
    }
  }
  assert.equal(closed, 12)
})

test('the spoken lesson has a streamable movie, eight caption cues and a direct text-only entry', async () => {
  const [bytes, captions, page] = await Promise.all(['class.mp4', 'subtitles.vtt', 'index.html'].map(asset))
  assert(bytes.length > 1024 * 1024 && bytes.length <= 95 * 1024 * 1024)
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 16), lesson.revision)
  assert.equal(bytes.toString('ascii', 4, 8), 'ftyp')
  assert(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'))
  const text = captions.toString()
  assert.equal(text.match(/ --> /g).length, 8)
  for (const { label, meaning } of Object.values(chinese)) {
    assert(text.includes(label) && text.includes(meaning))
  }
  const html = page.toString()
  assert(html.includes('playsinline') && html.includes('preload="metadata"'))
  assert(!html.includes('autoplay'))
  assert(!/<canvas|\.glb|\.bin[?"]/i.test(html))
  assert(html.includes('id="live"'))
})
