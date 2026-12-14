// Articulatory gestures, not grapheme -> pose lookups. A symbol selects a
// lingual target and an independent sustained lip posture. Timed targets are
// shared by the Blender baker, the canvas renderer and the section viewer.
import { positions } from './targets.js'
import { articulation } from './tongue.js'

export const channels = ['Jaw','Seal','Funnel','Spread','Smile','LowerLip','Tongue',
  'Dorsum','Blade','Apex','Advance','Elevation','Arch','Extend']
const book = Object.create(null)
function register(symbols, name, round, spread, hint, kind = 'oral') {
  for (const symbol of symbols.split(' ')) {
    if (book[symbol]) throw Error('重複的音段 ' + symbol)
    book[symbol] = { name, round, spread, hint, kind }
  }
}
register('|', 'rest', 0, 0, '嘴唇和舌頭放鬆', 'pause')
register('a ɑ', 'bodyA', .045, .06, '下顎放低，舌身靠後', 'vowel')
register('æ', 'bodyAe', .012, .38, '張口，舌身靠前', 'vowel')
register('ɛ e', 'bodyE', .01, .604, '舌面向前，嘴角展開', 'vowel')
register('i', 'I', 0, .81, '舌面前部隆起，嘴角展開', 'vowel')
register('ɪ', 'ishort', 0, .52, '舌面靠前，雙唇略展', 'vowel')
register('ɨ', 'Yb', 0, .39, '舌身略往後移，嘴角放鬆', 'vowel')
register('ɯ', 'Yb', .025, .20, '舌身偏後，嘴唇不收圓', 'vowel')
register('ə', 'neutral', .045, .085, '舌身回到中間，開口收小', 'vowel')
register('ɐ', 'smallA', .055, .093, '下顎微降，雙唇放鬆', 'vowel')
register('o ɔ', 'bodyO', .856, 0, '張嘴收圓，舌身靠後', 'vowel')
register('ø œ', 'bodyOe', .76, .025, '雙唇收圓，舌面往前', 'vowel')
register('ʊ', 'U', .859, .008, '舌背後部抬起，雙唇收圓', 'vowel')
register('ʉ ʏ y', 'Y', .892, .016, '雙唇收圓，舌面往前抬高', 'vowel')
register('u', 'U', .978, 0, '雙唇向前收攏，舌背抬高', 'vowel')
register('w', 'U', .94, 0, '短暫收圓嘴唇，滑向下一個音')
register('m b p', 'darkM', 0, 0, '上下唇貼合，舌身放鬆', 'seal')
register('mʲ bʲ pʲ', 'softM', 0, .06, '雙唇貼合，舌面前部抬起', 'seal')
register('f v', 'darkV', .01, .17, '下唇內收，靠近上門牙', 'labial')
register('fʲ vʲ', 'softV', 0, .28, '下唇內收，舌面向前抬起', 'labial')
register('ɫ', 'L', .025, .086, '舌尖抬向上齒齦，舌背後部抬高')
register('l lʲ', 'Lp', .012, .27, '舌尖上抬，舌面前部同時隆起')
register('n', 'N', .014, .11, '舌尖靠近上門牙後方')
register('nʲ', 'NP', .012, .29, '舌尖上抬，舌面向硬顎靠近')
register('d t', 'D', .023, .14, '舌尖和舌葉靠近上門牙')
register('dʲ tʲ', 'DP', .012, .32, '接觸位置稍向後移，放開時有短暫摩擦', 'softStop')
register('r', 'R', .02, .11, '舌尖在上齒齦附近短促起落', 'trill')
register('ɾ rʲ ɾʲ', 'RP', .017, .3, '舌面靠前，舌尖快速掠過齒齦', 'tap')
register('s z', 'S', .009, .56, '上下牙靠近，舌面留出窄縫')
register('sʲ zʲ', 'SP', .008, .64, '舌面前部向硬顎靠近，雙唇略展')
register('ʂ ʐ', 'Sh', .27, .056, '舌尖略抬，舌背後部升高')
register('ʃ ʒ', 'Sh', .23, .066, '舌尖抬向齒齦後方，雙唇稍圓')
register('ɕ ɕː ʑ ʑː', 'ShP', .135, .24, '舌面前部隆起，保留摩擦的窄縫')
register('tɕ tʃ dʒ', 'DP', .14, .20, '先阻斷氣流，再放出摩擦音', 'affricate')
register('ts', 'D', .015, .35, '先合攏，再從齒縫放開', 'affricate')
register('j', 'J', .01, .51, '舌面貼近硬顎，快速滑向元音')
register('k ɡ g', 'K', .025, .14, '舌背向軟顎抬起')
register('kʲ ɡʲ gʲ', 'KP', .017, .31, '舌背抬起，收窄的位置略向前移')
register('ŋ', 'Ng', .01, .1, '舌背後部上抬，舌尖放低')
register('q', 'Q', .04, .063, '舌根向後上方收，舌尖放低')
register('ʁ ɣ χ', 'Gh', .038, .073, '舌根靠後，保留摩擦的窄縫')
register('x h', 'X', .03, .098, '舌背靠近軟顎，保留窄縫')
register('xʲ', 'G', .01, .28, '舌背向前抬起，保留窄縫')
// Mandarin. Use independent tongue and lip targets. Aspiration belongs
// to the release interval, with no additional opening of the jaw.
register('pʰ', 'darkM', 0, 0, '雙唇閉合後送氣，接著進入韻母', 'seal')
register('tʰ', 'D', .023, .14, '舌尖輕抵上齒齦，放開時送氣')
register('kʰ', 'K', .025, .14, '舌背靠近軟顎，放開時送氣')
register('tɕʰ', 'DP', .14, .20, '舌面前部靠近硬顎，放開時送氣', 'affricate')
register('tsʰ', 'D', .015, .35, '舌尖靠前，放開時送氣', 'affricate')
register('tʂ tʂʰ', 'D', .21, .08, '舌尖往齒齦後方抬起，再放出摩擦音', 'affricate')
register('ɤ', 'neutral', .014, .12, '舌身略往後，嘴唇放鬆', 'vowel')
register('ɥ', 'Y', .70, .025, '舌面靠前，圓唇後快速滑向下一個音')
register('ɻ̩', 'Sh', .155, .09, '保留舌尖稍後的位置，放鬆雙唇', 'vowel')
register('ɹ̩', 'S', .026, .26, '舌尖保持靠前，輕輕展唇', 'vowel')
export const symbols = Object.keys(book)
const clamp = n => Math.min(1, Math.max(0, n))
const ease = x => (x=clamp(x), x*x*(3-2*x))
const mix = (a,b,t) => a + (b-a)*t

function pose(row) {
  const [Jaw,Dorsum,Blade,Apex,Advance,Elevation,Arch,Extend] = positions[row.name]
  return {
    Jaw, Seal:row.kind==='seal' ? 1 : 0,
    Funnel:row.round, Spread:row.spread, Smile:row.kind==='vowel' ? .03+.076*row.spread : 0,
    LowerLip: row.kind==='labial' ? .79 : 0, Tongue:0,
    Dorsum,Blade,Apex,Advance,Elevation,Arch,Extend
  }
}
export const target = symbol => {
  const row = book[symbol]
  if (!row) throw RangeError('未支援的音段 ' + symbol)
  return pose(row)
}
const neutral = target('|')
const lip = new Set(['Funnel','Spread','Smile'])
const pause = { ...book['|'], target:neutral, from:0,to:0,start:0,end:0,center:0,lead:0,index:-1,symbol:'|' }

// Stop closures precede the release in the audio. Lip rounding can start
// during the preceding consonant. In contrast, the jaw and tongue must
// travel together so a moving incisor never cuts through a raised tongue.
export function compile(events, duration) {
  if (!Array.isArray(events) || !events.length || !Number.isFinite(duration) || duration<=0)
    throw Error('缺少口型時間軸')
  let cursor=0
  const sections=[]
  for (let index=0;index<events.length;index++) {
    const [glyph,symbol,start,end]=events[index]
    const row=book[symbol]
    if (!row || typeof glyph!=='string' || !Number.isFinite(start) || !Number.isFinite(end) ||
        start<cursor-1e-6 || end<=start || end>duration+1e-6)
      throw Error('第 '+(index+1)+' 個音段或時間無效')
    if(start-cursor>.165 && index)sections.push({...pause,start:cursor,end:start,
      center:(cursor+start)/2,from:cursor+.075,to:start-.075})
    const len=end-start
    const closed=row.kind==='seal' || row.kind==='softStop' || row.kind==='affricate' ||
      ['D','Q','K','KP'].includes(row.name)
    const mid=row.kind==='tap'?.34:closed?.265:row.kind==='vowel'?.40:.435
    const center=start+mid*len
    const hold=Math.min(len*(row.kind==='vowel'?.14:closed?.225:row.kind==='tap'?.035:.128),.065)
    const lead=Math.min(.041,len*.22)
    sections.push({...row,glyph,symbol,index,start,end,center,from:center-hold,to:center+hold,
      target:pose(row),lead})
    cursor=end
  }
  // Optional affricated release reuses the matching sustained fricative.
  const keys=[]
  for(let i=0;i<sections.length;i++){
    const s=sections[i]
    const n=sections[i+1]
    if(s.kind!=='vowel' && s.kind!=='pause' && s.kind!=='seal' && s.kind!=='labial'){
      const v=n?.kind==='vowel'?n:sections[i-1]?.kind==='vowel'?sections[i-1]:null
      if(v){
        const factor=v===n ? .34 : .17
        s.target.Funnel=mix(s.round,v.round,factor)
        s.target.Spread=mix(s.spread,v.spread,factor)
      }
    }
    keys.push(s)
    if(s.kind==='softStop' || s.kind==='affricate'){
      const release=target(s.kind==='softStop'?'sʲ':s.symbol.startsWith('ts')?'s':
        s.symbol.startsWith('tʂ')?'ʂ':'ɕ')
      const t=mix(s.start,s.end,.754)
      keys.push({...s,from:t,to:t,center:t,target:release,lead:0})
    }
  }
  const first=keys[0],final=keys[keys.length-1]
  const enter=Math.max(0,first.from-.147)
  const exit=Math.min(duration,final.to+.171)
  keys.unshift({...pause,from:enter,to:enter,center:enter})
  keys.push({...pause,from:exit,to:exit,center:exit})
  const times = l => keys.map((key,i)=>{
    // Never pre-empt the previous articulation's hold if sounds are short.
    const limit=i ? (key.from-keys[i-1].to)*.52 : 0
    const shift=l?Math.max(0,Math.min(limit,key.lead)):0
    return [key.from-shift,key.to-shift]
  })
  const oralTimes=times(false), lipTimes=times(true)
  function interval(t, spans){
    let lo=0,hi=spans.length-1
    while (hi-lo>1) {
      const mid=(hi+lo)>>1
      if(spans[mid][0]<=t)lo=mid
      else hi=mid
    }
    const a=spans[lo][1],b=spans[hi][0]
    return [keys[lo],keys[hi],b>a?ease((t-a)/(b-a)):Number(t>=b)]
  }
  const sounds=sections.filter(s=>s.index>=0)
  function sample(t) {
    const time=Math.max(0,Math.min(t,duration))
    const [a,b,g]=interval(time,oralTimes)
    const [u,w,h]=interval(time,lipTimes)
    const q={}
    for (const k of channels) q[k]=lip.has(k)
      ?mix(u.target[k],w.target[k],h)
      :mix(a.target[k],b.target[k],g)
    // Exchange tongue-tip contact for a shallow release without shaking
    // the entire lower face. This is a visual approximation of a trill.
    for(const s of [a,b]) if(s.kind==='trill' || s.kind==='tap'){
      const f=clamp((time-s.start)/(s.end-s.start))
      const contact=s.kind==='tap'?1:Math.min(3,Math.max(1,Math.round((s.end-s.start)*17)))
      const wobble=Math.sin(Math.PI*contact*(f-(s.kind==='tap'?.34:.435)))**2
      const envelope=(s===a?1-g:g)
      q.Apex-=4.5*wobble*envelope*Math.sin(Math.PI*f)**2
    }
    return q
  }
  // A short symmetric filter keeps momentum through neighbouring targets.
  // Do not average away a labial release or the complete closure of a stop.
  function at(t) {
    if(t<=0 || t>=duration) return {...neutral}
    const q=sample(t), before=sample(t-.019), after=sample(t+.019)
    for(const k of channels) {
      if(k==='Seal'||k==='LowerLip')continue
      const amount=lip.has(k)?.59:.32
      q[k]=mix(q[k],(before[k]+after[k])*.5,amount)
    }
    if(q.Seal>0){
      const pressure=ease(q.Seal)
      q.Funnel*=1-pressure
      q.Spread*=1-pressure
      q.Smile*=1-pressure
    }
    // In the mandible frame the incisor edge is 11.1 mm above the tongue
    // joint. Advance the apex only as it rises past the edge, and draw it
    // back before descent. A linear L -> rest path clips the lower teeth.
    if (q.Extend > 0) {
      const {jaw,bones} = articulation(q)
      const tip = bones[2]
      const y = tip.y - 91.33 * tip.c - 1.2 * tip.s - jaw.y
      const z = tip.z - 91.33 * tip.s + 1.2 * tip.c - jaw.z
      const lift = z * jaw.c - y * jaw.s
      q.Extend *= .34 + .66 * ease((lift - 6) / 10)
    }
    return q
  }
  return {at,duration,sounds,active(t){return sounds.findIndex(s=>s.start<=t && s.end>t)}}
}
