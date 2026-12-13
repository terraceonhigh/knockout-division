// Backyard landmark prop builders (docs/RENO.md). Each entry: (ctx,b,prop) draws prop kind into its collision box b.
// Below b.y0+2.6 every part stays inside the box; only decoration above that (sails, flags, eaves, rib tips) overhangs.
const IVORY=0xfff8e8,IVORY2=0xeadbb4,BONE=0xf3e6c4,BONE2=0xdcc89c,SOCKET=0x3b2a1e,SAND=0xf1d08a,SAND2=0xdcb26a,WOOD=0xc98b52,WOOD2=0xa86d3d,
 RED=0xe8402f,GOLD=0xffc23a,STEEL=0x9aa9ba,WHITE=0xfffaf0,DARK=0x1d2130
const PI=Math.PI,{abs,sign,min,max,sin,cos,atan2,sqrt,round}=Math
// Nearest prop of a kind in the compiled level, to orient a piece toward its partner (rib -> spine, sail -> ship).
function near(ctx,b,kind,range=24){
 const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2;let best=null,bd=range*range
 for(const p of ctx.level?.props||[]){
  if(p?.kind!==kind||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue
  const d=(p.x-cx)**2+(p.z-cz)**2
  if(d<bd)bd=d,best=p
 }
 return best
}
const longX=b=>b.x1-b.x0>=b.z1-b.z0
// Unit axis direction along the long axis (or the given axis), pointing toward p if given, else +, flipped by flip.
function axisDir(b,X,p,flip){
 const c=X?(b.x0+b.x1)/2:(b.z0+b.z1)/2,t=p?(X?p.x:p.z)-c:0,s=(abs(t)>.01?sign(t):1)*(flip?-1:1)
 return X?[s,0]:[0,s]
}
// Local frame: u along dir (length L), v across (width W), y up from the box floor. put() maps local parts to world.
function frame(ctx,b,dir){
 const w=b.x1-b.x0,d=b.z1-b.z0
 dir=dir||(longX(b)?[1,0]:[0,1])
 const X=dir[0]!==0,fr=atan2(-dir[1],dir[0]),c=cos(fr),s=sin(fr),cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
 const F={L:X?w:d,W:X?d:w,H:b.y1-b.y0,
  put(col,u,y,v,su,sh,sv,shape='box',r=null,o){
   ctx.B.add(col,cx+u*c+v*s,b.y0+y,cz-u*s+v*c,su,sh,sv,shape,[r?.[0]||0,(r?.[1]||0)+fr,r?.[2]||0,'YXZ'],o)
   return F
  },
  // Horizontal tube along u (dy = vertical diameter, dv = across) or along v.
  rodU:(col,u,y,v,len,dy,dv,o)=>F.put(col,u,y,v,dy,len,dv,'tube',[0,0,PI/2],o),
  rodV:(col,u,y,v,len,du,dy,o)=>F.put(col,u,y,v,du,len,dy,'tube',[PI/2,0,0],o),
  // A cartoon bone lying along u (or v): shaft plus a pair of knobs at each end, all within len x th*2.
  bone(col,u,y,v,len,th,across=false){
   const k=th*.95,e=len/2-k/2
   if(across)F.rodV(col,u,y,v,len-k,th*.6,th*.6)
   else F.rodU(col,u,y,v,len-k,th*.6,th*.6)
   for(const a of [-1,1])for(const t of [-1,1])
    F.put(col,across?u+t*th*.45:u+a*e,y,across?v+a*e:v+t*th*.45,k,k,k,'ball',null,{line:.02})
   return F
  }}
 return F
}
const spots=(F,col,cx,cy,r,n,seed,ctx)=>{
 for(let i=0;i<n;i++){
  const a=ctx.hash(seed,i)*PI*2,e=(ctx.hash(seed,i,3)-.5)*1.6,s=.12+ctx.hash(seed,i,7)*.06
  F.put(col,cx+cos(a)*cos(e)*r[0]*.93,cy+sin(e)*r[1]*.93,sin(a)*cos(e)*r[2]*.93,r[0]*s*2,r[1]*s*2,r[2]*s*2,'ball',null,{line:0})
 }
}

export const decor={
 // One side of a rib: a fat bone with a knuckle at the foot, rising past head height, then arching in toward the
 // spine (the arch is above 2.6 m and may overhang the box up to 1.5 m, reaching about to the spine's edge).
 'trex-rib'(ctx,b,prop){
  const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,sp=near(ctx,b,'trex-spine')
  let dir=null,gap=1.3
  if(sp){const X=(sp.w||0)>=(sp.d||0),t=X?sp.z-cz:sp.x-cx;if(abs(t)>.01)dir=X?[0,sign(t)]:[sign(t),0];gap=abs(t)-(X?sp.d:sp.w)*.3}
  if(prop.lean)dir=prop.lean==='x-'?[-1,0]:prop.lean==='z+'?[0,1]:prop.lean==='z-'?[0,-1]:[1,0]
  const F=frame(ctx,b,dir||[1,0]),{L,W,H}=F,c=prop.color??IVORY,m=min(L,W),th=min(.5,m*.7)
  // a little dug-out mound of darker sand round the foot, then the knuckle
  F.put(SAND2,0,.06,0,L,.12,W,'tube',null,{line:.02})
  F.put(c,0,.12+th*.45,0,m*.95,th*.9,m*.95,'ball',null,{line:.035})
  const reach=min(1.6,max(.4,gap-m/2)),A=1.25,R=reach/(1-cos(A)),rise=R*sin(A),curve=H-rise-th*.3>=2.6
  const hs=curve?H-rise-th*.3:H-th*.4
  F.put(c,0,(.12+th*.5+hs)/2,0,th*.82,hs-.12-th*.5,th*.82,'taper',null,{line:.035})
  F.put(c,0,hs,0,th*.86,th*.86,th*.86,'ball',null,{line:0})
  if(!curve)return
  const n=6;let pu=0,py=hs
  for(let k=1;k<=n;k++){
   const a=A*k/n,u=R*(1-cos(a)),y=hs+R*sin(a),w=th*(.84-.38*k/n),du=u-pu,dy=y-py
   F.put(c,(u+pu)/2,(y+py)/2,0,w,Math.hypot(du,dy)+w*.3,w,'tube',[0,0,-atan2(du,dy)],{line:.035})
   if(k<n)F.put(c,u,y,0,w,w,w,'ball',null,{line:0})
   else F.put(c,u,y,0,w*1.1,w*1.1,w*1.1,'ball',null,{line:.03})
   pu=u;py=y
  }
 },
 // Backbone: a chunky column of vertebrae, each with a tall spine on top and stubby side processes out to the box
 // edges, shrinking toward the tail (away from the skull), which ends in a point.
 'trex-spine'(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,near(ctx,b,'trex-skull',30))),{L,W,H}=F,c=prop.color??IVORY
  const n=max(3,round(L/1.15)),s=L/n,yc=H*.34
  F.rodU(IVORY2,-s*.3,yc,0,L-s*.6,H*.3,W*.26)
  F.put(c,-L/2+s*.3,yc,0,H*.26,s*.6,W*.22,'cone',[0,0,PI/2],{line:.03})
  for(let i=0;i<n;i++){
   const u=-L/2+s*(i+.5),k=.45+.55*i/(n-1)
   F.rodU(c,u,yc,0,s*.62,H*.5*k+H*.12,W*.4*k+W*.1,{line:.035})
   F.put(c,u,yc,0,s*.2,H*.1,W*(.5+.5*k),'box',null,{line:.03})
   F.put(c,u,yc+H*.66*k/2+H*.1,0,s*.36*k+.06,H*.66*k,W*.16,'cone',null,{line:.03})
  }
 },
 // T-rex skull in side profile: domed cranium with a big eye socket, a long tapering snout with a window hole and a
 // nostril, a row of big teeth on the upper jaw, and the lower jaw dropped a little open. A sand mound under it.
 // Snout points away from the spine; with a spine nearby, a short neck of vertebrae rises from the back of the
 // cranium (above 2.6 m) to meet the spine's end.
 'trex-skull'(ctx,b,prop){
  const X=longX(b),sp=near(ctx,b,'trex-spine',30),F=frame(ctx,b,axisDir(b,X,sp,sp?true:prop.flip)),{L,W,H}=F,c=prop.color??IVORY
  const o={line:.04},t=min(L*.07,H*.13,W*.16)
  F.put(SAND2,0,H*.04,0,L,H*.08,W,'tube',null,{line:.02})
  // lower jaw, hinged at the back, front dropped a little: the mouth hangs open
  F.put(c,.0*L,H*.14,0,.88*L,H*.14,W*.64,'box',[0,0,-.05],o)
  F.put(IVORY2,-.33*L,H*.22,0,.26*L,H*.34,W*.8,'tube',null,o)
  // upper jaw slab, the long sloping top (tall at the back), cheeks, domed back of the head, rounded snout tip
  F.put(c,.03*L,H*.46,0,.86*L,H*.24,W*.7,'box',null,o)
  F.put(c,.1*L,H*.57,0,W*.7,H*.41,.76*L,'wedge',[0,-PI/2,0],o)
  F.put(c,-.27*L,H*.56,0,.4*L,H*.52,W*.96,'tube',null,o)
  F.put(c,-.3*L,H*.78,0,.36*L,H*.4,W*.94,'ball',null,o)
  F.put(c,.44*L,H*.47,0,.12*L,H*.26,W*.66,'ball',null,{line:.03})
  for(const sd of [-1,1]){
   F.put(SOCKET,-.24*L,H*.64,sd*.44*W,.17*L,H*.26,W*.08,'ball',null,{line:.025})
   F.put(GOLD,-.22*L,H*.66,sd*.47*W,.05*L,H*.08,W*.04,'ball',null,{line:0})
   F.put(IVORY2,-.18*L,H*.86,sd*.28*W,.12*L,H*.12,W*.18,'ball',null,{line:.025})
   F.put(SOCKET,.08*L,H*.5,sd*.33*W,.22*L,H*.13,W*.08,'ball',null,{line:.02})
   F.put(SOCKET,.4*L,H*.55,sd*.3*W,.06*L,H*.06,W*.06,'ball',null,{line:0})
   for(let i=0;i<6;i++){
    const u=-.08*L+i*.1*L,big=i===1||i===2?1.3:1
    F.put(WHITE,u,H*.34-t*big*.8,sd*(.3-.02*i)*W,t*big,t*1.6*big,t*big,'cone',[PI,0,0],{line:.02})
    if(i<5)F.put(WHITE,u+.05*L,H*.2+t*.6-i*.005*H,sd*(.27-.02*i)*W,t*.8,t*1.2,t*.8,'cone',null,{line:.02})
   }
  }
  if(!sp)return
  const spU=X?sp.x:sp.z,me=X?(b.x0+b.x1)/2:(b.z0+b.z1)/2,half=(X?sp.w:sp.d)/2,end=abs(spU-me)-half
  const top=(sp.y??0)-b.y0+(sp.h||.8)*.35
  if(top<H+.6||end>L/2+1.2)return
  const u0=-.34*L,u1=-max(end+.4,.2*L),k=4
  for(let i=0;i<=k;i++){
   const f=i/k,u=u0+(u1-u0)*f*f,y=H*.92+(top-H*.92)*f,s=min(.75,W*.36)*(1-.25*f)
   F.put(i%2?c:IVORY2,u,y,0,s,s*.8,s,'ball',null,{line:.035})
  }
 },
 // Fossil slab with a raised skeleton imprint and an ammonite, or (variant 'bones' / by hash) a pile of big bones.
 fossil(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,pile=prop.variant?prop.variant==='bones':ctx.hash(b.x0,b.z0,7)<.35
  if(pile){
   const th=min(H/2.6,W*.26)
   F.put(SAND2,0,H*.08,0,L,H*.16,W,'tube',null,{line:.02})
   F.bone(prop.color??BONE,0,H*.16+th/2,-W*.22,L*.94,th)
   F.bone(BONE2,-L*.05,H*.16+th/2,W*.24,L*.8,th)
   F.bone(prop.color??BONE,L*.12,H*.16+th*1.4,0,min(W*.95,L*.6),th,true)
   F.bone(BONE2,-L*.18,H-th/2,W*.04,L*.55,th)
   return
  }
  const c=prop.color??0xb79a72,ink=0x7a5c3e
  F.put(c,0,H*.35,0,L,H*.7,W)
  F.put(0xcdb489,0,H*.72,0,L*.92,H*.06,W*.9,'box',null,{line:.015})
  F.put(ink,-L*.05,H*.77,0,L*.6,H*.06,W*.06,'box',null,{line:0})
  for(let i=0;i<5;i++)F.put(ink,-L*.3+i*L*.11,H*.77,0,L*.04,H*.06,W*(.38-i*.04),'box',null,{line:0})
  F.put(ink,L*.3,H*.77,0,L*.14,H*.07,W*.2,'ball',null,{line:0})
  F.put(ink,L*.28,H*.76,W*.3,W*.36,W*.36,H*.08,'ring',[PI/2,0,0],{line:0})
  F.put(ink,L*.28,H*.77,W*.3,W*.08,H*.06,W*.08,'ball',null,{line:0})
  F.put(WOOD2,-L*.42,H*.85,-W*.4,.06,H*.3,.06,'tube',null,{line:.012})
  F.put(RED,-L*.42+min(.18,L*.07),H*.93,-W*.4,min(.3,L*.12),H*.12,.03,'box',null,{line:.012})
 },
 egg(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0xf2ecd2
  F.put(0xd9b15a,0,H*.06-.03,0,L,W,H*.6,'ring',[PI/2,0,0],{line:.02})// the nest's flat underside sunk into the ground
  F.put(c,0,H*.53,0,L*.82,H*.94,W*.82,'ball')
  spots(F,ctx.pick([0x8fb36a,0xc98b52,0x9a7ad0],b.x0,b.z0),0,H*.53,[L*.41,H*.47,W*.41],7,b.x0+b.z0,ctx)
 },
 // The shed grown into a garage: plank walls, gable roof (eaves only above 2.6 m), roll-up door, sign, windows,
 // oil stain on the ground in front. Door faces prop.door ('x+','x-','z+','z-'), else the nearest pedal car, else +long.
 garage(ctx,b,prop){
  const {B,D}=ctx,H=b.y1-b.y0,y0=b.y0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,X=longX(b)
  const wall=prop.color??0xf0c75a,wall2=0xdcae3f,trim=WHITE,roof=0xd8432f,roof2=0xb53627
  let door=prop.door
  if(!door){const car=near(ctx,b,'pedalcar',20)
   if(car){const dx=car.x-cx,dz=car.z-cz;door=abs(dx)/(b.x1-b.x0)>abs(dz)/(b.z1-b.z0)?(dx>0?'x+':'x-'):(dz>0?'z+':'z-')}
   else door=X?'x+':'z+'}
  const wallH=H*.62,ins=.08
  // world boxes
  const bx=(c,x0,x1,yy0,yy1,z0,z1,o)=>B.add(c,(x0+x1)/2,y0+(yy0+yy1)/2,(z0+z1)/2,x1-x0,yy1-yy0,z1-z0,'box',null,o)
  // Every face of the box is built in layers so no two share a plane (docs/RENO.md, standoff): corner posts, door and
  // window trims, letter tiles and the top band on the box face; boards (between the base and the band) on it too
  // but never touching those; the concrete base .03 in, so its outline stays a standoff behind the box face.
  const bh=min(.2,H*.05)
  bx(0xa9a49a,b.x0+.03,b.x1-.03,0,bh,b.z0+.03,b.z1-.03,{line:.02})
  bx(wall,b.x0+ins,b.x1-ins,0,wallH,b.z0+ins,b.z1-ins)
  // faces: axis, sign, plane coordinate, tangent range
  const faces=[['x',1],['x',-1],['z',1],['z',-1]].map(([a,s])=>({a,s,id:a+(s>0?'+':'-'),P:a==='x'?(s>0?b.x1:b.x0):(s>0?b.z1:b.z0),
   t0:a==='x'?b.z0:b.x0,t1:a==='x'?b.z1:b.x1}))
  const fb=(f,c,t,y,tw,h,depth,inset=0,o)=>{
   const n=f.P-f.s*(inset+depth/2)
   if(f.a==='x')B.add(c,n,y0+y,t,depth,h,tw,'box',null,o);else B.add(c,t,y0+y,n,tw,h,depth,'box',null,o)
  }
  const dw0=f=>min((f.t1-f.t0)*.55,5.2),dh=min(wallH*.82,2.2)
  for(const f of faces){
   const len=f.t1-f.t0,isDoor=f.id===door,dw=isDoor?dw0(f):0,mid=(f.t0+f.t1)/2
   const k=max(1,Math.floor(len/4)),ws=len/k,ww=t=>min(1.2,ws*.5),win=!isDoor&&wallH>2.2
   // vertical boards (every other one proud of the wall) from the base to the top band, clear of the door and windows
   const n=max(2,round(len/.7)),s=len/n,bt=wallH-.26-.06
   for(let i=1;i<n-1;i+=2){const t=f.t0+(i+.5)*s;if(abs(t-mid)<dw/2+.35)continue
    if(win&&Array.from({length:k},(_,j)=>f.t0+(j+.5)*ws).some(w=>abs(t-w)<ww()/2+.1+s*.4+.04))continue
    fb(f,wall2,t,(bh+bt)/2,s*.8,bt-bh,ins,0,{line:.015})}
   if(isDoor){
    fb(f,STEEL,mid,dh/2,dw,dh,.08,.03,{line:.015})
    for(let y=.3;y<dh-.1;y+=.3)fb(f,0x7d8b9c,mid,y,dw*.98,.07,.04,.01,{line:.01})
    fb(f,DARK,mid,.35,dw*.18,.1,.05,0,{line:.01})
    for(const sd of [-1,1])fb(f,trim,mid+sd*(dw/2+.12),dh/2,.24,dh,ins)
    fb(f,trim,mid,dh+.12,dw+.48,.24,ins)
    // hazard kerb under the door
    for(let i=0;i<8;i++)fb(f,i%2?DARK:0xffd23c,mid-dw/2+(i+.5)*dw/8,(bh+.01)/2,dw/8,bh+.01,ins+.04,0,{line:0})
    // sign above the door: letter tiles facing out, readable from outside
    const room=wallH-.24-(dh+.24),st=min(room*.7,.8,dw/7) // gap between door header and top trim band
    if(st>=.2){
     const word=[6,0,17,0,6,4],right=f.id==='z+'||f.id==='x-'?1:-1,yc=dh+.24+room/2
     fb(f,RED,mid,yc,st*word.length+st*.6,st*1.3,.14,.05)
     const face={'x+':0,'x-':1,'z+':4,'z-':5}[f.id]
     word.forEach((L,i)=>{const cells=[26,26,26,26,26,26];cells[face]=L
      fb(f,0xffffff,mid+right*(i-(word.length-1)/2)*st,yc,st*.9,st*.9,.08,0,{cells,line:.015})})
    }
    // oil stain on the floor in front (decal, no collision)
    const ox=f.a==='x'?f.P+f.s*1.4:mid+dw*.15,oz=f.a==='x'?mid+dw*.15:f.P+f.s*1.4,g=ctx.ground(ox,oz,y0+.5)
    D.add(0x2b2d36,ox,g+.014,oz,1.7,.004,1.1,'ball',null,{line:0})
    D.add(0x2b2d36,ox+(f.a==='x'?f.s*.9:.8),g+.015,oz+(f.a==='x'?.8:f.s*.9),.5,.004,.4,'ball',null,{line:0})
   }else if(wallH>2.2){
    // windows: frame, glass, cross bars
    for(let i=0;i<k;i++){
     const t=f.t0+(i+.5)*ws,wy=min(wallH-.7,1.9),ww=min(1.2,ws*.5)
     for(const sd of [-1,1]){fb(f,trim,t+sd*(ww/2+.05),wy,.1,.95,.1);fb(f,trim,t,wy+sd*.425,ww,.1,.1)}
     fb(f,0x8fd0ff,t,wy,ww,.75,.06,.04,{line:.01})
     fb(f,trim,t,wy,.07,.75,.06,.02,{line:0});fb(f,trim,t,wy,ww,.07,.06,.02,{line:0})
    }
   }
  }
  // corner posts and the top trim band, their tops and outlines a standoff under the gable
  for(const x of [b.x0+.15,b.x1-.15])for(const z of [b.z0+.15,b.z1-.15])B.add(trim,x,y0+(wallH-.06)/2,z,.3,wallH-.06,.3)
  for(const f of faces)fb(f,trim,(f.t0+f.t1)/2,wallH-.16,f.t1-f.t0-.6,.2,ins+.03)
  // gable roof: wall-coloured gable prism, red skin slabs (eaves overhang only when clear of 2.6 m), ridge cap
  const span=X?b.z1-b.z0:b.x1-b.x0,rl=X?b.x1-b.x0:b.z1-b.z0,tk=.14,rh=H-wallH-tk*1.2,al=atan2(rh,span/2)
  // eaves overhang the gables a little less than the sides, clear of a fence the garage backs onto
  const e=max(0,min(.45,(wallH-2.6-tk)/Math.tan(al))),ee=e*.8
  for(const sd of [-1,1]){
   const half=sd<0?(X?(b.z0+cz)/2:(b.x0+cx)/2):(X?(cz+b.z1)/2:(cx+b.x1)/2),ry=X?(sd<0?0:PI):(sd<0?PI/2:-PI/2)
   if(X)B.add(wall,cx,y0+wallH,half,rl-2*ins,rh*.97,span/2-ins,'wedge',[0,ry,0])
   else B.add(wall,half,y0+wallH,cz,rl-2*ins,rh*.97,span/2-ins,'wedge',[0,ry,0])
   // skin slab from the eave (outer, low) to the ridge, lifted by half its thickness along the slope normal
   const e2=e>0?e:-.1,ln=(span/2+e2)/cos(al)+tk*.5,m=sd*(span/2+e2)/2,my=wallH+(rh-e2*Math.tan(al))/2+cos(al)*tk/2,mn=sd*sin(al)*tk/2
   if(X)B.add(roof,cx,y0+my,cz+m+mn,rl+2*ee,tk,ln,'box',[sd*al,0,0])
   else B.add(roof,cx+m+mn,y0+my,cz,ln,tk,rl+2*ee,'box',[0,0,-sd*al])
  }
  if(X)B.add(roof2,cx,y0+H-.15,cz,.3,rl+2*ee+.04,.3,'tube',[0,0,PI/2]);else B.add(roof2,cx,y0+H-.15,cz,.3,rl+2*ee+.04,.3,'tube',[PI/2,0,0])
 },
 pedalcar(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,null,prop.flip)),{L,W,H}=F,c=prop.color??RED
  const wd=min(H*.5,L*.3),wt=W*.2
  for(const a of [-1,1])for(const sd of [-1,1]){
   F.rodV(0x22252e,a*.3*L,wd/2,sd*(W/2-wt/2-.006),wt-.012,wd,wd)// hub 1.2 cm proud of the tyre
   F.rodV(0xdfe6ee,a*.3*L,wd/2,sd*(W/2-wt*.45),wt*.9,wd*.45,wd*.45,{line:.012})
   F.put(c,a*.3*L,wd+.04,sd*(W/2-wt/2),wd*1.05,.08,wt*1.05,'box',null,{line:.015})
  }
  F.put(c,0,H*.38,0,L*.9,H*.36,W*.6)
  F.put(c,L*.33,H*.5,0,L*.3,H*.42,W*.58,'ball')
  F.put(0xffd23c,L*.45,H*.5,W*.18,L*.08,H*.12,W*.12,'ball',null,{line:.012})
  F.put(0xffd23c,L*.45,H*.5,-W*.18,L*.08,H*.12,W*.12,'ball',null,{line:.012})
  F.put(0x2b2f3a,-L*.12,H*.58,0,L*.38,H*.06,W*.5,'box',null,{line:.015})
  F.put(0x2b2f3a,-L*.32,H*.75,0,L*.08,H*.4,W*.52)
  F.put(STEEL,L*.08,H*.7,0,.05,H*.28,.05,'tube',null,{line:.01})
  F.put(0x2b2f3a,L*.06,H*.8,0,min(L*.18,H*.3),min(L*.18,H*.3),min(L*.18,H*.3),'ring',[-.6,PI/2,0])
  for(const sd of [-1,1])F.put(WHITE,0,H*.38,sd*W*.3,L*.16,H*.22,.02,'ball',null,{line:.01})
  F.put(c,-L*.45,H*.72,0,L*.06,H*.1,W*.7,'box',null,{line:.015})
 },
 // Toy petrol pump: plinth, body, light box header, display, nozzle and hose on its side. Front faces +v.
 pump(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,null,prop.flip)),{L,W,H}=F,c=prop.color??0x2fa860
  F.put(0xb9bcc4,0,H*.04,0,L,H*.08,W)
  F.put(c,-L*.05,H*.46,0,L*.72,H*.76,W*.76)
  F.put(WHITE,-L*.05,H*.3,0,L*.74,H*.06,W*.78,'box',null,{line:.015})
  F.put(WHITE,-L*.05,H*.91,0,L*.86,H*.18,W*.86)
  F.put(RED,-L*.05,H*.91,0,L*.88,H*.05,W*.88,'box',null,{line:.012})
  for(const sd of [-1,1]){
   F.put(0xffd23c,-L*.05,H*.91,sd*W*.42,H*.12,H*.12,W*.04,'ball',null,{line:.012})
   F.put(0x1b2a3a,-L*.05,H*.64,sd*W*.36,L*.46,H*.16,W*.06,'box',null,{line:.015})
   for(let i=0;i<4;i++)F.put(0xffd23c,-L*.05+(i-1.5)*L*.09,H*.64,sd*W*.39,L*.06,H*.08,W*.02,'box',null,{line:0})
  }
  F.put(DARK,L*.36,H*.5,0,L*.12,H*.14,W*.28)
  F.put(0x22252e,L*.44,H*.3,0,L*.08,H*.36,W*.08,'tube',null,{line:.012})
  F.put(0x22252e,L*.42,H*.18,0,W*.4,H*.2,L*.3,'ring',[0,PI/2,0],{line:.012})
  F.put(0xffd23c,L*.4,H*.58,0,L*.08,H*.06,W*.22,'box',null,{line:.012})
 },
 // Flat chalk race lane: dashes, a coloured one now and then, chequered ends; variant:'finish' = a chequer band. Walkable.
 chalk(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0xf6f4ee,cols=[0xff9ac8,0xfff07a,0x9ad8ff]
  const ends=min(.8,L*.1),n=max(1,round((L-2*ends)/1.6)),s=(L-2*ends)/n
  // variant 'finish': a chalk chequer band across the lane (every other square drawn, the floor shows between).
  if(prop.variant==='finish'){
   const rows=max(2,round(W/.3)),q=W/rows,m=max(1,round(L/q)),qu=L/m
   for(let i=0;i<m;i++)for(let j=0;j<rows;j++)if((i+j)%2===0)
    F.put(c,-L/2+(i+.5)*qu,H/2,-W/2+(j+.5)*q,qu,H,q,'box',null,{line:.008})
   return
  }
  for(let i=0;i<n;i++)F.put(i%3===1?cols[(i/3|0)%cols.length]:c,-L/2+ends+(i+.5)*s,H/2,0,s*.62,H,W*.8,'box',null,{line:.012})
  // end caps: a small chequer on a wide line; a thin line just gets a solid stop bar (tiny squares read as specks)
  const q=W/2
  if(W<.5)for(const a of [-1,1])F.put(c,a*(L/2-ends/2),H/2,0,ends,H,W,'box',null,{line:.012})
  else for(const a of [-1,1])for(let k=0;k<2;k++)for(let j=0;j<2;j++)if((j+k)%2===0)
   F.put(c,a*(L/2-ends/2)+(k-.5)*min(q,ends/2),H/2,(j-.5)*q,min(q,ends/2),H,q,'box',null,{line:.01})
 },
 // Bucket-moulded sandcastle tower: two ridged inverted-bucket tiers, crenels, windows, door, shells and a flag.
 // The door faces prop.door ('x+','x-','z+','z-'), else +z.
 castletower(ctx,b,prop){
  const F=frame(ctx,b,{'x+':[0,-1],'x-':[0,1],'z+':[1,0],'z-':[-1,0]}[prop.door]),{L,W,H}=F,c=prop.color??SAND
  const tier=(y0,h,k,rings)=>{
   F.put(c,0,y0+h/2,0,L*k,h,W*k,'taper',[PI,0,0])
   for(let i=1;i<=rings;i++){const t=i/(rings+1),r=min(1,(1-.24*t)*k+.02)
    F.put(SAND2,0,y0+t*h,0,L*r,h*.05,W*r,'tube',null,{line:.015})}
  }
  tier(0,H*.48,1,3)
  F.put(SAND2,0,H*.49,0,L*.78,H*.02,W*.78,'tube',null,{line:.015})
  for(let i=0;i<8;i++){const a=i*PI/4+PI/8;F.put(c,cos(a)*L*.34,H*.53,sin(a)*W*.34,L*.12,H*.06,W*.12,'box',[0,a,0])}// on the ledge
  tier(H*.48,H*.34,.6,2)
  for(let i=0;i<6;i++){const a=i*PI/3;F.put(c,cos(a)*L*.22,H*.85,sin(a)*W*.22,L*.1,H*.06,W*.1,'box',[0,a,0])}
  F.put(SOCKET,0,H*.1,W*.43,L*.2,H*.2,W*.08,'box',null,{line:.02})
  F.put(SOCKET,0,H*.2,W*.43,L*.2,H*.08,W*.08,'ball',null,{line:0})
  for(const a of [-1,1]){
   F.put(SOCKET,a*L*.38,H*.3,0,L*.06,H*.05,W*.1,'box',null,{line:.015})// clear of the ridges above and below
   F.put(SOCKET,0,H*.65,a*W*.26,L*.08,H*.07,W*.06,'box',null,{line:.015})
  }
  for(let i=0;i<4;i++){const a=i*1.7+ctx.hash(b.x0,b.z0)*6,y=H*(.12+.08*i),r=(.5-.12*y/(H*.48))*.94
   F.put(i%2?0xff9ac8:WHITE,cos(a)*L*r,y,sin(a)*W*r,L*.06,H*.03,W*.06,'ball',null,{line:.01})}
  F.put(WOOD2,0,H*.91,0,min(.08,L*.03),H*.18,min(.08,W*.03),'tube',null,{line:.012})
  F.put(prop.flag??RED,L*.11,H*.95,0,L*.2,H*.08,.03,'box',null,{line:.012})
 },
 // Sandcastle wall: ridged body, walkway cap, merlons, arrow slits and a couple of shells.
 castlewall(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??SAND
  // Layers stand clear of each other (docs/RENO.md, standoff): the body 2 cm short of the base's and cap's ends, the
  // ridges 3 cm proud of the body, slits and gate 7 cm proud (sunk 3 cm, their outlines buried) and starting on the
  // base's top.
  const Wb=W*.43
  F.put(SAND2,0,H*.05,0,L,H*.1,W)
  F.put(c,0,H*.38,0,L-.04,H*.58,Wb*2)
  for(const y of [.26,.48])F.put(SAND2,0,H*y,0,L-.02,H*.04,Wb*2+.06,'box',null,{line:.015})
  F.put(SAND2,0,H*.69,0,L,H*.06,W)
  const n=max(2,round(L/.9)),s=L/n,gw=L>=3?min(1.1,L*.14):0
  for(let i=0;i<n;i++){
   const u=-L/2+(i+.5)*s
   F.put(c,u,H*.86-.01,0,s*.55,H*.28-.02,Wb*2)// merlon tops 2 cm under the box top, clear of a tower's ledge
   if(i%2&&abs(u)>gw/2+s*.2)for(const sd of [-1,1])F.put(SOCKET,u,H*.42,sd*(Wb+.02),s*.12,H*.22,.1,'box',null,{line:.012})
  }
  // Arched gate in the middle of a long wall, on both faces.
  if(gw)for(const sd of [-1,1]){
   F.put(SOCKET,0,H*.26,sd*(Wb+.02),gw,H*.32,.1,'box',null,{line:.02})
   F.put(SOCKET,0,H*.42,sd*(Wb+.02),gw,.1,gw*.6,'tube',[PI/2,0,0],{line:0})
  }
  for(let i=0;i<2;i++){const u=(ctx.hash(b.x0,b.z0,i)-.5)*L*.7,sd=i?1:-1
   F.put(i?0xff9ac8:WHITE,u,H*.16,sd*(Wb+.04),min(.25,L*.05),H*.1,.08,'star',null,{line:.01})}
 },
 // Flat moat strip: water with sandy banks and ripple marks. Walkable.
 moat(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0x3f9ae0
  F.put(c,0,H*.3,0,L-.05,H*.6,W*.84,'box',null,{line:.015})// water ends (and outline) short of the banks' ends
  for(const sd of [-1,1])F.put(SAND2,0,H/2,sd*W*.44,L,H,W*.12,'box',null,{line:.015})
  // Ripples: staggered pairs of flat ellipses (a light one and a small foam one), off-centre on alternate sides and
  // lifted clear of the water top, so the strip reads as water rather than a road.
  const n=max(2,round(L/1.1)),t=min(.14,W*.07)
  for(let i=0;i<n;i++){const h=ctx.hash(b.x0,b.z0,i),u=-L/2+(i+.3+.4*h)*L/n,v=(i%2?1:-1)*W*(.1+.1*h),len=min(.8,L/n*.7)
   F.put(0x9fdcff,u,H*.7,v,len,H*.2,t,'tube',null,{line:0})
   F.put(WHITE,u+len*.4,H*.7,v+(i%2?-t:t)*1.2,len*.45,H*.2,t*.8,'tube',null,{line:0})}
 },
 // Toy spade stuck in a little sand mound.
 spade(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??ctx.pick([0x2f7fe0,0xf2b51c,0xe8402f],b.x0,b.z0)
  F.put(SAND2,0,H*.07,0,L,H*.14,W,'ball')
  F.put(c,0,H*.22,0,L*.8,H*.34,W*.25)
  F.put(c,0,H*.4,0,L*.5,H*.06,W*.3,'box',null,{line:.015})
  F.put(c,0,H*.64,0,min(L*.18,W*.4),H*.44,min(L*.18,W*.4),'tube')
  F.rodU(c,0,H*.92,0,L*.55,H*.12,W*.3)
 },
 // Pirate ship hull: stacked plank layers that narrow toward the keel and come to a point at the bow, a gold wale,
 // a dark top strake with portholes, a planked deck with a hatch, cannons and a rope coil, a gunwale rail and a skull
 // on the transom. Bow at +long (prop.flip reverses). part:'stern' is the raised stern castle, a separate taller
 // piece that butts onto the hull's stern: the same hull section up to 1.8 m, then a cabin with lit transom windows,
 // a door toward the deck, a railed poop deck and a lantern. Each piece finds the other, so the hull's bow points
 // away from its castle and the castle's transom faces away from its hull.
 ship(ctx,b,prop){
  const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,X=longX(b),stern=prop.part==='stern',d2=p=>(p.x-cx)**2+(p.z-cz)**2
  const mates=(ctx.level?.props||[]).filter(p=>p?.kind==='ship'&&p!==prop&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&d2(p)>.01&&d2(p)<200)
  const by=f=>mates.filter(f).sort((p,q)=>d2(p)-d2(q))[0]
  const castle=stern?null:by(p=>p.part==='stern'),hull=stern?by(p=>p.part!=='stern'):null
  let dir
  if(hull){const dx=hull.x-cx,dz=hull.z-cz;dir=abs(dx)>abs(dz)?[sign(dx),0]:[0,sign(dz)]}
  else dir=castle?axisDir(b,X,castle,true):axisDir(b,X,null,prop.flip)
  const F=frame(ctx,b,dir),{L,W,H}=F,c=prop.color??0x6b4226,c2=0x7a4b2b,DECK=0xd69a5c,TAR=0x2b2f3a,IRON=0x30343e
  const hh=stern?min(H,1.8):H,top=hh*.8,R=Math.SQRT2,cols=[c,c2,c,c2,GOLD,TAR],wt=[1,1,1,1,.7,1.9],n=wt.length
  const tw=wt.reduce((a,v)=>a+v,0),ys=wt.map((_,i)=>top*wt.slice(0,i).reduce((a,v)=>a+v,0)/tw)
  // aft: this piece ends in a transom (the hull's stern is straight where the castle joins on); bow: it has a bow
  const aft=castle?0:1,bow=stern?0:1,inset=.08
  const lay=i=>{const f=min(1,i/(n-2));return {hw:W/2*(.62+.38*sqrt(f)),tip:L/2-bow*(1-f)*min(.9,L*.08),st:-L/2+aft*(1-f)*min(.5,L*.1)}}
  for(let i=0;i<n;i++){
   let {hw,tip,st}=lay(i);const lh=top*wt[i]/tw,y=ys[i]+lh/2
   // the dark top strake sits back a little so the portholes and the transom skull stand proud of it
   if(i===n-1){hw-=inset;if(aft)st+=inset}
   const cB=tip-hw*bow
   if(cB>st)F.put(cols[i],(st+cB)/2,y,0,cB-st,lh,hw*2)
   if(bow)F.put(cols[i],cB,y,0,hw*R,lh,hw*R,'box',[0,PI/4,0])
  }
  const {hw,tip,st}=lay(n-1),cB=tip-hw*bow,rt=min(.22,W*.06)
  const sh=top*wt[n-1]/tw,py=ys[n-1]+sh/2,ps=min(sh*.8,.55),pv=hw-inset+.02
  for(let u=st+1.2;u<cB-.3;u+=1.8)for(const sd of [-1,1]){
   F.put(GOLD,u,py,sd*pv,ps,ps,ps,'ring',null,{line:.012})
   F.put(0x1c3550,u,py,sd*(pv-.01),ps*.7,ps*.1,ps*.7,'hex',[PI/2,0,0],{line:0})
  }
  if(aft){
   const ss=min(sh*.9,W*.18),su=-L/2+inset-.03
   F.put(WHITE,su,py+ss*.12,0,.06,ss*.7,ss*.65,'ball',null,{line:.012})
   for(const a of [-.7,.7])F.put(WHITE,su+.01,py-ss*.2,0,.05,ss*.16,ss*1.2,'box',[a,0,0],{line:.012})
  }
  if(!stern){
   const mid=(st+cB)/2,len=cB-st
   F.put(DECK,mid,top+.03,0,len-.1,.06,hw*2-.2,'box',null,{line:.015})
   if(bow)F.put(DECK,cB,top+.025,0,(hw-.1)*R,.05,(hw-.1)*R,'box',[0,PI/4,0],{line:.015})
   for(let v=-hw+.6;v<hw-.4;v+=.55)F.put(0xb97f48,mid,top+.065,v,len-.4,.012,.05,'box',null,{line:0})
   for(const sd of [-1,1]){
    F.put(WOOD,mid,(top+H)/2,sd*(hw-rt/2),len,H-top,rt)
    if(bow){const ln=hw*R,m=hw/2-rt*.4;F.put(WOOD,cB+m,(top+H)/2,sd*m,ln-rt*.6,H-top,rt,'box',[0,sd*PI/4,0])}
   }
   if(aft)F.put(WOOD,st+rt/2,(top+H)/2,0,rt,H-top,hw*2)
   // a cargo hatch with a grating, a cannon on its carriage at each gunport, a coil of rope in the bow
   const hu=mid+len*.08,hs=min(1.4,W*.3)
   F.put(0x5b3a22,hu,top+.1,0,hs,.1,hs,'box',null,{line:.015})
   for(const t of [-.3,0,.3])F.put(0x3a2616,hu+t*hs,top+.155,0,.06,.012,hs*.85,'box',null,{line:0})
   for(const t of [.3,.68])for(const sd of [-1,1]){
    const u=st+len*t,v=sd*(hw-rt-.45)
    F.put(0x8a5a33,u,top+.14,v,.5,.16,.55,'box',null,{line:.015})
    F.put(IRON,u,top+.26,v+sd*.05,.2,.7,.2,'tube',[PI/2,0,0],{line:.015})
   }
   if(bow)F.put(0xe8d3a0,cB-.15,top+.09,0,.8,.8,.8,'ring',[PI/2,0,0],{line:.012})
   return
  }
  // stern castle: a cabin from the deck line up to the poop deck, a gold trim, then a railed deck on top
  const ci=.06,Hd=max(top+.6,H-.42),cu=0,cL=L-ci*2,cw=W-ci*2,ch=Hd-top
  F.put(c2,cu,(top+Hd)/2,0,cL,ch,cw)
  F.put(GOLD,cu,Hd-.07,0,cL+.08,.1,cw+.08,'box',null,{line:.015})
  F.put(DECK,cu,Hd+.03,0,cL-.06,.06,cw-.06,'box',null,{line:.015})
  const wh=min(.6,ch*.5),wy=top+ch*.48
  for(const j of [-1,0,1])F.put(0xffe08a,-cL/2-.02,wy,j*cw*.3,.06,wh,cw*.18,'box',null,{line:.03})
  for(const u of [-.22,.22])for(const sd of [-1,1])F.put(0xffe08a,u*L,wy,sd*(cw/2+.02),.5,wh*.8,.06,'box',null,{line:.03})
  F.put(0x5b3a22,cL/2+.02,top+min(.9,ch*.82)/2,0,.06,min(.9,ch*.82),.7,'box',null,{line:.025})
  F.put(GOLD,cL/2+.05,top+min(.9,ch*.82)*.5,.2,.05,.1,.1,'ball',null,{line:.01})
  // poop deck rail: top bars round the edge on little balusters
  const ry=Hd+.06,rh=H-ry
  for(const sd of [-1,1]){
   F.put(WOOD,cu,H-.05,sd*(cw/2-.05),cL,.1,.1,'box',null,{line:.015})
   F.put(WOOD,sd*(cL/2-.05),H-.05,0,.1,.1,cw,'box',null,{line:.015})
  }
  for(let u=-cL/2+.05;u<=cL/2;u+=.5)for(const sd of [-1,1])F.put(WOOD,u,ry+rh/2,sd*(cw/2-.05),.08,rh,.08,'box',null,{line:.01})
  for(let v=-cw/2+.55;v<cw/2-.3;v+=.5)F.put(WOOD,-cL/2+.05,ry+rh/2,v,.08,rh,.08,'box',null,{line:.01})
  // stern lantern on a post over the transom (above head height)
  const lu=-cL/2+.25
  F.put(0x5b3a22,lu,H+.25,0,.1,.7,.1,'tube',null,{line:.012})
  F.put(0xffe08a,lu,H+.75,0,.34,.42,.34,'hex',null,{line:.02})
  F.put(TAR,lu,H+1.03,0,.42,.16,.42,'cone',null,{line:.015})
 },
 // Mast with yards, a striped sail with a skull badge, crow's nest, rigging and a skull flag. Everything wide sits
 // above 2.6 m. The yards are braced round 40 degrees from square across the nearest hull, so the sail reads from the
 // broadside as well as from the bow and stern; braced, it can be wider and still overhang the box by under 1.5 m.
 mast(ctx,b,prop){
  const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
  let sh=null,bd=400
  for(const p of ctx.level?.props||[])if(p?.kind==='ship'&&p.part!=='stern'&&Number.isFinite(p.x)){const d=(p.x-cx)**2+(p.z-cz)**2;if(d<bd)bd=d,sh=p}
  const dir=sh?((sh.w||0)>=(sh.d||0)?[1,0]:[0,1]):null
  const F=frame(ctx,b,dir||[1,0]),{L,W,H}=F,c=prop.color??WOOD2,ROPE=0x5b3a22
  F.put(ROPE,0,min(.3,H*.06),0,L,min(.6,H*.12),W,'tube')
  F.put(c,0,H*.48,0,L*.62,H*.96,W*.62,'tube')
  for(const y of [.25,.5])F.put(ROPE,0,H*y,0,L*.7,.12,W*.7,'tube',null,{line:.015})
  const full=H>=4.6
  if(!full){F.put(DARK,0,H*.88,W*.25,L*.1,H*.18,W*.45,'box',null,{line:.015});return}
  // sail frame: du across the sail's face, dv along the yard; at() maps it to the mast frame
  const a=40*PI/180,ca=cos(a),sa=sin(a),at=(du,dv)=>[du*ca+dv*sa,-du*sa+dv*ca]
  const put=(col,du,y,dv,sx,sy,sz,shape='box',rx=0,o)=>{const [u,v]=at(du,dv);F.put(col,u,y,v,sx,sy,sz,shape,[rx,a,0],o)}
  const line=(col,p,q,t)=>{const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],len=sqrt(d[0]**2+d[1]**2+d[2]**2)
   F.put(col,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,t,len,t,'tube',[Math.acos(d[1]/len),atan2(d[0],d[2]),0],{line:.008})}
  const hs=(W/2+1.4)/ca-.05,sw=hs*2,y0s=max(2.8,H*.38),y1s=H*.76,sail=prop.sail??0xf6ecd2,sH=y1s-y0s
  for(const y of [y0s,y1s])put(c,0,y,0,.16,sw,.16,'tube',PI/2)
  put(sail,.12,(y0s+y1s)/2,0,.12,sH-.12,sw-.3)
  for(const t of [.28,.72])put(RED,.12,y0s+sH*t,0,.14,sH*.12,sw-.28,'box',0,{line:0})
  const sy=(y0s+y1s)/2,sz=min(1.1,sH*.45)
  for(const sd of [-1,1]){
   const du=.12+sd*.09
   put(DARK,du,sy,0,.04,sz*1.2,sz*1.2,'ball',0,{line:0})
   put(WHITE,du+sd*.02,sy+sz*.1,0,.04,sz*.55,sz*.5,'ball',0,{line:0})
   put(WHITE,du+sd*.02,sy-sz*.25,0,.04,sz*.15,sz*.3,'box',0,{line:0})
  }
  const ny=H*.86,nd=min(W+.9,1.7)
  F.put(WOOD,0,ny,0,nd,.45,nd,'tube')
  F.put(ROPE,0,ny+.24,0,nd*1.04,.08,nd*1.04,'tube',null,{line:.015})
  // lifts from the nest down to the yard arms
  for(const sd of [-1,1]){const [u,v]=at(0,sd*(hs-.1));line(ROPE,[0,ny-.2,0],[u,y1s,v],.04)}
  F.put(DARK,0,H-.4,min(.55,W/2+.5),.04,.6,1.1,'box',null,{line:.015})
  F.put(WHITE,.03,H-.36,min(.55,W/2+.5),.03,.22,.2,'ball',null,{line:0})
  for(const r of [-.7,.7])F.put(WHITE,.03,H-.52,min(.55,W/2+.5),.03,.05,.36,'box',[r,0,0],{line:0})
 },
 gangplank(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??WOOD,n=max(1,round(L/.45)),s=L/n
  for(const sd of [-1,1])F.put(WOOD2,0,H*.2,sd*W*.36,L,H*.4,W*.14,'box',null,{line:.012})
  for(let i=0;i<n;i++)F.put(i%2?c:0xb57a45,-L/2+(i+.5)*s,H*.4,0,s*.92,H*.8,W,'box',null,{line:.012})
  for(let u=-L/2+.45;u<L/2-.2;u+=.9)F.put(0x5b3a22,u,H*.9,0,min(.12,s*.3),H*.2,W*.9,'box',null,{line:.01})
 },
 // Treasure chest with the lid flung open and gold, gems and a little crown spilling out the front (+v).
 chest(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,null,prop.flip)),{L,W,H}=F,c=prop.color??0x8a5a33,iron=0x3a3f4a
  const bv=-.15*W,bd=.62*W,bh=H*.55
  F.put(c,0,bh/2,bv,L*.86,bh,bd)
  // iron bands 1 cm proud of the body all round, the end ones inside its ends
  for(const u of [-.37,-.13,.13,.37])F.put(iron,u*L,bh/2,bv,L*.06,bh+.02,bd+.02,'box',null,{line:.015})
  F.put(GOLD,0,bh*.72,bv+bd/2,L*.1,bh*.26,.06,'box',null,{line:.015})
  const a=-.35,lt=min(.2,W*.12),hl=(H-bh)/cos(a)*.88
  const ext=hl/2*abs(sin(a))+lt/2*cos(a)
  const lv=max(bv-bd/2+hl/2*sin(a),-W/2+ext+.01)
  F.put(c,0,bh+hl/2*cos(a),lv,L*.86,hl,lt,'box',[a,0,0])
  F.put(iron,0,bh+hl/2*cos(a),lv,L*.06,hl+.02,lt+.02,'box',[a,0,0],{line:.012})
  // a lumpy heap of gold heaped over the rim, then a cascade of smaller lumps pouring over the front lip to the floor
  const COIN=0xffd23c
  for(const [u,s] of [[-.3,.3],[-.1,.38],[.12,.36],[.31,.28]])F.put(GOLD,u*L,bh+H*.02,bv+bd*.05*(u>0?1:-1),L*s,H*.5*s/.38,bd*.78,'ball',null,{line:.02})
  const lip=bv+bd/2
  for(const [u,v,y,s] of [[.05,.08,.62,.3],[-.08,.3,.34,.26],[.1,.48,.14,.24],[-.25,.5,.1,.2]]){
   const sz=min(L,W)*s,vv=min(lip+v*W,W/2-sz*.55)
   F.put(GOLD,u*L,max(bh*y,sz*.4),vv,sz*1.3,sz*.8,sz,'ball',null,{line:.02})}
  for(let i=0;i<9;i++){const u=(ctx.hash(b.x0,b.z0,i)-.5)*L*.8,v=min(W/2-.13,lip+W*(.08+ctx.hash(b.z0,b.x0,i)*.4)),r=min(.24,L*.09)
   F.put(COIN,u,H*.015-.005,v,r,H*.03,r,'tube',null,{line:.01})}// sunk 5 mm, so its outline's underside is under the ground
  for(let i=0;i<5;i++){const u=(i/4-.5)*L*.6,t=ctx.hash(b.x0,i,9)-.5
   F.put(COIN,u,bh+H*.2+t*H*.05,bv+t*bd*.3,min(.24,L*.09),.04,min(.24,L*.09),'tube',[.5+t,t*2,0],{line:.01})}
  for(let i=0;i<3;i++)F.put([RED,0x2f7fe0,0x2fa860][i],(i-1)*L*.2,bh+H*(i===1?.27:.24),bv+W*.05*(i-1),H*.14,H*.14,H*.14,'star',null,{line:.012})
  F.put(0xffd23c,L*.15,H*.82,bv,H*.16,H*.08,H*.16,'tube',null,{line:.012})
  for(let i=0;i<4;i++){const t=i*PI/2;F.put(0xffd23c,L*.15+cos(t)*H*.06,H*.9,bv+sin(t)*H*.06,H*.04,H*.08,H*.04,'cone',null,{line:.008})}
 },
 barrel(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0xb5793f,hoop=0x4a4f5c
  F.put(c,0,H*.25,0,L,H*.5,W,'taper')
  F.put(c,0,H*.75-.035,0,L,H*.5-.07,W,'taper',[PI,0,0])// top 7 cm down: the lid and bung stand on it
  for(const y of [.12,.88]){const r=.38+.12*(y<.5?y:1-y)/.5
   F.put(hoop,0,H*y,0,L*min(1,2*r+.03),H*.06,W*min(1,2*r+.03),'tube',null,{line:.012})}
  for(const y of [.4,.6])F.put(hoop,0,H*y,0,L,H*.05,W,'tube',null,{line:.012})
  // lid and bung tops a standoff under the outline of a barrel stacked on this one (3.5 cm under the box top)
  F.put(0xd69a5c,0,H-.065,0,L*.74,.02,W*.74,'tube',null,{line:.012})
  F.put(0x5b3a22,L*.18,H-.055,W*.1,L*.12,.02,W*.12,'tube',null,{line:0})
 }
}
