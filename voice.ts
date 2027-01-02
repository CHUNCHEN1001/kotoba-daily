import {AudioPacks,origin,audit} from './audio'
import pitch from './pitch.json'
export function patterns(w){
 const beats=w?.[2]?.normalize('NFKC').match(/.[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ]*/gu)||[]
 return (pitch[w?.[0]]||[]).map(n=>({
   n,type:n===0?'平板':n===1?'頭高':n===beats.length?'尾高':'中高',
   beats:beats.map((s,i)=>({s,high:n===1?i===0:i>0&&(!n||i<n),drop:i+1===n}))
 }))
}
export function preferences(v:any={}){
 return {backup:v?.backup===true,uk:v?.uk===true,local:v?.local!==false,auto:v?.auto===true,accent:v?.accent!==false,
  rate:Number.isFinite(v?.rate)?Math.min(1.5,Math.max(.5,v.rate)):.88,
  repeats:[1,2,3,4,5].includes(v?.repeats)?v.repeats:1,
  ids:[0,1,2].map(i=>i&&typeof v?.ids?.[i]==='string'?v.ids[i]:'')}
}
export class Reader{
 api=window.speechSynthesis
 list:SpeechSynthesisVoice[]=[]
 online=navigator.onLine
 generation=0
 diagnostic=""
 active=false
 timer:any
 current?:SpeechSynthesisUtterance
 constructor(public prefs:ReturnType<typeof preferences>,private notify:(text:string)=>void,private update:()=>void){
  this.packs=new AudioPacks(notify,update)
  this.scan()
  this.api?.addEventListener?.('voiceschanged',this.scan)
  window.addEventListener('online',this.scan)
  window.addEventListener('offline',this.scan)
  window.addEventListener('pagehide',()=>this.stop())
 }
 scan=()=>{
  this.list=this.api?.getVoices()||[]
  this.online=navigator.onLine
  this.diagnostic=!this.api?'此瀏覽器不支援英文朗讀':this.list.some(v=>/^en[-_]/i.test(v.lang))?'已偵測英文語音，可點試聽確認':'尚未偵測到英文聲音，將嘗試系統預設'
  this.update()
 }
 index(i){return i&&this.prefs.uk?2:i}
 locale(i){return ['ja-JP','en-US','en-GB'][this.index(i)]}
 choices(i){return this.list.filter(v=>v.lang.replace('_','-').toLowerCase()===this.locale(i).toLowerCase())}
 selected(i){return this.prefs.ids[this.index(i)]}
 available(i){return this.choices(i).some(v=>v.voiceURI===this.selected(i))}
 count(i){return this.choices(i).filter(v=>v.localService).length}
 packs:AudioPacks
 origin=origin
 audit=audit
 media=new Audio()
 blob=''
 pending?:AbortController
 async recording(id:string,slow:boolean,preview:boolean){
  const token=this.generation,media=this.media
  const controller=this.pending=new AbortController()
  let left=preview?1:this.prefs.repeats
  this.active=true
  const fail=(e)=>{
   if(token!==this.generation)return
   this.stop()
   this.notify(e?.name==='NotAllowedError'?'請點喇叭啟用播放':navigator.onLine?'發音讀取失敗，請重新下載或稍後再試':'尚無此發音，請連網後到設定下載該級別')
   this.update()
  }
  try{
   const clip=await this.packs.clip(id,controller.signal)
   if(token!==this.generation)return
   media.src=this.blob=URL.createObjectURL(clip)
   media.preservesPitch=true
   media.playbackRate=slow?Math.max(.5,Math.min(.75,this.prefs.rate*.7)):this.prefs.rate
   const play=()=>{if(token===this.generation)media.play().catch(fail)}
   media.onerror=fail
   media.onended=()=>{
    if(token!==this.generation)return
    if(--left>0)this.timer=setTimeout(play,450)
    else{this.stop();this.update()}
   }
   play()
  }catch(e){fail(e)}
 }
 stop(){
  this.generation++
  clearTimeout(this.timer)
  this.pending?.abort()
  this.pending=undefined
  this.media.onended=this.media.onerror=null
  this.media.pause()
  if(this.blob){this.media.removeAttribute('src');this.media.load();URL.revokeObjectURL(this.blob);this.blob=''}
  if(this.current)this.api?.cancel()
  this.active=false
  this.current=undefined
 }
 speak(w,slow=false,preview=false){
  this.stop()
  if(w[0].startsWith('j'))return this.recording(w[0],slow,preview)
  const backup=()=>{
   this.diagnostic='使用美式備援錄音 · Flite SLT'
   this.update()
   return this.recording(w[0],slow,preview)
  }
  if(!this.api||!window.SpeechSynthesisUtterance||this.prefs.backup)return backup()
  const token=this.generation
  const lang=this.locale(1)
  let left=preview?1:this.prefs.repeats
  this.active=true
  const finish=(msg:string,error=false)=>{
   this.current=undefined;this.active=false;this.diagnostic=msg
   if(error)this.notify(msg)
   this.update()
  }
  const start=()=>{
   if(token!==this.generation)return
   this.scan()
   const voices=this.list.filter(v=>/^en([-_]|$)/i.test(v.lang)&&(navigator.onLine||v.localService))
   const rank=v=>v.voiceURI===this.selected(1)?-10:
    (v.lang.replace('_','-').toLowerCase()===lang.toLowerCase()?0:4)+(this.prefs.local&&!v.localService?2:0)+(v.default?0:1)
   voices.sort((a,b)=>rank(a)-rank(b))
   if(!voices.length)return backup()
   const options=[voices[0],voices[1],null].filter(v=>v!==undefined)
   const play=(i:number)=>{
    if(token!==this.generation)return
    const voice=options[i],u=new SpeechSynthesisUtterance(w[1])
    this.current=u
    u.lang=voice?.lang||lang
    if(voice)u.voice=voice
    u.volume=1
    u.rate=slow?Math.max(.35,Math.min(.75,this.prefs.rate*.7)):this.prefs.rate
    const valid=()=>token===this.generation&&this.current===u
    const retry=(reason:string)=>{
     if(!valid())return
     clearTimeout(this.timer);this.current=undefined
     this.api.cancel()
     if(reason==='not-allowed')return backup()
     if(i+1<options.length)this.timer=setTimeout(()=>play(i+1),100)
     else backup()
    }
    this.diagnostic='正在嘗試 '+(voice?.name||lang+' 系統預設')
    this.timer=setTimeout(()=>retry('啟動逾時'),4000)
    u.onstart=()=>{if(valid()){clearTimeout(this.timer);this.timer=setTimeout(()=>retry('播放逾時'),30000)}}
    u.onend=()=>{
     if(!valid())return
     clearTimeout(this.timer);this.current=undefined
     if(--left>0)this.timer=setTimeout(()=>play(i),450)
     else finish('已完成朗讀 · '+(voice?.name||'系統預設')+' · '+u.lang)
    }
    u.onerror=e=>retry(e.error)
    try{if(this.api.paused)this.api.resume();this.api.speak(u)}catch{retry('語音服務異常')}
   }
   play(0)
  }
  this.scan()
  if(!this.list.length&&!preview&&this.prefs.auto)this.timer=setTimeout(start,350)
  else start()
 }
}
