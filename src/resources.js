// Keep all parts of a rig on a single build. A stale face track must never
// be combined with the vertex layout of a newer head.
export function resource(path) {
  const url = new URL((import.meta.env?.BASE_URL || './') + path, document.baseURI)
  if (typeof __STUDIO_REVISION__ !== 'undefined') url.searchParams.set('v', __STUDIO_REVISION__)
  return url
}

// Queue only the chosen look, in parallel with shader compilation. A film
// deep link skips this function entirely until a 3D view is requested.
const loading = new Map()
export function prepareLook(actor) {
  const { outfit, clip, pose, shortStep } = actor
  const key = (clip || pose) === 'Warrior' && shortStep ? 'WarriorShort' : clip || pose
  const groups = ['core', ...(outfit.suit ? [outfit.suit] : [outfit.top, outfit.pants])]
  if (outfit.hair) groups.push('hair')
  if (outfit.watch) groups.push('watch')
  const paths = ['scene.json', ...groups.map((g) => 'surface/' + g + '.bin'), 'eyes.bin']
  if (!clip) paths.push('poses/' + key + '.bin')
  else {
    const base = 'takes/' + key + '/'
    paths.push(base + 'rig.bin', ...groups.map((g) => base + g + '.bin'))
    if (clip === 'Speech') paths.push(base + 'voice.bin')
  }
  for (const path of paths) {
    if (loading.has(path)) continue
    loading.set(
      path,
      fetch(resource('assets/' + path)).catch(() => null),
    )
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
