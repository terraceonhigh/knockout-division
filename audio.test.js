import test from 'node:test'
import assert from 'node:assert/strict'
import {spatial} from './spatial.js'
import {createSound} from './audio.js'
import {cues} from './cues.js'

test('position follows listener heading, distance and obstacles',()=>{
 const listener={x:0,z:0,yaw:0}
 const mix=(x,z,open=true)=>spatial(listener,{x,z},()=>open)
 assert.ok(mix(-3,0).pan<0&&mix(3,0).pan>0)
 assert.ok(mix(0,3).cutoff<mix(0,-3).cutoff)
 assert.ok(mix(3,0,false).gain<mix(3,0).gain)
 assert.ok(mix(3,0,false).cutoff<mix(3,0).cutoff)
 assert.ok(mix(20,0).gain<mix(3,0).gain)
 assert.equal(mix(35,0),null)
 listener.yaw=Math.PI/2
 assert.ok(mix(0,3).pan>.9)
})

test('all game sounds render audible finite samples and reuse buffers',()=>{
 const node=()=>({connect(next){return next},disconnect(){}})
 const buffers=[]
 const ctx={
  sampleRate:44100,currentTime:0,
  createBuffer(_,length){
   const pcm=new Float32Array(length);buffers.push(pcm)
   return {getChannelData:()=>pcm}
  },
  createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}}),
  createGain:()=>({...node(),gain:{}}),
  createBiquadFilter:()=>({...node(),Q:{},frequency:{}}),
  createStereoPanner:()=>({...node(),pan:{}}),
  createBufferSource:()=>({...node(),start(){this.onended()}})
 }
 const play=createSound(ctx)
 for(const name of Object.keys(cues)){
  play(name);play(name)
  const data=buffers.at(-1)
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1),name)
  assert.ok(data.some(x=>Math.abs(x)>.01),name)
 }
 assert.equal(buffers.length,Object.keys(cues).length)
})
