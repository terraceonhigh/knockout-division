import {cues,loops,hums,varied} from './cues.js'
import {samples as bundled} from './sounds.js'

// Seeded noise: the same cue always renders the same, in the game and in tools/render-cues.js.
const rng=seed=>()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
const hash=s=>[...s].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0
const TAU=2*Math.PI

// Mix one layer (see cues.js) into out, starting `shift` seconds later than its onset.
function mix(out,rate,[wave,start,end,duration,volume,delay=0,o={}],random,shift=0){
 const at=Math.round(rate*(delay+shift)),count=Math.round(rate*duration)
 const bed=o.bed?rate*o.bed:0,decay=o.decay??(bed?0:3.7)
 const attack=bed||Math.max(1,Math.min(count*.1,rate*(o.attack??.002)))
 const release=bed||Math.max(1,Math.min(count*.2,rate*(o.release??.009)))
 const f0=Math.max(1,start),glide=Math.log(Math.max(1,end)/f0)/count,q=o.q??.7,norm=Math.sqrt(q/.7)
 let phase=0,mod=0,low=0,band=0
 for(let i=0,j=at;i<count&&j<out.length;i++,j++){
  const t=i/rate
  let f=f0*Math.exp(glide*i)
  if(o.vib)f*=1+o.vib[1]*Math.sin(TAU*o.vib[0]*t)
  const step=Math.min(.42,f/rate)
  // Beds fade with equal power so the folded-over tail and head sum to a steady level.
  const edge=bed?Math.sin(Math.PI/2*Math.min(1,i/attack,(count-1-i)/release)):Math.min(1,i/attack,(count-1-i)/release)
  let env=edge*Math.exp(-decay*i/count)
  if(o.trem)env*=1-o.trem[1]*(.5+.5*Math.sin(TAU*o.trem[0]*t))
  let s
  if(wave==='noise'){
   // Swept state-variable bandpass gives each impact its material and pitch.
   const k=2*Math.sin(Math.PI*Math.min(.18,step))
   low+=k*band
   band+=k*(random()*2-1-low-q*band)
   s=band*norm
  }else{
   const p=o.fm?(phase+o.fm[1]*env*Math.sin(TAU*mod)/TAU+1)%1:phase
   s=wave==='triangle'?1-4*Math.abs(p-.5):wave==='square'?(p<.5?1:-1):wave==='sawtooth'?2*p-1:Math.sin(TAU*p)
   if(o.fm)mod=(mod+step*o.fm[0])%1
  }
  if(j>=0)out[j]+=volume*s*env
  phase=(phase+step)%1
 }
}
// Keep peaks under full scale without touching normal-level cues.
const limit=out=>{
 let peak=0
 for(const x of out)peak=Math.max(peak,Math.abs(x))
 if(peak>.95)for(let i=0;i<out.length;i++)out[i]*=.95/peak
 return out
}

// Biquad high-pass on a loop: one pass warms the filter state, the second writes, so the wrap stays seamless.
function highpass(x,rate,fc){
 const w=Math.tan(Math.PI*fc/rate),n=1/(1+Math.SQRT2*w+w*w),a1=2*(w*w-1)*n,a2=(1-Math.SQRT2*w+w*w)*n
 let x1=0,x2=0,y1=0,y2=0
 for(let pass=0;pass<2;pass++)for(let i=0;i<x.length;i++){
  const v=x[i],y=n*(v-2*x1+x2)-a1*y1-a2*y2
  x2=x1;x1=v;y2=y1;y1=y
  if(pass)x[i]=y
 }
 return x
}

// Pure renderers (no AudioContext): name or layer list -> Float32Array.
export function renderCue(name,rate=44100){
 const layers=typeof name==='string'?cues[name]:name,random=rng(hash(String(name)))
 const out=new Float32Array(Math.ceil(rate*Math.max(...layers.map(l=>(l[5]||0)+l[3]))))
 for(const l of layers)mix(out,rate,l,random)
 return limit(out)
}
// Render one pass plus spill, then fold the spill back over the start: notes ring across the
// seam and beds (len+fade long, equal-power edges) crossfade into themselves. Sub-40 Hz rumble is cut.
export function renderLoop(name,rate=44100){
 const {len,fade,layers}=typeof name==='string'?loops[name]??hums[name]:name,random=rng(hash(String(name)))
 const full=layers.map(l=>l[6]?.bed?[l[0],l[1],l[2],len+fade,l[4],0,{...l[6],bed:fade}]:l)
 const n=Math.round(rate*len),tmp=new Float32Array(Math.ceil(rate*Math.max(len+fade,...full.map(l=>(l[5]||0)+l[3])))+1)
 for(const l of full)mix(tmp,rate,l,random)
 const out=new Float32Array(n)
 for(let i=0;i<tmp.length;i++)out[i%n]+=tmp[i]
 return limit(highpass(out,rate,40))
}

const decode=(ctx,b64)=>new Promise((ok,no)=>{
 const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
 ctx.decodeAudioData(bytes.buffer,ok,no)?.then?.(ok,no)
})
// Parameter change that glides when the node supports it.
const glide=(ctx,param,v,s)=>{
 if(!param.setTargetAtTime){param.value=v;return}
 param.cancelScheduledValues?.(ctx.currentTime)
 param.setTargetAtTime(v,ctx.currentTime,Math.max(.001,s/3))
}

// play(name,{gain,pan,cutoff,rate}); play.loop(name,gain) -> {set(gain,ramp),stop(ramp)}; play.ready resolves
// once bundled samples are decoded. A decoded sample (sounds/<name>[-n].ogg) replaces the synth cue or loop.
export function createSound(ctx,samples=bundled){
 if(!ctx?.createGain){
  const off=()=>{}
  off.loop=()=>({set(){},stop(){}});off.track=()=>null;off.bake=()=>{};off.ready=Promise.resolve()
  return off
 }
 const compressor=ctx.createDynamicsCompressor()
 compressor.threshold.value=-15
 compressor.knee.value=10
 compressor.ratio.value=5
 compressor.attack.value=.003
 compressor.release.value=.16
 compressor.connect(ctx.destination)
 const buffers=new Map(),decoded=new Map(),active=new Set(),vary=new Set(varied)
 const baked=(key,make,rate=ctx.sampleRate)=>{
  if(!buffers.has(key)){
   const pcm=make(rate),buffer=ctx.createBuffer(1,pcm.length,rate)
   buffer.getChannelData(0).set(pcm)
   buffers.set(key,buffer)
  }
  return buffers.get(key)
 }
 const pick=name=>{const v=decoded.get(name);return v?.[Math.floor(Math.random()*v.length)]}
 const play=(name,{gain=1,pan=0,cutoff=18000,rate=vary.has(name)?.96+Math.random()*.08:1}={})=>{
  if(!decoded.has(name)&&!Object.hasOwn(cues,name)||gain<=.005||ctx.state==='closed')return
  const now=ctx.currentTime
  if(active.size>=24){
   // Prefer close cues. Give the displaced voice a short click-free tail.
   let quietest
   for(const v of active)if(!quietest||v.level<quietest.level)quietest=v
   if(quietest.level>gain)return
   active.delete(quietest)
   glide(ctx,quietest.amp.gain,0,.006)
   quietest.source.stop(now+.012)
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  const stereo=ctx.createStereoPanner(),amp=ctx.createGain()
  source.buffer=pick(name)??baked(name,rate=>renderCue(name,rate))
  if(source.playbackRate)source.playbackRate.value=rate
  filter.type='lowpass'
  filter.Q.value=-3
  filter.frequency.value=Math.min(ctx.sampleRate*.48,Math.max(80,cutoff))
  stereo.pan.value=Math.max(-1,Math.min(1,pan))
  amp.gain.value=gain
  source.connect(filter).connect(stereo).connect(amp).connect(compressor)
  const voice={source,amp,level:gain}
  active.add(voice)
  source.onended=()=>{
   active.delete(voice)
   source.disconnect();filter.disconnect();stereo.disconnect();amp.disconnect()
  }
  source.start()
 }
 // Loops live outside the 24-voice pool so gunfire never steals the room. They hold nothing above ~6 kHz,
 // so they render at half rate (about 150 ms each) and the buffer resamples on playback.
 const loopBuffer=name=>pick(name)??(Object.hasOwn(loops,name)||Object.hasOwn(hums,name)?baked('loop:'+name,rate=>renderLoop(name,rate),Math.max(22050,ctx.sampleRate/2)):null)
 play.loop=(name,gain=1)=>{
  const buffer=loopBuffer(name)
  if(!buffer||ctx.state==='closed')return {set(){},stop(){}}
  const source=ctx.createBufferSource(),amp=ctx.createGain()
  source.buffer=buffer
  source.loop=true
  amp.gain.value=0
  source.connect(amp).connect(compressor)
  source.start()
  glide(ctx,amp.gain,gain,1)
  let live=true
  return {
   set(g,ramp=.5){if(live)glide(ctx,amp.gain,g,ramp)},
   stop(ramp=.5){
    if(!live)return
    live=false
    glide(ctx,amp.gain,0,ramp)
    source.onended=()=>{source.disconnect();amp.disconnect()}
    source.stop(ctx.currentTime+ramp*2)
   }
  }
 }
 // Long one-shot buffers (the toy band's tunes) also skip the pool. A track has its own pan and lowpass so a moving
 // source can be steered every frame: set(gain,pan,cutoff). make(rate) -> Float32Array; rendered once per key.
 const trackRate=Math.max(22050,ctx.sampleRate/2),lengths=new Map()
 const trackBuffer=(key,make)=>baked('track:'+key,rate=>{const pcm=make(rate);lengths.set(key,pcm.length/rate);return pcm},trackRate)
 play.track=(key,make)=>{
  const buffer=trackBuffer(key,make)
  if(ctx.state==='closed')return null
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),stereo=ctx.createStereoPanner(),amp=ctx.createGain()
  source.buffer=buffer
  filter.type='lowpass';filter.Q.value=-3;filter.frequency.value=8000
  amp.gain.value=0
  source.connect(filter).connect(stereo).connect(amp).connect(compressor)
  const t0=ctx.currentTime
  let live=true
  source.onended=()=>{live=false;source.disconnect();filter.disconnect();stereo.disconnect();amp.disconnect()}
  source.start()
  return {
   duration:lengths.get(key),
   get time(){return ctx.currentTime-t0},
   get done(){return !live},
   set(gain,pan=0,cutoff=8000,ramp=.12){
    if(!live)return
    glide(ctx,amp.gain,Math.max(0,gain),ramp)
    glide(ctx,stereo.pan,Math.max(-1,Math.min(1,pan)),ramp)
    glide(ctx,filter.frequency,Math.min(ctx.sampleRate*.48,Math.max(80,cutoff)),ramp)
   },
   stop(ramp=.4){
    if(!live)return
    live=false
    glide(ctx,amp.gain,0,ramp)
    source.stop(ctx.currentTime+ramp*2)
   }
  }
 }
 play.ready=Promise.all(ctx.decodeAudioData?Object.entries(samples).flatMap(([name,list])=>list.map(b64=>
  decode(ctx,b64).then(b=>{decoded.has(name)||decoded.set(name,[]);decoded.get(name).push(b)},e=>console.warn('sound',name,e?.message||e)))):[])
 // Bake the synth loops one per idle slot once samples are known, so a match start doesn't hitch.
 // play.loop still bakes on the spot if it gets there first.
 const idle=f=>globalThis.requestIdleCallback?requestIdleCallback(f,{timeout:2000}):setTimeout(f,50).unref?.()
 play.ready.then(()=>{for(const name of [...Object.keys(loops),...Object.keys(hums)])if(!decoded.has(name))idle(()=>ctx.state!=='closed'&&loopBuffer(name))})
 // Pre-bake tracks the same way (a few hundred ms each), so the first one is ready before a match starts.
 play.bake=(key,make)=>play.ready.then(()=>idle(()=>ctx.state!=='closed'&&trackBuffer(key,make)))
 return play
}
