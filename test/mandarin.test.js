import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sequences } from '../src/model.js'
import { Framing } from '../src/stage/camera.js'
import { Vector3 } from 'three'
import { dictionDeck, readingLink } from '../src/diction/deck.js'
import { articulation } from '../src/diction/tongue.js'
import { delivery } from '../src/diction/delivery.js'
import { words, banks } from '../src/diction/library.js'
import { dictionPanel } from '../src/diction/panel.js'

const reader = () => dictionDeck({ onControls() {}, onWord() {}, notify() {} })
const ids = banks.zh.flatMap(row => row[2])

test('profile is relative to a speaking teacher, while half-body and unvoiced actions keep the stage axis', () => {
  const framing=new Framing()
  framing.resize(550,540)
  const points={head:new Vector3(0,0,1.52),forward:new Vector3()}
  const tick={moved:true,points}
  for(const turn of [-36,-19,0,21,38]) {
    const a=turn*Math.PI/180
    points.forward.set(Math.sin(a),-Math.cos(a),.07).normalize()
    for(const diction of [false,true])for(const focus of ['bust','head']){
      framing.setActor({clip:'Point',diction})
      for(let yaw=0;yaw<360;yaw+=5) {
        framing.setCamera({focus,yaw,pitch:0,zoom:1,x:0,y:0})
        framing.fit([],tick)
        const angle=(yaw+(diction&&focus==='head'?turn:0))*Math.PI/180
        assert(framing.towards.distanceTo(new Vector3(Math.sin(angle),-Math.cos(angle),0))<1e-8)
        if(diction && focus==='head' && yaw%180===90)assert(Math.abs(framing.towards.dot(points.forward))<1e-8)
      }
    }
  }
})

test('eight classroom recordings and 72 spoken characters have an ordered Mandarin clock', async () => {
  assert.equal(ids.length,8)
  assert.equal(new Set(ids).size,8)
  assert.equal(Object.keys(words).length,56)
  const readerUI = reader()
  let total=0, samples=0
  for (const id of ids) {
    const w=words[id]
    assert.equal(w.lang,'zh')
    assert.equal(w.source,'mandarin')
    assert.equal(w.duration,sequences[w.clip].duration)
    const audio=await readFile(new URL('../public/diction/'+id+'.wav',import.meta.url))
    assert.equal(audio.toString('ascii',0,4),'RIFF')
    assert.equal(audio.readUInt16LE(22),1)
    assert.equal(audio.readUInt32LE(24),24000)
    assert.equal(audio.readUInt16LE(34),16)
    assert.equal(audio.length,44+w.duration*48000)
    assert(audio.subarray(44,2900).every(v=>v===0) && audio.subarray(-2880).every(v=>v===0))
    assert(audio.subarray(2900,-2880).some(v=>v!==0))
    assert.equal(w.phrases.map(p=>p[0]).join(''),w.label)
    assert.equal(w.phrases.map(p=>p[3]).join(' '),w.meaning)
    const score=delivery(w)
    const covered=new Set()
    readerUI.select(id)
    const html=dictionPanel(null,{deck:readerUI})
    assert(html.includes('lang="zh-Hans"') && html.includes('Sulafat 女聲'))
    assert.equal((html.match(/data-part=/g)||[]).length,w.phrases.length)
    for (const [idx,[glyph,start,end,pinyin]] of w.phrases.entries()) {
      total++
      assert(pinyin && html.includes('>'+pinyin+'<'))
      assert.equal(glyph.match(/\p{Script=Han}/gu)?.length,1)
      for (let j=start;j<=end;j++) {
        assert.equal(score.sounds[j].glyph,glyph[0])
        assert.notEqual(score.sounds[j].kind,'pause')
        assert(!covered.has(j))
        covered.add(j)
      }
      readerUI.holdWord(idx)
      assert(readerUI.active>=start && readerUI.active<=end)
    }
    assert.equal(covered.size,score.sounds.filter(s=>s.kind!=='pause').length)
    for(let i=0;i<=w.duration*120;i++){
      const q=score.at(i/120)
      assert(Object.values(q).every(Number.isFinite))
      assert(q.Seal>=0 && q.Seal<=1 && q.Funnel>=0 && q.Funnel<.402 && q.Jaw<=.42)
      samples++
    }
  }
  assert.equal(total,72)
  assert.equal(samples,3968)
})

test('character clicks and shared links preserve the language, gesture and exact audio position', () => {
  const deck=reader()
  for(const id of ids) {
    deck.select(id)
    deck.language('kk')
    assert.equal(deck.id,'kk'+id.slice(2))
    deck.language('zh')
    assert.equal(deck.id,id)
    assert.equal(deck.bank,'zh')
    deck.holdWord(2)
    const other=reader()
    other.restore(readingLink('#'+deck.hash('')))
    assert.equal(other.id,id)
    assert(Math.abs(other.time-deck.time)<.00001)
    assert.equal(other.active,deck.active)
    assert(!other.playing && other.flowing)
  }
  deck.select('zh-title')
  deck.language('ru')
  assert.equal(deck.word.lang,'ru')
  deck.language('zh')
  assert.equal(deck.id,'zh-title')
  deck.language('nonexistent')
  assert.equal(deck.id,'zh-title')
  assert.equal(readingLink('#say=zh-unknown'),null)
})

test('stops close before sound, vowel gestures relax during the two Mandarin phrase breaks', () => {
  const s=delivery(words['zh-title'])
  assert.deepEqual(s.sounds.filter(t=>t.kind==='seal').map(t=>t.symbol),['p','p','m','m'])
  const pauses=s.sounds.filter(t=>t.kind==='pause')
  assert.equal(pauses.length,2)
  for(const pause of pauses) {
    const q=s.at(pause.center)
    assert(q.Seal<.001 && q.Funnel<.005 && q.Jaw<.05)
  }
  const first=delivery(words['zh-sample'])
  assert(first.at(.38).Seal>.995)
  assert(first.at(.46).Seal<.1)
  for(const id of ids) {
    const score=delivery(words[id])
    for(const stop of score.sounds.filter(t=>t.kind==='seal')) {
      const c=Array.from({length:41},(_,i)=>score.at(stop.start+i*(stop.end-stop.start)/40))
      assert(c.some(q=>q.Seal>.9999))
      assert(score.at(stop.center).Seal>.9999)
    }
  }
})

test('the high rounded vowels of 魚 and 書 retain independent tongue gestures',()=>{
  const yu=delivery(words['zh-folder']),shu=delivery(words['zh-farewell'])
  const a=yu.at(yu.sounds.find(t=>t.symbol==='y').center)
  const b=shu.at(shu.sounds.find(t=>t.symbol==='u').center)
  assert(a.Funnel>.12 && b.Funnel>.12)
  // The middle of the tongue travels up and forward for /y/. Rotations
  // and translations are coupled, so compare the posed joint positions.
  const middle = q => {
    const m=articulation(q).bones[1]
    return { forward: 65*m.c-m.y, height: -65*m.s+m.z }
  }
  const front=middle(a),back=middle(b)
  assert(front.forward>back.forward+1)
  assert(front.height>back.height+1)
})
