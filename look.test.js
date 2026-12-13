import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './vendor/three.js'
import {buildLevel,setupScene} from './mesh.js'
import {makeRobot,animateRobot,makeViewModel,koPop,GUNS,NADES} from './robots.js'
import {createFx,DART_FLY,DART_STUCK,DART_HOLD} from './fx.js'
// Small compiled-level stand-in: ground, a stacked deck with rail, walls, ramp, stairs, props, sites.
const area=(id,x0,z0,x1,z1,y,tag,label)=>({id,x0,z0,x1,z1,y,tag,label})
const areas=[area('a',-10,-10,10,10,0,'mid','Felt Field'),area('deck',-4,-4,4,0,2.8,'siteA','Book Bridge'),area('s0',-10,6,-4,10,0,'spawn0'),area('s1',4,-10,10,-6,0,'spawn1','Sandbox')]
const props=[{kind:'block'},{kind:'crayon'},{kind:'book'},{kind:'pot'},{kind:'train'},{kind:'bucket'},{kind:'ball'},{kind:'cup'},{kind:'plank'},{kind:'mystery'}]
const fake={areas,props,wall:3.6,
 boxes:[
  {kind:'floor',x0:-10,y0:-.35,z0:-10,x1:10,y1:0,z1:10,area:0},
  {kind:'floor',x0:-4,y0:2.45,z0:-4,x1:4,y1:2.8,z1:0,area:'deck'},
  {kind:'rail',x0:-4,y0:2.8,z0:-.1,x1:4,y1:3.9,z1:0,area:1},
  {kind:'rail',x0:3.9,y0:2.8,z0:-4,x1:4,y1:3.9,z1:0,area:1},
  {kind:'wall',x0:-10.3,y0:0,z0:-10,x1:-10,y1:3.6,z1:10},
  {kind:'wall',x0:-10,y0:0,z0:10,x1:10,y1:3.6,z1:10.3},
  {kind:'roof',x0:5,y0:2.4,z0:5,x1:9,y1:2.6,z1:9},
  ...props.map((p,i)=>({kind:'prop',x0:-8+i*1.6,y0:0,z0:3,x1:-7+i*1.6,y1:.6+i%3*.4,z1:4,prop:i}))],
 ramps:[{x0:4,z0:-4,x1:8,z1:-2,y0:0,y1:2.8,axis:'x',sign:-1,kind:'ramp'},{x0:-6,z0:-4,x1:-4,z1:0,y0:0,y1:2.8,axis:'x',sign:1,kind:'stairs'}],
 sites:[{name:'A',x:0,y:2.8,z:-2,r:2.6},{name:'B',x:6,y:0,z:6,r:2.6}],
 groundAt:(x,z,y)=>y>=2.8&&x>-4&&x<4&&z>-4&&z<0?2.8:0}
const bot=(o={})=>({x:0,y:0,z:0,vx:3,vz:1,yaw:.4,pitch:.1,crouch:0,onGround:true,alive:true,dead:0,kick:0,slot:'primary',weapons:{pistol:'popper',primary:'ratchet',nades:['talc']},reload:0,cycle:0,input:{},...o})
const draws=o=>{let n=0;o.traverse(v=>{if((v.isMesh||v.isLine||v.isSprite||v.isPoints)&&v.visible!==false)n++});return n}

test('levels, robots and fx build without WebGL and stay under the draw-call budget',()=>{
 for(const theme of ['toybox','yard']){
  const scene=new T.Scene()
  setupScene(T,scene,theme)
  setupScene(T,scene,theme)
  assert.equal(scene.children.filter(o=>o.isLight).length,3)
  const lvl=buildLevel(T,fake,theme)
  scene.add(lvl)
  lvl.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.count>0)})
  const robots=Array.from({length:10},(_,i)=>makeRobot(T,[0x197cff,0xf23222,0x2fa860][i%3]))
  robots.forEach((m,i)=>{scene.add(m.g);animateRobot(m,bot({x:i,slot:['knife','pistol','primary','nade'][i%4],kick:.1}),1,.016)})
  const fx=createFx(T,scene)
  const vm=makeViewModel(T,0xf23222);scene.add(vm.group)
  assert.ok(draws(lvl)<12,'level merged into few meshes: '+draws(lvl))
  assert.ok(draws(scene)<400,'draw calls '+draws(scene))
 }
})
test('view model tints the glove and handles every weapon id',()=>{
 const vm=makeViewModel(T,0x197cff)
 assert.equal(vm.glove.material.color.getHex(),0x197cff)
 for(const id of ['glove',...GUNS,...NADES,'knife','nade','bogus']){
  vm.setWeapon(id)
  for(const k of [0,.14,.1,0])vm.update(bot({kick:k,cycle:.3,reload:id==='clapper'?1:0,weapons:null,slot:null}),.03,id==='longspring'?1:.5)
 }
 vm.setWeapon('ratchet')
 const p=bot({weapons:{primary:'ratchet'},slot:'primary'})
 vm.update(p,.016,0)
 assert.equal(vm.weapon,'ratchet')
 vm.update({...p,punchT:.2},.016,0)
 assert.equal(vm.weapon,'glove')
})
test('spring-neck KO pops the head up and settles at the peak',()=>{
 const m=makeRobot(T,0xf23222),rest=m.head.position.y
 animateRobot(m,bot({alive:false,dead:.3}),0,.016)
 assert.ok(m.head.position.y>rest+.5)
 animateRobot(m,bot({alive:false,dead:3}),0,.016)
 assert.ok(Math.abs(m.head.position.y-(rest+1.15))<.01)
 assert.ok(Math.abs(m.rig.rotation.z)>1.2,'toppled')
 assert.ok(Math.abs(koPop(3)-1.15)<.01)
 animateRobot(m,bot(),0,.016)
 assert.equal(m.head.position.y,rest)
 assert.equal(m.rig.rotation.z,0)
})
test('fx pools run every effect, then clear',()=>{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera()
 const fx=createFx(T,scene,cam),o={x:0,y:1,z:-3}
 fx.tracer(o,{x:5,y:1,z:-20});fx.impact(o);fx.burst(o,'BAM!');fx.ko(o,0xf23222);fx.smoke(o,3.5,15);fx.flash(o);fx.boom(o)
 for(let i=0;i<300;i++)fx.tracer(o,{x:i,y:1,z:-9})
 fx.update(.016)
 assert.ok(fx.offset.pitch!==0||fx.offset.yaw!==0)
 for(let i=0;i<60;i++)fx.update(.05)
 fx.applyShake(cam)
 fx.clear()
 assert.equal(fx.offset.pitch,0)
})
test('toy darts stick to walls briefly up to a cap, bounce off robots, then all fall away',()=>{
 const scene=new T.Scene(),fx=createFx(T,scene),a={x:0,y:1,z:0}
 const shown=m=>{const e=new T.Matrix4(),p=new T.Vector3();let n=0;for(let i=0;i<m.count;i++){m.getMatrixAt(i,e);if(p.setFromMatrixScale(e).x>0)n++}return n}
 const [body]=fx.root.children.filter(o=>o.isInstancedMesh&&o.count===DART_FLY+DART_STUCK)
 for(let i=0;i<3;i++){fx.tracer(a,{x:i,y:1,z:-8},undefined,'ratchet','bot');fx.tracer(a,{x:i,y:1,z:-8},undefined,'popper',null)}
 for(let i=0;i<30;i++)fx.update(.05)
 assert.equal(fx.stuck(),0,'robot hits and misses do not stick')
 assert.equal(shown(body),0,'bounced darts fall away')
 for(let i=0;i<60;i++){fx.tracer(a,{x:i*.1,y:1,z:-5},undefined,['popper','ratchet','longspring'][i%3],'wall');if(i%12===11)fx.update(.2)}
 fx.tracer(a,{x:0,y:1,z:-5},0xffffff,'buzzer','wall');fx.tracer(a,{x:0,y:1,z:-5},0xffffff,'clapper','wall')
 fx.update(.01)
 assert.equal(fx.stuck(),DART_STUCK)
 assert.equal(shown(body),DART_STUCK,'only stuck darts stay drawn')
 for(let t=0;t<DART_HOLD+1.2;t+=.05)fx.update(.05)
 assert.equal(fx.stuck(),0,'nothing left on the walls');assert.equal(shown(body),0,'and nothing left lying around')
 fx.tracer(a,{x:0,y:1,z:-5},undefined,'popper','wall');for(let i=0;i<4;i++)fx.update(.1)
 fx.clear()
 assert.equal(fx.stuck(),0)
 assert.equal(shown(body),0)
})
test('sky is a cached equirect backdrop; the yard gets a world-space sun and clouds',()=>{
 const ctx=new Proxy({},{get:(o,k)=>k in o?o[k]:()=>({addColorStop(){}})})
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})}
 try{
  const scene=new T.Scene()
  setupScene(T,scene,'yard')
  const sky=scene.background
  assert.ok(sky.isTexture);assert.equal(sky.mapping,T.EquirectangularReflectionMapping)
  setupScene(T,scene,'yard')
  assert.equal(scene.background,sky,'reused, not leaked per match')
 }finally{delete globalThis.document}
 const sky=buildLevel(T,fake,'yard').getObjectByName('sky')
 assert.ok(sky&&sky.material.fog===false)
 sky.geometry.computeBoundingBox()
 assert.ok(sky.geometry.boundingBox.min.y>5,'all of it up in the sky')
 assert.equal(buildLevel(T,fake,'toybox').getObjectByName('sky'),undefined)
})
test('K.O. bursts stay clear of the popping head, BOING! a beat later',()=>{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(78,16/9,.04,240),fx=createFx(T,scene,cam),m=makeRobot(T,0xf23222)
 cam.position.set(0,1.55,10);cam.updateMatrixWorld()
 fx.ko({x:0,y:2,z:0})
 const shown=()=>fx.root.children.filter(o=>o.isSprite&&o.visible),box=new T.Box3()
 assert.equal(shown().length,1)
 for(let t=.05;t<=.55;t+=.05){
  fx.update(.05);animateRobot(m,bot({alive:false,dead:t,yaw:0}),0,.016);m.g.updateMatrixWorld(true);box.setFromObject(m.head)
  for(const s of shown()){
   const hx=s.scale.x*.95/2,hy=s.scale.y*.8/2
   const apart=s.position.x-hx>box.max.x||s.position.x+hx<box.min.x||s.position.y-hy>box.max.y||s.position.y+hy<box.min.y
   assert.ok(apart,'burst covers the head at '+t.toFixed(2))
  }
 }
 assert.equal(shown().length,2)
})
test('settled KO stops rebuilding the neck; hidden corpses are skipped',()=>{
 const m=makeRobot(T,0x197cff)
 let n=0;const set=m.neck.setMatrixAt.bind(m.neck);m.neck.setMatrixAt=(...a)=>(n++,set(...a))
 animateRobot(m,bot({alive:false,dead:3}),0,.016)
 const after=n
 animateRobot(m,bot({alive:false,dead:3.5}),0,.016)
 assert.equal(n,after)
 m.g.visible=false
 animateRobot(m,bot({x:5,alive:false,dead:.2}),0,.016)
 assert.equal(m.g.position.x,5)
 assert.equal(n,after,'hidden corpse skips the KO pose')
 animateRobot(m,bot(),0,.016)
 assert.equal(m.koSet,-1,'a hidden live robot still resets')
})
// docs/RENO.md: a landmark's collision box is the truth. Below head height its visual stays inside the box
// (no invisible walls, no snags on things you can't see) and roughly fills it.
import {baker,hash as h0} from './mesh.js'
import {decor as toyDecor} from './decor-toy.js'
import {decor as yardDecor} from './decor-yard.js'
import {decor as townDecor} from './decor-town.js'
import {decor as factoryDecor} from './decor-factory.js'
test('landmark decor stays inside its collision box below 2.6 m and fills it',()=>{
 const kinds={...toyDecor,...yardDecor,...townDecor,...factoryDecor},box3=new T.Box3(),tmp=new T.Box3()
 for(const [kind,fn] of Object.entries(kinds)){
  for(const [w,d,h] of [[4,6,5],[6,3,2]]){
   const b={x0:10,x1:10+w,z0:-5,z1:-5+d,y0:1,y1:1+h},B=baker(T),D=baker(T)
   const box=(c,q,o)=>B.add(c,(q.x0+q.x1)/2,(q.y0+q.y1)/2,(q.z0+q.z1)/2,q.x1-q.x0,q.y1-q.y0,q.z1-q.z0,'box',null,o)
   const ctx={T,B,D,box,slices:()=>{},book:(q,c)=>box(c,q),letterBlock:q=>box(0xffffff,q),crayon:()=>{},hash:h0,
    pick:(a,...n)=>a[Math.floor(h0(...n)*a.length)],ABC:[0xe8402f,0x2f7fe0],S:{books:[0xe8402f]},yard:false,ground:()=>0,level:{},BLANK:26}
   fn(ctx,b,{kind})
   assert.ok(B.fill.length,`${kind} draws something`)
   box3.makeEmpty()
   for(const p of B.fill){
    p.g.computeBoundingBox();tmp.copy(p.g.boundingBox).applyMatrix4(p.m)
    if(tmp.min.y<b.y0+2.6)assert.ok(tmp.min.x>=b.x0-.06&&tmp.max.x<=b.x1+.06&&tmp.min.z>=b.z0-.06&&tmp.max.z<=b.z1+.06&&tmp.min.y>=b.y0-.06,
     `${kind} ${w}x${d}x${h}: a low part sticks out of its box (${tmp.min.x.toFixed(2)}..${tmp.max.x.toFixed(2)}, ${tmp.min.z.toFixed(2)}..${tmp.max.z.toFixed(2)})`)
    box3.union(tmp)
   }
   const fx=(Math.min(box3.max.x,b.x1)-Math.max(box3.min.x,b.x0))/w,fz=(Math.min(box3.max.z,b.z1)-Math.max(box3.min.z,b.z0))/d,fy=(Math.min(box3.max.y,b.y1)-b.y0)/h
   assert.ok(fx>.6&&fz>.6&&fy>.6,`${kind} ${w}x${d}x${h} fills too little of its box (${fx.toFixed(2)},${fz.toFixed(2)},${fy.toFixed(2)})`)
  }
 }
})
// Two rooms' walls in the same space z-fight (Mission Control's west wall did). wallFaces gives each its own half.
import {wallFaces} from './mesh.js'
import {compile} from './level.js'
import {maps} from './maps.js'
test('walls of neighbouring rooms never overlap once each draws its own face',()=>{
 for(const m of maps){
  const lv=compile(m.graph),f=wallFaces(lv.boxes,lv.areas),W=lv.boxes.filter(b=>b.kind==='wall').map(b=>[f.has(b)?f.get(b):b,b.area]).filter(([w])=>w)
  for(let i=0;i<W.length;i++)for(let j=i+1;j<W.length;j++){
   const [p,ap]=W[i],[q,aq]=W[j];if(ap===aq)continue
   const thin=b=>b.x1-b.x0<b.z1-b.z0;if(thin(p)!==thin(q))continue // perpendicular corners only touch
   const o=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)
   assert.ok(!(o(p.x0,p.x1,q.x0,q.x1)>.05&&o(p.z0,p.z1,q.z0,q.z1)>.05&&o(p.y0,p.y1,q.y0,q.y1)>.05),`${m.id}: walls overlap at ${p.x0},${p.z0}`)
  }
 }
})
// Z-fighting: two differently coloured faces on one plane (or within a few mm of it) flicker as the camera moves
// (the Sandcastle's walls did). tools/zfight.js finds every such overlap in the baked level meshes; flat detail must
// stand at least STANDOFF off what it lies on (docs/RENO.md).
import {bakeTrace,STANDOFF} from './mesh.js'
import {zfights,summarize,describe,groundOf,EPS} from './tools/zfight.js'
import {fromGrid} from './level.js'
test('z-fight detector flags a coplanar pair and passes the same pair a standoff apart',()=>{
 bakeTrace.on=true
 try{
  const run=d=>{const B=baker(T);B.add(0xe8402f,0,.5,0,1,1,1).add(0x2f7fe0,.5,.5,0,1,1+2*d,1+2*d);return summarize(zfights(T,B.mesh()))}
  const hit=run(0)
  assert.ok(hit.length>0,'coplanar faces of two colours are flagged')
  assert.match(describe(hit[0]),/#e8402f.* vs #2f7fe0|#2f7fe0.* vs #e8402f/)
  assert.ok(run(.005).length>0,'5 mm apart is still a fight')
  assert.ok(EPS<STANDOFF)
  assert.deepEqual(run(STANDOFF).map(describe),[],'a standoff apart passes')
 }finally{bakeTrace.on=false}
})
test('no z-fighting anywhere on any map or generated arena',()=>{
 bakeTrace.on=true
 try{
  const levels=[...maps.map(m=>[m.id,m.graph]),...['1','2','7'].flatMap(s=>[[`random ${s}`,fromGrid(s,false)],[`random ${s} de`,fromGrid(s,true)]])]
  for(const [id,graph] of levels){
   const lv=compile(graph),spots=summarize(zfights(T,buildLevel(T,lv,lv.theme),{ground:groundOf(lv)}))
   assert.deepEqual(spots.map(describe),[],`${id}: z-fighting (run node tools/zfight.js ${id.split(' ')[0]} for the parts involved)`)
  }
 }finally{bakeTrace.on=false}
})
