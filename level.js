// Compiles an area graph (see docs/SPEC.md) into collision boxes, ramps, queries and routing.
import {arena} from './arena.js'
import {WALK,STAND} from './physics.js'
export const STEP=.45
const R=.35,E=1e-6,WALL=.3,RAIL=.2,CELL=4,RUN=6
// Belt directions, and the lift's defaults: seconds waiting at each stop, travel m/s.
const DIRS={'x+':[1,0],'x-':[-1,0],'z+':[0,1],'z-':[0,-1]},WAIT=3,LIFT=1.4
const clamp=(v,l,h)=>v<l?l:v>h?h:v
const span=(a,k)=>k==='x'?[a.x0,a.x1]:[a.z0,a.z1]
const other=k=>k==='x'?'z':'x'

export function compile(graph){
 const W=graph.wall??3.6
 const areas=graph.areas.map(a=>({thick:.35,...a}))
 const byId=new Map(areas.map(a=>[a.id,a]))
 const links=graph.links.map(l=>({...l}))
 const props=(graph.props||[]).map(p=>({...p}))
 const boxes=[],ramps=[]
 const box=(x0,y0,z0,x1,y1,z1,kind,extra)=>boxes.push({x0,y0,z0,x1,y1,z1,kind,...extra})
 const get=id=>{const a=byId.get(id);if(!a)throw Error(`link to unknown area ${id}`);return a}
 for(const l of links){l.A=get(l.a);l.B=get(l.b)}
 const inRect=(o,x,z)=>x>=o.x0&&x<=o.x1&&z>=o.z0&&z<=o.z1
 // Conveyor belts: area option belt:{dir,speed,x0?,z0?,x1?,z1?} (or a list of them); the whole floor unless a strip is given.
 const belts=[],beltsOf=new Map()
 for(const a of areas)for(const b of [a.belt??[]].flat()){
  const d=DIRS[b.dir],speed=b.speed??3.5,r={x0:b.x0??a.x0,z0:b.z0??a.z0,x1:b.x1??a.x1,z1:b.z1??a.z1}
  if(!d)throw Error(`belt in ${a.id}: dir must be x+, x-, z+ or z-`)
  if(!(speed>0&&speed<WALK))throw Error(`belt in ${a.id}: speed must be above 0 and below the ${WALK} m/s walk (physics.js WALK)`)
  if(r.x0<a.x0-E||r.x1>a.x1+E||r.z0<a.z0-E||r.z1>a.z1+E||r.x1-r.x0<.5||r.z1-r.z0<.5)throw Error(`belt in ${a.id}: strip must lie inside the area`)
  const o={...r,y:a.y,dir:b.dir,speed,vx:d[0]*speed,vz:d[1]*speed,area:a}
  belts.push(o);beltsOf.has(a)||beltsOf.set(a,[]);beltsOf.get(a).push(o)
 }

 for(const a of areas){
  box(a.x0,a.y-a.thick,a.z0,a.x1,a.y,a.z1,'floor',{area:a})
  if(a.roof)box(a.x0,a.roof,a.z0,a.x1,a.roof+.3,a.z1,'roof',{area:a})
 }
 // Ramps: footprint lies inside the lower area; the high end is the side touching the upper area.
 function high(l,hi){
  const gap=(x,z)=>Math.hypot(x-clamp(x,hi.x0,hi.x1),z-clamp(z,hi.z0,hi.z1))
  const mx=(l.x0+l.x1)/2,mz=(l.z0+l.z1)/2
  const sides=[['x',-1,gap(l.x0,mz)],['x',1,gap(l.x1,mz)],['z',-1,gap(mx,l.z0)],['z',1,gap(mx,l.z1)]].sort((p,q)=>p[2]-q[2])
  return l.axis?[l.axis,l.sign,0]:sides[0]
 }
 for(const l of links)if(l.kind==='ramp'||l.kind==='stairs'){
  const [lo,hi]=l.A.y<l.B.y?[l.A,l.B]:[l.B,l.A]
  const [axis,sign]=high(l,hi)
  l.ramp={x0:l.x0,z0:l.z0,x1:l.x1,z1:l.z1,y0:lo.y,y1:hi.y,axis,sign,kind:l.kind,link:l,lo,hi}
  ramps.push(l.ramp)
 }
 // Car lifts: link kind 'lift', footprint inside the lower area with its high side touching the upper area.
 // The platform is the top of a solid column over the whole footprint: nobody can stand under it, so nothing is
 // ever crushed. A thin gate across the top opening is shut unless the platform waits at the top.
 const lifts=[]
 for(const l of links)if(l.kind==='lift'){
  const [lo,hi]=l.A.y<l.B.y?[l.A,l.B]:[l.B,l.A],[axis,sign,gap]=high(l,hi),H=hi.y-lo.y,name=`lift ${l.a}-${l.b}`
  const [a,b]=span(l,axis),[c0,c1]=span(l,other(axis)),low=sign>0?a:b,top=sign>0?b:a,[l0,l1]=span(lo,axis)
  const over=c=>c.x0<l.x1-E&&l.x0<c.x1-E&&c.z0<l.z1-E&&l.z0<c.z1-E
  if(H<1)throw Error(`${name}: floors must differ by 1 m or more`)
  if(l.x0<lo.x0-E||l.x1>lo.x1+E||l.z0<lo.z0-E||l.z1>lo.z1+E)throw Error(`${name}: footprint must lie inside the lower area`)
  if(gap>.05||b-a<1.6||c1-c0<1.6)throw Error(`${name}: footprint must be 1.6 m+ each way and touch the upper area`)
  const [h0,h1]=span(hi,axis)
  if(sign>0?low-l0<1.3:l1-low<1.3)throw Error(`${name}: leave 1.3 m of lower floor beyond the low side`)
  if(sign>0?h1-top<1.3:top-h0<1.3)throw Error(`${name}: leave 1.3 m of upper floor beyond the top side`)
  for(const c of areas)if(c!==lo&&c.y>lo.y&&over(c))throw Error(`${name}: ${c.id} hangs over the shaft`)
  if(lo.roof&&lo.roof<hi.y+2.2)throw Error(`${name}: roof too low over the shaft`)
  for(const p of props)if(!p.ghost&&over({x0:p.x-p.w/2,x1:p.x+p.w/2,z0:p.z-p.d/2,z1:p.z+p.d/2}))throw Error(`${name}: prop ${p.kind} in the shaft`)
  const wait=l.wait??WAIT,travel=H/(l.speed??LIFT)
  const m={x0:l.x0,z0:l.z0,x1:l.x1,z1:l.z1,y0:lo.y,y1:hi.y,axis,sign,low,top,link:l,lo,hi,wait,travel,cycle:2*(wait+travel),
   phase:l.phase??0,y:lo.y,end:'bottom'}
  box(l.x0,lo.y-lo.thick,l.z0,l.x1,lo.y,l.z1,'lift',{lift:m,ledge:true})
  m.box=boxes.at(-1)
  // Gate: 12 cm inside the footprint along the top edge, parked far below the world while open.
  const [g0,g1]=[top-sign*.12,top].sort((p,q)=>p-q)
  if(axis==='x')box(g0,-1e4,l.z0,g1,-1e4,l.z1,'gate',{lift:m})
  else box(l.x0,-1e4,g0,l.x1,-1e4,g1,'gate',{lift:m})
  m.gate=boxes.at(-1)
  l.lift=m;lifts.push(m)
 }
 const rampY=(m,x,z)=>{
  const [a,b]=span(m,m.axis),v=m.axis==='x'?x:z
  const t=clamp(m.sign>0?(v-a)/(b-a):(b-v)/(b-a),0,1)
  return m.y0+(m.y1-m.y0)*t
 }

 // Portal geometry of a link on an edge line: {k: fixed axis, at, lo, hi} or null.
 function portal(l){
  if(l.ramp||l.lift){
   const m=l.ramp||l.lift,k=m.axis,[a,b]=span(m,k)
   const [lo,hi]=span(m,other(k))
   return {k,at:m.sign>0?b:a,lo,hi}
  }
  const k=l.x1-l.x0<l.z1-l.z0?'x':'z',[a,b]=span(l,k),[lo,hi]=span(l,other(k))
  return {k,at:(a+b)/2,lo,hi}
 }
 for(const l of links)l.portal=portal(l)

 // Walls: every edge segment without a portal gets a wall (or rail) just inside the area, capped under higher floors.
 for(const a of areas){
  const h=a.wall??W
  for(const k of ['x','z'])for(const side of [0,1]){
   const at=span(a,k)[side],[e0,e1]=span(a,other(k)),out=side?1:-1
   const gaps=[]
   for(const l of links){
    if(l.A!==a&&l.B!==a)continue
    const o=l.A===a?l.B:l.A,p=l.portal
    if(p.k!==k||Math.abs(p.at-at)>.05)continue
    const [o0,o1]=span(o,k),edge=Math.abs(o0-at)<E||Math.abs(o1-at)<E
    if(!edge&&!(o0<at&&at<o1))continue
    const g0=Math.max(p.lo,e0),g1=Math.min(p.hi,e1)
    if(g1-g0<.05)continue
    gaps.push([g0,g1])
    // Lower side of a height change gets a cliff face, tucked under the higher side.
    if(o.y>a.y+E&&edge)segment(k,at,g0,g1,a.y,o.y,'wall',out,WALL,a,true)
   }
   gaps.sort((p,q)=>p[0]-q[0])
   // Walls beside a ramp rise with it, so its top can't be used to step over them.
   let top=a.y+h
   for(const m of ramps)if(m.lo===a&&Math.abs(clamp(at,...span(m,k))-at)<1&&span(m,other(k))[0]<e1&&span(m,other(k))[1]>e0)top=Math.max(top,m.y1+h)
   let c=e0
   for(const [g0,g1] of [...gaps,[e1,e1]]){
    if(g0>c+E){
     if(a.rail)segment(k,at,c,g0,a.y,a.y+1.1,'rail',out,RAIL,a)
     else if(h>0)segment(k,at,c,g0,a.y,top,'wall',out,WALL,a)
    }
    c=Math.max(c,g1)
   }
  }
 }
 // Emits a wall strip on line k=at from lo..hi, splitting it under any higher area slab it meets.
 function segment(k,at,lo,hi,y0,y1,kind,out,th,area,cliff){
  const cuts=[lo,hi]
  const covers=[]
  for(const c of areas){
   if(c===area||c.y<=y0+E)continue
   const [c0,c1]=span(c,k),[d0,d1]=span(c,other(k))
   const inside=c0<at-E&&at<c1-E,touch=!inside&&c0<=at+E&&at<=c1+E
   if(!inside&&!touch||d1<=lo+E||d0>=hi-E)continue
   const top=inside?c.y-c.thick:c.y
   if(cliff&&touch||top>=y1)continue
   covers.push([d0,d1,top,touch]);cuts.push(clamp(d0,lo,hi),clamp(d1,lo,hi))
  }
  cuts.sort((p,q)=>p-q)
  for(let i=0;i<cuts.length-1;i++){
   const s0=cuts[i],s1=cuts[i+1],m=(s0+s1)/2
   if(s1-s0<E)continue
   let top=y1,ledge=cliff
   for(const [d0,d1,t,touch] of covers)if(d0<m&&m<d1&&t<top){top=t;ledge=touch}
   if(top<=y0+.05)continue
   const f0=at,f1=cliff?at+out*th:at-out*th
   const [n0,n1]=[Math.min(f0,f1),Math.max(f0,f1)]
   // An uncapped wall or rail blocks at any height (no mantling over it mid-jump);
   // a wall flush with a higher floor is a ledge you can stand on.
   const o={area,open:!cliff&&top===y1,ledge}
   if(k==='x')box(n0,y0,s0,n1,top,s1,kind,o)
   else box(s0,y0,n0,s1,top,n1,kind,o)
  }
 }
 const lowest=(x,z)=>{
  let y=Infinity
  for(const a of areas)if(x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1)y=Math.min(y,a.y)
  return y===Infinity?0:y
 }
 const ghosts=[]
 for(const p of props){
  p.y??=lowest(p.x,p.z)
  // ghost: drawn but not solid (decoration overhead: a raised portcullis, a high spine). Kept in `ghosts` for mesh.js.
  if(p.ghost)ghosts.push({x0:p.x-p.w/2,y0:p.y,z0:p.z-p.d/2,x1:p.x+p.w/2,y1:p.y+p.h,z1:p.z+p.d/2,kind:'prop',prop:p})
  else box(p.x-p.w/2,p.y,p.z-p.d/2,p.x+p.w/2,p.y+p.h,p.z+p.d/2,'prop',{prop:p})
 }

 const bounds={x0:Math.min(...areas.map(a=>a.x0)),z0:Math.min(...areas.map(a=>a.z0)),x1:Math.max(...areas.map(a=>a.x1)),z1:Math.max(...areas.map(a=>a.z1))}
 // Uniform grid over boxes and ramps for cheap local queries.
 const grid=new Map()
 const cells=(x0,z0,x1,z1,f)=>{
  for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++)for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++)f(i+','+j)
 }
 for(const o of [...boxes,...ramps])cells(o.x0,o.z0,o.x1,o.z1,c=>{grid.has(c)||grid.set(c,[]);grid.get(c).push(o)})
 let stamp=0
 function near(x,z,r){
  const s=++stamp,out=[]
  cells(x-r,z-r,x+r,z+r,c=>{for(const o of grid.get(c)||[])if(o.seen!==s){o.seen=s;out.push(o)}})
  return out
 }
 const d2=(o,x,z)=>{const dx=x-clamp(x,o.x0,o.x1),dz=z-clamp(z,o.z0,o.z1);return dx*dx+dz*dz}
 const walkable=o=>o.kind==='floor'||o.kind==='prop'||o.ledge

 function groundAt(x,z,y,r=R){
  let best=-Infinity
  for(const o of near(x,z,r)){
   if(d2(o,x,z)>r*r)continue
   if(o.axis){
    const u=o.axis==='x'?[x+o.sign*r,z]:[x,z+o.sign*r],v=o.axis==='x'?[x-o.sign*r,z]:[x,z-o.sign*r]
    const hi=rampY(o,clamp(u[0],o.x0,o.x1),clamp(u[1],o.z0,o.z1)),lo=rampY(o,clamp(v[0],o.x0,o.x1),clamp(v[1],o.z0,o.z1))
    const t=hi<=y+STEP?hi:lo<=y+STEP?lo:-Infinity
    if(t>best)best=t
   }else if(walkable(o)&&o.y1<=y+STEP&&o.y1>best)best=o.y1
  }
  return best
 }
 // Lowest solid underside above the feet (for head bumps); Infinity if open sky.
 function ceilAt(x,z,y,r=R){
  let c=Infinity
  for(const o of near(x,z,r))if(!o.axis&&o.y0>y+STEP&&o.y0<c&&d2(o,x,z)<r*r)c=o.y0
  return c
 }
 // Pushes a circle out of every solid overlapping the body. Returns adjusted [x,z].
 function resolve(x,z,y,h,r){
  for(let it=0;it<6;it++){
   let hit=false
   for(const o of near(x,z,r)){
    const cx=clamp(x,o.x0,o.x1),cz=clamp(z,o.z0,o.z1)
    let dx=x-cx,dz=z-cz,dd=dx*dx+dz*dz
    if(dd>=r*r-1e-7)continue
    if(o.axis){if(rampY(o,cx,cz)<=y+STEP||o.y0>=y+h)continue}
    // Only walkable tops can be stepped (or mantled) onto; walls and rails block from the feet up.
    else if(!o.open&&o.y1<=y+(walkable(o)?STEP:.02)||o.y0>=y+h)continue
    hit=true
    if(dd>1e-12){const d=Math.sqrt(dd),k=(r-d)/d;x+=dx*k;z+=dz*k;continue}
    // Centre inside: leave by the shallowest face.
    const f=[[o.x0-r-x,0],[o.x1+r-x,0],[0,o.z0-r-z],[0,o.z1+r-z]].sort((p,q)=>Math.abs(p[0]+p[1])-Math.abs(q[0]+q[1]))[0]
    x+=f[0];z+=f[1]
   }
   if(!hit)return [x,z,true]
  }
  return [x,z,false]
 }
 function move(p,dx,dz,r=R){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(r*.4))),h=p.height||1.8
  for(let i=0;i<n;i++){
   let ok=false
   for(const [sx,sz] of [[dx/n,dz/n],[dx/n,0],[0,dz/n]]){
    if(!sx&&!sz)continue
    let x=clamp(p.x+sx,bounds.x0+r,bounds.x1-r),z=clamp(p.z+sz,bounds.z0+r,bounds.z1-r)
    let y=p.y
    const g=groundAt(x,z,y,r)
    if(g>y)y=g
    let free
    ;[x,z,free]=resolve(x,z,y,h,r)
    if(!free)continue // wedged in a gap narrower than the body
    x=clamp(x,bounds.x0+r,bounds.x1-r);z=clamp(z,bounds.z0+r,bounds.z1-r)
    // The centre must stay over something walkable: no hanging out over the void past a rail.
    const f=groundAt(x,z,y,r)
    if(groundAt(x,z,y,.005)===-Infinity)continue
    p.x=x;p.z=z;p.y=Math.max(y,f>y?f:y);ok=true
    // Stay glued when walking down ramps/steps; real drops fall under physics.
    if(p.onGround!==false&&f<p.y&&p.y-f<=STEP)p.y=f
    break
   }
   if(!ok)break
  }
 }

 // Ray vs boxes and stepped ramp blocks.
 const solids=[...boxes]
 for(const m of ramps)for(let i=0;i<4;i++){
  const [a,b]=span(m,m.axis),s=a+(b-a)*i/4,e=a+(b-a)*(i+1)/4
  const top=rampY(m,m.axis==='x'?(m.sign>0?s:e):m.x0,m.axis==='z'?(m.sign>0?s:e):m.z0)
  const q=m.axis==='x'?{x0:s,x1:e,z0:m.z0,z1:m.z1}:{x0:m.x0,x1:m.x1,z0:s,z1:e}
  solids.push({...q,y0:m.y0-.35,y1:top,kind:'ramp'})
 }
 // Rails are railings: shots, sight and blasts go through them; thrown nades (rails=true) still bounce off.
 function ray(a,b,rails=false){
  const d=[b.x-a.x,b.y-a.y,b.z-a.z],o=[a.x,a.y,a.z]
  const mn=[Math.min(a.x,b.x),Math.min(a.y,b.y),Math.min(a.z,b.z)],mx=[Math.max(a.x,b.x),Math.max(a.y,b.y),Math.max(a.z,b.z)]
  let best=1
  for(const s of solids){
   if(!rails&&(s.kind==='rail'||s.kind==='gate'))continue
   if(s.x1<mn[0]||s.x0>mx[0]||s.y1<mn[1]||s.y0>mx[1]||s.z1<mn[2]||s.z0>mx[2])continue
   let t0=0,t1=best
   const lo=[s.x0,s.y0,s.z0],hi=[s.x1,s.y1,s.z1]
   for(let i=0;i<3&&t0<=t1;i++){
    if(Math.abs(d[i])<1e-12){if(o[i]<lo[i]||o[i]>hi[i])t0=2;continue}
    let u=(lo[i]-o[i])/d[i],v=(hi[i]-o[i])/d[i]
    if(u>v)[u,v]=[v,u]
    if(u>t0)t0=u;if(v<t1)t1=v
   }
   if(t0<=t1&&t0<best)best=t0
  }
  return best
 }
 const eye=p=>({x:p.x,y:p.y+1.55-.5*(p.crouch||0),z:p.z})
 const clear=(p,q)=>ray(eye(p),eye(q))>=1||ray(eye(p),{x:q.x,y:q.y+1.05-.3*(q.crouch||0),z:q.z})>=1
 const canSee=(p,point)=>ray(eye(p),point)>=1

 function areaAt(x,y,z){
  let best=null
  for(const a of areas)if(x>=a.x0-.01&&x<=a.x1+.01&&z>=a.z0-.01&&z<=a.z1+.01&&a.y<=y+STEP&&(!best||a.y>best.y))best=a
  return best
 }
 // Like areaAt but never null: falls back to the nearest reachable-height area.
 function nodeAt(x,y=0,z){
  const a=areaAt(x,y,z)
  if(a&&y-a.y<=STEP)return a
  // Standing on a ledge with the centre just past it: the floor underfoot wins.
  for(const c of areas)if(Math.abs(c.y-y)<=STEP&&Math.hypot(x-clamp(x,c.x0,c.x1),z-clamp(z,c.z0,c.z1))<=R+.01)return c
  if(a)return a
  let best=null,bd=Infinity
  for(const c of areas){
   const d=Math.hypot(x-clamp(x,c.x0,c.x1),z-clamp(z,c.z0,c.z1))+(c.y>y+STEP?50:0)
   if(d<bd){bd=d;best=c}
  }
  return best
 }

 // Directed edges with an entry point (in `from`) and exit point (in `to`).
 const edges=[],out=new Map(areas.map(a=>[a,[]]))
 for(const l of links)for(const [from,to] of l.kind==='drop'?[[l.A,l.B]]:[[l.A,l.B],[l.B,l.A]]){
  const p=l.portal,k=p.k,m=l.ramp
  let dir,enter,leave
  if(l.lift){
   // Lift leg: wait spot outside the footprint -> board at its centre -> step off on the far side. Its cost adds the
   // average wait plus the ride, as meters at the reference run speed.
   const t=l.lift,up=to===t.hi,lat=(p.lo+p.hi)/2,c=(span(t,k)[0]+span(t,k)[1])/2,pt=(f,y)=>k==='x'?{x:f,y,z:lat}:{x:lat,y,z:f}
   const below=pt(t.low-t.sign*.9,t.y0),above=pt(t.top+t.sign*.9,t.y1)
   const e={from,to,link:l,k,dir:up?t.sign:-t.sign,lo:p.lo,hi:p.hi,lift:t,up,entry:up?below:above,exit:up?above:below,board:pt(c,up?t.y0:t.y1)}
   e.len=dist3(e.entry,e.board)+Math.abs(t.y1-t.y0)+Math.hypot(e.exit.x-e.board.x,e.exit.z-e.board.z)
   e.cost=e.len+(t.cycle/2+t.travel)*RUN
   t[up?'upEdge':'downEdge']=e
   edges.push(e);out.get(from).push(e);continue
  }
  if(m){
   const [a,b]=span(m,k),low=m.sign>0?a:b,high=m.sign>0?b:a,up=to===m.hi
   dir=up?m.sign:-m.sign;enter=(up?low:high)-dir*.6;leave=(up?high:low)+dir*.8
  }else{
   const [f0,f1]=span(from,k)
   dir=Math.abs(f1-p.at)<.06?1:Math.abs(f0-p.at)<.06?-1:Math.sign((span(to,k)[0]+span(to,k)[1])/2-p.at)
   enter=p.at-dir*.6;leave=p.at+dir*(l.kind==='drop'?1.2:.8)
  }
  const mid=(p.lo+p.hi)/2,pt=(f,y)=>k==='x'?{x:f,y,z:mid}:{x:mid,y,z:f}
  const e={from,to,link:l,k,dir,enter,leave,lo:p.lo,hi:p.hi,m,entry:pt(enter,from.y),exit:pt(leave,to.y)}
  e.len=e.cost=dist3(e.entry,e.exit)
  edges.push(e);out.get(from).push(e)
 }
 // Walking cost of a straight leg inside area a: belt pieces count by how fast you cover them at the reference run
 // speed (with the belt about 0.6x, across it more, against it up to 8x). Without belts it is plain distance.
 function leg(a,p,q,flat){
  const d=flat?Math.hypot(p.x-q.x,p.z-q.z):dist3(p,q),bs=beltsOf.get(a),L=Math.hypot(q.x-p.x,q.z-p.z)
  if(!bs||L<E)return d
  const ux=(q.x-p.x)/L,uz=(q.z-p.z)/L
  let f=0
  for(let i=0;i<8;i++){
   const t=(i+.5)/8,b=bs.find(b=>inRect(b,p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t))
   if(!b){f+=1;continue}
   const ub=ux*b.vx+uz*b.vz,w=ub+Math.sqrt(Math.max(0,RUN*RUN-b.speed*b.speed+ub*ub))
   f+=w>RUN/8?RUN/w:8
  }
  return d*f/8
 }
 // Lifts only route upward once a clock drives them (setTime); before that they sit at the bottom and the top
 // opening works as a drop.
 let clock=null
 const usable=e=>!(e.lift&&e.up&&clock===null)
 // Cost-to-go per destination area, computed lazily (Dijkstra over directed edges).
 const tables=new Map()
 function table(T){
  if(tables.has(T))return tables.get(T)
  const cost=new Map(),done=new Set()
  for(const e of edges)if(e.to===T&&usable(e))cost.set(e,e.cost)
  for(;;){
   let e=null,c=Infinity
   for(const [f,v] of cost)if(!done.has(f)&&v<c){c=v;e=f}
   if(!e)break
   done.add(e)
   for(const f of edges)if(f.to===e.from&&f.to!==T&&usable(f)){
    const v=c+f.cost+leg(e.from,f.exit,e.entry)
    if(v<(cost.get(f)??Infinity))cost.set(f,v)
   }
  }
  tables.set(T,cost);return cost
 }
 function waypoint(e,p){
  // Aim through doorway centres: maps keep centre-to-centre lines clear of props.
  const s=e.k==='x'?p.z:p.x,f=e.k==='x'?p.x:p.z,pad=R+.15
  const lat=(e.lo+e.hi)/2,inside=s>=e.lo+R&&s<=e.hi-R
  if(e.lift){
   // Lift legs carry a tag ({lift, end, board, wait}) so bots wait for the platform; route() itself stays static.
   const t=e.lift,end=e.up?'top':'bottom'
   if(inRect(t,p.x,p.z))return {...e.exit,lift:{lift:t,end}}
   if(inside&&(f-(e.up?t.low:t.top))*t.sign*(e.up?1:-1)<=0)return {...e.board,lift:{lift:t,end:e.up?'bottom':'top',board:true,wait:e.entry}}
   return e.entry
  }
  const at=(v,y)=>e.k==='x'?{x:v,y,z:lat}:{x:lat,y,z:v}
  // Aligned with the doorway (and not past a ramp's far end): head straight through.
  const ahead=!e.m||(f-e.leave)*e.dir<0
  if(inside&&ahead)return at(e.leave,e.to.y)
  // Beside or behind a ramp's body: walk round it along the roomier side first.
  if(e.m&&(f-e.enter)*e.dir>.3&&s>e.lo-R&&s<e.hi+R){
   const [a0,a1]=span(e.from,other(e.k)),side=e.lo-a0>a1-e.hi?e.lo-pad:e.hi+pad
   return e.k==='x'?{x:e.enter,y:e.from.y,z:side}:{x:side,y:e.from.y,z:e.enter}
  }
  return at(e.enter,e.from.y)
 }
 // Cheapest cost from point pt in area A to target (in area T).
 function costFrom(A,pt,T,target){
  if(A===T)return leg(A,pt,target)
  const tb=table(T)
  let c=Infinity
  for(const e of out.get(A)){const v=tb.get(e);if(v!==undefined)c=Math.min(c,leg(A,pt,e.entry)+v)}
  return c
 }
 // On a platform above the lower floor: get off at whichever end is cheaper from here (tagged with that end).
 function ride(t,target){
  const T=nodeAt(target.x,target.y??0,target.z),U=t.upEdge,D=t.downEdge
  const up=costFrom(t.hi,U.exit,T,target)<=costFrom(t.lo,D.exit,T,target)
  return {...(up?U:D).exit,lift:{lift:t,end:up?'top':'bottom'}}
 }
 function route(p,target){
  const t=lifts.length?lifts.find(t=>inRect(t,p.x,p.z)&&p.y>t.y0+.05&&p.y<t.y1+STEP):null
  if(t)return p.onGround===false?{x:p.x,y:p.y,z:p.z}:ride(t,target)
  const S=nodeAt(p.x,p.y,p.z),T=nodeAt(target.x,target.y??0,target.z)
  // Falling off a drop: hold still rather than steer back onto the ledge.
  if(p.y-S.y>1.2&&groundAt(p.x,p.z,p.y)<p.y-.05)return {x:p.x,y:p.y,z:p.z}
  if(S===T)return detour(p,target)
  const cost=table(T)
  let best=null,bc=Infinity
  for(const e of out.get(S)){
   const c=cost.get(e)
   if(c===undefined)continue
   const v=leg(S,p,e.entry,true)+c
   if(v<bc){bc=v;best=e}
  }
  return detour(p,best?waypoint(best,p):target)
 }
 // Steps round a tall prop standing on the straight line p->w, via its cheapest clear corner.
 const tall=boxes.filter(o=>o.kind==='prop'&&o.y1-o.y0>STEP)
 function cross(a,b,o,g){
  let t0=0,t1=1
  for(const [s,d,lo,hi] of [[a.x,b.x-a.x,o.x0-g,o.x1+g],[a.z,b.z-a.z,o.z0-g,o.z1+g]]){
   if(Math.abs(d)<1e-9){if(s<lo||s>hi)return false;continue}
   let u=(lo-s)/d,v=(hi-s)/d
   if(u>v)[u,v]=[v,u]
   t0=Math.max(t0,u);t1=Math.min(t1,v)
  }
  return t0<=t1
 }
 function detour(p,w){
  const y=p.y??0,g=R-.05,hit=tall.find(o=>o.y1>y+STEP&&o.y0<y+1.8&&cross(p,w,o,g)&&!cross(w,w,o,g))
  if(!hit)return w
  let best=w,bd=Infinity
  for(const x of [hit.x0-R-.3,hit.x1+R+.3])for(const z of [hit.z0-R-.3,hit.z1+R+.3]){
   const [rx,rz]=resolve(x,z,y,1.8,R)
   if(rx!==x||rz!==z||groundAt(x,z,y)===-Infinity||cross(p,{x,z},hit,g))continue
   const d=Math.hypot(x-p.x,z-p.z)+Math.hypot(w.x-x,w.z-z)+(cross({x,z},w,hit,g)?99:0)
   if(d<bd&&Math.hypot(x-p.x,z-p.z)>.2){bd=d;best={x,y,z}}
  }
  return best
 }
 function pathLength(a,b){
  let q={x:a.x,y:a.y??0,z:a.z},len=0
  for(let i=0;i<200;i++){
   const w=route(q,b)
   len+=dist3(q,w)
   if(w===b)return len
   if(dist3(q,w)<E)return Infinity
   q=w
  }
  return Infinity
 }

 const center=a=>{const x=(a.x0+a.x1)/2,z=(a.z0+a.z1)/2,y=groundAt(x,z,a.y,.05);return {x,y:y===-Infinity?a.y:y,z}}
 const sites=['A','B'].map(n=>areas.find(a=>a.tag==='site'+n)).filter(Boolean).map((a,i)=>({name:'AB'[i],...center(a),r:2.6,area:a}))
 const ground=(x,z)=>{const y=groundAt(x,z,1e3,.05);return y===-Infinity?0:y}
 // Spawns face the mid area (or the map centre). A spawn area holds 6 points 2.5 m apart: index 0 alone in front,
 // then two rows behind it, so every teammate is at least 135 degrees off the first player's view.
 // 'attack'/'defend' (DE) use the tagged spawn areas only; team numbers (TDM) add the areas marked tdm:0|1.
 const focus=(m=>m?center(m):{x:(bounds.x0+bounds.x1)/2,z:(bounds.z0+bounds.z1)/2})(areas.find(a=>a.tag==='mid'))
 const facing=(x,z)=>Math.atan2(focus.x-x,z-focus.z)
 function cluster(a){
  const c=center(a),yaw=facing(c.x,c.z),fx=Math.sin(yaw),fz=-Math.cos(yaw)
  return [[0,1],[-1,0],[1,0],[-1,-1],[0,-1],[1,-1]].map(([s,f])=>{
   let x=clamp(c.x-fz*s*2.5+fx*f*2.5,a.x0+.6,a.x1-.6),z=clamp(c.z+fx*s*2.5+fz*f*2.5,a.z0+.6,a.z1-.6)
   ;[x,z]=resolve(x,z,a.y,1.8,R)
   return {x,y:groundAt(x,z,a.y,.05),z,yaw}
  })
 }
 function spawnPoints(team){
  const de={attack:0,defend:1}[team]
  team=de??team
  const list=graph.spawns?.[team]
  if(list)return list.map(({x,z})=>({x,y:ground(x,z),z,yaw:facing(x,z)}))
  if(team==='dm')return areas.filter(a=>a.x1-a.x0>=4&&a.z1-a.z0>=4).map(center)
  return [...areas.filter(a=>a.tag==='spawn'+team),...areas.filter(a=>de===undefined&&a.tdm===team)].flatMap(cluster)
 }
 const weights=areas.map(a=>(a.x1-a.x0)*(a.z1-a.z0))
 function randomPoint(rng=Math.random){
  for(let i=0;i<30;i++){
   let w=rng()*weights.reduce((s,v)=>s+v,0),a=areas[0]
   for(let j=0;j<areas.length;j++)if((w-=weights[j])<=0){a=areas[j];break}
   if(a.x1-a.x0<2||a.z1-a.z0<2)continue
   const x=a.x0+.8+rng()*(a.x1-a.x0-1.6),z=a.z0+.8+rng()*(a.z1-a.z0-1.6)
   const [rx,rz]=resolve(x,z,a.y,1.8,R)
   if(rx===x&&rz===z&&Math.abs(groundAt(x,z,a.y)-a.y)<E&&!ramps.some(m=>d2(m,x,z)<R*R)&&!moving(x,z))return {x,y:a.y,z,area:a}
  }
  return {...center(areas[0]),area:areas[0]}
 }
 function callout(x,y,z){
  for(const m of ramps)if(m.link.label&&d2(m,x,z)<E&&y>=rampY(m,x,z)-.5&&y<=rampY(m,x,z)+STEP)return m.link.label
  for(const t of lifts)if(t.link.label&&inRect(t,x,z)&&y>=t.y0-.5&&y<=t.y+STEP)return t.link.label
  return areaAt(x,y,z)?.label||''
 }
 // Belts and lift shafts (with a body's radius round them): no idle spots, spawns or random points there.
 const moving=(x,z,r=R)=>belts.some(b=>d2(b,x,z)<r*r)||lifts.some(t=>d2(t,x,z)<r*r)
 // The belt under feet at (x,y,z), or null. Belts carry along {vx,vz} m/s.
 function beltAt(x,y,z,tol=.06){
  for(const b of belts)if(Math.abs(y-b.y)<=tol&&inRect(b,x,z))return b
  return null
 }
 // Lift motion is a pure function of time: wait at the bottom, rise (eased), wait at the top, sink. Unclocked lifts
 // sit at the bottom. {y, end:'bottom'|'top'|null while moving, left: seconds before it leaves that end}.
 function liftPhase(t,time=clock){
  if(time==null)return {y:t.y0,end:'bottom',left:Infinity}
  let u=((time+t.phase)%t.cycle+t.cycle)%t.cycle
  const ease=s=>s*s*(3-2*s),H=t.y1-t.y0
  if(u<t.wait)return {y:t.y0,end:'bottom',left:t.wait-u}
  if((u-=t.wait)<t.travel)return {y:t.y0+H*ease(u/t.travel),end:null,left:0}
  if((u-=t.travel)<t.wait)return {y:t.y1,end:'top',left:t.wait-u}
  return {y:t.y1-H*ease((u-t.wait)/t.travel),end:null,left:0}
 }
 // Drives every lift to absolute time `time` (seconds, e.g. world.now). Idempotent. Returns 'clunk' events for each
 // platform that reached a stop since the last call.
 function setTime(time){
  if(clock===null&&lifts.length)tables.clear()
  clock=time
  const ev=[]
  for(const t of lifts){
   const s=liftPhase(t)
   if(s.end&&s.end!==t.end)ev.push({type:'clunk',x:(t.x0+t.x1)/2,y:s.y,z:(t.z0+t.z1)/2,end:s.end,lift:t})
   t.end=s.end;t.y=s.y;t.box.y1=s.y
   const shut=s.end!=='top'
   // the shut gate's foot stays a standing robot's height over the platform, so a rider by the top edge never has
   // its head pushed into the gate on the way up (a deck walker's body still meets it at any platform height)
   t.gate.y0=shut?Math.max(t.y1,s.y+STAND+.02):-1e4;t.gate.y1=shut?t.gate.y0+1.1:-1e4
  }
  return ev
 }
 // Height of a lift platform a body of radius r stands on (top within .6 m of its feet), or null.
 function liftUnder(x,z,y,r=R){
  for(const t of lifts)if(d2(t,x,z)<r*r&&Math.abs(t.y-y)<.6&&groundAt(x,z,t.y,r)===t.y)return t.y
  return null
 }
 // Moves a resting object {x,y,z} (dropped bomb, settled nade) with the belt or lift under it for dt seconds.
 // off: its rest height above the floor. Returns true if it is no longer supported (the caller lets it fall).
 function carry(o,dt,off=0,r=.15){
  if(!belts.length&&!lifts.length)return false
  const b=beltAt(o.x,o.y-off,o.z,.12)
  if(b){const q={x:o.x,y:b.y,z:o.z,height:.4,onGround:true};move(q,b.vx*dt,b.vz*dt,r);o.x=q.x;o.z=q.z}
  for(const t of lifts)if(inRect(t,o.x,o.z)&&o.y-off>t.y-.6&&o.y-off<t.y+.6&&groundAt(o.x,o.z,t.y,.05)===t.y)o.y=t.y+off
  return groundAt(o.x,o.z,o.y-off+.05,.05)<o.y-off-.1
 }
 const levels=[...new Set(areas.map(a=>a.y))].sort((a,b)=>a-b)
 return {name:graph.name,theme:graph.theme,wall:W,graph,areas,links,props,ghosts,boxes,ramps,STEP,bounds,levels,sites,
  groundAt,ceilAt,move,ray,clear,canSee,areaAt,route,pathLength,spawnPoints,randomPoint,callout,
  belts,lifts,beltAt,liftPhase,setTime,liftUnder,carry}
}
function dist3(a,b){return Math.hypot(a.x-b.x,(a.y??0)-(b.y??0),a.z-b.z)}

// The seeded tile arena as a flat graph: one 4 m area per open tile, solid tiles as block props.
export function fromGrid(seed,de){
 const g=arena(String(seed),de),{n,m,tile}=g
 const id=t=>t.i+'_'+t.j,open=new Set(g.floor)
 const mid=g.floor.reduce((b,t)=>Math.hypot(t.x,t.z)<Math.hypot(b.x,b.z)?t:b)
 const at=(i,j)=>tile(4*(i-m),4*(j-m))
 const tags=new Map([[mid,'mid']])
 if(de){tags.set(g.sites[0],'siteA');tags.set(g.sites[1],'siteB');tags.set(at(m,n-2),'spawn0');tags.set(at(m,1),'spawn1')}
 const names={siteA:'A Site',siteB:'B Site',spawn0:'Attacker Spawn',spawn1:'Defender Spawn',mid:'Mid'}
 const region=t=>(t.z<-6?'North':t.z>6?'South':'Center')+(t.x<-6?' West':t.x>6?' East':'')
 const areas=g.floor.map(t=>({id:id(t),x0:t.x-2,z0:t.z-2,x1:t.x+2,z1:t.z+2,y:0,thick:.35,wall:0,
  label:names[tags.get(t)]||region(t),...(tags.has(t)&&{tag:tags.get(t)})}))
 const links=[]
 for(const t of g.floor)for(const v of t.near)if(open.has(v)&&(v.i>t.i||v.j>t.j)){
  const x=(t.x+v.x)/2,z=(t.z+v.z)/2
  links.push(v.i>t.i?{a:id(t),b:id(v),kind:'open',x0:x,x1:x,z0:z-2,z1:z+2}:{a:id(t),b:id(v),kind:'open',x0:x-2,x1:x+2,z0:z,z1:z})
 }
 const props=g.walls.map(t=>({kind:'block',x:t.x,z:t.z,w:4,d:4,h:t.h,y:0,edge:t.edge,color:t.color}))
 const row=j=>[-2,-1,0,1,2].map(i=>({x:4*i,z:4*(j-m)}))
 const spawns={dm:g.floor.map(t=>({x:t.x,z:t.z}))}
 if(de){spawns[0]=row(n-2);spawns[1]=row(1)}
 return {name:'Random '+seed,theme:'toybox',wall:3.6,areas,links,props,spawns}
}
