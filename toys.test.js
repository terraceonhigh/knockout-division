import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './vendor/three.js'
import {compile} from './level.js'
import {maps} from './maps.js'
import {createToys,layout,KINDS,PLACES,path} from './toys.js'

const levels=Object.fromEntries(maps.map(m=>[m.id,compile(m.graph)]))
const draws=o=>{let n=0;o.traverse(v=>{if(v.isMesh&&v.visible!==false)n++});return n}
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
  // The band parades through non-site rooms on one floor.
  for(const [x,z] of P.band){
   const a=L.areaAt(x,0.2,z)
   assert.ok(a&&!a.tag?.startsWith('site'),`${m.id} band at ${x},${z}`)
   far(x,z,0,8,'band')
  }
  const r=path(P.band),o={}
  for(let s=0;s<r.total;s+=.5){r.at(s,o);assert.ok(L.areaAt(o.x,.2,o.z),`${m.id} band route leaves the floor at ${o.x.toFixed(1)},${o.z.toFixed(1)}`)}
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
