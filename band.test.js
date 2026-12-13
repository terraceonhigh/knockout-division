import test from 'node:test'
import assert from 'node:assert/strict'
import {TUNES,bars,events,layers,length,midiOf,renderTune,createBand} from './band.js'
import {createSound} from './audio.js'

test('tunes are well-formed: bars add up to the meter, pickups balance, fife in fife range',()=>{
 assert.ok(TUNES.length>=3)
 assert.ok(TUNES.some(t=>t.name==='Yankee Doodle'))
 assert.equal(midiOf('A4'),69);assert.equal(midiOf('F#5'),78);assert.equal(midiOf('Bb3'),58)
 for(const t of TUNES){
  const b=bars(t.fife).map(bar=>bar.reduce((s,n)=>s+n.beats,0)),P=t.pickup||0
  const body=P?b.slice(1,-1):b
  if(P){assert.equal(b[0],P,t.name+' pickup');assert.equal(b.at(-1),t.meter-P,t.name+' last bar completes the pickup')}
  body.forEach((n,i)=>assert.equal(n,t.meter,`${t.name} bar ${i+1} has ${n} beats`))
  const full=b.length-(P?1:0)
  assert.ok(full>=16&&full%4===0,t.name+' four-bar phrases')
  const notes=bars(t.fife).flat().filter(n=>n.n!=null).map(n=>n.n+t.shift)
  // A fife sounds from about D5 up two octaves; keep the tunes in its sweet middle.
  assert.ok(Math.min(...notes)>=66&&Math.max(...notes)<=93,`${t.name} range ${Math.min(...notes)}..${Math.max(...notes)}`)
  assert.ok(t.tempo>=96&&t.tempo<=132,'march tempo')
 }
})

test('the scheduler turns a tune into timed fife, snare and bass events without WebAudio',()=>{
 for(const t of TUNES){
  const e=events(t),spb=60/t.tempo
  assert.ok(e.every((x,i)=>Number.isFinite(x.t)&&x.t>=-.1&&(i===0||x.t>=e[i-1].t)),'sorted, finite')
  const fife=e.filter(x=>x.part==='fife'),snare=e.filter(x=>x.part==='snare'),bass=e.filter(x=>x.part==='bass')
  assert.equal(fife.length,bars(t.fife).flat().filter(n=>n.n!=null).length)
  assert.ok(fife.every(x=>x.d>0))
  // Drums roll off a bar alone, then the fife comes in (pickup first).
  assert.ok(Math.abs(fife[0].t-t.meter*spb)<1e-9)
  for(const k of ['flam','drag','roll','tap'])assert.ok(snare.some(x=>x.kind===k),t.name+' plays '+k)
  // Bass on the beat: every bass hit lands on a whole beat.
  assert.ok(bass.every(x=>Math.abs(x.t/spb-Math.round(x.t/spb))<1e-6))
  assert.ok(bass.length>=bars(t.fife).length)
  const end=Math.max(...fife.map(x=>x.t+x.d))
  assert.ok(snare.at(-1).t>=end-spb*t.meter,'drums play to the end')
  assert.ok(length(t)>=end&&length(t)<75)
  assert.ok(layers(e).length>e.length)
 }
})

test('a rendered tune is audible and stays under full scale before limiting',()=>{
 const pcm=renderTune(TUNES[0],11025)
 let peak=0,sq=0
 for(const x of pcm){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));sq+=x*x}
 assert.ok(peak>.2&&peak<.9,'peak '+peak)
 assert.ok(Math.sqrt(sq/pcm.length)>.02)
 assert.ok(Math.abs(pcm.length/11025-length(TUNES[0]))<.5)
})

test('band player rotates tunes from the band position, ducks, and steers silence when out of earshot',()=>{
 const made=[],baked=[]
 const play={bake:k=>baked.push(k),track(key){
  const h={key,sets:[],done:false,time:0,set(g,p,c){h.sets.push([g,p,c])},stop(){h.done=true}};made.push(h);return h}}
 const band=createBand(play,{gain:.1,rest:2})
 assert.equal(baked.length,TUNES.length)
 assert.equal(band.beat,null)
 band.update(1,{gain:1,pan:0,cutoff:9000})
 assert.equal(made.length,0,'waits a beat before the first tune')
 band.update(1,{gain:.5,pan:.3,cutoff:9000})
 assert.equal(made.length,1);assert.equal(band.tune.name,TUNES[0].name)
 assert.deepEqual(made[0].sets.at(-1),[.05,.3,9000])
 band.update(.1,{gain:.5,pan:.3,cutoff:9000},.25)
 assert.ok(Math.abs(made[0].sets.at(-1)[0]-.0125)<1e-9,'ducked')
 band.update(.1,null)
 assert.equal(made[0].sets.at(-1)[0],0)
 made[0].time=2;assert.ok(Math.abs(band.beat-2*TUNES[0].tempo/60)<1e-9)
 // Ends -> rest -> next tune.
 made[0].done=true;band.update(1,null);assert.equal(made.length,1);band.update(1.5,null)
 assert.equal(made.length,2);assert.equal(made[1].key,'tune1')
 // A new round moves on.
 band.next();assert.ok(made[1].done);band.update(1.5,null);assert.equal(made[2].key,'tune2')
 band.stop();band.update(100,null);assert.equal(made.length,3)
 assert.equal(createBand(undefined),null)
 // Without WebAudio the sound stub has no tracks and the band stays silent.
 const off=createSound(null),quiet=createBand(off)
 quiet.update(5,{gain:1,pan:0,cutoff:8000});assert.equal(quiet.tune,null)
})

test('audio tracks play outside the voice pool with their own pan and filter',()=>{
 const node=()=>({connect(n){return n},disconnect(){}}),param=()=>({value:0,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}})
 const sources=[]
 const ctx={sampleRate:44100,currentTime:0,createBuffer:(_,n)=>{const pcm=new Float32Array(n);return {getChannelData:()=>pcm}},
  createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}}),createGain:()=>({...node(),gain:param()}),
  createBiquadFilter:()=>({...node(),Q:{},frequency:param()}),createStereoPanner:()=>({...node(),pan:param()}),
  createBufferSource(){const s={...node(),playbackRate:param(),start(){},stop(){this.stopped=true}};sources.push(s);return s}}
 const play=createSound(ctx,{})
 let renders=0
 const make=rate=>{renders++;return new Float32Array(rate)}
 const a=play.track('x',make),b=play.track('x',make)
 assert.equal(renders,1,'rendered once');assert.equal(a.duration,1)
 a.set(.2,-.5,3000)
 assert.ok(!a.done);a.stop();assert.ok(a.done&&sources[0].stopped)
 b.set(.1);assert.ok(!b.done)
})
test('the band reports how loud it is at the listener, so the room ambience can fade under it',async()=>{
 const {createBand}=await import('./band.js')
 const track={done:false,time:0,set(){},stop(){}},play={track:()=>track,bake(){}}
 const b=createBand(play,{rest:0})
 b.update(2,{gain:.7,pan:0,cutoff:8000});b.update(.1,{gain:.7,pan:0,cutoff:8000})
 assert.equal(b.heard,.7)
 b.update(.1,null);assert.equal(b.heard,0,'silent when out of play or muted')
 track.done=true;b.update(.1,{gain:.7});assert.equal(b.heard,0,'silent between tunes')
})
