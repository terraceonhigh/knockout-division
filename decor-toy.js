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
const shade=(c,k)=>((((c>>16)&255)*k)<<16)|((((c>>8)&255)*k)<<8)|((c&255)*k)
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
 // body inset a little so the wheels and bumpers own the box faces (no coplanar faces to z-fight)
 const wr=Math.min(ht*.42,ulen*.22),bodyY=yb+wr*.55,bw=vlen/2-Math.min(.06,vlen*.05),bl=ulen/2-Math.min(.07,ulen*.03)
 f.box(c,u-bl,u+bl,bodyY,yb+ht*.6,v-bw,v+bw)
 for(const a of [-1,1])f.box(STEEL,a>0?u+bl-.02:u-ulen/2,a>0?u+ulen/2:u-bl+.02,bodyY+.02,bodyY+ht*.14,v-bw*.92,v+bw*.92,{line:.015})
 f.box(c,u-ulen*(dir>0?.32:.18),u+ulen*(dir>0?.18:.32),yb+ht*.6,yb+ht,v-vlen*.42,v+vlen*.42)
 f.box(GLASS,u-ulen*(dir>0?.29:.15),u+ulen*(dir>0?.15:.29),yb+ht*.64,yb+ht*.93,v-vlen*.44,v+vlen*.44,{line:0})
 for(const s of [-1,1]){
  f.add(YEL,u+dir*(bl+.005),yb+ht*.45,v+s*vlen*.3,.04,ht*.12,vlen*.16,'box',null,{line:0})
  f.add(RED,u-dir*(bl+.005),yb+ht*.45,v+s*vlen*.32,.04,ht*.1,vlen*.12,'box',null,{line:0})
 }
 for(const a of [-1,1])for(const s of [-1,1]){
  // hub cap a standoff (1 cm) proud of the tyre's face; the tyre sits in from the box face to make room
  f.add(INK,u+a*ulen*.3,yb+wr/2,v+s*(vlen/2-vlen*.09-.02),wr,vlen*.18,wr,'cyl8',[PI/2,0,0],{line:.015})
  f.add(STEEL,u+a*ulen*.3,yb+wr/2,v+s*(vlen/2-.02),wr*.45,.02,wr*.45,'cyl8',[PI/2,0,0],{line:0})
 }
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
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??STONE,c2=shade(c,.8),acc=RED
  const e=Math.min(.35,W*.06),hu=L/2-e,hv=W/2-e,mh=Math.min(.9,h*.13),top=y1-mh
  const n=Math.max(2,Math.round((top-y0)/1.3)),s=(top-y0)/n
  // brick courses: the main colour and a darker shade of it, alternate courses set back a touch
  for(let k=0;k<n;k++){const i=k%2?.06:0;f.box(k%2?c2:c,-hu+i,hu-i,y0+k*s,y0+(k+1)*s,-hv+i,hv-i)}
  // corner piers, a touch proud of the courses
  const pc=Math.min(1.3,W*.24,L*.24)
  for(const su of [-1,1])for(const sv of [-1,1]){
   const u=su*(L/2-pc/2),v=sv*(W/2-pc/2)
   f.box(0xcfd7e4,u-pc/2,u+pc/2,y0,top+mh*.35,v-pc/2,v+pc/2)
   f.box(acc,u-pc/2,u+pc/2,top+mh*.35,y1,v-pc/2,v+pc/2,{line:.03})
  }
  crenels(f,0xcfd7e4,hu,hv,top,y1-.02,Math.min(.5,W*.1))// tops 2 cm under the pier caps they cross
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
  f.box(acc,-dw/2-.15,dw/2+.15,y0,y0+dh+.15,hv-.07,hv+.05,{line:.025})// back buried behind the set-back courses
  f.box(NAVY,-dw/2,dw/2,y0,y0+dh-dw/2,hv,hv+.09,{line:0})
  f.add(NAVY,0,y0+dh-dw/2,hv+.045,dw,.09,dw,'cyl8',[PI/2,0,0],{line:0})
  for(const s of [-1,1]){
   const u=s*(dw/2+Math.min(1,L*.14)),bh=Math.min(2.4,h*.3),by=y0+h*.45
   if(Math.abs(u)+.4>hu-pc*.5||by+bh/2>top)continue
   f.box(GOLD,u-.4,u+.4,by-bh/2,by+bh/2,hv,hv+.06,{line:.02})
   f.add(acc,u,by+bh*.1,hv+.08,.42,.42,.06,'star',null,{line:0})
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
  // same language as the keep: brick body in the castle colour, a stone coping band, stone-capped merlons
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xd8321f,bh=y0+h*.62
  f.box(c,-L/2,L/2,y0,bh-.1,-W/2*.86,W/2*.86)
  f.box(0xcfd7e4,-L/2,L/2,bh-.1,bh,-W/2,W/2)
  const n=Math.max(3,Math.round(L/.6)|1),s=L/n,cap=Math.min(.12,(y1-bh)*.3)
  for(let j=0;j<n;j+=2){
   f.box(c,-L/2+j*s,-L/2+(j+1)*s,bh,y1-cap,-W/2*.9,W/2*.9)
   f.box(0xcfd7e4,-L/2+j*s,-L/2+(j+1)*s,y1-cap,y1,-W/2*.9,W/2*.9,{line:.02})
  }
  for(let j=1;j<n;j+=2)for(const sv of [-1,1])slit(f,-L/2+(j+.5)*s,y0+h*.3,W/2*.86,sv,Math.min(.3,h*.25))
 },
 // Raised gate grille: a timber head beam, iron bars, cross rails, spikes at the bottom.
 portcullis(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x4a4f5c,sp=Math.min(.3,h*.22)
  // the head beam runs into the walls either side: a standoff under their tops and inside their faces
  f.box(WOOD,-L/2,L/2,y1-Math.min(.25,h*.2),y1-.01,-W/2+.01,W/2-.01)
  // bars only across the opening: the box runs into the jambs, and a bar there would lie on a jamb's outline
  const jl=L-2*Math.min(.3,L*.1),n=Math.max(3,Math.round(jl/.42)),s=jl/n,bt=Math.min(.12,s*.4)
  for(let j=0;j<n;j++){
   const u=-jl/2+s*(j+.5)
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
  // flies toward +x (or the box's long axis); flip:true flies it the other way (away from a wall or doorway)
  const sx=len/.75,dir=p.flip?-1:1
  for(const flip of [0,PI])f.add(c,dir*.25*sx,pb+ph/2,0,sx,ph/.866,1,'tri',[flip,dir<0?PI:0,0],{line:0})
 }),
 // Multi-storey toy car park. The box is solid, so the ground storey is closed (roller shutters, one striped
 // entrance on the +v face); upper decks are open round a dark core with low parapets and cars nosing out;
 // roof with parking bays, parked cars and a P sign. A big P banner hangs on the +u end. Faces never coincide.
 carpark(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xc9ced8,n=Math.max(2,Math.round(h/2.4)),s=h/n
  const cols=[RED,BLUE,YEL,GRN],t=.03,rd=.14,hl=L/2,hw=W/2,P=15,BL=ctx.BLANK??26
  const cs=Math.min(.4,W*.1),m=Math.max(2,Math.round(L/4.5)),bay=L/m,cr=Math.min(1.25,W*.3)
  const colU=j=>Math.max(-hl+cs/2,Math.min(hl-cs/2,-hl+j*bay))
  // a car seen along v, nose toward the sv face at vn (its rear may sink into the core)
  const swap={box:(c2,u0,u1,ya,yb,v0,v1,o)=>f.box(c2,v0,v1,ya,yb,u0,u1,o),
   add:(c2,u,y,v,lu,ly,lv,sh,r,o)=>f.add(c2,v,y,u,lv,ly,lu,sh,r&&r[0]?[0,0,PI/2]:r,o)}
  const parked=(u,yb,sv,vn,len,wid,ht,k)=>car(swap,pick(ctx,[RED,BLUE,YEL,GRN,ORANGE,PURPLE],u,k,sv),sv*(vn-len/2),yb,u,len,wid,ht,sv)
  for(let k=0;k<n;k++){
   const ya=y0+k*s,slab=Math.min(.3,s*.13),fl=ya+slab,top=k===n-1?y1-rd:ya+s,fc=cols[k%4],sh=top-fl
   f.box(c,-hl+t,hl-t,ya,fl,-hw+t,hw-t)
   f.box(fc,-hl,hl,ya+slab*.2,ya+slab*.85,-hw,hw,{line:.02})
   for(let j=0;j<=m;j++)for(const sv of [-1,1])f.box(STEEL,colU(j)-cs/2,colU(j)+cs/2,fl,top,sv>0?hw-cs:-hw,sv>0?hw:-hw+cs,{line:.02})
   if(k===0){
    // closed ground storey: shell, a roller shutter per bay (slats proud of it), striped entrance on +v
    f.box(0x8d96a0,-hl+t,hl-t,fl,top,-hw+t,hw-t,{line:.02})
    const shH=Math.min(sh-.15,2)
    for(let j=0;j<m;j++)for(const sv of [-1,1]){
     const u0=colU(j)+cs/2+.04,u1=colU(j+1)-cs/2-.04,ent=sv>0&&j===m-1,o=sv>0?hw:-hw
     f.box(ent?YEL:0xdfe3ea,u0,u1,fl,fl+shH,sv>0?hw-t:-hw,sv>0?hw:-hw+t,{line:.02})
     for(let y=fl+.25;y<fl+shH-.1;y+=.3)f.box(ent?0xc98a10:0xa9b0bb,u0+.04,u1-.04,y-.02,y+.02,sv>0?o-.002:o-.012,sv>0?o+.012:o+.002,{line:0})
     if(ent)for(let q=0,nq=Math.max(3,Math.round((u1-u0)/.4));q<nq;q++){
      const a=u0+(u1-u0)*q/nq,a2=a+(u1-u0)/nq
      f.box(q%2?INK:YEL,a,a2,fl+shH,Math.min(top-.02,fl+shH+.3),hw-t,hw+.012,{line:0})
     }
    }
    for(const su of [-1,1])f.box(0xdfe3ea,su>0?hl-t:-hl,su>0?hl:-hl+t,fl,fl+shH,-hw+cs+.04,hw-cs-.04,{line:.02})
    continue
   }
   // open deck: dark core, low parapet (outer face inset from the columns), white dashes, cars nosing out
   const ph=Math.min(.5,sh*.22),pt=Math.min(.18,cr*.2)
   f.box(0x3b4356,-hl+cr,hl-cr,fl,top,-hw+cr,hw-cr,{line:.02})
   for(const sv of [-1,1]){
    f.box(fc,-hl+t,hl-t,fl,fl+ph,sv>0?hw-t-pt:-hw+t,sv>0?hw-t:-hw+t+pt,{line:.02})
    f.box(fc,sv>0?hl-t-pt:-hl+t,sv>0?hl-t:-hl+t+pt,fl,fl+ph,-hw+t+pt,hw-t-pt,{line:.02})
    for(let u=-hl+.7;u<hl-.9;u+=1.4)f.box(WHITE,u,u+.55,fl+ph*.38,fl+ph*.62,sv>0?hw-t:-hw+t-.012,sv>0?hw-t+.012:-hw+t,{line:0})
   }
   const vn=hw-t-pt-.06,len=Math.min(1.7,cr-t-pt+.35),wid=Math.min(.95,bay*.38),ht=Math.min(.85,sh*.42)
   if(ht>.35)for(let j=0;j<m;j++)for(const sv of [-1,1])if(f.hash(j*7+k,sv*3+f.cx)<.65)parked(-hl+(j+.5)*bay,fl,sv,vn,len,wid,ht,k*10+j)
  }
  // P banner on the +u end, overhanging only when it hangs above head height
  const pb=y0+s+.32,ps=Math.min(1.5,W*.4,s*.7),out=pb>=y0+HI?.1:0
  f.box(0xffffff,hl-.12+out,hl-.04+out,pb,pb+ps,-ps/2,ps/2,{cells:[P,P,BL,BL,BL,BL],line:.04})
  f.box(BLUE,hl-.13+out,hl-.03+out,pb-.1,pb,-ps/2,ps/2,{line:.02})
  // roof: deck, low rim, bay lines, parked cars, a P sign on two legs (all inside the footprint)
  f.box(c,-hl,hl,y1-rd,y1,-hw,hw,{line:.02})
  for(const sv of [-1,1]){
   f.box(cols[n%4],-hl,hl,y1,y1+.22,sv>0?hw-.14:-hw,sv>0?hw:-hw+.14,{line:.02})
   f.box(cols[n%4],sv>0?hl-.14:-hl,sv>0?hl:-hl+.14,y1,y1+.22,-hw+.14,hw-.14,{line:.02})
  }
  const sw=Math.min(2.4,W*.5),sh2=Math.min(2,sw*.85),u=-hl+Math.min(L*.25,sw)
  for(let a=-hl+1.6;a<hl-.6;a+=1.5)if(Math.abs(a-u)>.8)for(const sv of [-1,1])f.box(WHITE,a-.05,a+.05,y1,y1+.012,sv>0?hw-1.6:-hw+.2,sv>0?hw-.2:-hw+1.6,{line:0})
  for(let a=-hl+1.6,i=0;a+1.5<hl-.6;a+=1.5,i++)if(Math.abs(a+.75-u)>1.6&&f.hash(i,f.cz)<.3){
   const sv=i%2?1:-1;parked(a+.75,y1,sv,hw-.3,Math.min(1.6,W*.36),Math.min(.95,1.1),Math.min(.8,s*.35),i)
  }
  for(const s2 of [-1,1])f.add(STEEL,u,y1+.6,s2*sw*.35,.12,1.2,.12,'cyl8',null,{line:.015})
  f.box(0xffffff,u-.1,u+.1,y1+1.2,y1+1.2+sh2,-sw/2,sw/2,{cells:[P,P,BL,BL,BL,BL],line:.04})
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
 // Car-wash lane (flat, walkable): wet grey strip, hazard edges, dashed centre line, soap puddles.
 washlane(ctx,b,p){
  const f=frame(ctx,b),{L,W,y0,y1}=f,e=Math.min(.22,W*.15),tp=y1+.01// stripes stand a standoff (1 cm) proud
  f.box(p.color??0x8494a8,-L/2,L/2,y0,y1,-W/2,W/2,{line:.015})
  for(const sv of [-1,1])for(let u=-L/2,j=0;u<L/2-1e-6;u+=.6,j++)f.box(j%2?INK:YEL,u,Math.min(L/2,u+.6),y1,tp,sv>0?W/2-e:-W/2,sv>0?W/2:-W/2+e,{line:0})
  for(let u=-L/2+.5;u<L/2-.8;u+=1.4)f.box(WHITE,u,u+.7,y1,tp,-.06,.06,{line:0})
  for(let k=0;k<Math.max(2,Math.round(L/3));k++){
   const u=-L/2+L*(k+.5)/Math.max(2,Math.round(L/3)),v=(f.hash(f.cx,k)-.5)*(W-2*e-.5),r=Math.min(.9,W*.45)*(.6+.4*f.hash(k,f.cz))
   f.add(0xcfeeff,u,tp+.004,v,r*1.4,.012,r,'cyl8',null,{line:0})// top 1 cm above the stripes
  }
 },
 // Paint can with drips, a lid rim, a bail handle and a puddle.
 paintcan:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??pick(ctx,[RED,BLUE,YEL,GRN,PURPLE],f.cx,f.cz)
  const D=r*.78,top=y0+h*.78
  f.add(c,0,y0+.02,0,r*.98,.04,r*.98,'cyl8',null,{line:0})
  f.add(0xd9dde4,0,(y0+top)/2,0,D,top-y0,D,'tube')
  f.add(c,0,y0+(top-y0)*.45,0,D+.02,(top-y0)*.5,D+.02,'tube',null,{line:0})
  f.add(0xb9bec8,0,top,0,D*1.04,.07,D*1.04,'cyl8',null,{line:.02})
  f.add(c,0,top+.04,0,D*.85,.02,D*.85,'cyl8',null,{line:0})
  for(let k=0;k<4;k++){
   // drips run down from under the lid rim (not up to the can's top, which they'd share)
   const a=k*1.6+.3,len=(top-y0)*(.25+f.hash(f.cx,k)*.5),t0=top-.045
   f.add(c,Math.cos(a)*D*.5,t0-len/2,Math.sin(a)*D*.5,D*.13,len,D*.13,'cyl8',null,{line:0})
   f.add(c,Math.cos(a)*D*.5,t0-len,Math.sin(a)*D*.5,D*.15,D*.13,.06,'pip',[0,PI/2-a,0],{line:0})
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
 // Giant teapot (landmark): a squat round belly wider than tall, white band and polka dots, a shallow lid with a
 // knob, an S-spout toward +u and a loop handle on -u. Proportions are clamped, never stretched to the box: a tall box
 // leaves headroom, a long box only lengthens spout and handle (up to half the belly), a low box squashes a little.
 teapot(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xff7fa6,lidC=0xffc6da,dotC=WHITE
  const foot=Math.min(.25,h*.07),D=Math.min(W,L/1.3,(h-foot)*1.3),R=D/2,bh=Math.min(D*.72,(h-foot)*.7)
  const bc=y0+foot+bh/2,reach=Math.max(0,Math.min((L-D)/2,R)),ln=Math.min(.035,D*.012)
  f.add(c,0,y0+foot/2,0,D*.58,foot,D*.58,'tube',null,{line:ln})
  f.add(c,0,bc,0,D,bh,D,'ball',null,{line:ln})
  f.add(dotC,0,bc,0,D*1.012,bh*.09,D*1.012,'tube',null,{line:0})
  // polka dots on the belly, two rows, facing out along the ellipsoid normal; none where spout and handle join
  for(const [la,n0] of [[.42,0],[-.4,.5]])for(let k=0;k<8;k++){
   const t=(k+n0)/8*PI*2+.2,cu=Math.cos(t),cv=Math.sin(t)
   if(Math.abs(cv)<.3)continue
   const cl=Math.cos(la),sl=Math.sin(la),nu=cl*cu/R,ny=sl/(bh/2),nv=cl*cv/R,nn=Math.hypot(nu,ny,nv)
   const s=D*.11*(1-Math.abs(sl)*.25)
   f.add(dotC,R*cl*cu+nu/nn*.02,bc+bh/2*sl+ny/nn*.02,R*cl*cv+nv/nn*.02,s,s,1,'pip',[-Math.asin(ny/nn),Math.atan2(nu,nv),0],{line:0})
  }
  // lid: rim where the belly is half as wide, a shallow dome, a round gold knob
  const yl=bc+bh/2-bh*.067,lh=Math.max(.02,Math.min(D*.14,(y1-yl)*.5)),k=Math.max(.02,Math.min(D*.15,(y1-yl-lh)/.9))
  f.add(c,0,yl,0,D*.53,Math.min(.1,bh*.05),D*.53,'tube',null,{line:ln})
  f.add(lidC,0,yl,0,D*.48,lh*2,D*.48,'ball',null,{line:ln})
  f.add(GOLD,0,yl+lh+k*.4,0,k,k,k,'ball8',null,{line:ln})
  if(reach<.1)return
  // spout: three straight tubes curving up toward +u; each tilted tube's bounds stay inside the box
  const t=Math.min(.55,D*.17),a0=[R*.72,bc-bh*.14],a1=[R+reach*.45,bc+bh*.02],a2=[R+reach*.8-t*.3,bc+bh*.26],a3=[R+reach-t*.6,bc+bh*.46]
  for(const [[u0,v0],[u1,v1],s] of [[a0,a1,1],[a1,a2,.86],[a2,a3,.74]]){
   const du=u1-u0,dy=v1-v0,len=Math.hypot(du,dy)
   f.add(c,(u0+u1)/2,(v0+v1)/2,0,t*s,len+t*s*.4,t*s,'cyl8',[0,0,Math.atan2(-du,dy)],{line:ln})
  }
  f.add(c,a3[0],a3[1]+t*.12,0,t*.95,t*.25,t*.95,'tube',null,{line:ln})
  f.add(INK,a3[0],a3[1]+t*.25,0,t*.55,.02,t*.55,'cyl8',null,{line:0})
  // handle: a loop on the -u side standing in the u-y plane, half buried in the belly
  const hu=Math.min(reach*2,bh*.85),hy=bh*.66
  f.add(c,-R-reach+hu/2,bc+bh*.05,0,hu,hy,Math.min(hu*.9,W),'ring',null,{line:ln})
 },
 // Giant teacup on a saucer, the teapot's set: white saucer, cup in p.color with white rim and dots, tea inside, a loop
 // handle toward +u. A long box holds a row of cups. Cup height is capped near its width so tall boxes leave headroom.
 teacup(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xff7fa6,n=Math.max(1,Math.round(L/W)),S=Math.min(W,L/n)
  const sh=Math.min(.12,h*.1),ch=Math.min(h-sh,S*1.1),cw=S*.66,ln=Math.min(.03,S*.02)
  for(let k=0;k<n;k++){
   const u=-L/2+(k+.5)*L/n,cy=y0+sh+ch/2,top=y0+sh+ch
   f.add(WHITE,u,y0+sh/2,0,S*.96,sh,S*.96,'tube',null,{line:ln})
   // closed taper a little short of the top, tea on it, a flat white torus as the rim (the tea shows through it)
   f.add(c,u,cy-ch*.03,0,cw*.99,ch*.94,cw*.99,'taper',null,{line:ln})
   f.add(0xa0582c,u,top-ch*.05,0,cw*.9,.03,cw*.9,'tube',null,{line:0})
   f.add(WHITE,u,top-ch*.04,0,cw*1.04,cw*1.04,.5,'ring',[PI/2,0,0],{line:ln})
   for(const a of [PI/2,PI*.9,-PI/2,-PI*.9,PI*1.1]){
    const nu=Math.cos(a),nv=Math.sin(a),r=cw*.44*1.02
    f.dot(WHITE,u+nu*r,cy-ch*.05,nv*r,cw*.2,nu,nv)
   }
   const hu=S*.3
   f.add(c,u+cw*.44+hu*.12,cy+ch*.02,0,hu,ch*.55,hu*.9,'ring',null,{line:ln})
  }
 },
 // Doll's dresser (kitchen hutch): mint cupboard base with two doors, a worktop, an open plate rack between full-depth
 // side panels under a pink cornice, plates standing on the shelves. Front faces +v (flip: -v).
 dresser(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x9fdcca,tr=0xff7fa6,s=p.flip?-1:1
  const B=(cc,u0,u1,ya,yb,v0,v1,o)=>f.box(cc,u0,u1,ya,yb,Math.min(s*v0,s*v1),Math.max(s*v0,s*v1),o)
  const yb=y0+Math.min(1,h*.42),sd=Math.min(.12,L*.05),cn=Math.min(.22,h*.08)
  B(c,-L/2,L/2,y0,yb,-W/2,W/2-.05)
  for(const k of [-1,1]){
   B(0xc8f0e4,k>0?L*.02:-L/2+sd,k>0?L/2-sd:-L*.02,y0+.1,yb-.1,W/2-.06,W/2-.01,{line:.012})
   f.dot(GOLD,k*L*.08,(y0+yb)/2,s*(W/2+.005),.12,0,s)
  }
  B(WOOD,-L/2,L/2,yb,yb+.08,-W/2,W/2,{line:.02})
  B(c,-L/2,L/2,yb+.08,y1-cn,-W/2,-W/2+.08)
  for(const k of [-1,1])B(c,k>0?L/2-sd:-L/2,k>0?L/2:-L/2+sd,yb+.08,y1-cn,-W/2,W/2)
  B(tr,-L/2,L/2,y1-cn,y1,-W/2,W/2,{line:.02})
  const top=y1-cn,ns=Math.max(1,Math.round((top-yb-.08)/.75)),gap=(top-yb-.08)/ns
  for(let j=0;j<ns;j++){
   const ys=yb+.08+j*gap
   if(j)B(WOOD,-L/2+sd,L/2-sd,ys-.03,ys+.03,-W/2+.08,W/2*.2,{line:.012})
   const pd=Math.min(.5,gap*.75),np=Math.max(1,Math.floor((L-2*sd)/(pd*1.15)))
   for(let k=0;k<np;k++){
    const u=-L/2+sd+(k+.5)*(L-2*sd)/np,v=-W/2+.12
    f.dot(WHITE,u,ys+.03+pd/2,s*v,pd,0,s,{line:.012})
    f.dot(k%2?tr:0x7fc8ff,u,ys+.03+pd/2,s*(v+.01),pd*.55,0,s)
   }
  }
 },
 // Tea table, the dolls' own set: a round table with a white cloth to the floor, a pink hem and scalloped edge, pink
 // cups on white saucers round a little iced cake. Everything stays under the box top.
 teatable(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xfff4f7,PINK=0xff7fa6,tt=y1-Math.min(.32,h*.3),tk=.07
  f.add(c,0,(y0+tt)/2,0,L*.95,tt-y0,W*.95,'tube')
  f.add(PINK,0,y0+(tt-y0)*.12,0,L*.95+.04,(tt-y0)*.12,W*.95+.04,'tube',null,{line:0})// hem proud of the (oval) cloth
  f.add(c,0,tt+tk/2,0,L,tk,W,'tube',null,{line:.03})
  const ne=Math.max(10,Math.round((L+W)*2.2))
  for(let k=0;k<ne;k++){const a=k/ne*PI*2;f.add(PINK,Math.cos(a)*L*.485,tt-.02,Math.sin(a)*W*.485,.22,.14,.22,'ball8',null,{line:0})}
  const top=tt+tk,room=y1-top,n=Math.max(3,Math.min(8,Math.round((L+W)/1.4))),k2=Math.min(1,W/2)
  for(let k=0;k<n;k++){
   const a=k/n*PI*2+.4,u=Math.cos(a)*L*.34,v=Math.sin(a)*W*.32
   f.add(WHITE,u,top+.02,v,.5*k2,.04,.5*k2,'cyl8',null,{line:.012})
   f.add(PINK,u,top+.04+Math.min(.2,room-.04)/2,v,.3*k2,Math.min(.2,room-.04),.3*k2,'taper',null,{line:.015})
  }
  const cr=Math.min(.8,W*.28),chh=Math.min(.18,room*.7)
  f.add(0xffe0a8,0,top+chh/2,0,cr,chh,cr,'tube',null,{line:.015})
  f.add(PINK,0,top+chh-.015,0,cr+.02,.05,cr+.02,'tube',null,{line:0})// icing 1 cm proud of the cake, top and side
  f.add(RED,0,top+chh+.04,0,.12,.1,.12,'ball8',null,{line:0})
 },
 // Toy kitchen stove: mint body, oven window, knob row, black burners, a backsplash with a clock. The air between the
 // cooktop and the box top holds a little pink kettle and a pan, so the box stays filled. Front faces +v (flip: -v).
 stove(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x8fd8c8,top=y0+Math.min(h*.72,1.05),bs=Math.min(.2,W*.18),s=p.flip?-1:1
  const B=(cc,u0,u1,ya,yb,v0,v1,o)=>f.box(cc,u0,u1,ya,yb,Math.min(s*v0,s*v1),Math.max(s*v0,s*v1),o)
  B(c,-L/2,L/2,y0,top-.06,-W/2,W/2-.04)
  B(0xe9fbf6,-L/2,L/2,top-.06,top,-W/2+bs,W/2)
  const oh=top-y0
  B(INK,-L*.32,L*.32,y0+oh*.12,y0+oh*.56,W/2-.06,W/2-.02,{line:0})
  B(0xffb36b,-L*.27,L*.27,y0+oh*.17,y0+oh*.51,W/2-.05,W/2-.01,{line:0})
  B(STEEL,-L*.25,L*.25,y0+oh*.64,y0+oh*.68,W/2-.05,W/2,{line:.012})
  for(let k=0;k<4;k++)f.add(pick(ctx,[RED,YEL,BLUE,GRN],k,f.cx),-L*.33+k*L*.22,y0+oh*.82,s*(W/2-.05),.14,.1,.14,'cyl8',[PI/2,0,0],{line:.012})
  for(const su of [-1,1])for(const sv of [-.2,.2])f.add(INK,su*L*.24,top+.01,s*sv*W,Math.min(.5,L*.2),.03,Math.min(.5,W*.3),'cyl8',null,{line:0})
  B(c,-L/2,L/2,top-.06,y1,-W/2,-W/2+bs)
  const cs=Math.min(.35,(y1-top)*.7)
  if(cs>.05)f.add(WHITE,0,(top+y1)/2,s*(-W/2+bs+.01),cs,cs,1,'pip',[0,s<0?PI:0,0],{line:0})
  // kettle on the front-left burner (a mini teapot, spout toward the middle), pan on the back-right one
  const kh=y1-top-.03
  if(kh>.2){
   const kl=Math.min(L*.4,kh*1.7),kd=Math.min(kl*.62,W*.42),ku=-L*.24,kv=s*.2*W
   const wx=f.X?f.cx+ku:f.cx-kv,wz=f.X?f.cz+kv:f.cz+ku,hx=(f.X?kl:kd)/2,hz=(f.X?kd:kl)/2
   decor.teapot(ctx,{x0:wx-hx,x1:wx+hx,z0:wz-hz,z1:wz+hz,y0:top,y1:top+kh},{color:0xff9ec8})
   const pr=Math.min(.5,L*.2,W*.3),pu=L*.24,pv=-s*.2*W
   // the pan sits on its burner, its outline a standoff off the cooktop
   f.add(STEEL,pu,top+.095,pv,pr,.14,pr,'tube',null,{line:.015})
   f.add(0x5b3a22,pu,top+.135,pv,pr*.86,.04,pr*.86,'tube',null,{line:0})
  }
 },
 // Rocket on its launch table: a hazard-striped table fills the footprint, then a fat striped body with portholes on
 // all four sides, a nose cone and four chunky diagonal fins reaching for the table's corners (overhang only up high).
 rocket(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0xf4f1e6,R=Math.min(L,W),tp=y0+Math.min(.8,h*.09),e=.04
  f.box(0x8a93a6,-L/2+e,L/2-e,y0,tp-.06,-W/2+e,W/2-e)// core: its top buried in the table slab
  f.box(0x6b7488,-L/2,L/2,tp-.12,tp,-W/2,W/2,{line:.025})
  // hazard band round the table sides: yellow/black blocks flush with the box faces
  for(const [len,onU] of [[L,true],[W,false]])for(const sd of [-1,1]){
   const n=Math.max(4,Math.round(len/.5)),s=(len-2*e)/n
   for(let j=0;j<n;j++){const a=-len/2+e+j*s,col=j%2?INK:YEL
    if(onU)f.box(col,a,a+s,y0+.12,tp-.18,sd>0?W/2-e:-W/2,sd>0?W/2:-W/2+e,{line:0})
    else f.box(col,sd>0?L/2-e:-L/2,sd>0?L/2:-L/2+e,y0+.12,tp-.18,a,a+s,{line:0})}
  }
  const D=R*.6,b0=tp,bodyTop=b0+(y1-b0)*.68,bh=bodyTop-b0
  f.add(c,0,(b0+bodyTop)/2,0,D,bh,D,'tube')
  for(const k of [.1,.5])f.add(RED,0,b0+bh*k,0,D*1.02,bh*.09,D*1.02,'tube',null,{line:0})
  f.add(RED,0,bodyTop+(y1-bodyTop)/2,0,D,y1-bodyTop,D,'cone')
  f.add(GOLD,0,bodyTop+.04,0,D*1.03,.12,D*1.03,'tube',null,{line:.02})
  // portholes on all four faces, staggered so each side reads as a face
  for(let q=0;q<4;q++){const nu=[1,0,-1,0][q],nv=[0,1,0,-1][q]
   for(const k of q%2?[.3,.72]:[.5,.86]){
    const y=b0+bh*k,r=Math.min(D*.24,bh*.09),u=nu*(D/2+.01),v=nv*(D/2+.01)
    f.add(STEEL,u,y,v,r*1.3,r*1.3,.35,'ring',[0,Math.atan2(nu,nv),0],{line:0})
    f.dot(GLASS,nu*(D/2+.03),y,nv*(D/2+.03),r,nu,nv)
   }}
  // fins: thick wedges on the diagonals, tall edge on the body; yawed bounds stay inside the footprint
  const fh=Math.min(bh*.36,3.2),ft=.3,root=D/2*.85,tip=(R/2)*Math.SQRT2-ft-.15,fl=Math.max(.3,tip-root),mid=root+fl/2
  for(let k=0;k<4;k++){const a=k*PI/2+PI/4,du=Math.cos(a),dv=Math.sin(a)
   f.add(RED,du*mid,b0+fh/2,dv*mid,ft,fh,fl,'wedge',[0,Math.atan2(-du,-dv),0],{line:.03})}
  // upper canards: wholly above 2.6, so these may overhang
  const cy=b0+bh*.62
  if(cy-.4>=y0+HI)for(const s of [-1,1])f.add(RED,s*(D/2+.4),cy-.4,0,.16,.8,.9,'wedge',[0,s>0?-PI/2:PI/2,0],{line:.025})
 },
 // Mission control desk: body, sloped button deck (a big red launch button at one end), two monitors with glowing
 // screens. Screens face +v (the operator's side) unless p.flip, so a desk against either wall can face the room.
 console(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??0x4f6488,dk=y0+h*.58,s=p.flip?-1:1
  const bx=(col,u0,u1,ya,yb,v0,v1,o)=>f.box(col,u0,u1,ya,yb,s>0?v0:-v1,s>0?v1:-v0,o)
  // body a standoff inside the kick strip (which wraps it 1 cm proud), the deck a standoff inside the body's ends
  bx(c,-L/2+.01,L/2-.01,y0,dk,-W/2+.01,W/2*.8)
  bx(0x2b3a8f,-L/2,L/2,y0,y0+.14,-W/2,W/2*.8+.01,{line:0})
  const a=.35,deckD=W*.62,dc=s*(W/2-deckD/2-.07),dy=dk+deckD*Math.sin(a)/2
  f.add(0x6f86b0,0,dy,dc,L-.04,.12,deckD*.95,'box',[s*a,0,0],{line:.025})
  const last=L/2-.55
  for(let k=0;k<Math.max(3,Math.round(L/.4));k++){
   const u=-L/2+.25+k*.4
   if(u>last-.2)break
   f.add(pick(ctx,[YEL,GRN,0x7fd6ff],k,f.cx),u,dy+.07,dc,.16,.06,.16,'cyl8',[s*a,0,0],{line:.012})
  }
  f.add(RED,last+.2,dy+.09,dc,.34,.12,.34,'cyl8',[s*a,0,0],{line:.02})
  const mw=Math.min(1.6,L*.42)
  for(const q of [-1,1]){
   const u=q*L*.24
   bx(0x2a3550,u-mw/2,u+mw/2,dk,y1,-W/2+.02,-W/2+.18)
   bx(0x7ef2c4,u-mw/2+.08,u+mw/2-.08,dk+.1,y1-.1,-W/2+.18,-W/2+.21,{line:0})
   for(let k=0;k<3;k++)bx(0x2f8a6c,u-mw/2+.16,u-mw/2+.16+(mw-.32)*(.4+.25*f.hash(u,k)),dk+.18+k*(y1-dk-.3)/3,dk+.22+k*(y1-dk-.3)/3,-W/2+.21,-W/2+.22,{line:0})
  }
 },
 // Planet on a short stand, with a tilted ring and a couple of craters.
 planet:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??0xff9d3c,D=Math.min(r*.7,h*.78),cy=y1-D/2
  f.add(STEEL,0,y0+.06,0,r*.5,.12,r*.5,'cyl8')
  f.add(STEEL,0,(y0+cy)/2,0,.12,cy-y0,.12,'cyl8',null,{line:.015})
  f.add(c,0,cy,0,D,D,D,'ball')
  f.add(0xffd76a,0,cy,0,r*.98,r*.98,Math.max(.6,D),'ring',[PI/2-.3,0,0],{line:.02})
  for(let k=0;k<3;k++){const a=k*2.1+.5;f.add(shade(c,.75),Math.cos(a)*D*.36,cy+(k-1)*D*.2,Math.sin(a)*D*.36,D*.22,D*.22,D*.22,'ball8',null,{line:0})}
 })
}
function coneAt(f,u,r,y0,y1,fh,c,space){
 const s=Math.min(r,space*.95)
 f.box(c,u-s/2,u+s/2,y0,y0+fh,-r/2,r/2,{line:.02})
 const D=s*.86,h=y1-y0-fh,yb=y0+fh
 f.add(c,u,yb+h/2,0,D,h,D,'cone')
 for(const k of [.35,.62])f.add(WHITE,u,yb+h*k,0,D*(1-k)*1.04,h*.11,D*(1-k)*1.04,'tube',null,{line:0})
}
