// Keep all parts of a rig on a single build. A stale face track must never
// be combined with the vertex layout of a newer head.
export function resource(path) {
  const url = new URL((import.meta.env?.BASE_URL || './') + path, document.baseURI)
  if (typeof __STUDIO_REVISION__ !== 'undefined') url.searchParams.set('v', __STUDIO_REVISION__)
  return url
}
