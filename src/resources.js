import { oral } from './model.js'
import { allowAhead, compressedTake } from './ahead.js'

const assetUrl = path => resource(path.startsWith('diction/') ? path : 'assets/' + path)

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
  if (compute) urls.support = 'support.bin'
  if (meta.atlas) urls.atlas = meta.atlas
  if (meta.eyeLayer) urls.eyes = meta.eyeLayer
  const manualLips =
    !!state.diction || state.viseme != null ||
    Object.keys(state.face).some((k) => oral.includes(k) || k.startsWith('Corner.'))
  if (state.diction) urls.oral = 'diction/oral.bin'
  if (!meta.eyeLayer || (manualLips && !state.diction)) urls.face = 'expressions.bin'
  if (hands.L !== 'rest' || hands.R !== 'rest') urls.hands = 'gestures.bin'
  return { groups, key, manualLips, urls }
}

const upcoming = compressedTake((path, options) => fetch(assetUrl(path), options))
const canPrepare = () => allowAhead(navigator.connection, matchMedia('(pointer: coarse)').matches, document.hidden)

function trackPaths(actor) {
  if (!actor?.clip) return []
  return Object.values(planLook(actor, {}, false).urls).filter((p) => p.startsWith('takes/'))
}

// Only when a visitor starts a pair or the playlist. No speculative
// textures, voices, GLBs, movies or other outfit variations.
export function prepareNext(actor) {
  const paths = canPrepare() ? trackPaths(actor) : []
  const weight = paths.reduce((bytes, p) => bytes + bytesFor(p), 0)
  upcoming.prepare(weight <= 8 * 1024 * 1024 ? paths : [])
}

export function retainNext(actor) {
  upcoming.keep(trackPaths(actor))
}

const loading = new Map()
const atlases = new Map()
const sizes = typeof __PACK_BYTES__ === 'undefined' ? {} : __PACK_BYTES__
export const bytesFor = (path) => sizes[path] || 1

function imageAsset(path, retry = false) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.decoding = 'async'
  const address = resource('assets/' + path)
  if (retry) address.searchParams.set('retry', '1')
  image.src = address.href
  return image.decode().then(() => image)
}

const recoveryDelay = () => new Promise(done => setTimeout(done, 280))

export async function getAtlas(path) {
  const queued = atlases.get(path)
  atlases.delete(path)
  const image = await (queued || imageAsset(path).catch(() => null))
  if (image) return image
  // A failed speculative request can stay in WebKit's image cache.
  await recoveryDelay()
  return imageAsset(path, true)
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
    loading.set(path, fetch(assetUrl(path)).catch(() => null))
  }
}
export async function fetchAsset(path, method) {
  if (method === 'arrayBuffer' && path.startsWith('takes/')) {
    const standby = upcoming.claim(path)
    if (standby) {
      const bytes = await standby
      if (bytes) return bytes
    }
  }
  const prior = loading.get(path)
  loading.delete(path)
  const url = assetUrl(path)
  const read = async (pending, retry) => {
    const response = await pending
    if (!response?.ok) {
      const status = response?.status || 0
      const error = new Error('角色資料載入失敗。' + status + ' ' + path)
      error.retryable = !retry && (!status || status === 408 || status >= 500)
      throw error
    }
    return response[method]()
  }
  try {
    return await read(prior || fetch(url), false)
  } catch (error) {
    if (!error.retryable && !(error instanceof TypeError)) throw error
    // A response can be interrupted after headers have arrived. Read the
    // body inside the retry boundary without retrying a corrupt data pack.
    await recoveryDelay()
    return read(fetch(url, { cache: 'reload' }), true)
  }
}
