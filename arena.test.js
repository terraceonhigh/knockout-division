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
