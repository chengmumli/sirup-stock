// เก็บข้อมูลในเครื่อง (localStorage) + สำรอง/กู้คืน + แจ้งอัปเดต
const APP_VERSION='1.1.0',APP_NEWS='ใส่เวลาและแนบรูปหลักฐานได้';
const localDB=(()=>{
  const KEY='stock-entries-v1',subs=[];
  const read=()=>{const s=localStorage.getItem(KEY);return s?JSON.parse(s):{}};
  const fire=()=>{const all=read();subs.forEach(f=>f({docs:Object.entries(all).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}}))};
  const write=o=>{localStorage.setItem(KEY,JSON.stringify(o));fire();dispatchEvent(new Event('stock-change'))};
  addEventListener('storage',e=>{if(e.key===KEY)fire()});
  const doc=id=>({set:async d=>write({...read(),[id]:d}),delete:async()=>{const o=read();delete o[id];write(o)}});
  const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  return{read,write,doc:p=>doc(p.split('/')[1]),collection:()=>({doc:()=>doc(newId()),onSnapshot(f,err){subs.push(f);try{fire()}catch(e){err?.(e)}}})};
})();
// รูปหลักฐานเก็บใน IndexedDB
const localPics=(()=>{
  let dbp;
  const open=()=>dbp??=new Promise((ok,no)=>{const q=indexedDB.open('stock-photos',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>ok(q.result);q.onerror=()=>{dbp=null;no(q.error)}});
  const run=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('p',mode),q=fn(t.objectStore('p'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
  const get=async id=>{const b=await run('readonly',s=>s.get(id));if(!b)throw 0;return new Blob([b],{type:'image/jpeg'})};
  const save=async(id,blob)=>{const b=await blob.arrayBuffer();await run('readwrite',s=>s.put(b,id))};
  return{get,save,put:async b=>{const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);await save(id,b);return id},url:async id=>URL.createObjectURL(await get(id)),del:id=>run('readwrite',s=>s.delete(id)),keys:()=>run('readonly',s=>s.getAllKeys())};
})();
const toData=b=>new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});
const fromData=d=>{const m=/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(d);if(!m)throw 0;return new Blob([Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'})};
const checkBackup=b=>{
  if(b?.app!=='stock-note'||!b.entries||typeof b.entries!=='object')throw 0;
  const ok={};
  for(const[id,e]of Object.entries(b.entries)){
    if(!/^[\w-]{1,80}$/.test(id)||id==='__proto__'||!e||typeof e.owner!=='string'||!e.owner||typeof e.item!=='string'||!e.item||!Number.isFinite(e.qty)||e.qty<0||!['in','out','count'].includes(e.kind)||!/^\d{4}-\d\d-\d\d$/.test(e.date)||!Number.isFinite(e.at))throw 0;
    ok[id]={owner:e.owner,item:e.item,qty:e.qty,kind:e.kind,date:e.date,at:e.at,unit:String(e.unit??''),memo:String(e.memo??''),time:/^\d\d:\d\d$/.test(e.time)?e.time:'',photos:Array.isArray(e.photos)?e.photos.filter(p=>/^p[\w-]{1,79}$/.test(p)).slice(0,6):[]};
  }
  return ok;
};
const checkPhotos=b=>Object.entries(b.photos||{}).map(([id,d])=>{if(!/^p[\w-]{1,79}$/.test(id))throw 0;return[id,fromData(d)]});
function setupLocal(toast,iso,clean){
  const $=i=>document.getElementById(i);
  navigator.storage?.persist?.().catch(()=>{});
  $('ver').textContent='เวอร์ชัน '+APP_VERSION;
  // เตรียมไฟล์ก่อน แล้วให้กดอีกครั้งเพื่อส่งออก เพราะ iPhone เปิดหน้าแชร์ได้เฉพาะตอนเพิ่งกดปุ่ม
  let ready=null;const label=t=>$('backup').textContent=t;
  addEventListener('stock-change',()=>{ready=null;label('สำรองข้อมูล')});
  $('backup').onclick=async()=>{
    const name='stock-backup-'+iso()+'.json';let lost=0;
    if(!ready){
      $('backup').disabled=true;label('กำลังเตรียมไฟล์');
      try{
        const entries=localDB.read(),ids=[...new Set(Object.values(entries).flatMap(e=>e.photos||[]))],parts=['{"app":"stock-note","v":2,"entries":',JSON.stringify(entries),',"photos":{'];let n=0;
        for(const id of ids){try{const d=await toData(await localPics.get(id));parts.push(n++?',':'',JSON.stringify(id),':',JSON.stringify(d))}catch{lost++}}
        parts.push('}}');ready=new File(parts,name,{type:'application/json'});
        if(lost)toast('มี '+lost+' รูปที่อ่านไม่ได้ จึงไม่อยู่ในไฟล์สำรอง');
        if(ids.length){label('ไฟล์พร้อมแล้ว กดเพื่อเก็บ');return}
      }catch{label('สำรองข้อมูล');return toast('เตรียมไฟล์สำรองไม่สำเร็จ')}finally{$('backup').disabled=false}
    }
    const f=ready;ready=null;label('สำรองข้อมูล');
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){
      try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  };
  $('restore').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    let add,ph;try{const b=JSON.parse(await f.text());add=checkBackup(b);ph=checkPhotos(b)}catch{return toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้')}
    const old=localDB.read();
    const mine=[];
    try{const have=new Set(await localPics.keys());for(const[id,b]of ph)if(!have.has(id)){await localPics.save(id,b);mine.push(id)}
      localDB.write({...old,...add});toast(`กู้คืนแล้ว ${Object.keys(add).length} รายการ`,async()=>{localDB.write(old);clean(mine)})}catch{clean(mine);toast('กู้คืนไม่สำเร็จ ข้อมูลเดิมยังอยู่')}
  };
  const seen=localStorage.getItem('stock-version');
  if(seen&&seen!==APP_VERSION)toast(`อัปเดตแล้ว (เวอร์ชัน ${APP_VERSION}) ${APP_NEWS}`);
  try{localStorage.setItem('stock-version',APP_VERSION)}catch{}
  if(!('serviceWorker'in navigator))return;
  const had=!!navigator.serviceWorker.controller;let going=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!going){going=true;location.reload()}});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    const show=()=>{if(r.waiting&&navigator.serviceWorker.controller){$('upd').hidden=false;$('updB').onclick=()=>r.waiting?.postMessage('go')}};
    show();r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',show));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})});
  }).catch(()=>{});
}
