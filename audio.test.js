import test from 'node:test'
import assert from 'node:assert/strict'
import {spatial} from './spatial.js'
import {createSound,renderCue,renderLoop} from './audio.js'
import {cues,loops} from './cues.js'

// Minimal Web Audio stand-in. Sources record their buffer and end immediately unless looping.
function fakeContext(extra={}){
 const node=()=>({connect(next){return next},disconnect(){}}),param=()=>({value:0})
 const buffers=[],sources=[]
 const ctx={
  sampleRate:44100,currentTime:0,
  createBuffer(_,length){
   const pcm=new Float32Array(length);buffers.push(pcm)
   return {getChannelData:()=>pcm}
  },
  createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}}),
  createGain:()=>({...node(),gain:param()}),
  createBiquadFilter:()=>({...node(),Q:{},frequency:{}}),
  createStereoPanner:()=>({...node(),pan:{}}),
  createBufferSource(){
   const s={...node(),playbackRate:param(),start(){if(!this.loop)this.onended()},stop(){this.stopped=true}}
   sources.push(s);return s
  },
  ...extra
 }
 return {ctx,buffers,sources}
}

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

test('another floor behind a slab is quieter and darker; above and below are distinguishable',()=>{
 const listener={x:0,y:0,z:0,yaw:0}
 const mix=(y,open)=>spatial(listener,{x:3,y,z:-2},()=>open)
 const same=mix(0,false),up=mix(3.2,false),down=mix(-3.2,false)
 assert.ok(up.floor&&down.floor&&!same.floor)
 // Extra distance alone would barely change things; the slab must cost much more.
 assert.ok(up.gain<same.gain*.7&&down.gain<same.gain*.7)
 assert.ok(up.cutoff<same.cutoff*.6&&down.cutoff<same.cutoff*.6)
 assert.ok(up.cutoff>down.cutoff)
 // Seen across a stairwell: no slab penalty, only the height hint.
 assert.ok(mix(3.2,true).gain>up.gain*1.5)
 assert.ok(mix(1,false).gain>up.gain)
 // Straight overhead is centered.
 assert.ok(Math.abs(spatial(listener,{x:0,y:3.2,z:0},()=>false).pan)<.01)
 assert.ok(Number.isFinite(spatial(listener,{x:1,z:1},()=>true).gain))
})

const audible=(pcm,name)=>{
 assert.ok(pcm.length>0,name)
 assert.ok(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<1),name)
 assert.ok(pcm.some(x=>Math.abs(x)>.01),name)
}

test('all game sounds render audible finite samples and reuse buffers',()=>{
 const {ctx,buffers}=fakeContext()
 const play=createSound(ctx)
 for(const name of Object.keys(cues)){
  play(name);play(name)
  audible(buffers.at(-1),name)
 }
 assert.equal(buffers.length,Object.keys(cues).length)
})

test('every cue the game asks for exists',()=>{
 const need=['bell','boing','cheer','jump','slide','stepWood','stepGrass','stepPlastic','buzzer','longspring','firecracker','puff',
  'flash','bombPickup','bombDrop','bombBeep','defuseStart','nadePin','nadeBounce','headshot','killConfirm','roundStart','roundWin',
  'roundLose','buy','deny','punch','pistol','ratchet','shotgun','clack','latch','reload','ready','land','ko','hit','hurt']
 for(const n of need)assert.ok(Object.hasOwn(cues,n),n)
 assert.deepEqual(Object.keys(loops).sort(),['toybox','yard'])
 // Retired: footsteps come from allyStep and the surface steps, the bomb from bombBeep and urgent.
 assert.ok(!Object.hasOwn(cues,'step')&&!Object.hasOwn(cues,'tick'))
})

test('weapon cues are distinct from each other',()=>{
 const guns=['punch','pistol','buzzer','ratchet','shotgun','longspring']
 // Zero-crossing rate and length as a rough timbre/shape fingerprint.
 const print=name=>{const x=renderCue(name);let z=0;for(let i=1;i<x.length;i++)z+=(x[i-1]<0)!==(x[i]<0);return [z/x.length,x.length]}
 const prints=guns.map(print)
 for(let i=0;i<guns.length;i++)for(let j=i+1;j<guns.length;j++){
  const [a,b]=[prints[i],prints[j]]
  assert.ok(Math.abs(a[0]-b[0])>.004||Math.abs(a[1]-b[1])>2000,guns[i]+' vs '+guns[j])
 }
 assert.deepEqual(renderCue('pistol'),renderCue('pistol'))
})

// Energy in 1/6-octave bands (Goertzel over the first 4096 samples), as log levels.
const RATE=22050
const spectrum=x=>{
 const out=[]
 for(let f=80;f<8000;f*=2**(1/6)){
  const c=2*Math.cos(2*Math.PI*f/RATE);let a=0,b=0
  for(let i=0;i<Math.min(4096,x.length);i++){const s=x[i]+c*a-b;b=a;a=s}
  out.push(Math.log10(1e-9+a*a+b*b-c*a*b))
 }
 return out
}
const corr=(a,b)=>{
 const m=v=>v.reduce((s,x)=>s+x,0)/v.length,ma=m(a),mb=m(b)
 let s=0,sa=0,sb=0
 for(let i=0;i<a.length;i++){s+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2}
 return s/Math.sqrt(sa*sb)
}

test('the three quick guns have their own spectra, and the buzzer buzzes for the whole shot',()=>{
 const s=Object.fromEntries(['pistol','buzzer','ratchet'].map(n=>[n,spectrum(renderCue(n,RATE))]))
 assert.ok(corr(s.pistol,s.buzzer)<.72,'pistol vs buzzer')
 assert.ok(corr(s.pistol,s.ratchet)<.6,'pistol vs ratchet')
 assert.ok(corr(s.buzzer,s.ratchet)<.5,'buzzer vs ratchet')
 // At 75 ms per shot the tail must be nearly as loud as the head, or a burst pulses instead of buzzing.
 const x=renderCue('buzzer',RATE),third=Math.floor(x.length/3)
 const rms=(a,b)=>Math.sqrt(x.slice(a,b).reduce((s,v)=>s+v*v,0)/(b-a))
 assert.ok(rms(third,2*third)>rms(0,third)*.5)
 // Ratchet teeth: separate clicks, all done before the 'clack' at 0.12 s.
 assert.ok(renderCue('ratchet').length/44100<.12)
})

test('surface steps keep a low thud that survives a slab filter',()=>{
 // Energy below 300 Hz relative to the whole step.
 for(const n of ['stepWood','stepGrass','stepPlastic']){
  const b=spectrum(renderCue(n,RATE)).map(v=>10**v),low=b.slice(0,12).reduce((s,v)=>s+v,0),all=b.reduce((s,v)=>s+v,0)
  assert.ok(low/all>.2,n)
 }
 // Even behind and far, the muffled cutoff stays where those thuds are.
 const far=spatial({x:0,y:0,z:0,yaw:0},{x:0,y:-3.2,z:15},()=>false,18)
 assert.ok(far.cutoff>=350&&far.floor)
})

test('ambience loops are audible and seamless',()=>{
 for(const name of Object.keys(loops)){
  const x=renderLoop(name,22050)
  audible(x,name)
  assert.equal(x.length,Math.round(22050*loops[name].len))
  // The wrap step is no bigger than an ordinary step inside the loop.
  let step=0
  for(let i=1;i<x.length;i++)step=Math.max(step,Math.abs(x[i]-x[i-1]))
  assert.ok(Math.abs(x[0]-x.at(-1))<=step,name)
  assert.ok(Math.abs(x[0]-x.at(-1))<.03,name)
  // No level dip or bump around the seam.
  const rms=(a,b)=>{let s=0;for(let i=a;i<b;i++)s+=x[(i+x.length)%x.length]**2;return Math.sqrt(s/(b-a))}
  const w=Math.round(22050*.5),seam=rms(-w,w),mid=rms(x.length/2-w,x.length/2+w),all=rms(0,x.length)
  assert.ok(seam>all*.5&&seam<all*2,`${name} seam ${seam} vs ${all}`)
  assert.ok(mid>all*.3,name)
 }
})

test('loops play outside the voice pool and fade on stop',()=>{
 const {ctx,sources}=fakeContext()
 const play=createSound(ctx)
 const amb=play.loop('toybox',.4)
 const src=sources.at(-1)
 assert.ok(src.loop&&src.buffer)
 amb.set(.2)
 amb.stop();amb.stop()
 assert.ok(src.stopped)
 assert.ok(play.loop('nope'))
 const off=createSound(null)
 off('pistol');off.loop('yard').set(1);off.loop('yard').stop()
})

test('decoded samples override synth cues, with variants; missing decoder falls back to synth',async()=>{
 const decoded=[]
 const {ctx,sources}=fakeContext({decodeAudioData(data){
  const b={sample:new TextDecoder().decode(data)};decoded.push(b);return Promise.resolve(b)
 }})
 const b64=s=>Buffer.from(s).toString('base64')
 const play=createSound(ctx,{punch:[b64('punch-1'),b64('punch-2')],crowd:[b64('crowd')],toybox:[b64('room')]})
 await play.ready
 assert.equal(decoded.length,4)
 const seen=new Set()
 for(let i=0;i<40;i++){play('punch');seen.add(sources.at(-1).buffer.sample)}
 assert.deepEqual([...seen].sort(),['punch-1','punch-2'])
 play('crowd');assert.equal(sources.at(-1).buffer.sample,'crowd')
 play.loop('toybox');assert.equal(sources.at(-1).buffer.sample,'room')
 play('pistol');assert.ok(sources.at(-1).buffer.getChannelData)

 const plain=fakeContext(),synth=createSound(plain.ctx,{punch:[b64('x')]})
 await synth.ready
 synth('punch');assert.ok(plain.sources.at(-1).buffer.getChannelData)
 synth('crowd');assert.equal(plain.sources.length,1)

 // A file the decoder rejects is skipped, not fatal.
 const bad=fakeContext({decodeAudioData:()=>Promise.reject(Error('bad'))}),warn=console.warn
 console.warn=()=>{}
 try{const p=createSound(bad.ctx,{punch:[b64('x')]});await p.ready;p('punch');assert.ok(bad.sources.at(-1).buffer.getChannelData)}
 finally{console.warn=warn}
})
