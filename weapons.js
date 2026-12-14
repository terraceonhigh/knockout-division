// Weapons, hitscan and nades. Same code for the player and bots.
// rate = seconds between shots. spreads are cone radii in radians. falloff {near,far,mult}: damage multiplier
// lerps 1 -> mult between near and far meters (mult > 1 means the shot gets stronger with range).
// pen = share of damage that ignores armor (see absorb). speed = movement multiplier while held.
// Recoil is an aim offset in p.recoil {pitch,yaw} (radians) that fire() adds and tickWeapon() recovers;
// the camera should render pitch+recoil.pitch and yaw+recoil.yaw. p.cycle counts DOWN from WEAPONS[id].cycle.
const nade=(name,price,o)=>({name,slot:'nade',price,mag:1,reserve:0,rate:.8,dmg:0,head:1,pellets:0,spread:0,adsSpread:0,
 moveSpread:0,airSpread:0,bloom:0,recoil:{up:0,side:0,recover:1},reload:0,range:0,falloff:null,auto:false,zoom:1,
 killReward:300,speed:1,pen:1,...o})
export const WEAPONS={
 glove:{name:'Glove',slot:'melee',price:0,mag:0,reserve:0,rate:.6,dmg:100,head:1,pellets:1,spread:0,adsSpread:0,
  moveSpread:0,airSpread:0,bloom:0,recoil:{up:.03,side:0,recover:10},reload:0,range:2.3,falloff:null,auto:true,zoom:1,
  sound:'punch',killReward:1500,speed:1.08,pen:1,melee:true},
 popper:{name:'Popper',slot:'pistol',price:0,mag:12,reserve:36,rate:.17,dmg:28,head:2.4,pellets:1,spread:.012,adsSpread:.005,
  moveSpread:.035,airSpread:.1,bloom:.008,recoil:{up:.022,side:.008,recover:9},reload:1.4,range:60,
  falloff:{near:10,far:30,mult:.7},auto:false,zoom:1.15,sound:'pistol',killReward:300,speed:1,pen:.55},
 buzzer:{name:'Buzzer',slot:'primary',price:1250,mag:28,reserve:112,rate:.075,dmg:21,head:2,pellets:1,spread:.018,adsSpread:.01,
  moveSpread:.022,airSpread:.09,bloom:.004,recoil:{up:.012,side:.01,recover:8},reload:1.9,range:50,
  falloff:{near:8,far:26,mult:.7},auto:true,zoom:1.2,sound:'buzzer',killReward:600,speed:1.04,pen:.6},
 // Semi-auto (user, 2026-12): fires as fast as you click (capped ~11/s), set apart from the Long Spring's bolt.
 // 3 body hits or one headshot; each shot blooms and kicks, so spamming at range misses.
 ratchet:{name:'Ratchet',slot:'primary',price:2700,mag:12,reserve:48,rate:.09,dmg:38,head:2.7,pellets:1,spread:.004,
  adsSpread:.0015,moveSpread:.06,airSpread:.14,bloom:.012,recoil:{up:.045,side:.012,recover:6},reload:2.3,range:90,
  falloff:{near:25,far:60,mult:.85},auto:false,zoom:1.4,sound:'ratchet',killReward:300,speed:.96,pen:.78},
 // Buffed hard (user, 2026-12): one-shots to ~9 m, still two-shots at mid range, faster pump, tighter pattern.
 clapper:{name:'Clapper',slot:'primary',price:1100,mag:7,reserve:35,rate:.7,dmg:22,head:1.5,pellets:9,spread:.044,
  adsSpread:.034,moveSpread:.016,airSpread:.05,bloom:0,recoil:{up:.08,side:.02,recover:7},reload:.45,tube:true,range:34,
  falloff:{near:7,far:27,mult:.16},auto:false,zoom:1.1,sound:'shotgun',killReward:900,speed:.98,pen:.75},
 // One-shot body from ~15.5 m (88 * falloff >= 100), head always.
 longspring:{name:'Long Spring',slot:'primary',price:4750,mag:5,reserve:20,rate:1.35,dmg:88,head:3,pellets:1,spread:.09,
  adsSpread:0,moveSpread:.08,airSpread:.2,bloom:0,recoil:{up:.12,side:.02,recover:4},reload:3,range:140,
  falloff:{near:10,far:22,mult:1.3},auto:false,zoom:4,sound:'longspring',killReward:100,speed:.9,pen:.95},
 // Hallway-clearing: K.O.s (100+) out to ~5.5 m, still hurts at 7 m, nothing past 8 m or behind cover.
 // (10 m, or 250 dmg, starved DE attackers of plants on Backyard and Bunk Beds.)
 firecracker:nade('Firecracker',600,{dmg:200,radius:8,fuse:1.6,sound:'firecracker'}),
 talc:nade('Talc',600,{radius:4.2,fuse:1.8,dur:15,sound:'puff'}),
 flashcap:nade('Flashcap',400,{radius:18,fuse:1.4,sound:'flash'}),
}
export const cycleEvents=[{t:.12,type:'clack'},{t:.52,type:'latch'}]
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),G=19

export function weaponId(p){
 return p.slot==='nade'?p.weapons?.nades?.[0]:p.weapons?.[p.slot]||null
}
const aimOf=p=>p.aimT??(p.input?.aim?1:0)
const eye=p=>({x:p.x,y:p.y+1.55-.5*(p.crouch||0),z:p.z})
function aimDir(yaw,pitch){
 const c=Math.cos(pitch)
 return {x:Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c}
}
export function falloff(w,d){
 const f=w.falloff
 return f?1+(f.mult-1)*clamp((d-f.near)/(f.far-f.near),0,1):1
}
// Current cone radius in radians (HUD crosshair reads this too).
export function spreadOf(p){
 const w=WEAPONS[weaponId(p)]
 if(!w)return 0
 const aim=aimOf(p),hs=Math.hypot(p.vx||0,p.vz||0)
 let s=w.spread+(w.adsSpread-w.spread)*aim+w.moveSpread*clamp((hs-1)/4.2,0,1)+(p.bloom||0)
 if(p.onGround===false)s+=w.airSpread
 else if(p.crouch>.5)s*=.8
 return s
}

function init(p){
 p.cd??=0;p.reload??=0;p.cycle??=0;p.kick??=0;p.firedT??=9;p.bloom??=0;p.trig??=false;p.recoil??={pitch:0,yaw:0}
 p.punchT??=0;p.punchCd??=0
}
// Quick punch (middle click): the glove swings in over whatever is held for PUNCH seconds, then the held weapon returns.
export const PUNCH=.36
// Per-tick weapon timers. Returns events: clack/latch (Ratchet cycle), reload (start), reloaded.
export function tickWeapon(p,dt){
 init(p)
 const ev=[],w=WEAPONS[weaponId(p)],at=type=>ev.push({type,x:p.x,y:p.y,z:p.z})
 if(!p.input?.fire)p.trig=false
 p.cd=Math.max(0,p.cd-dt);p.punchT=Math.max(0,p.punchT-dt);p.punchCd=Math.max(0,p.punchCd-dt);p.kick=Math.max(0,p.kick-dt);p.firedT+=dt
 p.bloom*=Math.exp(-6*dt)
 const k=Math.exp(-(w?.recoil.recover||6)*dt);p.recoil.pitch*=k;p.recoil.yaw*=k
 if(p.cycle>0&&w?.cycle){
  const e0=w.cycle-p.cycle;p.cycle=Math.max(0,p.cycle-dt)
  const e1=w.cycle-p.cycle
  for(const c of cycleEvents)if(e0<c.t-1e-9&&e1>=c.t-1e-9)at(c.type)
 }
 if(p.input?.reload&&startReload(p))at('reload')
 if(p.reload>0&&(p.reload-=dt)<=0){
  p.reload=0
  const a=p.ammo?.[weaponId(p)]
  if(a&&w?.tube){
   // Tube magazine: one shell per `reload` seconds, each with its own click, until full.
   if(a.reserve>0&&a.mag<w.mag){a.mag++}  // ponytail: bottomless reserve, guns never run dry
   if(a.mag<w.mag&&a.reserve>0){p.reload=w.reload;at('reload')}else at('reloaded')
  }else{
   if(a&&w){const n=Math.min(w.mag-a.mag,a.reserve);a.mag+=n}
   at('reloaded')
  }
 }
 // A tube reload stops the moment you pull the trigger with a shell in.
 if(w?.tube&&p.reload>0&&p.input?.fire&&!p.trig&&(p.ammo?.[weaponId(p)]?.mag??0)>0)p.reload=0
 return ev
}
export function startReload(p){
 init(p)
 const w=WEAPONS[weaponId(p)],a=p.ammo?.[weaponId(p)]
 if(!w?.mag||!a||p.reload>0||a.mag>=w.mag||a.reserve<=0)return false
 p.reload=w.reload;p.cycle=0
 return true
}

// Ray vs AABB: entry distance along unit dir o->d within len, or Infinity.
function slab(o,d,len,b){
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
// Body (feet..1.42) and head (1.42..2.05) boxes, scaled by crouch height; pad widens them (melee).
// Body, head, and the two boxing gloves held out in front at chest height (robots.js puts the fists at
// local x ±.65, z +.55..+.75, y ~1.24; local +z is the facing direction (sin yaw, -cos yaw)). Glove hits count as body.
export function hitboxes(q,pad=0){
 const s=(q.height||1.8)/1.8,b=.42+pad,h=.36+pad,g=.21+pad,yaw=q.yaw||0,fx=Math.sin(yaw),fz=-Math.cos(yaw)
 const out=[{head:false,x0:q.x-b,x1:q.x+b,y0:q.y,y1:q.y+1.42*s,z0:q.z-b,z1:q.z+b},
  {head:true,x0:q.x-h,x1:q.x+h,y0:q.y+1.42*s,y1:q.y+2.05*s+pad,z0:q.z-h,z1:q.z+h}]
 for(const k of [-1,1]){
  const x=q.x+fx*.62-fz*k*.65,z=q.z+fz*.62+fx*k*.65,y=q.y+1.24*s
  out.push({head:false,glove:true,x0:x-g,x1:x+g,y0:y-g,y1:y+g,z0:z-g,z1:z+g})
 }
 return out
}

const none=extra=>({hits:[],tracers:[],impacts:[],fired:false,...extra})
// One trigger pull. Self-gates on cd/reload/ammo/semi-auto trigger; mutates ammo, cd, cycle, kick, firedT,
// bloom and recoil. Damage is NOT applied: hits[].dmg is raw damage (feed it to absorb()). Teammates are skipped.
export function fire(p,level,targets,rng=Math.random){
 init(p)
 const id=weaponId(p),w=WEAPONS[id]
 if(!w||w.slot==='nade'||p.alive===false||p.cd>0||p.reload>0||p.punchT>0||(!w.auto&&p.trig))return none()
 p.trig=true
 const a=p.ammo?.[id]
 if(w.mag&&a&&a.mag<=0){p.cd=.25;startReload(p);return none({dry:true})}
 if(w.mag&&a)a.mag--
 const out=cast(p,id,level,targets,rng)
 p.cd=w.rate
 if(w.cycle)p.cycle=w.cycle
 p.bloom=Math.min(p.bloom+w.bloom,w.bloom*6)
 return out
}
// Quick punch from any weapon: the Glove's hit, on its own cooldown (not p.cd, so an empty gun's dry clicks never block
// it). Not while reloading. Holds the gun (and nade toss) for the swing. Same result shape as fire(), weapon 'glove'.
export function punch(p,level,targets,rng=Math.random){
 init(p)
 if(p.alive===false||p.punchCd>0||p.reload>0)return none()
 const out=cast(p,'glove',level,targets,rng)
 p.punchCd=WEAPONS.glove.rate;p.punchT=PUNCH;p.cd=Math.max(p.cd,PUNCH)
 return out
}
// The shot itself: pellets, hits, tracers; sets kick, firedT and recoil.
function cast(p,id,level,targets,rng){
 const w=WEAPONS[id],spread=w.melee?0:spreadOf(p),o=eye(p)
 const yaw=(p.yaw||0)+p.recoil.yaw,pitch=(p.pitch||0)+p.recoil.pitch
 const f=aimDir(yaw,pitch),r={x:Math.cos(yaw),y:0,z:Math.sin(yaw)}
 const u={x:r.y*f.z-r.z*f.y,y:r.z*f.x-r.x*f.z,z:r.x*f.y-r.y*f.x} // up = right x forward
 const muzzle=w.melee?o:{x:o.x+r.x*.18-u.x*.12+f.x*.4,y:o.y+r.y*.18-u.y*.12+f.y*.4,z:o.z+r.z*.18-u.z*.12+f.z*.4}
 const out={hits:[],tracers:[],swings:[],impacts:[],fired:true,weapon:id,sound:w.sound},byTarget=new Map()
 // Teammates block shots (the pellet stops on them) but take no damage.
 const bodies=targets.filter(q=>q!==p&&q.alive!==false)
 // Pellet pattern: Clapper = centre + ring of 8, rotated randomly each shot; others one pellet in a random disk.
 const multi=w.pellets>1,ring=w.spread+(w.adsSpread-w.spread)*aimOf(p)
 const phase=rng()*Math.PI*2,ca=rng()*Math.PI*2,cr=(multi?Math.max(0,spread-ring):spread)*Math.sqrt(rng())
 for(let i=0;i<w.pellets;i++){
  let ox=Math.cos(ca)*cr,oy=Math.sin(ca)*cr
  if(multi&&i){const ang=phase+(i-1)/(w.pellets-1)*Math.PI*2;ox+=Math.cos(ang)*ring;oy+=Math.sin(ang)*ring}
  let d={x:f.x+r.x*ox+u.x*oy,y:f.y+r.y*ox+u.y*oy,z:f.z+r.z*ox+u.z*oy}
  const dl=Math.hypot(d.x,d.y,d.z);d={x:d.x/dl,y:d.y/dl,z:d.z/dl}
  const end={x:o.x+d.x*w.range,y:o.y+d.y*w.range,z:o.z+d.z*w.range}
  const wall=level.ray(o,end)*w.range
  let best=wall,hit=null
  for(const q of bodies)for(const b of hitboxes(q,w.melee?.3:0)){
   const t=slab(o,d,w.range,b)
   if(t<best||(t===best&&hit&&b.head)){best=t;hit={q,head:b.head}}
  }
  const pt={x:o.x+d.x*best,y:o.y+d.y*best,z:o.z+d.z*best}
  if(!w.melee)out.tracers.push({a:muzzle,b:pt});else out.swings.push({a:o,b:pt}) // a punch tips scenery toys over like a shot does
  if(hit&&hit.q.team===p.team&&p.team!==undefined)out.impacts.push({point:pt,friendly:hit.q})
  else if(hit){
   const dmg=w.dmg*falloff(w,best)*(hit.head?w.head:1),h=byTarget.get(hit.q)
   if(h){h.dmg+=dmg;h.head||=hit.head;h.pellets++}
   else{const n={target:hit.q,dmg,head:hit.head,point:pt,dist:best,pellets:1};byTarget.set(hit.q,n);out.hits.push(n)}
  }else if(wall<w.range)out.impacts.push({point:pt})
 }
 p.kick=.14;p.firedT=0
 p.recoil.pitch+=w.recoil.up*(.8+.4*rng());p.recoil.yaw+=w.recoil.side*(rng()*2-1)
 return out
}

// Armor soaks (1-pen) of the damage at 2 armor per hp saved. Mutates target.armor, returns hp to subtract.
export function absorb(target,dmg,weapon){
 const pen=WEAPONS[weapon]?.pen??1,armor=target.armor||0
 if(!armor)return dmg
 const soak=Math.min(dmg*(1-pen),armor/2)
 target.armor=Math.max(0,armor-soak*2)
 return dmg-soak
}

// ---- Nades ----
export function throwNade(p,kind,level){
 const w=WEAPONS[kind],o=eye(p),pitch=(p.pitch||0)+(p.recoil?.pitch||0),d=aimDir(p.yaw||0,pitch),v=14
 let s={x:o.x+d.x*.5,y:o.y+d.y*.5,z:o.z+d.z*.5}
 if(level){const t=level.ray(o,s,true);if(t<1)s={x:o.x+d.x*.5*Math.max(0,t-.1),y:o.y+d.y*.5*Math.max(0,t-.1),z:o.z+d.z*.5*Math.max(0,t-.1)}}
 return {kind,owner:p,team:p.team,...s,vx:d.x*v+(p.vx||0)*.6,vy:d.y*v+2.4+(p.vy||0)*.3,vz:d.z*v+(p.vz||0)*.6,
  t:0,fuse:w?.fuse??1.6,radius:w?.radius??5,done:false,rest:false}
}
// Bounce off level boxes (per-axis reflection), roll to rest, detonate at fuse.
// Events: {type:'bounce',x,y,z,speed} and once {type:'boom'|'smoke'|'flash',x,y,z,radius,kind,owner,dur?}.
export function stepNade(n,dt,level){
 const ev=[]
 if(n.done)return ev
 const m=Math.max(1,Math.ceil(dt*120-1e-9)),h=dt/m
 for(let i=0;i<m&&!n.done;i++){
  if(!n.rest){
   n.vy-=G*h
   const a={x:n.x,y:n.y,z:n.z},b={x:n.x+n.vx*h,y:n.y+n.vy*h,z:n.z+n.vz*h},t=level.ray(a,b,true)
   if(t<1){
    const sp=Math.hypot(n.vx,n.vy,n.vz),q=Math.max(0,t-.02)
    n.x+=n.vx*h*q;n.y+=n.vy*h*q;n.z+=n.vz*h*q
    let any=false
    for(const k of ['x','y','z']){
     const c={x:n.x,y:n.y,z:n.z};c[k]+=n['v'+k]*h*1.05
     if(level.ray({x:n.x,y:n.y,z:n.z},c,true)<1){n['v'+k]*=-.42;any=true}else n['v'+k]*=.78
    }
    if(!any){n.vx*=-.42;n.vy*=-.42;n.vz*=-.42}
    if(sp>1.5&&n.t-(n.bounceT??-1)>.06){n.bounceT=n.t;ev.push({type:'bounce',x:n.x,y:n.y,z:n.z,speed:sp})}
    if(Math.hypot(n.vx,n.vy,n.vz)<.6&&n.vy>=-1e-9&&level.ray({x:n.x,y:n.y,z:n.z},{x:n.x,y:n.y-.05,z:n.z},true)<1){n.rest=true;n.vx=n.vy=n.vz=0}
   }else{n.x=b.x;n.y=b.y;n.z=b.z}
  }else if(level.carry?.(n,h,.02))n.rest=false // settled on a belt or lift: ride it, fall if it runs out
  n.t+=h
  if(n.t>=n.fuse){
   n.done=true
   const w=WEAPONS[n.kind]
   ev.push({type:n.kind==='talc'?'smoke':n.kind==='flashcap'?'flash':'boom',x:n.x,y:n.y,z:n.z,radius:n.radius,kind:n.kind,owner:n.owner,dur:w?.dur})
  }
 }
 return ev
}
// Firecracker damage to q from a 'boom' event (cover blocks it entirely).
// Outside DE every life comes with two nades matched to the primary; the Long Spring brings none.
export const GUN_NADES={buzzer:'flashcap',clapper:'firecracker',ratchet:'talc'}
export const gunNades=g=>GUN_NADES[g]?[GUN_NADES[g],GUN_NADES[g]]:[]
export function blastDamage(e,q,level){
 const c={x:q.x,y:q.y+.9,z:q.z},d=Math.hypot(c.x-e.x,c.y-e.y,c.z-e.z)
 if(d>=e.radius||level.ray({x:e.x,y:e.y+.1,z:e.z},c)<1)return 0
 return WEAPONS.firecracker.dmg*(1-d/e.radius)**.6
}
// Flashcap blindness 0..1 for q (full when facing it, partial when turned away, none through walls).
export function flashAmount(e,q,level){
 const o=eye(q),dx=e.x-o.x,dy=e.y-o.y,dz=e.z-o.z,d=Math.hypot(dx,dy,dz)
 if(d>=e.radius||level.ray(o,{x:e.x,y:e.y+.1,z:e.z})<1)return 0
 const f=aimDir(q.yaw||0,q.pitch||0),facing=(f.x*dx+f.y*dy+f.z*dz)/Math.max(d,1e-6)
 return clamp((1-d/e.radius)*1.6,0,1)*(facing>.3?1:facing>-.3?.6:.3)
}
