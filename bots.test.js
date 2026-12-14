// Headless match sim: real level, physics, weapons and bots, with a minimal round/bomb/economy model.
// BOTS_DEBUG=1 node --test bots.test.js prints the stats of every sim.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from './level.js'
import {generate} from './mapgen.js'
import {maps as hand} from './maps.js'
import {step,separate} from './physics.js'
import {WEAPONS,gunNades,tickWeapon,fire,punch,absorb,throwNade,stepNade,blastDamage,flashAmount} from './weapons.js'
import {createAI,SKILLS} from './bots.js'
import {spawnFlip} from './modes.js'

const DEBUG=process.env.BOTS_DEBUG
// The hand-made maps plus two generated ones (the menu's Random map, mapgen.js).
const GEN=['gen7','gen19'],maps=[...hand,...GEN.map(id=>({id,name:id,graph:generate(id.slice(3))}))]
const rand=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const levels=new Map()
const lvl=id=>{if(!levels.has(id))levels.set(id,compile(maps.find(m=>m.id===id).graph));return levels.get(id)}
const PRICE={armor:650,kit:400}
const eye=p=>({x:p.x,y:p.y+1.55-.5*(p.crouch||0),z:p.z})
const yaw=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

function robot(id,team){
 return {id,name:'R'+id,team,bot:true,color:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,onGround:true,crouch:0,sliding:0,
  height:1.8,hp:100,armor:0,alive:true,dead:0,kills:0,deaths:0,streak:0,best:0,cash:800,kit:false,slot:'pistol',
  weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},cd:0,reload:0,cycle:0,
  recoil:{pitch:0,yaw:0},kick:0,firedT:9,hurtT:9,lastHurtBy:null,hasBomb:false,progress:0,input:{move:{x:0,z:0}}}
}

// World + tick. dt fixed; the harness plays the integrator's role (see bots.js header).
function sim({level,mode,seed=1,skill='contender',skill1=skill,n=10}){
 // skill1: team 1 gets its own AI (and skill) when it differs.
 const rng=rand(seed),ai=createAI({level,mode,skill,rng}),ai1=skill1===skill?ai:createAI({level,mode,skill:skill1,rng})
 const brainOf=t=>t===1?ai1:ai
 const players=[...Array(n)].map((_,i)=>robot(i,mode==='dm'?100+i:i<n/2?0:1))
 const st={shots:0,blind:0,hits:0,wall:0,stuck:0,stuckAt:[],kills:0,said:[],nades:0,thinkMs:0,ticks:0,fire:[]}
 const nades=[]
 const world={nades,level,mode,players,me:null,now:0,attack:0,round:0,roundTime:0,buyTime:0,heard:[],smokes:[],
  bomb:{carrier:null,x:0,y:0,z:0,dropped:false,planted:false,site:null,fuse:0,defuser:null},
  buy(p,id){
   const w=WEAPONS[id],price=w?w.price:PRICE[id]
   if(price==null||p.cash<price)return false
   if(w?.slot==='primary'){if(p.weapons.primary)return false;p.weapons.primary=id;p.ammo[id]={mag:w.mag,reserve:w.reserve}}
   else if(w?.slot==='nade'){const n=p.weapons.nades;if(n.length&&n[0]!==id||n.length>=2)return false;n.length=0;n.push(id,id)}
   else if(id==='armor'){if(p.armor>=100)return false;p.armor=100}
   else if(id==='kit'){if(p.kit||p.team===world.attack)return false;p.kit=true}
   else return false
   p.cash-=price;return true
  },
  throwNade(p,kind){
   const i=p.weapons.nades.indexOf(kind)
   if(i<0)return null
   p.weapons.nades.splice(i,1);st.nades++
   if(kind==='firecracker')st.fire.push({team:p.team,t:world.now,x:p.x,z:p.z,yaw:p.yaw||0})
   const n=throwNade(p,kind,level);nades.push(n);return n
  },
  say(t,msg){st.said.push(t+': '+msg);if(/save!$/.test(msg))world.saved=true;if(DEBUG>1)console.log(`  ${world.now.toFixed(1)} ${t===world.attack?'ATK':'DEF'} says "${msg}"`)}}
 const hear=(x,y,z,kind,team,id)=>world.heard.push({x,y,z,kind,team,id,t:world.now})
 const live=()=>players.filter(p=>p.alive)
 function kill(q,by){
  q.alive=false;q.hp=0;q.deaths++;q.dead=0;q.progress=0;st.kills++
  if(DEBUG>1&&by)console.log(`  ${world.now.toFixed(1)} ${by.team===world.attack?'ATK':'DEF'}${by.id} ${level.callout(by.x,by.y,by.z)} -> ${q.id} ${level.callout(q.x,q.y,q.z)} d=${dist(by,q).toFixed(1)} ${by.slot}`)
  if(by&&by!==q){by.kills++;if(world.mode==='de')st[by.team===world.attack?'atkK':'defK']=(st[by.team===world.attack?'atkK':'defK']||0)+1;by.cash=Math.min(9000,(by.cash||0)+150)}
  if(world.bomb.defuser===q.id)world.bomb.defuser=null
  if(q.hasBomb){q.hasBomb=false;Object.assign(world.bomb,{carrier:null,x:q.x,y:q.y,z:q.z,dropped:true})}
 }
 function hurt(q,dmg,by,weapon){
  if(!q.alive)return
  q.hp-=absorb(q,dmg,weapon);q.lastHurtBy=by.id;q.hurtT=0
  if(q.hp<=0)kill(q,by)
 }
 function spawn(p,pt){
  Object.assign(p,{x:pt.x,y:pt.y,z:pt.z,vx:0,vy:0,vz:0,hp:100,alive:true,dead:0,onGround:true,crouch:0,height:1.8,
   cd:0,reload:0,progress:0,blind:0,recoil:{pitch:0,yaw:0}})
  const c=level.bounds;p.yaw=Math.atan2((c.x0+c.x1)/2-p.x,p.z-(c.z0+c.z1)/2)
  p.input={move:{x:0,z:0},yaw:p.yaw,pitch:0}
  p.spawnT=world.now;p.anchor=null
 }
 function tick(dt){
  st.ticks++
  world.now+=dt
  world.heard=world.heard.filter(e=>world.now-e.t<1.2)
  world.smokes=world.smokes.filter(s=>s.until>world.now)
  const t0=performance.now()
  if(mode!=='dm')for(const t of [0,1])brainOf(t).team(t,world,dt)
  for(const p of players)if(p.bot)brainOf(p.team).think(p,world,dt)
  st.thinkMs+=performance.now()-t0
  // What the bot could see when it decided to pull the trigger (physics may move the corner after).
  for(const p of players){const tg=p.brain?.target;p.sawTarget=!!(tg&&tg.alive&&level.clear(p,tg))}
  if(world.buyTime>0){world.buyTime=Math.max(0,world.buyTime-dt);return}
  world.roundTime-=dt
  for(const p of live()){
   if(p.input.slot&&p.input.slot!==p.slot){p.slot=p.input.slot;p.reload=0;p.cycle=0;p.cd=Math.max(p.cd,.3)}
   p.blind=Math.max(0,(p.blind||0)-dt);p.hurtT+=dt
   for(const e of step(p,dt,level))if(e.type==='step'&&!e.soft||e.type==='land')hear(e.x,e.y,e.z,e.type,p.team,p.id)
  }
  separate(players,level)
  for(const p of live()){
   for(const e of tickWeapon(p,dt))if(e.type==='reload')hear(e.x,e.y,e.z,'reload',p.team,p.id)
   const r=p.input.punch?punch(p,level,players,rng):p.input.fire?fire(p,level,players,rng):null
   if(!r?.fired)continue
   st.shots++;if(p.bot&&!p.sawTarget)st.blind++
   hear(p.x,p.y+1.5,p.z,r.sound,p.team,p.id)
   for(const h of r.hits){
    st.hits++
    if(level.ray(eye(p),h.point)<.999)st.wall++
    hurt(h.target,h.dmg,p,r.weapon)
   }
  }
  for(const n of nades)for(const e of stepNade(n,dt,level)){
   if(e.type==='boom'){hear(e.x,e.y,e.z,'boom',n.team);for(const q of live())if(q.team!==n.team||q===n.owner){const d=blastDamage(e,q,level);if(d>0)hurt(q,d,n.owner,'firecracker')}}
   if(e.type==='flash')for(const q of live()){const f=flashAmount(e,q,level);if(f>.5)st[q.team===n.team?'teamFlash':'flashed']=(st[q.team===n.team?'teamFlash':'flashed']||0)+1;q.blind=Math.max(q.blind||0,3.5*f)}
   if(e.type==='smoke')world.smokes.push({x:e.x,y:e.y,z:e.z,r:e.radius,until:world.now+e.dur})
  }
  for(let i=nades.length;i--;)if(nades[i].done)nades.splice(i,1)
  // Stuck: wanting to move for 3 s without getting 0.5 m anywhere.
  for(const p of live()){
   const want=Math.hypot(p.input.move.x,p.input.move.z)>.3&&!p.input.use
   if(!want||!p.anchor||dist(p,p.anchor)>.5){p.anchor={x:p.x,y:p.y,z:p.z,t:world.now};continue}
   if(world.now-p.anchor.t>3){st.stuck++;st.stuckAt.push(`${p.id}@${level.callout(p.x,p.y,p.z)} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);p.anchor=null}
  }
 }
 return {world,players,st,tick,spawn,kill,live,ai}
}

// ---- DE: rounds with buy time, bomb, plant/defuse, economy, side swap after 6 ----
function playDE(map,{seed=1,rounds=12,skill='contender',dt=1/30,level=lvl(map)}={}){
 const s=sim({level,mode:'de',seed,skill}),{world,players,st}=s,rng=rand(seed*7+1)
 const out={map,rounds:[],plants:0,atkWins:0,rot:{conv:0,total:0}}
 for(let r=0;r<rounds;r++){
  const attack=r<rounds/2?0:1
  if(r===rounds/2)for(const p of players)Object.assign(p,{cash:800,weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},armor:0,kit:false,alive:false})
  world.attack=attack;world.round++;world.buyTime=3;world.roundTime=100
  Object.assign(world.bomb,{carrier:null,dropped:false,planted:false,site:null,fuse:0,defuser:null})
  for(const side of ['attack','defend']){
   const team=side==='attack'?attack:1-attack,pts=level.spawnPoints(side)
   players.filter(p=>p.team===team).forEach((p,i)=>{
    if(!p.alive)Object.assign(p,{weapons:{pistol:'popper',primary:null,nades:[]},ammo:{popper:{mag:12,reserve:36}},armor:0,kit:false})
    else for(const a of Object.values(p.ammo))a.mag=Math.min(a.mag+a.reserve,WEAPONS[Object.keys(p.ammo).find(k=>p.ammo[k]===a)].mag)
    s.spawn(p,pts[i%pts.length]);p.hasBomb=false;p.slot=p.weapons.primary?'primary':'pistol'
   })
  }
  const atk=players.filter(p=>p.team===attack),carrier=atk[Math.floor(rng()*atk.length)]
  carrier.hasBomb=true;world.bomb.carrier=carrier.id
  let win=null,why='',plantAt=null,rotCheck=null
  world.saved=false
  while(win==null){
   s.tick(dt)
   const B=world.bomb
   if(B.carrier!=null){const c=players[B.carrier];if(c.alive)Object.assign(B,{x:c.x,y:c.y,z:c.z})}
   for(const p of s.live()){
    if(p.team===attack&&B.dropped&&!B.planted&&dist(p,B)<1.3){p.hasBomb=true;B.dropped=false;B.carrier=p.id}
    if(p.team===attack&&p.hasBomb&&!B.planted){
     const site=level.sites.find(t=>Math.hypot(p.x-t.x,p.z-t.z)<t.r&&Math.abs(p.y-t.y)<1.5)
     if(site&&p.input.use&&p.onGround){
      if(!p.progress)s.world.heard.push({x:p.x,y:p.y,z:p.z,kind:'plant',team:p.team,id:p.id,t:world.now})
      p.progress+=dt
      if(p.progress>=3.2){
       Object.assign(B,{planted:true,site:site.name,fuse:40,x:p.x,y:p.y,z:p.z,carrier:null});p.hasBomb=false;p.progress=0
       out.plants++;plantAt=world.now
       rotCheck=s.live().filter(q=>q.team!==attack).map(q=>({q,d:level.pathLength(q,B),n:null,t:0}))
      }
     }else p.progress=0
    }
    if(p.team!==attack&&B.planted){
     if(p.input.use&&dist(p,B)<1.6&&(B.defuser==null||B.defuser===p.id)){if(!p.progress)world.heard.push({x:p.x,y:p.y,z:p.z,kind:'defuse',team:p.team,id:p.id,t:world.now});p.progress+=dt;B.defuser=p.id
      if(p.progress>=(p.kit?3.5:7)){win=1-attack;why='defuse'}}
     else{p.progress=0;if(B.defuser===p.id)B.defuser=null}
    }
   }
   // Rotation: each defender's path distance to the bomb, last sampled alive within 10 s of the plant.
   if(rotCheck&&Math.round((world.now-plantAt)/dt)%15===0)for(const c of rotCheck)if(c.q.alive){c.n=level.pathLength(c.q,B);c.t=world.now-plantAt}
   if(B.planted&&(B.fuse-=dt)<=0){win=attack;why='bomb';for(const q of s.live())if(dist(q,B)<9)s.kill(q,null)}
   const alive=t=>s.live().some(p=>p.team===t)
   if(win==null&&!alive(1-attack)){win=attack;why='elim'}
   if(win==null&&!alive(attack)&&!B.planted){win=1-attack;why='elim'}
   if(win==null&&world.roundTime<=0&&!B.planted){win=1-attack;why='time'}
   if(rotCheck&&(win!=null||world.now-plantAt>=10)){
    // Converged: closer along the path, or already on site. Needs >= 2 s of observation. A hopeless retake
    // (1v3, 2v4, no time) saves on purpose, walking away: those rounds don't count.
    if(!world.saved)for(const {d,n,t} of rotCheck)if(t>=2){out.rot.total++;if(n<d-2||n<8)out.rot.conv++}
    rotCheck=null
   }
  }
  for(const p of players)p.cash=Math.min(9000,p.cash+(p.team===win?2400:p.alive?0:800)+(p.team===attack&&world.bomb.planted?300:0))
  if(win===attack)out.atkWins++
  world.lastWin=win
  // Per-play results (the attackers' plan) and whether a fake moved the defenders toward the fake site.
  const apl=s.ai.plan(attack),dpl=s.ai.plan(1-attack)
  if(apl?.play){const q=(st.plays||={})[apl.play]||={n:0,plant:0,win:0,moved:0};q.n++;q.plant+=plantAt!=null;q.win+=win===attack
   if(apl.play==='fake'&&dpl?.rotTo===(apl.site^1))q.moved++}
  out.rounds.push({attack,win:win===attack?'atk':'def',why,t:+(100-world.roundTime).toFixed(1),plant:plantAt!=null})
 }
 Object.assign(out,{st:s.st,players:s.players})
 if(DEBUG)console.log(map,JSON.stringify({plants:out.plants,atkWins:out.atkWins,rot:out.rot,rounds:out.rounds.map(r=>`${r.win}:${r.why}@${r.t}${r.plant?'P':''}`),
  atkK:s.st.atkK,defK:s.st.defK,flashed:s.st.flashed,teamFlash:s.st.teamFlash,shots:s.st.shots,blind:s.st.blind,hits:s.st.hits,wall:s.st.wall,stuck:s.st.stuckAt,nades:s.st.nades,msPerTick:(s.st.thinkMs/s.st.ticks).toFixed(3)}),'\n',s.st.said.slice(0,30).join(' | '))
 return out
}

// ---- TDM / DM: respawns, a fixed duration ----
function playFFA(map,mode,{seed=1,secs=120,dt=1/30,skill='contender',skill1=skill}={}){
 const level=lvl(map),s=sim({level,mode,seed,skill,skill1}),{world,players,st}=s
 const F=mode==='tdm'?spawnFlip(level):null,pts=t=>level.spawnPoints(mode==='dm'?'dm':F?F.side(t):t)
 const far=p=>{const ps=pts(p.team);return ps.reduce((a,b)=>{const m=q=>Math.min(...s.live().filter(o=>o.team!==p.team).map(o=>dist(o,q)),99);return m(b)>m(a)?b:a})}
 for(const p of players){p.weapons.primary='buzzer';p.weapons.nades=gunNades('buzzer');p.ammo.buzzer={mag:28,reserve:112};p.slot='primary';s.spawn(p,mode==='dm'?far(p):pts(p.team)[p.id%5])}
 const near=[]
 while(world.now<secs){
  s.tick(dt);if(F?.tick(players,dt))st.flips=(st.flips||0)+1
  for(const p of players)if(!p.alive&&(p.dead+=dt)>3){s.spawn(p,mode==='dm'?far(p):pts(p.team)[p.id%5]);p.weapons.nades=gunNades('buzzer');p.ammo.buzzer={mag:28,reserve:112};p.ammo.popper={mag:12,reserve:36}}
  if(mode==='tdm'&&Math.round(world.now/dt)%30===0)for(const p of s.live())if(world.now-p.spawnT>5){
   const m=Math.min(...s.live().filter(q=>q!==p&&q.team===p.team).map(q=>dist(p,q)))
   if(m<Infinity)near.push(m)
  }
 }
 const mean=near.reduce((a,b)=>a+b,0)/Math.max(1,near.length)
 if(DEBUG)console.log(map,mode,JSON.stringify({kills:players.map(p=>p.kills),mean:mean.toFixed(1),shots:st.shots,hits:st.hits,wall:st.wall,blind:st.blind,stuck:st.stuckAt,msPerTick:(st.thinkMs/st.ticks).toFixed(3)}))
 return {players,st,mean}
}

// ---------------- tests ----------------
const de={}
const deRun=map=>de[map]||=[playDE(map,{seed:11}),playDE(map,{seed:29})]

for(const map of ['toybox','yard','bunk','park','factory','town',...GEN]){
 test(`DE ${map}: attackers plant in a healthy share of 5v5 rounds`,()=>{
  const r=deRun(map),plants=r.reduce((s,o)=>s+o.plants,0),rounds=r.reduce((s,o)=>s+o.rounds.length,0)
  // Generated maps: over seeds 1-11 and 19 attackers plant in about 36% of rounds and win about 45%, but single 12-round
  // matches swing from a sweep to a whitewash (4/24 to 11/24 plants per map).
  assert.ok(plants/rounds>=(GEN.includes(map)?.15:.4),`${plants}/${rounds} plants`)
 })
 test(`DE ${map}: defenders converge on the planted site within 10 s`,()=>{
  const r=deRun(map),conv=r.reduce((s,o)=>s+o.rot.conv,0),total=r.reduce((s,o)=>s+o.rot.total,0)
  assert.ok(total>=(GEN.includes(map)?1:4),`only ${total} defenders observed after plants`)
  assert.ok(conv/total>.6,`${conv}/${total} converged`)
 })
 // Pooled over both matches: one match's economy can snowball (a lost pistol round, then a broke team).
 test(`DE ${map}: both sides win rounds (no side above 90% over 24)`,()=>{
  const r=deRun(map),n=r.reduce((s,o)=>s+o.rounds.length,0),w=r.reduce((s,o)=>s+o.atkWins,0)
  assert.ok(w>=n*.1&&w<=n*.9,`attack won ${w}/${n}`)
 })
 test(`DE ${map}: no stuck bots, no shots through walls or without a visible target`,()=>{
  for(const {st} of deRun(map)){
   assert.equal(st.stuck,0,st.stuckAt.join('; '))
   assert.equal(st.wall,0)
   assert.ok(st.shots>50,'bots fight')
   assert.equal(st.blind,0,'every trigger pull has a visible target')
  }
 })
}

for(const map of ['toybox','yard','bunk','park','factory','town',...GEN]){
 test(`TDM ${map}: bots move in groups and trade`,()=>{
  const {mean,st,players}=playFFA(map,'tdm',{seed:5,secs:90})
  assert.ok(mean<11,`mean nearest-teammate distance ${mean.toFixed(1)} m`)
  assert.equal(st.stuck,0,st.stuckAt.join('; '))
  assert.equal(st.wall,0)
  for(const t of [0,1])assert.ok(players.filter(p=>p.team===t).reduce((s,p)=>s+p.kills,0)>3)
 })
 test(`DM ${map}: most bots score`,()=>{
  const {players,st}=playFFA(map,'dm',{seed:3,secs:150})
  assert.ok(players.filter(p=>p.kills>0).length>=8,players.map(p=>p.kills).join(','))
  assert.equal(st.stuck,0,st.stuckAt.join('; '))
  assert.equal(st.wall,0)
 })
}

test('more generated arenas: DE and DM run without errors',()=>{
 for(const seed of [3,8]){
  const o=playDE(null,{level:compile(generate(seed)),rounds:2,seed})
  assert.equal(o.rounds.length,2)
 }
 const level=compile(generate(4)),s=sim({level,mode:'dm',seed:2})
 s.players.forEach((p,i)=>s.spawn(p,level.spawnPoints('dm')[i*3%level.spawnPoints('dm').length]))
 for(let i=0;i<600;i++)s.tick(1/30)
 assert.ok(s.st.shots>0)
})

test('skill presets scale reaction, aim error, turn speed, utility and discipline',()=>{
 const [r,c,h]=['rookie','contender','champion'].map(k=>SKILLS[k])
 for(const k of ['react','err'])assert.ok(r[k]>c[k]&&c[k]>h[k],k)
 for(const k of ['turn','util','disc','track'])assert.ok(r[k]<c[k]&&c[k]<h[k],k)
})

test('skill matters: a champion squad outguns a rookie squad in TDM',()=>{
 let champ=0,rook=0
 for(const map of ['toybox','yard']){
  const {players}=playFFA(map,'tdm',{seed:7,secs:60,skill:'champion',skill1:'rookie'})
  for(const p of players)p.team?rook+=p.kills:champ+=p.kills
 }
 assert.ok(champ>rook*1.5,`champion ${champ} vs rookie ${rook} kills`)
})

test('no wallhacks: a bot does not target an enemy behind a wall, and does once in sight',()=>{
 const level=lvl('toybox'),s=sim({level,mode:'tdm',n:2})
 const [a,b]=s.players
 b.bot=false
 // Crayon Plaza vs Pencil Case: solid walls between, facing straight at it.
 s.spawn(a,{x:0,y:0,z:-4});s.spawn(b,{x:-5,y:0,z:-40})
 for(let i=0;i<60;i++){a.yaw=yaw(a,b);s.tick(1/30);assert.equal(a.brain.target,null)}
 s.spawn(a,{x:0,y:0,z:-4});s.spawn(b,{x:0,y:0,z:-7.5})
 for(let i=0;i<10;i++)s.tick(1/30)
 assert.equal(a.brain.target,b)
})

test('no standoffs: two DM buzzer bots 36 m apart down a lane shoot or close in',()=>{
 const level=lvl('toybox'),s=sim({level,mode:'dm',n:2,skill:'champion'})
 const [a,b]=s.players
 for(const p of s.players){p.weapons.primary='buzzer';p.ammo.buzzer={mag:28,reserve:112};p.slot='primary'}
 // Alphabet Alley, end to end: hip spread is too wide at this range, scoped spread is not.
 s.spawn(a,{x:-30,y:0,z:30});s.spawn(b,{x:-30,y:0,z:-6})
 a.yaw=yaw(a,b);b.yaw=yaw(b,a)
 const a0={x:a.x,z:a.z},b0={x:b.x,z:b.z}
 for(let i=0;i<120;i++)s.tick(1/30)
 const moved=Math.hypot(a.x-a0.x,a.z-a0.z)+Math.hypot(b.x-b0.x,b.z-b0.z)
 assert.ok(s.st.shots>0,`no shots in 4 s (moved ${moved.toFixed(1)} m)`)
})

test('semi-auto weapons release the trigger between shots',()=>{
 const level=lvl('toybox'),s=sim({level,mode:'tdm',n:2,skill:'champion'})
 const [a,b]=s.players
 s.spawn(a,{x:0,y:0,z:-2});s.spawn(b,{x:0,y:0,z:-10})
 a.yaw=0;b.hp=1e9
 b.bot=false
 let shots=0,held=0
 for(let i=0;i<120;i++){s.tick(1/30);if(a.input.fire)held++;shots=s.st.shots}
 assert.ok(shots>=4,`${shots} shots`)
 assert.ok(held<100,'fire toggles off')
})

test('per-tick AI cost stays low for 10 bots at 60 Hz',()=>{
 const s=sim({level:lvl('yard'),mode:'tdm',seed:9})
 const pts=t=>s.world.level.spawnPoints(t)
 for(const p of s.players)s.spawn(p,pts(p.team)[p.id%5])
 for(let i=0;i<60*20;i++)s.tick(1/60)
 const ms=s.st.thinkMs/s.st.ticks
 assert.ok(ms<1.5,`${ms.toFixed(3)} ms per tick`)
})

// Shared-intel stacking: two teammates lobbing firecrackers at the same contact within 2 s, from nearby, the same way.
const doubled=fire=>fire.filter((a,i)=>fire.some((b,j)=>j<i&&b.team===a.team&&a.t-b.t<2&&Math.hypot(a.x-b.x,a.z-b.z)<10&&Math.abs(Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)))<.5)).length
test('teammates call their firecrackers instead of stacking them on one contact',()=>{
 let n=0,d=0
 for(const map of ['toybox','yard','bunk','park','factory','town',...GEN]){
  const {st}=playFFA(map,'tdm',{seed:5,secs:90,skill:'champion'});n+=st.fire.length;d+=doubled(st.fire)
  const de=playDE(map,{seed:2,rounds:6,skill:"champion"}).st;n+=de.fire.length;d+=doubled(de.fire)
 }
 console.log('firecrackers',n,'doubled',d)
 assert.ok(n>10,`bots still throw firecrackers (${n})`)
 assert.ok(d<=n*.05,`${d} of ${n} firecrackers stacked on a teammate's`)
})


test('attackers vary their plays (exec, split, fake, default) and fakes pull defenders',()=>{
 const plays={}
 for(const [map,seed] of [['toybox',3],['park',4]]){
  const o=playDE(map,{seed,rounds:12,skill:'champion'})
  for(const [k,v] of Object.entries(o.st.plays||{})){const q=plays[k]||={n:0,win:0,moved:0};q.n+=v.n;q.win+=v.win;q.moved+=v.moved}
 }
 assert.ok(Object.keys(plays).length>=3,JSON.stringify(plays))
 for(const [k,v] of Object.entries(plays))if(v.n>=4)assert.ok(v.win>0,`${k} never wins: ${JSON.stringify(v)}`)
 if(plays.fake?.n>=2)assert.ok(plays.fake.moved>0,'no fake ever moved a defender rotation')
})

// ---- killstreaks: the harness stands in for main.js (deploy consumes the reward and records the call) ----
function streakSim(map,mode,seed=1){
 const s=sim({level:lvl(map),mode,seed}),{world,players}=s,calls=[]
 world.traps=[];world.planes=[]
 world.deploy=(p,at,aim)=>{
  if(mode==='de'||!p.alive||!p.rewards.includes(at))return false
  p.rewards.splice(p.rewards.indexOf(at),1);calls.push({p,at,aim,t:world.now,from:{x:p.x,z:p.z}})
  if(at===3)world.planes.push({team:p.team,owner:p,t:14})
  if(at===5)world.traps.push({kind:'jack',owner:p,x:p.x,y:p.y,z:p.z,t:60})
  return true
 }
 const pts=s.world.level.spawnPoints(mode==='dm'?'dm':0)
 players.forEach((p,i)=>{const q=level_spawn(world.level,mode,p,i);s.spawn(p,q);p.weapons.primary='buzzer';p.ammo.buzzer={mag:28,reserve:112};p.slot='primary'})
 return {...s,calls}
}
const level_spawn=(level,mode,p,i)=>{const ps=level.spawnPoints(mode==='dm'?'dm':p.team);return ps[i%ps.length]}

test('bots use earned killstreaks: a plane, a trap in a doorway, a glove at someone in front of them',()=>{
 for(const [mode,map] of [['tdm','toybox'],['dm','yard']]){
  const s=streakSim(map,mode,4)
  for(const p of s.players)p.rewards=[3,5,7]
  for(let n=0;n<30*150;n++){
   s.tick(1/30)
   for(const p of s.players)if(!p.alive&&(p.dead+=1/30)>3)s.spawn(p,level_spawn(s.world.level,mode,p,p.id))
  }
  const kinds=new Set(s.calls.map(c=>c.at))
  assert.deepEqual([...kinds].sort(),[3,5,7],`${mode}: ${[...kinds]}`)
  for(const c of s.calls.filter(c=>c.at===3))assert.ok(c.t>=1,'not the instant it was earned')
  for(const c of s.calls.filter(c=>c.at===7))assert.ok(c.aim&&Math.hypot(c.aim.x-c.from.x,c.aim.z-c.from.z)<24)
 }
})

test('bots never deploy in DE, and keep rewards when the world cannot deploy',()=>{
 const s=streakSim('toybox','de',2)
 for(const p of s.players)p.rewards=[3,5,7]
 s.world.buyTime=0
 for(let n=0;n<30*20;n++)s.tick(1/30)
 assert.equal(s.calls.length,0)
 const t=streakSim('toybox','tdm',2);delete t.world.deploy
 for(const p of t.players)p.rewards=[3];for(let n=0;n<30*20;n++)t.tick(1/30)
 assert.ok(t.players.every(p=>p.rewards.length===1))
})

test('a Paper Plane gives its team every enemy position (TDM squad intel) and the owner a target (DM)',()=>{
 const s=streakSim('toybox','tdm',3),{world,ai}=s
 for(const p of s.players)Object.assign(p,{alive:p.team===0||p.id===5}) // my team and one far enemy
 s.tick(1/30);const quiet=ai.intel(0)?.filter(e=>e.id===5).length||0
 world.planes.push({team:0,owner:s.players[0],t:14});s.tick(1/30)
 assert.ok(ai.intel(0).some(e=>e.id===5),'team 0 knows where 5 is');assert.ok(!ai.intel(1)?.some(e=>e.id!=null&&e.t>=world.now-.1&&e.id<5),'plane is team 0\'s only')
 assert.equal(quiet,0)
 const d=streakSim('yard','dm',3)
 for(const p of d.players)p.alive=p.id<3
 const me=d.players[1];d.world.planes.push({team:me.team,owner:me,t:14});d.tick(1/30);d.tick(1/30)
 assert.ok(me.brain.lkp&&me.brain.lkp.t>=0,'plane owner has a last-known position')
})

test('bots step around an enemy jack trap they have seen, and walk into one they never saw',()=>{
 const level=lvl('toybox')
 const run=(trap,smoke)=>{
  const s=sim({level,mode:'dm',seed:6,n:2}),{world,players}=s,p=players[1]
  players[0].alive=false
  const sp=level.spawnPoints('dm')[3];s.spawn(p,sp)
  if(trap)world.traps=[{kind:'jack',owner:{team:999},t:60,...trap}]
  if(smoke)world.smokes.push({x:trap.x,y:trap.y,z:trap.z,r:3,until:1e9})
  const path=[];let min=Infinity
  for(let n=0;n<30*8;n++){
   s.tick(1/30);if(n%30===0)path.push({x:p.x,y:p.y,z:p.z})
   if(trap){const d=dist(p,trap);if(d<min)min=d}
  }
  return {path,min}
 }
 const base=run(null)
 assert.ok(dist(base.path[0],base.path[4])>8,'the bot walks')
 const at=base.path[4],trap={x:at.x,y:at.y,z:at.z}
 const seen=run(trap),blind=run(trap,true)
 assert.ok(blind.min<1.8,'unseen trap: walked right into it ('+blind.min.toFixed(2)+')')
 assert.ok(seen.min>=1.8,'seen trap: stepped around it ('+seen.min.toFixed(2)+')')
})
