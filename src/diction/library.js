// Keep practice pairs and course excerpts as separate collections. Both
// share the same actor, cue schema, controls, timebase and share links.
import { words as practice, groups as exercises } from './words.js'
import { classroom, readings } from './recordings.js'
import { chineseGroups, chinese } from './mandarin.js'

// Each new voice take carries its own labelled focus.
export const words = { ...practice, ...readings, ...chinese }
export const groups = { kk: [...classroom, ...exercises.kk], zh: chineseGroups, ru: exercises.ru }
export const banks = { course: classroom, kk: exercises.kk, zh: chineseGroups, ru: exercises.ru }
export const bankFor = word => word.source === 'course' ? 'course' : word.lang
