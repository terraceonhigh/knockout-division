// Backyard landmark prop builders (docs/RENO.md). Each entry: (ctx,b,prop) draws prop kind into its collision box b.
// Below b.y0+2.6 every part stays inside the box; only decoration above that (sails, flags, eaves, rib tips) overhangs.
const BONE=0xf3e6c4,BONE2=0xdcc89c,SOCKET=0x3b2a1e,SAND=0xf1d08a,SAND2=0xdcb26a,WOOD=0xc98b52,WOOD2=0xa86d3d,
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
  F.put(col,cx+cos(a)*cos(e)*r[0]*.86,cy+sin(e)*r[1]*.86,sin(a)*cos(e)*r[2]*.86,r[0]*s*2,r[1]*s*2,r[2]*s*2,'ball',null,{line:0})
 }
}

export const decor={
 // One side of a rib: a bone rising straight to above head height, then curving in toward the spine.
 'trex-rib'(ctx,b,prop){
  const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,sp=near(ctx,b,'trex-spine')
  let dir=null
  if(sp){const X=(sp.w||0)>=(sp.d||0),t=X?sp.z-cz:sp.x-cx;if(abs(t)>.01)dir=X?[0,sign(t)]:[sign(t),0]}
  if(prop.lean)dir=prop.lean==='x-'?[-1,0]:prop.lean==='z+'?[0,1]:prop.lean==='z-'?[0,-1]:[1,0]
  const F=frame(ctx,b,dir||[1,0]),{L,W,H}=F,c=prop.color??BONE,m=min(L,W)
  const r=min(.3,m*.4),hb=min(.3,H*.08),curve=H>=2.6+r+1.1,hs=curve?2.6+r+.06:H-m*.3
  F.put(SAND2,0,hb/2,0,L,hb,W,'tube',null,{line:.02})
  F.put(c,0,(hb+hs)/2,0,L*.7,hs-hb,W*.7,'tube')
  F.put(BONE2,0,hs*.45,0,L*.84,min(.2,H*.05),W*.84,'tube',null,{line:.02})
  F.put(BONE2,0,hs,0,L*.9,min(2*r*1.1,m*.6),W*.9,'ball')
  if(!curve)return
  const A=[.22,.45,.7,.95],Hc=H-hs-r*.5,s=min(Hc/A.reduce((a,t)=>a+cos(t),0),1.3/A.reduce((a,t)=>a+sin(t),0))
  let u=0,y=hs
  A.forEach((t,k)=>{
   const rk=r*(1-.13*k),du=s*sin(t),dy=s*cos(t)
   F.put(c,u+du/2,y+dy/2,0,rk*1.8,s+rk*.2,rk*1.8,'tube',[0,0,-t])
   u+=du;y+=dy
   if(k<A.length-1)F.put(k%2?c:BONE2,u,y,0,rk*1.9,rk*1.9,rk*1.9,'ball',null,{line:0})
  })
  F.put(c,u+r*.35*sin(1.1),y+r*.35*cos(1.1),0,r*1.2,r*1.2,r*1.2,'cone',[0,0,-1.1])
 },
 // Backbone: a rod with chunky vertebrae and fin-like spines, shrinking toward the tail (away from the skull).
 'trex-spine'(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,near(ctx,b,'trex-skull',30))),{L,W,H}=F,c=prop.color??BONE
  F.rodU(BONE2,0,H*.42,0,L,H*.4,W*.36)
  const n=max(2,round(L/1.1)),s=L/n
  for(let i=0;i<n;i++){
   const u=-L/2+s*(i+.5),k=.5+.5*i/(n-1)
   F.rodU(c,u,H*.42,0,s*.55,H*.6*k,W*.55*k)
   F.put(BONE2,u,H*.45,0,s*.2,H*.12,W*k,'box',null,{line:.02})
   const top=H*.55+H*.45*k
   F.put(c,u,(H*.5+top)/2,0,s*.3,top-H*.5,W*.22*k,'taper',[0,0,PI])
  }
 },
 // Skull with its jaw dropped open: cranium, snout, eye sockets, holes, teeth. Snout points away from the spine.
 'trex-skull'(ctx,b,prop){
  const X=longX(b),sp=near(ctx,b,'trex-spine',30),F=frame(ctx,b,axisDir(b,X,sp,sp?true:prop.flip)),{L,W,H}=F,c=prop.color??BONE
  F.put(c,-.27*L,H*.55,0,.46*L,H*.8,W*.95)
  F.put(c,-.28*L,H*.8,0,.42*L,H*.3,W*.92,'ball')
  F.put(BONE2,-.19*L,H*.89,0,.24*L,H*.12,W,'box',null,{line:.03})
  F.put(c,.21*L,H*.6,0,.54*L,H*.32,W*.68)
  F.put(c,.4*L,H*.6,0,.2*L,H*.3,W*.62,'ball')
  F.put(BONE2,.18*L,H*.79,0,.46*L,H*.08,W*.3,'box',null,{line:.02})
  F.put(BONE2,.02*L,H*.09,0,.92*L,H*.18,W*.74)
  F.put(BONE2,-.36*L,H*.12,0,.28*L,H*.24,W*.9)
  for(const sd of [-1,1]){
   F.put(SOCKET,-.2*L,H*.66,sd*.38*W,.22*L,H*.24,W*.24,'ball',null,{line:.02})
   F.put(0xffd23c,-.17*L,H*.68,sd*.43*W,.06*L,H*.06,W*.06,'ball',null,{line:0})
   F.put(SOCKET,.12*L,H*.6,sd*.3*W,.18*L,H*.14,W*.1,'ball',null,{line:.015})
   F.put(SOCKET,.44*L,H*.73,sd*.12*W,.06*L,H*.05,W*.08,'ball',null,{line:0})
   for(let i=0;i<5;i++){
    const u=-.02*L+i*.1*L,big=i===4?1.35:1
    F.put(WHITE,u,H*.38,sd*.27*W,.08*L*big,H*.12*big,.08*L*big,'cone',[PI,0,0],{line:.015})
    F.put(WHITE,u+.05*L,H*.24,sd*.29*W,.07*L,H*.11,.07*L,'cone',null,{line:.015})
   }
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
  F.put(0xd9b15a,0,H*.06,0,L,W,H*.6,'ring',[PI/2,0,0],{line:.02})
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
  bx(0xa9a49a,b.x0,b.x1,0,min(.2,H*.05),b.z0,b.z1,{line:.02})
  bx(wall,b.x0+ins,b.x1-ins,0,wallH,b.z0+ins,b.z1-ins)
  // faces: axis, sign, plane coordinate, tangent range
  const faces=[['x',1],['x',-1],['z',1],['z',-1]].map(([a,s])=>({a,s,id:a+(s>0?'+':'-'),P:a==='x'?(s>0?b.x1:b.x0):(s>0?b.z1:b.z0),
   t0:a==='x'?b.z0:b.x0,t1:a==='x'?b.z1:b.x1}))
  const fb=(f,c,t,y,tw,h,depth,inset=0,o)=>{
   const n=f.P-f.s*(inset+depth/2)
   if(f.a==='x')B.add(c,n,y0+y,t,depth,h,tw,'box',null,o);else B.add(c,t,y0+y,n,tw,h,depth,'box',null,o)
  }
  const dw0=f=>min((f.t1-f.t0)*.55,5.2),dh=min(wallH*.82,3)
  for(const f of faces){
   const len=f.t1-f.t0,isDoor=f.id===door,dw=isDoor?dw0(f):0,mid=(f.t0+f.t1)/2
   // vertical boards (every other one proud of the wall), skipping the door opening
   const n=max(2,round(len/.7)),s=len/n
   for(let i=1;i<n-1;i+=2){const t=f.t0+(i+.5)*s;if(abs(t-mid)<dw/2+.35)continue;fb(f,wall2,t,wallH/2,s*.8,wallH,ins,0,{line:.015})}
   if(isDoor){
    fb(f,STEEL,mid,dh/2,dw,dh,.08,.03,{line:.015})
    for(let y=.25;y<dh-.1;y+=.3)fb(f,0x7d8b9c,mid,y,dw*.98,.07,.04,0,{line:.01})
    fb(f,DARK,mid,.35,dw*.18,.1,.05,0,{line:.01})
    for(const sd of [-1,1])fb(f,trim,mid+sd*(dw/2+.12),dh/2,.24,dh,ins)
    fb(f,trim,mid,dh+.12,dw+.48,.24,ins)
    // hazard kerb under the door
    for(let i=0;i<8;i++)fb(f,i%2?DARK:0xffd23c,mid-dw/2+(i+.5)*dw/8,.06,dw/8,.12,ins+.04,0,{line:0})
    // sign above the door: letter tiles facing out, readable from outside
    const room=wallH-dh-.3,st=min(room*.7,.8,dw/7)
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
    const k=max(1,Math.floor(len/4)),ws=len/k
    for(let i=0;i<k;i++){
     const t=f.t0+(i+.5)*ws,wy=min(wallH-.7,1.9),ww=min(1.2,ws*.5)
     for(const sd of [-1,1]){fb(f,trim,t+sd*(ww/2+.05),wy,.1,.95,.1);fb(f,trim,t,wy+sd*.425,ww,.1,.1)}
     fb(f,0x8fd0ff,t,wy,ww,.75,.06,.04,{line:.01})
     fb(f,trim,t,wy,.07,.75,.06,.02,{line:0});fb(f,trim,t,wy,ww,.07,.06,.02,{line:0})
    }
   }
  }
  // corner posts and the top trim band
  for(const x of [b.x0+.15,b.x1-.15])for(const z of [b.z0+.15,b.z1-.15])B.add(trim,x,y0+wallH/2,z,.3,wallH,.3)
  for(const f of faces)fb(f,trim,(f.t0+f.t1)/2,wallH-.12,f.t1-f.t0-.6,.24,ins+.03)
  // gable roof: wall-coloured gable prism, red skin slabs (eaves overhang only when clear of 2.6 m), ridge cap
  const span=X?b.z1-b.z0:b.x1-b.x0,rl=X?b.x1-b.x0:b.z1-b.z0,tk=.14,rh=H-wallH-tk*1.2,al=atan2(rh,span/2)
  const e=max(0,min(.45,(wallH-2.6-tk)/Math.tan(al)))
  for(const sd of [-1,1]){
   const half=sd<0?(X?(b.z0+cz)/2:(b.x0+cx)/2):(X?(cz+b.z1)/2:(cx+b.x1)/2),ry=X?(sd<0?0:PI):(sd<0?PI/2:-PI/2)
   if(X)B.add(wall,cx,y0+wallH,half,rl-2*ins,rh*.97,span/2-ins,'wedge',[0,ry,0])
   else B.add(wall,half,y0+wallH,cz,rl-2*ins,rh*.97,span/2-ins,'wedge',[0,ry,0])
   // skin slab from the eave (outer, low) to the ridge, lifted by half its thickness along the slope normal
   const e2=e>0?e:-.1,ln=(span/2+e2)/cos(al)+tk*.5,m=sd*(span/2+e2)/2,my=wallH+(rh-e2*Math.tan(al))/2+cos(al)*tk/2,mn=sd*sin(al)*tk/2
   if(X)B.add(roof,cx,y0+my,cz+m+mn,rl+2*e,tk,ln,'box',[sd*al,0,0])
   else B.add(roof,cx+m+mn,y0+my,cz,ln,tk,rl+2*e,'box',[0,0,-sd*al])
  }
  if(X)B.add(roof2,cx,y0+H-.15,cz,.3,rl+2*e,.3,'tube',[0,0,PI/2]);else B.add(roof2,cx,y0+H-.15,cz,.3,rl+2*e,.3,'tube',[PI/2,0,0])
 },
 pedalcar(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,null,prop.flip)),{L,W,H}=F,c=prop.color??RED
  const wd=min(H*.5,L*.3),wt=W*.2
  for(const a of [-1,1])for(const sd of [-1,1]){
   F.rodV(0x22252e,a*.3*L,wd/2,sd*(W/2-wt/2),wt,wd,wd)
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
 // Flat chalk race lane: dashes, a coloured one now and then, chequered ends. Walkable.
 chalk(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0xf6f4ee,cols=[0xff9ac8,0xfff07a,0x9ad8ff]
  const ends=min(.8,L*.1),n=max(1,round((L-2*ends)/1.6)),s=(L-2*ends)/n
  for(let i=0;i<n;i++)F.put(i%3===1?cols[i%cols.length]:c,-L/2+ends+(i+.5)*s,H/2,0,s*.62,H,W*.8,'box',null,{line:.012})
  const q=W/2
  for(const a of [-1,1])for(let k=0;k<2;k++)for(let j=0;j<2;j++)if((j+k)%2===0)
   F.put(c,a*(L/2-ends/2)+(k-.5)*min(q,ends/2),H/2,(j-.5)*q,min(q,ends/2),H,q,'box',null,{line:.01})
 },
 // Bucket-moulded sandcastle tower: two ridged inverted-bucket tiers, crenels, windows, door, shells and a flag.
 castletower(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??SAND
  const tier=(y0,h,k,rings)=>{
   F.put(c,0,y0+h/2,0,L*k,h,W*k,'taper',[PI,0,0])
   for(let i=1;i<=rings;i++){const t=i/(rings+1),r=min(1,(1-.24*t)*k+.02)
    F.put(SAND2,0,y0+t*h,0,L*r,h*.05,W*r,'tube',null,{line:.015})}
  }
  tier(0,H*.48,1,3)
  F.put(SAND2,0,H*.49,0,L*.78,H*.02,W*.78,'tube',null,{line:.015})
  for(let i=0;i<8;i++){const a=i*PI/4+PI/8;F.put(c,cos(a)*L*.34,H*.53,sin(a)*W*.34,L*.12,H*.07,W*.12,'box',[0,a,0])}
  tier(H*.48,H*.34,.6,2)
  for(let i=0;i<6;i++){const a=i*PI/3;F.put(c,cos(a)*L*.22,H*.85,sin(a)*W*.22,L*.1,H*.06,W*.1,'box',[0,a,0])}
  F.put(SOCKET,0,H*.1,W*.43,L*.2,H*.2,W*.08,'box',null,{line:.02})
  F.put(SOCKET,0,H*.2,W*.43,L*.2,H*.08,W*.08,'ball',null,{line:0})
  for(const a of [-1,1]){
   F.put(SOCKET,a*L*.38,H*.3,0,L*.06,H*.08,W*.1,'box',null,{line:.015})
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
  F.put(SAND2,0,H*.05,0,L,H*.1,W)
  F.put(c,0,H*.38,0,L,H*.58,W*.86)
  for(const y of [.26,.48])F.put(SAND2,0,H*y,0,L*.995,H*.04,W*.92,'box',null,{line:.015})
  F.put(SAND2,0,H*.69,0,L,H*.06,W)
  const n=max(2,round(L/.9)),s=L/n
  for(let i=0;i<n;i++){
   const u=-L/2+(i+.5)*s
   F.put(c,u,H*.86,0,s*.55,H*.28,W*.86)
   if(i%2)for(const sd of [-1,1])F.put(SOCKET,u,H*.42,sd*W*.42,s*.12,H*.22,W*.06,'box',null,{line:.012})
  }
  for(let i=0;i<2;i++){const u=(ctx.hash(b.x0,b.z0,i)-.5)*L*.7,sd=i?1:-1
   F.put(i?0xff9ac8:WHITE,u,H*.16,sd*W*.46,min(.25,L*.05),H*.1,W*.06,'star',null,{line:.01})}
 },
 // Flat moat strip: water with sandy banks and ripple marks. Walkable.
 moat(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0x3f9ae0
  F.put(c,0,H/2,0,L,H,W*.8,'box',null,{line:.015})
  for(const sd of [-1,1])F.put(SAND2,0,H/2,sd*W*.45,L,H,W*.1,'box',null,{line:.015})
  const n=max(2,round(L/1.3))
  for(let i=0;i<n;i++)F.put(0x9fdcff,-L/2+(i+.5)*L/n,H*.75,(ctx.hash(b.x0,b.z0,i)-.5)*W*.45,min(.7,L/n*.6),H*.52,min(.12,W*.06),'box',null,{line:0})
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
 // a dark top strake, deck, gunwale rail, portholes and a skull on the transom. Bow at +long (prop.flip reverses).
 ship(ctx,b,prop){
  const X=longX(b),F=frame(ctx,b,axisDir(b,X,null,prop.flip)),{L,W,H}=F,c=prop.color??0x6b4226
  const top=H*.8,R=Math.SQRT2,cols=[c,0x7a4b2b,c,0x7a4b2b,GOLD,0x2b2f3a],wt=[1,1,1,1,.7,1.9],n=wt.length
  const tw=wt.reduce((a,v)=>a+v,0),ys=wt.map((_,i)=>top*wt.slice(0,i).reduce((a,v)=>a+v,0)/tw)
  const lay=i=>{const f=min(1,i/(n-2));return {hw:W/2*(.62+.38*sqrt(f)),tip:L/2-(1-f)*min(.9,L*.08),st:-L/2+(1-f)*min(.5,L*.04)}}
  for(let i=0;i<n;i++){
   const {hw,tip,st}=lay(i),cB=tip-hw,lh=top*wt[i]/tw,y=ys[i]+lh/2
   if(cB>st)F.put(cols[i],(st+cB)/2,y,0,cB-st,lh,hw*2)
   F.put(cols[i],cB,y,0,hw*R,lh,hw*R,'box',[0,PI/4,0])
  }
  const {hw,tip,st}=lay(n-1),cB=tip-hw,rt=min(.22,W*.06)
  F.put(0xd69a5c,(st+cB)/2,top+.03,0,cB-st-.1,.06,hw*2-.2,'box',null,{line:.015})
  F.put(0xd69a5c,cB,top+.03,0,(hw-.1)*R,.06,(hw-.1)*R,'box',[0,PI/4,0],{line:.015})
  for(const sd of [-1,1]){
   F.put(WOOD,(st+cB)/2,(top+H)/2,sd*(hw-rt/2),cB-st,H-top,rt)
   const ln=hw*R,m=hw/2-rt*.4
   F.put(WOOD,cB+m,(top+H)/2,sd*m,ln-rt*.6,H-top,rt,'box',[0,sd*PI/4,0])
  }
  F.put(WOOD,st+rt/2,(top+H)/2,0,rt,H-top,hw*2)
  // portholes along the dark top strake, both sides
  const sh=top*wt[n-1]/tw,py=ys[n-1]+sh/2,ps=min(sh*.8,.55)
  for(let u=st+1.2;u<cB-.3;u+=1.8)for(const sd of [-1,1]){
   F.put(GOLD,u,py,sd*(hw-ps*.1),ps,ps,ps,'ring',null,{line:.012})
   F.put(0x1c3550,u,py,sd*(hw-ps*.1),ps*.7,ps*.1,ps*.7,'hex',[PI/2,0,0],{line:0})
  }
  // skull and crossbones on the stern transom
  const ss=min(sh*.9,W*.18)
  F.put(WHITE,-L/2+.04,py+ss*.12,0,.06,ss*.7,ss*.65,'ball',null,{line:.012})
  for(const a of [-.7,.7])F.put(WHITE,-L/2+.03,py-ss*.2,0,.05,ss*.16,ss*1.2,'box',[a,0,0],{line:.012})
 },
 // Mast with yards, a striped sail with a skull badge, crow's nest, rigging and a skull flag. Everything wide sits
 // above 2.6 m; the sail spans across the nearest ship.
 mast(ctx,b,prop){
  const sh=near(ctx,b,'ship',20),dir=sh?((sh.w||0)>=(sh.d||0)?[1,0]:[0,1]):null
  const F=frame(ctx,b,dir||[1,0]),{L,W,H}=F,c=prop.color??WOOD2
  F.put(0x5b3a22,0,min(.3,H*.06),0,L,min(.6,H*.12),W,'tube')
  F.put(c,0,H*.48,0,L*.62,H*.96,W*.62,'tube')
  for(const y of [.25,.5])F.put(0x5b3a22,0,H*y,0,L*.7,.12,W*.7,'tube',null,{line:.015})
  const full=H>=4.6
  if(!full){F.put(DARK,0,H*.88,W*.25,L*.1,H*.18,W*.45,'box',null,{line:.015});return}
  const sw=W+2.6,y0s=max(2.8,H*.4),y1s=H*.72,sail=prop.sail??0xf6ecd2
  for(const y of [y0s,y1s])F.rodV(c,0,y,0,sw,.16,.16)
  F.put(sail,L*.12,(y0s+y1s)/2,0,.12,y1s-y0s-.12,sw-.3)
  for(const t of [.3,.7])F.put(RED,L*.12,y0s+(y1s-y0s)*t,0,.14,(y1s-y0s)*.12,sw-.3,'box',null,{line:0})
  const sy=(y0s+y1s)/2,sz=min(1.1,(y1s-y0s)*.55)
  for(const sd of [-1,1]){
   const u=L*.12+sd*.09
   F.put(DARK,u,sy,0,.04,sz*1.2,sz*1.2,'ball',null,{line:0})
   F.put(WHITE,u+sd*.02,sy+sz*.1,0,.04,sz*.55,sz*.5,'ball',null,{line:0})
   F.put(WHITE,u+sd*.02,sy-sz*.25,0,.04,sz*.15,sz*.3,'box',null,{line:0})
  }
  const ny=H*.84,nd=min(W+1.6,2.2)
  F.put(WOOD,0,ny,0,nd,.45,nd,'tube')
  F.put(0x5b3a22,0,ny+.24,0,nd*1.04,.08,nd*1.04,'tube',null,{line:.015})
  for(const sd of [-1,1]){
   const dv=sw/2-.1,dy=ny-.2-y1s,len=sqrt(dv*dv+dy*dy)
   F.put(0x5b3a22,0,(y1s+ny-.2)/2,sd*dv/2,.04,len,.04,'tube',[-sd*atan2(dv,dy),0,0],{line:.008})
  }
  F.put(DARK,0,H-.4,min(.55,W/2+.5),.04,.6,1.1,'box',null,{line:.015})
  F.put(WHITE,.03,H-.36,min(.55,W/2+.5),.03,.22,.2,'ball',null,{line:0})
  for(const a of [-.7,.7])F.put(WHITE,.03,H-.52,min(.55,W/2+.5),.03,.05,.36,'box',[a,0,0],{line:0})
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
  for(const u of [-.4,-.13,.13,.4])F.put(iron,u*L,bh/2,bv,L*.06,bh*1.01,bd*1.03,'box',null,{line:.015})
  F.put(GOLD,0,bh*.72,bv+bd/2,L*.1,bh*.26,.06,'box',null,{line:.015})
  const a=-.35,lt=min(.2,W*.12),hl=(H-bh)/cos(a)*.88
  const ext=hl/2*abs(sin(a))+lt/2*cos(a)
  const lv=max(bv-bd/2+hl/2*sin(a),-W/2+ext+.01)
  F.put(c,0,bh+hl/2*cos(a),lv,L*.86,hl,lt,'box',[a,0,0])
  F.put(iron,0,bh+hl/2*cos(a),lv,L*.06,hl*1.01,lt*1.05,'box',[a,0,0],{line:.012})
  F.put(GOLD,0,bh,bv,L*.8,H*.42,bd*.9,'ball')
  F.put(GOLD,0,H*.16,W*.3,L*.7,H*.32,W*.38,'ball')
  for(let i=0;i<6;i++){const u=(ctx.hash(b.x0,b.z0,i)-.5)*L*.8,v=W*(.2+ctx.hash(b.z0,b.x0,i)*.25)
   F.put(0xffd23c,u,H*.03,v,min(.22,L*.08),H*.04,min(.22,L*.08),'tube',null,{line:.01})}
  for(let i=0;i<3;i++)F.put([RED,0x2f7fe0,0x2fa860][i],(i-1)*L*.18,bh+H*.16,bv+W*.05*(i-1),H*.12,H*.12,H*.12,'star',null,{line:.012})
  F.put(0xffd23c,L*.15,H*.82,bv,H*.16,H*.08,H*.16,'tube',null,{line:.012})
  for(let i=0;i<4;i++){const t=i*PI/2;F.put(0xffd23c,L*.15+cos(t)*H*.06,H*.9,bv+sin(t)*H*.06,H*.04,H*.08,H*.04,'cone',null,{line:.008})}
 },
 barrel(ctx,b,prop){
  const F=frame(ctx,b),{L,W,H}=F,c=prop.color??0xb5793f,hoop=0x4a4f5c
  F.put(c,0,H*.25,0,L,H*.5,W,'taper')
  F.put(c,0,H*.75,0,L,H*.5,W,'taper',[PI,0,0])
  for(const y of [.12,.88]){const r=.38+.12*(y<.5?y:1-y)/.5
   F.put(hoop,0,H*y,0,L*min(1,2*r+.03),H*.06,W*min(1,2*r+.03),'tube',null,{line:.012})}
  for(const y of [.4,.6])F.put(hoop,0,H*y,0,L,H*.05,W,'tube',null,{line:.012})
  F.put(0xd69a5c,0,H*.995,0,L*.74,H*.01,W*.74,'tube',null,{line:.012})
  F.put(0x5b3a22,L*.18,H*.995,W*.1,L*.12,H*.01,W*.12,'tube',null,{line:.008})
 }
}
