import test from 'node:test'
import assert from 'node:assert/strict'
import {WEAPONS,fire,punch,PUNCH,tickWeapon,spreadOf,falloff,absorb,throwNade,stepNade,blastDamage,flashAmount,cycleEvents,weaponId,startReload} from './weapons.js'

// Tiny stand-in for level.js over a few AABBs (only ray is needed here, plus groundAt/move for completeness).
function stub(boxes){
 function ray(a,b){
  let best=1
  for(const q of boxes){
   let t0=0,t1=1
   for(const k of ['x','y','z']){
    const d=b[k]-a[k]
    if(Math.abs(d)<1e-12){if(a[k]<q[k+'0']||a[k]>q[k+'1']){t0=2;break}continue}
    let u=(q[k+'0']-a[k])/d,v=(q[k+'1']-a[k])/d
    if(u>v)[u,v]=[v,u]
    t0=Math.max(t0,u);t1=Math.min(t1,v)
   }
   if(t0<=t1&&t0<best)best=t0
  }
  return best
 }
 return {STEP:.45,boxes,ray,groundAt:()=>0,move(p,dx,dz){p.x+=dx;p.z+=dz}}
}
const open=()=>stub([{x0:-200,x1:200,y0:-.35,y1:0,z0:-200,z1:200}])
const zero=()=>0
function shooter(id='ratchet',o={}){
 const w=WEAPONS[id],slot=w.slot
 return {id:0,team:0,x:0,y:0,z:0,yaw:0,pitch:0,vx:0,vz:0,onGround:true,crouch:0,height:1.8,alive:true,slot,
  weapons:{pistol:'popper',primary:slot==='primary'?id:null,nades:[]},ammo:{[id]:{mag:w.mag,reserve:w.reserve}},
  input:{fire:true,aim:true},...o}
}
const dummy=(z,o={})=>({id:1,team:1,x:0,y:0,z,height:1.8,crouch:0,alive:true,hp:100,armor:0,...o})
const aimAt=(p,q,y)=>{p.pitch=Math.atan2(y-(p.y+1.55-.5*p.crouch),Math.hypot(q.x-p.x,q.z-p.z))}

test('every weapon has every table key', ()=>{
 const keys=['name','slot','price','mag','reserve','rate','dmg','head','pellets','spread','adsSpread','moveSpread','airSpread',
  'recoil','reload','range','falloff','auto','zoom','sound','killReward']
 for(const [id,w] of Object.entries(WEAPONS))for(const k of keys)assert.ok(k in w,id+'.'+k)
 for(const id of ['glove','popper','buzzer','ratchet','clapper','longspring','firecracker','talc','flashcap'])assert.ok(WEAPONS[id],id)
 assert.equal(WEAPONS.popper.price,0);assert.equal(WEAPONS.glove.slot,'melee');assert.equal(WEAPONS.ratchet.rate,.52)
})

test('headshot deals the head multiplier, body does not', ()=>{
 const L=open(),q=dummy(-15)
 const p=shooter();aimAt(p,q,.8)
 const body=fire(p,L,[q],zero).hits[0]
 assert.ok(body&&!body.head)
 assert.ok(Math.abs(body.dmg-WEAPONS.ratchet.dmg)<1e-9)
 assert.ok(Math.abs(body.dist-15)<.5)
 const r=shooter();aimAt(r,q,1.75)
 const head=fire(r,L,[q],zero).hits[0]
 assert.ok(head.head);assert.ok(head.dmg>=100,'Ratchet headshot is a K.O.')
 assert.ok(Math.abs(head.dmg/body.dmg-WEAPONS.ratchet.head)<1e-9)
})

test('walls block shots and leave an impact', ()=>{
 const L=stub([{x0:-3,x1:3,y0:0,y1:3,z0:-8,z1:-7}]),q=dummy(-15),p=shooter();aimAt(p,q,1)
 const r=fire(p,L,[q],zero)
 assert.equal(r.hits.length,0);assert.equal(r.impacts.length,1)
 assert.ok(Math.abs(r.impacts[0].point.z+7)<.01)
 assert.ok(r.tracers[0].b.z>-7.01)
})

test('crouching shrinks the hitbox; teammates take no damage and the dead are skipped', ()=>{
 const L=open(),q=dummy(-12),p=shooter();aimAt(p,q,1.6)
 assert.equal(fire(p,L,[q],zero).hits.length,1)
 const c=dummy(-12,{crouch:1,height:1.25}),s=shooter();aimAt(s,c,1.6)
 assert.equal(fire(s,L,[c],zero).hits.length,0,'over the crouched head')
 const t=shooter();aimAt(t,q,1)
 assert.equal(fire(t,L,[dummy(-12,{team:0}),dummy(-12,{alive:false})],zero).hits.length,0)
 // A teammate in the line soaks the shot (an impact on them, no damage) and the foe behind is safe.
 const u=shooter();aimAt(u,q,1.2)
 const r=fire(u,L,[dummy(-6,{team:0}),dummy(-12)],zero)
 assert.equal(r.hits.length,0,'foe behind the ally is not hit')
 assert.equal(r.impacts.length,1);assert.equal(r.impacts[0].friendly.team,0);assert.ok(Math.abs(r.impacts[0].point.z)<6.5)
})

test('rifle and SMG time-to-kill sit in the arcade window at mid range', ()=>{
 const ttk=(id,d)=>{const w=WEAPONS[id];return (Math.ceil(100/(w.dmg*falloff(w,d)))-1)*w.rate}
 for(const d of [10,20])for(const id of ['ratchet','buzzer']){
  const t=ttk(id,d);assert.ok(t>=.3&&t<=.6,`${id} at ${d} m: ${t}`)
 }
 assert.ok(ttk('popper',10)<=.6)
})

test('Long Spring: one-shot body at range, not up close', ()=>{
 const w=WEAPONS.longspring
 assert.ok(w.dmg*falloff(w,8)<100)
 assert.ok(w.dmg*falloff(w,18)>=100)
 const q=dummy(-25),p=shooter('longspring');aimAt(p,q,.8)
 assert.ok(fire(p,open(),[q],zero).hits[0].dmg>=100)
 assert.ok(w.zoom>=3&&w.adsSpread===0&&w.spread>.05,'hip-fire wild, scoped dead on')
})

test('Clapper: 9 pellets, circular ring rotated per shot, monotonic falloff', ()=>{
 const w=WEAPONS.clapper;let last=Infinity
 for(let d=0;d<=40;d+=.5){const f=falloff(w,d);assert.ok(f<=last+1e-12);last=f}
 assert.ok(falloff(w,30)<.2)
 const shot=rng=>{const p=shooter('clapper');return fire(p,stub([]),[],rng).tracers}
 const angles=tr=>{
  const c=tr[0].b
  return tr.slice(1).map(t=>Math.atan2(t.b.x-c.x,t.b.y-c.y))
 }
 const a=shot(zero),seq=[.3,0,0,.5,.5],b=shot(()=>seq.shift()??.5)
 assert.equal(a.length,9)
 // Ring pellets land equidistant from the centre pellet.
 const radii=a.slice(1).map(t=>Math.hypot(t.b.x-a[0].b.x,t.b.y-a[0].b.y,t.b.z-a[0].b.z))
 assert.ok(Math.max(...radii)-Math.min(...radii)<.05,'circular')
 assert.notDeepEqual(angles(a).map(x=>x.toFixed(3)),angles(b).map(x=>x.toFixed(3)),'rotated')
 // Total damage drops with distance.
 let prev=Infinity
 for(const d of [3,8,14,22]){
  const p=shooter('clapper'),q=dummy(-d);aimAt(p,q,.8)
  const h=fire(p,open(),[q],zero).hits[0]?.dmg||0
  assert.ok(h<=prev,`dmg ${h} at ${d}`);prev=h
 }
})

test('spread grows moving and airborne, shrinks with ADS and crouch', ()=>{
 const p=shooter('buzzer',{input:{aim:false}}),base=spreadOf(p)
 p.input.aim=true;const ads=spreadOf(p);p.input.aim=false
 assert.ok(ads<base)
 p.vx=5;const moving=spreadOf(p);assert.ok(moving>base)
 p.onGround=false;assert.ok(spreadOf(p)>moving)
 p.vx=0;p.onGround=true;p.crouch=1;assert.ok(spreadOf(p)<base)
 const q=shooter('buzzer',{input:{fire:true}});q.vx=0
 const s0=spreadOf(q);for(let i=0;i<5;i++){fire(q,open(),[]);tickWeapon(q,.075)}
 assert.ok(spreadOf(q)>s0,'bloom while spraying')
 q.input.fire=false;tickWeapon(q,1.5)
 assert.ok(spreadOf(q)-s0<.001,'bloom recovers')
})

test('recoil kicks up then recovers', ()=>{
 const p=shooter(),L=open()
 fire(p,L,[],()=>.5)
 assert.ok(p.recoil.pitch>.03&&p.kick>0)
 tickWeapon(p,.1);const mid=p.recoil.pitch
 for(let i=0;i<60;i++)tickWeapon(p,1/60)
 assert.ok(p.recoil.pitch<mid*.1&&p.recoil.pitch<.003)
 assert.equal(p.kick,0)
})

test('Ratchet cycle emits clack at 0.12 s and latch at 0.52 s, at any frame rate', ()=>{
 assert.deepEqual(cycleEvents.map(e=>[e.t,e.type]),[[.12,'clack'],[.52,'latch']])
 for(const dt of [1/30,1/60,1/144]){
  const p=shooter();fire(p,open(),[])
  const got=[];let t=0
  while(t<.7){t+=dt;for(const e of tickWeapon(p,dt))got.push([e.type,t])}
  assert.deepEqual(got.map(g=>g[0]),['clack','latch'])
  assert.ok(Math.abs(got[0][1]-.12)<=dt+1e-9&&Math.abs(got[1][1]-.52)<=dt+1e-9)
  assert.equal(p.cycle,0)
 }
})

test('semi-auto needs a trigger release, auto keeps firing; ammo and reload', ()=>{
 const p=shooter('popper'),L=open()
 p.slot='pistol'
 assert.ok(fire(p,L,[]).fired);tickWeapon(p,.5)
 assert.ok(!fire(p,L,[]).fired,'held trigger')
 p.input.fire=false;tickWeapon(p,.01);p.input.fire=true
 assert.ok(fire(p,L,[]).fired)
 const b=shooter('buzzer');let n=0
 for(let i=0;i<32;i++){if(fire(b,L,[]).fired)n++;tickWeapon(b,.075)}
 assert.equal(n,28);assert.equal(b.ammo.buzzer.mag,0)
 assert.ok(b.reload>0||b.ammo.buzzer.mag===28,'auto-reloads on empty')
 for(let i=0;i<40;i++)tickWeapon(b,.1)
 assert.equal(b.ammo.buzzer.mag,28);assert.equal(b.ammo.buzzer.reserve,112-28)
 assert.ok(!startReload(b),'full mag')
})

test('Glove: 100 damage quick-punch uppercut inside reach only, armor does not soak it', ()=>{
 const p=shooter('ratchet'),L=open()
 const near=dummy(-1.5,{armor:100});aimAt(p,near,1)
 const r=punch(p,L,[near],zero),h=r.hits[0]
 assert.equal(r.weapon,'glove');assert.equal(p.ammo.ratchet.mag,WEAPONS.ratchet.mag,'no bullet spent')
 assert.equal(h.dmg,100);assert.equal(absorb(near,h.dmg,'glove'),100)
 assert.equal(fire(p,L,[near],zero).fired,false,'the gun waits out the swing')
 assert.equal(punch(p,L,[near],zero).fired,false,'punch cooldown')
 tickWeapon(p,PUNCH+.01);assert.equal(p.punchT,0);assert.equal(weaponId(p),'ratchet')
 tickWeapon(p,WEAPONS.glove.rate);assert.equal(punch(p,L,[near],zero).fired,true)
 const far=dummy(-4),s=shooter('ratchet')
 assert.equal(punch(s,L,[far],zero).hits.length,0)
 const arm=dummy(-5,{armor:100});const hp=absorb(arm,56,'ratchet')
 assert.ok(hp<56&&arm.armor<100)
})

test('nades bounce off walls, roll to rest and detonate after the fuse', ()=>{
 const L=stub([{x0:-50,x1:50,y0:-.35,y1:0,z0:-50,z1:50},{x0:-5,x1:5,y0:0,y1:4,z0:-6,z1:-5}])
 const p=shooter();p.pitch=.1
 const n=throwNade(p,'firecracker',L),ev=[]
 let t=0
 while(!n.done&&t<5){t+=1/60;ev.push(...stepNade(n,1/60,L))}
 assert.ok(ev.some(e=>e.type==='bounce'),'bounced')
 const boom=ev.find(e=>e.type==='boom')
 assert.ok(boom&&Math.abs(t-WEAPONS.firecracker.fuse)<.02,'fuse '+t)
 assert.ok(boom.z>-5&&boom.y>=-.01,'did not tunnel through the wall or floor')
 assert.equal(boom.radius,WEAPONS.firecracker.radius)
 assert.deepEqual(stepNade(n,1/60,L),[],'detonates once')
 // Damage falls off with distance, cover blocks it.
 const at=(x,z)=>blastDamage(boom,dummy(z,{x}),L)
 assert.ok(at(boom.x,boom.z+1)>at(boom.x,boom.z+3));assert.equal(at(boom.x,boom.z+boom.radius+1),0)
 // Big enough to clear a hallway: a K.O. at 6 m along it, still a hit at 9 m.
 const flat={ray:()=>1},e0={x:0,y:0,z:0,radius:WEAPONS.firecracker.radius},hall=d=>blastDamage(e0,dummy(-d),flat)
 assert.ok(hall(5)>=100,'K.O. at 5 m: '+hall(5));assert.ok(hall(7)>0&&hall(7)<60,'7 m: '+hall(7))
 assert.equal(blastDamage({...boom,z:-7,y:.1},dummy(-3),L),0)
 // Talc smokes, Flashcap blinds those facing it more than those turned away.
 const s=throwNade(p,'talc',L);let e=[];while(!s.done)e.push(...stepNade(s,1/30,L))
 assert.ok(e.some(x=>x.type==='smoke'&&x.dur===15))
 const f={type:'flash',x:0,y:1.5,z:-3,radius:18},me=dummy(0,{yaw:0,pitch:0}),away=dummy(0,{yaw:Math.PI,pitch:0})
 assert.ok(flashAmount(f,me,L)>flashAmount(f,away,L))
 assert.equal(flashAmount({...f,z:-8},me,L),0)
})
test('boxing gloves are part of the hitbox and turn with the robot',async()=>{
 const {hitboxes}=await import('./weapons.js')
 for(const yaw of [0,Math.PI/2,2]){
  const q={x:3,y:0,z:-2,yaw},g=hitboxes(q).filter(b=>b.glove),fx=Math.sin(yaw),fz=-Math.cos(yaw)
  assert.equal(g.length,2)
  for(const b of g){
   const cx=(b.x0+b.x1)/2-q.x,cz=(b.z0+b.z1)/2-q.z
   assert.ok(Math.abs(cx*fx+cz*fz-.62)<1e-9,'gloves sit in front of the chest')
   assert.ok(Math.abs(Math.abs(cx*-fz+cz*fx)-.65)<1e-9,'one glove each side')
   assert.ok(!b.head&&b.y0>1&&b.y1<1.5)
  }
 }
})

test('Clapper loads its tube one shell at a time, and a trigger pull cuts the reload short', ()=>{
 const p={x:0,y:0,z:0,slot:'primary',weapons:{primary:'clapper'},ammo:{clapper:{mag:2,reserve:3}},input:{reload:true}}
 const ev=[];let t=0
 for(;t<.5;t+=1/60){ev.push(...tickWeapon(p,1/60));p.input.reload=false}
 assert.deepEqual(p.ammo.clapper,{mag:3,reserve:2},'one shell after one shell-time')
 assert.ok(p.reload>0,'still loading')
 p.input.fire=true;tickWeapon(p,1/60)
 assert.equal(p.reload,0,'trigger pull stops the reload with 3 in the tube')
 p.input={reload:true};for(t=0;t<3;t+=1/60){ev.push(...tickWeapon(p,1/60));p.input.reload=false}
 assert.deepEqual(p.ammo.clapper,{mag:5,reserve:0},'loads until the reserve runs out')
 assert.equal(ev.filter(e=>e.type==='reloaded').length,1)
})
