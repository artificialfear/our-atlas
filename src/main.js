import {Globe,TINTS,v3,lonlat,dot} from './globe.js';import * as S from './store.js';import {Routes,loadSea,path} from './routes.js';import {makeTrips} from './trips.js';import * as snd from './sound.js';
const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches,wide=()=>innerWidth>=760;
const el=(t,o={},...k)=>{const e=document.createElement(t);for(const[a,b]of Object.entries(o))a in e&&a!=='list'?e[a]=b:e.setAttribute(a,b);e.append(...k.filter(x=>x!=null));return e};
const PIN='<svg viewBox="0 0 24 24"><path d="M12 21.5S5 14.6 5 9.6a7 7 0 0 1 14 0c0 5-7 11.9-7 11.9Z"/><circle cx="12" cy="9.6" r="2.4"/></svg>';
const icon=h=>{const s=el('span');s.innerHTML=h;s.style.cssText='display:flex;flex:none';return s};
let G,mode='look',cur=-1,open=null,vel=null,fly=null,flakes=[],idle=true,tick=0,coin=null,dis=null,pinRegion=null,onSpot=null,offSpot=null,R=null,TR=null,tsig='',odd=0,W=0,H=0;const fx=$('fx'),X=fx.getContext('2d');
const say=t=>{$('hint').textContent=t;$('hint').hidden=!t};
const setMode=m=>{mode=m;document.body.classList.toggle('busy',m!=='look'||!!open);$('rub').hidden=m!=='scratch';$('drop').hidden=m!=='pin'};
const label=r=>r.id==='C-268'?'Georgia (the country)':r.name;
(async()=>{
 S.onChange(refresh);
 try{const[r,b]=await Promise.all([fetch('assets/regions.json').then(r=>r.json()),fetch('assets/regions.bin').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()})]);G=new Globe($('gl'),r,b,{earth:'assets/earth.webp',relief:'assets/relief.webp'})}
 catch(e){console.error(e);$('count').textContent='The globe couldn\u2019t load. Reload the page, or try another browser.';return}
 R=new Routes(G);TR=makeTrips({G,R,S,$,el,icon,head,field,later,twice,photos,show,fold,calm,settle,flyTo,target,begin,flushNow,closeAll,spot,open:()=>open,drop:()=>{pend=null}});await S.open();size();loadSea().then(()=>{tsig='';refresh()}).catch(()=>{});G.view.d=G.homeD()*1.35;G.update();refresh();flyTo(-92,34,G.homeD(),1600);
 say(S.all('place').length?'':'Tap a place you\u2019ve been together, then rub off the gold');
 window.__atlas={G,S,get mode(){return mode},begin,finish,flyTo,R,TR,path,loadSea,get fly(){return fly}};requestAnimationFrame(loop)})();
addEventListener('resize',()=>{if(G)size()});
function size(){W=innerWidth;H=innerHeight;const d=Math.min(devicePixelRatio||1,2);fx.width=W*d;fx.height=H*d;X.setTransform(d,0,0,d,0,0);G.resize();if(!open&&mode==='look'&&!fly&&G.view.d>G.homeD())G.view.d=G.homeD();G.update()}
let usId='';function us(){const p=S.photosOf('logo').pop(),id=p?.id||'';if(id===usId)return;usId=id;if(!id){$('us').firstChild.src='assets/icon.png';return}S.photo(id).then(b=>{if(usId===id)$('us').firstChild.src=URL.createObjectURL(b)}).catch(()=>{usId=''})}
function refresh(){us(); // redraw from saved records (also runs when the other phone's changes arrive)
 const l=$('lnk');l.className='ic '+(S.status.mode==='local'?'':S.status.mode);l.setAttribute('aria-label','Sharing: '+S.status.msg);if(!G)return;
 let st=0,co=0;G.regions.forEach((r,i)=>{const on=!!S.get(r.id)?.on;if(on!==G.visited(i)&&!(dis&&dis.i===i))G.setVisited(i,on);if(on)r.kind==='state'?st++:r.kind==='country'&&co++});
 const T=S.all('trip'),k=T.map(t=>t.id+JSON.stringify(t.stops)).join();if(k!==tsig){tsig=k;R.set(T);R.pick(open?.trip)}
 $('count').textContent=`${st} of 50 states, ${co} other ${co===1?'country':'countries'}`;if(open?.id){if(!open.el.contains(document.activeElement))open.draw();else open.ph?.()}if(open?.sync)open.sync();G.dirty=true}
// ---- moving the camera ----
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
function target(){const s={x:0,y:0};if(open||mode==='scratch'){if(wide()&&open)s.x=205;else if(!wide()&&open)s.y=H*.28;else s.y=40}return s}
function flyTo(lon,lat,d,ms=1100,then){let dl=((lon-G.view.lon+540)%360+360)%360-180;vel=null;const a={...G.view},s={...G.shift},t=target(),far=Math.hypot(dl,lat-a.lat)/180;fly={t0:performance.now(),ms:calm?1:ms,step(k){const e=ease(k),hop=Math.sin(Math.PI*k)*Math.max(0,far*2.2-(Math.min(a.d,d)-1)*.3);G.view.lon=a.lon+dl*e;G.view.lat=a.lat+(lat-a.lat)*e;G.view.d=1+Math.exp(Math.log(a.d-1)*(1-e)+Math.log(d-1)*e)+Math.max(0,hop);G.shift.x=s.x+(t.x-s.x)*e;G.shift.y=s.y+(t.y-s.y)*e;G.update()},then}}
function flyRegion(i,then){const[lo,la]=lonlat(G.regions[i].c),t=target(),w=W-Math.abs(t.x)*2,h=H-Math.abs(t.y)*2-(open?60:210);flyTo(lo,Math.max(-85,Math.min(85,la)),G.fit(i,w,Math.max(180,h)),1200,then)}
const settle=()=>flyTo(G.view.lon,G.view.lat,Math.min(G.view.d,G.homeD()),500);
// ---- pointer: drag to spin, pinch/scroll to zoom, rub to scratch ----
const pts=new Map(),cv=$('gl');let down=null,pinch=null;
cv.addEventListener('pointerdown',e=>{if(!G)return;cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(document.activeElement!==document.body)document.activeElement.blur();idle=false;vel=null;if(fly&&mode!=='scratch')fly=null;
 if(pts.size===2){const[a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:G.view.d-1,m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};if(down)down.multi=true;return}
 const p=G.ray(e.clientX,e.clientY);down={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:0,t:performance.now(),p,rub:mode==='scratch'&&G.focus>=0&&!fly&&p&&close(p)};if(down.rub)rubTo(e.clientX,e.clientY)});
const close=p=>{const q=G.local(p);return dot(p,G.lc)>0&&q[0]>-.02&&q[0]<1.02&&q[1]>-.02&&q[1]<1.02&&(G.inside(G.focus,p)||edgeNear(p))};
const edgeNear=p=>{const s=24*G.perPx(),a=G.le,b=G.ln;return[[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]].some(([x,y])=>{const q=p.map((v,k)=>v+(a[k]*x+b[k]*y)*s),l=Math.hypot(...q);return G.inside(G.focus,q.map(v=>v/l))})};
cv.addEventListener('pointermove',e=>{if(!G)return;const x=e.clientX,y=e.clientY;
 if(mode==='scratch'&&e.pointerType==='mouse'){coin=[x,y];G.dirty=true}
 if(!pts.has(e.pointerId)){if(e.pointerType==='mouse'&&mode==='look'&&!fly){const p=G.ray(x,y),i=p?G.regionAt(p,8):-1;if(i!==G.U.uHover.value){G.U.uHover.value=i;G.dirty=true}cv.style.cursor=i>=0?'pointer':'grab'}return}
 pts.set(e.pointerId,[x,y]);
 if(pinch&&pts.size>=2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];zoom(1+pinch.z*pinch.d/Math.max(d,1));pan(m[0]-pinch.m[0],m[1]-pinch.m[1]);pinch.m=m;return}
 if(!down||down.multi)return;const dx=x-down.lx,dy=y-down.ly;down.moved=Math.max(down.moved,Math.hypot(x-down.x,y-down.y));
 if(down.rub){for(const c of(e.getCoalescedEvents?.()||[]).concat(e).slice(-8))rubTo(c.clientX,c.clientY)}else if(down.moved>5||down.go){down.go=1;pan(dx,dy);const t=performance.now();vel={x:dx,y:dy,t}}
 down.lx=x;down.ly=y});
const up=e=>{if(!pts.delete(e.pointerId))return;if(pts.size<2)pinch=null;const d=down;if(pts.size)return;down=null;if(!d||d.multi)return;if(vel&&performance.now()-vel.t>60)vel=null;if(e.type==='pointerup'&&d.moved<7&&performance.now()-d.t<600&&!d.rub)tap(d.x,d.y,d.p)};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{coin=null;if(G){G.U.uHover.value=-1;G.dirty=true}});
cv.addEventListener('wheel',e=>{e.preventDefault();if(!G||fly)return;idle=false;zoom(1+(G.view.d-1)*Math.exp(Math.max(-60,Math.min(60,e.deltaY))*(e.ctrlKey?.012:.0035)))},{passive:false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
function zoom(d){G.view.d=Math.max(1.006,Math.min(G.homeD()*1.25,d));G.update()}
function pan(dx,dy){const k=G.perPx()*180/Math.PI*Math.min(1,.75+.25/G.view.d);G.view.lon-=dx*k/Math.max(.25,Math.cos(G.view.lat*Math.PI/180));G.view.lat=Math.max(-85,Math.min(85,G.view.lat+dy*k));G.update()}
function tap(x,y,p){
 if(mode==='pin'){if(p){const f=onSpot,[lo,la]=lonlat(p);setMode('look');f(+la.toFixed(5),+lo.toFixed(5))}return}
 let hit=null,bd=26;for(const n of S.all('pin')){const q=G.project(v3(n.lon,n.lat));if(q&&showPins()){const d=Math.hypot(q[0]-x,q[1]-14-y);if(d<bd){bd=d;hit=n}}}
 if(hit&&mode==='look')return pinCard(hit.id);const tr=mode==='look'&&R.hit(x,y);if(tr)return TR.card(tr);
 const i=p?G.regionAt(p,14):-1;if(i<0){if(open)closeAll();return}pick(i)}
function pick(i){say('');if(mode==='scratch'){if(i===G.focus)return;G.endScratch()}G.U.uHover.value=-1;G.visited(i)?placeCard(i):begin(i)}
// ---- scratching ----
const BR=()=>wide()?25:21,DONE=.9; // coin size, and how much gold must be gone
const TIPS=[[.75,'Nearly there. Get the corners.'],[.5,'Past halfway. Keep rubbing.'],[.2,'It\u2019s coming through.'],[0,'Been here together? Rub off the gold.']];
function begin(i){shut();cur=i;G.startScratch(i);setMode('scratch');$('rname').textContent=label(G.regions[i]);$('rtip').textContent='Been here together? Rub off the gold.';$('rfill').style.width='0';flyRegion(i)}
let last=null;
function rubTo(x,y){if(mode!=='scratch'||dis||G.focus<0)return;const p=G.ray(x,y);if(!p){last=null;return}const a=last&&down.moved>0?last.p:p,sp=last?Math.hypot(x-last.x,y-last.y):0;const f=G.scratch(a,p,BR());last={p,x,y};if(down.moved===0&&sp===0)last={p,x,y};
 snd.rub(sp+4);if(G.inside(G.focus,p)&&!calm)for(let k=0;k<Math.min(5,1+sp/7);k++)flake(x+(Math.random()-.5)*BR()*1.6,y+(Math.random()-.5)*BR()*1.6);
 if(sp>5&&navigator.vibrate&&performance.now()-tick>45){tick=performance.now();try{navigator.vibrate(6)}catch(e){}}
 $('rfill').style.width=Math.min(100,f/DONE*100)+'%';const tip=TIPS.find(t=>f/DONE>=t[0])[1];if($('rtip').textContent!==tip)$('rtip').textContent=tip;if(f>DONE)finish()}
cv.addEventListener('pointerdown',()=>{last=null},true);
function finish(){if(dis||mode!=='scratch')return;const i=G.focus;dis={i,t0:performance.now()};snd.chord();try{navigator.vibrate?.([20,40,60])}catch(e){}
 if(!calm)for(let k=0;k<240;k++){const c=G.regions[i].c,s=G.ext*.8,p=c.map((v,j)=>v+(G.le[j]*(Math.random()*2-1)+G.ln[j]*(Math.random()*2-1))*s),l=Math.hypot(...p),q=p.map(v=>v/l);if(!G.inside(i,q))continue;const z=G.project(q);if(z)flake(z[0],z[1],2.2)}
 const r=G.regions[i];S.put({id:r.id,t:'place',on:true,del:false,at:Date.now()});$('rub').hidden=true;$('cheer').firstChild.textContent=r.name;{const n=G.regions.filter(q=>q.kind===r.kind&&S.get(q.id)?.on).length;$('cheer').lastChild.textContent=r.kind==='state'?`State ${n} of 50, together`:r.kind==='country'?`Country number ${n}, together`:'Scratched off, together'}$('cheer').hidden=false;setTimeout(()=>{$('cheer').hidden=true;if(cur===i&&mode==='scratch'){setMode('look');placeCard(i)}},calm?900:2900)}
$('rno').onclick=()=>{if(dis)return;G.endScratch();setMode('look');settle()};$('rauto').onclick=()=>finish();
function flake(x,y,b=1){if(flakes.length>420)return;const a=Math.random()*6.283,v=(1+Math.random()*3)*b;flakes.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2*b,r:Math.random()*6,w:2+Math.random()*5,h:1.5+Math.random()*3,s:(Math.random()-.5)*.35,l:1})}
// ---- postcards ----
function shut(){for(const a of[$('card'),$('list')]){a.hidden=true;a.replaceChildren()}open=null;TR?.stop();R?.pick(null)}
function closeAll(){flushNow();shut();setMode('look');settle()}
let pend=null,pt=0;const later=(id,o)=>{if(pend&&pend.id!==id)flushNow();pend={id,...pend,...o};clearTimeout(pt);pt=setTimeout(flushNow,700)};const flushNow=()=>{clearTimeout(pt);if(pend){const p=pend;pend=null;S.put(p)}};addEventListener('pagehide',flushNow);
const field=(t,o,v,f)=>{const i=el(o.rows?'textarea':'input',{...o,value:v||''});i.oninput=()=>f(i.value);return el('label',{},t,i)};
function head(name,sub,onx=closeAll){return el('div',{className:'hd'},el('div',{},el('small',{textContent:sub}),el('h2',{textContent:name})),el('button',{className:'x',textContent:'\u00d7','aria-label':'Close',onclick:onx}))}
const twice=(t,sure,f)=>{const b=el('button',{className:'link danger',textContent:t});let a=0;b.onclick=()=>{if(a)return f();a=1;b.textContent=sure;setTimeout(()=>{a=0;b.textContent=t},3500)};return b};
function photos(id){const box=el('div',{className:'ph'}),err=el('p',{className:'err',hidden:true});let sig='';
 const fill=()=>{const L=S.photosOf(id),k=L.map(p=>p.id).join();if(k===sig)return;sig=k;box.querySelectorAll('button').forEach(b=>b.remove());for(const p of L){const b=el('button',{'aria-label':'Open photo'},'…');S.photo(p.id).then(x=>{const u=URL.createObjectURL(x);b.replaceChildren(el('img',{src:u,alt:'',onload(){URL.revokeObjectURL(u)}}));b.onclick=()=>big(p.id,x)}).catch(()=>b.textContent='Still arriving');lab.before(b)}};
 const inp=el('input',{type:'file',accept:'image/*',multiple:true,id:'addph'}),lab=el('label',{},'Add photos',inp);inp.onchange=async()=>{const fs=[...inp.files];lab.firstChild.textContent='Adding…';inp.blur();for(const f of fs)try{await S.addPhoto(id,f)}catch(e){err.textContent=e.message;err.hidden=false;}lab.firstChild.textContent='Add photos';inp.value=''};
 box.append(lab);fill();if(open)open.ph=fill;return el('div',{},box,err)}
function big(id,b){const u=URL.createObjectURL(b),d=$('big');d.querySelector('img').src=u;d.hidden=false;$('bx').focus();let a=0;$('bdel').textContent='Delete photo';$('bdel').onclick=()=>{if(!a){a=1;$('bdel').textContent='Tap again to delete';return}S.put({id,del:true});$('bx').click()};$('bx').onclick=()=>{d.hidden=true;URL.revokeObjectURL(u);document.activeElement?.blur()}}
function show(id,draw,tint){flushNow();shut();const c=$('card');c.style.setProperty('--tint',tint||'var(--red)');open={id,el:c,draw};draw();c.hidden=false;c.scrollTop=0;setMode('look')}
function dark(h){return'#'+[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*.72).toString(16).padStart(2,'0')).join('')}
function placeCard(i){const r=G.regions[i];cur=i;show(r.id,()=>{const s=S.get(r.id);if(!s?.on)return closeAll();const pins=S.all('pin').filter(p=>p.region===r.id);
  $('card').replaceChildren(el('div',{className:'in'},head(r.name,'Greetings from'),field('When',{id:'when',placeholder:'June 2023',autocomplete:'off'},s.when,v=>later(r.id,{when:v})),field('What we remember',{id:'note',rows:3,placeholder:'The drive, the food, the thing that went wrong'},s.note,v=>later(r.id,{note:v})),photos(r.id),
   el('div',{className:'pins'},...pins.map(p=>el('button',{onclick:()=>pinCard(p.id)},icon(PIN),p.name))),el('button',{className:'btn',textContent:'Pin a restaurant or spot',onclick:()=>pinStart(i)}),
   twice('Put the gold back','Tap again to cover it. Notes and photos are kept.',()=>{flushNow();S.put({id:r.id,on:false});closeAll()})))},dark(TINTS[r.tint]));flyRegion(i)}
function pinCard(id){const p=S.get(id);if(!p)return;const r=G.regions[G.byId.get(p.region)];show(id,()=>{const s=S.get(id);if(!s)return closeAll();
  $('card').replaceChildren(el('div',{className:'in'},head(s.name||'New spot',r?r.name:'Pinned spot'),field('Name',{id:'pname',placeholder:'Restaurant, beach, hotel',autocomplete:'off'},s.name,v=>later(id,{name:v})),field('When',{id:'when',placeholder:'June 2023',autocomplete:'off'},s.when,v=>later(id,{when:v})),field('What we remember',{id:'note',rows:3,placeholder:'What did you order?'},s.note,v=>later(id,{note:v})),photos(id),
   el('div',{className:'row'},r&&G.visited(G.byId.get(r.id))?el('button',{className:'link',textContent:'Back to '+r.name,onclick:()=>{flushNow();placeCard(G.byId.get(r.id))}}):null,twice('Remove pin','Tap again to remove',()=>{pend=null;S.put({id,del:true});closeAll()}))))});flyTo(p.lon,Math.max(-85,Math.min(85,p.lat)),Math.min(G.view.d,r?Math.min(1.18,G.fit(G.byId.get(r.id))):1.1),900)}
function pinStart(i){flushNow();shut();pinRegion=i;const r=G.regions[i],c=$('card');open={el:c};c.style.setProperty('--tint','var(--red)');const out=el('div',{className:'res'}),q=el('input',{id:'pq',placeholder:'Name and town',autocomplete:'off',enterKeyHint:'search'});
 const go=async e=>{e.preventDefault();const v=q.value.trim();if(!v)return;out.replaceChildren(el('p',{textContent:'Looking…'}));try{const j=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q='+encodeURIComponent(v+', '+r.name)).then(x=>{if(!x.ok)throw 0;return x.json()});
   out.replaceChildren(...(j.length?j.map(m=>el('button',{onclick:()=>newPin(+m.lat,+m.lon,m.name||v)},icon(PIN),el('span',{},m.name||v,el('br'),el('small',{textContent:m.display_name})))):[el('p',{textContent:'Nothing by that name. Try adding the town, or tap the spot yourself.'})]),el('small',{textContent:'Search by OpenStreetMap'}))}catch(x){out.replaceChildren(el('p',{className:'err',textContent:'Search isn\u2019t available right now. Tap the spot on the globe instead.'}))}};
 c.replaceChildren(el('div',{className:'in'},head('Pin a spot',r.name,()=>placeCard(i)),el('form',{onsubmit:go,style:'display:grid;gap:12px'},el('label',{},'Look it up',q),el('button',{className:'btn',textContent:'Search'})),out,el('button',{className:'link',textContent:'Tap the spot on the globe instead',onclick:()=>spot(()=>placeCard(i),(la,lo)=>newPin(la,lo,''),()=>flyRegion(i))})));c.hidden=false;setMode('look')}
async function newPin(lat,lon,name){const i=G.regionAt(v3(lon,lat)),id=S.uid('pin-');await S.put({id,t:'pin',region:G.regions[i>=0?i:pinRegion].id,name,lat,lon,at:Date.now()});pinCard(id);if(!name)$('pname')?.focus()}
function spot(back,f,go){shut();onSpot=f;offSpot=back;setMode('pin');go?go():settle()}
$('dno').onclick=()=>{setMode('look');offSpot()};$('trips').onclick=()=>{say('');TR.list()};
// ---- search / list / sharing ----
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
$('find').onclick=()=>{shut();say('');const c=$('list'),q=el('input',{id:'q',type:'search',placeholder:'State, country or pinned spot','aria-label':'Find a place',autocomplete:'off'}),res=el('div',{className:'res'});open={el:c};
 const row=(n,sub,col,f)=>{const d=el('i',{className:'dot'});if(col)d.style.background=col;return el('button',{onclick:()=>{shut();f()}},d,el('span',{textContent:n}),el('small',{textContent:sub}))};
 const draw=()=>{const v=fold(q.value.trim()),R=G.regions.map((r,i)=>({r,i})).filter(({r,i})=>v?fold(r.name).includes(v):G.visited(i)).sort((a,b)=>(v?fold(b.r.name).startsWith(v)-fold(a.r.name).startsWith(v):0)||a.r.name.localeCompare(b.r.name)),P=S.all('pin').filter(p=>!v||fold(p.name||'').includes(v));
  const rows=[...R.map(({r,i})=>row(label(r),G.visited(i)?S.get(r.id)?.when||'Been there':'Still gold',G.visited(i)?TINTS[r.tint]:'',()=>pick(i))),...P.map(p=>row(p.name||'Unnamed spot','Pin','#d8412f',()=>pinCard(p.id)))];res.replaceChildren(...(rows.length?rows:[el('p',{textContent:v?'No place by that name.':'Places you scratch off will be listed here. Type a name to jump to one.'})]))};
 q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter')res.querySelector('button')?.click()};draw();c.replaceChildren(el('div',{className:'sr'},q,el('button',{className:'x',textContent:'\u00d7','aria-label':'Close',onclick:closeAll})),res);c.hidden=false;setMode('look');q.focus()};
$('us').onclick=()=>{if(mode==='scratch'){if(dis)return;G.endScratch()}show('logo',()=>{const p=S.photosOf('logo').pop(),inp=el('input',{type:'file',accept:'image/*',id:'uspick'}),err=el('p',{className:'err',hidden:true}),lab=el('label',{className:'btn pick'},p?'Change our photo':'Choose our photo',inp);
 inp.onchange=async()=>{const f=inp.files[0];if(!f)return;const old=S.photosOf('logo');inp.blur();try{await S.addPhoto('logo',f);for(const o of old)await S.put({id:o.id,del:true})}catch(e){err.textContent=e.message;err.hidden=false}};
 const im=p?el('img',{id:'ourpic',alt:'The two of us'}):el('p',{style:'margin:0',textContent:'Pick a photo of the two of you for the logo. It\u2019s kept with your memories, not on the public site.'});if(p)S.photo(p.id).then(b=>im.src=URL.createObjectURL(b)).catch(()=>{});
 $('card').replaceChildren(el('div',{className:'in'},head('Us','Our Atlas'),im,lab,err))},'#c93a29')};
$('lnk').onclick=()=>{if(mode==='scratch'){if(dis)return;G.endScratch()}flushNow();shut();const c=$('card');c.style.setProperty('--tint','var(--blue)');const msg=el('p',{style:'margin:0'}),form=el('form',{style:'display:grid;gap:12px'}),k=el('input',{id:'pass',type:'password',autocomplete:'current-password'});form.append(el('label',{},'Our passcode',k),el('button',{className:'btn',textContent:'Connect this phone'}));form.onsubmit=e=>{e.preventDefault();if(k.value.trim())S.connect(k.value)};
 open={el:c,sync(){msg.textContent=S.status.msg+'.'+(S.api()?'':' Sharing between two phones isn\u2019t switched on yet.');form.hidden=!S.api()||!!S.key()}};open.sync();c.replaceChildren(el('div',{className:'in'},head('Sharing','Our Atlas'),msg,form));c.hidden=false;setMode('look')};
const sIcon=()=>{$('snd').innerHTML='<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/>'+(snd.isOn()?'<path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>':'<path d="m16 9.5 5 5m0-5-5 5"/>')+'</svg>';$('snd').setAttribute('aria-label',snd.isOn()?'Sound on':'Sound off')};sIcon();$('snd').onclick=()=>{snd.toggle();sIcon()};
$('home').onclick=()=>{shut();setMode('look');flyTo(G.view.lon,Math.max(-40,Math.min(40,G.view.lat)),G.homeD(),1000)};
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('big').hidden)$('bx').click();else if(mode==='pin')$('dno').click();else if(mode==='scratch')$('rno').click();else if(open)closeAll()});
// ---- drawing ----
const showPins=()=>G.view.d<2.6;
function overlay(){X.clearRect(0,0,W,H);const pp=G.perPx();X.textAlign='center';X.textBaseline='middle';X.lineJoin='round';
 if(mode!=='scratch')G.regions.forEach((r,i)=>{const s=r.R/pp;if(s<24||s>W*1.4)return;const q=G.project(r.lc);if(!q||q[2]<.5||q[0]<-50||q[0]>W+50||q[1]<0||q[1]>H)return;const z=Math.max(12,Math.min(22,s*.2));X.font=`650 ${z}px Figtree,sans-serif`;let t=r.name;if(X.measureText(t).width>s*1.7){if(r.kind!=='state'||s<20)return;t=r.id.slice(3)}X.globalAlpha=Math.min(1,(q[2]-.5)*4);if(G.visited(i)){X.strokeStyle='#0b2a33b0';X.lineWidth=3.5;X.strokeText(t,q[0],q[1]);X.fillStyle='#fff'}else X.fillStyle='#3b1d03';X.fillText(t,q[0],q[1]);X.globalAlpha=1});
 if(showPins())for(const p of S.all('pin')){const q=G.project(v3(p.lon,p.lat));if(!q||q[2]<.1)continue;X.save();X.translate(q[0],q[1]);const on=open?.id===p.id;if(on)X.scale(1.35,1.35);X.fillStyle='#02161d66';X.beginPath();X.ellipse(0,0,5,2,0,0,7);X.fill();X.fillStyle='#d8412f';X.strokeStyle='#fff';X.lineWidth=2;X.beginPath();X.moveTo(0,0);X.bezierCurveTo(-4,-8,-9,-12,-9,-18);X.arc(0,-18,9,Math.PI,0);X.bezierCurveTo(9,-12,4,-8,0,0);X.fill();X.stroke();X.fillStyle='#fff';X.beginPath();X.arc(0,-18,3.2,0,7);X.fill();X.restore()}
 if(mode!=='scratch')TR.draw(X);
 for(const f of flakes){f.vy+=.32;f.vx*=.985;f.x+=f.vx;f.y+=f.vy;f.r+=f.s;f.l-=.013;const c=Math.abs(Math.cos(f.r*2));X.save();X.globalAlpha=Math.min(1,f.l*2.5);X.translate(f.x,f.y);X.rotate(f.r);X.scale(1,.25+c*.75);X.fillStyle=c>.8?'#fff2c4':c>.4?'#eebb4a':'#a8701a';X.beginPath();X.moveTo(-f.w,-f.h*.4);X.lineTo(f.w*.3,-f.h);X.lineTo(f.w,f.h*.3);X.lineTo(-f.w*.4,f.h);X.fill();X.restore()}flakes=flakes.filter(f=>f.l>0&&f.y<H+20);
 if(coin&&mode==='scratch'&&!dis){const[x,y]=coin,r=BR(),g=X.createLinearGradient(x-r,y-r,x+r,y+r);g.addColorStop(0,'#fff');g.addColorStop(.45,'#b9c4c6');g.addColorStop(1,'#6f7d80');X.fillStyle=g;X.beginPath();X.arc(x,y,r,0,7);X.fill();X.strokeStyle='#4f5c5f';X.lineWidth=1.5;X.stroke();X.setLineDash([2,2]);X.strokeStyle='#ffffffb0';X.lineWidth=2;X.beginPath();X.arc(x,y,r-4,0,7);X.stroke();X.setLineDash([]);X.fillStyle='#5d6b6e';X.font=`400 ${r*.9}px Shrikhand,serif`;X.fillText('25',x,y+1)}
 cv.style.cursor=mode==='scratch'&&coin?'none':cv.style.cursor==='none'?'grab':cv.style.cursor}
function loop(t){requestAnimationFrame(loop);if(document.hidden)return;
 if(fly){const k=Math.min(1,(t-fly.t0)/fly.ms);fly.step(Math.max(0,k));if(k>=1){const f=fly.then;fly=null;f?.()}}
 else if(vel&&!down){vel.x*=.94;vel.y*=.94;pan(vel.x,vel.y);if(Math.hypot(vel.x,vel.y)<.15)vel=null}
 else if(idle&&!calm&&!open&&mode==='look'){G.view.lon+=.018;G.update()}
 if(!fly)TR.follow(t,!!down);if(R.items.length&&!calm&&mode!=='scratch'&&(TR.playing()||odd++%2)){R.U.uT.value=t/1000%1000;G.dirty=true}R.mesh.visible=mode!=='scratch';R.U.uRes.value.set(W,H);R.U.uDash.value=Math.min(4096,2**Math.round(Math.log2(1/(13*G.perPx()))));
 const dm=mode==='scratch'?1:0,u=G.U.uDim;if(Math.abs(u.value-dm)>.01){u.value+=(dm-u.value)*.12;G.dirty=true}
 if(dis){const k=(t-dis.t0)/(calm?1:900);G.U.uDis.value=Math.min(1,Math.max(.001,k));G.dirty=true;if(k>=1){G.setVisited(dis.i,true);const i=dis.i;dis=null;if(G.focus===i)G.endScratch()}}
 if(mode==='scratch'){G.U.uTime.value=t/1000%1000;G.dirty=true}
 if(G.dirty||flakes.length){G.render();overlay()}}
