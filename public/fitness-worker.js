// Only immutable assets and the SPA shell. Never cache API responses.
const cacheName='fitness-shell-v1'
self.addEventListener('message',event=>{
if(!Array.isArray(event.data))return
const assets=event.data.map(path=>new URL(path,self.location.origin)).filter(url=>url.origin===self.location.origin&&url.pathname.startsWith('/assets/'))
event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(['/cook-book/workouts',...assets])))
})
self.addEventListener('fetch',event=>{
const url=new URL(event.request.url)
if(url.origin!==self.location.origin||event.request.method!=='GET')return
if(url.pathname==='/cook-book/workouts'||url.pathname.startsWith('/assets/')){
event.respondWith(fetch(event.request).catch(async()=>await (await caches.open(cacheName)).match(url.pathname)||Response.error()))
}
})
