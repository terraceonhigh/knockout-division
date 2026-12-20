// On-screen controls for phones and tablets, in T's approved cel look (20 Dec 2026, staging/ko-mockups/PROD-SPEC.md):
// putty pods over the game's bottom corners (landscape) or a putty panel below it (portrait), holding moulded buttons
// shaped for their job (red round FIRE, green frag NADE, blue mitten MITT, yellow arrow JUMP, the current gun as a
// magenta SWAP, an orange Game & Watch D-pad or flower stick, matte Walkman PAUSE/DBG keys). Every face is cel-shaded:
// flat fills, an ink outline, hard light and shadow bands, a crisp specular. Shown only on touch devices, in a match.
// Buttons press the same keys and mouse flags as the keyboard (touch-map.js says which); this file draws them,
// turns touches into presses, and keeps the touch-only settings (tank mode, aim assist, debug overlay).
// nipplejs (vendor/nipplejs-1.0.4.mjs) is passed in by main.js: it touches `window` as it loads, so this file
// must stay importable in node for the tests.
import {ACTIONS,stickVector,dpadVector,layout,barHeight,createJumpDuck,pickSlots,morphPlan,swapFaceFor,DPAD} from './touch-map.js'
import {SWAP} from './swap-frames.js'

// Button faces: shapes centred on 0,0, about 200 units across (from staging/ko-mockups/pods6-169.html + fpdraw2.js).
const TRI={
 dup:'M18.52 -127.09 L127.09 -18.52 A26.19 26.19 0 0 1 108.57 26.19 L-108.57 26.19 A26.19 26.19 0 0 1 -127.09 -18.52 L-18.52 -127.09 A26.19 26.19 0 0 1 18.52 -127.09 Z',
 ddn:'M-18.52 127.09 L-127.09 18.52 A26.19 26.19 0 0 1 -108.57 -26.19 L108.57 -26.19 A26.19 26.19 0 0 1 127.09 18.52 L18.52 127.09 A26.19 26.19 0 0 1 -18.52 127.09 Z',
 dlt:'M26.19 -108.57 L26.19 108.57 A26.19 26.19 0 0 1 -18.52 127.09 L-127.09 18.52 A26.19 26.19 0 0 1 -127.09 -18.52 L-18.52 -127.09 A26.19 26.19 0 0 1 26.19 -108.57 Z',
 drt:'M-26.19 108.57 L-26.19 -108.57 A26.19 26.19 0 0 1 18.52 -127.09 L127.09 -18.52 A26.19 26.19 0 0 1 127.09 18.52 L18.52 127.09 A26.19 26.19 0 0 1 -26.19 108.57 Z',
}
const SHAPES={
 move:'<path id="ko-s-move" d="M0-95 C30-95 35-62 62-62 C90-62 95-30 95 0 C95 30 90 62 62 62 C35 62 30 95 0 95 C-30 95 -35 62 -62 62 C-90 62 -95 30 -95 0 C-95 -30 -90 -62 -62 -62 C-35 -62 -30 -95 0 -95Z"/>',
 jump:'<path id="ko-s-jump" d="M-24 -80 Q0 -108 24 -80 L82 -16 Q104 8 74 14 L66 14 Q52 14 52 30 L52 70 Q52 94 28 94 L-28 94 Q-52 94 -52 70 L-52 30 Q-52 14 -66 14 L-74 14 Q-104 8 -82 -16 Z"/>',
 punch:'<path id="ko-s-punch" d="M-70 70 L-70 20 C-96 14 -98 -30 -70 -34 C-74 -76 -40 -96 0 -94 C52 -92 86 -64 86 -14 C86 30 64 60 34 70 Z"/>',
 nade:'<path id="ko-s-nade" d="M-22 -98 L28 -98 C68 -98 94 -72 94 -40 L94 -26 Q94 -18 86 -18 L76.4 -18 A80 88 0 1 1 -30 -73.6 L-30 -88 Q-30 -98 -22 -98 Z"/>',
 fire:'<circle id="ko-s-fire" r="96"/>',
 key:'<rect id="ko-s-key" x="-62" y="-40" width="124" height="80" rx="7"/>',
 pill:'<rect id="ko-s-pill" x="-65" y="-32" width="130" height="64" rx="32"/>',
 ...Object.fromEntries(Object.entries(TRI).map(([k,d])=>[k,`<path id="ko-s-${k}" d="${d}"/>`])),
}
// Each shape's bounding box [x, y, w, h] (units): the specular sits at the same spot of every shape's own box.
const BBOX={move:[-95,-95,190,190],jump:[-91.31,-94,182.62,188],punch:[-90.26,-94.14,176.26,164.14],nade:[-80.03,-98,174.03,193.99],
 fire:[-96,-96,192,192],key:[-62,-40,124,80],pill:[-65,-32,130,64],dup:[-134.76,-134.76,269.52,160.95],ddn:[-134.76,-26.19,269.52,160.95],
 dlt:[-134.76,-134.76,160.95,269.52],drt:[-26.19,-134.76,160.95,269.52]}
const INK='#1b1712'
const COL={move:['#f08a1c','#b65d05'],jump:['#ffd21f','#c79a00'],punch:['#2f7fe8','#1b4fa0'],nade:['#5fb33a','#367a1c'],fire:['#ea2e25','#9e130e'],
 use:['#efe8d6','#a99b78'],key:['#2b2b2e','#111113'],streak:['#ffd21f','#c79a00']}
for(const k of Object.keys(TRI))COL[k]=COL.move
const SHAPE_OF={use:'fire',streak:'pill'}
const HALO=new Set(['jump','punch','nade']) // the pod's pale moulded socket under the small buttons
const mix=(h,k,t)=>{const a=parseInt(h.slice(1),16),b=parseInt(k.slice(1),16)
 return '#'+[16,8,0].map(sh=>Math.round(((a>>sh)&255)*(1-t)+((b>>sh)&255)*t).toString(16).padStart(2,'0')).join('')}
let uid=0
// The face of button `id` as SVG markup, in two groups: base (socket, ink silhouette, wall) and cap (the top face and
// everything on it), so a press can push the cap down into the wall. Mirrors fpdraw2.js btnCel + finishBtn; the cap's
// recess lines go down before its ink line, so their ends tuck under it.
export function faceParts(id){
 const shape=SHAPE_OF[id]||id,[top,side]=COL[id],S='#ko-s-'+shape,c='ko-c'+(uid++),[bx,by,bw,bh]=BBOX[shape]
 const u=a=>`<use href="${S}" ${a}/>`,R='stroke-linejoin="round"'
 let base=HALO.has(id)?u('fill="#cfc3a4" opacity=".75" transform="translate(0,26) scale(1.32)"'):''
 base+=u(`fill="#b9ab86" stroke="#b9ab86" stroke-width="26" transform="translate(0,10)" ${R}`)                          // flat socket
 for(let i=14;i>=0;i-=2)base+=u(`fill="${INK}" stroke="${INK}" stroke-width="10" transform="translate(0,${i})" ${R}`) // ink silhouette
 for(let i=14;i>0;i-=2)base+=u(`fill="${side}" transform="translate(0,${i})"`)                                          // flat wall
 let hl=u(`fill="${mix(top,side,.55)}"`)+u(`fill="${top}" transform="translate(0,-11)"`)                                // hard shadow band
  +u(`fill="${mix(top,'#ffffff',.28)}" transform="translate(0,11)"`)+u(`fill="${top}" transform="translate(0,15) scale(.99)"`) // hard light band
 if(shape!=='key'){ // matte keys get no specular
  const gx=bx+bw*.28,gy=by+bh*.22,rx=Math.min(30,bw*.17),ry=Math.min(11,bh*.075)
  hl+=`<ellipse cx="${gx}" cy="${gy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".85" transform="rotate(-22 ${gx} ${gy})"/>`+
   `<circle cx="${gx+rx*1.35}" cy="${gy+ry*.2}" r="${ry*.55}" fill="#fff" opacity=".85"/>`
 }
 let after=''
 if(id==='nade'){ // the spoon: hugs the body's right side down to its stubby squared foot; own darker tone, light band, ink seam
  hl+=`<path d="M-22 -98 L28 -98 C68 -98 94 -72 94 -40 L94 -26 Q94 -18 86 -18 L76.4 -18 A80 88 0 0 0 40 -68.2 C20 -78 0 -82 -30 -80 L-30 -88 Q-30 -98 -22 -98Z" fill="${mix(top,'#000000',.30)}"/>`+
   `<path d="M-18 -91 L28 -91 C60 -91 86 -70 87 -40" fill="none" stroke="${mix(top,'#ffffff',.25)}" stroke-width="6" stroke-linecap="round"/>`+
   `<path d="M80 -33 L93 -33" fill="none" stroke="${mix(top,'#000000',.55)}" stroke-width="3.5" stroke-linecap="round"/>`
  after=`<path d="M76.4 -18 A80 88 0 0 0 40 -68.2 C20 -78 0 -82 -30 -80" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`
 }
 const deb=(d,w)=>`<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${w}" stroke-linecap="round" transform="translate(0,2.5)"/>`+
  `<path d="${d}" fill="none" stroke="${side}" stroke-width="${w}" stroke-linecap="round"/>`
 let mark='',pin=''
 if(id==='fire')mark=deb('M0-70V-50M0 50V70M-70 0H-50M50 0H70',10)+`<circle r="36" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="10" cy="2.5"/><circle r="36" fill="none" stroke="${side}" stroke-width="10"/><circle r="7" fill="${side}"/>`
 if(id==='punch')mark=deb('M-30 -30 C-10 -40 20 -40 44 -28',7)+deb('M-60 40 H30',6)
 if(id==='nade'){mark=deb('M-70 -10 Q0 -22 70 -10 M-74 28 Q0 16 74 28 M-56 62 Q0 52 56 62',6)+deb('M-22 -60 Q-30 10 -22 88 M22 -60 Q30 10 22 88',6)
  pin=`<path d="M-38 -95 L-24 -95" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M-38 -95 L-24 -95" stroke="#b9bcc2" stroke-width="4" stroke-linecap="round"/>`+
   `<circle cx="-52" cy="-100" r="16" fill="none" stroke="${INK}" stroke-width="12"/><circle cx="-52" cy="-100" r="16" fill="none" stroke="#c9ccd2" stroke-width="6"/>`}
 if(id==='jump')mark=deb('M-26 40 H26 M-26 62 H26',7)
 if(id==='use')mark=`<text y="34" text-anchor="middle" font-size="100" font-weight="900" fill="#6b5d42" font-family="Impact,'Arial Black',sans-serif">E</text>`
 const cap=u(`fill="${top}"`)+`<clipPath id="${c}"><use href="${S}"/></clipPath><g clip-path="url(#${c})">${hl}</g>`+after+mark+
  u(`fill="none" stroke="${INK}" stroke-width="5" ${R}`)+pin
 return {base,cap}
}
const svgOf=(id,vb='-100 -100 200 200',extra='')=>{const f=faceParts(id)
 return `<svg viewBox="${vb}" overflow="visible"><g class="base">${f.base}</g><g class="cap">${f.cap}${extra}</g></svg>`}
// Light-grey "laser-printed" legend with a fine toner grain, for the Walkman keys.
const laser=(t,fs)=>`<text x="0" y="-2" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="700" fill="#d9d7cf" font-family="'DejaVu Sans',Verdana,sans-serif" letter-spacing="1" filter="url(#ko-toner)" opacity=".95">${t}</text>`
// The Game & Watch D-pad: four triangle buttons, laid out in px at k=1 about the pad's centre (pods6-169.html), all scaled by g.
function dpadSvg(g=1){
 const {lrs}=DPAD,[sc,vg,hg,w,h]=[DPAD.sc,DPAD.vg,DPAD.hg,DPAD.w,DPAD.h].map(v=>v*g),tri=(k,x,y,s)=>{const f=faceParts(k)
  return `<g class="tri ${k}" transform="translate(${x},${y}) scale(${s})"><g class="base">${f.base}</g><g class="cap">${f.cap}</g></g>`}
 return `<svg viewBox="${-w/2} ${-h/2} ${w} ${h}" overflow="visible">${tri('dup',0,-vg,sc)}${tri('ddn',0,vg,sc)}${tri('dlt',-hg,0,sc*lrs)}${tri('drt',hg,0,sc*lrs)}</svg>`
}

const CSS=`
#touch{position:fixed;inset:0;pointer-events:none;z-index:5;font-family:'DejaVu Sans',Verdana,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-touch-callout:none}
#touch .backing{position:absolute;background:#111}
#touch .panel{position:absolute;background:linear-gradient(#f4eedf,#d9ceb3);pointer-events:auto;touch-action:none}
#touch .podL,#touch .podR{box-shadow:inset 0 3px 0 #fffaf0,0 -4px 0 #b9ab86,0 0 22px rgba(0,0,0,.35)}
#touch .bottom{border-radius:30px 30px 0 0;box-shadow:inset 0 3px 0 #fffaf0,0 -6px 14px rgba(0,0,0,.35)}
#touch .look{position:absolute;pointer-events:auto;touch-action:none}
#touch .tb,#touch .key,#touch .dpad{position:absolute;pointer-events:auto;touch-action:none}
#touch .tb.round{border-radius:50%}
#touch svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#touch .cap{transition:transform 40ms}
#touch .down .cap,#touch .dpad .tri.down .cap{transform:translateY(11px)}
#touch .key.down .cap{transform:translateY(9px)}
#touch .key.on text{fill:#ffd21f}
#touch .swap canvas{position:absolute;pointer-events:none;transition:transform 40ms}
#touch .swap.down canvas{transform:translateY(3px)}
#touch .pill{position:absolute;pointer-events:auto;touch-action:none}
#touch .pill span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:900;color:#3a2a00;letter-spacing:.06em;pointer-events:none;transition:transform 40ms}
#touch .pill.down span{transform:translateY(4px)}
#touch .ctx{display:none}
#touch .ctx.show{display:block}
#touch .stick{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%}
#touch .joystick .back{background:transparent!important}
#touch .joystick .front{box-sizing:border-box;background:#ffb04a!important;opacity:1!important;border:3px solid ${INK};box-shadow:inset 0 -7px 0 #f29a2e,0 6px 0 #b65d05,0 6px 0 3px ${INK}}
#touch .joystick .front:after{content:'';position:absolute;left:20%;top:17%;width:34%;height:15%;border-radius:50%;background:#fff;opacity:.85;transform:rotate(-22deg)}
#touch.shop .tb,#touch.shop .stick,#touch.shop .pill,#touch.shop .key,#touch.shop .dpad,#touch.shop .dbg{display:none}
#touch.shop:not(.pick) .podL,#touch.shop:not(.pick) .podR,#touch.shop .ring{display:none}
#touch .pk{position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;border-radius:22px;background:linear-gradient(#efe8d6,#d6ccb2);
 border:3px solid #a99b78;box-shadow:inset 0 3px 0 #fffaf0,0 7px 0 #a99b78,0 9px 10px rgba(0,0,0,.28);display:flex;flex-direction:column;align-items:center;
 justify-content:center;gap:2px;padding:6px;overflow:hidden}
#touch .pk img{flex:1 1 auto;min-height:0;width:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 3px 0 rgba(90,78,52,.35))}
#touch .pk span{flex:none;pointer-events:none;font-weight:900;color:#5c5038;letter-spacing:.1em;white-space:nowrap}
#touch .pk.sel{background:linear-gradient(#ffe46a,#ffd21f);border-color:#c79a00;box-shadow:inset 0 3px 0 #fff6c4,0 7px 0 #c79a00,0 9px 10px rgba(0,0,0,.28)}
#touch .pk.sel span{color:#3a2a00}
#touch .pk.down{transform:translateY(6px);box-shadow:inset 0 3px 0 #fffaf0,0 1px 0 #a99b78}
#touch .dbg{position:absolute;pointer-events:auto;background:rgba(244,238,223,.94);border:2px solid #a99b78;border-radius:12px;padding:8px 10px;color:#3d3426;
 font:11px/1.3 'DejaVu Sans Mono',monospace;max-width:240px;box-shadow:0 4px 12px rgba(0,0,0,.35)}
#touch .dbg label{display:flex;gap:8px;align-items:center;font-weight:700;padding:2px 0}
#touch .dbg input{width:18px;height:18px;margin:0}
#touch .dbg pre{margin:4px 0 0;white-space:pre-wrap;font:10px/1.25 'DejaVu Sans Mono',monospace}
`
const DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.values(SHAPES).join('')}
<filter id="ko-toner" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="2.6" numOctaves="1" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 1.55" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs></svg>`

// Touch-only settings, kept per device (localStorage may be missing or throw: then they just don't persist).
const STORE='ko-touch-settings',DEFAULTS={tank:false,assist:true,hitboxes:false,autofire:true}
function loadSettings(){try{return {...DEFAULTS,...JSON.parse(globalThis.localStorage?.getItem(STORE)||'{}')}}catch{return {...DEFAULTS}}}
function saveSettings(s){try{globalThis.localStorage?.setItem(STORE,JSON.stringify(s))}catch{}}
const clock=()=>globalThis.performance?.now?.()??Date.now()

// SWAP's face: the current gun as a cel silhouette, from the baked strips in swap-frames.js (frame 0 = the gun, the
// last frame = the popper). A gun change plays the chewy doughball morph (MORPH_MS); the new gun works at once, the
// morph is only the picture catching up.
export const MORPH_MS=400
const STRIPS=Object.keys(SWAP.strips)
function swapFace(){
 const pad=40 // px around a frame (at scale 1) for the socket underlay
 let imgs=null,sock=null,cv=null,ctx=null,f=1,dpr=1,gun=null,plan=[],t0=0,raf=0
 const ready=()=>imgs&&STRIPS.every(g=>imgs[g].complete&&imgs[g].naturalWidth)
 function load(){
  if(imgs||typeof Image==='undefined')return
  imgs={};for(const g of STRIPS){const im=new Image();im.onload=()=>{sock=null;draw()};im.src=SWAP.strips[g];imgs[g]=im}
 }
 // The pale moulded socket under the button: the same frames in one flat putty tone.
 function tint(){
  if(sock||!ready())return
  sock={}
  for(const g of STRIPS){const im=imgs[g],c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight
   const x=c.getContext('2d');x.drawImage(im,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#cfc3a4';x.fillRect(0,0,c.width,c.height);sock[g]=c}
 }
 // Which strip and frame show gun g at rest.
 const rest=g=>STRIPS.includes(g)?{gun:g,i:0}:{gun:STRIPS[0],i:SWAP.n-1}
 function frameAt(t){
  if(!plan.length)return rest(gun)
  const u=Math.min(1,(t-t0)/MORPH_MS),total=plan.reduce((a,p)=>a+Math.abs(p.to-p.from),0)
  let left=u*total
  for(const p of plan){const len=Math.abs(p.to-p.from)
   if(left<=len||p===plan[plan.length-1]){const fr=p.from+(p.to-p.from)*Math.min(1,left/len);return {gun:p.gun,i:Math.round(fr*(SWAP.n-1))}}
   left-=len}
 }
 function draw(t=clock()){
  if(!ctx||!ready())return
  tint()
  const {gun:g,i}=frameAt(t),W=SWAP.w,H=SWAP.h,c=ctx,k=f*dpr,P=pad*k,ax=P+SWAP.cx*k,ay=P+SWAP.cy*k,sk=1.14
  c.clearRect(0,0,cv.width,cv.height)
  c.globalAlpha=.75
  c.drawImage(sock[g],i*W,0,W,H,ax-SWAP.cx*k*sk,ay-SWAP.cy*k*sk+26*SWAP.unit*k,W*k*sk,H*k*sk)
  c.globalAlpha=1
  c.drawImage(imgs[g],i*W,0,W,H,P,P,W*k,H*k)
 }
 function tick(){
  raf=0;const t=clock()
  if(plan.length&&t-t0<MORPH_MS){draw(t);raf=requestAnimationFrame(tick)}
  else{plan=[];draw(t)}
 }
 return {
  // Put the face in element el, whose centre is the gun's anchor; s = the button's scale (px per unit).
  mount(el,s){
   load();f=s/SWAP.unit;dpr=Math.min(3,globalThis.devicePixelRatio||1)
   cv=document.createElement('canvas');const w=(SWAP.w+2*pad)*f,h=(SWAP.h+2*pad)*f
   cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)
   Object.assign(cv.style,{width:w+'px',height:h+'px',left:`calc(50% - ${(pad+SWAP.cx)*f}px)`,top:`calc(50% - ${(pad+SWAP.cy)*f}px)`})
   ctx=cv.getContext('2d');el.append(cv);draw()
  },
  unmount(){cv=ctx=null;if(raf)cancelAnimationFrame(raf);raf=0;plan=[]},
  set(g){
   if(g===gun)return
   const from=gun;gun=g
   plan=from&&ctx?morphPlan(from,g,STRIPS):[]
   if(plan.length){t0=clock();if(!raf)raf=requestAnimationFrame(tick)}else draw()
  },
  get gun(){return gun},
  get morphing(){return plan.length>0},
 }
}

// game: {key(code,down), press(flag,down), fire(down), jump(), call(name), look(dx,dy), tap(x,y), pick(i), relayout()};
// tap x,y are relative to the game view. call names: 'pause', 'swap'.
export function createTouch(nipplejs,game){
 let active=false,mode='off',root=null,L=null,manager=null,move={x:0,y:0},dbgOpen=false,dbgPre=null
 const held=new Map(),jd=createJumpDuck(250),settings=loadSettings(),els={},swap=swapFace()
 let context={use:false,streaks:new Set()},picks=null,pickEls=[],screens=null
 const now=clock

 function act(id,down){
  const a=ACTIONS[id]
  if(id==='fire')return game.fire(down)
  if(id==='jump'){if(down)jd.down(now());else if(jd.up(now())==='jump')game.jump();return}
  if(a.call){if(down){if(id==='debug')toggleDebug();else game.call(a.call)}return}
  a.mouse?game.press(a.mouse,down):game.key(a.key,down)
 }
 function releaseAll(){
  for(const [,id] of held)if(ACTIONS[id])act(id,false)
  held.clear();move={x:0,y:0}
  for(const el of Object.values(els))el.classList.remove('down')
  root?.querySelectorAll('.tri.down').forEach(t=>t.classList.remove('down'))
 }

 function button(c){
  const pill=c.shape==='pill',el=document.createElement('div'),w=c.w??c.d,h=c.h??(pill?barHeight(c.d):c.d)
  el.className=pill?'pill':c.shape==='key'?'key':c.shape==='swap'?'tb swap':'tb round'
  if(c.context)el.classList.add('ctx')
  Object.assign(el.style,{left:c.x-w/2+'px',top:c.y-h/2+'px',width:w+'px',height:h+'px'})
  if(pill){el.innerHTML=svgOf('streak','-65 -32 130 64');const t=document.createElement('span');t.textContent=ACTIONS[c.id].label
   t.style.fontSize=Math.max(10,Math.round(h*.38))+'px';el.append(t)}
  else if(c.shape==='key')el.innerHTML=svgOf('key','-62 -40 124 80',laser(ACTIONS[c.id].label,c.id==='pause'?34:28))
  else if(c.shape==='swap')swap.mount(el,c.s)
  else el.innerHTML=svgOf(c.id)
  if(c.id==='debug'&&dbgOpen)el.classList.add('on')
  // Drag on FIRE aims too (the right thumb stays on FIRE while it tracks a target).
  let lx=0,ly=0
  el.onpointerdown=e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{};held.set(e.pointerId,c.id);lx=e.clientX;ly=e.clientY;el.classList.add('down');act(c.id,true)}
  el.onpointermove=e=>{if(held.get(e.pointerId)!=='fire')return;game.look(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY}
  el.onpointerup=el.onpointercancel=e=>{if(!held.has(e.pointerId))return;held.delete(e.pointerId);el.classList.remove('down');act(c.id,false);showContext()}
  els[c.id]=el
  return el
 }
 // The D-pad: one touch area; the direction is the 45-degree sector of the angle from the pad's centre (dpadVector),
 // and it follows the thumb as it slides, so a roll from up through up-right to right just works.
 function dpad(c){
  const el=document.createElement('div');el.className='dpad'
  Object.assign(el.style,{left:c.x-c.w/2+'px',top:c.y-c.h/2+'px',width:c.w+'px',height:c.h+'px'})
  el.innerHTML=dpadSvg(c.g)
  const tri={up:el.querySelector('.dup'),down:el.querySelector('.ddn'),left:el.querySelector('.dlt'),right:el.querySelector('.drt')}
  let id=null
  const set=e=>{
   const r=el.getBoundingClientRect(),v=dpadVector(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2),9*c.k*c.g)
   move={x:v.x,y:v.y}
   const on=new Set(v.dir.split(' '));for(const [k,t] of Object.entries(tri))t.classList.toggle('down',on.has(k))
  }
  const end=e=>{if(e.pointerId!==id)return;id=null;move={x:0,y:0};held.delete(e.pointerId);for(const t of Object.values(tri))t.classList.remove('down')}
  el.onpointerdown=e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;held.set(id,'dpad');try{el.setPointerCapture(id)}catch{};set(e)}
  el.onpointermove=e=>{if(e.pointerId===id)set(e)}
  el.onpointerup=el.onpointercancel=end
  els.dpad=el
  return el
 }

 // Drag anywhere on the game view to look; a quick tap there hits the HUD (or picks an item in the shop).
 function lookZone(v){
  const el=document.createElement('div');el.className='look'
  Object.assign(el.style,{left:v.x+'px',top:v.y+'px',width:v.w+'px',height:v.h+'px'})
  let id=null,lx=0,ly=0,sx=0,sy=0,t0=0
  // preventDefault stops the browser's compatibility mouse events, whose mouseup would let go of a held FIRE.
  el.onpointerdown=e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;lx=sx=e.clientX;ly=sy=e.clientY;t0=now();try{el.setPointerCapture(id)}catch{}}
  el.onpointermove=e=>{
   if(e.pointerId!==id)return
   if(mode==='play')game.look(e.clientX-lx,e.clientY-ly)
   lx=e.clientX;ly=e.clientY
  }
  el.onpointerup=el.onpointercancel=e=>{
   if(e.pointerId!==id)return
   id=null
   if(e.type==='pointerup'&&Math.hypot(e.clientX-sx,e.clientY-sy)<12&&(mode==='shop'||now()-t0<350))game.tap(e.clientX-v.x,e.clientY-v.y)
  }
  return el
 }

 function toggleDebug(){dbgOpen=!dbgOpen;els.debug?.classList.toggle('on',dbgOpen);drawDebug()}
 function drawDebug(){
  root?.querySelector('.dbg')?.remove();dbgPre=null
  if(!dbgOpen||!root||!L||mode==='off')return
  const d=document.createElement('div');d.className='dbg'
  // Portrait: below the crosshair, above the panel; landscape: right of the left pod, under the score bar.
  Object.assign(d.style,L.kind==='tall'?{left:L.view.x+8+'px',top:L.view.y+L.view.h/2+26+'px'}:
   {left:L.panels[0].w+8+'px',top:Math.round(120*Math.max(.6,Math.min(innerWidth/1280,innerHeight/720)))+'px'})
  for(const [k,label] of [['tank','Tank mode (one thumb)'],['assist','Aim assist'],['hitboxes','Hitboxes + assist cone'],['autofire','Auto-fire (Ratchet, Clapper)']]){
   const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=!!settings[k]
   i.onchange=()=>{settings[k]=i.checked;saveSettings(settings)}
   l.append(i,label);d.append(l)
  }
  dbgPre=document.createElement('pre');d.append(dbgPre)
  root.append(d)
 }

 let placed=''
 function place(){
  if(!root)return
  const key=mode+' '+innerWidth+'x'+innerHeight
  if(key===placed)return
  placed=key
  pickEls=[]
  // The buttons are rebuilt, so let go of whatever their old copies were holding.
  releaseAll()
  manager?.destroy();manager=null
  swap.unmount()
  for(const k in els)delete els[k]
  root.replaceChildren()
  root.className=mode==='shop'?'shop':mode==='pick'?'shop pick':''
  root.hidden=mode==='off'
  screens=null
  if(mode==='off')return
  root.insertAdjacentHTML('beforeend',DEFS)
  L=layout(innerWidth,innerHeight)
  root.append(lookZone(L.view))
  for(const p of L.panels){
   // Portrait: a dark backing, so the panel's rounded corners show a bezel rather than the page behind the game.
   if(p.side==='bottom'){const bk=document.createElement('div');bk.className='backing'
    Object.assign(bk.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'});root.append(bk)}
   // The putty swallows touches that miss a button, so a resting thumb doesn't turn the view.
   const el=document.createElement('div');el.className='panel '+p.side;el.onpointerdown=e=>e.preventDefault()
   const r=Math.round(44*L.scale)+'px'
   Object.assign(el.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'},
    p.side==='podL'?{borderRadius:`0 ${r} 0 0`}:p.side==='podR'?{borderRadius:`${r} 0 0 0`}:{})
   root.append(el)
  }
  if(L.ring){ // the dashed guide arc moulded into the right pod, under the buttons (pods6-169.html)
   const {x,y,r,from,to}=L.ring,pt=d=>[x+r*Math.cos(d*Math.PI/180),y-r*Math.sin(d*Math.PI/180)],[ax,ay]=pt(from),[bx,by]=pt(to)
   root.insertAdjacentHTML('beforeend',`<svg class="ring" style="position:absolute;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px"><path d="M${ax} ${ay} A${r} ${r} 0 0 1 ${bx} ${by}" fill="none" stroke="#b9ab86" stroke-width="${2*L.scale}" stroke-dasharray="${3*L.scale} ${9*L.scale}" opacity=".8"/></svg>`)
  }
  for(const c of L.controls){
   if(c.shape==='dpad'){root.append(dpad(c));continue}
   if(c.shape!=='stick'){root.append(button(c));continue}
   const zone=document.createElement('div');zone.className='stick'
   zone.addEventListener('pointerdown',e=>e.preventDefault()) // no compatibility mouseup (see lookZone)
   Object.assign(zone.style,{left:c.x-c.d/2+'px',top:c.y-c.d/2+'px',width:c.d+'px',height:c.d+'px'})
   zone.innerHTML=svgOf('move')
   root.append(zone)
   manager=nipplejs.create({zone,mode:'static',position:{left:'50%',top:'50%'},size:c.d*.88,restOpacity:1,dynamicPage:true,
    color:{front:'#ffb04a',back:'transparent'}})
   // nipplejs 1.0 calls handlers with {type,target,data}; data.vector is the knob's offset, -1..1 with y up.
   // The dead zone and response curve are ours (stickVector), not nipplejs's threshold.
   manager.on('move',e=>{const v=e?.data?.vector;move=v?stickVector(v.x,v.y):{x:0,y:0}})
   manager.on('end',()=>{move={x:0,y:0}})
  }
  showContext()
  drawDebug()
  drawPicks()
 }
 // K.O. loadout picker: the normal controls step aside and the gun buttons sit on the pad (pickSlots).
 function drawPicks(){
  if(mode!=='pick'||!picks?.length)return
  pickSlots(L,picks.length).forEach((r,i)=>{
   const it=picks[i],el=document.createElement('div');el.className='pk'+(it.owned?' sel':'')
   Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})
   if(it.img){const im=document.createElement('img');im.src=it.img;im.alt='';el.append(im)}
   const t=document.createElement('span');t.textContent=String(it.name).toUpperCase();t.style.fontSize=Math.max(11,Math.round(13*L.scale))+'px'
   el.append(t)
   el.onpointerdown=e=>{e.preventDefault();el.classList.add('down');game.pick?.(i)}
   el.onpointerup=el.onpointercancel=el.onpointerleave=()=>el.classList.remove('down')
   root.append(el);pickEls[i]=el
  })
 }
 // Contextual buttons appear and vanish without a rebuild (a rebuild would let go of a held FIRE). One that is
 // held stays up until let go, so a plant whose prompt disappears mid-hold still gets its key-up.
 function showContext(){
  const want={use:context.use,streak3:context.streaks.has(3),streak5:context.streaks.has(5),streak7:context.streaks.has(7)}
  const heldIds=new Set(held.values())
  for(const [id,on] of Object.entries(want))els[id]?.classList.toggle('show',on||heldIds.has(id))
 }

 function activate(){
  if(active)return
  active=true
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style)
  root=document.createElement('div');root.id='touch';root.hidden=true
  root.oncontextmenu=e=>e.preventDefault()
  document.body.append(root)
  place();game.relayout()
 }
 if(globalThis.matchMedia?.('(pointer: coarse)').matches)queueMicrotask(activate)
 else globalThis.addEventListener?.('touchstart',activate,{once:true,passive:true})

 return {
  get active(){return active},
  // Move direction (x right, y forward) from the D-pad or the stick, or null when the controls aren't up.
  get move(){return active&&mode==='play'?move:null},
  // JUMP held past the tap window: crouch.
  get crouch(){return active&&mode==='play'&&jd.ducking(now())},
  get settings(){return settings},
  // Where the game view goes: the whole screen in landscape (the pods sit over it), above the panel in portrait.
  view(w,h){return active&&mode!=='off'?layout(w,h).view:{x:0,y:0,w,h}},
  // How far the pods reach up from the view's bottom ({left, right}, CSS px), so the HUD can sit above them; else null.
  get lift(){return active&&mode!=='off'&&L?.lift||null},
  // 'play' (controls up), 'shop' (buy screen: no controls, taps pick items), 'pick' (K.O. loadout: gun buttons on the
  // pad, see setPick) or 'off' (menus, pause).
  setMode(m){
   if(!active||m===mode)return
   const resized=(m==='off')!==(mode==='off')
   if(m!=='play'){releaseAll();jd.up(0)}
   mode=m;place()
   if(resized)game.relayout()
  },
  // {use: bool, streaks: Set of ready rewards (3, 5, 7)}; cheap to call every frame.
  setContext(c){
   if(!active)return
   if(c.use===context.use&&c.streaks.size===context.streaks.size&&[...c.streaks].every(s=>context.streaks.has(s)))return
   context=c;showContext()
  },
  // The gun in hand (a weapon id) for SWAP's face; a change morphs to it. Ids without a face (null while K.O.'d, a
  // nade, the glove) leave it as it is. Cheap to call every frame.
  setGun(id){const g=swapFaceFor(id,STRIPS);if(active&&g)swap.set(g)},
  get gun(){return swap.gun},
  // The K.O. loadout picker's buttons: [{name, img (data URL or null), owned}] or null; cheap to call every frame.
  setPick(items){
   if(!active)return
   const sig=it=>it?it.map(x=>x.name+'|'+(x.img?x.img.length:0)).join(','):''
   const same=sig(items)===sig(picks)
   picks=items
   if(!same){if(mode==='pick'){placed='';place()}return}
   items?.forEach((it,i)=>pickEls[i]?.classList.toggle('sel',!!it.owned))
  },
  // The old split grips' screens are gone with the pods (the HUD draws the minimap and feed on the view): always
  // null, kept so main.js's hook stays harmless.
  get screens(){return active&&mode!=='off'?screens:null},
  get debugOpen(){return active&&dbgOpen&&mode==='play'},
  debugText(s){if(dbgPre&&dbgPre.textContent!==s)dbgPre.textContent=s},
  resize(){if(active)place()},
 }
}
