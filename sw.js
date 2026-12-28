const version='locale-local-v5'
const engine=['./portable5.js','./translator.js','./packs5.json','./translator-worker.js','./bergamot-translator-worker.js','./bergamot-translator-worker.wasm']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const r=await fetch('./',{cache:'reload'})
 if(!r.ok||r.redirected||!(await r.clone().text()).includes('一键初始化语言包'))throw Error()
 const cache=await caches.open(version);await cache.addAll(engine);await cache.put('./',r);await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url)
 if(engine.some(k=>new URL(k,self.location.href).href===u.href)){
 event.respondWith(caches.open(version).then(async c=>await c.match(event.request)||fetch(event.request)))
 return
 }
 if(event.request.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!==new URL('./',self.location.href).pathname)return
 event.respondWith((async()=>{
 const cache=await caches.open(version)
 try{
 let r=await fetch(event.request)
 if(r.ok&&!r.redirected&&(await r.clone().text()).includes('一键初始化语言包'))await cache.put('./',r.clone()).catch(()=>{})
 return r
 }catch{return (await cache.match('./'))||Response.error()}
 })())
})
