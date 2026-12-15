// Speech in Putonghua. The actor's jaw, tongue and perioral fields are
// shared. These trajectories are for connected Mandarin, in its own clock.
// The four columns describe jaw, pursuit of a rounded aperture, lateral
// tension and corner lift. Units are controls of this particular rig.
const vowels = {
  a: [.404,.048,.048,-.23], ɑ: [.39,.083,.018,-.23],
  ɛ: [.298,.017,.197,-.169], e: [.234,.018,.226,-.178],
  ə: [.199,.065,.018,-.272], ɤ: [.253,.048,.028,-.234],
  i: [.164,.008,.486,-.038], ɪ: [.165,.021,.366,-.09],
  'ɻ̩': [.157,.132,.044,-.203], 'ɹ̩': [.147,.038,.252,-.152],
  u: [.226,.395,0,-.317], y: [.199,.333,.019,-.271],
  ʊ: [.204,.339,0,-.265], o: [.263,.322,0,-.277],
  ɔ: [.299,.303,0,-.271],
}
const medials = {
  w: [.17,.369,0,-.308], ɥ: [.176,.324,.013,-.267], j: [.151,.008,.347,-.114],
}
const empty = [0,0,0,0]
const fps = 120
const unit = x => Math.max(0,Math.min(1,x))
const smooth = x => (x=unit(x), x*x*(3-2*x))
const lerp = (a,b,t) => a+(b-a)*t
const dental = new Set(['n','t','tʰ','l','ts','tsʰ','s'])
const back = new Set(['k','kʰ','x','h','ɡ','g','ŋ'])
const retro = new Set(['tʂ','tʂʰ','ʂ','ʐ'])
const palatal = new Set(['tɕ','tɕʰ','ɕ'])
const quiet = (q,t) => q && t && t.start-q.end<.052 && q.kind!=='pause' && t.kind!=='pause'
const isVowel = s => s?.kind==='vowel'
const isGlide = s => s && Object.hasOwn(medials,s.symbol)

function room(word,sounds,clear) {
  // Only use measured stops if the sound label and both boundaries still
  // agree. Artist edits, new recordings and short test phrases are supported.
  const {energy,bursts}=word.rhythm||{}
  const envelope=Array.isArray(energy) && energy.length===Math.round(word.duration*50)+1 &&
      energy.every(n=>Number.isInteger(n)&&n>=0&&n<=100) ? energy : null
  const releases=new Map()
  const weak=new Set()
  for(const r of (Array.isArray(word.rhythm?.weak)?word.rhythm.weak:[])){
    if(!Array.isArray(r))continue
    const [i,j,g,a,b]=r
    if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<i||j>=sounds.length)continue
    if(sounds[i].glyph===g && sounds[i].start===a && sounds[j].end===b)
      for(let k=i;k<=j;k++)weak.add(k)
  }
  if(Array.isArray(bursts)) for (const mark of bursts) {
    if(!Array.isArray(mark))continue
    const [index,phone,a,b,attack]=mark,s=sounds[index]
    if(s?.symbol===phone&&Math.round(1000*s.start)===a&&Math.round(1000*s.end)===b&&
      Number.isInteger(attack)&&attack>=a&&attack<=b+12) releases.set(index,attack/1000)
  }
  const strength = time => {
    if(!envelope)return .70
    const pos=Math.max(0,Math.min(envelope.length-1,time*50)),a=Math.floor(pos)
    return .01*lerp(envelope[a],envelope[a+1]??envelope[a],pos-a)
  }
  const postures=sounds.map((s,i)=>{
    const p=sounds[i-1],k=s.symbol,d=s.end-s.start
    const cadential=quiet(p,s)&&isVowel(p)&&['ʊ','ɪ'].includes(k)
    // A coda glide follows its nucleus. It cannot act like a second
    // sustained vowel. ü has a forward tongue and less corner gathering.
    if(cadential)return k==='ʊ'?[.171,.290,.003,-.223]:[.153,.018,.324,-.129]
    if(isGlide(s))return medials[k]
    if(s.kind==='pause')return empty
    if(!isVowel(s))return null
    let [j,f,w,m]=vowels[k]??[Math.min(.375,s.target.Jaw),.36*s.round,.48*s.spread,-.14]
    const held=smooth((d-.068)/.14)
    const stress=strength(s.center)
    const full=.74+.167*stress+.118*held
    // A shorter, less stressed syllable has less jaw travel even when its
    // vowel is identical to the previous one. Do not infer strength from tone.
    j*=k==='a'||k==='ɑ'?full:lerp(.83,full,.63)+.085
    if(weak.has(i)){
      const relaxation=clear?.91:.775
      j*=relaxation
      w*=.82
      m*=.94
    }
    if(f>.23)f*=.94+.033*stress+.027*held
    if(clear){ j=Math.min(.441,1.10*j);f*=1.062;w*=1.06 }
    return [j,f,w,m]
  })
  const targets=sounds.map((s,i)=>{
    if(postures[i])return postures[i]
    const k=s.symbol,l=sounds[i-1],r=sounds[i+1]
    const lead=quiet(s,r)&&!!postures[i+1],carry=quiet(l,s)&&!!postures[i-1]
    const previous=carry?postures[i-1]:empty
    const next=lead?postures[i+1]:empty
    if(s.kind==='seal'){
      // Labial contact closes the aperture. It need not erase the rounding
      // of the preceding and following vowels (e.g. dōng bù lā).
      const rounding=next[1]>.23 ? .53*next[1]+.16*previous[1] : .23*previous[1]
      return [.072,rounding,0,-.184]
    }
    if(s.kind==='labial')return [.146,.024,.084,-.134]
    // The tip/velum can make the consonant while the lips prepare its
    // vowel. On a nasal coda the preceding lip posture decays gradually.
    const ending=carry&&(k==='ŋ'||(k==='n'&&(!lead||l.glyph===s.glyph)))
    if(ending)return [.145,.83*previous[1],.64*previous[2],.83*previous[3]]
    let [j,f,w,m]=retro.has(k)?[.119,.179,.013,-.213]
      :palatal.has(k)?[.108,.030,.255,-.083]
      :dental.has(k)?[.122,.03,.092,-.174]
      :back.has(k)?[.164,.056,.042,-.207]
      :[.153,.043,.104,-.134]
    if(k==='s'||k==='ts'||k==='tsʰ')j=.119
    if(k==='x'||k==='h')j=.205
    if(lead){
      const anticipation=next[1]>.20?.69:retro.has(k)?.24:.44
      const from=carry?.13:0
      f=lerp(lerp(f,previous[1],from),next[1],anticipation)
      w=lerp(w,next[2],.55)
      m=lerp(m,next[3],.58)
    }
    return [j,f,w,m]
  })
  const contacts=[]
  const anchors=[]
  let last=null
  for(const s of sounds){
    const {start,end,index}=s
    const d=end-start
    if(s.kind==='seal'){
      const nasal=s.symbol==='m'
      const release=releases.get(index)??(nasal?end-.005:s.symbol==='pʰ'?end-.54*d:end-.004)
      const onset=Math.max(0,start-(nasal?.016:.006))
      const full=Math.min(start+.18*d,start+.009)
      // With an aspirated stop, the transient precedes vowel voicing.
      // Keep the lips together until that burst, then separate for the breath.
      const until=Math.max(full+.006,release-(nasal?.017:s.symbol==='pʰ'?.001:.010))
      contacts.push([onset-(nasal?.048:.051),full,until,until+(nasal?.061:s.symbol==='pʰ'?.052:.059)])
    }
    if(!last||start-last>.095){
      if(last)anchors.push({start:last+Math.min(.104,(start-last)*.45),end:start-Math.min(.098,(start-last)*.45),v:empty})
      else anchors.push({start:0,end:Math.max(0,start-.109),v:empty})
    }
    const hold=s.kind==='pause'?.18:s.kind==='vowel'?.22:.235
    const mid=s.kind==='seal'?.42:s.kind==='vowel'?.425:.41
    // Let intensity within a long vowel influence its release.
    const bound=Math.min(d*hold,.052),at=start+d*mid
    anchors.push({start:at-bound,end:at+bound,v:targets[index]})
    last=end
  }
  anchors.push({start:Math.min(word.duration,last+.117),end:word.duration,v:empty})
  return {anchors,contacts,strength}
}

function transition(curve) {
  let k=0
  return (time,channel)=>{
    while(k<curve.length-2&&curve[k+1].start<=time)k++
    const a=curve[k],b=curve[k+1]
    if(time<=a.end)return a.v[channel]
    return lerp(a.v[channel],b.v[channel],smooth((time-a.end)/Math.max(.0001,b.start-a.end)))
  }
}
function blur(values,seconds) {
  const radius=Math.ceil(seconds*fps*3)
  const g=Array.from({length:radius*2+1},(_,i)=>Math.exp(-.5*((i-radius)/(seconds*fps))**2))
  const sum=g.reduce((a,b)=>a+b)
  return values.map((_,i)=>{
    let total=0
    for(let j=0;j<g.length;j++)total+=(values[i+j-radius]||0)*g[j]
    return total/sum
  })
}

// Shape the *external* aperture separately from the vocal tract. Tongue
// contacts use the calibrated jaw frame; the tongue translates with the
// change in hinge angle. Stop contact takes precedence over roundedness.
export function putonghua(word,score,raw,clear) {
  const {anchors,contacts,strength}=room(word,score.sounds,clear)
  const jaw=transition(anchors),lips=transition(anchors)
  const j=blur(raw.map((_,i)=>{
    const t=i/fps
    return jaw(t+.007,0)*(.929+.095*strength(t+.011))
  }),clear?.015:.019)
  const shape=raw.map((_,i)=>{
    const t=i/fps+.006
    return [lips(t,1),lips(t,2),lips(t,3)]
  })
  const f=blur(shape.map(v=>v[0]),clear?.021:.028)
  const w=blur(shape.map(v=>v[1]),.026)
  const m=blur(shape.map(v=>v[2]),.038)
  let first=0
  return (q,i)=>{
    const t=i/fps
    while(first<contacts.length&&contacts[first][3]<t)first++
    let seal=0
    for(let n=first;n<contacts.length&&contacts[n][0]<=t;n++){
      const [a,b,c,d]=contacts[n]
      seal=Math.max(seal,smooth((t-a)/(b-a))*smooth((d-t)/(d-c)))
    }
    const rest=smooth(Math.min(t,word.duration-t)/.056)
    const labial=1-smooth(q.LowerLip/.39)
    const open=1-seal
    const originalJaw=q.Jaw
    q.Jaw=j[i]*(1-.22*seal)*rest
    q.Seal=seal
    q.Smile=m[i]*rest
    q.Spread=w[i]*open*rest
    q.Funnel=f[i]*rest*(.28+.72*labial)
    q.LowerLip*=open
    q.Extend*=1-.78*seal
    q.Elevation-=Math.max(0,q.Elevation)*.25*seal
    const delta=(q.Jaw-originalJaw)*open
    q.Elevation+=5.9*delta
    q.Advance+=.95*delta
    return q
  }
}
