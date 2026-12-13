import * as T from './vendor/three.js'
import {arena,dist} from './arena.js'
import {createSound} from './audio.js'
import {spatial} from './spatial.js'
const $=id=>document.getElementById(id),view=$('view'),hud=$('hud'),ctx=hud.getContext('2d')
const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.035,150),world=new T.Group()
const navy=0x162037,cream=0xffedbe,gold=0xffb923,red=0xf23222,blue=0x197cff,steel=0x94abc1
const palettes=[[red,gold,cream,0x87b9db],[0x00bdae,0xff6e26,0xffefca,0x84e4ff],[0x7624bd,0xff2378,0x273369,0x191543]]
const light=new T.DirectionalLight(0xffedd6,2.6)
light.position.set(-5,9,6)
scene.add(world,cam,light,new T.HemisphereLight(0xfffaff,0x9097c2,1.65))
const materials=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,20,14),tube=new T.CylinderGeometry(.5,.5,1,20)
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
function part(parent,c,x,y,z,w,h,d,geo=cube){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.29,metalness:c===steel?.54:.08}))
 const o=new T.Mesh(geo,materials.get(c));o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o
}
function glove(parent,c,x,y,z){
 const g=group(parent,x,y,z)
 part(g,navy,0,-.27,0,.48,.23,.5,tube)
 part(g,cream,0,-.22,0,.49,.13,.51,tube)
 part(g,c,0,.07,0,.72,.67,.65,ball)
 part(g,c,-.24,-.01,.17,.32,.39,.33,ball).rotation.z=.5
 return g
}
function robot(parent,c){
 const g=group(parent),head=group(g,0,1.61,0),legs=[],fists=[]
 part(g,navy,0,.57,0,.6,.28,.44)
 part(g,c,0,.99,0,.88,.65,.54)
 part(g,c,0,1.16,0,1.03,.36,.61,ball)
 part(g,cream,0,.94,.28,.83,.15,.02)
 part(g,navy,0,.96,.32,.37,.08,.37,tube).rotation.x=1.57
 part(g,gold,0,.96,.37,.26,.055,.26,tube).rotation.x=1.57
 for(let j=0;j<3;j++)part(g,steel,0,1.33+j*.052,0,.28,.035,.28,tube)
 part(head,c,0,.08,0,.81,.52,.64)
 part(head,c,0,.33,0,.81,.19,.64,ball)
 part(head,navy,0,.08,.32,.74,.25,.065)
 part(head,steel,0,-.14,.18,.7,.17,.46)
 for(let i=-3;i<=3;i++)part(head,navy,i*.08,-.14,.42,.034,.1,.025)
 for(const k of [-1,1]){
  part(head,gold,k*.175,.09,.36,.21,.075,.03).rotation.z=k*.22
  part(head,navy,k*.42,.065,0,.33,.1,.33,tube).rotation.z=1.57
  part(head,gold,k*.48,.065,0,.2,.04,.2,tube).rotation.z=1.57
  part(g,c,k*.55,1.18,0,.39,.4,.42,ball)
  part(g,steel,k*.64,1,.17,.24,.24,.62,tube).rotation.x=1.15
  const fist=glove(g,c,k*.65,1.24,.55);fist.rotation.z=-k*.28;fist.scale.x=k;fists.push(fist)
  const leg=group(g,k*.23,.53,0);legs.push(leg)
  part(leg,steel,0,-.18,0,.22,.36,.22,tube)
  part(leg,c,0,-.4,.065,.38,.26,.5)
  part(leg,navy,0,-.51,.065,.4,.065,.52)
 }
 const shade=part(g,0x453e51,0,.025,0,1.17,.018,.82,tube)
 const flash=part(g,gold,-.65,1.24,1.3,.26,.26,.52,ball)
 flash.visible=false
 return {g,head,legs,fists,flash,shade}
}
const hero=robot(scene,red)
hero.shade.visible=false
hero.fists[0].position.set(-.55,1.17,.96);hero.fists[0].scale.multiplyScalar(1.44)
hero.fists[1].position.y=1.47
const rig=group(cam),gun=group(rig),hand=glove(rig,red,0,0,0)
hand.scale.setScalar(.34)
let slider
const cycleTime=.52,openAt=.12,closeAt=cycleTime
const guns=[['RATCHET',30,cycleTime,52,1.5,800],['CLAPPER',6,.72,13,1.85,650],['POPPER',12,.28,36,1,0]]
const burst=part(rig,gold,0,0,0,.125,.125,.24,ball)
burst.material=new T.MeshBasicMaterial({color:0xffea77})
function weapon(){
 gun.clear()
 const i=me.slot,c=[red,gold,blue][i]
 part(gun,navy,0,-.1,0,.105,.24,.12)
 part(gun,c,0,0,-.09,.17,.18,i===2?.28:.46)
 part(gun,cream,0,.01,.055,.18,.065,.032)
 part(gun,navy,0,.093,-.06,.115,.034,.26)
 part(gun,gold,0,.127,-.18,.025,.047,.025)
 for(const k of i===1?[-.062,.062]:[0]){
  part(gun,steel,k,0,-.34,.11,i===2?.22:.52,.11,tube).rotation.x=1.57
  part(gun,navy,k,0,i===2?-.43:-.57,.13,.09,.13,tube).rotation.x=1.57
 }
 slider=null
 if(i===0){
  slider=group(gun)
  part(gun,navy,-.092,0,-.1,.015,.14,.32)
  for(let j=0;j<4;j++)part(slider,gold,-.105,0,-.06*j,.024,.12,.025)
  part(slider,steel,-.126,.058,-.08,.08,.036,.18)
 }
 part(gun,red,0,-.17,.04,.19,.18,.2,ball)
}
const signs=new Map()
function sign(parent,label,x,y,z,size){
 if(!signs.has(label)){
  const el=document.createElement('canvas');el.width=el.height=128
  const c=el.getContext('2d');c.fillStyle='#111e34';c.fillRect(0,0,128,128)
  c.fillStyle='#ffca42';c.textAlign='center';c.font='900 90px Arial';c.fillText(label,64,96)
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  signs.set(label,new T.SpriteMaterial({map}))
 }
 const o=new T.Sprite(signs.get(label));parent.add(o);o.position.set(x,y,z);o.scale.setScalar(size)
}
function build(){
 world.clear()
 const [a,b,c,sky]=palettes[$('theme').selectedIndex]
 scene.background=new T.Color(sky);scene.fog=new T.Fog(sky,21,66)
 const batches=new Map()
 function block(color,x,y,z,w,h,d){
  if(!batches.has(color))batches.set(color,[])
  batches.get(color).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
 }
 block(navy,0,-.21,0,map.n*4,.3,map.n*4)
 for(const {x,z} of map.floor){
  block(c,x,-.09,z,3.97,.18,3.97)
  for(const k of [-1,1])block(b,x+k*1.81,.005,z,.09,.01,1.55)
 }
 for(const {x,z,h,color,edge} of map.walls){
  const paint=color<.5?a:b
  block(paint,x,h/2,z,4,h,4)
  block(navy,x,.21,z,4.04,.42,4.04)
  block(cream,x,h-.55,z,4.03,.22,4.03)
  block(navy,x,h,z,4.1,.14,4.1)
  for(const k of [-1,1])for(const j of [-1,1]){
   block(steel,x+k*1.92,h/2,z+j*1.92,.23,h,.23)
   block(navy,x+k*2.01,1.5,z+j*.99,.04,.13,1.45)
   block(navy,x+k*.99,1.5,z+j*2.01,1.45,.13,.04)
  }
  if(edge)block(paint,x,h+color*3,z,3.45,color*6,3.45)
 }
 if(de)map.sites.forEach(({x,z},i)=>{
  block(i?a:b,x,.02,z,3.95,.04,3.95);sign(world,'AB'[i],x,2.9,z,1.25)
 })
 for(const [color,matrices] of batches){
  const o=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color}),matrices.length)
  matrices.forEach((m,i)=>o.setMatrixAt(i,m));world.add(o)
 }
}
let state='menu',de=false,map,players,me,clock,buy,round,scores,attack,box,site,finish,notice='',noticeTime=0,radar,hit=0,hurt=0,feed=[],effects=[],keys={},fire=false,aim=false,pitch=0,audio,watch
const random=a=>a[Math.floor(Math.random()*a.length)],clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const names=['YOU','Piston','Flex','Torque','Zip','Rusty','Gasket','Crank','Rivet','Sprocket']
let playSound,muted=false,beepIn=0
function sound(name,source,range=32,volume=1){
 if(muted||!playSound)return
 const mix=spatial(watch,source,map.clear,range)
 if(!mix)return
 mix.gain*=volume
 playSound(name,mix)
}
function movement(p,dt){
 const moved=Math.hypot(p.x-p.prevX,p.z-p.prevZ)
 p.prevX=p.x;p.prevZ=p.z
 if(p.y>0){p.airborne=true;return}
 if(p.airborne){
  sound('land',p,19)
  p.airborne=false;p.stride=0
 }else if(moved>.4*dt){
  p.stride+=moved
  if(p.stride>=1.65){
   p.stride-=1.65
   const ally=de&&p.team===watch.team&&p!==watch
   sound(ally?'allyStep':'step',p,16,p===watch?.33:ally?.52:1)
  }
 }
}
function say(s,t=2){notice=s;noticeTime=t}
function spawn(p){
 const id=p.id,att=p.team===attack
 let pos
 if(de)pos={x:(id%5-2)*4,z:(att?1:-1)*24}
 else{
  const live=players.filter(q=>q.hp>0&&q!==p)
  pos=Array.from({length:24},()=>random(map.floor)).sort((a,b)=>nearest(b)-nearest(a))[0]
  function nearest(t){return Math.min(...live.map(q=>dist(t,q)))}
 }
 Object.assign(p,{x:pos.x,z:pos.z,prevX:pos.x,prevZ:pos.z,stride:0,airborne:false,cycle:0,y:0,vy:0,yaw:de?(att?0:Math.PI):Math.atan2(-pos.x,pos.z),hp:100,streak:0,cd:0,reload:0,dead:0,progress:0,goal:null,think:0,last:0,kick:0,ammo:[30,6,12],slot:de?2:id?random([0,1,2]):0,rewards:[],shield:de?0:1.3})
 p.head.position.y=1.61;p.g.rotation.z=0
 if(!id){p.punch=false;pitch=0;radar=0;p.primary=2;p.prompt="";weapon()}
}
function start(){
 if(!audio){
  try{audio=new AudioContext();playSound=createSound(audio)}
  catch(error){console.warn('Audio unavailable',error)}
 }
 audio?.resume()
 $('art').hidden=$('menu').hidden=$('pause').hidden=true;hero.g.visible=false
 state='play';cam.rotation.order='YXZ'
 map=arena($('seed').value,de)
 for(const o of world.children)if(o.isInstancedMesh){o.dispose();o.material.dispose()}
 build()
 players=names.map((name,id)=>({name,id,team:id<5?0:1,kills:0,deaths:0,cash:900,...robot(world,de&&id<5?blue:red)}))
 me=players[0];scores=[0,0];round=0;feed=[];newRound();lock()
}
function newRound(){
 round++;attack=round<=6?0:1;clock=de?90:480;buy=de?7:0;box=null;finish=0
 site=random(map.sites)
 for(const e of effects)world.remove(e.g)
 effects=[];players.forEach(spawn);watch=me
 say(de?(attack?'DEFEND A & B':'PLANT AT A OR B'):'FIRST TO 30 K.O.s')
}
function result(title){
 state='end';document.exitPointerLock?.()
 $('pause').hidden=false;$('headline').textContent=title;$('resume').textContent='Rematch'
 $('stats').textContent=(de?scores.join('  —  '):'Top score  '+Math.max(...players.map(p=>p.kills)))+'\nYour record  ·  '+me.kills+' KO  /  '+me.deaths+' deaths'
}
function win(team){
 scores[team]++
 if(scores[team]===7)return result(team?'DEFEAT':'VICTORY')
 for(const p of players)p.cash+=p.team===team?950:650
 finish=3;say(team?'ROUND LOST':'ROUND WON',3)
}
function enemy(p,q){return p!==q&&q.hp>0&&(!de||p.team!==q.team)}
function damage(p,q,n){
 if(q.hp<=0||q.shield>0)return
 q.hp-=n;q.last=4
 if(p===me){if(hit<.1)sound('hit');hit=.15}
 if(q===me){if(hurt<.19)sound('hurt',p,65);hurt=.26}
 if(q.hp>0)return
 q.dead=2;q.deaths++;p.kills++;p.streak++;p.cash+=200
 feed.unshift({s:p.name+'   ✦   '+q.name,t:4});feed.length=Math.min(4,feed.length)
 if(q===me){keys={};fire=aim=false}
 sound('ko',q,24)
 if(p===me){
  say('K.O.   +100   /   '+p.streak+' IN A ROW',1.3)
  if(!de&&[3,5,7].includes(p.streak))p.rewards.push(p.streak)
 }
 if(state==='play'&&!de&&p.kills>=30)result(p===me?'VICTORY':p.name+' WINS')
}
function reload(p){
 p.reload=guns[p.slot][4]
 sound('reload',p,15)
}
function refill(){
 if(!buy&&!me.reload&&me.ammo[me.slot]<guns[me.slot][1])reload(me)
}
function shoot(p,target,punch=false){
 if(p.cd>0||p.reload>0||p.hp<=0||buy>0||finish>0)return
 const i=p.slot,w=guns[i]
 if(!punch&&!p.ammo[i]){reload(p);return}
 p.shield=0;p.kick=.14;p.cd=punch?.47:w[2]*(p===me?1:1.75)
 if(!punch)p.ammo[i]--
 p.punch=punch
 if(!punch&&i===0)p.cycle=cycleTime
 sound(punch?'punch':['ratchet','shotgun','pistol'][i],p,punch?12:35,p===watch?.78:1)
 if(!punch&&p===me&&p.ammo[i]===Math.ceil(w[1]*.15))sound('low')
 const shotgun=!punch&&i===1
 const count=shotgun?9:1
 const phase=Math.random()*Math.PI*2
 // One shared point of aim per shot. Keep the pattern circular and rotate it each time.
 const botMiss=p!==me&&shotgun?(Math.random()-.5)*.14:0
 for(let j=0;j<count;j++){
  let victim,range=punch?2.5:48
  if(p===me||shotgun){
   const radius=shotgun?.039*Math.sqrt(j/8):punch?0:Math.random()*(aim?.002:.006)
   const angle=phase+j*2.4
   const yaw=p.yaw+botMiss+Math.cos(angle)*radius
   const up=Math.tan((p===me?pitch:-.018)+Math.sin(angle)*radius)
   for(const q of players){
    if(!enemy(p,q))continue
    const x=q.x-p.x,z=q.z-p.z,d=x*Math.sin(yaw)-z*Math.cos(yaw)
    const h=p.y+1.55+up*d-q.y
    if(d>0&&d<range&&Math.abs(x*Math.cos(yaw)+z*Math.sin(yaw))<(punch?.94:.58)&&h>-.1&&h<2.09&&map.clear(p,q)){victim=q;range=d}
   }
  }else if(Math.random()<clamp(.68-dist(p,target)*.023,.13,.62))victim=target
  if(victim){
   const falloff=shotgun?clamp(1-(range-10)/28,.18,1):1
   damage(p,victim,(punch?100:w[3])*falloff*(p===me?1:.6))
  }
 }
}
function deploy(k){
 if(de||me.hp<=0||!me.rewards.includes(k))return
 me.rewards.splice(me.rewards.indexOf(k),1)
 if(k===3){radar=14;sound('radar');say('RADAR ONLINE');return}
 const g=group(world,me.x,0,me.z)
 if(k===5){part(g,gold,0,.25,0,.65,.5,.65);glove(g,red,0,.68,0);sound('jack',g.position);say('JACK DEPLOYED')}
 else{
  for(let i=1;i<=24;i++){
   const x=me.x+Math.sin(me.yaw)*i,z=me.z-Math.cos(me.yaw)*i
   if(map.tile(x,z)?.solid!==false)break
   g.position.set(x,0,z)
  }
  part(g,red,0,.06,0,8,.04,8,tube)
  const fist=glove(g,red,0,15,0);fist.scale.setScalar(10);fist.rotation.z=Math.PI
  sound('whistle',g.position,50)
 }
 effects.push({g,k,t:k===5?60:1.5})
}
function bot(p,dt){
 p.think-=dt
 if(p.think<=0){
  p.think=.18
  p.target=players.filter(q=>enemy(p,q)&&dist(p,q)<26&&map.clear(p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 }
 const q=p.target,att=p.team===attack
 const objective=de&&(box?box:att?site:map.sites[p.id%2])
 if(q&&q.hp>0&&map.clear(p,q)){
  p.yaw=Math.atan2(q.x-p.x,p.z-q.z)
  shoot(p,q)
  if(!de||dist(p,objective)<2)return
 }
 if(!p.goal||dist(p,p.goal)<.55)p.goal=random(map.floor)
 const goal=objective||p.goal
 if(dist(p,goal)<1.15&&de)return
 const step=map.next(p,goal)
 // Stay near the centerline when rounding a corner.
 const tile=map.tile(p.x,p.z)
 const dest=tile!==step&&Math.abs((p.x-tile.x)*(step.z-tile.z)+(p.z-tile.z)*(step.x-tile.x))>4?tile:step
 p.yaw=Math.atan2(dest.x-p.x,p.z-dest.z)
 map.move(p,Math.sin(p.yaw)*dt*3.55,-Math.cos(p.yaw)*dt*3.55)
}
function objective(dt){
 for(const p of players){
  if(p.hp<=0)continue
  const near=map.sites.find(s=>dist(s,p)<2.25)
  const can=box?p.team!==attack&&dist(p,box)<2.25:p.team===attack&&near
  p.prompt=can?(box?'DEFUSE':'PLANT'):''
  if(can&&!p.progress&&(p.id||keys.KeyE))sound(box?'defuse':'plant',p,20)
  p.progress=can&&(p.id||keys.KeyE)?p.progress+dt:0
  if(p.progress>=(box?7:4)){
   if(box){sound('safe');return win(1-attack)}
   box=near;clock=35;say('JACK ARMED   /   '+(box===map.sites[0]?'A':'B'))
   const g=group(world,box.x,0,box.z)
   part(g,red,0,.45,0,1,.9,1);glove(g,gold,0,1,0)
   effects.push({g,k:0,t:100});sound('armed');beepIn=1
   players.forEach(v=>v.progress=0);break
  }
 }
 if(!players.some(p=>p.hp>0&&p.team!==attack))return win(attack)
 if(!box&&!players.some(p=>p.hp>0&&p.team===attack))return win(1-attack)
 if(clock<=0){
  if(box){effects.find(e=>!e.k).g.scale.setScalar(7);sound('smash',box,80)}
  win(box?attack:1-attack)
 }
}
function tick(dt){
 if(finish>0){finish-=dt;if(finish<=0)newRound();return}
 noticeTime-=dt;hurt-=dt;hit-=dt;radar-=dt
 feed=feed.filter(v=>(v.t-=dt)>0)
 if(buy>0){buy=Math.max(0,buy-dt);return}
 clock-=dt
 if(box&&clock>0&&(beepIn-=dt)<=0){
  sound(clock<=7?'urgent':'tick',box,65)
  beepIn=clock<=3?.22:clock<=10?.5:1
 }
 for(const p of players){
  if(p.hp<=0){
   p.dead=Math.max(0,p.dead-dt)
   if(!de&&!p.dead)spawn(p)
   continue
  }
  p.cd-=dt;p.shield-=dt;p.last-=dt;p.kick=Math.max(0,p.kick-dt)
  if(p.cycle>0){
   const prev=p.cycle
   p.cycle=Math.max(0,prev-dt)
   if(prev>cycleTime-openAt&&p.cycle<=cycleTime-openAt)sound('clack',p,14)
   if(prev>cycleTime-closeAt&&p.cycle<=cycleTime-closeAt)sound('latch',p,14)
  }
  if(p.last<=0)p.hp=Math.min(100,p.hp+dt*16)
  if(p.reload>0&&(p.reload-=dt)<=0){p.reload=0;p.ammo[p.slot]=guns[p.slot][1];sound('ready',p,14)}
  if(p.id){bot(p,dt);continue}
  const f=+!!keys.KeyW-!!keys.KeyS,r=+!!keys.KeyD-!!keys.KeyA
  const speed=(aim?3:keys.ShiftLeft?8:5.5)*dt/Math.max(1,Math.hypot(f,r))
  map.move(p,(f*Math.sin(p.yaw)+r*Math.cos(p.yaw))*speed,(r*Math.sin(p.yaw)-f*Math.cos(p.yaw))*speed)
  if(keys.Space&&!p.y)p.vy=5.6
  p.y=Math.max(0,p.y+(p.vy-=dt*18)*dt)
  if(p.slot!==0&&(fire||keys.KeyF))shoot(p)
 }
 effects=effects.filter(({g,k},i)=>{
  if(!k)return true
  const e=effects[i];e.t-=dt
  if(k===7)g.children[1].position.y=3+Math.min(12,e.t*19)
  const targets=players.filter(q=>enemy(me,q)&&dist(g.position,q)<(k===7?4.3:1.8))
  if(k===5&&targets.length||e.t<=0){
   for(const q of targets)damage(me,q,200)
   sound('smash',g.position,40);world.remove(g);return false
  }
  return true
 })
 // Keep approaching robots from stacking at corners and objectives.
 for(const p of players)for(const q of players){
  if(q.id<=p.id||q.hp<=0||p.hp<=0)continue
  const d=dist(p,q)
  if(d>=1.12)continue
  const push=(1.12-d)*.45/(d||1)
  const dx=d?(q.x-p.x)*push:.25,dz=(q.z-p.z)*push
  map.move(q,dx,dz);map.move(p,-dx,-dz)
 }
 for(const p of players)if(p.hp>0)movement(p,dt)
 if(de)objective(dt)
 else if(clock<=0)result(me.kills===Math.max(...players.map(p=>p.kills))?'VICTORY':'TIME UP')
 watch=me.hp>0||!de?me:players.find(q=>q.team===0&&q.hp>0)||me
}
function resize(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(w,h)
 hud.width=w;hud.height=h;cam.aspect=w/h;cam.updateProjectionMatrix()
}
onresize=resize;resize()
function draw(t){
 const w=hud.width,h=hud.height
 ctx.clearRect(0,0,w,h)
 if(state==='menu'){
  rig.visible=world.visible=false;hero.g.visible=true
  scene.background=null;scene.fog=null
  cam.fov=36;cam.position.set(0,1.1,4.65);cam.rotation.set(0,0,0)
  const scale=Math.min(1,cam.aspect*.79)
  hero.g.scale.setScalar(scale);hero.g.position.set(.754*cam.aspect,1.1-scale*1.03+.025*Math.sin(t*2),0)
  hero.g.rotation.y=-.43+.13*Math.sin(t*.85)
  hero.head.rotation.z=.06*Math.sin(t*1.8)
  hero.fists[0].position.y=1.28+.06*Math.cos(t*3)
 }else{
  world.visible=true
  const p=watch
  cam.fov=aim?50:75;cam.position.set(p.x,p.y+1.55,p.z)
  cam.rotation.set(p===me?pitch:0,-p.yaw,0,'YXZ')
  rig.visible=p===me&&me.hp>0
  const kick=me.kick/.14
  gun.position.set(aim?.085:.27,aim?-.19:-.255+.012*Math.sin(t*8),-.49+(me.punch?0:kick*.1))
  burst.visible=me.kick>.09&&!me.punch
  burst.position.copy(gun.position);burst.position.z-=me.slot===2?.53:.68;burst.position.y+=kick*.07
  gun.rotation.x=me.reload>0?-1:kick*.16
  if(slider){
   const elapsed=cycleTime-me.cycle
   slider.position.z=.093*clamp(Math.min(elapsed/openAt,(closeAt-elapsed)/.19),0,1)
  }
  const reach=me.punch?Math.sin(kick*Math.PI):0
  hand.visible=!aim||reach>0
  hand.position.set(-.39+.33*reach,-.395+.34*reach,-.57-.19*reach)
  for(const q of players){
   q.g.visible=q!==p&&(q.hp>0||q.dead>1)
   q.g.position.set(q.x,q.y,q.z);q.g.rotation.y=Math.PI-q.yaw
   q.legs.forEach((v,i)=>v.rotation.x=Math.sin(t*11+i*Math.PI)*.36)
   q.fists[0].position.z=.55+q.kick*2
   q.flash.visible=q.kick>.085&&q.hp>0
   q.shade.visible=q.hp>0
   q.shade.position.y=.025-q.y
   if(q.hp<=0){const a=2-q.dead;q.head.position.y=1.61+8*a-7*a*a;q.g.rotation.z=a*1.55}
  }
  overlay(w,h)
 }
 cam.updateProjectionMatrix();renderer.render(scene,cam)
}
function overlay(w,h){
 const white='#fff3d6',yellow='#ffcb42',ink='#0c182ce8',pink='#ff6552',cyan='#62dbff'
 const rect=(x,y,a,b,c=ink)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)}
 function label(s,x,y,n=16,c=white,align='center'){
  ctx.font='900 '+n+'px Arial';ctx.textAlign=align;ctx.fillStyle=c;ctx.shadowColor='#061327';ctx.shadowBlur=4;ctx.fillText(s,x,y);ctx.shadowBlur=0
 }
 const X=w/2,Y=h/2
 if(hurt>0){ctx.strokeStyle='#ff342c99';ctx.lineWidth=36;ctx.strokeRect(0,0,w,h)}
 rect(X-157,14,314,65)
 const time=Math.ceil(Math.max(0,clock))
 label(Math.floor(time/60)+':'+String(time%60).padStart(2,'0'),X,44,25)
 label(de?scores[0]:me.kills,X-103,48,31,cyan)
 label(de?scores[1]:Math.max(...players.slice(1).map(q=>q.kills)),X+103,48,31,pink)
 label(de?'R'+round+'   /   '+(box?'JACK ARMED':attack?'DEFEND':'ATTACK'):'DEATHMATCH   /   30 KO',X,68,13,yellow)
 const size=Math.min(166,w*.19),u=size/map.n,mid=16+size/2
 rect(12,12,size+8,size+8)
 for(const v of map.walls)rect(mid+v.x*u/4-u/2,mid+v.z*u/4-u/2,u,u,'#536479')
 if(de)map.sites.forEach((v,i)=>label('AB'[i],mid+v.x*u/4,mid+v.z*u/4+5,15,box===v?pink:yellow))
 for(const q of players){
  if(q.hp<=0||q!==watch&&!(de&&q.team===0)&&radar<=0)continue
  const x=mid+q.x*u/4,z=mid+q.z*u/4
  if(q===watch){ctx.save();ctx.translate(x,z);ctx.rotate(q.yaw);label('▲',0,4,15,yellow);ctx.restore()}
  else rect(x-3,z-3,6,6,de?cyan:pink)
 }
 feed.forEach((v,i)=>label(v.s,w-22,35+25*i,15,white,'right'))
 if(me.hp>0){
  for(const k of [-1,1]){rect(X+9*k-3,Y-1,6,2,white);rect(X-1,Y+9*k-3,2,6,white)}
  rect(X-1,Y-1,2,2,yellow)
  if(hit>0)label('×',X,Y+11,38,pink)
 }else label(de?'SPECTATING  /  '+watch.name:'K.O.   /   '+Math.ceil(me.dead),X,Y+65,23)
 if(noticeTime>0)label(notice,X,117,21,yellow)
 if(me.prompt&&me.hp>0&&!finish){
  label('HOLD E TO '+me.prompt,X,Y+97,19,yellow)
  rect(X-100,Y+108,200,9);rect(X-100,Y+108,200*me.progress/(box?7:4),9,yellow)
 }
 rect(20,h-88,205,68);label('INTEGRITY   '+Math.max(0,Math.ceil(me.hp)),35,h-54,20,white,'left')
 rect(35,h-42,175*Math.max(me.hp,0)/100,9,me.hp<35?pink:cyan)
 rect(w-232,h-88,212,68)
 label(me.reload>0?'RELOADING':guns[me.slot][0]+'   '+me.ammo[me.slot]+' / '+guns[me.slot][1],w-126,h-54,19)
 if(me.cycle>0&&!me.reload)rect(w-220,h-83,188*(1-me.cycle/cycleTime),3,yellow)
 label('1  REPEATER    2  SG    3  PISTOL',w-126,h-33,11,yellow)
 if(!de){
  label(me.streak+' KO STREAK',w-25,h-209,15,yellow,'right')
  ;[3,5,7].forEach((k,i)=>label('['+'ZXC'[i]+']   '+k+'   '+['RADAR','JACK','MEGA GLOVE'][i],w-25,h-180+i*28,15,me.rewards.includes(k)?yellow:white,'right'))
 }
 if(buy>0){
  rect(X-250,Y-75,500,150)
  label('SHOP   /   '+me.cash+' BOLTS   /   '+Math.ceil(buy)+'s',X,Y-35,21,yellow)
  label('1   Ratchet  800       2   Clapper  650       3   Pistol  FREE',X,Y)
  label('Hold E at a site to '+(attack?'defuse the jack':'plant the jack'),X,Y+43,16,cyan)
 }
 if(keys.Tab){
  rect(X-205,Y-206,410,412)
  label('DIVISION     /     KO    ·    DEATHS',X,Y-166,18,yellow)
  ;[...players].sort((a,b)=>b.kills-a.kills).forEach((p,i)=>{
   label(p.name,X-160,Y-126+i*33,18,p===me?yellow:de&&p.team===0?cyan:white,'left')
   label(p.kills+'     /     '+p.deaths,X+96,Y-126+i*33,18)
  })
 }
}
let captured=false,dragLook=false
function fallbackLook(){
 if(state!=='play'||document.pointerLockElement===view)return
 dragLook=true
 say('DRAG TO LOOK   /   F TO FIRE   /   CLICK TO RETRY MOUSE LOCK',4)
}
function requestLook(){
 if(!view.requestPointerLock)return fallbackLook()
 try{
  // Firefox may report failure by event instead of returning a promise.
  view.requestPointerLock()?.catch(fallbackLook)
 }catch{fallbackLook()}
}
function lock(){
 keys={};fire=aim=dragLook=captured=false
 requestLook()
}
function pause(){
 if(state!=='play')return
 state='pause';document.exitPointerLock?.()
 $('pause').hidden=false;$('headline').textContent='PAUSED';$('resume').textContent='Resume'
 $('stats').textContent='WASD Move   /   Shift Sprint   /   Space Jump\nLeft Fire   /   Right Zoom   /   R Reload   /   V Punch\n1–3 Weapons   /   Tab Scores   /   M Sound\n'+(de?'E Plant or defuse   /   1–3 Buy in shop':'Z Radar   /   X Jack   /   C Mega Glove')
}
$('play').onclick=start
$('home').onclick=()=>{state='menu';$('menu').hidden=false;$('pause').hidden=true;$('art').hidden=false}
$('resume').onclick=()=>{
 if(state==='end')return start()
 state='play';$('pause').hidden=true;lock()
}
$('roll').onclick=()=>$('seed').value=Math.floor(Math.random()*100000)
for(const id of ['dm','de'])$(id).onclick=()=>{
 de=id==='de'
 $('dm').classList.toggle('active',!de);$('de').classList.toggle('active',de)
}
document.onpointerlockerror=fallbackLook
document.onpointerlockchange=()=>{
 const wasCaptured=captured
 captured=document.pointerLockElement===view
 if(captured)dragLook=false
 else if(wasCaptured)pause()
}
window.onblur=pause
window.oncontextmenu=e=>e.preventDefault()
view.onmousedown=e=>{
 if(state!=='play')return
 if(!document.pointerLockElement){
  if(e.button===0)requestLook()
  if(dragLook&&e.button===0)return
 }
 if(e.button===0){
  fire=true
  if(me.slot===0)shoot(me)
 }
 if(e.button===2)aim=true
}
window.onmouseup=e=>{if(!e.button)fire=false;else aim=false}
window.onmousemove=e=>{
 if(state!=='play'||(!document.pointerLockElement&&!(dragLook&&(e.buttons&1))))return
 const sens=aim?.0013:.0024
 me.yaw+=(e.movementX||0)*sens;pitch=clamp(pitch-(e.movementY||0)*sens,-1.25,1.25)
}
window.onkeydown=e=>{
 if(state!=='play')return
 const k=e.code
 if(['Tab','Space','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
 keys[k]=true
 if(k==='Escape')pause()
 if(k==='KeyM'&&!e.repeat){muted=!muted;say(muted?'SOUND OFF':'SOUND ON',1);return}
 if(e.repeat||me.hp<=0)return
 if(k==='KeyF'&&me.slot===0)shoot(me)
 if(k==='KeyV')shoot(me,null,true)
 if(k==='KeyR')refill()
 if(['KeyZ','KeyX','KeyC'].includes(k))deploy({KeyZ:3,KeyX:5,KeyC:7}[k])
 if(/^Digit[123]$/.test(k)){
  const i=Number(k[5])-1
  if(de){
   if(buy>0){
    const diff=guns[i][5]-guns[me.slot][5]
    if(me.cash<diff)return say('NEED MORE BOLTS')
    me.cash-=diff;me.primary=i
   }else if(i!==2&&i!==me.primary)return
  }
  me.slot=i;me.reload=me.cycle=0;weapon();sound('swap')
 }
}
window.onkeyup=e=>keys[e.code]=false
let last=performance.now()
function loop(now){
 const dt=Math.min(.08,(now-last)/1000);last=now
 if(state==='play'){
  me.yaw+=((+!!keys.ArrowRight)-(+!!keys.ArrowLeft))*dt*2.5
  pitch=clamp(pitch+((+!!keys.ArrowUp)-(+!!keys.ArrowDown))*dt*1.6,-1.25,1.25)
  tick(dt)
 }
 draw(now/1000);requestAnimationFrame(loop)
}
loop(last)
