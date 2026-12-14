import { lessonClips } from './model.js'

// Paths are always relative to the published site's films/ directory.
const fileName = /^[\p{L}\p{N}_.() -]+(?:\/[\p{L}\p{N}_.() -]+)*$/u
const groups = {
  ...Object.fromEntries(Object.entries(lessonClips).map(([key, clip]) => [key, clip.title])),
  Speech: '發音示範',
  Goddess: '展臂起身',
  Warrior: '戰士二式',
  WarriorShort: '戰士縮步',
  Chair: '站立伸展',
}
const views = {
  main: ['主鏡頭', null],
  front: ['正面', 0],
  quarter: ['斜側', -45],
  profile: ['側面', -90],
  opposite: ['另一側', 45],
  side: ['側面', -90],
  back: ['背面', 180],
}
export function catalog(data, kind = 'film') {
  const ids = new Set()
  if (!Array.isArray(data)) return []
  return data.flatMap((row) => {
    const { id, title, src, group, angle } = row ?? {}
    if (
      typeof id !== 'string' ||
      !id.trim() ||
      ids.has(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof src !== 'string' ||
      !fileName.test(src) ||
      src.split('/').some((x) => x === '.' || x === '..')
    )
      return []
    if (kind === 'model') {
      if (!/\.glb$/i.test(src)) return []
      ids.add(id)
      return [{ id, title, src }]
    }
    if (!/\.mp4$/i.test(src)) return []
    const key = typeof group === 'string' && group.trim() ? group : id
    const view = typeof angle === 'string' && angle.trim() ? angle : 'main'
    const [label, yaw] = Object.hasOwn(views, view) ? views[view] : [view, null]
    ids.add(id)
    return [
      {
        id,
        title,
        src,
        group: key,
        angle: view,
        label,
        caption: Object.hasOwn(groups, key) ? groups[key] : title,
        clip: Object.hasOwn(groups, key) ? (key === 'WarriorShort' ? 'Warrior' : key) : null,
        yaw: Number.isFinite(row.yaw) ? Math.max(-180, Math.min(180, row.yaw)) : (yaw ?? lessonClips[key]?.yaw ?? null),
        pitch: Number.isFinite(row.pitch) ? Math.max(-90, Math.min(90, row.pitch)) : (lessonClips[key]?.pitch ?? 0),
      },
    ]
  })
}
export function groupFilms(films) {
  const map = new Map()
  for (const item of films) {
    if (!map.has(item.group)) map.set(item.group, [])
    map.get(item.group).push(item)
  }
  return map
}
export function pickView(group, angle = 'main') {
  return group?.find((v) => v.angle === angle) ?? group?.find((v) => v.angle === 'main') ?? group?.[0]
}
export function selectLink(films, hash) {
  const query = new URLSearchParams(hash.replace(/^#/, ''))
  const item = films.find((x) => x.id === query.get('film'))
  if (!item) return null
  const t = Number(query.get('at'))
  return { item, progress: Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0 }
}
