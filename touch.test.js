import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ACTIONS,stickVector,tankDrive,TANK_TURN,createJumpDuck,fireStyle,isScoped,wrap,anglesTo,pickTarget,snapPitch,footprintSpan,pickSlots,SQUARE,
 nudge,hudTap,ASSIST_CONE,isWide,layout,barHeight,ctlBox,dpadVector,morphPlan,swapFaceFor,podScale,POD,RING,COM,KEY,PANEL_H} from './touch-map.js'
import {SWAP} from './swap-frames.js'
import {WEAPONS,fire,hitboxes} from './weapons.js'

const main=readFileSync(new URL('./main.js',import.meta.url),'utf8')
const touchSrc=readFileSync(new URL('./touch.js',import.meta.url),'utf8')

test('four always-on buttons, contextual ones, and every key they press is one main.js reads', () => {
 const always=Object.keys(ACTIONS).filter(id=>!ACTIONS[id].context&&!ACTIONS[id].call)
 assert.deepEqual(always.sort(),['fire','jump','nade','punch'])
 assert.deepEqual(Object.keys(ACTIONS).filter(id=>ACTIONS[id].context).sort(),['streak3','streak5','streak7','use'])
 assert.equal(ACTIONS.nade.key,'KeyG');assert.equal(ACTIONS.use.key,'KeyE');assert.equal(ACTIONS.punch.mouse,'punch')
 assert.deepEqual([ACTIONS.streak3.key,ACTIONS.streak5.key,ACTIONS.streak7.key],['KeyZ','KeyX','KeyV'])
 for(const a of Object.values(ACTIONS))if(a.key)assert.ok(main.includes(a.key),a.key+' is read by main.js')
 for(const a of Object.values(ACTIONS))if(a.mouse)assert.ok(main.includes('mouse.'+a.mouse),'mouse.'+a.mouse)
 // No buttons for what the HUD or the game does itself (SWAP is a button since 20 Dec: the gun in hand).
 for(const id of ['reload','buy','scores','aim','crouch'])assert.equal(ACTIONS[id],undefined,id)
 assert.equal(ACTIONS.swap.call,'swap')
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

// Touch targets overlap? Round faces (FIRE, Nade, Mitt, Jump, E, the stick) as circles, everything else as boxes.
const round=c=>c.shape==='button'||c.shape==='stick'
function overlap(a,b){
 if(round(a)&&round(b))return Math.hypot(a.x-b.x,a.y-b.y)<(a.d+b.d)/2-.5
 if(round(a)!==round(b)){const [c,r]=round(a)?[a,ctlBox(b)]:[b,ctlBox(a)]
  return Math.hypot(c.x-Math.max(r.x0,Math.min(c.x,r.x1)),c.y-Math.max(r.y0,Math.min(c.y,r.y1)))<c.d/2-.5}
 const A=ctlBox(a),B=ctlBox(b);return !(A.x1<=B.x0+.5||B.x1<=A.x0+.5||A.y1<=B.y0+.5||B.y1<=A.y0+.5)
}
const inRect=(b,r)=>b.x0>=r.x-.5&&b.x1<=r.x+r.w+.5&&b.y0>=r.y-.5&&b.y1<=r.y+r.h+.5
for(const [w,h,kind] of [[390,844,'tall'],[844,390,'wide'],[820,1180,'tall'],[1180,820,'wide'],[360,740,'tall'],[740,360,'wide'],[412,915,'tall'],[915,412,'wide'],[692,717,'wide'],[1000,1000,'wide'],[717,692,'wide'],[790,818,'wide'],[560,700,'tall'],[1280,720,'wide'],[1920,1080,'wide']]){
 test(`layout ${w}x${h}`, () => {
  assert.equal(isWide(w,h),kind==='wide')
  const L=layout(w,h)
  assert.equal(L.kind,kind)
  assert.ok(L.view.w>0&&L.view.h>0)
  const ids=new Set(L.controls.map(c=>c.id))
  for(const id of [...Object.keys(ACTIONS),'dpad'])assert.ok(ids.has(id),id+' placed')
  assert.equal(L.controls.length,ids.size,'one of each')
  assert.equal(L.screens,null,'no grip screens: the HUD draws the minimap and feed on the view')
  if(kind==='tall'){
   assert.ok(L.view.h>=h*.5,'game keeps at least half the screen')
   assert.deepEqual(L.view,{x:0,y:0,w,h:L.panels[0].y},'the view ends where the panel starts')
  }else{
   // The game fills the screen; the pods sit over its bottom corners, the same size, mirrored.
   assert.deepEqual(L.view,{x:0,y:0,w,h})
   const [pl,pr]=L.panels
   assert.ok(pl.x===0&&pr.x+pr.w===w&&pl.y+pl.h===h&&pr.y+pr.h===h,'pods in the bottom corners')
   assert.ok(pl.w===pr.w&&pl.h===pr.h,'pods the same size')
   assert.ok(pl.w+pr.w<=w*.62,'the game keeps the middle')
   assert.deepEqual(L.lift,{left:pl.h,right:pr.h},'the HUD is told how high the pods reach')
  }
  for(const c of L.controls){
   const b=ctlBox(c)
   assert.ok(b.x0>=-1&&b.x1<=w+1&&b.y0>=-1&&b.y1<=h+1,c.id+' on screen')
   // Always-on controls live on the putty; contextual ones (E, streaks) may sit in the tray over the view.
   if(!c.context)assert.ok(L.panels.some(p=>inRect(b,p)),c.id+' on a pod/panel')
   else if(kind==='wide')assert.ok(b.x0>=L.panels[0].w&&b.x1<=w-L.panels[1].w,c.id+' in the tray between the pods')
   if(c.shape==='button')assert.ok(c.d>=40,`${c.id} ${c.d.toFixed(0)} px: big enough for a thumb`)
   if(c.shape==='pill')assert.ok(c.d>=44&&barHeight(c.d)>=28,c.id+' pill big enough')
   if(c.shape==='key')assert.ok(c.w>=36&&c.h>=24,c.id+' key big enough')
   if(c.shape==='swap')assert.ok(c.w>=64&&c.h>=34,`swap ${c.w|0}x${c.h|0} big enough`)
  }
  // FIRE is the biggest button and sits on the right; movement on the left.
  const by=id=>L.controls.find(c=>c.id===id),F=by('fire')
  for(const id of ['jump','punch','nade','use'])assert.ok(F.d>by(id).d,'FIRE bigger than '+id)
  assert.ok(F.x>w/2,'FIRE on the right');assert.ok(by('dpad').x<w/2,'movement on the left');assert.ok(!ids.has('stick'),'the D-pad replaced the stick')
  const cs=L.controls
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++)assert.ok(!overlap(cs[i],cs[j]),`${cs[i].id} and ${cs[j].id} overlap`)
 })
}

test('landscape at 1280x720 is the mockup (pods6-169.html?cel&square), to the pixel', () => {
 const L=layout(1280,720),by=id=>L.controls.find(c=>c.id===id),near=(a,b,e=.6)=>Math.abs(a-b)<=e
 assert.equal(L.scale,1)
 // the shrink-wrapped cluster moved by the mockup's window.__shift (-3.55, -33.84) so its centre of mass is the square's centre
 const sx=-3.5517,sy=-33.8381,at=(x,y)=>[x+sx,y+sy]
 const want={fire:at(1128.5,628),jump:at(990.67,626.44),punch:at(1031.03,533.74),swap:at(1133.58,488.25),nade:at(1223.95,531.82),dpad:[169.41,(381.17+18+40+720)/2]}
 for(const [id,[x,y]] of Object.entries(want))assert.ok(near(by(id).x,x)&&near(by(id).y,y),`${id} at ${by(id).x.toFixed(1)},${by(id).y.toFixed(1)}`)
 const [pl,pr]=L.panels
 assert.ok(near(pr.x,941.17)&&near(pr.y,381.17)&&near(pl.w,338.83)&&near(pl.h,338.83),'square pods, side = the old width')
 // area-weighted centre of mass of the right cluster on the square's centre
 const W={fire:(.78*96)**2,jump:(.345*100)**2,punch:(.345*100)**2,nade:(.345*100)**2,swap:90*1.44*90*.96*.5/Math.PI},ids=Object.keys(W),tw=ids.reduce((a,k)=>a+W[k],0)
 const cx=ids.reduce((a,k)=>a+by(k).x*W[k],0)/tw,cy=ids.reduce((a,k)=>a+by(k).y*W[k],0)/tw
 assert.ok(near(cx,pr.x+pr.w/2,.01)&&near(cy,pr.y+pr.h/2,.01),`cluster centre ${cx.toFixed(2)},${cy.toFixed(2)}`)
 // the D-pad: 30% bigger than before, centred left-right in the square and in the room below the keys
 const dp=by('dpad'),dpb=ctlBox(dp),kb=ctlBox(by('pause'))
 assert.equal(dp.g,1.3);assert.ok(near(dp.x,pl.w/2)&&near(dp.y,(kb.y1+720)/2),'centred below the keys')
 assert.ok(dpb.y0>=kb.y1&&dpb.x0>=0&&dpb.x1<=pl.w,'inside the square, clear of the keys')
 // The ring: every small button's centre of mass on a circle about FIRE's crosshair, pi/4 apart, 12 o'clock to 9.
 const F=by('fire')
 for(const [id,deg] of Object.entries(RING.deg)){
  const c=by(id),[mx,my]=id==='swap'?[-0.0392*1.44*260.87,0.0203*.96*260.87]:COM[id] // swap: the gun image's centre of mass
  const cx=c.x+mx*c.s,cy=c.y+my*c.s
  assert.ok(near(Math.hypot(cx-F.x,cy-F.y),RING.r,1.2),`${id} on the ring (${Math.hypot(cx-F.x,cy-F.y).toFixed(1)})`)
  assert.ok(near(Math.atan2(F.y-cy,cx-F.x)*180/Math.PI,deg,.6),`${id} at ${deg} degrees`)
 }
 assert.deepEqual(L.ring&&[L.ring.x,L.ring.y,L.ring.r],[F.x,F.y,RING.r],'the guide arc is the ring')
 // Walkman keys: top-left of the left pod, 18 px in, ~20 px apart.
 const p=by('pause'),d=by('debug'),pb=ctlBox(p),db=ctlBox(d)
 assert.ok(near(pb.x0,POD.margin)&&near(pb.y0,pl.y+POD.margin),'PAUSE 18 px in from the pod corner')
 assert.ok(near(db.x0-pb.x1,KEY.gap)&&near(p.y,d.y),'DBG beside it, 20 px apart')
})

test('pods scale: the mockup size at 1280x720, never too small on a phone, capped on tablets', () => {
 assert.equal(podScale(1280,720),1)
 assert.equal(podScale(2560,1440),1.25)
 for(const [w,h] of [[844,390],[740,360],[915,412],[692,717]])assert.ok(podScale(w,h)*.345*200>=42,`${w}x${h} small buttons ${(podScale(w,h)*69).toFixed(0)} px`)
 assert.equal(POD.w,POD.h,'square pods')
 for(const [w,h] of [[844,390],[740,360]]){const k=podScale(w,h);assert.ok(POD.h*k<=h*.62+.5&&POD.w*k<=w*.3+.5,'pods leave the middle and top for the game')}
})

test('portrait at 390x844 is the mockup (pods5-tall-grid.html) with the D-pad for the stick: panel from y=500, 2x2 grid over FIRE', () => {
 const L=layout(390,844),by=id=>L.controls.find(c=>c.id===id),near=(a,b,e=.6)=>Math.abs(a-b)<=e
 assert.equal(L.panels[0].y,844-PANEL_H);assert.equal(L.panels[0].y,500)
 assert.ok(near(by('fire').x,285.68)&&near(by('fire').y,759.08))
 // the D-pad fills the knob's old space (centred near it, at least as wide), left of the grid and FIRE
 const dp=by('dpad'),b=ctlBox(dp);assert.ok(Math.hypot(dp.x-97.5,dp.y-674.16)<20&&b.x1-b.x0>=146&&b.x0>=0,'where the knob was')
 // grid: Nade, Swap on top; Jump, Mitt below; centres of mass on the cell centres
 const cell=(id,cx,cy)=>{const c=by(id),[mx,my]=COM[id];assert.ok(near(c.x+mx*c.s,cx,.3)&&near(c.y+my*c.s,cy,.3),id+' centre of mass on its cell')}
 cell('nade',241.8,556);cell('jump',241.8,642.85);cell('punch',329.55,642.85)
 assert.ok(by('swap').y<by('punch').y&&by('swap').x>by('nade').x)
 assert.ok(by('pause').y<by('dpad').y&&by('pause').x<by('debug').x)
})

test('D-pad: 8-way by angle from the centre, diagonals between triangles, a small dead zone', () => {
 const r2=Math.SQRT1_2,eq=(v,x,y,dir)=>{assert.ok(Math.abs(v.x-x)<1e-9&&Math.abs(v.y-y)<1e-9,`${JSON.stringify(v)} vs ${x},${y}`);assert.equal(v.dir,dir)}
 // screen y is down; the vector's y is forward
 eq(dpadVector(0,-40),0,1,'up');eq(dpadVector(0,40),0,-1,'down');eq(dpadVector(-40,0),-1,0,'left');eq(dpadVector(40,0),1,0,'right')
 eq(dpadVector(30,-30),r2,r2,'up right');eq(dpadVector(-30,-30),-r2,r2,'up left');eq(dpadVector(30,30),r2,-r2,'down right');eq(dpadVector(-30,30),-r2,-r2,'down left')
 // sector edges at 22.5 degrees either side of each direction
 const at=deg=>dpadVector(50*Math.cos(deg*Math.PI/180),-50*Math.sin(deg*Math.PI/180))
 assert.equal(at(22).dir,'right');assert.equal(at(23).dir,'up right');assert.equal(at(67).dir,'up right');assert.equal(at(68).dir,'up')
 assert.equal(at(-158).dir,'left');assert.equal(at(-157).dir,'down left')
 eq(dpadVector(3,-4),0,0,'');eq(dpadVector(0,0),0,0,'');eq(dpadVector(6,-8,12),0,0,'')
 for(let d=0;d<360;d+=7){const v=at(d);assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-9,'full speed in every sector')}
 // tank mode reads it like the stick: y walks, x turns
 assert.equal(tankDrive(dpadVector(0,-40),1).forward,1);assert.equal(tankDrive(dpadVector(40,0),1).strafe,0)
})

test('SWAP: a tap cycles the gun (main.js), the face morphs from the old gun to the new', () => {
 assert.match(main,/name==='swap'&&state==='play'&&me\.alive\)cycleSlot\(1\)/,'call swap cycles to the next gun')
 assert.match(main,/function cycleSlot\(dir\)\{\n const have=SLOTS\.filter/,'cycleSlot walks the slots the player has')
 assert.match(main,/touch\.setGun\(me\?\.alive\?weaponId\(me\):null\)/,'main tells touch which gun is in hand every frame')
 const S=Object.keys(SWAP.strips)
 assert.deepEqual(morphPlan('ratchet','popper',S),[{gun:'ratchet',from:0,to:1}])
 assert.deepEqual(morphPlan('popper','clapper',S),[{gun:'clapper',from:1,to:0}],'the way back plays the strip backwards')
 assert.deepEqual(morphPlan('buzzer','longspring',S),[{gun:'buzzer',from:0,to:.5},{gun:'longspring',from:.5,to:0}],'primary to primary via the doughball')
 for(const id of ['popper',...S])assert.equal(swapFaceFor(id,S),id)
 for(const id of [null,undefined,'glove','firecracker','talc'])assert.equal(swapFaceFor(id,S),null,`${id} keeps the face`)
 assert.deepEqual(morphPlan('popper','popper',S),[]);assert.deepEqual(morphPlan(null,'popper',S),[]);assert.deepEqual(morphPlan('glove','popper',S),[])
})

test('SWAP frames: a strip for every primary, PNG strips of n frames, small', () => {
 const prim=Object.keys(WEAPONS).filter(id=>WEAPONS[id].slot==='primary')
 assert.deepEqual(Object.keys(SWAP.strips).sort(),prim.sort())
 assert.ok(SWAP.n>=12&&SWAP.unit>0&&SWAP.cx>0&&SWAP.cx<SWAP.w&&SWAP.cy>0&&SWAP.cy<SWAP.h)
 let total=0
 for(const u of Object.values(SWAP.strips)){
  const b=Buffer.from(u.split(',')[1],'base64');total+=b.length
  assert.equal(b.toString('latin1',1,4),'PNG')
  assert.equal(b.readUInt32BE(16),SWAP.w*SWAP.n);assert.equal(b.readUInt32BE(20),SWAP.h)
 }
 assert.ok(total<200e3,`${total} bytes`)
 assert.match(touchSrc,/MORPH_MS=400/,'the morph takes 0.4 s')
})

test('keys and faces: Walkman PAUSE/DBG, no swap glyph anywhere, cel ink on every face', () => {
 for(const [w,h] of [[1280,720],[390,844]]){const L=layout(w,h);for(const id of ['pause','debug'])assert.equal(L.controls.find(c=>c.id===id).shape,'key')}
 assert.equal(ACTIONS.pause.label,'❚❚');assert.equal(ACTIONS.debug.label,'DBG')
 for(const f of ['touch.js','touch-map.js','main.js','hud.js'])assert.ok(!readFileSync(new URL('./'+f,import.meta.url),'utf8').includes('⇄'),f+' has no ⇄')
 assert.match(touchSrc,/filter="url\(#ko-toner\)"/,'laser-toner legends');assert.match(touchSrc,/if\(shape!=='key'\)\{ \/\/ matte keys get no specular/)
})

for(const [w,h] of [[390,844],[844,390],[360,740],[740,360],[790,818],[692,717],[820,1180],[1180,820]]){
 test(`loadout buttons on the pad ${w}x${h}: on the panels, apart, thumb-sized`, () => {
  const L=layout(w,h),R=pickSlots(L,4)
  assert.equal(R.length,4)
  const inPanel=r=>L.panels.some(p=>r.x>=p.x-.5&&r.y>=p.y-.5&&r.x+r.w<=p.x+p.w+.5&&r.y+r.h<=p.y+p.h+.5)
  for(const r of R){assert.ok(inPanel(r),'on a panel');assert.ok(r.w>=70&&r.h>=60,`${r.w|0}x${r.h|0} big enough`)}
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=R[i],b=R[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`${i} and ${j} overlap`)}
  if(L.kind==='tall')assert.ok(R[0].y===R[1].y&&R[2].y===R[3].y&&R[0].x===R[2].x,'2x2')
  else assert.ok(R[0].x<w/2&&R[1].x<w/2&&R[2].x>w/2&&R[3].x>w/2,'two per pod')
 })
}

test('touch.js loads in node and stays off without a touch screen (no timers, no window)', async () => {
 const {createTouch}=await import('./touch.js')
 const calls=[]
 const t=createTouch(null,{relayout:()=>calls.push('relayout')})
 assert.equal(t.active,false);assert.equal(t.move,null);assert.equal(t.crouch,false)
 assert.deepEqual(t.view(800,400),{x:0,y:0,w:800,h:400})
 t.setMode('play');t.setContext({use:true,streaks:new Set([3])});t.setGun('ratchet');t.resize()
 assert.equal(t.lift,null);assert.equal(t.gun,null)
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
 assert.ok(/autofire:true/.test(touchSrc)&&/'autofire','Auto-fire/.test(touchSrc))
})

test('main.js docks the minimap and feed only when touch grips have screens (never, with pods), and lifts the HUD over the pods', () => {
 assert.match(main,/lift:touch\.lift/)
 assert.match(main,/docked:!!touch\.screens/)
 assert.match(main,/gripScreens\(lastHud\)/)
})
