// Touch controls, the parts without a page: which button does what, the stick's response, and where things go.
// touch.js puts them on screen; this file is plain data and maths so it can be tested in node.

// Every on-screen button drives something the keyboard or mouse already does.
// key: held like that key (main.js's keys + onkeydown/onkeyup); mouse: held like that mouse button;
// call: a one-shot that has no single key in main.js (swap cycles like the mouse wheel, buy toggles the shop in the
// spawn room; the README lists Q, T and B, but main.js binds none of them, so no badge claims them).
// toggle: a tap latches it (crouch), as a thumb can't hold it while moving.
export const ACTIONS={
 fire:{mouse:'fire',label:'FIRE'},
 aim:{mouse:'aim',label:'AIM'},
 punch:{mouse:'punch',label:'PUNCH'},
 jump:{key:'Space',label:'JUMP'},
 crouch:{key:'KeyC',toggle:true,label:'DUCK',badge:'C'},
 reload:{key:'KeyR',label:'RELOAD'},
 nade:{key:'KeyG',label:'NADE',badge:'G'},
 use:{key:'KeyE',label:'USE',badge:'E'},
 scores:{key:'Tab',label:'SCORES'},
 swap:{call:'swap',label:'SWAP'},
 buy:{call:'buy',label:'BUY'},
 pause:{call:'pause',label:'PAUSE'},
}

// Left stick: a radial dead zone (the same in every direction, so diagonals aren't sticky), the rest rescaled
// to 0..1 so movement starts smoothly at its edge, then a power curve for fine control near the centre.
export function stickVector(x,y,dead=.2,curve=1.5){
 const m=Math.hypot(x,y)
 if(!(m>dead))return {x:0,y:0}
 const t=Math.min(1,(m-dead)/(1-dead))**curve
 return {x:x/m*t,y:y/m*t}
}

// Landscape-ish screens get Switch-style grips at both edges; portrait and squarer ones a Game Boy-style panel below.
export const isWide=(w,h)=>w/h>=1.3

// Layouts are drawn in a design space (one grip 150x390; the panel 390x340, a phone held upright) and scaled to fit,
// never below a thumb-sized target on a phone (checked in touch.test.js).
// Each entry: centre x, y, size (diameter, or width for pills/shoulders), shape.
const GRIP_L=[
 {id:'aim',x:70,y:23,d:96,shape:'shoulder'},
 {id:'scores',x:105,y:62,d:52,shape:'pill'},
 {id:'stick',x:74,y:140,d:96,shape:'stick'},
 {id:'use',x:75,y:226,d:46},
 {id:'swap',x:34,y:268,d:46},
 {id:'nade',x:116,y:268,d:46},
 {id:'buy',x:75,y:310,d:46},
]
const GRIP_R=[
 {id:'fire',x:80,y:23,d:96,shape:'shoulder'},
 {id:'pause',x:45,y:62,d:52,shape:'pill'},
 {id:'fire',x:77,y:125,d:58},
 {id:'jump',x:39,y:172,d:46},
 {id:'reload',x:111,y:176,d:46},
 {id:'punch',x:75,y:224,d:46},
 {id:'crouch',x:98,y:292,d:46},
]
const PANEL=[
 {id:'stick',x:85,y:150,d:130,shape:'stick'},
 {id:'fire',x:320,y:140,d:84},
 {id:'aim',x:235,y:190,d:66},
 {id:'jump',x:240,y:95,d:54},
 {id:'reload',x:185,y:105,d:50},
 {id:'punch',x:335,y:52,d:54},
 {id:'crouch',x:175,y:180,d:50},
 {id:'nade',x:150,y:262,d:46},
 {id:'swap',x:205,y:262,d:46},
 {id:'use',x:260,y:262,d:46},
 {id:'pause',x:50,y:318,d:64,shape:'pill'},
 {id:'scores',x:120,y:318,d:64,shape:'pill'},
 {id:'buy',x:330,y:318,d:64,shape:'pill'},
]
// Pills and shoulders are this much as tall as they are wide, but never under 28 px.
export const barHeight=d=>Math.max(28,Math.round(d*.3))

const place=(list,s,ox,oy)=>list.map(c=>({...c,shape:c.shape||'button',x:ox+c.x*s,y:oy+c.y*s,d:c.d*s}))

// Where the game view goes and where every control sits, for a w x h screen (CSS pixels).
export function layout(w,h){
 if(isWide(w,h)){
  const g=Math.round(Math.min(.38*h,.2*w)),s=Math.min(g/150,h/390),oy=(h-390*s)/2,ox=(g-150*s)/2
  return {kind:'wide',view:{x:g,y:0,w:w-2*g,h},panels:[{x:0,y:0,w:g,h,side:'left'},{x:w-g,y:0,w:g,h,side:'right'}],
   controls:[...place(GRIP_L,s,ox,oy),...place(GRIP_R,s,w-g+ox,oy)]}
 }
 const p=Math.round(Math.min(w,Math.max(.62*w,.42*h))),s=Math.min(w/390,p/340),ox=(w-390*s)/2,oy=h-p+(p-340*s)/2
 return {kind:'tall',view:{x:0,y:0,w,h:h-p},panels:[{x:0,y:h-p,w,h:p,side:'bottom'}],controls:place(PANEL,s,ox,oy)}
}
