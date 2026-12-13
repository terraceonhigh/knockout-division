// Conveyor belts and car lifts (level.belts / level.lifts): static frames go into the level baker B; the moving parts
// are a few small meshes that update(dt) animates from the level state (belt stripes scroll by texture offset,
// lifts follow lift.y, the gate arm swings up while the platform waits at the top). mesh.js passes its toolkit in
// (no import back: build.js inlines imports, so a cycle would not build).
const HAZ=0xffc61a,TILE=1.2

// Rubber belt with yellow chevrons pointing up the texture (+v), one tile per TILE meters.
function beltTexture(T,canvas){
 const el=canvas(64,64)
 if(!el)return null
 const c=el.getContext('2d')
 c.fillStyle='#2e3446';c.fillRect(0,0,64,64)
 c.fillStyle='#3c4459';c.fillRect(0,0,64,6);c.fillRect(0,32,64,3)
 c.fillStyle='#ffc61a';c.beginPath();c.moveTo(6,50);c.lineTo(32,24);c.lineTo(58,50);c.lineTo(48,50);c.lineTo(32,34);c.lineTo(16,50);c.closePath();c.fill()
 const t=new T.CanvasTexture(el)
 t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 return t
}

export function movers(T,B,level,{baker,canvas,toon,geo,inkMat,INK,NAVY,GOLD,STEEL}){
 const belts=level.belts||[],lifts=level.lifts||[],meshes=[],ticks=[]
 if(!belts.length&&!lifts.length)return {meshes,update(){}}
 const base=beltTexture(T,canvas)
 for(const b of belts){
  const X=b.dir[0]==='x',along=X?b.x1-b.x0:b.z1-b.z0,across=X?b.z1-b.z0:b.x1-b.x0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
  // Surface: a plane whose +v runs along the travel direction.
  const g=new T.PlaneGeometry(across-.16,along).rotateX(-Math.PI/2).rotateY({'z-':0,'x+':-Math.PI/2,'x-':Math.PI/2,'z+':Math.PI}[b.dir])
  g.translate(cx,b.y+.02,cz)
  const tex=base?.clone()
  if(tex){tex.needsUpdate=true;tex.repeat.set(Math.max(1,Math.round(across/1.6)),along/TILE)}
  const m=new T.Mesh(g,toon(T,tex?0xffffff:0x2e3446,{map:tex}))
  m.name='belt';meshes.push(m)
  if(tex)ticks.push(dt=>{tex.offset.y=(tex.offset.y-b.speed*dt/TILE)%1})
  // Frame: side lips and a roller drum at each end, half sunk in the floor.
  const side=s=>X?{x:cx,z:cz+s*(across/2-.05)}:{x:cx+s*(across/2-.05),z:cz}
  for(const s of [-1,1]){const p=side(s);B.add(NAVY,p.x,b.y+.03,p.z,X?along:.1,.06,X?.1:along,'box',null,{line:.015})}
  for(const s of [-1,1]){
   const k=s*(along/2-.14)
   B.add(HAZ,X?cx+k:cx,b.y-.03,X?cz:cz+k,.24,across-.2,.24,'tube',X?[Math.PI/2,0,0]:[0,0,Math.PI/2],{line:.02})
  }
 }
 for(const t of lifts){
  const X=t.axis==='x',c0=X?t.z0:t.x0,c1=X?t.z1:t.x1,w=c1-c0,len=X?t.x1-t.x0:t.z1-t.z0,cx=(t.x0+t.x1)/2,cz=(t.z0+t.z1)/2
  // at(k, lateral): world x/z from the lift's travel axis k and the lateral axis.
  const at=(k,l)=>X?{x:k,z:l}:{x:l,z:k}
  // Column: the solid body under the platform, steel with ink, stretched to the platform each frame.
  const col=new T.Group(),body=new T.Mesh(geo(T,'box'),toon(T,STEEL)),hull=new T.Mesh(geo(T,'box'),inkMat(T))
  body.scale.set(t.x1-t.x0-.04,1,t.z1-t.z0-.04);hull.scale.set(t.x1-t.x0+.02,1,t.z1-t.z0+.02)
  col.add(body,hull);col.position.set(cx,0,cz);meshes.push(col)
  // Platform: a grey car-park deck, hazard-striped rim, white arrows toward the top exit.
  const P=baker(T,{line:.03})
  P.add(0x9aa5b4,0,-.09,0,t.x1-t.x0,.18,t.z1-t.z0)
  const n=Math.max(4,Math.round((2*(len+w))/.45))
  for(let i=0;i<n;i++){
   const s=i/n*2*(len+w),c=i%2?INK:HAZ
   let k,l,sk,sl
   if(s<len){k=s-len/2;l=-w/2+.09;sk=2*(len+w)/n;sl=.18}
   else if(s<len+w){k=len/2-.09;l=s-len-w/2;sk=.18;sl=2*(len+w)/n}
   else if(s<2*len+w){k=len/2-(s-len-w);l=w/2-.09;sk=2*(len+w)/n;sl=.18}
   else{k=-len/2+.09;l=w/2-(s-2*len-w);sk=.18;sl=2*(len+w)/n}
   const q=at(k,l);P.add(c,q.x,.005,q.z,X?sk:sl,.02,X?sl:sk,'box',null,{line:0})
  }
  // Arrows point toward the high side (sign on the travel axis).
  for(const f of [-.22,.18]){
   const q=at(t.sign*f*len,0)
   P.add(0xffffff,q.x,.012,q.z,.55,.55,.01,'tri',[-Math.PI/2,0,X?(t.sign>0?0:Math.PI):(t.sign>0?-Math.PI/2:Math.PI/2),'XYZ'],{line:0})
  }
  const plat=P.mesh();plat.position.set(cx,t.y+.015,cz);meshes.push(plat)
  // Static tower: two posts at the top corners (inside the cliff/walls beside the opening), a crank housing and a sign.
  const kp=t.top+t.sign*.15,top=t.y1+1.75,posts=[at(kp,c0-.11),at(kp,c1+.11)]
  for(const p of posts){
   B.add(0xe8402f,p.x,(t.y0+top)/2,p.z,.22,top-t.y0,.22,'box',null,{line:.025})
   B.add(HAZ,p.x,top+.08,p.z,.32,.16,.32,'box',null,{line:.02})
  }
  const [pa,pb]=posts,hub=at(kp,c0-.11)
  B.add(NAVY,hub.x,t.y1+1.25,hub.z,.36,.5,.36,'box',null,{line:.02})
  // Sign on the far post: a white plate with an up and a down arrow.
  const sg=at(kp+t.sign*.12,c1+.11)
  B.add(0xffffff,sg.x,t.y1+1.25,sg.z,X?.04:.5,.6,X?.5:.04,'box',null,{line:.02})
  for(const side of [-1,1])for(const [dy,rz] of [[.14,Math.PI/2],[-.14,-Math.PI/2]])
   B.add(0x2f7fe0,sg.x+(X?side*.03:0),t.y1+1.25+dy,sg.z+(X?0:side*.03),.24,.24,.01,'tri',[0,X?side*Math.PI/2:side>0?0:Math.PI,rz,'YXZ'],{line:0})
  // Cog on the crank housing: turns with the platform height.
  const C=baker(T,{line:.02})
  C.add(GOLD,0,0,0,.5,.12,.5,'tube',[Math.PI/2,0,0])
  for(let i=0;i<8;i++){const a=i*Math.PI/4;C.add(GOLD,Math.cos(a)*.27,Math.sin(a)*.27,0,.1,.1,.12,'box',[0,0,a])}
  C.add(NAVY,0,0,.04,.12,.12,.12,'tube',[Math.PI/2,0,0])
  const cog=C.mesh(),cg=new T.Group();cg.add(cog)
  cg.position.set(hub.x,t.y1+1.25,hub.z);cg.rotation.y=X?Math.PI/2:0
  // Push the cog out of the housing toward the lower area so it reads from the shaft.
  cog.position.z=X?(t.sign>0?-.22:.22):(t.sign>0?-.22:.22)
  meshes.push(cg)
  // Gate arm: a striped boom across the opening at waist height, hinged at the first post; swings up when open.
  const A=baker(T,{line:.02}),armLen=Math.hypot(pb.x-pa.x,pb.z-pa.z)
  for(let i=0;i<6;i++)A.add(i%2?0xffffff:0xe8402f,(i+.5)/6*armLen,0,0,armLen/6,.12,.12)
  const arm=A.mesh(),hinge=new T.Group()
  hinge.add(arm);hinge.position.set(pa.x,t.y1+.95,pa.z)
  // Local +x of the arm points from post a to post b.
  hinge.rotation.order='YZX';hinge.rotation.y=-Math.atan2(pb.z-pa.z,pb.x-pa.x)
  meshes.push(hinge)
  let lift=0
  ticks.push(dt=>{
   plat.position.y=t.y+.015 // a hair above the floor it parks in, so they don't z-fight
   col.position.y=(t.y0-.02+t.y)/2;col.scale.y=Math.max(.02,t.y-t.y0+.02)
   col.visible=t.y>t.y0+.05
   cog.rotation.z=(t.y-t.y0)/.25*(t.sign>0?1:-1)
   const open=t.gate.y1<-1e3?1:0
   lift+=(open-lift)*Math.min(1,dt*6)
   hinge.rotation.z=lift*Math.PI*.45
  })
 }
 return {meshes,update(dt=0){for(const f of ticks)f(dt)}}
}
