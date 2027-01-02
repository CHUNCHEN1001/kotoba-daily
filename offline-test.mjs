import {chromium} from 'playwright-core'
import binary from '@sparticuz/chromium'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
let attempts=0
const server=createServer((req,res)=>{
 let name=req.url.split('?')[0].replace('/kotoba-daily/','')||'index.html'
 if(!/^(?:ja\/)?[\w.-]+$/.test(name)){res.writeHead(404);return res.end()}
 if(name.startsWith('ja/')){
  attempts++
 }
 try{let data=readFileSync('dist/'+name);res.setHeader('content-type',({'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml','png':'image/png'})[name.split('.').pop()]||'application/json');res.end(data)}catch{res.writeHead(404);res.end()}
}).listen(8132,'127.0.0.1')
const b=await chromium.launch({executablePath:process.env.CHROME||await binary.executablePath(),args:binary.args})
try{
const p=await b.newPage({viewport:{width:375,height:812}})
const ctx=p.context()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(60000)
await p.addInitScript(()=>{
 window.heard=0
 const play=HTMLMediaElement.prototype.play
 HTMLMediaElement.prototype.play=function(){
  this.addEventListener('playing',()=>window.heard++,{once:true})
  return play.call(this)
 }
})
const click=t=>p.getByText(t,{exact:true}).first().click()
await p.goto('http://127.0.0.1:8132/kotoba-daily/')
await click('設定')
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
assert.equal(attempts,0)
const idx=JSON.parse(readFileSync('audio-index.json'))
const en=JSON.parse(readFileSync('english-index.json'))
for(const [id,[i,start,size]] of Object.entries(en.clips))idx.clips[id]=[idx.files.length+i,start,size]
idx.files.push(...en.files)
for(const pack of await p.locator('.pack').all()){
 await pack.getByText('下載',{exact:true}).click()
 await pack.getByText('已下載',{exact:true}).waitFor()
}
assert.equal(attempts,idx.files.length)
await ctx.setOffline(true)
await p.reload()
await click('設定')
assert.equal(await p.getByText('已下載',{exact:true}).count(),6)
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
await click('試聽日文')
await p.waitForFunction(()=>window.heard===1)
await click('今日學習')
await click('英文')
await p.locator('[aria-label="播放發音"]').first().click()
await p.waitForFunction(()=>window.heard>=2)
const counts=await p.evaluate(async ({files,clips})=>{
 const c=await caches.open((await caches.keys()).find(k=>k.startsWith('mao-psola-')))
 const ctx=new AudioContext()
 let ok=0
 const byFile=new Map()
 for(const [i,a,s] of Object.values(clips)){
  if(!byFile.has(i))byFile.set(i,[])
  byFile.get(i).push([a,s])
 }
 for(let i=0;i<files.length;i++){
  const b=await (await c.match(new URL('./ja/'+files[i][2]+'.bin',location.href))).arrayBuffer()
  const pieces=byFile.get(i)
  for(const [a,s] of [pieces[0],pieces.at(-1)]){
   const decoded=await ctx.decodeAudioData(b.slice(a,a+s))
   if(decoded.duration>.1&&decoded.duration<10)ok++
  }
 }
 await ctx.close()
 return ok
},idx)
assert.equal(counts,idx.files.length*2)
assert.deepEqual(errors,[])
console.log('PASS all levels offline, no prefetch, mobile width, MP3 boundary clips decoded',counts)
}finally{await b.close();server.close()}
