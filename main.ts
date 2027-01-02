import 'zone.js'
import '@angular/compiler'
import {DomSanitizer} from '@angular/platform-browser'
import {preferences,Reader,patterns} from './voice'
import {Component,inject,NgZone} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'
import {CommonModule} from '@angular/common'
import {openDB} from 'idb'
import {fsrs,createEmptyCard} from 'ts-fsrs'
import {createElement,BookOpen,Layers,ChartColumn,Settings,Flame,Volume2,Bookmark,ArrowRight,Check,RotateCcw,ChevronLeft,ChevronRight,CalendarDays,Target,Clock,Shuffle,Download,Upload} from 'lucide'
import html from './template.html'
const day=(n=0)=>{let d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const engine=fsrs()
const icons=[Layers,BookOpen,ChartColumn,Settings,Flame,Volume2,Bookmark,ArrowRight,Check,RotateCcw,ChevronLeft,ChevronRight,CalendarDays,Target,Clock,Shuffle,Download,Upload]
@Component({selector:'app-root',standalone:true,imports:[CommonModule],template:html})
class App{
 sanitize=inject(DomSanitizer);icons=icons.map(i=>this.sanitize.bypassSecurityTrustHtml(createElement(i,{width:'20',height:'20'}).outerHTML))
 nav=['今日學習','單字庫','學習統計','設定'];page=0;lang=0;levels=[['N5','N4','N3','N2','N1'],['A1','A2','B1','B2','C1','C2','TOEIC']]
 zone=inject(NgZone)
 reader!:Reader
 accents:any[]=[]
 toggle(k,v){this.voiceChange({[k]:v})}
 voiceChange(patch){
  this.reader.stop()
  Object.assign(this.cfg.voice,patch)
  this.save().catch(()=>this.msg('語音設定儲存失敗'))
 }
 chooseVoice(i,id){const ids=[...this.cfg.voice.ids];ids[this.reader.index(i)]=id;this.voiceChange({ids})}
 preview(i){this.reader.speak(i?['ewater','water']:['j2ba96bef9a','旅行','りょこう'],false,true)}
 study='混合學習'
 cycle=0
 wrongs=[];stars=[];times=[]
 selectStudy(name){
  if(this.busy)return
  this.study=name;this.cycle=0;this.navTo(0)
 }
 previewGrade(){
  this.show=true
  const now=new Date(),card=this.dueNow||createEmptyCard(now)
  this.times=[1,2,3,4].map(g=>{
   const minutes=Math.max(1,Math.round((+engine.next(card,now,g).card.due-+now)/60000))
   return minutes<60?minutes+' 分鐘':minutes<1440?Math.round(minutes/60)+' 小時':Math.round(minutes/1440)+' 天'
  })
 }
 setReview(i,e){e.value=this.cfg.review[i]=Math.max(1,Math.min(500,Math.floor(+e.value)||50));this.save()}
 cfg={review:[50,50],ratio:3,voice:preferences(),levels:['N5','A1'],goal:[20,20],backup:'',lang:0}
 db:any; words:any[]=[];pool:any[]=[];map=new Map(); state=new Map();days:any={};cur:any;ready=false;show=false;busy=false;notice='';query='';filter='全部';offset=0;results:any[]=[];due=0;mode='';queue:any[]=[];options:any[]=[];picked='';quiz=false;today=day();week=[];streak=0;size='';date='';timer:any;lastOpened=Date.now()
 get level(){return this.cfg.levels[this.lang]}
 get goal(){return this.cfg.goal[this.lang]}
 get done(){return this.days[this.today]?.fresh[this.lang]||0}
 get learned(){return this.pool.filter(w=>this.state.get(w[0])?.card).length}
 get fav(){return this.state.get(this.cur?.[0])?.fav}
 get reminder(){return this.state.size&&(this.cfg.backup||Object.keys(this.days).sort()[0]||this.today)<day(-6)}
 get total(){return [...this.state.values()].filter(x=>x.card).length}
 get daily(){return this.days[this.today]||{fresh:[0,0],answers:0,correct:0}}
 get dueNow(){return this.state.get(this.cur?.[0])?.card}
 msg(t){clearTimeout(this.timer);this.notice=t;this.timer=setTimeout(()=>this.notice='',4500)}
 async ngOnInit(){
 try{
 this.db=await openDB('kotoba-daily-v1',1,{upgrade(db){
 const s=db.createObjectStore('progress',{keyPath:'id'});s.createIndex('due','due')
 db.createObjectStore('days',{keyPath:'id'});db.createObjectStore('logs',{autoIncrement:true});db.createObjectStore('config')
 }})
 this.words=await (await fetch('./words.json')).json()
 this.map=new Map(this.words.map(w=>[w[0],w]))
 this.cfg=await this.db.get('config','user')||this.cfg;this.lang=this.cfg.lang
 this.cfg.review=[0,1].map(i=>{const n=this.cfg.review?.[i];return Number.isInteger(n)&&n>0&&n<=500?n:50})
 if(![1,2,3,4,5].includes(this.cfg.ratio))this.cfg.ratio=3
 this.cfg.voice=preferences(this.cfg.voice)
 this.reader=new Reader(this.cfg.voice,t=>this.zone.run(()=>this.msg(t)),()=>this.zone.run(()=>{}))
 this.days=Object.fromEntries((await this.db.getAll('days')).map(d=>[d.id,d]))
 const tx=this.db.transaction('logs','readwrite');await tx.store.delete(IDBKeyRange.upperBound(Date.now()-90*86400000));await tx.done
 await this.load();this.ready=true
 document.addEventListener('visibilitychange',()=>{if(document.hidden)this.reader.stop();if(!document.hidden&&this.ready&&!this.busy&&this.page===0&&!this.show&&!this.mode)this.refresh()})
 }catch(e){this.notice='無法讀取教材或本機資料庫，請確認有網路並允許網站儲存資料後重試。';console.error(e)}
 }
 async load(){
 this.state.clear()
 const tx=this.db.transaction('progress')
 let from
 while(true){
 const batch=await tx.store.getAll(from,1000)
 for(const row of batch)if(this.map.has(row.id))this.state.set(row.id,row)
 if(batch.length<1000)break
 from=IDBKeyRange.lowerBound(batch[batch.length-1].id,true)
 }
 await this.refresh()
 }
 async save(){await this.db.put('config',this.cfg,'user')}
 async navTo(p){if(this.busy)return;this.reader.stop();if(this.page!==p)this.cur=null;this.page=p;this.queue=[];this.mode='';this.query='';this.filter='全部';this.quiz=false;await this.refresh();scrollTo(0,0)}
 async change(l,level=''){this.cycle=0;this.cfg.lang=this.lang=l;if(level)this.cfg.levels[l]=level;await this.save();await this.navTo(this.page)}
 async refresh(){
 this.today=day();this.date=new Intl.DateTimeFormat('zh-TW',{month:'long',day:'numeric',weekday:'long'}).format(new Date())
 this.week=Array.from({length:7},(_,i)=>{let id=day(i-6);return {id,label:'日一二三四五六'[new Date(id+'T12:00').getDay()],n:this.days[id]?.answers||0}})
 this.streak=0;for(let i=this.days[this.today]?0:-1;this.days[day(i)];i--)this.streak++
 this.pool=this.words.filter(w=>w[4].includes(this.level))
 const now=Date.now(),due=[]
 let earliest=Infinity,first
 for(const w of this.pool){
   const at=this.state.get(w[0])?.due
   if(at<=now){due.push(w);if(at<earliest){earliest=at;first=w}}
 }
 this.due=due.length
 this.find()
 this.wrongs=this.pool.filter(w=>this.state.get(w[0])?.wrong)
 this.stars=this.pool.filter(w=>this.state.get(w[0])?.fav)
 const fresh=this.done<this.goal?this.pool.find(w=>!this.state.get(w[0])?.card):undefined
 const next=this.study==='只學新字'?fresh:this.study==='到期複習'?first:this.cycle===0?fresh||first:first||fresh
 this.present(this.mode?this.queue.shift():next)
 if(this.page===3){const u=(await navigator.storage?.estimate?.())?.usage;this.size=u?(u/1048576).toFixed(1)+' MB':'瀏覽器未提供估算'}
 }
 present(w){
 this.reader.stop()
 const auto=w&&this.page===0&&this.cfg.voice.auto&&!document.hidden&&(this.cur!==w||this.mode||!this.ready)
 this.cur=w;this.accents=patterns(w)
 if(auto)this.speak(w)
 this.show=false;this.picked='';this.lastOpened=Date.now()
 if(w&&this.quiz){const a=new Set([w[3]]);while(a.size<4)a.add(this.pool[Math.floor(Math.random()*this.pool.length)][3]);this.options=[...a].sort(()=>Math.random()-.5)}
 }
 practice(list,mode,quiz=false){if(!list.length)return this.msg('這個清單目前沒有單字');this.page=0;this.mode=mode;this.queue=list.slice(0,50);this.quiz=quiz;this.present(this.queue.shift());scrollTo(0,0)}
 shuffle(){this.practice([...this.pool].sort(()=>Math.random()-.5).slice(0,10),'隨機測驗',true)}
 pick(a){this.picked=a;this.show=true}
 async bookmark(w){
 let id=w[0],old=this.state.get(id)||{id},p={...old,fav:!old.fav}
 await this.db.put('progress',p);this.state.set(id,p);this.find(false);if(this.offset>=this.results.length)this.offset=Math.max(0,this.offset-30)
 }
 speak(w,slow=false){this.reader.speak(w,slow)}
 async grade(g){
 if(this.busy||!this.cur)return
 this.busy=true
 try{
 const now=new Date(),id=this.cur[0],old=this.state.get(id)||{id},card=engine.next(old.card||createEmptyCard(now),now,g).card
 const p={...old,card,due:+card.due,wrong:g===1}
 const key=day(),d=structuredClone(this.days[key]||{id:key,fresh:[0,0],answers:0,correct:0})
 if(!old.card)d.fresh[this.lang]++
 else{d.review??=[0,0];d.review[this.lang]++}
 d.answers++;if(g>1)d.correct++
 const tx=this.db.transaction(['progress','days','logs'],'readwrite')
 tx.objectStore('progress').put(p);tx.objectStore('days').put(d);tx.objectStore('logs').put({id,g},+now)
 await tx.done;this.state.set(id,p);this.days[key]=d
 if(!this.mode&&this.study==='混合學習')this.cycle=old.card?(this.cycle+1)%(this.cfg.ratio+1):1
 await this.refresh()
 }catch(e){this.msg('儲存失敗，請確認裝置空間後重試');console.error(e)}finally{this.busy=false}
 }
 status(w){const p=this.state.get(w[0]);return !p?.card?'未學習':p.wrong?'錯題':p.card.stability>=30?'已熟練':'學習中'}
 find(reset=true){if(reset)this.offset=0;const q=this.query.toLowerCase().trim();this.results=this.pool.filter(w=>(!q||w.slice(1,4).join(' ').toLowerCase().includes(q))&&(this.filter==='全部'||this.status(w)===this.filter||(this.filter==='收藏'&&this.state.get(w[0])?.fav)))}
 async backup(){
 const out={version:1,config:this.cfg,progress:await this.db.getAll('progress'),days:Object.values(this.days),logs:[]}
 const tx=this.db.transaction('logs');for(let c=await tx.store.openCursor();c;c=await c.continue())out.logs.push([c.key,c.value])
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}));a.download='Kotoba-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);this.cfg.backup=day();await this.save();this.msg('已建立備份，請確認檔案已儲存')
 }
 async restore(input){
 try{const data=JSON.parse(await input.files[0].text());const {config,progress,days,logs}=data
 if(data.version!==1||![0,1].includes(config.lang)||![0,1].every(i=>this.levels[i].includes(config.levels[i])&&Number.isInteger(config.goal[i])&&config.goal[i]>=1&&config.goal[i]<=100)||!Array.isArray(logs)||!Array.isArray(progress)||!Array.isArray(days)||days.some(d=>!/^\d{4}-\d\d-\d\d$/.test(d.id)||!Array.isArray(d.fresh)||!Number.isFinite(d.answers))||progress.some(p=>typeof p.id!=='string'||p.card&&(!Number.isFinite(p.due)||!Number.isFinite(p.card.stability)||!Number.isFinite(Date.parse(p.card.last_review)))))throw Error()
 for(const p of progress)if(p.card){p.card.due=new Date(p.due);p.card.last_review=new Date(p.card.last_review)}
 if(!confirm('使用備份中的 '+progress.length+' 筆紀錄取代目前進度？'))return
 const tx=this.db.transaction(['progress','days','logs','config'],'readwrite')
 try{for(let s of ['progress','days','logs'])tx.objectStore(s).clear()
 for(let p of progress)tx.objectStore('progress').put(p)
 for(let d of days)tx.objectStore('days').put(d)
 for(let [k,v] of logs)tx.objectStore('logs').put(v,k)
 tx.objectStore('config').put(config,'user')}catch{tx.abort();throw Error()}
 await tx.done;location.reload()
 }catch{this.msg('還原失敗，請確認為有效的詞日備份檔')}finally{input.value=''}
 }
 reverse=(a,b)=>b.key.localeCompare(a.key)
 setGoal(i,e){e.value=this.cfg.goal[i]=Math.max(1,Math.min(100,Math.floor(+e.value)||20));this.save()}
 async persist(){this.msg(await navigator.storage?.persist?.()?"已允許持久儲存，仍請定期備份":"瀏覽器未允許持久儲存，請定期匯出備份")}
 async clearCache(){if(!navigator.onLine)return this.msg('請連上網路後再更新教材');if('caches' in window){for(const k of await caches.keys())if(k.startsWith('kotoba-'+new URL('./',location.href).href))await caches.delete(k);await (await navigator.serviceWorker.getRegistration())?.unregister();location.reload()}}
}
bootstrapApplication(App)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)
