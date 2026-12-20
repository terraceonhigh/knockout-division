// Touch controls, the parts without a page: which button does what, the stick's response, where things go, and the
// aim maths. touch.js puts them on screen; this file is plain data and maths so it can be tested in node.
// Nothing here keeps a timer: every function that cares about time takes the clock as an argument.

// The four always-on buttons, SWAP, the contextual ones, and the two keys. Everything else is a tap on the HUD
// (ammo = reload, weapon name = swap too, cash = buy, score bar = scores) or automatic (reload when empty).
// Movement is the D-pad (see dpadVector); stickVector is kept for the stick's maths.
// key: held like that key (main.js's keys + onkeydown/onkeyup); mouse: held like that mouse flag; call: a one-shot.
export const ACTIONS={
 fire:{special:'fire',label:'FIRE'},       // hold = aim down sights (+ gentle aim assist); scoped weapons fire on release
 jump:{special:'jump',label:'JUMP'},       // tap = jump; hold = duck while held
 punch:{mouse:'punch',label:'PUNCH'},
 nade:{key:'KeyG',label:'NADE'},
 use:{key:'KeyE',label:'E',context:true},  // only while the game says there is something to plant/defuse/buy
 streak3:{key:'KeyZ',label:'PLANE',context:true},
 streak5:{key:'KeyX',label:'TRAP',context:true},
 streak7:{key:'KeyV',label:'GLOVE',context:true},
 pause:{call:'pause',label:'❚❚'},
 debug:{call:'debug',label:'DBG'},
 swap:{call:'swap',label:'SWAP'},          // the current gun's silhouette; a tap cycles to the next gun (T, 20 Dec)
}
// HUD regions that act like buttons (drawHud writes their rects into view.taps).
export const HUD_TAPS={swap:'swap weapon',reload:'reload',buy:'buy menu',scores:'scoreboard'}

// Left stick: a radial dead zone (the same in every direction, so diagonals aren't sticky), the rest rescaled
// to 0..1 so movement starts smoothly at its edge, then a power curve for fine control near the centre.
export function stickVector(x,y,dead=.2,curve=1.5){
 const m=Math.hypot(x,y)
 if(!(m>dead))return {x:0,y:0}
 const t=Math.min(1,(m-dead)/(1-dead))**curve
 return {x:x/m*t,y:y/m*t}
}
// Tank mode ("one thumb"): the stick's y walks forward/back, its x turns; it never strafes.
export const TANK_TURN=2.4 // rad/s at full throw
export function tankDrive(v,dt,turn=TANK_TURN){return {forward:v.y,strafe:0,dyaw:v.x*turn*dt}}

// JUMP: a tap (released before holdMs) jumps on release; a hold ducks from holdMs until let go.
export function createJumpDuck(holdMs=250){
 let downAt=null
 return {
  down(t){downAt=t},
  // 'jump' for a tap, null for the end of a duck (or a stray up).
  up(t){const tap=downAt!=null&&t-downAt<holdMs;downAt=null;return tap?'jump':null},
  ducking(t){return downAt!=null&&t-downAt>=holdMs},
  get held(){return downAt!=null},
 }
}

// FIRE: always aims down sights while held. Scoped weapons (a real zoom: the Longspring) scope on press and
// shoot on release; everything else shoots while held.
export const isScoped=w=>(w?.zoom??1)>=3
export function fireStyle(w){return isScoped(w)?{aim:true,fireOnPress:false,fireOnRelease:true}:{aim:true,fireOnPress:true,fireOnRelease:false}}

// ---------- aim maths (yaw/pitch as main.js: forward = (sin yaw cos p, sin p, -cos yaw cos p), pitch up positive) ----------
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function anglesTo(from,to){
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
 return {yaw:Math.atan2(dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))}
}
export const ASSIST_CONE=6*Math.PI/180 // "a few degrees" either side of the crosshair
export const ASSIST_RATE=7 // per second: the share of the remaining offset closed each second (gentle, never a lock)

// Horizontal distances along a yaw ray from o where it is inside box's x/z footprint, or null if it never is.
export function footprintSpan(o,yaw,b){
 const d={x:Math.sin(yaw),z:-Math.cos(yaw)}
 let t0=0,t1=Infinity
 for(const k of ['x','z']){
  const lo=b[k+'0'],hi=b[k+'1']
  if(Math.abs(d[k])<1e-12){if(o[k]<lo||o[k]>hi)return null;continue}
  let a=(lo-o[k])/d[k],c=(hi-o[k])/d[k]
  if(a>c)[a,c]=[c,a]
  t0=Math.max(t0,a);t1=Math.min(t1,c)
  if(t0>t1)return null
 }
 return [t0,t1]
}
// Tank mode's vertical snap: the pitch at which a shot along `yaw` from `eye` passes through the middle of box b
// (halfway through its footprint, halfway up), so it cannot miss when the yaw lines up (aligned). When the yaw ray
// misses the footprint it aims at the box centre's height (the horizontal assist brings the yaw round).
export function snapPitch(eye,yaw,b){
 const cy=(b.y0+b.y1)/2,s=footprintSpan(eye,yaw,b)
 const t=s?(s[0]+s[1])/2:Math.hypot((b.x0+b.x1)/2-eye.x,(b.z0+b.z1)/2-eye.z)
 return {pitch:Math.atan2(cy-eye.y,Math.max(1e-6,t)),aligned:!!s}
}
// The target to help with: among candidates ({id, box:{x0..z1}}), the one whose box centre is nearest the crosshair
// within `cone` (radians either side; pitch is ignored in tank mode, which sets pitch itself). A target whose
// footprint the crosshair already crosses always counts (close bodies are wider than the cone).
export function pickTarget(eye,yaw,pitch,candidates,{cone=ASSIST_CONE,ignorePitch=false}={}){
 let best=null
 for(const q of candidates){
  const b=q.box,c={x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2,z:(b.z0+b.z1)/2},a=anglesTo(eye,c)
  const dyaw=wrap(a.yaw-yaw),dpitch=a.pitch-pitch
  const onIt=!!footprintSpan(eye,yaw,b)
  if(!onIt&&Math.abs(dyaw)>cone)continue
  if(!ignorePitch&&Math.abs(dpitch)>cone*1.5)continue
  const score=Math.abs(dyaw)+(ignorePitch?0:Math.abs(dpitch))
  if(!best||score<best.score)best={q,score,dyaw,dpitch,centre:c,onIt}
 }
 return best
}
// One tick of gentle assist: close a share of the offset, never past it.
export function nudge(offset,dt,rate=ASSIST_RATE){return offset*Math.min(1,rate*dt)}

// Which HUD tap region (view CSS px) a point falls in; taps = view.taps from drawHud.
export function hudTap(taps,x,y){
 for(const k of Object.keys(HUD_TAPS)){const r=taps?.[k];if(r&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)return k}
 return null
}

// ---------- layout ----------
// T's cel controls (20 Dec 2026; staging/ko-mockups/PROD-SPEC.md, pods6-169.html, pods5-tall-grid.html).
// Landscape, and near-square foldables (which keep the landscape controls rather than the portrait panel): the game
// fills the screen and two putty pods sit over its bottom corners. Right pod: FIRE, with SWAP (the current gun), Nade,
// Mitt and Jump on a circle about its crosshair, pi/4 apart, each button's centre of mass on the circle; the pod
// shrink-wraps them with 18 px margins, then becomes a square (T, 20 Dec: side = the larger of its width and height) and
// the cluster moves as one so its area-weighted centre of mass sits on the square's centre (pods6-169.html ?square).
// Left pod (the same square): the Walkman PAUSE and DBG keys top-left and the Game & Watch D-pad, 30% bigger, centred
// below them. Portrait: a panel below the game (D-pad; Nade/Swap over Jump/Mitt; FIRE below them).
// Every control has a box (ctlBox) that is its touch target; buttons also carry s, their face's scale (a face is about
// 200 units across, so a button's box is 200*s px).
export const SQUARE=1.3 // w/h from which a screen is "real" landscape
export const isWide=(w,h)=>w/h>=SQUARE||w/h>=.8&&w>=600
// Design numbers at 1280x720 (k=1), measured from pods6-169.html. Right pod: dx in from the right edge, dy up from the
// bottom; left pod: x in from the left edge.
export const POD={w:338.83,h:338.83,margin:18} // square: the shrink-wrapped 338.83 x 269.41, squared
export const RING={r:138,deg:{jump:180,punch:135,swap:90,nade:45}} // about FIRE's crosshair
export const COM={jump:[-.505,4.513],punch:[-.311,-9.622],nade:[6.181,-4.07]} // centre of mass of each face, units
const BS=.345 // the four small buttons
const RING_AT=[ // the cluster as the mockup shrink-wrapped it (before the move)
 {id:'fire',dx:151.5,dy:92,s:.78},
 {id:'jump',dx:289.33,dy:93.56,s:BS},   // 9 o'clock
 {id:'punch',dx:248.97,dy:186.26,s:BS}, // 10:30
 {id:'swap',dx:146.42,dy:231.75,s:BS},  // 12 o'clock
 {id:'nade',dx:56.05,dy:188.18,s:BS},   // 1:30
]
// Area weights for the cluster's centre of mass (px^2 at k=1): FIRE (.78*96)^2, the shaped buttons (BS*100)^2, the gun
// silhouette D*1.44 x D*.96 times .5/pi (D=90, the mockup's gun size).
export const CLUSTER_W={fire:(.78*96)**2,jump:(BS*100)**2,punch:(BS*100)**2,nade:(BS*100)**2,swap:90*1.44*90*.96*.5/Math.PI}
export const clusterCentre=list=>{const t=list.reduce((a,c)=>a+CLUSTER_W[c.id],0)
 return [list.reduce((a,c)=>a+c.dx*CLUSTER_W[c.id],0)/t,list.reduce((a,c)=>a+c.dy*CLUSTER_W[c.id],0)/t]}
const POD_R=(([cx,cy])=>RING_AT.map(c=>({...c,dx:c.dx+POD.w/2-cx,dy:c.dy+POD.h/2-cy})))(clusterCentre(RING_AT))
export const KEY={w:62,h:40,gap:20} // Walkman keys, px at k=1 (the key face is 124x80 units at scale .5)
export const DPAD={sc:.42,vg:21,hg:73,lrs:.72,w:250,h:176} // triangle scale, up/down and left/right offsets, left/right scale; box
// (all at g=1; a D-pad control's g scales the lot: 1.3 in the landscape square, .82 in the portrait panel)
export const SWAP_BOX={w:318,h:170} // SWAP's touch target, units (the gun silhouette; the morph may spill past it)
const POD_L=[
 {id:'pause',x:POD.margin+KEY.w/2,dy:POD.h-POD.margin-KEY.h/2,shape:'key'},
 {id:'debug',x:POD.margin+KEY.w*1.5+KEY.gap,dy:POD.h-POD.margin-KEY.h/2,shape:'key'},
 {id:'dpad',x:POD.w/2,dy:(POD.h-POD.margin-KEY.h)/2,g:1.3,shape:'dpad'}, // centred in the room below the keys
]
// Contextual buttons (E, streak rewards) only show when the game offers them. Landscape: a tray at the bottom of the
// view between the pods; portrait: free spots on the panel.
const TRAY=[{id:'streak3',d:56,shape:'pill'},{id:'streak5',d:56,shape:'pill'},{id:'streak7',d:56,shape:'pill'},{id:'use',s:.27}]
// Portrait panel, 390 x PANEL_H design px from its top-left (pods5-tall-grid.html, panel top at 500 on 390x844).
export const PANEL_H=344
const PANEL=[
 {id:'dpad',x:103,y:190,g:.82,shape:'dpad'}, // where the knob stick was, filling its space
 {id:'fire',x:285.675,y:259.08,s:.62},
 {id:'nade',x:239.96,y:57.21,s:.2976},
 {id:'swap',x:333.95,y:54.48,s:.2976},
 {id:'jump',x:241.95,y:141.51,s:.2976},
 {id:'punch',x:329.64,y:145.71,s:.2976},
 {id:'pause',x:8+KEY.w/2,y:41,shape:'key'},
 {id:'debug',x:8+KEY.w*1.5+KEY.gap,y:41,shape:'key'},
 {id:'streak3',x:39,y:82,d:52,shape:'pill'},
 {id:'streak5',x:101,y:82,d:52,shape:'pill'},
 {id:'streak7',x:163,y:82,d:52,shape:'pill'},
 {id:'use',x:192,y:300,s:.25},
]
// Pills are half as tall as wide, never under 28 px.
export const barHeight=d=>Math.max(28,Math.round(d*.5))
const MAX_SCALE=1.25 // tablets: bigger targets, not giant ones

// A control's touch box {x0,y0,x1,y1} (screen CSS px).
export function ctlBox(c){
 const w=c.w??c.d,h=c.h??(c.shape==='pill'?barHeight(c.d):c.d)
 return {x0:c.x-w/2,x1:c.x+w/2,y0:c.y-h/2,y1:c.y+h/2}
}
// Size a design entry at scale k, centred on (x,y).
function sized(c,k,x,y){
 const o={id:c.id,shape:c.shape||'button',context:!!ACTIONS[c.id]?.context,x,y,k}
 if(o.shape==='key')Object.assign(o,{d:KEY.w*k,w:KEY.w*k,h:KEY.h*k})
 else if(o.shape==='dpad')Object.assign(o,{g:c.g,d:DPAD.w*c.g*k,w:DPAD.w*c.g*k,h:DPAD.h*c.g*k})
 else if(o.shape==='pill')o.d=c.d*k
 else{
  o.s=c.s*k
  if(c.id==='swap')Object.assign(o,{shape:'swap',d:SWAP_BOX.w*o.s,w:SWAP_BOX.w*o.s,h:SWAP_BOX.h*o.s})
  else o.d=200*o.s
 }
 return o
}
// The pods' scale: the mockup's size at 1280x720, never so small that the small buttons drop under ~45 px (short
// landscape phones get taller pods instead), and no more than MAX_SCALE on tablets.
export function podScale(w,h){
 const base=Math.min(w/1280,h/720),floor=Math.min(.72,w*.3/POD.w,h*.62/POD.h)
 return Math.min(MAX_SCALE,Math.max(base,floor))
}

// Where the game view goes and where every control sits, for a w x h screen (CSS pixels). panels: the putty behind
// the controls (pods or the portrait panel); pads: where the K.O. loadout buttons go; screens: always null now (the
// HUD draws the minimap and feed on the view; kept for main.js's grip-screen hook).
export function layout(w,h){
 if(isWide(w,h)){
  const k=podScale(w,h),pw=POD.w*k,ph=POD.h*k
  const panels=[{x:0,y:h-ph,w:pw,h:ph,side:'podL'},{x:w-pw,y:h-ph,w:pw,h:ph,side:'podR'}]
  const controls=[...POD_L.map(c=>sized(c,k,c.x*k,h-c.dy*k)),...POD_R.map(c=>sized(c,k,w-c.dx*k,h-c.dy*k))]
  // The tray: bottom centre, between the pods, at least thumb-sized.
  const tk=Math.max(k,.85),items=TRAY.map(c=>sized(c,tk,0,0)),gap=8*tk
  const tw=items.reduce((a,c)=>a+(c.w??c.d),0)+gap*(items.length-1)
  let x=w/2-tw/2
  for(const c of items){const cw=c.w??c.d;c.x=x+cw/2;c.y=h-12*tk-(c.shape==='pill'?barHeight(c.d):c.d)/2;x+=cw+gap;controls.push(c)}
  // The ring's dashed guide (moulded into the right pod), about FIRE's crosshair.
  const F=controls.find(c=>c.id==='fire'),ring={x:F.x,y:F.y,r:RING.r*k,from:192,to:33}
  return {kind:'wide',scale:k,view:{x:0,y:0,w,h},panels,pads:panels,screens:null,lift:{left:ph,right:ph},ring,controls}
 }
 const s=Math.min(w/390,.5*h/PANEL_H,MAX_SCALE),p=PANEL_H*s,ox=(w-390*s)/2,oy=h-p
 return {kind:'tall',scale:s,view:{x:0,y:0,w,h:h-p},panels:[{x:0,y:oy,w,h:p,side:'bottom'}],screens:null,lift:null,
  controls:PANEL.map(c=>sized(c,s,ox+c.x*s,oy+c.y*s))}
}

// D-pad: a touch at (dx,dy) px from the pad's centre (y down) -> a move vector in stickVector's convention (x right,
// y forward, length 1 or 0), 8-way: eight 45-degree sectors by angle, so a touch between two triangles is the diagonal.
// Inside `dead` px nothing moves. dir names the pressed triangles ('up', 'up right', ...) for the visuals.
export function dpadVector(dx,dy,dead=10){
 if(!(Math.hypot(dx,dy)>dead))return {x:0,y:0,dir:''}
 const sec=((Math.round(Math.atan2(-dy,dx)/(Math.PI/4))%8)+8)%8 // 0 = right, counter-clockwise
 const a=sec*Math.PI/4,r=v=>Math.abs(v)<1e-9?0:v
 const x=r(Math.cos(a)),y=r(Math.sin(a))
 return {x,y,dir:[y>0?'up':y<0?'down':'',x>0?'right':x<0?'left':''].filter(Boolean).join(' ')}
}

// Which gun SWAP's face should show for weapon id: a gun with a strip, or the popper; anything else (nothing in
// hand, a nade, the glove) keeps the face as it is (null), so it never flashes a wrong gun.
export const swapFaceFor=(id,strips)=>id==='popper'||strips.includes(id)?id:null
// The morph between two guns as strips to play (touch.js has one strip per primary, gun -> popper): [{gun, from, to}]
// in frame fractions (0 = the gun, 1 = the popper). Primary -> primary goes through the doughball halfway.
export function morphPlan(from,to,strips){
 if(from===to||!from||!to)return []
 const has=g=>strips.includes(g)
 if(to==='popper'&&has(from))return [{gun:from,from:0,to:1}]
 if(from==='popper'&&has(to))return [{gun:to,from:1,to:0}]
 if(has(from)&&has(to))return [{gun:from,from:0,to:.5},{gun:to,from:.5,to:0}]
 return []
}

// The K.O. loadout picker on touch: n big gun buttons on the pad itself, in place of the normal controls (T, 19 Dec).
// Portrait: a 2x2 grid on the bottom panel. Pods: two stacked in each pod, kept low where the thumbs rest.
// Returns [{x,y,w,h}] (screen CSS px), top-left corners.
export function pickSlots(L,n=4){
 const out=[],pad=10*L.scale
 const grid=(p,cols,rows,first,count)=>{
  const cw=(p.w-pad*(cols+1))/cols,ch=(p.h-pad*(rows+1))/rows
  for(let i=0;i<count;i++)out[first+i]={x:p.x+pad+(i%cols)*(cw+pad),y:p.y+pad+Math.floor(i/cols)*(ch+pad),w:cw,h:ch}
 }
 if(L.kind==='tall')grid(L.panels[0],2,Math.ceil(n/2),0,n)
 else{
  const half=Math.ceil(n/2)
  for(const [k,p] of L.pads.entries()){
   const rows=k?n-half:half,want=Math.min(p.h,(1.2*p.w+pad)*rows+pad)
   grid({x:p.x,y:p.y+p.h-want,w:p.w,h:want},1,rows,k?half:0,rows)
  }
 }
 return out
}

// ---------- auto-fire on a firing solution (touch only; T, 19 Dec) ----------
// Ratchet and Clapper shoot by themselves when the shot along the crosshair would hit a visible enemy, at a semi
// "tap-fire" cadence, and hold aim-down-sights with a coyote grace so the scope doesn't flicker.
export const AUTO_GUNS=new Set(['ratchet','clapper'])
export const AUTO={tapRate:3.5,acquireMs:130,coyoteMs:280} // shots/s cap, solution held before the first shot, ADS grace
// The view ray (yaw/pitch as main.js, recoil included by the caller).
export function aimVec(yaw,pitch){const c=Math.cos(pitch);return {x:Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c}}
// Ray (unit d from o) vs box: entry distance within len, or Infinity (the same slab test as weapons.js's shots).
export function rayBox(o,d,len,b){
 let t0=0,t1=len
 for(const k of ['x','y','z']){
  const lo=b[k+'0'],hi=b[k+'1']
  if(Math.abs(d[k])<1e-9){if(o[k]<lo||o[k]>hi)return Infinity;continue}
  let a=(lo-o[k])/d[k],c=(hi-o[k])/d[k]
  if(a>c)[a,c]=[c,a]
  t0=Math.max(t0,a);t1=Math.min(t1,c)
  if(t0>t1)return Infinity
 }
 return t0
}
// Is there a firing solution? bodies: [{id, foe, boxes:[...]}] for everyone else alive (teammates included: they
// block the shot, as in weapons.js). wall: distance to the first wall along the ray (Infinity if none in range).
// Returns {id, dist, head} when the first thing the centre ray meets is a foe's hitbox before the wall, else null.
export function firingSolution(o,d,range,wall,bodies){
 let best=Math.min(wall,range),hit=null
 for(const q of bodies)for(const b of q.boxes){
  const t=rayBox(o,d,range,b)
  if(t<best||t===best&&hit&&b.head){best=t;hit={q,head:!!b.head}}
 }
 return hit&&hit.q.foe?{id:hit.q.id,dist:best,head:hit.head}:null
}
// Time between auto shots: the tap cadence, never faster than the weapon itself cycles (w.rate seconds).
export const shotGapMs=(w,tapRate=AUTO.tapRate)=>Math.max(1000/tapRate,(w?.rate||0)*1000)
// The auto-fire state machine. Call step(t, {solution, held, ready, gapMs}) once per sim tick (t in ms):
// solution = a firing solution exists now; held = the player holds FIRE; ready = the gun can shoot this tick (no
// reload, ammo in, cooled down); gapMs = shotGapMs(weapon). Returns {fire, ads}. shot(t) records a manual shot.
export function createAutoFire({acquireMs=AUTO.acquireMs,coyoteMs=AUTO.coyoteMs}={}){
 let since=null,lastShot=-Infinity,lastActive=-Infinity
 return {
  step(t,{solution,held=false,ready=true,gapMs=1000/AUTO.tapRate}){
   if(solution){if(since==null)since=t}else since=null
   if(solution||held)lastActive=t
   const fire=!!solution&&ready&&t-since>=acquireMs&&t-lastShot>=gapMs
   if(fire)lastShot=t
   return {fire,ads:t-lastActive<=coyoteMs}
  },
  shot(t){lastShot=t},
  reset(){since=null;lastShot=-Infinity;lastActive=-Infinity},
  get acquiring(){return since},
 }
}
