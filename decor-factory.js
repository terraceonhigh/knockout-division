// Toy Factory landmark builders (docs/RENO.md): the moulding press, the Paint Shop (half-painted giant robot, spray
// arms, drying racks, paint vats), the Packing Room (walls of stacked toy totes, cartons, a giant tape
// gun, the shrink-wrap tunnel hood), the QC station with its REJECT stamp, warehouse shelves of loose robot parts,
// parts bins, parts crates and delivery trucks. Same contract as decor-toy.js: the collision box is the truth, and
// below b.y0+2.6 every part stays inside it.
// rigs() adds the moving parts (the press ram and the QC stamp head) as separate meshes. Their motion is purely
// visual (the solid box never changes) and update(dt) returns a 'thump' event at each impact for main.js to play.
const INK=0x10131f,GREY=0x8d96a0,LIGHT=0xc3cbd6,DARK=0x4a5262,YEL=0xffc61a,BLUE=0x2f6fb5,BLUE2=0x5c95d6,RED=0xe8402f
const ORANGE=0xff7d1f,GRN=0x2fa860,PINK=0xff6fae,CYAN=0x62dbff,PURPLE=0x9a52d0,WHITE=0xfff6e6,CARD=0xc8955a
const CARD2=0xa8763f,TAPE=0xe8c27e,STEEL=0x94abc1,GLASS=0xbfeaff,GOLD=0xffb923,WOOD=0xc98b52,PRIMER=0xb7bcc4
const HI=2.6,OVER=1.4,PI=Math.PI
const TOYS=[RED,BLUE,YEL,GRN,PURPLE,ORANGE,PINK]
// Atlas cells for letters (mesh.js: 0-25 are A-Z, 26 is blank white).
const BLANK=26,letter=ch=>ch.charCodeAt(0)-65

function frame(ctx,b){
 const w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0,X=w>=d,L=X?w:d,W=X?d:w,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,y0=b.y0
 // add(colour, u, y-centre, v, size u, size y, size v, shape, local [rx,ry,rz], options); u runs along the long side
 const add=(c,u,y,v,lu,ly,lv,shape='box',r=null,o)=>{
  const rx=r?.[0]||0,ry=(r?.[1]||0)+(X?0:-PI/2),rz=r?.[2]||0
  ctx.B.add(c,X?cx+u:cx-v,y,X?cz+v:cz+u,lu,ly,lv,shape,rx||ry||rz?[rx,ry,rz,'YXZ']:null,o)
 }
 const box=(c,u0,u1,ya,yb,v0,v1,o)=>add(c,(u0+u1)/2,(ya+yb)/2,(v0+v1)/2,u1-u0,yb-ya,v1-v0,'box',null,o)
 const dot=(c,u,y,v,r,nu,nv,o={line:0})=>add(c,u,y,v,r,r,1,'pip',[0,Math.atan2(nu,nv),0],o)
 // world direction (dx,dz) -> local (du,dv)
 const local=(dx,dz)=>X?[dx,dz]:[dz,-dx]
 return {X,L,W,h,cx,cz,y0,y1:b.y1,add,box,dot,local,hash:ctx.hash}
}
const pick=(ctx,a,...n)=>a[Math.floor(ctx.hash(...n)*a.length)]
// Round pieces in a long box: one per box width (as decor-toy's tiled).
const tiled=fn=>(ctx,b,p)=>{
 const w=b.x1-b.x0,d=b.z1-b.z0,X=w>=d,n=Math.max(1,Math.round(Math.max(w,d)/Math.min(w,d)))
 if(n<2)return fn(ctx,b,p)
 for(let j=0;j<n;j++){const a=(X?b.x0:b.z0)+j*(X?w:d)/n,c=a+(X?w:d)/n;fn(ctx,X?{...b,x0:a,x1:c}:{...b,z0:a,z1:c},p)}
}
// Yellow/black hazard checker along u on a face at v (thin plates), from u0 to u1, ya..yb.
function hazard(f,u0,u1,ya,yb,v,n=Math.max(2,Math.round((u1-u0)/.35))){
 const s=(u1-u0)/n
 for(let i=0;i<n;i++)f.box(i%2?INK:YEL,u0+i*s,u0+(i+1)*s,ya,yb,v-.015,v+.015,{line:0})
}
// A toy robot figure standing at (u, yb, v), s tall, facing ±v. paint: colour of its painted (-u) half, or null for a
// whole-colour robot of `body`. Arms hang at its sides; eyes on the face toward `face` (+1/-1 on v, 0 both).
function robot(f,u,yb,v,s,body,paint=null,face=0,fat=1){
 const w=s*.5*fat,d=s*.32,leg=s*.3,tor=s*.36,hd=s*.26,c0=paint??body,c1=paint?PRIMER:body
 for(const k of [-1,1])f.box(k<0?c0:c1,u+k*w*.28-w*.13,u+k*w*.28+w*.13,yb,yb+leg,v-d*.4,v+d*.4,{line:.012})
 // torso and head split down the middle: painted half and bare primer half
 f.box(c0,u-w/2,u,yb+leg,yb+leg+tor,v-d/2,v+d/2,{line:.015});f.box(c1,u,u+w/2,yb+leg,yb+leg+tor,v-d/2,v+d/2,{line:.015})
 const hy=yb+leg+tor+s*.03
 f.box(c0,u-w*.36,u,hy,hy+hd,v-d*.45,v+d*.45,{line:.015});f.box(c1,u,u+w*.36,hy,hy+hd,v-d*.45,v+d*.45,{line:.015})
 // arms hang 2.5 cm off the torso: clear of its outline, and theirs clear of its sides, by a standoff
 for(const k of [-1,1])f.box(k<0?c0:c1,u+k*(w/2+.025+w*.08)-w*.08,u+k*(w/2+.025+w*.08)+w*.08,yb+leg+tor*.15,yb+leg+tor*.95,v-d*.25,v+d*.25,{line:.01})
 f.add(GOLD,u,hy+hd+s*.04,v,s*.07,s*.07,s*.07,'ball8',null,{line:.008})
 for(const sv of face?[face]:[-1,1]){
  const fv=v+sv*(d*.45+.006)
  for(const k of [-1,1])f.add(WHITE,u+k*w*.13,hy+hd*.58,fv,hd*.3,hd*.3,1,'pip',[0,sv>0?0:PI,0],{line:0})
  for(const k of [-1,1])f.add(INK,u+k*w*.13,hy+hd*.58,fv+sv*.004,hd*.13,hd*.13,1,'pip',[0,sv>0?0:PI,0],{line:0})
  f.box(INK,u-w*.12,u+w*.12,hy+hd*.18,hy+hd*.26,fv-.004,fv+.004,{line:0})
  // chest light
  f.add(paint?YEL:WHITE,u,yb+leg+tor*.6,v+sv*(d/2+.006),tor*.3,tor*.3,1,'pip',[0,sv>0?0:PI,0],{line:0})
 }
}
// A stacking tote: a coloured plastic bin under a rim lip, with a blank white label plate on each long face. Plain
// factory stock, no printed box art. The body stands 2 cm up and 5 cm in, so its outline clears the lip and the tote
// below by a standoff; the label stands proud of the body's outline.
function toyBox(ctx,f,u0,u1,ya,yb,v0,v1,c,k){
 const e=.05,lip=Math.min(.09,(yb-ya)*.15)
 f.box(c,u0+e,u1-e,ya+.02,yb-lip,v0+e,v1-e,{line:.025})
 f.box(c,u0,u1,yb-lip,yb,v0,v1,{line:.015})
 const lu=u1-u0,h=yb-lip-ya
 if(h<.3||lu<.4)return
 for(const s of [-1,1]){
  const v=s>0?v1:v0
  f.box(WHITE,u0+lu*.3,u1-lu*.3,ya+h*.45,ya+h*.75,s>0?v-e:v+.01,s>0?v-.01:v+e,{line:0})
 }
}
// Plain shipping carton with a tape strip over the top and down both ends, and printed up-arrows.
function carton(f,u0,u1,ya,yb,v0,v1){
 f.box(CARD,u0,u1,ya,yb,v0,v1,{line:.025})
 const lu=u1-u0,tw=Math.min(.22,lu*.18),mu=(u0+u1)/2
 // the strip over the top reaches as far out as the strips down the ends (one look, so they may share a face); those
 // stop under it, so no tape top lies on the carton's
 f.box(TAPE,mu-tw/2,mu+tw/2,yb-.005,yb+.012,v0-.012,v1+.012,{line:0})
 for(const v of [v0,v1])f.box(TAPE,mu-tw/2,mu+tw/2,yb-(yb-ya)*.3,yb-.03,v-.012,v+.012,{line:0})
 const ah=Math.min(.32,(yb-ya)*.3)
 for(const s of [-1,1])for(const k of [-1,1]){
  const v=s>0?v1+.012:v0-.012
  f.add(INK,mu+k*lu*.26,ya+(yb-ya)*.45+ah*.2,v,ah*.8,ah*.8,1,'tri',[0,s>0?0:PI,PI/2],{line:0})
  f.box(INK,mu+k*lu*.26-ah*.1,mu+k*lu*.26+ah*.1,ya+(yb-ya)*.45-ah*.45,ya+(yb-ya)*.45,v-.003,v+.003,{line:0})
 }
}
function gear(f,u,y,v,r,c,flat=true){
 const rot=flat?null:[PI/2,0,0]
 f.add(c,u,y,v,r*1.5,r*.35,r*1.5,'cyl8',rot,{line:.012})
 for(let i=0;i<8;i++){
  const a=i*PI/4,du=Math.cos(a)*r*.82,dd=Math.sin(a)*r*.82
  if(flat)f.add(c,u+du,y,v+dd,r*.32,r*.35,r*.32,'box',[0,-a,0],{line:0})
  else f.add(c,u+du,y+dd,v,r*.32,r*.32,r*.35,'box',[0,0,a],{line:0})
 }
 f.add(DARK,u,y,v,r*.45,r*.4,r*.45,'cyl8',rot,{line:0})
}

export const decor={
 // Moulding press: hazard-striped base, the lower die with a robot-head mould, four blue columns, a crown with the
 // hydraulic housing, a pressure gauge and a beacon. The ram (rigs) slams down between the columns.
 press(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??BLUE,base=Math.min(.9,h*.13),crown=Math.min(1.5,h*.22)
  f.box(DARK,-L/2+.05,L/2-.05,y0,y0+base,-W/2+.05,W/2-.05,{line:.035})
  for(const s of [-1,1])hazard(f,-L/2+.1,L/2-.1,y0+base*.35,y0+base*.8,s*(W/2-.04))
  f.box(LIGHT,-L*.36,L*.36,y0+base,y0+base+.55,-W*.36,W*.36,{line:.03})
  // the mould: half a robot head pressed into the die
  f.box(RED,-L*.16,L*.16,y0+base+.55,y0+base+.85,-W*.16,W*.16,{line:.02})
  for(const k of [-1,1])f.add(WHITE,k*L*.07,y0+base+.86,0,.28,.02,.28,'cyl8',null,{line:0})
  const cr=Math.min(.6,L*.12)
  for(const a of [-1,1])for(const s of [-1,1])f.add(c,a*(L/2-cr*.75),(y0+base+y1-crown)/2,s*(W/2-cr*.75),cr,y1-crown-y0-base,cr,'tube',null,{line:.03})
  f.box(c,-L/2,L/2,y1-crown,y1-.25,-W/2,W/2,{line:.035})
  f.box(YEL,-L/2+.15,L/2-.15,y1-.25,y1,-W/2+.15,W/2-.15,{line:.025})
  f.add(LIGHT,0,y1-crown-.35,0,L*.3,.7,W*.3,'tube',null,{line:.025})
  for(const s of [-1,1]){
   const v=s*(W/2+.01)
   f.dot(WHITE,L*.28,y1-crown/2-.1,v,.8,0,s,{line:.02});f.dot(INK,L*.28,y1-crown/2-.1,v+s*.005,.12,0,s)
   f.add(RED,L*.28+.12,y1-crown/2-.02,v+s*.01,.06,.34,.02,'box',[0,0,-.7],{line:0})
   // warning plate: a yellow triangle with a fist (it punches toys into shape)
   f.add(YEL,-L*.22,y1-crown/2-.1,v,.9,.9,1,'tri',[0,s>0?0:PI,PI/2],{line:.02})
   f.add(INK,-L*.22,y1-crown/2-.16,v+s*.006,.2,.26,.02,'box',null,{line:0})
  }
  f.add(RED,L/2-.6,y1+.18,W/2-.6,.4,.36,.4,'ball8',null,{line:.02})
  f.add(DARK,L/2-.6,y1+.03,W/2-.6,.46,.08,.46,'cyl8',null,{line:.015})
 },
 // Tall stack of stackable parts bins, a robot head peeking out of the top one.
 partsbin:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),n=Math.max(2,Math.round(h/.9)),s=h/n
  for(let k=0;k<n;k++){
   const c=[BLUE,YEL,RED,GRN][(k+Math.floor(f.hash(f.cx,f.cz)*4))%4],ya=y0+k*s
   f.box(c,-r*.47,r*.47,ya,ya+s*.94,-r*.47,r*.47,{line:.02})
   f.box(c,-r*.5,r*.5,ya+s*.86,ya+s*.94,-r*.5,r*.5,{line:.015})
   for(const sv of [-1,1])f.box(WHITE,-r*.2,r*.2,ya+s*.5,ya+s*.7,sv*r*.47-.01,sv*r*.47+.01,{line:0})
  }
  const hd=r*.44
  f.box(PRIMER,-hd/2,hd/2,y1-s*.06-hd*.2,y1-s*.06+hd*.75,-hd/2,hd/2,{line:.015})
  for(const sv of [-1,1])for(const k of [-1,1])f.dot(INK,k*hd*.2,y1-s*.06+hd*.45,sv*(hd/2+.005),hd*.18,0,sv)
 }),
 // The giant half-painted robot on a turntable: its left side glossy red, the right still primer grey, drips where
 // the paint stops, a masking-tape line and a blue hand still being sprayed.
 paintbot(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??RED,tt=Math.min(.35,h*.06),yb=y0+tt,H=y1-yb
  f.add(GREY,0,y0+tt/2,0,L*.99,tt,W*.99,'tube',null,{line:.035})
  f.add(YEL,0,yb+.01,0,L*.92,.02,W*.92,'tube',null,{line:0})
  f.add(DARK,0,yb+.02,0,L*.8,.02,W*.8,'tube',null,{line:0})
  const w=Math.min(L*.62,H*.5),d=Math.min(W*.5,H*.3),leg=H*.28,tor=H*.34,hd=H*.22,u0=0
  for(const k of [-1,1]){
   const cc=k<0?c:PRIMER
   f.box(cc,k*w*.28-w*.14,k*w*.28+w*.14,yb,yb+leg,-d*.42,d*.42,{line:.03})
   f.box(DARK,k*w*.28-w*.18,k*w*.28+w*.18,yb,yb+leg*.18,-d*.5,d*.5,{line:.03})
  }
  const ty=yb+leg
  f.box(c,-w/2,u0,ty,ty+tor,-d/2,d/2,{line:.035});f.box(PRIMER,u0,w/2,ty,ty+tor,-d/2,d/2,{line:.035})
  f.box(DARK,-w*.3,w*.3,ty+tor*.98,ty+tor*1.06,-d*.25,d*.25,{line:.02})
  const hy=ty+tor*1.06
  f.box(c,-w*.38,u0,hy,hy+hd,-d*.46,d*.46,{line:.035});f.box(PRIMER,u0,w*.38,hy,hy+hd,-d*.46,d*.46,{line:.035})
  f.add(STEEL,0,(hy+hd+y1-.2)/2,0,.12,y1-.2-hy-hd,.12,'cyl8',null,{line:.015})
  f.add(GOLD,0,y1-.2,0,.4,.4,.4,'ball8',null,{line:.02})
  // arms: shoulder blocks and hanging arms with claw hands
  const aw=Math.min(w*.16,L/2-w/2-.05)
  for(const k of [-1,1]){
   const cc=k<0?c:BLUE2,au=k*(w/2+aw/2+.045)// shoulders clear the torso's outline, and theirs its sides
   f.box(k<0?c:PRIMER,au-aw/2,au+aw/2,ty+tor*.7,ty+tor,-d*.3,d*.3,{line:.025})
   f.box(cc,au-aw*.4,au+aw*.4,ty-tor*.25,ty+tor*.72,-d*.22,d*.22,{line:.025})
   f.add(DARK,au,ty-tor*.3,0,aw*.9,aw*.9,aw*.9,'ring',[0,PI/2,0],{line:.015})
  }
  // masking tape down the seam, drips under the paint line
  for(const s of [-1,1]){
   const v=s*(d/2+.012)
   f.box(TAPE,u0-.05,u0+.05,ty,ty+tor,v-.008,v+.008,{line:0})
   for(let k=0;k<4;k++){const len=tor*(.15+f.hash(k,s)*.3);f.box(c,u0+.06+k*.14,u0+.14+k*.14,ty+tor-len,ty+tor-.05,v-.01,v+.01,{line:0})}
   // face
   const fv=s*(d*.46+.012)
   for(const k of [-1,1]){f.dot(WHITE,k*w*.15,hy+hd*.58,fv,hd*.34,0,s,{line:.015});f.dot(INK,k*w*.15,hy+hd*.58,fv+s*.012,hd*.15,0,s)}
   f.box(INK,-w*.14,w*.14,hy+hd*.18,hy+hd*.27,fv-.006,fv+.006,{line:0})
   for(let k=0;k<4;k++)f.box(LIGHT,-w*.12+k*w*.08,-w*.09+k*w*.08,hy+hd*.19,hy+hd*.26,fv-.017,fv+.017,{line:0})
   // chest: a gold star on the painted half, a "?" panel on the primer half
   f.add(GOLD,-w*.22,ty+tor*.6,s*(d/2+.02),tor*.34,tor*.34,.08,'star',null,{line:.015})
   f.box(WHITE,w*.1,w*.34,ty+tor*.4,ty+tor*.8,s*(d/2)-.012,s*(d/2)+.012,{line:.012})
  }
 },
 // Industrial paint arm: yellow pedestal, upright, elbow, a forearm reaching (above head height) toward the nearest
 // painted robot, a nozzle with paint droplets, and the paint hose.
 sprayarm:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??YEL,paint=p.paint??PINK
  const t=(ctx.level?.props||[]).filter(q=>q.kind==='paintbot').sort((a,q)=>Math.hypot(a.x-f.cx,a.z-f.cz)-Math.hypot(q.x-f.cx,q.z-f.cz))[0]
  let [du,dv]=t?f.local(t.x-f.cx,t.z-f.cz):[1,0]
  if(Math.abs(du)>=Math.abs(dv)){du=Math.sign(du)||1;dv=0}else{dv=Math.sign(dv);du=0}
  f.add(DARK,0,y0+.06,0,r*.98,.12,r*.98,'cyl8',null,{line:.02})
  f.add(c,0,y0+.4,0,r*.78,.6,r*.78,'tube',null,{line:.03})
  f.add(DARK,0,y0+.85,0,r*.5,.3,r*.5,'cyl8',null,{line:.02})
  // the reaching forearm, nozzle and drops all stay above head height (only those may overhang the box)
  const top=Math.max(y0+3.35,y1-1.1),ar=Math.min(.42,r*.3)
  f.add(c,0,(y0+1+top)/2,0,ar,top-y0-1,ar,'box',null,{line:.03})
  f.add(DARK,0,top,0,ar*1.5,ar*1.5,ar*1.5,'ball8',null,{line:.025})
  const reach=Math.min(r/2+OVER-.2,1.6),ya=top+.25
  f.add(c,du*reach/2,ya,dv*reach/2,du?reach:ar*.85,ar*.85,dv?reach:ar*.85,'box',null,{line:.03})
  f.add(DARK,du*reach,ya,dv*reach,ar*1.2,ar*1.2,ar*1.2,'ball8',null,{line:.02})
  f.add(STEEL,du*reach,ya-.3,dv*reach,.16,.4,.16,'cyl8',null,{line:.015})
  f.add(paint,du*reach,ya-.55,dv*reach,.26,.2,.26,'cone8',[PI,0,0],{line:.015})
  for(let k=0;k<3;k++)f.add(paint,du*(reach+(k-1)*.12),ya-.75-k*.08,dv*(reach+(k-1)*.12),.1,.12,.1,'ball8',null,{line:0})
  // hose up the back of the upright
  f.add(INK,-du*(ar/2+.07),(y0+.7+top)/2,-dv*(ar/2+.07),.09,top-y0-.7,.09,'cyl8',null,{line:0})
  for(const s of [-1,1])f.add(INK,s*dv*(ar/2+.01),y0+1.6,s*du*(ar/2+.01),.02,.5,.02,'box',null,{line:0})
 }),
 // Drying rack: steel frame, two shelves of little half-painted robots, drips on the shelf lips.
 paintrack(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,pt=.08
  for(const a of [-1,1])for(const s of [-1,1])f.box(STEEL,a*L/2-(a>0?pt:0),a*L/2+(a<0?pt:0),y0,y1,s*W/2-(s>0?pt:0),s*W/2+(s<0?pt:0),{line:.015})
  const lv=[y0+.12,y0+h*.48,y1-.06]
  for(const y of lv)f.box(GREY,-L/2+.03,L/2-.03,y-.06,y,-W/2+.03,W/2-.03,{line:.02})// ends buried in the uprights
  const n=Math.max(1,Math.floor((L-.2)/.62))
  for(const [j,y] of lv.slice(0,2).entries()){
   const s=Math.min(lv[j+1]-y-.12,.95)
   for(let k=0;k<n;k++){
    const u=-L/2+.1+(L-.2)*(k+.5)/n
    const c=pick(ctx,[RED,BLUE,YEL,GRN,PINK,PURPLE],f.cx,f.cz,j,k)
    if(p.done)robot(f,u,y,0,s,c,null,0,.9);else robot(f,u,y,0,s,PRIMER,c,0,.9)
   }
   for(let k=0;k<3;k++)f.box(pick(ctx,[PINK,CYAN,YEL],k,j,f.cx),-L/2+L*(.2+.3*k),-L/2+L*(.2+.3*k)+.05,Math.max(y0,y-.06-.16*(1+f.hash(k,j))),y-.06,W/2-.03,W/2,{line:0})
  }
 },
 // Paint vat: an open steel tub of swirled paint, drips down the side, a stirring paddle.
 paintvat:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??PINK
  f.add(GREY,0,y0+h*.44,0,r*.92,h*.88,r*.92,'tube',null,{line:.03})
  // rim, paint a standoff over the rim's top, swirls a standoff over the paint
  const R=y0+h*.88+.05
  f.add(DARK,0,y0+h*.88,0,r*.98,.1,r*.98,'cyl8',null,{line:.02})
  f.add(c,0,R-.01,0,r*.84,.04,r*.84,'tube',null,{line:0})
  f.add(CYAN,r*.12,R+.005,-r*.08,r*.38,.03,r*.3,'cyl8',null,{line:0})
  f.add(YEL,-r*.16,R+.005,r*.12,r*.26,.03,r*.22,'cyl8',null,{line:0})
  for(let k=0;k<5;k++){
   const a=k*1.3+.4,len=h*(.2+f.hash(f.cx,k)*.4),col=[c,CYAN,YEL][k%3]
   f.add(col,Math.cos(a)*r*.44,y0+h*.86-len/2,Math.sin(a)*r*.44,.1,len,.1,'cyl8',null,{line:0})
  }
  f.add(WOOD,r*.12,y0+h*.92+Math.min(.3,(y1-y0-h*.92)/2),r*.05,.1,Math.min(.6,(y1-y0)*.25),.1,'box',[0,0,.35],{line:.012})
  f.add(DARK,0,y0+.05,0,r,.1,r,'cyl8',null,{line:.015})
 }),
 // Wall of stacked toy totes on a pallet, staggered courses, the top course ragged for a skyline.
 boxwall(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f
  f.box(WOOD,-L/2,L/2,y0,y0+.22,-W/2,W/2,{line:.02})
  for(let u=-L/2+.3;u<L/2;u+=1.2)f.box(0x8a5a33,u,u+.25,y0,y0+.12,-W/2-.035,W/2+.035,{line:0})// a standoff past the pallet's outline
  let y=y0+.235,row=0
  while(y<y1-.3){
   const top=row>=2,hr=Math.min(y1-y,top?h*.3:h*(.25+f.hash(row,f.cx)*.08))
   let u=-L/2
   while(u<L/2-.2){
    const len=Math.min(L/2-u,1.4+f.hash(u,row,f.cz)*1.3),k=Math.floor(f.hash(u,row)*99)
    const inset=(row+Math.floor(f.hash(u,row,3)*2))%2?.12:0,hh=top?hr*(.55+f.hash(u,row,5)*.45):hr
    if(!(top&&f.hash(u,row,9)<.25))toyBox(ctx,f,u+.03,u+len-.03,y,y+hh-.02,-W/2+inset,W/2-inset,pick(ctx,TOYS,k,u),k)
    u+=len
   }
   y+=hr;row++
  }
 },
 // A small stack: a taped shipping carton (or two) under a toy tote.
 boxstack:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f
  if(h<1.3){carton(f,-L/2,L/2,y0,y1,-W/2,W/2);return}
  const c1=y0+h*.55
  carton(f,-L/2,L/2,y0,c1,-W/2,W/2)
  const s=f.hash(f.cx,f.cz)<.5?1:-1
  toyBox(ctx,f,-L/2+.12+s*.05,L/2-.12+s*.05,c1+.03,y1,-W/2+.15,W/2-.15,pick(ctx,TOYS,f.cx,f.cz),Math.floor(f.hash(f.cz,f.cx)*99))
 }),
 // Giant packing-tape gun: a big tan roll in a red frame, pistol grip, toothed blade with the tape end hanging off.
 tapegun(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??RED,D=Math.min(h*.78,L*.55),ru=-L*.12,ry=y1-D/2-.02
  // the roll's ends step out a centimetre and more at a time: tape, inner wrap, card core; then the side plates and
  // hubs, each clear of the outline before it
  const re=W*.29
  f.add(TAPE,ru,ry,0,D,2*re,D,'tube',[PI/2,0,0],{line:.035})
  f.add(0xf3dba8,ru,ry,0,D*.8,2*re+.024,D*.8,'tube',[PI/2,0,0],{line:0})
  f.add(CARD2,ru,ry,0,D*.42,2*re+.048,D*.42,'tube',[PI/2,0,0],{line:.02})
  for(const s of [-1,1]){
   f.add(c,ru,ry,s*(re+.099),D*.62,.08,D*.62,'cyl8',[PI/2,0,0],{line:.025})
   f.add(STEEL,ru,ry,s*(re+.204),D*.16,.06,D*.16,'cyl8',[PI/2,0,0],{line:.015})
  }
  const gu=L/2-.32-Math.min(.25,(y1-y0)*.07)
  f.box(c,ru,gu+.22,ry-.18,ry+.18,-W*.16,W*.16,{line:.03})
  f.add(c,gu,(y0+.15+ry)/2,0,.44,ry-y0-.15,W*.36,'box',[0,0,-.12],{line:.03})
  for(let k=0;k<4;k++)f.box(INK,gu-.24,gu-.21,y0+.5+k*.3,y0+.62+k*.3,-W*.18-.012,W*.18+.012,{line:0})// ridges proud of the grip's sides
  f.box(DARK,gu-.3,gu+.26,y0,y0+.16,-W*.28,W*.28,{line:.02})
  // blade guard and teeth at the front, under the roll, with the tape end hanging to the floor
  const bu=-L/2+.05
  f.box(c,bu+.02,ru-D*.2,y0+.35,y0+.62,-W*.3,W*.3,{line:.025})// behind the blade's front
  f.box(STEEL,bu,bu+.18,y0+.25,y0+.66,-W*.32,W*.32,{line:.02})
  for(let k=0;k<6;k++)f.add(STEEL,bu+.02,y0+.22,-W*.28+k*W*.112,.08,.1,.1,'cone8',[PI,0,0],{line:0})
  f.box(TAPE,bu+.215,bu+.275,y0+.02,ry-D*.4,-W*.27,W*.27,{line:.01})// clear of the blade's outline
  f.box(DARK,bu,bu+.5,y0,y0+.22,-W*.34,W*.34,{line:.02})
 },
 // Shrink-wrap tunnel hood over the walkway (a ghost: drawn, not solid): blue ribs, clear film panels with shine,
 // glowing heat-lamp strips underneath, short film flaps at each mouth and spare film rolls on top.
 wraptunnel(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,n=Math.max(2,Math.round(L/1.3))
  for(let k=0;k<=n;k++){
   const u=-L/2+.08+(L-.16)*k/n
   // 9 cm in from the hood's sides, so outlines clear the cardboard walls' tape
   f.box(BLUE,u-.08,u+.08,y1-.25,y1,-W/2+.09,W/2-.09,{line:.025})
   for(const s of [-1,1])f.box(BLUE,u-.08,u+.08,y0,y1,s*(W/2-.09)-(s>0?.16:0),s*(W/2-.09)+(s<0?.16:0),{line:.025})
  }
  f.box(0xd8f3ff,-L/2+.03,L/2-.03,y1-.2,y1-.1,-W/2+.1,W/2-.1,{line:.015})// ends inside the end ribs
  for(let k=0;k<n;k++){const u=-L/2+(L)*(k+.3)/n;f.box(WHITE,u,u+.15,y1-.09,y1-.08,-W*.3,W*.3,{line:0})}
  for(const s of [-.25,.25])f.box(ORANGE,-L/2+.3,L/2-.3,y1-.32,y1-.2,s*W-.12,s*W+.12,{line:.015})
  // film strips hanging at each mouth, with gaps between them
  for(const e of [-1,1])for(let k=0;k<8;k++){
   const v=-W/2+.25+(W-.5)*(k+.5)/8,s=(W-.5)/8*.32
   f.box(k%2?0xcfefff:0xe6f8ff,e*(L/2-.05)-.02,e*(L/2-.05)+.02,y0+.45+f.hash(k,e)*.15,y1-.25,v-s,v+s,{line:.006})
  }
  for(const k of [-1,1])f.add(WHITE,k*L*.22,y1+.32,0,.64,W*.5,.64,'tube',[PI/2,0,0],{line:.025})
  f.add(RED,0,y1+.25,W/2-.3,1.2,.5,.08,'box',null,{line:.02})
 },
 // QC station: a table with a mini belt of robot heads, a yellow gantry with REJECT letter tiles; the stamp head
 // (rigs) thumps down onto the reject. A green and a red lamp on the gantry.
 qcstamp(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,tb=y0+Math.min(.95,h*.3)
  for(const a of [-1,1])for(const s of [-1,1])f.box(DARK,a*(L/2-.08)-.06,a*(L/2-.08)+.06,y0,tb-.06,s*(W/2-.1)-.06,s*(W/2-.1)+.06,{line:.015})
  f.box(LIGHT,-L/2,L/2,tb-.12,tb,-W/2,W/2,{line:.025})
  f.box(0x2e3446,-L/2+.08,L/2-.08,tb,tb+.06,-W*.3,W*.3,{line:.015})// its outline clear of the gantry posts
  for(let u=-L/2+.3;u<L/2-.2;u+=.5)f.add(YEL,u,tb+.075,0,.22,.22,1,'tri',[-PI/2,0,PI/2,'XYZ'],{line:0})
  for(const s of [-1,1])f.box(YEL,-L/2,L/2,tb-.2,tb-.12,s*W/2-.04,s*W/2+.0,{line:0})
  // heads riding the belt: checked ones pass on, the one under the stamp is a reject
  for(const [k,u] of [-1.6,-.9,.9,1.6].entries()){
   if(Math.abs(u)>L/2-.3)continue
   const s=.36,c=k<2?pick(ctx,TOYS,k,f.cx):PRIMER
   f.box(c,u-s/2,u+s/2,tb+.06,tb+.06+s,-s/2,s/2,{line:.015})
   for(const sv of [-1,1])for(const e of [-1,1])f.dot(INK,u+e*s*.2,tb+.06+s*.6,sv*(s/2+.005),s*.16,0,sv)
   if(k>=2)for(const sv of [-1,1])f.add(GRN,u,tb+.06+s+.12,sv*.02,.2,.2,.04,'star',null,{line:0})
  }
  const hs=.36
  f.box(PRIMER,-hs/2,hs/2,tb+.06,tb+.06+hs*.8,-hs/2,hs/2,{line:.015})
  // gantry: posts either side of the belt at the middle, a top beam, the cylinder housing and the REJECT board
  const pw=.14,top=y1
  for(const s of [-1,1])f.box(YEL,-pw,pw,y0,top-.3,s*(W/2-.02)-(s>0?pw:0),s*(W/2-.02)+(s<0?pw:0),{line:.025})
  f.box(YEL,-.25,.25,top-.42,top-.18,-W/2,W/2,{line:.025})
  f.box(BLUE,-.32,.32,top-.62,top,-.32,.32,{line:.025})
  // the REJECT board stands on top of the gantry (above head height, so it may be wider than the table)
  const word='REJECT',tw=Math.min(.42,(L+1)/word.length),y=top+.1+tw/2
  f.box(YEL,-.05,.05,top,y,-.05,.05,{line:.012})// behind the letter tiles' faces
  f.box(RED,-tw*word.length/2-.06,tw*word.length/2+.06,y-tw/2-.06,y+tw/2+.06,-.02,.02,{line:.02})
  for(const s of [-1,1])for(let i=0;i<word.length;i++){
   const u=(s>0?1:-1)*(-tw*word.length/2+tw*(i+.5)),cells=[BLANK,BLANK,BLANK,BLANK,s>0?letter(word[i]):BLANK,s<0?letter(word[i]):BLANK]
   f.add(0xffffff,u,y,s*.04,tw*.92,tw*.92,.04,'box',null,{cells,line:.01})
  }
  for(const [u,c] of [[-tw*3-.2,GRN],[tw*3+.2,RED]])f.add(c,u,y,0,.18,.18,.18,'ball8',null,{line:.015})
 },
 // Reject bin: a red bin with an X, a heap of reject heads and an arm sticking up.
 rejectbin:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),c=p.color??RED,bt=y0+h*.72
  f.box(c,-r*.47,r*.47,y0,bt,-r*.47,r*.47,{line:.025})
  f.box(DARK,-r*.5,r*.5,bt-.08,bt+.01,-r*.5,r*.5,{line:.02})// rim top a standoff over the bin's
  for(const s of [-1,1])for(const a of [-.75,.75])f.add(WHITE,0,y0+h*.36,s*(r*.47+.012),r*.6,.1,.02,'box',[0,0,a],{line:0})
  for(const [k,[u,v]] of [[-.2,-.15],[.18,.12],[-.05,.2],[.2,-.2]].entries()){
   const s=r*.26
   f.box(k%2?PRIMER:pick(ctx,TOYS,k,f.cx),u*r-s/2,u*r+s/2,bt-.05,bt-.05+s+k*.012,v*r-s/2,v*r+s/2,{line:.012})// tops a standoff apart
  }
  f.add(PRIMER,r*.05,bt+(y1-bt)/2,-r*.05,r*.12,y1-bt,r*.12,'cyl8',null,{line:.012})
  f.add(DARK,r*.05,y1-.06,-r*.05,r*.2,.12,r*.2,'ring',null,{line:0})
 }),
 // Warehouse shelving: blue uprights, orange beams, three decks of loose robot parts (heads, arms, gears, bins).
 shelf(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,pt=.12,n=Math.max(1,Math.round(L/2.2))
  for(let k=0;k<=n;k++){const u=-L/2+pt/2+(L-pt)*k/n;for(const s of [-1,1])f.box(BLUE,u-pt/2,u+pt/2,y0,y1,s*(W/2-pt/2)-pt/2,s*(W/2-pt/2)+pt/2,{line:.02})}
  const lv=[y0+.15,y0+h*.36,y0+h*.68,y1-.08]
  for(const y of lv){
   // decks and beams end 3 cm inside the end uprights (their outlines buried in them); beams sit 3 cm in from the
   // uprights' faces and 2 cm under the deck top, so no two of them share a face
   f.box(GREY,-L/2+.03,L/2-.03,y-.05,y,-W/2+.04,W/2-.04,{line:.015})
   for(const s of [-1,1])f.box(ORANGE,-L/2+.03,L/2-.03,y-.14,y-.02,s*(W/2-.08)-.05,s*(W/2-.08)+.05,{line:.02})
  }
  for(let j=0;j<3;j++){
   const y=lv[j],room=lv[j+1]-y-.2
   for(let u=-L/2+.4;u<L/2-.4;u+=.75){
    const k=Math.floor(f.hash(u,j,f.cx)*5),c=pick(ctx,TOYS,u,j)
    if(k===0){const s=Math.min(.5,room);f.box(PRIMER,u-s/2,u+s/2,y,y+s,-s/2,s/2,{line:.015});for(const sv of [-1,1])for(const e of [-1,1])f.dot(INK,u+e*s*.2,y+s*.6,sv*(s/2+.005),s*.15,0,sv)}
    else if(k===1)f.add(c,u,y+.12,0,.22,.65,.22,'cyl8',[0,0,PI/2],{line:.015})
    else if(k===2)gear(f,u,y+Math.min(.3,room*.5),0,Math.min(.28,room*.45),GOLD,false)
    else if(k===3){const s=Math.min(.55,room);f.box(c,u-.3,u+.3,y,y+s*.7,-W*.3,W*.3,{line:.015});f.box(WHITE,u-.12,u+.12,y+s*.3,y+s*.5,-W*.3-.01,-W*.3,{line:0})}
    else f.add(pick(ctx,[RED,BLUE,YEL],u,j,1),u,y+.12,0,.24,.24,.24,'ball8',null,{line:.012})
   }
  }
 },
 // Toy delivery truck: cab with windscreen and grille, a pale yellow box body with a band in the cab's colour and a
 // gold star, chunky wheels (no red/white/blue livery).
 truck(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??pick(ctx,[RED,BLUE,GRN,ORANGE],f.cx,f.cz),dir=f.hash(f.cz,f.cx)<.5?1:-1
  const wr=Math.min(h*.36,L*.16),by=y0+wr*.5,cab=L*.3,fu=dir*L/2
  f.box(DARK,-L/2+.1,L/2-.1,by,by+.2,-W*.42,W*.42,{line:.02})
  // cab at the front end
  const c0=Math.min(fu,fu-dir*cab),c1=Math.max(fu,fu-dir*cab)
  f.box(c,c0,c1,by+.15,y0+h*.75,-W/2+.04,W/2-.04,{line:.03})
  f.box(GLASS,dir>0?c1-.04:c0-.012,dir>0?c1+.012:c0+.04,y0+h*.5,y0+h*.7,-W*.38,W*.38,{line:.012})// 1.2 cm proud of the cab
  for(const s of [-1,1])f.box(GLASS,c0+cab*.25,c1-cab*.25,y0+h*.5,y0+h*.7,s*(W/2-.04)-.01,s*(W/2-.04)+.01,{line:0})
  for(const s of [-1,1])f.add(YEL,fu-dir*.01,y0+h*.36,s*W*.32,.04,.16,.2,'box',null,{line:0})
  f.box(LIGHT,fu-.01,fu+.01,by+.2,by+.45,-W*.2,W*.2,{line:0})// grille a centimetre proud
  // box body
  const b0=Math.min(-fu+dir*.02,fu-dir*cab-dir*.06),b1=Math.max(-fu+dir*.02,fu-dir*cab-dir*.06)
  f.box(0xffe7a3,b0,b1,by+.15,y1,-W/2,W/2,{line:.03})
  for(const s of [-1,1]){
   f.box(c,b0+.05,b1-.05,by+.3,by+.55,s*W/2-.012,s*W/2+.012,{line:0})
   f.add(GOLD,(b0+b1)/2,(by+.55+y1)/2,s*(W/2+.015),.5,.5,.06,'star',null,{line:.012})
  }
  // tyres 2 cm in from the box face; hub caps a standoff proud of the tyres (as decor-toy's car)
  for(const a of [-.32,.28])for(const s of [-1,1])f.add(INK,a*L,y0+wr/2,s*(W/2-W*.1-.02),wr,W*.2,wr,'cyl8',[PI/2,0,0],{line:.015})
  for(const a of [-.32,.28])for(const s of [-1,1])f.add(LIGHT,a*L,y0+wr/2,s*(W/2-.02),wr*.45,.02,wr*.45,'cyl8',[PI/2,0,0],{line:0})
 },
 // Flat paint splat on the floor (walkable, h ~.02): a big blob, satellite drops and a couple of streaks.
 splat(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0}=f,c=p.color??PINK,y=y0+h/2
  // outlines reach a standoff under the floor top; the highlight stands a standoff over the blob
  f.add(c,0,y,0,L*.72,h,W*.72,'cyl8',null,{line:.01})
  for(let k=0;k<6;k++){
   const a=k*1.05+f.hash(f.cx,k)*.6,r=.36+f.hash(k,f.cz)*.1,s=Math.min(L,W)*(.12+f.hash(k,2)*.1)
   f.add(c,Math.cos(a)*L*r,y,Math.sin(a)*W*r,s,h,s,'cyl8',null,{line:.01})
  }
  f.add(c,L*.32,y,0,L*.3,h,W*.1,'box',null,{line:.01})
  f.add(WHITE,-L*.12,y0+(h+.01)/2,-W*.1,L*.12,h+.01,W*.08,'cyl8',null,{line:0})
 },
 // Slatted wooden crate with robot parts poking over the rim.
 partcrate(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,n=Math.max(2,Math.round(h/.3))
  f.box(0x8a5a33,-L/2+.06,L/2-.06,y0,y1-.08,-W/2+.06,W/2-.06,{line:.02})
  for(let k=0;k<n;k++){const ya=y0+(h-.08)*k/n;f.box(k%2?WOOD:0xd69a5c,-L/2+.025,L/2-.025,ya+.025,ya+(h-.08)/n-.025,-W/2+.025,W/2-.025,{line:.012})}// outlines inside the posts
  for(const a of [-1,1])for(const s of [-1,1])f.box(0xa86d3d,a*L/2-(a>0?.1:0),a*L/2+(a<0?.1:0),y0,y1-.06,s*W/2-(s>0?.1:0),s*W/2+(s<0?.1:0),{line:.012})
  const s=Math.min(.36,h*.3)
  f.box(PRIMER,-L*.2-s/2,-L*.2+s/2,y1-s*.9,y1,-s/2,s/2,{line:.012})
  gear(f,L*.2,y1-.1,0,Math.min(.22,W*.2),GOLD,true)
 },
}

// Moving parts: the press ram and the QC stamp head. Motion is a function of a local clock (visual only).
// Press: rests up, slams down (eased in), holds, rises. Stamp: a quicker double tap.
const PRESS={period:4.2,hold:2.2,slam:.22,dwell:.45},STAMP={period:2.8,hold:1.5,slam:.14,dwell:.3}
const pos=(s,t)=>{
 const u=((t%s.period)+s.period)%s.period
 if(u<s.hold)return 0
 if(u<s.hold+s.slam){const k=(u-s.hold)/s.slam;return k*k}
 if(u<s.hold+s.slam+s.dwell)return 1
 const k=(u-s.hold-s.slam-s.dwell)/(s.period-s.hold-s.slam-s.dwell);return 1-k*k*(3-2*k)
}
const hits=(s,t0,t1)=>Math.floor((t1-s.hold-s.slam)/s.period)>Math.floor((t0-s.hold-s.slam)/s.period)
export function rigs(T,level,{baker,hash}){
 const meshes=[],ticks=[]
 const props=(level.props||[]).filter(p=>p.kind==='press'||p.kind==='qcstamp')
 for(const p of props){
  const X=p.w>=p.d,L=X?p.w:p.d,W=X?p.d:p.w,y0=p.y??0,y1=y0+p.h,B=baker(T,{line:.03}),g=new T.Group()
  const put=(c,u,y,v,lu,ly,lv,shape='box',o)=>B.add(c,X?u:-v,y,X?v:u,X?lu:lv,ly,X?lv:lu,shape,null,o)
  let top,bottom,spec,cue,gain
  if(p.kind==='press'){
   const base=Math.min(.9,p.h*.13),crown=Math.min(1.5,p.h*.22),th=.55
   top=y1-crown-.7-th;bottom=y0+base+.85;spec=PRESS;cue='thump';gain=1
   put(YEL,0,th/2,0,L*.66,th,W*.66,'box')
   for(const s of [-1,1])for(let i=0;i<8;i++)put(i%2?INK:YEL,-L*.33+L*.66*(i+.5)/8,th*.45,s*(W*.33+.012),L*.66/8,th*.35,.02,'box',{line:0})
   put(STEEL,0,th+1.2,0,.5,2.4,.5,'tube')
   put(RED,0,-.01,0,L*.3,.05,W*.3,'box',{line:0})// its bottom 3.5 cm under the ram's
  }else{
   const tb=y0+Math.min(.95,p.h*.3)
   top=y1-.62-.5;bottom=tb+.06+.36*.8;spec=STAMP;cue='thump';gain=.45
   put(RED,0,.25,0,.5,.5,.5,'box')
   put(DARK,0,.02,0,.56,.06,.56,'box')// its bottom a standoff under the head's
   put(STEEL,0,.5+.4,0,.14,.8,.14,'tube')
   for(const s of [-1,1])put(YEL,0,.25,s*.255,.3,.3,.02,'box',{line:0})
  }
  const m=B.mesh();g.add(m);g.position.set(p.x,top,p.z);meshes.push(g)
  const phase=hash(p.x,p.z)*spec.period
  ticks.push((t0,t1,out)=>{
   g.position.y=top-(top-bottom)*pos(spec,t1+phase)
   if(hits(spec,t0+phase,t1+phase))out.push({cue,x:p.x,y:bottom,z:p.z,range:p.kind==='press'?40:24,gain})
  })
 }
 let t=0
 return {meshes,update(dt=0){const out=[];if(dt>0){const t0=t;t+=dt;for(const f of ticks)f(t0,t,out)}return out}}
}

// Non-prop looks (mesh.js LOOKS): a steel catwalk deck (area deco.slab), a yellow safety railing (deco.rail), a steel
// ramp and steel stairs (link look), and the factory shed around the whole map (graph.backdrop).
const run=b=>{const w=b.x1-b.x0,d=b.z1-b.z0,X=w>=d,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2
 return {X,L:X?w:d,W:X?d:w,cx,cz,put:(B,c,u,y,v,lu,ly,lv,shape='box',o)=>B.add(c,X?cx+u:cx+v,y,X?cz+v:cz+u,X?lu:lv,ly,X?lv:lu,shape,null,o)}}
export const looks={
 catwalk({B},b){
  const {L,W,cx,cz,put}=run(b),h=b.y1-b.y0
  B.add([DARK,DARK,GREY,DARK,DARK,DARK],cx,(b.y0+b.y1)/2,cz,b.x1-b.x0,h,b.z1-b.z0,'box',null,{line:.03})
  // tread plate ribs across the deck, yellow edge strips, a blue fascia under the edges
  for(let u=-L/2+.3;u<L/2-.1;u+=.6)put(B,LIGHT,u,b.y1+.006,0,.08,.012,W-.5,'box',{line:0})
  for(const s of [-1,1]){
   // both stop 12 cm short of the deck's ends (clear of a corrugated wall's dressing there); the strip keeps 5 cm in
   // from the long edge, off the face of a wall along it
   put(B,YEL,0,b.y1+.008,s*(W/2-.15),L-.24,.016,.2,'box',{line:0})
   put(B,BLUE,0,b.y0+h*.45,s*(W/2+.01),L-.24,h*.6,.04,'box',{line:0})
  }
  // under-beams every 4 m and blue columns at the two ends
  for(let u=-L/2+.2;u<=L/2;u+=4)put(B,BLUE,Math.min(u,L/2-.2),b.y0-.12,0,.24,.24,W-.06,'box',{line:.015})// ends 3 cm in (inside a wall under the edge)
  for(const e of [-1,1])for(const s of [-1,1])put(B,BLUE,e*(L/2-.7),b.y0/2,s*(W/2-.2),.3,b.y0,.3,'box',{line:.02})// clear of an end wall's 30 cm and its paint (to .14 out)
 },
 safety({B},b){
  const {L,put}=run(b),y0=b.y0,y1=b.y1
  put(B,YEL,0,y1-.05,0,L,.1,.1,'box',{line:.02})
  put(B,YEL,0,y0+(y1-y0)*.5,0,L,.07,.07,'box',{line:.015})
  put(B,INK,0,y0+.08,0,L,.16,.05,'box',{line:0})
  const n=Math.max(1,Math.round(L/1.5))
  for(let k=0;k<=n;k++)put(B,YEL,-L/2+.05+(L-.1)*k/n,(y0+y1)/2,0,.09,y1-y0,.09,'box',{line:.015})
 },
 steelramp({B},r){
  const X=r.axis==='x',lo=r.sign>0?r.y0:r.y1,hi=r.sign>0?r.y1:r.y0,L=X?r.x1-r.x0:r.z1-r.z0,W=X?r.z1-r.z0:r.x1-r.x0
  const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,base=Math.min(lo,hi)-.35,H=hi-lo,up=H>=0
  B.add(DARK,cx,base,cz,W,Math.abs(H)+.35,L,'wedge',[0,X?(up?PI/2:-PI/2):(up?0:PI),0])
  const ang=Math.atan2(H,L),len=Math.hypot(L,H),rot=X?[0,0,ang]:[-ang,0,0]
  B.add(GREY,cx,(lo+hi)/2-.03,cz,X?len:W*.98,.08,X?W*.98:len,'box',rot,{line:.015})
  const n=Math.max(4,Math.round(len/.5))
  for(let k=0;k<n;k++){
   const t=(k+.5)/n,a=(X?r.x0:r.z0)+t*L,y=lo+H*t+.02
   B.add(k%2?INK:YEL,X?a:cx,y,X?cz:a,X?.18:W*.9,.03,X?W*.9:.18,'box',rot,{line:0})
  }
 },
 steelstairs({B},r){
  const X=r.axis==='x',lo=r.sign>0?r.y0:r.y1,hi=r.sign>0?r.y1:r.y0,L=X?r.x1-r.x0:r.z1-r.z0,W=X?r.z1-r.z0:r.x1-r.x0
  const H=hi-lo,base=Math.min(lo,hi)-.35,n=Math.max(2,Math.round(Math.abs(H)/.22)),s=L/n,up=H>=0,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2
  for(let j=0;j<n;j++){
   const t0=(X?r.x0:r.z0)+j*s,top=lo+H*(up?j+1:j)/n,m=t0+s/2
   B.add(j%2?DARK:0x5a6374,X?m:cx,(base+top)/2,X?cz:m,X?s:W,top-base,X?W:s,'box',null,{line:.015})
   // yellow nosing on each tread's front edge
   const ne=up?t0+.08:t0+s-.08// 2 cm back from the tread's front face
   B.add(YEL,X?ne:cx,top+.005,X?cz:ne,X?.12:W*.96,.02,X?W*.96:.12,'box',null,{line:0})
  }
 },
 // The factory shed: concrete apron, tall blue corrugated walls with a hazard base band and a strip of glowing
 // windows, roof trusses high overhead, a crane rail, and two giant toy-robot posters.
 factory({B},o){
  const {X0,X1,Z0,Z1,cx,cz,W,D}=o,H=12
  B.add(0x6b7380,cx,-.6,cz,W+40,.5,D+40,'box',null,{line:0})
  for(const [x,z,w,d,nx,nz] of [[cx,Z0-1,W+2,1,0,1],[cx,Z1+1,W+2,1,0,-1],[X0-1,cz,1,D+2,1,0],[X1+1,cz,1,D+2,-1,0]]){
   const len=Math.max(w,d),al=w>d,F=k=>[al?0:nx*k,al?nz*k:0]
   B.add(0x46628a,x,H/2-.4,z,w,H,d)
   for(let t=-len/2+.4;t<len/2;t+=.8){const [fx,fz]=F(.55);B.add(0x5a7aa6,al?x+t:x+fx,H/2-.4,al?z+fz:z+t,al?.3:.1,H-.4,al?.1:.3,'box',null,{line:0})}
   const [hx,hz]=F(.6);B.add(YEL,x+hx,.6,z+hz,al?w:.06,1.2,al?.06:d,'box',null,{line:0})
   for(let t=-len/2+.6;t<len/2;t+=1.2){const [fx,fz]=F(.62);B.add(INK,al?x+t:x+fx,.6,al?z+fz:z+t,al?.5:.04,1.18,al?.04:.5,'box',null,{line:0})}// a standoff inside the band's top
   for(let t=-len/2+3;t<len/2-2;t+=4.5)B.add(0xfff1b8,al?x+t:x+hx,H-3,al?z+hz:z+t,al?3.4:.08,1.6,al?.08:3.4,'box',null,{line:.04})
  }
  // roof trusses high across the short side (a shed roof you never reach)
  const along=W>=D,n=Math.round((along?W:D)/12)
  for(let k=0;k<=n;k++){
   const t=(along?X0:Z0)+(along?W:D)*k/n,len=along?D+2:W+2
   B.add(0x2f4a6f,along?t:cx,H+3,along?cz:t,along?.2:len,.2,along?len:.2,'box',null,{line:.02})
   for(const f of [-.5,-.25,0,.25,.5])B.add(0x2f4a6f,along?t:cx+f*len,H+3.8,along?cz+f*len:t,.1,1.6,.1,'box',null,{line:.01})
   B.add(0x2f4a6f,along?t:cx,H+4.6,along?cz:t,along?.16:len,.16,along?len:.16,'box',null,{line:.02})
  }
  for(const [x,z,s] of [[cx-W*.25,Z0-.2,1],[cx+W*.25,Z1+.2,-1]]){// in front of the windows' outline
   const ry=s>0?0:PI
   B.add(WHITE,x,H*.55,z,6,6,.1,'box',[0,ry,0],{line:.05})
   B.add(RED,x,H*.55,z+s*.03,4,3.4,.12,'box',[0,ry,0],{line:.04})
   for(const e of [-1,1]){B.add(WHITE,x+e*.9,H*.6,z+s*.1,1.1,1.1,1,'disc',[0,ry,0],{line:.03});B.add(INK,x+e*.9,H*.6,z+s*.12,.45,.45,1,'disc',[0,ry,0],{line:0})}
   B.add(INK,x,H*.47,z+s*.1,1.6,.25,.04,'box',null,{line:0})
   B.add(GOLD,x,H*.55+2.3,z,.7,.7,.2,'ball8',null,{line:.03})
  }
 },
}
