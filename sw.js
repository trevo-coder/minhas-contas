importScripts('./logic.js');
var CACHE='contas-v15',SHELL=['./','./index.html','./app.js?v=14','./logic.js?v=14','./manifest.webmanifest','./img/nubank.svg','./img/bradesco.svg','./img/mercadopago.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(CACHE).then(function(x){x.put(e.request,c);});return r;}).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match('./index.html');});}));
});
function show(t,b,tag){return self.registration.showNotification(t,{body:b,tag:tag,icon:'./icon-192.png',badge:'./icon-192.png',data:{url:'./'}});}
self.addEventListener('push',function(e){var d={};try{d=e.data.json();}catch(x){}e.waitUntil(self.registration.showNotification(d.title||'Minhas Contas',{body:d.body||'',tag:d.tag,icon:'./icon-192.png',badge:'./icon-192.png',data:{url:'./'}}));});
self.addEventListener('periodicsync',function(e){if(e.tag==='check-bills')e.waitUntil(Logic.checkAndNotify(show));});
self.addEventListener('message',function(e){if(e.data==='check')e.waitUntil(Logic.checkAndNotify(show));});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(cs){if(cs.length)return cs[0].focus();return self.clients.openWindow('./');}));
});
