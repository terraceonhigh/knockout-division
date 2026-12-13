import test from 'node:test'
import assert from 'node:assert/strict'
import {arena} from './arena.js'
for(const de of [true,false])test(de?'DE routes':'DM routes',()=>{
 for(let i=0;i<100;i++){
  const a=arena(String(i),de)
  for(const goal of a.sites){
   assert.ok(a.floor.includes(goal))
   for(const t of a.floor)if(t!==goal)assert.ok(t.near.includes(a.next(t,goal)))
  }
 }
})
test('every passage can be walked in both directions and walls stop movement',()=>{
 for(const de of [true,false])for(let seed=0;seed<100;seed++){
  const a=arena(String(seed),de)
  for(const {x,z} of a.floor)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const p={x,z},target=a.tile(x+dx*4,z+dz*4)
   for(let step=0;step<16;step++)a.move(p,dx*.25,dz*.25)
   const moved=Math.hypot(p.x-x,p.z-z)
   if(target.solid)assert.ok(moved>1&&moved<2)
   else assert.equal(moved,4)
  }
 }
})
