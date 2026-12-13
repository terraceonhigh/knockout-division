// Playset Town builders (docs/RENO.md): a fold-out die-cast car town on a play mat. Each `decor` entry draws prop kind
// into its collision box b; below b.y0+2.6 every part stays inside it. `looks` dress a ramp (link `look`) or an area's
// roof slab (`deco.roof`) instead of the default plank or book.
const RED=0xe8402f,FIRE=0xd8241c,BLUE=0x2f7fe0,YEL=0xf2b51c,GRN=0x2fa860,ORANGE=0xff7d1f,INK=0x10131f,NAVY=0x162037
const WHITE=0xfff6e6,GOLD=0xffb923,STEEL=0x94abc1,CHROME=0xdfe7f0,GLASS=0x8fdcff,CONC=0xd3d7df,CONC2=0xa9b1bf
const ASPH=0x50566a,LINE=0xf8f4ea,GRASS=0x5cbf48,GRASS2=0x3f9e3a,ROCK=0x9a8676,ROCK2=0x7d6a5b,BRICK=0xc0452f,WOOD=0xc98b52
const PI=Math.PI,HI=2.6,STAND_OFF=.01// mesh.js STANDOFF: parts that would share a face plane stand this far apart

// u runs along the box's long side, v across it; dir flips which end is the front (+u).
function frame(ctx,b,flip){
 const w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0,X=w>=d,L=X?w:d,W=X?d:w,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,y0=b.y0,s=flip?-1:1
 const add=(c,u,y,v,lu,ly,lv,shape='box',r=null,o)=>{
  const rx=r?.[0]||0,ry=(r?.[1]||0)+(X?0:-PI/2)+(s<0?PI:0),rz=r?.[2]||0
  ctx.B.add(c,X?cx+s*u:cx-s*v,y,X?cz+s*v:cz+s*u,lu,ly,lv,shape,rx||ry||rz?[rx,ry,rz,'YXZ']:null,o)
 }
 const box=(c,u0,u1,ya,yb,v0,v1,o)=>add(c,(u0+u1)/2,(ya+yb)/2,(v0+v1)/2,u1-u0,yb-ya,v1-v0,'box',null,o)
 return {X,L,W,h,cx,cz,y0,y1:b.y1,add,box,hash:ctx.hash}
}
// Round pieces in a long box: one per box width, so a row fills it.
const tiled=fn=>(ctx,b,p)=>{
 const w=b.x1-b.x0,d=b.z1-b.z0,X=w>=d,n=Math.max(1,Math.round(Math.max(w,d)/Math.min(w,d)))
 if(n<2)return fn(ctx,b,p)
 for(let j=0;j<n;j++){const a=(X?b.x0:b.z0)+j*(X?w:d)/n,c=a+(X?w:d)/n;fn(ctx,X?{...b,x0:a,x1:c}:{...b,z0:a,z1:c},p)}
}
const wheel=(f,u,y,v,r,t)=>{f.add(INK,u,y,v,r,t,r,'cyl8',[PI/2,0,0],{line:.015});f.add(CHROME,u,y,v,r*.5,t*1.06,r*.5,'cyl8',[PI/2,0,0],{line:0})}
// Yellow and black hazard band along u at height ya..yb on face v (a run of slanted chips).
function hazard(f,u0,u1,ya,yb,v){
 f.box(YEL,u0,u1,ya,yb,v-.01,v+.01,{line:0})
 const s=(yb-ya)*1.2
 for(let u=u0+s*.5;u<u1-s*.3;u+=s*2)f.add(INK,u,(ya+yb)/2,v,s*.6,(yb-ya)*.96,.04,'box',[0,0,.6],{line:0})// a standoff proud of the band (and, at W/2-.03, of a wall it stands against)
}

export const decor={
 // Ladder fire truck (cover): red body with a white stripe, cab with windows and a red/amber light bar, chrome lockers, a ladder
 // rack on the roof, six wheels. Cab toward +long (prop.flip reverses).
 firetruck(ctx,b,p){
  const f=frame(ctx,b,p.flip),{L,W,h,y0,y1}=f,c=p.color??FIRE,wr=Math.min(h*.36,W*.4,.9),cab=Math.min(L*.26,W*1.3)
  const deck=y0+h*.72,v=W/2
  f.box(0x3a3f4c,-L/2+.1,L/2-.1,y0+wr*.35,y0+wr*.75,-v*.8,v*.8,{line:.015})
  f.box(c,-L/2,L/2-cab,y0+wr*.55,deck,-v,v)
  f.box(c,L/2-cab,L/2,y0+wr*.55,y1-h*.06,-v*.96,v*.96)
  f.box(GLASS,L/2-.04,L/2+.012,deck-h*.08,y1-h*.12,-v*.8,v*.8,{line:0})// 1.2 cm proud of the cab
  for(const s of [-1,1]){
   f.box(GLASS,L/2-cab*.75,L/2-cab*.1,deck-h*.06,y1-h*.12,s*v*.96-.02,s*v*.96+.02,{line:0})
   f.box(WHITE,-L/2+.02,L/2-cab-.02,y0+h*.46,y0+h*.52,s*v-.01,s*v+.01,{line:0})// along the body, clear of its ends and the cab
   for(let k=0;k<3;k++){const u=-L/2+.25+k*(L-cab-.5)/3;f.box(CHROME,u+.06,u+(L-cab-.5)/3-.06,y0+h*.55,deck-h*.05,s*v-.02,s*v+.02,{line:.012})}
   for(const u of [L/2-cab*.5,-L/2+wr*.8,-L/2+wr*2])wheel(f,u,y0+wr/2,s*(v-W*.1+.012),wr,W*.2)// tyres 1.2 cm proud of the body's side
  }
  f.box(CHROME,L/2-.06,L/2+.012,y0+wr*.3,y0+wr*.7,-v,v,{line:.015})// bumper proud of the cab front
  for(const s of [-1,1])f.add(YEL,L/2+.005,y0+h*.4,s*v*.6,.04,h*.1,W*.16,'box',null,{line:0})
  for(const [s,col] of [[-1,RED],[1,YEL]])f.box(col,L/2-cab*.7,L/2-cab*.3,y1-h*.06,y1,s>0?0:-v*.5,s>0?v*.5:0,{line:.015})
  // ladder rack: two chrome rails with rungs, on short posts over the body
  const ry=deck+(y1-h*.06-deck)*.55
  for(const s of [-1,1]){
   f.box(CHROME,-L/2+.05,L/2-cab-.05,ry,ry+.1,s*v*.62-.06,s*v*.62+.06,{line:.012})
   for(const u of [-L/2+.4,L/2-cab-.4])f.box(STEEL,u-.05,u+.05,deck,ry,s*v*.62-.04,s*v*.62+.04,{line:0})
  }
  for(let u=-L/2+.3;u<L/2-cab-.2;u+=.45)f.box(CHROME,u-.04,u+.04,ry+.02,ry+.08,-v*.62,v*.62,{line:0})
 },
 // Hose-drying tower: brick shaft with white bands and windows, a hose hanging down, a bell cupola and a pointed roof.
 hosetower(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??BRICK,top=y0+h*.72
  f.box(c,-L/2,L/2,y0,top,-W/2,W/2)
  // layers out from the brick: bands 3 cm, windows and door 4.5 cm, sills 5.5 cm (and their outlines clear of those)
  for(let y=y0+1.6;y<top-.4;y+=1.8)f.box(WHITE,-L/2-.03,L/2+.03,y,y+.14,-W/2-.03,W/2+.03,{line:0})
  for(const s of [-1,1])for(const y of [y0+h*.36,y0+h*.58]){
   const [a,c]=[s*W/2-s*.02,s*W/2+s*.045].sort((p,q)=>p-q)
   f.box(NAVY,-L*.18,L*.18,y,y+h*.08,a,c,{line:.015})
   f.box(WHITE,-L*.22,L*.22,y-.06,y,s*W/2-.055,s*W/2+.055,{line:0})
  }
  f.box(NAVY,-L*.25,L*.25,y0,y0+Math.min(2.1,h*.26),W/2-.02,W/2+.045,{line:.02})
  f.add(0xf2d38a,L*.32,(y0+.3+top)/2,W/2-.08,.14,top-y0-.3,.14,'cyl8',null,{line:.012})
  f.box(WHITE,-L/2,L/2,top,top+.12,-W/2,W/2)
  for(const su of [-1,1])for(const sv of [-1,1])f.box(WHITE,su*L*.4-.07,su*L*.4+.07,top+.12,top+h*.14,sv*W*.4-.07,sv*W*.4+.07,{line:.012})
  f.add(GOLD,0,top+h*.09,0,L*.34,h*.07,W*.34,'ball8',null,{line:.02})
  f.add(RED,0,top+h*.14+(y1-top-h*.14)/2,0,L,y1-top-h*.14,W,'cone8',null,{line:.03})
 },
 // Brass fire pole on a round red landing mat.
 firepole(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W)
  f.add(RED,0,y0+.04,0,L,.08,W,'cyl8',null,{line:.015})
  f.add(GOLD,0,(y0+y1)/2,0,r*.42,h,r*.42,'cyl8',null,{line:.02})
  f.add(0xffe07a,0,(y0+y1)/2,0,r*.18,h,r*.18,'cyl8',null,{line:0})
  f.add(GOLD,0,y1-.05,0,r*.7,.1,r*.7,'cyl8',null,{line:.015})
 },
 // Fire hydrant: red barrel, gold cap and side nozzles.
 hydrant:tiled((ctx,b)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W)
  f.add(RED,0,y0+h*.05,0,r,h*.1,r,'cyl8')
  f.add(RED,0,y0+h*.45,0,r*.6,h*.7,r*.6,'cyl8')
  f.add(GOLD,0,y0+h*.82,0,r*.66,h*.08,r*.66,'cyl8',null,{line:.015})
  f.add(RED,0,y0+h*.9,0,r*.5,h*.2,r*.5,'ball8')
  f.add(GOLD,0,y1-.04,0,r*.16,.08,r*.16,'cyl8',null,{line:0})
  for(const s of [-1,1])f.add(GOLD,s*r*.34,y0+h*.55,0,r*.3,r*.22,r*.22,'cyl8',[0,0,PI/2],{line:.012})
 }),
 // Toll booth: white cabin with a green band and windows, a red roof, a striped barrier arm raised straight up at the
 // -long end, a coin basket at the +long end.
 tollbooth(ctx,b,p){
  const f=frame(ctx,b,p.flip),{L,W,h,y0,y1}=f,c=p.color??GRN,rf=Math.min(.3,h*.1),body=L*.72,u0=L/2-body
  f.box(CONC2,-L/2,L/2,y0,y0+.15,-W/2,W/2)
  f.box(WHITE,u0,L/2,y0+.15,y1-rf,-W/2+.08,W/2-.08)
  f.box(c,u0-.01,L/2+.01,y0+h*.3,y0+h*.4,-W/2+.06,W/2-.06,{line:0})
  for(const s of [-1,1])f.box(GLASS,u0+body*.12,L/2-body*.12,y0+h*.46,y1-rf-h*.1,s*(W/2-.08)-.02,s*(W/2-.08)+.02,{line:.015})
  f.box(GLASS,L/2-.02,L/2+.01,y0+h*.46,y1-rf-h*.1,-W*.3,W*.3,{line:.015})
  f.box(RED,u0-.04,L/2,y1-rf,y1,-W/2,W/2,{line:.03})
  f.box(YEL,u0+body*.3,L/2-body*.3,y1-rf*.4,y1+.03,-W*.2,W*.2,{line:.015})// its top over the roof's
  // barrier post and the raised arm
  const pu=-L/2+.22
  f.box(YEL,pu-.2,pu+.2,y0+.15,y0+1.1,-.2,.2,{line:.02})
  const ah=Math.max(2,h*1.1),n=6
  for(let k=0;k<n;k++)f.box(k%2?WHITE:RED,pu-.1,pu+.1,y0+1.1+k*ah/n,y0+1.1+(k+1)*ah/n,-.1,.1,{line:.015})
  f.add(RED,pu,y0+1.1+ah,0,.26,.26,.26,'ball8',null,{line:.015})
 },
 // Toll-plaza canopy (a ghost over the lane): a slab with a red-and-white striped fascia and lamps underneath.
 canopy(ctx,b){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f
  f.box(WHITE,-L/2,L/2,y0+h*.35,y1,-W/2,W/2)
  const m=Math.max(3,Math.round(W/.8))
  for(let k=0;k<m;k++){const v=-W/2+(k+.5)*W/m,a=k?v-W/m/2:-W/2+.01,c=k<m-1?v+W/m/2:W/2-.01;for(const s of [-1,1])f.box(k%2?RED:WHITE,s*L/2-.03,s*L/2+.03,y0+h*.35+.01,y1-h*.1,a,c,{line:0})}// the end stripes a centimetre in from the slab's sides
  for(let k=0;k<3;k++){const u=-L/2+(k+.5)*L/3;f.box(0xffe9a0,u-.3,u+.3,y0,y0+h*.35,-W*.2,W*.2,{line:.015})}
 },
 // Bridge abutment / car-park parapet: a concrete pier with panel lines, a cap and a hazard band at the foot.
 abutment(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,c=p.color??CONC
  f.box(c,-L/2,L/2,y0,y1-.25,-W/2+.03,W/2-.03)
  f.box(CONC2,-L/2,L/2,y1-.25,y1,-W/2,W/2)
  for(let u=-L/2+1.2;u<L/2-.6;u+=1.2)for(const s of [-1,1])f.box(CONC2,u-.03,u+.03,y0+.6,y1-.4,s*(W/2-.03)-.01,s*(W/2-.03)+.01,{line:0})
  for(const s of [-1,1])hazard(f,-L/2+.02,L/2-.02,y0+.1,y0+.5,s*(W/2-.03))
 },
 // Traffic light: concrete foot, steel pole, a navy head with red, amber and green lamps on both faces.
 trafficlight:tiled((ctx,b)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),hh=Math.min(1.3,h*.32)
  f.add(CONC2,0,y0+.08,0,r,.16,r,'cyl8',null,{line:.015})
  f.add(STEEL,0,(y0+y1-hh)/2,0,r*.22,y1-hh-y0,r*.22,'cyl8',null,{line:.015})
  f.box(NAVY,-r*.3,r*.3,y1-hh,y1,-r*.36,r*.36,{line:.025})
  for(const s of [-1,1])[RED,YEL,GRN].forEach((col,k)=>f.add(col,0,y1-hh*(.2+.3*k),s*(r*.36+.01),r*.36,r*.36,1,'pip',[0,s>0?0:PI,0],{line:0}))
  f.box(NAVY,-r*.32,r*.32,y1-.04,y1,-r*.4,r*.4,{line:.015})
 }),
 // Roundabout island (low, walkable): a red-and-white kerb ring round a grass mound with flowers.
 island(ctx,b){
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,n=16,R=Math.min(L,W)/2
  for(let k=0;k<n;k++){const a=(k+.5)/n*2*PI,s=2*PI*R/n
   f.add(k%2?WHITE:RED,Math.cos(a)*(R-.15),y0+h*.4+(k%2)*.005,Math.sin(a)*(R-.15),.3,h*.8+(k%2)*.01,s*1.02,'box',[0,-a,0],{line:.012})}// overlapping neighbours' tops a standoff apart
  f.add(GRASS,0,y0+h*.45,0,L*.9,h*.9,W*.9,'cyl8',null,{line:.02})
  f.add(GRASS2,0,y0+h*.7,0,L*.6,h*.6,W*.6,'ball8',null,{line:.015})
  for(let k=0;k<12;k++){const a=k*.52+ctx.hash(b.x0,b.z0)*6,r=R*(k%2?.55:.75)
   f.add([0xff5c8a,0xffd23c,WHITE][k%3],Math.cos(a)*r,y1,Math.sin(a)*r,.24,.14,.24,'ball8',null,{line:.01})}
 },
 // Street lamp: concrete foot, a tall green pole, a lantern with a warm glass and a cap.
 lamppost:tiled((ctx,b)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W)
  f.add(CONC2,0,y0+.1,0,r,.2,r,'cyl8',null,{line:.015})
  f.add(0x2f6b4a,0,(y0+y1-.7)/2,0,r*.24,y1-.7-y0,r*.24,'cyl8',null,{line:.015})
  f.add(0x2f6b4a,0,y1-.62,0,r*.6,.12,r*.6,'cyl8',null,{line:.015})
  f.add(0xffe9a0,0,y1-.35,0,r*.5,.45,r*.5,'cyl8',null,{line:.02})
  f.add(0x2f6b4a,0,y1-.06,0,r*.8,.14,r*.8,'cone8',null,{line:.02})
 }),
 // Dashed lane line along the box's long side (flat, walkable). The road colour itself is the area's deco.floor.
 dashes(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0}=f,n=Math.max(1,Math.round(L/2.4))
  for(let k=0;k<n;k++){const u=-L/2+(k+.5)*L/n;f.box(p.color??LINE,u-L/n*.27,u+L/n*.27,y0,y0+h,-W/2,W/2,{line:0})}
 },
 // Zebra crossing: white bars along v, spaced along u. Walkable.
 zebra(ctx,b){
  const f=frame(ctx,b),{L,W,h,y0}=f,n=Math.max(2,Math.round(L/.9))
  for(let k=0;k<n;k++){const u=-L/2+(k+.5)*L/n;f.box(LINE,u-L/n*.28,u+L/n*.28,y0,y0+h,-W/2,W/2,{line:0})}
 },
 // Parking bays: a back line along u and a divider across v every ~2.6 m, with a small P in each bay. Walkable.
 bays(ctx,b,p){
  const f=frame(ctx,b,p.flip),{L,W,h,y0}=f,n=Math.max(1,Math.round(L/2.6)),c=p.color??LINE
  f.box(c,-L/2,L/2,y0,y0+h,-W/2,-W/2+.14,{line:0})
  for(let k=0;k<=n;k++){const u=Math.max(-L/2+.07,Math.min(L/2-.07,-L/2+k*L/n));f.box(c,u-.07,u+.07,y0,y0+h,-W/2,W/2,{line:0})}
  for(let k=0;k<n;k++){const u=-L/2+(k+.5)*L/n;f.box(BLUE,u-.3,u+.3,y0,y0+h+STAND_OFF,W/2-.9,W/2-.3,{line:0,cells:[26,26,15,26,26,26]})}// a standoff over the lines
 },
 // Toy city bus (cover): two-tone body, a long window band, doors, destination board, wheels. Front toward +long.
 bus(ctx,b,p){
  const f=frame(ctx,b,p.flip),{L,W,h,y0,y1}=f,c=p.color??YEL,wr=Math.min(h*.3,W*.36,.8),v=W/2
  f.box(0x3a3f4c,-L/2+.15,L/2-.15,y0+wr*.3,y0+wr*.7,-v*.8,v*.8,{line:.015})
  f.box(c,-L/2,L/2,y0+wr*.5,y0+h*.55,-v,v)
  f.box(WHITE,-L/2,L/2,y0+h*.55,y1-h*.08,-v,v)
  f.box(c,-L/2,L/2,y1-h*.08,y1,-v*.96,v*.96)
  for(const s of [-1,1]){
   f.box(GLASS,-L/2+.3,L/2-.3,y0+h*.6,y1-h*.16,s*v-.02,s*v+.02,{line:.015})
   for(let u=-L/2+1.2;u<L/2-.6;u+=1.3)f.box(WHITE,u-.06,u+.06,y0+h*.6+STAND_OFF,y1-h*.16-STAND_OFF,s*v-.03,s*v+.03,{line:0})
   f.box(BLUE,-L/2+.02,L/2-.02,y0+h*.42,y0+h*.5,s*v-.01,s*v+.01,{line:0})
   for(const u of [L/2-wr*1.3,-L/2+wr*1.4])wheel(f,u,y0+wr/2,s*(v-W*.1+.012),wr,W*.2)// tyres 1.2 cm proud of the side
  }
  // door, windscreen and destination board a standoff and more proud of what they lie on
  f.box(NAVY,L/2-L*.12,L/2-L*.04,y0+wr*.6,y1-h*.16-.012,v-.03,v+.045,{line:.015})
  f.box(GLASS,L/2-.02,L/2+.012,y0+h*.5,y1-h*.14,-v*.85,v*.85,{line:.015})
  f.box(NAVY,L/2-.02,L/2+.012,y1-h*.14,y1-h*.04,-v*.7,v*.7,{line:0})
  f.box(0xffe07a,L/2-.01,L/2+.024,y1-h*.12,y1-h*.06,-v*.6,v*.6,{line:0})
  for(const s of [-1,1])f.add(YEL,L/2+.005,y0+h*.3,s*v*.7,.04,h*.08,W*.14,'box',null,{line:0})
 },
 // Bus shelter: blue frame, glass back and ends, a roof, a bench and a stop sign at one end.
 busshelter(ctx,b,p){
  const f=frame(ctx,b,p.flip),{L,W,h,y0,y1}=f,c=p.color??BLUE,t=.08
  for(const su of [-1,1])for(const sv of [-1,1])f.box(c,su*L/2-(su>0?t:0),su*L/2+(su<0?t:0),y0,y1-.12,sv*W/2-(sv>0?t:0),sv*W/2+(sv<0?t:0),{line:.015})
  f.box(GLASS,-L/2+t,L/2-t,y0+.2,y1-.3,-W/2,-W/2+.05,{line:.012})
  for(const s of [-1,1])f.box(GLASS,s*L/2-(s>0?.05:0),s*L/2+(s<0?.05:0),y0+.2,y1-.3,-W/2+t,W/2-t,{line:.012})
  f.box(c,-L/2,L/2,y1-.12,y1,-W/2,W/2,{line:.025})
  f.box(WOOD,-L/2+.3,L/2-.3,y0+.42,y0+.5,-W/2+.12,-W/2+.5,{line:.012})
  for(const u of [-L/3,L/3])f.box(STEEL,u-.05,u+.05,y0,y0+.42,-W/2+.25,-W/2+.35,{line:0})
  f.box(YEL,-L/2+t,L/2-t,y0+h*.72,y0+h*.8,-W/2+.05,-W/2+.08,{line:0})
 },
 // Street sign on a post: a square plate with the prop's letter (default P).
 signpost:tiled((ctx,b,p)=>{
  const f=frame(ctx,b),{L,W,h,y0,y1}=f,r=Math.min(L,W),ch=(p.label||'P').toUpperCase().charCodeAt(0)-65,cell=ch>=0&&ch<26?ch:15
  f.add(CONC2,0,y0+.05,0,r,.1,r,'cyl8',null,{line:.012})
  f.add(STEEL,0,(y0+y1)/2,0,r*.2,h,r*.2,'cyl8',null,{line:.015})
  const s=Math.min(r*.95,.9),B=26
  f.box(WHITE,-s/2,s/2,y1-s-.05,y1-.05,-.05,.05,{cells:[B,B,B,B,cell,cell],line:.03})
  f.box(p.color??BLUE,-s/2-.04,s/2+.04,y1-s-.09,y1-s-.05,-.06,.06,{line:0})
 }),
 // Play mountain over the tunnel roof (a ghost): grassy hills, rocky peaks with snow caps, little fir trees and a stone
 // arch over each tunnel mouth at the long ends.
 mountain(ctx,b,p){
  const f=frame(ctx,b),{L,W,h,y0}=f,H=ctx.hash
  f.box(ROCK2,-L/2+.01,L/2-.01,y0,y0+.3,-W/2+.01,W/2-.01)// a standoff inside the arch piers' faces
  for(let k=0;k<5;k++){const u=-L/2+(k+.5)*L/5,s=.9+H(b.x0,k)*.3
   f.add(k%2?GRASS:GRASS2,u,y0+h*.12*s,0,L/5,h*.24*s,W,'ball8',null,{line:.03})}
  const peaks=[[-.12,1,.62],[.2,.78,.5],[-.36,.6,.3],[.38,.5,.26]]
  for(const [t,k,s] of peaks){const u=t*L,ph=h*k,pu=Math.min(L*s,(L/2-Math.abs(u))*2),pv=Math.min(W,W*1.8*s)
   f.add(k>.8?ROCK:ROCK2,u,y0+ph/2,0,pu,ph,pv,'cone8',null,{line:.035})
   f.add(WHITE,u,y0+ph*.86,0,pu*.3,ph*.28,pv*.3,'cone8',null,{line:.025})}
  for(let k=0;k<8;k++){const th=Math.min(1+H(k,7)*.8,W*.3),u=(H(k,3,b.x0)-.5)*(L-th),v=(k%2?1:-1)*(W/2-th*.4)
   f.add(0x7a4a2e,u,y0+.3+h*.05,v,.2,h*.1,.2,'cyl8',null,{line:.01})
   f.add(0x2f8a3a,u,y0+.3+h*.1+th/2,v,th*.7,th,th*.7,'cone8',null,{line:.02})}
  // a stone arch over each tunnel mouth: two piers and a lintel at the long ends
  for(const s of [-1,1]){const u=s*(L/2-.3)
   for(const sv of [-1,1])f.box(STEEL,u-.3,u+.3,y0,y0+h*.35,sv*W/2-(sv>0?.6:0),sv*W/2+(sv<0?.6:0),{line:.025})
   f.box(ROCK2,u-.3,u+.3,y0+h*.35,y0+h*.45,-W/2,W/2,{line:.025})}
 },
}

// Non-prop looks: a ramp drawn as a fire truck's ladder (red truss with chrome rails and rungs), a tunnel roof slab.
export const looks={
 ladder(ctx,r){
  const {B}=ctx,X=r.axis==='x',lo=r.sign>0?r.y0:r.y1,hi=r.sign>0?r.y1:r.y0,L=X?r.x1-r.x0:r.z1-r.z0,W=X?r.z1-r.z0:r.x1-r.x0
  const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,base=Math.min(lo,hi)-.35,H=hi-lo,up=H>=0
  const ry=X?(up?PI/2:-PI/2):(up?0:PI),span=Math.abs(H)+.35
  B.add(FIRE,cx,base,cz,W,span,L,'wedge',[0,ry,0])
  const ang=Math.atan2(H,L),len=Math.hypot(L,H),at=(t,v,y)=>{const a=(X?r.x0:r.z0)+t*L,bb=(X?cz:cx)+v;return X?[a,y,bb]:[bb,y,a]}
  const yAt=t=>lo+H*t
  B.add(0x3a3f4c,cx,(lo+hi)/2-.03,cz,X?len:W*.96,.06,X?W*.96:len,'box',X?[0,0,ang]:[-ang,0,0],{line:.012})
  for(const s of [-1,1]){
   const [x,y,z]=at(.5,s*(W/2-.12),(lo+hi)/2+.13)// the rails' feet clear of the deck's outline (square to the slope)
   B.add(CHROME,x,y,z,X?len:.16,.14,X?.16:len,'box',X?[0,0,ang]:[-ang,0,0],{line:.015})
  }
  // the truck body under the ladder: wheels on both sides
  for(const s of [-1,1])for(const t of [.62,.86]){const [x,y,z]=at(t,s*(W/2-.02),Math.min(lo,hi)+.42)
   B.add(INK,x,y,z,.84,.14,.84,'cyl8',X?[PI/2,0,0]:[0,0,PI/2],{line:.015});B.add(CHROME,x,y,z,.4,.16,.4,'cyl8',X?[PI/2,0,0]:[0,0,PI/2],{line:0})}
  const n=Math.max(4,Math.round(len/.42))
  for(let k=0;k<n;k++){const t=(k+.5)/n,[x,y,z]=at(t,0,yAt(t)+.05);B.add(CHROME,x,y,z,X?.08:W-.3,.05,X?W-.3:.08,'box',null,{line:0})}
 },
 // Raised concrete slab (overpass, car-park deck): road-grey top with white edge lines, a concrete body and a coloured
 // fascia band; under-beams at each end.
 slab(ctx,b,area){
  const {B}=ctx,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,w=b.x1-b.x0,d=b.z1-b.z0,h=b.y1-b.y0,X=w>=d,top=area?.deco?.floor??ASPH
  B.add([CONC,CONC,top,CONC2,CONC,CONC],cx,(b.y0+b.y1)/2,cz,w,h,d)
  const acc=area?.deco?.accent??BLUE
  B.add(acc,cx,b.y0+h*.5,cz,w+.06,h*.36,d+.06,'box',null,{line:0})// 3 cm proud: clear of a ramp's outline at an end
  for(const s of [-1,1])B.add(LINE,X?cx:cx+s*(w/2-.35),b.y1+.005,X?cz+s*(d/2-.35):cz,X?w-.4:.12,.01,X?.12:d-.4,'box',null,{line:0})
 },
 tunnel(ctx,b){
  const {B}=ctx,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,w=b.x1-b.x0,d=b.z1-b.z0,X=w>=d
  B.add(ROCK2,cx,(b.y0+b.y1)/2,cz,w-.02,b.y1-b.y0,d-.02)// a standoff in from the walls' outer faces
  const L=X?w:d,n=Math.max(2,Math.round(L/2))
  for(let k=0;k<n;k++){const t=-L/2+(k+.5)*L/n;B.add(k%2?ROCK:0x8c7868,X?cx+t:cx,b.y0-.01,X?cz:cz+t,X?L/n*.9:w*.96,.02,X?d*.96:L/n*.9,'box',null,{line:0})}
  for(let k=0;k<n;k+=2){const t=-L/2+(k+.5)*L/n;B.add(0xffe08a,X?cx+t:cx,b.y0-.03,X?cz:cz+t,.5,.04,.5,'box',null,{line:.01})}
 },
}
