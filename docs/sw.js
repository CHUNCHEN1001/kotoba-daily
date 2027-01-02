const prefix='kotoba-'+self.registration.scope, key=prefix+'1798895524575',files=["./","./192.png","./512.png","./ACML.txt","./ECDICT.txt","./Flite.txt","./NOTICE.md","./UniDic.txt","./app.js","./hills.svg","./icon.svg","./index.html","./manifest.webmanifest","./sources.html","./style.css","./voices.html","./words.json"];
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}
