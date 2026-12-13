// Wind-up boxer robots, their toy guns, and the first-person view model. Three is passed in as T.
import {baker,toon,inkMat,geo,NAVY,CREAM,GOLD,STEEL} from './mesh.js'
const HEAD=1.06,NECK=.78,HIP=.55,CYCLE=.52,OPEN=.12
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
// Spring-neck KO head lift (s = seconds since KO).
export const koPop=s=>1.15*(1-Math.exp(-5*s)*Math.cos(17*s))
export const GUNS=['popper','buzzer','ratchet','clapper','longspring']
export const NADES=['firecracker','talc','flashcap']
// Weapon id the robot is holding, from the entity shape in SPEC. A quick punch (p.punchT) shows the glove over any weapon.
export function heldId(p){
 if(p.punchT>0)return 'glove'
 if(p.slot==='nade')return p.weapons?.nades?.[0]||'firecracker'
 return p.weapons?.[p.slot]||'popper'
}
function grp(T,parent,x=0,y=0,z=0){const g=new T.Group();parent?.add(g);g.position.set(x,y,z);return g}
// Boxing glove: tint is the colour, `mirror` flips the thumb for the left hand.
function glove(B,c,x,y,z,s=1,mirror=1){
 B.add(NAVY,x,y-.27*s,z,.48*s,.23*s,.5*s,'tube')
 B.add(CREAM,x,y-.22*s,z,.49*s,.13*s,.51*s,'tube')
 B.add(c,x,y+.07*s,z,.72*s,.67*s,.65*s,'ball')
 B.add(c,x-.24*s*mirror,y-.01*s,z+.17*s,.32*s,.39*s,.33*s,'ball',[0,0,.5*mirror])
}
// Toy blasters in view space: grip at the origin, barrel toward -z. Returns moving parts separately.
// Every gun is team-tinted plastic (c) with a darker grip, cream trim, one accent colour of its own and an orange safety tip.
// Accents are spread over the hues the body tints (red, blue) and the tips (orange) leave free, and stepped in lightness
// so they still differ on a greyscale or tiny screen: sunflower 85, lime 72, aqua 66, fuchsia 54, forest 45 (CIE L*).
export const ACCENTS={popper:0x7cc42a,buzzer:0x17b3b8,ratchet:0xffcd1f,clapper:0xe6339c,longspring:0x1a7a45}
const ORANGE=0xff8a1f,PI=Math.PI
const mix=(a,b,k)=>[16,8,0].reduce((s,sh)=>s|Math.round(((a>>sh)&255)*(1-k)+((b>>sh)&255)*k)<<sh,0)
const grip=c=>mix(c,NAVY,.45)
// Rounded polygon: pts are [z,y,radius?] corners of a side profile (barrel toward -z).
function trace(p,pts,r){
 const n=pts.length,P=i=>pts[(i+n)%n]
 for(let i=0;i<n;i++){
  const [x,y,k=r]=P(i),[ax,ay]=P(i-1),[bx,by]=P(i+1),la=Math.hypot(ax-x,ay-y),lb=Math.hypot(bx-x,by-y),q=Math.min(k,la/2,lb/2)
  const x0=x+(ax-x)/la*q,y0=y+(ay-y)/la*q
  i?p.lineTo(x0,y0):p.moveTo(x0,y0)
  if(q>0)p.quadraticCurveTo(x,y,x+(bx-x)/lb*q,y+(by-y)/lb*q)
 }
 p.closePath()
}
// Side-profile plate `d` wide (x), centred on x: a bevelled extrusion, and an ink hull grown by `line` all round
// (scaling a concave outline about its centre would give an uneven outline, and none inside the holes).
function slab(T,B,color,pts,d,{x=0,r=.025,holes=[],bevel=.01,line=.012,seg=2}={}){
 const s=new T.Shape();trace(s,pts,r)
 for(const h of holes){const p=new T.Path();trace(p,h,r*.6);s.holes.push(p)}
 const D=Math.max(.002,d-2*bevel)
 const ex=(b,n)=>new T.ExtrudeGeometry(s,{depth:D,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:n,curveSegments:seg}).rotateY(-PI/2).translate(x+D/2,0,0)
 B.raw(color,ex(bevel,2),line>0?ex(bevel+line,1):null)
}
// Turned shell along -z: outer and inner are [radius,z] lists from the back to the lip. The hull is the outer wall, fatter.
function lathe(T,B,color,outer,inner,{y=0,seg=16,line=.01}={}){
 const g=(pts,k)=>new T.LatheGeometry(pts.map(([r,z])=>new T.Vector2(r+k,-z)),seg).rotateX(-PI/2).translate(0,y,0)
 B.raw(color,g([...outer,...inner.slice().reverse()],0),line>0?g(outer,line):null)
}
// Coil spring around the -z axis from z0 to z1.
function coil(T,B,color,{y=0,z0,z1,R,r,turns,line=.006}){
 const c=new T.Curve()
 c.getPoint=(t,o=new T.Vector3())=>o.set(Math.cos(t*turns*2*PI)*R,y+Math.sin(t*turns*2*PI)*R,z0+(z1-z0)*t)
 const n=Math.round(turns*8)
 B.raw(color,new T.TubeGeometry(c,n,r,4),line>0?new T.TubeGeometry(c,n,r+line,4):null)
}
const along=[PI/2,0,0]// a 'tube' lying along z
const builders={
 // Wind-up foam-dart pistol: a chunky cap-gun slide, raked grip, trigger guard, and the robots' own wind-up key for a hammer.
 popper(B,c,sub,T){
  const L=ACCENTS.popper
  slab(T,B,c,[[.085,-.01],[.085,.07,.035],[.06,.092,.02],[-.29,.092,.03],[-.3,-.01,.02]],.12)
  slab(T,B,L,[[.07,.004,0],[-.24,.004,0],[-.245,-.045,.02],[-.15,-.05,.012],[-.135,-.125,.045],[-.03,-.13,.035],[0,-.05,.01],[.07,-.05,0]],.095,
   {holes:[[[-.122,-.062],[-.112,-.108],[-.045,-.112],[-.022,-.062]]]})
  slab(T,B,grip(c),[[-.008,-.02,.01],[.09,-.02,.02],[.135,-.215,.04],[.035,-.228,.035]],.1)
  for(const k of [-1,1]){
   B.add(L,k*.053,-.125,.07,.055,.01,.055,'cyl8',[0,0,PI/2+k*.2],{line:.005})
   for(let j=0;j<3;j++)B.add(NAVY,k*.062,.045,.03+j*.017,.004,.05,.007,'box',null,{line:0})
  }
  B.add(CREAM,0,-.078,-.075,.022,.05,.018,'box',[.35,0,0],{line:.005})
  // Barrel stub, safety tip, sights: the rear notch is the highest point (ads).
  B.add(L,0,.042,-.33,.08,.08,.08,'tube',along)
  B.add(CREAM,0,.042,-.365,.068,.02,.068,'tube',along,{line:.005})
  B.add(ORANGE,0,.042,-.395,.085,.05,.085,'taper',[-PI/2,0,0])
  for(const k of [-1,1])B.add(CREAM,k*.022,.104,.065,.02,.028,.022,'box',null,{line:.005})
  B.add(CREAM,0,.104,-.275,.018,.028,.022,'box',null,{line:.005})
  // Wind-up key out the back, bow facing the player.
  B.add(L,0,.035,.11,.028,.06,.028,'tube',along,{line:.006})
  for(const k of [-1,1])B.add(L,k*.034,.035,.145,.06,.05,.024,'ball8',null,{line:.006})
  return {muzzle:-.42,ads:-.09}
 },
 // Bubble SMG: stubby receiver, wire stock, a bubble-mix bottle for a magazine, a fan in a side porthole and a bubble wand muzzle.
 buzzer(B,c,sub,T){
  const A=ACCENTS.buzzer
  slab(T,B,c,[[.11,-.03],[.11,.07,.03],[.08,.09,.015],[-.25,.09,.02],[-.3,.06,.03],[-.3,-.03,.02]],.13)
  slab(T,B,grip(c),[[.04,-.025,0],[-.13,-.025,0],[-.125,-.06,.01],[-.085,-.125,.035],[-.02,-.13,.03],[-.005,-.06,.01],[-.012,-.03,0],
   [.0,-.03,0],[.03,-.21,.03],[.115,-.205,.03],[.09,-.03,.01]],.105,{holes:[[[-.11,-.06],[-.08,-.105],[-.03,-.108],[-.022,-.055]]]})
  B.add(CREAM,0,-.075,-.06,.02,.05,.018,'box',[.35,0,0],{line:.005})
  // Bubble bottle, raked forward like a curved SMG magazine, with bubbles inside.
  B.add(A,0,-.13,-.2,.085,.2,.085,'tube',[.28,0,0])
  B.add(CREAM,0,-.235,-.23,.095,.04,.095,'tube',[.28,0,0],{line:.006})
  for(const [x,y,z,s] of [[-.03,-.12,-.215,.03],[-.034,-.17,-.225,.024],[-.028,-.09,-.19,.022]])B.add(0xffffff,x,y,z,s,s,s,'ball8',null,{line:.004})
  // Wire stock folded out behind.
  for(const y of [.05,-.01])B.add(A,0,y,.17,.022,.14,.022,'tube',along,{line:.006})
  slab(T,B,A,[[.23,.065],[.26,.065],[.26,-.1],[.23,-.1]],.05,{holes:[[[.237,.045],[.253,.045],[.253,-.08],[.237,-.08]]],r:.012,bevel:.006,line:.008})
  // Sights: rear aperture ring and front post.
  for(const k of [-1,1])B.add(CREAM,k*.016,.105,.07,.012,.03,.02,'box',null,{line:.005})
  B.add(CREAM,0,.105,-.27,.02,.03,.02,'box',null,{line:.005})
  // Bubble wand: aqua collar, orange safety rim, cream disc with holes.
  B.add(A,0,.03,-.33,.1,.06,.1,'tube',along)
  B.add(CREAM,0,.03,-.375,.19,.03,.19,'cyl8',along,{line:.006})
  B.add(ORANGE,0,.03,-.39,.2,.2,.08,'ring',null,{hull:'ringInk',line:.004})
  for(let i=0;i<5;i++){const a=i*2*PI/5+.3;B.add(NAVY,Math.cos(a)*.045,.03+Math.sin(a)*.045,-.392,.03,.005,.03,'cyl8',along,{line:0})}
  B.add(NAVY,0,.03,-.392,.03,.005,.03,'cyl8',along,{line:0})
  // Fan porthole on each side; the left (player's) one spins.
  for(const k of [-1,1])B.add(A,k*.066,.03,-.09,.11,.012,.11,'cyl8',[0,0,PI/2],{line:.005})
  for(const k of [-1,1])B.add(NAVY,k*.072,.03,-.09,.08,.004,.08,'cyl8',[0,0,PI/2],{line:0})
  const F=sub('fan',-.07,.03,-.09)
  F.add(CREAM,0,0,0,.012,.03,.03,'cyl8',[0,0,PI/2],{line:.004})
  for(let i=0;i<3;i++)F.add(CREAM,0,0,0,.012,.085,.026,'box',[i*PI/3,0,0],{line:.005})
  return {muzzle:-.41,ads:-.11}
 },
 // Crank-gear suction-dart rifle: an assault-rifle outline (carry handle, banana magazine, vented handguard, A-frame
 // front sight, skeleton stock) with a music-box crank on the right and a rack bolt on the left.
 ratchet(B,c,sub,T){
  const Y=ACCENTS.ratchet
  slab(T,B,c,[[.1,-.035],[.1,.075,.02],[-.23,.075,.015],[-.23,-.035,0],[-.15,-.035,0],[-.1,-.035,0],
   [-.095,-.11,.04],[-.005,-.115,.03],[.01,-.035,.01]],.14,{holes:[[[-.08,-.045],[-.07,-.098],[-.02,-.1],[-.012,-.045]]]})
  slab(T,B,c,[[-.22,-.025],[-.22,.06],[-.47,.055,.025],[-.48,-.02,.025]],.12)
  for(const k of [-1,1])for(let j=0;j<3;j++)B.add(NAVY,k*.061,.018,-.28-j*.065,.03,.006,.05,'cyl8',[0,0,PI/2],{line:0})
  B.add(CREAM,0,.018,-.43,.055,.4,.055,'tube',along)
  slab(T,B,grip(c),[[-.002,-.03,.01],[.075,-.03,.015],[.11,-.215,.035],[.025,-.225,.03]],.1)
  B.add(CREAM,0,-.07,-.055,.02,.045,.018,'box',[.35,0,0],{line:.005})
  // Banana magazine and carry handle (the rear sight).
  slab(T,B,Y,[[-.115,-.03,0],[-.215,-.03,0],[-.235,-.13,.03],[-.265,-.22,.03],[-.18,-.245,.03],[-.15,-.14,.03]],.085)
  slab(T,B,Y,[[.075,.07,0],[.06,.14,.02],[-.15,.14,.02],[-.165,.07,0]],.05,{holes:[[[.04,.075],[.03,.115],[-.12,.115],[-.135,.075]]],r:.015})
  slab(T,B,Y,[[-.425,.055,0],[-.44,.13,.01],[-.46,.13,.01],[-.475,.055,0]],.035,{line:.01})
  // Skeleton stock, its comb kept below the bore so aiming stays clear.
  slab(T,B,Y,[[.095,.05,0],[.33,.02,.02],[.345,-.14,.02],[.29,-.155,.02],[.095,-.035,0]],.085,
   {holes:[[[.15,.018],[.29,.0],[.29,-.11],[.15,-.035]]]})
  B.add(grip(c),0,-.067,.35,.035,.19,.085,'box',null,{line:.008})
  // Suction-cup tip.
  B.add(ORANGE,0,.018,-.645,.05,.05,.05,'tube',along)
  B.add(ORANGE,0,.018,-.685,.12,.045,.12,'taper',[-PI/2,0,0])
  // Crank side: gear window, two gears, crank arm and knob.
  B.add(CREAM,.072,.018,-.06,.12,.008,.12,'cyl8',[0,0,PI/2],{line:.006})
  for(const [y,z,r,col] of [[.035,-.085,.032,Y],[-.004,-.035,.024,NAVY]]){
   B.add(col,.078,y,z,r*2,.01,r*2,'cyl8',[0,0,PI/2],{line:.004})
   for(let i=0;i<8;i++){const a=i*PI/4;B.add(col,.078,y+Math.sin(a)*r,z+Math.cos(a)*r,.01,.014,.014,'box',[a,0,0],{line:0})}
  }
  B.add(Y,.088,.012,-.015,.014,.1,.022,'box',[-1.1,0,0],{line:.006})
  B.add(CREAM,.1,.033,.03,.03,.04,.03,'tube',[0,0,PI/2],{line:.005})
  // Rack bolt on the left: pulled back by each cycle (slider z).
  const S=sub('slider')
  S.add(CREAM,-.075,.04,-.1,.012,.03,.18,'box',null,{line:.006})
  for(let j=0;j<5;j++)S.add(NAVY,-.083,.04,-.17+j*.035,.006,.03,.012,'box',null,{line:0})
  S.add(Y,-.09,.04,-.005,.035,.03,.03,'box',null,{line:.006})
  return {muzzle:-.71,ads:-.13}
 },
 // Party blunderbuss: a pump shotgun whose barrel flares into a trumpet bell full of confetti, trumpet valves for sights.
 clapper(B,c,sub,T){
  const P=ACCENTS.clapper
  slab(T,B,c,[[.09,-.045],[.09,.065,.02],[-.2,.065,.02],[-.2,-.045,0],[-.1,-.045,0],
   [-.095,-.115,.04],[-.005,-.12,.03],[.01,-.045,.01]],.15,{holes:[[[-.08,-.055],[-.07,-.1],[-.02,-.103],[-.012,-.055]]]})
  slab(T,B,grip(c),[[-.002,-.04,.01],[.075,-.04,.015],[.11,-.22,.035],[.025,-.23,.03]],.105)
  B.add(CREAM,0,-.075,-.055,.02,.045,.018,'box',[.35,0,0],{line:.005})
  slab(T,B,P,[[.09,.045,0],[.34,-.02,.02],[.355,-.165,.02],[.3,-.18,.03],[.09,-.045,0]],.1)
  B.add(grip(c),0,-.095,.36,.04,.19,.095,'box',[.1,0,0],{line:.008})
  B.add(c,0,.012,-.36,.075,.34,.075,'tube',along)
  B.add(CREAM,0,-.06,-.32,.05,.26,.05,'tube',along)
  // Trumpet valves: three cream pistons, the rear sight. The bell's rim is the front sight, just under the ADS line.
  for(let j=0;j<3;j++){B.add(c,0,.07,-.06-j*.05,.035,.05,.035,'tube');B.add(CREAM,0,.1,-.06-j*.05,.04,.018,.04,'tube',null,{line:.005})}
  // Brass-bell flare in fuchsia, orange rim, confetti inside.
  lathe(T,B,P,[[.036,-.5],[.042,-.56],[.057,-.62],[.088,-.68],[.15,-.74],[.162,-.752]],[[.026,-.5],[.031,-.56],[.045,-.62],[.075,-.68],[.137,-.74],[.148,-.75]],{y:.012})
  B.add(ORANGE,0,.012,-.75,.33,.33,.1,'ring',null,{hull:'ringInk',line:.004})
  for(const [x,y,col] of [[.04,.05,0xffffff],[-.05,-.02,CREAM],[.01,-.06,0xffffff],[-.02,.06,CREAM]])B.add(col,x,.012+y,-.69,.03,.03,.008,'box',[0,0,x*20],{line:0})
  // Pump fore-end around the magazine tube: slides back on each shot.
  const S=sub('pump',0,-.06,-.32)
  S.add(P,0,0,0,.1,.17,.1,'tube',along)
  for(let j=0;j<4;j++)S.add(P,0,0,-.066+j*.044,.118,.018,.118,'tube',along,{line:.006})
  return {muzzle:-.77,ads:-.155}
 },
 // Slinky sniper: a bolt-action outline with a thumbhole stock, a brass-style draw-tube telescope, a slinky coiled
 // along the barrel and one big suction dart in the muzzle.
 longspring(B,c,sub,T){
  const G=ACCENTS.longspring
  slab(T,B,c,[[.08,-.035],[.08,.06,.02],[-.3,.06,.02],[-.32,-.035,.02],[-.1,-.035,0],
   [-.095,-.11,.04],[-.005,-.115,.03],[.01,-.035,.01]],.13,{holes:[[[-.08,-.045],[-.07,-.098],[-.02,-.1],[-.012,-.045]]]})
  slab(T,B,grip(c),[[-.002,-.03,.01],[.075,-.03,.015],[.11,-.21,.035],[.025,-.22,.03]],.1)
  B.add(CREAM,0,-.07,-.055,.02,.045,.018,'box',[.35,0,0],{line:.005})
  slab(T,B,G,[[.08,.05,0],[.2,.05,.02],[.25,.07,.02],[.42,.06,.02],[.43,-.15,.02],[.36,-.17,.03],[.08,-.035,0]],.1,
   {holes:[[[.13,.01],[.22,.015],[.2,-.08,.03],[.125,-.03]]]})
  B.add(grip(c),0,-.055,.43,.04,.21,.1,'box',null,{line:.008})
  slab(T,B,G,[[-.13,-.03,0],[-.21,-.03,0],[-.21,-.1,.015],[-.13,-.1,.015]],.08)
  B.add(c,0,.015,-.64,.06,.7,.06,'tube',along)
  coil(T,B,G,{y:.015,z0:-.34,z1:-.9,R:.055,r:.013,turns:9})
  // Big suction dart sitting in the muzzle: cream shaft, orange cup.
  B.add(c,0,.015,-.96,.08,.08,.08,'tube',along)
  B.add(CREAM,0,.015,-1.0,.05,.06,.05,'tube',along,{line:.006})
  B.add(ORANGE,0,.015,-1.045,.15,.04,.15,'taper',[-PI/2,0,0])
  // Bolt handle on the right.
  B.add(CREAM,.085,.03,.03,.07,.015,.015,'box',[0,0,-.4],{line:.005})
  B.add(CREAM,.125,.012,.03,.035,.035,.035,'ball8',null,{line:.006})
  // Toy telescope: forest draw tubes on two dark mounts, navy lenses.
  for(const z of [-.03,-.2])B.add(grip(c),0,.09,z,.04,.07,.04,'box',null,{line:.006})
  B.add(G,0,.14,-.12,.1,.3,.1,'tube',along)
  B.add(G,0,.14,.07,.075,.12,.075,'tube',along)
  B.add(G,0,.14,-.3,.125,.08,.125,'taper',[-PI/2,0,0])
  B.add(CREAM,0,.14,-.03,.105,.02,.105,'tube',along,{line:.004})
  B.add(NAVY,0,.14,-.342,.1,.004,.1,'cyl8',along,{line:0})
  B.add(NAVY,0,.14,.132,.055,.004,.055,'cyl8',along,{line:0})
  return {muzzle:-1.07,ads:-.085,scope:true}
 },
 firecracker(B,c){
  for(const [x,z] of [[-.04,0],[.04,0],[0,-.06]])B.add(0xe8402f,x,.05,z,.075,.24,.075,'tube')
  B.add(GOLD,0,.05,-.02,.18,.05,.16,'tube')
  B.add(c,0,.05,-.02,.185,.02,.165,'tube',null,{line:0})
  B.add(0x3a2a1a,0,.21,-.02,.015,.1,.015,'tube',[0,0,.4],{line:.005})
  return {muzzle:0,ads:-.1,nade:true}
 },
 talc(B,c){
  B.add(0xfafafa,0,.06,0,.13,.24,.09,'tube')
  B.add(0xff8fa8,0,.2,0,.12,.05,.08,'tube')
  B.add(c,0,.05,0,.135,.08,.095,'tube',null,{line:0})
  return {muzzle:0,ads:-.1,nade:true}
 },
 flashcap(B,c){
  B.add(0xffd23c,0,.06,0,.17,.08,.17,'tube',[Math.PI/2,0,0])
  for(let i=0;i<6;i++){const a=i*Math.PI/3;B.add(0xe8402f,Math.cos(a)*.055,.06+Math.sin(a)*.055,-.045,.03,.02,.03,'tube',[Math.PI/2,0,0],{line:0})}
  B.add(c,0,.06,.045,.07,.02,.07,'tube',[Math.PI/2,0,0],{line:.006})
  return {muzzle:0,ads:-.1,nade:true}
 }
}
const gunCache=new WeakMap()
// Built once per (T,id,colour); robots clone the group (shared geometry), the view model gets its own.
export function makeGun(T,id,color){
 const group=(...a)=>grp(T,...a)
 if(!gunCache.has(T))gunCache.set(T,new Map())
 const cache=gunCache.get(T),key=id+':'+color
 if(!cache.has(key)){
  const build=builders[id]||builders.popper,B=baker(T,{line:.012}),subs={}
  const sub=(name,x=0,y=0,z=0)=>(subs[name]={B:baker(T,{line:.012}),x,y,z}).B
  const info=build(B,color,sub,T),g=B.mesh()
  const parts={}
  for(const [n,s] of Object.entries(subs)){const p=group(g,s.x,s.y,s.z);p.add(s.B.mesh());parts[n]=p}
  cache.set(key,{group:g,parts,...info})
 }
 return cache.get(key)
}

export function makeRobot(T,color){
 const group=(...a)=>grp(T,...a),g=group(null),rig=group(g),upper=group(rig,0,HIP,0),legs=[],fists=[]
 const U=baker(T),y=v=>v-HIP
 U.add(NAVY,0,y(.57),0,.6,.28,.44)
 U.add(color,0,y(.99),0,.88,.65,.54)
 U.add(color,0,y(1.16),0,1.03,.36,.61,'ball')
 U.add(CREAM,0,y(.94),.28,.83,.15,.02)
 U.add(NAVY,0,y(.96),.32,.37,.08,.37,'tube',[1.57,0,0])
 U.add(GOLD,0,y(.96),.37,.26,.055,.26,'tube',[1.57,0,0])
 U.add(STEEL,0,y(1.31),0,.34,.06,.34,'tube')
 U.add(STEEL,0,y(1.0),-.3,.09,.12,.09,'tube',[1.57,0,0])
 for(const k of [-1,1]){
  U.add(color,k*.55,y(1.18),0,.39,.4,.42,'ball')
  U.add(STEEL,k*.64,y(1),.17,.24,.24,.62,'tube',[1.15,0,0])
 }
 upper.add(U.mesh())
 const head=group(upper,0,HEAD,0),H=baker(T)
 H.add(color,0,.08,0,.81,.52,.64)
 H.add(color,0,.33,0,.81,.19,.64,'ball')
 H.add(NAVY,0,.08,.32,.74,.25,.065)
 H.add(STEEL,0,-.14,.18,.7,.17,.46)
 for(let i=-3;i<=3;i++)H.add(NAVY,i*.08,-.14,.42,.034,.1,.025,'box',null,{line:0})
 for(const k of [-1,1]){
  H.add(GOLD,k*.175,.09,.36,.21,.075,.03,'box',[0,0,k*.22])
  H.add(NAVY,k*.42,.065,0,.33,.1,.33,'tube',[0,0,1.57])
  H.add(GOLD,k*.48,.065,0,.2,.04,.2,'tube',[0,0,1.57])
 }
 head.add(H.mesh())
 // Coil-spring neck: one instanced ring per coil plus its ink hull.
 const neck=new T.InstancedMesh(geo(T,'ring'),toon(T,STEEL),6),neckInk=new T.InstancedMesh(geo(T,'ringInk'),inkMat(T),6)
 upper.add(neck,neckInk)
 for(const k of [-1,1]){
  const F=baker(T),fist=group(upper,k*.65,y(1.24),.55)
  glove(F,color,0,0,0,1,k);fist.add(F.mesh());fist.rotation.z=-k*.28;fists.push(fist)
  const L=baker(T),leg=group(rig,k*.23,.53,0)
  L.add(STEEL,0,-.18,0,.22,.36,.22,'tube')
  L.add(color,0,-.4,.065,.38,.26,.5)
  L.add(NAVY,0,-.51,.065,.4,.065,.52)
  leg.add(L.mesh());legs.push(leg)
 }
 // Wind-up key on the back, spins about the body's z axis.
 const key=group(upper,0,y(1.0),-.38),K=baker(T)
 K.add(GOLD,0,0,0,.06,.14,.06,'tube',[1.57,0,0])
 for(const k of [-1,1])K.add(GOLD,k*.15,0,-.08,.24,.2,.05,'ball')
 K.add(0xe8402f,0,0,-.08,.08,.08,.07,'ball')
 key.add(K.mesh())
 const shade=new T.Mesh(geo(T,'tube'),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}))
 shade.scale.set(1.15,.01,.82);shade.position.y=.02;g.add(shade)
 const hold=group(upper,-.62,y(1.18),.78)
 const flash=new T.Mesh(geo(T,'star'),new T.MeshBasicMaterial({color:0xffea77}))
 flash.visible=false;upper.add(flash)
 const m={g,rig,upper,head,neck,neckInk,legs,fists,key,shade,flash,hold,gun:null,gunId:null,color,T,phase:0,kick:0,shot:0,koSet:-1}
 setNeck(m,0)
 return m
}
const mtx={}
function setNeck(m,pop){
 const T=m.T,M=mtx.m||(mtx.m=new T.Matrix4()),q=mtx.q||(mtx.q=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0))),p=mtx.p||(mtx.p=new T.Vector3()),s=mtx.s||(mtx.s=new T.Vector3())
 const top=HEAD-.2+pop,n=m.neck.count
 for(let i=0;i<n;i++){
  p.set(0,NECK+(top-NECK)*i/(n-1),0)
  m.neck.setMatrixAt(i,M.compose(p,q,s.set(.32,.32,.5)))
  m.neckInk.setMatrixAt(i,M.compose(p,q,s.set(.32,.32,.5)))
 }
 m.pop=pop;m.neck.instanceMatrix.needsUpdate=m.neckInk.instanceMatrix.needsUpdate=true
 m.neck.computeBoundingSphere?.();m.neckInk.computeBoundingSphere?.()
}
function setGun(m,id){
 if(m.gunId===id)return
 m.gunId=id
 if(m.gun)m.hold.remove(m.gun)
 m.gun=null
 if(id==='glove')return
 m.gun=makeGun(m.T,id,m.color).group.clone()
 m.gun.rotation.y=Math.PI;m.gun.scale.setScalar(NADES.includes(id)?1.6:1.45)
 m.hold.add(m.gun)
}
// p: entity (x,y,z,yaw,pitch,vx,vz,crouch,sliding,onGround,alive,dead,kick,slot,weapons). Sets position and facing too.
export function animateRobot(m,p,t,dt=0){
 m.g.position.set(p.x,p.y,p.z);m.g.rotation.y=Math.PI-(p.yaw||0)
 // main.js sets visibility first; a hidden corpse skips the KO pose and catches up when shown
 if(p.alive===false){if(m.g.visible)knockedOut(m,p.dead||0);return}
 if(m.koSet!==-1){m.koSet=-1;setNeck(m,0);m.head.position.y=HEAD;m.head.rotation.z=0;m.rig.rotation.set(0,0,0);m.key.visible=true}
 const speed=Math.hypot(p.vx||0,p.vz||0),ground=p.onGround!==false,c=p.crouch||0
 m.phase+=dt*speed*2.2
 const a=ground?Math.min(1,speed/5.2)*.6:0
 m.legs.forEach((l,i)=>l.rotation.x=ground?Math.sin(m.phase+i*Math.PI)*a:-.5+i*.6)
 m.rig.position.y=Math.abs(Math.sin(m.phase))*.06*a
 m.rig.scale.set(1+.08*c,1-.3*c,1+.08*c)
 m.rig.rotation.x=p.sliding>0?-.35:0
 m.upper.rotation.x=-(p.pitch||0)*.3+c*.15
 m.head.rotation.x=-(p.pitch||0)*.4
 m.key.rotation.z+=dt*5
 if((p.kick||0)>m.kick+1e-4)m.shot=1
 m.kick=p.kick||0;m.shot=Math.max(0,m.shot-dt*6)
 const id=heldId(p);setGun(m,id)
 const punch=id==='glove'?Math.sin(m.shot*Math.PI):0
 m.fists[0].position.set(-.65+punch*.25,HEAD-.37+punch*.35,m.gun?.75:.55+punch*.55)
 m.fists[1].position.z=.55+Math.sin(t*3)*.03
 m.flash.visible=m.shot>.6&&!!m.gun&&!NADES.includes(id)
 if(m.flash.visible){
  const z=-(makeGun(m.T,id,m.color).muzzle)*m.gun.scale.x
  m.flash.position.set(m.hold.position.x,m.hold.position.y,m.hold.position.z+z+.1)
  m.flash.scale.setScalar(.25+.15*Math.random());m.flash.rotation.z=Math.random()*3
 }
 m.shade.visible=ground
}
function knockedOut(m,s){
 const pop=koPop(s)
 m.head.position.y=HEAD+pop
 m.head.rotation.z=Math.sin(13*s)*.45*Math.exp(-1.6*s)
 if(Math.abs(pop-m.pop)>1e-3)setNeck(m,pop)// settled pops stop rebuilding the coils
 m.koSet=s
 const f=clamp((s-.6)/.5),e=1-(1-f)**3
 m.rig.rotation.z=e*1.45+Math.sin(f*Math.PI)*.12
 m.rig.scale.set(1,1,1)
 m.legs.forEach(l=>l.rotation.x=0)
 m.flash.visible=false;m.shade.visible=s<.8
}

// First-person: a glove per hand and the held toy, all tinted by `color`.
export function makeViewModel(T,color){
 const group=(...a)=>grp(T,...a),group_=new T.Group(),sway=group(group_),hands=[]
 const glove1=(x)=>{
  const G=baker(T,{line:.02}),C=baker(T,{line:.02}),h=group(sway,x*.3,-.36,-.58)
  G.add(0xffffff,0,.07,0,.72,.67,.65,'ball');G.add(0xffffff,-.24*Math.sign(x||1),-.01,.17,.32,.39,.33,'ball',[0,0,.5*Math.sign(x||1)])
  C.add(NAVY,0,-.27,0,.48,.23,.5,'tube');C.add(CREAM,0,-.22,0,.49,.13,.51,'tube')
  const tint=G.mesh(toon(T,color));h.add(tint,C.mesh());h.scale.setScalar(.3)
  hands.push(h);return tint.children[0]
 }
 const glove=glove1(-1);glove1(1)
 const [left,right]=hands
 const muzzle=new T.Mesh(geo(T,'star'),new T.MeshBasicMaterial({color:0xffea77}))
 muzzle.visible=false;sway.add(muzzle)
 let id=null,gun=null,info=null,raise=1,kick=0,shot=0,phase=0,reloadT=0,lastYaw=null,lastPitch=0,lag=0,lagY=0
 function setWeapon(w){
  if(w==='nade'||w==='nades')w='firecracker'
  if(w!=='glove'&&!builders[w])w='popper'
  if(w===id)return
  id=w;raise=w==='glove'?.3:1 // the punch swings straight in; guns drop in from below
  if(gun)sway.remove(gun)
  gun=null;info=null
  if(w==='glove')return
  info=makeGun(T,w,color);gun=info.group.clone(true)
  // clone keeps moving parts as children; find them again by order
  const names=Object.keys(info.parts)
  info={...info,parts:Object.fromEntries(names.map((n,i)=>[n,gun.children[gun.children.length-names.length+i]]))}
  sway.add(gun)
 }
 function update(p,dt=0,aimT=0){
  if(p.weapons||p.slot)setWeapon(heldId(p))
  raise=Math.max(0,raise-dt*4.5)
  if((p.kick||0)>kick+1e-4)shot=1
  kick=p.kick||0;shot=Math.max(0,shot-dt*(id==='glove'?3.2:7))
  const speed=Math.hypot(p.vx||0,p.vz||0),ground=p.onGround!==false
  phase+=dt*speed*1.9
  const bob=ground?Math.min(1,speed/6)*(1-aimT*.85):0,land=typeof p.landKick==='number'?p.landKick:0
  if(lastYaw===null)lastYaw=p.yaw||0
  let dy=(p.yaw||0)-lastYaw;lastYaw=p.yaw||0
  if(Math.abs(dy)>1)dy=0
  lag+=(clamp(-dy*4,-.06,.06)-lag)*Math.min(1,dt*10);lagY+=(clamp(((p.pitch||0)-lastPitch)*4,-.05,.05)-lagY)*Math.min(1,dt*10);lastPitch=p.pitch||0
  sway.position.set(Math.sin(phase)*.012*bob+lag*(1-aimT*.8),-Math.abs(Math.cos(phase))*.014*bob-land*.04-raise*.28+lagY*(1-aimT*.8),0)
  sway.rotation.set(-raise*.6,0,Math.sin(phase)*.02*bob)
  reloadT=p.reload>.15?Math.min(1,reloadT+dt*5):Math.max(0,reloadT-dt*5)
  const dip=reloadT*reloadT*(3-2*reloadT)
  muzzle.visible=false
  if(id==='glove'){
   // alternating guard; the right hand throws the uppercut
   const u=Math.sin(shot*Math.PI)
   right.position.set(.28-.16*u,-.32+.3*u,-.55-.25*u);right.rotation.set(-.4*u,0,.2*u)
   left.position.set(-.3,-.36+Math.sin(phase*.5)*.01,-.6);left.rotation.set(0,0,0)
   left.visible=right.visible=true
   return
  }
  const ads=info.nade?0:aimT
  const hip=[.24,-.24,-.46],aim=[0,info.ads,-.36]
  const [x,y,z]=hip.map((v,i)=>v+(aim[i]-v)*ads)
  const recoil=shot*(id==='clapper'||id==='longspring'?1.6:1)
  gun.position.set(x,y-dip*.12,z+recoil*.05*(1-ads*.5))
  gun.rotation.set(recoil*.1-dip*.9,dip*.3,dip*.4)
  gun.visible=!(info.scope&&aimT>.85)
  right.position.set(x,y-.13-dip*.12,z+.06+recoil*.05);right.rotation.set(0,0,0)
  right.visible=gun.visible&&!info.nade
  left.visible=ads<.5&&!info.scope||!!info.nade
  left.position.set(-.34,-.38,-.6);left.rotation.set(0,0,0)
  if(info.nade){
   // hold in the right glove; throw pushes the arm forward
   const th=Math.sin(shot*Math.PI),wind=p.input?.throw?1:0
   gun.position.set(.22-th*.1,-.2+th*.12-wind*.05,-.42-th*.3+wind*.12)
   right.position.set(gun.position.x,gun.position.y-.1,gun.position.z+.05)
   right.visible=true
  }
  const parts=info.parts
  if(parts.slider){
   const el=p.cycle>0?CYCLE-p.cycle:CYCLE
   parts.slider.position.z=.093*clamp(Math.min(el/OPEN,(CYCLE-el)/.19))
  }
  if(parts.fan)parts.fan.rotation.x+=dt*(shot>0||p.input?.fire?40:1.5)
  // pump-action: the fore-end racks back toward the grip after each shot, then returns
  if(parts.pump)parts.pump.position.z=(parts.pump.userData.z??=parts.pump.position.z)+.08*Math.sin(clamp((1-shot)*1.4-.2)*Math.PI)*(shot>0?1:0)
  if(!info.nade&&shot>.55){
   muzzle.visible=true
   muzzle.position.set(gun.position.x,gun.position.y,gun.position.z+info.muzzle-.06)
   muzzle.scale.setScalar(.09+.07*Math.random());muzzle.rotation.z=Math.random()*3
  }
 }
 return {group:group_,glove,left,right,setWeapon,update,get weapon(){return id}}
}
