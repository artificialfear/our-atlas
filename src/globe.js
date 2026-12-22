import {WebGLRenderer,Scene,PerspectiveCamera,Mesh,LineSegments,Points,SphereGeometry,BufferGeometry,BufferAttribute,ShaderMaterial,DataTexture,TextureLoader,Vector2,Vector3,SRGBColorSpace,NoColorSpace,LinearMipmapLinearFilter,NearestFilter,RepeatWrapping,RedFormat,LinearFilter,BackSide,DoubleSide,AdditiveBlending} from 'three';
export const TINTS=['#ef5b4c','#19a7a0','#f08a2c','#4d7fe0','#d9518f','#6fae3d','#8d62cf','#2fa9d6'];
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
export const v3=(lo,la)=>{const r=Math.PI/180;return[Math.cos(la*r)*Math.cos(lo*r),Math.sin(la*r),-Math.cos(la*r)*Math.sin(lo*r)]};
export const lonlat=p=>[Math.atan2(-p[2],p[0])*180/Math.PI,Math.asin(Math.max(-1,Math.min(1,p[1])))*180/Math.PI];
const CELL=160,LAYER=.11; // one stroke of the coin takes off about this much of the gold's thickness

const COMMON=`precision highp float;
uniform sampler2D uDay,uRelief;uniform vec3 uCam,uL;uniform float uSpark,uTime;
vec2 uvOf(vec3 p){return vec2(atan(-p.z,p.x)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);}
vec4 tex(sampler2D t,vec2 u){vec2 a=dFdx(u),b=dFdy(u);a.x-=floor(a.x+.5);b.x-=floor(b.x+.5);return textureGrad(t,u,a,b);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bump(vec3 p,vec2 u,float k){float e=mix(1./1400.,1./520.,k<3.?1.:0.);float h=tex(uRelief,u).r,x=tex(uRelief,u+vec2(e,0)).r-h,y=tex(uRelief,u+vec2(0,e)).r-h;vec3 E=normalize(vec3(-p.z,0.,p.x)+1e-5),N=cross(p,E);E=-E;return normalize(p-(E*x+N*sign(N.y)*y)*k);}
`;
const VS=`attribute float aId;varying vec3 vP;flat varying float vId;void main(){vP=position;vId=aId;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export class Globe{
 constructor(canvas,regions,bin,urls){
  this.canvas=canvas;this.regions=regions;this.byId=new Map(regions.map((r,i)=>[r.id,i]));
  const R=this.gl=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio||1,2.5));R.setClearColor(0,0);
  this.scene=new Scene();this.cam=new PerspectiveCamera(32,1,.01,10);
  this.view={lon:-92,lat:32,d:4};this.shift={x:0,y:0};this.dirty=true;this.focus=-1;
  const L=new TextureLoader(),T=(u,srgb)=>{const t=L.load(u,()=>this.dirty=true);t.colorSpace=NoColorSpace;t.wrapS=RepeatWrapping;t.minFilter=LinearMipmapLinearFilter;t.anisotropy=8;return t};
  this.state=new Uint8Array(512*4);regions.forEach((r,i)=>this.state.set([...hex(TINTS[r.tint]),0],i*4));
  this.stateTex=new DataTexture(this.state,512,1);this.stateTex.minFilter=this.stateTex.magFilter=NearestFilter;this.stateTex.needsUpdate=true;
  this.gold=new Float32Array(CELL*CELL).fill(1);this.maskData=new Uint8Array(CELL*CELL).fill(255);this.maskTex=new DataTexture(this.maskData,CELL,CELL,RedFormat);this.maskTex.minFilter=this.maskTex.magFilter=LinearFilter;this.maskTex.unpackAlignment=1;this.maskTex.needsUpdate=true;
  const U=this.U={uDay:{value:T(urls.earth)},uRelief:{value:T(urls.relief)},uState:{value:this.stateTex},uMask:{value:this.maskTex},uCam:{value:new Vector3()},uL:{value:new Vector3()},uSpark:{value:300},uTime:{value:0},uFocus:{value:-1},uHover:{value:-1},uC:{value:new Vector3()},uE:{value:new Vector3()},uN:{value:new Vector3()},uExt:{value:1},uDis:{value:0},uDim:{value:0}};
  const sea=new Mesh(new SphereGeometry(.9985,160,100),new ShaderMaterial({uniforms:U,vertexShader:`varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:COMMON+`varying vec3 vP;uniform float uDim;void main(){vec3 p=normalize(vP),V=normalize(uCam-p),H=normalize(V+uL);vec3 s=tex(uDay,uvOf(p)).rgb;float g=dot(s,vec3(.3,.5,.2));
   vec3 c=mix(vec3(.012,.13,.19),vec3(.05,.42,.5),smoothstep(.04,.42,g));float d=max(dot(p,uL),0.);c*=.42+.8*d;c+=vec3(.35,.6,.62)*pow(max(dot(p,H),0.),46.)*.3;float f=pow(1.-max(dot(p,V),0.),3.);c+=vec3(.12,.5,.6)*f*.75;c*=1.-uDim*.3;gl_FragColor=vec4(c,1.);}`}));
  let nv=0,ni=0,nl=0;for(const r of regions){r.v0=nv;r.i0=ni;nv+=r.nv;ni+=r.ni;nl+=r.nl}
  const P=this.P=new Float32Array(nv*3),A=new Float32Array(nv),I=this.I=new Uint32Array(ni),Q=new Float32Array(nl*3),B=new Float32Array(nl);let v=0,k=0,l=0;const pad=n=>n+(4-n%4)%4;
  regions.forEach((r,n)=>{let o=r.o;const a=new Uint16Array(bin,o,r.nv*3);o+=pad(r.nv*6);const b=new Uint16Array(bin,o,r.ni);o+=pad(r.ni*2);const c=new Uint16Array(bin,o,r.nl*3),s=[0,1,2].map(j=>(r.hi[j]-r.lo[j])/65535);
   for(let i=0;i<a.length;i++)P[v*3+i]=r.lo[i%3]+a[i]*s[i%3];A.fill(n,v,v+r.nv);for(let i=0;i<b.length;i++)I[k+i]=b[i]+v;for(let i=0;i<c.length;i++)Q[l*3+i]=r.lo[i%3]+c[i]*s[i%3];B.fill(n,l,l+r.nl);v+=r.nv;k+=r.ni;l+=r.nl});
  const G=(p,a,i)=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(p,3));g.setAttribute('aId',new BufferAttribute(a,1));if(i)g.setIndex(new BufferAttribute(i,1));return g};
  const land=new Mesh(G(P,A,I),new ShaderMaterial({uniforms:U,side:DoubleSide,vertexShader:VS,fragmentShader:COMMON+`varying vec3 vP;flat varying float vId;uniform sampler2D uState,uMask;uniform float uFocus,uHover,uExt,uDis,uDim;uniform vec3 uC,uE,uN;
   void main(){vec3 p=normalize(vP),V=normalize(uCam-p);vec4 st=texelFetch(uState,ivec2(int(vId+.5),0),0);vec2 u=uvOf(p);float foil=1.-st.a,edge=0.,wear=0.,near=clamp((uSpark-300.)/4000.,0.,1.);bool me=abs(vId-uFocus)<.5;
    if(me){float k=sqrt(2./(1.+dot(p,uC)));vec2 q=vec2(dot(p,uE),dot(p,uN))*k/uExt*.5+.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float m=texture2D(uMask,q).r;wear=1.-m;float n=vn(p*70./uExt)*.5+vn(p*170./uExt)*.32+vn(p*uSpark*.12)*.18;n=clamp((n-.5)*1.8+.5,0.,1.);foil=min(foil,smoothstep(-.07,.07,m-n*.86-.06));edge=clamp(texture2D(uMask,q+vec2(-.006,.007)).r-m,0.,1.);}
     if(uDis>0.){float n=vn(p*14./uExt)*.55+vn(p*46./uExt)*.45;foil*=smoothstep(uDis*1.15-.12,uDis*1.15,n);}}
    // what is under the foil: satellite ground, printed in that place's own colour
    vec3 s=tex(uDay,u).rgb;float lum=dot(s,vec3(.3,.55,.15));vec3 n1=bump(p,u,mix(3.4,1.6,near));float rel=dot(n1,uL)-dot(p,uL);vec3 t=st.rgb;
    vec3 ground=mix(min(pow(s,vec3(.72))*1.35,vec3(.95)),mix(t*.84,mix(t,vec3(1.),.36),smoothstep(.06,.6,lum)),.66+.14*smoothstep(.3,.7,lum));float df=.78+.42*max(dot(p,uL),0.);ground*=df*(1.+rel*1.5);ground*=.975+.05*vn(p*uSpark*.45);ground*=1.-edge*.5;
    // gold leaf
    vec3 col=ground;if(foil>.002){vec3 w=vec3(vn(p*38.),vn(p*38.+9.),vn(p*38.+23.))-.5;vec3 w2=vec3(vn(p*uSpark*.09),vn(p*uSpark*.09+7.),vn(p*uSpark*.09+19.))-.5;
     vec3 n=normalize(bump(p,u,mix(4.6,1.8,near))+w*.22+w2*.13),H=normalize(V+uL);float d=max(dot(n,uL),0.),sp=pow(max(dot(n,H),0.),22.),e=pow(1.-max(dot(p,V),0.),2.);
     float id=h3(vec3(vId,3.,7.));vec3 g=mix(vec3(.36,.19,.035),vec3(.93,.66,.2),smoothstep(-.12,1.08,d*(.9+id*.2)));g+=vec3(1.,.86,.52)*sp*.62;g+=vec3(.9,.55,.2)*e*.16;
     vec3 c=floor(p*uSpark);float r=h3(mod(c,997.));float tw=sin(r*900.+dot(V,vec3(31.,47.,23.))*4.+uTime*1.3);g+=vec3(1.,.93,.72)*step(.972,r)*smoothstep(.55,1.,tw)*(.35+d)*.95;
     g=mix(g,vec3(1.,.93,.7),smoothstep(.92,1.5,g.r)*.65);if(abs(vId-uHover)<.5||me)g*=1.1;
     g=mix(g,vec3(.8,.74,.6)*(.55+d*.5),wear*.55);float rim=me?smoothstep(.98,.5,foil)*step(.02,foil):0.;g=mix(g,vec3(1.,.95,.75),rim*.7);col=mix(ground,g,foil);}
    if(!me)col*=1.-uDim*.42;gl_FragColor=vec4(col,1.);}`}));
  const lines=new LineSegments(G(Q,B),new ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`attribute float aId;flat varying float vId;varying float vF;uniform vec3 uCam;void main(){vId=aId;vF=dot(normalize(uCam-position),normalize(position));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=.0006*gl_Position.w;}`,fragmentShader:`precision highp float;flat varying float vId;varying float vF;uniform float uFocus,uHover;void main(){if(vF<.02)discard;bool f=abs(vId-uFocus)<.5||abs(vId-uHover)<.5;gl_FragColor=f?vec4(1.,.97,.86,1.):vec4(.16,.075,.02,.62*smoothstep(.02,.3,vF));}`}));lines.renderOrder=2;
  const air=new Mesh(new SphereGeometry(1.16,96,64),new ShaderMaterial({uniforms:U,side:BackSide,transparent:true,depthWrite:false,blending:AdditiveBlending,vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;varying vec3 vP;uniform vec3 uCam,uL;void main(){vec3 r=normalize(vP-uCam);float b=length(cross(uCam,r));float a=smoothstep(1.16,.99,b);vec3 q=normalize(uCam+r*dot(-uCam,r));gl_FragColor=vec4(.25,.78,.86,min(1.,a*a*a*(.35+.65*max(0.,dot(q,uL)+.35))));}`}));air.renderOrder=-1;
  const S=new Float32Array(1500*3);for(let i=0;i<1500;i++){const z=Math.random()*2-1,a=Math.random()*6.283,r=Math.sqrt(1-z*z);S.set([r*Math.cos(a)*30,z*30,r*Math.sin(a)*30],i*3)}const sg=new BufferGeometry();sg.setAttribute('position',new BufferAttribute(S,3));
  const pr=R.getPixelRatio();this.stars=new Points(sg,new ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`varying float a;void main(){a=fract(position.x*7.13+position.y*3.7);gl_PointSize=(.8+a*a*1.9)*${pr.toFixed(2)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.86,.96,.95,(.18+a*.6)*smoothstep(.5,.15,d));}`}));this.stars.renderOrder=-2;
  this.scene.add(this.stars,air,sea,land,lines);this.resize()}
 resize(){this.w=this.canvas.clientWidth||innerWidth;this.h=this.canvas.clientHeight||innerHeight;this.gl.setSize(this.w,this.h,false);this.cam.aspect=this.w/this.h;this.update()}
 update(){const {lon,lat,d}=this.view,c=this.cam,p=v3(lon,lat);c.position.set(p[0]*d,p[1]*d,p[2]*d);c.up.set(0,1,0);c.lookAt(0,0,0);c.near=Math.max(.0008,(d-1)*.3);c.far=40;
  c.setViewOffset(this.w,this.h,this.shift.x,this.shift.y,this.w,this.h);c.updateProjectionMatrix();c.updateMatrixWorld();
  const e=c.matrixWorld.elements,X=[e[0],e[1],e[2]],Y=[e[4],e[5],e[6]];this.U.uCam.value.copy(c.position);const l=norm([0,1,2].map(i=>p[i]*.95-X[i]*.5+Y[i]*.62));this.U.uL.value.set(...l);
  this.U.uSpark.value=Math.min(65536,2**Math.round(Math.log2(1/(1.5*this.perPx()))));this.dirty=true}
 perPx(){return 2*Math.tan(this.cam.fov*Math.PI/360)*(this.view.d-1)/this.h}
 halfMin(w=this.w,h=this.h){const v=Math.tan(this.cam.fov*Math.PI/360);return v*Math.min(1,w/h)}
 homeD(){return 1/Math.sin(Math.atan(this.halfMin())*.84)}
 fit(i,w=this.w,h=this.h){const r=this.regions[i],R=Math.min(r.R,1.1),t=Math.tan(this.cam.fov*Math.PI/360)*Math.min(w,h)/this.h*.78;return Math.max(1.012,Math.min(this.homeD(),Math.cos(R)+Math.sin(R)/t))}
 ray(x,y){const v=new Vector3((x/this.w)*2-1,1-(y/this.h)*2,.5).unproject(this.cam).sub(this.cam.position).normalize(),o=this.cam.position,b=o.dot(v),c=o.lengthSq()-1,q=b*b-c;if(q<0)return null;const t=-b-Math.sqrt(q);return t>0?[o.x+v.x*t,o.y+v.y*t,o.z+v.z*t]:null}
 toScreen(p){const v=new Vector3(...p).project(this.cam);return[(v.x+1)/2*this.w,(1-v.y)/2*this.h]}
 project(p){const c=this.cam.position,f=(c.x-p[0])*p[0]+(c.y-p[1])*p[1]+(c.z-p[2])*p[2];if(f<=0)return null;const v=new Vector3(...p).project(this.cam);return[(v.x+1)/2*this.w,(1-v.y)/2*this.h,f/Math.hypot(c.x-p[0],c.y-p[1],c.z-p[2])]}
 inside(i,p){const r=this.regions[i];for(let k=0;k<3;k++)if(p[k]<r.lo[k]-.004||p[k]>r.hi[k]+.004)return false;const{P,I}=this,at=j=>[P[I[j]*3],P[I[j]*3+1],P[I[j]*3+2]];
  for(let j=r.i0;j<r.i0+r.ni;j+=3){const a=at(j);if(dot(a,p)<.9)continue;const b=at(j+1),c=at(j+2),x=dot(p,cross(a,b)),y=dot(p,cross(b,c)),z=dot(p,cross(c,a));if((x>=0&&y>=0&&z>=0)||(x<=0&&y<=0&&z<=0))return true}return false}
 regionAt(p,slop=0){ // tiny places (Monaco, Malta, small islands) win if the tap is close to them
  if(slop){let best=-1,bd=slop;this.regions.forEach((r,i)=>{if(r.R/this.perPx()>slop)return;const d=Math.hypot(...r.c.map((x,k)=>x-p[k]))/this.perPx();if(d<bd){bd=d;best=i}});if(best>=0)return best}
  for(let i=0;i<this.regions.length;i++)if(this.inside(i,p))return i;return -1}
 setVisited(i,on){this.state[i*4+3]=on?255:0;this.stateTex.needsUpdate=true;this.dirty=true}
 visited(i){return this.state[i*4+3]>0}
 local(p){const c=this.lc,k=Math.sqrt(2/(1+dot(p,c)));return[(dot(p,this.le)*k/this.ext*.5+.5),(.5-dot(p,this.ln)*k/this.ext*.5)]}
 startScratch(i){const r=this.regions[i];this.focus=i;this.lc=r.c;const E=Math.abs(r.c[1])>.999?[1,0,0]:norm([r.c[2],0,-r.c[0]]);this.le=E;this.ln=norm(cross(r.c,E));this.ext=2*Math.sin(r.R/2)*1.05;
  this.U.uFocus.value=i;this.U.uC.value.set(...this.lc);this.U.uE.value.set(...this.le);this.U.uN.value.set(...this.ln);this.U.uExt.value=this.ext;this.U.uDis.value=0;
  this.gold.fill(1);this.maskData.fill(255);this.maskTex.needsUpdate=true;
  const c=document.createElement('canvas');c.width=c.height=CELL;const x=c.getContext('2d',{willReadFrequently:true});x.beginPath();const{P,I}=this;for(let j=r.i0;j<r.i0+r.ni;j+=3){const q=[0,1,2].map(k=>this.local([P[I[j+k]*3],P[I[j+k]*3+1],P[I[j+k]*3+2]]).map(v=>v*CELL));if(q.some(v=>v[0]<-CELL||v[0]>2*CELL))continue;x.moveTo(...q[0]);x.lineTo(...q[1]);x.lineTo(...q[2]);x.closePath()}x.fill();
  const d=x.getImageData(0,0,CELL,CELL).data;this.cells=new Uint8Array(CELL*CELL);this.total=0;for(let k=0;k<CELL*CELL;k++)if(d[k*4+3]>110){this.cells[k]=1;this.total++}if(!this.total){this.cells.fill(1);this.total=CELL*CELL}this.done=0;this.dirty=true}
 endScratch(){this.focus=-1;this.U.uFocus.value=-1;this.U.uDis.value=0;this.dirty=true}
 scratch(a,b,px){ // a,b on the sphere. Wear depends on distance rubbed, so holding still does nothing and speed doesn't matter.
  const A=this.local(a),B=this.local(b),rad=px*this.perPx()/this.ext*.5*CELL,x0=A[0]*CELL,y0=A[1]*CELL,dx=B[0]*CELL-x0,dy=B[1]*CELL-y0,L=Math.hypot(dx,dy),q=Math.max(rad,.8);if(L<1e-4)return this.done/this.total;
  const n=Math.max(1,Math.ceil(L/q*3)),w=LAYER*L/n/(2*q)*1.25;for(let s=0;s<n;s++){const t=(s+.5)/n,x=x0+dx*t,y=y0+dy*t;for(let j=Math.max(0,Math.floor(y-q));j<=Math.min(CELL-1,y+q);j++)for(let i=Math.max(0,Math.floor(x-q));i<=Math.min(CELL-1,x+q);i++){if(Math.hypot(i+.5-x,j+.5-y)>q)continue;const k=j*CELL+i,g=this.gold[k];if(!g)continue;const v=Math.max(0,g-w);this.gold[k]=v;this.maskData[(CELL-1-j)*CELL+i]=v*255;if(this.cells[k])this.done+=g-v}}
  this.maskTex.needsUpdate=true;this.dirty=true;return this.done/this.total}
 render(){this.gl.render(this.scene,this.cam);this.dirty=false}
}
