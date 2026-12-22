// Immer zuerst aus dem Netz (so kommen Updates an), ohne Netz aus dem Speicher
const C='blastisle-2',F=['./','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','../joel.html','../vendor/three-r128.min.js','../vendor/pixelify-sans-latin-500-normal.woff2','../vendor/pixelify-sans-latin-700-normal.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('blastisle-')&&n!=C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!='GET'||!e.request.url.startsWith(self.location.origin))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}))));
});
