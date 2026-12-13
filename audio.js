import {cues} from './cues.js'

// Bake each layered cue once. Even a multi-part sound uses just one voice.
function render(ctx,layers){
 const rate=ctx.sampleRate
 const length=Math.max(...layers.map(l=>l[3]+(l[5]||0)))
 const buffer=ctx.createBuffer(1,Math.ceil(rate*length),rate)
 const samples=buffer.getChannelData(0)
 for(const [wave,start,end,duration,volume,delay=0] of layers){
  const offset=Math.round(rate*delay),count=Math.min(samples.length-offset,Math.round(rate*duration))
  const attack=Math.min(count*.1,rate*.002),release=Math.min(count*.2,rate*.009)
  let phase=0,frequency=Math.max(1,start),low=0,band=0
  const sweep=(Math.max(1,end)/frequency)**(1/count)
  for(let i=0;i<count;i++){
   const step=Math.min(.42,frequency/rate)
   let sample
   if(wave==='noise'){
    // Swept bandpass gives each impact a different material and pitch.
    const k=2*Math.sin(Math.PI*Math.min(.18,step))
    low+=k*band
    band+=k*(Math.random()*2-1-low-.7*band)
    sample=band
   }else if(wave==='triangle')sample=1-4*Math.abs(phase-.5)
   else if(wave==='square')sample=phase<.5?1:-1
   else if(wave==='sawtooth')sample=2*phase-1
   else sample=Math.sin(phase*2*Math.PI)
   const fade=Math.min(1,i/attack,(count-1-i)/release)
   samples[offset+i]+=volume*sample*fade*Math.exp(-3.7*i/count)
   phase=(phase+step)%1
   frequency*=sweep
  }
 }
 return buffer
}

export function createSound(ctx){
 if(!ctx?.createGain)return ()=>{}
 const compressor=ctx.createDynamicsCompressor()
 compressor.threshold.value=-15
 compressor.knee.value=10
 compressor.ratio.value=5
 compressor.attack.value=.003
 compressor.release.value=.16
 compressor.connect(ctx.destination)
 const buffers=new Map(),active=new Set()
 return (name,{gain=1,pan=0,cutoff=18000}={})=>{
  if(!Object.hasOwn(cues,name)||gain<=.005||ctx.state==='closed')return
  const now=ctx.currentTime
  if(active.size>=24){
   // Prefer close cues. Give the displaced voice a short click-free tail.
   let quietest
   for(const v of active)if(!quietest||v.level<quietest.level)quietest=v
   if(quietest.level>gain)return
   active.delete(quietest)
   quietest.amp.gain.setTargetAtTime(0,now,.002)
   quietest.source.stop(now+.012)
  }
  if(!buffers.has(name))buffers.set(name,render(ctx,cues[name]))
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  const stereo=ctx.createStereoPanner(),amp=ctx.createGain()
  source.buffer=buffers.get(name)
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
}
