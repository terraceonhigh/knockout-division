import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as Three from './vendor/three.js'
import {arena,dist} from './arena.js'
import {createSound} from './audio.js'
import {spatial} from './spatial.js'
const noop=()=>{}
const element={classList:{toggle:noop},selectedIndex:0,value:'0427',getContext:()=>new Proxy({},{get:()=>noop})}
const mock={createSound,spatial,window:{},document:{createElement:()=>({...element}),getElementById:()=>({...element})},innerWidth:1280,innerHeight:720,devicePixelRatio:1,requestAnimationFrame:noop,onresize:noop,AudioContext:class{resume(){}},arena,dist,T:{...Three,WebGLRenderer:class{render(){}setSize(){}setPixelRatio(){}}},assert}
const code=readFileSync('main.js','utf8').replace(/^import .*$/gm,'')
function simulate(checks){
 new Function(...Object.keys(mock),code+'\naudio=null;\n'+checks)(...Object.values(mock))
}
test('DM respawn, rewards and match completion',()=>simulate(`
 start();draw(0)
 for(let i=0;i<7;i++){players[1].shield=0;damage(me,players[1],120);spawn(players[1])}
 assert.deepEqual(me.rewards,[3,5,7])
 deploy(3);deploy(5);deploy(7)
 me.shield=0;damage(players[2],me,130)
 for(let n=0;n<10000&&state==='play';n++){
  tick(.05);if(n%100===0)draw(n)
  if(n===41)assert.ok(me.hp>0)
 }
 assert.equal(state,'end')
`))
test('DE purchase, automatic rounds and team swap',()=>simulate(`
 de=true;start();draw(0)
 window.onkeydown({code:'Digit1'})
 assert.equal(me.cash,100)
 for(let n=0;n<40000&&state==='play';n++){
  tick(.05);if(n%120===0)draw(n)
 }
 assert.equal(state,'end');assert.equal(attack,1);assert.equal(Math.max(...scores),7)
`))
test('DE plant and defuse',()=>simulate(`
 de=true;start();buy=0
 const pos=map.sites[0];me.x=pos.x;me.z=pos.z;keys.KeyE=true
 for(let i=0;i<81;i++)objective(.05)
 assert.equal(box,pos);assert.equal(clock,35)
 players[7].x=pos.x;players[7].z=pos.z
 for(let i=0;i<141;i++)objective(.05)
 assert.equal(scores[1],1)
`))
test('standalone embedded library loads',async()=>{
 const html=readFileSync('Knockout.html','utf8')
 const url=html.match(/from "(data:[^"]+)"/)[1]
 assert.equal((await import(url)).REVISION,'179')
})
test('mouse aim direction, weapon damage, reload and rematch',()=>simulate(`
 start()
 assert.equal(hero.g.visible,false)
 const lane=map.floor.filter(t=>t.i===1)
 players.slice(2).forEach(p=>p.hp=0)
 const target=players[1]
 me.x=target.x=lane[0].x;me.z=0;target.z=-4;me.yaw=0;target.shield=0
 shoot(me)
 assert.equal(target.hp,48)
 assert.equal(me.ammo[0],29)
 refill();assert.ok(me.reload>0)
 result('TEST');start();assert.equal(me.kills,0)
`))
test('WASD crosses cell boundaries and aiming clears the off hand',()=>simulate(`
 start();players=[me];me.x=-20;me.z=20;me.yaw=0
 window.onkeydown({code:'KeyW'})
 for(let i=0;i<120;i++)tick(1/60)
 window.onkeyup({code:'KeyW'})
 assert.ok(Math.abs(me.z-9)<.001)
 draw(0)
 const bounds=new T.Box3().setFromObject(hand)
 assert.ok(bounds.max.y<-.24)
 aim=true;draw(0);assert.equal(hand.visible,false)
`))
test('pointer lock event failure allows drag look, retry and Escape',()=>simulate(`
 view.requestPointerLock=()=>{}
 start()
 document.onpointerlockerror()
 window.onkeydown({code:'KeyW'})
 const initial=me.yaw
 view.onmousedown({button:0})
 window.onmousemove({movementX:20,movementY:0,buttons:1})
 assert.ok(me.yaw>initial);assert.ok(keys.KeyW);assert.equal(fire,false)
 document.pointerLockElement=view;document.onpointerlockchange()
 assert.equal(dragLook,false)
 document.pointerLockElement=null;document.onpointerlockchange()
 assert.equal(state,'pause')
`))
test('Ratchet requires fresh presses and plays each cycle cue once',()=>simulate(`
 start();players=[me];const heard=[];playSound=name=>heard.push(name)
 document.pointerLockElement=view
 view.onmousedown({button:0})
 for(let n=0;n<10;n++)tick(.025)
 draw(1);assert.ok(slider.position.z>.08)
 view.onmousedown({button:0});assert.equal(me.ammo[0],29)
 for(let n=0;n<36;n++)tick(.025)
 assert.deepEqual(heard,['ratchet','clack','latch'])
 assert.equal(me.ammo[0],29)
 window.onkeydown({code:'KeyF'})
 for(let n=0;n<25;n++)tick(.025)
 window.onkeydown({code:'KeyF',repeat:true})
 assert.equal(me.ammo[0],28)
`))
test('Clapper pattern expands across a lane, walls stop pellets',()=>simulate(`
 start();players=players.slice(0,2)
 const q=players[1];me.x=q.x=-20;me.z=20;me.yaw=0;me.slot=1;q.shield=0
 function score(d,offset=0){
  q.z=me.z-d;q.x=me.x+offset;q.hp=500;me.cd=0;shoot(me);return 500-q.hp
 }
 assert.equal(score(10),117)
 const medium=score(18),far=score(35)
 assert.ok(medium>far&&medium<117&&far>0)
 assert.equal(score(5,1),0)
 assert.ok(score(25,1)>0)
 me.x=-16
 assert.equal(score(8),0)
`))
test('footsteps depend on travel, mute stops new cues, countdown accelerates',()=>simulate(`
 de=true;start();buy=0
 const heard=[];playSound=name=>heard.push(name)
 me.x+=1.7;movement(me,.05);movement(me,.05)
 assert.deepEqual(heard,['step'])
 window.onkeydown({code:'KeyM'});sound('land');assert.equal(heard.length,1)
 window.onkeydown({code:'KeyM'})
 box=map.sites[0];clock=20;tick(.05);assert.ok(heard.includes('tick'))
 clock=2;beepIn=0;tick(.05);assert.ok(heard.includes('urgent'));assert.ok(beepIn<.25)
`))
