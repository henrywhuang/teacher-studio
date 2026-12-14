// Keep practice pairs and course excerpts as separate collections. Both
// share the same actor, cue schema, controls, timebase and share links.
import { words as practice, groups as exercises } from './words.js'
import { classroom, readings } from './recordings.js'

// For the paused entry frame favour the gesture apex. A transient blink
// remains in playback but must not hide the eyes in the initial view.
const focus = { 'kk-dombra':16,'kk-folder':28,'kk-sample':7,'kk-transitions':12 }
const examples = Object.fromEntries(Object.entries(readings).map(([id,word]) =>
  [id,{ ...word, focus: focus[id] ?? word.focus }]))
export const words = { ...practice, ...examples }
export const groups = { kk: [...classroom, ...exercises.kk], ru: exercises.ru }
export const banks = { course: classroom, kk: exercises.kk, ru: exercises.ru }
export const bankFor = word => word.source === 'course' ? 'course' : word.lang
