/* SprawdźKurs: service worker tylko do powiadomień o zmianie kursu (alerty.js). Nie zapisuje stron w pamięci. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(_){d={b:e.data?e.data.text():''}}
  const t=d.t||'SprawdźKurs: zmiana kursu';
  e.waitUntil(self.registration.showNotification(t,{body:d.b||'',data:{u:d.u||'/alerty.html'},tag:d.g||undefined,renotify:!!d.g,icon:'/ikona-192.png',badge:'/ikona-192.png',lang:'pl'}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const u=new URL((e.notification.data&&e.notification.data.u)||'/',self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if(c.url===u&&'focus' in c)return c.focus()}
    return self.clients.openWindow(u);
  }));
});
