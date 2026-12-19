// On-screen controls for phones and tablets, in T's approved look (19 Dec 2026): putty grips or a putty panel,
// chunky moulded-plastic buttons shaped for their job (orange flower MOVE stick, yellow arrow JUMP, blue mitten
// PUNCH, green frag NADE, red round FIRE). Shown only on touch devices, only in a match.
// Buttons press the same keys and mouse flags as the keyboard (touch-map.js says which); this file draws them,
// turns touches into presses, and keeps the touch-only settings (tank mode, aim assist, debug overlay).
// nipplejs (vendor/nipplejs-1.0.4.mjs) is passed in by main.js: it touches `window` as it loads, so this file
// must stay importable in node for the tests.
import {ACTIONS,stickVector,layout,barHeight,createJumpDuck,pickSlots} from './touch-map.js'

// Button faces: shapes centred on 0,0, about 200 units across (from staging/ko-mockups/fpdraw.js).
const SHAPES={
 move:'<path id="ko-s-move" d="M0-95 C30-95 35-62 62-62 C90-62 95-30 95 0 C95 30 90 62 62 62 C35 62 30 95 0 95 C-30 95 -35 62 -62 62 C-90 62 -95 30 -95 0 C-95 -30 -90 -62 -62 -62 C-35 -62 -30 -95 0 -95Z"/>',
 jump:'<path id="ko-s-jump" d="M0-100 L92 -4 Q100 6 88 10 L48 10 L48 78 Q48 92 34 92 L-34 92 Q-48 92 -48 78 L-48 10 L-88 10 Q-100 6 -92 -4 Z"/>',
 punch:'<path id="ko-s-punch" d="M-70 70 L-70 20 C-96 14 -98 -30 -70 -34 C-74 -76 -40 -96 0 -94 C52 -92 86 -64 86 -14 C86 30 64 60 34 70 Z"/>',
 nade:'<path id="ko-s-nade" d="M-12 -98 L22 -98 C54 -98 70 -80 70 -54 L58 -54 C58 -66 50 -74 40 -76 C66 -60 82 -30 82 6 C82 58 46 96 0 96 C-46 96 -82 58 -82 6 C-82 -34 -62 -64 -30 -78 L-30 -88 Q-30 -98 -12 -98Z"/>',
 fire:'<circle id="ko-s-fire" r="96"/>',
}
const COL={move:['#f08a1c','#b65d05'],jump:['#ffd21f','#c79a00'],punch:['#2f7fe8','#1b4fa0'],nade:['#5fb33a','#367a1c'],fire:['#ea2e25','#9e130e'],use:['#efe8d6','#a99b78']}
const SHAPE_OF={use:'fire'}
let uid=0
function face(id,capless=false){
 const [top,side]=COL[id],S='#ko-s-'+(SHAPE_OF[id]||id),c='ko-c'+(uid++)
 const use=a=>`<use href="${S}" ${a}/>`
 let base=use('fill="#8f8160" transform="scale(1.12) translate(0,6)"')+use('fill="#6f6346" transform="scale(1.09) translate(0,9)"')
 for(let i=14;i>0;i-=2)base+=use(`fill="${side}" transform="translate(0,${i})"`)
 if(capless)return `<svg viewBox="-100 -100 200 200" overflow="visible"><g class="base">${base}${use(`fill="${top}"`)}</g></svg>`
 const deb=(d,w)=>`<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${w}" stroke-linecap="round" transform="translate(0,2.5)"/>`+
  `<path d="${d}" fill="none" stroke="${side}" stroke-width="${w}" stroke-linecap="round"/>`
 let mark=''
 if(id==='fire')mark=deb('M0-70V-50M0 50V70M-70 0H-50M50 0H70',10)+`<circle r="36" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="10" cy="2.5"/><circle r="36" fill="none" stroke="${side}" stroke-width="10"/><circle r="7" fill="${side}"/>`
 if(id==='punch')mark=deb('M-30 -30 C-10 -40 20 -40 44 -28',7)+deb('M-60 40 H30',6)
 if(id==='nade')mark=deb('M-70 -10 Q0 -22 70 -10 M-74 28 Q0 16 74 28 M-56 62 Q0 52 56 62',6)+deb('M-22 -60 Q-30 10 -22 88 M22 -60 Q30 10 22 88',6)+
  '<circle cx="-48" cy="-96" r="17" fill="none" stroke="#7d7f86" stroke-width="9"/><circle cx="-48" cy="-96" r="17" fill="none" stroke="#d8dbe0" stroke-width="4"/>'
 if(id==='jump')mark=deb('M-26 40 H26 M-26 62 H26',7)
 if(id==='use')mark=`<text y="34" text-anchor="middle" font-size="100" font-weight="900" fill="#6b5d42" font-family="Impact,'Arial Black',sans-serif">E</text>`
 const cap=use(`fill="${top}"`)+
  `<clipPath id="${c}"><use href="${S}"/></clipPath><g class="hl" clip-path="url(#${c})">`+
  use('fill="none" stroke="#000" stroke-opacity=".18" stroke-width="18" transform="translate(0,6)" filter="url(#ko-soft)"')+
  use('fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="10" transform="translate(3,7) scale(.97)" filter="url(#ko-soft)"')+
  '<ellipse cx="-30" cy="-52" rx="40" ry="16" fill="#fff" opacity=".45" transform="rotate(-20 -30 -52)" filter="url(#ko-soft)"/></g>'+mark
 return `<svg viewBox="-100 -100 200 200" overflow="visible"><g class="base">${base}</g><g class="cap">${cap}</g></svg>`
}

const CSS=`
#touch{position:fixed;inset:0;pointer-events:none;z-index:5;font-family:'DejaVu Sans',Verdana,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-touch-callout:none}
#touch .backing{position:absolute;background:#111}
#touch .panel{position:absolute;background:linear-gradient(#f4eedf,#d9ceb3)}
#touch .left{border-radius:0 34px 34px 0;box-shadow:inset 0 3px 0 #fffaf0,inset 0 -5px 0 #c3b58f,4px 0 10px rgba(0,0,0,.35)}
#touch .right{border-radius:34px 0 0 34px;box-shadow:inset 0 3px 0 #fffaf0,inset 0 -5px 0 #c3b58f,-4px 0 10px rgba(0,0,0,.35)}
#touch .bottom{border-radius:30px 30px 0 0;box-shadow:inset 0 3px 0 #fffaf0,0 -6px 14px rgba(0,0,0,.35)}
#touch .look{position:absolute;pointer-events:auto;touch-action:none}
#touch .scr{position:absolute;pointer-events:none;box-sizing:border-box;border-radius:20px;background:#151a27;overflow:hidden;
 box-shadow:inset 0 5px 9px rgba(0,0,0,.75),inset 0 -2px 3px rgba(255,255,255,.06),0 -2px 0 #b8aa86,0 2px 0 #fffaf0}
#touch .scr canvas{position:absolute;inset:0;width:100%;height:100%}
#touch .tb{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%}
#touch .tb svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#touch .tb .cap{transition:transform 40ms}
#touch .tb.down .cap{transform:translateY(12px)}
#touch .tb.down .hl{opacity:.35}
#touch .lbl{position:absolute;pointer-events:none;text-align:center;font-weight:900;color:#6b5d42;letter-spacing:.12em;white-space:nowrap;transform:translateX(-50%)}
#touch .pill{position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;border-radius:999px;background:#d6ccb2;border:2px solid #a99b78;
 color:#5c5038;font-weight:900;display:flex;align-items:center;justify-content:center;letter-spacing:.06em;box-shadow:0 3px 0 #a99b78}
#touch .pill.down{transform:translateY(3px);box-shadow:none}
#touch .pill.streak{background:#ffd21f;border-color:#c79a00;color:#3a2a00;box-shadow:0 3px 0 #c79a00}
#touch .pill.on{background:#5c5038;color:#f4eedf}
#touch .ctx{display:none}
#touch .pill.ctx.show{display:flex}
#touch .tb.ctx.show{display:block}
#touch .stick{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%}
#touch .stick>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#touch .joystick .back{background:transparent!important}
#touch .joystick .front{box-sizing:border-box;background:radial-gradient(circle at 36% 30%,#ffe2b8 0 12%,#ffb04a 32%,#f2952a 80%,#c96d0c)!important;opacity:1!important;
 box-shadow:0 5px 0 #b65d05,0 7px 8px rgba(0,0,0,.25)}
#touch.shop .tb,#touch.shop .stick,#touch.shop .pill,#touch.shop .lbl,#touch.shop .dbg{display:none}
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
<filter id="ko-soft"><feGaussianBlur stdDeviation="3"/></filter></defs></svg>`

// Touch-only settings, kept per device (localStorage may be missing or throw: then they just don't persist).
const STORE='ko-touch-settings',DEFAULTS={tank:false,assist:true,hitboxes:false,autofire:true}
function loadSettings(){try{return {...DEFAULTS,...JSON.parse(globalThis.localStorage?.getItem(STORE)||'{}')}}catch{return {...DEFAULTS}}}
function saveSettings(s){try{globalThis.localStorage?.setItem(STORE,JSON.stringify(s))}catch{}}

// game: {key(code,down), press(flag,down), fire(down), jump(), call(name), look(dx,dy), tap(x,y), pick(i), relayout()};
// tap x,y are relative to the game view.
export function createTouch(nipplejs,game){
 let active=false,mode='off',root=null,L=null,manager=null,move={x:0,y:0},dbgOpen=false,dbgPre=null
 const held=new Map(),jd=createJumpDuck(250),settings=loadSettings(),els={}
 let context={use:false,streaks:new Set()},picks=null,pickEls=[],screens=null
 const now=()=>globalThis.performance?.now?.()??Date.now()

 function act(id,down){
  const a=ACTIONS[id]
  if(id==='fire')return game.fire(down)
  if(id==='jump'){if(down)jd.down(now());else if(jd.up(now())==='jump')game.jump();return}
  if(a.call){if(down){if(id==='debug')toggleDebug();else game.call(a.call)}return}
  a.mouse?game.press(a.mouse,down):game.key(a.key,down)
 }
 function releaseAll(){
  for(const [,id] of held)act(id,false)
  held.clear();move={x:0,y:0}
  for(const el of Object.values(els))el.classList.remove('down')
 }
 function labelAt(text,x,y){
  const t=document.createElement('div');t.className='lbl';t.textContent=text
  Object.assign(t.style,{left:x+'px',top:y+'px',fontSize:Math.round(11*L.scale)+'px'})
  return t
 }

 function button(c){
  const a=ACTIONS[c.id],pill=c.shape==='pill',el=document.createElement('div')
  el.className=pill?'pill'+(c.id.startsWith('streak')?' streak':''):'tb'
  if(c.context)el.classList.add('ctx')
  const h=pill?barHeight(c.d):c.d
  Object.assign(el.style,{left:c.x-c.d/2+'px',top:c.y-h/2+'px',width:c.d+'px',height:h+'px'})
  if(pill){el.textContent=a.label;el.style.fontSize=Math.max(11,Math.round(h*.42))+'px'}
  else el.innerHTML=face(c.id)
  if(c.id==='debug'&&dbgOpen)el.classList.add('on')
  // Drag on FIRE aims too (the right thumb stays on FIRE while it tracks a target).
  let lx=0,ly=0
  el.onpointerdown=e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{};held.set(e.pointerId,c.id);lx=e.clientX;ly=e.clientY;el.classList.add('down');act(c.id,true)}
  el.onpointermove=e=>{if(held.get(e.pointerId)!=='fire')return;game.look(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY}
  el.onpointerup=el.onpointercancel=e=>{if(!held.has(e.pointerId))return;held.delete(e.pointerId);el.classList.remove('down');act(c.id,false);showContext()}
  els[c.id]=el
  const label={fire:'FIRE',jump:'JUMP',punch:'PUNCH',nade:'NADE'}[c.id]
  // Grips have room for FIRE's label only (the faces say the rest; split grips keep JUMP and PUNCH tight to FIRE).
  return label&&!(L.kind==='wide'&&(c.id==='nade'||L.screens&&c.id!=='fire'))?[el,labelAt(label,c.x,c.y+c.d*.59+4*L.scale)]:[el]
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
  // Portrait: below the crosshair, above the HUD panels; landscape: top-left of the view.
  Object.assign(d.style,{left:L.view.x+8+'px',top:L.view.y+(L.kind==='tall'?L.view.h/2+26:8)+'px'})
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
  for(const k in els)delete els[k]
  root.replaceChildren()
  root.className=mode==='shop'?'shop':mode==='pick'?'shop pick':''
  root.hidden=mode==='off'
  screens=null
  if(mode==='off')return
  root.insertAdjacentHTML('beforeend',DEFS)
  L=layout(innerWidth,innerHeight)
  for(const p of L.panels){
   // Dark backing, so the panel's rounded corners show a bezel rather than the page behind the game.
   const bk=document.createElement('div');bk.className='backing'
   Object.assign(bk.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'})
   root.append(bk)
   const el=document.createElement('div');el.className='panel '+p.side
   Object.assign(el.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'})
   root.append(el)
  }
  // The grips' top halves: recessed screens for the minimap (left) and the kill feed (right); main.js draws them.
  screens=null
  if(L.screens){
   screens={}
   const dpr=Math.min(2,globalThis.devicePixelRatio||1)
   for(const [k,r] of Object.entries(L.screens)){
    const el=document.createElement('div');el.className='scr '+k
    Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})
    const cv=document.createElement('canvas');cv.width=Math.round(r.w*dpr);cv.height=Math.round(r.h*dpr)
    el.append(cv);root.append(el)
    screens[k]={ctx:cv.getContext('2d'),w:r.w,h:r.h,dpr}
   }
  }
  root.append(lookZone(L.view))
  for(const c of L.controls){
   if(c.shape!=='stick'){root.append(...button(c));continue}
   const zone=document.createElement('div');zone.className='stick'
   zone.addEventListener('pointerdown',e=>e.preventDefault()) // no compatibility mouseup (see lookZone)
   Object.assign(zone.style,{left:c.x-c.d/2+'px',top:c.y-c.d/2+'px',width:c.d+'px',height:c.d+'px'})
   zone.innerHTML=face('move',true)
   root.append(zone,labelAt('MOVE',c.x,c.y+c.d*.59+4*L.scale))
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
  // Stick direction (x right, y forward), or null when the controls aren't up.
  get move(){return active&&mode==='play'?move:null},
  // JUMP held past the tap window: crouch.
  get crouch(){return active&&mode==='play'&&jd.ducking(now())},
  get settings(){return settings},
  // Where the game view goes: beside the grips or above the panel while in a match, else the whole screen.
  view(w,h){return active&&mode!=='off'?layout(w,h).view:{x:0,y:0,w,h}},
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
  // The K.O. loadout picker's buttons: [{name, img (data URL or null), owned}] or null; cheap to call every frame.
  setPick(items){
   if(!active)return
   const sig=it=>it?it.map(x=>x.name+'|'+(x.img?x.img.length:0)).join(','):''
   const same=sig(items)===sig(picks)
   picks=items
   if(!same){if(mode==='pick'){placed='';place()}return}
   items?.forEach((it,i)=>pickEls[i]?.classList.toggle('sel',!!it.owned))
  },
  // The grip screens ({map, feed}: {ctx, w, h (CSS px), dpr}) while a split grip layout is up, else null. Rebuilt on
  // every relayout, so read it each frame.
  get screens(){return active&&mode!=='off'?screens:null},
  get debugOpen(){return active&&dbgOpen&&mode==='play'},
  debugText(s){if(dbgPre&&dbgPre.textContent!==s)dbgPre.textContent=s},
  resize(){if(active)place()},
 }
}
