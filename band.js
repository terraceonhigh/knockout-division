// The toy soldiers' fife-and-drum corps. Public-domain marches written out here as note data (our own simple
// settings, not copied arrangements), a scheduler that turns a tune into timed note events, and a renderer from
// events to audio.js cue layers, so a whole tune bakes into one buffer that plays from the band's position.
// No WebAudio here: tunes, events() and layers() are pure, renderTune() uses audio.js's offline mixer.
import {renderCue} from './audio.js'

// Notes: 'D5:.5' = D5 for half a beat (beats are quarter notes; ':1' may be left off), 'z:1' rests, '|' ends a bar.
const NAMES={C:0,D:2,E:4,F:5,G:7,A:9,B:11}
export function midiOf(s){
 const m=/^([A-G])([#b]?)(-?\d)$/.exec(s)
 if(!m)throw new Error('bad note '+s)
 return 12*(+m[3]+1)+NAMES[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)
}
export function bars(line){
 return line.split('|').map(b=>b.trim().split(/\s+/).filter(Boolean).map(tok=>{
  const [n,d='1']=tok.split(':')
  return {n:n==='z'?null:midiOf(n),beats:+d}
 }))
}

// Yankee Doodle (D major). Verse and chorus, each played twice.
const ydVerse='D5:.5 D5:.5 E5:.5 F#5:.5|D5:.5 F#5:.5 E5:.5 A4:.5|D5:.5 D5:.5 E5:.5 F#5:.5|D5 C#5|'+
 'D5:.5 D5:.5 E5:.5 F#5:.5|G5:.5 F#5:.5 E5:.5 D5:.5|C#5:.5 A4:.5 B4:.5 C#5:.5|D5 D5'
const ydChorus='B4:.75 C#5:.25 B4:.5 A4:.5|B4:.5 C#5:.5 D5|A4:.75 B4:.25 A4:.5 G4:.5|F#4 A4|'+
 'B4:.75 C#5:.25 B4:.5 A4:.5|B4:.5 C#5:.5 D5:.5 B4:.5|A4:.5 D5:.5 C#5:.5 E5:.5|D5 D5'
// The British Grenadiers (G major): A A B A, one-beat pickup. Each A ends with the pickup into what follows.
const bgA='G4 D4 G4 A4|B4:2 A4 B4:.5 C5:.5|D5 G4 B4:.5 A4:.5 G4:.5 F#4:.5|'
const bgB='D5:1.5 E5:.5 D5 C5|B4:1.5 C5:.5 D5 D5|E5 E5 D5:.5 C5:.5 B4:.5 A4:.5|G4:2 F#4 D4:.5 D4:.5|'
// The Girl I Left Behind Me (D major), two-quaver pickup.
const glBody='B4 A4 F#4 D4|E4 D4 B3:1.5 C#4:.5|D4 D4 D4:.5 E4:.5 F#4:.5 G4:.5|A4:2 F#4 D5:.5 C#5:.5|'+
 'B4 A4 F#4 D4|E4 D4 B3 D4:.5 D4:.5|C#4 E4 A3 B3:.5 C#4:.5|D4:2 D4 A4:.5 G4:.5|'+
 'F#4 A4 B4 C#5|D5 A4 F#4 A4:.5 G4:.5|F#4 A4 B4 C#5|D5:2 C#5 D5:.5 C#5:.5|'+
 'B4 A4 F#4 D4|E4 D4 B3 D4:.5 D4:.5|C#4 E4 A3 B3:.5 C#4:.5|'

// meter: beats per bar; pickup: beats before bar 1 (the last bar is short by as much); shift: semitones the fife
// sounds above the written line (a fife plays an octave up).
export const TUNES=[
 {name:'Yankee Doodle',meter:2,pickup:0,tempo:116,shift:12,fife:[ydVerse,ydVerse,ydChorus,ydChorus].join('|')},
 {name:'The British Grenadiers',meter:4,pickup:1,tempo:112,shift:12,fife:'D4|'+bgA+'G4:3 D4|'+bgA+'G4:3 E5:.5 E5:.5|'+bgB+bgA+'G4:3'},
 {name:'The Girl I Left Behind Me',meter:4,pickup:1,tempo:118,shift:12,fife:'D5:.5 C#5:.5|'+glBody+'D4:2 D4'}
]

// Rudimental snare: s tap, a accent, f flam, d drag (ruff), r buzz roll for its length, - rest. Bass drum on every beat.
const SNARE={
 2:{intro:'r:.5 a:.5 r:.5 a:.5',bars:['f:.5 s:.25 s:.25 d:.5 s:.5','f:.5 s:.5 f:.5 s:.25 s:.25','f:.5 s:.25 s:.25 d:.5 s:.25 s:.25'],
  cadence:'r:1 f:.5 -:.5',end:'f:1 -:1'},
 4:{intro:'r:.5 a:.5 r:.5 a:.5 f:1 -:1',bars:['f:.5 s:.25 s:.25 s:.5 d:.5 f:.5 s:.25 s:.25 s:.5 s:.5','f:.5 s:.5 d:.5 s:.5 f:.5 s:.25 s:.25 d:.5 s:.5'],
  cadence:'f:.5 s:.5 d:.5 s:.5 r:1.5 f:.5',end:'f:1 -:3'}
}
const strokes=s=>s.split(' ').map(t=>{const [k,d]=t.split(':');return {k,beats:+d}})

// Tune -> [{t s, part:'fife'|'snare'|'bass', ...}] sorted by time. Drums play a one-bar roll-off first, roll
// through the pickup, keep a simple cadence with a roll at the end of each four-bar phrase, and stop on a flam.
export function events(tune){
 const spb=60/tune.tempo,M=tune.meter,out=[],list=bars(tune.fife),P=tune.pickup||0
 let beat=M
 for(const [i,bar] of list.entries())for(const n of bar){
  if(n.n!=null)out.push({t:beat*spb,part:'fife',n:n.n+(tune.shift||0),d:n.beats*spb,v:i===0||n.beats>=1?1:.9})
  beat+=n.beats
 }
 const kit=SNARE[M]||SNARE[4],snare=(line,at)=>{
  for(const s of strokes(line)){
   if(s.k!=='-')out.push({t:at*spb,part:'snare',kind:{s:'tap',a:'accent',f:'flam',d:'drag',r:'roll'}[s.k],d:s.beats*spb})
   at+=s.beats
  }
 }
 const bass=(at,count)=>{for(let b=0;b<count;b++)out.push({t:(at+b)*spb,part:'bass',v:b%M===0?1:.6})}
 snare(kit.intro,0);bass(0,1);bass(M-1,1)
 if(P)out.push({t:M*spb,part:'snare',kind:'roll',d:P*spb})
 const full=list.length-(P?1:0)
 for(let b=0;b<full;b++){
  const at=M+P+b*M,last=b===full-1
  snare(last?kit.end:(b+1)%4===0?kit.cadence:kit.bars[b%kit.bars.length],at)
  bass(at,last?1:M)
 }
 return out.sort((a,b)=>a.t-b.t)
}
export const length=tune=>{const e=events(tune);return Math.max(...e.map(x=>x.t+(x.d||.4)))}

const hz=n=>440*2**((n-69)/12)
// One snare stroke: stick crack, drum body, then the wires.
const hit=(t,v)=>[['noise',3600,2400,.08,.1*v,t,{q:1.1,decay:5}],['triangle',230,165,.05,.06*v,t,{decay:5}],['noise',6500,5200,.12,.035*v,t,{q:1.2,decay:4}]]
// events -> cue layers (audio.js format). Fife: soft triangle with a touch of square edge, a little vibrato, a
// breath of noise along the note and a chiff on the attack; notes a touch detached like tongued fife playing.
export function layers(list){
 const out=[]
 for(const e of list){
  if(e.part==='fife'){
   const f=hz(e.n),d=Math.max(.06,e.d*.88),v=e.v
   out.push(['triangle',f,f,d,.09*v,e.t,{vib:[5.6,.006],decay:.6,attack:.018,release:.035}],
    ['square',f,f,d,.012*v,e.t,{vib:[5.6,.006],decay:1,attack:.02,release:.035}],
    ['noise',f*1.2,f*1.2,d,.018*v,e.t,{q:1.1,decay:.8,attack:.03}],
    ['noise',f*2.2,f*1.4,.03,.05*v,e.t,{q:.5,decay:4}])
  }else if(e.part==='bass'){
   out.push(['sine',92,50,.42,.2*e.v,e.t,{decay:4}],['noise',320,120,.09,.07*e.v,e.t,{q:.6,decay:5}],['triangle',150,70,.1,.04*e.v,e.t])
  }else{
   const t=e.t
   if(e.kind==='flam')out.push(...hit(t-.028,.4),...hit(t,1.25))
   else if(e.kind==='drag')out.push(...hit(t-.075,.35),...hit(t-.04,.4),...hit(t,1))
   else if(e.kind==='roll'){const n=Math.max(2,Math.round(e.d/.042));for(let i=0;i<n;i++)out.push(...hit(t+i*e.d/n,.35+.35*i/n))}
   else out.push(...hit(t,e.kind==='accent'?1.2:.75))
  }
 }
 return out
}
export const renderTune=(tune,rate=22050)=>renderCue(layers(events(tune)),rate)

// Plays the tunes in turn from the band's position: update(dt, mix, duck) each frame with spatial()'s {gain,pan,cutoff}
// (null = out of earshot or muted). next() moves on to the next tune (a new round). beat: the music clock for the
// marchers' steps, or null between tunes.
export function createBand(play,{gain=.12,rest=6}={}){
 if(!play?.track)return null
 TUNES.forEach((t,i)=>play.bake('tune'+i,rate=>renderTune(t,rate)))
 let i=-1,track=null,wait=1.5,heard=0
 return {
  // How loud the band is at the listener right now (0 = silent or resting, 1 = right beside it, unoccluded).
  get heard(){return heard},
  get tune(){return track?TUNES[i]:null},
  get beat(){return track&&!track.done?track.time*TUNES[i].tempo/60:null},
  next(){track?.stop(.8);track=null;wait=1.2},
  stop(){track?.stop(.3);track=null;wait=Infinity},
  update(dt,mix,duck=1){
   heard=track&&!track.done&&mix?mix.gain:0
   if(!track||track.done){
    if(track){track=null;wait=rest}
    if((wait-=dt)>0)return
    i=(i+1)%TUNES.length
    const tune=TUNES[i]
    track=play.track('tune'+i,rate=>renderTune(tune,rate))
    if(!track)return
   }
   track.set(mix?gain*mix.gain*duck:0,mix?.pan??0,mix?.cutoff??8000)
  }
 }
}
