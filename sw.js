/* версія 3797775e */
/* гра лежить частинами: сторінка й дані окремо. Старий кеш, де все було одним файлом на 80 МБ, стираємо: на айфоні він валив сторінку */
const A='shtam-7';
const lean=async()=>{for(const k of await caches.keys())if(k!==A&&k.startsWith('shtam-'))await caches.delete(k)};
self.addEventListener('install',()=>self.skipWaiting());
/* нова версія: стару сторінку забуваємо, частини даних лишаються. Якщо в когось стара сторінка застрягла без частин, відкриваємо їй свіжу */
self.addEventListener('activate',e=>e.waitUntil((async()=>{let stuck=(await caches.keys()).some(k=>k!==A&&k.startsWith('shtam-'));await lean();const c=await caches.open(A),h=await c.match('./');if(h){try{const t=await h.text(),L=[...new Set(t.match(/d\/[0-9a-f]{10}\.bin/g)||[])];for(const f of L)if(!await c.match(f)){stuck=true;break}}catch(_){}await c.delete('./')}await self.clients.claim();
 if(stuck)for(const w of await self.clients.matchAll({type:'window'})){try{w.navigate(w.url).catch(()=>{})}catch(_){}}})()));
/* сторінку в кеш кладе сама гра, коли вже повністю завантажилась: недокачане ніколи не зберігається */
async function page(){const c=await caches.open(A),h=await c.match('./');if(h)return h;return fetch(new Request('./',{cache:'no-store'}))}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('version.json')||u.searchParams.has('up'))return;
 if(e.request.mode==='navigate'){const s=new URL(self.registration.scope).pathname;if(u.pathname!==s&&u.pathname!==s+'index.html')return;return e.respondWith(page())}
 e.respondWith((async()=>{const c=await caches.open(A),h=await c.match(e.request,{ignoreSearch:true});if(h)return h;const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(e.request,r.clone()).catch(()=>{}));return r})())});
