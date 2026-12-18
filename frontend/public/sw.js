const CACHE='statskill-shell-v1';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(['/','/index.html'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(u.origin!==location.origin||u.pathname.startsWith('/api/')||event.request.method!=='GET')return;
 if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));
 else if(u.pathname.startsWith('/assets/'))event.respondWith(caches.open(CACHE).then(async c=>{const saved=await c.match(event.request);if(saved)return saved;const r=await fetch(event.request);if(r.ok)c.put(event.request,r.clone());return r}));
});
