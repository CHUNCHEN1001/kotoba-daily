import english from './english-index.json'
import index from './audio-index.json'
import sources from './pitch-sources.json'

const files=[...index.files,...english.files] as [string,number,string][]
const clips=index.clips as Record<string,[number,number,number,string]>
const cacheName='mao-psola-'+new URL('./',location.href).href
const url=(i:number)=>new URL('./ja/'+files[i][2]+'.bin',location.href).href
const total=(ids:number[])=>ids.reduce((v,i)=>v+files[i][1],0)
export function origin(id:string){
 return ({K:'Kanjium',U:'UniDic',J:'Open JTalk 推定',P:'讀音推定，待確認'})[sources[id]]||'Kanjium'
}
export function audit(id:string){return ({p:'音高符合',u:'音高待核',d:'音高有偏差'})[clips[id]?.[3]]||'未收錄'}
async function request(i:number,signal?:AbortSignal){
 const r=await fetch(url(i),{signal,cache:'no-store'})
 if(!r.ok)throw Error('音檔讀取失敗')
 const data=await r.arrayBuffer()
 if(data.byteLength!==files[i][1])throw Error('檔案不完整')
 const hash=await crypto.subtle.digest('SHA-256',data)
 if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==files[i][2])throw Error('檔案驗證失敗')
 return data
}
export class AudioPacks{
 levels=['N5','N4','N3','N2','N1','英文備援'].map(name=>{
  const ids=files.map((f,i)=>f[0]===name?i:-1).filter(i=>i>=0)
  return {name,ids,bytes:total(ids),saved:0}
 })
 busy=''
 controller?:AbortController
 supported='caches' in window
 ready=false
 last?:{i:number,bytes:ArrayBuffer}
 constructor(private notify:(t:string)=>void,private update:()=>void){this.refresh()}
 async refresh(){
  try{
   const cache=await caches.open(cacheName)
   const saved=new Set((await cache.keys()).map(k=>k.url))
   for(const l of this.levels)l.saved=total(l.ids.filter(i=>saved.has(url(i))))
   const valid=new Set(files.map((_,i)=>url(i)))
   for(const key of saved)if(!valid.has(key))await cache.delete(key)
  }catch{this.supported=false}
  this.ready=true;this.update()
 }
 async download(l){
  if(this.busy)return
  this.busy=l.name
  const c=this.controller=new AbortController()
  try{
   const cache=await caches.open(cacheName)
   l.saved=0
   for(const i of l.ids){
    if(c.signal.aborted)break
    if(!await cache.match(url(i))){
     const data=await request(i,c.signal)
     if(c.signal.aborted)break
     await cache.put(url(i),new Response(data))
    }
    l.saved+=files[i][1];this.update()
   }
   this.notify(c.signal.aborted?'已暫停，之後可續傳':l.name+' 發音已可離線播放')
  }catch(e){this.notify(c.signal.aborted?'已暫停，之後可續傳':e.name==='QuotaExceededError'?'儲存空間不足，請釋放空間後續傳':'下載中斷，請確認網路後續傳')}
  finally{this.controller=undefined;await this.refresh();this.busy='';this.update()}
 }
 async remove(l){
  if(this.busy||!confirm('移除 '+l.name+' 離線發音？學習紀錄會保留。'))return
  this.busy=l.name
  try{
   const cache=await caches.open(cacheName)
   this.last=undefined
   for(const i of l.ids)await cache.delete(url(i))
   this.notify(l.name+' 離線發音已移除')
  }catch{this.notify('移除失敗，請再試一次')}
  finally{await this.refresh();this.busy='';this.update()}
 }
 async clip(id:string,signal:AbortSignal){
  const en=id.startsWith('e')
  const [part,start,size]=en?english.clips[id]:clips[id]
  const i=en?part+index.files.length:part
  let data=this.last?.i===i?this.last.bytes:undefined
  if(!data){
   const hit=this.supported?await caches.open(cacheName).then(c=>c.match(url(i))).catch(()=>null):null
   data=hit?await hit.arrayBuffer():await request(i,signal)
   if(!signal.aborted)this.last={i,bytes:data}
  }
  return new Blob([data.slice(start,start+size)],{type:'audio/mpeg'})
 }
}
