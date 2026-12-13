// Movement for every robot (player and bots run the same code).
// step() reads p.input and returns sound/feel events. Fixed substeps keep 30 fps and 144 fps identical.
// Feel data written on p for the camera: bob (phase, radians), bobAmp (0..1), landKick (meters the eye
// sits below rest; a damped spring kicked by landings and step-ups), sway {x,y} (viewmodel lag, ~-1..1).
// p.yaw/p.pitch are copied from input.yaw/input.pitch when those are numbers.
// Jump is edge-triggered: holding Space does not auto-hop.
// Movers (level.beltAt / level.liftUnder, optional): a belt adds its velocity to grounded feet as a second move, so
// p.vx/vz stay relative to the belt; stepping on or off (or jumping) hands the belt's velocity over, so world speed
// never jumps. Lift riders are set on the platform top before the substeps, with no step-up camera kick.
import {WEAPONS,weaponId} from './weapons.js'
export const WALK=5.2,SPRINT=7.6,CROUCH=2.6,ADS=3.0,JUMP=6.2,GRAVITY=19,COYOTE=.1,BUFFER=.12
export const STAND=1.8,CROUCHED=1.25,RADIUS=.35
const SUB=1/120,ACCEL=13,FRICTION=15,AIR=2.4,SLIDE=.8,SLIDE_BOOST=10.2,SLIDE_COOL=.55,TERMINAL=30
const STEP_DOWN=.5,clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const eyeHeight=p=>1.55-.5*(p.crouch||0)
export const stepLength=speed=>.7+speed*.13

function init(p){
 p.vx??=0;p.vy??=0;p.vz??=0;p.crouch??=0;p.sliding??=0;p.height??=STAND
 p.coyote??=0;p.jumpBuf??=0;p.jumpHeld??=false;p.crouchHeld??=false;p.slideCd??=0;p.stride??=0
 p.bob??=0;p.bobAmp??=0;p.landKick??=0;p.landVel??=0;p.sway??={x:0,y:0}
 p.onGround??=true;p.airT??=0;p.fallV??=0
}
const blockedAbove=(p,level,to)=>level.ray({x:p.x,y:p.y+p.height-.05,z:p.z},{x:p.x,y:p.y+to,z:p.z})<1

export function step(p,dt,level){
 init(p)
 const ev=[],inp=p.input||{},yaw0=p.yaw||0,pitch0=p.pitch||0
 if(typeof inp.yaw==='number')p.yaw=inp.yaw
 if(typeof inp.pitch==='number')p.pitch=inp.pitch
 // Edge-detect jump and crouch once per frame so short taps are never lost between substeps.
 if(inp.jump&&!p.jumpHeld)p.jumpBuf=BUFFER
 p.jumpHeld=!!inp.jump
 const crouchPress=inp.crouch&&!p.crouchHeld
 p.crouchHeld=!!inp.crouch
 if(p.onGround&&level.liftUnder){const y=level.liftUnder(p.x,p.z,p.y,RADIUS);if(y!=null)p.y=y}
 const n=Math.max(1,Math.ceil(dt/SUB-1e-9)),h=dt/n
 for(let i=0;i<n;i++)sub(p,h,level,inp,ev,crouchPress&&i===0)
 // View sway lags yaw/pitch turns and strafing; camera/viewmodel reads it.
 const dy=Math.atan2(Math.sin((p.yaw||0)-yaw0),Math.cos((p.yaw||0)-yaw0))
 const rs=(p.vx*Math.cos(p.yaw||0)+p.vz*Math.sin(p.yaw||0))/SPRINT,k=1-Math.exp(-12*dt)
 p.sway.x+=(clamp(-dy/Math.max(dt,1e-3)*.08-rs*.4,-1,1)-p.sway.x)*k
 p.sway.y+=(clamp(((p.pitch||0)-pitch0)/Math.max(dt,1e-3)*.08+p.vy*.03,-1,1)-p.sway.y)*k
 return ev
}

function sub(p,dt,level,inp,ev,crouchPress){
 const w=WEAPONS[weaponId(p)]
 const belt=p.onGround&&level.beltAt?level.beltAt(p.x,p.y,p.z):null,bx=belt?.vx||0,bz=belt?.vz||0
 if(level.belts?.length){
  // Hand over the support's velocity when it changes (not across a teleport such as a respawn).
  const o=p.belt||={vx:bx,vz:bz,x:p.x,z:p.z}
  if(Math.hypot(p.x-o.x,p.z-o.z)<1){p.vx+=o.vx-bx;p.vz+=o.vz-bz}
  o.vx=bx;o.vz=bz;o.x=p.x;o.z=p.z
 }
 let mx=inp.move?.x||0,mz=inp.move?.z||0
 const ml=Math.hypot(mx,mz);if(ml>1){mx/=ml;mz/=ml}
 const fwd=mx*Math.sin(p.yaw||0)-mz*Math.cos(p.yaw||0),hs=Math.hypot(p.vx,p.vz)
 const sprinting=inp.sprint&&ml>.1&&fwd>.3*Math.min(1,ml)&&!inp.aim&&p.crouch<.5&&!p.sliding
 // Crouch-slide: tap crouch while sprinting on the ground.
 if(crouchPress&&p.onGround&&p.slideCd<=0&&hs>SPRINT*.85&&!p.sliding){
  const s=Math.max(hs,SLIDE_BOOST)/hs;p.vx*=s;p.vz*=s;p.sliding=SLIDE;p.slideCd=SLIDE+SLIDE_COOL
  ev.push({type:'slide',x:p.x,y:p.y,z:p.z,hard:false})
 }
 p.slideCd=Math.max(0,p.slideCd-dt)
 // Crouch height: fast but smooth; stand up only with headroom.
 const want=inp.crouch||p.sliding>0?1:blockedAbove(p,level,STAND+.02)?1:0
 p.crouch+=clamp(want-p.crouch,-dt/.14,dt/.1);p.height=STAND-(STAND-CROUCHED)*p.crouch
 let top=(sprinting?SPRINT:inp.aim?ADS:WALK)*(w?.speed||1)
 top+=(CROUCH-top)*p.crouch
 const wx=mx*top,wz=mz*top
 if(p.sliding>0){
  // Glide on momentum, decaying to crouch speed over ~0.8 s, with a little steering.
  p.sliding=Math.max(0,p.sliding-dt)
  if(p.onGround){
   const sp=Math.hypot(p.vx,p.vz)*Math.exp(-1.6*dt)
   let ang=Math.atan2(p.vz,p.vx)
   if(ml>.1)ang+=clamp(Math.atan2(Math.sin(Math.atan2(mz,mx)-ang),Math.cos(Math.atan2(mz,mx)-ang)),-1,1)*1.4*dt
   p.vx=Math.cos(ang)*sp;p.vz=Math.sin(ang)*sp
   if(sp<CROUCH)p.sliding=0
  }
 }else if(p.onGround){
  const k=Math.exp(-(ml>.05?ACCEL:FRICTION)*dt)
  p.vx=wx+(p.vx-wx)*k;p.vz=wz+(p.vz-wz)*k
 }else if(ml>.05){
  // Air control steers toward the wish direction without bleeding jump momentum.
  const cap=Math.max(top,hs),k=Math.exp(-AIR*dt)
  p.vx=mx*cap+(p.vx-mx*cap)*k;p.vz=mz*cap+(p.vz-mz*cap)*k
 }
 // Jump: buffered presses fire on landing; coyote time after walking off a ledge.
 p.jumpBuf=Math.max(0,p.jumpBuf-dt)
 if(p.jumpBuf>0&&(p.onGround||p.coyote>0)&&!blockedAbove(p,level,p.height+.15)){
  p.vy=JUMP;p.onGround=false;p.coyote=0;p.jumpBuf=0;p.sliding=0
  ev.push({type:'jump',x:p.x,y:p.y,z:p.z,hard:false})
 }
 // Horizontal move through the level (handles walls, step-up and void).
 const x0=p.x,z0=p.z,y0=p.y
 level.move(p,p.vx*dt,p.vz*dt,RADIUS)
 const ax=p.x-x0,az=p.z-z0
 if(Math.abs(ax-p.vx*dt)>1e-6)p.vx=ax/dt
 if(Math.abs(az-p.vz*dt)>1e-6)p.vz=az/dt
 const moved=Math.hypot(ax,az)
 if(bx||bz){level.move(p,bx*dt,bz*dt,RADIUS);if(p.belt){p.belt.x=p.x;p.belt.z=p.z}}
 const g=level.groundAt(p.x,p.z,y0,RADIUS)
 if(p.onGround){
  if(g>=y0-STEP_DOWN&&g>-Infinity){
   if(g>y0+.02)kick(p,(g-y0)*.7) // step-up: eye lags then springs up
   p.y=g;p.vy=0
  }else{p.onGround=false;p.vy=0;p.coyote=COYOTE;p.airT=0}
 }else{
  p.coyote=Math.max(0,p.coyote-dt);p.airT+=dt
  const vy=Math.max(-TERMINAL,p.vy-GRAVITY*dt)
  let ny=p.y+(p.vy+vy)/2*dt;p.vy=vy
  if(p.vy>0&&blockedAbove(p,level,p.height+(ny-p.y)+.05)){ny=p.y;p.vy=0} // head bonk on a slab
  if(p.vy<=0&&ny<=g){
   const fall=-p.vy,hard=fall>12.5
   p.y=g;p.vy=0;p.onGround=true;p.fallV=fall
   kick(p,Math.min(.32,fall*.018)+(hard?.06:0))
   if(fall>2)ev.push({type:'land',x:p.x,y:p.y,z:p.z,hard,speed:fall})
   p.stride=stepLength(Math.hypot(p.vx,p.vz))*.5
  }else p.y=ny
 }
 // Footsteps from distance travelled on the ground; crouched/ADS shuffles are soft.
 const sp=Math.hypot(p.vx,p.vz)
 if(p.onGround&&!p.sliding&&sp>.6){
  p.stride+=moved;p.bob+=moved*Math.PI/stepLength(sp)
  if(p.stride>=stepLength(sp)){
   p.stride-=stepLength(sp)
   ev.push({type:'step',x:p.x,y:p.y,z:p.z,hard:sp>WALK*1.1,soft:sp<ADS+.25,speed:sp})
  }
 }
 p.bobAmp+=((p.onGround&&!p.sliding?clamp(sp/SPRINT,0,1):0)-p.bobAmp)*(1-Math.exp(-10*dt))
 // landKick spring (critically damped-ish): positive pushes the eye down.
 p.landVel+=(-140*p.landKick-19*p.landVel)*dt;p.landKick+=p.landVel*dt
 if(Math.abs(p.landKick)<1e-4&&Math.abs(p.landVel)<1e-3)p.landKick=p.landVel=0
}
function kick(p,v){p.landVel+=v*12}

// Push overlapping robots apart (same floor only), half each, through the level so nobody is shoved into walls.
export function separate(players,level){
 const live=players.filter(p=>p.alive!==false)
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],ha=a.height||STAND,hb=b.height||STAND
  if(a.y+ha<=b.y||b.y+hb<=a.y)continue
  let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
  const min=RADIUS*2
  if(d>=min)continue
  if(d<1e-4){dx=1;dz=0;d=1e-4}else{dx/=d;dz/=d}
  const push=(min-d)/2
  level.move(a,-dx*push,-dz*push,RADIUS);level.move(b,dx*push,dz*push,RADIUS)
 }
}
