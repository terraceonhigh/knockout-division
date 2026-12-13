// Conveyor belts and car lifts on a small fixture map (the shipped maps don't use them yet).
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,STEP} from './level.js'
import {step,separate,WALK} from './physics.js'
import {createAI,liftStep,beltSteer} from './bots.js'
import {throwNade,stepNade} from './weapons.js'
import {renderCue,renderLoop} from './audio.js'
import {cues,hums} from './cues.js'
const UP=3.3,V=6,DT=.05
const A=(id,label,x0,z0,x1,z1,o={})=>({id,label,x0,z0,x1,z1,y:0,thick:.35,...o})
const L=(a,b,kind,x0,z0,x1,z1,o={})=>({a,b,kind,x0,z0,x1,z1,...o})
// West and East halls joined by a belt lane running east (north) and a plain hall (south). South of the hall a yard
// with a car lift up to a deck; the deck drops back into the yard.
export const fixture=()=>({name:'Movers',theme:'toybox',wall:3.6,
 areas:[
  A('west','West',-24,-6,-12,6),
  A('east','East',12,-6,24,6),
  A('belt','Belt Lane',-12,2,12,6,{belt:{dir:'x+',speed:3.5}}),
  A('hall','Hall',-12,-6,12,-2),
  A('yard','Yard',-6,-18,6,-6),
  A('deck','Deck',-6,-28,6,-18,{y:UP,rail:true}),
 ],
 links:[
  L('west','belt','open',-12,2.5,-12,5.5),L('belt','east','open',12,2.5,12,5.5),
  L('west','hall','open',-12,-5.5,-12,-2.5),L('hall','east','open',12,-5.5,12,-2.5),
  L('hall','yard','open',-2,-6,2,-6),
  L('yard','deck','lift',-1.5,-18,1.5,-15,{label:'Car Lift',wait:2.5}),
  L('deck','yard','drop',3,-18,5.5,-18),
 ],
 props:[]})
const level=()=>compile(fixture())
const robot=(x,y,z,o={})=>({x,y,z,vx:0,vy:0,vz:0,yaw:0,pitch:0,onGround:true,height:1.8,input:{move:{x:0,z:0}},...o})
const solid=(lv,p,r=.35)=>lv.boxes.find(o=>o.kind!=='floor'&&(o.y1>p.y+(o.kind==='prop'||o.ledge?STEP:.02)+1e-6)&&o.y0<p.y+1.8-1e-6&&
 Math.hypot(p.x-Math.max(o.x0,Math.min(o.x1,p.x)),p.z-Math.max(o.z0,Math.min(o.z1,p.z)))<r-1e-3)
function run(lv,p,secs,dt,each){
 let t=lv.t??0
 for(let i=0,n=Math.round(secs/dt);i<n;i++){t+=dt;lv.setTime(t);each?.(p,t);step(p,dt,lv)}
 lv.t=t
}

test('belts and lifts compile; bad data is refused',()=>{
 const lv=level(),[b]=lv.belts,[t]=lv.lifts
 assert.equal(lv.belts.length,1);assert.deepEqual([b.vx,b.vz],[3.5,0])
 assert.equal(lv.lifts.length,1);assert.equal(t.axis,'z');assert.equal(t.sign,-1)
 assert.equal(t.y0,0);assert.equal(t.y1,UP);assert.equal(lv.callout(0,0,-16),'Car Lift')
 assert.equal(lv.beltAt(0,0,4),b);assert.equal(lv.beltAt(0,0,0),null);assert.equal(lv.beltAt(0,1,4),null)
 const bad=(f,re)=>{const g=fixture();f(g);assert.throws(()=>compile(g),re)}
 bad(g=>g.areas[2].belt.dir='up',/dir/)
 bad(g=>g.areas[2].belt.speed=WALK,/speed/)
 bad(g=>g.areas[2].belt.x1=20,/inside/)
 bad(g=>Object.assign(g.links[5],{x0:-1.5,z0:-17,x1:1.5,z1:-14}),/touch/)
 bad(g=>Object.assign(g.links[5],{z0:-18,z1:-17}),/1.6/)
 bad(g=>g.props.push({kind:'block',x:0,z:-16,w:1,d:1,h:1}),/shaft/)
 bad(g=>g.areas[4].roof=4,/roof/)
 bad(g=>{g.areas[5].z0=-19;g.links.pop()},/upper floor/)
 bad(g=>Object.assign(g.links[5],{z1:-6.5}),/lower floor/)
})

test('belt carries a robot standing on it 3.5 m/s, at 60 and 30 fps',()=>{
 for(const dt of [1/60,1/30]){
  const lv=level(),p=robot(-8,0,4)
  run(lv,p,1,dt)
  assert.ok(Math.abs(p.x-(-8+3.5))<.03,`dt ${dt}: x=${p.x}`)
  assert.ok(Math.abs(p.z-4)<1e-9&&p.y===0)
  assert.ok(Math.hypot(p.vx,p.vz)<1e-6,'own velocity stays relative to the belt')
 }
})

test('walking with the belt is fast, against it slow; stepping off keeps world speed',()=>{
 const speed=(x0,dir,dt=1/60)=>{
  const lv=level(),p=robot(x0,0,4,{input:{move:{x:dir,z:0}}})
  run(lv,p,1,dt);const a=p.x;run(lv,p,1,dt)
  return Math.abs(p.x-a)
 }
 const w=speed(-11,1),a=speed(11,-1)
 assert.ok(Math.abs(w-(WALK+3.5))<.15,`with ${w}`)
 assert.ok(Math.abs(a-(WALK-3.5))<.15,`against ${a}`)
 assert.ok(Math.abs(speed(-11,1,1/30)-w)<.15)
 // Riding off the east end onto the plain floor: no sudden stop.
 // already walking (vx relative to the belt), so the frames measured are the step off, not the spin-up from rest
 const lv=level(),p=robot(9,0,4,{vx:WALK,yaw:Math.PI/2,input:{move:{x:1,z:0}}})
 const xs=[]
 run(lv,p,1,1/60,q=>xs.push(q.x))
 const vs=xs.slice(1).map((x,i)=>(x-xs[i])*60),worst=Math.max(...vs.slice(1).map((v,i)=>Math.abs(v-vs[i])))
 assert.ok(p.x>13,'reached the east hall')
 assert.ok(worst<1,`speed change per frame ${worst}`)
})

test('jumping on a belt keeps its push in the air; landing gives it back',()=>{
 const lv=level(),p=robot(-8,0,4)
 run(lv,p,.3,1/60)
 const x=p.x
 p.input={move:{x:0,z:0},jump:true}
 let air=0
 run(lv,p,.9,1/60,q=>{if(!q.onGround)air+=1/60;else if(air)q.input.jump=false})
 assert.ok(air>.5,'jumped')
 assert.ok(Math.abs(p.x-x-3.5*.9)<.15,`moved ${p.x-x} over .9 s`)
})

test('lift timing: wait, rise, wait, sink; clunk at each stop',()=>{
 const lv=level(),[t]=lv.lifts,ev=[]
 assert.equal(t.wait,2.5);assert.ok(Math.abs(t.travel-UP/1.4)<1e-9)
 assert.equal(lv.liftPhase(t).y,0,'unclocked lift sits at the bottom')
 for(let i=1;i<=Math.round(2*t.cycle*60);i++)for(const e of lv.setTime(i/60))ev.push([e.end,i/60])
 const top=t.wait+t.travel
 assert.deepEqual(ev.map(e=>e[0]),['top','bottom','top','bottom'])
 assert.ok(Math.abs(ev[0][1]-top)<1/60+1e-9,`arrives at the top at ${ev[0][1]}`)
 assert.ok(Math.abs(ev[1][1]-t.cycle)<1/60+1e-9)
 lv.setTime(top+.1);assert.equal(t.y,UP);assert.equal(t.box.y1,UP)
 lv.setTime(t.wait+t.travel/2);assert.ok(Math.abs(t.y-UP/2)<1e-9)
})

test('riders go up and down with the platform, no camera buzz, and walk off at the top',()=>{
 const lv=level(),[t]=lv.lifts,p=robot(0,0,-16.5)
 let kick=0,off=0
 run(lv,p,t.cycle+t.wait+t.travel+.5,1/60,q=>{kick=Math.max(kick,Math.abs(q.landKick||0));off=Math.max(off,Math.abs(q.y-t.y))})
 assert.ok(off<.05,`rider left the platform by ${off}`)
 assert.ok(kick<.01,`camera kick ${kick}`)
 assert.equal(p.y,UP)
 p.input={move:{x:0,z:-1}}
 run(lv,p,1.2,1/60)
 assert.equal(p.y,UP);assert.equal(lv.areaAt(p.x,p.y,p.z).id,'deck')
})

test('the lift column is solid from the floor up, and the top gate is shut unless it waits there',()=>{
 const lv=level(),[t]=lv.lifts,top=t.wait+t.travel+.5
 lv.t=top-1/60
 // Under a raised lift there is only column: walking into it from the yard stops at its face.
 const p=robot(0,0,-12,{input:{move:{x:0,z:-1}}})
 run(lv,p,1.5,1/60,q=>assert.ok(!solid(lv,q),`inside ${JSON.stringify(solid(lv,q))}`))
 assert.ok(Math.abs(p.z-(-15+.35))<.02&&p.y===0,`stopped at ${p.z}`)
 // The deck edge over an empty shaft is gated (gate parked below the world when open).
 const q=robot(0,UP,-21,{input:{move:{x:0,z:1}}})
 lv.t=t.cycle-.01
 run(lv,q,1.5,1/60)
 assert.ok(q.z<-18&&q.y===UP,`gate holds: ${q.z},${q.y}`)
 assert.ok(lv.ray({x:0,y:UP+1,z:-20},{x:0,y:UP+1,z:-16})===1,'shots pass the gate')
 assert.ok(lv.ray({x:0,y:UP+1,z:-20},{x:0,y:UP+1,z:-16},true)<1,'nades bounce off it')
 lv.setTime(top);assert.ok(t.gate.y1<-1e3)
})

test('resting nades and a dropped bomb ride belts and lifts',()=>{
 const lv=level(),[t]=lv.lifts,bomb={x:-8,y:0,z:4}
 for(let i=0;i<60;i++)lv.carry(bomb,1/60)
 assert.ok(Math.abs(bomb.x+4.5)<.02&&bomb.y===0)
 // Carried into the east hall's end wall? It stops at the wall, never inside it.
 for(let i=0;i<600;i++)lv.carry(bomb,1/60)
 assert.ok(bomb.x<24&&bomb.x>12)
 const nade={x:0,y:.02,z:-16.5},top=t.wait+t.travel
 for(let i=1;i<=Math.round(top*60)+3;i++){lv.setTime(i/60);assert.equal(lv.carry(nade,1/60,.02),false)}
 assert.ok(Math.abs(nade.y-UP-.02)<1e-9)
})

test('routing: the belt lane is a one-way fast route; lifts route up only once clocked',()=>{
 const lv=level(),w={x:-18,y:0,z:0},e={x:18,y:0,z:0}
 assert.ok(lv.route(w,e).z>2,'west to east rides the belt')
 assert.ok(lv.route(e,w).z<-2,'east to west takes the hall')
 assert.ok(Number.isFinite(lv.pathLength(w,e))&&Number.isFinite(lv.pathLength(e,w)))
 const yard={x:0,y:0,z:-9},deck={x:0,y:UP,z:-24}
 assert.ok(!lv.route(yard,deck).lift&&!lv.route({x:0,y:0,z:-13},deck).lift,'no clock: no lift up')
 assert.ok(Number.isFinite(lv.pathLength(deck,yard)),'the top opening works as a drop')
 lv.setTime(0)
 const len=lv.pathLength(yard,deck)
 assert.ok(len>UP+9&&len<30,`via the lift: ${len}`)
 const w0=lv.route(yard,deck)
 assert.ok(w0.lift?.board&&w0.lift.end==='bottom','board waypoint is tagged')
})

// Bot path following: the same liftStep/beltSteer the bot brain uses, with real physics.
function follow(lv,p,goal,secs,dt=1/60){
 let t=lv.t??0,still=0,max=0,track=[]
 for(let i=0;i<secs/dt;i++){
  t+=dt;lv.setTime(t)
  if(Math.hypot(p.x-goal.x,p.z-goal.z)<1&&Math.abs(p.y-goal.y)<.6)return {t:t-(lv.t??0),track,max}
  const w=liftStep(lv,p,lv.route(p,goal),t)
  p.input={move:w?(d=>({x:(w.x-p.x)/d,z:(w.z-p.z)/d}))(Math.hypot(w.x-p.x,w.z-p.z)||1):{x:0,z:0},yaw:Math.atan2(w?w.x-p.x:0,w?p.z-w.z:1)}
  beltSteer(lv,p)
  const x=p.x,z=p.z
  step(p,dt,lv)
  const want=Math.hypot(p.input.move.x,p.input.move.z)>.3
  still=want&&Math.hypot(p.x-x,p.z-z)<.002?still+dt:0;max=Math.max(max,still)
  assert.ok(!solid(lv,p),`inside a solid at ${p.x},${p.y},${p.z}`)
  assert.ok(p.y>=-1e-9&&Number.isFinite(lv.groundAt(p.x,p.z,p.y)),'fell through')
  if(i%6===0)track.push({x:p.x,y:p.y,z:p.z})
 }
 return {t:Infinity,track,max}
}
test('bots ride the belt one way, take the hall back, and use the lift',()=>{
 const lv=level()
 const there=follow(lv,robot(-18,0,0),{x:18,y:0,z:0},20)
 const back=follow(lv,robot(18,0,0),{x:-18,y:0,z:0},20)
 assert.ok(there.track.some(q=>q.z>2.5)&&back.track.every(q=>q.z<2),'belt one way, hall back')
 assert.ok(there.t<back.t*.85,`belt is faster: ${there.t} vs ${back.t}`)
 assert.ok(there.max<.5&&back.max<.5,'never stuck')
 const [t]=lv.lifts
 for(const start of [0,1.3,3.1,5.7,7.9]){
  lv.t=start
  const up=follow(lv,robot(0,0,-8),{x:0,y:UP,z:-24},2*t.cycle+10)
  assert.ok(up.t<t.cycle+t.travel+8,`up from t=${start}: ${up.t}`)
  assert.ok(up.max<.5,'wanting to move but stuck')
 }
})

test('a squad of bots on the fixture never gets stuck, falls through or ends up inside a solid',()=>{
 const lv=level(),ai=createAI({level:lv,mode:'dm',skill:'contender',rng:(s=>()=>(s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)(3)})
 const bots=[...Array(6)].map((_,i)=>({...robot(...[[-18,0,0],[18,0,0],[0,0,-9],[0,UP,-24],[-6,0,4],[6,0,-4]][i]),id:i,team:100+i,bot:true,alive:true,hp:100,
  weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},slot:'pistol'}))
 const world={level:lv,mode:'dm',players:bots,now:0,round:0,roundTime:0,buyTime:0,heard:[],smokes:[],bomb:{},attack:0,say(){},buy(){return false},throwNade(){return null}}
 let stuck=0,rode=0
 for(let i=0;i<120*60;i++){
  world.now+=1/60;lv.setTime(world.now)
  for(const p of bots){ai.think(p,world,1/60);p.input.fire=p.input.punch=false}
  for(const p of bots){
   step(p,1/60,lv)
   if(lv.lifts[0].y>.5&&lv.liftUnder(p.x,p.z,p.y)!=null)rode++
   assert.ok(!solid(lv,p)&&p.y>-1e-9,`bot ${p.id} at ${p.x},${p.y},${p.z}`)
   const want=Math.hypot(p.input.move.x,p.input.move.z)>.3
   if(!want||!p.anchor||Math.hypot(p.x-p.anchor.x,p.z-p.anchor.z)>.5){p.anchor={x:p.x,z:p.z,t:world.now};continue}
   if(world.now-p.anchor.t>3){stuck++;p.anchor=null}
  }
  separate(bots,lv)
 }
 assert.equal(stuck,0)
 assert.ok(rode>0,'somebody rode the lift')
})

// level.test.js's walker (route + move + simple gravity, no physics), verbatim, plus an optional clock.
function walk(L,from,to,budget,speed=V,clock){
 const p={x:from.x,y:from.y,z:from.z,vy:0,height:1.8,onGround:true}
 assert.ok(Number.isFinite(budget),'unroutable')
 for(let t=0;t<budget;t+=DT){
  clock&&L.setTime(clock+t)
  if(Math.hypot(p.x-to.x,p.z-to.z)<1.2&&Math.abs(p.y-to.y)<.6)return t
  const w=L.route(p,to),dx=w.x-p.x,dz=w.z-p.z,d=Math.hypot(dx,dz)||1,s=Math.min(d,speed*DT)
  L.move(p,dx/d*s,dz/d*s)
  fall(L,p)
 }
 return Infinity
}
function fall(L,p){
 const g=L.groundAt(p.x,p.z,p.y)
 if(p.y>g+1e-6){p.onGround=false;p.vy-=19*DT;p.y=Math.max(g,p.y+p.vy*DT)}
 const c=L.ceilAt(p.x,p.z,p.y)
 if(p.y+1.8>c){p.y=c-1.8;p.vy=Math.min(p.vy,0)}
 if(p.y<=g+1e-6){p.y=g;p.vy=0;p.onGround=true}
}
test('level.test.js walkers: without a clock the lift is a drop; with one they ride it up',()=>{
 const lv=level(),pts={west:{x:-18,y:0,z:0},east:{x:18,y:0,z:0},yard:{x:0,y:0,z:-9},deck:{x:0,y:UP,z:-24},shaft:{x:0,y:UP,z:-19}}
 for(const [a,b] of [['west','east'],['east','west'],['deck','yard'],['deck','east'],['yard','west']]){
  const budget=lv.pathLength(pts[a],pts[b])/V*1.4+3
  assert.ok(walk(lv,pts[a],pts[b],budget)<budget,`${a} -> ${b}`)
 }
 // Unclocked, the down leg through the shaft (gate open, platform parked) still lands in the yard.
 const g=fixture();g.links.pop();const lv2=compile(g)
 assert.ok(walk(lv2,pts.shaft,pts.yard,20)<20,'down the shaft')
 lv.setTime(0)
 for(const start of [.5,4,7.5]){
  const [t]=lv.lifts,budget=lv.pathLength(pts.yard,pts.deck)/V+t.cycle+6
  assert.ok(walk(lv,pts.yard,pts.deck,budget,V,start)<budget,`yard -> deck from t=${start}`)
 }
})

test('a nade thrown onto the belt settles and rides it; one on the lift goes up with it',()=>{
 const lv=level()
 const n=throwNade(robot(-10,0,4,{yaw:Math.PI/2,pitch:-.6}),'talc',lv)
 n.fuse=99
 const at=[]
 for(let i=0;i<180;i++){stepNade(n,1/60,lv);at.push(n.x)}
 assert.ok(n.rest,'came to rest')
 assert.ok(Math.abs(at[179]-at[119]-3.5)<.1,`carried ${at[179]-at[119]} m in 1 s`)
 const [t]=lv.lifts,m={kind:'talc',x:0,y:.4,z:-16.5,vx:0,vy:0,vz:0,t:0,fuse:99,radius:5,done:false,rest:false}
 for(let i=1;i<=Math.round((t.wait+t.travel+.5)*60);i++){lv.setTime(i/60);stepNade(m,1/60,lv)}
 assert.ok(Math.abs(m.y-UP)<.08&&m.rest,`nade at ${m.y}`)
 for(let i=0;i<Math.round((t.wait+t.travel+1)*60);i++){lv.setTime(lv.lifts[0].phase+t.wait+t.travel+.5+i/60);stepNade(m,1/60,lv)}
 assert.ok(m.y<.1,`rode back down: ${m.y}`)
})

test('lift clunk and belt hum render; the hum loops without a seam',()=>{
 assert.ok(cues.clunk&&hums.belt)
 const c=renderCue('clunk');assert.ok(c.some(v=>Math.abs(v)>.05)&&c.every(v=>Math.abs(v)<1))
 const x=renderLoop('belt',22050)
 assert.equal(x.length,Math.round(22050*hums.belt.len))
 let step=0
 for(let i=1;i<x.length;i++)step=Math.max(step,Math.abs(x[i]-x[i-1]))
 assert.ok(Math.abs(x[0]-x.at(-1))<=step&&x.some(v=>Math.abs(v)>.01))
})

test('fuzzed running and jumping over belts and a moving lift never sticks in solids or falls out',()=>{
 const lv=level();let s=5
 const rng=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 const ps=[...Array(24)].map((_,i)=>i<8?robot(-1+rng()*2,0,-17.5+rng()*2):i<16?robot(-10+rng()*20,0,3+rng()*2):(q=>robot(q.x,q.y,q.z))(lv.randomPoint(rng)))
 for(let i=0;i<60*20;i++){
  lv.setTime(i/60)
  for(const p of ps){
   if(rng()<.03)p.input={move:{x:rng()*2-1,z:rng()*2-1},jump:rng()<.2,crouch:rng()<.1}
   step(p,1/60,lv)
   assert.ok(!solid(lv,p),`stuck in ${(o=>o&&JSON.stringify({kind:o.kind,x0:o.x0,x1:o.x1,y0:o.y0,y1:o.y1,z0:o.z0,z1:o.z1}))(solid(lv,p))} at ${p.x},${p.y},${p.z}`)
   assert.ok(Number.isFinite(lv.groundAt(p.x,p.z,p.y))&&lv.areaAt(p.x,p.y,p.z),`off the map at ${p.x},${p.y},${p.z}`)
  }
  separate(ps,lv)
 }
})
