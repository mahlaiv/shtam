/* версія 8e71a9bd */
/* гра лежить частинами: сторінка й дані окремо. Старий кеш, де все було одним файлом на 80 МБ, стираємо: на айфоні він валив сторінку */
const A='shtam-7';
const lean=async()=>{for(const k of await caches.keys())if(k!==A&&k.startsWith('shtam-'))await caches.delete(k)};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{const was=(await caches.keys()).some(k=>k!==A&&k.startsWith('shtam-'));await lean();await self.clients.claim();
 if(was)for(const w of await self.clients.matchAll({type:'window'})){try{w.navigate(w.url).catch(()=>{})}catch(_){}}})()));
async function page(e){const c=await caches.open(A),h=await c.match('./');if(h)return h;
 const r=await fetch(new Request('./',{cache:'no-store'}));if(r.ok)e.waitUntil(c.put('./',r.clone()).catch(()=>c.delete('./')));return r}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('version.json')||u.searchParams.has('up'))return;
 if(e.request.mode==='navigate'){const s=new URL(self.registration.scope).pathname;if(u.pathname!==s&&u.pathname!==s+'index.html')return;return e.respondWith(page(e))}
 e.respondWith((async()=>{const c=await caches.open(A),h=await c.match(e.request,{ignoreSearch:true});if(h)return h;const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(e.request,r.clone()).catch(()=>{}));return r})())});
