// Render every synth cue and ambience loop to 16-bit mono WAV for offline listening:
//   node tools/render-cues.js <outdir> [rate=44100]
// Writes cue-<name>.wav, loop-<name>.wav (two passes, so the seam is audible), all-cues.wav
// (every cue with 0.5 s gaps) and index.txt with each cue's start time in all-cues.wav.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {cues,loops} from '../cues.js'
import {renderCue,renderLoop} from '../audio.js'
const [dir,rate=44100]=process.argv.slice(2)
if(!dir){console.error('usage: node tools/render-cues.js <outdir> [rate]');process.exit(1)}
const sr=+rate
mkdirSync(dir,{recursive:true})
function wav(file,pcm){
 const b=Buffer.alloc(44+pcm.length*2)
 b.write('RIFF',0);b.writeUInt32LE(36+pcm.length*2,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24)
 b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length*2,40)
 pcm.forEach((x,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,x))*32767),44+i*2))
 writeFileSync(join(dir,file),b)
}
const all=[],index=[],gap=new Float32Array(sr/2)
let at=0
for(const name of Object.keys(cues)){
 const pcm=renderCue(name,sr)
 wav(`cue-${name}.wav`,pcm)
 index.push(`${at.toFixed(2)}s\t${name}`);all.push(pcm,gap);at+=(pcm.length+gap.length)/sr
}
for(const name of Object.keys(loops)){
 const pcm=renderLoop(name,sr),twice=new Float32Array(pcm.length*2)
 twice.set(pcm);twice.set(pcm,pcm.length)
 wav(`loop-${name}.wav`,twice)
}
const joined=new Float32Array(all.reduce((n,a)=>n+a.length,0))
all.reduce((o,a)=>(joined.set(a,o),o+a.length),0)
wav('all-cues.wav',joined)
writeFileSync(join(dir,'index.txt'),index.join('\n')+'\n')
console.log(`${Object.keys(cues).length} cues, ${Object.keys(loops).length} loops -> ${dir}`)
