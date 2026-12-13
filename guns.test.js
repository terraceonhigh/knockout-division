import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './vendor/three.js'
import {makeGun,GUNS,ACCENTS} from './robots.js'
// Gun-model contract: what makeViewModel and animateRobot rely on, plus the one-accent-per-gun palette.
const verts=(g,f)=>{g.updateMatrixWorld(true);const v=new T.Vector3();g.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)f(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))})}
for(const color of [0x197cff,0xf23222])test('gun models keep their contract, colour '+color.toString(16),()=>{
 for(const id of GUNS){
  const gun=makeGun(T,id,color)
  let tris=0;gun.group.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3})
  assert.ok(tris<5000,`${id}: ${tris} triangles (fill+ink)`)
  const box=new T.Box3().setFromObject(gun.group)
  assert.ok(Math.abs(box.min.z-gun.muzzle)<.03,`${id}: muzzle ${gun.muzzle} vs front ${box.min.z.toFixed(3)}`)
  assert.ok(box.max.z<.5&&box.min.y>-.3,`${id}: stock and grip stay near the hand`)
  // Aiming down sights puts the crosshair at gun-local y = .055 - ads: nothing on the rear half may rise above it.
  if(!gun.scope){let top=-1;verts(gun.group,v=>{if(v.z>gun.muzzle/2)top=Math.max(top,v.y)});assert.ok(top<.055-gun.ads,`${id}: sights ${top.toFixed(3)} above the ADS line ${(.055-gun.ads).toFixed(3)}`)}
 }
 assert.deepEqual(Object.keys(makeGun(T,'buzzer',color).parts),['fan'])
 assert.deepEqual(Object.keys(makeGun(T,'ratchet',color).parts),['slider'])
 assert.deepEqual(Object.keys(makeGun(T,'clapper',color).parts),['pump'])
})
test('every gun has its own accent, clear of the team tints, the orange tips and the old shared purple',()=>{
 // CIE Lab distance (ΔE76): roughly, 2 is a just-noticeable step and 30+ reads as a different colour at a glance.
 const lab=c=>{const [x,y,z]=new T.Color(c).toArray().reduce((m,v,i)=>m.map((s,k)=>s+v*[[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]][i][k]),[0,0,0]).map((v,k)=>v/[.95047,1,1.08883][k])
  const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;return [116*f(y)-16,500*(f(x)-f(y)),200*(f(y)-f(z))]}
 const dE=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]))
 const acc=GUNS.map(id=>ACCENTS[id])
 for(const [i,a] of acc.entries()){
  for(const b of acc.slice(i+1))assert.ok(dE(a,b)>30,`${a.toString(16)} vs ${b.toString(16)}: ${dE(a,b).toFixed(0)}`)
  for(const b of [0x197cff,0xf23222,0xff8a1f,0x9a52d0,0xff8fa8])assert.ok(dE(a,b)>35,`${a.toString(16)} too close to ${b.toString(16)}: ${dE(a,b).toFixed(0)}`)
 }
 // Stepped in lightness too, so they still differ in greyscale.
 const L=acc.map(c=>lab(c)[0]).sort((a,b)=>a-b)
 for(let i=1;i<L.length;i++)assert.ok(L[i]-L[i-1]>5,'lightness steps '+L.map(v=>v.toFixed(0)))
})
