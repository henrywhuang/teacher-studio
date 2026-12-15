import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { words } from '../src/diction/library.js'
import { delivery } from '../src/diction/delivery.js'
import { readPack } from '../src/pack.js'
import { oralMotion } from '../src/diction/oral.js'

// The first loop of p3 traces the upper and lower inner lip margins.
// Test actual 3D movement rather than using a pucker setting as a proxy.
async function probe(t) {
  const prior = { document:globalThis.document, fetch:globalThis.fetch }
  const folder = new URL('../public/', import.meta.url)
  globalThis.document = {baseURI:folder.href}
  globalThis.fetch = async uri => {
    const file = new URL(uri)
    assert(file.href.startsWith(folder.href))
    return new Response(await readFile(file))
  }
  t.after(()=>{
    Object.assign(globalThis,prior)
    if (prior.document === undefined) delete globalThis.document
  })
  const base=(await readPack('surface/core.bin')).blocks['p3.position']
  assert.equal(base.length,2580)
  const oral=await readPack('diction/oral.bin')
  const joints=['Head','Jaw','Neck','Thorax']
  const identity=joints.flatMap(()=>[1,0,0,0,0,1,0,0,0,0,1,0])
  return q=>{
    const p=base.slice()
    oralMotion(oral,{...q,'Blink.L':0,'Blink.R':0},identity,joints)('p3',p)
    let gap=0
    for(let k=1;k<86;k++)gap=Math.max(gap,1000*(p[3*k+2]-p[(172-k)*3+2]))
    return {gap,width:1000*(p[86*3]-p[0]),depth:-500*(p[42*3+1]+p[130*3+1])}
  }
}

test('both registers keep actual lip contact at 12 stops, even on rounded 不',async t=>{
  const measure=await probe(t)
  let stops=0,bursts=0
  for(const word of Object.values(words).filter(w=>w.lang==='zh')){
    assert.equal(word.rhythm.energy.length,Math.round(word.duration*50)+1)
    const natural=delivery(word)
    const clear=delivery(word,false)
    for(const s of natural.sounds.filter(p=>p.kind==='seal')){
      stops++
      for(const tr of [natural,clear]){
        assert(measure(tr.at(s.center)).gap<.05)
        assert(measure(tr.at(Math.round(s.center*60)/60)).gap<.05)
      }
      if(s.glyph==='不')assert(natural.at(s.center).Funnel>.15)
    }
    for(const [idx,symbol,,,mark] of word.rhythm.bursts){
      bursts++
      assert.equal(natural.sounds[idx].symbol,symbol)
      assert(measure(natural.at(mark/1000-.012)).gap<.05)
      assert(measure(natural.at(mark/1000+.05)).gap>1)
    }
  }
  assert.equal(stops,12)
  assert.equal(bursts,8)
})

test('spoken Mandarin distinguishes high vowels, labial glides and unstressed repetitions',async t=>{
  const measure=await probe(t)
  const segment=(id,letter,phone,index=0)=>{
    const score=delivery(words['zh-'+id])
    const s=score.sounds.filter(v=>v.glyph===letter&&v.symbol===phone)[index]
    return measure(score.at(s.center))
  }
  const u=segment('title','读','u'),yu=segment('folder','鱼','y'),i=segment('folder','里','i')
  assert(u.width>33 && u.width+2<yu.width && yu.width+8<i.width)
  assert(u.depth>i.depth+2 && yu.depth>i.depth+2)
  assert(u.gap>2.6 && u.gap<5 && yu.gap>2.6 && yu.gap<5)
  const glide=segment('title','我','w'),o=segment('title','我','ɔ')
  assert(o.gap>glide.gap+1 && o.gap<7 && o.width<50)
  for(const letter of ['爸','妈']){
    const first=segment('title',letter,'a')
    const weak=segment('title',letter,'a',1)
    assert(weak.gap>4 && first.gap>weak.gap+1.5 && first.gap<11)
  }
})

test('language and acoustic timing operate independently of the spelling or camera',()=>{
  const original=words['zh-title']
  const plain=delivery(original)
  const text=delivery({...original,label:'測試'})
  const kk=delivery({...original,lang:'kk'})
  const ru=delivery({...original,lang:'ru'})
  const t=plain.sounds.find(s=>s.symbol==='u').center
  assert.deepEqual(plain.at(t),text.at(t))
  for(const other of [kk,ru])assert(plain.at(t).Funnel>other.at(t).Funnel+.1)
  const scratch=structuredClone(original)
  const [idx]=scratch.rhythm.bursts[0]
  scratch.events[idx][2]+=.02
  const shifted=delivery(scratch)
  const clean=structuredClone(scratch)
  clean.rhythm.bursts.shift()
  assert.deepEqual(shifted.at(1.558),delivery(clean).at(1.558))
})
