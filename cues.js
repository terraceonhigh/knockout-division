// Each layer is [wave, start Hz, end Hz, duration s, gain, onset s=0, opt={}].
// Waves: sine triangle square sawtooth, or noise (the Hz are swept bandpass centers).
// opt: decay (envelope slope, default 3.7; 0 = flat), attack/release s, q (noise damping:
// .1 rings like wood or plastic, 1.2 is a soft hiss), vib [Hz, depth] pitch wobble,
// trem [Hz, depth] level wobble, fm [ratio, index] bell/tine partials that fade with the note,
// bed (loops only: lasts the whole loop and crossfades into its own start).
// Short transients locate a sound; the lower tones (100-200 Hz thuds) carry through occlusion filters.
const midi=n=>440*2**((n-69)/12)
// Deterministic scatter for crackles and applause, so renders are repeatable.
const scatter=(n,seed,f)=>Array.from({length:n},(_,i)=>{seed=(seed*16807)%2147483647;return f(i,seed/2147483647)})
const crackle=(n,seed,t0,t1,f,v)=>scatter(n,seed,(i,r)=>['noise',f*(1+r),f*.6,.018+.02*r,v*(.6+.4*((r*7)%1)),t0+(t1-t0)*((i+r)/n),{q:.3,decay:6}])
const clicks=(times,f,v)=>times.map(t=>['square',f,f*.8,.012,v,t,{decay:5}])
// Boxing bell: strike click, inharmonic partials, slow beating hum.
const bell=(t=0,f=880,v=1)=>[
 ['noise',6000,3500,.018,.09*v,t],
 ['sine',f,f,1.6,.11*v,t,{decay:3.2,trem:[5,.18],fm:[2.76,.9]}],
 ['sine',f*2.32,f*2.3,1,.045*v,t,{decay:4.5}],
 ['sine',f*4.07,f*4.05,.55,.025*v,t,{decay:5}],
 ['sine',f/2,f/2,1.4,.03*v,t+.005,{decay:3}]
]
// Music-box tine: bright pluck that mellows as the fm index fades.
const tine=(n,t,v=.032)=>[['sine',midi(n),midi(n),1.5,v,t,{fm:[3,1.1],decay:5,attack:.001}],['noise',5200,4200,.008,v*.5,t]]
const note=(wave,n,t,d,v,o)=>[wave,midi(n),midi(n),d,v,t,o]
const chirp=(t,f,n,v=.03,up=1.5)=>Array.from({length:n},(_,i)=>['sine',f,f*up,.055,v,t+i*.085,{vib:[45,.04],decay:2,attack:.006}])

export const cues={
 // Feet: soft ally taps and per-surface enemy steps.
 allyStep:[['sine',380,170,.068,.055],['noise',1550,920,.04,.04],['sine',490,350,.041,.033,.035]],
 stepWood:[['noise',1050,820,.055,.12,0,{q:.12,decay:6}],['triangle',190,120,.07,.1],['noise',4200,2600,.012,.035]],
 stepGrass:[['noise',3800,2300,.1,.08,0,{trem:[95,.75],decay:3}],['noise',900,520,.05,.045],['triangle',160,95,.065,.1,0,{decay:5}]],
 stepPlastic:[['square',1350,1150,.016,.03],['triangle',640,420,.055,.08,0,{decay:5}],['noise',2500,1900,.035,.06,0,{q:.2,decay:6}],['triangle',175,105,.06,.1,0,{decay:5}]],
 jump:[['triangle',240,620,.12,.075,0,{vib:[22,.07]}],['noise',1800,3600,.05,.045],['sine',150,95,.05,.06]],
 land:[['sine',188,54,.19,.13],['noise',1800,210,.145,.085],['triangle',420,185,.076,.042,.031],['triangle',300,520,.18,.025,.04,{vib:[14,.12]}]],
 slide:[['noise',2300,700,.45,.1,0,{trem:[26,.45],decay:2.2,attack:.02}],['noise',650,300,.38,.06,0,{decay:2}],['triangle',220,140,.08,.045]],

 // Weapons. Each toy blaster has its own material: rubber glove, cork-pop foam darts, kazoo bubbles,
 // gear-crank suction darts, a whoopee bellows of confetti, and a big boinging slinky.
 punch:[
  ['noise',500,2600,.09,.07,0,{attack:.04}],
  ['sine',200,46,.18,.22,.045,{decay:5}],
  ['noise',1300,320,.07,.12,.045,{q:.3,decay:5}],
  ['triangle',520,110,.075,.06,.045]
 ],
 // Cork 'POP': a round pitch-dropping pok, a hollow tube ring and a puff of air.
 pistol:[
  ['sine',1250,330,.04,.25,0,{decay:3}],
  ['noise',1150,1100,.08,.07,0,{q:.06,decay:4}],
  ['noise',2800,1200,.02,.05,0,{q:.6,decay:5}],
  ['triangle',230,150,.05,.06,.004,{decay:4}]
 ],
 // Popper reload: the wind-up key, click-click-click, over a rising spring twang.
 windup:[...[0,.08,.16,.24,.32,.4].flatMap((t,i)=>clicks([t],i%2?1700:2100,.14)),
  ...[0,.08,.16,.24,.32,.4].map(t=>['noise',3600,2600,.012,.1,t+.004,{q:.12,decay:6}]),
  ['triangle',260,520,.45,.045,0,{vib:[9,.06],decay:1.5}]],
 // Kazoo: a nasal saw with a wobble, flat for the whole 75 ms so a burst runs together, plus tiny bubble pops.
 buzzer:[
  ['sawtooth',300,285,.075,.12,0,{decay:0,release:.006,vib:[28,.035],trem:[60,.35]}],
  ['square',600,585,.075,.025,0,{decay:0,release:.006}],
  ['sine',1150,1100,.075,.04,0,{decay:0,release:.006,trem:[45,.6]}],
  ['sine',1900,700,.012,.07,.012,{decay:5}],
  ['sine',2400,900,.01,.05,.05,{decay:5}]
 ],
 // Gear crank: three fading tooth clicks, a plastic 'KLAK', then the suction dart's 'THUNK', all before the clack.
 ratchet:[
  ...[0,1,2].map(i=>['noise',3200-i*500,2700-i*450,.012,.42*(1-i*.2),i*.016,{q:.12,decay:6}]),
  ['noise',2300,1500,.03,.14,.048,{q:.1,decay:5}],
  ['square',820,600,.018,.03,.048],
  ['sine',170,70,.065,.22,.05,{decay:4}],
  ['noise',600,250,.04,.06,.05,{q:.3,decay:5}]
 ],
 clack:[['noise',2600,940,.084,.09],['triangle',695,390,.062,.066],['square',430,283,.028,.031,.038]],
 latch:[['noise',5400,2400,.034,.082],['triangle',980,1380,.049,.076],['sine',2120,2000,.053,.046,.007]],
 // Whoopee bellows: a fluttering low 'FWUMP' and a rustle of confetti paper.
 shotgun:[
  ['noise',1200,300,.08,.14,0,{q:.5,attack:.01,decay:4}],
  ['sawtooth',150,80,.3,.1,0,{trem:[28,.7],vib:[28,.08],decay:3,attack:.01}],
  ['sine',120,45,.3,.22,0,{decay:4}],
  ...crackle(14,9,.05,.42,3800,.05)
 ],
 // Slinky 'BOIIING' (a wobbling upward spring) and the big suction dart's 'THWOP'.
 longspring:[
  ['noise',1800,800,.02,.08,0,{q:.2}],
  ['sine',150,460,.5,.2,0,{vib:[14,.22],decay:3}],
  ['triangle',300,920,.4,.06,0,{vib:[14,.22],decay:4}],
  ['sine',110,40,.25,.18,0,{decay:4}],
  ['sine',420,110,.09,.2,.3,{decay:4}],
  ['noise',900,300,.08,.09,.3,{q:.3,decay:5}]
 ],
 reload:[['noise',2900,540,.21,.11],['triangle',610,225,.12,.07],['square',420,160,.037,.032,.11],['square',340,120,.05,.027,.19]],
 ready:[['noise',1100,4700,.063,.089],['triangle',430,612,.074,.077],['sine',1200,1170,.104,.051,.025]],
 swap:[['noise',650,3200,.123,.095],['triangle',311,622,.08,.064,.042]],

 // Nades: pin ping, rubber bounce, then a bang, a soft puff or a bright pop with ear ring.
 nadePin:[['noise',6000,4000,.015,.07],['sine',2650,2600,.3,.06,0,{fm:[2.7,.8],decay:5}],['triangle',1200,900,.03,.035,.06]],
 nadeBounce:[['sine',330,170,.11,.15,0,{decay:4}],['noise',1500,700,.02,.06],['triangle',660,330,.05,.045]],
 firecracker:[
  ['noise',6500,1200,.12,.14],
  ['sine',125,30,.75,.26,0,{decay:4}],
  ['noise',2500,160,.6,.18,0,{decay:4}],
  ...crackle(12,7,.06,.7,2600,.11)
 ],
 puff:[['noise',1400,300,1.1,.15,0,{attack:.03,decay:2.5}],['noise',420,180,.9,.09,.02,{decay:2}],['sine',140,90,.15,.06]],
 flash:[['noise',7000,2000,.05,.16],['sine',130,40,.25,.16,0,{decay:4}],['triangle',1200,500,.1,.06],
  // Ear ring: two detuned tones beat against each other, quiet and short enough to repeat.
  ['sine',3300,3280,.8,.018,.03,{decay:3}],['sine',3340,3320,.8,.018,.03,{decay:3}]],

 // Feedback: hit tick, headshot ding, kill confirm squeak, damage, spring KO.
 hit:[['sine',1690,1430,.073,.093],['noise',5900,3400,.026,.081],['sine',2440,2310,.05,.041]],
 headshot:[['noise',7000,5000,.02,.07],['sine',2093,2093,.3,.1,0,{fm:[3.5,1.2],decay:5}],['sine',3136,3136,.2,.06,.03,{decay:5}]],
 killConfirm:[['triangle',1047,1047,.07,.09],['triangle',1568,1568,.18,.1,.07,{decay:3}],['sine',2093,2093,.22,.045,.07,{decay:4}]],
 hurt:[['sawtooth',325,75,.196,.071],['noise',2300,570,.12,.088],['triangle',145,71,.15,.091,.018]],
 ko:[['triangle',114,1170,.335,.112],['sine',175,1670,.32,.061,.015],['noise',2600,810,.068,.081],['sine',1318,1318,.29,.09,.225]],
 boing:[['noise',1500,700,.02,.06],['sine',140,420,.6,.17,0,{vib:[12,.28],decay:3.5}],['triangle',280,840,.45,.05,0,{vib:[12,.28],decay:4}]],

 // Killstreaks.
 radar:[['sine',880,880,.28,.137],['sine',1760,1760,.22,.054,.063],['sine',880,880,.24,.043,.215]],
 // Paper Plane launch: a crisp paper flick, then the soft air-swish of the throw.
 fwip:[['noise',5200,3000,.03,.07,0,{q:.4,decay:6}],['noise',900,3400,.24,.11,.02,{q:.7,attack:.05,decay:2.2}],['noise',2600,1100,.2,.05,.12,{q:.9,decay:2.5}],['triangle',520,760,.07,.018,.01,{decay:4}]],
 jack:[['triangle',247,370,.081,.105],['triangle',370,494,.093,.111,.071],['noise',3500,650,.075,.08,.125]],
 whistle:[['sine',1860,288,1.49,.155],['triangle',1895,296,1.47,.054],['noise',3600,510,.64,.068,.85]],
 // Bomb: sub-bass drop, long low rumble, bright crack, then falling debris crackle.
 bomb:[['sine',150,26,1.8,.32,0,{decay:2.2}],['noise',2600,80,2.6,.28,0,{decay:2.4,q:1.2}],['noise',7000,1500,.3,.2],
  ['square',72,30,.7,.07,0,{decay:1.8}],['triangle',55,40,2.4,.13,.05,{decay:1.6,trem:[9,.4]}],...crackle(34,5,.15,2.2,1800,.035)],
 smash:[['sine',180,39,.49,.12],['noise',3150,116,.42,.099],['square',93,49,.17,.028],['noise',5900,1500,.24,.061,.135],['triangle',480,128,.28,.05,.21]],

 // Bomb. Opposing pitch contours tell an arm from a disarm.
 plant:[['triangle',330,330,.094,.101],['triangle',494,494,.133,.11,.091],['noise',1460,590,.077,.075]],
 defuse:[['triangle',988,988,.094,.101],['triangle',659,659,.133,.11,.091],['noise',2900,1050,.077,.075]],
 armed:[['square',622,622,.177,.065],['square',932,932,.25,.067,.17],['sine',1244,1864,.42,.098]],
 urgent:[['triangle',1480,1480,.087,.134],['sine',1976,1976,.071,.111,.068]],
 safe:[['sine',784,784,.28,.122],['sine',988,988,.29,.104,.11],['sine',1175,1175,.47,.123,.22]],
 low:[['square',263,198,.088,.049],['triangle',198,132,.101,.087,.091]],
 bombBeep:[['square',1760,1760,.07,.05,0,{decay:1.5}],['sine',3520,3520,.06,.04]],
 bombPickup:[...clicks([0,.045,.09,.13],1500,.07),['noise',3000,5000,.14,.06],['triangle',660,990,.16,.12,.16,{decay:3}]],
 bombDrop:[['sine',150,60,.2,.17,0,{decay:5}],['noise',900,400,.05,.11,0,{q:.2}],...clicks([.08,.13,.17],1100,.03),['triangle',300,200,.08,.045,.1]],
 // Car lift stopping: a heavy plastic 'KLUNK', a latch tick and a short spring settle.
 clunk:[['sine',120,52,.24,.2,0,{decay:5}],['noise',700,260,.09,.12,0,{q:.15,decay:5}],...clicks([.05],1500,.06),
  ['triangle',240,170,.18,.04,.06,{vib:[16,.1],decay:4}]],
 // Factory press / QC stamp landing: a deep hydraulic THOOMP, a metal clank and a hiss as it lifts.
 thump:[['sine',95,38,.34,.26,0,{decay:4.5}],['noise',520,180,.12,.16,0,{q:.12,decay:5}],['triangle',310,240,.09,.06,.005,{decay:6}],
  ...clicks([.012],900,.07),['noise',5200,3800,.32,.025,.16,{q:1.1,attack:.05,decay:2.5}]],
 defuseStart:[...[0,1,2,3,4].flatMap(i=>clicks([i*.05],1900-i*120,.08)),['noise',2000,800,.22,.08],['sine',1320,1320,.2,.08,.24,{decay:4}]],

 // Round flow and menus.
 bell:bell(),
 roundStart:[...bell(0),...bell(.3,880,.9)],
 roundWin:[
  ...[[72,0],[76,.11],[79,.22],[84,.34]].flatMap(([n,t],i)=>[note('square',n,t,i<3?.13:.7,.045,{decay:i<3?2:2.6}),note('triangle',n,t,i<3?.13:.7,.07,{decay:2})]),
  note('triangle',60,.34,.7,.06,{decay:2.6}),
  ...crackle(8,3,.36,.9,4200,.035)
 ],
 roundLose:[[67,0,.22],[66,.26,.22],[65,.52,.22],[64,.78,.7]].map(([n,t,d])=>['sawtooth',midi(n),midi(n)*.97,d,.085,t,{vib:[5.5,.02],decay:1.6,attack:.02}]),
 cheer:[
  ...[[0,523,.06],[.02,659,.05],[.05,784,.05],[.09,622,.04]].map(([t,f,v])=>['sawtooth',f*.8,f*1.2,.75,v,t,{vib:[6,.03],decay:2.5,attack:.06,fm:[1,.6]}]),
  ...crackle(26,11,.05,1.1,3200,.045)
 ],
 buy:[['noise',3000,1500,.025,.09],['square',1200,900,.02,.03,.01],['sine',2637,2637,.35,.06,.05,{fm:[2,.7],decay:4}],['sine',3520,3520,.4,.05,.12,{fm:[2,.7],decay:4}]],
 deny:[['square',150,140,.12,.1,0,{decay:1}],['square',150,140,.16,.1,.16,{decay:1.5}]],

 // Living toys: a tiny giggle, a soft plastic tip-over, a polite golf clap.
 hee:[['triangle',1250,1500,.07,.05,0,{vib:[30,.05],decay:2}],['triangle',1320,1600,.08,.045,.11,{vib:[30,.05],decay:2}],['noise',3000,2500,.05,.015,0,{q:1}]],
 boink:[['noise',1800,900,.03,.05,0,{q:.2}],['sine',520,260,.18,.12,0,{vib:[18,.1],decay:3}],['triangle',300,180,.08,.05,.12,{decay:4}]],
 patter:[0,.14,.27,.41,.55].map((t,i)=>['noise',2300-i*60,1800,.03,.06,t,{q:.4,decay:5}])
}

// Cues that get a small random pitch spread so repeats don't sound machine-made.
export const varied=['allyStep','stepWood','stepGrass','stepPlastic','land','jump','slide','punch','pistol','windup','buzzer',
 'ratchet','clack','latch','shotgun','longspring','reload','nadeBounce','firecracker','puff','hurt','hit']

// Ambience loops: {len s, fade s, layers}. Layers wrap past the end back to the start and beds
// crossfade into themselves, so the loop has no seam. Keys follow level.theme. Beds stay quiet in the
// 100-200 Hz band where muffled footsteps live; renderLoop high-passes everything at 40 Hz.
const toyMelody=[[0,72],[2,76],[4,79],[6,76],[8,74],[10,77],[12,81],[13,79],[14,77],
 [16,72],[18,76],[20,79],[22,84],[23,83],[24,79],[26,76],[28,74],
 [32,69],[34,72],[36,76],[38,72],[40,71],[42,74],[44,77],[46,74],
 [48,72],[50,79],[52,76],[54,74],[56,72]]
const beat=.2 // sixteenths: 64 of them (4 bars at 75 bpm) make one 12.8 s loop
export const loops={
 // No noise beds: the user found the constant hiss distracting (2026-12). Ambience is melody, ticks and birds.
 toybox:{len:12.8,fade:1.5,layers:[
  ...toyMelody.map(([t,n])=>tine(n,t*beat)).flat(),
  ...[0,16,32,48].map((t,i)=>tine([48,53,45,43][i],t*beat,.025)).flat(),
  // A wind-up clock ticks somewhere in the box.
  ...Array.from({length:32},(_,i)=>['noise',i%2?2600:2200,1800,.02,.012,i*.4,{q:.15,decay:6}])
 ]},
 yard:{len:16,fade:2,layers:[
  ...chirp(1.2,2900,3),...chirp(1.75,3300,2,.025,1.3),
  ...chirp(4.4,2500,4,.022),
  ...chirp(7.3,3600,3,.02,.7),...chirp(7.8,3100,2,.025),
  ...chirp(10.9,2700,5,.018),
  ...chirp(13.4,3400,3,.025,1.4),...chirp(15.6,2900,2,.02)
 ]}
}
// Machine hums for movers, kept apart from the theme ambience (same {len, fade, layers} shape, played by play.loop).
// Belt: a soft rolling rumble with roller clicks; quiet on its own, main.js scales it by distance.
export const hums={
 belt:{len:2.4,fade:.6,layers:[
  // Tremolo at 10 cycles per loop (rollers passing) so the wrap stays seamless.
  ['noise',140,140,0,.11,0,{bed:true,q:1.1,trem:[10/2.4,.35]}],
  ['noise',520,520,0,.03,0,{bed:true,q:.9,trem:[10/2.4,.5]}],
  ...[0,.3,.6,.9,1.2,1.5,1.8,2.1].map((t,i)=>['noise',i%2?1500:1300,900,.018,.025,t,{q:.15,decay:6}])
 ]}
}
