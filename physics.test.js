import test from 'node:test'
import assert from 'node:assert/strict'
import {step,separate,WALK,SPRINT,JUMP,GRAVITY,stepLength} from './physics.js'

// Tiny stand-in for level.js over a few AABBs (same API: groundAt, move, ray, STEP).
function stub(boxes){
 const STEP=.45,over=(b,x,z,r)=>x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1
 const groundAt=(x,z,y,r=.35)=>boxes.reduce((g,b)=>over(b,x,z,r)&&b.y1<=y+STEP+1e-9?Math.max(g,b.y1):g,-Infinity)
 function blocked(p,x,z,r){
  return groundAt(x,z,p.y,r)===-Infinity||boxes.some(b=>over(b,x,z,r)&&b.y1>p.y+STEP+1e-9&&b.y0<p.y+(p.height||1.8))
 }
 function move(p,dx,dz,r=.35){
  if(!blocked(p,p.x+dx,p.z,r))p.x+=dx
  if(!blocked(p,p.x,p.z+dz,r))p.z+=dz
 }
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
 return {STEP,boxes,groundAt,move,ray}
}
const floor=(x0,z0,x1,z1,y=0)=>({x0,z0,x1,z1,y0:y-.35,y1:y})
const flat=()=>stub([floor(-100,-100,100,100)])
const bot=(o={})=>({x:0,y:0,z:0,yaw:0,pitch:0,onGround:true,slot:'pistol',weapons:{pistol:'popper'},input:{move:{x:0,z:0}},...o})
function run(p,level,secs,dt,each){
 const ev=[]
 for(let i=0,n=Math.round(secs/dt);i<n;i++){each?.(p,i*dt);ev.push(...step(p,dt,level))}
 return ev
}
const fwd={x:0,z:-1}

test('walk and sprint speeds, snappy accel and stop', ()=>{
 const p=bot({input:{move:fwd}}),L=flat()
 run(p,L,.25,1/60)
 assert.ok(-p.vz>WALK*.9,'95% walk speed in a quarter second: '+p.vz)
 run(p,L,1,1/60)
 assert.ok(Math.abs(-p.vz-WALK)<.01)
 p.input.sprint=true;run(p,L,1,1/60)
 assert.ok(Math.abs(-p.vz-SPRINT)<.01)
 p.input={move:{x:0,z:0}};run(p,L,.25,1/60)
 assert.ok(Math.abs(p.vz)<.2,'stops fast')
 const c=bot({input:{move:fwd,crouch:true}});run(c,L,1,1/60)
 assert.ok(Math.abs(-c.vz-2.6)<.05)
 const a=bot({input:{move:fwd,aim:true}});run(a,L,1,1/60)
 assert.ok(Math.abs(-a.vz-3)<.05)
})

test('frame-rate independent: 1/30 vs 1/144 sprint, jump and slide', ()=>{
 const go=dt=>{
  const p=bot({input:{move:fwd,sprint:true}}),L=flat()
  let apex=0
  run(p,L,2,dt,(q,t)=>{q.input.jump=t>=1&&t<1.05;apex=Math.max(apex,q.y)})
  const s=bot({input:{move:fwd,sprint:true}})
  run(s,L,1,dt);s.input.crouch=true;const z=s.z;run(s,L,1,dt)
  return {d:-p.z,apex,slide:z-s.z}
 }
 const a=go(1/30),b=go(1/144)
 assert.ok(Math.abs(a.d-b.d)/b.d<.02,`distance ${a.d} vs ${b.d}`)
 assert.ok(Math.abs(a.apex-b.apex)<.03,`apex ${a.apex} vs ${b.apex}`)
 assert.ok(Math.abs(a.apex-JUMP*JUMP/2/GRAVITY)<.05)
 assert.ok(Math.abs(a.slide-b.slide)/b.slide<.03,`slide ${a.slide} vs ${b.slide}`)
})

test('coyote time lets you jump just after walking off a ledge', ()=>{
 const L=stub([floor(-5,-5,5,0,3),floor(-50,-50,50,50)]),dt=1/120
 const late=delay=>{
  const p=bot({y:3,z:-1,vz:WALK,input:{move:{x:0,z:1}}}) // upper floor ends at z=0
  let left=null,ev=[]
  for(let t=0;t<1;t+=dt){
   if(left===null&&!p.onGround)left=t
   p.input.jump=left!==null&&t>=left+delay
   ev.push(...step(p,dt,L))
   if(ev.some(e=>e.type==='jump'))break
  }
  return ev.some(e=>e.type==='jump')
 }
 assert.ok(late(.06),'jump .06 s after the ledge')
 assert.ok(!late(.16),'no jump .16 s after')
})

test('jump buffer: pressing just before landing still jumps', ()=>{
 const L=flat(),buffered=lead=>{
  const p=bot({y:.0,onGround:true});p.input.jump=true;step(p,1/120,L);p.input.jump=false
  let pressed=false,jumps=0
  for(let i=0;i<240;i++){
   const timeToLand=p.onGround?0:(p.vy+Math.sqrt(p.vy*p.vy+2*GRAVITY*p.y))/GRAVITY
   if(!pressed&&p.vy<0&&timeToLand<=lead){p.input.jump=true;pressed=true}else p.input.jump=false
   jumps+=step(p,1/120,L).filter(e=>e.type==='jump').length
  }
  return jumps
 }
 assert.equal(buffered(.1),1)
 assert.equal(buffered(.2),0)
})

test('holding jump does not auto-hop; ceiling bonks the head', ()=>{
 const p=bot({input:{move:{x:0,z:0},jump:true}})
 const ev=run(p,flat(),2,1/60)
 assert.equal(ev.filter(e=>e.type==='jump').length,1)
 // stacked floor slab 2.4 m above: head (1.8) bonks at ~0.6 m
 const L=stub([floor(-10,-10,10,10),floor(-10,-10,10,10,2.75)]),q=bot({input:{move:{x:0,z:0},jump:true}})
 let top=0;run(q,L,1,1/60,s=>{top=Math.max(top,s.y)})
 assert.ok(top<.62&&top>.4,'bonk height '+top)
 assert.ok(q.onGround&&q.y===0)
})

test('crouch-slide bursts past sprint and decays in about 0.8 s', ()=>{
 const p=bot({input:{move:fwd,sprint:true}}),L=flat()
 run(p,L,1,1/120)
 p.input.crouch=true
 const ev=step(p,1/120,L)
 assert.ok(ev.some(e=>e.type==='slide'))
 assert.ok(-p.vz>SPRINT+1,'burst '+p.vz)
 run(p,L,.4,1/120)
 assert.ok(p.sliding>0&&-p.vz>4)
 run(p,L,.6,1/120)
 assert.equal(p.sliding,0)
 assert.ok(Math.abs(-p.vz-2.6)<.3,'settles to crouch walk '+p.vz)
 assert.ok(p.height<1.3)
})

test('crouch height is smooth and cannot stand up under a low roof', ()=>{
 const L=stub([floor(-10,-10,10,10),floor(-10,-10,10,10,1.75)]) // 1.4 m clearance under the slab bottom
 const p=bot({input:{move:{x:0,z:0},crouch:true}})
 step(p,1/30,L);assert.ok(p.height<1.8&&p.height>1.25)
 run(p,L,.3,1/60);assert.ok(Math.abs(p.height-1.25)<1e-9)
 p.input.crouch=false;run(p,L,.5,1/60)
 assert.ok(p.height<1.3,'still crouched under roof')
 const q=bot({input:{move:{x:0,z:0},crouch:true}});run(q,flat(),.3,1/60);q.input.crouch=false;run(q,flat(),.3,1/60)
 assert.equal(q.height,1.8)
})

test('step-up onto low props, blocked by tall ones, kick eases back', ()=>{
 const L=stub([floor(-20,-20,20,20),{x0:-2,x1:2,z0:-4,z1:-3,y0:0,y1:.3},{x0:-2,x1:2,z0:-9,z1:-8,y0:0,y1:1.2}])
 const p=bot({input:{move:fwd}})
 let kick=0;run(p,L,1.2,1/60,q=>{kick=Math.max(kick,q.landKick||0)})
 assert.ok(p.z<-3.2&&p.z>-7.7,'walked over the 0.3 m block to the tall one: '+p.z)
 assert.ok(kick>.02,'eye lag on step-up')
 run(p,L,1,1/60)
 assert.ok(p.z>-7.7,'tall block stops you')
 assert.ok(Math.abs(p.landKick)<.01)
})

test('falls off an upper floor onto the stacked floor below with a hard landing', ()=>{
 const L=stub([floor(-30,-30,30,30),floor(-3,-3,3,3,3.2)])
 const p=bot({y:3.2,input:{move:fwd,sprint:true}})
 const ev=run(p,L,1.5,1/60)
 const land=ev.find(e=>e.type==='land')
 assert.ok(land&&!land.hard&&land.y===0,'3.2 m drop is a land')
 assert.equal(p.y,0)
 const q=bot({y:6.5});const L2=stub([floor(-30,-30,30,30),floor(-3,-3,3,3,6.5)]);q.input.move={x:0,z:-1}
 const ev2=run(q,L2,2,1/30)
 assert.ok(ev2.find(e=>e.type==='land')?.hard,'6.5 m drop is hard')
 let kick=0;const r=bot({y:6.5,input:{move:fwd}});run(r,L2,2,1/60,s=>{kick=Math.max(kick,s.landKick||0)})
 assert.ok(kick>.08&&kick<.4,'landing kick '+kick)
})

test('footstep cadence comes from distance, sprint steps are longer and hard', ()=>{
 const L=flat(),steps=(input,secs)=>{
  const p=bot({input});const ev=run(p,L,secs,1/60).filter(e=>e.type==='step')
  return {n:ev.length,d:-p.z,ev}
 }
 const w=steps({move:fwd},3),s=steps({move:fwd,sprint:true},3),c=steps({move:fwd,crouch:true},3)
 assert.ok(Math.abs(w.n-w.d/stepLength(WALK))<=1.5)
 assert.ok(s.n>w.n,'more steps per second sprinting')
 assert.ok(s.d/s.n>w.d/w.n,'longer strides sprinting')
 assert.ok(s.ev.every(e=>e.hard)&&!w.ev.some(e=>e.hard))
 assert.ok(c.ev.every(e=>e.soft))
 const idle=steps({move:{x:0,z:0}},2);assert.equal(idle.n,0)
})

test('separate pushes overlapping robots apart on the same floor only', ()=>{
 const L=stub([floor(-20,-20,20,20),floor(-20,-20,20,20,3)])
 const a=bot({x:0,height:1.8}),b=bot({x:.2,height:1.8}),c=bot({x:.1,y:3,height:1.8})
 separate([a,b,c],L)
 assert.ok(b.x-a.x>=.69,'pushed apart '+(b.x-a.x))
 assert.equal(c.x,.1)
})
