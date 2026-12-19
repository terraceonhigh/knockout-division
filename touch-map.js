// Touch controls, the parts without a page: which button does what, the stick's response, where things go, and the
// aim maths. touch.js puts them on screen; this file is plain data and maths so it can be tested in node.
// Nothing here keeps a timer: every function that cares about time takes the clock as an argument.

// The four always-on buttons, the contextual ones, and the two pills. Everything else is a tap on the HUD
// (ammo = reload, weapon name = swap, cash = buy, score bar = scores) or automatic (reload when empty).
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
// Landscape screens get putty grips at both edges, and so do near-square ones big enough to fit them (a foldable's
// inner screen, T 19 Dec); portrait screens get a putty panel below.
export const SQUARE=1.3 // below this w/h a wide layout is "squarish": the grips keep their full size and the view narrows
export const isWide=(w,h)=>w/h>=SQUARE||w/h>=.8&&w>=600
// Grips split in two (T, 19 Dec 20:31Z: "each control segment is half tall... the top left and right corners can be
// for the minimap and the kill feed"): the bottom of each grip holds its controls, the top a recessed screen (left:
// minimap + area label, right: kill feed). Compact design spaces for the bottom: 170x210 per grip, x from the grip's
// left edge (left grip: 0 = screen edge; right grip: 170 = screen edge). FIRE and MOVE sit low and outward.
const CLUSTER_H=210
const GRIP_L=[
 {id:'stick',x:72,y:132,d:108,shape:'stick'},
 {id:'pause',x:34,y:20,d:52,shape:'pill'},
 {id:'debug',x:90,y:20,d:52,shape:'pill'},
 {id:'streak7',x:144,y:20,d:52,shape:'pill'},
 {id:'streak3',x:48,y:56,d:62,shape:'pill'},
 {id:'streak5',x:120,y:56,d:62,shape:'pill'},
 {id:'use',x:146,y:168,d:48},
]
const GRIP_R=[
 {id:'fire',x:106,y:128,d:112},
 {id:'jump',x:34,y:172,d:54},
 {id:'punch',x:36,y:80,d:54},
 {id:'nade',x:104,y:28,d:50},
]
// The old full-height grips (170x390), for landscape screens too short for a split (see layout).
const TALL_L=[
 {id:'stick',x:85,y:250,d:105,shape:'stick'},
 {id:'pause',x:55,y:40,d:52,shape:'pill'},
 {id:'debug',x:118,y:40,d:52,shape:'pill'},
 {id:'use',x:85,y:140,d:56},
 {id:'streak3',x:50,y:84,d:60,shape:'pill'},
 {id:'streak5',x:120,y:84,d:60,shape:'pill'},
 {id:'streak7',x:85,y:352,d:60,shape:'pill'},
]
const TALL_R=[
 {id:'fire',x:78,y:262,d:115},
 {id:'jump',x:48,y:132,d:58},
 {id:'punch',x:124,y:152,d:54},
 {id:'nade',x:106,y:50,d:50},
]
const PANEL=[
 {id:'stick',x:95,y:190,d:112,shape:'stick'},
 {id:'fire',x:296,y:236,d:110},
 {id:'jump',x:246,y:104,d:62},
 {id:'punch',x:340,y:120,d:54},
 {id:'nade',x:196,y:318,d:50},
 {id:'use',x:196,y:216,d:54},
 {id:'pause',x:165,y:30,d:52,shape:'pill'},
 {id:'debug',x:228,y:30,d:52,shape:'pill'},
 {id:'streak3',x:48,y:30,d:62,shape:'pill'},
 {id:'streak5',x:48,y:68,d:62,shape:'pill'},
 {id:'streak7',x:342,y:30,d:62,shape:'pill'},
]
// Pills are half as tall as wide, never under 28 px.
export const barHeight=d=>Math.max(28,Math.round(d*.5))
const MAX_SCALE=1.25 // tablets: bigger targets, not giant ones
const MIN_SPLIT=.84 // below this scale the split grip's smallest buttons would drop under 40 px: keep the old grips
const SPREAD=1.45 // a roomy bottom half spreads the cluster upward this much at most (sizes stay at the scale)

const place=(list,s,ox,oy,sy=s,bottom=0)=>list.map(c=>({...c,shape:c.shape||'button',context:!!ACTIONS[c.id]?.context,x:ox+c.x*s,y:oy-(bottom-c.y)*sy,d:c.d*s}))
const placeTop=(list,s,ox,oy)=>list.map(c=>({...c,shape:c.shape||'button',context:!!ACTIONS[c.id]?.context,x:ox+c.x*s,y:oy+c.y*s,d:c.d*s}))

// Where the game view goes and where every control sits, for a w x h screen (CSS pixels).
// Wide layouts also give pads (each grip's control area) and screens ({map, feed}: the recessed boxes in the grips'
// top halves), or screens null on short landscape phones where the controls need the grip's full height.
export function layout(w,h){
 if(isWide(w,h)){
  // Real landscape: a fifth of the width each. Squarish: up to 190 px (or a quarter of the width) so the buttons
  // stay thumb-sized; the game view keeps the middle half.
  const g=Math.round(Math.min(w/h<SQUARE?Math.max(.2*w,Math.min(190,.25*w)):.2*w,.48*h))
  const panels=[{x:0,y:0,w:g,h,side:'left'},{x:w-g,y:0,w:g,h,side:'right'}],view={x:g,y:0,w:w-2*g,h}
  // The control half: half the height, or up to 65% when the cluster needs it to reach its width-bound size.
  const sw=Math.min(g/170,MAX_SCALE),ch=Math.min(.65*h,Math.max(h/2,CLUSTER_H*sw+8)),s=Math.min(sw,(ch-8)/CLUSTER_H)
  if(s>=MIN_SPLIT){
   // Bottom-aligned (thumbs rest low), spread upward a little when the half is roomy.
   const sy=Math.min(s*SPREAD,Math.max(s,(ch-14)/CLUSTER_H)),ox=(g-170*s)/2
   const base=h-10 // design y=CLUSTER_H lands here (minus the bottom margin)
   const pads=panels.map(p=>({x:p.x,y:h-ch,w:g,h:ch,side:p.side}))
   const top=h-ch,m=Math.max(8,Math.round(.06*g))
   const scr=p=>({x:p.x+m,y:m,w:g-2*m,h:top-m-4})
   return {kind:'wide',scale:s,view,panels,pads,screens:{map:scr(panels[0]),feed:scr(panels[1])},
    controls:[...place(GRIP_L,s,ox,base,sy,CLUSTER_H),...place(GRIP_R,s,w-g+ox,base,sy,CLUSTER_H)]}
  }
  const t=Math.min(g/170,h/390,MAX_SCALE),oy=(h-390*t)/2,ox=(g-170*t)/2
  return {kind:'wide',scale:t,view,panels,pads:panels,screens:null,controls:[...placeTop(TALL_L,t,ox,oy),...placeTop(TALL_R,t,w-g+ox,oy)]}
 }
 const p=Math.round(Math.min(.5*h,Math.max(.4*h,386*Math.min(w/390,MAX_SCALE)))),s=Math.min(w/390,p/386,MAX_SCALE),ox=(w-390*s)/2,oy=h-p+(p-386*s)/2
 return {kind:'tall',scale:s,view:{x:0,y:0,w,h:h-p},panels:[{x:0,y:h-p,w,h:p,side:'bottom'}],screens:null,controls:placeTop(PANEL,s,ox,oy)}
}

// The K.O. loadout picker on touch: n big gun buttons on the pad itself, in place of the normal controls (T, 19 Dec).
// Portrait: a 2x2 grid on the bottom panel. Grips: two stacked in each grip's control half (left grip the first half),
// so the screens above stay up.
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
  // Keep the buttons low, where the thumbs rest, and not taller than about their width (a full-height grip leaves
  // its rounded ends alone).
  for(const [k,p] of (L.pads||L.panels).entries()){
   const rows=k?n-half:half,want=Math.min(p.h,(1.2*p.w+pad)*rows+pad),m=p.h-want
   grid({x:p.x,y:p.y+(L.screens?m:m/2),w:p.w,h:want},1,rows,k?half:0,rows)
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
