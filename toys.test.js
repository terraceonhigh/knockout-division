import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './vendor/three.js'
import {compile} from './level.js'
import {maps} from './maps.js'
import {createToys,layout,KINDS,PLACES,PARADE,path} from './toys.js'
import {routeClear,base} from './modes.js'
import {decor as toyDecor} from './decor-toy.js'
import {decor as yardDecor} from './decor-yard.js'
import {decor as townDecor} from './decor-town.js'
import {decor as factoryDecor} from './decor-factory.js'

const levels=Object.fromEntries(maps.map(m=>[m.id,compile(m.graph)]))
const draws=o=>{let n=0;o.traverse(v=>{if(v.isMesh&&v.visible!==false)n++});return n}
const seg=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],k=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/((dx*dx+dz*dz)||1)));return Math.hypot(a[0]+dx*k-p.x,a[1]+dz*k-p.z)}
const finite=m=>m.elements.every(Number.isFinite)
const toysOf=(id,sound)=>createToys(T,levels[id],id,{sound})

test('every map has living toys and a band; the random arena has none',()=>{
 for(const m of maps){
  const list=layout(m.id)
  assert.ok(list.length>=12&&list.length<=30,`${m.id}: ${list.length} toys`)
  assert.equal(list.filter(t=>t.o.band!=null).length,7)
  for(const t of list)assert.ok(KINDS[t.kind],t.kind)
 }
 assert.deepEqual(layout('random'),[])
 assert.equal(createToys(T,levels.toybox,'random'),null)
})

test('toys are instanced: few draw calls, modest triangles, sane matrices after a long run',()=>{
 for(const m of maps){
  const toys=toysOf(m.id)
  assert.ok(draws(toys.group)<=64,`${m.id}: ${draws(toys.group)} draw calls`)
  let tris=0
  toys.group.traverse(o=>{if(o.isInstancedMesh){tris+=o.geometry.index.count/3*o.count;assert.equal(o.frustumCulled,false)}})
  assert.ok(tris<90000,`${m.id}: ${tris} triangles`)
  for(let i=0;i<600;i++)toys.update(1/60,i%200?i/40:null)
  const e=new T.Matrix4()
  toys.group.traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,e);assert.ok(finite(e),m.id)}})
  for(const t of toys.toys)assert.ok(Number.isFinite(t.x+t.y+t.z+t.yaw),t.kind)
 }
})

test('toys stay off the plant spots, stand on real ground and keep stationary floor toys off doorway lines',()=>{
 for(const m of maps){
  const L=levels[m.id],P=PLACES[m.id]
  const far=(x,z,y,need,what)=>{for(const s of L.sites)if(Math.abs(y-s.y)<3)assert.ok(Math.hypot(x-s.x,z-s.z)>=need,`${m.id} ${what} at ${x},${z} crowds site ${s.name}`)}
  const doors=[]
  for(const a of L.areas){
   const d=L.links.filter(l=>(l.a===a.id||l.b===a.id)&&!l.ramp).map(l=>{const p=l.portal,mid=(p.lo+p.hi)/2;return p.k==='x'?{x:p.at,z:mid}:{x:mid,z:p.at}})
   if(a.tag?.startsWith('site'))d.push({x:(a.x0+a.x1)/2,z:(a.z0+a.z1)/2})
   for(const p of d)for(const q of d)if(p!==q)doors.push([p,q,a.y])
  }
  const onLine=(x,z,y)=>doors.some(([p,q,ay])=>{
   if(Math.abs(ay-y)>.5)return false
   const dx=q.x-p.x,dz=q.z-p.z,k=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz)))
   return Math.hypot(p.x+dx*k-x,p.z+dz*k-z)<.6
  })
  for(const [kind,x,z,,o={}] of P.toys){
   const y=o.at??L.groundAt(x,z,(o.y??0)+.3,.05)
   assert.ok(Number.isFinite(y)&&y>-1,`${m.id} ${kind} at ${x},${z} has ground`)
   if(o.y!=null&&o.at==null)assert.ok(Math.abs(y-o.y)<.3,`${m.id} ${kind} sits on its perch (${y})`)
   far(x,z,y,4,kind)
   if(!o.path&&!o.zone&&y<.5)assert.ok(!onLine(x,z,y),`${m.id} ${kind} at ${x},${z} stands on a doorway line`)
   for(const [px,pz] of o.path||[])far(px,pz,y,4,kind+' path')
   if(o.zone)far(o.zone[0],o.zone[1],y,4+o.zone[2],kind+' zone')
  }
  for(const [px,pz] of P.band)assert.ok(L.areaAt(px,.2,pz),`${m.id} band corner ${px},${pz} on the ground floor`)
 }
})

// Generated maps (the menu's Random map) bake their tour into the graph; mapgen.test.js checks it.
// The parade is a grand tour: a lap of every ground-floor room it can march through (OFFTOUR: a dead end too narrow to
// wheel round in, or one whose only way on is over the belt) and past every set piece (each landmark's collision box
// within 8 m of the drum major; flat decals don't count), clear of walls, props, ramps, belts, the car lift, the other toys and the plant spots.
const OFFTOUR={yard:['stairs'],park:['slideBay','ladder'],factory:['belt']}
const DECOR={...toyDecor,...yardDecor,...townDecor,...factoryDecor}
const setPieces=L=>{const out=new Map()
 for(const b of L.boxes){const k=b.prop?.kind;if(!k||!DECOR[k]||b.y0>1||b.y1-b.y0<.3)continue;const a=L.areaAt((b.x0+b.x1)/2,.2,(b.z0+b.z1)/2)
  if(a?.y===0){if(!out.has(b.prop))out.set(b.prop,{kind:k,room:a.id,boxes:[]});out.get(b.prop).boxes.push(b)}}
 return [...out.values()]}
test('the band parades a grand tour of the map',()=>{
 for(const m of maps){
  const L=levels[m.id],P=PLACES[m.id],r=path(P.band),o={},rooms=new Set(),b=[0,1].map(t=>base(L,t)),pieces=setPieces(L),near=[0,0]
  assert.ok(routeClear(L,P.band,.75),`${m.id} band route clear of walls, props, ramps and movers`)
  const seen=pieces.map(()=>Infinity)
  let site=0
  for(let s=0;s<r.total;s+=.5){
   r.at(s,o);const a=L.areaAt(o.x,.2,o.z)
   assert.ok(a&&a.y===0,`${m.id} band leaves the ground floor at ${o.x.toFixed(1)},${o.z.toFixed(1)}`)
   rooms.add(a.id);if(a.tag?.startsWith('site'))site+=.5
   for(const p of L.sites)assert.ok(Math.hypot(o.x-p.x,o.z-p.z)>3.5,`${m.id} band over plant spot ${p.name}`)
   for(const q of [...L.belts,...L.lifts])assert.ok(Math.hypot(Math.max(q.x0-o.x,0,o.x-q.x1),Math.max(q.z0-o.z,0,o.z-q.z1))>1.5,`${m.id} band by a belt or lift`)
   for(const [kind,x,z,,t={}] of P.toys){
    if((t.y??0)>1||(t.at??0)>1)continue
    const pts=t.path?(t.pingpong?t.path:[...t.path,t.path[0]]):null
    const d=pts?Math.min(...pts.slice(1).map((q,i)=>seg(o,pts[i],q))):Math.hypot((t.zone?.[0]??x)-o.x,(t.zone?.[1]??z)-o.z)-(t.zone?.[2]??0)
    assert.ok(d>1.2,`${m.id} band marches through the ${kind} at ${o.x.toFixed(1)},${o.z.toFixed(1)}`)
   }
   pieces.forEach((e,i)=>{for(const q of e.boxes)seen[i]=Math.min(seen[i],Math.hypot(Math.max(q.x0-o.x,0,o.x-q.x1),Math.max(q.z0-o.z,0,o.z-q.z1)))})
   if(s%2===0){const q={x:o.x,y:0,z:o.z},d0=L.pathLength(b[0],q),d1=L.pathLength(b[1],q);if(d0<d1-10)near[0]++;if(d1<d0-10)near[1]++}
  }
  const missed=L.areas.filter(a=>a.y===0&&!rooms.has(a.id)).map(a=>a.id)
  assert.deepEqual(missed,OFFTOUR[m.id]||[],`${m.id} band skips rooms`)
  pieces.forEach((e,i)=>assert.ok(seen[i]<=8,`${m.id} band passes the ${e.kind} in ${e.room} no nearer than ${seen[i].toFixed(1)} m`))
  assert.ok(near[0]>40&&near[1]>40,`${m.id} band tours both halves (${near})`)
  assert.ok(site<.3*r.total,`${m.id} band spends ${site} m of ${r.total.toFixed(0)} on the bomb sites`)
  const lap=r.total/PARADE
  assert.ok(lap>300&&lap<600,`${m.id} lap ${lap.toFixed(0)} s`)
 }
})

// No about-turns: the band leaves a room by a different door from the one it came in by, wherever the room has two
// doorways it can march through (wide enough at 0.75 m clearance, not over a belt, not into an OFFTOUR room). In a dead
// end it wheels round inside and comes back out (the Toy Factory's Pallet Bay, Packing Room and Tape Room: the belt
// and the tape gun close their other doors).
test('the band never leaves a room by the door it came in through',()=>{
 for(const m of maps){
  const L=levels[m.id],r=path(PLACES[m.id].band),o={},seq=[],off=new Set(OFFTOUR[m.id]||[])
  const ground=new Set(L.areas.filter(a=>a.y===0&&!off.has(a.id)).map(a=>a.id)),pieces=new Set(setPieces(L).map(e=>e.room))
  const usable=p=>{for(let t=p.lo+.75;t<=p.hi-.75;t+=.05)if(routeClear(L,p.k==='x'?[[p.at-1.2,t],[p.at+1.2,t]]:[[t,p.at-1.2],[t,p.at+1.2]],.75))return true;return false}
  const doors=new Map([...ground].map(id=>[id,new Set()]))
  for(const l of L.links)if(ground.has(l.a)&&ground.has(l.b)&&l.portal&&usable(l.portal)){doors.get(l.a).add(l.b);doors.get(l.b).add(l.a)}
  for(let s=0;s<r.total;s+=.25){r.at(s,o);const a=L.areaAt(o.x,.2,o.z);if(a&&a.id!==seq.at(-1))seq.push(a.id)}
  if(seq[0]===seq.at(-1))seq.pop()
  seq.forEach((room,i)=>{
   const from=seq.at(i-1),to=seq[(i+1)%seq.length]
   assert.ok(from!==to||doors.get(room).size<2,`${m.id} band turns back out of ${room}${pieces.has(room)?' (a set-piece room)':''} into ${from}`)
  })
 }
})

test('a fight nearby makes toys stop, turn to watch, show amusement, then go back to playing',()=>{
 const heard=[],toys=toysOf('bunk',(n,at)=>heard.push(n))
 for(let i=0;i<60;i++)toys.update(1/60)
 const tea=toys.toys.filter(t=>t.kind==='teddy'||t.kind==='doll').slice(0,3),dog=toys.toys.find(t=>t.kind==='dog')
 const fight={x:-28,y:0,z:-16}
 toys.event('shot',fight)
 for(const t of tea)assert.equal(t.state,'watch')
 assert.equal(dog.state,'idle','too far away to notice')
 for(let i=0;i<100;i++)toys.update(1/60)
 for(const t of tea){
  const head=t.bySlot.head.rot,want=Math.atan2(fight.x-t.x,-(fight.z-t.z))
  // The head (plus whatever the body turned) points toward the fight.
  const facing=t.yaw-head[1],off=Math.abs(Math.atan2(Math.sin(want-facing),Math.cos(want-facing)))
  assert.ok(t.w>.5&&off<.5,`${t.kind} watches (${off.toFixed(2)})`)
 }
 toys.event('ko',fight)
 let amused=0
 for(let i=0;i<120;i++){toys.update(1/60);amused+=tea.filter(t=>t.amuse).length}
 assert.ok(amused>0,'amusement shows')
 for(let i=0;i<600;i++)toys.update(1/60)
 for(const t of tea){assert.equal(t.state,'idle');assert.ok(t.w<.05)}
 // The band marks time while any member watches.
 const band=toys.toys.filter(t=>t.o.band!=null),start=band.map(t=>[t.x,t.z])
 toys.event('shot',{x:band[0].x+2,y:0,z:band[0].z})
 for(let i=0;i<90;i++)toys.update(1/60)
 const moved=Math.max(...band.map((t,i)=>Math.hypot(t.x-start[i][0],t.z-start[i][1])))
 for(let i=0;i<120;i++)toys.update(1/60)
 assert.ok(band.some(t=>t.state==='watch'||t.amuse))
 const later=band.map(t=>[t.x,t.z]);toys.update(1/60)
 assert.ok(Math.hypot(band[0].x-later[0][0],band[0].z-later[0][1])<.01,'stopped to watch (moved '+moved.toFixed(2)+')')
})

test('a shot through a toy knocks it over with a boink; it gets back up',()=>{
 const heard=[],toys=toysOf('yard',(n)=>heard.push(n))
 toys.update(1/60)
 const g=toys.toys.find(t=>t.kind==='gnome'),mid={x:g.x,y:g.y+.35,z:g.z}
 assert.equal(toys.hit({x:mid.x-10,y:mid.y,z:mid.z},{x:mid.x-1,y:mid.y,z:mid.z}),0,'short of it')
 assert.equal(toys.hit({x:mid.x-10,y:mid.y,z:mid.z},{x:mid.x+10,y:mid.y,z:mid.z}),1)
 assert.equal(g.state,'down');assert.deepEqual(heard,['boink'])
 for(let i=0;i<30;i++)toys.update(1/60)
 const tilt=new T.Euler().setFromRotationMatrix(g.bySlot.body.m)
 assert.ok(Math.abs(tilt.x)+Math.abs(tilt.z)>1,'lying down')
 toys.event('ko',mid);assert.equal(g.state,'down','no watching from the floor')
 for(let i=0;i<300;i++)toys.update(1/60)
 assert.equal(g.state,'idle')
 toys.hit({x:mid.x-10,y:mid.y,z:mid.z},{x:mid.x+10,y:mid.y,z:mid.z});toys.reset()
 assert.equal(g.state,'idle')
})
