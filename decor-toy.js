// Landmark prop builders (docs/RENO.md). Each entry: (ctx,b,prop) draws prop kind into its collision box b.
// The box is the truth: below b.y0+2.6 every part stays inside it; only parts whose bottom is at or above that may
// overhang (by <= 1.5 m). Builders work in a run-local frame: u along the box's long side, v across it, so one
// builder serves both orientations. Low-poly shapes (cyl8, cone8, ball8, pip) for anything repeated.
const RED=0xe8402f,BLUE=0x2f7fe0,YEL=0xf2b51c,GRN=0x2fa860,ORANGE=0xff7d1f,PURPLE=0x9a52d0,INK=0x10131f,NAVY=0x162037
const WHITE=0xfff6e6,CREAM=0xffedbe,GOLD=0xffb923,STEEL=0x94abc1,WOOD=0xc98b52,GLASS=0x8fdcff,STONE=0xb9c4d6,STONE2=0xa1aec4
const HI=2.6,OVER=1.4
const PI=Math.PI

function frame(ctx,b){
 const w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0,X=w>=d,L=X?w:d,W=X?d:w,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,y0=b.y0
 // add(colour, u, y-centre, v, size u, size y, size v, shape, local [rx,ry,rz] (applied Z then X then Y), options)
 const add=(c,u,y,v,lu,ly,lv,shape='box',r=null,o)=>{
  const rx=r?.[0]||0,ry=(r?.[1]||0)+(X?0:-PI/2),rz=r?.[2]||0
  ctx.B.add(c,X?cx+u:cx-v,y,X?cz+v:cz+u,lu,ly,lv,shape,rx||ry||rz?[rx,ry,rz,'YXZ']:null,o)
 }
 // axis-aligned local box from corners
 const box=(c,u0,u1,ya,yb,v0,v1,o)=>add(c,(u0+u1)/2,(ya+yb)/2,(v0+v1)/2,u1-u0,yb-ya,v1-v0,'box',null,o)
 // how far a part whose bottom sits at y may poke out of the footprint
 const over=y=>y>=y0+HI-1e-6?OVER:0
 // flat round dot on a face: n = outward direction in the local frame (u,v); faces the side it sits on
 const dot=(c,u,y,v,r,nu,nv,o={line:0})=>add(c,u,y,v,r,r,1,'pip',[0,Math.atan2(nu,nv),0],o)
 return {X,L,W,h,cx,cz,y0,y1:b.y1,add,box,over,dot,hash:ctx.hash,B:ctx.B}
}
const pick=(ctx,a,...n)=>a[Math.floor(ctx.hash(...n)*a.length)]

// Battlements: alternating merlons along the four top edges of a rectangle, tops at yb.
function crenels(f,c,hu,hv,ya,yb,t){
 for(const [len,along] of [[hu*2,true],[hv*2,false]]){
  const n=Math.max(3,Math.round(len/1)|1),s=len/n
  for(let j=0;j<n;j+=2)for(const side of [-1,1]){
   const a=-len/2+j*s
   if(along)f.box(c,a,a+s,ya,yb,side>0?hv-t:-hv,side>0?hv:-hv+t)
   else f.box(c,side>0?hu-t:-hu,side>0?hu:-hu+t,ya,yb,a,a+s)
  }
 }
}
// Cross-shaped arrow slit on face side s of a body whose faces sit at v=±hv (or u=±hu when onU)
function slit(f,u,y,hv,s,sz,onU=false){
 const p=(s*(hv+.02)),k=sz
 if(onU){f.add(INK,p,y,u,.05,k,k*.2,'box',null,{line:0});f.add(INK,p,y+k*.1,u,.05,k*.18,k*.55,'box',null,{line:0})}
 else{f.add(INK,u,y,p,k*.2,k,.05,'box',null,{line:0});f.add(INK,u,y+k*.1,p,k*.55,k*.18,.05,'box',null,{line:0})}
}
function flag(f,u,v,ya,pole,c,flagW){
 f.add(STEEL,u,ya+pole/2,v,.12,pole,.12,'cyl8',null,{line:.02})
 f.add(GOLD,u,ya+pole+.08,v,.22,.22,.22,'ball8')
 const fh=Math.min(.9,pole*.35),fw=Math.min(flagW,.3+f.over(ya+pole-fh-.05))
 f.add(c,u+fw/2+.06,ya+pole-fh/2-.05,v,fw,fh,.05,'box',null,{line:.025})
 f.add(GOLD,u+fw/2+.06,ya+pole-fh/2-.05,v,fh*.4,fh*.4,.09,'star',null,{line:0})
}
// Car: body, cabin, windows, wheels, lights. Nose toward +u (dir -1 flips). Fits ulen x vlen x ht from yb.
function car(f,c,u,yb,v,ulen,vlen,ht,dir=1){
 const wr=Math.min(ht*.42,ulen*.22),bodyY=yb+wr*.55
 f.box(c,u-ulen/2,u+ulen/2,bodyY,yb+ht*.6,v-vlen/2,v+vlen/2)
 f.box(c,u-ulen*(dir>0?.32:.18),u+ulen*(dir>0?.18:.32),yb+ht*.6,yb+ht,v-vlen*.42,v+vlen*.42)
 f.box(GLASS,u-ulen*(dir>0?.29:.15),u+ulen*(dir>0?.15:.29),yb+ht*.64,yb+ht*.93,v-vlen*.44,v+vlen*.44,{line:0})
 for(const s of [-1,1])f.add(YEL,u+dir*(ulen/2+.005),yb+ht*.45,v+s*vlen*.3,.04,ht*.12,vlen*.16,'box',null,{line:0})
 for(const a of [-1,1])for(const s of [-1,1])f.add(INK,u+a*ulen*.3,yb+wr/2,v+s*(vlen/2-vlen*.09),wr,vlen*.18,wr,'cyl8',[PI/2,0,0],{line:.015})
}
// Domino slab standing across v: broad faces on ±v carry atlas pip cells.
function dominoSlab(ctx,f,u0,u1,ya,yb,v0,v1,k){
 const D=ctx.DOMINO??32,cell=D+(k%16),B=ctx.BLANK??26,body=k%16>=8?0x1d2030:0xfbf1d8
 f.box([body,body,body,body,0xffffff,0xffffff],u0,u1,ya,yb,v0,v1,{cells:[B,B,B,B,cell,cell],line:.035})
}

// Round pieces in a long box: a row of them, one per box width, so the row fills its box.
const tiled=fn=>(ctx,b,p)=>{
 const w=b.x1-b.x0,d=b.z1-b.z0,X=w>=d,n=Math.max(1,Math.round(Math.max(w,d)/Math.min(w,d)))
 if(n<2)return fn(ctx,b,p)
 for(let j=0;j<n;j++){const a=(X?b.x0:b.z0)+j*(X?w:d)/n,c=a+(X?w:d)/n;fn(ctx,X?{...b,x0:a,x1:c}:{...b,z0:a,z1:c},p)}
}
export const decor={
 // Castle keep: stacked block courses, proud corner piers, battlements, cross slits, arched door, banners and a flag.
 keep(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??STONE,acc=RED
  const e=Math.min(.35,W*.06),hu=L/2-e,hv=W/2-e,mh=Math.min(.9,h*.13),top=y1-mh
  const n=Math.max(2,Math.round((top-y0)/1.3)),s=(top-y0)/n
  for(let k=0;k<n;k++){const i=k%2?.06:0;f.box(k%2?STONE2:c,-hu+i,hu-i,y0+k*s,y0+(k+1)*s,-hv+i,hv-i)}
  // corner piers, a touch proud of the courses
  const pc=Math.min(1.3,W*.24,L*.24)
  for(const su of [-1,1])for(const sv of [-1,1]){
   const u=su*(L/2-pc/2),v=sv*(W/2-pc/2)
   f.box(0xcfd7e4,u-pc/2,u+pc/2,y0,top+mh*.35,v-pc/2,v+pc/2)
   f.box(acc,u-pc/2,u+pc/2,top+mh*.35,y1,v-pc/2,v+pc/2,{line:.03})
  }
  crenels(f,c,hu,hv,top,y1,Math.min(.5,W*.1))
  // cross slits: two rows on the back and the ends, one above the door
  const sz=Math.min(.9,h*.11)
  for(const fy of [.45,.72]){
   const y=y0+h*fy
   if(y+sz>top)continue
   for(const u of [-.2,.2])slit(f,u*L,y,hv,-1,sz)
   for(const s of [-1,1])slit(f,0,y,hu,s,sz,true)
   if(fy>.5)slit(f,0,y,hv,1,sz)
  }
  // arched door on the +v face, banners either side
  const dh=Math.min(2.4,h*.32),dw=Math.min(2,L*.26,dh)
  f.box(acc,-dw/2-.15,dw/2+.15,y0,y0+dh+.15,hv-.02,hv+.05,{line:.025})
  f.box(NAVY,-dw/2,dw/2,y0,y0+dh-dw/2,hv,hv+.09,{line:0})
  f.add(NAVY,0,y0+dh-dw/2,hv+.045,dw,.09,dw,'cyl8',[PI/2,0,0],{line:0})
  for(const s of [-1,1]){
   const u=s*(dw/2+Math.min(1,L*.14)),bh=Math.min(2.4,h*.3),by=y0+h*.45
   if(Math.abs(u)+.4>hu-pc*.5||by+bh/2>top)continue
   f.box(acc,u-.4,u+.4,by-bh/2,by+bh/2,hv,hv+.06,{line:.02})
   f.add(GOLD,u,by+bh*.1,hv+.08,.42,.42,.06,'star',null,{line:0})
  }
  flag(f,0,0,y1,Math.min(2.6,h*.4),acc,1.6)
 },
 // Small castle tower: round shaft, collar of crenels, cone roof, slits, a pennant.
 tower:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??STONE,D=Math.min(L,W),bodyTop=y0+h*.7
  f.add(c,0,(y0+bodyTop)/2,0,D*.86,bodyTop-y0,D*.86,'tube')
  for(const k of [.25,.5])f.add(STONE2,0,y0+h*k,0,D*.88,.08,D*.88,'tube',null,{line:0})
  f.add(0xcfd7e4,0,bodyTop-.15,0,D,.3,D,'tube')
  const ro=Math.min(D*1.15,D+2*f.over(bodyTop))
  f.add(RED,0,bodyTop+(y1-bodyTop)/2,0,ro,y1-bodyTop,ro,'cone')
  for(const s of [-1,1])slit(f,0,y0+h*.42,D*.43,s,Math.min(.6,h*.12))
  const pole=Math.min(1.2,h*.2)
  f.add(STEEL,0,y1+pole/2-.05,0,.08,pole,.08,'cyl8',null,{line:.015})
  f.add(YEL,.25,y1+pole-.2,0,.45,.3,.04,'box',null,{line:.02})
 }),
 // Low crenellated wall: base course, trim, merlons along the long side.
 battlement(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??STONE,bh=y0+h*.62
  f.box(c,-L/2,L/2,y0,bh-.1,-W/2*.86,W/2*.86)
  f.box(STONE2,-L/2,L/2,bh-.1,bh,-W/2,W/2)
  const n=Math.max(3,Math.round(L/.9)|1),s=L/n
  for(let j=0;j<n;j+=2)f.box(j%4?c:0xcfd7e4,-L/2+j*s,-L/2+(j+1)*s,bh,y1,-W/2*.9,W/2*.9)
  for(let j=1;j<n;j+=4)for(const sv of [-1,1])f.add(RED,-L/2+(j+.5)*s,y0+h*.35,sv*(W/2*.86+.02),s*.5,h*.22,.04,'box',null,{line:0})
 },
 // Raised gate grille: a timber head beam, iron bars, cross rails, spikes at the bottom.
 portcullis(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x4a4f5c,sp=Math.min(.3,h*.22)
  f.box(WOOD,-L/2,L/2,y1-Math.min(.25,h*.2),y1,-W/2,W/2)
  const n=Math.max(3,Math.round(L/.42)),s=L/n,bt=Math.min(.12,s*.4)
  for(let j=0;j<n;j++){
   const u=-L/2+s*(j+.5)
   f.box(c,u-bt/2,u+bt/2,y0+sp,y1-.05,-W/4,W/4,{line:.015})
   f.add(c,u,y0+sp/2,0,bt*1.4,sp,bt*1.4,'cone8',[PI,0,0],{line:.012})
  }
  for(const k of [.3,.62])f.box(c,-L/2+.02,L/2-.02,y0+sp+(h-sp)*k-.05,y0+sp+(h-sp)*k+.05,-W/2*.9,W/2*.9,{line:.015})
 },
 // Flag pole: base, pole, finial and a triangular pennant (flies out only up high).
 pennant:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W)
  f.add(STONE2,0,y0+Math.min(.2,h*.06),0,r,Math.min(.4,h*.12),r,'cyl8')
  f.add(STEEL,0,(y0+y1)/2,0,Math.min(.14,r*.5),h,Math.min(.14,r*.5),'cyl8',null,{line:.02})
  f.add(GOLD,0,y1-.1,0,Math.min(.24,r),Math.min(.24,r),Math.min(.24,r),'ball8')
  const ph=Math.min(1,h*.24),pb=y1-.2-ph,len=f.over(pb)?Math.min(1.5,f.over(pb)):r/2-.05,c=p.color??RED
  // 'tri' points +x: tip at +.5·sx, back edge at -.25·sx spanning ±.433·sy. Back edge on the pole, two faces.
  const sx=len/.75
  for(const flip of [0,PI])f.add(c,.25*sx,pb+ph/2,0,sx,ph/.866,1,'tri',[flip,0,0],{line:0})
 }),
 // Multi-storey toy car park: decks with coloured fascias, a dark core, parapets, cars peeking out, striped ramps, a P sign.
 carpark(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xc9ced8,n=Math.max(2,Math.round(h/2.4)),s=h/n
  const cols=[RED,BLUE,YEL,GRN],e=Math.min(.5,W*.1)
  for(let k=0;k<n;k++){
   const ya=y0+k*s,slab=Math.min(.35,s*.15),fc=cols[k%4]
   f.box(c,-L/2,L/2,ya,ya+slab,-W/2,W/2)
   f.box(fc,-L/2+.02,L/2-.02,ya+slab*.25,ya+slab*.85,-W/2-.0,W/2,{line:0})
   // dark, recessed storey core (the whole box is solid; this reads as shade, not an opening)
   f.box(0x4a5468,-L/2+e,L/2-e,ya+slab,ya+s,-W/2+e,W/2-e,{line:.02})
   // parapet along both long faces and the ends
   const ph=Math.min(.9,s*.38)
   for(const sv of [-1,1])f.box(fc,-L/2,L/2,ya+slab,ya+slab+ph,sv>0?W/2-e*.6:-W/2,sv>0?W/2:-W/2+e*.6)
   for(const su of [-1,1])f.box(fc,su>0?L/2-e*.6:-L/2,su>0?L/2:-L/2+e*.6,ya+slab,ya+slab+ph,-W/2,W/2)
   // stripes on the parapet: white dashes
   for(let u=-L/2+.8;u<L/2-.5;u+=1.6)for(const sv of [-1,1])f.box(WHITE,u,u+.6,ya+slab+ph*.4,ya+slab+ph*.6,sv*(W/2)-.01,sv*(W/2)+.01,{line:0})
   // columns
   const m=Math.max(2,Math.round(L/4.5)),cs=Math.min(.45,e*1.1)
   for(let j=0;j<=m;j++)for(const sv of [-1,1]){
    const u=Math.max(-L/2+cs/2,Math.min(L/2-cs/2,-L/2+j*L/m))
    f.box(STEEL,u-cs/2,u+cs/2,ya+slab,ya+s,sv>0?W/2-cs:-W/2,sv>0?W/2:-W/2+cs,{line:.02})
   }
   // cars nosing out of the core over the parapet
   const cl=Math.min(2.2,W*.36),cw=Math.min(1.2,L*.12),ch=Math.min(1.05,s*.45)
   for(const sv of [-1,1])for(const t of [-.3,.18]){
    const u=t*L+sv*.9,col=pick(ctx,[RED,BLUE,YEL,GRN,ORANGE,PURPLE],u,k,sv)
    if(ch<.4||Math.abs(u)+cw/2>L/2-cs)continue
    // car runs along v here, nose just short of the parapet face
    const v=sv*(W/2-.05-cl/2)
    f.box(col,u-cw/2,u+cw/2,ya+slab+ch*.15,ya+slab+ch*.6,v-cl/2,v+cl/2)
    f.box(col,u-cw*.42,u+cw*.42,ya+slab+ch*.6,ya+slab+ch,v-cl*.25-sv*cl*.05,v+cl*.25-sv*cl*.05)
    f.box(GLASS,u-cw*.44,u+cw*.44,ya+slab+ch*.64,ya+slab+ch*.93,v-cl*.2-sv*cl*.05,v+cl*.2-sv*cl*.05,{line:0})
    for(const su of [-1,1])f.add(YEL,u+su*cw*.3,ya+slab+ch*.45,v+sv*(cl/2+.005),cw*.16,ch*.12,.04,'box',null,{line:0})
   }
  }
  // ramp hint on the +u end: yellow/black chevrons climbing each storey
  for(let k=0;k<n-1;k++){
   const ya=y0+k*s,span=W-2*e-.3,a=Math.atan2(s*.6,span),len=span/Math.cos(a)-.25*Math.tan(a)
   for(const [dy,col] of [[0,YEL],[.3,INK]])f.add(col,L/2-.05,ya+s*.55+dy,0,.06,.22,len,'box',[k%2?a:-a,0,0],{line:0})
  }
  // roof: deck, P sign on two legs (inside the footprint)
  f.box(c,-L/2,L/2,y1-.1,y1,-W/2,W/2,{line:.02})
  const sw=Math.min(2.4,W*.5),sh=Math.min(2,sw*.85),u=-L/2+Math.min(L*.25,sw)
  for(const s2 of [-1,1])f.add(STEEL,u,y1+.6,s2*sw*.35,.12,1.2,.12,'cyl8',null,{line:.015})
  const P=15,BL=ctx.BLANK??26
  f.box(0xffffff,u-.1,u+.1,y1+1.2,y1+1.2+sh,-sw/2,sw/2,{cells:[P,P,BL,BL,BL,BL],line:.04})
  f.box(BLUE,u-.13,u+.13,y1+1.2-.08,y1+1.2,-sw/2,sw/2,{line:.02})
 },
 // Toy car (cover).
 car(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0}=f
  car(f,p.color??pick(ctx,[RED,BLUE,YEL,GRN,ORANGE],f.cx,f.cz),0,y0,0,L,W,h,f.hash(f.cx,f.cz)<.5?1:-1)
 },
 // Traffic cone: square foot, orange cone, two white bands.
 cone(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??ORANGE,fh=Math.min(.12,h*.12)
  if(L>W*1.6){// a long box: a row of cones
   const n=Math.max(1,Math.round(L/(W*1.2)))
   for(let j=0;j<n;j++){const u=-L/2+L/n*(j+.5);coneAt(f,u,r,y0,y1,fh,c,L/n)}
   return
  }
  coneAt(f,0,r,y0,y1,fh,c,L)
 },
 // Car-wash brush: steel frame, fat blue bristle drum in bands, soap blobs.
 brush(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x3fa0ff,pt=Math.min(.16,L*.08)
  for(const s of [-1,1])f.box(STEEL,s>0?L/2-pt:-L/2,s>0?L/2:-L/2+pt,y0,y1,-pt/2,pt/2,{line:.02})
  f.box(STEEL,-L/2,L/2,y1-pt,y1,-pt/2,pt/2,{line:.02})
  const D=Math.min(L-2*pt-.08,W),ya=y0+Math.min(.25,h*.08),yb=y1-pt-.08,n=Math.max(3,Math.round((yb-ya)/.45)),s=(yb-ya)/n
  f.add(STEEL,0,(ya+y1)/2,0,.12,y1-ya,.12,'cyl8',null,{line:.015})
  for(let k=0;k<n;k++)f.add(k%2?0x7cc4ff:c,0,ya+s*(k+.5),0,D*(k%2?.92:1),s*.96,D*(k%2?.92:1),'cyl8',null,{line:k%2?0:.03})
  for(let k=0;k<2;k++){
   const a=k*1.7+f.hash(f.cx,k)*.5,r=D*.42,y=ya+(yb-ya)*(.2+.2*k)
   f.add(WHITE,Math.cos(a)*r,y,Math.sin(a)*r,D*.18,D*.14,D*.18,'ball8',null,{line:0})
  }
 },
 // Paint can with drips, a lid rim, a bail handle and a puddle.
 paintcan:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??pick(ctx,[RED,BLUE,YEL,GRN,PURPLE],f.cx,f.cz)
  const D=r*.78,top=y0+h*.78
  f.add(c,0,y0+.02,0,r*.98,.04,r*.98,'cyl8',null,{line:0})
  f.add(0xd9dde4,0,(y0+top)/2,0,D,top-y0,D,'tube')
  f.add(c,0,y0+(top-y0)*.45,0,D*1.02,(top-y0)*.5,D*1.02,'tube',null,{line:0})
  f.add(0xb9bec8,0,top,0,D*1.04,.07,D*1.04,'cyl8',null,{line:.02})
  f.add(c,0,top+.04,0,D*.85,.02,D*.85,'cyl8',null,{line:0})
  for(let k=0;k<4;k++){
   const a=k*1.6+.3,len=(top-y0)*(.25+f.hash(f.cx,k)*.5)
   f.add(c,Math.cos(a)*D*.5,top-len/2,Math.sin(a)*D*.5,D*.13,len,D*.13,'cyl8',null,{line:0})
   f.add(c,Math.cos(a)*D*.5,top-len,Math.sin(a)*D*.5,D*.15,D*.13,.06,'pip',[0,PI/2-a,0],{line:0})
  }
  // bail handle arcing over the lid, inside the footprint
  const hh=Math.min(y1-top,D*.5)
  if(hh>.08)f.add(STEEL,0,top,0,D*.95,hh*2,D*.4,'ring',null,{line:.015})
 }),
 // Free-standing giant domino (cover): pips and centre line from the atlas on both broad faces.
 domino(ctx,b,p){
  const f=frame(ctx,b),{L,W,y0,y1}=f
  dominoSlab(ctx,f,-L/2,L/2,y0,y1,-W/2,W/2,Math.floor(f.hash(f.cx,f.cz)*16))
 },
 // Giant teapot: foot, polka-dot belly, lid and knob, S-ish spout, loop handle.
 teapot(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xff7fa6,dotC=WHITE
  const D=Math.min(W*.96,L*.62),foot=Math.min(.3,h*.06),bh=(h-foot)*.66,bc=y0+foot+bh/2
  f.add(c,0,y0+foot/2,0,D*.62,foot,D*.62,'tube')
  f.add(c,0,bc,0,D,bh,D,'ball')
  f.add(dotC,0,bc,0,D*1.005,bh*.08,D*1.005,'tube',null,{line:0})
  // polka dots on the belly surface, facing out
  for(let k=0;k<18;k++){
   const t=k*2.4+.4,ph=((k%3)-1)*.48,nx=Math.cos(ph)*Math.cos(t),ny=Math.sin(ph),nz=Math.cos(ph)*Math.sin(t)
   const nu=nx/(D/2),nv=nz/(D/2),nn=Math.hypot(nu,ny/(bh/2)*0,nv)||1
   const pu=nx*D/2*1.01,pv=nz*D/2*1.01,py=bc+ny*bh/2*1.01
   if(Math.abs(ny)>.6)continue
   f.add(dotC,pu,py,pv,D*.13,D*.13*(1-Math.abs(ny)*.3),1,'pip',[-Math.asin(ny*.6),Math.atan2(nu/nn,nv/nn),0],{line:0})
  }
  // lid + knob up to the top of the box
  const lt=bc+bh*.42,lh=(y1-lt)*.5
  f.add(0xffd0de,0,lt+lh/2,0,D*.55,lh,D*.55,'ball')
  f.add(c,0,lt+lh*.15,0,D*.6,.08,D*.6,'tube',null,{line:.02})
  f.add(GOLD,0,y1-(y1-lt-lh*.8)/2,0,Math.min(D*.2,y1-lt-lh*.8),y1-lt-lh*.8,Math.min(D*.2,y1-lt-lh*.8),'ball8')
  // spout: two straight tubes rising toward +u, inset so their tilted bounds stay in the box
  const room=L/2-D/2,st=Math.min(.42,D*.2)
  if(room>.25){
   const a0=[D*.38,bc-bh*.05],a1=[D/2+room*.45,bc+bh*.25],a2=[L/2-st*.75,bc+bh*.48]
   for(const [[u0,yy0],[u1,yy1],k] of [[a0,a1,1],[a1,a2,.8]]){
    const du=u1-u0,dy=yy1-yy0,len=Math.hypot(du,dy)
    f.add(c,(u0+u1)/2,(yy0+yy1)/2,0,st*k,len,st*k,'cyl8',[0,0,Math.atan2(-du,dy)],{line:.03})
   }
   f.add(c,a2[0],a2[1]+.05,0,st*1.1,.12,st*1.1,'cyl8',null,{line:.02})
   // handle: a torus loop on the -u side, standing in the u-y plane
   const hs=Math.min(room*2-.1,bh*.6)
   f.add(c,-D/2+.04,bc+bh*.08,0,hs,bh*.55,Math.min(1.6,W*.5),'ring',null,{line:.03})
  }
 },
 // Tea table: round-ish top over a draped cloth, cups and saucers kept under the box top.
 teatable(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xfff0f4,tt=y1-Math.min(.28,h*.3)
  f.add(c,0,(y0+tt)/2,0,L*.97,tt-y0,W*.97,'tube')
  f.add(0xff8fb0,0,y0+(tt-y0)*.15,0,L*.985,(tt-y0)*.14,W*.985,'tube',null,{line:0})
  f.add(WOOD,0,tt-.04,0,L,.08,W,'tube',null,{line:.03})
  const n=Math.max(2,Math.min(6,Math.round(L/1.1)))
  for(let k=0;k<n;k++){
   const a=k/n*PI*2+.3,u=Math.cos(a)*L*.32,v=Math.sin(a)*W*.3,cc=pick(ctx,[0x7fc8ff,0xffd36b,0xa8e6a0,0xff9db8],k,f.cx)
   const k2=Math.min(1,W/1.6)
   f.add(WHITE,u,tt+.02,v,.42*k2,.04,.42*k2,'cyl8',null,{line:.012})
   f.add(cc,u,tt+Math.min(.13,(y1-tt)/2),v,.24*k2,Math.min(.22,y1-tt-.02),.24*k2,'cyl8',null,{line:.015})
  }
  f.add(0xff7fa6,0,tt+Math.min(.12,(y1-tt)/2),0,Math.min(.9,W*.3),Math.min(.2,y1-tt-.02),Math.min(.9,W*.3),'ball8',null,{line:.02})
 },
 // Toy kitchen stove: mint body, oven window, knob row, black burners, a backsplash with a clock.
 stove(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x8fd8c8,top=y0+h*.78,bs=Math.min(.2,W*.18)
  f.box(c,-L/2,L/2,y0,top,-W/2,W/2-.04)
  f.box(0xe9fbf6,-L/2,L/2,top-.06,top,-W/2,W/2)
  f.box(INK,-L*.32,L*.32,y0+h*.12,y0+h*.5,W/2-.06,W/2-.02,{line:0})
  f.box(0xffb36b,-L*.27,L*.27,y0+h*.16,y0+h*.46,W/2-.05,W/2-.01,{line:0})
  f.box(STEEL,-L*.25,L*.25,y0+h*.55,y0+h*.58,W/2-.05,W/2,{line:.012})
  for(let k=0;k<4;k++)f.add(pick(ctx,[RED,YEL,BLUE,GRN],k,f.cx),-L*.33+k*L*.22,y0+h*.67,W/2-.05,.14,.1,.14,'cyl8',[PI/2,0,0],{line:.012})
  for(const su of [-1,1])for(const sv of [-.2,.2])f.add(INK,su*L*.24,top+.01,sv*W,Math.min(.5,L*.2),.03,Math.min(.5,W*.3),'cyl8',null,{line:0})
  f.box(c,-L/2,L/2,top,y1,-W/2,-W/2+bs)
  f.add(WHITE,0,(top+y1)/2,-W/2+bs+.01,Math.min(.35,(y1-top)*.7),Math.min(.35,(y1-top)*.7),1,'pip',null,{line:0})
 },
 // Rocket on its pad: hazard-ringed pad, striped body with portholes, nose cone, four fins (out past the box only up high).
 rocket(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xf4f1e6,R=Math.min(L,W),pad=Math.min(.35,h*.06)
  f.box(0x8a93a6,-L/2,L/2,y0,y0+pad,-W/2,W/2)
  for(let k=0;k<12;k++){const a=k/12*PI*2;f.add(k%2?INK:YEL,Math.cos(a)*R*.42,y0+pad+.01,Math.sin(a)*R*.42,R*.06,.03,R*.18,'box',[0,-a,0],{line:0})}
  const D=R*.46,bodyTop=y0+pad+(h-pad)*.7
  f.add(c,0,(y0+pad+bodyTop)/2,0,D,bodyTop-y0-pad,D,'tube')
  for(const k of [.12,.55])f.add(RED,0,y0+pad+(bodyTop-y0-pad)*k,0,D*1.02,(h-pad)*.06,D*1.02,'tube',null,{line:0})
  f.add(RED,0,bodyTop+(y1-bodyTop)/2,0,D,y1-bodyTop,D,'cone')
  f.add(GOLD,0,bodyTop+.04,0,D*1.03,.1,D*1.03,'tube',null,{line:.02})
  // portholes on both v faces
  for(const s of [-1,1])for(const k of [.4,.7,.88]){
   const y=y0+pad+(bodyTop-y0-pad)*k,r=Math.min(D*.32,(h-pad)*.08)
   f.add(STEEL,0,y,s*(D/2+.01),r*1.25,r*1.25,1.2,'ring',null,{line:0})
   f.dot(GLASS,0,y,s*(D/2+.02),r,0,s)
  }
  // fins: root on the body; the part below 2.6 stays inside the footprint
  const fb=y0+pad,fh=Math.min((h-pad)*.32,3.4),reach=Math.min(R/2-D/2-.05,99)
  for(let k=0;k<4;k++){
   const a=k*PI/2+PI/4,du=Math.cos(a),dv=Math.sin(a),len=Math.max(.2,(R/2)*Math.SQRT2*.92-D/2)
   // diagonal fins (toward the corners) get more room; keep their yawed bounds inside by insetting
   const fl=Math.min(len,reach*Math.SQRT2*.9+.01),mid=D/2*.9+fl/2
   f.add(RED,du*mid,fb,dv*mid,.14,fh,fl,'wedge',[0,Math.atan2(-du,-dv),0],{line:.03})
  }
  // upper canards: wholly above 2.6, so these may overhang
  const cy=y0+pad+(bodyTop-y0-pad)*.62
  if(cy-.4>=y0+HI)for(const s of [-1,1])f.add(RED,s*(D/2+.4),cy-.4,0,.12,.8,.9,'wedge',[0,s>0?-PI/2:PI/2,0],{line:.025})
 },
 // Mission control desk: body, sloped button deck, two monitors with glowing screens.
 console(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x4f6488,dk=y0+h*.58
  f.box(c,-L/2,L/2,y0,dk,-W/2,W/2*.8)
  f.box(0x34466a,-L/2,L/2,y0,y0+.12,-W/2,W/2*.8+.01,{line:0})
  const a=.35,deckD=W*.62,dc=W/2-deckD/2-.05
  f.add(0x6f86b0,0,dk+deckD*Math.sin(a)/2,dc-.02,L,.12,deckD*.95,'box',[a,0,0],{line:.025})
  for(let k=0;k<Math.max(3,Math.round(L/.4));k++){
   const u=-L/2+.25+k*.4
   if(u>L/2-.2)break
   f.add(pick(ctx,[RED,YEL,GRN,0x7fd6ff],k,f.cx),u,dk+deckD*Math.sin(a)/2+.07,dc-.02,.16,.06,.16,'cyl8',[a,0,0],{line:.012})
  }
  const mw=Math.min(1.6,L*.42)
  for(const s of [-1,1]){
   const u=s*L*.24
   f.box(0x2a3550,u-mw/2,u+mw/2,dk,y1,-W/2,-W/2+.18)
   f.box(0x7ef2c4,u-mw/2+.08,u+mw/2-.08,dk+.1,y1-.1,-W/2+.18,-W/2+.21,{line:0})
   for(let k=0;k<3;k++)f.box(0x2f8a6c,u-mw/2+.16,u-mw/2+.16+(mw-.32)*(.4+.25*f.hash(u,k)),dk+.18+k*(y1-dk-.3)/3,dk+.22+k*(y1-dk-.3)/3,-W/2+.21,-W/2+.22,{line:0})
  }
 },
 // Planet on a short stand, with a tilted ring and a couple of craters.
 planet:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??0xff9d3c,D=Math.min(r*.7,h*.78),cy=y1-D/2
  f.add(STEEL,0,y0+.06,0,r*.5,.12,r*.5,'cyl8')
  f.add(STEEL,0,(y0+cy)/2,0,.12,cy-y0,.12,'cyl8',null,{line:.015})
  f.add(c,0,cy,0,D,D,D,'ball')
  f.add(0xffd76a,0,cy,0,r*.98,r*.98,Math.max(.6,D),'ring',[PI/2-.3,0,0],{line:.02})
  for(let k=0;k<3;k++){const a=k*2.1+.5;f.add(0xd9702a,Math.cos(a)*D*.36,cy+(k-1)*D*.2,Math.sin(a)*D*.36,D*.22,D*.22,D*.22,'ball8',null,{line:0})}
 })
}
function coneAt(f,u,r,y0,y1,fh,c,space){
 const s=Math.min(r,space*.95)
 f.box(c,u-s/2,u+s/2,y0,y0+fh,-r/2,r/2,{line:.02})
 const D=s*.86,h=y1-y0-fh,yb=y0+fh
 f.add(c,u,yb+h/2,0,D,h,D,'cone')
 for(const k of [.35,.62])f.add(WHITE,u,yb+h*k,0,D*(1-k)*1.04,h*.11,D*(1-k)*1.04,'tube',null,{line:0})
}
