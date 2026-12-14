// The rule-based map generator (mapgen.js, the menu's Random map). Headless harness runs of every mode on generated
// maps live with the other maps' in level/bots/modes/toys/look.test.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from './level.js'
import {generate,validate,arrive} from './mapgen.js'
import {path} from './toys.js'

const SEEDS=Array.from({length:50},(_,i)=>String(i))
const c=a=>({x:(a.x0+a.x1)/2,y:a.y,z:(a.z0+a.z1)/2})
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e
const gens=new Map()
const gen=s=>{if(!gens.has(s)){const g=generate(s);gens.set(s,{g,L:compile(g)})}return gens.get(s)}

test('every seed gives a valid map: tags, connectivity, timings, spawn sight, tour (validate)',()=>{
 for(const s of SEEDS){
  const {g,L}=gen(s)
  assert.equal(validate(L,g.tour),null,`seed ${s}`)
  for(const t of ['spawn0','spawn1','mid','siteA','siteB'])assert.equal(L.areas.filter(a=>a.tag===t).length,1,`seed ${s} ${t}`)
  for(const t of [0,1])assert.equal(L.areas.filter(a=>a.tdm===t).length,2,`seed ${s}: two side rooms for team ${t}`)
  // Spawns are tagged rooms: team 0 on the +z half, team 1 (the DE defenders) and both sites on the -z half.
  assert.ok(L.areas.find(a=>a.tag==='spawn0').z0>0&&L.areas.find(a=>a.tag==='spawn1').z1<0)
  for(const x of L.sites)assert.ok(x.z<0,`seed ${s} site ${x.name} on the defenders' half`)
  assert.ok(L.sites[0].x<0&&L.sites[1].x>0,'A west, B east')
  assert.ok(g.tourStart>=0&&g.tourStart<path(g.tour).total)
  // Band Hill starts where both teams, running from their spawns, reach the moving hill together.
  const P=path(g.tour),[a0,a1]=[0,1].map(t=>arrive(L,P,g.tourStart,L.spawnPoints(t)))
  assert.ok(Math.abs(a0-a1)<.3,`seed ${s}: hill reached at ${a0.toFixed(2)} vs ${a1.toFixed(2)} s`)
 }
})

test('maps are mirror images across z=0: rooms, doorways, props, the tour and path lengths',()=>{
 for(const s of SEEDS){
  const {g,L}=gen(s),m=a=>`${a.x0},${-a.z1},${a.x1},${-a.z0}`
  const boxes=new Set(g.areas.map(a=>`${a.x0},${a.z0},${a.x1},${a.z1}`))
  for(const a of g.areas)assert.ok(boxes.has(m(a)),`seed ${s}: ${a.id} has no mirror`)
  const doors=new Set(g.links.map(l=>`${Math.min(l.x0,l.x1)},${Math.min(l.z0,l.z1)},${Math.max(l.x0,l.x1)},${Math.max(l.z0,l.z1)}`))
  for(const l of g.links)assert.ok(doors.has(`${Math.min(l.x0,l.x1)},${-Math.max(l.z0,l.z1)},${Math.max(l.x0,l.x1)},${-Math.min(l.z0,l.z1)}`),`seed ${s}: door ${l.a}-${l.b}`)
  const props=new Set(g.props.map(p=>`${p.kind},${p.x},${p.z},${p.w},${p.d}`))
  for(const p of g.props)assert.ok(props.has(`${p.kind},${p.x},${-p.z},${p.w},${p.d}`),`seed ${s}: prop ${p.kind}`)
  // The tour spends as long on each half.
  let half=[0,0]
  const P=path(g.tour),o={}
  for(let d=0;d<P.total;d+=.25){P.at(d,o);if(Math.abs(o.z)>.01)half[o.z>0?0:1]+=.25}
  assert.ok(Math.abs(half[0]-half[1])<1,`seed ${s}: tour ${half}`)
  // Each team runs as far to a room as the other team runs to its mirror.
  const sp=[0,1].map(t=>c(L.areas.find(a=>a.tag==='spawn'+t)))
  for(const a of L.areas.filter((_,i)=>i%3===0)){
   const b=c(a),d0=L.pathLength(sp[0],b),d1=L.pathLength(sp[1],{...b,z:-b.z})
   assert.ok(near(d0,d1,.5),`seed ${s} ${a.id}: ${d0.toFixed(2)} vs ${d1.toFixed(2)}`)
  }
 }
})

test('no site sees into the junctions or mid: attackers gather out of sight and fight at the lanes',()=>{
 const grid=(L,a,st,y)=>{const r=[];for(let x=a.x0+.5;x<a.x1;x+=st)for(let z=a.z0+.5;z<a.z1;z+=st)if(L.areaAt(x,a.y+.5,z)===a)r.push({x,y:a.y+y,z});return r}
 for(const s of SEEDS.slice(0,12)){
  const {L}=gen(s),far=L.areas.filter(a=>/^(spoke|mid$)/.test(a.id)).flatMap(a=>grid(L,a,1.5,1.2))
  for(const x of L.sites){
   const eye=grid(L,x.area,1.5,1.5),seen=far.filter(p=>eye.some(q=>L.clear(q,p)))
   assert.equal(seen.length,0,`seed ${s}: site ${x.name} sees ${seen.slice(0,3).map(p=>L.callout(p.x,p.y,p.z)).join(', ')}`)
  }
 }
})

test('the same seed gives the same map; different seeds differ; any string seeds',()=>{
 for(const s of ['0','17','0427','hello'])assert.deepEqual(generate(s),generate(s))
 assert.deepEqual(generate(7),generate('7'))
 assert.notDeepEqual(generate('1').areas,generate('2').areas)
 const themes=new Set(SEEDS.map(s=>gen(s).g.theme));assert.deepEqual([...themes].sort(),['toybox','yard'])
})

test('the fixed fallback layout (no draws left) is valid too',()=>{
 const g=generate('fallback',0),L=compile(g)
 assert.equal(g.attempts,1);assert.equal(validate(L,g.tour),null)
})

test('maps differ in more than size: landmarks, decks, closed side doors; no seed falls back to the fixed layout',()=>{
 const kinds=new Set(),lm=['keep','carpark','teapot','rocket','hosetower','trex-skull','garage','castletower','ship']
 let decks=0,closed=0
 for(const s of SEEDS){
  const {g}=gen(s)
  assert.ok(g.attempts<=80,`seed ${s} fell back (${g.attempts} draws)`)
  for(const p of g.props)if(lm.includes(p.kind))kinds.add(p.kind)
  if(g.areas.some(a=>a.id.startsWith('deck')))decks++
  if(g.areas.some(a=>a.id==='siteWs')&&!g.links.some(l=>l.a==='sideWs'&&l.b==='siteWs'))closed++
 }
 assert.ok(kinds.size>=6,`only ${[...kinds]} landmarks over ${SEEDS.length} seeds`)
 assert.ok(decks>=4&&closed>=5,`decks ${decks}, closed side doors ${closed}`)
})
