import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ACTIONS,stickVector,tankDrive,TANK_TURN,createJumpDuck,fireStyle,isScoped,wrap,anglesTo,pickTarget,snapPitch,footprintSpan,pickSlots,SQUARE,
 nudge,hudTap,ASSIST_CONE,isWide,layout,barHeight} from './touch-map.js'
import {WEAPONS,fire,hitboxes} from './weapons.js'

const main=readFileSync(new URL('./main.js',import.meta.url),'utf8')

test('four always-on buttons, contextual ones, and every key they press is one main.js reads', () => {
 const always=Object.keys(ACTIONS).filter(id=>!ACTIONS[id].context&&!ACTIONS[id].call)
 assert.deepEqual(always.sort(),['fire','jump','nade','punch'])
 assert.deepEqual(Object.keys(ACTIONS).filter(id=>ACTIONS[id].context).sort(),['streak3','streak5','streak7','use'])
 assert.equal(ACTIONS.nade.key,'KeyG');assert.equal(ACTIONS.use.key,'KeyE');assert.equal(ACTIONS.punch.mouse,'punch')
 assert.deepEqual([ACTIONS.streak3.key,ACTIONS.streak5.key,ACTIONS.streak7.key],['KeyZ','KeyX','KeyV'])
 for(const a of Object.values(ACTIONS))if(a.key)assert.ok(main.includes(a.key),a.key+' is read by main.js')
 for(const a of Object.values(ACTIONS))if(a.mouse)assert.ok(main.includes('mouse.'+a.mouse),'mouse.'+a.mouse)
 // No buttons for what the HUD or the game does itself.
 for(const id of ['reload','swap','buy','scores','aim','crouch'])assert.equal(ACTIONS[id],undefined,id)
})

test('stick: radial dead zone, smooth start, clamped', () => {
 assert.deepEqual(stickVector(0,0),{x:0,y:0})
 assert.deepEqual(stickVector(.19,0),{x:0,y:0})
 assert.deepEqual(stickVector(.12,.12),{x:0,y:0}) // |v|=.17: dead on the diagonal too
 const just=stickVector(.21,0)
 assert.ok(just.x>0&&just.x<.01,'starts from zero at the edge of the dead zone, no jump')
 const full=stickVector(3,4)
 assert.ok(Math.abs(Math.hypot(full.x,full.y)-1)<1e-9,'clamped to length 1')
 assert.ok(Math.abs(full.x/full.y-3/4)<1e-9,'direction kept')
 const half=stickVector(.6,0)
 assert.ok(half.x>0&&half.x<.5,'curve: half throw is gentler than linear')
 let last=0
 for(let m=.2;m<=1;m+=.05){const v=stickVector(0,m).y;assert.ok(v>=last);last=v}
})

test('tank mode: stick y walks, stick x turns, never strafes', () => {
 const d=tankDrive({x:1,y:.5},.1)
 assert.equal(d.forward,.5);assert.equal(d.strafe,0);assert.ok(Math.abs(d.dyaw-TANK_TURN*.1)<1e-12)
 assert.equal(tankDrive({x:-.5,y:0},1).dyaw,-.5*TANK_TURN)
 assert.equal(tankDrive({x:0,y:-1},1).dyaw,0)
 assert.match(main,/tank\?0:tm\?\.x/,'main.js drops the stick x from movement in tank mode')
})

test('JUMP: tap jumps on release, hold ducks after 250 ms until let go', () => {
 const j=createJumpDuck(250)
 j.down(1000);assert.equal(j.ducking(1100),false);assert.equal(j.up(1120),'jump')
 j.down(2000);assert.equal(j.ducking(2249),false);assert.equal(j.ducking(2250),true);assert.equal(j.ducking(3000),true)
 assert.equal(j.up(3000),null,'a duck does not jump when let go');assert.equal(j.ducking(3001),false)
 assert.equal(j.up(4000),null,'a stray release does nothing')
})

test('FIRE: aims while held; scoped weapons scope on press and shoot on release', () => {
 const scoped=Object.keys(WEAPONS).filter(id=>isScoped(WEAPONS[id]))
 assert.deepEqual(scoped,['longspring'])
 assert.deepEqual(fireStyle(WEAPONS.longspring),{aim:true,fireOnPress:false,fireOnRelease:true})
 for(const id of ['popper','buzzer','ratchet','clapper'])assert.deepEqual(fireStyle(WEAPONS[id]),{aim:true,fireOnPress:true,fireOnRelease:false},id)
})

test('angles: yaw as main.js (forward = sin yaw, -cos yaw), pitch up positive, wrap across ±π', () => {
 const o={x:0,y:0,z:0}
 assert.ok(Math.abs(anglesTo(o,{x:0,y:0,z:-5}).yaw)<1e-12)
 assert.ok(Math.abs(anglesTo(o,{x:5,y:0,z:0}).yaw-Math.PI/2)<1e-12)
 assert.ok(Math.abs(anglesTo(o,{x:0,y:5,z:-5}).pitch-Math.PI/4)<1e-12)
 assert.ok(Math.abs(wrap(Math.PI+.1)-(-Math.PI+.1))<1e-12)
 assert.ok(Math.abs(wrap(-3*Math.PI/2)-Math.PI/2)<1e-12)
})

const body=(x,z,o={})=>({q:{x,z},box:hitboxes({x,y:0,z,height:1.8,crouch:0,...o})[0]})
test('aim assist cone: nearest enemy within a few degrees; outside it, nothing; works across the ±π seam', () => {
 const eye={x:0,y:1.55,z:0}
 const at=deg=>body(30*Math.sin(deg*Math.PI/180),-30*Math.cos(deg*Math.PI/180))
 assert.ok(ASSIST_CONE>=3*Math.PI/180&&ASSIST_CONE<=10*Math.PI/180,'a few degrees')
 const pitch=anglesTo(eye,{x:0,y:.71,z:-30}).pitch
 assert.ok(pickTarget(eye,0,pitch,[at(5)]),'5° off: helped')
 const t=pickTarget(eye,0,pitch,[at(5),at(-2.5),at(20)])
 assert.ok(Math.abs(t.dyaw-(-2.5*Math.PI/180))<.01,'the nearest of the two inside')
 assert.equal(pickTarget(eye,0,pitch,[at(9),at(-12),at(180)]),null,'nothing inside the cone')
 // Facing almost exactly backwards: the target at yaw -179° is 1.5° away, not 358.5°.
 const back=pickTarget(eye,Math.PI-.5*Math.PI/180,pitch,[at(-179)])
 assert.ok(back&&Math.abs(back.dyaw)<3*Math.PI/180,'wraps across ±π')
 // A body right in front is wider than the cone: still picked when the crosshair crosses it.
 assert.ok(pickTarget(eye,10*Math.PI/180,anglesTo(eye,{x:0,y:.71,z:-1.5}).pitch,[body(0,-1.5)]),'close body under the crosshair')
 // Pitch matters unless tank mode ignores it.
 const high=anglesTo(eye,{x:0,y:20,z:-30}).pitch
 assert.equal(pickTarget(eye,0,high,[at(0)]),null)
 assert.ok(pickTarget(eye,0,high,[at(0)],{ignorePitch:true}))
})

test('assist nudge: gentle, never past the target', () => {
 const dt=1/60
 for(const off of [.1,-.1,.001]){
  const n=nudge(off,dt)
  assert.ok(Math.sign(n)===Math.sign(off)&&Math.abs(n)<Math.abs(off)*.25,'a share of the offset')
 }
 assert.equal(nudge(.2,1),.2,'never overshoots even on a long frame')
})

// Tank mode's guarantee: when the yaw lines up (the ray crosses the target's footprint) and the line is clear,
// the snapped pitch makes a real shot from weapons.js connect.
const L={ray:()=>1} // open air
const zero=()=>0
function shooter(id,o={}){
 const w=WEAPONS[id]
 return {id:0,team:0,x:0,y:0,z:0,yaw:0,pitch:0,vx:0,vz:0,onGround:true,crouch:0,height:1.8,alive:true,slot:w.slot,
  weapons:{pistol:'popper',primary:w.slot==='primary'?id:null,nades:[]},ammo:{[id]:{mag:w.mag,reserve:w.reserve}},input:{fire:true,aim:true},aimT:1,...o}
}
test('tank vertical snap: the solved pitch puts the shot through the hitbox (real fire(), many cases)', () => {
 let n=0
 for(const id of ['ratchet','longspring','popper','buzzer'])
 for(const [tx,ty,tz] of [[0,0,-6],[0,0,-40],[3,2.5,-20],[-8,-3,-12],[1,0,-2.2],[18,4,44],[-0.3,6,-9]]) // all inside every gun's range (50 m+)
 for(const crouch of [0,1])
 for(const sc of [0,1])
 for(const off of [-.85,0,.85]){ // where across the body the yaw ray passes (fraction of the half-width)
  const q={id:1,team:1,x:tx,y:ty,z:tz,height:crouch?1.25:1.8,crouch,alive:true,yaw:1.1}
  const p=shooter(id,{crouch:sc,y:.4})
  const eye={x:p.x,y:p.y+1.55-.5*p.crouch,z:p.z},b=hitboxes(q)[0]
  // Yaw through a point across the body's footprint, perpendicular to the line of sight.
  const a=anglesTo(eye,{x:tx,y:0,z:tz}),d=Math.hypot(tx,tz),side=.42*off
  p.yaw=a.yaw+Math.atan2(side,d)
  assert.ok(footprintSpan(eye,p.yaw,b),'yaw lines up')
  const s=snapPitch(eye,p.yaw,b)
  assert.ok(s.aligned)
  p.pitch=s.pitch
  const out=fire(p,L,[q],zero)
  assert.equal(out.hits.length,1,`${id} -> (${tx},${ty},${tz}) crouch ${crouch}/${sc} off ${off}: hits`)
  assert.equal(out.hits[0].target,q);n++
 }
 assert.ok(n>300)
})
test('tank vertical snap: without it, those shots miss (the snap is doing the work)', () => {
 let miss=0
 for(const [tx,ty,tz] of [[0,4,-6],[0,-3,-8],[3,5,-10]]){
  const q={id:1,team:1,x:tx,y:ty,z:tz,height:1.8,crouch:0,alive:true},p=shooter('ratchet')
  p.yaw=anglesTo({x:0,y:1.55,z:0},q).yaw;p.pitch=0
  if(!fire(p,L,[q],zero).hits.length)miss++
 }
 assert.equal(miss,3)
})

test('HUD taps: the rect a point falls in, else null', () => {
 const taps={swap:{x:200,y:400,w:60,h:40},reload:{x:260,y:400,w:70,h:40},scores:{x:100,y:0,w:200,h:60},buy:{x:10,y:380,w:50,h:20}}
 assert.equal(hudTap(taps,210,410),'swap');assert.equal(hudTap(taps,300,430),'reload')
 assert.equal(hudTap(taps,150,30),'scores');assert.equal(hudTap(taps,20,390),'buy')
 assert.equal(hudTap(taps,5,5),null);assert.equal(hudTap(undefined,5,5),null)
})

const inside=(c,r)=>c.x>=r.x&&c.x<=r.x+r.w&&c.y>=r.y&&c.y<=r.y+r.h
for(const [w,h,kind] of [[390,844,'tall'],[844,390,'wide'],[820,1180,'tall'],[1180,820,'wide'],[360,740,'tall'],[740,360,'wide'],[412,915,'tall'],[915,412,'wide'],[692,717,'wide'],[1000,1000,'wide'],[717,692,'wide'],[790,818,'wide'],[560,700,'tall']]){
 test(`layout ${w}x${h}`, () => {
  assert.equal(isWide(w,h),kind==='wide')
  const L=layout(w,h)
  assert.equal(L.kind,kind)
  assert.ok(L.view.w>0&&L.view.h>0)
  if(kind==='tall')assert.ok(L.view.h>=h*.5,'game keeps at least half the screen')
  // Squarish screens (a fold's inner screen) give the grips full size and the game the middle half or so.
  else assert.ok(L.view.w>=w*(w/h<SQUARE?.45:.55),'game keeps most of the width')
  const ids=new Set(L.controls.map(c=>c.id))
  for(const id of [...Object.keys(ACTIONS),'stick'])assert.ok(ids.has(id),id+' placed')
  assert.equal(L.controls.length,ids.size,'one of each')
  for(const c of L.controls){
   const hh=c.shape==='pill'?barHeight(c.d)/2:c.d/2
   assert.ok(c.x-c.d/2>=-1&&c.x+c.d/2<=w+1&&c.y-hh>=-1&&c.y+hh<=h+1,c.id+' on screen')
   assert.ok(!inside(c,{x:L.view.x+1,y:L.view.y+1,w:L.view.w-2,h:L.view.h-2}),c.id+' not over the game view')
   if(c.shape==='button')assert.ok(c.d>=40,`${c.id} ${c.d.toFixed(0)} px: big enough for a thumb`)
   if(c.shape==='pill')assert.ok(c.d>=44&&barHeight(c.d)>=28,c.id+' pill big enough')
  }
  // FIRE is the biggest button and sits on the right; MOVE on the left.
  const by=id=>L.controls.find(c=>c.id===id),F=by('fire')
  for(const id of ['jump','punch','nade'])assert.ok(F.d>by(id).d,'FIRE bigger than '+id)
  assert.ok(F.x>w/2,'FIRE on the right');assert.ok(by('stick').x<w/2,'MOVE on the left')
  // Nothing overlaps (round faces as circles, pills as boxes).
  const box=c=>c.shape==='pill'?{x0:c.x-c.d/2,x1:c.x+c.d/2,y0:c.y-barHeight(c.d)/2,y1:c.y+barHeight(c.d)/2}:{x0:c.x-c.d/2,x1:c.x+c.d/2,y0:c.y-c.d/2,y1:c.y+c.d/2}
  const cs=L.controls
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){
   const a=cs[i],b=cs[j]
   if(a.shape!=='pill'&&b.shape!=='pill')assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=(a.d+b.d)/2-.5,`${a.id} and ${b.id} overlap`)
   else{const A=box(a),B=box(b);assert.ok(A.x1<=B.x0||B.x1<=A.x0||A.y1<=B.y0||B.y1<=A.y0,`${a.id} and ${b.id} overlap`)}
  }
 })
}

for(const [w,h] of [[390,844],[844,390],[360,740],[740,360],[790,818],[692,717],[820,1180],[1180,820]]){
 test(`loadout buttons on the pad ${w}x${h}: on the panels, apart, thumb-sized`, () => {
  const L=layout(w,h),R=pickSlots(L,4)
  assert.equal(R.length,4)
  const inPanel=r=>L.panels.some(p=>r.x>=p.x-.5&&r.y>=p.y-.5&&r.x+r.w<=p.x+p.w+.5&&r.y+r.h<=p.y+p.h+.5)
  for(const r of R){assert.ok(inPanel(r),'on a panel');assert.ok(r.w>=70&&r.h>=60,`${r.w|0}x${r.h|0} big enough`)}
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=R[i],b=R[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`${i} and ${j} overlap`)}
  if(L.kind==='tall')assert.ok(R[0].y===R[1].y&&R[2].y===R[3].y&&R[0].x===R[2].x,'2x2')
  else assert.ok(R[0].x<w/2&&R[1].x<w/2&&R[2].x>w/2&&R[3].x>w/2,'two per grip')
 })
}

test('touch.js loads in node and stays off without a touch screen (no timers, no window)', async () => {
 const {createTouch}=await import('./touch.js')
 const calls=[]
 const t=createTouch(null,{relayout:()=>calls.push('relayout')})
 assert.equal(t.active,false);assert.equal(t.move,null);assert.equal(t.crouch,false)
 assert.deepEqual(t.view(800,400),{x:0,y:0,w:800,h:400})
 t.setMode('play');t.setContext({use:true,streaks:new Set([3])});t.resize()
 assert.deepEqual(calls,[])
 assert.deepEqual(t.settings,{tank:false,assist:true,hitboxes:false,autofire:true},'tank mode is off by default; auto-fire on')
})

test('touch aim help is touch-only: main.js gates it on touch.active and a touch-held FIRE', () => {
 assert.match(main,/if\(touch\.active&&me\.alive&&state==='play'\)\{touchAim\(dt\);touchAuto\(dt\)\}/)
 assert.match(main,/if\(S\.assist&&touchFire\)/)
 assert.match(main,/touchFire=fireStyle\(/)
})

test('build inlines nipplejs, so Knockout.html still works offline', () => {
 const build=readFileSync(new URL('./build.js',import.meta.url),'utf8')
 assert.match(build,/m\?js/,'build.js inlines .mjs imports')
 assert.match(main,/^import nipplejs from '\.\/vendor\/nipplejs-1\.0\.4\.mjs'$/m)
 assert.match(readFileSync(new URL('./vendor/nipplejs-VERSION.txt',import.meta.url),'utf8'),/1\.0\.4 \(MIT\)/)
})

// ---------- auto-fire on a firing solution ----------
import {AUTO,AUTO_GUNS,aimVec,rayBox,firingSolution,shotGapMs,createAutoFire} from './touch-map.js'

test('auto-fire guns: Ratchet and Clapper only; tunables sane', () => {
 assert.deepEqual([...AUTO_GUNS].sort(),['clapper','ratchet'])
 for(const id of AUTO_GUNS)assert.ok(WEAPONS[id]&&!WEAPONS[id].auto,id+' is a semi gun')
 assert.ok(AUTO.tapRate>=3&&AUTO.tapRate<=4)
 assert.ok(AUTO.acquireMs>=120&&AUTO.acquireMs<=150)
 assert.ok(AUTO.coyoteMs>=250&&AUTO.coyoteMs<=300)
})

test('cadence: Ratchet at the tap rate, Clapper bound by its pump', () => {
 assert.ok(Math.abs(shotGapMs(WEAPONS.ratchet)-1000/AUTO.tapRate)<1e-9)
 assert.ok(shotGapMs(WEAPONS.ratchet)>=WEAPONS.ratchet.rate*1000)
 assert.equal(shotGapMs(WEAPONS.clapper),WEAPONS.clapper.rate*1000)
 // The Ratchet's bloom (decays e^-6t) is mostly gone between taps.
 assert.ok(Math.exp(-6*shotGapMs(WEAPONS.ratchet)/1000)<.2)
})

test('auto-fire: waits for the acquisition delay, then never above the rate', () => {
 const af=createAutoFire(),gap=shotGapMs(WEAPONS.ratchet),shots=[]
 for(let t=0;t<=3000;t+=1000/60)if(af.step(t,{solution:true,gapMs:gap}).fire)shots.push(t)
 assert.ok(shots[0]>=AUTO.acquireMs&&shots[0]<AUTO.acquireMs+20,'first shot after '+shots[0])
 for(let i=1;i<shots.length;i++)assert.ok(shots[i]-shots[i-1]>=gap-1e-9)
 assert.ok(shots.length>=Math.floor((3000-AUTO.acquireMs)/gap)-1&&shots.length<=Math.ceil(3000/gap))
 // Clapper: bound by the weapon's cycle.
 const cg=shotGapMs(WEAPONS.clapper),c=createAutoFire(),cs=[]
 for(let t=0;t<=3000;t+=1000/60)if(c.step(t,{solution:true,gapMs:cg}).fire)cs.push(t)
 for(let i=1;i<cs.length;i++)assert.ok(cs[i]-cs[i-1]>=WEAPONS.clapper.rate*1000-1e-9)
})

test('auto-fire: a one-frame flicker never fires; a lost solution restarts acquisition', () => {
 const af=createAutoFire()
 assert.equal(af.step(0,{solution:true}).fire,false)
 assert.equal(af.step(16,{solution:false}).fire,false)
 assert.equal(af.step(32,{solution:true}).fire,false)
 assert.equal(af.step(32+AUTO.acquireMs-1,{solution:true}).fire,false)
 assert.equal(af.step(32+AUTO.acquireMs,{solution:true}).fire,true)
})

test('auto-fire: not while the gun is not ready (reload, empty, cooling)', () => {
 const af=createAutoFire()
 af.step(0,{solution:true})
 assert.equal(af.step(500,{solution:true,ready:false}).fire,false)
 assert.equal(af.step(516,{solution:true,ready:true}).fire,true)
 // A manual shot counts toward the cadence.
 const b=createAutoFire();b.step(0,{solution:true});b.shot(400)
 assert.equal(b.step(450,{solution:true,gapMs:286}).fire,false)
 assert.equal(b.step(686,{solution:true,gapMs:286}).fire,true)
})

test('ADS coyote: holds through a brief loss, re-acquire keeps it, then lets go', () => {
 const af=createAutoFire(),C=AUTO.coyoteMs
 assert.equal(af.step(0,{solution:false}).ads,false)
 assert.equal(af.step(100,{solution:true}).ads,true)
 assert.equal(af.step(200,{solution:false}).ads,true)        // lost 100 ms after last solution
 assert.equal(af.step(100+C,{solution:false}).ads,true)
 assert.equal(af.step(100+C-10,{solution:true}).ads,true)    // re-acquired inside the window
 assert.equal(af.step(100+C-10+C,{solution:false}).ads,true)
 assert.equal(af.step(100+C-10+C+1,{solution:false}).ads,false)
 // Releasing FIRE gets the same grace.
 const h=createAutoFire()
 assert.equal(h.step(0,{solution:false,held:true}).ads,true)
 assert.equal(h.step(C,{solution:false}).ads,true)
 assert.equal(h.step(C+1,{solution:false}).ads,false)
 assert.equal(h.step(C+1,{solution:false}).fire,false)
})

test('firing solution: foe on the ray; walls, teammates and misses give none', () => {
 const foe={name:'f',x:0,y:0,z:-10,yaw:0},mate={name:'m',x:0,y:0,z:-5,yaw:0}
 const o={x:0,y:1.55,z:0},d=aimVec(0,0)
 const B=q=>hitboxes(q)
 assert.ok(Math.abs(Math.hypot(d.x,d.y,d.z)-1)<1e-12)
 assert.equal(rayBox(o,d,60,{x0:-1,x1:1,y0:0,y1:2,z0:-11,z1:-9}),9)
 const s=firingSolution(o,d,90,Infinity,[{id:'f',foe:true,boxes:B(foe)}])
 assert.ok(s&&s.id==='f'&&s.dist>9&&s.dist<10.5)
 assert.equal(firingSolution(o,d,90,6,[{id:'f',foe:true,boxes:B(foe)}]),null,'wall in front')
 assert.equal(firingSolution(o,d,90,Infinity,[{id:'f',foe:true,boxes:B(foe)},{id:'m',foe:false,boxes:B(mate)}]),null,'teammate in the way')
 assert.equal(firingSolution(o,d,90,Infinity,[{id:'m',foe:false,boxes:B(mate)}]),null,'never at a teammate')
 assert.equal(firingSolution(o,d,90,Infinity,[{id:'f',foe:false,boxes:B(foe)}]),null,'unseen (smoked/out of view) foe')
 assert.equal(firingSolution(o,aimVec(.3,0),90,Infinity,[{id:'f',foe:true,boxes:B(foe)}]),null,'ray misses')
 assert.equal(firingSolution(o,d,8,Infinity,[{id:'f',foe:true,boxes:B(foe)}]),null,'out of range')
 // The same ray through weapons.js's own shot lands on the foe (centre pellet, no spread).
 const p={x:0,y:0,z:0,yaw:0,pitch:0,alive:true,team:0,slot:'primary',weapons:{primary:'ratchet'},ammo:{ratchet:{mag:12,reserve:48}},aimT:1}
 const r=fire(p,{ray:()=>1},[p,{...foe,alive:true,team:1}],()=>0)
 assert.equal(r.hits.length,1)
})

test('main.js: auto-fire is touch-only and Auto-fire is a DBG switch', () => {
 assert.ok(/function touchAuto/.test(main)&&/touch\.active&&touch\.settings\.autofire/.test(main))
 const touchSrc=readFileSync(new URL('./touch.js',import.meta.url),'utf8')
 assert.ok(/autofire:true/.test(touchSrc)&&/'autofire','Auto-fire/.test(touchSrc))
})

// ---------- split grips: controls in the bottom half, screens (minimap, kill feed) in the top (T, 19 Dec 20:31Z) ----------
for(const [w,h] of [[790,818],[692,717],[717,692],[844,390],[915,412],[740,360],[1180,820],[1000,1000]]){
 test(`split grips ${w}x${h}: controls in the bottom half, minimap left and kill feed right above them`, () => {
  const L=layout(w,h)
  assert.ok(L.screens,'screens up');assert.equal(L.pads.length,2)
  const {map,feed}=L.screens
  assert.ok(map.x+map.w<=L.view.x&&feed.x>=L.view.x+L.view.w,'minimap on the left grip, feed on the right')
  for(const r of [map,feed])assert.ok(r.w>=100&&r.h>=100&&r.y>=0,`screen ${r.w|0}x${r.h|0} readable`)
  for(const p of L.pads){
   assert.ok(p.y+p.h===h,'pad runs to the bottom')
   assert.ok(p.h>=h/2-.5&&p.h<=h*.65+.5,`pad ${p.h|0} of ${h}: half, up to 65% on short screens`)
   if(h>=600)assert.ok(Math.abs(p.h-h/2)<1,'half tall when there is room')
  }
  const ext=c=>{const hh=c.shape==='pill'?barHeight(c.d)/2:c.d/2;return {x0:c.x-c.d/2,x1:c.x+c.d/2,y0:c.y-hh,y1:c.y+hh}}
  for(const c of L.controls){
   const e=ext(c),p=L.pads[c.x<w/2?0:1]
   assert.ok(e.y0>=p.y-.5&&e.y1<=h+.5&&e.x0>=p.x-.5&&e.x1<=p.x+p.w+.5,c.id+' inside its grip\'s bottom half')
   for(const r of [map,feed])assert.ok(e.y0>=r.y+r.h||e.x1<=r.x||e.x0>=r.x+r.w,c.id+' clear of the screens')
  }
  // Thumbs rest low and outward: FIRE and MOVE are the lowest big things on their grips.
  const by=id=>L.controls.find(c=>c.id===id)
  assert.ok(by('fire').y>by('punch').y&&by('fire').y>by('nade').y&&by('fire').y+by('fire').d/2>=h-.3*L.pads[1].h,'FIRE low')
  assert.ok(by('stick').y>by('pause').y&&by('stick').y>by('streak3').y&&by('stick').y+by('stick').d/2>=h-.3*L.pads[0].h,'MOVE low')
  assert.ok(by('fire').x>w-L.pads[1].w/2-1,'FIRE toward the outer edge')
  // K.O. loadout buttons fill the bottom halves too, below the screens.
  for(const r of pickSlots(L,4))assert.ok(r.y>=L.pads[0].y-.5&&r.y+r.h<=h+.5,'loadout button in the bottom half')
 })
}
test('portrait has no grip screens', () => {for(const [w,h] of [[390,844],[820,1180]])assert.equal(layout(w,h).screens,null)})
test('main.js docks the minimap and feed only when touch grips have screens', () => {
 assert.match(main,/docked:!!touch\.screens/)
 assert.match(main,/gripScreens\(lastHud\)/)
})
