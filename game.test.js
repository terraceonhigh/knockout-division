import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,cpSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import * as Three from './vendor/three.js'
// main.js is a browser script: strip its imports, inject the real modules plus DOM/WebGL mocks, and run test code in its scope.
const source=readFileSync('main.js','utf8')
const mods={}
for(const [,names,file] of source.matchAll(/^import \{([^}]+)\} from '\.\/([\w-]+)\.js'$/gm)){
 const m=await import('./'+file+'.js')
 for(const n of names.split(','))mods[n.trim()]=m[n.trim()]
}
const code=source.replace(/^import .*$/gm,'')
const noop=()=>{}
// 2D context that tolerates everything drawHud does and flags non-finite numbers.
function context(bad){
 const grad={addColorStop:noop}
 const fns={measureText:s=>({width:String(s).length*9}),createLinearGradient:()=>grad,createRadialGradient:()=>grad,createPattern:()=>({})}
 const check=(k,a)=>a.forEach(v=>{if(typeof v==='number'&&!Number.isFinite(v))bad.push(k)})
 return new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>{check(k,a);return fns[k]?.(...a)},set:(o,k,v)=>{check(k,[v]);o[k]=v;return true}})
}
function simulate(checks){
 const bad=[],els={}
 const el=id=>els[id]??={id,hidden:false,value:{map:'toybox',skill:'contender',seed:'0427'}[id]??'',textContent:'',classList:{toggle:noop},getContext:()=>context(bad)}
 const document={getElementById:el,pointerLockElement:null,exitPointerLock:noop}
 const mock={T:{...Three,WebGLRenderer:class{render(){}setSize(){}setPixelRatio(){}}},...mods,nipplejs:null,document,window:{},innerWidth:1280,innerHeight:720,
  devicePixelRatio:1,requestAnimationFrame:noop,AudioContext:class{resume(){}},assert,bad,els}
 new Function(...Object.keys(mock),code+'\naudio={resume(){}};rng=seeded(7);\nconst DEFAULTS=[mode,skill];mode=\'dm\';skill=\'contender\';\n'+checks)(...Object.values(mock))
}
// Shared snippets run inside main.js scope.
const FREEZE=`ai={think(){},team(){}};for(const p of players)if(p.bot)p.input={move:{x:0,z:0}};`
const SOLO=`for(const p of players)if(p.bot){p.alive=false;p.dead=-1e9}`
const LIVE=`world.buyTime=0;tick(DT);assert.equal(phase,'live');`
const RECORD=`const heard=[];playSound=name=>heard.push(name);`
// Puts q `d` m straight ahead of me (yaw 0 = -z) on open, flat ground with a clear view.
const LINE=`function line(q,d){
 for(let i=0;i<400;i++){
  const a=level.randomPoint(rng),b={x:a.x,y:a.y,z:a.z-d}
  if(level.groundAt(b.x,b.z,a.y+.1)!==a.y||level.ray({x:a.x,y:a.y+1.55,z:a.z},{x:b.x,y:b.y+1.55,z:b.z})<1||level.ray({x:a.x,y:a.y+.6,z:a.z},{x:b.x,y:b.y+.6,z:b.z})<1)continue
  Object.assign(me,{x:a.x,y:a.y,z:a.z,yaw:0,pitch:0,crouch:0,height:1.8});Object.assign(q,{x:b.x,y:b.y,z:b.z,crouch:0,height:1.8,alive:true,hp:100,shield:0,armor:0})
  return
 }
 throw Error('no lane')
}
const aimAt=(q,h)=>me.pitch=Math.atan2(q.y+h-me.y-1.55,Math.hypot(q.x-me.x,q.z-me.z))`

test('DM: streak rewards, respawn, killstreak payloads and match end',()=>simulate(`
 start();draw(0,.016)
 assert.equal(state,'play');assert.equal(mode,'dm');assert.ok(players.every(p=>p.alive&&p.team===100+p.id))
 const foe=players[1]
 for(let i=0;i<7;i++){foe.shield=0;hurt(foe,999,me,'ratchet');assert.equal(foe.alive,false);spawn(foe,spawnPoint(foe));foe.shield=0}
 assert.deepEqual(me.rewards,[3,5,7]);assert.equal(me.streak,7);assert.equal(feed[0].killer,'YOU')
 ${FREEZE}
 deploy(3);assert.ok(radar>0);assert.deepEqual(me.rewards,[5,7])
 deploy(5);const jack=traps[0];assert.equal(jack.kind,'jack')
 assert.deepEqual(jack.mesh.position.toArray(),[me.x,me.y,me.z],'the model stands at my feet')
 const v=players[2];Object.assign(v,{x:jack.x+1,y:jack.y,z:jack.z,shield:0});tick(DT)
 assert.equal(v.alive,false);assert.equal(traps.length,0)
 deploy(7);const mega=traps[0];assert.equal(mega.kind,'mega')
 // K.O. out to ~7 m, falling off beyond, nothing past 11.7 m.
 const w=players[3],far=players[4],out=players[2];Object.assign(w,{x:mega.x,y:mega.y,z:mega.z+6.8,shield:0})
 Object.assign(far,{x:mega.x,y:mega.y,z:mega.z-9,hp:100,armor:0,shield:0});Object.assign(out,{x:mega.x+12,y:mega.y,z:mega.z,hp:100,shield:0})
 for(let i=0;i<100;i++)tick(DT)
 assert.equal(w.alive,false);assert.ok(far.alive&&far.hp<60&&far.hp>30,'hurt at 9 m: '+far.hp);assert.equal(out.hp,100)
assert.equal(traps.length,0);assert.equal(me.kills,9)
 me.shield=0;hurt(me,999,players[4],'buzzer');assert.equal(me.alive,false);assert.equal(me.streak,0)
 draw(1,.016);assert.ok(bad.length===0,bad.join())
 for(let i=0;i<60*3.2;i++)tick(DT)
 assert.ok(me.alive,'respawned after 3 s');assert.equal(me.weapons.primary,'ratchet')
 me.kills=29;const z=players[5];z.shield=0;hurt(z,999,me,'ratchet')
 assert.equal(state,'end');assert.equal(endView.scoreboard.title,'VICTORY');assert.equal(els.endbar.hidden,false)
`))

test('DM: bots fight on their own and the match always produces a winner',()=>simulate(`
 start()
 for(let n=0;n<60*90&&state==='play';n++){tick(DT);if(n%300===0)draw(n/60,.016)}
 assert.ok(players.reduce((s,p)=>s+p.kills,0)>3,'bots score')
 clock=0;tick(DT);assert.equal(state,'end')
`))

test('TDM: team kills count, 50 ends the match, spawns stay on their side',()=>simulate(`
 els.tdm.onclick()
 start();assert.equal(mode,'tdm');assert.deepEqual(players.map(p=>p.team),[0,0,0,0,0,1,1,1,1,1])
 const s0=level.spawnPoints(0),s1=level.spawnPoints(1)
 const near=(p,list)=>Math.min(...list.map(s=>Math.hypot(s.x-p.x,s.z-p.z)))
 assert.ok(players.every(p=>near(p,p.team?s1:s0)<near(p,p.team?s0:s1)))
 ${FREEZE}
 for(let i=0;i<49;i++){const q=players[5+i%5];q.shield=0;if(!q.alive)spawn(q,spawnPoint(q));q.shield=0;hurt(q,999,players[i%5],'buzzer')}
 assert.equal(scores[0],49);assert.equal(state,'play');draw(0,.016);assert.ok(bad.length===0,bad.join())
 const q=players[9];spawn(q,spawnPoint(q));q.shield=0;hurt(q,999,me,'ratchet')
 assert.equal(scores[0],50);assert.equal(state,'end');assert.equal(endView.scoreboard.title,'VICTORY');assert.equal(els.endbar.hidden,false)
`))

test('DE: purchase, automatic rounds, side swap after round 6, first to 7',()=>simulate(`
 els.de.onclick();start()
 assert.equal(phase,'buy');assert.ok(buyOpen)
 window.onkeydown({code:'KeyE'});assert.ok(!buyOpen,'E closes the shop');window.onkeyup({code:'KeyE'});window.onkeydown({code:'KeyE'});assert.ok(buyOpen,'and opens it');window.onkeyup({code:'KeyE'})
 // The shop stays open 30 s into the live round, then closes.
 {const W=me.weapons,A=me.ammo,C=me.cash,r=world.roundTime
  world.buyTime=.001;tick(DT);assert.equal(phase,'live');assert.ok(shopOpen(),'still open once live')
  me.cash=5000;assert.ok(buy(me,'clapper'),'buys live')
  world.roundTime=TIME.de-LIVE_BUY-.1;assert.ok(!shopOpen()&&!buy(me,'buzzer'),'closed after 30 s')
  Object.assign(me,{weapons:W,ammo:A,cash:C});world.roundTime=r}
 const c=players.find(p=>p.hasBomb);assert.deepEqual([bomb.x,bomb.y,bomb.z],[c.x,c.y,c.z],'bomb starts on its carrier')
 ${RECORD}
 me.cash=3000
 window.onkeydown({code:'Digit2'})
 assert.equal(me.cash,300);assert.equal(me.weapons.primary,'ratchet');assert.equal(me.slot,'primary');assert.ok(heard.includes('buy'))
 window.onkeydown({code:'Digit4'});assert.equal(me.cash,300);assert.equal(heard.at(-1),'deny')
 window.onkeydown({code:'Digit8'});assert.equal(me.armor,0,'cannot afford armor')
 draw(0,.016);assert.ok(bad.length===0,bad.join())
 let swapped=false
 for(let n=0;n<120000&&state==='play';n++){
  tick(1/30)
  if(round>=7&&attack===1)swapped=true
  if(n%900===0)draw(n/30,.03)
 }
 assert.equal(state,'end');assert.ok(swapped);assert.equal(attack,1);assert.equal(Math.max(...scores),7)
 assert.ok(bad.length===0,bad.join())
`))

const SETUP=`els.de.onclick();start();${FREEZE}${LIVE}${RECORD}
 const A=level.sites[0],def=players.find(p=>p.team!==attack)
 const botCarrier=()=>{let c=players.find(p=>p.hasBomb);if(c===me){me.hasBomb=false;c=players[1];c.hasBomb=true;bomb.carrier=1}return c}
 const carrier=botCarrier()`

test('DE: plant takes 3.2 s on a site, defuse 7 s, defenders win the round',()=>simulate(`
 ${SETUP}
 assert.equal(attack,0);assert.equal(bomb.state,'carried')
 Object.assign(carrier,{x:A.x,y:A.y,z:A.z});carrier.input.use=true
 tick(DT);assert.ok(world.heard.some(e=>e.kind==='plant'),'bots hear the plant start')
 for(let i=1;i<60*3.1;i++)tick(DT)
 assert.equal(bomb.planted,false)
 for(let i=0;i<10;i++)tick(DT)
 assert.equal(bomb.state,'planted');assert.equal(bomb.site,'A');assert.equal(carrier.hasBomb,false);assert.ok(heard.includes('armed'))
 Object.assign(def,{x:bomb.x+.5,y:bomb.y,z:bomb.z});def.input.use=true
 for(let i=0;i<60*6.9;i++)tick(DT)
 assert.equal(phase,'live');assert.equal(bomb.state,'planted')
 for(let i=0;i<10;i++)tick(DT)
 assert.equal(bomb.state,'defused');assert.equal(phase,'post');assert.equal(scores[1],1);assert.ok(heard.includes('safe'))
`))

test('DE: a kit halves the defuse, releasing use resets it, the fuse explodes at 40 s',()=>simulate(`
 ${SETUP}
 Object.assign(carrier,{x:A.x,y:A.y,z:A.z});carrier.input.use=true
 for(let i=0;i<60*3.3;i++)tick(DT)
 assert.equal(bomb.state,'planted');carrier.input.use=false
 def.kit=true;Object.assign(def,{x:bomb.x,y:bomb.y,z:bomb.z+.6});def.input.use=true
 for(let i=0;i<60*2;i++)tick(DT)
 def.input.use=false;tick(DT);assert.equal(def.progress,0);def.input.use=true
 for(let i=0;i<60*3.4;i++)tick(DT)
 assert.equal(bomb.state,'planted')
 for(let i=0;i<10;i++)tick(DT)
 assert.equal(bomb.state,'defused');assert.equal(scores[1],1)
 for(let i=0;i<60*4.1;i++)tick(DT)
 assert.equal(round,2);assert.equal(phase,'buy')
 ${FREEZE}${LIVE}
 const c2=botCarrier();Object.assign(c2,{x:A.x,y:A.y,z:A.z});c2.input.use=true
 for(let i=0;i<60*3.3;i++)tick(DT)
 const near=players.find(p=>p.team!==attack);Object.assign(near,{x:bomb.x+3,y:bomb.y,z:bomb.z})
 for(let i=0;i<60*40.2&&phase==='live';i++)tick(DT)
 assert.equal(bomb.state,'exploded');assert.equal(near.alive,false);assert.equal(scores[0],1);assert.ok(heard.includes('smash'))
`))

test('DE: the bomb drops where the carrier dies and an attacker picks it up',()=>simulate(`
 ${SETUP}
 const spot={x:carrier.x,y:carrier.y,z:carrier.z}
 hurt(carrier,999,def,'popper')
 assert.equal(bomb.state,'dropped');assert.equal(bomb.carrier,null);assert.deepEqual({x:bomb.x,y:bomb.y,z:bomb.z},spot)
 assert.ok(feed[0].victim===carrier.name)
 const mate=players.find(p=>p.bot&&p.team===attack&&p.alive&&p!==carrier)
 Object.assign(mate,{x:spot.x+3,y:spot.y,z:spot.z});tick(DT);assert.equal(mate.hasBomb,false)
 const def2=players.find(p=>p.team!==attack&&p!==def);Object.assign(def2,{x:spot.x,y:spot.y,z:spot.z});tick(DT)
 assert.equal(def2.hasBomb,false,'defenders cannot pick it up')
 Object.assign(def2,{x:spot.x+8});Object.assign(mate,{x:spot.x+.5,z:spot.z});tick(DT)
 assert.equal(mate.hasBomb,true);assert.equal(bomb.state,'carried');assert.equal(bomb.carrier,mate.id)
 hudView(0);mate.x+=20;me.hasBomb=true;mate.hasBomb=false;bomb.carrier=me.id;window.onkeydown({code:'KeyH'});window.onkeydown({code:'KeyG'})
 assert.equal(me.hasBomb,true,'no key drops the bomb')
`))

test('weapon damage, headshot multiplier, armor and the KO banner',()=>simulate(`
 els.de.onclick();start();${FREEZE}${SOLO}${LINE}
 const q=players[5];give(me,'ratchet');me.slot='primary'
 line(q,6);aimAt(q,1);shoot(me)
 const D=WEAPONS.ratchet.dmg;assert.equal(q.hp,100-D);assert.equal(me.ammo.ratchet.mag,11)
 me.cd=0;me.trig=false;me.recoil={pitch:0,yaw:0};q.hp=100;q.armor=100;shoot(me)
 assert.ok(Math.abs(q.hp-(100-D+D*.22))<1e-9,'armor soaks 22%: '+q.hp);assert.ok(Math.abs(q.armor-(100-D*.22*2))<1e-9)
 me.cd=0;me.trig=false;me.recoil={pitch:0,yaw:0};q.hp=100;q.armor=0;aimAt(q,1.75);shoot(me)
 assert.equal(q.alive,false);assert.equal(feed[0].head,true);assert.equal(banner.text,'HEADSHOT!');assert.equal(me.cash,800+150)
 line(q,1.5);me.cd=0;me.trig=false;aimAt(q,1);shoot(me,punch(me,level,players,rng))
 assert.equal(q.alive,false);assert.equal(banner.text,'UPPERCUT!')
`))

test('a quick punch (middle click) from the pistol hits, never fires the gun, and returns to the pistol',()=>simulate(`
 start();${FREEZE}${SOLO}${LINE}
 const q=players[1];me.slot='pistol';me.cd=0
 assert.ok(!SLOTS.includes('knife'),'the glove is not a slot')
 line(q,1.5);aimAt(q,1)
 document.pointerLockElement=view
 let prevented=0
 view.onmousedown({button:1,preventDefault(){prevented++}})
 assert.equal(prevented,1,'no browser autoscroll')
 tick(DT)
 assert.equal(q.alive,false);assert.equal(banner.text,'UPPERCUT!');assert.equal(feed[0].weapon,'Glove')
 assert.equal(me.ammo.popper.mag,12,'the gun did not fire');assert.equal(me.slot,'pistol')
 draw(0,.016);assert.equal(vm.weapon,'glove','glove swings in')
 window.onmouseup({button:1})
 for(let n=0;n<40;n++)tick(DT)
 assert.equal(me.punchT,0);draw(0,.016);assert.equal(vm.weapon,'popper','back to the pistol')
 me.weapons.nades=['firecracker'];window.onkeydown({code:'Digit3'});assert.equal(me.slot,'pistol','3 does nothing: no nade slot')
 me.cd=0;window.onkeydown({code:'KeyG'});window.onkeyup({code:'KeyG'})
 assert.deepEqual(me.weapons.nades,[],'G throws the nade');assert.equal(nades.length,1);assert.equal(me.slot,'pistol','without switching weapons')
`))

test('Ratchet is semi-auto: each fresh press fires, as fast as you click',()=>simulate(`
 start();${FREEZE}${SOLO}
 give(me,'ratchet');me.slot='primary';me.cd=0
 ${RECORD}
 document.pointerLockElement=view
 view.onmousedown({button:0})
 for(let n=0;n<10;n++)tick(.025)
 assert.equal(me.ammo.ratchet.mag,11);assert.equal(me.cycle||0,0,'no bolt to work')
 view.onmousedown({button:0})
 for(let n=0;n<36;n++)tick(.025)
 assert.equal(me.ammo.ratchet.mag,11,'holding the trigger does not refire')
 assert.deepEqual(heard,['ratchet'])
 window.onmouseup({button:0});tick(.025)
 window.onkeydown({code:'KeyF'});tick(.025);assert.equal(me.ammo.ratchet.mag,10)
 window.onkeyup({code:'KeyF'});tick(.025);window.onkeydown({code:'KeyF'});for(let n=0;n<4;n++)tick(.025)
 assert.equal(me.ammo.ratchet.mag,9,'a quick second click fires again')
 window.onkeydown({code:'KeyF',repeat:true});tick(.025)
 assert.equal(me.ammo.ratchet.mag,9)
 draw(0,.016);assert.ok(vm.weapon==='ratchet')
`))

test('Clapper: 9 pellets fall off with range, cover stops the pattern',()=>simulate(`
 els.de.onclick();start();${FREEZE}${SOLO}${LINE}
 const q=players[5];give(me,'clapper');me.slot='primary'
 function blast(d){line(q,d);q.hp=500;aimAt(q,1);me.cd=0;me.trig=false;me.recoil={pitch:0,yaw:0};me.ammo.clapper.mag=6;shoot(me);return 500-q.hp}
 const near=blast(4),mid=blast(10),far=blast(16)
 assert.ok(near>=125,'point blank '+near);assert.ok(near>mid&&mid>far&&far>0,[near,mid,far].join())
 // Behind a tall prop: shooter on one side, target on the other, same floor.
 let done=false
 for(const b of level.boxes){
  if(b.kind!=='prop'||b.y1-b.y0<2.2||b.x1-b.x0>3||b.z1-b.z0>3)continue
  const x=(b.x0+b.x1)/2,y=b.y0,za=b.z1+2,zb=b.z0-2
  if(level.groundAt(x,za,y+.1)!==y||level.groundAt(x,zb,y+.1)!==y)continue
  Object.assign(me,{x,y,z:za,yaw:0,pitch:0});Object.assign(q,{x,y,z:zb,hp:500,alive:true,shield:0})
  me.cd=0;me.trig=false;me.ammo.clapper.mag=6;const r=fire(me,level,players,rng)
  assert.ok(r.fired);assert.equal(r.hits.length,0);assert.ok(r.impacts.length>0);done=true;break
 }
 assert.ok(done,'found a prop to hide behind')
`))

test('pointer lock failure falls back to drag look, retry and Escape pause',()=>simulate(`
 view.requestPointerLock=()=>{}
 start()
 document.onpointerlockerror()
 assert.equal(dragLook,true)
 window.onkeydown({code:'KeyW'})
 const yaw=me.yaw
 view.onmousedown({button:0})
 window.onmousemove({movementX:20,movementY:0,buttons:1})
 assert.ok(me.yaw>yaw);assert.ok(keys.KeyW);assert.equal(mouse.fire,false)
 document.pointerLockElement=view;document.onpointerlockchange()
 assert.equal(dragLook,false)
 document.pointerLockElement=null;document.onpointerlockchange()
 assert.equal(state,'pause');assert.equal(els.headline.textContent,'PAUSED')
 els.resume.onclick();assert.equal(state,'play')
`))

test('footsteps follow travel, M and Q do nothing, the bomb beeps faster near zero',()=>simulate(`
 els.de.onclick();start();${FREEZE}${LIVE}${RECORD}
 window.onkeydown({code:'KeyW'})
 for(let i=0;i<60;i++)tick(DT)
 assert.ok(heard.some(n=>/^step/.test(n)),heard.join())
 const slot=me.slot;window.onkeydown({code:'KeyM'});window.onkeydown({code:'KeyQ'});assert.equal(muted,false,'M does not mute');assert.equal(me.slot,slot,'Q does not swap')
 window.onkeyup({code:'KeyW'})
 Object.assign(bomb,{planted:true,state:'planted',site:'A',fuse:20,beep:0,x:me.x,y:me.y,z:me.z,carrier:null})
 for(const p of players)p.hasBomb=false
 tick(DT);assert.ok(heard.includes('bombBeep'));assert.ok(bomb.beep>.4)
 bomb.fuse=2;bomb.beep=0;tick(DT);assert.ok(heard.includes('urgent'));assert.ok(bomb.beep<.25)
`))

test('the first-person glove and gun use the player colour in every mode',()=>simulate(`
 for(const [m,c] of [['dm',0xf23222],['tdm',TEAM_COLORS[0]],['de',TEAM_COLORS[0]]]){
  $(m).onclick();start()
  assert.equal(me.color,c);assert.equal(vm.glove.material.color.getHex(),c)
  assert.equal(cam.children.filter(o=>o===vm.group).length,1)
  assert.equal(cam.children.length,1,'old view model removed')
 }
`))

test('death cam pops up with the spring, HUD view stays finite in every state',()=>simulate(`
 for(const m of ['dm','tdm','de']){
  $(m).onclick();start();${FREEZE}
  keys.Tab=true;draw(0,.016);keys.Tab=false
  me.shield=0;hurt(me,999,players[6],'popper');assert.equal(me.alive,false)
  me.dead=.12;draw(1,.016);assert.ok(cam.position.y>me.y+1.9,'head pops '+cam.position.y)
  me.dead=2.5;tick(DT);draw(2,.016)
  if(m==='de')assert.notEqual(watch,me,'spectates a teammate')
 }
 assert.ok(bad.length===0,bad.join())
`))

test('DE: a carrier K.O.d mid-air drops the bomb on the floor, the planter gets the bomb kills',()=>simulate(`
 ${SETUP}
 const p=level.randomPoint(rng);Object.assign(carrier,{x:p.x,y:p.y+2.5,z:p.z,onGround:false})
 hurt(carrier,999,def,'popper')
 assert.equal(bomb.y,level.groundAt(p.x,p.z,p.y+.1,.05),'lands on the floor');assert.equal(bomb.state,'dropped')
 const mate=players.find(q=>q.bot&&q.team===attack&&q.alive)
 Object.assign(mate,{x:p.x+.4,y:p.y,z:p.z});tick(DT);assert.equal(mate.hasBomb,true,'and can be picked up')
 Object.assign(mate,{x:A.x,y:A.y,z:A.z});mate.input.use=true
 for(let i=0;i<60*3.3;i++)tick(DT)
 assert.equal(bomb.planter,mate.id);mate.input.use=false
 const near=players.find(q=>q.team!==attack&&q.alive),ally=players.find(q=>q.team===attack&&q.alive&&q!==mate)
 Object.assign(near,{x:bomb.x+2,y:bomb.y,z:bomb.z});Object.assign(ally,{x:bomb.x-2,y:bomb.y,z:bomb.z})
 const k=mate.kills;bomb.fuse=DT/2;tick(DT)
 assert.equal(bomb.state,'exploded');assert.equal(near.alive,false);assert.equal(ally.alive,false)
 assert.equal(mate.kills,k+1,'only the enemy counts');assert.equal(feed.find(f=>f.victim===ally.name).killer,ally.name)
`))

test('DE: attackers are not offered the defuse kit',()=>simulate(`
 els.de.onclick();start()
 assert.equal(me.team,attack);assert.ok(!hudView(0).buy.items.some(i=>i.name==='Defuse Kit'))
 assert.deepEqual(hudView(0).buy.items.map(i=>i.key),['1','2','3','4','5','6','7','8'])
 me.team=1-attack;assert.ok(hudView(0).buy.items.some(i=>i.name==='Defuse Kit'&&i.key==='9'))
`))

test('far explosions do not shake the camera, gunfire is placed at the shooter\'s feet',()=>simulate(`
 start();${FREEZE}${SOLO}
 const bot=players[3],far=[...Array(400)].map(()=>level.randomPoint(rng)).find(q=>Math.hypot(q.x-me.x,q.z-me.z)>32)
 Object.assign(bot,{x:far.x,y:far.y,z:far.z,alive:true});draw(0,.016);fx.clear()
 bot.weapons.nades=['firecracker'];const n=toss(bot,'firecracker');n.t=n.fuse;nadeTick(DT);fx.update(.016)
 assert.equal(n.done,true);assert.ok(Math.hypot(fx.offset.pitch,fx.offset.yaw,fx.offset.roll)<.002,JSON.stringify(fx.offset))
 const src=[];const real=spatial;spatial=(l,s,c,r)=>(src.push(s),real(l,s,c,r));playSound=()=>{}
 Object.assign(bot,{x:me.x+3,z:me.z,slot:'pistol',cd:0,trig:false,alive:true,hp:100});bot.input.fire=true;shoot(bot)
 assert.ok(src.length>0);assert.equal(src.at(-1).y,bot.y,'feet y')
`))

test('DM: a tie at the bell is a draw; Ctrl is not crouch; pause suspends audio',()=>simulate(`
 start();${FREEZE}
 for(const p of players)p.kills=4;me.kills=4;clock=0;tick(DT);assert.equal(endView.scoreboard.title,'DRAW')
 start();${FREEZE}
 window.onkeydown({code:'ControlLeft'});tick(DT);assert.equal(me.input.crouch,false)
 let s=0;audio={resume(){},suspend(){s++}};pause();assert.equal(state,'pause');assert.equal(s,1)
`))

test('rendering interpolates between ticks and snaps on teleports',()=>simulate(`
 start();${FREEZE}
 const q=players[2];q.prev=[q.x-1,q.y,q.z];const x=q.x
 let seen;lerped(.25,()=>seen=q.x);assert.ok(Math.abs(seen-(x-.75))<1e-9);assert.equal(q.x,x)
 q.prev=[q.x-20,q.y,q.z];lerped(.25,()=>seen=q.x);assert.equal(seen,x)
 draw(0,.016,.5);assert.ok(bad.length===0,bad.join())
`))

test('a rematch frees the old level but not the shared cached geometry',()=>simulate(`
 start()
 let shared=0,own=0
 geo(T,'tube').addEventListener('dispose',()=>shared++)
 levelGroup.traverse(m=>m.geometry?.addEventListener('dispose',()=>own++))
 els.map.value='yard';start()
 assert.equal(shared,0);assert.ok(own>0)
`))

test('Paper Plane: Z launches a paper plane that circles once over the map while enemies show on the minimap',()=>simulate(`
 els.tdm.onclick();start();${FREEZE}
 ${RECORD}
 me.rewards=[3];draw(0,.016)
 assert.equal(hudView(0).streak.rewards[0].name,'PAPER PLANE');assert.equal(plane.group.visible,false)
 window.onkeydown({code:'KeyZ'})
 assert.ok(heard.includes('fwip'));assert.ok(radar>0);assert.equal(banner.text,'PAPER PLANE UP')
 draw(1,.016);assert.ok(plane.group.visible)
 const top=Math.max(...level.boxes.map(o=>o.y1)),p0=plane.group.position.clone()
 assert.ok(p0.y>top+3,'flies above everything solid')
 assert.equal(hudView(1).dots.filter(d=>d.kind==='enemy').length,5,'every enemy pinged')
 for(let i=0;i<60*5;i++)tick(DT)
 draw(6,.016);assert.ok(plane.group.position.distanceTo(p0)>8,'it circles');assert.ok(hudView(6).streak.rewards[0].active)
 for(let i=0;i<60*10;i++)tick(DT)
 draw(16,.016);assert.equal(radar,0);assert.equal(plane.group.visible,false)
 assert.ok(bad.length===0,bad.join())
`))

for(const m of ['flags','hill','teddy'])test(`${m}: menu button, objective ticks, bots play it, HUD draws, the score limit ends the match`,()=>simulate(`
 els['${m}'].onclick();start()
 assert.equal(mode,'${m}');assert.equal(obj.mode,'${m}');assert.equal(world.obj,obj);assert.deepEqual(players.map(p=>p.team),[0,0,0,0,0,1,1,1,1,1])
 assert.equal(clock,TIME['${m}'])
 for(let n=0;n<60*90&&state==='play';n++){tick(DT);if(n%120===0)draw(n/60,.016)}
 assert.ok(scores[0]+scores[1]>0||'${m}'==='teddy','points scored: '+scores)
 assert.ok(bad.length===0,bad.join())
 const v=hudView(1);assert.equal(v.obj.kind,'${m}');assert.ok(v.obj.markers.length>0||'${m}'==='hill')
 if(state==='play'){scores=[GOAL['${m}']-1,0];checkGoals();assert.equal(state,'play','one short of the goal');scores[0]++;checkGoals()}
 assert.equal(state,'end')
`))

test('fort flags: standing in a fort takes it, with a capture bar and an announcement',()=>simulate(`
 els.flags.onclick();start();${FREEZE}${SOLO}
 const f=obj.forts[1];Object.assign(me,{x:f.x,y:f.y,z:f.z})
 tick(DT);let v=hudView(0);assert.equal(v.obj.action.label,'CAPTURING B')
 for(let i=0;i<60*4.2;i++)tick(DT)
 assert.equal(f.owner,0);assert.equal(banner.text,'FORT B TAKEN');assert.equal(hudView(0).obj.action.label,'HOLDING B')
 for(let i=0;i<60*4.1;i++)tick(DT)
 assert.equal(scores[0],2,'a point every 2 s')
 draw(0,.016);assert.ok(bad.length===0,bad.join())
`))

test('band hill: the band marches the hill tour, its drum major is the hill',()=>simulate(`
 els.hill.onclick();start();${FREEZE}
 assert.ok(toys.bandAt)
 for(let i=0;i<60*3;i++){tick(DT);if(i%30===0)draw(i/60,.016)}
 draw(3,.016)
 assert.ok(Math.hypot(toys.bandAt.x-obj.hill.x,toys.bandAt.z-obj.hill.z)<1e-6,'drum major on the hill centre')
 assert.ok(level.areaAt(obj.hill.x,.5,obj.hill.z)&&obj.hill.y===0,'out on its tour, on the ground floor')
 els.map.value='random';start();assert.ok(toys?.bandAt,'a band on the random arena too');tick(DT);draw(0,.016)
 assert.ok(bad.length===0,bad.join())
`))

test('random map: a generated arena from the seed, its band parading the baked tour in every mode',()=>simulate(`
 $('map').value='random';$('seed').value='31'
 for(const m of ['dm','tdm','de','flags','teddy']){
  $(m).onclick();start()
  assert.equal(level.name,'Random 31');assert.ok(level.graph.tour&&toys?.bandAt,m+': band')
  for(let i=0;i<30;i++)tick(DT)
  draw(0,.016)
 }
 const g=level.graph;$('seed').value='32';start();assert.notDeepEqual(level.graph.areas,g.areas,'a new seed, a new map')
 assert.ok(bad.length===0,bad.join())
`))

test('steal the teddy: grab, run slower, K.O. drops it, score at your stand',()=>simulate(`
 els.teddy.onclick();start();${FREEZE}${SOLO}
 ${RECORD}
 const [mine,theirs]=obj.teddies
 Object.assign(me,{x:theirs.x,y:theirs.y,z:theirs.z});tick(DT)
 assert.equal(me.teddy,1);assert.equal(theirs.state,'carried');assert.equal(banner.text,'YOU HAVE THEIR TEDDY');assert.ok(heard.includes('bombPickup'))
 assert.equal(hudView(0).prompt,'BRING IT HOME')
 assert.ok(me.shield>2.5,'grabbing shields the thief')
 keys.KeyW=true;playerInput(DT);tick(DT);assert.ok(Math.abs(Math.hypot(me.input.move.x,me.input.move.z)-.93)<1e-6,'carriers run slower');keys.KeyW=false
 window.onkeydown({code:'KeyH'});window.onkeydown({code:'KeyG'});assert.equal(me.teddy,1,'no key drops the teddy')
 me.shield=0;hurt(me,999,players[6],'buzzer');assert.equal(theirs.state,'dropped');assert.equal(banner.text,'THEIR TEDDY DROPPED')
 for(let i=0;i<60*15.2;i++)tick(DT)  // Steal the Teddy respawns in 15 s
 assert.ok(me.alive);Object.assign(me,{x:theirs.x,y:theirs.y,z:theirs.z});tick(DT);assert.equal(me.teddy,1)
 Object.assign(me,{x:mine.home.x,y:mine.home.y,z:mine.home.z});tick(DT)
 assert.equal(scores[0],1);assert.equal(theirs.state,'home');assert.equal(banner.text,'TEDDY CAPTURED!')
 draw(0,.016);assert.ok(bad.length===0,bad.join())
`))

// Builds from the current sources in a temp copy and imports every inlined module, so a stale or broken graph fails here.
test('standalone build embeds three.js and every module loads',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'kd-'))
 for(const f of readdirSync('.'))if(/\.(js|html)$/.test(f)||['vendor','sounds'].includes(f))cpSync(f,join(dir,f),{recursive:true})
 execFileSync(process.execPath,['build.js'],{cwd:dir})
 const html=readFileSync(join(dir,'Knockout.html'),'utf8')
 const urls=[...html.matchAll(/from "(data:[^"]+)"/g)].map(m=>m[1])
 assert.ok(urls.length>=10,'inlined imports: '+urls.length)
 assert.equal((await import(urls[0])).REVISION,'179')
 // vendor/nipplejs binds window resize/scroll as it loads; give it just enough of a window to do that in node.
 const hadWindow='window' in globalThis
 if(!hadWindow)globalThis.window={scrollX:0,scrollY:0,addEventListener(){},removeEventListener(){}}
 try{for(const u of urls)await import(u)}finally{if(!hadWindow)delete globalThis.window}
 assert.ok(!/location\.replace/.test(html),'standalone page does not redirect to itself')
 rmSync(dir,{recursive:true,force:true})
})
test('DM: the killstreak ladder loops after the top reward',()=>simulate(`
 start();draw(0,.016)
 const foe=players[1]
 for(let i=0;i<14;i++){foe.shield=0;hurt(foe,999,me,'ratchet');spawn(foe,spawnPoint(foe));foe.shield=0}
 assert.equal(me.streak,14)
 assert.deepEqual(me.rewards,[3,5,7,3,5,7],'10, 12 and 14 earn the ladder again')
 assert.equal(streakStep(8),1);assert.equal(streakStep(7),7);assert.equal(streakStep(0),0)
`))

test('bots see a live firecracker and get out of the blast or behind cover; DE nades come two of a kind',()=>simulate(`
 start();${SOLO}
 const q=players[3],r=WEAPONS.firecracker.radius
 let at=null
 for(let i=0;i<400&&!at;i++){const s=level.randomPoint(rng),e={x:s.x+2,y:s.y+.3,z:s.z};if(level.ray({x:s.x,y:s.y+1.4,z:s.z},e)>=1&&Math.abs(level.groundAt(e.x,e.z,s.y+.5)-s.y)<.1)at=s}
 assert.ok(at,'an open spot')
 Object.assign(q,{x:at.x,y:at.y,z:at.z,alive:true,hp:100,armor:0,yaw:0,dead:0,shield:0})
 Object.assign(me,{x:at.x+60,z:at.z+60,alive:true})
 me.weapons.nades=['firecracker'];const n=toss(me,'firecracker');Object.assign(n,{x:at.x+2,y:at.y+.3,z:at.z,vx:0,vy:0,vz:0})
 let fled=false
 for(let t=0;t<n.fuse+.2;t+=DT){tick(DT);fled||=!!q.brain?.flee}
 assert.ok(fled,'it noticed and ran')
 assert.equal(q.alive,true,'and lived: '+q.hp)
 // DE: a purchase gives two of a kind; a different kind is refused while you hold some.
 mode='de';phase='buy';Object.assign(me,{cash:5000,alive:true});me.weapons.nades=[]
 assert.ok(buy(me,'flashcap'));assert.deepEqual(me.weapons.nades,['flashcap','flashcap'])
 assert.equal(buy(me,'talc'),false,'one kind at a time');me.weapons.nades.pop()
 assert.ok(buy(me,'flashcap'));assert.deepEqual(me.weapons.nades,['flashcap','flashcap'],'tops back up to two')
`))

test('bots earn killstreaks and use all three; every jack model stands at its owner\'s feet',()=>simulate(`
 els.tdm.onclick();start();const kinds=new Set(),placed=[],orig=world.deploy
 world.deploy=(p,at,aim)=>{const ok=orig(p,at,aim);if(ok&&p!==me){kinds.add(at);if(at===5)placed.push([p,traps.at(-1)])};return ok}
 // a bot earns its rewards the normal way: kills
 const bot=players[5],foe=players[1];foe.shield=0;hurt(foe,999,bot,'ratchet');assert.equal(bot.streak,1);assert.deepEqual(bot.rewards,[],'1 kill earns nothing yet')
 for(let i=0;i<6;i++){spawn(foe,spawnPoint(foe));foe.shield=0;hurt(foe,999,bot,'ratchet')}
 assert.deepEqual(bot.rewards,[3,5,7],'7 kills earn the whole ladder, got '+bot.rewards+' streak '+bot.streak)
 for(const p of players)if(p.bot)p.rewards=[3,5,7,3,5,7]
 for(let n=0;n<60*100&&state==='play';n++){tick(DT);if(n%600===0)draw(n/60,.016)}
 assert.deepEqual([...kinds].sort(),[3,5,7],'bots deployed a plane, a trap and a glove')
 assert.ok(placed.length>0)
 for(const [p,t] of placed){assert.equal(t.mesh.position.x,t.x);assert.equal(t.mesh.position.z,t.z);assert.equal(t.mesh.position.y,t.y);assert.ok(Math.abs(t.y-level.groundAt(t.x,t.z,t.y+.5))<.05,'on the floor')}
 assert.ok(bad.length===0,bad.join())
`))

test('Paper Plane for a bot: its team sees the enemy (me included), the other team\'s plane flies for me but pings nothing',()=>simulate(`
 els.tdm.onclick();start();${FREEZE}${RECORD}
 const mate=players[1],foe=players[5],dots=()=>hudView(0).dots.filter(d=>d.kind==='enemy').length
 // keep every enemy out of sight so only a radar can show them
 for(const p of players)if(p.team===1)Object.assign(p,{x:me.x+60,z:me.z+60})
 mate.rewards=[3];foe.rewards=[3]
 const before=dots()
 assert.ok(deploy(foe,3));assert.equal(radar,0,'their plane gives me no radar');assert.equal(banner.text,'ENEMY PAPER PLANE')
 assert.equal(planes.length,1);assert.equal(planes[0].team,1);assert.equal(dots(),before,'no enemy dots from their plane')
 draw(1,.016);const theirs=planeModels.get(1);assert.ok(theirs.group.visible,'I can see their plane');assert.ok(!plane.group.visible,'mine is not up')
 assert.ok(deploy(mate,3));assert.ok(radar>0);assert.equal(banner.text,'PAPER PLANE UP');assert.equal(dots(),5,'my team\\'s plane pings all five')
 draw(2,.016);assert.ok(plane.group.visible&&theirs.group.visible,'one plane per team')
 mate.rewards=[3];assert.ok(deploy(mate,3));assert.equal(planes.length,2,'a second plane for the same team just restarts the first')
 for(let i=0;i<60*15;i++)tick(DT)
 draw(20,.016);assert.equal(planes.length,0);assert.ok(!theirs.group.visible&&!plane.group.visible)
 // DE has no streaks
 mode='de';mate.rewards=[3];assert.ok(!deploy(mate,3))
`))

test('Jack Trap: a spent one pops its jester and then goes; one nobody trips fizzles quietly',()=>simulate(`
 els.tdm.onclick();start();${FREEZE}${RECORD}
 const bot=players[1],v=players[5],hp0=players.map(p=>p.hp)
 bot.rewards=[5];assert.ok(deploy(bot,5));const j=traps[0]
 assert.equal(j.mesh.position.x,bot.x);assert.equal(j.mesh.position.y,bot.y);assert.equal(j.mesh.position.z,bot.z)
 assert.ok(j.mesh.parent,'in the scene')
 // nobody near: 60 s later it just lets go
 for(let i=0;i<60*61;i++)tick(DT)
 assert.equal(traps.length,0);assert.equal(pops.length,0);assert.ok(!heard.includes('smash'),'no bang');assert.ok(!j.mesh.parent)
 assert.deepEqual(players.map(p=>p.hp),hp0,'no damage')
 // tripped: the foe is hit at once and the jester wobbles for a while before the model is removed
 bot.rewards=[5];deploy(bot,5);const k=traps[0];Object.assign(v,{x:k.x+1,y:k.y,z:k.z,shield:0});tick(DT)
 assert.equal(v.alive,false);assert.equal(traps.length,0);assert.equal(pops.length,1);assert.ok(!heard.includes('smash'),'the bang waits for the wobble')
 for(let i=0;i<60*.5;i++)tick(DT)
 draw(0,.5);assert.ok(k.mesh.parent,'still springing');assert.ok(!heard.includes('smash'))
 for(let i=0;i<60*.5;i++)tick(DT)
 assert.ok(heard.includes('smash'),'burst');assert.equal(pops.length,1)
 for(let i=0;i<60*.6;i++)tick(DT)
 draw(3,.5);assert.equal(pops.length,0);assert.ok(!k.mesh.parent)
 assert.ok(bad.length===0,bad.join())
`))

test('the menu opens on the starter game: Team KO against Rookies, and Rookie games have no killstreaks',()=>simulate(`
 assert.deepEqual(DEFAULTS,['tdm','rookie'])
 mode='tdm';$('skill').value='rookie';start();${FREEZE}
 const foe=players.find(p=>p.team!==me.team)
 for(let i=0;i<7;i++){spawn(foe,spawnPoint(foe));foe.shield=0;hurt(foe,999,me,'ratchet')}
 assert.equal(me.streak,7);assert.deepEqual(me.rewards,[],'no rewards at Rookie');assert.equal(hudView(0).streak,null)
`))
