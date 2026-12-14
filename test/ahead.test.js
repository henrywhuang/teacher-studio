import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowAhead, compressedTake, nextPartner } from '../src/ahead.js'
import { words, banks } from '../src/diction/library.js'
import { prepareNext, retainNext, fetchAsset } from '../src/resources.js'
import { defaults } from '../src/model.js'

test('a paused visit, a loop, a shared gesture or the end of a pair does not predict a new take', () => {
  const group = banks.zh.at(-1)
  const deck = { group, word: words['zh-title'], id: 'zh-title', playing: false, repeat: false }
  assert.equal(nextPartner(deck, words), undefined)
  assert.equal(nextPartner({ ...deck, playing: true, repeat: true }, words), undefined)
  const targets = []
  for (const list of Object.values(banks)) {
    for (const g of list) {
      for (const id of g[2]) {
        const clip = nextPartner({ group:g, id, playing:true, word:words[id] },words)
        if(clip)targets.push([id,clip])
      }
    }
  }
  assert.deepEqual(targets,[
    ['kk-bravo','Explain'],['kk-title','Explain'],['kk-cheer','Explain'],
    ['zh-bravo','Explain'],['zh-title','Explain'],['ru-cheer','Explain'],
  ])
})

test('avoid speculative requests on constrained networks and touch screens', () => {
  for (const x of ['2g','slow-2g','3g']) assert.equal(allowAhead({ effectiveType:x }),false)
  assert.equal(allowAhead({ saveData:true }),false)
  assert.equal(allowAhead({ type:'cellular', effectiveType:'4g' }),false)
  assert.equal(allowAhead({},true),false)
  assert.equal(allowAhead({},false,true),false)
  assert.equal(allowAhead({ effectiveType:'4g' }),true)
})

test('an in-progress transfer becomes a foreground request and survives superseding the other files', async () => {
  const calls=[], resolve={}
  const cache=compressedTake((name,options)=>new Promise((ok,fail)=>{
    calls.push(name)
    assert.equal(options.priority,'low')
    options.signal.onabort=()=>{calls.push('abort '+name);fail(new Error('stale'))}
    resolve[name]=()=>ok(new Response(Uint8Array.of(3,9)))
  }))
  cache.prepare(['A','B'])
  cache.prepare(['A','B'])
  const a=cache.claim('A')
  cache.prepare(['B','C'])
  cache.keep(['C'])
  assert.deepEqual(calls,['A','B','C','abort B'])
  resolve.A();resolve.C()
  assert.deepEqual(new Uint8Array(await a),Uint8Array.of(3,9))
  assert.equal(cache.claim('A'),undefined)
  assert.deepEqual(new Uint8Array(await cache.claim('C')),Uint8Array.of(3,9))
  cache.prepare(['A','C'])
  assert.deepEqual(calls,['A','B','C','abort B'])
})

test('same gesture only requests the visible layers and can recover a failed warm download', async t => {
  const originals={ document:globalThis.document, matchMedia:globalThis.matchMedia }
  globalThis.document={baseURI:'https://example.invalid/teacher-studio/',hidden:false}
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{
    retainNext(null)
    for(const [name,value] of Object.entries(originals)){
      if(value===undefined)delete globalThis[name]
      else globalThis[name]=value
    }
  })
  const paths=[]
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const key=url.pathname.split('/takes/').at(-1)
    paths.push(key)
    if(key==='Explain/core.bin'&&options?.priority)return new Response(null,{status:503})
    return new Response(Uint8Array.of(19))
  })
  const next=defaults().actor
  next.clip='Explain';next.outfit.suit='yoga';next.outfit.watch=false;next.outfit.hair=false
  prepareNext(next)
  assert.deepEqual(paths.sort(),['Explain/core.bin','Explain/rig.bin','Explain/yoga.bin'])
  assert.deepEqual(new Uint8Array(await fetchAsset('takes/Explain/core.bin','arrayBuffer')),Uint8Array.of(19))
  assert.deepEqual(new Uint8Array(await fetchAsset('takes/Explain/yoga.bin','arrayBuffer')),Uint8Array.of(19))
  assert.equal(paths.length,4)
  assert.equal(paths.at(-1),'Explain/core.bin')
})
