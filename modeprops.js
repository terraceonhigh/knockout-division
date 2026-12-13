// Objective-mode props and the Paper Plane: pillow forts with flags, the band's hill ring, teddy bears on their
// stands, and the folded paper plane that circles overhead. Visual only: nothing here is solid or in level.boxes.
// createObjectiveProps(T, obj, teamColors) -> {group, update(obj, players, t, colors)}; makePlane(T) -> {group, setColor(c)}.
import {baker,canvas,gradient,INK,CREAM,GOLD,WOOD,NAVY} from './mesh.js'

const PAPER=0xfff8e6,NEUTRAL=0xfff6dc
const lighten=(c,k)=>{const r=c>>16,g=c>>8&255,b=c&255,f=v=>Math.round(v+(255-v)*k);return f(r)<<16|f(g)<<8|f(b)}

// A floor ring showing a zone's edge, plus a faint disc: recoloured per frame (owner, contested blink).
function zoneRing(T,r){
 const g=new T.Group()
 const ring=new T.Mesh(new T.RingGeometry(r-.22,r,64),new T.MeshBasicMaterial({color:NEUTRAL,transparent:true,opacity:.85,depthWrite:false}))
 const edge=new T.Mesh(new T.RingGeometry(r,r+.07,64),new T.MeshBasicMaterial({color:INK,transparent:true,opacity:.7,depthWrite:false}))
 const disc=new T.Mesh(new T.CircleGeometry(r-.22,48),new T.MeshBasicMaterial({color:NEUTRAL,transparent:true,opacity:.12,depthWrite:false}))
 for(const m of [ring,edge,disc]){m.rotation.x=-Math.PI/2;m.renderOrder=2;g.add(m)}
 ring.position.y=.04;edge.position.y=.035;disc.position.y=.03
 return {group:g,set(color,blink){ring.material.color.setHex(color);disc.material.color.setHex(color);disc.material.opacity=blink?.22:.12}}
}

// The flag's cloth: a letter on paper, tinted by the material colour (so it reads in any team colour).
function letterTexture(T,s){
 const c=canvas(128,96)
 if(!c)return null
 const x=c.getContext('2d')
 x.fillStyle='#fff';x.fillRect(0,0,128,96)
 x.font='900 72px Impact,Arial Black,sans-serif';x.textAlign='center';x.textBaseline='middle'
 x.lineWidth=8;x.strokeStyle='#10131c';x.strokeText(s,64,52);x.fillStyle='#fff';x.fillText(s,64,52)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}

// Pillow fort: a horseshoe of fat pillows, two chair-leg posts holding a draped plaid blanket roof, and a flag on a
// stick. Opening faces +z (rotate the group to face mid).
function makeFort(T,name){
 const g=new T.Group(),B=baker(T),cols=[0xff9fb8,0x8fd3ff,0xffe08a,0xb9f0a8,0xd7b8ff,0xffc89a]
 for(let i=0;i<9;i++){
  const a=-Math.PI*.95+i*Math.PI*1.9/8,r=2.35,x=Math.sin(a)*r,z=-Math.cos(a)*r
  B.add(cols[i%cols.length],x,.32,z,1.1,.62,.7,'ball',[0,-a,0])
  if(i%2===0)B.add(cols[(i+3)%cols.length],x*.98,.82,z*.98,.95,.5,.6,'ball',[0,-a,.12])
 }
 // Two posts and a sagging blanket over the back half.
 for(const k of [-1,1]){B.add(WOOD,k*1.6,.95,-1.2,.16,1.9,.16,'tube');B.add(WOOD,k*1.6,.95,1.2,.16,1.9,.16,'tube')}
 const plaid=[0x3d6fd1,0xe9e2c8,0xd94a3a,0xe9e2c8]
 for(let i=0;i<4;i++)B.add(plaid[i],-1.5+i*1,1.9-Math.abs(i-1.5)*.05,-.1,1,.1,3.1,'box',[0,0,(i-1.5)*.08])
 B.add(GOLD,0,1.98,-.1,.25,.12,3.1,'box',null,{line:.01})
 // The flagpole, a crayon stuck in a spool.
 B.add(NAVY,0,.12,0,.6,.24,.6,'tube')
 B.add(CREAM,0,2.1,0,.09,4,.09,'tube')
 B.add(GOLD,0,4.18,0,.22,.22,.22,'ball')
 g.add(B.mesh())
 const map=letterTexture(T,name)
 const flag=new T.Mesh(new T.PlaneGeometry(1.3,.95),new T.MeshToonMaterial({color:NEUTRAL,map,side:T.DoubleSide,gradientMap:gradient(T)}))
 flag.position.set(.7,3.6,0);g.add(flag)
 const ink=new T.Mesh(new T.PlaneGeometry(1.42,1.07),new T.MeshBasicMaterial({color:INK,side:T.DoubleSide}))
 ink.position.set(.7,3.6,-.012);g.add(ink)
 return {group:g,flag,ink}
}

// Teddy bear (about 0.75 m): light fur in the team colour, a ribbon bow in the full colour, cream muzzle and paws.
function makeTeddy(T,color){
 const B=baker(T,{line:.02}),fur=lighten(color,.45),dark=lighten(color,.1)
 B.add(fur,0,.3,0,.46,.5,.4,'ball')
 B.add(CREAM,0,.3,.16,.28,.32,.12,'ball')
 B.add(fur,0,.68,0,.42,.38,.38,'ball')
 for(const k of [-1,1]){
  B.add(fur,k*.15,.84,0,.15,.15,.08,'ball');B.add(CREAM,k*.15,.84,.03,.08,.08,.04,'ball',null,{line:0})
  B.add(fur,k*.24,.4,.04,.13,.26,.13,'ball',[0,0,k*.5])
  B.add(fur,k*.13,.08,.1,.16,.14,.22,'ball');B.add(CREAM,k*.13,.08,.2,.11,.1,.04,'ball',null,{line:0})
  B.add(INK,k*.08,.72,.18,.05,.05,.03,'ball',null,{line:0})
  B.add(dark,k*.09,.5,.19,.12,.09,.05,'ball')
 }
 B.add(CREAM,0,.64,.17,.16,.12,.1,'ball')
 B.add(INK,0,.67,.22,.06,.04,.03,'ball',null,{line:0})
 B.add(dark,0,.5,.2,.07,.07,.06,'ball')
 const g=B.mesh();g.scale.setScalar(1.25)
 const w=new T.Group();w.add(g);return w
}
// The teddy's home stand: a fat cushion in the team colour with a gold trim.
function makeStand(T,color){
 const B=baker(T)
 B.add(color,0,.1,0,1.5,.2,1.5,'tube')
 B.add(GOLD,0,.21,0,1.3,.04,1.3,'tube',null,{line:.01})
 return B.mesh()
}

export function createObjectiveProps(T,obj,colors){
 const group=new T.Group();group.name='objective'
 if(!obj)return {group,update(){}}
 const parts={}
 if(obj.forts){
  parts.forts=obj.forts.map(f=>{
   const F=makeFort(T,f.name),Z=zoneRing(T,f.r)
   F.group.position.set(f.x,f.y,f.z);Z.group.position.set(f.x,f.y,f.z)
   group.add(F.group,Z.group);return {F,Z}
  })
 }
 if(obj.hill){parts.hill=zoneRing(T,obj.hill.r);group.add(parts.hill.group)}
 if(obj.teddies){
  parts.teddies=obj.teddies.map(T0=>{
   const bear=makeTeddy(T,colors[T0.team]),stand=makeStand(T,colors[T0.team])
   stand.position.set(T0.home.x,T0.home.y,T0.home.z);group.add(bear,stand)
   return {bear,stand}
  })
 }
 return {group,update(o,players,t){
  const col=k=>k==null?NEUTRAL:colors[k]
  if(parts.forts)o.forts.forEach((f,i)=>{
   const {F,Z}=parts.forts[i],cap=f.owner==null&&Math.abs(f.p)>.02?(f.p>0?1:0):null
   F.flag.material.color.setHex(col(f.owner))
   // The flag rises with its owner's hold; a fort being taken shows the taker's colour on the ring, blinking.
   F.flag.position.y=1.4+2.2*(f.owner!=null?1:Math.abs(f.p))
   F.flag.rotation.y=Math.sin(t*2.2+i)*.25
   F.ink.position.y=F.flag.position.y;F.ink.rotation.y=F.flag.rotation.y
   const blink=f.contested?Math.sin(t*12)>0:cap!=null&&Math.sin(t*8)>0
   Z.set(f.contested?(blink?0xffd23f:NEUTRAL):cap!=null&&blink?colors[cap]:col(f.owner),blink)
  })
  if(parts.hill){
   const H=o.hill,blink=H.contested&&Math.sin(t*12)>0
   parts.hill.group.position.set(H.x,H.y,H.z)
   parts.hill.set(H.contested?(blink?0xffd23f:NEUTRAL):col(H.owner),blink)
  }
  if(parts.teddies)o.teddies.forEach((T0,i)=>{
   const {bear}=parts.teddies[i],c=T0.carrier!=null?players.find(p=>p.id===T0.carrier):null
   if(c){
    // Riding piggyback, facing backwards over the carrier's shoulder.
    const s=Math.sin(c.yaw),k=Math.cos(c.yaw)
    bear.position.set(c.x-s*.5,c.y+1.05,c.z+k*.5);bear.rotation.set(0,-c.yaw,0)
   }else{
    bear.position.set(T0.x,T0.y+(T0.state==='home'?.22:0),T0.z)
    bear.rotation.set(T0.state==='dropped'?-.5:0,T0.state==='home'?t*.6:bear.rotation.y,0)
   }
  })
 }}
}

// Folded paper plane (dart fold), nose toward -z, about 3.4 m from nose to tail at scale 1. Paper on both sides,
// inked edges, and a coloured stripe across each wing's tail (the owner's team colour).
export function makePlane(T){
 const v=[],c=[],paper=new T.Color(PAPER),shade=new T.Color(0xe6dcc4),stripe=new T.Color(0xf23222)
 const tri=(a,b,d,col)=>{v.push(...a,...b,...d);for(let i=0;i<3;i++)c.push(col.r,col.g,col.b)}
 const L=1.7,W=.95,dh=.12,K=.26
 const nose=[0,0,-L],tail=[0,0,L*.55]
 for(const k of [-1,1]){
  const tip=[k*W,dh,L*.55]
  tri(nose,tip,tail,paper)
  // Stripe band near the trailing edge, a hair above and below the wing (seen from the ground too), no z-fighting.
  for(const o of [.01,-.01]){
   const f=.72,z=-L+(L*1.55)*f,a=[0,o,z],b=[k*W*f,dh*f+o,z],e=[k*W,dh+o,L*.55],d=[0,o,L*.55]
   tri(a,b,e,stripe);tri(a,e,d,stripe)
  }
  // The keel: the folded body hanging under the centre line.
  tri(nose,tail,[k*.02,-K,L*.55],shade)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 g.computeVertexNormals()
 const mat=new T.MeshToonMaterial({vertexColors:true,side:T.DoubleSide,gradientMap:gradient(T)})
 const mesh=new T.Mesh(g,mat)
 const edges=new T.LineSegments(new T.EdgesGeometry(g,1),new T.LineBasicMaterial({color:INK}))
 const group=new T.Group();group.add(mesh,edges);group.name='paperPlane'
 const ci=v.length/9,col=g.attributes.color
 return {group,setColor(hex){
  stripe.setHex(hex)
  // Per side: wing, four stripe triangles, keel.
  for(let t=0;t<ci;t++)if(t%6>0&&t%6<5)for(let i=0;i<3;i++)col.setXYZ(t*3+i,stripe.r,stripe.g,stripe.b)
  col.needsUpdate=true
 }}
}
// Where the plane is at `u` (0..1 of its lap) over a circle: position, heading and bank.
export function planePose(cx,cz,y,r,u,t){
 const a=u*Math.PI*2,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r
 // Flying anticlockwise seen from above (+a): velocity along (-sin a, cos a); yaw = heading as the game measures it.
 const vx=-Math.sin(a),vz=Math.cos(a)
 return {x,y:y+Math.sin(t*1.7)*.45,z,yaw:Math.atan2(vx,-vz),bank:.42+Math.sin(t*.9)*.06,pitch:Math.sin(t*1.7+1.2)*.05}
}
