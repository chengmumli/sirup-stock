// เพิ่มเลขนี้ทุกครั้งที่ปล่อยเวอร์ชันใหม่ ให้ตรงกับ APP_VERSION ใน local.js
const V='stock-note-1.1.0',FILES=['./','index.html','local.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='go')self.skipWaiting()});
// ลบเฉพาะแคชของแอปนี้ เพราะแอปอื่นบนโดเมนเดียวกันใช้ที่เก็บร่วมกัน
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('stock-note-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  const font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font)return;
  e.respondWith(caches.open(V).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:!font});if(hit)return hit;
    const r=await fetch(e.request);if(font&&(r.ok||r.type==='opaque'))c.put(e.request,r.clone());return r;
  }));
});
