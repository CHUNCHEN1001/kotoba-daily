import {chromium} from 'playwright-core'
import binary from '@sparticuz/chromium'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
let mode="normal",attempts=0
const server=createServer((req,res)=>{
 let name=req.url.split('?')[0].replace('/kotoba-daily/','')||'index.html'
 if(!/^(?:ja\/)?[\w.-]+$/.test(name)){res.writeHead(404);return res.end()}
 if(name.startsWith('ja/')){
  attempts++
  if(mode==='corrupt'&&attempts===2)return res.end('invalid')
  if(mode==='delay')return setTimeout(()=>res.end('interrupted'),2000)
 }
 try{let data=readFileSync('dist/'+name);res.setHeader('content-type',({'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml','png':'image/png'})[name.split('.').pop()]||'application/json');res.end(data)}catch{res.writeHead(404);res.end()}
}).listen(8131,'127.0.0.1')
const b=await chromium.launch({executablePath:process.env.CHROME||await binary.executablePath(),args:binary.args})
try{
const ctx=await b.newContext({viewport:{width:390,height:844}})
const p=await ctx.newPage()
p.setDefaultTimeout(30000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
 window.calls=[]
 window.heard=[]
 document.addEventListener('noop',()=>{})
 const orig=HTMLMediaElement.prototype.play
 HTMLMediaElement.prototype.play=function(){
  this.addEventListener('playing',()=>window.heard.push([this.src,this.playbackRate]),{once:true})
  return orig.call(this)
 }
 const v=(lang,name,localService)=>({lang,name,localService,voiceURI:name})
 const api=new EventTarget()
 Object.assign(api,{cancel(){},getVoices(){return [v('ja-JP','Remote',false),v('ja-JP','Sakura',true),v('en-GB','James',true),v('en-US','Alex',true)]},
 speak(u){window.calls.push([u.lang,u.voice?.name,u.rate,u.text]);setTimeout(()=>u.onend(),45)}})
 Object.defineProperty(window,'speechSynthesis',{value:api})
 Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}})
})
const click=t=>p.getByText(t,{exact:true}).first().click()
const calls=()=>p.evaluate(()=>window.calls)
await p.goto('http://127.0.0.1:8131/kotoba-daily/')
await click('慢速播放')
await p.waitForFunction(()=>window.heard.length>0)
assert.ok((await p.evaluate(()=>window.heard[0][1]))<.88)
assert.match(await p.innerText('summary'),/平板 0/)
await p.locator('summary').click()
assert.match(await p.innerText('.explain'),/低高高/)
await click('設定')
await p.locator('#region').selectOption('GB')
assert.equal(await p.locator('.voices select').count(),1)
assert.equal(await p.getByLabel('日文語音').count(),0)
const pack=p.locator('.pack').first()
mode='corrupt';attempts=0
await pack.getByText('下載',{exact:true}).click()
await pack.getByText('續傳',{exact:true}).waitFor()
assert.equal(attempts,2)
mode='delay'
await pack.getByText('續傳',{exact:true}).click()
await pack.getByText('暫停',{exact:true}).click()
await pack.getByText('續傳',{exact:true}).waitFor()
mode='normal';attempts=0
await pack.getByText('續傳',{exact:true}).click()
await pack.getByText('已下載',{exact:true}).waitFor()
assert.equal(attempts,JSON.parse(readFileSync('audio-index.json')).files.filter(f=>f[0]==='N5').length-1)
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
await p.locator('.voices select').first().selectOption('James')
await p.locator('#rate').fill('1.2')
await p.locator('#repeat').selectOption('3')
await p.locator('[type=checkbox]').nth(1).check()
await p.locator('.voices button').last().click()
assert.deepEqual((await calls()).at(-1),['en-GB','James',1.2,'water'])
await p.screenshot({path:'/tmp/voice.png',fullPage:true})
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await ctx.setOffline(true)
await p.reload()
await p.waitForFunction(()=>window.heard.length>=3,{},{timeout:16000})
assert.equal((await calls()).length,0)
assert.equal(await p.evaluate(()=>window.heard[0][1]),1.2)
await ctx.setOffline(true)
await p.waitForTimeout(150)
await click('慢速播放');await click('停止')
const n=await p.evaluate(()=>window.heard.length)
await p.waitForTimeout(650)
assert.equal(await p.evaluate(()=>window.heard.length),n)
assert.equal((await calls()).length,0)
await click('英文');await p.waitForFunction(()=>window.calls.length>0)
assert.equal((await calls()).at(-1)[0],'en-GB')
await click('設定')
await pack.getByText('已下載',{exact:true}).waitFor()
p.once('dialog',d=>d.accept())
await pack.getByText('移除').click()
await pack.getByText('未下載',{exact:true}).waitFor()
await p.locator('#region').selectOption('US')
await p.locator('.voices button').last().click()
assert.equal((await calls()).at(-1)[0],'en-US')
await p.evaluate(async()=>{
 const db=await new Promise(r=>{const q=indexedDB.open('kotoba-daily-v1');q.onsuccess=()=>r(q.result)})
 const tx=db.transaction('config','readwrite')
 tx.objectStore('config').put({levels:['N5','A1'],goal:[17,12],backup:'',lang:0},'user')
 await new Promise(r=>tx.oncomplete=r)
})
await p.reload();await p.waitForSelector('.word')
assert.match(await p.innerText('aside'),/0 \/ 17/)
assert.equal((await calls()).length,0)
assert.deepEqual(errors,[])
console.log('PASS: voice controls, pitch, repeat, stop, offline Mao MP3 and removal, persisted preferences and pre-upgrade settings')
}finally{await b.close();server.close()}
