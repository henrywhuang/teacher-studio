import { compile, channels } from './score.js'
import { putonghua } from './mandarin_motion.js'

// At natural speaking speed a cue can last less than two animation frames.
// Low-pass the articulators separately. The complete closure of a labial
// is a contact constraint, independent of how short its acoustic event was.
const fps = 120
const ramp = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x)
const sigmas = { Jaw: .027, Funnel: .031, Spread: .029, Smile: .04, LowerLip: .016 }
function bell(window) {
  const radius = Math.ceil(window * 3 * fps)
  const k = Array.from({length:2*radius+1}, (_,j)=>Math.exp(-.5*((j-radius)/(window*fps))**2))
  const sum = k.reduce((a,b)=>a+b)
  return k.map(a=>a/sum)
}
const filters = Object.fromEntries(channels.map(k=>[k,bell(sigmas[k] || .018)]))
function mean(rows,i,k) {
  const range=filters[k],mid=(range.length-1)/2
  let v=0
  for(let j=0;j<range.length;j++){
    const a=rows[i+j-mid]
    if(a)v+=range[j]*a[k]
  }
  return v
}
// Keep both lip width and the central opening close to a conversational
// gesture. Work from uncompressed controls, so a full teaching stop or
// lip-to-tooth contact can always interrupt a neighbouring vowel.
export function conversational(q,hold=0) {
  const f=q.Funnel
  const support=ramp((f-.11)/.33)*(1-q.Seal)*(1-ramp(q.LowerLip/.18))
  const sustained=hold*support
  const round=ramp((f-.12)/.68)
  const wide=ramp((q.Jaw-.16)/.36)
  const lift=q.Jaw*(.075+.173*wide+.245*round)
  // Keep the smaller opening of high vowels. Ease the first part of
  // contact, then attenuate excess jaw excursion on an active round.
  const travel=Math.max(0,q.Jaw-lift-.085)
  const settle=(.775-.26*sustained)*travel*travel/(travel+.008)*support
  q.Jaw-=lift+settle
  q.Spread*=.953
  q.Funnel=f/(1+4.2*f)+.032*sustained
  q.Smile-=.155*support+.155*sustained
  // The tongue rides the mandible. Counter its vertical displacement
  // in mm and the three joint angles in degrees as the incisors rise.
  const delta=lift*(1-q.Seal)+settle
  q.Elevation-=5.9*delta
  q.Advance-=.95*delta
  q.Dorsum-=2.9*settle
  q.Blade+=1.5*settle
  q.Apex+=.92*settle
  return q
}

export function delivery(word, flowing=word.response!=='isolated') {
  const {events,duration}=word, score=compile(events,duration)
  const chinese=word.lang==='zh'
  if(!flowing&&!chinese)return score
  const count=Math.ceil(duration*fps)
  const raw=Array.from({length:count+1},(_,i)=>score.at(i/fps))
  const motion=chinese?putonghua(word,score,raw,!flowing):null
  const contacts=[]
  // Long, sustained vowels can reach a stronger target than those in a
  // short syllable. Envelope and smooth release follow recorded duration,
  // independent of word, speaker, camera or the player's playback rate.
  const holds=new Float32Array(count+1)
  if(!motion)for(const s of score.sounds){
    if(s.kind==='vowel' && s.round>.6){
      const d=s.end-s.start
      const level=ramp((d-.14)/.10)
      if(level>0){
        const edge=Math.min(.09,.44*d)
        for(let i=Math.ceil(s.start*fps);i<=Math.floor(s.end*fps);i++){
          const u=Math.min(i/fps-s.start,s.end-i/fps)
          holds[i]=level*ramp(u/edge)
        }
      }
    }
    if(s.kind!=='seal')continue
    const d=s.end-s.start
    const mid=s.start+d*(s.symbol==='m' ? .42 : .28)
    const hold=Math.max(.009,Math.min(.027,d*.24))
    const previous=contacts.at(-1)
    if(previous && s.index>0 && score.sounds[s.index-1].kind==='seal'
       && s.start-score.sounds[s.index-1].end<.04) previous[1]=mid+hold
    else contacts.push([mid-hold,mid+hold])
  }
  const frames=raw.map((_,i)=>{
    const q={}
    const time=i/fps
    for(const k of channels)q[k]=mean(raw,i,k)
    if(motion)return motion(q,i)
    let closure=0
    for(const [a,b] of contacts) {
      closure=Math.max(closure,ramp((time-a+.055)/.055)*ramp((b+.054-time)/.054))
    }
    q.Seal=closure
    q.Funnel*=1-closure
    q.Spread*=1-closure
    q.Smile*=1-closure
    q.LowerLip*=1-closure
    q.Jaw*=1-.73*closure
    // The tongue withdraws while the lips and lower teeth are closing.
    q.Extend*=1-.78*closure
    q.Elevation-=Math.max(0,q.Elevation)*.25*closure
    return conversational(q,holds[i])
  })
  return { ...score,at(time){
    const at=Math.max(0,Math.min(count,time*fps)),lo=Math.floor(at),frac=at-lo
    if(frac<1e-8)return frames[lo]
    const a=frames[lo],b=frames[lo+1],out={}
    for(const k of channels)out[k]=a[k]*(1-frac)+b[k]*frac
    return out
  }}
}
