const C='aldar-v4';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['/','/img/logo.webp','/icon-192.png'])).catch(()=>{}));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url); if(u.origin!==location.origin) return;
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(C).then(c=>c.put(u.pathname,cp)); } return res; })
      .catch(()=>caches.match(u.pathname).then(m=>m||caches.match('/'))));
    return;
  }
  if(/\.(webp|png|jpe?g|svg|ico)$/i.test(u.pathname)){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(C).then(c=>c.put(r,cp)); } return res; })));
  }
});
// Push мэдэгдэл (Firebase Cloud Messaging): {notification:{title,body}, data:{link}}
self.addEventListener('push',e=>{
  let d={}; try{ d=e.data?e.data.json():{}; }catch(_){ d={notification:{body:e.data&&e.data.text()}}; }
  const n=d.notification||{}, data=d.data||{};
  e.waitUntil(self.registration.showNotification(n.title||'Алдар Таеквондо',{body:n.body||'',icon:'/icon-192.png',badge:'/icon-192.png',data:{link:data.link||(d.fcmOptions&&d.fcmOptions.link)||'/'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close(); const link=(e.notification.data&&e.notification.data.link)||'/';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{ for(const w of ws){ if('focus' in w){ w.navigate(link).catch(()=>{}); return w.focus(); } } return clients.openWindow(link); }));
});
