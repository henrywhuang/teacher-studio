import { icon } from '../icons.js'
import { banks, words } from './library.js'
import { palate } from './targets.js'
import { articulation } from './tongue.js'

const press = (v) => 'aria-pressed="' + Boolean(v) + '"'
const n = (v) => Math.round(v * 100) / 100
const path = (points, start, end) => {
  let d = ''
  for (let i = start * 2; i < 2 * end; i += 2)
    d += (i === start * 2 ? 'M' : 'L') + n(points[i]) + ' ' + n(points[i + 1])
  return d
}
const vault = 'M' + palate.map(([d, z]) => d + ' ' + z).join('L')
const profile = `
<svg viewBox="33 -32 94 54" xmlns="http://www.w3.org/2000/svg" class="speech-profile" role="img" aria-label="口腔側視示意，上顎固定，舌頭和下顎隨口型移動">
 <defs>
  <linearGradient id="muscle-colour" x1=".25" y1="0" x2=".65" y2=".9">
    <stop stop-color="#b65e55"/><stop offset=".62" stop-color="#dc746b"/><stop offset="1" stop-color="#f19180"/>
  </linearGradient>
  <linearGradient id="enamel" x1="0" y1="0" x2="1" y2="0">
    <stop stop-color="#ede3d1"/><stop offset="1" stop-color="#fffdf6"/>
  </linearGradient>
  <linearGradient id="lip-colour" x1="0" y1=".6" x2=".93" y2=".55">
    <stop stop-color="#e9af91"/><stop offset=".5" stop-color="#d7786a"/><stop offset="1" stop-color="#e37a6c"/>
  </linearGradient>
  <linearGradient id="canal" x1="0" y1="0" x2="1" y2=".25">
    <stop stop-color="#553036"/><stop offset="1" stop-color="#94524d"/>
  </linearGradient>
 </defs>
 <g transform="scale(1,-1)" stroke-linejoin="round" stroke-linecap="round" stroke-width=".5">
  <path d="M39 24Q36 17 36 4L36 -22H71Q100 -22 104 -4V22Q79 34 39 24Z" fill="#ecbd9e"/>
  <path data-oral-space fill="url(#canal)"/>
  <path d="${vault} L102 20 L108 29 Q76 33 46 28Q41 27 39.6 25Z" fill="#f5ceb0"/>
  <path d="${vault}" stroke="#ab6554" stroke-width=".8" fill="none"/>
  <path data-upper-face fill="#efc4a7"/>
  <path data-lower-face fill="#edbb9c"/>
  <path d="M94.5 22Q98 25 102.5 23L102 19L96.4 19Z" fill="#dc917a"/>
  <path d="M96.5 20.1Q96.4 17.4 98.8 12.4L101.3 12.4Q103 17 101.9 20.9Q99.9 22 96.5 20.1Z" fill="url(#enamel)" stroke="#be9a80"/>
  <g data-mandible>
   <path d="M92 -1Q94 8 97 6L100 5L100 -3Z" fill="#d88a75"/>
   <path d="M94.4 4.7Q94.4 8.4 96.5 11.1L98.3 11Q99.8 8 99.2 4.3Q97 2.4 94.4 4.7Z" fill="url(#enamel)" stroke="#be9a80"/>
  </g>
  <path data-tongue fill="url(#muscle-colour)" stroke="#9e4c47"/>
  <path data-dorsum fill="none" stroke="#ffc2aa" stroke-width=".85"/>
  <path data-upper-lip fill="url(#lip-colour)"/>
  <path data-lower-lip fill="url(#lip-colour)"/>
  <circle data-apex r="1.42" fill="#166153" stroke="#fbf7ec" stroke-width=".62"/>
  <circle data-blade r="1.32" fill="#71393a" stroke="#fbf7ec" stroke-width=".62"/>
 </g>
</svg>`

function renderProfile(svg, stage, controls) {
  const points = stage?.tongueSection
  const lips = stage?.lipSection
  if (!points || !lips || !svg) return
  const { jaw: j } = articulation(controls)
  const set = (id, name, value) => svg.querySelector('[data-' + id + ']').setAttribute(name, value)
  set('mandible', 'transform', 'matrix(' + [j.c, -j.s, j.s, j.c, -j.y, j.z].join(' ') + ')')
  const lower = (x, y) => [n(j.c * x + j.s * y - j.y), n(-j.s * x + j.c * y + j.z)]
  const a = lower(97, 4),
    b = lower(90, -3),
    c = lower(59, -10),
    k = lower(102, -6)
  const u = [n(lips[28]), n(lips[29])],
    l = [n(lips[30]), n(lips[31])]
  const throat = `M39 20 Q40 24 45 23 L${vault.slice(1)} L99 20 Q103 ${u[1] + 0.7} ${u} L${l} Q${l[0] - 5} ${l[1] - 0.5} ${a} Q${b} ${c} L45 -24 H39 Q36 -9 39 20Z`
  set('oral-space', 'd', throat)
  // Only the cutaway between measured lip and gum contours is illustrative.
  // Both lip margins and every highlighted tongue point come from the live mesh.
  set(
    'upper-face',
    'd',
    `M95 21L99 30Q107 31 ${n(lips[0])} ${n(lips[1])}${path(lips, 1, 15).replace('M', 'L')} Q${u[0] - 6} ${u[1]} 101 21Z`,
  )
  set(
    'lower-face',
    'd',
    path(lips, 15, 29) +
      ` Q${k[0] + 8} ${k[1] - 4} ${k[0] - 2} ${k[1] - 6} Q${b[0]} ${b[1] - 14} ${c} Q${b} ${a} Q${l[0] - 6} ${l[1]} ${l}Z`,
  )
  const tongue = path(points, 0, 55)
  set(
    'tongue',
    'd',
    tongue +
      ` Q${n(points[110])} ${n(points[111] - 1)} 54 -13 L49 -23H43 Q43 ${n(points[1] - 2)} ${n(points[0])} ${n(points[1])}Z`,
  )
  set('dorsum', 'd', path(points, 3, 31))
  set('apex', 'cx', n(points[58]))
  set('apex', 'cy', n(points[59] - 1.6))
  set('blade', 'cx', n(points[34]))
  set('blade', 'cy', n(points[35] - 1.6))
  set(
    'upper-lip',
    'd',
    path(lips, 5, 15) +
      ` Q${u[0] - 4} ${u[1] + 0.45} ${n(lips[10] - 6)} ${n(lips[11] - 2)} Q${n(lips[10] - 2)} ${n(lips[11] + 1)} ${n(lips[10])} ${n(lips[11])}Z`,
  )
  set(
    'lower-lip',
    'd',
    path(lips, 15, 26) +
      ` Q${n(lips[50] - 5)} ${n(lips[51])} ${l[0] - 5} ${l[1] - 3} Q${l[0] - 2} ${l[1] - 0.1} ${l}Z`,
  )
}
function wordButton(id, deck) {
  const w = words[id]
  const meaning =
    { Explain: '雙手講解', Encourage: '握拳鼓勵', Wave: '揮手', Point: '指向重點' }[w.clip] ?? w.meaning
  const title = w.short || (w.clip === 'Explain' ? '1 · 2 · 3 · 4' : w.word)
  return `<button data-word="${id}" ${press(id === deck.id)}><span lang="${w.short ? 'zh-Hant' : w.lang}">${title}</span><small>${meaning}</small></button>`
}
function transcript(word) {
  if (word.lang === 'zh') {
    const syllables = word.phrases.map(([text, , , pinyin], i) =>
      `<button data-part="${i}"${text.length > 1 ? ' data-punct' : ''} aria-label="${text} ${pinyin}"><span lang="zh-Latn">${pinyin}</span>${text}</button>`)
    return `<div class="speech-script mandarin" lang="zh-Hans" role="group" aria-label="點字定位">${syllables.join('')}</div>`
  }
  const buttons = word.phrases.map(([text], i) => `<button data-part="${i}">${text}</button>`).join(' ')
  return `<div class="speech-script" lang="kk" role="group" aria-label="點詞定位">${buttons}</div>
    <p class="speech-translation">${word.meaning}</p>`
}

export function dictionPanel(state, ui) {
  const deck = ui.deck
  const {
    word,
    score: { sounds },
  } = deck
  const lang = word.lang
  const lesson = deck.bank === 'course' || deck.bank === 'zh'
  const collection = banks[deck.bank]
  const [heading, hint, choices] = deck.group
  const choicesList = collection
    .map(
      ([title, , ids], index) => `
   <button data-pair="${ids[0]}" ${press(choices === ids)}>
    <span class="speech-index">${String(index + 1).padStart(2, '0')}</span>
    <span class="speech-topic">${title}<small lang="${lesson ? 'zh-Hant' : lang}">${ids.map((k) => words[k].short || words[k].word).join('　·　')}</small></span>
    ${choices === ids ? icon('check', 16) : icon('smallRight', 15)}
   </button>`,
    )
    .join('')
  return `<div class="speech-panel${lesson ? ' with-course' : ''}">
    <div class="speech-language" role="group" aria-label="發音語言">
     <button data-language="kk" ${press(lang === 'kk')} aria-label="哈薩克語 Қазақша"><span lang="kk">Қазақша</span><small>哈薩克語</small></button>
     <button data-language="zh" ${press(lang === 'zh')} aria-label="中文 普通話"><span lang="zh-Hant">中文</span><small>普通話</small></button>
     <button data-language="ru" ${press(lang === 'ru')} aria-label="俄語 Русский"><span lang="ru">Русский</span><small>俄語</small></button>
    </div>
    ${lang === 'kk' ? `<div class="speech-banks" role="group" aria-label="選擇音源"><button data-bank="course" ${press(lesson)}>${icon('pronounce', 15)}課堂女聲</button><button data-bank="kk" ${press(!lesson)}>詞句練習</button></div>` : ''}
    <div class="speech-title"><h2>${heading}</h2>${lang === 'zh' ? `<a class="speech-film" data-film-line href="./mandarin/#${deck.id}" title="看這一句的課堂演出">${icon('film',14)}課堂影片</a>` : ''}${lesson ? '' : `<button class="sub" data-classroom="1">${word.clip ? '看例詞' : '課堂動作'}</button>`}<button class="sub" data-list="true">${lesson ? '全部例句' : '全部練習'} ${icon('collapse', 13)}</button></div>
    <div class="speech-words" role="group" aria-label="例詞">${choices.map((id) => wordButton(id, deck)).join('')}</div>
    <div class="speech-anatomy">
      <div class="speech-diagram">${profile}</div>
      <div class="speech-note"><span data-phone-label></span><span data-phone-hint></span></div>
    </div>
    ${lesson ? transcript(word) : word.clip ? `<div class="spoken-text" lang="${lang}">${word.word}<small lang="zh-Hant">${word.meaning}</small></div>` : ''}
    <div class="speech-cues" aria-label="點按音段，定格口型" role="group">
      ${sounds
        .map((s, i) =>
          s.kind === 'pause'
            ? lesson
              ? ''
              : '<span>·</span>'
            : `<button data-sound="${i}" ${press(i === deck.active)} title="${s.hint}" aria-label="${s.glyph} ${s.symbol}，${s.hint}"><span lang="${lang}">${lang === 'zh' ? s.symbol : s.glyph.startsWith('·') || (s.symbol === 'j' && s.glyph === 'е') ? '[' + s.symbol + ']' : s.glyph}</span></button>`,
        )
        .join('')}
    </div>
    <div class="speech-actions">
      <button class="primary" data-voice-play="1"></button>
      <button data-half="1" ${press(deck.speed === 0.5)}>慢速 ½</button>
      <button data-mute="1"></button>
    </div>
    <div class="speech-style" role="group" aria-label="嘴型幅度">
      <button data-articulation="flow" ${press(deck.flowing)}>自然說話</button>
      <button data-articulation="clear" ${press(!deck.flowing)}>清晰示範</button>
    </div>
    <div class="speech-views" role="group" aria-label="觀察發音的角度">
      <button data-speech-view="front">正面</button>
      <button data-speech-view="quarter">斜側</button>
      <button data-speech-view="profile">側面</button>
      <button data-speech-view="lips">唇部特寫</button>
      ${word.clip ? '<button data-speech-view="class">半身</button>' : ''}
    </div>
    <p class="speech-hint">${hint}</p>
    <div class="speech-detail"><i></i>舌尖　<i class="blade"></i>舌面　·　口腔側視示意　·　點按音段定格</div>
    <div class="speech-title speech-library" tabindex="-1"><h2>${lesson ? '全部例句' : '全部練習'}</h2><small>${collection.length} 組 · ${lesson ? 'Sulafat 女聲' : '合成語音'}</small></div>
    <div class="speech-list">${choicesList}</div>
    <p class="speech-credit">${lesson ? '課堂配音由 Gemini 3.8 Flash TTS 合成，使用 Sulafat 女聲。' + (lang === 'zh' ? '點字看口型。拼音下方列出該字的音段，連讀變調以錄音為準。' : '點選句中單詞可暫停查看。') : '示範音由 Silero 合成。'}口型與舌位依發音特徵設計，音段時間為估計值。</p>
  </div>`
}

export function attachReading(aside, deck) {
  const svg = aside.querySelector('.speech-profile')
  const name = aside.querySelector('[data-phone-label]'),
    hint = aside.querySelector('[data-phone-hint]')
  const buttons = [...aside.querySelectorAll('[data-sound]')]
  const segments = [...aside.querySelectorAll('[data-part]')]
  let visible = deck.word.phrases?.find(([, lo, hi]) => lo <= deck.word.focus && deck.word.focus <= hi)
  const play = aside.querySelector('[data-voice-play]'),
    mute = aside.querySelector('[data-mute]')
  const film = aside.querySelector('[data-film-line]')
  // The two edits have different pauses. Share time within the spoken line,
  // never an absolute timestamp from the combined movie.
  let cue = ''
  function bookmark() {
    if (!film) return
    const hash = new URLSearchParams({ say: deck.id, soundAt: String(+deck.time.toFixed(5)) })
    if (deck.speed === 0.5) hash.set('tempo', '0.5')
    const href = './mandarin/#' + hash
    if (cue !== href) film.setAttribute('href', (cue = href))
  }
  if (film) {
    film.addEventListener('click', bookmark)
    film.addEventListener('contextmenu', bookmark)
    film.addEventListener('pointerdown', bookmark)
  }
  const slow = aside.querySelector('[data-half]')
  const styles = [...aside.querySelectorAll('[data-articulation]')]
  let priorScore = null
  let previous,
    frame = -1,
    prior = null,
    last
  return function refresh(stage) {
    if (film && !deck.playing) bookmark()
    if (priorScore !== deck.score) {
      priorScore = deck.score
      frame = -1
      for (const b of styles) {
        b.setAttribute('aria-pressed', String((b.dataset.articulation === 'flow') === deck.flowing))
      }
    }
    const active = deck.active
    if (previous !== active) {
      previous = active
      const s = deck.current
      name.textContent = s && s.symbol !== '|' ? '[' + s.symbol + ']' : '—'
      hint.textContent = s?.hint ?? '嘴唇和舌頭放鬆'
      const part = deck.word.phrases?.findIndex(([, lo, hi]) => lo <= active && active <= hi)
      if (part >= 0) visible = deck.word.phrases[part]
      segments.forEach((b, i) => b.setAttribute('aria-pressed', String(part === i)))
      for (const b of buttons) {
        const index = +b.dataset.sound
        b.setAttribute('aria-pressed', String(active === index))
        if (visible) b.hidden = index < visible[1] || index > visible[2]
      }
    }
    const status = deck.playing + ' ' + deck.speed + ' ' + deck.muted
    if (last !== status) {
      last = status
      play.innerHTML = deck.playing ? icon('pause', 14) + '暫停' : icon('play', 14) + '播放示範'
      slow.setAttribute('aria-pressed', String(deck.speed === 0.5))
      mute.innerHTML = icon(deck.muted ? 'volumeOff' : 'pronounce', 18)
      mute.setAttribute('aria-label', deck.muted ? '開啟聲音' : '靜音')
      mute.setAttribute('aria-pressed', String(deck.muted))
    }
    if (stage?.tongueSection && (deck.time !== frame || prior !== stage)) {
      renderProfile(svg, stage, deck.controls)
      frame = deck.time
      prior = stage
    }
  }
}
