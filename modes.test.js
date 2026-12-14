// Objective modes: the rules in modes.js, and headless 5v5 bot matches per mode on every map.
// MODES_DEBUG=1 node --test modes.test.js prints each match.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from './level.js'
import {maps as hand} from './maps.js'
import {generate} from './mapgen.js'
import {step,separate,WALK} from './physics.js'
import {WEAPONS,gunNades,tickWeapon,fire,punch,absorb,throwNade,stepNade,blastDamage,flashAmount} from './weapons.js'
import {createAI} from './bots.js'
import {spawnFlip,createMode,fortSpots,hillRoute,routeClear,base,MODES,FORT_R,HILL_R,CAP,RETURN,MARCH,GRAB,TOUCH,HOME_R,carrySlow,objSpawns} from './modes.js'
import {path} from './toys.js'

const DEBUG=process.env.MODES_DEBUG
// The hand-made maps plus two generated ones (the menu's Random map, mapgen.js): every per-map check covers both.
const GEN=['gen7','gen19'],maps=[...hand,...GEN.map(id=>({id,name:id,graph:generate(id.slice(3))}))]
const rand=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const levels=new Map()
const lvl=id=>{if(!levels.has(id))levels.set(id,compile(maps.find(m=>m.id===id).graph));return levels.get(id)}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const bot=(id,team,at={x:0,y:0,z:0})=>({id,team,alive:true,...at,teddy:null})

// ---------------- rules ----------------
test('forts: three per map, on the ground floor, B in mid, A and C about as far from their own bases',()=>{
 for(const m of maps){
  const L=lvl(m.id),f=fortSpots(L),y0=Math.min(...L.areas.map(a=>a.y))
  assert.deepEqual(f.map(o=>o.name),['A','B','C'])
  for(const o of f){
   assert.ok(Math.abs(o.y-y0)<.05,`${m.id} ${o.name} on the ground floor`)
   const a=L.areaAt(o.x,o.y+.5,o.z);assert.ok(a&&!/spawn/.test(a.tag||'')&&a.tdm==null,`${m.id} ${o.name} outside spawn rooms`)
  }
  assert.equal(L.areaAt(f[1].x,f[1].y+.5,f[1].z).tag,'mid',m.id)
  const dA=L.pathLength(base(L,0),f[0]),dC=L.pathLength(base(L,1),f[2])
  assert.ok(Math.abs(dA-dC)<8,`${m.id}: A ${dA.toFixed(0)} m from blue, C ${dC.toFixed(0)} m from red`)
  assert.ok(L.pathLength(base(L,0),f[0])<L.pathLength(base(L,1),f[0])-15&&L.pathLength(base(L,1),f[2])<L.pathLength(base(L,0),f[2])-15,m.id)
 }
})

test('fort capture: solo 4 s from neutral, faster with teammates, contested freezes, enemy forts neutralise first',()=>{
 const o=createMode('flags',lvl('toybox')),A=o.forts[0],sc=[0,0],dt=1/30
 const blue=bot(0,0,A),blue2=bot(1,0,A),red=bot(5,1,A),far=bot(6,1,{x:999,y:0,z:999})
 const run=(ps,s)=>{for(let i=0;i<Math.round(s/dt);i++)o.tick(dt,ps,sc)}
 run([blue,far],CAP-.2);assert.equal(A.owner,null)
 run([blue,far],.3);assert.equal(A.owner,0,'one robot takes a neutral fort in ~4 s')
 // Contested: nothing moves.
 const p0=A.p;red.x=A.x;run([blue,red],3);assert.equal(A.p,p0);assert.ok(A.contested);assert.equal(A.owner,0)
 // Red alone: neutralise (4 s), then capture (4 s more).
 run([red],CAP+.1);assert.equal(A.owner,null);run([red],CAP+.1);assert.equal(A.owner,1)
 // Two blues take it back faster than one: 8 s solo -> 8/1.5 s.
 run([blue,blue2],2*CAP/1.5+.1);assert.equal(A.owner,0)
 assert.equal(A.count[0],2)
 // Height matters: standing on a deck above the zone doesn't count.
 const up={...bot(7,1,A),y:A.y+3.3};run([up],CAP);assert.equal(A.owner,0)
})

test('fort points: each held fort scores one point every 2 s; first to the goal wins',()=>{
 const o=createMode('flags',lvl('yard')),sc=[0,0]
 o.forts[0].owner=0;o.forts[0].p=-1;o.forts[1].owner=0;o.forts[1].p=-1;o.forts[2].owner=1;o.forts[2].p=1
 for(let i=0;i<10*30;i++)o.tick(1/30,[],sc)
 assert.equal(sc[0],10);assert.equal(sc[1],5)
 assert.equal(MODES.flags.goal,100)
})

// The band's tour: out of mid and back, again and again, into both teams' halves and the side lanes, on the ground
// floor, clear of walls and props, and never so near an objective spawn point that a respawn lands in the ring.
test('band hill: the zone rides the drum major on a tour of the map; alone scores, contested freezes',()=>{
 for(const m of maps){
  const L=lvl(m.id),r=hillRoute(L,m.id),b=[0,1].map(t=>base(L,t)),spawns=[0,1].flatMap(t=>L.spawnPoints(t))
  assert.ok(routeClear(L,r,.75),`${m.id} band route clear of walls and props`)
  const P=path(r),at={},rooms=new Set(),near=[0,0],mid=L.areas.find(a=>a.tag==='mid')
  let crossings=0,was=null
  for(let s=0;s<P.total;s+=1){
   P.at(s,at);const a=L.areaAt(at.x,.5,at.z),q={x:at.x,y:0,z:at.z}
   assert.ok(a&&a.y===0&&!/spawn/.test(a.tag||''),`${m.id} band at ${at.x.toFixed(1)},${at.z.toFixed(1)}`)
   rooms.add(a.id)
   for(const p of spawns)assert.ok(Math.hypot(p.x-at.x,p.z-at.z)>HILL_R+2,`${m.id} band by a spawn point at ${at.x.toFixed(1)},${at.z.toFixed(1)}`)
   // Brawl-style hill spawns skip any point near the band's current spot (checked below), so only team rooms are fixed.
   const d0=L.pathLength(b[0],q),d1=L.pathLength(b[1],q);if(d0<d1-10)near[0]++;if(d1<d0-10)near[1]++
   if(was!==null&&(a===mid)!==was&&a===mid)crossings++;was=a===mid
  }
  assert.ok(rooms.size>=5,`${m.id} band tours ${[...rooms]}`)
  assert.ok(near[0]>=25&&near[1]>=25,`${m.id} band tours both halves (${near})`)
  assert.ok(crossings>=3,`${m.id} band comes back through mid ${crossings} times`)
  assert.ok(P.total/MARCH>120&&P.total/MARCH<240,`${m.id} lap ${(P.total/MARCH).toFixed(0)} s`)
 }
 const o=createMode('hill',lvl('park'),{mapId:'park'}),H=o.hill,sc=[0,0],P=path(o.route),at={}
 const s0=H.s
 for(let i=0;i<300;i++){o.tick(1/30,[],sc);P.at(H.s,at);assert.ok(Math.hypot(at.x-H.x,at.z-H.z)<1e-9)}
 assert.ok(Math.abs(H.s-s0-10*MARCH)<1e-6,'marches at the band speed')
 const a=bot(0,0,{x:H.x+HILL_R-.5,y:H.y,z:H.z}),b=bot(5,1,{x:H.x-HILL_R+.5,y:H.y,z:H.z})
 const hold=(ps,s)=>{for(let i=0;i<s*30;i++){o.tick(1/30,ps,sc);for(const p of ps){p.x=H.x+(p.team?-1:1);p.z=H.z}}}
 hold([a],5*3+.02);assert.equal(sc[0],5,'a point every 3 s');assert.equal(H.owner,0)
 hold([a,b],4);assert.equal(sc[0],5);assert.equal(sc[1],0);assert.ok(H.contested);assert.equal(H.owner,null)
 hold([b],3*3+.02);assert.equal(sc[1],3)
 // Out of the zone: nothing.
 const c=bot(1,0,{x:H.x+HILL_R+1,y:H.y,z:H.z});const n=sc[0];for(let i=0;i<60;i++){c.x=H.x+HILL_R+1;c.z=H.z;o.tick(1/30,[c],sc)}
 assert.equal(sc[0],n)
})

test('teddy: grab, carry, K.O. drops it, a teammate returns it, auto-return after 20 s, score only with your own teddy home',()=>{
 const L=lvl('bunk'),o=createMode('teddy',L),[T0,T1]=o.teddies,sc=[0,0],dt=1/30
 assert.ok(T0.home.z>20&&T1.home.z<-30,'each teddy in its own spawn room')
 const red=bot(5,1,T0.home),blue=bot(0,0,{x:0,y:0,z:0})
 o.tick(dt,[red,blue],sc);assert.equal(T0.state,'carried');assert.equal(red.teddy,0)
 // Touching your own teddy at home does nothing.
 const blueAtHome=bot(1,0,T0.home);o.tick(dt,[red,blueAtHome],sc);assert.equal(T1.state,'home')
 // Carry to the middle, K.O.: it drops on the floor there.
 Object.assign(red,{x:0,y:0,z:0});o.tick(dt,[red],sc);assert.equal(T0.x,0)
 red.alive=false;o.tick(dt,[red],sc);assert.equal(T0.state,'dropped');assert.equal(red.teddy,null);assert.equal(T0.y,0)
 // Red can pick it up again; blue touching it sends it home.
 Object.assign(blue,{x:.5,z:0});o.tick(dt,[blue],sc);assert.equal(T0.state,'home');assert.equal(T0.z,T0.home.z)
 // Dropped and left alone: home after 20 s.
 red.alive=true;Object.assign(red,T0.home);o.tick(dt,[red],sc);Object.assign(red,{x:-20,y:0,z:-2});o.tick(dt,[red],sc);o.drop(red)
 assert.equal(T0.state,'dropped')
 for(let i=0;i<Math.round((RETURN-.5)/dt);i++)o.tick(dt,[],sc)
 assert.equal(T0.state,'dropped');for(let i=0;i<30;i++)o.tick(dt,[],sc);assert.equal(T0.state,'home')
 // Score: red brings blue's teddy to red's stand while red's teddy is home.
 Object.assign(red,T0.home);o.tick(dt,[red],sc);assert.equal(red.teddy,0)
 // Blue has red's teddy meanwhile: no score at red's stand until it is back.
 const thief=bot(2,0,T1.home);o.tick(dt,[red,thief],sc);assert.equal(T1.state,'carried')
 Object.assign(red,T1.home);Object.assign(thief,{x:0,y:0,z:0});o.tick(dt,[red,thief],sc);assert.equal(sc[1],0);assert.equal(T0.state,'carried')
 thief.alive=false;o.tick(dt,[red,thief],sc)
 const runner=bot(6,1,{x:T1.x+.3,y:T1.y,z:T1.z});o.tick(dt,[red,runner],sc);assert.equal(T1.state,'home')
 o.tick(dt,[red],sc);assert.equal(sc[1],1);assert.equal(T0.state,'home');assert.equal(red.teddy,null)
 assert.equal(MODES.teddy.goal,3)
})

test('teddy: grabbing shields the thief; a robbed team respawns in its side rooms until its teddy is home',()=>{
 for(const id of ['bunk','toybox','park']){
  const L=lvl(id),o=createMode('teddy',L,{mapId:id}),[T0]=o.teddies,sc=[0,0],room=p=>L.areaAt(p.x,p.y+.5,p.z)?.tag
  const red=bot(5,1,T0.home);red.shield=0
  assert.ok(objSpawns(L,0,id,'teddy',o).some(p=>room(p)==='spawn0'),`${id}: blue spawns at its stand while the teddy is home`)
  o.tick(1/30,[red],sc);assert.equal(red.shield,GRAB)
  for(const state of ['carried','dropped']){
   if(state==='dropped'){Object.assign(red,{x:0,y:0,z:0});o.tick(1/30,[red],sc);o.drop(red)}
   assert.equal(T0.state,state)
   const S=objSpawns(L,0,id,'teddy',o);assert.ok(S.length>=6&&S.every(p=>room(p)!=='spawn0'),`${id} ${state}: side rooms only`)
   assert.ok(objSpawns(L,1,id,'teddy',o).some(p=>room(p)==='spawn1'),`${id}: red's own teddy is home`)
  }
 }
})

// ---------------- headless matches ----------------
function robot(id,team,rng){
 const gun=['buzzer','ratchet','clapper'][Math.floor(rng()*3)],w=WEAPONS[gun]
 return {id,name:'R'+id,team,bot:true,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,onGround:true,crouch:0,sliding:0,height:1.8,
  hp:100,armor:0,alive:false,dead:0,kills:0,deaths:0,slot:'primary',weapons:{pistol:'popper',primary:gun,nades:gunNades(gun)},
  ammo:{popper:{mag:12,reserve:36},[gun]:{mag:w.mag,reserve:w.reserve}},cd:0,reload:0,cycle:0,recoil:{pitch:0,yaw:0},kick:0,
  firedT:9,hurtT:9,lastHurtBy:null,progress:0,teddy:null,input:{move:{x:0,z:0}}}
}
export function play(map,mode,{seed=1,secs=120,dt=1/30,skill='contender',level=lvl(map)}={}){
 const rng=rand(seed),ai=createAI({level,mode,skill,rng}),obj=createMode(mode,level,{mapId:map})
 const players=[...Array(10)].map((_,i)=>robot(i,i<5?0:1,rng)),scores=[0,0],nades=[]
 const st={stuck:0,stuckAt:[],kills:0,events:{},shots:0,inZone:0,samples:0,thrown:{}}
 const world={level,mode,players,me:null,now:0,attack:0,round:0,roundTime:0,buyTime:0,heard:[],smokes:[],bomb:{},obj,
  buy:()=>false,say(){},
  throwNade(p,kind){const i=p.weapons.nades.indexOf(kind);if(i<0)return null;st.thrown[kind]=(st.thrown[kind]||0)+1;p.weapons.nades.splice(i,1);const n=throwNade(p,kind,level);nades.push(n);return n}}
 const live=()=>players.filter(p=>p.alive)
 // main.js spawnPoint, same rules: never on a robot, out of sight of foes within 45 m, then far from foes (each point
 // scored once; the top six refined by path). Robots start knocked out, so the opening pass places one by one. The
 // same shields too: 3 s at the start, 2 s per respawn, ended by firing after the opening (not a teddy carrier's).
 function spawn(p){
  const pts=objSpawns(level,p.team,map,mode,obj),others=live().filter(q=>q!==p),foes=others.filter(q=>q.team!==p.team)
  const score=s=>{
   if(others.some(q=>d2(q,s)<2&&Math.abs(q.y-s.y)<1.5))return -2e3+rng()
   return (foes.some(q=>dist(q,s)<45&&level.clear(q,{...s,crouch:0}))?-1e3:0)+Math.min(60,...foes.map(q=>dist(q,s)))+rng()*6
  }
  const byPath=([v,s])=>v<0?v:Math.min(60,...foes.filter(q=>dist(q,s)<60).sort((a,b)=>dist(a,s)-dist(b,s)).slice(0,3).map(q=>level.pathLength(q,s)))+rng()*6
  const pt=pts.map(s=>[score(s),s]).sort((a,b)=>b[0]-a[0]).slice(0,6).map(e=>[byPath(e),e[1]]).sort((a,b)=>b[0]-a[0])[0][1]
  Object.assign(p,{x:pt.x,y:pt.y,z:pt.z,vx:0,vy:0,vz:0,hp:100,alive:true,dead:0,onGround:true,crouch:0,height:1.8,cd:0,reload:0,
   progress:0,blind:0,shield:world.now?2:3,recoil:{pitch:0,yaw:0},yaw:pt.yaw??0,pitch:0,anchor:null,input:{move:{x:0,z:0},yaw:pt.yaw??0,pitch:0}})
  // A fresh random primary every life, like main.js arm().
  const g=p.weapons.primary=['buzzer','ratchet','clapper'][Math.floor(rng()*3)];p.ammo={popper:{mag:12,reserve:36},[g]:{mag:WEAPONS[g].mag,reserve:WEAPONS[g].reserve}};p.weapons.nades=gunNades(g);p.slot='primary'
 }
 function hurt(q,dmg,by,weapon){
  if(!q.alive||q.shield>0&&by!==q)return
  q.hp-=absorb(q,dmg,weapon);q.lastHurtBy=by.id;q.hurtT=0
  if(q.hp<=0){q.alive=false;q.hp=0;q.dead=0;q.deaths++;st.kills++;if(by!==q)by.kills++;if(q.teddy!=null)obj.drop(q)}
 }
 const hear=(x,y,z,kind,team,id)=>world.heard.push({x,y,z,kind,team,id,t:world.now})
 for(const p of players)spawn(p)
 while(world.now<secs&&Math.max(...scores)<obj.goal){
  world.now+=dt
  world.heard=world.heard.filter(e=>world.now-e.t<1.2)
  for(const t of [0,1])ai.team(t,world,dt)
  for(const p of players)ai.think(p,world,dt)
  for(const p of live()){
   if(p.input.slot&&p.input.slot!==p.slot){p.slot=p.input.slot;p.reload=0;p.cycle=0;p.cd=Math.max(p.cd,.3)}
   carrySlow(p)
   p.blind=Math.max(0,(p.blind||0)-dt);p.shield=Math.max(0,p.shield-dt);p.hurtT+=dt;if(p.hurtT>4)p.hp=Math.min(100,p.hp+dt*20)
   for(const e of step(p,dt,level))if(e.type==='step'&&!e.soft||e.type==='land')hear(e.x,e.y,e.z,e.type,p.team,p.id)
  }
  separate(players,level)
  for(const p of live()){
   tickWeapon(p,dt)
   const r=p.input.punch?punch(p,level,players,rng):p.input.fire?fire(p,level,players,rng):null
   if(!r?.fired)continue
  if(world.now>=3&&p.teddy==null)p.shield=0
   st.shots++;hear(p.x,p.y+1.5,p.z,r.sound,p.team,p.id)
   for(const h of r.hits)hurt(h.target,h.dmg,p,r.weapon)
  }
  for(const n of nades)for(const e of stepNade(n,dt,level)){
   if(e.type==='flash')for(const q of live())q.blind=Math.max(q.blind||0,3.5*flashAmount(e,q,level))
   if(e.type==='smoke')world.smokes.push({x:e.x,y:e.y,z:e.z,r:e.radius,until:world.now+e.dur})
   if(e.type==='boom')for(const q of live())if(q.team!==n.team||q===n.owner){const d=blastDamage(e,q,level);if(d>0)hurt(q,d,n.owner,'firecracker')}
  }
  world.smokes=world.smokes.filter(s=>s.until>world.now)
  for(let i=nades.length;i--;)if(nades[i].done)nades.splice(i,1)
  for(const e of obj.tick(dt,players,scores)){const k=e.type+(e.team??e.teddy?.team??'');st.events[k]=(st.events[k]||0)+1}
  for(const p of players)if(!p.alive&&(p.dead+=dt)>15)spawn(p)
  // Share of living robots inside an objective zone (hill), sampled each second.
  if(mode==='hill'&&Math.round(world.now/dt)%30===0)for(const p of live()){st.samples++;if(d2(p,obj.hill)<HILL_R&&Math.abs(p.y-obj.hill.y)<1.6)st.inZone++}
  for(const p of live()){
   const want=Math.hypot(p.input.move.x,p.input.move.z)>.3
   if(!want||!p.anchor||dist(p,p.anchor)>.5){p.anchor={x:p.x,y:p.y,z:p.z,t:world.now};continue}
   if(world.now-p.anchor.t>3){st.stuck++;st.stuckAt.push(`${p.id}@${level.callout(p.x,p.y,p.z)} ${p.x.toFixed(1)},${p.z.toFixed(1)}`);p.anchor=null}
  }
 }
 if(DEBUG)console.log(map,mode,seed,JSON.stringify({t:world.now.toFixed(0),scores,kills:[0,1].map(t=>players.filter(p=>p.team===t).reduce((s,p)=>s+p.kills,0)),events:st.events,inZone:st.samples&&(st.inZone/st.samples).toFixed(2),stuck:st.stuckAt}))
 return {scores,st,obj,players,t:world.now}
}

const MAPS=['toybox','yard','bunk','park','factory','town',...GEN]
// The same map with the spawn sides exchanged (spawn0 <-> spawn1, tdm 0 <-> 1): each seed plays from both sides, so the
// scores measure the map's sides rather than seed luck. Objective data keyed by room or position follows the rooms.
const swapped=new Map()
const lvlSwap=id=>{
 if(!swapped.has(id)){
  const g=maps.find(m=>m.id===id).graph
  swapped.set(id,compile({...g,areas:g.areas.map(a=>({...a,...(a.tag==='spawn0'?{tag:'spawn1'}:a.tag==='spawn1'?{tag:'spawn0'}:{}),...(a.tdm!=null&&{tdm:1-a.tdm})}))}))
 }
 return swapped.get(id)
}
const SECS={flags:100,hill:480,teddy:240},SEEDS={flags:[3,8,13],hill:[3,8],teddy:[3,8,13,18,23,28]}
for(const mode of ['flags','hill','teddy'])for(const map of MAPS){
 test(`${MODES[mode].short} ${map}: bots play the objective from both sides, both score, neither side runs away with it`,()=>{
  const runs=SEEDS[mode].flatMap(seed=>[false,true].map(swap=>{
   const r=play(map,mode,{seed,secs:SECS[mode],level:swap?lvlSwap(map):lvl(map)})
   return {...r,side:swap?[r.scores[1],r.scores[0]]:r.scores}
  }))
  const games=runs.map(r=>r.side.join('-')).join(', ')
  for(const t of [0,1])assert.ok(runs.some(r=>r.side[t]>0),`side ${t} never scored: ${games}`)
  for(const r of runs){
   assert.equal(r.st.stuck,0,r.st.stuckAt.join('; '))
   assert.ok(r.st.kills>3,'they still fight')
  }
  if(mode==='flags')for(const r of runs)assert.ok((r.st.events.capture0||0)+(r.st.events.capture1||0)>=2,JSON.stringify(r.st.events))
  if(mode==='hill')for(const r of runs)assert.ok(r.st.inZone/r.st.samples>.15,`only ${(100*r.st.inZone/r.st.samples).toFixed(0)}% of robots with the band`)
  if(mode==='teddy'){
   for(const r of runs)assert.ok((r.st.events.take0||0)+(r.st.events.take1||0)>=2,JSON.stringify(r.st.events))
   // Teddy games are few-point, so twelve of them. Captures happen: pooled, at least 1.5 a game (hold-out seeds
   // average about 3 in 4 minutes; before the grab shield and side-room respawns it was 1.4, most carriers K.O.'d
   // by the stand).
   const caps=runs.reduce((a,r)=>a+r.side[0]+r.side[1],0)
   assert.ok(caps>=1.5*runs.length,`only ${caps} captures in ${runs.length} games: ${games}`)
  }
  // Pooled over both sides and seeds, side 0's share of the points. Single games snowball, so the bound is wide. On
  // hold-out seeds 9-32 from both sides every map and mode sits between 43% and 57%. Band Hill plays whole games (to
  // 100 points, about 3.5 minutes, a lap of the band's tour or more): its first 100 seconds lean whichever way the
  // tour's first legs go (37% to 61% for blue), the whole game evens out (44% Playground to 56% Toy Factory; on the
  // Backyard 41% before the tour). Before the spawn rooms, routes and teddy rules were evened out, Band Hill gave blue
  // 30% (Toy Box) and 20% (Backyard) on seeds 9-16, and Steal the Teddy 17% (Toy Box) and 22% (Playground).
  const s0=runs.reduce((a,r)=>a+r.side[0],0),s1=runs.reduce((a,r)=>a+r.side[1],0),share=s0/(s0+s1)
  assert.ok(share>.3&&share<.7,`side 0 took ${(100*share).toFixed(0)}% of the points: ${games}`)
 })
}

// Cheap geometry checks behind the balance: both sides reach the band's starting point together, both raids run as far,
// and every objective spawn subset keeps each team's spawn room and the same number of points.
test('outside DE each gun brings its own pair of nades, and bots throw all three kinds',()=>{
 assert.deepEqual(gunNades('buzzer'),['flashcap','flashcap']);assert.deepEqual(gunNades('clapper'),['firecracker','firecracker'])
 assert.deepEqual(gunNades('ratchet'),['talc','talc']);assert.deepEqual(gunNades('longspring'),[])
 const t={};for(const map of ['toybox','park'])for(const [k,v] of Object.entries(play(map,'flags',{seed:3,secs:240,skill:'champion'}).st.thrown))t[k]=(t[k]||0)+v
 console.log('thrown',JSON.stringify(t))
 for(const k of ['firecracker','flashcap','talc'])assert.ok(t[k]>0,`bots throw ${k}: ${JSON.stringify(t)}`)
})

test('objective parity: band start reached together, teddy raids as long, even spawn subsets',()=>{
 for(const m of maps){
  const L=lvl(m.id),o=createMode('hill',L,{mapId:m.id})
  const arrive=t=>{
   const S=objSpawns(L,t,m.id,'hill')
   return S.reduce((a,p)=>{let k=0;for(;k<30;k+=.1)if(L.pathLength(p,o.ahead(k))-HILL_R<=k*WALK)break;return a+k},0)/S.length
  }
  const a0=arrive(0),a1=arrive(1)
  assert.ok(Math.abs(a0-a1)<.3,`${m.id}: the band is ${a0.toFixed(2)} s from blue, ${a1.toFixed(2)} s from red`)
  const T=createMode('teddy',L,{mapId:m.id}).teddies
  const raid=t=>{const S=objSpawns(L,t,m.id,'teddy');return S.reduce((a,p)=>a+L.pathLength(p,T[1-t].home),0)/S.length}
  const r0=raid(0),r1=raid(1)
  assert.ok(Math.abs(r0-r1)<3,`${m.id}: blue runs ${r0.toFixed(1)} m to red's teddy, red ${r1.toFixed(1)} m to blue's`)
  for(const mode of ['flags','hill','teddy']){
   const n=[0,1].map(t=>objSpawns(L,t,m.id,mode))
   assert.equal(n[0].length,n[1].length,`${m.id} ${mode} spawn counts`)
   for(const t of [0,1])assert.ok(n[t].some(p=>L.areaAt(p.x,p.y+.5,p.z)?.tag==='spawn'+t),`${m.id} ${mode} keeps spawn room ${t}`)
  }
 }
})

test('objectives keep off conveyor belts and car lift shafts',()=>{
 const off=(L,p,r)=>![...L.belts,...L.lifts].some(m=>Math.hypot(Math.max(m.x0-p.x,0,p.x-m.x1),Math.max(m.z0-p.z,0,p.z-m.z1))<r)
 for(const m of maps){
  const L=lvl(m.id)
  for(const f of fortSpots(L))assert.ok(off(L,f,FORT_R),`${m.id} fort ${f.name}`)
  for(const T of createMode('teddy',L,{mapId:m.id}).teddies)assert.ok(off(L,T.home,HOME_R+TOUCH),`${m.id} teddy ${T.team}`)
  const P=path(hillRoute(L,m.id)),at={};for(let s=0;s<P.total;s+=.5){P.at(s,at);assert.ok(off(L,at,1),`${m.id} band at ${at.x},${at.z}`)}
 }
 assert.ok(maps.some(m=>lvl(m.id).belts.length)&&maps.some(m=>lvl(m.id).lifts.length),'some map has a belt and a lift')
})

test('objective modes run on more generated arenas',()=>{
 for(const seed of ['6','31']){
  const level=compile(generate(seed))
  for(const mode of ['flags','hill','teddy']){
   const r=play('random',mode,{level,secs:30,seed:2})
   assert.ok(r.t>=29||Math.max(...r.scores)>=r.obj.goal)
   assert.equal(r.st.stuck,0,r.st.stuckAt.join('; '))
  }
 }
})

// Mode props on every map stay a standoff clear of the level (zone rings over floor decals and train tracks), with the
// band's ring checked at four points round its tour.
test('objective props do not z-fight with any map',async()=>{
 const T=await import('./vendor/three.js'),{buildLevel,bakeTrace}=await import('./mesh.js')
 const {zfights,summarize,describe,groundOf}=await import('./tools/zfight.js'),{createObjectiveProps}=await import('./modeprops.js')
 bakeTrace.on=true
 try{
  for(const m of maps){
   const L=compile(m.graph),level=buildLevel(T,L,L.theme)
   for(const mode of ['flags','hill','teddy']){
    const o=createMode(mode,L,{mapId:m.id}),P=createObjectiveProps(T,o,[0x2f7fe0,0xe8402f]),root=new T.Group()
    root.add(level,P.group)
    for(let k=0;k<(mode==='hill'?4:1);k++){
     if(k)o.tick(43,[],[0,0])
     P.update(o,[],0)
     assert.deepEqual(summarize(zfights(T,root,{ground:groundOf(L)})).map(describe),[],`${m.id} ${mode}`)
    }
   }
  }
 }finally{bakeTrace.on=false}
})

test('Band Hill spawns like Brawl: anywhere on the map, never in or by the ring',()=>{
 for(const m of maps){
  const L=lvl(m.id),o=createMode('hill',L,{mapId:m.id}),H=o.hill
  for(let i=0;i<400;i++){o.tick(1/2,[],[0,0]);const S=[0,1].map(t=>objSpawns(L,t,m.id,'hill',o))
   assert.deepEqual(S[0],S[1],'both teams share the list')
   for(const p of S[0])assert.ok(Math.hypot(p.x-H.x,p.z-H.z)>HILL_R+3,`${m.id}: a spawn in the ring`)
   assert.ok(S[0].length>=6,`${m.id}: ${S[0].length} spawn points left`)}
 }
})

test('TDM spawn flip: a team pushed deep for 5 s swaps spawn sides, at most once per 20 s',()=>{
 const L=lvl('toybox'),F=spawnFlip(L),home=t=>L.spawnPoints(t)[0]
 const team=(t,at)=>[0,1,2,3,4].map(i=>({team:t,alive:true,x:at.x+i*.3,z:at.z}))
 // Blue pushed deep into red's spawn half: red is the pushed team.
 const ps=[...team(0,home(1)),...team(1,home(1))]
 let flips=0;for(let t=0;t<4.9;t+=.1)flips+=F.tick(ps,.1)
 assert.equal(flips,0,'not before 5 s');assert.equal(F.side(0),0)
 for(let t=0;t<.3;t+=.1)flips+=F.tick(ps,.1)
 assert.equal(flips,1);assert.equal(F.side(0),1);assert.equal(F.side(1),0)
 // Everyone fighting at blue's old home now pushes the swapped red team: still no second flip inside 20 s.
 for(let t=0;t<19;t+=.1)flips+=F.tick(ps.map(p=>({...p,...home(0)})),.1)
 assert.equal(flips,1,'20 s between flips')
 // An even fight in mid never flips.
 const G=spawnFlip(L),m={x:(home(0).x+home(1).x)/2,z:(home(0).z+home(1).z)/2}
 let g=0;for(let t=0;t<30;t+=.1)g+=G.tick([...team(0,{x:m.x-1,z:m.z}),...team(1,{x:m.x+1,z:m.z})],.1)
 assert.equal(g,0)
})
