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
 return {uk:v?.uk===true,local:v?.local!==false,auto:v?.auto===true,accent:v?.accent!==false,
  rate:Number.isFinite(v?.rate)?Math.min(1.5,Math.max(.5,v.rate)):.88,
  repeats:[1,2,3,4,5].includes(v?.repeats)?v.repeats:1,
  ids:[0,1,2].map(i=>i&&typeof v?.ids?.[i]==='string'?v.ids[i]:'')}
}
export class Reader{
 api=window.speechSynthesis
 list:SpeechSynthesisVoice[]=[]
 online=navigator.onLine
 generation=0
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
 async japanese(id:string,slow:boolean,preview:boolean){
  const token=this.generation,media=this.media
  const controller=this.pending=new AbortController()
  let left=preview?1:this.prefs.repeats
  this.active=true
  const fail=(e)=>{
   if(token!==this.generation)return
   this.stop()
   this.notify(e?.name==='NotAllowedError'?'請點喇叭啟用播放':navigator.onLine?'日文發音讀取失敗，請重新下載或稍後再試':'尚無此發音，請連網後到設定下載該級別')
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
  if(w[0].startsWith('j'))return this.japanese(w[0],slow,preview)
  if(!this.api||!window.SpeechSynthesisUtterance)return this.notify('此瀏覽器不支援朗讀')
  const i=1, lang=this.locale(i), voices=this.choices(i)
  const local=voices.find(v=>v.localService)
  const chosen=voices.find(v=>v.voiceURI===this.selected(i))
  const voice=(chosen&&(navigator.onLine||chosen.localService)?chosen:null)||
   ((this.prefs.local||!navigator.onLine)&&local)||voices.find(v=>v.default)||voices[0]
  if(!navigator.onLine&&voice&&!voice.localService)return this.notify('沒有可用的離線語音，請安裝 '+lang+' 語音')
  if(chosen&&chosen!==voice)this.notify('已改用裝置上的離線語音')
  const token=this.generation
  let left=preview?1:this.prefs.repeats
  const play=()=>{
   if(token!==this.generation)return
   const u=new SpeechSynthesisUtterance(i?w[1]:w[2])
   this.current=u
   u.lang=lang
   if(voice)u.voice=voice
   u.rate=slow?Math.max(.35,Math.min(.75,this.prefs.rate*.7)):this.prefs.rate
   this.active=true
   const finish=()=>{
    this.active=false;this.current=undefined;this.update()
   }
   u.onend=()=>{
    if(this.current!==u||token!==this.generation)return
    if(--left>0)this.timer=setTimeout(play,450)
    else finish()
   }
   u.onerror=e=>{
    if(this.current!==u||token!==this.generation)return
    finish()
    this.notify(e.error==='not-allowed'?'請先點喇叭啟用朗讀':'無法朗讀，請確認裝置已安裝 '+lang+' 語音')
   }
   try{this.api.speak(u)}catch{finish();this.notify('語音播放失敗，請重新選擇語音')}
  }
  play()
 }
}
