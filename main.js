import * as T from './vendor/three.js'
import {compile} from './level.js'
import {generate} from './mapgen.js'
import {maps} from './maps.js'
import {step,separate,eyeHeight} from './physics.js'
import {WEAPONS,gunNades,weaponId,spreadOf,tickWeapon,fire,punch,absorb,throwNade,stepNade,blastDamage,flashAmount,hitboxes} from './weapons.js'
import {createAI} from './bots.js'
import {buildLevel,setupScene,toon,geo,baker,TEAM_COLORS} from './mesh.js'
import {makeRobot,animateRobot,makeViewModel,makeGun,koPop} from './robots.js'
import {createFx} from './fx.js'
import {drawHud,drawMapScreen,drawFeedScreen,relAngle} from './hud.js'
import {createSound} from './audio.js'
import {spatial} from './spatial.js'
import {createToys} from './toys.js'
import {createBand} from './band.js'
import {createMode,MODES,isObjective,carrySlow,objSpawns,spawnFlip} from './modes.js'
import {createObjectiveProps,makePlane,planePose,makeJack,JACK_POP,JACK_BURST} from './modeprops.js'
import {createTouch} from './touch.js'
import {fireStyle,tankDrive,pickTarget,snapPitch,nudge,hudTap,ASSIST_CONE,AUTO,AUTO_GUNS,aimVec,firingSolution,shotGapMs,createAutoFire} from './touch-map.js'
import nipplejs from './vendor/nipplejs-1.0.4.mjs'
// Integrator: menu, match state machine (DM/TDM/DE and the objective modes in modes.js: Fort Flags, Band Hill,
// Steal the Teddy), bomb, economy, killstreaks, input, camera, audio and HUD wiring.
// The simulation runs at a fixed 60 Hz; physics, weapons and bots are shared by the player and every robot.
const $=id=>document.getElementById(id),view=$('view'),hudCanvas=$('hud'),ctx=hudCanvas.getContext('2d')
const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(78,1,.04,240)
scene.add(cam)
const fx=createFx(T,scene,cam)

const NAMES=['YOU','Piston','Flex','Torque','Zip','Rusty','Gasket','Crank','Rivet','Sprocket']
const DM_COLORS=[0xf23222,0x2fa860,0xffb923,0x9a52d0,0x00bdae,0xff6e26,0xff8fa8,0x197cff,0x8a5a2b,0x5ad1ff]
const GOAL={dm:30,tdm:50,de:7},TIME={dm:480,tdm:600,de:105}
for(const k in MODES){GOAL[k]=MODES[k].goal;TIME[k]=MODES[k].time}
const BUY_TIME=10,LIVE_BUY=30,FUSE=40,PLANT=3.2,DEFUSE=7,KIT_DEFUSE=3.5,POST=4,RESPAWN=3,OBJ_RESPAWN=15,BLAST=9,OPENING=3,DT=1/60,BASE_FOV=82,AMB=.3
const SHOP=['buzzer','ratchet','clapper','longspring','firecracker','talc','flashcap','armor','kit']
const CASH={win:2400,loss:800,plant:300,kill:.5,cap:9000}
const GEAR={armor:{name:'Armor',price:650},kit:{name:'Defuse Kit',price:400}}
const KIND={buzzer:'smg',ratchet:'rifle',clapper:'shotgun',longspring:'sniper',firecracker:'nade',talc:'nade',flashcap:'nade',armor:'gear',kit:'gear'}
const LOADOUTS=['buzzer','ratchet','clapper','longspring']
const STREAKS=[{at:3,name:'PAPER PLANE',key:'Z'},{at:5,name:'JACK TRAP',key:'X'},{at:7,name:'MEGA GLOVE',key:'V'}]
// Streaks loop once you top out: K.O. 8 counts as 1 again, so 10 earns the first reward again, 12 the second, 14 the third.
const streakStep=n=>n>0?(n-1)%STREAKS.at(-1).at+1:0
const EXTRA={jack:'Jack Trap',mega:'Mega Glove',bomb:'Bomb'}
// Nades have no slot: G throws the one you carry (one at a time).
const SLOTS=['primary','pistol']
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),dist3=(a,b)=>Math.hypot(a.x-b.x,(a.y??0)-(b.y??0),a.z-b.z)
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}

// The menu opens on the starter game: Team KO against Rookies.
let flip=null,state='menu',mode='tdm',mapId='toybox',seed='0427',skill='rookie',rng=Math.random
let level,levelGroup,players=[],me,world,ai,watch,vm,bombMesh
let phase='live',clock=0,round=0,scores=[0,0],attack=0,post=0,matchOver=false,bomb={}
let nades=[],traps=[],pops=[],planes=[],planeModels=new Map(),feed=[],chat=[],arcs=[],banner=null,hitMark=null,hurtFlash=0,radar=0,buyOpen=false,buyAt={x:0,z:0},aimT=0
let keys={},mouse={fire:false,aim:false,punch:false},audio,playSound,muted=false,ambience=null,ambGain=0
let toys=null,band=null // living scenery toys and their marching band's music (toys.js, band.js)
let obj=null,objProps=null,plane=null,planeAt=null,hillSaid=-9 // objective rules (modes.js) and props; the Paper Plane

// ---------- sound ----------
const hearClear=(a,b)=>level.ray({x:a.x,y:(a.y??0)+1.5,z:a.z},{x:b.x,y:(b.y??0)+1,z:b.z})>=1
function sound(name,at=null,{range=32,gain=1}={}){
 if(muted||!playSound)return
 if(!at||at===watch||!watch)return playSound(name,{gain})
 const mix=spatial({x:watch.x,y:watch.y,z:watch.z,yaw:watch.yaw},at,hearClear,range)
 if(mix)playSound(name,{pan:mix.pan,cutoff:mix.cutoff,gain:mix.gain*gain})
}
const hear=(at,kind,p)=>world.heard.push({x:at.x,y:at.y,z:at.z,kind,team:p?.team,id:p?.id,t:world.now})
// Yard: grass below, planks above. Toy box: soft felt on the ground floor, wood on raised floors, plastic on toys.
function surface(e){
 if(level.theme==='yard')return e.y>.5?'stepWood':'stepGrass'
 return !level.areas.some(a=>Math.abs(a.y-e.y)<.05)?'stepPlastic':e.y>.5?'stepWood':'stepGrass'
}
const say=(text,sub='',color,dur=1.8)=>banner={text,sub,color,age:0,dur}

// ---------- entities ----------
function robot(id){
 const team=mode==='dm'?100+id:id<5?0:1
 return {id,name:NAMES[id],team,bot:id>0,color:mode==='dm'?DM_COLORS[id]:TEAM_COLORS[team],x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,
  onGround:true,crouch:0,height:1.8,hp:100,armor:0,alive:false,dead:0,kills:0,deaths:0,streak:0,best:0,cash:800,kit:false,
  slot:'pistol',weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},cd:0,reload:0,cycle:0,
  recoil:{pitch:0,yaw:0},kick:0,firedT:9,hurtT:9,lastHurtBy:null,hasBomb:false,progress:0,blind:0,shield:0,rewards:[],
  loadout:'ratchet',lastSlot:'pistol',input:{move:{x:0,z:0}}}
}
function give(p,id){const w=WEAPONS[id];p.weapons.primary=id;p.ammo[id]={mag:w.mag,reserve:w.reserve}}
function strip(p){Object.assign(p,{weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},armor:0,kit:false})}
function refill(p){for(const id in p.ammo)p.ammo[id]={mag:WEAPONS[id].mag,reserve:WEAPONS[id].reserve}}
function arm(p){
 strip(p);give(p,p.bot?LOADOUTS[Math.floor(rng()*3)]:p.loadout);p.weapons.nades=gunNades(p.weapons.primary)
}
function spawn(p,pt){
 Object.assign(p,{x:pt.x,y:pt.y,z:pt.z,vx:0,vy:0,vz:0,hp:100,alive:true,dead:0,onGround:true,crouch:0,height:1.8,
  cd:0,reload:0,cycle:0,kick:0,punchT:0,punchCd:0,progress:0,blind:0,hurtT:9,landKick:0,shield:mode==='de'?0:2,recoil:{pitch:0,yaw:0},prev:null})
 // DE clusters come with a yaw along their axis (teammates stand behind index 0): keep it within 45 degrees.
 p.yaw=mode==='de'&&pt.yaw!=null?facing(p,pt.yaw,2):facing(p);p.pitch=0
 p.input={move:{x:0,z:0},yaw:p.yaw,pitch:0}
 p.slot=p.weapons.primary?'primary':'pistol'
}
// Face along the route to mid (or a given yaw), turned up to n*22.5 degrees toward the longest clear view so nobody stares at a wall.
function facing(p,want,n=4){
 if(want==null){
  const m=level.areas.find(a=>a.tag==='mid'),b=level.bounds
  const goal=m?{x:(m.x0+m.x1)/2,y:m.y,z:(m.z0+m.z1)/2}:{x:(b.x0+b.x1)/2,y:p.y,z:(b.z0+b.z1)/2}
  const w=level.route(p,goal)||goal;want=Math.atan2(w.x-p.x,p.z-w.z)
 }
 const eye={x:p.x,y:p.y+1.55,z:p.z}
 let best=want,top=-Infinity
 for(let i=-n;i<=n;i++){
  const a=want+i*Math.PI/8,s=20*level.ray(eye,{x:eye.x+Math.sin(a)*20,y:eye.y,z:eye.z-Math.cos(a)*20})+5*Math.cos(i*Math.PI/8)
  if(s>top){top=s;best=a}
 }
 return best
}
// DM/TDM: never next to a living robot, never in view of a foe within 45 m, then as far as possible by path.
function spawnPoint(p){
 if(mode==='de'){
  const list=level.spawnPoints(p.team===attack?'attack':'defend'),i=players.filter(q=>q.team===p.team).indexOf(p)
  return list[i%list.length]
 }
 // DM: the area centres alone leave only ~9 points out of each other's sight, so add random floor points.
 const list=mode==='dm'?[...level.spawnPoints('dm'),...Array.from({length:24},()=>level.randomPoint(rng))]:obj?objSpawns(level,p.team,mapId,mode,obj):level.spawnPoints(flip?flip.side(p.team):p.team),live=players.filter(q=>q.alive&&q!==p),foes=live.filter(q=>q.team!==p.team)
 // Cheap pass (overlap, sight, straight-line distance) ranks everything; path length only refines the best six.
 const score=s=>{
  if(live.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<2&&Math.abs(q.y-s.y)<1.5))return -2e3+rng()
  const near=Math.min(60,...foes.map(q=>dist3(q,s))),at={...s,crouch:0}
  return (foes.some(q=>dist3(q,s)<45&&level.clear(q,at))?-1e3:0)+near+rng()*6
 }
 const byPath=([v,s])=>v<0?v:Math.min(60,...foes.filter(q=>dist3(q,s)<60).sort((a,b)=>dist3(a,s)-dist3(b,s)).slice(0,3).map(q=>level.pathLength(q,s)))+rng()*6
 const best=list.map(s=>[score(s),s]).sort((a,b)=>b[0]-a[0]).slice(0,6)
 return best.map(e=>[byPath(e),e[1]]).sort((a,b)=>b[0]-a[0])[0][1]
}
function equip(p,slot){
 if(!SLOTS.includes(slot)||slot===p.slot||slot==='primary'&&!p.weapons.primary)return false
 p.lastSlot=p.slot;p.slot=slot;p.reload=0;p.cycle=0;p.cd=Math.max(p.cd,.3)
 if(p===watch)sound('swap')
 return true
}

// ---------- match setup ----------
// Meshes share cached geometries and materials (mesh.js), so removing an object never disposes anything.
// On a rematch, sweep() frees only what the old objects used and nothing on screen (or the menu hero) still uses.
const drop=o=>o?.parent?.remove(o)
function owned(objs){
 const s=new Set()
 for(const o of objs)o?.traverse(m=>{if(m.geometry)s.add(m.geometry);for(const x of [m.material].flat())if(x)s.add(x)})
 return s
}
function sweep(old){
 const keep=owned([scene,menuScene])
 for(const r of owned(old))if(!keep.has(r))r.dispose()
}
// Made on the first menu click or key so createSound's idle pre-bake finishes before the match starts.
function initAudio(){
 if(audio)return
 try{audio=new AudioContext();playSound=createSound(audio)}
 catch(error){audio=false;console.warn('Audio unavailable',error)}
}
function start(){
 initAudio()
 audio?.resume?.()
 mapId=$('map').value||mapId;skill=$('skill').value||skill;seed=String($('seed').value||seed)
 $('art').hidden=$('menu').hidden=$('pause').hidden=$('endbar').hidden=true
 const graph=mapId==='random'?generate(seed):maps.find(m=>m.id===mapId).graph
 level=compile(graph)
 const old=[levelGroup,vm?.group,toys?.group,objProps?.group,...[...planeModels.values()].map(m=>m.group),...players.map(p=>p.model.g),...[...nades,...traps,...pops].map(o=>o.mesh)]
 old.forEach(drop);fx.clear()
 setupScene(T,scene,level.theme)
 scene.add(levelGroup=buildLevel(T,level,level.theme))
 obj=createMode(mode,level,{mapId})
 scene.add((objProps=createObjectiveProps(T,obj,TEAM_COLORS)).group)
 // Band Hill: the band marches the hill's loop through mid, moved by the match clock. A generated map's band parades
 // its baked tour in every mode.
 toys=createToys(T,level,mapId,{sound:(n,at)=>sound(n,at,{range:14,gain:n==='boink'?.6:.3}),...(mode==='hill'?{band:obj.route,drive:()=>obj.hill.s}:level.graph.tour&&{band:level.graph.tour})})
 if(toys)scene.add(toys.group)
 band?.stop();band=toys?.bandAt?createBand(playSound):null
 players=NAMES.map((_,i)=>robot(i))
 for(const p of players)scene.add((p.model=makeRobot(T,p.color)).g)
 me=watch=players[0]
 cam.add((vm=makeViewModel(T,me.color)).group)
 // The Paper Plane circles the map centre above everything solid.
 planeModels=new Map();planes=[];pops=[];plane=planeModel(me)
 const b=level.bounds,top=Math.max(level.wall||3.6,...level.boxes.map(o=>o.y1))
 planeAt={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,y:top+5,r:Math.max(8,Math.min(18,Math.min(b.x1-b.x0,b.z1-b.z0)*.25)),a0:0}
 sweep(old)
 if(!bombMesh)bombMesh=toy([[0xf23222,'box',0,.22,0,.55,.42,.4],[0xffedbe,'tube',0,.24,.2,.3,.03,.3,[Math.PI/2,0,0]],[0x162037,'box',0,.28,.217,.022,.09,.01,null,{line:0}],[0x162037,'box',.03,.24,.217,.07,.022,.01,null,{line:0}],
  [0xffb923,'tube',0,.5,0,.12,.18,.12],[0x162037,'ring',0,.66,0,.35,.35,.35]])
 bombMesh.visible=false
 ai=createAI({level,mode,skill,rng})
 bomb={carrier:null,x:0,y:0,z:0,dropped:false,planted:false,site:null,fuse:0,defuser:null,state:'carried',beep:0,planter:null}
 flip=mode==='tdm'?spawnFlip(level):null
 world={get nades(){return nades},level,mode,players,me,now:0,attack:0,bomb,round:0,roundTime:0,buyTime:0,heard:[],smokes:[],buy,throwNade:toss,say:teamSay,obj,deploy,
  get traps(){return traps},get planes(){return planes}}
 scores=[0,0];round=0;feed=[];chat=[];arcs=[];nades=[];traps=[];banner=hitMark=null;radar=hurtFlash=aimT=0;matchOver=false;hillSaid=-9
 state='play';cam.fov=BASE_FOV
 if(mode==='de')newRound()
 else{
  phase='live';clock=TIME[mode]
  // One greedy pass: each robot avoids the ones already placed. The opening shield holds even while firing.
  for(const p of players){arm(p);spawn(p,spawnPoint(p));p.shield=OPENING}
  say(obj?obj.name:mode==='dm'?'FREE-FOR-ALL':'TEAM KNOCKOUT',obj?obj.sub:`FIRST TO ${GOAL[mode]} K.O.s`,null,obj?2.6:1.8)
  sound('bell')
 }
 ambience?.stop();ambience=null
 Promise.resolve(playSound?.ready).then(()=>{if(state!=='menu'&&!ambience&&playSound?.loop){ambience=playSound.loop(level.theme,muted?0:AMB);ambGain=muted?0:AMB}})
 lock()
}
// Small one-off models (bomb, jack trap, mega glove), baked like the level props: toon fill plus ink outline.
function toy(parts){
 const B=baker(T,{line:.03})
 for(const [c,shape,x,y,z,sx,sy,sz,r,o] of parts)B.add(c,x,y,z,sx,sy,sz,shape,r,o)
 const g=B.mesh();scene.add(g);return g
}

// ---------- DE rounds ----------
function newRound(){
 round++
 const swap=round===GOAL.de
 attack=round<GOAL.de?0:1;world.attack=attack;world.round=round
 for(const p of players){
  if(swap){strip(p);p.cash=800;p.alive=false}
  if(!p.alive)strip(p);else refill(p)
  if(p.team===attack)p.kit=false
  p.hasBomb=false;spawn(p,spawnPoint(p))
 }
 const atk=players.filter(p=>p.team===attack),carrier=atk[Math.floor(rng()*atk.length)]
 carrier.hasBomb=true
 Object.assign(bomb,{carrier:carrier.id,x:carrier.x,y:carrier.y,z:carrier.z,dropped:false,planted:false,site:null,fuse:0,defuser:null,state:'carried',beep:0,planter:null})
 for(const o of [...nades,...traps,...pops])drop(o.mesh)
 nades=[];traps=[];pops=[];world.smokes=[];world.heard=[];fx.clear();toys?.reset();band?.next()
 buyAt={x:me.x,z:me.z};phase='buy';post=0;world.buyTime=BUY_TIME;world.roundTime=TIME.de;buyOpen=me.alive
 say(swap?'SWITCHING SIDES':'ROUND '+round,me.team===attack?(carrier===me?'YOU HAVE THE BOMB · PLANT AT A OR B':'ATTACK · PLANT AT A OR B'):'DEFEND A AND B',null,2.4)
 sound('bell')
}
function endRound(win,why){
 if(phase==='post')return
 phase='post';post=POST;scores[win]++;world.lastWin=win
 const planted=bomb.planted
 // Brutal economy: thin win pay, a small loss bonus that survivors of a lost round forfeit (no free saves).
 for(const p of players)p.cash=Math.min(CASH.cap,p.cash+(p.team===win?CASH.win:p.alive?0:CASH.loss)+(p.team===attack&&planted?CASH.plant:0))
 matchOver=scores[win]>=GOAL.de
 say(me.team===win?'ROUND WON':'ROUND LOST',why,me.team===win?0xffd23f:0xf23222,3)
 sound(me.team===win?'roundWin':'roundLose')
 if(me.team===win)sound('cheer')
}
function finish(title){
 state='end';document.exitPointerLock?.()
 mouse.fire=mouse.aim=mouse.punch=false;keys={}
 const won=/VICTORY/.test(title)
 ambience?.set(0,1.5);band?.stop()
 if(title!=='DRAW')sound(won?'cheer':'roundLose')
 sound('bell')
 // The result is the Tab scoreboard, titled with the outcome; Rematch / Main menu sit along its bottom edge.
 const sb=scoreRows()
 endView={me:{alive:true,hp:100},mode,end:true,scoreboard:{title,sub:(mode==='dm'?'':'BLUE '+scores[0]+' – '+scores[1]+' RED  ·  ')+'BEST STREAK '+me.best,rows:sb,foot:64}}
 $('endbar').hidden=false
}
function checkGoals(){
 if(state!=='play')return
 if(mode==='dm'){
  const top=[...players].sort((a,b)=>b.kills-a.kills)[0],best=Math.max(...players.filter(p=>p!==me).map(p=>p.kills))
  if(top.kills>=GOAL.dm||clock<=0)finish(me.kills>best?'VICTORY':me.kills===best?'DRAW':top.name.toUpperCase()+' WINS')
 }else if(mode==='tdm'||obj){
  if(Math.max(...scores)>=GOAL[mode]||clock<=0)finish(scores[me.team]>scores[1-me.team]?'VICTORY':scores[0]===scores[1]?'DRAW':'DEFEAT')
 }
}

// ---------- bomb ----------
// The bomb only drops when its carrier is K.O.'d; attackers pick it up by walking over it.
function dropBomb(p){
 if(!p.hasBomb)return
 p.hasBomb=false
 const x=p.x,z=p.z
 // Always lands on the floor below, even when the carrier is K.O.'d mid-air.
 const g=level.groundAt(x,z,p.y+.1,.05)
 Object.assign(bomb,{carrier:null,x,y:g>-Infinity?g:level.areaAt(x,p.y,z)?.y??p.y,z,dropped:true,state:'dropped'})
 sound('bombDrop',bomb,{range:16})
}
const siteAt=p=>level.sites.find(s=>Math.hypot(p.x-s.x,p.z-s.z)<s.r&&Math.abs(p.y-s.y)<1.5)
function bombTick(dt){
 const B=bomb
 if(B.carrier!=null){const c=players[B.carrier];Object.assign(B,{x:c.x,y:c.y,z:c.z})}
 // A dropped bomb rides belts and lifts; carried off an edge it lands on the floor below.
 if(B.dropped&&!B.planted&&level.carry?.(B,dt)){const g=level.groundAt(B.x,B.z,B.y,.05);if(g>-Infinity)B.y=g}
 for(const p of players){
  if(!p.alive)continue
  if(p.team===attack&&B.dropped&&!B.planted&&Math.hypot(p.x-B.x,p.z-B.z)<1.3&&Math.abs(p.y-B.y)<1.2){
   p.hasBomb=true;Object.assign(B,{dropped:false,carrier:p.id,state:'carried'})
   sound('bombPickup',p,{range:12});if(p===me)say('BOMB PICKED UP','',0xffb000,1.2)
  }
  if(p.team===attack&&p.hasBomb&&!B.planted){
   const site=siteAt(p)
   if(site&&p.input.use&&p.onGround){
    if(!p.progress){hear(p,'plant',p);sound('plant',p,{range:30})}
    p.progress+=dt
    if(p.progress>=PLANT){
     Object.assign(B,{planted:true,site:site.name,fuse:FUSE,x:p.x,y:p.y,z:p.z,carrier:null,state:'planted',beep:0,planter:p.id})
     p.hasBomb=false;p.progress=0
     sound('armed');say('BOMB PLANTED','SITE '+site.name,0xf23222,2.4)
    }
   }else p.progress=0
  }
  if(p.team!==attack&&B.state==='planted'){
   if(p.input.use&&dist3(p,B)<1.6&&(B.defuser==null||B.defuser===p.id)){
    if(!p.progress){hear(p,'defuse',p);sound('defuseStart',p,{range:16})}
    p.progress+=dt;B.defuser=p.id
    if(p.progress>=(p.kit?KIT_DEFUSE:DEFUSE)){
     B.state='defused';p.progress=0;sound('defuse',B);sound('safe')
     return endRound(1-attack,'BOMB DEFUSED')
    }
   }else{p.progress=0;if(B.defuser===p.id)B.defuser=null}
  }
 }
 if(B.state==='planted'){
  B.fuse-=dt
  if((B.beep-=dt)<=0){
   sound(B.fuse<=5?'urgent':'bombBeep',B,{range:70})
   B.beep=.12+.88*Math.pow(Math.max(0,B.fuse)/FUSE,1.3)
  }
  if(B.fuse<=0)explode()
 }
}
function explode(){
 const B=bomb;B.state='exploded'
 sound('bomb',B,{range:160});sound('smash',B,{range:140,gain:.8})
 // A map-wide rumble, strongest near the blast.
 fx.boom({x:B.x,y:B.y+.5,z:B.z},clamp(1.5-dist3(watch,B)/40,.2,1),3);fx.burst({x:B.x,y:B.y+5,z:B.z},'KA-BOOM!',0xff5037,5)
 const by=players[B.planter]??null
 for(const q of players){
  const d=dist3(q,B)
  if(q.alive&&d<BLAST*1.8)hurt(q,d<BLAST?999:100*(1-(d-BLAST)/(BLAST*.8)),by&&by.team!==q.team?by:null,'bomb')
 }
 endRound(attack,'BOMB EXPLODED')
}

// ---------- objective modes (rules in modes.js): announcer lines and sounds ----------
const TEAM=['BLUE','RED']
function objEvent(e){
 const ours=e.team===me.team,tc=t=>TEAM_COLORS[t]
 if(e.type==='capture'){
  say(ours?'FORT '+e.fort.name+' TAKEN':'FORT '+e.fort.name+' LOST',ours?'':TEAM[e.team]+' HOLDS IT',tc(e.team),1.6)
  sound(ours?'safe':'armed',null,{gain:.7});sound('bell',e.fort,{range:40,gain:.5})
 }else if(e.type==='neutral'){
  if(e.was===me.team||ours)say('FORT '+e.fort.name+(ours?' NEUTRALISED':' UNDER ATTACK'),'',0xffd23f,1.2)
  sound('boing',e.fort,{range:30,gain:.6})
 }else if(e.type==='hill'){
  // Owner changes come thick and fast in a scrum: one line every few seconds at most.
  if(world.now-hillSaid<3)return
  hillSaid=world.now
  if(e.contested)say('CONTESTED!','',0xffd23f,1)
  else if(e.team!=null)say(ours?'WE HAVE THE BAND':'THEY HAVE THE BAND',ours?'STAY IN THE RING':'GET IN THERE',tc(e.team),1.3)
  if(e.team!=null&&!e.contested)sound(ours?'safe':'armed',null,{gain:.5})
 }else if(e.type==='take'){
  const mine=e.teddy.team===me.team
  say(e.p===me?'YOU HAVE THEIR TEDDY':mine?'OUR TEDDY IS TAKEN':'WE HAVE THEIR TEDDY',e.p===me?'BRING IT HOME':mine?'K.O. '+e.p.name.toUpperCase()+' TO GET IT BACK':'',tc(e.p.team),1.8)
  sound('bombPickup',e.p,{range:20});if(e.p!==me)sound(mine?'armed':'safe',null,{gain:.6})
 }else if(e.type==='drop'){
  if(!e.teddy)return
  say(e.teddy.team===me.team?'OUR TEDDY IS DOWN':'THEIR TEDDY DROPPED',e.teddy.team===me.team?'TOUCH IT TO SEND IT HOME':'GRAB IT',0xffd23f,1.3)
  sound('bombDrop',e.teddy,{range:20})
 }else if(e.type==='return'){
  say((e.teddy.team===me.team?'OUR':'THEIR')+' TEDDY IS HOME','',tc(e.teddy.team),1.1)
  sound('safe',e.teddy,{range:30,gain:.6})
 }else if(e.type==='score'){
  say(ours?'TEDDY CAPTURED!':'THEY TOOK OUR TEDDY',TEAM[e.team]+' '+scores[e.team]+' / '+GOAL[mode],tc(e.team),2.2)
  sound(ours?'roundWin':'roundLose');if(ours)sound('cheer')
 }
}

// ---------- combat ----------
function hurt(q,n,by,wid,head=false,point=null){
 if(!q.alive||!(n>0)||q.shield>0&&by!==q)return
 q.hp-=n;q.hurtT=0;q.lastHurtBy=by?.id??null
 if(q===me){hurtFlash=1;sound('hurt');if(by&&by!==me)arcs.unshift({x:by.x,z:by.z,age:0})}
 if(by===me&&q!==me){hitMark={age:0,kind:head?'head':'hit'};sound(head?'headshot':'hit');sound('clang',point,{gain:.55})}
 // bubbles and confetti burst in the shooter's colour, other hits spark in the victim's
 if(point)fx.impact(point,(wid==='buzzer'||wid==='clapper')&&by?by.color:q.color,wid)
 if(q.hp<=0)kill(q,by,wid,head)
}
function kill(q,by,wid,head){
 q.alive=false;q.hp=0;q.dead=0;q.deaths++;q.streak=0;q.progress=0;q.reload=0;q.input.fire=q.input.punch=false
 if(q.hasBomb)dropBomb(q)
 if(q.teddy!=null){const T0=obj.drop(q);objEvent({type:'drop',teddy:T0,p:q})}
 if(bomb.defuser===q.id)bomb.defuser=null
 const foe=by&&by!==q&&by.team!==q.team,reward=Math.round((WEAPONS[wid]?.killReward??300)*CASH.kill/50)*50
 if(foe){
  by.kills++;by.streak++;by.best=Math.max(by.best,by.streak)
  if(mode==='de')by.cash=Math.min(CASH.cap,by.cash+reward)
  else{
   if(mode==='tdm')scores[by.team]++
   const s=STREAKS.find(s=>s.at===streakStep(by.streak))
   // Rookie games have no killstreaks for anybody: nothing piles onto whoever is already losing.
   if(s&&skill!=='rookie'){by.rewards.push(s.at);if(by===me)sound('radar')}
  }
 }
 feed.unshift({killer:by?.name??q.name,killerColor:(by??q).color,victim:q.name,victimColor:q.color,
  weapon:WEAPONS[wid]?.name||EXTRA[wid]||'',head:!!head,mine:by===me||q===me,age:0})
 feed.length=Math.min(feed.length,6)
 fx.ko({x:q.x,y:q.y+2,z:q.z},q.color);toys?.event('ko',q);sound('ko',q,{range:28});sound('boing',q,{range:20,gain:.7})
 if(by===me&&q!==me){
  hitMark={age:0,kind:'kill'};sound('killConfirm')
  const s=STREAKS.find(s=>s.at===streakStep(me.streak)&&mode!=='de'&&skill!=='rookie')
  say(head?'HEADSHOT!':wid==='glove'?'UPPERCUT!':'K.O.!',s?s.name+' READY · PRESS '+s.key:mode==='de'?'+$'+reward:me.streak>1?me.streak+' IN A ROW':'',head?0xffb000:null,1.4)
 }
 if(q===me){mouse.fire=mouse.punch=false;aimT=0}
 checkGoals()
}
function shoot(p,r=fire(p,level,players,rng)){
 if(r.dry){if(p===watch)sound('clack',null,{gain:.6});return}
 if(!r.fired)return
 if(world.now>=OPENING&&p.teddy==null)p.shield=0 // a teddy carrier's grab shield holds while firing
 const w=WEAPONS[r.weapon],feet={x:p.x,y:p.y,z:p.z}
 // spatial() and world.heard take feet y, like every other source.
 sound(r.sound,p===watch?null:feet,{range:w.melee?14:w.range>80?90:60,gain:(p===watch?.8:1)*(w.melee?1:1.25)})
 hear(feet,r.sound,p);toys?.event('shot',feet)
 // cast() shares the end point object between a tracer and its impact/hit, so that tells where a dart lands.
 // No dart on the watched robot: it would sit in the camera.
 for(const t of r.tracers){
  const land=r.impacts.some(i=>i.point===t.b)?'wall':r.hits.some(h=>h.point===t.b&&h.target!==watch)?'bot':null
  fx.tracer(p===watch?muzzleOf(t.a,p):t.a,t.b,undefined,r.weapon,land);toys?.hit(t.a,t.b)
 }
 for(const s of r.swings||[])toys?.hit(s.a,s.b)
 for(const i of r.impacts)fx.impact(i.point,r.weapon==='buzzer'||r.weapon==='clapper'?p.color:undefined,r.weapon)
 for(const h of r.hits)hurt(h.target,absorb(h.target,h.dmg,r.weapon),p,r.weapon,h.head,h.point)
 const a=p.ammo[r.weapon]
 if(p===me&&a&&w.mag>4&&a.mag===Math.ceil(w.mag*.2))sound('low')
}
// First-person tracers start under the view model rather than at the eye.
function muzzleOf(a,p){
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
 return {x:a.x+c*.08,y:a.y-.08,z:a.z+s*.08}
}
function toss(p,kind){
 const i=p.weapons.nades.indexOf(kind)
 if(i<0||!p.alive)return null
 p.weapons.nades.splice(i,1)
 const n=throwNade(p,kind,level)
 n.mesh=makeGun(T,kind,p.color).group.clone();n.mesh.scale.setScalar(1.8);scene.add(n.mesh)
 nades.push(n);sound('nadePin',p,{range:10})
 return n
}
function nadeTick(dt){
 for(const n of nades)for(const e of stepNade(n,dt,level)){
  if(e.type==='bounce')sound('nadeBounce',e,{range:16,gain:Math.min(1,e.speed/8)})
  else if(e.type==='boom'){
   sound('firecracker',e,{range:70});hear(e,'boom',n.owner);fx.boom(e);toys?.event('shot',e)
   for(const q of players)if(q.alive&&(q.team!==n.team||q===n.owner)){const d=blastDamage(e,q,level);if(d>0)hurt(q,absorb(q,d,'firecracker'),n.owner,'firecracker')}
  }else if(e.type==='smoke'){
   sound('puff',e,{range:24});fx.smoke(e,e.radius,e.dur);world.smokes.push({x:e.x,y:e.y,z:e.z,r:e.radius,until:world.now+e.dur})
  }else if(e.type==='flash'){
   sound('flash',e,{range:50});fx.flash(e)
   for(const q of players)if(q.alive)q.blind=Math.max(q.blind,3.5*flashAmount(e,q,level))
  }
 }
 nades=nades.filter(n=>{if(n.done)drop(n.mesh);return !n.done})
}
function buy(p,id){
 const w=WEAPONS[id],price=w?w.price:GEAR[id]?.price
 if(!canBuy()||!p.alive||price==null||p.cash<price)return false
 if(w?.slot==='primary'){if(p.weapons.primary===id||p.bot&&p.weapons.primary)return false;give(p,id)}
 // Two of a kind per purchase; one kind at a time (buying more of the same tops it back up to two).
 else if(w?.slot==='nade'){const n=p.weapons.nades;if(n.length&&n[0]!==id||n.length>=2)return false;n.length=0;n.push(id,id)}
 else if(id==='armor'){if(p.armor>=100)return false;p.armor=100}
 else if(id==='kit'){if(p.kit||p.team===attack)return false;p.kit=true}
 else return false
 p.cash-=price
 if(w?.slot==='primary')equip(p,'primary')
 return true
}
function shop(i){
 if(mode==='de'){const ok=buy(me,SHOP[i]);sound(ok?'buy':'deny');return ok}
 if(!LOADOUTS[i])return false
 me.loadout=LOADOUTS[i];sound('buy');return true
}
// DE: the shop stays open for the first LIVE_BUY seconds of the live round as well (B only then: E is plant/defuse).
const liveBuy=()=>phase==='live'&&!bomb.planted?Math.max(0,LIVE_BUY-(TIME.de-world.roundTime)):0
const canBuy=()=>mode==='de'&&(phase==='buy'||liveBuy()>0)
// The buy menu only works (and closes by itself) inside a spawn room; a map without spawn-tagged areas uses 10 m from where the round began.
const isSpawn=a=>/^spawn/.test(a.tag||'')
const inSpawn=()=>{const a=level.areaAt(me.x,me.y+.5,me.z);return level.areas.some(isSpawn)?!!a&&isSpawn(a):Math.hypot(me.x-buyAt.x,me.z-buyAt.z)<10}
const shopOpen=()=>mode==='de'?buyOpen&&canBuy()&&me.alive&&inSpawn():!me.alive
// Objective modes (Fort Flags, Band Hill, Steal the Teddy): a K.O. sits out 15 s, so a side that wins a fight has time to use it.
const respawnT=()=>isObjective(mode)?OBJ_RESPAWN:RESPAWN
function teamSay(team,text){
 if(mode==='dm'||team!==me.team)return
 const who=players.find(p=>p.bot&&p.alive&&p.team===team)||players.find(p=>p.bot&&p.team===team)
 if(chat.some(c=>c.text===text&&c.age<3))return
 chat.unshift({name:who.name,color:who.color,text,age:0});chat.length=Math.min(chat.length,5)
}

// ---------- killstreaks (DM/TDM and the objective modes; players and bots alike) ----------
// One Paper Plane per team (in DM each robot is its own team) at a time: its team sees every enemy on the minimap and the
// bots share the sightings. radar is what the human gets from the plane of their own side.
const PLANE_TIME=14,MEGA_R=11.7
function planeModel(owner){
 let m=planeModels.get(owner.team)
 if(!m){m=makePlane(T);m.group.visible=false;m.group.scale.setScalar(2);scene.add(m.group);planeModels.set(owner.team,m)}
 m.setColor(owner.color);return m
}
// deploy(p,at,aim): p is any player; legacy deploy(at) means the human. aim ({x,z}, bots) overrides the Mega Glove's
// ahead-of-me ray target as long as it is within 24 m and in clear view. Returns whether it went.
function deploy(p,at,aim){
 if(typeof p==='number')[p,at,aim]=[me,p]
 if(mode==='de'||!p.alive||!p.rewards.includes(at))return false
 p.rewards.splice(p.rewards.indexOf(at),1)
 const eyeP={x:p.x,y:p.y+1.2,z:p.z}
 if(at===3){
  let P=planes.find(o=>o.team===p.team)
  if(!P)planes.push(P={team:p.team,model:planeModel(p),rf:1})
  Object.assign(P,{owner:p,t:PLANE_TIME,a0:Math.atan2(p.z-planeAt.z,p.x-planeAt.x),rf:p.team===me.team?1:.8});P.model.setColor(p.color)
  syncRadar()
  if(p===me){sound('fwip');say('PAPER PLANE UP','ENEMIES ON YOUR MAP',0x3ddc6a,1.4)}
  else{
   sound('fwip',p,{range:40})
   if(mode!=='dm'&&p.team===me.team)say('PAPER PLANE UP',p.name+' · ENEMIES ON YOUR MAP',0x3ddc6a,1.4)
   else say('ENEMY PAPER PLANE',mode==='dm'?p.name+' CAN SEE YOU':'THEY CAN SEE YOU ON THEIR MAP',0xf23222,1.8)
  }
 }else if(at===5){
  // On the floor under the player's feet, facing the way they looked (the jester pops out toward whoever comes).
  const g=level.groundAt(p.x,p.z,p.y+.5),y=g>-Infinity&&g<=p.y+.01?g:p.y,J=makeJack(T,p.color)
  J.group.position.set(p.x,y,p.z);J.group.rotation.y=Math.PI-p.yaw;J.pose(-1,0);scene.add(J.group)
  traps.push({kind:'jack',owner:p,x:p.x,y,z:p.z,t:60,jack:J,mesh:J.group})
  sound('jack',p)
  if(p===me)say('JACK TRAP SET','',0xffb923,1.4)
 }else{
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),end={x:p.x+s*24,y:p.y+1.2,z:p.z-c*24}
  let x,z
  if(aim&&Math.hypot(aim.x-p.x,aim.z-p.z)<=24&&level.ray(eyeP,{x:aim.x,y:eyeP.y,z:aim.z})>=1)({x,z}=aim)
  else{const d=Math.max(0,level.ray(eyeP,end)*24-1);x=p.x+s*d;z=p.z-c*d}
  const g=level.groundAt(x,z,p.y+1)
  traps.push({kind:'mega',owner:p,x,y:g>-Infinity?g:p.y,z,t:1.5,mesh:toy([[p.color,'ball',0,0,0,6,5.5,5.5],[0xffedbe,'tube',0,3,0,4.2,1.2,4.2]])})
  sound('whistle',{x,y:p.y,z},{range:60})
  if(p===me)say('MEGA GLOVE INCOMING','',0xf23222,1.4)
  else if(p.team!==me.team&&Math.hypot(x-me.x,z-me.z)<30)say('MEGA GLOVE INCOMING','GET OUT OF THERE',0xf23222,1.4)
 }
 return true
}
function syncRadar(){radar=Math.max(0,...planes.filter(o=>o.team===me.team).map(o=>o.t))}
function trapTick(dt){
 for(const P of planes)P.t-=dt
 // Sprung jacks: the jester wobbles, bursts at the top of the wobble, then the model goes.
 for(const o of pops){
  o.s+=dt
  if(!o.burst&&o.s>=JACK_BURST){o.burst=true;sound('smash',o,{range:50});fx.boom({x:o.x,y:o.y+.4,z:o.z});fx.burst({x:o.x,y:o.y+1.8,z:o.z},'SNAP!',0xffcf3c,2)}
 }
 if(pops.some(o=>o.s>JACK_POP)){for(const o of pops)if(o.s>JACK_POP)drop(o.mesh);pops=pops.filter(o=>o.s<=JACK_POP)}
 if(planes.some(P=>P.t<=0))planes=planes.filter(P=>P.t>0)
 syncRadar()
 traps=traps.filter(o=>{
  o.t-=dt
  // Mega Glove: 250 at the centre falling off evenly to nothing at MEGA_R (a K.O. out to ~7 m); through walls and armor.
  const r=o.kind==='jack'?1.8:MEGA_R,foes=players.filter(q=>q.alive&&q.team!==o.owner.team&&dist3(q,o)<r)
  if(o.kind==='mega'&&o.mesh)o.mesh.position.set(o.x,o.y+3+Math.max(0,o.t)*14,o.z)
  if(o.kind==='jack'&&!foes.length&&o.t>0||o.kind==='mega'&&o.t>0)return true
  // A jack nobody tripped in a minute just lets its spring go: a small puff, no bang, no damage.
  if(o.kind==='jack'&&!foes.length){fx.impact({x:o.x,y:o.y+.3,z:o.z},0xffffff,'buzzer');drop(o.mesh);return false}
  for(const q of foes)hurt(q,o.kind==='mega'?250*(1-dist3(q,o)/MEGA_R):250,o.owner,o.kind)
  // A tripped jack hits at once; its jester then springs up and wobbles (pops, above) and the bang comes with it.
  if(o.kind==='jack')pops.push({jack:o.jack,mesh:o.mesh,s:0,burst:false,x:o.x,y:o.y,z:o.z})
  else{sound('smash',o,{range:50});fx.boom({x:o.x,y:o.y+.4,z:o.z});fx.burst({x:o.x,y:o.y+2.5,z:o.z},'WHAM!',0xffcf3c,2);drop(o.mesh)}
  return false
 })
}

// ---------- tick ----------
function playerInput(dt){
 // The on-screen stick, analogue, adds to WASD. Tank mode: its y walks, its x turns (no strafe).
 const tm=touch.move,tank=!!tm&&touch.settings.tank
 if(tank&&me.alive)me.yaw+=tankDrive(tm,dt).dyaw
 if(touch.active&&me.alive&&state==='play'){touchAim(dt);touchAuto(dt)}
 const f=(+!!keys.KeyW)-(+!!keys.KeyS)+(tm?.y??0),r=(+!!keys.KeyD)-(+!!keys.KeyA)+(tank?0:tm?.x??0),s=Math.sin(me.yaw),c=Math.cos(me.yaw)
 let x=f*s+r*c,z=r*s-f*c;const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}
 const live=me.alive&&!(mode==='de'&&phase==='buy')
 Object.assign(me.input,{move:{x,z},crouch:!!(keys.ShiftLeft||keys.ShiftRight||keys.KeyC||touch.crouch),jump:!!keys.Space,
  fire:live&&(mouse.fire||!!keys.KeyF),punch:live&&mouse.punch,aim:live&&mouse.aim,use:!!keys.KeyE,reload:!!keys.KeyR||touchEmpty(),yaw:me.yaw,pitch:me.pitch,throw:false})
 touchTicked()
 aimT+=((me.input.aim&&!me.reload&&!(me.punchT>0)&&me.slot!=='nade'?1:0)-aimT)*Math.min(1,dt*14)
 me.aimT=aimT
}
function tick(dt){
 world.now+=dt
 for(const e of level.setTime?.(world.now)||[])sound('clunk',e,{range:30})
 world.heard=world.heard.filter(e=>world.now-e.t<1.2)
 world.smokes=world.smokes.filter(s=>s.until>world.now)
 for(const v of [...feed,...chat,...arcs])v.age+=dt
 feed=feed.filter(v=>v.age<6);chat=chat.filter(v=>v.age<5);arcs=arcs.filter(v=>v.age<1)
 if(banner&&(banner.age+=dt)>banner.dur+.3)banner=null
 if(hitMark&&(hitMark.age+=dt)>.35)hitMark=null
 hurtFlash=Math.max(0,hurtFlash-dt*2.5)
 if(mode==='de'&&phase==='post'&&(post-=dt)<=0){if(matchOver)return finish(scores[me.team]>=GOAL.de?'VICTORY':'DEFEAT');newRound()}
 if(buyOpen&&!inSpawn())buyOpen=false
 playerInput(dt)
 if(mode!=='dm')for(const t of [0,1])ai.team(t,world,dt)
 for(const p of players)if(p.bot)ai.think(p,world,dt)
 for(const p of players)if(!p.alive)p.dead+=dt
 if(mode==='de'&&phase==='buy'){
  if((world.buyTime-=dt)<=0){world.buyTime=0;phase='live';sound('roundStart');say('FIGHT!','',0xffd23f,1)}
  return spectate()
 }
 if(mode!=='de')clock-=dt
 if(flip?.tick(players,dt))say('SPAWNS FLIPPED','',0xffd23f,1.2)
 else if(phase==='live'&&!bomb.planted)world.roundTime-=dt
 for(const p of players){
  if(!p.alive)continue
  if(p.bot&&p.input.slot&&p.input.slot!==p.slot)equip(p,p.input.slot)
  carrySlow(p) // a teddy carrier runs a little slower
  p.blind=Math.max(0,p.blind-dt);p.shield=Math.max(0,p.shield-dt);p.hurtT+=dt
  if(mode!=='de'&&p.hurtT>4)p.hp=Math.min(100,p.hp+dt*20)
  for(const e of step(p,dt,level)){
   if(e.type==='step'){
    const ally=p!==watch&&mode!=='dm'&&p.team===watch.team
    sound(ally?'allyStep':surface(e),p===watch?null:e,{range:18,gain:(p===watch?.35:1)*(e.soft?.35:e.hard?1.25:.85)})
    if(!e.soft)hear(e,'step',p)
   }else if(e.type==='land'){sound('land',p===watch?null:e,{range:20,gain:e.hard?1.4:.8});hear(e,'land',p)}
   else sound(e.type,p===watch?null:e,{range:14,gain:.8})
  }
 }
 separate(players,level)
 for(const p of players){
  if(!p.alive)continue
  for(const e of tickWeapon(p,dt)){
   // the Popper winds its key instead of the generic mag swap
   sound(e.type==='reloaded'?'ready':e.type==='reload'&&weaponId(p)==='popper'?'windup':e.type,p===watch?null:e,{range:e.type==='reload'?10:14,gain:p===watch?.8:1})
   if(e.type==='reload')hear(e,'reload',p)
  }
  // Quick punch first: it holds the gun for the swing, so one tick never does both.
  if(p.input.punch)shoot(p,punch(p,level,players,rng))
  if(p.input.fire)shoot(p)
 }
 nadeTick(dt);trapTick(dt)
 if(mode==='de'){
  if(phase==='live'){
   bombTick(dt)
   const alive=t=>players.some(p=>p.alive&&p.team===t)
   if(phase==='live'){
    if(!alive(1-attack))endRound(attack,'DEFENDERS K.O.')
    else if(!alive(attack)&&!bomb.planted)endRound(1-attack,'ATTACKERS K.O.')
    else if(world.roundTime<=0&&!bomb.planted)endRound(1-attack,'TIME UP')
   }
  }
 }else{
  if(obj)for(const e of obj.tick(dt,players,scores))objEvent(e)
  for(const p of players)if(!p.alive&&p.dead>respawnT()){arm(p);spawn(p,spawnPoint(p))}
  checkGoals()
 }
 spectate()
}
function spectate(next=false){
 if(me.alive||mode!=='de'){watch=me;return}
 const mates=players.filter(q=>q.alive&&q.team===me.team)
 if(me.dead<2||!mates.length)watch=me
 else if(next||!watch.alive||watch===me)watch=mates[(mates.indexOf(watch)+1)%mates.length]
}

// ---------- HUD view ----------
function smoked(a,b){
 for(const s of world.smokes){
  const ax=a.x,ay=a.y+1.5,az=a.z,dx=b.x-ax,dy=b.y+1.2-ay,dz=b.z-az,L=dx*dx+dy*dy+dz*dz||1
  const t=clamp(((s.x-ax)*dx+(s.y+1-ay)*dy+(s.z-az)*dz)/L,0,1)
  if(Math.hypot(ax+dx*t-s.x,ay+dy*t-s.y-1,az+dz*t-s.z)<s.r*.85)return true
 }
 return false
}
function spots(v,q){
 const d=dist3(q,v),a=Math.atan2(q.x-v.x,v.z-q.z)-v.yaw,off=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))
 return d<70&&(off<1.05||d<4)&&level.clear(v,q)&&!smoked(v,q)
}
// Objective section of the HUD view: forts / hill / teddies for the status strip and minimap, plus world markers
// projected to the screen (sx, sy in 0..1; behind = behind the camera).
const proj=new T.Vector3(),inZ=(p,c,r)=>p.alive&&Math.hypot(p.x-c.x,p.z-c.z)<r&&Math.abs(p.y-c.y)<1.6
function marker(x,y,z,label,color,more={}){
 proj.set(x,y,z).project(cam)
 return {sx:(proj.x+1)/2,sy:(1-proj.y)/2,behind:proj.z>1,label,color,dist:Math.round(Math.hypot(x-watch.x,y-watch.y,z-watch.z)),...more}
}
function objView(){
 if(!obj)return null
 const col=t=>t==null?null:TEAM_COLORS[t],d=me.team?1:-1
 if(obj.forts){
  const forts=obj.forts.map(f=>({name:f.name,x:f.x,y:f.y,z:f.z,r:f.r,color:col(f.owner),capColor:f.p?col(f.p>0?1:0):null,
   progress:f.owner!=null?1:Math.abs(f.p),contested:f.contested}))
  const f=obj.forts.find(f=>inZ(me,f,f.r))
  const action=f&&{label:f.contested?'CONTESTED':f.owner===me.team?'HOLDING '+f.name:f.owner!=null&&f.p*d<0?'NEUTRALISING '+f.name:'CAPTURING '+f.name,
   progress:f.owner===me.team?1:(f.p*d+1)/2,color:f.contested?0xffd23f:me.color}
  return {kind:'flags',forts,action,markers:forts.map(o=>marker(o.x,o.y+4.6,o.z,o.name,o.color,{contested:o.contested}))}
 }
 if(obj.hill){
  const H=obj.hill,here=inZ(me,H,H.r)
  return {kind:'hill',hill:{x:H.x,y:H.y,z:H.z,r:H.r,color:col(H.owner),contested:H.contested,here,owner:H.owner},
   action:here&&{label:H.contested?'CONTESTED':H.owner===me.team?'HOLDING THE BAND':'TAKING THE BAND',progress:H.owner===me.team?1:0,color:H.contested?0xffd23f:me.color},
   markers:here?[]:[marker(H.x,H.y+3,H.z,'BAND',col(H.owner),{contested:H.contested})]}
 }
 const teddies=obj.teddies.map(T0=>{
  const c=T0.carrier!=null?players.find(p=>p.id===T0.carrier):null
  return {team:T0.team,color:TEAM_COLORS[T0.team],state:T0.state,carrier:c?.name,mine:T0.team===me.team,x:T0.x,y:T0.y,z:T0.z,
   home:{x:T0.home.x,y:T0.home.y,z:T0.home.z},left:T0.state==='dropped'?Math.max(0,20-T0.t):null}
 })
 const markers=[]
 for(const o of teddies){
  if(o.carrier===me.name)continue
  const lbl=o.mine?(o.state==='home'?'DEFEND':o.state==='dropped'?'RETURN':'K.O. CARRIER'):(o.state==='carried'?'ESCORT':'STEAL')
  markers.push(marker(o.x,o.y+2.4,o.z,lbl,o.color,{small:o.mine&&o.state==='home'}))
 }
 if(me.teddy!=null){const h=teddies[me.team].home;markers.push(marker(h.x,h.y+2,h.z,'HOME',me.color))}
 return {kind:'teddy',teddies,markers}
}
const scoreRows=()=>players.map(p=>({name:p.name,team:p.team,color:p.color,kills:p.kills,deaths:p.deaths,
 ...(mode==='de'&&{cash:p.cash}),alive:p.alive,me:p===me,bomb:p.hasBomb&&me.team===attack,kit:p.kit}))
let endView=null
function hudView(t){
 const id=weaponId(me)||'glove',w=WEAPONS[id],a=me.ammo[id],nade=w.slot==='nade',B=bomb
 // Same intel as the bots: in front of me or a living teammate, in range, in clear view and not behind talc.
 const eyes=[me,...players.filter(q=>q!==me&&q.alive&&mode!=='dm'&&q.team===me.team)]
 const sees=q=>eyes.some(v=>v.alive&&spots(v,q))
 const dots=[]
 for(const q of players){
  if(q===me||!q.alive)continue
  const mate=mode!=='dm'&&q.team===me.team
  if(mate||radar>0||me.alive&&sees(q))dots.push({x:q.x,y:q.y,z:q.z,color:q.color,kind:mate?'mate':'enemy',yaw:q.yaw})
 }
 for(const e of world.heard)if(e.team!==me.team&&world.now-e.t<.6&&!/step|land|reload/.test(e.kind)&&dist3(e,me)<45)dots.push({x:e.x,y:e.y,z:e.z,color:0xffd23f,kind:'ping'})
 const goal=mode==='de'?'FIRST TO 7':'FIRST TO '+GOAL[mode]+(mode==='teddy'?' TEDDIES':obj?' POINTS':'')
 const leader=[...players].filter(p=>p!==me).sort((a,b)=>b.kills-a.kills)[0]
 const top=mode==='dm'?{left:{label:'YOU',value:me.kills,color:me.color},right:{label:leader.name,value:leader.kills,color:leader.color},time:clock,goal}
  :{left:{label:mode==='de'?(attack?'BLUE · DEF':'BLUE · ATK'):'BLUE',value:scores[0],color:TEAM_COLORS[0]},
   right:{label:mode==='de'?(attack?'RED · ATK':'RED · DEF'):'RED',value:scores[1],color:TEAM_COLORS[1]},
   time:mode!=='de'?clock:phase==='buy'?world.buyTime:B.state==='planted'?B.fuse:world.roundTime,goal,
   ...(mode==='de'&&{round,phase:phase.toUpperCase()})}
 const actor=watch.alive?watch:me,need=actor.team===attack?PLANT:actor.kit?KIT_DEFUSE:DEFUSE
 const carrier=B.carrier!=null?players[B.carrier]:null
 let prompt=null
 if(mode==='de'&&me.alive){
  if(phase==='buy'&&!buyOpen&&inSpawn())prompt='E  BUY MENU'
  else if(me.hasBomb&&siteAt(me)&&!me.progress)prompt='HOLD E TO PLANT'
  else if(me.team!==attack&&B.state==='planted'&&dist3(me,B)<1.6&&!me.progress)prompt='HOLD E TO DEFUSE'
 }
 if(mode==='teddy'&&me.alive&&me.teddy!=null)prompt=obj.teddies[me.team].state==='home'?'BRING IT HOME':'GET OUR TEDDY BACK TO SCORE'
 return {t,mode,obj:objView(),
  me:{name:me.name,team:me.team,color:me.color,hp:me.hp,armor:me.armor,alive:me.alive,cash:me.cash,kit:me.kit,hasBomb:me.hasBomb,
   x:me.x,y:me.y,z:me.z,yaw:me.yaw,slot:me.slot,nades:[...me.weapons.nades],
   weapon:{id,name:w.name,mag:nade?me.weapons.nades.filter(k=>k===id).length:a?.mag,magSize:nade?1:w.mag||undefined,reserve:a?.reserve??0,auto:w.auto,
    reload:me.reload>0&&w.reload?1-me.reload/w.reload:0,cycle:w.cycle?1-me.cycle/w.cycle:null,cues:w.cycle?[.12/w.cycle]:[]}},
  spectating:me.alive?null:{...(watch!==me&&{name:watch.name}),color:watch.color,...(mode!=='de'&&{respawn:Math.max(0,respawnT()-me.dead)})},
  crosshair:{spread:spreadOf(me),fov:cam.fov,ads:aimT,scoped:id==='longspring'&&aimT>.85,zoom:w.zoom},
  hit:hitMark,damage:arcs.map(v=>({dir:relAngle(me,v.x,v.z),age:v.age})),hurt:hurtFlash,flash:clamp(watch.blind/2,0,1),
  feed,banner,top,
  bomb:mode==='de'?{state:B.state,carrier:carrier?.name,where:level.callout(B.x,B.y,B.z),site:B.site,fuse:B.fuse,fuseMax:FUSE,x:B.x,y:B.y,z:B.z,
   attack,action:actor.progress>0?(actor.team===attack?'plant':'defuse'):null,progress:clamp(actor.progress/need,0,1),kit:actor.kit}:null,
  callout:level.callout(watch.x,watch.y,watch.z),
  streak:mode==='de'||skill==='rookie'?null:{count:streakStep(me.streak),rewards:STREAKS.map(s=>({at:s.at,name:s.name,key:s.key,ready:me.rewards.includes(s.at),active:s.at===3&&radar>0}))},
  map:level,dots,mapRange:24,
  scoreboard:keys.Tab?{title:(level.name+' · '+(obj?obj.short:mode)).toUpperCase(),rows:scoreRows()}:null,
  buy:shopOpen()?{touch:touch.active&&mode!=='de',time:mode==='de'?(phase==='buy'?world.buyTime:liveBuy()):Math.max(0,respawnT()-me.dead),items:(mode==='de'?SHOP:LOADOUTS).map((id,i)=>({key:String(i+1),
   name:WEAPONS[id]?.name||GEAR[id].name,price:mode==='de'?WEAPONS[id]?.price??GEAR[id].price:0,kind:KIND[id],
   owned:mode==='de'?me.weapons.primary===id||me.weapons.nades.includes(id)||id==='armor'&&me.armor>=100||id==='kit'&&me.kit:me.loadout===id}))
   // Attackers cannot carry a kit: leave the card out (it is last, so the other keys keep their numbers).
   .filter(it=>!(mode==='de'&&it.name===GEAR.kit.name&&me.team===attack))}:null,
  chat,prompt,docked:!!touch.screens,lift:touch.lift}
}

// ---------- rendering ----------
const menuScene=new T.Scene(),menuCam=new T.PerspectiveCamera(36,1,.1,50)
menuScene.add(new T.HemisphereLight(0xfffaff,0x9097c2,2.2))
const sun=new T.DirectionalLight(0xffedd6,2.4);sun.position.set(-5,9,6);menuScene.add(sun)
const hero=makeRobot(T,0xf23222);menuScene.add(hero.g)
function drawMenu(t,dt){
 const s=Math.min(1,menuCam.aspect*.79)
 animateRobot(hero,{x:.754*menuCam.aspect,y:1.1-s*1.03+.025*Math.sin(t*2),z:0,yaw:Math.PI+.43-.13*Math.sin(t*.85),pitch:0,vx:0,vz:0,punchT:1,kick:t%2.4<.05?.14:0},t,dt)
 hero.g.scale.setScalar(s);menuCam.position.set(0,1.1,4.65)
 renderer.render(menuScene,menuCam)
}
function camera(t,dt){
 const p=watch
 if(p===me&&!me.alive){
  // Spring-pop death cam: ride the popping head up, then swing back and look down at the toppled body.
  const s=me.dead,pop=koPop(s),back=clamp((s-.35)/1.2,0,1),e=back*back*(3-2*back)
  cam.position.set(me.x-Math.sin(me.yaw)*e*2.6,me.y+1.55+pop*.8+e*1.1,me.z+Math.cos(me.yaw)*e*2.6)
  cam.rotation.set(me.pitch*(1-e)-e*.5,-me.yaw,Math.sin(13*s)*.14*Math.exp(-2.5*s),'YXZ')
 }else{
  const amp=(p.bobAmp||0)*(1-aimT*.85),b=p.bob||0,side=Math.cos(b*.5)*.02*amp
  cam.position.set(p.x+Math.cos(p.yaw)*side,p.y+eyeHeight(p)-(p.landKick||0)-Math.abs(Math.sin(b))*.03*amp,p.z+Math.sin(p.yaw)*side)
  cam.rotation.set((p.pitch||0)+(p.recoil?.pitch||0),-(p.yaw+(p.recoil?.yaw||0)),-(p.sway?.x||0)*.012,'YXZ')
 }
 const w=WEAPONS[weaponId(p)]
 const fov=BASE_FOV/(1+((w?.zoom||1)-1)*(p===me?aimT:0))
 cam.fov+=(fov-cam.fov)*Math.min(1,dt*16+(p===me&&aimT>.9?1:0))
 fx.applyShake(cam)
 cam.updateProjectionMatrix()
}
// Render between the last two 60 Hz ticks so motion stays smooth on fast displays. Teleports snap.
function lerped(a,fn){
 const saved=players.map(p=>[p.x,p.y,p.z])
 if(a<1)for(const p of players){
  const o=p.prev
  if(o&&Math.hypot(p.x-o[0],p.y-o[1],p.z-o[2])<3){p.x=o[0]+(p.x-o[0])*a;p.y=o[1]+(p.y-o[1])*a;p.z=o[2]+(p.z-o[2])*a}
 }
 try{fn()}finally{players.forEach((p,i)=>[p.x,p.y,p.z]=saved[i])}
}
// Belt rumble: one quiet loop whose level follows the watched robot's distance to the nearest belt.
let beltHum=null,humGain=0
function hum(){
 if(!(state==='play'&&!muted&&level?.belts?.length&&playSound?.loop&&watch)){beltHum?.stop();beltHum=null;humGain=0;return}
 beltHum||=playSound.loop('belt',0)
 const d=Math.min(...level.belts.map(b=>Math.hypot(watch.x-clamp(watch.x,b.x0,b.x1),(watch.y-b.y)*2,watch.z-clamp(watch.z,b.z0,b.z1))))
 const g=.35*Math.max(0,1-d/18)**2
 if(Math.abs(g-humGain)>.01){humGain=g;beltHum.set(g,.3)}
}
function draw(t,dt=0,alpha=1){
 hum()
 if(state==='menu'||!level){ctx.clearRect(0,0,hudCanvas.width,hudCanvas.height);return drawMenu(t,dt)}
 lerped(state==='play'?alpha:1,()=>scene3d(t,dt))
}
function scene3d(t,dt){
 const w=hudCanvas.width,h=hudCanvas.height
 ctx.clearRect(0,0,w,h)
 const live=state==='play'?dt:0
 fx.update(live)
 // Animated scenery (belts, lifts, the factory press and stamp); impacts come back as sound events.
 for(const e of levelGroup.userData.update?.(live)||[])sound(e.cue,e,{range:e.range,gain:e.gain??1})
 for(const p of players){
  const m=p.model
  m.g.visible=p===watch?!p.alive&&p===me&&p.dead>.6:p.alive||p.dead<6
  animateRobot(m,p,t,live)
 }
 for(const n of nades)n.mesh.position.set(n.x,n.y,n.z),n.mesh.rotation.x+=live*8
 toys?.update(live,band?.beat)
 // The band plays from where it marches, well under gameplay, and ducks further in the bomb's last seconds.
 if(band)band.update(live,state==='play'&&!muted?spatial({x:watch.x,y:watch.y,z:watch.z,yaw:watch.yaw},toys.bandAt,hearClear,110):null,
  mode==='de'&&bomb.state==='planted'&&bomb.fuse<10?.25:1)
 objProps?.update(obj,players,t)
 // Paper Planes: one slow banking lap each while their timer runs; everyone can see them. Jack traps tick over
 // when shut; a sprung one lets its jester wobble on the coil for a moment, then the model goes.
 for(const m of planeModels.values())m.group.visible=false
 for(const P of planes){
  const A=planeAt,u=(PLANE_TIME-P.t)/PLANE_TIME,q=planePose(A.x,A.z,A.y,A.r*P.rf,u+P.a0/(Math.PI*2),t)
  P.model.group.visible=true;P.model.group.position.set(q.x,q.y,q.z);P.model.group.rotation.set(q.pitch,-q.yaw,q.bank,'YXZ')
 }
 for(const o of traps)if(o.jack)o.jack.pose(-1,t+o.x)
 for(const o of pops)o.jack.pose(o.s,0)
 // The room ambience fades out while the band is in earshot (gone by the time it is moderately close) and back after.
 if(ambience&&!muted&&state==='play'){
  const g=AMB*Math.max(0,1-(band?.heard??0)*2.5)
  if(Math.abs(g-ambGain)>AMB*.04){ambGain=g;ambience.set(g,.8)}
 }
 bombMesh.visible=mode==='de'&&(bomb.state==='dropped'||bomb.state==='planted')
 bombMesh.position.set(bomb.x,bomb.y,bomb.z)
 camera(t,dt)
 vm.group.visible=watch===me&&me.alive&&!shopOpen()
 vm.update(me,live,aimT)
 // Hip: pushed out and down so the chunky toys leave the lane readable. ADS: further out and dropped so the sights sit
 // just under the crosshair instead of covering the target (both from the Astra screenshot review).
 vm.group.position.set(.03*(1-aimT),-.03-.025*aimT,-.11-.16*aimT)
 renderer.render(scene,cam)
 if(state!=='end'){drawHud(ctx,w,h,lastHud=hudView(t));gripScreens(lastHud);return touchOverlay(w,h)}
 drawHud(ctx,w,h,endView)
 const r=endView.scoreboard.rect
 if(r)Object.assign($('endbar').style,{left:r.x+'px',top:r.y+r.h-r.foot+'px',width:r.w+'px',height:r.foot-14+'px'})
}
// Touch screens: on-screen controls (touch.js). They press the same keys and mouse flags as below; in a match the game
// view shrinks to sit between the grips (landscape) or above the panel (portrait). Everything here is touch-only:
// with no touch screen (touch.active false) none of it runs, so mouse and keyboard play is unchanged.
let lastHud=null,touchFire=null,assistInfo=null
const TOUCH_LOOK=.006 // radians per CSS pixel of drag, at the base field of view
function cycleSlot(dir){
 const have=SLOTS.filter(s=>s==='pistol'||s==='primary'&&me.weapons.primary||s==='nade'&&me.weapons.nades.length)
 equip(me,have[(have.indexOf(me.slot)+dir+have.length)%have.length])
}
// A tap on the buy menu: an item picks it like its number key; outside the panel closes the DE shop, like B.
function shopTap(x,y){
 const B=lastHud?.buy,hit=r=>r&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h
 if(!B||!shopOpen())return
 const i=(B.rects||[]).findIndex(hit)
 if(i>=0)return shop(i)
 if(mode==='de'&&!hit(B.panel))buyOpen=false
}
// A thumb tap can start and end between two sim ticks, and the tick reads keys/mouse only when it runs. So a touch
// press always lasts at least one tick: its release waits in touchLate until touchTicked() (end of playerInput).
const touchFresh=new Set(),touchLate=new Set()
function setInput(id,down){
 const [kind,name]=id.split(':')
 if(kind==='mouse')mouse[name]=down
 else if(down)window.onkeydown({code:name,repeat:false,preventDefault(){}})
 else window.onkeyup({code:name})
}
function tPress(kind,name,down){
 const id=kind+':'+name
 if(down){touchLate.delete(id);touchFresh.add(id);setInput(id,true)}
 else if(touchFresh.has(id))touchLate.add(id)
 else setInput(id,false)
}
function touchTicked(){
 touchFresh.clear()
 for(const id of touchLate)setInput(id,false)
 touchLate.clear()
}
// Reload by itself when the gun is empty (touch has no R key to reach for).
function touchEmpty(){
 if(!touch.active||!me.alive)return false
 const id=weaponId(me),a=me.ammo[id]
 return !!(WEAPONS[id]?.mag&&a&&a.mag<=0&&a.reserve>0)
}
// FIRE held: aim down sights and a gentle pull toward the nearest visible enemy within a few degrees.
// Tank mode also sets the pitch so a shot along the current yaw goes through the middle of that enemy's body.
function touchAim(dt){
 const S=touch.settings
 assistInfo=null
 if(!S.assist&&!S.tank)return
 const eye={x:me.x,y:me.y+eyeHeight(me),z:me.z},ry=me.recoil?.yaw||0,rp=me.recoil?.pitch||0
 const cands=players.filter(q=>q!==me&&q.alive&&(mode==='dm'||q.team!==me.team)&&spots(me,q)).map(q=>({q,box:hitboxes(q)[0]}))
 const t=pickTarget(eye,me.yaw+ry,me.pitch+rp,cands,{ignorePitch:S.tank})
 assistInfo={target:t?t.q.q.name:null,assist:false,snap:false}
 if(!t)return
 if(S.assist&&touchFire){
  me.yaw+=nudge(t.dyaw,dt)
  if(!S.tank)me.pitch=clamp(me.pitch+nudge(t.dpitch,dt),-1.4,1.4)
  assistInfo.assist=true
 }
 if(S.tank){
  const s=snapPitch(eye,me.yaw+ry,t.q.box)
  me.pitch=clamp(s.pitch-rp,-1.4,1.4);assistInfo.snap=s.aligned
 }
}
// Auto-fire (touch, Ratchet + Clapper; DBG switch): when the centre ray would hit a visible enemy before any wall
// or teammate, tap the trigger at a semi cadence (AUTO.tapRate, never faster than the gun cycles) after AUTO.acquireMs
// of solution, and hold ADS while there is a solution or FIRE is held, plus AUTO.coyoteMs of grace after.
const autoFire=createAutoFire()
let autoOwns=false,autoInfo=null
const autoOn=()=>touch.active&&touch.settings.autofire&&AUTO_GUNS.has(weaponId(me))
function touchAuto(dt){
 autoInfo=null
 if(!autoOn()||mode==='de'&&phase==='buy'){if(autoOwns){autoOwns=false;mouse.aim=!!touchFire;autoFire.reset()}return}
 autoOwns=true
 const id=weaponId(me),w=WEAPONS[id],a=me.ammo?.[id],t=world.now*1000
 // Any real shot (manual tap included) restarts the cadence.
 if((me.firedT??9)<dt*1.5)autoFire.shot(t-me.firedT*1000)
 const o={x:me.x,y:me.y+eyeHeight(me),z:me.z},d=aimVec(me.yaw+(me.recoil?.yaw||0),me.pitch+(me.recoil?.pitch||0))
 const wall=Math.min(1,level.ray(o,{x:o.x+d.x*w.range,y:o.y+d.y*w.range,z:o.z+d.z*w.range}))*w.range
 const bodies=players.filter(q=>q!==me&&q.alive).map(q=>({id:q.name,foe:(mode==='dm'||q.team!==me.team)&&spots(me,q),boxes:hitboxes(q)}))
 const sol=firingSolution(o,d,w.range,wall,bodies)
 const ready=!(me.reload>0)&&!((me.cd||0)>0)&&!(me.punchT>0)&&(!w.mag||(a?.mag??0)>0)
 const r=autoFire.step(t,{solution:!!sol,held:!!touchFire,ready,gapMs:shotGapMs(w)})
 mouse.aim=r.ads
 if(r.fire){tPress('mouse','fire',true);tPress('mouse','fire',false)}
 autoInfo={sol:sol?.id??null,ads:r.ads,fired:r.fire}
}
// Which contextual buttons show: E when the game prompts for it (or a plant/defuse is under way), and earned streaks.
function touchContext(){
 if(!touch.active)return
 const p=lastHud?.prompt||''
 touch.setGun(me?.alive?weaponId(me):null)
 touch.setContext({use:!!me?.alive&&(/\bE\b/.test(p)||me.progress>0),
  streaks:new Set(me?.alive?(lastHud?.streak?.rewards||[]).filter(r=>r.ready).map(r=>r.at):[])})
}
// Debug overlay (touch only, from the DBG pill): hitboxes, the assist cone and a readout.
const debugProj=new T.Vector3()
// Touch grips split in two: the minimap and kill feed live in the grips' top halves (touch.js makes the canvases).
function gripScreens(v){
 const S=touch.screens;if(!S)return
 for(const [k,draw] of [['map',drawMapScreen],['feed',drawFeedScreen]]){
  const s=S[k];if(!s)continue
  s.ctx.setTransform(s.dpr,0,0,s.dpr,0,0);s.ctx.clearRect(0,0,s.w,s.h)
  draw(s.ctx,s.w,s.h,v)
 }
}
function touchOverlay(w,h){
 if(!touch.active||state!=='play')return
 const S=touch.settings
 if(S.hitboxes&&me.alive){
  ctx.save();ctx.lineWidth=2
  for(const q of players){
   if(q===me||!q.alive||mode!=='dm'&&q.team===me.team)continue
   for(const b of hitboxes(q).slice(0,2)){
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,behind=false
    for(const X of [b.x0,b.x1])for(const Y of [b.y0,b.y1])for(const Z of [b.z0,b.z1]){
     debugProj.set(X,Y,Z).project(cam);if(debugProj.z>1)behind=true
     const sx=(debugProj.x+1)/2*w,sy=(1-debugProj.y)/2*h;x0=Math.min(x0,sx);x1=Math.max(x1,sx);y0=Math.min(y0,sy);y1=Math.max(y1,sy)
    }
    if(behind)continue
    ctx.strokeStyle=assistInfo?.target===q.name?'#ff2d2d':'#00e5ff';ctx.strokeRect(x0,y0,x1-x0,y1-y0)
   }
  }
  const r=Math.tan(ASSIST_CONE)/Math.tan(cam.fov*Math.PI/360)*h/2
  ctx.strokeStyle=assistInfo?.assist?'#ffd23f':'rgba(255,255,255,.7)';ctx.setLineDash([6,5])
  ctx.beginPath();ctx.arc(w/2,h/2,r,0,Math.PI*2);ctx.stroke();ctx.restore()
 }
 if(touch.debugOpen){
  const m=touch.move||{x:0,y:0},d=a=>(a*180/Math.PI).toFixed(1)
  touch.debugText(`stick  ${m.x.toFixed(2)} ${m.y.toFixed(2)}${S.tank?'  (tank)':''}\nyaw ${d(me.yaw)}°  pitch ${d(me.pitch)}°\n`+
   `target ${assistInfo?.target??'-'}\nassist ${assistInfo?.assist?'ON':'off'}  snap ${assistInfo?.snap?'HIT':'-'}  fire ${touchFire?'held':'-'}\n`+
   `auto ${S.autofire?'ON':'off'} ${AUTO.tapRate}/s acq ${AUTO.acquireMs}ms coyote ${AUTO.coyoteMs}ms\n`+
   `sol ${autoInfo?.sol??'-'}  ads ${autoInfo?(autoInfo.ads?'Y':'n'):'-'}`)
 }
}
const touch=createTouch(nipplejs,{
 key:(code,down)=>tPress('key',code,down),
 press:(flag,down)=>tPress('mouse',flag,down),
 // FIRE: hold = aim down sights; normal guns shoot while held, scoped ones shoot when let go.
 fire(down){
  if(state!=='play'){if(!down){touchFire=null;mouse.aim=false}return}
  if(down){
   if(!me.alive&&mode==='de')return spectate(true)
   touchFire=fireStyle(WEAPONS[weaponId(me)]||{})
   mouse.aim=true
   // Auto-fire guns: a press is one trigger tap (semi), ADS is then held by touchAuto (with its coyote grace).
   if(autoOn()){tPress('mouse','fire',true);tPress('mouse','fire',false);return}
   if(touchFire.fireOnPress)tPress('mouse','fire',true)
   return
  }
  const st=touchFire;touchFire=null
  if(!st){mouse.aim=false;return}
  if(autoOn()&&!st.fireOnRelease)return // touchAuto lets go of ADS after the grace
  if(st.fireOnRelease){
   // One shot on release, still scoped for that tick (hip spread would throw it wide).
   touchFresh.add('mouse:aim');tPress('mouse','aim',false)
   tPress('mouse','fire',true);tPress('mouse','fire',false)
  }else{mouse.aim=false;tPress('mouse','fire',false)}
 },
 jump(){tPress('key','Space',true);tPress('key','Space',false)},
 call(name){if(name==='pause')pause();if(name==='swap'&&state==='play'&&me.alive)cycleSlot(1)},
 look(dx,dy){
  if(state!=='play'||!me.alive)return
  const sens=TOUCH_LOOK*cam.fov/BASE_FOV
  me.yaw+=dx*sens;me.pitch=clamp(me.pitch-dy*sens,-1.4,1.4)
 },
 // A tap on the game view: buy-menu items, else the HUD (ammo = reload, weapon = swap, cash = shop, score bar = scores).
 tap(x,y){
  if(shopOpen())return shopTap(x,y)
  if(state!=='play')return
  if(keys.Tab){keys.Tab=false;return} // any tap closes the scoreboard
  const k=hudTap(lastHud?.taps,x,y)
  if(k==='scores')keys.Tab=true
  if(!me.alive)return
  if(k==='swap')cycleSlot(1)
  if(k==='reload'){tPress('key','KeyR',true);tPress('key','KeyR',false)}
  if(k==='buy'&&canBuy()&&inSpawn())buyOpen=true
 },
 // K.O. loadout picker on the pad: a gun button spawns with that gun, like its number key.
 pick(i){if(shopOpen()&&mode!=='de')shop(i)},
 relayout:()=>resize(),
})
// Side views of the loadout guns for the touch picker, from the game's own gun models and toon look. Made once per
// colour, on the first K.O. on a touch screen, with a small renderer of their own that is thrown away afterwards.
const gunIcons=new Map()
function loadoutIcons(color){
 if(gunIcons.has(color))return gunIcons.get(color)
 const out={}
 try{
  const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true}),W=320,H=180
  r.setPixelRatio(1);r.setSize(W,H,false);r.setClearColor(0,0)
  const sc=new T.Scene(),cm=new T.OrthographicCamera(-1,1,1,-1,.01,50)
  sc.add(new T.HemisphereLight(0xfffaff,0x9097c2,2.2))
  const l=new T.DirectionalLight(0xffedd6,2.4);l.position.set(5,9,2);sc.add(l)
  for(const id of LOADOUTS){
   const g=makeGun(T,id,color).group.clone();sc.add(g)
   const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),z=b.getSize(new T.Vector3())
   // From the right-hand side, a touch above: the muzzle (-z) points right.
   const half=Math.max(z.z*.56,z.y*.56*W/H)
   Object.assign(cm,{left:-half,right:half,top:half*H/W,bottom:-half*H/W});cm.updateProjectionMatrix()
   cm.position.set(c.x+10,c.y+1.6,c.z+1.2);cm.lookAt(c)
   r.render(sc,cm);out[id]=r.domElement.toDataURL('image/png')
   sc.remove(g)
  }
  r.dispose();r.forceContextLoss()
 }catch(e){console.warn('gun icons',e)}
 gunIcons.set(color,out)
 return out
}
function resize(){
 const r=touch.view(innerWidth,innerHeight),w=r.w,h=r.h
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(w,h)
 hudCanvas.width=w;hudCanvas.height=h;cam.aspect=menuCam.aspect=w/h;cam.updateProjectionMatrix();menuCam.updateProjectionMatrix()
 if(touch.active)for(const c of [view,hudCanvas])Object.assign(c.style,{left:r.x+'px',top:r.y+'px',width:w+'px',height:h+'px'})
 touch.resize()
}
window.onresize=resize;resize()

// ---------- input ----------
let captured=false,dragLook=false
function fallbackLook(){
 if(state!=='play'||document.pointerLockElement===view)return
 dragLook=true
 say('DRAG TO LOOK','F TO FIRE · CLICK TO RETRY MOUSE LOCK',null,4)
}
function requestLook(){
 if(!view.requestPointerLock)return fallbackLook()
 try{
  // Firefox may report failure by event instead of returning a promise.
  view.requestPointerLock()?.catch?.(fallbackLook)
 }catch{fallbackLook()}
}
function lock(){
 keys={};mouse.fire=mouse.aim=mouse.punch=dragLook=captured=false
 capture()
}
// Capturing the mouse goes fullscreen too, in the same click (only a click may ask); pausing leaves both at once.
function capture(){
 if(!document.fullscreenElement&&document.documentElement?.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{})
 if(touch.active)return // touch looks by dragging the view; no mouse to lock
 requestLook()
}
function pause(){
 if(state!=='play')return
 state='pause';document.exitPointerLock?.();if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});audio?.suspend?.()
 keys={};mouse.fire=mouse.aim=mouse.punch=false
 $('pause').hidden=false;$('headline').textContent='PAUSED';$('resume').textContent='Resume'
 $('stats').textContent='WASD Move  ·  Shift / C Crouch  ·  Space Jump\nLeft Fire  ·  Right Aim  ·  Middle Punch  ·  R Reload  ·  1 Primary  2 Pistol  ·  G Throw nade\nTab Scores  ·  Esc Pause\n'+
 (mode==='de'?'E Interact (plant / defuse)  ·  B / E Buy menu (1–9)':'Z Paper plane  ·  X Jack trap  ·  V Mega glove  ·  1–4 while K.O. pick loadout')+
  ({flags:'\nStand in a pillow fort to take it  ·  each fort held scores',hill:'\nStand in the ring around the marching band  ·  alone, you score',
   teddy:'\nTouch their teddy to grab it  ·  bring it to your stand while yours is home  ·  a K.O. drops it'}[mode]||'')
}
$('play').onclick=start
$('home').onclick=$('endhome').onclick=()=>{
 $('endbar').hidden=true;state='menu';ambience?.stop();ambience=null;band?.stop()
 $('menu').hidden=false;$('pause').hidden=true;$('art').hidden=false
}
$('rematch').onclick=start
$('resume').onclick=()=>{
 if(state==='end')return start()
 state='play';$('pause').hidden=true;audio?.resume?.();lock()
}
$('roll').onclick=()=>$('seed').value=Math.floor(Math.random()*100000)
const MODE_IDS=['dm','tdm','de',...Object.keys(MODES)]
for(const id of MODE_IDS)$(id).onclick=()=>{
 mode=id
 for(const k of MODE_IDS)$(k).classList.toggle('active',k===id)
}
$('map').onchange=()=>$('seedRow').hidden=$('map').value!=='random'
document.onpointerlockerror=fallbackLook
document.onpointerlockchange=()=>{
 const was=captured
 captured=document.pointerLockElement===view
 if(captured)dragLook=false
 else if(was)pause()
}
window.onblur=pause
// Esc that the browser spends on fullscreen (not on the mouse lock) pauses too.
document.onfullscreenchange=()=>{if(!document.fullscreenElement)pause()}
window.oncontextmenu=e=>e.preventDefault()
view.onmousedown=e=>{
 if(e.button===1)e.preventDefault?.() // middle click punches; no browser autoscroll
 if(state!=='play')return
 if(!document.pointerLockElement){
  if(e.button===0)capture()
  if(dragLook&&e.button===0)return
 }
 if(e.button===0){if(!me.alive&&mode==='de')spectate(true);else mouse.fire=true}
 if(e.button===1)mouse.punch=true
 if(e.button===2)mouse.aim=true
}
window.onmouseup=e=>{if(!e.button)mouse.fire=false;else if(e.button===1)mouse.punch=false;else if(e.button===2)mouse.aim=false}
window.onmousemove=e=>{
 if(state!=='play'||!me.alive||(!document.pointerLockElement&&!(dragLook&&(e.buttons&1))))return
 const sens=.0024*cam.fov/BASE_FOV
 me.yaw+=(e.movementX||0)*sens;me.pitch=clamp(me.pitch-(e.movementY||0)*sens,-1.4,1.4)
}
// Trackpads fire dozens of small wheel events per flick: accumulate, switch one slot per notch, then cool down.
let wheelAcc=0,wheelT=0
window.onwheel=e=>{
 if(state!=='play'||!me.alive)return
 const now=performance.now()
 if(now-wheelT<180){wheelT=now;wheelAcc=0;return} // keeps extending while a trackpad's momentum tail is still arriving
 wheelAcc+=e.deltaMode?e.deltaY*40:e.deltaY
 if(Math.abs(wheelAcc)<60)return
 const dir=Math.sign(wheelAcc);wheelAcc=0;wheelT=now
 cycleSlot(dir)
}
window.onpointerdown=initAudio
window.onkeydown=e=>{
 initAudio()
 if(state!=='play')return
 const k=e.code
 if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault?.()
 if(k==='Escape')return pause()
 keys[k]=true
 if(e.repeat)return
 const digit=/^Digit([1-9])$/.exec(k)?.[1]
 if(digit&&shopOpen())return shop(+digit-1)
 if(!me.alive)return
 if(digit)equip(me,SLOTS[digit-1])
 // E toggles the shop in the spawn room, where there is nothing to plant or defuse.
 if(k==='KeyE'&&canBuy()&&inSpawn())buyOpen=!buyOpen
 if(k==='KeyG'&&me.weapons.nades.length&&me.cd<=0&&!(me.punchT>0)){toss(me,me.weapons.nades[0]);me.cd=.6}
 const streak={KeyZ:3,KeyX:5,KeyV:7}[k]
 if(streak)deploy(streak)
}
window.onkeyup=e=>keys[e.code]=false
// ?debug in the URL exposes live state for browser checks (screenshots, teleporting the camera); off by default.
if(/[?&]debug\b/.test(globalThis.location?.search??""))window.KD={get me(){return me},get level(){return level},get players(){return players},
 get mode(){return mode},set mode(m){mode=m},get obj(){return obj},get plane(){return plane},get planes(){return planes},get traps(){return traps},get radar(){return radar},set radar(v){radar=v},get scores(){return scores},deploy,get toys(){return toys},get band(){return band},get bomb(){return bomb},get state(){return state},set state(s){state=s},cam,renderer,scene,mouse,keys:()=>keys,get vm(){return vm},finish,get world(){return world},get autoInfo(){return autoInfo},get touch(){return touch}}
let last=performance.now(),acc=0
function loop(now){
 const dt=Math.min(.1,(now-last)/1000);last=now
 const open=state==='play'&&shopOpen()
 touch.setMode(state!=='play'?'off':open?(mode==='de'?'shop':'pick'):'play')
 if(open&&mode!=='de'&&touch.active){const ic=loadoutIcons(me.color)
  touch.setPick(LOADOUTS.map(id=>({name:WEAPONS[id].name,img:ic[id]||null,owned:me.loadout===id})))}
 if(state==='play')touchContext()
 if(state==='play'){
  if(me.alive){
   me.yaw+=((+!!keys.ArrowRight)-(+!!keys.ArrowLeft))*dt*2.5
   me.pitch=clamp(me.pitch+((+!!keys.ArrowUp)-(+!!keys.ArrowDown))*dt*1.6,-1.4,1.4)
  }
  for(acc+=dt;acc>=DT&&state==='play';acc-=DT){for(const p of players)p.prev=[p.x,p.y,p.z];tick(DT)}
 }else acc=0
 draw(now/1000,dt,acc/DT);requestAnimationFrame(loop)
}
loop(last)
