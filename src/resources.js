import { oral } from './model.js'

// Keep all parts of a rig on a single build. A stale face track must never
// be combined with the vertex layout of a newer head.
export function resource(path) {
  const url = new URL((import.meta.env?.BASE_URL || './') + path, document.baseURI)
  if (typeof __STUDIO_REVISION__ !== 'undefined') url.searchParams.set('v', __STUDIO_REVISION__)
  return url
}

// Use one asset decision for warm-up, WebGPU, and fallback. Manual speech
// shapes and alternate hands remain opt-in even on a deep link.
export function planLook(state, meta, compute) {
  const { outfit, hands } = state
  const groups = [
    'core',
    ...(outfit.suit ? [outfit.suit] : [outfit.top, outfit.pants]),
    ...(outfit.watch ? ['watch'] : []),
    ...(outfit.hair ? ['hair'] : []),
  ]
  const pose = state.clip || state.pose,
    key = pose === 'Warrior' && state.shortStep ? 'WarriorShort' : pose
  const urls = Object.fromEntries(groups.map((g) => [g, 'surface/' + g + '.bin']))
  if (state.clip) {
    const base = 'takes/' + key + '/'
    urls.action = base + 'rig.bin'
    for (const g of groups) urls['@' + g] = base + g + '.bin'
    if (state.clip === 'Speech') urls.voice = base + 'voice.bin'
  } else urls.action = 'poses/' + key + '.bin'
  const exercise = !!outfit.suit && !outfit.watch
  const useCuff = meta.cuffs?.[state.clip ? 'takes/' + key : key]
  if (useCuff != null && Number(exercise) !== useCuff)
    urls.cuffs = state.clip ? 'takes/' + key + '/cuffs.bin' : 'cuffs.bin'
  if (compute) urls.support = 'support.bin'
  if (meta.atlas) urls.atlas = meta.atlas
  if (meta.eyeLayer) urls.eyes = meta.eyeLayer
  const manualLips =
    state.viseme != null ||
    Object.keys(state.face).some((k) => oral.includes(k) || k.startsWith('Corner.'))
  if (!meta.eyeLayer || manualLips) urls.face = 'expressions.bin'
  if (hands.L !== 'rest' || hands.R !== 'rest') urls.hands = 'gestures.bin'
  return { groups, key, exercise, manualLips, urls }
}

const loading = new Map()
const atlases = new Map()
const sizes = typeof __PACK_BYTES__ === 'undefined' ? {} : __PACK_BYTES__
export const bytesFor = (path) => sizes[path] || 1

function imageAsset(path) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.decoding = 'async'
  image.src = resource('assets/' + path).href
  return image.decode().then(() => image)
}

export async function getAtlas(path) {
  const queued = atlases.get(path)
  if (queued) {
    atlases.delete(path)
    const image = await queued
    if (image) return image
  }
  return imageAsset(path)
}

// Start the actual image decoder while the GPU pipelines compile. A direct
// movie link does not enter this path until the visitor asks to use 3D.
export function prepareLook(actor, compute) {
  const manifest = typeof __BOOT_LOOK__ === 'undefined'
    ? { eyeLayer: 'eyes.bin', atlas: 'dermis.webp' }
    : __BOOT_LOOK__
  const { urls } = planLook(actor, manifest, compute)
  if (manifest.atlas && typeof Image === 'function' && !atlases.has(manifest.atlas))
    atlases.set(manifest.atlas, imageAsset(manifest.atlas).catch(() => null))
  const paths = Object.values(urls)
    .filter((path) => path !== manifest.atlas)
    .sort((a, b) => bytesFor(b) - bytesFor(a))
  for (const path of ['scene.json', ...paths]) {
    if (loading.has(path)) continue
    loading.set(path, fetch(resource('assets/' + path)).catch(() => null))
  }
}
export async function fetchAsset(path) {
  const prior = loading.get(path)
  if (prior) {
    loading.delete(path)
    const response = await prior
    if (response?.ok) return response
  }
  return fetch(resource('assets/' + path))
}
