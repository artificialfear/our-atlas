// Turns the US states + world countries into triangles on a unit sphere -> assets/regions.json + regions.bin
import fs from 'fs';
import {feature,neighbors} from 'topojson-client';
import {geoArea,geoCentroid} from 'd3-geo';
import earcutM from 'earcut';
const earcut=earcutM.default||earcutM;
const read=p=>JSON.parse(fs.readFileSync(new URL('../node_modules/'+p,import.meta.url)));
const us=read('us-atlas/states-10m.json'), w=read('world-atlas/countries-50m.json');
const POST={'01':'AL','02':'AK','04':'AZ','05':'AR','06':'CA','08':'CO','09':'CT','10':'DE','11':'DC','12':'FL','13':'GA','15':'HI','16':'ID','17':'IL','18':'IN','19':'IA','20':'KS','21':'KY','22':'LA','23':'ME','24':'MD','25':'MA','26':'MI','27':'MN','28':'MS','29':'MO','30':'MT','31':'NE','32':'NV','33':'NH','34':'NJ','35':'NM','36':'NY','37':'NC','38':'ND','39':'OH','40':'OK','41':'OR','42':'PA','44':'RI','45':'SC','46':'SD','47':'TN','48':'TX','49':'UT','50':'VT','51':'VA','53':'WA','54':'WV','55':'WI','56':'WY'};
const NAMES={'Dem. Rep. Congo':'Democratic Republic of the Congo','Congo':'Republic of the Congo','Dominican Rep.':'Dominican Republic','Central African Rep.':'Central African Republic','Eq. Guinea':'Equatorial Guinea','Bosnia and Herz.':'Bosnia and Herzegovina','Czechia':'Czechia','S. Sudan':'South Sudan','W. Sahara':'Western Sahara','Solomon Is.':'Solomon Islands','Marshall Is.':'Marshall Islands','N. Cyprus':'Northern Cyprus','Macedonia':'North Macedonia','eSwatini':'Eswatini','Antigua and Barb.':'Antigua and Barbuda','St. Vin. and Gren.':'Saint Vincent and the Grenadines','St. Kitts and Nevis':'Saint Kitts and Nevis','Saint Lucia':'Saint Lucia','Cayman Is.':'Cayman Islands','Turks and Caicos Is.':'Turks and Caicos Islands','British Virgin Is.':'British Virgin Islands','U.S. Virgin Is.':'U.S. Virgin Islands','N. Mariana Is.':'Northern Mariana Islands','Cook Is.':'Cook Islands','Faeroe Is.':'Faroe Islands','Falkland Is.':'Falkland Islands','Fr. Polynesia':'French Polynesia','Pitcairn Is.':'Pitcairn Islands','Fr. S. Antarctic Lands':'French Southern and Antarctic Lands','Br. Indian Ocean Ter.':'British Indian Ocean Territory','Heard I. and McDonald Is.':'Heard and McDonald Islands','S. Geo. and the Is.':'South Georgia and the South Sandwich Islands','Wallis and Futuna Is.':'Wallis and Futuna','St. Pierre and Miquelon':'Saint Pierre and Miquelon','St-Martin':'Saint Martin','St-Barthélemy':'Saint Barthélemy','Åland':'Åland Islands','Ashmore and Cartier Is.':'Ashmore and Cartier Islands','Siachen Glacier':'Siachen Glacier','Indian Ocean Ter.':'Australian Indian Ocean Territories'};
function colors(objs,skip,off){const nb=neighbors(objs),c=[];objs.forEach((o,i)=>{if(skip(o))return c[i]=-1;const used=new Set(nb[i].map(j=>c[j]));let k=(i*5+off)%8,n=0;while(used.has(k)&&n++<8)k=(k+1)%8;c[i]=k});return c}
const list=[];
{const o=us.objects.states.geometries,c=colors(o,g=>!POST[g.id],0);o.forEach((g,i)=>POST[g.id]&&list.push({id:'US-'+POST[g.id],name:g.properties.name,kind:POST[g.id]==='DC'?'district':'state',tint:c[i],f:feature(us,g)}))}
{const o=w.objects.countries.geometries,c=colors(o,g=>g.id==='840',3);const seen=new Set();o.forEach((g,i)=>{if(g.id==='840')return;const n=g.properties.name;let id=g.id?'C-'+g.id:'C-'+n.toLowerCase().replace(/[^a-z]+/g,'-');if(seen.has(id))id+='-'+n.toLowerCase().replace(/[^a-z]+/g,'-');seen.add(id);list.push({id,name:NAMES[n]||n,kind:'country',tint:c[i],f:feature(w,g)})})}
console.log('abbreviated names left:',list.filter(r=>/\./.test(r.name)).map(r=>r.name));
const rad=Math.PI/180,v3=(lo,la)=>[Math.cos(la*rad)*Math.cos(lo*rad),Math.sin(la*rad),-Math.cos(la*rad)*Math.sin(lo*rad)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],ang=(a,b)=>Math.acos(Math.min(1,Math.max(-1,dot(a,b))));
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
// Follow a ring across the date line without jumping 360 degrees; a ring around the pole gets closed through the pole.
const unwrap=r=>{const o=[r[0].slice()];for(let i=1;i<r.length;i++){let x=r[i][0];const l=o[i-1][0];while(x-l>180)x-=360;while(x-l<-180)x+=360;o.push([x,r[i][1]])}
 const a=o[0],b=o[o.length-1];if(Math.abs(b[0]-a[0])>180){const y=a[1]<0?-90:90;const side=(x,y0,y1)=>{const q=[];for(let k=1;k<=10;k++)q.push([x,y0+(y1-y0)*k/10,1]);return q};const S=side(b[0],b[1],y);const n=360;for(let k=1;k<n;k++)S.push([b[0]+(a[0]-b[0])*k/n,y,1]);S.push(...[[a[0],y,1]],...side(a[0],y,a[1]).slice(0,-1),[a[0],a[1],1]);return o.concat(S)}
 return o};
const near=(r,x)=>{const d=Math.round((x-r[0][0])/360)*360;return d?r.map(q=>[q[0]+d,...q.slice(1)]):r};
// Borders such as the 49th parallel are straight in lon/lat, so add points before curving them onto the sphere.
const dense=r=>{const o=[];for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],n=Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))));for(let k=0;k<n;k++)o.push(k?[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,a[2]&&b[2]]:a)}o.push(r[r.length-1]);return o};
// Flat triangulation in lon/lat, then split long inner edges so the triangles hug the sphere.
function mesh(p){
 const flat=[],holes=[];p.forEach((r,i)=>{if(i)holes.push(flat.length/2);for(const q of r.slice(0,-1))flat.push(q[0],q[1])});
 const pts=[];for(let i=0;i<flat.length;i+=2)pts.push([flat[i],flat[i+1]]);
 const V=pts.map(q=>v3(...q)),mid=new Map(),out=[],st=[],t=earcut(flat,holes,2);
 for(let i=0;i<t.length;i+=3)st.push([t[i],t[i+1],t[i+2]]);
 const m=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;let i=mid.get(k);if(i===undefined){i=pts.length;const q=[(pts[a][0]+pts[b][0])/2,(pts[a][1]+pts[b][1])/2];pts.push(q);V.push(v3(...q));mid.set(k,i)}return i};
 // An edge is too long if it spans over 3 degrees, or sweeps far around in longitude near a pole.
 const len=(a,b)=>{const g=ang(V[a],V[b])/(3*rad),p=pts[a],q=pts[b];return Math.abs(p[1])>89.99&&Math.abs(q[1])>89.99?0:Math.max(g,Math.abs(p[0]-q[0])/15)};
 while(st.length){const [a,b,c]=st.pop(),x=len(a,b),y=len(b,c),z=len(c,a),w=Math.max(x,y,z);
  if(w<=1){out.push(a,b,c);continue}
  if(w===x){const k=m(a,b);st.push([a,k,c],[k,b,c])}else if(w===y){const k=m(b,c);st.push([a,b,k],[a,k,c])}else{const k=m(c,a);st.push([a,b,k],[k,b,c])}}
 return{V,out}}
const chunks=[],meta=[];let off=0;const put=t=>{const b=Buffer.from(t.buffer,t.byteOffset,t.byteLength);chunks.push(b);off+=b.length;const p=(4-off%4)%4;if(p){chunks.push(Buffer.alloc(p));off+=p}};
let TV=0,TT=0;
for(const r of list){
 const polys=(r.f.geometry.type==='Polygon'?[r.f.geometry.coordinates]:r.f.geometry.coordinates).map(p=>{if(p[0].every(q=>q[1]<-89.9))p=p.slice(1);/* Antarctica: a dot at the pole with the coast as its hole; the coast is the real outline */const u=p.map(unwrap);return u.map((h,i)=>dense(i?near(h,u[0][0][0]):h))});
 const pos=[],idx=[],line=[],parts=[];
 for(const p of polys){
  const g=mesh(p),base=pos.length/3;for(const v of g.V)pos.push(...v);for(const i of g.out)idx.push(i+base);
  const area=geoArea({type:'Polygon',coordinates:p}),vs=p[0].map(q=>v3(...q));
  let c=norm(vs.reduce((s,v)=>[s[0]+v[0],s[1]+v[1],s[2]+v[2]],[0,0,0]));
  if(area>1e-4&&area<6){const q=geoCentroid({type:'Polygon',coordinates:p});c=v3(...q)}
  parts.push({area:Math.min(area,4*Math.PI-area),vs,c,R:Math.max(...vs.map(v=>ang(v,c)))});
  for(const ring of p)for(let i=0;i<ring.length-1;i++){ // skip the fake cuts at the date line and the pole
   const a=ring[i],b=ring[i+1];if(b[2]||Math.abs(a[0])>179.9&&Math.abs(b[0])>179.9)continue;line.push(...v3(...a),...v3(...b))}
 }
 // Main cluster: biggest landmass plus islands close to it, so France frames France and not French Guiana.
 parts.sort((a,b)=>b.area-a.area);let inC=[parts[0]],c=parts[0].c,R=parts[0].R;
 for(let k=0;k<4;k++){inC=parts.filter(p=>ang(p.c,c)<R*1.25+2.2*rad);
  const all=inC.flatMap(p=>p.vs);let m=inC.reduce((s,p)=>s.map((x,i)=>x+p.c[i]*p.area),[0,0,0]);c=norm(m);
  for(let j=0;j<60;j++){let far=all[0],d=-1;for(const v of all){const q=ang(v,c);if(q>d){d=q;far=v}}c=norm(c.map((x,i)=>x+(far[i]-x)*.25/(j+2)));R=d}}
 R=Math.max(...inC.flatMap(p=>p.vs).map(v=>ang(v,c)));
 if(r.id==='C-010'){c=[0,-1,0];R=27*rad;parts[0].c=v3(60,-82)}
 const lo=[0,1,2].map(k=>{let m=9;for(let i=k;i<pos.length;i+=3)m=Math.min(m,pos[i]);for(let i=k;i<line.length;i+=3)m=Math.min(m,line[i]);return m}),
  hi=[0,1,2].map(k=>{let m=-9;for(let i=k;i<pos.length;i+=3)m=Math.max(m,pos[i]);for(let i=k;i<line.length;i+=3)m=Math.max(m,line[i]);return m});
 const q=a=>Uint16Array.from(a,(x,i)=>Math.round((x-lo[i%3])/((hi[i%3]-lo[i%3])||1)*65535));
 const e={id:r.id,name:r.name,kind:r.kind,tint:r.tint,c:c.map(x=>+x.toFixed(6)),R:+R.toFixed(6),lc:parts[0].c.map(x=>+x.toFixed(5)),lo,hi,nv:pos.length/3,ni:idx.length,nl:line.length/3,o:off};
 if(pos.length/3>65535)throw Error('too many vertices '+r.name);
 put(q(pos));put(Uint16Array.from(idx));put(q(line));meta.push(e);TV+=e.nv;TT+=e.ni/3}
fs.writeFileSync(new URL('../assets/regions.bin',import.meta.url),Buffer.concat(chunks));
fs.writeFileSync(new URL('../assets/regions.json',import.meta.url),JSON.stringify(meta));
console.log(meta.length,'regions',TV,'verts',TT,'tris',(off/1e6).toFixed(2),'MB');
for(const n of ['Georgia','Hawaii','Alaska','France','Russia','Rhode Island','Vatican','Indonesia','Antarctica'])for(const m of meta.filter(m=>m.name===n))console.log(m.id,n,'R°',(m.R/rad).toFixed(2),'lat',(Math.asin(m.c[1])/rad).toFixed(1),'lon',(Math.atan2(-m.c[2],m.c[0])/rad).toFixed(1),'tris',m.ni/3);
