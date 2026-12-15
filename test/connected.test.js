import test from 'node:test'
import assert from 'node:assert/strict'
import { dictionDeck, readingLink } from '../src/diction/deck.js'
import { words } from '../src/diction/library.js'
import { delivery } from '../src/diction/delivery.js'
import { activation } from '../src/diction/oral.js'
import { target } from '../src/diction/score.js'

function reader() {
  return dictionDeck({ onWord(){}, onControls(){}, notify(){} })
}
test('conversational gestures and explicit demonstration share their clock and clips', () => {
  const deck=reader()
  for(const [id,word] of Object.entries(words)){
    deck.restore(readingLink('#say='+id))
    assert.equal(deck.flowing,true)
    const chosen=deck.active, time=deck.time, clip=word.clip
    const authored=deck.controls
    deck.setStyle('flow')
    const natural=deck.controls
    assert.equal(deck.active,chosen)
    assert.equal(deck.time,time)
    assert.equal(deck.word.clip,clip)
    assert.equal(deck.controls,natural)
    deck.setStyle('clear')
    assert.equal(deck.time,time)
    assert.equal(deck.active,chosen)
    assert.deepEqual(authored,natural)
    assert.notEqual(deck.controls,natural)
    deck.setStyle('bogus')
    assert.equal(deck.flowing,false)
  }
})
test('speech style survives a share URL even at an exact freeze frame', () => {
  const deck=reader()
  deck.restore(readingLink('#say=kk-bravo&style=clear&soundAt=1.768&tempo=0.5'))
  const before=deck.controls
  assert.equal(deck.flowing,false)
  const share=deck.hash('lens=head')
  const copy=reader()
  copy.restore(readingLink(share))
  assert.equal(copy.time,1.768)
  assert.equal(copy.speed,.5)
  assert.equal(copy.flowing,false)
  assert.deepEqual(copy.controls,before)
  assert.equal(copy.playing,false)
  assert.equal(readingLink('#say=kk-un&style=__proto__').style,null)
})
test('connected speech has smaller vowel peaks without losing labial closures', () => {
  for(const symbol of ['ɑ','a','æ','o','ø','ʊ','ɪ','e','i']){
    const word={duration:.8,events:[['a',symbol,.2,.55]]}
    const wide=delivery(word,false).at(.375),flow=delivery(word,true).at(.375)
    assert(flow.Jaw<wide.Jaw)
    assert(flow.Elevation<wide.Elevation)
    assert(flow.Jaw>0)
    assert(flow.Jaw<.455)
  }
  for(const w of Object.values(words)){
    const track=delivery(w,true)
    for(const s of track.sounds.filter(x=>x.kind==='seal')){
      const seals=Array.from({length:33},(_,i)=>track.at(s.start+i*(s.end-s.start)/32).Seal)
      assert(Math.max(...seals)>.96)
    }
  }
})
test('lower rim and incisor release depend on articulation, never viewing angle', () => {
  const lower=state=>activation(state).at(-1)
  assert(lower(target('t'))>.9)
  assert.equal(lower(target('a')),0)
  for(const patch of [{Seal:1},{Funnel:1},{LowerLip:1},{Jaw:0},{Extend:0}]){
    assert.equal(lower({...target('n'),...patch}),0)
  }
})

test('conversational rounding keeps lip width without merging rounded vowels', () => {
  const round = (symbol, flow) => delivery({duration:.7,events:[[symbol,symbol,.15,.48]]}, flow).at(.31)
  const o = round('o',true)
  const u = round('u',true)
  assert(o.Funnel > .16 && o.Funnel < .24)
  assert(u.Funnel > o.Funnel)
  assert(o.Jaw > u.Jaw)
  assert(round('ø',true).Advance > o.Advance)
  assert(round('ʉ',true).Dorsum > round('ʊ',true).Dorsum)
  assert(round('o',false).Funnel > .8)
  for(const w of Object.values(words)){
    const tr=delivery(w)
    // A single ceiling for all three languages flattened the Mandarin
    // vowel contrast. The measured aperture is tested on the real mesh.
    const limit=w.lang==='zh'?.402:.23
    for(let k=0;k<=Math.round(w.duration*120);k++)assert(tr.at(k/120).Funnel<limit)
  }
})

test('the jaw settles in continuous speech while held vowels remain readable', () => {
  function sample(phone, length) {
    const word={duration:.75,events:[[phone,phone,.16,.16+length]]}
    return delivery(word).at(.16+.5*length)
  }
  for(const vowel of ['o','ø','u','ʉ']){
    const quick=sample(vowel,.09),held=sample(vowel,.285)
    assert(quick.Jaw>0 && quick.Jaw<held.Jaw)
    assert(quick.Funnel>0 && quick.Funnel<held.Funnel)
    assert(held.Funnel<.23 && held.Jaw<.18)
    assert(quick.Smile<0 && held.Smile<0)
  }
  const ids=['kk-dombra','kk-title','kk-bravo','ru-moloko','ru-urok']
  for(const id of ids) {
    const line=words[id],live=delivery(line),clear=delivery(line,false)
    const vowels=live.sounds.filter(s=>['o','ø'].includes(s.symbol))
    assert(vowels.length>0)
    for(const sound of vowels){
      const a=live.at(sound.center),b=clear.at(sound.center)
      assert(a.Jaw>0 && a.Jaw<.18 && a.Jaw<b.Jaw,id+' jaw')
      assert(a.Funnel<.23 && a.Funnel<b.Funnel,id+' rounding')
      assert(a.Elevation<b.Elevation,id+' tongue follows hinge')
    }
  }
})

test('switching speech style during a labial stop cannot undo closure', () => {
  const deck=reader()
  for(const [id,word] of Object.entries(words)){
    for(const [glyph,ipa,start,end] of word.events){
      if(!['m','mʲ','p','pʲ','b','bʲ','pʰ'].includes(ipa))continue
      const t=start+(end-start)*(ipa==='m'?.42:.28)
      deck.restore({id,at:t})
      const before=deck.controls
      assert(before.Seal>.96,id+' '+glyph)
      if(word.lang!=='zh')assert(before.Funnel<.01,id+' '+glyph)
      deck.setStyle('clear')
      if(word.lang==='zh')assert(deck.controls.Seal>.99)
      deck.setStyle('flow')
      assert.equal(deck.time,t)
      assert.deepEqual(deck.controls,before)
    }
  }
})
