// Wind-up boxer robots, their toy guns, and the first-person view model. Three is passed in as T.
import {baker,toon,inkMat,geo,NAVY,CREAM,GOLD,STEEL} from './mesh.js'
const HEAD=1.06,NECK=.78,HIP=.55,CYCLE=.52,OPEN=.12
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
// Spring-neck KO head lift (s = seconds since KO).
export const koPop=s=>1.15*(1-Math.exp(-5*s)*Math.cos(17*s))
export const GUNS=['popper','buzzer','ratchet','clapper','longspring']
export const NADES=['firecracker','talc','flashcap']
// Weapon id the robot is holding, from the entity shape in SPEC. A quick punch (p.punchT) shows the glove over any weapon.
export function heldId(p){
 if(p.punchT>0)return 'glove'
 if(p.slot==='nade')return p.weapons?.nades?.[0]||'firecracker'
 return p.weapons?.[p.slot]||'popper'
}
function grp(T,parent,x=0,y=0,z=0){const g=new T.Group();parent?.add(g);g.position.set(x,y,z);return g}
// Boxing glove: tint is the colour, `mirror` flips the thumb for the left hand.
function glove(B,c,x,y,z,s=1,mirror=1){
 B.add(NAVY,x,y-.27*s,z,.48*s,.23*s,.5*s,'tube')
 B.add(CREAM,x,y-.22*s,z,.49*s,.13*s,.51*s,'tube')
 B.add(c,x,y+.07*s,z,.72*s,.67*s,.65*s,'ball')
 B.add(c,x-.24*s*mirror,y-.01*s,z+.17*s,.32*s,.39*s,.33*s,'ball',[0,0,.5*mirror])
}
// Toy blasters in view space: grip at the origin, barrel toward -z. Returns moving parts separately.
// Every gun is team-tinted plastic (c) with a darker grip, cream/candy trim and an orange safety tip.
const ORANGE=0xff8a1f,YELLOW=0xffcf3c,PURPLE=0x9a52d0,PINK=0xff8fa8,RED=0xe8402f,BLUE=0x2f7fe0
const mix=(a,b,k)=>[16,8,0].reduce((s,sh)=>s|Math.round(((a>>sh)&255)*(1-k)+((b>>sh)&255)*k)<<sh,0)
const grip=c=>mix(c,NAVY,.45)
const builders={
 popper(B,c,sub){
  B.add(grip(c),0,-.1,.02,.1,.22,.11,'box',[.25,0,0])
  B.add(c,0,0,-.08,.15,.15,.26)
  B.add(CREAM,0,.01,.05,.16,.06,.03)
  B.add(CREAM,0,0,-.27,.09,.18,.09,'tube',[Math.PI/2,0,0])
  B.add(ORANGE,0,0,-.38,.075,.07,.075,'taper',[-Math.PI/2,0,0])
  // Wind-up key on the back: stub and two lobes, low so it stays under the sight line.
  B.add(GOLD,0,0,.1,.03,.08,.03,'tube',[Math.PI/2,0,0],{line:.006})
  for(const k of [-1,1])B.add(GOLD,k*.045,0,.14,.07,.06,.025,'ball8',null,{line:.006})
  // Round sticker on the left side (the side the view model shows).
  B.add(YELLOW,-.077,0,-.09,.08,.012,.08,'cyl8',[0,0,Math.PI/2],{line:.005})
  B.add(RED,-.084,0,-.09,.035,.006,.035,'cyl8',[0,0,Math.PI/2],{line:0})
  return {muzzle:-.42,ads:-.1}
 },
 buzzer(B,c,sub){
  B.add(grip(c),0,-.11,.04,.1,.22,.11,'box',[.2,0,0])
  B.add(c,0,0,-.1,.16,.17,.4)
  // Bubble-mix bottle for a magazine.
  B.add(0x9fdcff,0,-.17,-.18,.08,.22,.08,'tube',[-.15,0,0])
  B.add(PURPLE,0,0,-.36,.12,.12,.14,'tube',[Math.PI/2,0,0])
  B.add(ORANGE,0,0,-.45,.04,.06,.04,'tube',[Math.PI/2,0,0],{line:.006})
  B.add(ORANGE,0,0,-.49,.13,.13,.1,'ring',null,{hull:'ringInk',line:.004})
  B.add(PURPLE,0,.02,.18,.04,.04,.2)
  // Clear-ish dome on top with bubbles bobbing inside (opaque bake: the bubbles poke through the glass).
  // Kept under the sight line (ads): its top sits about where the old rail did.
  B.add(0xcdeeff,0,.075,-.12,.1,.06,.2,'ball',null,{line:.006})
  for(const [x,y,z,s] of [[.022,.089,-.06,.03],[-.024,.093,-.13,.026],[.008,.095,-.18,.022],[-.012,.085,-.04,.02]])
   B.add(0xffffff,x,y,z,s,s,s,'ball8',null,{line:.004})
  const F=sub('fan',-.095,0,-.08)
  F.add(GOLD,0,0,0,.16,.025,.16,'tube',[0,0,Math.PI/2])
  for(let i=0;i<3;i++)F.add(RED,-.01,0,0,.02,.15,.04,'box',[i*Math.PI/3,0,0],{line:.01})
  return {muzzle:-.52,ads:-.115}
 },
 ratchet(B,c,sub){
  B.add(grip(c),0,-.1,0,.105,.24,.12)
  B.add(c,0,0,-.09,.17,.18,.46)
  B.add(CREAM,0,.01,.055,.18,.065,.032)
  B.add(grip(c),0,.093,-.06,.115,.034,.26)
  B.add(GOLD,0,.127,-.18,.025,.047,.025)
  B.add(c,0,0,-.34,.11,.52,.11,'tube',[Math.PI/2,0,0])
  B.add(ORANGE,0,0,-.57,.13,.09,.13,'tube',[Math.PI/2,0,0])
  B.add(ORANGE,0,0,-.63,.15,.05,.15,'taper',[Math.PI/2,0,0])
  B.add(YELLOW,0,-.03,.24,.12,.16,.32)
  B.add(grip(c),0,-.17,-.2,.09,.2,.1,'box',[-.3,0,0])
  B.add(grip(c),-.092,0,-.1,.015,.14,.32)
  B.add(GOLD,.11,.0,-.02,.04,.12,.04,'tube',[0,0,Math.PI/2]);B.add(RED,.17,.04,-.02,.05,.05,.05,'ball')
  // Gearbox window on the crank side: cream disc, two coloured gear rings.
  B.add(CREAM,.088,0,-.2,.13,.012,.13,'tube',[0,0,Math.PI/2],{line:.006})
  B.add(RED,.096,.02,-.225,.065,.065,.05,'ring',[0,Math.PI/2,0],{hull:'ringInk',line:.003})
  B.add(BLUE,.096,-.025,-.17,.05,.05,.05,'ring',[0,Math.PI/2,0],{hull:'ringInk',line:.003})
  const S=sub('slider')
  for(let j=0;j<4;j++)S.add(GOLD,-.105,0,-.06*j,.024,.12,.025,'box',null,{line:.008})
  S.add(CREAM,-.126,.058,-.08,.08,.036,.18,'box',null,{line:.008})
  return {muzzle:-.66,ads:-.127}
 },
 clapper(B,c,sub){
  B.add(grip(c),0,-.1,.02,.105,.24,.12)
  B.add(c,0,0,-.04,.2,.18,.36)
  B.add(PINK,0,-.04,.26,.14,.17,.34)
  // One party horn: pink neck flaring to an orange rim, dark mouth inside.
  B.add(PINK,0,.02,-.34,.11,.34,.11,'tube',[Math.PI/2,0,0])
  B.add(PINK,0,.02,-.6,.26,.24,.26,'cone',[Math.PI/2,0,0])
  B.add(ORANGE,0,.02,-.725,.27,.27,.12,'ring',null,{hull:'ringInk',line:.005})
  B.add(NAVY,0,.02,-.715,.2,.01,.2,'cyl8',[Math.PI/2,0,0],{line:0})
  B.add(GOLD,0,.1,-.3,.03,.04,.03)
  // Bellows under the neck: zigzag slices from the front plate back; update() squashes it along z.
  const P=sub('pump',0,-.07,-.36)
  for(let j=0;j<6;j++)P.add(j%2?ORANGE:YELLOW,0,0,-.075+j*.03,j%2?.11:.155,j%2?.07:.1,.032,'box',null,{line:j%2?0:.006})
  P.add(CREAM,0,0,.1,.16,.11,.02,'box',null,{line:.006})
  return {muzzle:-.78,ads:-.12}
 },
 longspring(B,c,sub){
  B.add(grip(c),0,-.1,0,.1,.24,.12,'box',[.15,0,0])
  B.add(c,0,0,-.12,.16,.17,.52)
  B.add(PURPLE,0,-.03,.28,.13,.18,.4)
  B.add(c,0,0,-.62,.06,.78,.06,'tube',[Math.PI/2,0,0])
  // Rainbow slinky coil.
  const rainbow=[RED,ORANGE,YELLOW,0x2fa860,BLUE,0x5b4bd6,PURPLE]
  for(let j=0;j<7;j++)B.add(rainbow[j],0,0,-.42-j*.065,.12,.12,.06,'ring',[0,0,0],{hull:'ringInk',line:.004})
  B.add(ORANGE,0,0,-1.02,.09,.06,.09,'tube',[Math.PI/2,0,0])
  B.add(ORANGE,0,0,-1.05,.11,.03,.11,'taper',[Math.PI/2,0,0])
  // Toy telescope: two yellow draw tubes, blue lenses.
  B.add(YELLOW,0,.15,-.2,.1,.22,.1,'tube',[Math.PI/2,0,0])
  B.add(YELLOW,0,.15,.0,.08,.2,.08,'tube',[Math.PI/2,0,0])
  B.add(BLUE,0,.15,-.31,.085,.02,.085,'tube',[Math.PI/2,0,0],{line:.004})
  B.add(BLUE,0,.15,.1,.06,.02,.06,'tube',[Math.PI/2,0,0],{line:.004})
  B.add(grip(c),0,.1,-.12,.04,.06,.04)
  return {muzzle:-1.06,ads:-.15,scope:true}
 },
 firecracker(B,c){
  for(const [x,z] of [[-.04,0],[.04,0],[0,-.06]])B.add(0xe8402f,x,.05,z,.075,.24,.075,'tube')
  B.add(GOLD,0,.05,-.02,.18,.05,.16,'tube')
  B.add(c,0,.05,-.02,.185,.02,.165,'tube',null,{line:0})
  B.add(0x3a2a1a,0,.21,-.02,.015,.1,.015,'tube',[0,0,.4],{line:.005})
  return {muzzle:0,ads:-.1,nade:true}
 },
 talc(B,c){
  B.add(0xfafafa,0,.06,0,.13,.24,.09,'tube')
  B.add(0xff8fa8,0,.2,0,.12,.05,.08,'tube')
  B.add(c,0,.05,0,.135,.08,.095,'tube',null,{line:0})
  return {muzzle:0,ads:-.1,nade:true}
 },
 flashcap(B,c){
  B.add(0xffd23c,0,.06,0,.17,.08,.17,'tube',[Math.PI/2,0,0])
  for(let i=0;i<6;i++){const a=i*Math.PI/3;B.add(0xe8402f,Math.cos(a)*.055,.06+Math.sin(a)*.055,-.045,.03,.02,.03,'tube',[Math.PI/2,0,0],{line:0})}
  B.add(c,0,.06,.045,.07,.02,.07,'tube',[Math.PI/2,0,0],{line:.006})
  return {muzzle:0,ads:-.1,nade:true}
 }
}
const gunCache=new WeakMap()
// Built once per (T,id,colour); robots clone the group (shared geometry), the view model gets its own.
export function makeGun(T,id,color){
 const group=(...a)=>grp(T,...a)
 if(!gunCache.has(T))gunCache.set(T,new Map())
 const cache=gunCache.get(T),key=id+':'+color
 if(!cache.has(key)){
  const build=builders[id]||builders.popper,B=baker(T,{line:.012}),subs={}
  const sub=(name,x=0,y=0,z=0)=>(subs[name]={B:baker(T,{line:.012}),x,y,z}).B
  const info=build(B,color,sub),g=B.mesh()
  const parts={}
  for(const [n,s] of Object.entries(subs)){const p=group(g,s.x,s.y,s.z);p.add(s.B.mesh());parts[n]=p}
  cache.set(key,{group:g,parts,...info})
 }
 return cache.get(key)
}

export function makeRobot(T,color){
 const group=(...a)=>grp(T,...a),g=group(null),rig=group(g),upper=group(rig,0,HIP,0),legs=[],fists=[]
 const U=baker(T),y=v=>v-HIP
 U.add(NAVY,0,y(.57),0,.6,.28,.44)
 U.add(color,0,y(.99),0,.88,.65,.54)
 U.add(color,0,y(1.16),0,1.03,.36,.61,'ball')
 U.add(CREAM,0,y(.94),.28,.83,.15,.02)
 U.add(NAVY,0,y(.96),.32,.37,.08,.37,'tube',[1.57,0,0])
 U.add(GOLD,0,y(.96),.37,.26,.055,.26,'tube',[1.57,0,0])
 U.add(STEEL,0,y(1.31),0,.34,.06,.34,'tube')
 U.add(STEEL,0,y(1.0),-.3,.09,.12,.09,'tube',[1.57,0,0])
 for(const k of [-1,1]){
  U.add(color,k*.55,y(1.18),0,.39,.4,.42,'ball')
  U.add(STEEL,k*.64,y(1),.17,.24,.24,.62,'tube',[1.15,0,0])
 }
 upper.add(U.mesh())
 const head=group(upper,0,HEAD,0),H=baker(T)
 H.add(color,0,.08,0,.81,.52,.64)
 H.add(color,0,.33,0,.81,.19,.64,'ball')
 H.add(NAVY,0,.08,.32,.74,.25,.065)
 H.add(STEEL,0,-.14,.18,.7,.17,.46)
 for(let i=-3;i<=3;i++)H.add(NAVY,i*.08,-.14,.42,.034,.1,.025,'box',null,{line:0})
 for(const k of [-1,1]){
  H.add(GOLD,k*.175,.09,.36,.21,.075,.03,'box',[0,0,k*.22])
  H.add(NAVY,k*.42,.065,0,.33,.1,.33,'tube',[0,0,1.57])
  H.add(GOLD,k*.48,.065,0,.2,.04,.2,'tube',[0,0,1.57])
 }
 head.add(H.mesh())
 // Coil-spring neck: one instanced ring per coil plus its ink hull.
 const neck=new T.InstancedMesh(geo(T,'ring'),toon(T,STEEL),6),neckInk=new T.InstancedMesh(geo(T,'ringInk'),inkMat(T),6)
 upper.add(neck,neckInk)
 for(const k of [-1,1]){
  const F=baker(T),fist=group(upper,k*.65,y(1.24),.55)
  glove(F,color,0,0,0,1,k);fist.add(F.mesh());fist.rotation.z=-k*.28;fists.push(fist)
  const L=baker(T),leg=group(rig,k*.23,.53,0)
  L.add(STEEL,0,-.18,0,.22,.36,.22,'tube')
  L.add(color,0,-.4,.065,.38,.26,.5)
  L.add(NAVY,0,-.51,.065,.4,.065,.52)
  leg.add(L.mesh());legs.push(leg)
 }
 // Wind-up key on the back, spins about the body's z axis.
 const key=group(upper,0,y(1.0),-.38),K=baker(T)
 K.add(GOLD,0,0,0,.06,.14,.06,'tube',[1.57,0,0])
 for(const k of [-1,1])K.add(GOLD,k*.15,0,-.08,.24,.2,.05,'ball')
 K.add(0xe8402f,0,0,-.08,.08,.08,.07,'ball')
 key.add(K.mesh())
 const shade=new T.Mesh(geo(T,'tube'),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}))
 shade.scale.set(1.15,.01,.82);shade.position.y=.02;g.add(shade)
 const hold=group(upper,-.62,y(1.18),.78)
 const flash=new T.Mesh(geo(T,'star'),new T.MeshBasicMaterial({color:0xffea77}))
 flash.visible=false;upper.add(flash)
 const m={g,rig,upper,head,neck,neckInk,legs,fists,key,shade,flash,hold,gun:null,gunId:null,color,T,phase:0,kick:0,shot:0,koSet:-1}
 setNeck(m,0)
 return m
}
const mtx={}
function setNeck(m,pop){
 const T=m.T,M=mtx.m||(mtx.m=new T.Matrix4()),q=mtx.q||(mtx.q=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0))),p=mtx.p||(mtx.p=new T.Vector3()),s=mtx.s||(mtx.s=new T.Vector3())
 const top=HEAD-.2+pop,n=m.neck.count
 for(let i=0;i<n;i++){
  p.set(0,NECK+(top-NECK)*i/(n-1),0)
  m.neck.setMatrixAt(i,M.compose(p,q,s.set(.32,.32,.5)))
  m.neckInk.setMatrixAt(i,M.compose(p,q,s.set(.32,.32,.5)))
 }
 m.pop=pop;m.neck.instanceMatrix.needsUpdate=m.neckInk.instanceMatrix.needsUpdate=true
 m.neck.computeBoundingSphere?.();m.neckInk.computeBoundingSphere?.()
}
function setGun(m,id){
 if(m.gunId===id)return
 m.gunId=id
 if(m.gun)m.hold.remove(m.gun)
 m.gun=null
 if(id==='glove')return
 m.gun=makeGun(m.T,id,m.color).group.clone()
 m.gun.rotation.y=Math.PI;m.gun.scale.setScalar(NADES.includes(id)?1.6:1.45)
 m.hold.add(m.gun)
}
// p: entity (x,y,z,yaw,pitch,vx,vz,crouch,sliding,onGround,alive,dead,kick,slot,weapons). Sets position and facing too.
export function animateRobot(m,p,t,dt=0){
 m.g.position.set(p.x,p.y,p.z);m.g.rotation.y=Math.PI-(p.yaw||0)
 // main.js sets visibility first; a hidden corpse skips the KO pose and catches up when shown
 if(p.alive===false){if(m.g.visible)knockedOut(m,p.dead||0);return}
 if(m.koSet!==-1){m.koSet=-1;setNeck(m,0);m.head.position.y=HEAD;m.head.rotation.z=0;m.rig.rotation.set(0,0,0);m.key.visible=true}
 const speed=Math.hypot(p.vx||0,p.vz||0),ground=p.onGround!==false,c=p.crouch||0
 m.phase+=dt*speed*2.2
 const a=ground?Math.min(1,speed/5.2)*.6:0
 m.legs.forEach((l,i)=>l.rotation.x=ground?Math.sin(m.phase+i*Math.PI)*a:-.5+i*.6)
 m.rig.position.y=Math.abs(Math.sin(m.phase))*.06*a
 m.rig.scale.set(1+.08*c,1-.3*c,1+.08*c)
 m.rig.rotation.x=p.sliding>0?-.35:0
 m.upper.rotation.x=-(p.pitch||0)*.3+c*.15
 m.head.rotation.x=-(p.pitch||0)*.4
 m.key.rotation.z+=dt*5
 if((p.kick||0)>m.kick+1e-4)m.shot=1
 m.kick=p.kick||0;m.shot=Math.max(0,m.shot-dt*6)
 const id=heldId(p);setGun(m,id)
 const punch=id==='glove'?Math.sin(m.shot*Math.PI):0
 m.fists[0].position.set(-.65+punch*.25,HEAD-.37+punch*.35,m.gun?.75:.55+punch*.55)
 m.fists[1].position.z=.55+Math.sin(t*3)*.03
 m.flash.visible=m.shot>.6&&!!m.gun&&!NADES.includes(id)
 if(m.flash.visible){
  const z=-(makeGun(m.T,id,m.color).muzzle)*m.gun.scale.x
  m.flash.position.set(m.hold.position.x,m.hold.position.y,m.hold.position.z+z+.1)
  m.flash.scale.setScalar(.25+.15*Math.random());m.flash.rotation.z=Math.random()*3
 }
 m.shade.visible=ground
}
function knockedOut(m,s){
 const pop=koPop(s)
 m.head.position.y=HEAD+pop
 m.head.rotation.z=Math.sin(13*s)*.45*Math.exp(-1.6*s)
 if(Math.abs(pop-m.pop)>1e-3)setNeck(m,pop)// settled pops stop rebuilding the coils
 m.koSet=s
 const f=clamp((s-.6)/.5),e=1-(1-f)**3
 m.rig.rotation.z=e*1.45+Math.sin(f*Math.PI)*.12
 m.rig.scale.set(1,1,1)
 m.legs.forEach(l=>l.rotation.x=0)
 m.flash.visible=false;m.shade.visible=s<.8
}

// First-person: a glove per hand and the held toy, all tinted by `color`.
export function makeViewModel(T,color){
 const group=(...a)=>grp(T,...a),group_=new T.Group(),sway=group(group_),hands=[]
 const glove1=(x)=>{
  const G=baker(T,{line:.02}),C=baker(T,{line:.02}),h=group(sway,x*.3,-.36,-.58)
  G.add(0xffffff,0,.07,0,.72,.67,.65,'ball');G.add(0xffffff,-.24*Math.sign(x||1),-.01,.17,.32,.39,.33,'ball',[0,0,.5*Math.sign(x||1)])
  C.add(NAVY,0,-.27,0,.48,.23,.5,'tube');C.add(CREAM,0,-.22,0,.49,.13,.51,'tube')
  const tint=G.mesh(toon(T,color));h.add(tint,C.mesh());h.scale.setScalar(.3)
  hands.push(h);return tint.children[0]
 }
 const glove=glove1(-1);glove1(1)
 const [left,right]=hands
 const muzzle=new T.Mesh(geo(T,'star'),new T.MeshBasicMaterial({color:0xffea77}))
 muzzle.visible=false;sway.add(muzzle)
 let id=null,gun=null,info=null,raise=1,kick=0,shot=0,phase=0,reloadT=0,lastYaw=null,lastPitch=0,lag=0,lagY=0
 function setWeapon(w){
  if(w==='nade'||w==='nades')w='firecracker'
  if(w!=='glove'&&!builders[w])w='popper'
  if(w===id)return
  id=w;raise=w==='glove'?.3:1 // the punch swings straight in; guns drop in from below
  if(gun)sway.remove(gun)
  gun=null;info=null
  if(w==='glove')return
  info=makeGun(T,w,color);gun=info.group.clone(true)
  // clone keeps moving parts as children; find them again by order
  const names=Object.keys(info.parts)
  info={...info,parts:Object.fromEntries(names.map((n,i)=>[n,gun.children[gun.children.length-names.length+i]]))}
  sway.add(gun)
 }
 function update(p,dt=0,aimT=0){
  if(p.weapons||p.slot)setWeapon(heldId(p))
  raise=Math.max(0,raise-dt*4.5)
  if((p.kick||0)>kick+1e-4)shot=1
  kick=p.kick||0;shot=Math.max(0,shot-dt*(id==='glove'?3.2:7))
  const speed=Math.hypot(p.vx||0,p.vz||0),ground=p.onGround!==false
  phase+=dt*speed*1.9
  const bob=ground?Math.min(1,speed/6)*(1-aimT*.85):0,land=typeof p.landKick==='number'?p.landKick:0
  if(lastYaw===null)lastYaw=p.yaw||0
  let dy=(p.yaw||0)-lastYaw;lastYaw=p.yaw||0
  if(Math.abs(dy)>1)dy=0
  lag+=(clamp(-dy*4,-.06,.06)-lag)*Math.min(1,dt*10);lagY+=(clamp(((p.pitch||0)-lastPitch)*4,-.05,.05)-lagY)*Math.min(1,dt*10);lastPitch=p.pitch||0
  sway.position.set(Math.sin(phase)*.012*bob+lag*(1-aimT*.8),-Math.abs(Math.cos(phase))*.014*bob-land*.04-raise*.28+lagY*(1-aimT*.8),0)
  sway.rotation.set(-raise*.6,0,Math.sin(phase)*.02*bob)
  reloadT=p.reload>.15?Math.min(1,reloadT+dt*5):Math.max(0,reloadT-dt*5)
  const dip=reloadT*reloadT*(3-2*reloadT)
  muzzle.visible=false
  if(id==='glove'){
   // alternating guard; the right hand throws the uppercut
   const u=Math.sin(shot*Math.PI)
   right.position.set(.28-.16*u,-.32+.3*u,-.55-.25*u);right.rotation.set(-.4*u,0,.2*u)
   left.position.set(-.3,-.36+Math.sin(phase*.5)*.01,-.6);left.rotation.set(0,0,0)
   left.visible=right.visible=true
   return
  }
  const ads=info.nade?0:aimT
  const hip=[.24,-.24,-.46],aim=[0,info.ads,-.36]
  const [x,y,z]=hip.map((v,i)=>v+(aim[i]-v)*ads)
  const recoil=shot*(id==='clapper'||id==='longspring'?1.6:1)
  gun.position.set(x,y-dip*.12,z+recoil*.05*(1-ads*.5))
  gun.rotation.set(recoil*.1-dip*.9,dip*.3,dip*.4)
  gun.visible=!(info.scope&&aimT>.85)
  right.position.set(x,y-.13-dip*.12,z+.06+recoil*.05);right.rotation.set(0,0,0)
  right.visible=gun.visible&&!info.nade
  left.visible=ads<.5&&!info.scope||!!info.nade
  left.position.set(-.34,-.38,-.6);left.rotation.set(0,0,0)
  if(info.nade){
   // hold in the right glove; throw pushes the arm forward
   const th=Math.sin(shot*Math.PI),wind=p.input?.throw?1:0
   gun.position.set(.22-th*.1,-.2+th*.12-wind*.05,-.42-th*.3+wind*.12)
   right.position.set(gun.position.x,gun.position.y-.1,gun.position.z+.05)
   right.visible=true
  }
  const parts=info.parts
  if(parts.slider){
   const el=p.cycle>0?CYCLE-p.cycle:CYCLE
   parts.slider.position.z=.093*clamp(Math.min(el/OPEN,(CYCLE-el)/.19))
  }
  if(parts.fan)parts.fan.rotation.x+=dt*(shot>0||p.input?.fire?40:1.5)
  if(parts.pump)parts.pump.scale.z=1-.45*Math.sin(clamp((1-shot)*1.4-.2)*Math.PI)*(shot>0?1:0)
  if(!info.nade&&shot>.55){
   muzzle.visible=true
   muzzle.position.set(gun.position.x,gun.position.y,gun.position.z+info.muzzle-.06)
   muzzle.scale.setScalar(.09+.07*Math.random());muzzle.rotation.z=Math.random()*3
  }
 }
 return {group:group_,glove,left,right,setWeapon,update,get weapon(){return id}}
}
