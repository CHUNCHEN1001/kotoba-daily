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
}).listen(8136,'127.0.0.1')
const b=await chromium.launch({executablePath:process.env.CHROME||await binary.executablePath(),args:binary.args})
try{
const p=await b.newPage({viewport:{width:375,height:812}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const click=t=>p.getByText(t,{exact:true}).first().click()
const grade=async t=>{await click('顯示答案');await click(t);await p.locator('.reveal').waitFor()}
await p.goto('http://127.0.0.1:8136/kotoba-daily/')
await click('只學新字')
await click('顯示答案')
assert.deepEqual(await p.locator('.grades small').allTextContents(),['1 分鐘','6 分鐘','10 分鐘','8 天'])
await click('忘記')
for(let i=0;i<3;i++)await grade('記得')
await p.locator('.reveal').waitFor()
const next=await p.innerText('.word')
await p.evaluate(async()=>{
 const db=await new Promise(r=>{const q=indexedDB.open('kotoba-daily-v1');q.onsuccess=()=>r(q.result)})
 const tx=db.transaction('progress','readwrite'),s=tx.objectStore('progress'),q=s.getAll()
 q.onsuccess=()=>q.result.forEach(r=>{r.due=Date.now()-5000;r.card.due=new Date(r.due);s.put(r)})
 await new Promise(r=>tx.oncomplete=r)
})
await p.reload()
await click('到期複習')
assert.equal(await p.innerText('.tag'),'到期複習')
await click('只學新字')
assert.equal(await p.innerText('.word'),next)
await click('混合學習')
await grade('記得')
for(let i=0;i<3;i++){
 assert.equal(await p.innerText('.tag'),'到期複習')
 await grade('記得')
}
assert.equal(await p.innerText('.tag'),'新單字')
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
await click('設定')
await p.selectOption('#ratio','2')
await p.waitForTimeout(300)
await p.reload();await click('設定')
assert.equal(await p.inputValue('#ratio'),'2')
assert.deepEqual(errors,[])
console.log('PASS review, fresh, mixed 1:3, interval estimates and saved ratio')
}finally{await b.close();server.close()}
