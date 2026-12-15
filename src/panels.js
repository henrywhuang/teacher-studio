import { icon } from './icons.js'
import { dictionPanel } from './diction/panel.js'
import { headLenses } from './lenses.js'
import { gestureIcon, garmentIcon, poseIcon } from './art.js'
import {
  poses,
  lessonClips,
  studioClips,
  rituals,
  gestures,
  tops,
  bottoms,
  suits,
  visemes,
  oral,
  corners,
  eyes,
  ranges,
  value,
} from './model.js'

export const tabs = { motion: '動作', clothes: '穿搭', face: '表情', diction: '發音', hands: '手勢', hair: '髮絲' }
export function tools(tab) {
  return Object.entries(tabs)
    .map(
      ([id, title]) =>
        `<button id="tab-${id}" data-tab="${id}" role="tab" aria-controls="panel" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}">${icon(id, 23)}<span>${title}</span></button>`,
    )
    .join('')
}
const buttons = (fields, fn) => Object.entries(fields).map(fn).join('')
function section(caption, controls, action = '', klass = '') {
  return `<div class="block ${klass}"><div class="block-head"><h2>${caption}</h2>${action}</div>${controls}</div>`
}
function selected(active) {
  return `aria-pressed="${active}"`
}
const tick = `<span class="tick">${icon('check', 12)}</span>`
function tile(action, key, art, label, is, tail = '') {
  return `<button data-${action}="${key}" ${selected(is)}>${art}<span class="label">${label}${tail}</span>${tick}</button>`
}
const subbutton = (key, label) => `<button class="sub" data-action="${key}">${label}</button>`
function variants(action, current, options, klass = '') {
  return `<div class="segmented ${klass}">${buttons(options, ([k, v]) => `<button data-${action}="${k}" ${selected(current === k)}>${v}</button>`)}</div>`
}
function toggle(caption, key, status, art = '') {
  return `<div class="switch-row"><button type="button" role="switch" aria-checked="${status}" data-switch="${key}">${art}<span>${caption}</span><i></i></button></div>`
}
function heroMotion(s) {
  const a = s.actor
  const slim =
    a.pose === 'Warrior'
      ? section(
          '戰士二式步幅',
          variants('step', a.shortStep ? 'short' : 'wide', { wide: '寬步', short: '縮步' }),
          '',
          'step-block',
        )
      : ''
  const clips = (entries) => buttons(entries, ([id, v]) => {
    const selected = a.clip === id
    return tile('clip', id, poseIcon(id), v.title, selected, `<small>${v.duration} s</small>`)
  })
  const lessons = clips(lessonClips)
  const play = subbutton('playAll', '全部連播 ' + icon('play', 11))
  const posesList = rituals
    .map((id) => tile('pose', id, poseIcon(id), poses[id], !a.clip && a.pose === id))
    .join('')
  const basics = variants(
    'pose',
    a.clip ? '' : a.pose,
    { Rest: '站姿', Portrait: '肖像', Front: '正面', Back: '背面' },
    'four',
  )
  return (
    (lessons ? section('常用教學動作', `<div class="choices lessons">${lessons}</div>
      <button data-action="voiceClass" class="spoken-lesson">${icon('pronounce',18)}<span>哈薩克語課堂女聲</span><small>8 段</small>${icon('smallRight',15)}</button>
      <button data-action="voiceMandarin" class="spoken-lesson">${icon('pronounce',18)}<span>中文課堂女聲</span><small>8 段</small>${icon('smallRight',15)}</button>`, play) : '') +
    section(
      lessons ? '發音與伸展' : '動作片段',
      `<div class="choices films">${clips(studioClips)}</div>`,
      lessons ? '' : play,
    ) +
    slim +
    section('瑜伽姿勢', `<div class="choices poses">${posesList}</div>`, subbutton('stand', '回到站姿')) +
    '<div class="basics" role="group" aria-label="基本姿勢">' +
    basics +
    '</div>'
  )
}
function wardrobe(s) {
  const a = s.actor,
    o = a.outfit
  const suit = buttons(suits, ([id, n]) => tile('suit', id, garmentIcon(id), n, o.suit === id))
  const top = buttons(tops, ([id, n]) => tile('top', id, garmentIcon(id), n, !o.suit && o.top === id))
  const pants = buttons(bottoms, ([id, n]) =>
    tile('pants', id, garmentIcon(id), n, !o.suit && o.pants === id),
  )
  return (
    section('上衣', `<div class="choices clothes">${top}</div>`, subbutton('dress', '還原穿搭')) +
    section('長褲', `<div class="choices clothes dual">${pants}</div>`) +
    section('全身套裝', `<div class="choices clothes dual">${suit}</div>`) +
    section(
      '穿搭細節',
      '<div class="blink-row">' +
        [
          ['bust', '上身'],
          ['body', '全身'],
          ['feet', '鞋履'],
        ]
          .map(
            ([k, n]) =>
              '<button data-focus="' + k + '" ' + selected(s.camera.focus === k) + '>' + n + '</button>',
          )
          .join('') +
        '</div>',
    ) +
    toggle('佩戴手錶', 'watch', o.watch, icon('watch')) +
    toggle('切換動作時保留穿搭', 'keepOutfit', s.keepOutfit, icon('wardrobe'))
  )
}
export function format(v, key) {
  if (key === 'Heading') return Math.round(v) + '°'
  if (key === 'Tempo') return Number(v.toFixed(2)) + '×'
  return Math.round(v * 100) + '%'
}
function slider(actor, key) {
  const [caption, min, max] = ranges[key],
    v = value(actor, key)
  const step = key === 'Heading' ? 1 : 0.01
  return `<label class="slider"><span>${caption}<output data-output="${key}">${format(v, key)}</output></span>
    <input aria-label="${caption}" style="--pct:${(100 * (v - min)) / (max - min)}%" data-param="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></label>`
}
function sliders(a, keys) {
  return keys.map((k) => slider(a, k)).join('')
}
function detail(title, content, key, opened) {
  return `<details data-box="${key}" ${opened.has(key) ? 'open' : ''}><summary>${title}${icon('collapse', 16)}</summary><div class="detail">${content}</div></details>`
}
function lensBar(s) {
  const items = headLenses(s.actor.pose).map(([label, yaw, pitch]) => {
    const active = s.camera.focus === 'head' && Math.abs(s.camera.yaw - yaw) < 0.05 && Math.abs(s.camera.pitch - pitch) < 0.05
    return `<button data-portrait-view="${yaw}" data-elevation="${pitch}" ${selected(active)}>${label}</button>`
  })
  return section('人物鏡位', '<div class="blink-row">' + items.join('') + '</div>')
}

function face(s, ui) {
  const a = s.actor,
    gx = value(a, 'GazeX'),
    gy = value(a, 'GazeY')
  const gaze = `<div class="gaze-wrap">
  <div id="gaze" class="gaze" role="group" tabindex="0" aria-label="拖曳圓點或用方向鍵改變視線，按 Enter 回正">
   <span class="axis h"></span><span class="axis v"></span>
   <span class="gaze-knob" style="left:${(1 + gx) * 50}%;top:${(1 - gy) * 50}%">${icon('target', 21)}</span>
  </div></div>`
  const vLabels = buttons(
    visemes,
    ([id, [label]]) => `<button data-viseme="${id}" ${selected(a.viseme === id)}>${label}</button>`,
  )
  const blink = `<div class="blink-row"><button data-blink="LR">眨眼</button><button data-blink="L">眨左眼</button><button data-blink="R">眨右眼</button></div>`
  return (
    lensBar(s) +
    section('口型', `<div class="visemes">${vLabels}</div>`, subbutton('clearMouth', '跟隨動作')) +
    section(
      '視線',
      gaze + blink,
      '<div class="eye-clear">' +
        subbutton('followEyes', '跟隨動作') +
        subbutton('clearEyes', '回正') +
        '</div>',
    ) +
    toggle('自動眨眼', 'autoBlink', a.autoBlink) +
    detail('眉眼細節', sliders(a, eyes), 'brows', ui.open) +
    detail('口型細節', sliders(a, [...oral, ...corners]), 'lip', ui.open) +
    `<p class="notice">左右以角色自身為準。</p>`
  )
}
function handPanel(s, ui) {
  const h = s.actor.hands
  const which = ui.hand
  const options = variants('hand-side', which, { LR: '雙手', L: '左手', R: '右手' })
  const amount = (side) => h[side] === 'fist' ? (s.actor['curl' + side] ?? 1) : h[side] === 'relax' ? 0 : null
  const separate = which === 'LR' && (h.L !== h.R || amount('L') !== amount('R'))
  const q = separate ? null : amount(which[0])
  const label = q == null ? (separate ? '左右分開' : '跟隨手勢') : Math.round(q * 100) + '%'
  const control = `<label class="slider grip"><span>握拳程度<output data-grip-label>${label}</output></span>
    <input aria-label="握拳程度" data-grip type="range" min="0" max="100" step="1"
      style="--pct:${Math.round((q ?? 0) * 100)}%" value="${Math.round((q ?? 0) * 100)}"></label>`
  const all = buttons(gestures, ([id, n]) => {
    const is = which === 'LR' ? h.L === id && h.R === id : h[which] === id
    return tile('gesture', id, gestureIcon(id), n, is)
  })
  return (
    section(
      '手勢',
      options + `<div class="choices hand-options">${all}</div>` + control,
      subbutton('relax', '還原雙手'),
    ) +
    section(
      '近看手勢',
      `<div class="blink-row">
 <button data-focus="hand.L" aria-label="近看左手" ${selected(s.camera.focus === 'hand.L')}>左手</button>
 <button data-focus="hand.R" aria-label="近看右手" ${selected(s.camera.focus === 'hand.R')}>右手</button>
 <button data-focus="body" ${selected(s.camera.focus === 'body')}>全身</button>
 </div><p class="notice">左右以角色自身為準。${s.actor.clip ? '選「原姿」讓手指跟隨片段。' : ''}</p>`,
    )
  )
}
function compass(a) {
  let ticks = ''
  for (let i = 0; i < 360; i += 10) {
    ticks += `<path d="M100 17 v${i % 90 === 0 ? 11 : i % 30 === 0 ? 7 : 4}" transform="rotate(${i} 100 100)" stroke-width="${i % 90 === 0 ? 2.1 : 1.2}"/>`
  }
  return `<div id="compass" tabindex="0" role="slider" aria-label="風向" aria-valuenow="${a.wind.Heading}" aria-valuemin="-180" aria-valuemax="180"><svg aria-hidden="true" viewBox="0 0 200 200" fill="none">
 <circle cx="100" cy="100" r="92" fill="#f3f3ed" stroke="#dcdfd6"/>
 <g stroke="#93a6a0" stroke-linecap="round">${ticks}</g>
 <g class="needle" style="transform:rotate(${a.wind.Heading}deg)">
 <circle cx="100" cy="100" r="65" fill="#e3ece7"/>
 <path fill="#285e54" d="M100 32l12 65 -12 6 -12-6Z"/><path fill="#94b7aa" d="M100 167l12-64 -12-6 -12 6Z"/>
 <circle cx="100" cy="100" r="9" fill="#f8f9f6" stroke="#285e54" stroke-width="3"/></g></svg></div>`
}
function windPanel(s, ui) {
  const a = s.actor
  const presets = { 0: '靜止', 0.18: '微風', 0.48: '和風', 0.85: '強風' }
  const key = Object.keys(presets).find((k) => Math.abs(+k - a.wind.Wind) < 0.001)
  const intro = variants('wind-level', key, presets)
  return (
    toggle('顯示頭髮', 'hair', a.outfit.hair, icon('hair')) +
    (a.outfit.hair
      ? section(
          '髮型視角',
          variants('view', String(s.camera.yaw), { 0: '正面', 90: '左側', 180: '背面', '-90': '右側' }),
        ) +
        section(
          '髮頂',
          variants('crown', a.wind.CrownLift.toFixed(2), {
            '-1.00': '服貼', '0.00': '原髮型', '1.00': '蓬鬆',
          }) + slider(a, 'CrownLift'),
        ) +
        section(
          '臉側髮束',
          variants('fringe', a.wind.FringeTaper.toFixed(2), {
            '0.00': '原髮束', '0.50': '柔和', '1.00': '細長',
          }) + slider(a, 'FringeTaper'),
        ) +
        section('風向', compass(a) + slider(a, 'Heading'), subbutton('resetWind', '還原')) +
        section('風力', intro + sliders(a, ['Wind', 'Tempo'])) +
        detail('馬尾與鬢髮', sliders(a, ['Fan', 'Drape', 'LockGuide']), 'locks', ui.open)
      : '')
  )
}
const draw = { motion: heroMotion, clothes: wardrobe, face, diction: dictionPanel, hands: handPanel, hair: windPanel }
export function panel(s, ui) {
  return draw[ui.tab](s, ui)
}
