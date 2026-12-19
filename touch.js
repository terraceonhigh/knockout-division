// On-screen controls for phones and tablets: a nipplejs stick, a drag-to-look area and cartoon buttons.
// Shown only on touch devices, only in a match. Every button goes through the same keys and mouse flags as the
// keyboard (touch-map.js says which); this file only draws them and turns touches into presses.
// nipplejs (vendor/nipplejs-1.0.4.mjs) is passed in by main.js: it touches `window` as it loads, so this file
// must stay importable in node for the tests.
import {ACTIONS,stickVector,layout,barHeight} from './touch-map.js'

const CSS=`
#touch{position:fixed;inset:0;pointer-events:none;z-index:5;font-family:Impact,'Arial Black',sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
#touch .panel{position:absolute;border:4px solid #141414}
#touch .left{border-radius:0 0 0 0;background:radial-gradient(ellipse at 30% 20%,#ff8a7a,#ec4a3c 45%,#c22f23)}
#touch .right{background:radial-gradient(ellipse at 70% 20%,#7cc9ff,#2b8ef0 45%,#1d63b7)}
#touch .left:before,#touch .right:before{content:"";position:absolute;inset:8px;border:2px dashed rgba(255,255,255,.25);border-radius:inherit}
#touch .bottom{background:radial-gradient(ellipse at 30% 10%,#fffaf0,#efe6d2 45%,#d8ccb2);border-radius:0 0 0 0}
#touch .look{position:absolute;pointer-events:auto;touch-action:none}
#touch .tb{position:absolute;pointer-events:auto;touch-action:none;border:3px solid #141414;display:flex;align-items:center;justify-content:center;
 color:#fff;letter-spacing:.3px;text-shadow:0 2px 0 rgba(0,0,0,.45);box-shadow:0 5px 0 #141414,inset 0 -6px 0 rgba(0,0,0,.22),inset 0 5px 0 rgba(255,255,255,.35)}
#touch .tb.button{border-radius:50%}
#touch .tb.pill,#touch .tb.shoulder{border-radius:14px;background:linear-gradient(#5b6070,#363a46);box-shadow:0 3px 0 #141414}
#touch .tb.down,#touch .tb.on{transform:translateY(4px);box-shadow:0 1px 0 #141414,inset 0 4px 8px rgba(0,0,0,.35)}
#touch .tb.on{outline:3px solid #ffd23f}
#touch .tb .k{position:absolute;top:-9px;right:-9px;width:18px;height:18px;border-radius:50%;background:#fff6dc;color:#141414;border:2px solid #141414;font-size:9px;display:flex;align-items:center;justify-content:center;text-shadow:none}
#touch .red{background:radial-gradient(circle at 35% 30%,#ff7b6b,#e23b2e 60%,#b5241a)}
#touch .yel{background:radial-gradient(circle at 35% 30%,#ffe680,#f6c21c 60%,#c99510);color:#3a2a00;text-shadow:0 1px 0 rgba(255,255,255,.5)}
#touch .blu{background:radial-gradient(circle at 35% 30%,#7fc0ff,#2a7de1 60%,#1a57a8)}
#touch .grn{background:radial-gradient(circle at 35% 30%,#8ff0a4,#2fbf5a 60%,#1f8a40)}
#touch .gry{background:radial-gradient(circle at 35% 30%,#f1eee6,#c9c3b4 60%,#9e978a);color:#222;text-shadow:none}
#touch .stick{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%;border:3px solid #141414;
 background:radial-gradient(circle at 50% 45%,#3b3f4c,#1f222b 70%);box-shadow:inset 0 6px 10px rgba(0,0,0,.6),0 3px 0 #141414}
#touch .bottom~.stick{background:radial-gradient(circle,#c9bda2,#b2a587 70%)}
#touch .joystick .front{box-sizing:border-box;border:3px solid #141414;background:radial-gradient(circle at 38% 30%,#6e7486,#3a3e4b 55%,#23262f)!important;opacity:1!important;box-shadow:0 5px 0 #141414}
#touch.shop .tb,#touch.shop .stick{display:none}
`
const COLOR={fire:'red',aim:'red',jump:'grn',reload:'yel',punch:'blu'}

// game: {key(code,down), press(mouseFlag,down), call(name), look(dx,dy), tap(x,y), relayout()}; x,y relative to the view.
export function createTouch(nipplejs,game){
 let active=false,mode='off',root=null,L=null,manager=null,move={x:0,y:0}
 const held=new Map(),latched={}

 function send(a,down){a.mouse?game.press(a.mouse,down):game.key(a.key,down)}
 function act(id,down,el){
  const a=ACTIONS[id]
  if(a.call){if(down)game.call(a.call);return}
  if(a.toggle){if(!down)return;latched[id]=!latched[id];el?.classList.toggle('on',latched[id]);return send(a,latched[id])}
  send(a,down)
 }
 function releaseAll(){
  for(const [,id] of held)act(id,false)
  held.clear()
  for(const id in latched)if(latched[id]){latched[id]=false;send(ACTIONS[id],false)}
  move={x:0,y:0}
 }

 function button(c){
  const a=ACTIONS[c.id],el=document.createElement('div')
  el.className=`tb ${c.shape} ${c.shape==='button'?COLOR[c.id]||'gry':''}`
  const h=c.shape==='button'?c.d:barHeight(c.d)
  Object.assign(el.style,{left:c.x-c.d/2+'px',top:c.y-h/2+'px',width:c.d+'px',height:h+'px',fontSize:Math.max(9,Math.round(Math.min(c.d,60)/5.2))+'px'})
  el.textContent=a.label
  if(a.badge&&c.shape==='button'){const k=document.createElement('span');k.className='k';k.textContent=a.badge;el.append(k)}
  if(latched[c.id])el.classList.add('on')
  el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture?.(e.pointerId);held.set(e.pointerId,c.id);el.classList.add('down');act(c.id,true,el)}
  el.onpointerup=el.onpointercancel=e=>{if(!held.has(e.pointerId))return;held.delete(e.pointerId);el.classList.remove('down');act(c.id,false,el)}
  return el
 }

 // Drag anywhere on the game view to look; in the shop, a tap there picks an item.
 function lookZone(v){
  const el=document.createElement('div');el.className='look'
  Object.assign(el.style,{left:v.x+'px',top:v.y+'px',width:v.w+'px',height:v.h+'px'})
  let id=null,lx=0,ly=0,sx=0,sy=0
  // preventDefault stops the browser's compatibility mouse events, whose mouseup would let go of a held FIRE.
  el.onpointerdown=e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;lx=sx=e.clientX;ly=sy=e.clientY;el.setPointerCapture?.(id)}
  el.onpointermove=e=>{
   if(e.pointerId!==id)return
   if(mode==='play')game.look(e.clientX-lx,e.clientY-ly)
   lx=e.clientX;ly=e.clientY
  }
  el.onpointerup=el.onpointercancel=e=>{
   if(e.pointerId!==id)return
   id=null
   if(mode==='shop'&&e.type==='pointerup'&&Math.hypot(e.clientX-sx,e.clientY-sy)<12)game.tap(e.clientX-v.x,e.clientY-v.y)
  }
  return el
 }

 let placed=''
 function place(){
  if(!root)return
  const key=mode+' '+innerWidth+'x'+innerHeight
  if(key===placed)return
  placed=key
  // The buttons are rebuilt, so let go of whatever their old copies were holding (a crouch latch survives).
  for(const [,id] of held)act(id,false)
  held.clear();move={x:0,y:0}
  manager?.destroy();manager=null
  root.replaceChildren()
  root.className=mode==='shop'?'shop':''
  root.hidden=mode==='off'
  if(mode==='off')return
  L=layout(innerWidth,innerHeight)
  for(const p of L.panels){
   const el=document.createElement('div');el.className='panel '+p.side
   Object.assign(el.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'})
   root.append(el)
  }
  root.append(lookZone(L.view))
  for(const c of L.controls){
   if(c.shape!=='stick'){root.append(button(c));continue}
   const zone=document.createElement('div');zone.className='stick'
   zone.addEventListener('pointerdown',e=>e.preventDefault()) // no compatibility mouseup (see lookZone)
   Object.assign(zone.style,{left:c.x-c.d/2+'px',top:c.y-c.d/2+'px',width:c.d+'px',height:c.d+'px'})
   root.append(zone)
   manager=nipplejs.create({zone,mode:'static',position:{left:'50%',top:'50%'},size:c.d*.8,restOpacity:1,dynamicPage:true,
    color:{front:'#3a3e4b',back:'transparent'}})
   // nipplejs 1.0 calls handlers with {type,target,data}; data.vector is the knob's offset, -1..1 with y up.
   // The dead zone and response curve are ours (stickVector), not nipplejs's threshold.
   manager.on('move',e=>{const v=e?.data?.vector;move=v?stickVector(v.x,v.y):{x:0,y:0}})
   manager.on('end',()=>{move={x:0,y:0}})
  }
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
  // Where the game view goes: beside the grips or above the panel while in a match, else the whole screen.
  view(w,h){return active&&mode!=='off'?layout(w,h).view:{x:0,y:0,w,h}},
  // 'play' (controls up), 'shop' (buy screen: no controls, taps pick items) or 'off' (menus, pause).
  setMode(m){
   if(!active||m===mode)return
   const resized=(m==='off')!==(mode==='off')
   if(m!=='play')releaseAll()
   mode=m;place()
   if(resized)game.relayout()
  },
  resize(){if(active)place()},
 }
}
