/* версія 4e29b9e7 */
const A='shtam-app';
const old=async()=>{for(const k of await caches.keys())if(k!==A){const r=await (await caches.open(k)).match('./',{ignoreSearch:true})||await (await caches.open(k)).match('index.html',{ignoreSearch:true});if(r)return r}};
const clean=async()=>{for(const k of await caches.keys())if(k!==A&&k.startsWith('shtam-'))await caches.delete(k)};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();const c=await caches.open(A);
 /* перехід зі старого способу: відкрита стара сторінка сама перезавантажиться в нову */
 if(!await c.match('./'))for(const w of await self.clients.matchAll({type:'window'})){try{w.navigate(w.url).catch(()=>{})}catch(_){}}})()));
async function page(e){const c=await caches.open(A),h=await c.match('./');if(h)return h;
 try{const t=new AbortController(),i=setTimeout(()=>t.abort(),9000),r=await fetch(new Request('./',{cache:'no-store',signal:t.signal}));clearTimeout(i);if(!r.ok)throw 0;const s=r.clone();e.waitUntil(c.put('./',s).then(clean).catch(()=>c.delete('./')));return r}
 catch(_){return await old()||Response.error()}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('version.json')||u.searchParams.has('up'))return;
 if(e.request.mode==='navigate')return e.respondWith(page(e));
 e.respondWith((async()=>{const c=await caches.open(A),h=await c.match(e.request,{ignoreSearch:true});if(h)return h;try{const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(e.request,r.clone()));return r}catch(x){return await caches.match(e.request,{ignoreSearch:true})||Response.error()}})())});
