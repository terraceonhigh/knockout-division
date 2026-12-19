import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ACTIONS,stickVector,isWide,layout,barHeight} from './touch-map.js'

test('every requested control drives an existing key, mouse button or game call', () => {
 // T's list: fire, ADS, jump, crouch, reload, swap (Q), punch (T), nade (G), interact (E, hold), buy (B), scores (Tab).
 const want={fire:{mouse:'fire'},aim:{mouse:'aim'},jump:{key:'Space'},crouch:{key:'KeyC'},reload:{key:'KeyR'},
  swap:{call:'swap'},punch:{mouse:'punch'},nade:{key:'KeyG'},use:{key:'KeyE'},buy:{call:'buy'},scores:{key:'Tab'},pause:{call:'pause'}}
 for(const [id,w] of Object.entries(want))for(const [k,v] of Object.entries(w))assert.equal(ACTIONS[id]?.[k],v,id+'.'+k)
 assert.equal(ACTIONS.crouch.toggle,true)
 assert.equal(ACTIONS.use.toggle,undefined) // E is held, like the key (planting and defusing need a hold)
 // The keys used are the ones main.js actually reads.
 const main=readFileSync(new URL('./main.js',import.meta.url),'utf8')
 for(const a of Object.values(ACTIONS))if(a.key)assert.ok(main.includes(a.key),a.key+' is read by main.js')
 for(const a of Object.values(ACTIONS))if(a.mouse)assert.ok(main.includes('mouse.'+a.mouse),'mouse.'+a.mouse)
})

test('stick: radial dead zone, smooth start, clamped', () => {
 assert.deepEqual(stickVector(0,0),{x:0,y:0})
 assert.deepEqual(stickVector(.19,0),{x:0,y:0})
 assert.deepEqual(stickVector(.12,.12),{x:0,y:0}) // |v|=.17: dead on the diagonal too (a square dead zone would pass this)
 const just=stickVector(.21,0)
 assert.ok(just.x>0&&just.x<.01,'starts from zero at the edge of the dead zone, no jump')
 const full=stickVector(3,4)
 assert.ok(Math.abs(Math.hypot(full.x,full.y)-1)<1e-9,'clamped to length 1')
 assert.ok(Math.abs(full.x/full.y-3/4)<1e-9,'direction kept')
 const half=stickVector(.6,0)
 assert.ok(half.x>0&&half.x<.5,'curve: half throw is gentler than linear')
 let last=0
 for(let m=.2;m<=1;m+=.05){const v=stickVector(0,m).y;assert.ok(v>=last);last=v}
})

const inside=(c,r)=>c.x>=r.x&&c.x<=r.x+r.w&&c.y>=r.y&&c.y<=r.y+r.h

for(const [w,h,kind] of [[390,844,'tall'],[844,390,'wide'],[820,1180,'tall'],[1180,820,'wide'],[360,740,'tall'],[740,360,'wide']]){
 test(`layout ${w}x${h}`, () => {
  assert.equal(isWide(w,h),kind==='wide')
  const L=layout(w,h)
  assert.equal(L.kind,kind)
  assert.ok(L.view.w>0&&L.view.h>0)
  if(kind==='tall')assert.ok(L.view.h>=h*.5,'game keeps at least half the screen')
  else assert.ok(L.view.w>=w*.55,'game keeps most of the width')
  const ids=new Set(L.controls.map(c=>c.id))
  for(const id of [...Object.keys(ACTIONS),'stick'])assert.ok(ids.has(id),id+' placed')
  for(const c of L.controls){
   const hh=c.shape==='button'||c.shape==='stick'?c.d/2:barHeight(c.d)/2
   assert.ok(c.x-c.d/2>=-1&&c.x+c.d/2<=w+1&&c.y-hh>=-1&&c.y+hh<=h+1,c.id+' on screen')
   assert.ok(!inside(c,{x:L.view.x+1,y:L.view.y+1,w:L.view.w-2,h:L.view.h-2}),c.id+' not over the game view')
   if(c.shape==='button')assert.ok(c.d>=40,`${c.id} ${c.d.toFixed(0)} px: big enough for a thumb`)
  }
  // Round buttons and the stick don't overlap each other.
  const round=L.controls.filter(c=>c.shape==='button'||c.shape==='stick')
  for(let i=0;i<round.length;i++)for(let j=i+1;j<round.length;j++){
   const a=round[i],b=round[j]
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=(a.d+b.d)/2-.5,`${a.id} and ${b.id} overlap`)
  }
  for(const c of L.controls)if(c.shape!=='button'&&c.shape!=='stick')assert.ok(barHeight(c.d)>=28)
 })
}

test('build inlines nipplejs, so Knockout.html still works offline', () => {
 const build=readFileSync(new URL('./build.js',import.meta.url),'utf8')
 assert.match(build,/m\?js/,'build.js inlines .mjs imports')
 const main=readFileSync(new URL('./main.js',import.meta.url),'utf8')
 assert.match(main,/^import nipplejs from '\.\/vendor\/nipplejs-1\.0\.4\.mjs'$/m)
 assert.match(readFileSync(new URL('./vendor/nipplejs-VERSION.txt',import.meta.url),'utf8'),/1\.0\.4 \(MIT\)/)
})
