import {chromium} from 'playwright-core'
import binary from '@sparticuz/chromium'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=createServer((req,res)=>{
 let name=req.url.split('?')[0].replace('/kotoba-daily/','')||'index.html'
 if(!/^[\w.-]+$/.test(name)){res.writeHead(404);return res.end()}
 try{let data=readFileSync('dist/'+name);res.setHeader('content-type',({'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml','png':'image/png'})[name.split('.').pop()]||'application/json');res.end(data)}catch{res.writeHead(404);res.end()}
}).listen(8128,'127.0.0.1')
const b=await chromium.launch({executablePath:process.env.CHROME||await binary.executablePath(),args:binary.args})
try{
const page=await b.newPage({viewport:{width:390,height:844}})
page.setDefaultTimeout(8000)
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,400))})
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,400))})
const click=t=>page.getByText(t,{exact:true}).first().click()
const word=async()=>{await page.waitForSelector('.word');return page.innerText('.word')}
await page.goto('http://127.0.0.1:8128/kotoba-daily/')

console.log(b.version(),await word())
await page.screenshot({path:'/tmp/ss.png'})
await page.locator('.art .round').first().click()
await click('顯示答案');await click('記得');await page.waitForFunction(()=>document.querySelector('.word')?.textContent!=='旅行')
await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await page.context().setOffline(true);await page.reload();assert.notEqual(await word(),'旅行')
await page.context().setOffline(false)
await click('英文');await page.waitForSelector('[lang=en]');await click('隨機測驗');await page.locator('.answers button').first().click();await page.locator('.grades button:visible').click()
await click('單字庫');await page.locator('input').fill('apple');await page.waitForSelector('.entry')
await click('設定');const download=page.waitForEvent('download');await click('匯出備份');const path=await (await download).path()
const backup=JSON.parse(readFileSync(path));assert.equal(backup.progress.length,2);assert.equal(backup.days[0].answers,2)
page.on('dialog',d=>d.accept());await page.locator('input[type=file]').setInputFiles(path);await page.waitForSelector('.word')
console.log('offline, flashcard, quiz, search and restore OK')
await page.setViewportSize({width:1280,height:880})
const report=await page.evaluate(async()=>{
 const db=await new Promise(resolve=>{const q=indexedDB.open('kotoba-daily-v1');q.onsuccess=()=>resolve(q.result)})
 const used=await new Promise(r=>{const q=db.transaction('progress').objectStore('progress').getAllKeys();q.onsuccess=()=>r(q.result)});const ids=(await (await fetch("./words.json")).json()).slice(1000).map(w=>w[0]).filter(id=>!used.includes(id));const start=performance.now(),tx=db.transaction('progress','readwrite'),store=tx.objectStore('progress')
 const row=await new Promise(r=>{const req=store.getAll(null,1);req.onsuccess=()=>r(req.result[0])})
 for(let i=2;i<100000;i++)store.put({...row,id:ids[i]||("jtest"+i),due:Date.now()-i})
 await new Promise((r,j)=>{tx.oncomplete=r;tx.onerror=j})
 const write=performance.now()-start,ms=[]
 for(let i=0;i<50;i++){let t=performance.now()
 let rows=await new Promise(r=>{const q=db.transaction('progress').objectStore('progress');const req=q.index('due').getAll(IDBKeyRange.upperBound(Date.now()),50);req.onsuccess=()=>r(req.result)})
 if(rows.length!==50)throw Error('unexpected size')
 ms.push(performance.now()-t)}
 ms.sort((a,b)=>a-b)
 return {write,median:ms[24],p95:ms[47],count:await new Promise(r=>{let req=db.transaction('progress').objectStore('progress').count();req.onsuccess=()=>r(req.result)})}
})
assert.equal(report.count,100000)
const t=Date.now();await page.reload();await word();console.log(report,'reload ms',Date.now()-t)
await click('日文');await page.waitForSelector('[lang=ja]');await page.screenshot({path:'/tmp/wide.png'})
assert.deepEqual(errors,[])
}finally{await b.close();server.close()}
