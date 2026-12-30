// เก็บข้อมูลในเครื่อง (localStorage) + สำรอง/กู้คืน + แจ้งอัปเดต
const APP_VERSION='1.0.0',APP_NEWS='เวอร์ชันแรกที่ติดตั้งลงหน้าจอโฮมได้';
const localDB=(()=>{
  const KEY='stock-entries-v1',subs=[];
  const read=()=>{const s=localStorage.getItem(KEY);return s?JSON.parse(s):{}};
  const fire=()=>{const all=read();subs.forEach(f=>f({docs:Object.entries(all).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}}))};
  const write=o=>{localStorage.setItem(KEY,JSON.stringify(o));fire()};
  addEventListener('storage',e=>{if(e.key===KEY)fire()});
  const doc=id=>({set:async d=>write({...read(),[id]:d}),delete:async()=>{const o=read();delete o[id];write(o)}});
  const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  return{read,write,doc:p=>doc(p.split('/')[1]),collection:()=>({doc:()=>doc(newId()),onSnapshot(f,err){subs.push(f);try{fire()}catch(e){err?.(e)}}})};
})();
const checkBackup=t=>{
  const b=JSON.parse(t);if(b?.app!=='stock-note'||!b.entries||typeof b.entries!=='object')throw 0;
  const ok={};
  for(const[id,e]of Object.entries(b.entries)){
    if(!/^[\w-]{1,80}$/.test(id)||id==='__proto__'||!e||typeof e.owner!=='string'||!e.owner||typeof e.item!=='string'||!e.item||!Number.isFinite(e.qty)||e.qty<0||!['in','out','count'].includes(e.kind)||!/^\d{4}-\d\d-\d\d$/.test(e.date)||!Number.isFinite(e.at))throw 0;
    ok[id]={owner:e.owner,item:e.item,qty:e.qty,kind:e.kind,date:e.date,at:e.at,unit:String(e.unit??''),memo:String(e.memo??'')};
  }
  return ok;
};
function setupLocal(toast,iso){
  const $=i=>document.getElementById(i);
  navigator.storage?.persist?.().catch(()=>{});
  $('ver').textContent='เวอร์ชัน '+APP_VERSION;
  $('backup').onclick=async()=>{
    const name='stock-backup-'+iso()+'.json',f=new File([JSON.stringify({app:'stock-note',v:1,entries:localDB.read()},null,1)],name,{type:'application/json'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){
      try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  };
  $('restore').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    let add;try{add=checkBackup(await f.text())}catch{return toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้')}
    const old=localDB.read();
    try{localDB.write({...old,...add});toast(`กู้คืนแล้ว ${Object.keys(add).length} รายการ`,async()=>localDB.write(old))}catch{toast('กู้คืนไม่สำเร็จ ข้อมูลเดิมยังอยู่')}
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
