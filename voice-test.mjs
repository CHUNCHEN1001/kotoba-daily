import {chromium} from 'playwright-core'
import binary from '@sparticuz/chromium'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=createServer((req,res)=>{
 let name=req.url.split('?')[0].replace('/kotoba-daily/','')||'index.html'
 if(!/^[\w.-]+$/.test(name)){res.writeHead(404);return res.end()}
 try{let data=readFileSync('dist/'+name);res.setHeader('content-type',({'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml','png':'image/png'})[name.split('.').pop()]||'application/json');res.end(data)}catch{res.writeHead(404);res.end()}
}).listen(8131,'127.0.0.1')
const b=await chromium.launch({executablePath:process.env.CHROME||await binary.executablePath(),args:binary.args})
try{
const ctx=await b.newContext({viewport:{width:390,height:844}})
const p=await ctx.newPage()
p.setDefaultTimeout(8000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
 window.calls=[]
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
assert.deepEqual((await calls())[0].slice(0,2),['ja-JP','Sakura'])
assert.ok((await calls())[0][2]<.88)
assert.match(await p.innerText('summary'),/平板 0/)
await p.locator('summary').click()
assert.match(await p.innerText('.explain'),/低高高/)
await click('設定')
await p.locator('#region').selectOption('GB')
await p.locator('.voices select').first().selectOption('Remote')
await p.locator('#rate').fill('1.2')
await p.locator('#repeat').selectOption('3')
await p.locator('[type=checkbox]').nth(1).check()
await p.locator('.voices button').last().click()
assert.deepEqual((await calls()).at(-1),['en-GB','James',1.2,'water'])
await p.screenshot({path:'/tmp/voice.png',fullPage:true})
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.reload()
await p.waitForFunction(()=>window.calls.length>=3)
assert.equal((await calls()).length,3)
assert.deepEqual((await calls())[0],['ja-JP','Remote',1.2,'りょこう'])
await ctx.setOffline(true)
await p.waitForTimeout(150)
await click('慢速播放');await click('停止')
const n=(await calls()).length
await p.waitForTimeout(650)
assert.equal((await calls()).length,n)
assert.equal((await calls()).at(-1)[1],'Sakura')
await click('英文');await p.waitForTimeout(150)
assert.equal((await calls()).at(-1)[0],'en-GB')
await click('設定')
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
console.log('PASS: voice controls, pitch, repeat, stop, offline fallback, persisted preferences and pre-upgrade settings')
}finally{await b.close();server.close()}
