import test from 'node:test'
import assert from 'node:assert/strict'
import {drawHud,sampleView,sampleBuy,relAngle} from './hud.js'

// Recording 2D context: logs every call and property set, flags non-finite numbers.
function mock(){
 const log=[],bad=[],depth={n:0,max:0},texts=[]
 const check=(name,args)=>args.forEach((a,i)=>{if(typeof a==='number'&&!Number.isFinite(a))bad.push(name+'#'+i+'='+a)})
 const grad={addColorStop:(...a)=>check('addColorStop',a)}
 const fns={
  measureText:s=>({width:String(s).length*9}),createRadialGradient:(...a)=>(check('grad',a),grad),
  createLinearGradient:(...a)=>(check('grad',a),grad),createPattern:()=>({}),
  save:()=>{depth.n++;depth.max=Math.max(depth.max,depth.n)},restore:()=>{depth.n--},
  fillText:(s,...a)=>{texts.push(String(s));check('fillText',a)},strokeText:(s,...a)=>{texts.push(String(s));check('strokeText',a)},
 }
 const ctx=new Proxy({},{
  get:(o,k)=>k in o?o[k]:(...a)=>{log.push(k);check(String(k),a);return fns[k]?.(...a)},
  set:(o,k,v)=>{check('set '+String(k),[v]);if(typeof v==='string'&&/NaN|undefined/.test(v))bad.push(k+'='+v);o[k]=v;return true},
 })
 return {ctx,log,bad,depth,texts}
}
function run(view,w=1280,h=720){
 const m=mock();drawHud(m.ctx,w,h,view)
 assert.deepEqual(m.bad,[],'non-finite or bad values')
 assert.equal(m.depth.n,0,'save/restore balanced')
 assert.ok(!m.texts.some(s=>/NaN|undefined|null|\[object/.test(s)),'bad text: '+m.texts.filter(s=>/NaN|undefined|null|\[object/.test(s)))
 return m
}
const V=f=>{const v=sampleView();f(v);return v}

const variants={
 sample:V(()=>{}),
 dead:V(v=>{v.me.alive=false;v.me.hp=0;v.spectating={name:'Coil',color:0x197cff}}),
 dmRespawn:V(v=>{v.mode='dm';v.me.alive=false;v.me.hp=0;v.spectating={respawn:2.4};v.bomb=null;v.map.sites=[]}),
 buy:V(v=>{v.buy=sampleBuy();v.me.cash=1500}),
 scoreboard:V(v=>{v.scoreboard={rows:[
  {name:'You',team:0,color:0x197cff,kills:5,deaths:0,cash:800,alive:true,me:true,bomb:true},
  {name:'Coil',team:0,color:0x197cff,kills:2,deaths:3,cash:300,alive:false,kit:true},
  {name:'Gearbox',team:1,color:0xf23222,kills:4,deaths:1,cash:2000,alive:true}]}}),
 scoped:V(v=>{v.crosshair={spread:0,fov:20,ads:1,scoped:true,zoom:4};v.me.weapon={id:'longspring',name:'Longspring',mag:0,magSize:5,reserve:10,reload:.5}}),
 planted:V(v=>{v.bomb={state:'planted',site:'A',fuse:7.5,fuseMax:40,attack:0,x:14,y:0,z:-4,action:'defuse',progress:.4,kit:true};v.banner={text:'BOMB PLANTED',age:.05}}),
 dropped:V(v=>{v.bomb={state:'dropped',where:'Felt Hall',x:1,y:0,z:2,attack:0}}),
 dm:V(v=>{v.mode='dm';v.bomb=null;v.map.sites=[];v.top={left:{label:'You',value:12,color:0xf23222},right:{label:'Leader',value:18,color:0x33cc99},time:240,goal:'FIRST TO 30'};
  v.streak={count:5,rewards:[{at:3,name:'PAPER PLANE',key:'Z',ready:false,active:true},{at:5,name:'JACK TRAP',key:'X',ready:true},{at:7,name:'MEGA GLOVE',key:'C',ready:false}]};
  v.scoreboard={rows:[{name:'You',team:100,color:0xf23222,kills:12,deaths:3,me:true},{name:'Bolt',team:101,color:0x33cc99,kills:18,deaths:0}]}}),
 dmPick:V(v=>{v.mode='dm';v.me.alive=false;v.me.hp=0;v.spectating={respawn:2.4,color:0x197cff};v.bomb=null;v.me.name='You'
  v.feed=[{killer:'Rivet',killerColor:0x5a3b1c,victim:'You',victimColor:0x197cff,weapon:'Clapper',head:false,mine:true,age:1}]
  v.buy={time:2.4,items:['Buzzer','Ratchet','Clapper','Longspring'].map((name,i)=>({key:String(i+1),name,price:0,kind:'gun',owned:i===1}))}}),
 unarmed:V(v=>{v.me.weapon={id:'popper',name:'Popper',mag:0,magSize:12,reserve:0};v.hit={age:.2,kind:'kill'};v.flash=.8;v.me.hp=12}),
 minimal:{me:{hp:100}},
 empty:V(v=>{v.feed=[];v.map={areas:[]};v.dots=[];v.chat=[];v.damage=[];v.me.weapon={id:'popper',name:'Popper',mag:12,magSize:12,reserve:24,cycle:null}}),
 flags:V(v=>{v.mode='flags';v.bomb=null;v.obj={kind:'flags',
  forts:[{name:'A',x:-8,y:0,z:10,r:3.5,color:0x197cff,progress:1},{name:'B',x:0,y:0,z:0,r:3.5,color:null,capColor:0xf23222,progress:.4,contested:true},{name:'C',x:8,y:0,z:-10,r:3.5,color:0xf23222,progress:1}],
  action:{label:'CAPTURING B',progress:.3,color:0x197cff},
  markers:[{sx:.4,sy:.5,label:'A',color:0x197cff,dist:12},{sx:.5,sy:.45,label:'B',color:null,dist:4,contested:true},{sx:1.4,sy:.2,label:'C',color:0xf23222,dist:40},{sx:.3,sy:.6,label:'C',behind:true,dist:30}]}}),
 hill:V(v=>{v.mode='hill';v.bomb=null;v.obj={kind:'hill',hill:{x:2,y:0,z:1,r:5,color:0xf23222,owner:1,contested:false,here:true},
  action:{label:'TAKING THE BAND',progress:0,color:0x197cff},markers:[{sx:.6,sy:.4,label:'BAND',color:0xf23222,dist:7}]}}),
 hillContested:V(v=>{v.mode='hill';v.bomb=null;v.obj={kind:'hill',hill:{x:2,y:0,z:1,r:5,color:null,contested:true},markers:[]}}),
 teddy:V(v=>{v.mode='teddy';v.bomb=null;v.obj={kind:'teddy',teddies:[
  {team:0,color:0x197cff,state:'carried',carrier:'Gearbox',mine:true,x:1,y:0,z:2,home:{x:0,y:0,z:20}},
  {team:1,color:0xf23222,state:'dropped',mine:false,x:4,y:0,z:-3,home:{x:0,y:0,z:-20},left:12.5}],
  markers:[{sx:.5,sy:.5,label:'K.O. CARRIER',color:0x197cff,dist:5},{sx:.7,sy:.5,label:'STEAL',color:0xf23222,dist:9},{sx:.2,sy:.5,label:'HOME',color:0x197cff,dist:30,small:true}]}}),
 garbage:V(v=>{v.me.yaw=NaN;v.me.x=undefined;v.crosshair.spread=undefined;v.top.time=undefined;v.me.weapon.cycle=NaN;v.feed[0].age=undefined}),
}
for(const[name,view]of Object.entries(variants))test('drawHud '+name,()=>{run(view);run(view,1920,1080)})

test('drawHud ignores missing view',()=>{const m=mock();drawHud(m.ctx,800,600,null);assert.equal(m.log.length,0)})
test('flash whiteout and scope draw something',()=>{
 assert.ok(run(V(v=>v.flash=1)).log.includes('fillRect'))
 assert.ok(run(variants.scoped).log.includes('arc'))
})
test('buy menu lists all 9 keys with prices',()=>{
 const t=run(variants.buy).texts
 for(let k=1;k<=9;k++)assert.ok(t.includes(String(k)),'key '+k)
 assert.ok(t.includes('OWNED')&&t.includes('$1200'))
})
test('kill feed shows HEAD tag and weapon',()=>{const t=run(sampleView()).texts;assert.ok(t.includes('HEAD')&&t.includes('RATCHET'))})
test('relAngle: ahead is 0, right is +PI/2',()=>{
 const me={x:0,z:0,yaw:0}
 assert.ok(Math.abs(relAngle(me,0,-5))<1e-9)
 assert.ok(Math.abs(relAngle(me,5,0)-Math.PI/2)<1e-9)
 assert.ok(Math.abs(relAngle({x:0,z:0,yaw:Math.PI/2},5,0))<1e-9)
})
test('minimap: forward is up, current level bright, other levels hatched',()=>{
 // yaw PI/2 faces +x: a site at +x must be drawn above the map centre
 const v=V(v=>{v.me.yaw=Math.PI/2;v.me.x=0;v.me.z=0;v.me.y=0;v.map={areas:[{x0:-30,z0:-30,x1:30,z1:30,y:0},{x0:-2,z0:-2,x1:2,z1:2,y:3}],sites:[{name:'Q',x:10,z:0,y:0}]};v.dots=[];v.bomb=null})
 const calls=[];const m=mock();const ctx=new Proxy(m.ctx,{get:(o,k)=>k==='fillText'?(s,x,y)=>calls.push([s,x,y]):o[k],set:(o,k,val)=>(o[k]=val,true)})
 drawHud(ctx,1280,720,v)
 const q=calls.find(c=>c[0]==='Q'),cx=14+100
 assert.ok(q&&q[2]<cx-40&&Math.abs(q[1]-cx)<2,'site ahead drawn above centre: '+q)
 assert.ok(m.log.includes('setLineDash'),'upper level drawn dashed/hatched')
})
test('DM K.O.: loadout picker drawn without prices, K.O. card names the killer',()=>{
 const t=run(variants.dmPick).texts
 assert.ok(t.includes('PICK LOADOUT')&&t.includes('SELECTED')&&t.includes('LONGSPRING'))
 assert.ok(!t.some(s=>s.startsWith('$')),'no prices or cash in loadout picker')
 assert.ok(t.includes('K.O.!')&&t.includes('RIVET')&&t.includes('CLAPPER')&&t.includes('3'))
})
test('touch loadout picker: the pad has the gun buttons, so no cards on the view (the K.O. box stays)',()=>{
 const v=structuredClone(variants.dmPick);v.buy.touch=true;delete v.buy.rects
 const t=run(v).texts
 assert.ok(!t.includes('PICK LOADOUT')&&!t.includes('BUZZER'),'no cards');assert.equal(v.buy.rects,undefined)
 assert.ok(t.includes('K.O.!'))
})
test('narrow view: loadout cards go 2x2 and stay on screen; the shop narrows too',()=>{
 for(const [view,w,h] of [[variants.dmPick,390,458],[variants.buy,390,458]]){
  const v=structuredClone(view);run(v,w,h)
  for(const r of v.buy.rects)assert.ok(r.x>=0&&r.x+r.w<=w,'card on screen')
 }
 const v=structuredClone(variants.dmPick);run(v,390,458)
 assert.equal(v.buy.rects[2].x,v.buy.rects[0].x,'2x2')
 const d=structuredClone(variants.dmPick);run(d)
 assert.equal(new Set(d.buy.rects.map(r=>r.y)).size,1,'desktop: one row of four')
})
test('DE: no shop while dead',()=>{
 assert.ok(!run(V(v=>{v.buy=sampleBuy();v.me.alive=false;v.me.hp=0})).texts.includes('BOLT SHOP'))
})
test('minimap: bomb sites only in DE',()=>{
 assert.ok(run(sampleView()).texts.includes('A'))
 assert.ok(!run(V(v=>{v.mode='dm';v.bomb=null})).texts.includes('A'))
})

import {drawMapScreen,drawFeedScreen} from './hud.js'
test('docked: the view leaves out the kill feed, minimap and area label (the touch grips show them)',()=>{
 const t=run(V(v=>{v.docked=true;v.callout='Book Bridge'})).texts
 assert.ok(!t.includes('HEAD')&&!t.includes('CLAPPER')&&!t.includes('Sprocket'),'no feed on the view')
 assert.ok(!t.includes('BOOK BRIDGE'),'no area label on the view')
 assert.ok(run(V(v=>{v.callout='Book Bridge'})).texts.includes('BOOK BRIDGE'),'undocked still has it')
})
for(const [w,h] of [[168,394],[149,159],[130,156],[208,392]])test(`grip screens ${w}x${h}: minimap + label, feed rows, balanced and finite`,()=>{
 for(const [name,view] of Object.entries(variants)){
  for(const f of [drawMapScreen,drawFeedScreen]){
   const m=mock();f(m.ctx,w,h,view)
   assert.deepEqual(m.bad,[],name+' non-finite');assert.equal(m.depth.n,0,name+' save/restore')
   assert.ok(!m.texts.some(s=>/NaN|undefined|null|\[object/.test(s)),name+' bad text')
  }
 }
 const v=V(v=>{v.callout='Book Bridge'}),a=mock(),b=mock()
 drawMapScreen(a.ctx,w,h,v);drawFeedScreen(b.ctx,w,h,v)
 assert.ok(a.texts.includes('BOOK BRIDGE'),'area label under the map')
 assert.ok(a.log.includes('clip'),'map clipped to its square')
 if(w>=160)assert.ok(b.texts.includes('HEAD')&&b.texts.some(s=>s.startsWith('RATCHET')),'feed shows weapon and HEAD') // the mock measures 9 px a letter at any size
 assert.ok(b.texts.includes('You'),'killer named')
})
test('lift: touch pods over the bottom corners push health, ammo (and its swap/reload taps) and streaks up above them',()=>{
 const a=V(()=>{}),b=V(v=>{v.lift={left:270,right:250}})
 run(a);run(b)
 for(const k of ['swap','reload'])assert.ok(Math.abs(a.taps[k].y-250-b.taps[k].y)<1e-9,k+' tap rect lifted with the right pod')
 assert.ok(b.taps.swap.y+b.taps.swap.h<=720-250,'ammo panel clear of the right pod')
 const c=V(v=>{v.mode='de';v.lift={left:270,right:250}});run(c)
 assert.ok(c.taps.buy.y+c.taps.buy.h<=720-270,'cash (buy tap) clear of the left pod')
 const t=run(V(v=>{v.lift={left:270,right:250}})).texts;assert.ok(t.includes('HP'),'health still drawn')
})
test('low mag flashes the whole ammo panel red and asks for a tap on touch; quiet when full, reloading or out of reserve',()=>{
 const low=f=>V(v=>{v.lift={left:270,right:250};v.me.weapon={id:'ratchet',name:'Ratchet',mag:2,magSize:10,reserve:30,reload:0};f(v)})
 const a=low(()=>{});run(a);assert.equal(a.taps.lowFlash,true);assert.ok(run(low(()=>{})).texts.includes('TAP TO RELOAD'))
 const d=low(v=>{delete v.lift});assert.ok(run(d).texts.includes('R  RELOAD'),'desktop hint names the key')
 for(const [why,f] of [['full mag',v=>v.me.weapon.mag=10],['reloading',v=>v.me.weapon.reload=.4],['no reserve',v=>v.me.weapon.reserve=0]]){
  const b=low(f);run(b);assert.equal(b.taps.lowFlash,false,why);assert.ok(!run(low(f)).texts.includes('TAP TO RELOAD'),why)
 }
})
