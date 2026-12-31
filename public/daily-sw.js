const CACHE='ourdays-daily-receipts-v1';
const receiptURL=kind=>new URL('daily-receipt-'+kind,self.location.href).href;
async function record(kind,receipt){try{const cache=await caches.open(CACHE);await cache.put(receiptURL(kind),new Response(JSON.stringify(receipt),{headers:{'Content-Type':'application/json'}}));}catch{}}
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='daily-receipt-version')e.ports[0]?.postMessage({version:1})});
self.addEventListener('push',e=>e.waitUntil((async()=>{
 let p={};try{p=e.data.json()||{}}catch{}
 const tag=typeof p.tag==='string'?p.tag:'',kind=tag.startsWith('test-')?'test':'daily';
 const receipt={tag,receivedAt:Date.now(),displayedAt:null,error:null};
 await record(kind,receipt);
 const title=typeof p.title==='string'&&p.title?p.title:'우리의 하루';
 const options={body:typeof p.body==='string'&&p.body?p.body:'새로운 변경사항이 있어요',tag:tag||undefined};
 try{
  try{await self.registration.showNotification(title,{...options,icon:new URL('icon.svg',self.location.href).href})}
  catch{await self.registration.showNotification(title,options)}
  receipt.displayedAt=Date.now();
 }catch(err){receipt.error=String(err?.name||'NotificationError').slice(0,100)}
 await record(kind,receipt);
})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./',self.location.href).href))});

