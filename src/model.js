// Motions carry one final pose sample after the last 30 Hz interval.
function lesson(title, frames, yaw, pitch = 3) {
  return { title, duration: (frames - 1) / 30, frames, focus: 'body', yaw, pitch, pose: 'Rest' }
}

export const lessons = {
  Walk: lesson('向前走', 121, -55, 4),
  Jump: lesson('輕跳一下', 73, -20),
  Explain: lesson('雙手講解', 151, 0),
  Point: lesson('指向上方', 121, -20),
  Wave: lesson('揮手招呼', 121, -10),
  Encourage: lesson('握拳鼓勵', 91, -18),
}

export const isLesson = (clip) => Object.hasOwn(lessons, clip)
export const studioClips = {
  Speech: { title: '發音示範', duration: 7.2, frames: 216, focus: 'bust', yaw: 0, pose: 'Front' },
  Goddess: { title: '展臂起身', duration: 5, frames: 151, focus: 'body', yaw: -18, pose: 'Goddess' },
  Warrior: { title: '移重回望', duration: 5, frames: 151, focus: 'body', yaw: -27, pose: 'Warrior' },
  Chair: { title: '站立伸展', duration: 5, frames: 151, focus: 'body', yaw: -55, pose: 'Chair' },
}
// A split deployment can still be serving the earlier motion pack. Never
// offer links to takes that the running build cannot load.
export const lessonClips = Object.fromEntries(
  Object.entries(lessons).filter(([name]) =>
    typeof __PACK_BYTES__ === 'undefined' || !!__PACK_BYTES__['takes/' + name + '/rig.bin'],
  ),
)
export const sequences = { ...lessonClips, ...studioClips }
export const poses = {
  Rest: '自然站姿',
  Front: '正面',
  Portrait: '肖像',
  Back: '背面',
  Mountain: '山式',
  Tree: '樹式',
  Triangle: '三角式',
  Warrior: '戰士二式',
  Chair: '椅子式',
  Star: '星式',
  Goddess: '女神式',
  Warrior3: '戰士三式',
  SideBend: '側彎式',
}
export const rituals = [
  'Mountain',
  'Tree',
  'Warrior',
  'Triangle',
  'Star',
  'Goddess',
  'Chair',
  'Warrior3',
  'SideBend',
]
export const gestures = {
  rest: '原姿',
  relax: '放鬆',
  wave: '揮手',
  point: '指向',
  overlap: '交疊',
  present: '托掌',
  fist: '握拳',
  halt: '停步',
}
export const tops = { coat: '藍色西裝', ivory: '象牙白上衣', knit: '深藍上衣' }
export const bottoms = { grey: '灰色長褲', navy: '深藍長褲' }
export const suits = { yoga: '深藍瑜伽服', form: '體態服' }
export const lenses = ['body', 'head', 'bust', 'hand.L', 'hand.R', 'feet']
export const visemes = {
  Rest: ['自然', 0, 0, 0, 0, 0, 0, 0],
  Smile: ['微笑', 0.012, 0, 0, 0.9, 0.765, 0, 0],
  A: ['A', 0.85, 0, 0.04, 0.06, 0.02, 0, 0.06],
  E: ['E', 0.43, 0, 0, 0.607, 0.05, 0, 0.21],
  I: ['I', 0.105, 0, 0, 0.82, 0.13, 0, 0.24],
  O: ['O', 0.61, 0, 0.84, 0, 0, 0, 0],
  U: ['U', 0.22, 0, 0.98, 0, 0, 0, 0.04],
  MBP: ['M/B/P', 0, 1, 0, 0, 0, 0, 0],
  FV: ['F/V', 0.17, 0, 0, 0.17, 0, 0.78, 0.04],
  LTD: ['L/T/D', 0.33, 0, 0.02, 0.1, 0, 0, 0.98],
}
export const oral = ['Jaw', 'Seal', 'Funnel', 'Spread', 'Smile', 'LowerLip', 'Tongue']
export const eyes = ['GazeX', 'GazeY', 'Blink.L', 'Blink.R', 'Brow.L', 'Brow.R', 'LidLift']
export const corners = ['Corner.L', 'Corner.R']
export const ranges = {
  Jaw: ['張口', 0, 1],
  Seal: ['壓唇', 0, 1],
  Funnel: ['圓唇', 0, 1],
  Spread: ['展唇', 0, 1],
  Smile: ['微笑', -1, 1],
  LowerLip: ['下唇內收', 0, 1],
  Tongue: ['舌尖上抬', 0, 1],
  'Corner.L': ['左嘴角', -1, 1],
  'Corner.R': ['右嘴角', -1, 1],
  'Blink.L': ['左眼閉合', 0, 1],
  'Blink.R': ['右眼閉合', 0, 1],
  'Brow.L': ['左眉', -1, 1],
  'Brow.R': ['右眉', -1, 1],
  LidLift: ['眼瞼展開', 0, 1],
  GazeX: ['水平視線', -1, 1],
  GazeY: ['垂直視線', -1, 1],
  CrownLift: ['髮頂蓬鬆度', -1, 1],
  FringeTaper: ['鬢髮收尖', 0, 1],
  Wind: ['風力', 0, 1],
  Tempo: ['陣風頻率', 0.05, 3],
  Heading: ['風向', -180, 180],
  Fan: ['馬尾展開', 0, 1],
  Drape: ['肩頸跟隨', 0, 1],
  LockGuide: ['鬢髮跟隨', 0, 1],
}
export const rates = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]
export const wind = Object.freeze({
  CrownLift: 0,
  FringeTaper: 0,
  Wind: 0.12,
  Heading: 15,
  Tempo: 0.82,
  Fan: 0.77,
  Drape: 1,
  LockGuide: 1,
})
export const defaults = () => ({
  actor: {
    pose: 'Portrait',
    clip: null,
    shortStep: false,
    outfit: { top: 'coat', pants: 'grey', suit: '', watch: true, hair: true },
    hands: { L: 'rest', R: 'rest' },
    viseme: null,
    face: {},
    wind: { ...wind },
    autoBlink: true,
    animate: true,
  },
  camera: { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0, focus: 'bust' },
  keepOutfit: false,
  progress: 0,
  playing: false,
  speed: 1,
  repeat: true,
  spin: false,
  queued: 'Speech',
})
export function enterClip(state, clip, restyle = true) {
  const actor = state.actor
  const info = sequences[clip]
  if (!info || actor.clip === clip) return false
  actor.clip = clip
  actor.pose = info.pose
  if (isLesson(clip)) {
    actor.hands = { L: 'rest', R: 'rest' }
    delete actor.curlL
    delete actor.curlR
  }
  if (restyle && !state.keepOutfit) {
    Object.assign(actor.outfit, rituals.includes(info.pose)
      ? { suit: 'yoga', watch: false }
      : { top: 'coat', pants: 'grey', suit: '', watch: true })
  }
  return true
}
export function value(actor, name) {
  if (actor.face[name] != null) return actor.face[name]
  if (Object.hasOwn(actor.wind, name)) return actor.wind[name]
  const cols = visemes[actor.viseme]
  return cols && oral.includes(name) ? cols[oral.indexOf(name) + 1] : 0
}
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const schema = {
  pose: 'p',
  clip: 'c',
  shortStep: 's',
  viseme: 'v',
  autoBlink: 'b',
  animate: 'a',
  curlL: 'curlL',
  curlR: 'curlR',
}
const clothes = { top: 'top', pants: 'pants', suit: 'set', watch: 'w', hair: 'h' }
const world = {
  keepOutfit: 'keep',
  progress: 't',
  playing: 'go',
  speed: 'rate',
  repeat: 'loop',
  spin: 'spin',
  queued: 'q',
}
const camera = { yaw: 'az', pitch: 'el', zoom: 'z', x: 'x', y: 'y', focus: 'lens' }
const hands = { L: 'l', R: 'r' }
const sameKeys = (names) => Object.fromEntries(names.map((key) => [key, key]))
const windFields = sameKeys(Object.keys(wind))
const faceFields = sameKeys([...oral, ...eyes, ...corners])
function groups(s) {
  return [
    [s.actor, schema],
    [s.actor.outfit, clothes],
    [s.actor.hands, hands],
    [s.actor.wind, windFields],
    [s.actor.face, faceFields],
    [s.camera, camera],
    [s, world],
  ]
}
const allowed = {
  pose: Object.keys(poses),
  clip: Object.keys(sequences),
  queued: Object.keys(sequences),
  viseme: Object.keys(visemes),
  L: Object.keys(gestures),
  R: Object.keys(gestures),
  top: Object.keys(tops),
  pants: Object.keys(bottoms),
  suit: Object.keys(suits),
  focus: lenses,
}
export const limits = {
  yaw: [-360, 360],
  pitch: [-90, 90],
  zoom: [0.55, 2.8],
  x: [-0.48, 0.48],
  y: [-0.48, 0.48],
  progress: [0, 1],
  curlL: [0, 1],
  curlR: [0, 1],
  ...Object.fromEntries(Object.entries(ranges).map(([name, [, a, b]]) => [name, [a, b]])),
}

export function encode(s) {
  const params = new URLSearchParams()
  const base = groups(defaults())
  groups(s).forEach(([o, keys], i) => {
    for (const [k, slug] of Object.entries(keys)) {
      const val = o[k]
      if (val == null || val === base[i][0][k]) continue
      params.set(
        slug,
        typeof val === 'boolean' ? Number(val) : typeof val === 'number' ? +val.toFixed(4) : val,
      )
    }
  })
  // Persist explicit camera choices even when a visitor returns to the
  // portrait defaults. A bare #c=Walk, in contrast, opens on the wide shot.
  if (isLesson(s.actor.clip) && !Object.values(camera).some((key) => params.has(key)))
    params.set('lens', s.camera.focus)
  return params.toString()
}
export function decode(hash = '') {
  const s = defaults(),
    params = new URLSearchParams(hash.replace(/^#/, ''))
  for (const [o, keys] of groups(s)) {
    for (const [k, slug] of Object.entries(keys)) {
      if (!params.has(slug)) continue
      const raw = params.get(slug)
      if (typeof o[k] === 'boolean') {
        if (raw === '0' || raw === '1') o[k] = raw === '1'
      } else if (k === 'speed') {
        if (rates.includes(+raw)) o[k] = +raw
      } else if (Object.hasOwn(allowed, k)) {
        if (allowed[k].includes(raw)) o[k] = raw
      } else if (Object.hasOwn(limits, k) && raw.trim() !== '' && Number.isFinite(+raw)) {
        o[k] = clamp(+raw, ...limits[k])
      }
    }
  }
  for (const side of ['L', 'R']) {
    const key = 'curl' + side
    if (s.actor[key] != null) s.actor.hands[side] = 'fist'
  }
  if (!s.actor.clip) {
    s.playing = false
    s.progress = 0
    s.queued = Object.hasOwn(sequences, s.actor.pose) ? s.actor.pose : 'Speech'
  } else {
    s.queued = s.actor.clip
    const clip = sequences[s.actor.clip]
    s.actor.pose = clip.pose
    if (isLesson(s.actor.clip) && !Object.values(camera).some((key) => params.has(key)))
      Object.assign(s.camera, { focus: clip.focus, yaw: clip.yaw, pitch: clip.pitch })
  }
  return s
}
