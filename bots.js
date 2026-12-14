// Bot brains and squad coordinator. Bots act ONLY through p.input and world.buy/throwNade/say.
// Intel comes from sight (cone + level.clear + smokes), world.heard, being hit, and teammates' callouts
// (the per-team blackboard). The harness in bots.test.js is the reference integration. Per tick:
//  ai.team(t,world,dt) for t=0,1 (not needed in DM), then ai.think(p,world,dt) for every bot (dead ones and
//  during buy time too), then apply input.slot, physics.step, tickWeapon, fire. think() rewrites p.input.
// World fields read beyond SPEC: smokes [{x,y,z,r,until}] (else bots see through talc), p.blind (seconds of
//  flash). roundTime = seconds left; round increments each round; heard[].t is on the world.now clock and an
//  optional heard[].id lets a bot ignore its own noise; a 'plant' sound should fire when planting starts.
//  bomb.fuse = seconds left, bomb.site = site name or object. world.buy(p,id) takes weapon ids, 'armor', 'kit'
//  and must refuse what p can't afford; world.throwNade(p,kind) throws along p.yaw/pitch and removes the nade.
// Movers: think() and team() call level.setTime(world.now) when the level has it (lifts are a function of time).
// Killstreaks (not DE): p.rewards holds earned ladder steps (3 Paper Plane, 5 Jack Trap, 7 Mega Glove). world.deploy(p,at,aim)
//  uses one (returns true when it went; aim {x,z} is where a Mega Glove lands), world.traps lists live traps
//  [{kind,owner,x,y,z,t}] and world.planes the Paper Planes up [{team,owner,t}]. All three are optional: without
//  world.deploy bots just keep their rewards. A plane gives its team every enemy's position (the squad intel; in DM
//  the owner's last-known point), and a bot steers around enemy Jack Traps it has actually had in sight.
//  Bots wait at a lift's stop for the platform (liftStep) and steer against belts so they keep their line (beltSteer).
// Plant/defuse: bots hold input.use (+crouch) within site.r-.5 of a site, or within 1.4 m of the bomb (and only one
//  defender: the one in bomb.defuser, if set).
import {WEAPONS,weaponId,spreadOf} from './weapons.js'
import {WALK,CROUCH} from './physics.js'

// react: s before the first shot. err: initial aim error (rad), track: its decay rate, lag: drag from target motion,
// wob: the hand-shake floor the error never tracks below (rad), head: chance to go for the head.
// turn: rad/s. comp: recoil compensation. cs: counter-strafe chance. util: utility use. disc: plan discipline.
export const SKILLS={
 rookie:   {react:.6, err:.13, track:2.2,lag:.9,wob:.05, turn:4.5,fov:1.75,head:.06,comp:0,  cs:.1,crouch:0,  strafe:1.3,util:.3, disc:.4, wait:6, flank:.15,fear:1.5,hear:.75,burst:.18,click:.2,sniper:false},
 contender:{react:.34,err:.075,track:3.4,lag:.6,wob:.036,turn:7,  fov:2.0, head:.18,comp:.5, cs:.6,crouch:.3, strafe:.9,util:.7, disc:.75,wait:10,flank:.35,fear:1,hear:1,  burst:.28,click:.14,sniper:false},
 champion: {react:.2, err:.04, track:5,  lag:.3,wob:.027,turn:10, fov:2.2, head:.3, comp:.85,cs:.95,crouch:.6,strafe:.7,util:.95,disc:.95,wait:13,flank:.5, fear:.6,hear:1.2,burst:.38,click:.11,sniper:true},
}
// Hearing range in meters per world.heard kind (unknown kinds: 20).
export const EARS={step:16,land:18,jump:9,reload:8,shot:45,pistol:40,buzzer:45,ratchet:50,shotgun:45,longspring:60,punch:10,
 boom:60,firecracker:60,flash:40,puff:20,plant:30,defuse:14,bombPickup:10,bombDrop:10,nadePin:8,nadeBounce:14}
const TAU=Math.PI*2,clamp=(v,l,h)=>v<l?l:v>h?h:v
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),d3=(a,b)=>Math.hypot(a.x-b.x,(a.y??0)-(b.y??0),a.z-b.z)
const yawTo=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const eyeY=p=>p.y+1.55-.5*(p.crouch||0)
const IDEAL={glove:1,clapper:8,buzzer:12,popper:14,ratchet:24,longspring:32}
// Beyond this a bot reports the contact but doesn't stop to duel (no 60 m pistol trades down a corridor).
const REACH={glove:25,clapper:28,buzzer:45,popper:45,ratchet:90,longspring:140}

// route() tags lift legs {lift, end, board, wait}. Returns where to walk now, or null to stand still: board only if the
// platform will be waiting at that end when we get there, ride until it reaches the far end.
export function liftStep(level,p,w,now){
 const t=w.lift
 if(!t)return w
 if(t.board){
  const s=level.liftPhase(t.lift,now+d2(p,w)/4.5+.2)
  if(s.end===t.end&&s.left>.5)return w
  return t.wait&&d2(p,t.wait)>.4?t.wait:null
 }
 return level.liftPhase(t.lift,now).end===t.end?w:null
}
// On a belt, turn the wished world direction into the input that actually travels that way (with the belt adding
// its velocity in physics), keeping the input's length. Too fast to beat (against it while crouched): unchanged.
export function beltSteer(level,p){
 const inp=p.input,b=p.onGround!==false&&level.beltAt?.(p.x,p.y,p.z)
 if(!b||!inp?.move)return
 const l=Math.hypot(inp.move.x,inp.move.z)
 if(l<.3)return
 const V=inp.crouch?CROUCH:WALK,ux=inp.move.x/l,uz=inp.move.z/l,ub=ux*b.vx+uz*b.vz,disc=V*V-b.speed*b.speed+ub*ub
 if(disc<=0)return
 const w=ub+Math.sqrt(disc)
 if(w<=.1)return
 inp.move={x:(w*ux-b.vx)/V*l,z:(w*uz-b.vz)/V*l}
}

export function createAI({level,mode='dm',skill='contender',rng=Math.random}){
 mode=String(mode).toLowerCase()
 const S=SKILLS[skill]||SKILLS.contender,R=rng
 const center=a=>({x:(a.x0+a.x1)/2,y:a.y,z:(a.z0+a.z1)/2})
 const solid=level.boxes.filter(o=>o.kind!=='floor')
 const keepOff=[...level.ramps,...level.lifts||[],...level.belts||[]]
 const onRamp=(x,z)=>keepOff.some(m=>x>m.x0-.5&&x<m.x1+.5&&z>m.z0-.5&&z<m.z1+.5)
 // A standing spot with room around it (no props, walls or ramps within ~.6 m).
 function free(x,y,z){
  const b=level.bounds
  if(x<b.x0+.6||x>b.x1-.6||z<b.z0+.6||z>b.z1-.6||onRamp(x,z))return false
  const g=level.groundAt(x,z,y+.3,.45)
  if(Math.abs(g-y)>.3)return false
  return !solid.some(o=>o.y1>g+.4&&o.y0<g+1.8&&x>o.x0-.6&&x<o.x1+.6&&z>o.z0-.6&&z<o.z1+.6)
 }
 function spot(p,ok=()=>true,far=5){
  const a=level.areaAt(p.x,(p.y??0)+.5,p.z),y=a?a.y:p.y??0
  for(let r=0;r<=far;r+=.5)for(let k=0;k<(r?12:1);k++){
   const x=p.x+Math.cos(k*TAU/12)*r,z=p.z+Math.sin(k*TAU/12)*r,q={x,y,z}
   if(free(x,y,z)&&ok(q))return q
  }
  return null
 }
 // Waypoint polyline a->b as level.route walks it.
 function poly(a,b){
  const pts=[{x:a.x,y:a.y??0,z:a.z}]
  for(let i=0;i<80;i++){
   const q=pts[pts.length-1],w=level.route(q,b)
   if(d3(q,w)<1e-3)break
   pts.push({x:w.x,y:w.y??q.y,z:w.z})
   if(w===b)break
  }
  return pts
 }
 // Point D meters (path) before the end of a polyline.
 function along(pts,D){
  for(let i=pts.length-1;i>0;i--){
   const a=pts[i-1],b=pts[i],l=d3(a,b)
   if(l>=D){const t=D/l;return {x:b.x+(a.x-b.x)*t,y:b.y+(a.y-b.y)*t,z:b.z+(a.z-b.z)*t}}
   D-=l
  }
  return pts[0]
 }
 // Non-DE flank: a waypoint in an area off the direct path (a side lane, an upper floor) that costs 10-60% extra walk.
 function sideVia(from,goal){
  const direct=level.pathLength(from,goal)
  if(!(direct>24))return null
  const onWay=new Set(poly(from,goal).map(q=>level.areaAt(q.x,q.y+.5,q.z)))
  const cands=level.areas.filter(a=>!onWay.has(a)&&!/^spawn/.test(a.tag||'')).map(a=>spot(center(a))).filter(Boolean)
   .filter(v=>{const L=level.pathLength(from,v)+level.pathLength(v,goal);return L>direct*1.1&&L<direct*1.6+8})
  return cands.length?cands[R()*cands.length|0]:null
 }
 const sees=(a,q)=>level.canSee({...a,crouch:0},q)
 // First spot along pts (from D0 back) that none of the watchers can see.
 function hidden(pts,D0,watch){
  for(let D=D0;D<D0+14;D+=1.5){
   const s=spot(along(pts,D),q=>!watch.some(w=>sees(w,{x:q.x,y:q.y+1.2,z:q.z})),2)
   if(s)return s
  }
  return spot(along(pts,D0))||along(pts,D0)
 }
 // Free standing spots on a 3 m grid over the upper floors (bridges, decks): patrol, hold and post-plant candidates.
 const floor0=Math.min(...level.areas.map(a=>a.y))
 const ups=level.areas.filter(a=>a.y-floor0>2).flatMap(a=>{
  const out=[]
  for(let x=a.x0+1.5;x<a.x1;x+=3)for(let z=a.z0+1.5;z<a.z1;z+=3)if(level.areaAt(x,a.y+.5,z)===a&&free(x,a.y,z))out.push({x,y:a.y,z})
  return out
 })
 const patrol=()=>ups.length&&R()<.3?{...ups[R()*ups.length|0]}:level.randomPoint(R)

 // ---- DE geometry, precomputed once: hold spots per site entrance, staging, retake gather, mid post ----
 const geo=mode==='de'&&level.sites.length>=2?(()=>{
  const avg=ps=>({x:ps.reduce((s,p)=>s+p.x,0)/ps.length,y:ps[0].y,z:ps.reduce((s,p)=>s+p.z,0)/ps.length})
  const atk=avg(level.spawnPoints('attack')),def=avg(level.spawnPoints('defend'))
  const midA=level.areas.find(a=>a.tag==='mid'),mid=midA&&spot(center(midA))
  const entsOf=area=>level.links.filter(l=>(l.A===area)!==(l.B===area)).map(l=>{
   const o=l.A===area?l.B:l.A,p=l.portal,c=(p.lo+p.hi)/2
   const P=p.k==='x'?{x:p.at,y:area.y,z:c}:{x:c,y:area.y,z:p.at}
   const oc=center(o),n=p.k==='x'?{x:Math.sign(oc.x-P.x)||1,z:0}:{x:0,z:Math.sign(oc.z-P.z)||1}
   return {P,o,n,look:{x:P.x,y:o.y+1.4,z:P.z},dA:level.pathLength(atk,oc),dD:level.pathLength(def,oc)}
  })
  // Up to three spots per entrance, inside `area`, that see the doorway. Off-angles win: a spot that can't see far
  // down the corridor beyond the door makes attackers come close instead of trading at range with all five.
  const deepOf=e=>[6,12,24].flatMap(k=>[-1,0,1].map(w=>({x:e.P.x+e.n.x*k+e.n.z*w,y:e.o.y+1.4,z:e.P.z+e.n.z*k+e.n.x*w})))
  const holdsOf=(area,C,e,all=[e])=>{
   const L=Math.max(1,d2(e.P,C)),ux=(C.x-e.P.x)/L,uz=(C.z-e.P.z)/L,cand=[]
   // A small area (a random map's single tile) may also hold from its same-height neighbours.
   const ok=new Set([area])
   if(Math.min(area.x1-area.x0,area.z1-area.z0)<6)for(const f of entsOf(area))if(f.o.y===area.y&&f.o!==e.o)ok.add(f.o)
   const deep=all.flatMap(deepOf),spawn=level.spawnPoints('attack').map(q=>({...q,y:q.y+1.5}))
   for(const f of [3.5,4.5,6,8,10])for(const lat of [0,2,-2,3.5,-3.5,5,-5]){
    const x=e.P.x+ux*f-uz*lat,z=e.P.z+uz*f+ux*lat
    if(!ok.has(level.areaAt(x,area.y+.5,z))||!free(x,area.y,z))continue
    const q={x,y:area.y,z,look:e.look}
    if(sees(q,e.look))cand.push([q,deep.filter(o=>sees(q,o)).length*2+spawn.filter(o=>sees(q,o)).length*4+Math.abs(f-5)*.3+Math.abs(lat)*.1])
   }
   cand.sort((a,b)=>a[1]-b[1])
   const out=[]
   for(const [q] of cand)if(out.length<3&&!out.some(o=>d2(o,q)<2.5))out.push(q)
   return out
  }
  const sites=level.sites.map(s=>{
   // Attacker doors: any not deep in the defenders' backyard (a contested door counts too).
   const C={x:s.x,y:s.y,z:s.z},ents=entsOf(s.area),door=e=>e.dA<e.dD+25,holds=e=>holdsOf(s.area,C,e,ents.filter(door))
   // Defenders cover the attackers' doors, nearest first; post-plant attackers face the defenders' ones.
   const order=k=>{const f=ents.filter(k==='dA'?door:e=>e.dD<=e.dA+2);return (f.length?f:ents).sort((a,b)=>a[k]-b[k]).map(holds)}
   const flat=ls=>{const out=[];for(let i=0;i<3;i++)for(const l of ls)if(l[i])out.push(l[i]);return out.length?out:[{...C,look:C}]}
   const hold=flat(order('dA')),post=flat(order('dD'))
   const def0=[...ents].sort((a,b)=>a.dD-b.dD)[0]
   // An upper-floor spot on the defenders' side that sees an entrance or the way into it (a bridge over the site door)
   // is the second hold.
   const doors=ents.filter(door).flatMap(e=>[e.look,...deepOf(e)])
   let up=ups.filter(q=>d2(q,C)<32&&doors.some(l=>sees(q,l))&&level.pathLength(def,q)<level.pathLength(atk,q)-4)
    .sort((a,b)=>d2(a,C)-d2(b,C))[0]
   if(up)up={...up,look:doors.find(l=>sees(up,l))}
   // Lanes: the shortest path plus a detour through each other area that enters the site from another side (an
   // outer lane, an upper floor). `via` is the lane's last waypoint before the site, so the push can't drift to mid.
   const into=pts=>{for(let i=pts.length-1;i>0;i--){const a=level.areaAt(pts[i].x,pts[i].y+.5,pts[i].z);if(a&&a!==s.area)return {a,i}}return {a:null,i:0}}
   const direct=level.pathLength(atk,C),lanes=[{via:null,pts:poly(atk,C)}],seen=new Set([into(lanes[0].pts).a])
   const cands=level.areas.filter(a=>a!==s.area&&!/^spawn/.test(a.tag||'')).map(a=>spot(center(a))).filter(Boolean)
    .map(v=>({v,L:level.pathLength(atk,v)+level.pathLength(v,C),up:v.y-floor0>2})).filter(c=>c.L<direct*1.2+8)
    .sort((a,b)=>a.L-b.L-8*(a.up-b.up))
   for(const {v} of cands){
    const pts=[...poly(atk,v),...poly(v,C).slice(1)],{a,i}=into(pts)
    if(!a||seen.has(a)||!ents.some(e=>e.o===a&&door(e)))continue
    seen.add(a);lanes.push({via:pts[i],pts})
   }
   for(const l of lanes){
    const stages=l.stages=[]
    for(let D=16;stages.length<5;D+=1.6){const q=hidden(l.pts,D,up?[...hold,up]:hold);if(!stages.some(o=>d2(o,q)<1.2))stages.push(q);if(D>40)stages.push(stages[0])}
   }
   const gather=hidden(poly(def,C),13,post)
   // Retake from two doors at once: a gather point outside each of the two entrances nearest the defenders.
   const gathers=[...ents].sort((a,b)=>a.dD-b.dD).slice(0,2).map(e=>hidden(poly(def,e.P),5,post)).filter(g=>g&&d2(g,C)<30)
   if(!gathers.length)gathers.push(gather)
   // Where a hopeless retake saves to: the farthest of the defenders' spawn, the other site and mid, out of the blast.
   const save=[def,...level.sites.filter(o=>o!==s),mid].filter(Boolean).reduce((a,q)=>d2(q,C)>d2(a,C)?q:a)
   return {s,C,ents,hold,up,post,lanes,gather,gathers,save:spot(save)||save,smoke:def0?.P||C}
  })
  // Mid: watch the plaza from the defenders' doorway into it (info, then fall back), else an off-angle inside it.
  let midHold=null
  if(mid){
   const back=entsOf(midA).filter(e=>e.dD<e.dA).sort((a,b)=>a.dD-b.dD)[0]
   const e=back&&entsOf(back.o).find(f=>f.o===midA)
   midHold=e&&holdsOf(back.o,center(back.o),e)[0]
   const fwd=entsOf(midA).filter(e=>e.dA<e.dD).sort((a,b)=>a.dA-b.dA)[0]
   midHold||=fwd&&holdsOf(midA,mid,fwd)[0]
   if(!midHold){
    const pts=poly(mid,atk);let look=pts[1]||atk,acc=0
    for(let i=1;i<pts.length&&acc<30;i++){acc+=d3(pts[i-1],pts[i]);const q={x:pts[i].x,y:pts[i].y+1.2,z:pts[i].z};if(sees(mid,q))look=q}
    midHold={...mid,look}
   }
  }
  // Attackers' mid control: two spots in mid facing the defenders' way in.
  const midSpots=mid?[mid,spot({x:mid.x+3,y:mid.y,z:mid.z},q=>d2(q,mid)>2)||mid]:[]
  const midLook=midHold?{x:midHold.x,y:midHold.y+1.4,z:midHold.z}:{...def,y:def.y+1.4}
  return {atk,def,sites,midHold,mid,midSpots,midLook}
 })():null

 // ---- squads (per team blackboard) ----
 const squads=new Map()
 const squad=t=>{let s=squads.get(t);if(!s)squads.set(t,s={t,round:null,intel:[],orders:new Map(),said:new Map(),alive:new Map(),plan:null,t0:0});return s}
 // Sightings carry the enemy id; heard contacts (id null) merge with any within 4 m.
 function note(sq,q,now){
  const i=sq.intel.find(e=>q.id!=null?e.id===q.id:e.id==null&&d3(e,q)<4)
  if(i)Object.assign(i,{x:q.x,y:q.y,z:q.z,t:now})
  else sq.intel.push({id:q.id??null,x:q.x,y:q.y,z:q.z,t:now})
 }
 function say(world,sq,key,msg){
  if(world.now-(sq.said.get(key)??-1e9)<6)return
  sq.said.set(key,world.now);world.say?.(sq.t,msg)
 }
 const siteOf=B=>{
  const i=level.sites.findIndex(s=>s===B.site||s.name===B.site||s.name===B.site?.name)
  return i>=0?i:typeof B.site==='number'?B.site:d2(B,level.sites[0])<d2(B,level.sites[1])?0:1
 }
 const near=(sq,C,r,age,now)=>sq.intel.filter(e=>e.id!=null&&now-e.t<age&&d3(e,C)<r).length

 function team(t,world,dt){
  const sq=squad(t),now=world.now
  level.setTime?.(now)
  if(sq.round!==world.round){
   // Attackers remember where defenders showed up last round when picking the next site.
   if(sq.plan?.seen)sq.mem=(sq.mem||[0,0]).map((m,i)=>m*.5+sq.plan.seen[i])
   learn(sq,world)
   sq.round=world.round;sq.plan=null;sq.intel.length=0;sq.t0=now
   const mine=world.players.filter(p=>p.team===t)
   sq.eco=mode==='de'&&mine.reduce((s,p)=>s+(p.cash||0),0)/Math.max(1,mine.length)<2300
  }
  sq.intel=sq.intel.filter(e=>now-e.t<10)
  // A Paper Plane over the map shows my team every enemy.
  if(world.planes?.some(o=>o.team===t))for(const q of world.players)if(q.team!==t&&q.alive!==false)note(sq,q,now)
  const mine=world.players.filter(p=>p.team===t)
  const bots=mine.filter(p=>p.bot&&p.alive!==false).sort((a,b)=>a.id-b.id)
  // A teammate going down calls out who got them: the trade info.
  for(const p of mine){
   const was=sq.alive.get(p.id);sq.alive.set(p.id,p.alive!==false)
   if(was&&p.alive===false){
    const k=world.players.find(q=>q.id===p.lastHurtBy&&q.team!==t&&q.alive!==false)
    for(const q of bots)if(q.brain&&d3(q,p)<25)q.brain.fear=Math.min(1,q.brain.fear+.3*S.fear)
    if(k&&d3(k,p)<40&&level.clear(p,k)){note(sq,k,now);say(world,sq,'ko',`Down! One ${level.callout(k.x,k.y,k.z)||'close'}`)}
   }
  }
  sq.orders.clear()
  if(geo)(t===world.attack?attack:defend)(sq,bots,world)
  else if(mode==='tdm')groups(sq,bots,world)
  else if(world.obj&&OBJ[world.obj.mode])OBJ[world.obj.mode](sq,bots,world,world.obj)
 }

 // ---- objective modes (modes.js state in world.obj: public intel, like a HUD marker) ----
 // Roles are re-dealt every second (nearest robot first); goals follow the objective every tick. Robots outside
 // the zone they were sent to run in shooting (retreat: keep moving), inside it they hold on a leash.
 const deal=(sq,world,bots)=>{const pl=sq.plan||={t:-99,roles:new Map()};const due=world.now-pl.t>1||bots.some(p=>!pl.roles.has(p.id));if(due)pl.t=world.now;return {pl,due}}
 const nearest=(pool,at,n)=>{pool.sort((a,b)=>d3(a,at)-d3(b,at));return pool.splice(0,Math.max(0,n))}
 const ring=(c,n=6,r=2)=>{
  const out=[]
  for(let k=0;k<n;k++){const a=k*TAU/n,q=spot({x:c.x+Math.cos(a)*r,y:c.y,z:c.z+Math.sin(a)*r},q=>d2(q,c)<r+.8&&Math.abs(q.y-c.y)<.3,1.5);if(q)out.push(q)}
  return out.length?out:[{x:c.x,y:c.y,z:c.z}]
 }
 // Where trouble comes from: the first waypoint from a point toward the other team's base.
 const baseOf=t=>{const a=level.areas.find(a=>a.tag==='spawn'+t);return a?center(a):level.spawnPoints(t)[0]}
 const facingOut=(c,t)=>{const w=level.route(c,baseOf(1-t));return {x:w.x,y:(w.y??c.y)+1.4,z:w.z}}
 const zoneOrder=(p,goal,c,r,look,push=30)=>{
  const inside=d2(p,c)<r-.5&&Math.abs(p.y-c.y)<1.5
  return {goal,look,hold:inside,hurry:true,retreat:!inside&&d2(p,c)<push}
 }
// Hold-angle posts around a point: up to 8 spots 6-14 m out, one per sector, each with a line to c, 4 m+ apart.
 const posts=c=>{
  const eye={x:c.x,y:c.y+1.2,z:c.z},out=[]
  for(let k=0;k<8;k++){
   const a=k*TAU/8
   for(const r of [11,8,14,6]){
    const q=spot({x:c.x+Math.cos(a)*r,y:c.y,z:c.z+Math.sin(a)*r},q=>d2(q,c)>4&&sees(q,eye),3)
    if(q&&out.every(o=>d2(o,q)>4)){out.push({...q,a});break}
   }
  }
  return out
 }
 const fortGeo=new Map()
 const OBJ={
  // Fort Flags: guard what we own (one each, two if it is under attack), everyone else takes the nearest fort we
  // don't own, together; with four or more attackers and two forts to take, two go for the second.
  flags(sq,bots,world,O){
   const t=sq.t,{pl,due}=deal(sq,world,bots)
   const F=O.forts.map((f,i)=>{
    let g=fortGeo.get(f.name+t)
    if(!g)fortGeo.set(f.name+t,g={spots:ring(f),look:facingOut(f,t),d:level.pathLength(baseOf(t),f)})
    return {f,i,...g}
   })
   if(due){
    pl.roles.clear()
    const pool=[...bots],mine=F.filter(o=>o.f.owner===t),todo=F.filter(o=>o.f.owner!==t).sort((a,b)=>a.d-b.d)
    const cap=todo.length?Math.max(1,Math.floor(bots.length/2)):bots.length
    let g=0
    for(const o of [...mine].sort((a,b)=>b.f.count[1-t]-a.f.count[1-t])){
     const n=Math.min(cap-g,o.f.count[1-t]>0||Math.abs(o.f.p)<.99?2:1,todo.length?2:Math.ceil(bots.length/Math.max(1,mine.length)))
     for(const p of nearest(pool,o.f,n))pl.roles.set(p.id,o.i);g+=n
    }
    const split=todo.length>=2&&pool.length>=4?2:0
    if(split)for(const p of nearest(pool,todo[1].f,split))pl.roles.set(p.id,todo[1].i)
    for(const p of pool)pl.roles.set(p.id,(todo[0]??F[0]).i)
   }
   let g;const seat=new Map(),now=world.now
   for(const p of bots){
    const o=F[pl.roles.get(p.id)??0],k=seat.get(o.i)??0;seat.set(o.i,k+1)
    const z=zoneOrder(p,o.spots[(k+p.id)%o.spots.length],o.f,o.f.r,o.look)
    // Prosecute: a fresh contact just outside a fort nobody is contesting. The guard nearest it goes after it
    // (within 16 m of the fort) while the others keep holding.
    if(d2(p,o.f)<o.f.r+16&&o.f.count[1-t]===0){
     const e=sq.intel.filter(e=>now-e.t<3&&d2(e,o.f)>o.f.r+1&&d2(e,o.f)<o.f.r+16).sort((a,b)=>d3(a,p)-d3(b,p))[0]
     if(e&&((g=bots.filter(q=>pl.roles.get(q.id)===o.i)).length<2||nearest(g,e,1)[0]===p))sq.orders.set(p.id,{goal:{x:e.x,y:e.y,z:e.z},hurry:true})
     else sq.orders.set(p.id,{...z,flank:!z.hold})
    }else sq.orders.set(p.id,{...z,flank:!z.hold})
   }
  },
  // Band Hill: everyone meets the band where it will be, then walks with it, spread along its route. When the other
  // team holds it, nobody trickles in alone: gather ~13 m out on the way in, then push together.
  hill(sq,bots,world,O){
   const H=O.hill,look={x:H.x,y:H.y+1.4,z:H.z},now=world.now,pl=sq.plan||={gather:null,push:0,stage:new Map()}
   if(H.owner===1-sq.t){
    if(pl.gather==null&&now>pl.push)pl.gather=now
    if(pl.gather!=null&&(bots.filter(p=>d2(p,H)<20).length>=Math.min(3,bots.length)||now-pl.gather>7)){pl.gather=null;pl.push=now+8}
   }else pl.gather=null
   pl.eta??=new Map()
   // Someone of ours is already on the band: two stay on it on opposite sides, the rest hold angles on it from
   // 8-12 m out, one sector each, so one firecracker can't take the squad. Re-dealt about once a second.
   const spread=H.count[sq.t]>0&&bots.length>2
   if(spread&&!(now-(pl.spT??-9)<1)){
    pl.spT=now
    const byD=[...bots].sort((a,b)=>d2(a,H)-d2(b,H)),hold=byD.slice(0,2),rest=byD.slice(2),ph=now*.05
    pl.sp=new Map()
    hold.forEach((p,k)=>{const a=ph+k*Math.PI,q=spot({x:H.x+Math.cos(a)*2.5,y:H.y,z:H.z+Math.sin(a)*2.5},q=>d2(q,H)<H.r-.5&&Math.abs(q.y-H.y)<1.5,1.5);pl.sp.set(p.id,{q:q||H,in:true,a})})
    const eye={x:H.x,y:H.y+1.2,z:H.z},taken=[]
    rest.forEach((p,k)=>{
     const a=ph+(k+.5)*TAU/rest.length
     for(const r of [10,8,12]){
      const q=spot({x:H.x+Math.cos(a)*r,y:H.y,z:H.z+Math.sin(a)*r},q=>d2(q,H)>7&&sees(q,eye)&&taken.every(t=>d2(t,q)>5),4)
      if(q){taken.push(q);pl.sp.set(p.id,{q,a});return}
     }
    })
   }
   if(!spread)pl.sp=null
   bots.forEach((p,i)=>{
    const sp=pl.sp?.get(p.id)
    if(sp){
     const out={x:H.x+Math.cos(sp.a)*14,y:H.y+1.4,z:H.z+Math.sin(sp.a)*14}
     sq.orders.set(p.id,sp.in?{...zoneOrder(p,sp.q,H,H.r,out,Infinity),hold:d2(p,H)<H.r-.5}:{goal:sp.q,look:out,hold:true,hurry:true})
     return
    }
    const far=d2(p,H),off=((i%5)-2)*1.3
    // Far off, aim where the band will be when we get there: run time by path (two passes at the intercept, redone
    // once a second), since the band's tour can be a wall away but half the map round.
    let lead=1.2
    if(far>H.r){
     let e=pl.eta.get(p.id)
     if(!e||now-e.t>1){let k=level.pathLength(p,H)/WALK;for(let n=0;n<2&&Number.isFinite(k);n++)k=level.pathLength(p,O.ahead(Math.min(15,k)))/WALK;e={t:now,k:Number.isFinite(k)?Math.min(15,k):Math.min(12,far/7)};pl.eta.set(p.id,e)}
     lead=Math.max(1.2,e.k-(now-e.t))
    }
    const goal=O.ahead(lead+off/O.march)
    let o=zoneOrder(p,goal,H,H.r,null,Infinity)
    if(pl.gather!=null&&!o.hold&&far>12){
     let s=pl.stage.get(p.id)
     if(!s||now-s.t>1){const q=along(poly(p,H),13);s={t:now,q:spot(q,()=>true,2)||q};pl.stage.set(p.id,s)}
     o={goal:s.q,look,hold:true,hurry:true}
    }else if(o.hold){const e=sq.intel.filter(e=>now-e.t<4).sort((a,b)=>d3(a,p)-d3(b,p))[0];o.look=e?{x:e.x,y:e.y+1.2,z:e.z}:facingOut(H,sq.t)}
    else o.look=look
    sq.orders.set(p.id,o)
   })
  },
  // Steal the Teddy: the carrier runs home (two escorts), our own teddy gets hunted back when taken or touched home
  // when dropped, two guard the stand, the rest go for theirs.
  teddy(sq,bots,world,O){
   const t=sq.t,M=O.teddies[t],E=O.teddies[1-t],{pl,due}=deal(sq,world,bots)
   const byId=id=>world.players.find(q=>q.id===id)
   const mate=world.players.find(q=>q.team===t&&q.alive!==false&&q.teddy===1-t),foe=M.state==='carried'?byId(M.carrier):null
   pl.guard??=ring(M.home,6,3);pl.posts??=posts(M.home);pl.look??=facingOut(M.home,t);pl.stage??=new Map();pl.push??=0
   if(due){
    pl.roles.clear()
    const pool=bots.filter(p=>p!==mate)
    if(foe)for(const p of nearest(pool,foe,3))pl.roles.set(p.id,'hunt')
    else if(M.state==='dropped')for(const p of nearest(pool,M,2))pl.roles.set(p.id,'fetch')
    if(mate)for(const p of nearest(pool,mate,Math.min(2,pool.length-1)))pl.roles.set(p.id,'escort')
    // One guard, two once enemies have been seen near the stand.
    const threat=sq.intel.some(e=>world.now-e.t<5&&d3(e,M.home)<25)
    for(const p of nearest(pool,M.home,Math.min((bots.length>=5?2:1)+(threat&&bots.length>=4?1:0),pool.length-(mate?0:1))))pl.roles.set(p.id,'guard')
    for(const p of pool)pl.roles.set(p.id,mate?'escort':'steal')
   }
   // Raids go in together: the thieves gather ~22 m short of the teddy, then push for 15 s.
   const thieves=bots.filter(p=>p!==mate&&(pl.roles.get(p.id)??'steal')==='steal')
   // Each raid takes two different lanes (direct or a side lane), never the one the last raid opened with, so the
   // thieves arrive from two sides at once. Thieves alternate between the two.
   const lanesFor=()=>{
    const vs=[null]
    for(let i=0;i<4&&vs.length<4&&thieves.length;i++){const v=sideVia(thieves[0],E);if(v&&vs.every(x=>!x||d2(x,v)>8))vs.push({...v})}
    const same=(u,v)=>!u&&!v||!!u&&!!v&&d2(u,v)<8,pick=vs.filter(v=>pl.lastA===undefined||!same(v,pl.lastA)),A=pick[R()*pick.length|0]??null,rest=vs.filter(v=>!same(v,A)),B=rest.length?rest[R()*rest.length|0]:A
    pl.lastA=A
    return new Map(thieves.map((p,i)=>[p.id,i%2?B:A]))
   }
   const stageOf=p=>{let s=pl.stage.get(p.id);if(!s||world.now-s.t>1){const v=pl.lane?.get(p.id),q=along(v?[...poly(p,v),...poly(v,E).slice(1)]:poly(p,E),22);s={t:world.now,q:spot(q,()=>true,2)||q};pl.stage.set(p.id,s)}return s.q}
   if(E.state==='home'&&world.now>pl.push){
    if(pl.gather==null){pl.gather=world.now;pl.lane=lanesFor()}
    const ready=thieves.filter(p=>d3(p,E)<26||d2(p,stageOf(p))<4).length
    if(ready>=Math.min(3,thieves.length)||world.now-pl.gather>10){pl.gather=null;pl.push=world.now+15}
   }else if(E.state!=='home')pl.gather=null
   let g=0
   for(const p of bots){
    const r=p===mate?'carry':pl.roles.get(p.id)??'steal'
    let o
    if(r==='carry'){
     const near=d2(p,M.home)<6
     o=M.state==='home'||!near?{goal:M.home,hurry:true,retreat:true}:{goal:M.home,look:pl.look,hold:true}
    }else if(r==='hunt'&&foe)o={goal:{x:foe.x,y:foe.y,z:foe.z},hurry:true,retreat:d3(p,foe)>12,flank:true}
    else if(r==='fetch'&&M.state==='dropped')o={goal:{x:M.x,y:M.y,z:M.z},hurry:true,retreat:true}
    else if((r==='escort'||r==='hunt'||r==='fetch')&&mate){
     const a=(mate.yaw||0)+Math.PI+(g++%2?-.8:.8),f={x:mate.x+Math.sin(a)*2.5,y:mate.y,z:mate.z-Math.cos(a)*2.5}
     o={goal:spotNear(f,mate),hurry:d2(p,mate)>4,follow:true}
    }else if(r==='guard'&&pl.posts.length){
     // Guards hold different angles on the stand (re-dealt every ~25 s, the first toward the freshest contact near it).
     if(world.now-(pl.gT??-99)>25){
      pl.gT=world.now;pl.gp=new Map()
      const e=sq.intel.filter(e=>world.now-e.t<6&&d3(e,M.home)<30).sort((a,b)=>b.t-a.t)[0],free=[...pl.posts].sort(()=>R()-.5)
      if(e)free.sort((a,b)=>Math.abs(wrap(a.a-Math.atan2(e.z-M.home.z,e.x-M.home.x)))-Math.abs(wrap(b.a-Math.atan2(e.z-M.home.z,e.x-M.home.x))))
      for(const q of bots)if(pl.roles.get(q.id)==='guard'&&free.length)pl.gp.set(q.id,free.shift())
     }
     const s=pl.gp?.get(p.id)||pl.posts[p.id%pl.posts.length]
     o={goal:s,look:{x:s.x+Math.cos(s.a)*12,y:s.y+1.4,z:s.z+Math.sin(s.a)*12},hold:true,hurry:true}
    }else if(r==='guard'||r==='hunt'||r==='fetch'){const s=pl.guard[p.id%pl.guard.length];o={goal:s,look:pl.look,hold:true,hurry:true}}
    else if(E.state==='carried')o={goal:M.home,look:pl.look,hold:true}
    else if(pl.gather!=null&&d3(p,E)>26){const s=stageOf(p);o={goal:s,look:{x:E.x,y:E.y+1.4,z:E.z},hold:true,hurry:true}}
    else o={goal:{x:E.x,y:E.y,z:E.z},hurry:true,retreat:d3(p,E)<25,via:pl.lane?.get(p.id)||undefined}
    sq.orders.set(p.id,o)
   }
  }
 }

 // Adaptation, once per round from world.lastWin (the team that won the round just played):
 //  attackers score each play's wins this side; defenders remember where plants landed and whether a rotation
 //  of theirs was a fake (then they want three contacts, not two, before leaving a site for a while).
 function learn(sq,world){
  const pl=sq.plan
  if(!pl||world.lastWin==null||pl.learned)return
  pl.learned=true
  const won=world.lastWin===sq.t
  if(pl.side==='atk'){const s=(sq.astats||={})[pl.play]||={n:0,w:0};s.n++;s.w+=won}
  if(pl.side==='def'){
   sq.hot=(sq.hot||[0,0]).map(v=>v*.6)
   if(pl.plantSite!=null)sq.hot[pl.plantSite]+=1
   if(pl.rotTo!=null&&pl.plantSite!=null&&pl.rotTo!==pl.plantSite)sq.burned=2
   else if(sq.burned)sq.burned--
  }
 }

 // Attack plays (one a round; the weights follow each play's results this half, harder for disciplined teams):
 //  exec     everyone stages on one lane and hits the site together behind a flash and a smoke
 //  split    two groups stage on two lanes into the same site and go at the same time
 //  fake     one or two show up at the other site with noise and utility; the rest hit the real site ~5 s later
 //  default  two take mid for information, the rest spread to both sites; then call the lighter site and collapse
 // Any play but the fake may send a lurker: quiet at the other site, then onto the defenders' rotation path.
 const PLAYS={exec:1,split:.8,fake:.7,default:.8}
 function choosePlay(sq,n,carrier){
  const st=sq.astats||={},w={}
  let tot=0
  for(const k in PLAYS){
   if(k!=='exec'&&(n<4||k==='fake'&&!carrier||k==='default'&&!geo.mid))continue
   const s=st[k]||{n:0,w:0}
   tot+=w[k]=PLAYS[k]*(2*(s.w+1)/(s.n+2))**(1+2*S.disc)
  }
  let r=R()*tot
  for(const k in w)if((r-=w[k])<=0)return k
  return 'exec'
 }
 // A spot on the path from site a toward site b, 40% of the way: behind the defenders who rotate along it.
 function flankOf(a,b){
  const pts=poly(a,b),len=pts.slice(1).reduce((s,q,i)=>s+d3(pts[i],q),0),q=along(pts,len*.6)
  const back=along(pts,Math.min(len,len*.6+6))
  return {...(spot(q)||q),look:{x:back.x,y:back.y+1.4,z:back.z}}
 }

 function attack(sq,bots,world){
  const now=world.now,B=world.bomb||{}
  const pl=sq.plan||=(()=>{
   // Pick the site the team has seen fewer defenders at (memory across rounds), with a coin flip.
   const mem=sq.mem||=[0,0],site=R()<.5+.15*Math.sign(mem[1]-mem[0])?0:1
   const carrier=bots.find(p=>p.hasBomb)
   let play=choosePlay(sq,bots.length,carrier)
   if(play==='split'&&geo.sites[site].lanes.length<2)play='exec'
   // Roles are fixed by id for the round (a teammate dying doesn't reshuffle them); the carrier always goes main.
   const role=new Map(bots.map(p=>[p.id,'main'])),spare=bots.filter(p=>p!==carrier)
   const take=k=>{const p=spare.pop();if(p)role.set(p.id,k)}
   if(play==='fake'){take('fake');if(bots.length>=5)take('fake')}
   else if(bots.length>=4&&R()<.25+.25*S.disc)take('lurk')
   if(play==='split')spare.forEach((p,i)=>{if(i%2===0)role.set(p.id,'split')})
   if(play==='default'){take('mid');take('mid');spare.forEach((p,i)=>{if(i%2===0)role.set(p.id,'other')})}
   const A='AB'[site],O='AB'[site^1],lurk=[...role.values()].includes('lurk')
   const call={exec:`${A} together`,split:`Split ${A}, two ways in`,fake:`Fake ${O}, real hit ${A}`,default:'Default, two take mid'}[play]
   say(world,sq,'plan',call+(lurk?`, one lurking ${O}`:''))
   return {side:'atk',site,play,role,phase:play==='default'?'default':'stage',wait0:null,execT:0,fakeT:null,switched:false,seen:[0,0],adapt:R()<S.disc}
  })()
  if(B.planted&&pl.phase!=='post'){pl.phase='post';pl.site=siteOf(B);say(world,sq,'post',`Planted ${'AB'[pl.site]}, play the clock`)}
  const role=p=>pl.role.get(p.id)??'main'
  if(pl.phase==='default'){
   // Mid control and spread: call the site with fewer defenders seen once the info is in, or on the clock.
   const late=(world.roundTime??99)<55||now-sq.t0>20+S.wait*.5
   for(const i of [0,1])pl.seen[i]=Math.max(pl.seen[i],near(sq,geo.sites[i].C,16,3,now))
   if(late||pl.seen[0]+pl.seen[1]>=2&&now-sq.t0>10){
    pl.site=pl.seen[0]===pl.seen[1]?pl.site:pl.seen[0]<pl.seen[1]?0:1
    pl.phase='exec';pl.execT=now;say(world,sq,'go',`Go ${'AB'[pl.site]}! Collapse`)
   }
  }
  // Half the plans take the short way in; the rest pick one of the other lanes. A split's second group takes another.
  const G=geo.sites[pl.site],name='AB'[pl.site],O=geo.sites[pl.site^1]
  const L=pl.L&&G.lanes.includes(pl.L)?pl.L:pl.L=G.lanes.length>1&&R()<.5?G.lanes[1+(R()*(G.lanes.length-1)|0)]:G.lanes[0]
  const L2=pl.L2&&G.lanes.includes(pl.L2)&&pl.L2!==L?pl.L2:pl.L2=G.lanes.find(l=>l!==L)||L
  const laneOf=p=>role(p)==='split'?L2:L,useVia=pl.play!=='default'
  // Index within each role group, by id.
  const idx=new Map(),count={}
  for(const p of bots){const r=role(p),k=count[r]||0;idx.set(p.id,k);count[r]=k+1}
  for(const i of [0,1])pl.seen[i]=Math.max(pl.seen[i],near(sq,geo.sites[i].C,16,3,now))
  if(pl.phase==='stage'){
   const seen=near(sq,G.C,18,6,now)
   if(!pl.switched&&pl.adapt&&(pl.play==='exec'||pl.play==='split')&&seen>=3&&(world.roundTime??99)>45){
    pl.switched=true;pl.site^=1;pl.wait0=null;pl.L=pl.L2=null
    say(world,sq,'switch',`Stacked ${name}, swing ${'AB'[pl.site]}`);return attack(sq,bots,world)
   }
   const stagers=bots.filter(p=>role(p)==='main'||role(p)==='split')
   const at=stagers.filter(p=>d2(p,stageOf(laneOf(p),idx.get(p.id)))<3.5).length
   if(at&&pl.wait0==null)pl.wait0=now
   const late=(world.roundTime??99)<45||now-sq.t0>32+S.wait
   let go=at>=stagers.length||pl.wait0!=null&&now-pl.wait0>S.wait||late
   if(pl.play==='fake'){
    // The fake starts once its players are in place; the real hit goes ~5 s later, rotation time, on our own clock.
    const fakers=bots.filter(p=>role(p)==='fake')
    if(pl.fakeT==null&&fakers.length&&(fakers.every(p=>d2(p,stageOf(O.lanes[0],idx.get(p.id)))<4)||now-sq.t0>20||late)){
     pl.fakeT=now;pl.fakePush=fakers.map((p,i)=>{const q=along(O.lanes[0].pts,6+3*i);return spot(q)||q})
     say(world,sq,'fake',`Making noise ${'AB'[pl.site^1]}, ${name} get ready`)
    }
    go=late||(pl.fakeT!=null?now>=pl.fakeT+5:!fakers.length&&go)
   }
   if(go){pl.phase='exec';pl.execT=now;say(world,sq,'go',`Go ${name}! Go go go`)}
  }
  const carrier=bots.find(p=>p.hasBomb)
  let k=0,j=0,flash=null,smoke=null
  for(const p of bots){
   const r=role(p),i=idx.get(p.id),Lp=laneOf(p),up=c=>({...c,y:c.y+1.4})
   let o
   if(r==='fake'&&p!==carrier){
    const st=stageOf(O.lanes[0],i)
    if(pl.fakeT==null)o={goal:st,look:up(O.C),hold:true,hurry:true}
    else if(now<pl.fakeT+4){
     o={goal:pl.fakePush[i%pl.fakePush.length],look:up(O.C),hurry:true}
     const n=p.weapons?.nades?.[0]
     if(n)o.util={kind:n,at:O.C,key:'k'+sq.round+'-'+p.id}
    }else o={goal:st,look:up(O.C),hold:true}// then lurk where the fake was
   }else if(r==='lurk'&&p!==carrier){
    if(pl.phase!=='exec'&&pl.phase!=='post'||now<pl.execT+6)o={goal:stageOf(O.lanes[0],0),look:up(O.C),hold:true}
    else{pl.flank||=flankOf(O.C,G.C);o={goal:pl.flank,look:pl.flank.look,hold:pl.phase==='post',hurry:pl.phase==='exec'}}
   }else if(pl.phase==='default'&&p!==carrier&&r==='mid'){
    o={goal:geo.midSpots[i%geo.midSpots.length],look:geo.midLook,hold:true,hurry:true}
   }else if(pl.phase==='default'){
    const T=r==='other'?O:G
    o={goal:stageOf(T.lanes[0],i),look:up(T.C),hold:true,hurry:true}
   }else if(pl.phase==='stage')o={goal:stageOf(Lp,i),look:up(G.C),hold:true,hurry:true}
   else if(pl.phase==='exec'&&p===carrier){
    // The carrier trails the entry, then plants while the rest cover.
    o=useVia&&now-pl.execT<1.5?{goal:stageOf(Lp,i),look:G.C,hurry:true}:{goal:G.C,hurry:true,plant:true,via:useVia?Lp.via:null}
   }else{
    const s=G.post[k++%G.post.length]
    o={goal:s,look:s.look,hold:pl.phase==='post',post:pl.phase==='post',hurry:pl.phase==='exec',via:pl.phase==='exec'&&useVia?Lp.via:null}
    // After the plant, half the team plays from outside the site where it can still see the bomb.
    if(pl.phase==='post'&&j++%2&&B.planted){
     const bomb={x:B.x,y:B.y+.6,z:B.z}
     pl.watch??=[...ups.filter(q=>d2(q,bomb)<30),...L.stages,...G.post].filter(q=>sees(q,bomb))
     const w=pl.watch[(j>>1)%Math.max(1,pl.watch.length)]
     if(w)o={goal:w,look:bomb,hold:true,post:true}
    }
    if(pl.phase==='exec'&&now-pl.execT<3){
     const n=p.weapons?.nades||[]
     if(!flash&&n.includes('flashcap')){o.util=flash={kind:'flashcap',at:G.C,key:'f'+sq.round+pl.site};pl.flasher??=p.id}
     else if(!smoke&&n.includes('talc'))o.util=smoke={kind:'talc',at:G.smoke,key:'s'+sq.round+pl.site}
     if(i>0&&useVia)o.delay=pl.execT+.35*i // stagger each group's entry so the doorway doesn't jam
    }
    // Entry waits for our own flash to pop (the thrower aims first, everyone else holds the stage).
    if(pl.phase==='exec'&&!o.util&&now-pl.execT<4){
     if(pl.flasher&&now-pl.execT<.8||sq.flash&&now<sq.flash.until)o.delay=Math.max(o.delay||0,sq.flash?.until??pl.execT+.8)
    }
   }
   sq.orders.set(p.id,o)
  }
  // Last seconds of the fuse: get out of the blast (main.js BLAST=9 kills, hurts out to ~16 m), unless a defuse
  // still has to be stopped.
  const fuse=B.fuse??40
  if(B.planted&&(fuse<5&&B.defuser==null||fuse<2.5))for(const p of bots)if(d3(p,B)<20)sq.orders.set(p.id,{goal:G.save,hurry:true,retreat:true})
  // The bomb's drop spot is known to attackers; the nearest one fetches it.
  if(B.dropped&&!B.planted&&bots.length){
   const p=bots.reduce((a,q)=>d3(q,B)<d3(a,B)?q:a)
   sq.orders.set(p.id,{goal:{x:B.x,y:B.y,z:B.z},hurry:true})
   say(world,sq,'drop',`Bomb down ${level.callout(B.x,B.y,B.z)}`)
  }
 }
 const stageOf=(L,i)=>L.stages[i%L.stages.length]

 function defend(sq,bots,world){
  const now=world.now,B=world.bomb||{}
  const pl=sq.plan||=(()=>{
   // Pistol round: no mid player, both sites stacked for a crossfire (pistols lose the long mid duel anyway).
   // `shift` rotates who takes which hold spot, so last round's firecracker spot isn't this round's.
   const pistol=!world.players.some(q=>q.team===sq.t&&q.weapons?.primary)
   // Where the attackers keep planting gets a third player (mid's, or the quiet site's second).
   const hot=sq.hot||[0,0],h=hot[0]>hot[1]?'A':'B',c=h==='A'?'B':'A'
   const stack=!pistol&&bots.length>=4&&Math.abs(hot[0]-hot[1])>=1&&R()<.4+.5*S.disc
   const order=pistol?['A','B','A','B',R()<.5?'A':'B']:stack?(geo.midHold?[h,c,h,'mid',h]:[h,c,h,h,c]):geo.midHold?['A','B','mid','A','B']:['A','B'],roles=new Map()
   bots.forEach((p,i)=>roles.set(p.id,order[i%order.length]))
   if(stack)say(world,sq,'stack',`They keep hitting ${h}, three of us there`)
   return {side:'def',roles,focus:null,focusT:0,retake:null,shift:R()<.5?0:1,up:R()<.5,rotTo:null,plantSite:null}
  })()
  // Info: two or more attackers seen near a site, a plant heard, or the bomb announced planted.
  if(B.planted){
   const si=siteOf(B);pl.plantSite=si
   if(!pl.retake||pl.focus!==si){pl.focus=si;pl.retake={t:now,go:false};say(world,sq,'retake',`Bomb on ${'AB'[si]}, group up and retake`)}
  }else{
   for(const e of world.heard||[])if(e.kind==='plant'&&e.team!==sq.t&&e.t>=sq.t0&&bots.some(p=>d3(p,e)<EARS.plant*S.hear)){
    note(sq,{...e,id:'plant'},now)
    const si=d2(e,level.sites[0])<d2(e,level.sites[1])?0:1
    if(pl.focus!==si){pl.focus=si;pl.focusT=now;say(world,sq,'plantHeard',`Planting ${'AB'[si]}! Rotate`)}
   }
   // Early info: contacts (seen = 1, heard = .5) on a path that clearly leads to one site. Path lengths are
   // cached per contact; the 2-1-2 starts rotating before the execute lands, not after.
   const lean=[0,0]
   for(const e of sq.intel){
    if(now-e.t>5)continue
    if(!e.sd||d2(e,e.sdAt)>2){e.sd=level.sites.map(s=>level.pathLength(e,s));e.sdAt={x:e.x,z:e.z}}
    const [a,b]=e.sd,w=e.id==null?.5:1
    if(a<45&&a<.7*b)lean[0]+=w;else if(b<45&&b<.7*a)lean[1]+=w
   }
   for(const si of [0,1]){
    const n=Math.max(near(sq,geo.sites[si].C,20,4,now),Math.floor(lean[si]))
    // Burned by a fake recently: wait for a third contact before leaving the other site.
    const need=sq.burned?3:2
    if(n>=need&&lean[si^1]<need){if(pl.focus!==si)say(world,sq,'rot'+si,`${n} going ${'AB'[si]}! Rotating ${'AB'[si]}`);pl.focus=si;pl.focusT=now;pl.rotTo??=si}
   }
   if(pl.focus!=null&&now-pl.focusT>15)pl.focus=null
  }
  const role=p=>pl.roles.get(p.id)??'AB'[p.id%2]
  const holdOf=(G,j)=>{const s=G.hold[j%G.hold.length];return {goal:s,look:s.look,hold:true}}
  if(pl.retake){
   const si=pl.focus,G=geo.sites[si],r=pl.retake,bomb={x:B.x,y:B.y,z:B.z}
   const need=Math.max(...bots.map(p=>p.kit?3.5:7),3.5)
   const travel=level.pathLength(G.gather,bomb)/5.5
   // Save when the retake is hopeless by the kill feed (1v3+, 2v5 without a kit) or the clock: keep the guns.
   const alive=q=>q.alive!==false,n=world.players.filter(q=>q.team===sq.t&&alive(q)).length
   const m=world.players.filter(q=>q.team!==sq.t&&alive(q)).length,fuse=B.fuse??40
   const close=Math.min(...bots.map(p=>d3(p,bomb))),best=bots.some(p=>p.kit)?3.5:7
   if(!r.save&&bots.length&&(n===1&&m>=3||n===2&&m>=5&&best>4||fuse<best+close/6)){r.save=true;say(world,sq,'save',"Can't make it, save!")}
   if(r.save){for(const p of bots)sq.orders.set(p.id,{goal:G.save,look:{...G.C,y:G.C.y+1.4},hurry:true,retreat:d3(p,bomb)<20});return}
   if(!r.go){
    const ready=bots.filter((p,i)=>d2(p,G.gathers[i%G.gathers.length])<7||d3(p,bomb)<12).length
    if(ready>=bots.length||(B.fuse??40)<need+travel+4){r.go=true;r.goT=now;say(world,sq,'retakeGo','Retake now!')}
   }
   // One defuser, kept until it drops (no swapping as the others walk past the bomb).
   let kit=bots.find(p=>p.id===(B.defuser??r.kit))
   if(!kit){kit=[...bots].sort((a,b)=>d3(a,bomb)-(a.kit?3:0)-(d3(b,bomb)-(b.kit?3:0)))[0];if(r.go)r.kit=kit?.id}
   // One flash, from the gather point (well clear of the bomb): the pushers hold until it pops, facing away.
   const fl=r.go&&now-r.goT<2.5&&bots.find(p=>p!==kit&&p.weapons?.nades?.includes('flashcap')&&d3(p,bomb)>12)
   let k=0
   for(const [i,p] of bots.entries()){
    let o
    if(!r.go)o=d3(p,bomb)<12?{goal:{x:p.x,y:p.y,z:p.z},look:bomb,hold:true}:{goal:G.gathers[i%G.gathers.length],look:{...bomb,y:bomb.y+1.2},hurry:true}
    else if(p===kit)o={goal:bomb,look:bomb,hurry:true,defuse:true}
    else{const s=G.hold[k++%G.hold.length];o={goal:s,look:s.look,hurry:true}}
    if(p===fl)o.util={kind:'flashcap',at:bomb,key:'r'+sq.round}
    else if(r.go)o.delay=Math.max(fl?r.goT+1:0,sq.flash&&now<sq.flash.until?sq.flash.until:0)
    sq.orders.set(p.id,o)
   }
   return
  }
  const seat=new Map()
  for(const p of bots){
   const r=role(p),j=seat.get(r)??0;seat.set(r,j+1)
   const G0=geo.sites[r==='A'?0:1]
   // Some rounds the site's second player takes the upper-floor spot (never rotators or the retake).
   let o=r==='mid'?{goal:geo.midHold,look:geo.midHold.look,hold:true,mid:true}:pl.up&&j===1&&G0.up?{goal:G0.up,look:G0.up.look,hold:true}:holdOf(G0,j+pl.shift)
   if(pl.focus!=null&&r!=='AB'[pl.focus]){
    // Rotate; a disciplined team leaves its first anchor on the quiet site. Into a site that is already
    // overrun, rotators wait at the retake point instead of walking in one by one.
    const anchor=r!=='mid'&&j===0&&(S.disc>.9||sq.burned>0),G=geo.sites[pl.focus]
    const lost=near(sq,G.C,20,4,now)>=3||!bots.some(q=>role(q)==='AB'[pl.focus])
    const k=seat.get('rot')??0
    if(!anchor){o=lost?{goal:G.gather,look:{...G.C,y:G.C.y+1.4},hold:true,hurry:true}:{...holdOf(G,2+k),hurry:true};seat.set('rot',k+1)}
   }
   sq.orders.set(p.id,o)
  }
 }

 // TDM: pairs/trios. The leader hunts the freshest team intel (or patrols); the rest follow and trade.
 function groups(sq,bots,world){
  const now=world.now,pl=sq.plan||={t:-99,groups:[],patrol:new Map()}
  if(now-pl.t>5||pl.groups.some(g=>g[0].alive===false)){
   pl.t=now;pl.groups=[]
   const sizes=bots.length<=3?[bots.length]:bots.length===4?[2,2]:[3,...Array(Math.ceil((bots.length-3)/2)).fill(2)]
   let i=0
   for(const n of sizes){const g=bots.slice(i,i+n);i+=n;if(g.length)pl.groups.push(g)}
  }
  for(const [gi,g] of pl.groups.entries()){
   const live=g.filter(p=>p.alive!==false),L=live[0]
   if(!L)continue
   const intel=sq.intel.filter(e=>now-e.t<8).sort((a,b)=>d3(a,L)-(now-a.t)*3-(d3(b,L)-(now-b.t)*3))[0]
   let goal=intel&&{x:intel.x,y:intel.y,z:intel.z}
   if(!goal){
    let pt=pl.patrol.get(gi)
    if(!pt||d2(L,pt)<4||now-pt.t>18){pt={...patrol(),t:now};pl.patrol.set(gi,pt)}
    goal=pt
   }
   sq.orders.set(L.id,{goal,hurry:!intel,flank:true})
   live.slice(1).forEach((p,j)=>{
    const a=(L.yaw||0)+Math.PI+(j?-.7:.7),f={x:L.x+Math.sin(a)*2.5,y:L.y,z:L.z-Math.cos(a)*2.5}
    sq.orders.set(p.id,{goal:spotNear(f,L),hurry:d2(p,L)>5,follow:true})
   })
  }
 }
 const spotNear=(f,L)=>level.groundAt(f.x,f.z,L.y+.3)>L.y-.4&&level.clear({...L,crouch:0},{...f,crouch:0})?f:{x:L.x,y:L.y,z:L.z}

 // ---- per bot ----
 const brain=()=>({target:null,lkp:null,react:0,need:0,ex:0,ey:0,head:false,cs:false,crouchy:false,scan:R()*.12,hp:null,fear:0,
  heardT:-Infinity,nNear:0,anchor:null,anchorT:0,unstick:0,ux:0,uz:0,sT:0,sd:1,burst:0,nVis:0,throw:null,awayYaw:0,utilKey:null,utilTry:null,utilGo:false,nadeT:0,
  wander:null,away:0,inSite:0,round:null,dead:false,lost:0,fall:0,fallO:null,
  seen:new Map(),trapOk:0,trapStuck:0,nRew:null,useAt:0,stkT:0,planeT:0})
 const smoked=(p,q,world)=>{
  for(const s of world.smokes||[]){
   if(s.until!=null&&s.until<world.now)continue
   const a={x:p.x,y:eyeY(p),z:p.z},b={x:q.x,y:q.y+1.2,z:q.z}
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=dx*dx+dy*dy+dz*dz||1
   const t=clamp(((s.x-a.x)*dx+(s.y+1-a.y)*dy+(s.z-a.z)*dz)/L,0,1)
   if(Math.hypot(a.x+dx*t-s.x,a.y+dy*t-s.y-1,a.z+dz*t-s.z)<(s.r??4)*.85)return true
  }
  return false
 }
 const visible=(p,q,world)=>level.clear(p,q)&&!smoked(p,q,world)
 function remember(b,pt,now){b.lkp={x:pt.x,y:pt.y,z:pt.z,t:now}}
 function acquire(p,b,q,now){
  const a=Math.abs(wrap(yawTo(p,q)-(p.yaw||0)))
  const expected=b.lkp&&now-b.lkp.t<4&&d2(b.lkp,q)<5
  // Crosshair placement: an enemy walking into a held, still angle is answered fastest.
  const placed=a<.2&&Math.hypot(p.vx||0,p.vz||0)<1.5
  b.target=q;b.react=0
  b.need=S.react*(placed?.45:expected?.6:.8+.4*R())+a*.12
  // A moving target throws the first shot off too.
  const m=S.err*(placed?.5:1+Math.min(1.5,a*.8))*(.6+.8*R())*(1+Math.min(1,Math.hypot(q.vx||0,q.vz||0)/5)),th=R()*TAU
  b.ex=Math.cos(th)*m;b.ey=Math.sin(th)*m*.6
  b.head=R()<S.head;b.cs=R()<S.cs;b.crouchy=R()<S.crouch
 }
 function sense(p,world,b,sq,dt){
  const now=world.now,blind=(p.blind||0)>.5
  // Getting hit tells you roughly where from.
  if(b.hp!=null&&p.hp<b.hp){
   // Seen shooter: about where he is; unseen (nade, through smoke): a rough direction only.
   const k=world.players.find(q=>q.id===p.lastHurtBy)
   if(k&&k.team!==p.team){const n=level.clear(p,k)?2:Math.min(8,d3(p,k)*.25);remember(b,{x:k.x+(R()-.5)*n,y:k.y,z:k.z+(R()-.5)*n},now)}
  }
  // Fear (0..1): hits, a teammate going down nearby and being outnumbered raise it, time lowers it. Rookies panic most.
  if(b.hp!=null&&p.hp<b.hp)b.fear=Math.min(1,b.fear+(b.hp-p.hp)/100*1.2*S.fear)
  b.fear=Math.max(0,b.fear-dt*.12)
  if(b.fear>.65&&!b.scared&&sq&&mode!=='dm')say(world,sq,'fear'+p.id,'Need backup!')
  b.scared=mode!=='de'&&b.fear>.65
  b.hp=p.hp
  if(b.target&&(b.target.alive===false||blind||!visible(p,b.target,world))){remember(b,b.target,now);b.lost=now;b.target=null}
  if((b.scan-=dt)<=0&&!blind){
   b.scan=.1+R()*.05
   let best=null,bs=Infinity;b.nVis=0;b.nNear=0
   for(const q of world.players){
    if(q===p||q.alive===false||q.team===p.team)continue
    const d=d3(p,q),a=Math.abs(wrap(yawTo(p,q)-(p.yaw||0)))
    if(d>80||a>S.fov/2&&d>4&&q!==b.target||!visible(p,q,world))continue
    b.nVis++;if(d<25)b.nNear++
    if(sq&&mode!=='dm')note(sq,q,now)
    const s=d+a*12-(q===b.target?12:0)-(q.hasBomb?4:0)
    if(s<bs){bs=s;best=q}
   }
   if(b.nVis>1&&b.nVis>world.players.filter(q=>q!==p&&q.team===p.team&&q.alive!==false&&d3(p,q)<15).length+1)b.fear=Math.min(1,b.fear+.04*S.fear)
   if(best&&best!==b.target)acquire(p,b,best,now)
  }
  for(const e of world.heard||[]){
   if(e.t<=b.heardT)continue
   if(e.team===p.team||e.id===p.id)continue
   const d=d3(p,e),r=(EARS[e.kind]??20)*S.hear*(Math.abs(e.y-p.y)>2.5?.7:1)
   if(d>r)continue
   const n=Math.min(4,d*.1)
   remember(b,{x:e.x+(R()-.5)*n,y:e.y,z:e.z+(R()-.5)*n},now)
   if(sq)note(sq,{id:null,...b.lkp},now)
  }
  for(const e of world.heard||[])if(e.t>b.heardT)b.heardT=e.t
  // DM has no squad blackboard: my own plane points me at the nearest enemy.
  if(mode==='dm'&&now>b.planeT&&world.planes?.some(o=>o.team===p.team)){
   b.planeT=now+1
   const k=world.players.filter(q=>q.team!==p.team&&q.alive!==false).sort((x,y)=>d3(x,p)-d3(y,p))[0]
   if(k&&!b.target)remember(b,k,now)
  }
  // Enemy jack traps I have had a look at (in my view, in the open, not behind talc); I only know these.
  if(!blind)for(const t of world.traps||[]){
   if(t.kind!=='jack'||t.owner.team===p.team||t.t<=0||b.seen.has(t))continue
   const d=d3(p,t),a=Math.abs(wrap(yawTo(p,t)-(p.yaw||0)))
   if(d<30&&(a<S.fov/2||d<4)&&level.canSee(p,{x:t.x,y:t.y+.3,z:t.z})&&!smoked(p,{x:t.x,y:t.y-.9,z:t.z},world))b.seen.set(t,now)
  }
  // Fresh team callouts close by become my last-known position too.
  if(sq&&!b.target)for(const e of sq.intel)if(now-e.t<2&&(!b.lkp||e.t>b.lkp.t+1)&&d3(e,p)<30)remember(b,e,e.t)
 }
 function turn(p,inp,yaw,pitch,dt,rate=S.turn){
  const m=rate*dt,y0=p.yaw||0,p0=p.pitch||0
  inp.yaw=y0+clamp(wrap(yaw-y0),-m,m)
  inp.pitch=clamp(p0+clamp(pitch-p0,-m,m),-1.3,1.3)
  return Math.abs(wrap(yaw-inp.yaw))+Math.abs(pitch-inp.pitch)
 }
 function face(p,inp,pt,dt,rate){
  const hd=Math.max(.5,d2(p,pt))
  return turn(p,inp,yawTo(p,pt),Math.atan2((pt.y??eyeY(p))-eyeY(p),hd)*.8,dt,rate)
 }
 const has=(p,id)=>{const a=p.ammo?.[id];return !!(id&&a&&a.mag+a.reserve>0)}
 function slotFor(p,q){
  const pr=p.weapons?.primary,pi=p.weapons?.pistol
  if(has(p,pr)){
   // Empty mag mid-fight: the pistol is faster than a reload.
   if(q&&p.ammo[pr].mag===0&&p.ammo[pi]?.mag>0&&d3(p,q)<20)return 'pistol'
   return 'primary'
  }
  return 'pistol'
 }
 // Out of ammo everywhere: fight with the quick punch (inp.punch) instead of a gun.
 const unarmed=p=>!has(p,p.weapons?.primary)&&!has(p,p.weapons?.pistol)
 function lob(p,pt){
  const hd=Math.hypot(pt.x-p.x,pt.z-p.z),dh=pt.y-eyeY(p),ux=(pt.x-p.x)/(hd||1),uz=(pt.z-p.z)/(hd||1),o={x:p.x,y:eyeY(p),z:p.z}
  // Arcs that land on the point, best first; the first that clears ceilings and rails on the way (a bridge over the
  // door bounces a lob straight back), else none: no throw.
  const arcs=[]
  for(let a=-.35;a<1.1;a+=.03){
   const vx=14*Math.cos(a),vy=14*Math.sin(a)+2.4,t=hd/vx
   arcs.push({a,vx,vy,t,e:Math.abs(vy*t-9.5*t*t-dh)+a*.3})
  }
  arcs.sort((x,y)=>x.e-y.e)
  const at=(c,k)=>{const t=c.t*k;return {x:o.x+ux*c.vx*t,y:o.y+c.vy*t-9.5*t*t,z:o.z+uz*c.vx*t}}
  const best=arcs.slice(0,12).find(c=>[.25,.5,.75,.95].every((k,i,ks)=>level.ray(i?at(c,ks[i-1]):o,at(c,k),true)>=1))
  return best?{yaw:yawTo(p,pt),pitch:best.a}:null
 }
 // Farthest visible point toward `to` along the route (so nades fly through doorways, not into walls).
 function throwPoint(p,to){
  const pts=poly(p,to);let best=null,acc=0
  for(let i=1;i<pts.length;i++){
   acc+=d3(pts[i-1],pts[i]);if(acc>26)break
   const q={x:pts[i].x,y:pts[i].y+1,z:pts[i].z}
   if(level.canSee(p,q))best=q
  }
  return best
 }
 const go=(inp,x,z)=>{const l=Math.hypot(x,z);inp.move=l>1e-6?{x:x/l,z:z/l}:{x:0,z:0}}
 const move=(inp,x,z)=>{const l=Math.hypot(x,z);inp.move=l>1?{x:x/l,z:z/l}:{x,z}}

 function think(p,world,dt){
  const b=p.brain||=brain(),inp=p.input||={},now=world.now
  level.setTime?.(now)
  if(b.round!==world.round){Object.assign(b,brain(),{round:world.round});b.heardT=now}
  Object.assign(inp,{fire:false,punch:false,jump:false,use:false,reload:false,throw:false,crouch:false,aim:false,move:{x:0,z:0}})
  if(p.alive===false){b.dead=true;b.target=null;return}
  if(b.dead)Object.assign(b,brain(),{round:world.round,heardT:now})
  const sq=mode==='dm'?null:squads.get(p.team)
  let o=sq?.orders.get(p.id)||null
  if(b.fall>now)o=b.fallO
  else if(geo&&o?.hold&&p.team!==world.attack&&!world.bomb?.planted&&(o.mid?b.nVis:b.nNear)>=2&&b.nNear>1+world.players.filter(q=>q!==p&&q.team===p.team&&q.alive!==false&&d3(q,p)<10).length-(o.mid?2:0)){
   // Alone against two or more: break line of sight toward the retake point and call it.
   const G=geo.sites.reduce((a,g)=>d2(g.C,p)<d2(a.C,p)?g:a)
   b.fall=now+4;b.fallO=o={goal:G.gather,look:G.C,hurry:true,retreat:true}
   say(world,sq,'fall'+p.id,`Too many ${level.callout(p.x,p.y,p.z)}, falling back`)
  }
  if(world.buyTime>0){shop(p,world,b,sq);inp.slot=slotFor(p,null);return}
  sense(p,world,b,sq,dt)
  inp.slot=slotFor(p,b.target)
  streaks(p,world,b)
  const held=unarmed(p)?'glove':p.weapons?.[inp.slot]
  const q=b.target&&d3(p,b.target)<=(REACH[held]??45)?b.target:null
  const fl=sq?.flash
  // Near where it should pop, or near the thrower in case it comes back off a wall: look away.
  if(fl&&now<fl.until&&b.away<fl.until&&(d3(p,fl)<WEAPONS.flashcap.radius+6||d3(p,fl.from)<WEAPONS.flashcap.radius)){b.away=fl.until;b.awayYaw=yawTo(fl,p)}
  if(b.throw)throwing(p,world,b,inp,dt)
  else if(!objective(p,world,b,inp,dt,o,q)){
   if(q)fight(p,q,b,world,inp,dt,o)
   else roam(p,b,world,inp,dt,o)
  }
  dodge(p,world,b,inp,now,dt)
  unstick(p,b,inp,now,dt)
  avoidTraps(p,b,world,inp,dt)
  beltSteer(level,p)
 }

 // Live grenades (world.nades). A bot notices one it can see, or that lands within 4 m, and reacts after its
 // reaction time; rookies miss about half. A firecracker it's inside: run to the nearest spot out of range or
 // behind cover (walls stop the blast), still aiming. An enemy flashcap: turn its back. Own team's nades don't
 // hurt it (only the thrower), so it only flees those it threw itself.
 function dodge(p,world,b,inp,now,dt){
  const live=(world.nades||[]).filter(n=>!n.done&&n.kind!=='talc')
  if(!live.length){b.seenN=null;b.flee=null;return}
  const seen=b.seenN||=new Map(),eye={x:p.x,y:eyeY(p),z:p.z}
  let run=null,away=null
  for(const n of live){
   const fire=n.kind==='firecracker'
   if(fire?n.team===p.team&&n.owner!==p:n.team===p.team)continue
   const d=d3(p,n),r=(fire?n.radius:WEAPONS.flashcap.radius)+1
   if(d>r+4)continue
   if(!seen.has(n)){if(d>4&&level.ray(eye,n)<1)continue;seen.set(n,{t:now,ok:S.util>=.7||R()<.5})}
   const s=seen.get(n);if(!s.ok||now-s.t<S.react*1.2)continue
   if(fire){if(d<r&&level.ray({x:n.x,y:n.y+.1,z:n.z},{x:p.x,y:p.y+.9,z:p.z})>=1&&(!run||d3(p,n)<d3(p,run)))run=n}
   else away=n
  }
  if(away){turn(p,inp,yawTo(away,p),0,dt);inp.fire=false}
  // Mid-plant or mid-defuse it stays on the job.
  if(!run||inp.use){b.flee=null;return}
  if(!b.flee||b.flee.n!==run||now-b.flee.t>.25){
   // ponytail: 16 straight-line probes; a route-aware search if bots get cornered in twisty rooms.
   const r=run.radius+1,c={x:run.x,y:run.y+.1,z:run.z},safe=(x,z)=>Math.hypot(x-run.x,z-run.z)>r||level.ray(c,{x,y:p.y+.9,z})<1
   let best=null
   for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a)
    for(let k=1;k<=10;k++){
     const x=p.x+dx*k,z=p.z+dz*k
     if(level.ray({x:p.x,y:p.y+.5,z:p.z},{x,y:p.y+.5,z})<1||Math.abs(level.groundAt(x,z,p.y+.6)-p.y)>.6)break
     if(safe(x,z)){if(!best||k<best.k||k===best.k&&Math.hypot(x-run.x,z-run.z)>Math.hypot(best.x-run.x,best.z-run.z))best={x,z,k};break}
    }
   }
   const ax=p.x-run.x,az=p.z-run.z
   b.flee={n:run,t:now,x:best?best.x:p.x+ax,z:best?best.z:p.z+az}
  }
  go(inp,b.flee.x-p.x,b.flee.z-p.z);inp.use=false
 }

 // ---- killstreaks ----
 // Walls close in on both sides across my heading: a doorway or corridor.
 function narrow(p){
  const sp=Math.hypot(p.vx||0,p.vz||0),h=sp>1?Math.atan2(p.vx,-p.vz):p.yaw||0,sx=Math.cos(h),sz=Math.sin(h),y=p.y+.6
  return [1,-1].every(k=>level.ray({x:p.x,y,z:p.z},{x:p.x+sx*k*2,y,z:p.z+sz*k*2})<1)
 }
 // Earned streaks go off a second or two later: a plane when none of my team's is up, a trap when I am in a
 // doorway (not in a fight, and not on top of one of ours), a glove at an enemy in view or just seen 5-24 m out in
 // front of me.
 function streaks(p,world,b){
  const r=p.rewards,now=world.now
  if(!r?.length||!world.deploy||mode==='de')return
  if(b.nRew!==r.length){if(b.nRew==null||r.length>b.nRew)b.useAt=now+1+R()*2;b.nRew=r.length}
  if(now<b.useAt||now<b.stkT)return
  b.stkT=now+.25
  if(r.includes(3)&&!world.planes?.some(x=>x.team===p.team))return void world.deploy(p,3)
  if(r.includes(5)&&!b.target&&p.onGround!==false&&narrow(p)&&!world.traps?.some(t=>t.kind==='jack'&&t.owner.team===p.team&&d3(t,p)<9))
   return void world.deploy(p,5)
  if(r.includes(7)){
   const k=b.target||(b.lkp&&now-b.lkp.t<2?b.lkp:null)
   if(!k)return
   const d=d3(p,k),lead=b.target?1.2:0,aim={x:k.x+(k.vx||0)*lead,z:k.z+(k.vz||0)*lead}
   // Mega only hurts enemies, but a glove should land on someone: in front of me, in range, and not right on top of me.
   if(d>5&&Math.hypot(aim.x-p.x,aim.z-p.z)<23&&Math.abs(wrap(yawTo(p,k)-(p.yaw||0)))<.5&&R()<.5&&level.canSee(p,{x:aim.x,y:p.y+1.2,z:aim.z}))world.deploy(p,7,aim)
  }
 }
 // Steer around enemy jack traps I have seen: inside 2.5 m, or when the next step would land there, slide along the
 // trap's edge instead of into it. Blocked (a doorway it fills) for 1.5 s: stop caring for a few seconds and take the hit.
 function avoidTraps(p,b,world,inp,dt){
  const now=world.now,mx=inp.move.x,mz=inp.move.z,want=Math.hypot(mx,mz)
  for(const t of b.seen.keys())if(t.t<=0||!world.traps?.includes(t))b.seen.delete(t)
  if(!b.seen.size||want<.05||now<b.trapOk)return
  let dx=mx,dz=mz,hit=false
  for(const t of b.seen.keys()){
   if(Math.abs(t.y-p.y)>2.5)continue
   const ax=p.x+mx*1.5,az=p.z+mz*1.5,here=Math.hypot(p.x-t.x,p.z-t.z),ahead=Math.hypot(ax-t.x,az-t.z)
   if(Math.min(here,ahead)>=2.5)continue
   const ux=(t.x-p.x)/(here||1),uz=(t.z-p.z)/(here||1)
   if(here>1.9&&dx*ux+dz*uz<=0)continue
   // sideways (the side I was already leaning to), with a push out if I am already close
   let tx=-uz,tz=ux;if(tx*mx+tz*mz<0){tx=-tx;tz=-tz}
   const push=here<2.2?1:0
   dx=tx-ux*push;dz=tz-uz*push;hit=true
  }
  if(!hit){b.trapStuck=0;return}
  const l=Math.hypot(dx,dz)||1
  inp.move={x:dx/l*Math.min(1,want),z:dz/l*Math.min(1,want)}
  if(Math.hypot(p.vx||0,p.vz||0)<.8){if((b.trapStuck+=dt)>1.5){b.trapOk=now+4;b.trapStuck=0}}else b.trapStuck=0
 }

 function throwing(p,world,b,inp,dt){
  const {yaw,pitch}=b.throw.aim,off=turn(p,inp,yaw,pitch,dt)
  if(Math.abs(wrap(yaw-(p.yaw||0)))+Math.abs(pitch-(p.pitch||0))<.05||world.now-b.throw.t0>1.5){
   if(p.weapons?.nades?.includes(b.throw.kind))world.throwNade?.(p,b.throw.kind)
   if(b.throw.kind==='flashcap'){
    b.away=world.now+(WEAPONS.flashcap.fuse||1.4)+.3;b.awayYaw=yawTo(b.throw.pt,p)
    // "Flashing!": teammates near the throw or the target look away until it pops.
    const sq=squads.get(p.team)
    if(sq&&mode!=='dm'){sq.flash={x:b.throw.pt.x,y:b.throw.pt.y,z:b.throw.pt.z,from:{x:p.x,y:p.y,z:p.z},until:world.now+(WEAPONS.flashcap.fuse||1.4)+.2};say(world,sq,'flash','Flashing!')}
   }
   b.throw=null;b.nadeT=world.now
  }
  return off
 }
 const threat=(q,p)=>d3(p,q)<25&&Math.abs(wrap(yawTo(q,p)-(q.yaw||0)))<.6
 // Plant / defuse. Returns true while busy with it.
 function objective(p,world,b,inp,dt,o,q){
  const B=world.bomb
  if(mode!=='de'||!B)return false
  if(p.hasBomb&&!B.planted){
   const s=level.sites.find(s=>d2(p,s)<s.r-.5&&Math.abs(p.y-s.y)<1.5)
   if(!s){b.inSite=0;return false}
   b.inSite+=dt
   // Plant when clear, when the duel is far or not aimed at me, once half done, or after a few seconds regardless.
   if(q&&b.inSite<3.5&&(p.progress||0)<1.5&&threat(q,p))return false
  }else if(B.planted&&p.team!==world.attack&&d2(p,B)<1.4&&Math.abs(p.y-B.y)<1.6&&(B.defuser==null||B.defuser===p.id||world.players.find(q=>q.id===B.defuser)?.alive===false)){
   const full=p.kit?3.5:7,need=full-(p.progress||0)
   // Exposed with time to spare: fight first (unless the threat is far, not aimed at me, or I'm half done).
   if(q&&(B.fuse??40)-need>2.5&&need>full/2&&threat(q,p))return false
  }else return false
  inp.use=true;inp.crouch=true
  if(q)face(p,inp,{x:q.x,y:q.y+1.2,z:q.z},dt)
  return true
 }

 function fight(p,q,b,world,inp,dt,o){
  const id=unarmed(p)?'glove':weaponId(p),w=WEAPONS[id]||WEAPONS.glove,d=d3(p,q),s=(q.height||1.8)/1.8,now=world.now
  const pt={x:q.x,y:q.y+(b.head?1.72:1.05)*s,z:q.z},hd=Math.max(.3,d2(p,pt)),ty=yawTo(p,q)
  // Aim error shrinks while tracking; target strafing drags it.
  const k=Math.exp(-S.track*dt);b.ex*=k;b.ey*=k
  b.ex-=((q.vx||0)*Math.cos(ty)+(q.vz||0)*Math.sin(ty))/hd*dt*S.lag
  // Hand shake: the floor the tracking error never gets under.
  const wx=S.wob*(Math.sin(now*2.3+p.id*1.7)+Math.sin(now*3.9+p.id))/2,wy=S.wob*.6*Math.sin(now*3.1+p.id*2.9)
  const yaw=yawTo(p,pt)+b.ex+wx-(p.recoil?.yaw||0)*S.comp
  const pitch=Math.atan2(pt.y-eyeY(p),hd)+b.ey+wy-(p.recoil?.pitch||0)*S.comp
  if(now<b.away){turn(p,inp,b.awayYaw,0,dt);move(inp,-Math.sin(ty),Math.cos(ty));return}
  const off=turn(p,inp,yaw,pitch,dt)
  b.react+=dt
  const ok=b.react>=b.need&&off<Math.max(.015,Math.atan2(.32,d))&&d<w.range+.3
  inp.aim=id==='longspring'||id==='ratchet'&&d>8||(id==='buzzer'||id==='popper')&&d>18&&S.cs>.5
  // Don't spray when the cone is wider than the body (disciplined bots wait for a better shot). `still`: would a
  // counter-strafe make the shot? If not even that, close the distance instead of standing in the open.
  const body=.45+.9*(1-S.disc),tight=w.melee||w.pellets>1||spreadOf(p)*d<body
  const still=w.melee||w.pellets>1||(inp.aim?w.adsSpread:w.spread)*d<body
  // Teammates block shots now, so hold fire while one stands in the line (within ~0.6 m of it, short of the target).
  const ex=pt.x-p.x,ez=pt.z-p.z,el=Math.hypot(ex,ez)||1
  const ally=world.players?.some(m=>m!==p&&m.team===p.team&&m.alive!==false&&(()=>{
   const s=((m.x-p.x)*ex+(m.z-p.z)*ez)/el;return s>0&&s<el-.5&&Math.abs((m.x-p.x)*ez-(m.z-p.z)*ex)/el<.6})())
  if(ok&&tight&&!ally){
   if(w.melee)inp.punch=d<2.1
   // Semi-autos: one click per S.click seconds at most, like a finger (the Ratchet fires as fast as it's clicked).
   else if(!w.auto){if(!p.trig&&world.now-(b.clickT??-9)>=S.click){inp.fire=true;b.clickT=world.now}}
   else if(d>14){b.burst-=dt;if(b.burst<-.25)b.burst=S.burst*(.7+.6*R());inp.fire=b.burst>0}
   else inp.fire=true
  }
  const a=p.ammo?.[id];if(a&&a.mag===0&&a.reserve>0&&!(p.reload>0))inp.reload=true
  // Movement: strafe, hold range, back off when hurt, counter-strafe before precise shots.
  if((b.sT-=dt)<=0){b.sT=(.25+R()*.6)*S.strafe;b.sd=R()<.5?-1:1}
  const fx=Math.sin(ty),fz=-Math.cos(ty)
  let fwd=clamp((d-(IDEAL[id]??15))/8,-1,1)*.8,side=b.sd
  // Holding a post: small peeks on a leash around the spot instead of wandering out of the angle.
  const post=o?.hold&&o.goal&&d2(p,o.goal)<3
  if(post){fwd=0;side*=.45;const k=d2(p,o.goal);if(k>1.2){fwd=0;side=0;move(inp,(o.goal.x-p.x)/k,(o.goal.z-p.z)/k)}}
  // Falling back, or long-range contact on the way somewhere: keep going (shooting on the move).
  if(o?.retreat||d>30&&o?.goal&&d2(p,o.goal)>2){const w=liftStep(level,p,level.route(p,o.goal),world.now);if(w)go(inp,w.x-p.x,w.z-p.z);return}
  if(o?.follow&&fwd>0)fwd*=.5
  const low=p.hp<35&&(b.nVis>1||(q.hp??100)>p.hp+25)||b.scared
  // Losing a fight with talc in hand (outside DE): smoke the gap, a third of the way to them, and back off behind it.
  if(low&&mode!=='de'&&d>6&&now-b.nadeT>8&&p.weapons?.nades?.includes('talc')){
   const g={x:p.x+(q.x-p.x)/3,y:p.y+.3,z:p.z+(q.z-p.z)/3},aim=lob(p,g)
   if(aim){b.throw={kind:'talc',pt:g,aim,t0:now};b.nadeT=now;return}
  }
  if(low)fwd=b.scared&&p.hp>=35&&!free(p.x-fx*1.2,p.y,p.z-fz*1.2)?0:-1 // a scared bot with a wall or ramp behind holds and strafes
  const precise=id==='ratchet'||id==='longspring'||d>12&&id!=='clapper'&&id!=='glove'
  if(!still&&!low&&!post)fwd=1
  else if(b.cs&&precise&&!low&&d<w.range&&b.react>=b.need&&(p.cd||0)<.15&&off<.1){fwd=0;side=0;inp.crouch=b.crouchy&&d>10}
  if(w.melee){fwd=1;side*=.3}
  if(!(post&&d2(p,o.goal)>1.2))move(inp,fx*fwd-fz*side,fz*fwd+fx*side)
 }

 function roam(p,b,world,inp,dt,o){
  const now=world.now,fresh=b.lkp&&now-b.lkp.t<(mode==='dm'?10:6)?b.lkp:null
  if(!b.lkp||fresh!==b.lkp)b.lkp=fresh
  if(o?.util&&b.utilKey!==o.util.key&&p.weapons?.nades?.includes(o.util.kind)){
   // Skill rolls once per order; the geometry is retried until there's a line to throw along.
   if(b.utilTry!==o.util.key){b.utilTry=o.util.key;b.utilGo=R()<S.util}
   const pt=b.utilGo&&throwPoint(p,o.util.at)
   // A flash only goes if it pops at the target, away from me and with no teammate already past me toward it.
   const fl=o.util.kind==='flashcap',mates=pt&&fl&&world.players.some(q=>q!==p&&q.team===p.team&&q.alive!==false&&d3(q,pt)<Math.min(13,d3(p,pt)))
   const aim=pt&&!mates&&(!fl||d3(p,pt)>10&&d3(pt,o.util.at)<12)&&lob(p,pt)
   if(aim){b.utilKey=o.util.key;b.throw={kind:o.util.kind,pt,aim,t0:now};return}
  }
  // A firecracker onto a fresh, unseen contact; outside DE (where flashes wait for the squad's plays) a flashcap too,
  // popped well clear of me and of any teammate already past me toward it, then the push (throwing() looks away).
  const kind=p.weapons?.nades?.includes('firecracker')?'firecracker':mode!=='de'&&p.weapons?.nades?.includes('flashcap')?'flashcap':null
  if(fresh&&now-fresh.t<2.5&&now-b.nadeT>8&&kind){
   const d=d3(p,fresh),fl=kind==='flashcap'
   // "Nade out": one firecracker per contact; a teammate's call claims that spot for a few seconds.
   const sq=squads.get(p.team),taken=!fl&&sq?.nades?.some(c=>now<c.until&&d3(c,fresh)<WEAPONS.firecracker.radius)
   const pt={...fresh,y:fresh.y+.3},mates=fl&&world.players.some(q=>q!==p&&q.team===p.team&&q.alive!==false&&d3(q,pt)<Math.min(13,d))
   const aim=!taken&&!mates&&d>(fl?10:WEAPONS.firecracker.radius+1)&&d<24&&R()<S.util*dt*1.5&&lob(p,pt)
   if(aim){
    b.throw={kind,pt,aim,t0:now};b.nadeT=now
    if(!fl&&sq&&mode!=='dm'){sq.nades=(sq.nades||[]).filter(c=>now<c.until);sq.nades.push({x:pt.x,y:pt.y,z:pt.z,until:now+4});say(world,sq,'nade'+p.id,`Nade out ${level.callout(pt.x,pt.y,pt.z)||''}`.trim())}
    return
   }
  }
  let goal=o?.goal,look=o?.look
  const close=fresh&&d3(p,fresh)<28
  // Chase contacts: always in DM/TDM; in DE only undisciplined bots leave their post.
  if(fresh&&(!o||o.follow&&d3(p,fresh)<14||!o.hold&&!o.plant&&!o.defuse&&mode==='tdm'&&close||o.hold&&b.chase))goal=fresh
  // Post-plant holds stay put: the clock is on the attackers' side.
  if(o?.hold&&fresh&&b.chase==null)b.chase=!o.post&&R()>S.disc&&d3(p,fresh)<14
  if(!fresh)b.chase=null
  // Lane waypoint first (once per lane), unless already closer to the goal than it is.
  const v=o?.via
  if(v&&goal===o.goal&&b.via!==v){if(d2(p,v)<2&&Math.abs(p.y-v.y)<1.6||d3(p,goal)<d3(v,goal)-1)b.via=v;else goal=v}
  if(o?.delay&&now<o.delay)goal={x:p.x,y:p.y,z:p.z}
  if(!goal){
   if(!b.wander||d2(p,b.wander)<2||now-b.wander.t>20)b.wander={...patrol(),t:now}
   goal=b.wander
  }
  // Flank: per leg (a new goal, or 20 s), roll once for a detour through a side lane; abandoned in sight of a contact.
  if(mode!=='de'&&goal&&goal!==fresh&&(!o||o.flank)){
   let f=b.flk
   if(!f||now-f.t>20||d2(f.goal,goal)>12)f=b.flk={goal:{x:goal.x,z:goal.z},t:now,via:R()<S.flank?sideVia(p,goal):null,done:false}
   if(f.via&&!f.done){if(d2(p,f.via)<2&&Math.abs(p.y-f.via.y)<1.6||d3(p,goal)<d3(f.via,goal)-1)f.done=true;else goal=f.via}
  }
  // Scared with nobody in sight: go and stand with the nearest teammate instead of the plan.
  if(b.scared&&!fresh&&!o?.plant&&!o?.defuse){
   const m=world.players.filter(q=>q!==p&&q.team===p.team&&q.alive!==false&&d3(p,q)<35).sort((x,y)=>d3(x,p)-d3(y,p))[0]
   if(m&&d2(p,m)>5)goal={x:m.x,y:m.y,z:m.z}
  }
  const dd=d2(p,goal),there=dd<.7&&Math.abs((goal.y??p.y)-p.y)<1.6
  if(goal===fresh&&there)b.lkp=null
  let lookAt=null
  if(now<b.away)lookAt={x:p.x+Math.sin(b.awayYaw)*5,y:eyeY(p),z:p.z-Math.cos(b.awayYaw)*5}
  else if(close)lookAt={x:fresh.x,y:fresh.y+1.2,z:fresh.z}
  if(there){
   lookAt||=look?{...look,y:(look.y??p.y)+(look.y==null?1.5:0)}:null
   if(lookAt){
    // Idle scan around the held angle.
    const sw=Math.sin(now*.9+p.id)*(close?.1:.35)
    turn(p,inp,yawTo(p,lookAt)+sw,Math.atan2(lookAt.y-eyeY(p),Math.max(.5,d2(p,lookAt)))*.8,dt,S.turn*.6)
   }
   if(!(p.reload>0))reloadIfLow(p,inp,b,now)
   return
  }
  const w=level.route(p,goal),s=liftStep(level,p,w,now)
  if(s)go(inp,s.x-p.x,s.z-p.z)
  const ahead=lookAt||{x:w.x,y:(w.y??p.y)+1.55,z:w.z}
  if(d2(p,ahead)>.3)face(p,inp,ahead,dt)
  reloadIfLow(p,inp,b,now)
 }
 function reloadIfLow(p,inp,b,now){
  const id=weaponId(p),w=WEAPONS[id],a=p.ammo?.[id]
  if(w?.mag&&a&&a.reserve>0&&a.mag<w.mag*.6&&now-b.lost>1.5&&!b.target)inp.reload=true
 }
 function unstick(p,b,inp,now,dt){
  const want=Math.hypot(inp.move.x,inp.move.z)>.3&&!inp.use
  if(b.unstick>0){
   b.unstick-=dt;move(inp,b.ux,b.uz);inp.jump=b.jump=!b.jump
   return
  }
  if(!want||!b.anchor||d2(p,b.anchor)>.6){b.anchor={x:p.x,z:p.z};b.anchorT=now;return}
  if(now-b.anchorT>.9){
   // Wedged (crowded doorway, prop corner): sidestep and hop, perpendicular-ish to where we wanted to go.
   const a=Math.atan2(inp.move.z,inp.move.x)+(R()<.5?1:-1)*(Math.PI/2+R()*.8)
   b.ux=Math.cos(a);b.uz=Math.sin(a);b.unstick=.35+R()*.3;b.anchorT=now;b.jump=false
  }
 }

 // DE buying: rifle when it can, then armor and utility; the team saves together when broke.
 function shop(p,world,b,sq){
  if(b.shopped===world.round||!world.buy||mode!=='de')return
  b.shopped=world.round
  const att=p.team===world.attack,cash=p.cash||0,eco=sq?.eco&&cash<3400&&cash>1000
  const list=[]
  if(!p.weapons?.primary&&!eco){
   if(S.sniper&&p.id%5===2&&cash>=5400)list.push('longspring')
   else if(cash>=3350)list.push('ratchet')
   else if(cash>=1900)list.push(R()<.5?'buzzer':'clapper')
  }
  // Flashcaps only for the players the plans have throwing them: two entry flashers, one retake flasher.
  const i=world.players.filter(q=>q.team===p.team).sort((a,b)=>a.id-b.id).indexOf(p),flash=i<(att?2:1)
  if(!eco)list.push('armor',...(att?[flash&&'flashcap',i<3&&'talc','firecracker']:[flash&&'flashcap','firecracker','kit']).filter(Boolean))
  else if(cash>=850&&flash)list.push('flashcap')
  for(const id of list)world.buy(p,id)
 }

 return {think,team,skill:S,geo,plan:t=>squads.get(t)?.plan,intel:t=>squads.get(t)?.intel}
}
