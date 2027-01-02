import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const load=p=>JSON.parse(readFileSync(p))
const {files,clips}=load('audio-index.json')
const words=load('public/words.json').filter(w=>w[0].startsWith('j'))
const pitch=load('pitch.json')
const codes=load('pitch-sources.json')
const tally={}, data=files.map(([l,n,digest])=>{
 const b=readFileSync('public/ja/'+digest+'.bin')
 assert.equal(b.length,n)
 assert.equal(createHash('sha256').update(b).digest('hex'),digest)
 tally[l]??={bytes:0,p:0,d:0,u:0}
 tally[l].bytes+=n
 return b
})
const ends=files.map(()=>0)
assert.equal(Object.keys(clips).length,words.length)
assert.equal(Object.keys(pitch).length,words.length)
for(const [id,w,r,,[l]] of words){
 const n=r.match(/.[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ]*/gu).length
 assert.ok(pitch[id].length&&pitch[id].every(a=>Number.isInteger(a)&&a>=0&&a<=n),w)
 if(codes[id])assert.ok(['K','U','J','P'].includes(codes[id]))
 const [i,start,size,status]=clips[id]
 assert.equal(l,files[i][0])
 assert.equal(start,ends[i])
 ends[i]+=size
 assert.ok(size>500&&ends[i]<=data[i].length)
 assert.ok(['p','d','u'].includes(status))
 tally[l][status]++
}
assert.deepEqual(ends,files.map(f=>f[1]))
console.table(tally)
const english=load('english-index.json')
const pos=english.files.map(()=>0)
const englishWords=load('public/words.json').filter(w=>w[0].startsWith('e'))
assert.equal(englishWords.length,Object.keys(english.clips).length)
for(const [id] of englishWords){
 const [i,a,len]=english.clips[id]
 assert.equal(pos[i],a)
 assert.ok(len>500)
 pos[i]+=len
}
english.files.forEach(([,size,hash],i)=>{
 assert.equal(pos[i],size)
 const bin=readFileSync('public/ja/'+hash+'.bin')
 assert.equal(createHash('sha256').update(bin).digest('hex'),hash)
})
console.log('English verified',englishWords.length,pos.reduce((a,b)=>a+b))
