// Comic-book HUD. drawHud(ctx,w,h,view) is pure: it reads only `view`, clears nothing, and leaves ctx state as found.
// Colours anywhere in view may be a hex number (0xf23222) or a CSS string. Ages (`age`) are seconds since the event.
// Angles are radians. Every section except `me` is optional; missing sections are simply not drawn.
//
// view = {
//  t,                        seconds, drives pulses/blinks
//  mode:'dm'|'tdm'|'de',
//  me:{name, team, color, hp, armor, alive, cash, kit, hasBomb,
//      x,y,z, yaw,           world position (feet) + yaw, for the minimap
//      weapon:{id, name, mag, magSize, reserve, auto,
//              reload:0..1|0 (progress while reloading),
//              cycle:0..1|null (Ratchet bolt cycle progress, 0 = just fired, 1 = ready; null = no cycle bar),
//              cues:[0..1]   (cycle cue marks, e.g. [.23] clack; latch is the end)},
//      nades:['firecracker'|'talc'|'flashcap'], slot:'pistol'|'primary'|'nade'},
//  spectating:null|{name?, color, respawn?:seconds},    shown when me.alive is false; no name = K.O. card for me.
//                            The killer and weapon come from the newest feed row whose victim is me.name.
//  crosshair:{spread (radians, half-angle), fov (vertical degrees of the camera), ads:0..1, scoped:bool, zoom?},
//  hit:null|{age, kind:'hit'|'kill'|'head'},            hitmarker; drawn for .35 s
//  damage:[{dir, age}],      dir: attacker bearing relative to view, 0 ahead, +PI/2 right (see relAngle); drawn for 1 s
//  hurt:0..1,                red flash after taking damage
//  flash:0..1,               flashcap whiteout
//  feed:[{killer, killerColor, victim, victimColor, weapon (display name), head, mine, age}], newest first; fades 5..6 s
//  banner:null|{text, sub?, color?, age, dur?}            big pop-in caption (K.O.!, HEADSHOT!, ROUND WON, BOMB PLANTED...)
//  top:{left:{label,value,color}, right:{label,value,color}, time (seconds left), round?, goal?:'FIRST TO 30', phase?:'BUY'|'LIVE'|'POST'},
//  bomb:null|{state:'carried'|'dropped'|'planted'|'defused'|'exploded', carrier?, where?, site?, fuse?, fuseMax?,
//       x?,z?,y? (dropped position for the minimap), attack (team id that carries it),
//       action:null|'plant'|'defuse', progress:0..1, kit?},
//  callout:'Book Bridge',
//  streak:{count, rewards:[{at:3, name:'PAPER PLANE', key:'Z', ready, active?}]},   DM, TDM and the objective modes (not DE)
//  map:{areas:[{x0,z0,x1,z1,y,label?,tag?}], sites:[{name,x,z,y}], levels?:[y...]}  (a compiled level works as-is)
//  dots:[{x,y,z,color, kind:'mate'|'enemy'|'ping', yaw?}],   main decides who is visible (radar, sight, team)
//  mapRange:meters shown from centre to edge (default 22),
//  scoreboard:null|{title?, rows:[{name, team, color, kills, deaths, cash?, alive, me?, bomb?, kit?}]},
//  buy:null|{time (seconds left), items:[{key:'1', name, price, kind?, owned}]},   affordability = me.cash>=price
//                            DE: shop while alive. DM/TDM: loadout picker while K.O. (no prices, owned = selected)
//                            drawHud writes back buy.panel and buy.rects[i] ({x,y,w,h}, where it drew them) for touch taps
//                            buy.touch: the loadout picker is on the touch pad (touch.js), so no cards on the view
//  chat:[{name, color, text, age}],  bot team callouts; fades 4..5 s
//  docked:bool,             touch grips show the minimap, area label and kill feed in their own screens
//                            (drawMapScreen, drawFeedScreen), so the view leaves them out
//  lift:null|{left,right},   touch pods over the view's bottom corners: px they reach up from the bottom, so the
//                            health (left), ammo and streak (right) panels and the chat sit above them
//  prompt:null|string,       small hint under the crosshair ('PRESS E TO PICK UP')
//  obj:null|{kind:'flags'|'hill'|'teddy',                objective modes (modes.js); colours null = neutral
//    forts?:[{name, x,y,z, r, color, capColor (team taking it), progress:0..1, contested}],
//    hill?:{x,y,z, r, color, contested, here, owner},
//    teddies?:[{team, color, state:'home'|'carried'|'dropped', carrier?, mine, x,y,z, home:{x,y,z}, left?:seconds}],
//    action?:{label, progress:0..1, color},             capture bar while I stand in a zone
//    markers:[{sx,sy (0..1 of the screen), behind, label, color, dist (m), contested?, small?}]}  world markers
// }
//
// relAngle(me, x, z) -> the `dir` for a damage arc from a source at (x,z).

const INK='#10131c',PAPER='#fff6dc',YEL='#ffd23f',RED='#f23222',BLUE='#197cff',GOLD='#ffb000',GREEN='#3ddc6a'
const FONT=`Impact,'Arial Black',sans-serif`
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const num=(v,d=0)=>Number.isFinite(v)?v:d
// Lift dark team/DM colours so names stay readable on the navy panels.
const bright=col=>{const m=/^#([0-9a-f]{6})$/i.exec(col);if(!m)return col
 const n=parseInt(m[1],16),rgb=[n>>16,n>>8&255,n&255],L=(.3*rgb[0]+.59*rgb[1]+.11*rgb[2])/255
 return L>=.5?col:'#'+rgb.map(x=>Math.round(x+(255-x)*(.5-L)*1.4).toString(16).padStart(2,'0')).join('')}
export const css=c=>typeof c==='number'?'#'+c.toString(16).padStart(6,'0'):c||PAPER
export const relAngle=(me,x,z)=>{let a=Math.atan2(x-me.x,-(z-me.z))-me.yaw;return Math.atan2(Math.sin(a),Math.cos(a))}
const mmss=s=>{s=Math.max(0,Math.ceil(num(s)));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

let S=1,c=null
const font=(n,w='900')=>c.font=`${w} ${Math.round(n*S)}px ${FONT}`
function text(s,x,y,n,fill=PAPER,align='center',ink=true){
 s=String(s);font(n);c.textAlign=align;c.textBaseline='middle'
 if(ink){c.lineJoin='round';c.lineWidth=Math.max(2,n*S*.2);c.strokeStyle=INK;c.strokeText(s,x,y)}
 c.fillStyle=fill;c.fillText(s,x,y)
}
const tw=(s,n)=>{font(n);return c.measureText(String(s)).width}
function poly(pts){c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath()}
// Slanted comic caption box, with an offset ink drop shadow.
function caption(x,y,w,h,fill=PAPER,slant=.18,dots=false){
 const k=h*slant,o=4*S
 poly([x+k+o,y+o,x+w+o,y+o,x+w-k+o,y+h+o,x+o,y+h+o]);c.fillStyle=INK;c.fill()
 const P=()=>poly([x+k,y,x+w,y,x+w-k,y+h,x,y+h])
 P();c.fillStyle=fill;c.fill()
 if(dots){c.save();c.clip();halftone(x,y,w,h);c.restore();P()}
 c.lineWidth=3*S;c.strokeStyle=INK;c.lineJoin='miter';c.stroke()
}
// Halftone dots fading across a panel: one path, bounded count.
// Dots shrink from the top-left corner so text on the panel stays clear.
function halftone(x,y,w,h,color='rgba(16,19,28,.13)'){
 const g=Math.max(6*S,Math.max(w,h)/45),D=Math.hypot(w,h)*.6;c.beginPath()
 for(let j=0,yy=y+g/2;yy<y+h;j++,yy+=g)for(let xx=x+(j&1?g/2:0);xx<x+w;xx+=g){
  const f=1-Math.hypot(xx-x,yy-y)/D;if(f<=0)continue
  const r=g*.45*f;c.moveTo(xx+r,yy);c.arc(xx,yy,r,0,Math.PI*2)
 }
 c.fillStyle=color;c.fill()
}
function bar(x,y,w,h,f,fill,back='rgba(16,19,28,.55)'){
 c.fillStyle=back;c.fillRect(x,y,w,h);c.fillStyle=fill;c.fillRect(x,y,w*clamp(num(f),0,1),h)
 c.lineWidth=2*S;c.strokeStyle=INK;c.strokeRect(x,y,w,h)
}
function burst(x,y,rx,ry,n,fill){
 const p=[];for(let i=0;i<n*2;i++){const a=i/n/2*Math.PI*2,q=i&1?.66:1;p.push(x+Math.cos(a)*q*rx,y+Math.sin(a)*q*ry)}
 poly(p);c.fillStyle=fill;c.fill();c.lineWidth=4*S;c.strokeStyle=INK;c.stroke()
}
const fade=(age,from,to)=>clamp((to-num(age))/(to-from),0,1)

export function drawHud(ctx,w,h,view){
 if(!view||!view.me||!(w>0&&h>0))return
 c=ctx;S=clamp(Math.min(w/1280,h/720),.6,2.5)
 c.save()
 view.taps={} // where the tappable HUD parts went (touch: swap, reload, buy, scores), in canvas CSS px
 if(view.end){scoreboard(w,h,view);return c.restore()}
 const v=view,me=v.me,alive=me.alive!==false&&num(me.hp)>0
 const scoped=alive&&v.crosshair?.scoped
 if(scoped)scope(w,h,v)
 vignette(w,h,v,alive)
 if(alive&&!scoped)crosshair(w,h,v)
 const shop=v.buy&&(alive||v.mode!=='de'),menu=shop||v.scoreboard
 if(alive)hitmarker(w,h,v.hit)
 if(alive&&!menu)damageArcs(w,h,v.damage)
 if(v.obj&&!menu)markers(w,h,v.obj.markers,v.t)
 topBar(w,v);bombStatus(w,h,v,alive);objStatus(w,h,v,alive)
 if(!v.docked)feed(w,v.feed),minimap(v)
 if(v.callout&&!v.docked)text(String(v.callout).toUpperCase(),20*S+90*S,(mmSize()+40)*S,15,YEL)
 const lh=h-num(v.lift?.left),rh=h-num(v.lift?.right)
 chat(lh,v.chat)
 if(alive){health(lh,me,v.mode,v.taps);ammo(w,rh,me,v.taps,num(v.t),!!v.lift);streaks(w,rh,v.streak)}
 else spectate(w,h,v)
 if(alive&&v.prompt)text(v.prompt,w/2,h/2+90*S,16,YEL)
 if(!menu)banner(w,h,v.banner,v.t)
 if(shop&&!(v.buy.touch&&!alive))buyMenu(w,h,v,!alive)
 if(v.scoreboard)scoreboard(w,h,v)
 if(num(v.flash)>0){c.globalAlpha=clamp(v.flash,0,1);c.fillStyle='#fff';c.fillRect(0,0,w,h);c.globalAlpha=1}
 c.restore()
}

function crosshair(w,h,v){
 const ch=v.crosshair||{},X=w/2,Y=h/2,ads=clamp(num(ch.ads),0,1)
 const fov=num(ch.fov,75)*Math.PI/360,px=Math.tan(clamp(num(ch.spread,.02),0,.5))/Math.tan(fov)*h/2
 const gap=clamp(4*S+px,4*S,120*S),len=(10-4*ads)*S,th=3*S
 c.fillStyle=INK
 for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
  const x=X+dx*(gap+len/2),y=Y+dy*(gap+len/2),a=dx?len:th,b=dx?th:len
  c.fillRect(x-a/2-1.5*S,y-b/2-1.5*S,a+3*S,b+3*S)
 }
 c.fillStyle=PAPER
 for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
  const x=X+dx*(gap+len/2),y=Y+dy*(gap+len/2),a=dx?len:th,b=dx?th:len
  c.fillRect(x-a/2,y-b/2,a,b)
 }
 c.fillStyle=YEL;c.fillRect(X-1.5*S,Y-1.5*S,3*S,3*S)
}
function scope(w,h,v){
 const X=w/2,Y=h/2,r=h*.46,t=num(v.t)
 c.beginPath();c.rect(0,0,w,h);c.arc(X,Y,r,0,Math.PI*2,true);c.fillStyle=INK;c.fill('evenodd')
 c.beginPath();c.arc(X,Y,r,0,Math.PI*2);c.lineWidth=10*S;c.strokeStyle=YEL;c.stroke()
 c.lineWidth=4*S;c.strokeStyle=INK;c.beginPath();c.arc(X,Y,r-7*S,0,Math.PI*2);c.stroke()
 c.lineWidth=2*S;c.beginPath();c.moveTo(X-r,Y);c.lineTo(X-6*S,Y);c.moveTo(X+6*S,Y);c.lineTo(X+r,Y)
 c.moveTo(X,Y-r);c.lineTo(X,Y-6*S);c.moveTo(X,Y+6*S);c.lineTo(X,Y+r);c.stroke()
 c.fillStyle=RED;for(let i=-4;i<=4;i++)if(i)c.fillRect(X+i*r/6-2*S,Y-2*S,4*S,4*S),c.fillRect(X-2*S,Y+i*r/6-2*S,4*S,4*S)
 c.beginPath();c.arc(X,Y,2.5*S,0,Math.PI*2);c.fillStyle=RED;c.fill()
 const sway=Math.sin(t*1.3)*2*S
 text('ZOOM x'+num(v.crosshair.zoom,4),X+r*.45,Y+r*.6+sway,15,YEL)
}
function vignette(w,h,v,alive){
 const hp=num(v.me.hp),low=alive?clamp((40-hp)/40,0,1)*(.75+.25*Math.sin(num(v.t)*6)):0
 const a=Math.max(low*.85,clamp(num(v.hurt),0,1)*.6)
 if(a<=0)return
 const g=c.createRadialGradient(w/2,h/2,h*.25,w/2,h/2,Math.hypot(w,h)/2)
 g.addColorStop(0,'rgba(242,50,34,0)');g.addColorStop(1,`rgba(200,20,10,${a.toFixed(3)})`)
 c.fillStyle=g;c.fillRect(0,0,w,h)
}
function hitmarker(w,h,hit){
 if(!hit||num(hit.age,9)>.35)return
 const X=w/2,Y=h/2,a=fade(hit.age,.15,.35),k=hit.kind,col=k==='head'?GOLD:k==='kill'?RED:'#fff'
 const r0=(k==='hit'?8:10)*S,r1=r0+(k==='hit'?9:14)*S
 c.globalAlpha=a;c.lineCap='round'
 for(const[lw,s]of[[7,INK],[3.5,col]]){
  c.lineWidth=lw*S;c.strokeStyle=s;c.beginPath()
  for(const[dx,dy]of[[1,1],[1,-1],[-1,1],[-1,-1]])c.moveTo(X+dx*r0*.7,Y+dy*r0*.7),c.lineTo(X+dx*r1*.7,Y+dy*r1*.7)
  c.stroke()
 }
 c.globalAlpha=1;c.lineCap='butt'
}
function damageArcs(w,h,list){
 if(!list?.length)return
 const X=w/2,Y=h/2,r=Math.min(w,h)*.2
 for(const d of list){
  const a=fade(d.age,.4,1);if(a<=0)continue
  const ang=num(d.dir)-Math.PI/2
  c.globalAlpha=a
  for(const[lw,s]of[[14,INK],[8,RED]]){c.lineWidth=lw*S;c.strokeStyle=s;c.beginPath();c.arc(X,Y,r,ang-.32,ang+.32);c.stroke()}
  // pointer tick toward the source
  poly([X+Math.cos(ang)*(r+20*S),Y+Math.sin(ang)*(r+20*S),X+Math.cos(ang-.09)*(r+6*S),Y+Math.sin(ang-.09)*(r+6*S),X+Math.cos(ang+.09)*(r+6*S),Y+Math.sin(ang+.09)*(r+6*S)])
  c.fillStyle=RED;c.fill();c.lineWidth=2*S;c.strokeStyle=INK;c.stroke()
 }
 c.globalAlpha=1
}

function topBar(w,v){
 const T=v.top;if(!T)return
 const X=w/2,bw=360*S,bh=58*S,y=12*S
 caption(X-bw/2,y,bw,bh,'#22283a',.2,false)
 v.taps.scores={x:X-bw/2,y:0,w:bw,h:y+bh+18*S}
 for(const[side,s]of[[-1,T.left],[1,T.right]])if(s){
  const x=X+side*bw*.33
  caption(x-46*S,y+6*S,92*S,bh-12*S,css(s.color),.2,true)
  text(s.value??0,x,y+bh/2-3*S,30,PAPER)
  text(String(s.label||'').toUpperCase(),x,y+bh+10*S,12,PAPER)
 }
 const low=num(T.time)<=10&&T.phase!=='BUY'
 text(mmss(T.time),X,y+bh/2-6*S,26,low&&Math.sin(num(v.t)*10)>0?RED:YEL)
 const sub=[T.round?'ROUND '+T.round:'',T.phase&&T.phase!=='LIVE'?T.phase:'',T.goal||''].filter(Boolean).join(' · ')
 if(sub)text(sub,X,y+bh-10*S,12,PAPER)
}
function bombStatus(w,h,v,alive){
 const b=v.bomb;if(!b)return
 const X=w/2,y=104*S,mine=v.me.team===b.attack,t=num(v.t)
 let msg,col=PAPER
 if(b.state==='planted'){
  const f=num(b.fuse),fm=num(b.fuseMax,40)
  msg='BOMB PLANTED '+(b.site?'· '+b.site+' ':'')+'· '+Math.ceil(Math.max(0,f))
  col=f<10&&Math.sin(t*(f<5?24:12))>0?RED:YEL
  caption(X-130*S,y-14*S,260*S,28*S,INK,.25);text(msg,X,y,15,col,'center',false)
  bar(X-110*S,y+18*S,220*S,7*S,f/fm,f<10?RED:YEL)
 }else{
  if(b.state==='carried')msg=(b.carrier===v.me.name?'YOU HAVE THE BOMB':'BOMB · '+(b.carrier||'?')+(b.where?' · '+b.where:'')),col=mine?YEL:PAPER
  else if(b.state==='dropped')msg=mine?'BOMB DOWN'+(b.where?' · '+b.where:''):'',col=YEL
  else if(b.state==='defused')msg='BOMB DEFUSED',col=BLUE
  else if(b.state==='exploded')msg='KA-BOOM!',col=RED
  if(msg&&(mine||b.state!=='carried'))caption(X-tw(msg,13)/2-20*S,y-12*S,tw(msg,13)+40*S,24*S,INK,.25),text(msg,X,y,13,col,'center',false)
 }
 if(alive&&b.action){
  const lbl=b.action==='plant'?'PLANTING':'DEFUSING'+(b.kit?' (KIT)':''),Y=h/2+52*S
  caption(X-110*S,Y-14*S,220*S,46*S,PAPER,.15,true)
  text(lbl,X,Y,15,b.action==='plant'?RED:BLUE)
  bar(X-90*S,Y+12*S,180*S,10*S,b.progress,b.action==='plant'?RED:BLUE)
 }
}
// Objective strip under the top bar: fort badges, the band's holder, or both teddies; plus the capture bar.
const NEU='#d9cfb4',ccol=c=>c==null?NEU:css(c)
function badge(x,y,r,fill,label,ring=null,k=0,blink=false){
 circle(x,y,r,fill)
 if(ring!=null&&k>0){c.beginPath();c.arc(x,y,r+3*S,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp(k,0,1));c.lineWidth=4*S;c.strokeStyle=css(ring);c.stroke()}
 if(blink){c.beginPath();c.arc(x,y,r+3*S,0,Math.PI*2);c.lineWidth=4*S;c.strokeStyle=YEL;c.stroke()}
 text(label,x,y+1*S,r*.95/S,PAPER)
}
function objStatus(w,h,v,alive){
 const o=v.obj;if(!o)return
 const X=w/2,y=100*S,t=num(v.t),blink=Math.sin(t*10)>0
 if(o.kind==='flags'&&o.forts){
  o.forts.forEach((f,i)=>badge(X+(i-(o.forts.length-1)/2)*48*S,y,17*S,ccol(f.color),f.name,f.color==null?f.capColor:null,num(f.progress),f.contested&&blink))
 }else if(o.kind==='hill'&&o.hill){
  const H=o.hill,msg=H.contested?'BAND CONTESTED':H.color==null?'BAND · NOBODY':'BAND · '+(H.owner===v.me.team?'WE HOLD IT':'THEY HOLD IT')
  const ww=tw(msg,14)+44*S
  caption(X-ww/2,y-14*S,ww,28*S,H.contested?(blink?YEL:PAPER):ccol(H.color),.25)
  text(msg,X,y,14,H.contested||H.color==null?INK:PAPER,'center',H.color!=null&&!H.contested)
 }else if(o.kind==='teddy'&&o.teddies){
  for(const d of o.teddies){
   const side=d.team?1:-1,s=d.state==='home'?'HOME':d.state==='carried'?'TAKEN'+(d.carrier?' · '+String(d.carrier).toUpperCase():''):'DROPPED · '+Math.ceil(num(d.left))
   const msg=(d.mine?'OUR':'THEIR')+' TEDDY · '+s,ww=tw(msg,12)+30*S,x=X+side*(ww/2+8*S)-ww/2
   caption(x,y-12*S,ww,24*S,d.state==='home'?css(d.color):d.state==='carried'&&blink?YEL:PAPER,.25)
   text(msg,x+ww/2,y,12,d.state==='home'?PAPER:INK,'center',d.state==='home')
  }
 }
 const a=o.action
 if(alive&&a){
  const Y=h/2+52*S
  caption(X-110*S,Y-14*S,220*S,46*S,PAPER,.15,true)
  text(String(a.label||''),X,Y,15,css(a.color??INK))
  bar(X-90*S,Y+12*S,180*S,10*S,num(a.progress),css(a.color??INK))
 }
}
// World markers: a comic diamond with a label and the distance, pinned to the screen edge when off screen.
function markers(w,h,list,t){
 if(!list?.length)return
 for(const m of list){
  let x=num(m.sx,.5)*w,y=num(m.sy,.5)*h
  if(m.behind){x=w-x;y=h-70*S}
  const pad=40*S,edge=x<pad||x>w-pad||y<110*S||y>h-80*S||m.behind
  x=clamp(x,pad,w-pad);y=clamp(y,130*S,h-80*S)
  const r=(m.small?10:14)*S,fill=m.contested&&Math.sin(num(t)*10)>0?YEL:ccol(m.color)
  c.globalAlpha=edge?.8:1
  poly([x,y-r*1.2,x+r,y,x,y+r*1.2,x-r,y]);c.fillStyle=fill;c.fill();c.lineWidth=3*S;c.strokeStyle=INK;c.stroke()
  const L=String(m.label||'')
  if(L.length<=2)text(L,x,y+1*S,m.small?11:15,PAPER)
  else text(L,x,y-r*1.2-9*S,12,PAPER)
  if(Number.isFinite(m.dist))text(Math.round(m.dist)+' m',x,y+r*1.2+10*S,11,PAPER)
  c.globalAlpha=1
 }
}
function feed(w,list){
 if(!list?.length)return
 let y=14*S
 for(const r of list.slice(0,6)){
  const a=fade(r.age,5,6);if(a<=0)continue
  c.globalAlpha=a
  const k=String(r.killer||''),vi=String(r.victim||''),wp=String(r.weapon||'').toUpperCase()
  const kw=tw(k,17),ww=tw(wp,14)+16*S,hw=r.head?tw('HEAD',14)+14*S:0,vw=tw(vi,17),gap=8*S
  const rw=kw+ww+hw+vw+gap*4+24*S,rh=32*S,x=w-14*S-rw
  caption(x,y,rw,rh,r.mine?YEL:'rgba(16,19,28,.78)',.2,!!r.mine)
  let cx=x+14*S
  text(k,cx,y+rh/2,17,bright(css(r.killerColor)),'left');cx+=kw+gap
  caption(cx,y+4*S,ww,rh-8*S,PAPER,.25);text(wp,cx+ww/2,y+rh/2,14,INK,'center',false);cx+=ww+gap
  if(r.head){caption(cx,y+4*S,hw,rh-8*S,GOLD,.25);text('HEAD',cx+hw/2,y+rh/2,14,INK,'center',false);cx+=hw+gap}
  text(vi,cx,y+rh/2,17,bright(css(r.victimColor)),'left')
  y+=rh+6*S
 }
 c.globalAlpha=1
}
function banner(w,h,b,t){
 if(!b||!b.text)return
 const dur=num(b.dur,1.6),age=num(b.age),a=fade(age,dur-.3,dur);if(a<=0)return
 const pop=age<.18?.6+age/.18*.55:1+.04*Math.exp(-(age-.18)*8),X=w/2,Y=h/2-150*S
 // sized so the lower spikes stay clear of the crosshair and the bomb bar above
 c.save();c.globalAlpha=a;c.translate(X,Y);c.rotate(-.05);c.scale(pop,pop)
 burst(0,0,Math.max(150*S,tw(b.text,46)*.78),78*S,14,css(b.color||YEL))
 text(b.text,0,0,46,PAPER)
 if(b.sub)caption(-110*S,34*S,220*S,26*S,INK,.25),text(String(b.sub).toUpperCase(),0,47*S,15,YEL,'center',false)
 c.restore()
}

const mmSize=()=>200
function minimap(v,at){
 const m=v.map,me=v.me;if(!m?.areas?.length)return
 // at: {x,y,w,h} for a grip screen (any aspect: the range spans the short side), else the square top-left one
 const de=v.mode==='de',sw=at?.w??mmSize()*S,sh=at?.h??mmSize()*S,x0=at?.x??14*S,y0=at?.y??14*S,cx=x0+sw/2,cy=y0+sh/2,R=num(v.mapRange,22),k=Math.min(sw,sh)/2/R
 const yaw=num(me.yaw),cs=Math.cos(yaw),sn=Math.sin(yaw),mx=num(me.x),mz=num(me.z),my=num(me.y)
 // world (x,z) -> screen, rotated so the player's forward points up
 const P=(x,z)=>{const dx=x-mx,dz=z-mz;return[cx+(dx*cs+dz*sn)*k,cy+(-dx*sn+dz*cs)*k]}
 if(!at)caption(x0-6*S,y0-6*S,sw+12*S,sh+12*S,'#2a3146',0)
 c.save();c.beginPath();if(at&&c.roundRect)c.roundRect(x0,y0,sw,sh,10*S);else c.rect(x0,y0,sw,sh);c.clip()
 c.fillStyle='#1b2030';c.fillRect(x0,y0,sw,sh)
 const levels=levelsOf(m),cur=nearest(levels,floorAt(m,mx,mz,my)),quad=a=>{const p=[...P(a.x0,a.z0),...P(a.x1,a.z0),...P(a.x1,a.z1),...P(a.x0,a.z1)];poly(p)}
 const same=a=>Math.abs(num(a.y)-cur)<1.2,below=m.areas.filter(a=>!same(a)&&a.y<cur),above=m.areas.filter(a=>!same(a)&&a.y>cur)
 for(const a of below){quad(a);c.fillStyle='rgba(120,130,160,.25)';c.fill();c.lineWidth=1*S;c.strokeStyle='rgba(255,246,220,.2)';c.stroke()}
 for(const a of m.areas.filter(same)){
  quad(a);c.fillStyle=de&&(a.tag==='siteA'||a.tag==='siteB')?'#f0c84a':a.tag?.startsWith?.('spawn')?'#9fc3ff':'#e9dcb8';c.fill()
  c.lineWidth=2*S;c.strokeStyle=INK;c.stroke()
 }
 // upper floors: hatched, see-through, dashed outline
 for(const a of above){
  c.save();quad(a);c.fillStyle='rgba(255,246,220,.08)';c.fill();c.clip()
  const [ax,ay]=P(a.x0,a.z0),[bx,by]=P(a.x1,a.z1),[ex,ey]=P(a.x1,a.z0),[fx,fy]=P(a.x0,a.z1)
  const lx=Math.min(ax,bx,ex,fx),hx=Math.max(ax,bx,ex,fx),ly=Math.min(ay,by,ey,fy),hy=Math.max(ay,by,ey,fy)
  c.beginPath();for(let d=lx-(hy-ly);d<hx;d+=7*S)c.moveTo(d,hy),c.lineTo(d+(hy-ly),ly)
  c.lineWidth=1.5*S;c.strokeStyle='rgba(255,246,220,.45)';c.stroke();c.restore()
  quad(a);c.setLineDash([5*S,4*S]);c.lineWidth=1.5*S;c.strokeStyle='rgba(255,246,220,.7)';c.stroke();c.setLineDash([])
 }
 if(de)for(const s of m.sites||[]){const[x,y]=P(s.x,s.z);circle(x,y,11*S,Math.abs(num(s.y)-cur)<1.2?RED:'rgba(242,50,34,.5)');text(s.name,x,y+1*S,13,PAPER)}
 const b=v.bomb
 if(b&&Number.isFinite(b.x)&&(b.state==='planted'||b.state==='dropped'&&v.me.team===b.attack)){
  const[x,y]=P(b.x,b.z),on=Math.sin(num(v.t)*8)>0;c.fillStyle=on?RED:YEL;c.fillRect(x-5*S,y-5*S,10*S,10*S);c.lineWidth=2*S;c.strokeStyle=INK;c.strokeRect(x-5*S,y-5*S,10*S,10*S)
 }
 const o=v.obj
 if(o?.forts)for(const f of o.forts){const[x,y]=P(f.x,f.z);circle(x,y,10*S,ccol(f.color));text(f.name,x,y+1*S,12,PAPER)}
 if(o?.hill){
  const H=o.hill,[x,y]=P(H.x,H.z)
  c.beginPath();c.arc(x,y,num(H.r,5)*k,0,Math.PI*2);c.fillStyle='rgba(255,210,63,.18)';c.fill()
  c.lineWidth=3*S;c.strokeStyle=H.contested?YEL:ccol(H.color);c.stroke()
 }
 if(o?.teddies)for(const d of o.teddies){
  const[hx,hy]=P(num(d.home?.x),num(d.home?.z));c.lineWidth=2*S;c.strokeStyle=css(d.color);c.strokeRect(hx-6*S,hy-6*S,12*S,12*S)
  const[x,y]=P(d.x,d.z);circle(x,y,6*S,css(d.color));circle(x-4*S,y-5*S,2.5*S,css(d.color));circle(x+4*S,y-5*S,2.5*S,css(d.color))
 }
 for(const d of v.dots||[]){
  const[x,y]=P(d.x,d.z),dy=num(d.y)-my,col=css(d.color)
  if(d.kind==='ping'){c.beginPath();c.arc(x,y,7*S,0,Math.PI*2);c.lineWidth=2*S;c.strokeStyle=col;c.stroke();continue}
  if(Number.isFinite(d.yaw)){const a=d.yaw-yaw-Math.PI/2;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*10*S,y+Math.sin(a)*10*S);c.lineWidth=2*S;c.strokeStyle=INK;c.stroke()}
  circle(x,y,(d.kind==='enemy'?5:4.5)*S,Math.abs(dy)>1.6?'rgba(0,0,0,0)':col,col)
  if(Math.abs(dy)>1.6)text(dy>0?'▲':'▼',x+8*S,y,9,col,'center')
 }
 c.restore()
 // me: fixed arrow pointing up
 poly([cx,cy-9*S,cx+6*S,cy+6*S,cx,cy+2*S,cx-6*S,cy+6*S]);c.fillStyle=YEL;c.fill();c.lineWidth=2*S;c.strokeStyle=INK;c.stroke()
 text('N',...P(mx,mz-R*.9),11,'rgba(255,246,220,.6)')
 // level indicator: stacked bars, current one lit
 if(levels.length>1){
  const lx=at?x0+sw-28*S:x0+sw+12*S,bh=10*S
  levels.forEach((y,i)=>{const yy=y0+sh-(at?4*S:0)-(i+1)*(bh+4*S),on=Math.abs(y-cur)<.01
   c.fillStyle=on?YEL:'rgba(255,246,220,.3)';c.fillRect(lx,yy,22*S,bh);c.lineWidth=2*S;c.strokeStyle=INK;c.strokeRect(lx,yy,22*S,bh)
   if(on)text('L'+(i+1),at?lx-14*S:lx+36*S,yy+bh/2,13,YEL)})
 }
}
// ---------- touch grip screens (touch.js puts a canvas in each grip's top half; main.js draws them every frame) ----------
// Both take the screen's CSS size; the caller sets any device-pixel transform first. Like drawHud they read only
// `view` and leave ctx as found.
// Left grip: the minimap (forward up, level bars beside it) with the area label under it, fitted to the box.
export function drawMapScreen(ctx,w,h,view){
 if(!view?.me||!(w>0&&h>0))return
 c=ctx;c.save()
 const pad=6,label=view.callout?String(view.callout).toUpperCase():''
 S=clamp((w-2*pad)/mmSize(),.5,1.6)
 const lh=label?26*S:0,mw=w-2*pad,mh=Math.max(20,Math.min(h-2*pad-lh,1.5*mw)),y=Math.max(pad,(h-mh-lh)/2)
 if(view.map?.areas?.length)minimap(view,{x:pad,y,w:mw,h:mh})
 if(label){
  const n=Math.min(15,15*(w-10)/Math.max(1,tw(label,15)))
  text(label,w/2,y+mh+lh/2+2*S,n,YEL)
 }
 c.restore()
}
// Right grip: the kill feed, newest first, two compact lines a row (killer / weapon, HEAD, victim), clipped to the box.
export function drawFeedScreen(ctx,w,h,view){
 if(!view?.me||!(w>0&&h>0))return
 c=ctx;c.save()
 c.beginPath();c.rect(0,0,w,h);c.clip()
 S=clamp(w/170,.7,1.4)
 const pad=6*S,rw=w-2*pad,rh=40*S,rows=(view.feed||[]).filter(r=>fade(r.age,5,6)>0)
 if(!rows.length)text('NO K.O.s YET',w/2,h/2,12,'rgba(255,246,220,.28)','center',false)
 let y=pad
 const fit=(s,n,room)=>{s=String(s);if(tw(s,n)<=room)return s;while(s.length>1&&tw(s+'…',n)>room)s=s.slice(0,-1);return s+'…'}
 for(const r of rows.slice(0,6)){
  if(y+rh>h)break
  c.globalAlpha=fade(r.age,5,6)
  caption(pad,y,rw-4*S,rh,r.mine?YEL:'rgba(16,19,28,.85)',.08,!!r.mine)
  const x0=pad+8*S,room=rw-20*S,l1=y+11*S,l2=y+rh-11*S
  text(fit(r.killer||'',14,room),x0,l1,14,bright(css(r.killerColor)),'left')
  let cx=x0
  const wp=fit(String(r.weapon||'').toUpperCase(),10,room*.5),ww=tw(wp,10)+10*S
  caption(cx,l2-7*S,ww,14*S,PAPER,.2);text(wp,cx+ww/2,l2,10,INK,'center',false);cx+=ww+4*S
  if(r.head){const hw=tw('HEAD',10)+10*S;caption(cx,l2-7*S,hw,14*S,GOLD,.2);text('HEAD',cx+hw/2,l2,10,INK,'center',false);cx+=hw+4*S}
  text(fit('▸ '+String(r.victim||''),13,Math.max(10,x0+room-cx)),cx,l2,13,bright(css(r.victimColor)),'left')
  y+=rh+5*S
 }
 c.globalAlpha=1
 c.restore()
}
function circle(x,y,r,fill,line=INK){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.lineWidth=2*S;c.strokeStyle=fill==='rgba(0,0,0,0)'?line:INK;c.stroke()}
// distinct floor heights (merged within 1.2 m), lowest first
function levelsOf(m){
 const ys=(m.levels?.length?m.levels:m.areas.map(a=>num(a.y))).slice().sort((a,b)=>a-b),out=[]
 for(const y of ys)if(!out.length||y-out[out.length-1]>=1.2)out.push(y)
 return out.length?out:[0]
}
const nearest=(ls,y)=>ls.reduce((b,l)=>Math.abs(l-y)<Math.abs(b-y)?l:b,ls[0])
function floorAt(m,x,z,y){
 let best=-Infinity
 for(const a of m.areas)if(x>=Math.min(a.x0,a.x1)&&x<=Math.max(a.x0,a.x1)&&z>=Math.min(a.z0,a.z1)&&z<=Math.max(a.z0,a.z1)&&a.y<=y+.45&&a.y>best)best=a.y
 return best>-Infinity?best:y
}

function chat(h,list){
 if(!list?.length)return
 let y=h-150*S
 for(const m of list.slice(-4).reverse()){
  const a=fade(m.age,4,5);if(a<=0)continue
  c.globalAlpha=a
  const n='['+String(m.name||'')+']',s=String(m.text||''),nw=tw(n,13),ww=nw+tw(s,13)+34*S
  caption(16*S,y-12*S,ww,24*S,'rgba(16,19,28,.75)',.2)
  text(n,28*S,y,13,css(m.color),'left');text(s,34*S+nw,y,13,PAPER,'left')
  y-=30*S
 }
 c.globalAlpha=1
}
function health(h,me,mode,taps={}){
 const x=16*S,y=h-96*S,pw=260*S,ph=80*S,hp=Math.max(0,Math.ceil(num(me.hp))),ar=Math.max(0,Math.ceil(num(me.armor)))
 caption(x,y,pw,ph,PAPER,.12,true)
 text(hp,x+56*S,y+34*S,40,hp<35?RED:INK,'center',false)
 text('HP',x+56*S,y+64*S,13,INK,'center',false)
 bar(x+100*S,y+16*S,140*S,14*S,hp/100,hp<35?RED:css(me.color))
 // armor shield
 const sx=x+108*S,sy=y+46*S
 poly([sx,sy,sx+16*S,sy,sx+16*S,sy+12*S,sx+8*S,sy+20*S,sx,sy+12*S]);c.fillStyle=ar?BLUE:'rgba(16,19,28,.25)';c.fill();c.lineWidth=2*S;c.strokeStyle=INK;c.stroke()
 text(ar,sx+24*S,sy+10*S,16,INK,'left',false)
 let ix=x+170*S
 if(mode==='de'){text('$'+num(me.cash),x+pw-24*S,y-12*S,18,GREEN,'right');taps.buy={x:x+pw-120*S,y:y-30*S,w:120*S,h:34*S}}
 if(me.kit){caption(ix,y+44*S,28*S,22*S,GREEN,.2);text('KIT',ix+14*S,y+55*S,9,INK,'center',false);ix+=34*S}
 if(me.hasBomb){caption(ix,y+44*S,40*S,22*S,RED,.2);text('BOMB',ix+20*S,y+55*S,9,PAPER,'center',false)}
}
function ammo(w,h,me,taps={},t=0,touch=false){
 const W=me.weapon;if(!W)return
 const pw=280*S,ph=80*S,x=w-16*S-pw,y=h-96*S
 // Low mag with rounds to load: the whole panel flashes red (~2.5 Hz) so it gets tapped (T, 20 Dec).
 const magN=num(W.mag),hasMag=Number.isFinite(W.magSize)&&W.magSize>0
 const lowFlash=hasMag&&!(W.reload>0)&&num(W.reserve)>0&&magN<W.magSize&&magN<=Math.ceil(W.magSize*.25)
 const on=lowFlash&&Math.sin(t*16)>-.2
 caption(x,y,pw,ph,on?RED:PAPER,.12,!on)
 taps.lowFlash=lowFlash
 // Touch: the weapon name half swaps, the ammo count half reloads.
 taps.swap={x,y,w:pw*.45,h:ph};taps.reload={x:x+pw*.45,y,w:pw*.55,h:ph}
 text(String(W.name||W.id||'').toUpperCase(),x+20*S,y+18*S,16,on?PAPER:INK,'left',false)
 const melee=!Number.isFinite(W.magSize)||W.magSize<=0
 if(W.reload>0){
  text('RELOADING',x+pw-24*S,y+42*S,22,RED,'right',false);bar(x+24*S,y+60*S,pw-56*S,9*S,W.reload,YEL)
 }else if(!melee){
  const mag=Math.max(0,num(W.mag)),lowA=mag<=Math.ceil(W.magSize*.25)
  text(mag,x+pw-90*S,y+42*S,38,on?PAPER:lowA?RED:INK,'right',false)
  text('/ '+(num(W.reserve)>0?'∞':0),x+pw-84*S,y+50*S,16,on?PAPER:INK,'left',false)
  if(lowFlash&&!(W.cycle!=null&&W.cycle<1))text(touch?'TAP TO RELOAD':'R  RELOAD',x+pw-24*S,y+68*S,11,on?PAPER:RED,'right',false)
  if(W.cycle!=null&&W.cycle<1){
   const bx=x+64*S,by=y+64*S,bw=pw-96*S
   bar(bx,by,bw,7*S,W.cycle,YEL)
   c.fillStyle=INK;for(const q of W.cues||[])c.fillRect(bx+bw*clamp(num(q),0,1)-1*S,by-3*S,2*S,13*S)
   text('CYCLE',bx-6*S,by+4*S,11,INK,'right',false)
  }
 }else text('KNOCK-OUT',x+pw-24*S,y+46*S,22,INK,'right',false)
 // nades as little caps
 const nc={firecracker:RED,talc:'#ddd',flashcap:YEL};let nx=x+20*S
 for(const n of me.nades||[]){circle(nx+6*S,y+42*S,6*S,nc[n]||PAPER);nx+=16*S}
}
function streaks(w,h,st){
 if(!st)return
 const x=w-16*S,y=h-118*S
 text(num(st.count)+' KO STREAK',x,y,18,YEL,'right')
 ;(st.rewards||[]).forEach((r,i)=>{
  const yy=y-32*S*(i+1),s=`[${r.key}] ${r.at}  ${r.name}`,ww=tw(s,15)+26*S
  caption(x-ww,yy-13*S,ww,26*S,r.active?GREEN:r.ready?YEL:'rgba(16,19,28,.7)',.2)
  text(s,x-ww/2,yy,15,r.ready||r.active?INK:PAPER,'center',false)
 })
}
// K.O. card: big headline, who and what knocked me out (newest feed row with me as victim), respawn countdown.
function spectate(w,h,v){
 const s=v.spectating||{},X=w/2,pw=460*S,ph=100*S,x=X-pw/2,y=h-ph-22*S,Y=y+ph/2
 const ko=(v.feed||[]).find(r=>r.victim!=null&&r.victim===v.me.name),self=ko&&ko.killer===ko.victim
 const rs=Number.isFinite(s.respawn)
 caption(x,y,pw,ph,PAPER,.12,true)
 if(s.name){
  text('SPECTATING',x+30*S,y+22*S,15,RED,'left',false)
  text(String(s.name).toUpperCase(),X,Y+12*S,32,css(s.color||INK),'center')
  if(ko&&!self&&!rs)text('K.O. BY '+String(ko.killer).toUpperCase(),x+pw-28*S,y+22*S,13,INK,'right',false)
 }else{
  text('K.O.!',x+30*S,Y,54,RED,'left')
  const mx=x+(rs?218:265)*S
  if(ko){
   text(self?'SELF':'BY',mx,y+24*S,13,INK,'center',false)
   if(!self)text(String(ko.killer).toUpperCase(),mx,Y+2*S,24,css(ko.killerColor),'center')
   if(ko.weapon){const wp=String(ko.weapon).toUpperCase(),ww=tw(wp,13)+18*S;caption(mx-ww/2,y+ph-30*S,ww,20*S,YEL,.25);text(wp,mx,y+ph-20*S,13,INK,'center',false)}
  }
 }
 if(rs){
  const rx=x+pw-62*S
  text('BACK IN',rx,y+24*S,13,INK,'center',false)
  text(Math.ceil(Math.max(0,s.respawn)),rx,Y+10*S,44,YEL)
 }
}

function buyMenu(w,h,v,pick){
 const B=v.buy,cash=pick?Infinity:num(v.me.cash),items=(B.items||[]).slice(0,9),cw=200*S,chh=86*S,g=12*S
 // Fewer columns when the row would run off a narrow view (4 loadout cards become 2x2, the 3-wide shop 2-wide).
 let cols=pick?clamp(items.length,1,4):3
 while(cols>1&&cols*cw+(cols+1)*g>w-8*S)cols=cols===4?2:cols-1
 const pw=cols*cw+(cols+1)*g,ph=Math.ceil(items.length/cols)*(chh+g)+g+70*S,x=(w-pw)/2,y=pick?Math.max(10*S,(h-ph)/2-70*S):(h-ph)/2
 caption(x,y,pw,ph,'#22283a',.04,false)
 // Where the panel and each item went, for touch: main.js turns a tap into the matching 1-9.
 B.panel={x,y,w:pw,h:ph};B.rects=[]
 text(pick?'PICK LOADOUT':'BOLT SHOP',x+24*S,y+30*S,26,YEL,'left')
 if(!pick)text('$'+cash,x+pw-24*S,y+30*S,24,GREEN,'right')
 if(!pick&&Number.isFinite(B.time))text(Math.ceil(Math.max(0,B.time))+'s',x+pw/2,y+30*S,16,PAPER)
 items.forEach((it,i)=>{
  const cx=x+g+(i%cols)*(cw+g),cy=y+56*S+Math.floor(i/cols)*(chh+g),ok=cash>=num(it.price),own=!!it.owned
  B.rects[i]={x:cx,y:cy,w:cw,h:chh}
  c.globalAlpha=ok||own?1:.78
  caption(cx,cy,cw,chh,own?'#c6f2d0':ok?PAPER:'#d4d6dc',.08,ok&&!own)
  caption(cx+6*S,cy+6*S,30*S,26*S,YEL,.15);text(it.key??i+1,cx+21*S,cy+19*S,16,INK,'center',false)
  text(String(it.name||'').toUpperCase(),cx+44*S,cy+20*S,17,INK,'left',false)
  if(it.kind)text(String(it.kind).toUpperCase(),cx+14*S,cy+chh-36*S,10,'rgba(16,19,28,.6)','left',false)
  if(!pick||own)text(own?(pick?'SELECTED':'OWNED'):'$'+num(it.price),cx+cw-16*S,cy+chh-20*S,18,own?'#1a7a36':ok?INK:RED,'right',false)
  c.globalAlpha=1
 })
 text(pick?`PRESS 1-${items.length} · SPAWN WITH IT`:'PRESS 1-9 TO BUY · B TO CLOSE',x+pw/2,y+ph+16*S,12,PAPER)
}
function scoreboard(w,h,v){
 const rows=v.scoreboard.rows||[],de=v.mode==='de',teams=v.mode==='dm'?[null]:[0,1]
 const cols=de?[['K',0],['D',0],['K/D',0],['$',0]]:[['K',0],['D',0],['K/D',0]],rw=Math.min(620*S,w-40*S),rh=26*S
 const groups=teams.map(t=>rows.filter(r=>t==null||r.team===t).sort((a,b)=>num(b.kills)-num(a.kills)||num(a.deaths)-num(b.deaths)))
 const foot=num(v.scoreboard.foot)*S,ph=60*S+groups.reduce((n,g)=>n+(g.length+1)*rh+10*S,0)+foot,x=(w-rw)/2
 let y=Math.max(10*S,(h-ph)/2)
 caption(x,y,rw,ph,'#22283a',.03,false)
 text(v.scoreboard.title||(v.mode==='dm'?'FREE-FOR-ALL':v.mode==='tdm'?'TEAM KNOCKOUT':'DEFUSAL'),x+20*S,y+28*S,22,YEL,'left')
 if(v.scoreboard.sub)text(String(v.scoreboard.sub),x+rw-20*S,y+28*S,13,PAPER,'right')
 v.scoreboard.rect={x,y,w:rw,h:ph,foot}
 y+=52*S
 const cx=i=>x+rw*(.52+i*.12)
 groups.forEach((g,gi)=>{
  const t=teams[gi],head=t==null?'ROBOT':t===0?'BLUE CORNER':'RED CORNER'
  text(head,x+20*S,y+rh/2,13,t==null?PAPER:t?RED:BLUE,'left')
  cols.forEach(([n],i)=>text(n,cx(i),y+rh/2,12,PAPER))
  y+=rh
  for(const r of g){
   if(r.me){c.fillStyle='rgba(255,210,63,.28)';c.fillRect(x+8*S,y+2*S,rw-16*S,rh-4*S)}
   c.globalAlpha=r.alive===false?.68:1
   circle(x+26*S,y+rh/2,6*S,css(r.color))
   text(String(r.name||'')+(r.bomb?'  ★':'')+(r.kit?'  +':''),x+40*S,y+rh/2,15,r.me?YEL:PAPER,'left')
   const k=num(r.kills),d=num(r.deaths),vals=[k,d,(d?k/d:k).toFixed(2),'$'+num(r.cash)]
   cols.forEach((_,i)=>text(vals[i],cx(i),y+rh/2,15,PAPER))
   c.globalAlpha=1;y+=rh
  }
  y+=10*S
 })
}

export function sampleView(){
 const areas=[
  {id:'spawn0',x0:-20,z0:12,x1:-8,z1:20,y:0,label:'Crayon Bin',tag:'spawn0'},
  {id:'hall',x0:-8,z0:-4,x1:8,z1:20,y:0,label:'Felt Hall'},
  {id:'bridge',x0:-6,z0:4,x1:6,z1:8,y:3,label:'Book Bridge',rail:true},
  {id:'siteA',x0:8,z0:-10,x1:20,z1:2,y:0,label:'Block Fort',tag:'siteA'},
  {id:'siteB',x0:-20,z0:-12,x1:-8,z1:-2,y:1.2,label:'Train Yard',tag:'siteB'},
  {id:'spawn1',x0:-6,z0:-22,x1:6,z1:-12,y:0,label:'Lid Corner',tag:'spawn1'},
 ]
 return {
  t:12.4,mode:'de',
  me:{name:'You',team:0,color:0x197cff,hp:72,armor:50,alive:true,cash:2350,kit:false,hasBomb:true,
   x:0,y:0,z:6,yaw:.6,slot:'primary',nades:['firecracker','talc'],
   weapon:{id:'ratchet',name:'Ratchet',mag:7,magSize:10,reserve:30,reload:0,cycle:.4,cues:[.23]}},
  spectating:null,
  crosshair:{spread:.03,fov:75,ads:0,scoped:false,zoom:4},
  hit:{age:.1,kind:'head'},
  damage:[{dir:-1.2,age:.3},{dir:2.6,age:.7}],
  hurt:.2,flash:0,
  feed:[
   {killer:'You',killerColor:0x197cff,victim:'Sprocket',victimColor:0xf23222,weapon:'Ratchet',head:true,mine:true,age:.5},
   {killer:'Gearbox',killerColor:0xf23222,victim:'Ditto',victimColor:0x197cff,weapon:'Clapper',head:false,mine:false,age:2},
   {killer:'Coil',killerColor:0x197cff,victim:'Tinplate',victimColor:0xf23222,weapon:'Glove',head:false,mine:false,age:5.5},
  ],
  banner:{text:'HEADSHOT!',sub:'+300 bolts',color:GOLD,age:.4,dur:1.6},
  top:{left:{label:'Blue',value:3,color:0x197cff},right:{label:'Red',value:2,color:0xf23222},time:83,round:6,goal:'FIRST TO 7',phase:'LIVE'},
  bomb:{state:'carried',carrier:'You',where:'Book Bridge',attack:0,action:null,progress:0,fuseMax:40},
  callout:'Book Bridge',
  streak:null,
  map:{areas,sites:[{name:'A',x:14,z:-4,y:0},{name:'B',x:-14,z:-7,y:1.2}],levels:[0,1.2,3]},
  dots:[{x:-3,y:0,z:14,color:0x197cff,kind:'mate',yaw:0},{x:2,y:3,z:6,color:0x197cff,kind:'mate',yaw:2},{x:12,y:0,z:-2,color:0xf23222,kind:'enemy'},{x:-10,y:0,z:4,color:0xffd23f,kind:'ping'}],
  mapRange:22,
  scoreboard:null,
  buy:null,
  chat:[{name:'Coil',color:0x197cff,text:'Rotating B',age:1},{name:'Ditto',color:0x197cff,text:'Bomb down Book Bridge',age:3}],
  prompt:null,
 }
}
// Buy list matching keys 1-9 (DE). Exported so the integrator and tests share one example.
export const sampleBuy=()=>({time:14,items:[
 {key:'1',name:'Buzzer',price:1200,kind:'smg'},{key:'2',name:'Ratchet',price:2700,kind:'rifle',owned:true},
 {key:'3',name:'Clapper',price:1800,kind:'shotgun'},{key:'4',name:'Longspring',price:4750,kind:'sniper'},
 {key:'5',name:'Firecracker',price:300,kind:'nade'},{key:'6',name:'Talc',price:300,kind:'nade'},
 {key:'7',name:'Flashcap',price:200,kind:'nade'},{key:'8',name:'Armor',price:650,kind:'gear'},{key:'9',name:'Kit',price:400,kind:'gear'}]})
