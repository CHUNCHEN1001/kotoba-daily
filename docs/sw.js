const prefix='kotoba-'+self.registration.scope, key=prefix+'1798512405415',files=["./","./192.png","./512.png","./ECDICT.txt","./NOTICE.md","./app.js","./hills.svg","./icon.svg","./index.html","./manifest.webmanifest","./sources.html","./style.css","./words.json"];
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}
