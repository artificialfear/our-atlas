// Everything lives on this device first (IndexedDB), then syncs to the shared Drive folder when connected.
// Records: place {id,t:'place',on,when,note} · pin {id,t:'pin',region,name,lat,lon,when,note} · photo {id,t:'photo',of}
// Each has u (last edit, ms) and del. Photos are separate records so both people can add at once.
export const recs=new Map();const blobs=new Map(),dirty=new Set();let db=null,subs=[],timer=0,busy=false,again=false;
export const status={mode:'local',msg:'Saved on this device only'};
export const onChange=f=>subs.push(f);const emit=()=>subs.forEach(f=>f());
const tx=(s,m,f)=>new Promise((ok,no)=>{if(!db)return ok();const t=db.transaction(s,m),r=f(t.objectStore(s));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)});
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){return null}};
export let persistent=true;
export async function open(){
 try{db=await new Promise((ok,no)=>{const r=indexedDB.open('our-atlas',1);r.onupgradeneeded=()=>{r.result.createObjectStore('recs',{keyPath:'id'});r.result.createObjectStore('blobs')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  for(const r of await tx('recs','readonly',s=>s.getAll())||[]){recs.set(r.id,r);if(r.dirty)dirty.add(r.id)}}catch(e){db=null;persistent=false;status.msg='This browser won\u2019t save anything after you close it'}
 if(api()&&key())sync();else if(api())setStatus('off','Not connected yet');
 addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden){active=Date.now();sync();tick()}});for(const e of['pointerdown','keydown'])addEventListener(e,()=>{const idle=Date.now()-active>BUSY;active=Date.now();if(idle)sync()},{passive:true});tick()}
// How often to look for the other phone's changes: every few seconds while either person is doing something, slower when idle.
const BUSY=180000;let active=Date.now(),next=0;
function tick(){clearTimeout(next);const q=Date.now()-active;next=setTimeout(async()=>{if(!document.hidden)await sync();tick()},q<BUSY?3000:q<900000?15000:60000)}
export async function put(r){r={...recs.get(r.id),...r,u:Math.max(Date.now(),(recs.get(r.id)?.u||0)+1),dirty:1};recs.set(r.id,r);dirty.add(r.id);emit();
 try{await tx('recs','readwrite',s=>s.put(r))}catch(e){setStatus(status.mode,'This device is out of storage space')}
 clearTimeout(timer);active=Date.now();timer=setTimeout(sync,150);return r}
export const get=id=>{const r=recs.get(id);return r&&!r.del?r:null};
export const all=t=>[...recs.values()].filter(r=>r.t===t&&!r.del);
export const photosOf=id=>all('photo').filter(p=>p.of===id).sort((a,b)=>(a.at||0)-(b.at||0));
export const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export async function addPhoto(of,file){
 const url=URL.createObjectURL(file),im=new Image();
 try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('That file isn\u2019t a photo this browser can open.'));im.src=url});
  const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.84)),id=uid('ph-');blobs.set(id,b);await tx('blobs','readwrite',s=>s.put(b,id));await put({id,t:'photo',of,at:Date.now(),up:0});return id}finally{URL.revokeObjectURL(url)}}
const wait=new Map();
export function photo(id){if(blobs.has(id))return Promise.resolve(blobs.get(id));if(wait.has(id))return wait.get(id);
 const p=(async()=>{let b=await tx('blobs','readonly',s=>s.get(id));if(!b&&api()&&key()){const r=await call({action:'getPhoto',id});const s=atob(r.data),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);b=new Blob([a],{type:'image/jpeg'});tx('blobs','readwrite',s=>s.put(b,id)).catch(()=>{})}if(!b)throw Error('missing');blobs.set(id,b);return b})().finally(()=>wait.delete(id));wait.set(id,p);return p}
// ---- sync ----
export const api=()=>{const q=new URLSearchParams(location.search).get('api');if(q&&/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(q))return q;return window.ATLAS_API||''};
export const key=()=>LS('atlas-key')||'';
const setStatus=(m,t)=>{if(status.mode===m&&status.msg===t)return;status.mode=m;status.msg=t;emit()};
async function call(o,ms=25000){const ab=new AbortController(),tm=setTimeout(()=>ab.abort(),ms);let r;try{r=await fetch(api(),{signal:ab.signal,method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({...o,key:key()})});r=await r.json()}finally{clearTimeout(tm)}const j=r;if(!j.ok){const e=Error(j.error||'Sync failed');e.code=j.code;throw e}return j}
export async function connect(k){LS('atlas-key',k.trim());LS('atlas-rev',null);await sync();return status.mode==='on'}
const b64=b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(b)});
export async function sync(){
 if(!api()||!key())return;if(busy){again=true;return}busy=true;
 try{
  // Scratches and notes go first; photos upload on their own so they never hold anything up. A photo is announced once its file is there.
  const sent=[...dirty].map(id=>recs.get(id)).filter(r=>r.t!=='photo'||r.up||r.del),j=await call({action:'sync',since:+(LS('atlas-rev')||0),recs:sent.map(({dirty,...r})=>r)});let changed=false;
  for(const s of sent){const n=recs.get(s.id);if(n.u===s.u){delete n.dirty;dirty.delete(n.id);await tx('recs','readwrite',o=>o.put(n))}}
  for(const r of j.recs){const m=recs.get(r.id);if(!m||r.u>m.u){recs.set(r.id,r);dirty.delete(r.id);changed=true;await tx('recs','readwrite',o=>o.put(r))}}
  if(changed){active=Date.now();emit()}
  LS('atlas-rev',String(j.rev));setStatus('on','Shared with both of you');sendPhotos()
 }catch(e){if(e.code==='key'){LS('atlas-key',null);setStatus('off','That passcode didn\u2019t work')}else setStatus('err','Offline. Changes are saved here and will send later')}
 busy=false;if(again){again=false;sync()}}
let sending=false;
async function sendPhotos(){if(sending)return;sending=true;try{for(const r of[...recs.values()])if(r.t==='photo'&&!r.up&&!r.del){await call({action:'putPhoto',id:r.id,data:await b64(await photo(r.id))},90000);const m=recs.get(r.id);if(m.del)continue;const n={...m,up:1,dirty:1};recs.set(r.id,n);dirty.add(r.id);await tx('recs','readwrite',s=>s.put(n));sync()}}catch(e){/* tried again on the next sync */}sending=false}
