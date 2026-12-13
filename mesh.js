// Comic toon kit: 3-step toon materials, baked ink outlines (inverted hull), a letter atlas,
// and the toy-box / backyard level dressing. Three is always passed in as T.
import {decor as toyDecor} from './decor-toy.js'
import {decor as yardDecor} from './decor-yard.js'
import {decor as townDecor,looks as townLooks} from './decor-town.js'
import {decor as factoryDecor,looks as factoryLooks,rigs} from './decor-factory.js'
import {movers} from './decor-movers.js'
export const INK=0x10131f,NAVY=0x162037,CREAM=0xffedbe,GOLD=0xffb923,STEEL=0x94abc1,WOOD=0xc98b52
export const TEAM_COLORS=[0x197cff,0xf23222]
const kits=new WeakMap()
function kit(T){
 if(kits.has(T))return kits.get(T)
 const k={mats:new Map(),geos:new Map(),atlas:undefined,grad:null}
 kits.set(T,k);return k
}
export function canvas(w,h){
 if(typeof document!=='undefined'&&document.createElement){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 return typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null
}
export function gradient(T){
 const k=kit(T)
 if(!k.grad){
  const g=k.grad=new T.DataTexture(new Uint8Array([105,178,255]),3,1,T.RedFormat)
  g.minFilter=g.magFilter=T.NearestFilter;g.generateMipmaps=false;g.needsUpdate=true
 }
 return k.grad
}
// Cached toon material. vc: multiply by vertex colours (baked meshes). map: optional atlas.
export function toon(T,color=0xffffff,{vc=false,map=null,alphaTest=0}={}){
 const k=kit(T),key=[color,vc,map?.uuid,alphaTest].join()
 if(!k.mats.has(key))k.mats.set(key,new T.MeshToonMaterial({color,vertexColors:vc,map,alphaTest,gradientMap:gradient(T)}))
 return k.mats.get(key)
}
export function inkMat(T){
 const k=kit(T)
 if(!k.mats.has('ink'))k.mats.set('ink',new T.MeshBasicMaterial({color:INK,side:T.BackSide}))
 return k.mats.get('ink')
}
// Unit primitives (1 m across) so parts are scaled to size.
export function geo(T,name){
 const k=kit(T)
 if(typeof name!=='string')return name
 if(!k.geos.has(name))k.geos.set(name,{
  box:()=>new T.BoxGeometry(),ball:()=>new T.SphereGeometry(.5,16,12),tube:()=>new T.CylinderGeometry(.5,.5,1,16),
  hex:()=>new T.CylinderGeometry(.5,.5,1,6),cone:()=>new T.CylinderGeometry(0,.5,1,16),taper:()=>new T.CylinderGeometry(.5,.38,1,16),
  disc:()=>new T.CircleGeometry(.5,28),tri:()=>new T.CircleGeometry(.5,3),
  ring:()=>new T.TorusGeometry(.4,.1,6,18),ringInk:()=>new T.TorusGeometry(.4,.16,6,18),star:()=>new T.OctahedronGeometry(.5),
  wedge:()=>wedge(T),
  // low-poly variants for small, many-times details (pips, rivets, wheels, knobs)
  pip:()=>new T.CircleGeometry(.5,8),cyl8:()=>new T.CylinderGeometry(.5,.5,1,8),cone8:()=>new T.CylinderGeometry(0,.5,1,8),
  ball8:()=>new T.SphereGeometry(.5,10,7)
 }[name]())
 return k.geos.get(name)
}
// Triangular prism rising toward +z: bottom at y=0, top edge at z=+.5, y=1.
function wedge(T){
 const a=[-.5,0,-.5],b=[.5,0,-.5],c=[.5,0,.5],d=[-.5,0,.5],e=[-.5,1,.5],f=[.5,1,.5]
 const tris=[a,b,c,a,c,d, d,c,f,d,f,e, a,e,f,a,f,b, a,d,e, b,f,c]
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(tris.flat(),3))
 g.setAttribute('uv',new T.Float32BufferAttribute(tris.flatMap(v=>[v[0]+.5,v[2]+.5]),2))
 g.computeVertexNormals();return g
}
// Atlas cells (8x8 of 128px): 0-25 letters, BLANK white, SITE A/B, SPAWN, RULER, COVER,
// then DOMINO faces: 8 ivory (DOMINO+k) and 8 black (DOMINO+8+k). A domino face cell is drawn squashed 2:1 so it
// reads round on a face twice as tall as it is wide (one domino per wall height).
export const BLANK=26,SITE=27,SPAWN=29,RULER=30,COVER=31,DOMINO=32
const PIPS=[[6,6],[5,3],[4,2],[6,1],[3,3],[5,0],[2,1],[4,4]]
const PIP_AT={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],
 5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]}
const ABC=[0xe8402f,0x2f7fe0,0xf2b51c,0x2fa860,0xff7d1f,0x9a52d0]
export function atlas(T){
 const k=kit(T)
 if(k.atlas!==undefined)return k.atlas
 const el=canvas(1024,1024),c=el?.getContext?.('2d')
 if(!c?.fillRect)return k.atlas=null
 try{
 const cell=(i,draw)=>{c.save();c.translate(i%8*128,Math.floor(i/8)*128);draw();c.restore()}
 const hex=n=>'#'+n.toString(16).padStart(6,'0')
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
 for(let i=0;i<26;i++)cell(i,()=>{
  c.fillStyle='#fff';c.fillRect(0,0,128,128)
  c.strokeStyle=hex(ABC[i%6]);c.lineWidth=9;c.strokeRect(12,12,104,104)
  c.font='900 84px Impact,Arial Black,sans-serif';c.lineWidth=7;c.strokeStyle='#10131f'
  c.strokeText(String.fromCharCode(65+i),64,70);c.fillStyle=hex(ABC[(i+2)%6]);c.fillText(String.fromCharCode(65+i),64,70)
 })
 cell(BLANK,()=>{c.fillStyle='#fff';c.fillRect(-2,-2,132,132)})
 for(const [i,s] of [[SITE,'A'],[SITE+1,'B']])cell(i,()=>{
  c.fillStyle='#fff';c.beginPath();c.arc(64,64,60,0,7);c.fill()
  c.lineWidth=8;c.strokeStyle='#10131f';c.stroke();c.beginPath();c.arc(64,64,47,0,7);c.lineWidth=4;c.stroke()
  c.font='900 76px Impact,Arial Black,sans-serif';c.fillStyle='#10131f';c.fillText(s,64,68)
 })
 cell(SPAWN,()=>{
  c.beginPath()
  for(let j=0;j<10;j++){const r=j%2?26:60,a=j*Math.PI/5-Math.PI/2;c.lineTo(64+r*Math.cos(a),64+r*Math.sin(a))}
  c.closePath();c.fillStyle='#fff';c.fill();c.lineWidth=7;c.strokeStyle='#10131f';c.stroke()
 })
 cell(RULER,()=>{
  c.fillStyle='#fff';c.fillRect(-2,-2,132,132);c.fillStyle='#10131f'
  for(let j=0;j<16;j++)c.fillRect(j*8+2,0,2,j%4?18:34)
 })
 cell(COVER,()=>{
  c.fillStyle='#fff';c.fillRect(-2,-2,132,132);c.fillStyle='#e7dcc4';c.fillRect(0,38,128,26)
  c.fillStyle='#10131f';c.fillRect(18,46,92,4);c.fillRect(30,55,68,3)
 })
 for(const [k,pair] of PIPS.entries())for(const dark of [0,1])cell(DOMINO+k+dark*8,()=>{
  const bg=dark?'#1d2030':'#fbf1d8',fg=dark?'#fbf1d8':'#1d2030'
  c.fillStyle=bg;c.fillRect(-2,-2,132,132);c.fillStyle=fg;c.fillRect(12,61,104,6)
  pair.forEach((n,half)=>{for(const [x,y] of PIP_AT[n]||[]){c.beginPath();c.ellipse(64+x*34,32+half*64+y*16,12,6,0,0,7);c.fill()}})
 })
 }catch{return k.atlas=null}
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return k.atlas=t
}
function cellUV(cell,u,v){
 const e=.01,col=cell%8,row=Math.floor(cell/8)
 return [(col+e+u*(1-2*e))/8,1-(row+1-e-v*(1-2*e))/8]
}
// Bakes many transformed primitives into one vertex-coloured mesh plus one ink hull.
// Hull parts are grown by `line` metres per side (additive, so big slabs get thin lines too).
// o.fill=false adds only the hull: one silhouette for a run of slats whose own hulls would overlap.
export function baker(T,{line=.025,cell=null}={}){
 const fill=[],hull=[],q=new T.Quaternion(),e=new T.Euler()
 return {
  fill,hull,
  add(color,x,y,z,w,h,d,shape='box',r=null,o={}){
   const g=geo(T,shape),p=new T.Vector3(x,y,z)
   if(r)q.setFromEuler(e.set(r[0]||0,r[1]||0,r[2]||0,r[3]||'XYZ'));else q.identity()
   if(o.fill!==false)fill.push({g,m:new T.Matrix4().compose(p,q,new T.Vector3(w,h,d)),c:color,cells:o.cells??cell})
   const t=o.line??line
   if(t>0)hull.push({g:o.hull?geo(T,o.hull):g,m:new T.Matrix4().compose(p,q,new T.Vector3(w+2*t,h+2*t,d+2*t))})
   return this
  },
  // Already-placed geometry (tubes along curves): identity transform, optional fatter hull geometry.
  raw(color,g,hullGeo){
   fill.push({g,m:new T.Matrix4(),c:color,cells:cell})
   if(hullGeo)hull.push({g:hullGeo,m:new T.Matrix4()})
   return this
  },
  mesh(mat=toon(T,0xffffff,{vc:true}),ink=true){
   const out=new T.Group()
   if(fill.length)out.add(new T.Mesh(merge(T,fill),mat))
   if(ink&&hull.length)out.add(new T.Mesh(merge(T,hull,true),inkMat(T)))
   return out
  }
 }
}
export function merge(T,parts,bare=false){
 let nv=0,ni=0
 for(const {g} of parts){const n=g.attributes.position.count;nv+=n;ni+=g.index?g.index.count:n}
 const pos=new Float32Array(nv*3),idx=new Uint32Array(ni),nor=bare?null:new Float32Array(nv*3),uv=bare?null:new Float32Array(nv*2),col=bare?null:new Float32Array(nv*3)
 const v=new T.Vector3(),nm=new T.Matrix3(),c=new T.Color(),c2=new T.Color()
 let o=0,k=0
 for(const p of parts){
  const P=p.g.attributes.position,N=p.g.attributes.normal,U=p.g.attributes.uv,I=p.g.index
  nm.getNormalMatrix(p.m)
  const many=Array.isArray(p.c)
  if(!bare&&!many)c.set(p.c)
  for(let i=0;i<P.count;i++){
   v.fromBufferAttribute(P,i).applyMatrix4(p.m);pos.set([v.x,v.y,v.z],(o+i)*3)
   if(bare)continue
   if(N){v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor.set([v.x,v.y,v.z],(o+i)*3)}
   let u=U?U.getX(i):0,w=U?U.getY(i):0
   const face=i>>2,cell=Array.isArray(p.cells)?p.cells[face]:p.cells
   if(cell!=null)[u,w]=cellUV(cell,u,w)
   uv.set([u,w],(o+i)*2)
   const cc=many?c2.set(p.c[face]??p.c[0]):c
   col.set([cc.r,cc.g,cc.b],(o+i)*3)
  }
  if(I)for(let i=0;i<I.count;i++)idx[k++]=I.getX(i)+o
  else for(let i=0;i<P.count;i++)idx[k++]=i+o
  o+=P.count
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 if(!bare){g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(col,3))}
 g.setIndex(new T.BufferAttribute(idx,1))
 g.computeBoundingSphere()
 return g
}
// Deterministic pseudo-random from numbers, for stable dressing.
export const hash=(...n)=>{let s=n.reduce((a,b)=>Math.imul(a^Math.round(b*97),2654435761)>>>0,7);s^=s>>>15;return (Math.imul(s,2246822519)>>>0)/4294967296}
const pick=(a,...n)=>a[Math.floor(hash(...n)*a.length)]

const THEMES={
 toybox:{sky:0xffd27a,top:0xffeab0,fog:0xf6c27a,ground:0x8a5a3c,rim:0x9fd0ff,
  floors:[0x3fae73,0x3b8fd4,0x9a5bc9,0xe86a4f],side:WOOD,books:[0xe63b2e,0x2a6fdb,0xf5c22e,0x29a35a,0x8e4fd1]},
 yard:{sky:0x6cc4ff,top:0xc9ecff,fog:0xbfe6ff,ground:0x5f8f3a,rim:0xffe1a6,
  floors:[0x63c04a,0x6fcb52,0x58b443],side:0x8a5a33,books:[0xc88b4f,0xb97b42]}
}
// Ramps: height at the axis-min edge is y0 when sign>0, else y1 (rises along sign on axis).
const rampEnds=r=>r.sign>0?[r.y0,r.y1]:[r.y1,r.y0]
const ref=(v,list)=>v==null?null:typeof v==='object'?v:list?.[v]??list?.find?.(a=>a.id===v)??null

const LOOKS={...townLooks,...factoryLooks}
const DECOR={...toyDecor,...yardDecor,...townDecor,...factoryDecor}
// Two rooms can each emit a wall in the same space (under a ledge, beside stairs). Drawn whole, their materials
// z-fight; so where walls of different areas overlap with the same thin span, each draws only the half facing its room.
export function wallFaces(bx,areas){
 const out=new Map(),W=bx.filter(b=>b.kind==='wall'),A=b=>ref(b.area,areas),thinX=b=>b.x1-b.x0<b.z1-b.z0
 for(let i=0;i<W.length;i++)for(let j=i+1;j<W.length;j++){
  const p=W[i],q=W[j],ap=A(p),aq=A(q)
  if(!ap||!aq||ap===aq||thinX(p)!==thinX(q))continue
  const X=thinX(p),[lo,hi]=X?['x0','x1']:['z0','z1'],[l0,l1]=X?['z0','z1']:['x0','x1']
  if(Math.abs(p[lo]-q[lo])>.01||Math.abs(p[hi]-q[hi])>.01)continue
  if(Math.min(p[l1],q[l1])-Math.max(p[l0],q[l0])<.05||Math.min(p.y1,q.y1)-Math.max(p.y0,q.y0)<.05)continue
  const m=(p[lo]+p[hi])/2,c=a=>X?(a.x0+a.x1)/2:(a.z0+a.z1)/2
  for(const [b,a] of [[p,ap],[q,aq]])if(!out.has(b))out.set(b,{...b,...(c(a)>m?{[lo]:m}:{[hi]:m})})
 }
 return out
}
export function buildLevel(T,level,theme='toybox'){
 const yard=theme==='yard',S=THEMES[yard?'yard':'toybox'],map=atlas(T)
 const B=baker(T,{line:.035,cell:BLANK}),D=baker(T,{line:0,cell:BLANK})
 const ground=(x,z,y)=>{const g=level.groundAt?.(x,z,y,.05);return Number.isFinite(g)?g:0}
 const bx=level.boxes||[]
 const xs=bx.flatMap(b=>[b.x0,b.x1]),zs=bx.flatMap(b=>[b.z0,b.z1])
 const bounds={x0:Math.min(0,...xs),x1:Math.max(0,...xs),z0:Math.min(0,...zs),z1:Math.max(0,...zs)}
 const box=(c,b,o)=>B.add(c,(b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2,b.x1-b.x0,b.y1-b.y0,b.z1-b.z0,'box',null,o)
 const along=b=>b.x1-b.x0>=b.z1-b.z0
 // Split a box into n slices along its long axis (blocks, planks, pickets).
 function slices(b,n,f,gap=0){
  const X=along(b),len=X?b.x1-b.x0:b.z1-b.z0,s=len/n
  for(let i=0;i<n;i++){
   const a=(X?b.x0:b.z0)+i*s+gap/2,c=a+s-gap
   f(X?{...b,x0:a,x1:c}:{...b,z0:a,z1:c},i,X)
  }
 }
 function book(b,c,i,flip=false,under=false,X=along(b)){
  const t=Math.min(.08,(b.y1-b.y0)/4),ins=.06,mid={y0:b.y0+t,y1:b.y1-t}
  box(c,{...b,y0:b.y1-t},{cells:[BLANK,BLANK,COVER,BLANK,BLANK,BLANK],line:.03})
  box(c,{...b,y1:b.y0+t},under?{cells:[BLANK,BLANK,BLANK,COVER,BLANK,BLANK]}:undefined)
  box(0xfff4d6,{x0:b.x0+ins,x1:b.x1-ins,z0:b.z0+ins,z1:b.z1-ins,...mid},{line:.015})
  // spine on one side face along X (the long axis unless told)
  box(c,X?(flip?{...b,z0:b.z1-ins,...mid}:{...b,z1:b.z0+ins,...mid}):(flip?{...b,x0:b.x1-ins,...mid}:{...b,x1:b.x0+ins,...mid}),{line:.015})
 }
 // Book Bridge: two staggered layers of books with ragged overhangs, alternating spines, titled undersides and a few
 // thin cross books below. The top layer stays exactly at b.y1 (decals and rails sit on it).
 function bridge(b,i){
  const X=along(b),o=X?b.x0:b.z0,len=X?b.x1-b.x0:b.z1-b.z0,n=Math.max(1,Math.round(len/2.4)),s=len/n,lo=b.y0+(b.y1-b.y0)*.45
  const span=(a,c)=>X?{x0:a,x1:c}:{z0:a,z1:c},side=(e0,e1)=>X?{z0:b.z0-e0,z1:b.z1+e1}:{x0:b.x0-e0,x1:b.x1+e1}
  for(const [y0,y1,k] of [[lo,b.y1,0],[b.y0-.05,lo,1]])for(let j=-k;j<n;j++){
   const a=Math.max(o,o+j*s+k*s/2)+.03,c=Math.min(o+len,o+(j+1)*s+k*s/2)-.03,e=m=>hash(b.x0,b.z0,j,k,m)*.16
   if(c-a>.3)book({...b,...span(a,c),...side(e(1),e(2)),y0,y1},pick(S.books,b.x0,b.z0,j,k+i),j,(j+k)%2,k,X)
  }
  for(const t of len>7?[.15,.5,.85]:[.2,.8]){
   const m=o+len*t
   book({...b,...span(m-.45,m+.45),...side(.06,.06),y0:b.y0-.21,y1:b.y0-.05},pick(S.books,m,i),t*9,t>.5,true)
  }
 }
 function post(x,z,top,i){
  const g=ground(x,z,top-.6)
  if(top-g<.5)return
  if(yard)B.add(WOOD,x,(top+g)/2,z,.22,top-g,.22)
  else crayon(x,z,g,top,.2,pick(ABC,x,z,i))
 }
 function crayon(x,z,y0,y1,r,c,lying){
  const h=y1-y0
  B.add(c,x,y0+h*.42,z,r,h*.84,r,'tube')
  B.add(0xfff1d2,x,y0+h*.42,z,r*1.03,h*.4,r*1.03,'tube',null,{line:.012})
  B.add(c,x,y0+h*.92,z,r,h*.16,r,'cone')
 }
 function letterBlock(b,i){
  const w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0,L=n=>Math.floor(hash(b.x0,b.z0,b.y0,i,n)*26)
  const face=s=>s>.5?null:BLANK,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
  const cells=[face(Math.min(d,h))??L(1),face(Math.min(d,h))??L(2),face(Math.min(w,d))??L(3),BLANK,face(Math.min(w,h))??L(4),face(Math.min(w,h))??L(5)]
  B.add(hash(cx,cz,i)<.5?0xfff1d6:0xf7dcae,cx,(b.y0+b.y1)/2,cz,w,h,d,'box',null,{cells})
 }
 // ---- Area dressing (docs/RENO.md `deco`): wall materials, partial paint, hazard stripes, themed roofs ----
 const thin=b=>along(b)?b.z1-b.z0:b.x1-b.x0
 // +1/-1: the side of the wall's thin axis that faces into its area (0: unknown, dress both faces)
 const inward=(b,area)=>{
  if(!area)return 0
  const X=along(b),c=X?(area.z0+area.z1-b.z0-b.z1):(area.x0+area.x1-b.x0-b.x1)
  return Math.abs(c)<1e-6?0:Math.sign(c)
 }
 // Run-local placement: u along the run (from its min end), y, f = offset from the wall centre plane along the normal.
 function onRun(b,c,u,y,f,lu,h,lf,shape='box',o){
  const X=along(b),mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2
  B.add(c,X?b.x0+u:mx+f,y,X?mz+f:b.z0+u,X?lu:lf,h,X?lf:lu,shape,null,o)
 }
 // A flat facing detail (pip, rivet, flower) on face side s (+1/-1) of the run.
 function dot(b,s,c,u,y,r,lift=.015){
  const X=along(b),mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2,f=s*(thin(b)/2+lift)
  B.add(c,X?b.x0+u:mx+f,y,X?mz+f:b.z0+u,r,r,1,'pip',[0,X?(s>0?0:Math.PI):(s>0?Math.PI/2:-Math.PI/2),0],{line:0})
 }
 const sides=(b,area)=>{const s=inward(b,area);return s?[s]:[1,-1]}
 const rowsOf=b=>{const h=b.y1-b.y0,n=Math.max(1,Math.round(h/(level.wall||3.6)));return [n,h/n]}
 const WALLS={
  // One letter block per wall height (3.6 m on the stock maps), so each face reads as a single giant block.
  letters(b){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),[rows,s]=rowsOf(b)
   for(let r=0;r<rows;r++)slices({...b,y0:b.y0+r*s,y1:b.y0+(r+1)*s},Math.max(1,Math.round(len/s)),(c,j)=>letterBlock(c,j+r*31))
  },
  // Giant standing dominoes, one wall-height tall and half as wide: black or ivory, pips + centre line from the atlas.
  domino(b){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),[rows,s]=rowsOf(b)
   for(let r=0;r<rows;r++)slices({...b,y0:b.y0+r*s,y1:b.y0+(r+1)*s},Math.max(1,Math.round(len/(s/2))),(c,j,X)=>{
    const dark=hash(c.z0,c.x0,r,3)<.5,k=DOMINO+Math.floor(hash(c.x0,c.z0,r)*8)+(dark?8:0),f=X?[BLANK,BLANK,BLANK,BLANK,k,k]:[k,k,BLANK,BLANK,BLANK,BLANK]
    // pip faces take their colour from the atlas cell; the rim and top are the body colour
    const body=dark?0x1d2030:0xfbf1d8,col=f.map(v=>v===BLANK?body:0xffffff)
    box(col,c,{cells:f})
   },.05)
  },
  // Dollhouse wallpaper: pastel base, striped wainscot under a dado rail, sparse flowers above, skirting and crown trim.
  wallpaper(b,area,deco,i){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),h=b.y1-b.y0,t=thin(b),y0=b.y0
   const base=pick([0xffd6e2,0xd6ecff,0xfff0bd,0xdcf4d2],area?.id?.length??i,i),acc=deco.accent??0xf28fb0
   box(base,b)
   const dado=y0+Math.min(1.3,h*.36)
   for(const s of sides(b,area)){
    const F=v=>s*(t/2+v)
    onRun(b,0xfff6e6,len/2,y0+.14,F(.03),len,.28,.06,'box',{line:.015})
    onRun(b,WOOD,len/2,dado,F(.04),len,.12,.08,'box',{line:.015})
    onRun(b,0xfff6e6,len/2,b.y1-.1,F(.03),len,.2,.06,'box',{line:.015})
    for(let u=.45;u<len-.25;u+=.9)onRun(b,acc,u,(y0+.28+dado-.06)/2,F(.01),.3,dado-.06-(y0+.28),.02,'box',{line:0})
    for(let k=0,u=.6;u<len-.3;u+=1.1,k++){
     const y=y0+h*(k%2?.58:.8)
     if(y>b.y1-.45)continue
     dot(b,s,acc,u,y,.36);if(k%2)dot(b,s,GOLD,u,y,.13,.02)
    }
   }
  },
  // Navy space panels: one bolted plate per ~2.4 m, a trim band and a yellow kick strip, rivets at the corners.
  panel(b,area,deco){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),h=b.y1-b.y0,t=thin(b),n=Math.max(1,Math.round(len/2.4)),p=len/n,acc=deco.accent??0x7fd6ff
   slices(b,n,c=>box(0x263a72,c),.04)
   for(const s of sides(b,area)){
    const F=v=>s*(t/2+v)
    onRun(b,acc,len/2,b.y0+h*.62,F(.02),len,.14,.04,'box',{line:.012})
    onRun(b,0xf2c12e,len/2,b.y0+.2,F(.02),len,.16,.04,'box',{line:.012})
    for(let j=0;j<n;j++)for(const [du,y] of [[.22,b.y0+.5],[p-.22,b.y0+.5],[.22,b.y1-.25],[p-.22,b.y1-.25]])dot(b,s,STEEL,j*p+du,y,.12)
   }
  },
  // Factory corrugated steel: sheet panels (deco.accent tints them) with raised ribs, a dark kick plate and a cap.
  corrugated(b,area,deco){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),h=b.y1-b.y0,t=thin(b),c=deco.accent??0x5b84b8,n=Math.max(1,Math.round(len/3))
   slices(b,n,s=>box(c,s),.03)
   const rib=new T.Color(c).multiplyScalar(1.18).getHex(),dark=new T.Color(c).multiplyScalar(.6).getHex()
   for(const s of sides(b,area)){
    const F=v=>s*(t/2+v)
    for(let u=.25;u<len-.1;u+=.5)onRun(b,rib,u,b.y0+.45+(h-.65)/2,F(.03),.16,h-.65,.06,'box',{line:0})
    onRun(b,0x3d4a5c,len/2,b.y0+.22,F(.04),len,.44,.08,'box',{line:.012})
    onRun(b,dark,len/2,b.y1-.09,F(.03),len,.18,.06,'box',{line:.012})
   }
  },
  // Packing-room cardboard: carton panels with a corrugated top edge, tape over each seam and printed marks
  // (this-way-up arrows, a robot-face logo, a fragile glass).
  cardboard(b,area,deco){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),h=b.y1-b.y0,t=thin(b),n=Math.max(1,Math.round(len/2.4)),p=len/n,X=along(b)
   slices(b,n,(s,j)=>box(j%2?0xbf8b50:0xc8955a,s),.02)
   for(const s of sides(b,area)){
    const F=v=>s*(t/2+v),ry=X?(s>0?0:Math.PI):(s>0?Math.PI/2:-Math.PI/2)
    const tri=(c,u,y,r,rz)=>{const mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2,f=s*(t/2+.02);B.add(c,X?b.x0+u:mx+f,y,X?mz+f:b.z0+u,r,r,1,'tri',[0,ry,rz],{line:0})}
    onRun(b,0xa8763f,len/2,b.y1-.08,F(.02),len,.16,.04,'box',{line:0})
    for(let j=1;j<n;j++)onRun(b,0xe8c27e,j*p,(b.y0+b.y1)/2,F(.025),.32,h,.03,'box',{line:0})
    for(let j=0;j<n;j++){
     const u=(j+.5)*p,k=Math.floor(hash(b.x0,b.z0,j,s)*4),y=b.y0+h*.6
     if(k===0)for(const du of [-.3,.3]){tri(INK,u+du,y+.28,.42,Math.PI/2);onRun(b,INK,u+du,y-.05,F(.02),.1,.5,.01,'box',{line:0})}
     else if(k===1){ // square robot head with an antenna (a round face read as a skull)
      onRun(b,0xe8402f,u,y,F(.02),.8,.7,.01,'box',{line:0});onRun(b,0xe8402f,u,y+.45,F(.02),.06,.22,.01,'box',{line:0});dot(b,s,0xe8402f,u,y+.6,.18)
      dot(b,s,0xfff6e6,u-.18,y+.08,.2,.025);dot(b,s,0xfff6e6,u+.18,y+.08,.2,.025);onRun(b,0xfff6e6,u,y-.18,F(.025),.4,.08,.01,'box',{line:0})}
     else if(k===2){tri(0xe8402f,u,y+.15,.5,-Math.PI/2);onRun(b,0xe8402f,u,y-.2,F(.02),.06,.45,.01,'box',{line:0});onRun(b,0xe8402f,u,y-.42,F(.02),.32,.06,.01,'box',{line:0})}
    }
   }
  },
  // yard shed: red board courses
  brick(b){
   const h=b.y1-b.y0,rows=Math.max(1,Math.round(h/.3)),s=h/rows
   for(let r=0;r<rows;r++)box(r%2?0xc8402f:0xb53627,{...b,y0:b.y0+r*s,y1:b.y0+(r+1)*s},{line:.015})
  },
  // pickets with pointed tops: thin per-board lines (overlapping fat hulls broke into spikes), one bold run silhouette.
  // A painted run dips the lower part of each picket (ragged top) instead of laying a slab over the gaps.
  fence(b,area,deco){
   const len=Math.max(b.x1-b.x0,b.z1-b.z0),P=deco.paint,X0=along(b)?b.x0:b.z0
   slices(b,Math.max(1,Math.round(len/.34)),(s,j,X)=>{
    const top=s.y1-.18,c=j%2?0xf4e6c6:0xe9d6ae,w=X?s.x1-s.x0:s.z1-s.z0,u=((X?s.x0+s.x1:s.z0+s.z1)/2-X0)/len
    const ph=P&&u>=(P.from??0)&&u<=(P.to??1)?Math.min(top-s.y0,(s.y1-s.y0)*(P.frac??.55)*(.9+hash(s.x0,s.z0)*.2)):0
    if(ph>0){box(P.color,{...s,y1:s.y0+ph},{line:0});if(top>s.y0+ph)box(c,{...s,y0:s.y0+ph,y1:top},{line:0});box(0,{...s,y1:top},{fill:false,line:.01})}
    else box(c,{...s,y1:top},{line:.01})
    B.add(c,(s.x0+s.x1)/2,top,(s.z0+s.z1)/2,w*.7,w*.7,Math.min(s.x1-s.x0,s.z1-s.z0)*.9,'box',X?[0,0,Math.PI/4]:[Math.PI/4,0,0],{line:.008})
   },.03)
   box(0,{...b,y1:b.y1-.18},{fill:false})
  }
 }
 // Partial paint: the lower `frac` of the wall over from..to of this run, dipped look with a ragged, tongued top edge;
 // optional hazard stripes (diagonal black bands, framed) over the painted part. Each wall box is one run.
 function paint(b,area,deco,mat){
  const P=deco.paint||{color:0x8a8f99,frac:.4},len=Math.max(b.x1-b.x0,b.z1-b.z0),h=b.y1-b.y0,t=thin(b)
  const u0=len*Math.max(0,P.from??0),u1=len*Math.min(1,P.to??1),top=h*Math.min(1,P.frac??.55)
  if(u1-u0<.2||top<.1)return
  if(P.side&&wallSide(b,area)!==P.side)return
  if(deco.paint&&P.style==='scribble')scribble(b,area,P,u0,u1,top)
  else if(deco.paint&&mat!=='fence'&&top>=h*.95)onRun(b,P.color,(u0+u1)/2,b.y0+h/2,0,u1-u0,h,t+.04,'box',{line:0})
  else if(deco.paint&&mat!=='fence'){
   for(let u=u0,k=0;u<u1-.01;k++){
    const w=Math.min(u1-u,.7+hash(b.x0,b.z0,k)*.8),y=Math.min(h,top*(.92+hash(b.z0,b.x0,k,1)*.16))
    onRun(b,P.color,u+w/2,b.y0+y/2,0,w,y,t+.04,'box',{line:0})
    // a rounded tongue now and then
    if(hash(k,b.x0,b.z0,2)<.3&&w>.3&&y+.5<h){
     const tu=u+w*(.3+hash(k,3)*.4),th=.18+hash(k,b.x0,4)*.3
     onRun(b,P.color,tu,b.y0+y+th/2,0,.16,th,t+.04,'box',{line:0})
     const X=along(b),mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2
     B.add(P.color,X?b.x0+tu:mx,b.y0+y+th,X?mz:b.z0+tu,.16,t+.04,.16,'cyl8',X?[Math.PI/2,0,0]:[0,0,Math.PI/2],{line:0})
    }
    u+=w
   }
  }
  if(deco.stripes==null)return
  // framed hazard band in the lower part of the paint
  const y0=b.y0+Math.min(.25,top*.15),y1=b.y0+Math.max(top*.15+.3,Math.min(top-.12,1.25)),bh=y1-y0,X=along(b)
  if(bh<.2)return
  onRun(b,deco.stripes,(u0+u1)/2,(y0+y1)/2,0,u1-u0,bh,t+.06,'box',{line:0})
  for(const [yy,hh] of [[y0,.1],[y1,.1]])onRun(b,INK,(u0+u1)/2,yy,0,u1-u0,hh,t+.08,'box',{line:0})
  for(const uu of [u0+.05,u1-.05])onRun(b,INK,uu,(y0+y1)/2,0,.1,bh,t+.08,'box',{line:0})
  // diagonal bands: flat parallelograms on both faces, clipped to the band
  const pos=[],mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2,base=X?b.x0:b.z0,sw=.32
  const V=(u,y,f)=>X?[base+u,y,mz+f]:[mx+f,y,base+u]
  for(const s of [1,-1]){
   const f=s*(t/2+.035)
   for(let a=u0-bh;a<u1;a+=sw*2.4){
    const q=[[a,y0],[a+sw,y0],[a+sw+bh,y1],[a+bh,y1]].map(([u,y])=>V(Math.min(u1,Math.max(u0,u)),y,f))
    const tri=(X?s>0:s<0)?[0,1,2,0,2,3]:[0,2,1,0,3,2]
    for(const n of tri)pos.push(...q[n])
   }
  }
  if(pos.length){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals()
   B.raw(INK,g)
  }
 }
 // Which edge of its area a wall run sits on: 'n' (-z), 's' (+z), 'w' (-x), 'e' (+x), matching the HUD compass.
 function wallSide(b,area){
  if(!area)return null
  const X=along(b),c=X?(b.z0+b.z1)/2:(b.x0+b.x1)/2
  return X?(Math.abs(c-area.z0)<Math.abs(c-area.z1)?'n':'s'):(Math.abs(c-area.x0)<Math.abs(c-area.x1)?'w':'e')
 }
 // Crayon scribble: a fat zigzag of waxy strokes across from..to, up to the paint height, on the inward face(s).
 function scribble(b,area,P,u0,u1,top){
  const X=along(b),t=thin(b),mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2,lo=.35,hi=Math.max(lo+.4,top)
  for(const s of sides(b,area)){
   const f=s*(t/2+.02)
   for(let k=0,u=u0+.2;u<u1-.3;k++){
    const du=.32+hash(k,b.x0,b.z0)*.25,ya=b.y0+lo+hash(k,1,b.z0)*.25,yb=b.y0+hi-hash(k,2,b.x0)*.35
    const a=Math.atan2(du,yb-ya)*(k%2?1:-1),len=Math.hypot(du,yb-ya),cu=u+du/2
    B.add(P.color,X?b.x0+cu:mx+f,(ya+yb)/2,X?mz+f:b.z0+cu,X?.13:.02,len,X?.02:.13,'box',X?[0,0,a]:[-a,0,0],{line:0})
    u+=du
   }
  }
 }
 // Themed roof over an area's roof slab: a pitched dollhouse gable or a striped canvas tent, ridge along the long side.
 function roof(b,deco){
  const X=along(b),L=X?b.x1-b.x0:b.z1-b.z0,W=X?b.z1-b.z0:b.x1-b.x0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
  const canvas=deco.roof==='canvas',rise=Math.min(2.6,W*.35),e=canvas?.25:.45,acc=deco.accent??(canvas?0xf2ead2:0xe0577a)
  box(canvas?0xe9dcb8:0xfff3dc,b,{line:.02})
  const n=canvas?Math.max(2,Math.round(L/1.6)):1,s=(L+2*e)/n
  for(let j=0;j<n;j++){
   const u=-L/2-e+s*(j+.5),c=canvas?(j%2?acc:0x4f9a5a):acc
   for(const side of [-1,1]){
    // wedge rises toward local +z: turn it so the tall edge meets the ridge
    const off=side*(W/2+e)/2
    B.add(c,X?cx+u:cx+off,b.y1,X?cz+off:cz+u,s,rise,(W/2+e),'wedge',[0,X?(side>0?Math.PI:0):(side>0?-Math.PI/2:Math.PI/2),0],{line:canvas?.02:.03})
   }
  }
  B.add(canvas?0x7a4a2e:0xfff3dc,cx,b.y1+rise,cz,X?L+2*e:.22,.22,X?.22:L+2*e,'box',null,{line:.02})
  if(!canvas)for(const side of [-1,1])for(let k=1;k<4;k++){
   // shingle courses: thin slabs following the slope
   const f=k/4,a=Math.atan2(rise,W/2+e),off=side*(W/2+e)*(1-f)
   B.add(0xc94468,X?cx:cx+off,b.y1+rise*f+.03,X?cz+off:cz,X?L+2*e:.08,.06,X?.08:L+2*e,'box',X?[side*a,0,0]:[0,0,-side*a],{line:0})
  }
 }
 const areaIndex=a=>Math.max(0,level.areas?.indexOf(a)??0)
 const faceIn=wallFaces(bx,level.areas)
 for(const b of [...bx,...(level.ghosts||[])]){
  const area=ref(b.area,level.areas),i=area?areaIndex(area):Math.floor(hash(b.x0,b.z0)*4)
  if(b.kind==='floor'){
   const up=b.y1>.6
   if(up&&LOOKS[area?.deco?.slab])LOOKS[area.deco.slab]({B,D,hash},b,area)
   else if(!yard&&up)bridge(b,i)
   else if(yard&&up){
    slices(b,Math.max(1,Math.round((along(b)?b.x1-b.x0:b.z1-b.z0)/.32)),(s,j)=>box(j%2?0xc88b4f:0xd69a5c,s,{line:.01}),.025)
    box(0,b,{fill:false})
   }
   else{
    const sand=yard&&/sand/i.test(area?.label||''),top=area?.deco?.floor??(sand?0xf1d08a:S.floors[i%S.floors.length])
    box([S.side,S.side,top,S.side,S.side,S.side],b)
   }
   if(up&&area?.deco?.posts!==false)for(const [x,z] of [[b.x0+.16,b.z0+.16],[b.x1-.16,b.z0+.16],[b.x0+.16,b.z1-.16],[b.x1-.16,b.z1-.16]])post(x,z,b.y0,i)
  }else if(b.kind==='wall'){
   const w=faceIn.get(b)||b,deco=area?.deco||{},mat=deco.wall||(yard?(area?.roof?'brick':'fence'):'letters')
   ;(WALLS[mat]||WALLS.letters)(w,area,deco,i)
   if(deco.paint||deco.stripes)paint(w,area,deco,mat)
  }else if(b.kind==='rail'){
   const X=along(b),len=X?b.x1-b.x0:b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,r=yard?.11:.17
   // local +y of tubes/cones points toward the axis-min end
   const rot=X?[0,0,Math.PI/2]:[-Math.PI/2,0,0],ax=(t,l,c,shape)=>B.add(c,X?cx+t:cx,b.y1-r/2,X?cz:cz+t,r,l,r,shape,rot)
   if(LOOKS[area?.deco?.rail])LOOKS[area.deco.rail]({B,D,hash},b,area)
   else if(yard){
    B.add(WOOD,cx,b.y1-.06,cz,X?len:.14,.12,X?.14:len)
    for(let t=-len/2+.2;t<=len/2-.1;t+=.45)B.add(0xd69a5c,X?cx+t:cx,(b.y0+b.y1-.12)/2,X?cz:cz+t,.07,b.y1-b.y0-.12,.07)
   }else{
    const body=len-.5,c=pick(ABC,cx,cz)
    ax(.02,body,c,'hex')
    ax(len/2-.13,.22,0xff8fa8,'tube')
    ax(-len/2+.14,.26,0xf2d2a0,'cone')
    for(let t=-len/2+.8;t<len/2-.4;t+=2.4)B.add(pick(ABC,cx,t),X?cx+t:cx,(b.y0+b.y1-r)/2,X?cz:cz+t,.24,b.y1-b.y0-r,.24)
   }
  }else if(b.kind==='roof'){
   if(area?.deco?.roof==='gable'||area?.deco?.roof==='canvas')roof(b,area.deco)
   else if(LOOKS[area?.deco?.roof])LOOKS[area.deco.roof]({B,D,hash},b,area)
   else if(yard)slices(b,Math.max(1,Math.round(Math.max(b.x1-b.x0,b.z1-b.z0)/.4)),(s,j)=>box(j%2?0xd2463a:0xbd3b30,s,{line:.02}))
   else book(b,S.books[(i+2)%S.books.length],i)
  }else if(b.kind==='prop')prop(b,ref(b.prop,level.props)?.kind||b.kind)
 }
 function prop(b,kind){
  const w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,cy=(b.y0+b.y1)/2,X=w>=d
  const c=pick(ABC,cx,cz,h),r=Math.min(w,d)
  if(kind==='block')letterBlock(b,7)
  else if(kind==='crayon'){
   if(h>=Math.max(w,d)*.9)crayon(cx,cz,b.y0,b.y1,r,c)
   else{
    const len=Math.max(w,d),rot=X?[0,0,-Math.PI/2]:[Math.PI/2,0,0],o=t=>X?[cx+t,cz]:[cx,cz+t],[x1,z1]=o(-len*.08),[x2,z2]=o(len*.42)
    B.add(c,x1,cy,z1,h,len*.84,h,'tube',rot)
    B.add(0xfff1d2,x1,cy,z1,h*1.03,len*.4,h*1.03,'tube',rot,{line:.012})
    B.add(c,x2,cy,z2,h,len*.16,h,'cone',rot)
   }
  }else if(kind==='book'){
   const n=Math.max(1,Math.round(h/.3)),s=h/n
   for(let j=0;j<n;j++)book({...b,y0:b.y0+j*s,y1:b.y0+(j+1)*s},pick(S.books.concat(ABC),cx,cz,j),j)
  }else if(kind==='cup'||kind==='bucket'||kind==='pot'){
   const col=kind==='pot'?0xd9703f:kind==='bucket'?pick([0x2f7fe0,0xf2b51c,0xe8402f],cx,cz):c
   B.add(col,cx,cy,cz,w,h,d,'taper')
   B.add(col,cx,b.y1-.05,cz,w*1.06,.1,d*1.06,'tube')
   if(kind!=='cup')B.add(kind==='pot'?0x5b3a22:0xf1d08a,cx,b.y1-.03,cz,w*.9,.04,d*.9,'tube',null,{line:0})
   if(kind==='pot')for(let j=0;j<3;j++){
    const a=j*2.1+hash(cx,cz)*6,x=cx+Math.cos(a)*w*.22,z=cz+Math.sin(a)*d*.22
    B.add(0x2f9a45,x,b.y1+.18,z,.04,.36,.04,'tube',null,{line:.01})
    B.add(pick([0xff5c8a,0xffd23c,0xffffff,0x9a52d0],x,z),x,b.y1+.4,z,.2,.12,.2,'ball')
    B.add(0xffd23c,x,b.y1+.43,z,.08,.06,.08,'ball',null,{line:0})
   }
  }else if(kind==='ball'){
   B.add(c,cx,cy,cz,w,h,d,'ball')
   B.add(0xffffff,cx,cy,cz,w*1.01,h*.25,d*1.01,'ball',null,{line:0})
  }else if(kind==='train'){
   const L=X?w:d,W=X?d:w,ax=(t,y,a,hh,b2,col,shape='box',r2=null)=>B.add(col,X?cx+t:cx,y,X?cz:cz+t,X?a:b2,hh,X?b2:a,shape,r2)
   ax(0,b.y0+h*.42,L,h*.5,W,c)
   ax(L*.25,b.y0+h*.78,L*.4,h*.36,W*.92,0xf2b51c)
   ax(-L*.3,b.y0+h*.82,W*.32,h*.36,W*.32,NAVY,'tube')
   for(const t of [-.32,0,.32])for(const s of [-1,1])B.add(NAVY,X?cx+t*L:cx+s*W*.5,b.y0+h*.16,X?cz+s*W*.5:cz+t*L,h*.32,.08,h*.32,'tube',X?[Math.PI/2,0,0]:[0,0,Math.PI/2])
  }else if(kind==='plank'||kind==='table'||kind==='bench'){
   box(WOOD,{...b,y0:b.y1-Math.min(.12,h)})
   if(h>.3)for(const [x,z] of [[b.x0+.12,b.z0+.12],[b.x1-.12,b.z0+.12],[b.x0+.12,b.z1-.12],[b.x1-.12,b.z1-.12]])B.add(0xa86d3d,x,(b.y0+b.y1-.12)/2,z,.12,h-.12,.12)
  }else if(kind==='sandbox'){
   box(0xf1d08a,{...b,y1:b.y1-.05},{line:.02})
   for(const [x0,x1,z0,z1] of [[b.x0,b.x1,b.z0,b.z0+.12],[b.x0,b.x1,b.z1-.12,b.z1],[b.x0,b.x0+.12,b.z0,b.z1],[b.x1-.12,b.x1,b.z0,b.z1]])box(0xe8402f,{x0,x1,z0,z1,y0:b.y0,y1:b.y1})
  }else if(kind==='hose'){
   B.add(0x2f9a45,cx,cy,cz,w,h,d,'tube',X?[Math.PI/2,0,0]:[0,0,Math.PI/2])
   B.add(0xf2b51c,cx,cy,cz,w*.4,h*1.1,d*.4,'tube',X?[Math.PI/2,0,0]:[0,0,Math.PI/2])
  }else if(DECOR[kind]){
   // Themed landmark pieces (docs/RENO.md): each fills its own collision box; see decor-toy.js / decor-yard.js.
   DECOR[kind]({T,B,D,box,slices,book,letterBlock,crayon,hash,pick,ABC,S,yard,ground,level,BLANK,DOMINO,INK,NAVY,WOOD,CREAM,GOLD,STEEL},b,ref(b.prop,level.props)||{kind})
  }else{ // toy crate fallback
   box(c,b)
   box(0xfff1d6,{x0:b.x0-.01,x1:b.x1+.01,z0:b.z0-.01,z1:b.z1+.01,y0:cy-h*.08,y1:cy+h*.08},{line:.012})
  }
 }
 for(const r of level.ramps||[]){
  if(LOOKS[r.link?.look]){LOOKS[r.link.look]({B,D,hash},r);continue}
  const X=r.axis==='x',[lo,hi]=rampEnds(r),L=X?r.x1-r.x0:r.z1-r.z0,W=X?r.z1-r.z0:r.x1-r.x0
  const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,base=Math.min(lo,hi)-.35,H=hi-lo,up=H>=0
  if(r.kind==='stairs'){
   const n=Math.max(2,Math.round(Math.abs(H)/.22)),s=L/n
   for(let j=0;j<n;j++){
    const t0=(X?r.x0:r.z0)+j*s,top=lo+H*(up?j+1:j)/n,c=yard?(j%2?0xc88b4f:0xd69a5c):pick(S.books,cx,cz,j)
    const b=X?{x0:t0,x1:t0+s,z0:r.z0,z1:r.z1,y0:base,y1:top}:{x0:r.x0,x1:r.x1,z0:t0,z1:t0+s,y0:base,y1:top}
    if(yard)box(c,b);else book(b,c,j)
   }
  }else{
   // wedge rises toward +z locally; turn it so it rises toward the high end
   const ry=X?(up?Math.PI/2:-Math.PI/2):(up?0:Math.PI),span=Math.abs(H)+.35
   B.add(yard?0x8a5a33:pick(S.books,cx,cz),cx,base,cz,X?W:W,span,L,'wedge',[0,ry,0])
   const ang=Math.atan2(H,L),len=Math.hypot(L,H)
   B.add(yard?WOOD:0xf5d24a,cx,(lo+hi)/2-.04,cz,X?len:W,.08,X?W*.9:len,'box',X?[0,0,ang]:[-ang,0,0],{cells:yard?BLANK:[BLANK,BLANK,RULER,BLANK,BLANK,BLANK]})
  }
 }
 // Floor decals: sites and spawns
 for(const [i,s] of (level.sites||[]).entries()){
  const r=s.r||2.6,y=s.y??0
  D.add(i?0xff8a3c:0xffcf3c,s.x,y+.012,s.z,r*2,.004,r*2,'box',null,{cells:SITE+(s.name==='B'?1:s.name==='A'?0:i%2)})
 }
 for(const a of level.areas||[]){
  const t=/^spawn([01])$/.exec(a.tag||'');if(!t)continue
  const s=Math.min(3,(a.x1-a.x0)*.6,(a.z1-a.z0)*.6)
  D.add(TEAM_COLORS[+t[1]],(a.x0+a.x1)/2,(a.y||0)+.012,(a.z0+a.z1)/2,s,.004,s,'box',null,{cells:SPAWN})
 }
 dress(T,B,level,bounds,yard,ground)
 // Belts and lifts: frames bake into B; their moving parts are separate meshes animated by userData.update(dt).
 const mv=movers(T,B,level,{baker,canvas,toon,geo,inkMat,INK,NAVY,GOLD,STEEL})
 const g=B.mesh(toon(T,0xffffff,{vc:true,map}))
 if(D.fill.length)g.add(D.mesh(toon(T,0xffffff,{vc:true,map,alphaTest:map?.5:0}),false))
 if(yard)g.add(skyProps(T,bounds))
 if(mv.meshes.length)g.add(...mv.meshes)
 // Press rams and stamp heads (decor-factory.js): update returns their 'thump' sound events.
 const rg=rigs(T,level,{baker,hash})
 if(rg.meshes.length)g.add(...rg.meshes)
 g.name='level';g.userData.bounds=bounds;g.userData.update=dt=>{mv.update(dt);return rg.update(dt)}
 return g
}
// Out-of-bounds backdrop and decorations (no collision, so only outside play space or flat on floors).
function dress(T,B,level,b,yard,ground){
 const m=3,X0=b.x0-m,X1=b.x1+m,Z0=b.z0-m,Z1=b.z1+m,W=X1-X0,D=Z1-Z0,cx=(X0+X1)/2,cz=(Z0+Z1)/2
 const mid=(level.areas||[]).find(a=>a.tag==='mid')
 // A map may bring its own surroundings (graph.backdrop names a LOOKS entry, e.g. the factory shed).
 if(LOOKS[level.graph?.backdrop])LOOKS[level.graph.backdrop]({B,hash},{X0,X1,Z0,Z1,cx,cz,W,D},level)
 else if(!yard){
  B.add(0x7a4a2e,cx,-.6,cz,W+40,.5,D+40,'box',null,{line:0})
  const H=11,c=0xd9a066
  for(const [x,z,w,d] of [[cx,Z0-1,W+2,1],[cx,Z1+1,W+2,1],[X0-1,cz,1,D+2],[X1+1,cz,1,D+2]]){
   B.add(c,x,H/2-.4,z,w,H,d)
   B.add(0xe8402f,x,H-.2,z,w+.3,.5,d+.3)
  }
  for(const [x,z,k] of [[X0+1,Z0+1,0],[X1-1,Z0+1,1],[X0+1,Z1-1,2],[X1-1,Z1-1,3]]){
   const r=1.1,h=7+k,col=ABC[k]
   B.add(col,x,h*.42-.4,z,r,h*.84,r,'tube');B.add(0xfff1d2,x,h*.42-.4,z,r*1.02,h*.35,r*1.02,'tube');B.add(col,x,h*.92-.4,z,r,h*.16,r,'cone')
  }
  B.add(0xe8402f,X1-4,1,Z0+1.4,2.8,2.8,2.8,'ball')
  if(mid&&mid.deco?.track!==false){
   const ax=mid.x1-mid.x0>=mid.z1-mid.z0,y=(mid.y||0)+.02,len=(ax?mid.x1-mid.x0:mid.z1-mid.z0)-1.2,ox=(mid.x0+mid.x1)/2,oz=(mid.z0+mid.z1)/2
   for(const s of [-.3,.3])B.add(0x9aa6b8,ax?ox:ox+s,y+.03,ax?oz+s:oz,ax?len:.06,.05,ax?.06:len,'box',null,{line:.012})
   for(let t=-len/2;t<=len/2;t+=.5)B.add(0x8c4a2f,ax?ox+t:ox,y,ax?oz:oz+t,ax?.16:.86,.03,ax?.86:.16,'box',null,{line:.01})
  }
 }else{
  B.add(0x4f9a35,cx,-.6,cz,W+80,.5,D+80,'box',null,{line:0})
  for(let x=X0;x<X1;x+=.4)for(const z of [Z0-1.5,Z1+1.5])B.add(Math.round(x/.4)&1?0x8a5a33:0x9a6a3b,x+.2,1.3,z,.36,3.2,.12,'box',null,{line:.01})
  for(let z=Z0;z<Z1;z+=.4)for(const x of [X0-1.5,X1+1.5])B.add(Math.round(z/.4)&1?0x8a5a33:0x9a6a3b,x,1.3,z+.2,.12,3.2,.36,'box',null,{line:.01})
  for(const z of [Z0-1.5,Z1+1.5])B.add(0,(X0+X1)/2,1.3,z,X1-X0,3.2,.12,'box',null,{fill:false})
  for(const x of [X0-1.5,X1+1.5])B.add(0,x,1.3,(Z0+Z1)/2,.12,3.2,Z1-Z0,'box',null,{fill:false})
  // the house wall behind one fence, trees and clouds beyond
  B.add(0xf3e2c0,cx,5,Z0-9,W*.7,11,2);B.add(0xc8402f,cx,11.5,Z0-9,W*.75,2,4,'box',[Math.PI/8,0,0])
  for(const s of [-1,1]){B.add(0x9fe3ff,cx+s*W*.15,6,Z0-7.95,3,3,.12);B.add(0xffffff,cx+s*W*.15,6,Z0-7.9,3.2,.25,.1)}
  for(let i=0;i<9;i++){
   const a=i/9*Math.PI*2+.3,x=cx+Math.cos(a)*(W/2+8),z=cz+Math.sin(a)*(D/2+8)
   if(z<Z0-4&&Math.abs(x-cx)<W*.4)continue
   B.add(0x7a4a2e,x,3,z,.9,7,.9,'tube')
   for(let j=0;j<3;j++)B.add(pick([0x3fae4a,0x2f9a3f,0x58c04f],i,j),x+(j-1)*1.3,7+hash(i,j)*1.5,z+(j%2)*1.2,4,3.4,4,'ball')
  }
  for(let x=X0+1;x<X1;x+=5)B.add(0xd9703f,x,.3,Z1+.6,.7,.6,.7,'taper'),B.add(pick([0xff5c8a,0xffd23c,0xffffff],x),x,.85,Z1+.6,.6,.5,.6,'ball')
  // garden hose snaking across the middle (flat, no collision)
  if(mid){
   const y=(mid.y||0)+.06,pts=[]
   for(let i=0;i<=8;i++){
    const u=i/8,x=mid.x0+.6+u*(mid.x1-mid.x0-1.2),z=(mid.z0+mid.z1)/2+Math.sin(u*9)*(mid.z1-mid.z0)*.3
    pts.push(new T.Vector3(x,y,z))
   }
   const curve=new T.CatmullRomCurve3(pts)
   B.raw(0x2f9a45,new T.TubeGeometry(curve,48,.06,6),new T.TubeGeometry(curve,48,.085,6))
  }
  // treehouse canopy over the highest deck
  const deck=(level.areas||[]).filter(a=>(a.y||0)>1.5).sort((a,b)=>b.y-a.y)[0]
  if(deck){
   const x=deck.x1-.35,z=deck.z0+.35,top=deck.y+(level.wall||3.6)+1.2,g=ground(x,z,0)
   const A=new T.Vector3(x,top-1.4,z),d=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),up=new T.Vector3(0,1,0)
   B.add(0x7a4a2e,x,(g+top)/2,z,.8,top-g,.8,'tube')
   // canopy clustered on the trunk, branches reaching into the outer leaf balls
   for(let j=0;j<5;j++){
    const a=j*1.6+.5,r=j?2.5:0,bx=x+Math.cos(a)*r,by=top+(j?.6+hash(j)*1:1.7),bz=z+Math.sin(a)*r
    if(j&&j<4){
     d.set(bx,by-.6,bz).sub(A);e.setFromQuaternion(q.setFromUnitVectors(up,d.clone().normalize()))
     B.add(0x7a4a2e,A.x+d.x/2,A.y+d.y/2,A.z+d.z/2,.32,d.length(),.32,'tube',[e.x,e.y,e.z])
    }
    B.add(pick([0x3fae4a,0x2f9a3f,0x58c04f],j,deck.y),bx,by,bz,j?3.6:4.4,j?2.8:3.4,j?3.6:4.4,'ball')
   }
  }
 }
}
// Sun with comic rays and flat inked clouds, far out in the world (so they stay put as you turn), unlit and unfogged.
// Each piece faces the arena centre; its ink twin sits 1 m behind it, a little bigger.
const SUN_AZ=Math.atan2(12,-18)// same side as setupScene's key light
function skyProps(T,b){
 const S=baker(T,{line:0}),cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3()
 function billboard(az,el,dist,draw){
  const dir=new T.Vector3(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)),P=dir.clone().multiplyScalar(dist).add(v.set(cx,0,cz))
  const rx=Math.asin(dir.y),ry=Math.atan2(-dir.x,-dir.z)
  q.setFromEuler(e.set(rx,ry,0,'YXZ'))
  draw((color,u,y,w,h,shape='disc',roll=0,ink=1.2)=>{
   for(const [c,z,g] of [[INK,-1,ink],[color,0,0]]){
    const p=v.set(u,y,z).applyQuaternion(q).add(P)
    S.add(c,p.x,p.y,p.z,w+2*g,h+2*g,.01,shape,[rx,ry,roll,'YXZ'])
   }
  })
 }
 billboard(SUN_AZ,.49,150,add=>{
  for(let k=0;k<12;k++){const a=k*Math.PI/6,l=k%2?8:12,r=21+l/2;add(0xffcf3c,Math.cos(a)*r,Math.sin(a)*r,l*1.3,4.5,'tri',a,1)}
  add(0xffe766,0,0,34,34)
 })
 for(let i=0;i<7;i++){
  const k=.8+hash(i,4)*.6
  billboard(SUN_AZ+.7+i*.78+hash(i,1)*.3,.12+hash(i,2)*.16,135+hash(i,3)*25,add=>{
   add(0xffffff,0,-1*k,30*k,6*k,'box')
   for(const [u,r] of [[-11,6.5],[-4,9.5],[4.5,8.5],[11.5,5.5]])add(0xffffff,u*k,(r*.35-1)*k,2*r*k,2*r*k)
  })
 }
 const k=kit(T)
 if(!k.mats.has('sky'))k.mats.set('sky',new T.MeshBasicMaterial({vertexColors:true,fog:false}))
 const m=S.mesh(k.mats.get('sky'),false).children[0];m.name='sky';return m
}
// Equirect gradient + halftone backdrop, one cached texture per theme (turns with the camera, no per-match leak).
const SKIES={toybox:['#ffe8b0','#ffc46a','#f29a4a'],yard:['#d8f2ff','#8fd2ff','#4aa8f0']}
function skyTexture(T,theme,fog){
 const k=kit(T);k.skies||=new Map()
 if(k.skies.has(theme))return k.skies.get(theme)// a no-canvas run (node) is not cached
 let t=null
 try{
  const el=canvas(1024,512),c=el.getContext('2d'),g=c.createLinearGradient(0,0,0,512),cols=SKIES[theme]
  g.addColorStop(0,cols[2]);g.addColorStop(.3,cols[1]);g.addColorStop(.47,cols[0]);g.addColorStop(.5,'#'+fog.toString(16).padStart(6,'0'))
  c.fillStyle=g;c.fillRect(0,0,1024,512)
  c.fillStyle='#ffffff30'
  for(let y=48;y<256;y+=16)for(let x=(y/16%2)*8;x<1024;x+=16)c.beginPath(),c.arc(x,y,1+4*(1-y/256),0,7),c.fill()
  t=new T.CanvasTexture(el);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace
 }catch{t=null}
 if(t)k.skies.set(theme,t)
 return t
}
export function setupScene(T,scene,theme='toybox'){
 for(const o of [...scene.children])if(o.userData.look)scene.remove(o)
 theme=theme==='yard'?'yard':'toybox'
 const S=THEMES[theme]
 scene.background=skyTexture(T,theme,S.fog)||new T.Color(S.sky)
 scene.fog=new T.Fog(S.fog,55,170)
 const key=new T.DirectionalLight(0xffe4bc,2.7);key.position.set(-18,30,12)
 const rim=new T.DirectionalLight(S.rim,.7);rim.position.set(16,10,-14)
 const hemi=new T.HemisphereLight(S.top,S.ground,1.3)
 for(const o of [key,rim,hemi]){o.userData.look=true;scene.add(o)}
 return {key,rim,hemi}
}
