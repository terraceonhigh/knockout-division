// Objective modes: Fort Flags (domination), Band Hill (king of the hill on the marching band) and Steal the Teddy
// (capture the flag). Pure rules, no three.js or DOM: main.js and the headless tests tick the same code.
// createMode(mode, level, {mapId}) -> obj; obj.tick(dt, players, scores) -> events. The state lives on obj and is
// public intel for the bots (world.obj) and the HUD: forts and their owners, the hill (the band's drum major) and
// where each teddy is. A robot carrying a teddy has p.teddy = that teddy's team (else null/undefined).
import {path} from './toys.js'

export const MODES={
 flags:{name:'FORT FLAGS',short:'Fort Flags',goal:100,time:480,sub:'HOLD THE PILLOW FORTS'},
 hill:{name:'BAND HILL',short:'Band Hill',goal:100,time:480,sub:'STAND WITH THE MARCHING BAND'},
 teddy:{name:'STEAL THE TEDDY',short:'Steal the Teddy',goal:3,time:600,sub:'BRING THEIR TEDDY HOME'}
}
export const isObjective=m=>m in MODES
// Fort Flags: a fort's zone radius, seconds for one robot to take a neutral fort (an enemy fort takes twice as long:
// neutralise, then capture), seconds per point for each fort held.
export const FORT_R=3.5,CAP=4,FORT_TICK=2
// Band Hill: zone radius around the drum major, marching speed (m/s), seconds per point.
export const HILL_R=5,MARCH=1.1,HILL_TICK=3
// Steal the Teddy: touch radius, home stand radius, seconds before a dropped teddy goes home on its own.
export const TOUCH=1.3,HOME_R=1.8,RETURN=20
// A teddy carrier runs at this share of the one run speed (there is no sprint to take away): slow enough to be chased
// down, fast enough that a clean run still reaches home.
export const CARRY=.93
// Grabbing a teddy shields the thief for this many seconds, like a fresh respawn, and firing doesn't end it: without it
// most carriers were K.O.'d within two seconds and a few metres of the stand, before the run home began.
export const GRAB=3
// Scales a carrier's wish direction (inputs are rebuilt every tick, so this never compounds).
export const carrySlow=p=>{if(p.teddy!=null&&p.input?.move)p.input.move={x:p.input.move.x*CARRY,z:p.input.move.z*CARRY}}
const DY=1.6
const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const inZone=(p,c,r)=>p.alive!==false&&d2(p,c)<r&&Math.abs(p.y-c.y)<DY

// A spot with a clear disc of radius r around it at body height, on one floor (no ramps, void, props, conveyor belts or
// car lift shafts).
function clearDisc(level,x,y,z,r){
 for(let k=0;k<=8;k++){
  const a=k*Math.PI/4,px=k===8?x:x+Math.cos(a)*r,pz=k===8?z:z+Math.sin(a)*r
  if(Math.abs(level.groundAt(px,pz,y+.3,.05)-y)>.05)return false
 }
 return !level.boxes.some(o=>o.kind!=='floor'&&o.y1>y+.3&&o.y0<y+1.8&&x>o.x0-r&&x<o.x1+r&&z>o.z0-r&&z<o.z1+r)
  &&![...level.ramps,...level.belts||[],...level.lifts||[]].some(m=>x>m.x0-r&&x<m.x1+r&&z>m.z0-r&&z<m.z1+r)
}
const centre=a=>({x:(a.x0+a.x1)/2,y:a.y,z:(a.z0+a.z1)/2})
// A team's base: its tagged spawn area's centre, else the middle of its spawn points.
export function base(level,t){
 const a=level.areas.find(a=>a.tag==='spawn'+t)
 if(a)return centre(a)
 const s=level.spawnPoints(t)
 return {x:s.reduce((v,p)=>v+p.x,0)/s.length,y:s[0].y,z:s.reduce((v,p)=>v+p.z,0)/s.length}
}

// Objective-mode spawn rooms per map and mode (all TDM spawns otherwise). The TDM side rooms sit unevenly: on the Toy
// Box red's Spray Booth is 44 m from mid while blue's East Hinge is 58, and on the Backyard both of red's are nearer
// than blue's. Where that tilts a mode (measured with modes.test.js play() on both spawn sides), each team keeps its
// spawn room and one side room, picked so both run about as far to the objective (a respawn goes far from foes, so the
// farther room counts most). Fort Flags and the Backyard's teddies play fairer with every room: there each side room
// covers one raid lane. `stolen`: the side rooms a robbed team respawns in (see objSpawns), where the teddy list's
// side rooms don't suit: on the Playground a robbed team uses one side room each (blue's Scooter Park, red's Treasure
// Cave); with both, red's Moat and Sandcastle exits cut off blue's carriers by the Climbing Frame. In Playset Town
// robbed blue uses only the Petrol Station. Band Hill keeps each spawn room and one side room per
// team everywhere but the Bunk Room, picked with the band's tour (by path distance over a lap, then measured matches):
// on the Toy Box red respawns in the Spray Booth, not the Gatehouse beside the Castle Courtyard the band crosses; on the
// Backyard blue's North Gate opens onto the Garden Hose Lane the band marches.
const TB=['lid','hingeW','case','glue']
export const OBJ_SPAWNS={toybox:{hill:['lid','hingeW','case','paint'],teddy:TB},yard:{hill:['drive','gateN','porch','compost']},park:{hill:['gate','bikeE','kitchen','benchE'],stolen:['bikeE','benchE']},
 factory:{hill:['dock','bayW','line','tape']},town:{hill:['depot','lotE','hall','garage'],stolen:['lotE','dispatch','garage']}}
// Steal the Teddy: while a team's teddy is away from its stand (carried or dropped), that team respawns in its side
// rooms only, never beside the empty stand, so the thief's getaway isn't cut off by defenders fresh out of respawn.
export function objSpawns(level,t,mapId,mode,obj=null){
 // Band Hill spawns like Brawl: anywhere (the DM points and both teams' rooms), never in or by the ring; the caller
 // then picks the one farthest from foes. Team rooms made the opening lean toward whichever side the band set off to.
 if(mode==='hill'){
  const H=obj?.hill,pts=[...level.spawnPoints('dm'),...level.spawnPoints(0),...level.spawnPoints(1)]
  return H?pts.filter(p=>Math.hypot(p.x-H.x,p.z-H.z)>HILL_R+3):pts
 }
 const all=level.spawnPoints(t),room=p=>level.areaAt(p.x,p.y+.5,p.z)
 if(mode==='teddy'&&obj?.teddies&&obj.teddies[t].state!=='home'){
  const only=OBJ_SPAWNS[mapId]?.stolen??OBJ_SPAWNS[mapId]?.teddy,side=all.filter(p=>room(p)?.tag!=='spawn'+t&&(!only||only.includes(room(p)?.id)))
  if(side.length)return side
 }
 const keep=OBJ_SPAWNS[mapId]?.[mode]
 return keep?all.filter(p=>keep.includes(room(p)?.id)):all
}

// Three forts, picked from the area graph so any map works: B in mid, A on team 0's half and C on team 1's, each at
// about the same path distance from its own base. Ground floor only, outside spawn rooms and TDM spawn clusters.
const fortCache=new WeakMap()
export function fortSpots(level){
 if(fortCache.has(level))return fortCache.get(level)
 const y0=Math.min(...level.areas.map(a=>a.y)),b0=base(level,0),b1=base(level,1)
 const ok=a=>Math.abs(a.y-y0)<.05&&!/spawn/.test(a.tag||'')&&a.tdm==null
 const gen=!!level.graph?.tour // a generated map (mapgen.js): its landmark props can stand anywhere, so keep every one out of the ring
 const pts=[]
 for(const [min,r] of [[6,2.2],[3,1.2]]){
  for(const a of level.areas.filter(a=>ok(a)&&Math.min(a.x1-a.x0,a.z1-a.z0)>=min)){
   const in_=Math.min(r+.4,(Math.min(a.x1-a.x0,a.z1-a.z0))/2)
   for(let x=a.x0+in_;x<=a.x1-in_+1e-6;x+=2)for(let z=a.z0+in_;z<=a.z1-in_+1e-6;z+=2){
    if(level.areaAt(x,y0+.5,z)!==a||!clearDisc(level,x,a.y,z,r))continue
    // Nothing overhead within a robot's reach (decks over a lane).
    if(level.boxes.some(o=>o.kind==='floor'&&o.y0>a.y+.5&&o.y0<a.y+3&&x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1))continue
    // Nor a shelf inside the zone ring: its bottom board sits at the ring's height and would show through it.
    if(level.props.some(o=>(o.kind==='shelf'||gen&&o.h>.1)&&Math.hypot(Math.max(o.x-o.w/2-x,0,x-o.x-o.w/2),Math.max(o.z-o.d/2-z,0,z-o.z-o.d/2))<FORT_R+.1))continue
    const p={x,y:a.y,z,area:a},d0=level.pathLength(b0,p),d1=level.pathLength(b1,p)
    if(Number.isFinite(d0)&&Number.isFinite(d1))pts.push({...p,d0,d1,r:d0/(d0+d1)})
   }
  }
  if(pts.length>=3)break
 }
 const mid=level.areas.find(a=>a.tag==='mid'),mc=mid?centre(mid):{x:(level.bounds.x0+level.bounds.x1)/2,z:(level.bounds.z0+level.bounds.z1)/2}
 const best=f=>pts.reduce((a,b)=>f(b)<f(a)?b:a)
 const B=best(p=>Math.abs(p.r-.5)*60+d2(p,mc)*.6+(p.area===mid?0:8))
 // A and C as a pair: about a third of the way from each base, equally far from their own bases, far apart and out
 // of each other's sight (two forts facing down one lane turn into a sniper duel).
 const As=pts.filter(p=>p.r<.45&&d2(p,B)>10).sort((a,b)=>Math.abs(a.r-.33)-Math.abs(b.r-.33)).slice(0,40)
 const Cs=pts.filter(p=>p.r>.55&&d2(p,B)>10).sort((a,b)=>Math.abs(a.r-.67)-Math.abs(b.r-.67)).slice(0,40)
 const sight=(a,c)=>level.ray({x:a.x,y:a.y+1.2,z:a.z},{x:c.x,y:c.y+1.2,z:c.z})>=1
 let pair=null,top=Infinity
 for(const a of As)for(const c of Cs){
  const s=Math.abs(a.d0-c.d1)+Math.abs(a.r-.33)*40+Math.abs(c.r-.67)*40-Math.min(60,d2(a,c))*.3+(sight(a,c)?30:0)
  if(s<top){top=s;pair=[a,c]}
 }
 const [A,C]=pair||[best(p=>p.r),best(p=>-p.r)]
 const out=[A,B,C].map((p,i)=>({name:'ABC'[i],x:p.x,y:p.y,z:p.z,r:FORT_R}))
 fortCache.set(level,out)
 return out
}

// Band Hill routes: tours of the map out of mid and back (the parade's own grand tour passes through the spawn rooms).
// Each runs out along the lanes off mid into both teams' halves and back (out on one side of a lane, back on the other,
// so the band never meets its own tail) and through a side room or site, on the ground floor and clear of walls, props, belts and
// lifts, and far enough from every objective spawn point that a respawn never lands in the ring. Built from
// waypoints by grid search with 0.9 m clearance, then pulled straight. The legs are sized so that over a lap the band
// spends about as long nearer each team by path (tuned with headless matches from both sides, as for the spawn rooms),
// and HILL_START is where the parade sets off: the metre along the tour where both teams, running from their spawns,
// meet the moving band at the same moment. Others: a square loop around the mid area's centre, as large as stays clear.
export const HILL_ROUTES={
 toybox:[[2,-7.5],[-6.8,-6.3],[-7,-6],[-9,-5],[-17,-5],[-28.3,-4],[-28.3,10],[-30,12],[-31.8,10],[-31.8,-6],[-28,-17],[-26.3,-13.5],[-26,-13.3],[-24,-12.5],[-24,-8.5],[-23.5,-7],[-23.3,-6.8],[-17.8,-6.8],[-17,-7],[-9,-6],[-7,-4],[-6.8,-3.8],[-5.8,-3],[-4.5,-0.5],[-3.5,3],[-3.5,14],[-2.5,15.5],[-1.5,14],[-1.5,3],[-1.3,2.8],[1,0],[4.5,-11],[4.5,-20],[5.5,-21.5],[6.5,-20],[6.5,-12]],
 yard:[[0,-8],[3.3,-8.8],[3.5,-9],[3.5,-21],[3.3,-21.3],[-18.3,-21.3],[-20,-22.3],[-18,-23.3],[6,-23.3],[7.5,-22.3],[6.8,-21.3],[6.5,-21],[6.3,-12],[6.8,-6],[8,-3],[8.8,6.3],[9,6.5],[14,6.5],[15.5,7.5],[14,8.5],[12,8.5],[8.5,6.3],[4,3],[-6.5,1.5],[-20,1.5],[-21.5,0],[-20,-1.5],[-6.5,-1.5],[-5,-2],[-4.8,-2.3]],
 bunk:[[0,-6],[-9,-2],[-12.5,-2],[-20,-2.5],[-21.5,-1],[-20,0.5],[-9,0],[-8.8,0.3],[-4.5,6.8],[-4.5,16],[-3.5,17.5],[-2.5,16],[-2.5,7],[-1,4.5],[2,1],[9.5,0],[12.5,0],[20,0.5],[21.5,-1],[20,-2.5],[13,-2.3],[9.8,-1],[-0.5,-1],[-1.5,-2],[-1.8,-2.3],[-5.8,-6.8],[-6,-7],[-6,-9],[-5.8,-9.5],[6,-11],[6,-17],[-7,-17],[-8.3,-9.5],[-8,-9],[-8,-7],[-8.3,-6.8]],
 park:[[-2,-10],[-11,4.3],[-20,4.3],[-21.5,3],[-20,1.5],[-11,1.5],[2.3,8.8],[2.5,9],[2.5,23],[3.5,24.5],[4.5,23],[4.5,9],[6.8,4.8],[7,4.5],[9,1.5],[17.8,1.8],[19.5,3],[18,4.5],[9,4.5],[0.8,-5.3],[-6.3,-12.8],[-6.8,-12.8],[-7,-13],[-7,-15],[-6.8,-15.3],[-6,-16],[6,-18],[6,-23],[-14,-23],[-14,-17],[-8,-15.5],[-7,-13],[-6.8,-12.8]],
 factory:[[2,-9],[-11,-4.3],[-21,-4.5],[-24.3,-7],[-24.3,-10],[-29,-11],[-30,-17],[-27,-18],[-26.3,-13.5],[-26,-13.3],[-23.5,-12],[-23.5,-7],[-23.3,-6.8],[-11,-6],[-9,-4],[-8.8,-3.8],[-6,-0.3],[-4.5,1],[-4.5,8],[-3.3,13],[-3.3,19.5],[-2.3,21],[-1.3,19.5],[-1.3,12],[-2.5,11.8],[-2.8,11.5],[-2.8,8.5],[-2.5,4],[2,-6],[5.5,-10.8],[6,-12],[5,-17],[6,-18.5],[6.8,-17.3],[5.5,-11],[5.3,-10.8]],
 town:[[-4,-11],[-9,-7.5],[-20,-7.5],[-27,-8],[-28.5,-9.5],[-27,-11],[-25.3,-8.8],[-25,-8.5],[-23,-8.5],[-22.8,-8.8],[-20,-12.5],[-9,-12],[-3.8,-1.3],[-3.8,2.5],[-4.3,2.8],[2.3,2.8],[2.5,3],[2.5,26],[3.5,27.5],[4.5,26],[4.5,4],[6.8,-5.3],[7,-5.5],[12,-5.5],[13,-6.5],[12,-7.5],[7,-7.5],[4.5,-9],[-4.3,-12.8],[-4.5,-13],[-4.5,-17],[-5.5,-18.5],[-6.5,-17],[-6.5,-14]]
}
export const HILL_START={toybox:100,yard:120,bunk:26,park:0,factory:118,town:136}
// The lowest floor at a point (a route under a deck stays on the ground).
export const floorY=(level,x,z)=>Math.min(...level.areas.filter(a=>x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1).map(a=>a.y))
// Every point along a route stands on the same floor, clear of walls and props by `r`.
export function routeClear(level,pts,r=.6){
 const P=path(pts),at={x:0,z:0},y=floorY(level,pts[0][0],pts[0][1])
 for(let s=0;s<P.total;s+=.5){P.at(s,at);if(!clearDisc(level,at.x,y,at.z,r))return false}
 return true
}
export function hillRoute(level,mapId){
 if(HILL_ROUTES[mapId])return HILL_ROUTES[mapId]
 if(level.graph?.tour)return level.graph.tour // a generated map's band tour (mapgen.js)
 const mid=level.areas.find(a=>a.tag==='mid'),c=mid?centre(mid):{x:0,z:0}
 for(const h of [8,6,4,3,2,1.5]){
  const pts=[[c.x-h,c.z-h],[c.x+h,c.z-h],[c.x+h,c.z+h],[c.x-h,c.z+h]]
  if(routeClear(level,pts,.4))return pts
 }
 return [[c.x-1,c.z-1],[c.x+1,c.z-1],[c.x+1,c.z+1],[c.x-1,c.z+1]]
}

// Steal the Teddy: each teddy sits in the middle of its team's spawn room (the spawn grid leaves that spot empty), or
// at TEDDY_HOMES[map][spawn room]. On the Bunk Room blue's stand sits at the back of its room and red's at the front:
// from the centres red's raid ran 5 m shorter, and red won most captures. On the Playground blue's sits at the back
// and red's 3 m forward of the Kitchen Door's centre: blue's run home passes the Climbing Frame, between red's side
// rooms, and blue brought home only half as many of its grabs as red until its raids got shorter. On the Toy Factory
// and in Playset Town the stands are set so both raids run as far from the spawns (within about a metre).
export const TEDDY_HOMES={bunk:{rug:[0,39],closet:[0,-36]},park:{gate:[0,43],kitchen:[0,-40]},factory:{dock:[0,39],line:[0,-37]},
 town:{depot:[0,38.5],hall:[0,-39]}}
function home(level,t,mapId){
 const b=base(level,t),o=TEDDY_HOMES[mapId]?.[level.areas.find(a=>a.tag==='spawn'+t)?.id]
 if(o)return {x:o[0],y:level.groundAt(o[0],o[1],b.y+.3,.05),z:o[1]}
 for(let r=0;r<=4;r+=.5)for(let k=0;k<(r?12:1);k++){
  const x=b.x+Math.cos(k*Math.PI/6)*r,z=b.z+Math.sin(k*Math.PI/6)*r
  if(clearDisc(level,x,b.y,z,.6))return {x,y:level.groundAt(x,z,b.y+.3,.05),z}
 }
 return {...b}
}

export function createMode(mode,level,{mapId=null}={}){
 const M=MODES[mode]
 if(!M)return null
 const acc=[0,0],obj={mode,...M}
 const award=(t,pts,events)=>{acc[t]+=pts;while(acc[t]>=1-1e-9){acc[t]--;events.push({type:'point',team:t})}}
 if(mode==='flags'){
  obj.forts=fortSpots(level).map(f=>({...f,p:0,owner:null,contested:false,count:[0,0]}))
  obj.tick=(dt,players,scores)=>{
   const ev=[]
   for(const f of obj.forts){
    const n=[0,1].map(t=>players.filter(p=>p.team===t&&inZone(p,f,f.r)).length)
    f.count=n;f.contested=n[0]>0&&n[1]>0
    if(f.contested)continue
    if(n[0]||n[1]){
     const t=n[0]?0:1,dir=t?1:-1,k=Math.min(3,n[t])
     f.p=Math.max(-1,Math.min(1,f.p+dir*(1+.5*(k-1))/CAP*dt))
     if(f.owner!=null&&f.owner!==t&&f.p*dir>=0){const was=f.owner;f.owner=null;ev.push({type:'neutral',fort:f,team:t,was})}
     if(f.p*dir>=1&&f.owner!==t){f.owner=t;ev.push({type:'capture',fort:f,team:t})}
    }else{
     // Left alone, a half-taken fort drifts back to its owner (or to neutral).
     const goal=f.owner==null?0:f.owner?1:-1,s=dt/CAP/2
     f.p=f.p<goal?Math.min(goal,f.p+s):Math.max(goal,f.p-s)
    }
   }
   for(const t of [0,1]){
    const held=obj.forts.filter(f=>f.owner===t).length
    if(held)award(t,held*dt/FORT_TICK,ev)
   }
   for(const e of ev)if(e.type==='point')scores[e.team]++
   return ev
  }
 }else if(mode==='hill'){
  const pts=hillRoute(level,mapId),route=path(pts),at={x:0,z:0,yaw:0}
  const y=floorY(level,pts[0][0],pts[0][1])
  obj.route=pts;obj.march=MARCH
  obj.hill={x:pts[0][0],y,z:pts[0][1],yaw:0,r:HILL_R,s:0,owner:null,contested:false,count:[0,0]}
  const place=s=>{route.at(s,at);Object.assign(obj.hill,{x:at.x,z:at.z,yaw:at.yaw,s})}
  // The parade starts where both teams reach it together (HILL_START), else where both bases are equally far away.
  const b0=base(level,0),b1=base(level,1)
  const given=HILL_START[mapId]??level.graph?.tourStart
  let s0=given??0,top=given!=null?-1:Infinity
  for(let s=0;top>=0&&s<route.total;s+=2){route.at(s,at);const q={x:at.x,y,z:at.z},v=Math.abs(level.pathLength(b0,q)-level.pathLength(b1,q));if(v<top){top=v;s0=s}}
  place(s0)
  // Where the drum major will be `ahead` seconds from now (bots walk to meet the band).
  obj.ahead=(sec,out={})=>{route.at(obj.hill.s+sec*MARCH,at);return Object.assign(out,{x:at.x,y,z:at.z})}
  obj.tick=(dt,players,scores)=>{
   const ev=[],H=obj.hill
   place(H.s+MARCH*dt)
   const n=[0,1].map(t=>players.filter(p=>p.team===t&&inZone(p,H,H.r)).length)
   H.count=n;H.contested=n[0]>0&&n[1]>0
   const owner=H.contested||!(n[0]||n[1])?null:n[0]?0:1
   if(owner!==H.owner){ev.push({type:'hill',team:owner,contested:H.contested});H.owner=owner}
   if(owner!=null)award(owner,dt/HILL_TICK,ev)
   for(const e of ev)if(e.type==='point')scores[e.team]++
   return ev
  }
 }else{
  obj.teddies=[0,1].map(t=>{const h=home(level,t,mapId);return {team:t,home:h,x:h.x,y:h.y,z:h.z,state:'home',carrier:null,t:0}})
  const reset=T=>Object.assign(T,{x:T.home.x,y:T.home.y,z:T.home.z,state:'home',carrier:null,t:0})
  // A K.O. drops it at the carrier's feet, on the floor below (a carrier K.O.'d mid-jump still drops it on the ground).
  // There is no manual drop.
  obj.drop=p=>{
   const T=obj.teddies.find(T=>T.carrier===p.id)
   if(!T)return null
   const g=level.groundAt(p.x,p.z,p.y+.1,.05)
   Object.assign(T,{x:p.x,y:g>-Infinity?g:level.areaAt(p.x,p.y,p.z)?.y??p.y,z:p.z,state:'dropped',carrier:null,t:0})
   p.teddy=null
   return T
  }
  obj.tick=(dt,players,scores)=>{
   const ev=[]
   for(const T of obj.teddies){
    if(T.state==='carried'){
     const c=players.find(q=>q.id===T.carrier)
     if(!c||c.alive===false){if(c)obj.drop(c);else reset(T);ev.push({type:'drop',teddy:T,p:c});continue}
     Object.assign(T,{x:c.x,y:c.y,z:c.z})
    }
    if(T.state==='dropped'){
     T.t+=dt
     if(T.t>=RETURN){reset(T);ev.push({type:'return',teddy:T,p:null});continue}
    }
    if(T.state==='carried')continue
    for(const p of players){
     if(p.alive===false||d2(p,T)>=TOUCH||Math.abs(p.y-T.y)>=1.5)continue
     if(p.team!==T.team&&p.teddy==null){
      T.state='carried';T.carrier=p.id;T.t=0;p.teddy=T.team;p.shield=Math.max(p.shield||0,GRAB)
      ev.push({type:'take',teddy:T,p});break
     }
     if(p.team===T.team&&T.state==='dropped'){reset(T);ev.push({type:'return',teddy:T,p});break}
    }
   }
   // A carrier scores at their own stand while their own teddy is home.
   for(const T of obj.teddies){
    if(T.state!=='carried')continue
    const c=players.find(q=>q.id===T.carrier),own=obj.teddies[c.team]
    if(own?.state==='home'&&d2(c,own.home)<HOME_R&&Math.abs(c.y-own.home.y)<1.5){
     reset(T);c.teddy=null;scores[c.team]++
     ev.push({type:'score',team:c.team,teddy:T,p:c})
    }
   }
   return ev
  }
 }
 return obj
}

// TDM spawn flip: when a team is pushed deep (3+ foes, and 60%+ of the living foes, in the third of the map by its
// spawns, for 5 s), the teams
// swap spawn sides, so the pushed team comes back in behind the push instead of into it. 20 s between flips.
// side(t) is the spawn set team t uses now; tick() returns true on the tick it flips.
export const FLIP_HOLD=5,FLIP_GAP=20
export function spawnFlip(level){
 const mid=t=>{const S=level.spawnPoints(t);return {x:S.reduce((a,p)=>a+p.x,0)/S.length,z:S.reduce((a,p)=>a+p.z,0)/S.length}}
 const home=[mid(0),mid(1)],d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 let swapped=false,hold=0,gap=0
 return {
  side:t=>swapped?1-t:t,
  tick(players,dt){
   gap=Math.max(0,gap-dt)
   // Pushed: the half around whichever spawn set a team uses now.
   const pushed=[0,1].some(t=>{
    const h=home[swapped?1-t:t],o=home[swapped?t:1-t],foes=players.filter(q=>q.alive&&q.team!==t)
    const deep=foes.filter(q=>d(q,h)<.67*d(q,o)).length
    return deep>=3&&deep>=.6*foes.length
   })
   hold=pushed?hold+dt:0
   if(hold>=FLIP_HOLD&&gap<=0){swapped=!swapped;hold=0;gap=FLIP_GAP;return true}
   return false
  }
 }
}
