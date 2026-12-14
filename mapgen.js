// Rule-based arenas: the menu's Random map. generate(seed) -> an area graph for level.js compile(), plus `tour` (the
// marching band's loop, used by the parade and Band Hill) and `tourStart` (Band Hill's starting metre).
//
// 1. Graph by rules, on a lattice. One half is laid out and mirrored across z=0 (team 0 spawns at +z, team 1 at -z),
//    so both teams get the same map. Per half: a site room at each outer corner (west A, east B), a side room behind
//    each site (TDM spawns), a spawn room between the side rooms, a cross corridor between the sites (the defenders'
//    rotation), a mid lane from
//    the cross corridor to mid, a dog-legged exit from the cross corridor to the spawn, and an L-shaped outer lane
//    from each site room toward the mirror line: a long arm under the site, then a short foot turning in to the
//    junction. Shared, on the mirror line: mid, and a junction room each side (the "spoke") that joins both halves'
//    lane feet on its side wall and opens into mid. The L keeps the junction and mid out of sight of the sites, so
//    attackers gather unseen and the fight is at the lane, the site's choke (as on the hand-made maps, where the
//    attackers own the approach). The two feet of a side meet the junction on its side wall, out of line, so no
//    sightline runs from one half's site to the other's. Every room borders its neighbours on a shared wall, so each
//    edge is a doorway on that wall. Sizes and widths are drawn from a seeded rng.
// 2. Spawns are tagged nodes: spawn0/spawn1, tdm:0|1 side rooms; every room centre is a DM spawn (level.js).
//    DE sites are the site rooms on the defenders' (team 1, -z) half; their mirrors are ordinary rooms.
// 3. The tour is a closed walk on the graph: four petals out of mid (north-west, north-east, south-east,
//    south-west), each out one junction, round a quarter of the ring (lane, site room, cross corridor) and back in by
//    the next spoke, every spoke used once outward and once inward. It keeps to the right of each doorway's centre
//    line, so out and back never share a lane, and it crosses mid four times. Spawn and side rooms are never on it.
// 4. Dressing: wall materials and floor colours per room, themed cover props from the existing decor sets, placed by rejection sampling clear of doorways,
//    door-to-door lines, the tour, plant spots and room centres, on one half and mirrored.
// 5. Validation (compile + checks, see validate()); a failed draw retries with the next rng stream, deterministically.
import {compile} from './level.js'
import {path} from './toys.js'
import {routeClear,HILL_R,MARCH} from './modes.js'
import {WALK} from './physics.js'

// timing reference speed (level.test.js); tour offset from a door's centre; tour point depth; a lane foot's doorway
const V=6,LANE=1,PAD=1.2,DW=4.6,DECK=2.3
const rngOf=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}

const NAMES={
 toybox:{spawn:'Toy Chest',side:['Sticker Shelf','Puzzle Shelf'],site:['Block Fort','Train Depot'],cross:'Ruler Walk',exit:'Lid Hatch',
  midlane:'Crayon Lane',mid:'Play Mat',deck:['Rampart','Gallery'],lane:['Marble Run','Ribbon Road'],spoke:['Button Tin','Bead Box'],foot:['Marble Bend','Ribbon Bend']},
 yard:{spawn:'Garden Shed',side:['Potting Bench','Tool Rack'],site:['Sandpit','Paddling Pool'],cross:'Flagstone Path',exit:'Side Gate',
  midlane:'Lawn Strip',mid:'Lawn',deck:['Tree Deck','Loft'],lane:['Hedge Walk','Fence Run'],spoke:['Bird Table','Barrow Bay'],foot:['Hedge Corner','Fence Corner']}
}
// Cover props per theme: [kind, w, d, h] (sizes as the hand-made maps use them).
const COVER={
 toybox:[['block',1.4,1.4,1.4],['book',1.6,1.2,1],['cup',1.6,1.6,1.3],['car',2.4,1.3,1],['paintcan',1.2,1.2,1.2],['boxstack',1.8,1.8,1.8],['partcrate',1.6,1.6,1.1]],
 yard:[['pot',.9,.9,1],['barrel',1.2,1.2,1.4],['plank',3,.5,1.2],['bucket',.8,.8,.9],['egg',1,1,1.2],['table',3.2,1.8,.8]]
}
const TALL={toybox:['crayon',.9,.9,4.5],yard:['barrel',1.2,1.2,1.4]}
// Area dressing (docs/RENO.md): wall materials and floor colours only. Partial paint is left out: on runs of arbitrary
// length its bands can meet a neighbouring block's outline (z-fighting).
const DECO={
 toybox:{site:[{floor:0xf6b9a8,wall:'letters'},{floor:0xb9c3cf,wall:'domino'}],lane:{wall:'domino'},foot:{wall:'domino'},mid:{wall:'letters'},spawn:[{floor:0xc9d8f0},{floor:0xf3cfc9}]},
 yard:{site:[{floor:0xf1d08a},{floor:0x9fd6e8}],lane:{},mid:{},spawn:[{},{}]}
}

// Draws one layout. With no rng it returns the fixed known-good one (the generator's last resort). Sizes are drawn from
// continuous ranges (rounded to .5 m); the validator's timing bands reject what does not play.
function draw(rng){
 const r=(a,b,d)=>rng?a+Math.round(rng()*(b-a)):d,pick=(a,d=a.at(-1))=>rng?a[Math.floor(rng()*a.length)]:d
 const side=()=>({Lx:r(18,26,22),sw:r(16,21,16),lw:DW+1,fw:r(5.5,8,7)})
 const g=r(2,4,3)
 return {theme:pick(['toybox','yard']),W:side(),E:side(),Zs0:12,sd:r(12,17,16),cj:pick([0,1,2],1),ml:r(5,9,8),mw:r(9,14,12),
  g,sh:g+r(6,8,7),exSide:pick([1,-1],-1),wall:pick([3.6,4,4.4],4),deck:{W:pick([0,1],0),E:pick([0,1],0)},sideDoor:{W:pick([1,1,0],1),E:pick([1,1,0],1)}}
}

// Areas and links for a layout. Areas carry `half` (1 = team 0's +z half, -1 = team 1's, 0 = shared across z=0).
function build(p){
 const N=NAMES[p.theme],D=DECO[p.theme],areas=[],links=[],byId=new Map()
 // Rooms that share a wall share its whole length where they can (mid and the junctions, side rooms with their site
 // and spawn): back-to-back wall runs of different lengths slice their pickets and blocks differently and z-fight.
 const {Zs0,sd,ml,mw,g,sh}=p,md=2*sh,Zs1=Zs0+sd,cw=6,cz=Zs0+1+cw/2+p.cj,ew=5,ex=p.exSide*(ml/2+ew/2+1),sz=10
 const sx0=-(p.W.Lx-p.W.sw/2),sx1=p.E.Lx-p.E.sw/2
 const HALF={1:'South',[-1]:'North'},SIDE={W:'West',E:'East'}
 // A box in half h: z given for the +z half and mirrored for h=-1.
 const area=(id,label,x0,za,x1,zb,h,o={})=>{const [z0,z1]=h<0?[-zb,-za]:[za,zb],a={id,label,x0,z0,x1,z1,y:0,thick:.35,half:h,...o};areas.push(a);byId.set(id,a);return a}
 // A doorway on the shared wall of a and b, centred at c along it, w wide (clamped .5 m in from both rooms' corners).
 const door=(a,b,c,w)=>{
  const A=byId.get(a),B=byId.get(b),E=1e-6
  if(Math.abs(A.x1-B.x0)<E||Math.abs(B.x1-A.x0)<E){
   const x=Math.abs(A.x1-B.x0)<E?A.x1:A.x0,lo=Math.max(A.z0,B.z0)+.5,hi=Math.min(A.z1,B.z1)-.5,h=Math.min(w,hi-lo)/2,m=Math.max(lo+h,Math.min(hi-h,c))
   links.push({a,b,kind:'open',x0:x,z0:m-h,x1:x,z1:m+h})
  }else{
   const z=Math.abs(A.z1-B.z0)<E?A.z1:A.z0,lo=Math.max(A.x0,B.x0)+.5,hi=Math.min(A.x1,B.x1)-.5,h=Math.min(w,hi-lo)/2,m=Math.max(lo+h,Math.min(hi-h,c))
   if(Math.abs(A.z1-B.z0)>E&&Math.abs(B.z1-A.z0)>E)throw Error(`no shared wall ${a}-${b}`)
   links.push({a,b,kind:'open',x0:m-h,z0:z,x1:m+h,z1:z})
  }
 }
 const sgn={W:-1,E:1}
 // Shared: mid and the junctions.
 area('mid',N.mid,-mw/2,-md/2,mw/2,md/2,0,{tag:'mid',deco:D.mid})
 for(const s of ['W','E']){
  const {Lx,lw,fw}=p[s],k=sgn[s],i=s==='W'?0:1,jx=Lx-lw/2-fw
  area('spoke'+s,`${SIDE[s]} ${N.spoke[i]}`,...(k<0?[-jx,-sh,-mw/2,sh]:[mw/2,-sh,jx,sh]),0)
  door('spoke'+s,'mid',0,6)
 }
 for(const h of [1,-1]){
  const t=h>0?0:1,q=h>0?'s':'n',zc=v=>h*v
  area('spawn'+q,`${HALF[h]} ${N.spawn}`,sx0,Zs1,sx1,Zs1+sz,h,{tag:'spawn'+t,deco:D.spawn[t]})
  area('cross'+q,`${HALF[h]} ${N.cross}`,-(p.W.Lx-p.W.sw/2),cz-cw/2,p.E.Lx-p.E.sw/2,cz+cw/2,h)
  area('midlane'+q,`${HALF[h]} ${N.midlane}`,-ml/2,md/2,ml/2,cz-cw/2,h)
  area('exit'+q,`${HALF[h]} ${N.exit}`,ex-ew/2,cz+cw/2,ex+ew/2,Zs1,h)
  door('midlane'+q,'mid',0,99);door('midlane'+q,'cross'+q,0,99);door('cross'+q,'exit'+q,ex,99);door('exit'+q,'spawn'+q,ex,99)
  for(const s of ['W','E']){
   const {Lx,sw,lw,fw}=p[s],k=sgn[s],i=s==='W'?0:1
   const [sx0,sx1]=k<0?[-Lx-sw/2,-Lx+sw/2]:[Lx-sw/2,Lx+sw/2] // the site's x span (and its side room's)
   const tag=h<0?{tag:s==='W'?'siteA':'siteB'}:{}
   area('site'+s+q,`${HALF[h]} ${N.site[i]}`,sx0,Zs0,sx1,Zs1,h,{...tag,deco:D.site[i]})
   area('lane'+s+q,`${HALF[h]} ${N.lane[i]}`,...(k<0?[-Lx-lw/2,g,-Lx+lw/2,Zs0]:[Lx-lw/2,g,Lx+lw/2,Zs0]),h,{deco:D.lane})
   area('foot'+s+q,`${HALF[h]} ${N.foot[i]}`,...(k<0?[-Lx+lw/2,g,-Lx+lw/2+fw,g+DW+1]:[Lx-lw/2-fw,g,Lx-lw/2,g+DW+1]),h,{deco:D.foot})
   // A deck over the north strip of the site's inner half (a perch over the plant), 0.6 m clear of the walls so no wall
   // is ever cut by its slab. A ramp climbs to it from the site floor; the outer edge is open (a drop back down).
   if(p.deck[s]&&p.theme==='toybox'){ // (the yard's fences z-fight round a deck; no decks there yet)
    const dw=3.5,dd=6,x1=k<0?sx1-2.6:sx0+2.6+dw,x0=x1-dw,mx=(x0+x1)/2,zz=(a,b)=>h<0?[-b,-a]:[a,b],id='deck'+s+q
    const z1=Zs1-.6,z0=z1-dd,ex0=k<0?x0:x1,[rz0,rz1]=zz(z0-4.5,z0),[wz0,wz1]=zz(z0+.5,z1-.5)
    area(id,`${HALF[h]} ${N.deck[i]}`,x0,z0,x1,z1,h,{y:DECK,...(p.theme==='yard'?{rail:true}:{wall:1.1}),deco:{floor:p.theme==='yard'?0xd9b779:0xd99a7a}})
    links.push({a:'site'+s+q,b:id,kind:'ramp',x0:mx-1.5,z0:rz0,x1:mx+1.5,z1:rz1})
    links.push({a:id,b:'site'+s+q,kind:'drop',x0:ex0,z0:wz0,x1:ex0,z1:wz1})
   }
   // The side room runs out to the site's outer wall and opens into its far corner (the defenders' walk in).
   area('side'+s+q,`${HALF[h]} ${N.side[i]}`,sx0,Zs1,sx1,Zs1+sz,h,{tdm:t})
   // The foot is one doorway deep (DW) at the lane's mirror end, and the lane is long: no line runs from the site down
   // the lane, through the foot and into the junction.
   door('lane'+s+q,'site'+s+q,k*Lx,99);door('lane'+s+q,'foot'+s+q,0,99);door('foot'+s+q,'spoke'+s,0,99)
   door('site'+s+q,'cross'+q,zc(cz),99)
   door('spawn'+q,'side'+s+q,zc(Zs1+sz/2),4);if(p.sideDoor[s])door('side'+s+q,'site'+s+q,k*(Lx+sw/2-2.5),3)
  }
 }
 return {areas,links,byId,cz}
}

// The tour as area sequences (petals out of mid), then a polyline keeping LANE m right of every doorway's centre.
const PETALS=[['mid','midlanes','crosss','siteWs','laneWs','footWs','spokeW'],['mid','spokeE','footEs','laneEs','siteEs','crosss','midlanes'],
 ['mid','midlanen','crossn','siteEn','laneEn','footEn','spokeE'],['mid','spokeW','footWn','laneWn','siteWn','crossn','midlanen']]
function tourOf({links,byId}){
 const seq=PETALS.flat(),pts=[]
 for(let i=0;i<seq.length;i++){
  const a=seq[i],b=seq[(i+1)%seq.length],l=links.find(l=>l.a===a&&l.b===b||l.a===b&&l.b===a),A=byId.get(a)
  if(!l)throw Error(`tour: no door ${a}-${b}`)
  const cx=(l.x0+l.x1)/2,czz=(l.z0+l.z1)/2,X=l.x0===l.x1
  // n: travel direction through the door (a -> b); r: its right-hand side.
  const n=X?[Math.sign(cx-(A.x0+A.x1)/2),0]:[0,Math.sign(czz-(A.z0+A.z1)/2)],r=[-n[1],n[0]]
  const at=d=>[cx+r[0]*LANE+n[0]*d,czz+r[1]*LANE+n[1]*d]
  pts.push(at(-PAD),at(PAD))
 }
 return pts.map(([x,z])=>[Math.round(x*100)/100,Math.round(z*100)/100])
}

// Distance from point (x,z) to the box b (0 inside).
const gap=(b,x,z)=>Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.z0-z,0,z-b.z1))
// Shortest distance between box b and segment a-c (sampled).
const boxSeg=(b,a,c)=>{let d=Infinity;for(let i=0;i<=20;i++){const t=i/20;d=Math.min(d,gap(b,a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t))}return d}

// ---- Set pieces (docs/RENO.md landmarks), stamped against a site room's outer wall ----
// S(kind, near, u, dv, du, h, opts): `near` = gap from the wall face to the piece's near side, `u` = offset along the
// wall from the room's middle, dv x du = its depth x length. opt:1 pieces are dropped when they don't fit, over:1 pieces
// may sit on the others (a mast in a hull). The plant spot keeps 3.8 m clear, so a stamp is about (site width / 2 - 4.2)
// deep at most; a stamp that doesn't fit is skipped, the next tried.
const S=(kind,near,u,dv,du,h,o={})=>({kind,near,u,dv,du,h,o})
const STAMPS=[
 {id:'castle',theme:'toybox',deco:{floor:0xf6b9a8,wall:'letters'},pieces:[
  S('keep',.12,0,3.6,6.4,8,{color:0xd8321f}),S('tower',.12,-4.6,2,2,4.5),S('tower',.12,4.6,2,2,4.5),
  S('block',2.4,-3.2,1.4,1.4,1.4,{label:'A',opt:1}),S('block',2.4,3.4,1.4,1.4,1.4,{label:'B',opt:1}),S('battlement',2.6,0,.8,3.6,1.3,{opt:1})]},
 {id:'carpark',theme:'toybox',deco:{floor:0xb9c3cf,wall:'domino',accent:0x8d96a0,stripes:0xffd23f},pieces:[
  S('carpark',.12,0,4.05,12,7),S('car',4.4,-4.2,1.3,2.4,1,{color:0x1f8be0,opt:1}),S('car',4.4,4.4,1.3,2.4,1,{color:0xffc61a,opt:1}),
  S('cone',4.3,0,.6,.6,.9,{opt:1})]},
 {id:'carpark-short',theme:'toybox',deco:{floor:0xb9c3cf,wall:'domino',accent:0x8d96a0,stripes:0xffd23f},pieces:[
  S('carpark',.12,0,4.05,8.5,7),S('car',4.4,-3,1.3,2.4,1,{color:0x1f8be0,opt:1}),S('cone',4.3,3,.6,.6,.9,{opt:1})]},
 {id:'tea',theme:'toybox',deco:{floor:0xf8d7e2,wall:'wallpaper',accent:0xff9ec8},pieces:[
  S('teapot',.12,0,3.3,5.6,3.3,{color:0xff9ec8}),S('teacup',.12,-4.4,1.4,1.4,1,{color:0xff9ec8,opt:1}),S('teacup',.12,4.4,1.4,1.4,1,{color:0xff9ec8,opt:1}),
  S('dresser',.12,-6,.9,3,2.6,{flip:true,opt:1}),S('teatable',4.2,0,3,5,1,{opt:1})]},
 {id:'rocket',theme:'toybox',deco:{floor:0xc9d6ea,wall:'panel',accent:0x2a3f6f},pieces:[
  S('rocket',.12,0,4,4,9),S('planet',.12,-4.4,2,2,2,{color:0x8a5cf6,opt:1}),S('console',.12,4.6,1.2,4,1.2,{opt:1}),S('console',.12,-6.6,1.2,2.6,1.2,{opt:1})]},
 {id:'fire',theme:'toybox',deco:{floor:0xcfc8bf,wall:'brick'},pieces:[
  S('hosetower',.12,-3.6,2,1.7,8),S('firetruck',.12,.2,2.4,3.7,2.4),S('firepole',.12,3.3,.3,.3,5.6,{opt:1}),S('hydrant',.4,5.4,.6,.6,.9,{opt:1}),S('hydrant',.4,-6,.6,.6,.9,{opt:1})]},
 {id:'dino',theme:'yard',deco:{floor:0xe9d29b},pieces:[
  S('trex-skull',.12,0,2.2,3.1,2.6),S('fossil',.12,-4.5,.9,2,.9,{variant:'slab',opt:1}),S('fossil',.12,4.2,.9,1.6,.8,{variant:'bones',opt:1}),
  S('egg',2.6,-2.6,1,1,1.2,{opt:1}),S('egg',3.4,-1.6,.9,.9,1,{opt:1}),S('spade',2,3.2,.6,.4,1.6,{opt:1})]},
 {id:'sandcastle',theme:'yard',deco:{floor:0xf1d08a},pieces:[
  S('castletower',.12,-4.4,3,3,6),S('castletower',.12,4.4,2.6,2.6,4),S('castlewall',.12,0,1.6,5,2),S('moat',2.2,0,1.6,9,.05,{opt:1}),
  S('bucket',3.4,-2,.8,.8,.9,{color:0x2f7fe0,opt:1}),S('spade',3.4,2,.4,.6,1.6,{opt:1})]},
 {id:'pirate',theme:'yard',deco:{floor:0x9fd6e8},pieces:[
  S('ship',.12,-1.8,4.4,8,1.8),S('ship',.12,4,4.4,3.6,2.9,{part:'stern'}),S('mast',1.7,-1.8,.8,.8,7,{over:1}),S('mast',1.7,4,.7,.7,5.6,{over:1}),
  S('chest',4.8,-6,1.6,2.4,1.2,{opt:1}),S('barrel',4.8,-4.2,1.2,1.2,1.4,{opt:1})]},
]

// Cover props in the +z half (and the +z part of shared rooms), mirrored onto the -z half.
function dress(p,{areas,links},tour,rng){
 const pick=a=>a[Math.floor(rng()*a.length)],props=[],T=p.theme,WALL=.3
 const portals=a=>links.filter(l=>l.a===a.id||l.b===a.id)
 const doorPt=l=>({x:(l.x0+l.x1)/2,z:(l.z0+l.z1)/2})
 const tourSegs=tour.map((q,i)=>[q,tour[(i+1)%tour.length]])
 const sites=areas.filter(a=>a.id.startsWith('site')).map(a=>({x:(a.x0+a.x1)/2,z:(a.z0+a.z1)/2}))
 const ok=(b,a,tall)=>{
  if(a.half===0&&b.z0<.8)return false
  for(const d of areas)if(d.y>0&&b.x0<d.x1+.5&&d.x0-.5<b.x1&&b.z0<d.z1+.5&&d.z0-.5<b.z1)return false // nothing under (or on) a deck
  const c={x:(a.x0+a.x1)/2,z:(a.z0+a.z1)/2}
  if(gap(b,c.x,c.z)<2.2)return false
  for(const s of sites)if(gap(b,s.x,s.z)<3.8)return false
  const ds=portals(a).map(doorPt)
  // Doorway mouths, and the straight lines between doorways (and to a site's centre).
  for(const l of portals(a)){const m={x0:Math.min(l.x0,l.x1)-1.2,x1:Math.max(l.x0,l.x1)+1.2,z0:Math.min(l.z0,l.z1)-1.2,z1:Math.max(l.z0,l.z1)+1.2};if(b.x0<m.x1&&m.x0<b.x1&&b.z0<m.z1&&m.z0<b.z1)return false}
  if(a.id.startsWith('site'))ds.push(c)
  for(const u of ds)for(const v of ds)if(u!==v&&boxSeg(b,[u.x,u.z],[v.x,v.z])<(tall?.9:.6))return false
  for(const [u,v] of tourSegs)if(boxSeg(b,u,v)<1.3)return false
  for(const o of props)if(Math.hypot(Math.max(b.x0-o.x-o.w/2,o.x-o.w/2-b.x1,0),Math.max(b.z0-o.z-o.d/2,o.z-o.d/2-b.z1,0))<1.4)return false
  return true
 }
 // Landmarks first: each of the two site rooms on the +z half takes the first stamp (in a random order, the other site's
 // kind excluded) whose required pieces all fit.
 const deco=new Map(),used=new Set()
 for(const a of areas.filter(a=>/^site[WE]s$/.test(a.id))){
  const n=a.id[4]==='W'?1:-1,face=n>0?a.x0+WALL:a.x1-WALL,zc=(a.z0+a.z1)/2
  const pool=STAMPS.filter(t=>t.theme===T&&!used.has(t.id.split('-')[0])).sort(()=>rng()-.5)
  // Shifts along the wall too: the diagonal door lines pass close to the middle of the outer wall.
  const tryStamp=(st,du)=>{
   const out=[],own=[]
   for(const q of st.pieces){
    const x=face+n*(q.near+q.dv/2),z=zc+q.u+du,b={x0:x-q.dv/2,x1:x+q.dv/2,z0:z-q.du/2,z1:z+q.du/2}
    const fit=b.x0>=a.x0+WALL-1e-6&&b.x1<=a.x1-WALL+1e-6&&b.z0>=a.z0+WALL-1e-6&&b.z1<=a.z1-WALL+1e-6&&!own.some(o=>!q.o.over&&Math.hypot(Math.max(b.x0-o.x1,o.x0-b.x1,0),Math.max(b.z0-o.z1,o.z0-b.z1,0))<.3)
    if(!fit||!q.o.over&&!ok(b,a,q.h>.45)){if(q.o.opt)continue;return null}
    own.push(b)
    const {opt,over,door,...o}=q.o
    out.push({kind:q.kind,x:Math.round(x*20)/20,z:Math.round(z*20)/20,w:q.dv,d:q.du,h:q.h,...o,...(door&&{door:n>0?'x+':'x-'})})
   }
   return out
  }
  // Every stamp that fits somewhere, then one at random (so the big landmarks aren't crowded out by the small ones).
  const fits=pool.map(st=>({st,out:[-7,-5,-3,-1,0,1,3,5,7].sort(()=>rng()-.5).map(du=>tryStamp(st,du)).find(Boolean)})).filter(f=>f.out)
  const pick1=fits[Math.floor(rng()*fits.length)]
  if(pick1){props.push(...pick1.out);deco.set(a.id,pick1.st.deco);used.add(pick1.st.id.split('-')[0])}
 }
 for(const a of areas){
  if(a.half<0||a.tag?.startsWith('spawn')||a.tdm!=null||a.y>0)continue
  const z0=a.half===0?0:a.z0,size=(a.x1-a.x0)*(a.z1-z0),want=Math.min(6,Math.floor(size/45)),site=a.id.startsWith('site')
  let placed=0
  for(let k=0;k<60&&placed<want;k++){
   const tall=site&&placed===0,[kind,w0,d0,h]=tall?TALL[T]:pick(COVER[T]),turn=rng()<.5,w=turn?d0:w0,d=turn?w0:d0
   // Against a wall (flush with its inner face) or out in the open, at least a body's width from the walls.
   const wall=rng()<.6,side=Math.floor(rng()*4)
   let x=a.x0+WALL+w/2+1.3+rng()*Math.max(0,a.x1-a.x0-2*WALL-w-2.6),z=z0+WALL+d/2+1.3+rng()*Math.max(0,a.z1-z0-2*WALL-d-2.6)
   // "Against a wall" leaves 12 cm: too narrow to squeeze into, wide enough that nothing lies on the wall's face.
   const F=WALL+.12
   if(wall){if(side===0)x=a.x0+F+w/2;else if(side===1)x=a.x1-F-w/2;else if(side===2)z=z0+F+d/2;else z=a.z1-F-d/2}
   if(a.half===0&&wall&&side===2)continue
   x=Math.round(x*20)/20;z=Math.round(z*20)/20
   const b={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}
   if(b.x0<a.x0+WALL-1e-6||b.x1>a.x1-WALL+1e-6||b.z0<z0+WALL*(a.half?1:0)-1e-6||b.z1>a.z1-WALL+1e-6)continue
   if(!ok(b,a,h>.45))continue
   props.push({kind,x,z,w,d,h,...(kind==='block'&&{label:'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(rng()*23)]})});placed++
  }
 }
 return {props:[...props,...props.map(o=>({...o,z:-o.z}))],deco}
}

// Seconds (to .05) after the band leaves metre s until robots from `pts` reach its ring: the robot from each point
// meets it once its path to the band minus the ring radius is run at WALK (modes.test.js 'objective parity').
export function arrive(L,P,s,pts){
 const at={},ahead=k=>{P.at(s+k*MARCH,at);return {x:at.x,y:0,z:at.z}}
 let sum=0
 for(const q of pts){
  let lo=0,hi=30
  if(L.pathLength(q,ahead(0))-HILL_R<=0){continue}
  while(hi-lo>.05){const m=(lo+hi)/2;if(L.pathLength(q,ahead(m))-HILL_R<=m*WALK)hi=m;else lo=m}
  sum+=hi
 }
 return sum/pts.length
}
// Band Hill's start: a metre where both teams' spawns meet the moving band together. The difference in arrival times
// is scanned every 4 m round the tour and each sign change is bisected; the closest to zero wins.
function startOf(L,tour){
 const P=path(tour),S=[0,1].map(t=>L.spawnPoints(t)),f=s=>arrive(L,P,s,S[0])-arrive(L,P,s,S[1]),xs=[]
 for(let s=0;s<P.total;s+=4)xs.push([s,f(s)])
 let best=[0,Infinity]
 for(let i=0;i<xs.length;i++){
  let [a,fa]=xs[i],[b,fb]=xs[(i+1)%xs.length]
  if(i===xs.length-1)b+=P.total
  if(Math.sign(fa)===Math.sign(fb))continue
  for(let k=0;k<7;k++){const m=(a+b)/2,fm=f(m);if(Math.sign(fm)===Math.sign(fa)){a=m;fa=fm}else{b=m;fb=fm}}
  const v=Math.abs(fa)<Math.abs(fb)?[a,fa]:[b,fb]
  if(Math.abs(v[1])<Math.abs(best[1]))best=v
 }
 return {s:Math.round(best[0]%P.total*100)/100,gap:Math.abs(best[1])}
}

// Every rule a generated map must meet; returns a reason string, or null when it passes.
export function validate(L,tour){
 const c=a=>({x:(a.x0+a.x1)/2,y:a.y,z:(a.z0+a.z1)/2}),sp=[0,1].map(t=>c(L.areas.find(a=>a.tag==='spawn'+t)))
 for(const s of sp)for(const a of L.areas)if(!Number.isFinite(L.pathLength(s,c(a))))return `unreachable ${a.id}`
 const sec=(a,b)=>L.pathLength(a,b)/V,[A,B]=L.sites
 for(const s of [A,B]){
  const att=sec(sp[0],s),def=sec(sp[1],s)
  if(att<12*.7||att>18*1.3)return `attackers to ${s.name} ${att.toFixed(1)} s`
  if(def<5*.7||def>9*1.3)return `defenders to ${s.name} ${def.toFixed(1)} s`
 }
 for(const [a,b] of [[A,B],[B,A]]){const t=sec(a,b);if(t<7||t>13)return `rotate ${a.name}->${b.name} ${t.toFixed(1)} s`}
 const S=[0,1].map(t=>L.spawnPoints(t))
 for(const p of S[0])for(const q of S[1])if(L.clear(p,q))return `spawn sight ${L.callout(p.x,p.y,p.z)} -> ${L.callout(q.x,q.y,q.z)}`
 // No site sees into the junctions or mid: attackers gather unseen and the fight is at the lane (mapgen.test.js checks it on a finer grid).
 const grid=(a,st,y)=>{const r=[];for(let x=a.x0+.5;x<a.x1;x+=st)for(let z=a.z0+.5;z<a.z1;z+=st)if(L.areaAt(x,a.y+.5,z)===a)r.push({x,y:a.y+y,z});return r}
 const far=L.areas.filter(a=>/^(spoke|mid$)/.test(a.id)).flatMap(a=>grid(a,2,1.2))
 for(const x of L.sites){const eye=grid(x.area,2,1.5);if(far.some(p=>eye.some(q=>L.clear(q,p))))return `site ${x.name} sees mid or a junction`}
 if(!routeClear(L,tour,.75))return 'tour not clear'
 const P=path(tour),o={},rooms=new Set()
 if(P.total/MARCH<170||P.total/MARCH>240)return `lap ${(P.total/MARCH).toFixed(0)} s`
 for(let s=0;s<P.total;s+=.5){
  P.at(s,o);const a=L.areaAt(o.x,.2,o.z)
  if(!a||a.y!==0||/spawn/.test(a.tag||'')||a.tdm!=null)return `tour off the ground floor or in a spawn room at ${o.x},${o.z}`
  rooms.add(a.id)
  for(const q of L.sites)if(Math.hypot(o.x-q.x,o.z-q.z)<=3.5)return 'tour over a plant spot'
  for(const q of [...S[0],...S[1]])if(Math.hypot(o.x-q.x,o.z-q.z)<=HILL_R+2)return 'tour by a spawn point'
 }
 const ground=L.areas.filter(a=>a.y===0).length
 if(rooms.size<10||rooms.size<ground*.55)return `tour visits ${rooms.size} of ${ground} rooms`
 return null
}

// generate(seed) -> graph (deterministic per seed). Up to `tries` draws; the last resort is the fixed known-good layout.
export function generate(seed,tries=80){
 const key=String(seed),h=hash(key)
 let g=null,why=[]
 for(let k=0;k<=tries&&!g;k++){
  const rng=k<tries?rngOf(h+k*0x9E3779B9):null,p=draw(rng),r=build(p),tour=tourOf(r),lap=path(tour).total/MARCH
  // The lap length is known before anything is compiled: a cheap first filter.
  if(lap<170||lap>240){why.push(`lap ${lap.toFixed(0)} s`);continue}
  // Rooms on the same floor never overlap (the size ranges can push a site into the exit room or mid): overlapping
  // floors and walls z-fight.
  const A=r.areas,E=.01,over=A.some((u,i)=>A.slice(i+1).some(v=>u.y===v.y&&u.x0<v.x1-E&&v.x0<u.x1-E&&u.z0<v.z1-E&&v.z0<u.z1-E))
  if(over){why.push('rooms overlap');continue}
  // A deck and its ramp keep off the plant spot (3 m round the site's centre).
  const crowd=r.links.some(l=>l.kind==='ramp'&&r.areas.some(a=>/^site/.test(a.id)&&gap({x0:Math.min(l.x0,l.x1),x1:Math.max(l.x0,l.x1),z0:Math.min(l.z0,l.z1),z1:Math.max(l.z0,l.z1)},(a.x0+a.x1)/2,(a.z0+a.z1)/2)<3))
  if(crowd){why.push('ramp by a plant spot');continue}
  const {props,deco}=dress(p,r,tour,rng||rngOf(h))
  for(const a of r.areas)if(/^site[WE][sn]$/.test(a.id)&&deco.has('site'+a.id[4]+'s'))a.deco=deco.get('site'+a.id[4]+'s')
  const graph={name:'Random '+key,theme:p.theme,wall:p.wall,areas:r.areas,links:r.links.map(({a,b,kind,x0,z0,x1,z1})=>({a,b,kind,x0,z0,x1,z1})),props,tour}
  const L=compile(graph),bad=validate(L,tour)
  if(bad){why.push(bad);continue}
  const st=startOf(L,tour)
  if(st.gap>.25){why.push(`band start ${st.gap.toFixed(2)} s apart`);continue}
  g={...graph,tourStart:st.s,attempts:k+1}
 }
 if(!g)throw Error(`mapgen ${key}: no valid layout (${why.join('; ')})`)
 return g
}
