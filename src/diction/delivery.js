import { compile, channels } from './score.js'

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
// Reduce connected speech most at the open end of the jaw range, and
// keep rounded vowels forward without a large vertical "O". The tongue
// travels on the mandible. Compensate some of the change in hinge height
// in millimetres so an upper contact is not driven through the arch.
export function conversational(q) {
  const round=ramp((q.Funnel-.12)/.68)
  const wide=ramp((q.Jaw-.16)/.36)
  const lift=q.Jaw*(.075+.173*wide+.245*round)
  q.Jaw-=lift
  q.Spread*=.953
  // A teaching pucker pulls the corners in as well as rolling the lip.
  // Compress only the sustained rounding gesture. A monotone response
  // keeps the rounding of /u/ stronger than /o/ without locking the lips
  // at the same value or closing the jaw to compensate.
  q.Funnel=q.Funnel/(1+3.48*q.Funnel)
  q.Elevation-=5.9*lift*(1-q.Seal)
  q.Advance-=.95*lift*(1-q.Seal)
  return q
}

export function delivery(word, flowing=word.response!=='isolated') {
  const {events,duration}=word, score=compile(events,duration)
  if(!flowing)return score
  const count=Math.ceil(duration*fps)
  const raw=Array.from({length:count+1},(_,i)=>score.at(i/fps))
  const contacts=[]
  for(const s of score.sounds){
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
    return conversational(q)
  })
  return { ...score,at(time){
    const at=Math.max(0,Math.min(count,time*fps)),lo=Math.floor(at),frac=at-lo
    if(frac<1e-8)return frames[lo]
    const a=frames[lo],b=frames[lo+1],out={}
    for(const k of channels)out[k]=a[k]*(1-frac)+b[k]*frac
    return out
  }}
}
