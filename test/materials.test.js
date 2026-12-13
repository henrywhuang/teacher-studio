import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const shader = (name) => readFile(new URL('../src/' + name, import.meta.url), 'utf8')
const [gpu, gl] = await Promise.all([shader('gpu/surface.wgsl'), shader('stage/surface.js')])

// The mobile fallback and native GPU use two shading languages. Compare
// their calibration, including the inputs, rather than checking a screenshot.
function expressions(shader, first, last) {
  const start = shader.indexOf(first)
  const end = shader.indexOf(last, start)
  assert(start >= 0 && end > start)
  return shader
    .slice(start, end)
    .replace(/(?:\/\/[^\n]*|\b(?:float|vec3|let|var)\s+)/g, '')
    .replaceAll('scene.left.xyz', 'uLeft')
    .replaceAll('scene.crown.xyz', 'uCrown')
    .replaceAll('scene.head.xyz', 'uHead')
    .replaceAll('scene.view.xyz', 'uView')
    .replaceAll('scene.view.z', 'uView.z')
    .replaceAll('v.cut.z', 'vCut.z')
    .replaceAll('v.point', 'vPos')
    .replaceAll('dye.r', 'vPaint.r')
    .replaceAll('vec3f', 'vec3')
    .replaceAll('bell(', 'pin(')
    .split(';')
    .map(line => line.split('{').pop().replace(/\s/g, ''))
    .filter(line => line.includes('=') && !line.includes('=='))
}

test('fabric, roots, skin and limbs use the same studio fill on WebGPU and WebGL2', () => {
  const formula = code => expressions(code, 'deficit = 1.-ambient', 'return rgb * (1.+clamp')
  const rows = formula(gpu)
  assert(rows.length >= 20)
  assert.deepEqual(formula(gl), rows)
  for (const shader of [gpu, gl]) {
    assert.match(shader, /rgb = studioFill\(/)
    assert.match(shader, /1\.\+clamp\(bank,-\.18,\.44\)/)
  }
})

test('the fibre highlights follow both the world light and the moving half vector', () => {
  const light = code => expressions(code, 'room = unit(', 'spec = mix(gloss,')
  const rows = light(gpu)
  assert.equal(rows.length, 4)
  assert.deepEqual(light(gl), rows)
})

test('steep views retain the same ceiling and floor response on both renderers', () => {
  const formulas = code => expressions(code, 'rise = sat(', 'return answer;')
  const rows = formulas(gpu)
  assert(rows.length >= 12)
  assert.deepEqual(rows, formulas(gl))
  for (const shader of [gpu, gl]) {
    assert.match(shader, /abs\((?:uView|scene.view)\.z\) <= \.18/)
    assert.match(shader, /rgb = verticalFill\(/)
  }
})
