// Living toys: little scenery figures on every map that get on with their own fun (a toy soldier band parading,
// a tea party, grazing dinosaurs, pirates...) and are quietly amused when robots fight near them: they pause, turn
// to watch, chuckle, cover a smile or tip a polite golf clap after a K.O., then go back to playing.
// Scenery only: no level boxes (players, bullets and bots pass through), no damage, no score. A shot that hits one
// knocks it over with a soft boink; it gets back up a few seconds later.
// Each part shape is one InstancedMesh plus its ink hull, shared by every toy using it, so a map's toys cost a few
// dozen draw calls. update() writes matrices into preallocated objects: no per-frame allocation.
import {baker,merge,toon,inkMat,NAVY,CREAM,GOLD,STEEL,WOOD} from './mesh.js'
const {PI,sin,cos,abs,min,max,hypot,atan2,random}=Math
const clamp=(x,l,h)=>max(l,min(h,x)),wrap=a=>atan2(sin(a),cos(a)),mixv=(a,b,k)=>a+(b-a)*k
const RED=0xe8402f,WHITE=0xfbf6ee,SKIN=0xffd2b0,BLACK=0x23242f,BLUE=0x2f7fe0,YELLOW=0xffcf3c,ORANGE=0xff8a1f,
 PINK=0xff9ec8,GREEN=0x4cbf5a,BROWN=0xa8683a,TAN=0xe8c08f,GREY=0x7f93a8,SILVER=0xdfe7ef,CHEEK=0xff9a9a
const eyes=(B,y,z,dx=.045,s=.028)=>{for(const k of [-1,1])B.add(BLACK,k*dx,y,z,s,s*1.2,.02,'ball8',null,{line:0})}

// Part shapes, each built around its own pivot (toys face +z, feet at y=0; the toy's left is +x).
const arm=(sleeve,hand,len=.22,w=.08)=>B=>{B.add(sleeve,0,-len/2,0,w,len,w,'cyl8');B.add(hand,0,-len-.04,0,w,w,w,'ball8')}
const SHAPES={
 // Toy soldiers: red coat, white cross belts, navy trousers, black bearskin.
 soldierBody(B){
  B.add(NAVY,0,.43,0,.28,.08,.19);B.add(RED,0,.57,0,.3,.26,.2);B.add(WHITE,0,.47,0,.31,.04,.21,'box',null,{line:0})
  for(const k of [-1,1]){B.add(WHITE,0,.58,.104,.04,.3,.01,'box',[0,0,k*.62],{line:0});B.add(GOLD,k*.17,.69,0,.08,.04,.12,'ball8',null,{line:.01})}
  for(const y of [.55,.63])B.add(GOLD,0,y,.105,.03,.03,.02,'ball8',null,{line:0})
 },
 soldierHead(B){
  B.add(SKIN,0,.09,0,.19,.19,.18,'ball8');eyes(B,.1,.085,.04,.025)
  for(const k of [-1,1])B.add(CHEEK,k*.06,.06,.07,.035,.025,.02,'ball8',null,{line:0})
  B.add(BLACK,0,.28,0,.2,.26,.2,'cyl8');B.add(BLACK,0,.41,0,.2,.08,.2,'ball8',null,{line:0});B.add(GOLD,0,.22,.1,.06,.06,.02,'ball8',null,{line:0})
 },
 soldierArm:arm(RED,WHITE,.24),
 soldierLeg(B){B.add(NAVY,0,-.17,0,.1,.32,.1,'cyl8');B.add(BLACK,0,-.37,.02,.11,.07,.16)},
 fife(B){B.add(0xd9c08a,-.14,.05,.13,.022,.32,.022,'cyl8',[0,0,PI/2],{line:.01});B.add(GOLD,-.3,.05,.13,.026,.02,.026,'cyl8',[0,0,PI/2],{line:0})},
 snareDrum(B){B.add(WHITE,0,.42,.19,.27,.13,.27,'cyl8');for(const y of [.36,.48])B.add(RED,0,y,.19,.28,.025,.28,'cyl8',null,{line:0})},
 stick(B){B.add(WOOD,0,-.02,.11,.018,.24,.018,'cyl8',[PI/2,0,0],{line:.008})},
 bassDrum(B){B.add(WHITE,0,.52,.22,.42,.16,.42,'cyl8',[0,0,PI/2]);for(const k of [-1,1])B.add(BLUE,k*.08,.52,.22,.43,.03,.43,'cyl8',[0,0,PI/2],{line:0});B.add(GOLD,.085,.52,.22,.02,.1,.1,'star',null,{line:0})},
 mallet(B){B.add(WOOD,0,-.02,.08,.02,.18,.02,'cyl8',[PI/2,0,0],{line:.008});B.add(WHITE,0,-.02,.18,.06,.06,.06,'ball8',null,{line:.01})},
 baton(B){B.add(GOLD,0,-.2,0,.025,.46,.025,'cyl8',null,{line:.01});B.add(GOLD,0,-.45,0,.07,.07,.07,'ball8',null,{line:.01})},
 plume(B){B.add(WHITE,0,.5,0,.06,.16,.06,'ball8',null,{line:.01});B.add(RED,0,.44,0,.07,.05,.07,'ball8',null,{line:0})},
 // Knights on the castle walls.
 knightBody(B){
  for(const k of [-1,1]){B.add(STEEL,k*.07,.17,0,.1,.34,.1,'cyl8');B.add(STEEL,k*.07,.03,.03,.11,.06,.16)}
  B.add(STEEL,0,.5,0,.3,.32,.22);B.add(0x2f5fd0,0,.45,0,.27,.38,.235,'box',null,{line:0});B.add(GOLD,0,.52,.12,.09,.09,.02,'star',null,{line:0})
  B.add(WOOD,0,.37,0,.32,.04,.24,'box',null,{line:0})
 },
 knightHead(B){B.add(STEEL,0,.1,0,.2,.2,.2,'cyl8');B.add(STEEL,0,.2,0,.2,.12,.2,'ball8',null,{line:0});B.add(BLACK,0,.12,.1,.14,.025,.02,'box',null,{line:0});B.add(RED,0,.3,-.02,.05,.14,.13,'ball8')},
 knightArm:arm(STEEL,GREY,.22,.085),
 sword(B){B.add(SILVER,0,-.22,.02,.035,.36,.012);B.add(GOLD,0,-.04,.02,.12,.025,.03,'box',null,{line:.01});B.add(GOLD,0,.03,.02,.035,.035,.035,'ball8',null,{line:0})},
 shield(B){B.add(0x2f5fd0,.06,-.13,0,.025,.24,.19);B.add(GOLD,.074,-.13,0,.01,.09,.09,'star',null,{line:0})},
 // Toy cars with big windscreen eyes.
 ...Object.fromEntries([['carRed',RED],['carBlue',BLUE],['carYellow',YELLOW]].map(([n,c])=>[n,B=>{
  B.add(c,0,.17,0,.5,.18,.9);B.add(c,0,.33,-.06,.42,.17,.46);B.add(WHITE,0,.34,.17,.36,.13,.02,'box',[-.35,0,0],{line:0})
  for(const k of [-1,1]){
   B.add(BLACK,k*.08,.33,.185,.06,.07,.02,'ball8',null,{line:0});B.add(YELLOW,k*.16,.19,.452,.08,.06,.02,'ball8',null,{line:0})
   for(const z of [-.28,.28])B.add(BLACK,k*.25,.09,z,.18,.08,.18,'cyl8',[0,0,PI/2],{line:.01})
  }
  B.add(GREY,0,.1,.455,.36,.04,.03,'box',null,{line:0})
 }])),
 // Spinning top with a face on its band.
 top(B){
  B.add(RED,0,.13,0,.5,.26,.5,'cone8',[PI,0,0]);B.add(YELLOW,0,.28,0,.52,.06,.52,'cyl8');B.add(BLUE,0,.35,0,.48,.14,.48,'ball8')
  B.add(WOOD,0,.48,0,.05,.18,.05,'cyl8');eyes(B,.29,.26,.07,.04)
 },
 // Tea party: teddies and dolls, sitting on the tablecloth.
 teddyBody(B){
  B.add(BROWN,0,.2,0,.34,.36,.3,'ball8');B.add(TAN,0,.2,.1,.2,.22,.12,'ball8',null,{line:0})
  for(const k of [-1,1]){B.add(BROWN,k*.1,.07,.13,.12,.12,.22,'ball8');B.add(TAN,k*.1,.07,.24,.08,.08,.02,'ball8',null,{line:0})}
  B.add(RED,0,.37,.12,.13,.06,.04,'box',null,{line:.01})
 },
 teddyHead(B){
  B.add(BROWN,0,.12,0,.26,.24,.23,'ball8');for(const k of [-1,1])B.add(BROWN,k*.11,.23,0,.09,.09,.06,'ball8')
  B.add(TAN,0,.08,.1,.11,.08,.07,'ball8',null,{line:0});B.add(BLACK,0,.1,.135,.04,.03,.03,'ball8',null,{line:0});eyes(B,.15,.105,.055,.03)
 },
 teddyArm:arm(BROWN,BROWN,.13,.09),
 teacup(B){B.add(WHITE,0,-.03,.04,.08,.06,.08,'cyl8',null,{line:.008});B.add(PINK,0,0,.04,.085,.012,.085,'cyl8',null,{line:0})},
 dollBody(B){
  B.add(PINK,0,.18,0,.3,.36,.3,'taper',[PI,0,0]);B.add(PINK,0,.41,0,.15,.14,.12);B.add(WHITE,0,.2,.12,.14,.2,.04,'box',null,{line:0})
  for(const k of [-1,1])B.add(BLACK,k*.05,.02,.08,.06,.04,.08,'box',null,{line:0})
 },
 dollHead(B){
  B.add(SKIN,0,.09,0,.17,.17,.16,'ball8');B.add(YELLOW,0,.12,-.025,.19,.17,.17,'ball8');B.add(YELLOW,0,.21,-.05,.08,.08,.08,'ball8')
  B.add(RED,0,.25,-.05,.1,.04,.04,'box',null,{line:.008});eyes(B,.1,.077,.035,.022)
  for(const k of [-1,1])B.add(CHEEK,k*.05,.06,.066,.03,.02,.02,'ball8',null,{line:0})
 },
 dollArm:arm(PINK,SKIN,.13,.06),
 // Astronauts.
 astroBody(B){
  for(const k of [-1,1]){B.add(WHITE,k*.07,.14,0,.11,.28,.12);B.add(GREY,k*.07,.03,.02,.12,.06,.15,'box',null,{line:0})}
  B.add(WHITE,0,.42,0,.28,.3,.2);B.add(BLUE,0,.45,.105,.12,.08,.01,'box',null,{line:0});B.add(RED,.08,.5,.105,.04,.03,.01,'box',null,{line:0})
  B.add(0xd8dde6,0,.44,-.14,.22,.26,.1)
 },
 astroHead(B){B.add(WHITE,0,.12,0,.26,.26,.26,'ball8');B.add(GOLD,0,.12,.07,.19,.15,.14,'ball8',null,{line:.01})},
 astroArm:arm(WHITE,GREY,.2,.08),
 // Wind-up robot dog.
 dogBody(B){
  B.add(STEEL,0,.22,0,.22,.16,.36);for(const x of [-1,1])for(const z of [-1,1])B.add(GREY,x*.07,.08,z*.12,.06,.16,.06,'cyl8')
  B.add(RED,0,.27,.17,.2,.05,.03,'box',null,{line:0})
 },
 dogHead(B){
  B.add(STEEL,0,.05,.06,.18,.15,.18);B.add(GREY,0,.02,.17,.1,.08,.08);B.add(BLACK,0,.04,.215,.04,.03,.02,'ball8',null,{line:0})
  for(const k of [-1,1]){B.add(YELLOW,k*.05,.08,.155,.045,.045,.02,'ball8',null,{line:0});B.add(RED,k*.1,.08,.03,.03,.11,.07,'box',[0,0,k*.35])}
 },
 dogTail(B){B.add(GREY,0,.06,-.04,.025,.16,.025,'cyl8',[-.5,0,0],{line:.01});B.add(RED,0,.13,-.08,.05,.05,.05,'ball8',null,{line:0})},
 windKey(B){B.add(GOLD,0,.04,0,.025,.08,.025,'cyl8',null,{line:.008});for(const k of [-1,1])B.add(GOLD,k*.05,.1,0,.08,.06,.02,'ball8',null,{line:.008})},
 // Plastic dinosaurs.
 ...Object.fromEntries([['bronto',GREEN,0x2f8f45],['trike',ORANGE,0xd4631a]].flatMap(([n,c,d])=>[
  [n+'Body',B=>{
   B.add(c,0,.3,0,.36,.3,.6,'ball8');B.add(0xfff0b0,0,.24,.03,.26,.16,.42,'ball8',null,{line:0})
   for(const x of [-1,1])for(const z of [-1,1])B.add(c,x*.11,.1,z*.17,.1,.22,.1,'cyl8')
   for(const [x,z] of [[.1,.05],[-.08,-.12],[.02,-.02]])B.add(d,x,.43,z,.08,.03,.08,'ball8',null,{line:0})
  }],
  [n+'Tail',B=>B.add(c,0,-.03,-.2,.12,.42,.12,'cone8',[-PI/2,0,0])]
 ])),
 brontoHead(B){B.add(GREEN,0,.17,.09,.09,.36,.09,'cyl8',[.5,0,0]);B.add(GREEN,0,.33,.18,.13,.1,.17,'ball8');eyes(B,.36,.24,.035,.022)},
 trikeHead(B){
  B.add(ORANGE,0,0,.1,.18,.15,.2,'ball8');B.add(0xffb46b,0,.07,-.01,.3,.04,.3,'cyl8',[PI/2,0,0]);eyes(B,.04,.19,.05,.025)
  for(const k of [-1,1])B.add(CREAM,k*.05,.1,.16,.03,.13,.03,'cone8',[1.2,0,0],{line:.008})
  B.add(CREAM,0,.02,.21,.03,.07,.03,'cone8',[1.1,0,0],{line:.008})
 },
 // Garden gnomes.
 gnomeBody(B){
  B.add(BLUE,0,.2,0,.3,.36,.28,'taper',[PI,0,0]);B.add(BLACK,0,.27,0,.24,.04,.22,'cyl8',null,{line:0});B.add(GOLD,0,.27,.11,.05,.04,.02,'box',null,{line:0})
  for(const k of [-1,1])B.add(BROWN,k*.06,.03,.05,.09,.06,.13,'box',null,{line:.01})
 },
 gnomeHead(B){
  B.add(SKIN,0,.06,.02,.16,.15,.15,'ball8');B.add(0xffa08a,0,.06,.1,.06,.06,.06,'ball8',null,{line:0});eyes(B,.09,.09,.035,.022)
  B.add(WHITE,0,-.04,.06,.17,.2,.12,'cone8',[PI,0,0]);B.add(RED,0,.26,-.01,.19,.32,.19,'cone8',[-.15,0,0])
 },
 gnomeArm:arm(BLUE,SKIN,.15,.07),
 // Pedal-car racer.
 racerBody(B){
  B.add(RED,0,.17,0,.42,.16,.8);B.add(RED,0,.24,.22,.36,.1,.3,'ball8');B.add(WHITE,0,.26,-.02,.2,.01,.2,'cyl8',[0,0,PI/2],{line:0})
  for(const x of [-1,1])for(const z of [-1,1])B.add(BLACK,x*.22,.09,z*.26,.18,.08,.18,'cyl8',[0,0,PI/2],{line:.01})
  B.add(BLACK,0,.34,.12,.13,.02,.13,'cyl8',[.5,0,0],{line:0});B.add(BLUE,0,.38,-.08,.2,.22,.15)
  for(const k of [-1,1])B.add(BLUE,k*.09,.37,.03,.05,.05,.18,'box',[.2,0,0],{line:0})
 },
 racerHead(B){B.add(YELLOW,0,.09,0,.19,.18,.19,'ball8');B.add(BLACK,0,.08,.075,.14,.06,.05,'box',null,{line:0});B.add(RED,0,.15,0,.04,.04,.2,'box',null,{line:0})},
 // Pirates.
 pirateBody(B){
  for(const k of [-1,1]){B.add(BLACK,k*.07,.15,0,.1,.3,.1,'cyl8');B.add(BROWN,k*.07,.03,.03,.11,.06,.15,'box',null,{line:0})}
  B.add(WHITE,0,.47,0,.28,.28,.2);for(let i=0;i<3;i++)B.add(RED,0,.42+i*.07,0,.285,.025,.205,'box',null,{line:0})
  B.add(BLACK,0,.34,0,.29,.05,.21,'box',null,{line:0});B.add(GOLD,0,.34,.106,.05,.04,.02,'box',null,{line:0})
 },
 pirateHead(B){
  B.add(SKIN,0,.09,0,.18,.18,.17,'ball8');B.add(RED,0,.15,-.01,.2,.1,.19,'ball8');B.add(RED,-.06,.14,-.1,.05,.08,.05,'ball8',null,{line:0})
  B.add(BLACK,.04,.1,.083,.05,.045,.02,'ball8',null,{line:0});B.add(BLACK,0,.12,0,.185,.012,.175,'cyl8',[0,0,-.3],{line:0})
  B.add(BLACK,-.04,.1,.083,.025,.03,.02,'ball8',null,{line:0});B.add(BROWN,0,.02,.06,.15,.08,.08,'ball8',null,{line:0})
 },
 pirateArm:arm(WHITE,SKIN,.22,.08),
 cutlass(B){B.add(SILVER,0,-.2,.03,.03,.32,.012,'box',[.15,0,0]);B.add(GOLD,0,-.03,.02,.1,.03,.04,'box',null,{line:.008})},
 telescope(B){B.add(GOLD,0,-.1,.02,.05,.26,.05,'cyl8',null,{line:.01});B.add(WOOD,0,-.2,.02,.06,.08,.06,'cyl8',null,{line:0})},
 // Sandcastle builders in bucket sun hats.
 diggerBody(B){
  for(const k of [-1,1]){B.add(SKIN,k*.06,.12,0,.08,.24,.08,'cyl8');B.add(BLUE,k*.06,.02,.02,.09,.04,.12,'box',null,{line:0})}
  B.add(YELLOW,0,.33,0,.24,.24,.17);B.add(RED,0,.3,.087,.12,.04,.01,'box',null,{line:0})
 },
 diggerHead(B){B.add(SKIN,0,.08,0,.17,.17,.16,'ball8');eyes(B,.09,.078,.035,.022);B.add(RED,0,.15,0,.26,.03,.26,'cyl8');B.add(RED,0,.2,0,.16,.1,.16,'taper')},
 diggerArm:arm(SKIN,SKIN,.16,.06),
 spade(B){B.add(BLUE,0,-.12,0,.025,.3,.025,'cyl8',null,{line:.008});B.add(BLUE,0,-.3,0,.12,.12,.02,'box',null,{line:.01})},
 bucket(B){B.add(0x2fa860,0,-.1,0,.15,.15,.15,'taper');B.add(0xf1d08a,0,-.03,0,.13,.02,.13,'cyl8',null,{line:0})},
 // Rubber duck.
 duckBody(B){
  B.add(YELLOW,0,.13,0,.3,.22,.38,'ball8');B.add(YELLOW,0,.2,-.17,.1,.12,.1,'cone8',[-.6,0,0])
  for(const k of [-1,1])B.add(0xffb800,k*.14,.15,-.02,.04,.1,.18,'ball8',null,{line:0})
 },
 duckHead(B){B.add(YELLOW,0,.1,.02,.2,.19,.19,'ball8');B.add(ORANGE,0,.08,.13,.12,.05,.09,'ball8');eyes(B,.13,.1,.05,.025)}
}

// Kinds: parts as [slot, shape, parent slot, pivot], plus the toy's height (for knock-over hits), its idle act
// and how it shows amusement. clap needs free hands.
const soldier=(extra,act)=>({h:.95,act,amuse:['chuckle','glance','chuckle','tilt'],parts:[['body','soldierBody'],
 ['head','soldierHead','body',[0,.73,0]],['armL','soldierArm','body',[.19,.68,0]],['armR','soldierArm','body',[-.19,.68,0]],
 ['legL','soldierLeg','body',[.07,.42,0]],['legR','soldierLeg','body',[-.07,.42,0]],...extra]})
const figure=(name,h,neck,shoulder,act,amuse,extra=[])=>({h,act,amuse,parts:[['body',name+'Body'],['head',name+'Head','body',[0,neck,0]],
 ['armL',name+'Arm','body',[shoulder[0],shoulder[1],0]],['armR',name+'Arm','body',[-shoulder[0],shoulder[1],0]],...extra]})
export const KINDS={
 fifer:soldier([['fife','fife','head',[0,0,0]]],'fife'),
 snare:soldier([['drum','snareDrum','body',[0,0,0]],['stickL','stick','armL',[0,-.26,0]],['stickR','stick','armR',[0,-.26,0]]],'snare'),
 bass:soldier([['drum','bassDrum','body',[0,0,0]],['malletL','mallet','armL',[0,-.26,0]],['malletR','mallet','armR',[0,-.26,0]]],'bass'),
 major:soldier([['plume','plume','head',[0,0,0]],['baton','baton','armR',[0,-.26,0]]],'major'),
 knight:figure('knight',.95,.68,[.19,.64],'guard',['chuckle','glance','clap','tilt'],[['sword','sword','armR',[0,-.26,0]],['shield','shield','armL',[0,0,0]]]),
 ...Object.fromEntries(['carRed','carBlue','carYellow'].map(n=>[n,{h:.45,act:'parked',amuse:['bounce','tilt'],parts:[['body',n]]}])),
 top:{h:.55,act:'spin',amuse:['wobble'],order:'XZY',parts:[['body','top']]},
 teddy:figure('teddy',.62,.38,[.15,.3],'tea',['cover','chuckle','clap','tilt'],[['cup','teacup','armR',[0,-.17,0]]]),
 doll:figure('doll',.75,.49,[.1,.45],'tea',['cover','tilt','clap','glance'],[['cup','teacup','armR',[0,-.17,0]]]),
 astronaut:figure('astro',.85,.58,[.17,.54],'wave',['chuckle','clap','tilt']),
 dog:{h:.45,act:'potter',amuse:['wag','tilt'],parts:[['body','dogBody'],['head','dogHead','body',[0,.3,.18]],['tail','dogTail','body',[0,.26,-.18]],['key','windKey','body',[0,.3,-.04]]]},
 bronto:{h:.8,act:'graze',amuse:['tilt','chuckle'],parts:[['body','brontoBody'],['head','brontoHead','body',[0,.36,.24]],['tail','brontoTail','body',[0,.3,-.28]]]},
 trike:{h:.6,act:'graze',amuse:['tilt','chuckle'],parts:[['body','trikeBody'],['head','trikeHead','body',[0,.3,.3]],['tail','trikeTail','body',[0,.3,-.28]]]},
 gnome:figure('gnome',.75,.4,[.13,.34],'sway',['beard','chuckle','clap','glance']),
 racer:{h:.6,act:'race',amuse:['chuckle','glance'],parts:[['body','racerBody'],['head','racerHead','body',[0,.5,-.08]]]},
 pirate:figure('pirate',.9,.63,[.18,.6],'sail',['chuckle','beard','clap','glance'],[['sword','cutlass','armR',[0,-.26,0]]]),
 lookout:figure('pirate',.9,.63,[.18,.6],'lookout',['chuckle','glance'],[['scope','telescope','armR',[0,-.26,0]]]),
 digger:figure('digger',.7,.46,[.14,.42],'dig',['cover','chuckle','clap'],[['spade','spade','armR',[0,-.2,0]]]),
 carrier:figure('digger',.7,.46,[.14,.42],'carry',['chuckle','glance'],[['bucket','bucket','armL',[0,-.2,0]]]),
 duck:{h:.4,act:'bob',amuse:['wobble','tilt'],parts:[['body','duckBody'],['head','duckHead','body',[0,.24,.1]]]}
}

// Placements per map id: [kind, x, z, yaw, {y: height hint for groundAt, at: exact feet height, s: scale, ...}].
// yaw follows the game: forward = (sin yaw, -cos yaw). Band routes are closed loops on the ground floor: a grand tour
// through every room the band can march through and past every set piece (toys.test.js lists the few it can't reach),
// in by one door and out by another wherever a room has two, so it never about-turns. Built from a room-by-room plan:
// a grid search with 0.9 m clearance (0.75 m through the narrowest doors) from door to door, keeping right in
// doorways it uses twice, then pulled straight. Clear of walls, props, ramps, belts, the car lift, the plant spots and
// the other toys; a lap at PARADE m/s takes 6 to 9 minutes, longer when the band stops to watch a fight. Moving toys
// carry their own path (`path`, closed) or wander zone (`zone:[x,z,r]`).
const N=0,S=PI,E=PI/2,W=-PI/2
const BAND=['major','fifer','fifer','fifer','snare','snare','bass']
// The parade's marching speed (m/s).
export const PARADE=1.1
export const PLACES={
 toybox:{band:[[13.25,34],[29.25,34.25],[33,-4.25],[33.25,-7.25],[26.25,-15.75],[25.75,-17.5],[23,-28.25],[20.75,-28.5],[17,-31],[13,-34.5],[8.75,-35.5],[8,-35.5],[7.75,-35.75],[6.75,-36.5],[-9.25,-36.5],[-20,-28.75],[-20.75,-28.5],[-23.25,-28.5],[-27,-22],[-28.25,-23],[-30,-23.25],[-31.25,-23.25],[-36.5,-21.75],[-36.75,-21.5],[-36.75,-18.5],[-34.5,-16.75],[-31.25,-9.25],[-30.5,15.25],[-27.25,34.25],[-10.75,34],[-1.5,31.25],[-1.5,2.75],[6.5,-10.75],[6.5,-35.25],[6.75,-35.5],[9.25,-35.5],[20.75,-27.5],[23.25,-27.5],[24.75,-19.75],[25.75,-17.25],[23.25,-10],[20.75,-10],[18.75,-9.75],[18.5,-9.5],[10.25,-9.5],[9.25,-10],[6.75,-10],[-6.75,-6],[-9.25,-6],[-23.5,-6.75],[-23.5,-9.25],[-31,-14],[-31.25,-6.75],[-30.5,15.25],[-27.25,34.25],[-10.75,34]],toys:[
  ['knight',-31.8,-25,S,{y:8}],['knight',-35.6,-25,S,{y:8}],['knight',-30.5,-8.9,S,{y:3.3}],
  ['carRed',24.3,-29.2,.4],['carBlue',31.8,-29.1,-.3],['carYellow',15,-37.2,E],
  ['top',34.2,20,0,{zone:[34.2,20,.7],s:1.8}],['top',34.4,4,0,{zone:[34.4,4,.5],s:1.3}]]},
 bunk:{band:[[-29.25,31.75],[-30.75,-11.25],[-26,-18.25],[-25.75,-20],[-26.25,-23.75],[-27,-25.25],[-32,-25.25],[-31.5,-28.25],[-27.75,-27.25],[-23.75,-27.25],[-23.25,-27.5],[-20.75,-27.5],[-9.25,-35.5],[9.25,-35.5],[20.75,-27.5],[23.25,-27.5],[30,-25],[27.25,-23.25],[26.25,-22.25],[25.75,-20.5],[25.75,-18.75],[26.75,-17.25],[27.75,-16.25],[29.5,-15.75],[31.25,-15.75],[32,-16.25],[30.75,-11.25],[30.25,14.5],[29.25,31.75],[8.75,31.75],[-2.5,31.25],[-2.5,6.75],[-8.75,-2],[-29.25,-2],[-30.75,-8.75],[-31,-15],[-23.25,-13.75],[-20.75,-13.75],[-11.25,-16.5],[-8.75,-16.5],[5.5,-18.75],[5.5,-35.25],[6.75,-35.5],[9.25,-35.5],[20.75,-27.5],[23.25,-27.5],[23.25,-16.25],[20.75,-16.25],[16,-11],[11.25,-18.5],[8.75,-18.5],[-8,-9.25],[-8,-6.75],[-1.75,-2.25],[-1.5,-2],[8.75,0],[29.25,0],[29.25,31.75]],toys:[
  ['teddy',-35.5,-16.6,S,{y:1,s:1.5}],['doll',-35.5,-12.9,N,{y:1,s:1.4}],['teddy',-34.4,-14.9,W,{y:1,tips:true,s:1.5}],['doll',-33.4,-27.6,W,{s:1.4}],
  ['astronaut',36.3,-13,W,{y:2,s:1.3}],['astronaut',17.4,-19.3,S,{y:1.2,s:1.3}],
  ['dog',-33.5,34,E,{zone:[-33.5,34,.6],s:1.5}]]},
 yard:{band:[[-39.75,-11.25],[-39.25,-21.75],[15.25,-23.5],[16.25,-31.5],[18.75,-29],[20,-25.5],[28.75,-26],[28.75,-30.75],[32.5,-31],[31.5,-23.25],[32.25,-21.75],[32.25,-9.75],[31.75,-8.75],[31.5,23.25],[19,27],[19,35.5],[16.25,35.5],[16.75,33.75],[16.75,26.5],[15.25,23.5],[12.75,23.5],[8.25,21.75],[-32.75,21.75],[-33,22],[-39.25,21.75],[-39.75,8.75],[-39.25,2.5],[-24.75,2.5],[-4.75,1.25],[6.25,-8.75],[6.25,-21.25],[12.75,-23.5],[31.5,-23.25],[32.25,-21.75],[32.25,-9.75],[31.75,-8.75],[31.25,6.5],[19.75,7],[8.75,6.5],[3.75,8.75],[3.75,11.25],[4.5,14],[3.75,21.25],[-32.75,21.75],[-33,22],[-39.25,21.75],[-39.75,8.75]],toys:[
  ['bronto',24,-34.6,W,{s:1.5}],['trike',28.5,-34.6,E,{s:1.6}],['bronto',33.6,-34.6,W,{s:.9}],
  ['gnome',2.8,14,E,{s:1.3}],['gnome',7.2,16.8,W,{s:1.3}],['gnome',9.2,-9.2,-PI*.75,{s:1.3}],
  ['racer',-30,23.4,E,{path:[[-30,23.4],[8,23.4],[8.75,24.15],[8,24.9],[-30,24.9],[-30.75,24.15]],speed:3,s:1.2}]]},
 park:{band:[[-29.25,35.75],[-30.75,-13.25],[-35,-19],[-36,-20],[-36.5,-27],[-33,-27],[-26.75,-28],[-23.25,-31.5],[-20.75,-31.5],[-9.25,-39.5],[9.25,-39.5],[18,-38.5],[19.25,-34.25],[19.5,-34],[20.75,-31.5],[23.25,-31.5],[29,-29.5],[27.75,-27.75],[26.75,-23.25],[26.75,-21.75],[27.75,-20.25],[28.75,-19.25],[30.5,-18.75],[32,-18.75],[32,-17.5],[33.75,-14],[30.75,-13.25],[30,26],[29.25,35.75],[8.75,35.75],[4.5,35.25],[4.5,8.75],[-10.75,1.75],[-29.25,1.75],[-30.75,-13.25],[-23.25,-22.5],[6.5,-24.75],[6.5,-39.25],[6.75,-39.5],[9.25,-39.5],[18,-38.5],[19.25,-34.25],[19.5,-34],[20.75,-31.5],[23.25,-31.5],[23.25,-24.5],[20.75,-24.5],[-9,-15.25],[-9,-12.75],[-2.75,-4.5],[6.75,4.25],[29.25,4.25],[29.25,35.75]],toys:[
  ['pirate',36.2,-19.5,W,{at:1.5,s:1.4}],['pirate',37.6,-28.8,W,{at:1.5,s:1.4}],['lookout',36.55,-24,W,{at:5.85,s:1.4}],
  ['digger',-38,-12.8,N,{s:1.3}],['digger',-27.6,-29.6,N,{s:1.3}],['carrier',-12,-40.2,W,{path:[[-12,-40.2],[-20,-40.2]],pingpong:true,speed:.8,s:1.3}],
  ['duck',25,-33.2,E,{zone:[25,-33.2,.5],s:1.8}],['duck',27.5,-32.5,W,{zone:[27.5,-32.5,.5],s:1.8}]]},
 // Off the conveyor line and the car lift.
 factory:{band:[[13.25,33.85],[18,32.85],[20.75,32.85],[25.5,34.35],[26.25,31.35],[17.75,31.35],[13.25,32.1],[-1.25,31.35],[-1.75,31.1],[-2.75,8.6],[-1.75,5.1],[-1.75,2.85],[2.5,-4.15],[2.75,-4.4],[8.75,-5.9],[20.75,-6.9],[21.25,-7.15],[23,-7.15],[23.25,-7.4],[29.75,-7.9],[32.75,-8.9],[32.5,-12.4],[25.75,-12.9],[25.75,-20.4],[28.5,-22.4],[28.25,-23.4],[28,-23.15],[24.5,-23.15],[24,-23.4],[24,-10.9],[23.25,-7.15],[23,-7.15],[21.25,-7.15],[20.75,-6.9],[8.75,-5.9],[6.5,-10.9],[6.5,-35.15],[6.75,-35.65],[9.25,-35.65],[12,-36.4],[19,-33.9],[19,-27.9],[11,-27.9],[10.5,-32.9],[9.25,-36.4],[-9.25,-36.4],[-20.75,-28.4],[-23.25,-28.4],[-24.25,-25.4],[-24.5,-25.15],[-28.5,-25.15],[-31,-26.4],[-32.25,-23.65],[-34,-20.65],[-35.5,-15.4],[-35.5,-12.65],[-35.25,-12.4],[-24.5,-9.15],[-24.5,-6.9],[-24.75,-5.9],[-27.25,-5.9],[-27.25,34.1],[-24.75,34.1],[-20.25,32.85],[-13.75,33.6]],toys:[
  ['carRed',-20,34.5,E],['carBlue',20,34.5,W],['top',34.5,35,0,{zone:[34.5,35,.4],s:1.5}],
  ['astronaut',4.5,-30,N,{s:1.3}],['dog',7,38.5,E,{zone:[7,38.5,.5],s:1.5}],['knight',-15,-9,S,{y:3.3}],['digger',-21,-2.7,N,{s:1.3}]]},
 town:{band:[[-31.25,33.75],[-32.75,-7.25],[-28,-11],[-26.75,-12.5],[-26.75,-20],[-27.25,-20.75],[-27.25,-23.25],[-25.25,-29.5],[-22.75,-29.5],[-20.5,-37],[-12,-37],[-11.25,-37.5],[11.25,-37.5],[13,-34],[15.5,-41],[21,-42],[22.75,-32.5],[25.25,-32.5],[29,-32],[28.75,-26.75],[35.75,-20.25],[36.5,-18.25],[36.75,-18],[37.5,-18],[32.75,-9.25],[32.75,21.25],[31.25,33.75],[28.75,33.75],[28.25,34.75],[28,35],[11,35],[10.75,34.75],[10.75,33.5],[8.75,33.75],[5.25,33.25],[4.5,22.75],[4.5,6.75],[5.25,5.25],[5.25,2.75],[-3.75,-0.25],[-4,-2.5],[-6.75,-11.25],[-9.25,-11.25],[-22.75,-8.5],[-25.25,-8.5],[-27.25,-20.75],[-27.25,-23.25],[-25.25,-29.5],[-22.75,-29.5],[-20.5,-37],[-14,-36.5],[-12,-37],[-11.25,-37.5],[-8.75,-37.5],[-6.5,-37.25],[-6.5,-12.75],[4.25,-9],[6.75,-5.5],[9.25,-5.5],[22.75,-10.5],[25.25,-10.5],[32.75,-9.25],[32.75,21.25],[31.25,33.75],[28.75,33.75],[28.25,34.75],[28,35],[11,35],[10.75,34.75],[10.75,33.5]],toys:[
  ['carRed',-35.5,28,N],['carYellow',-35,16,S],['carBlue',34,30,S],
  ['racer',-37,-4,N,{path:[[-37,-4],[-37,8],[-36.1,8.9],[-35.2,8],[-35.2,-4],[-36.1,-4.9]],speed:3,s:1.2}],
  ['dog',-12.5,-30.5,E,{zone:[-12.5,-30.5,1.2],s:1.5}],['astronaut',20,-12.8,S,{s:1.3}],['knight',-6,-12,S,{y:3.3}]]}
}

// Closed (or ping-pong) polyline: length and point/heading at a distance along it.
export function path(points,closed=true){
 const pts=closed?[...points,points[0]]:points,len=[0]
 for(let i=1;i<pts.length;i++)len.push(len[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))
 const total=len.at(-1)
 return {total,at(s,out){
  s=closed?((s%total)+total)%total:clamp(s,0,total)
  let i=1;while(i<len.length-1&&len[i]<s)i++
  const a=pts[i-1],b=pts[i],k=(s-len[i-1])/((len[i]-len[i-1])||1)
  out.x=a[0]+(b[0]-a[0])*k;out.z=a[1]+(b[1]-a[1])*k;out.yaw=atan2(b[0]-a[0],-(b[1]-a[1]))
  return out
 }}
}
// Every toy (and band member) of a map as plain data: kind, position, facing, options. Band members start along the route.
// `band` (a route) replaces the map's parade loop, or gives a band to a map without toys (Band Hill).
export function layout(mapId,band=null){
 const P=PLACES[mapId],route=band||P?.band
 if(!P&&!band)return []
 const list=(P?.toys||[]).map(([kind,x,z,yaw,o={}])=>({kind,x,z,yaw,o}))
 if(route)BAND.forEach((kind,i)=>list.push({kind,x:route[0][0],z:route[0][1],yaw:0,o:{band:i}}))
 return list
}

const shapeCache=new WeakMap()
function shape(T,name){
 if(!shapeCache.has(T))shapeCache.set(T,new Map())
 const c=shapeCache.get(T)
 if(!c.has(name)){const B=baker(T,{line:.016});SHAPES[name](B);c.set(name,{fill:merge(T,B.fill),hull:merge(T,B.hull,true)})}
 return c.get(name)
}

// createToys(T, level, mapId, {sound(name, at), band, drive}) -> {group, update(dt, beat), event(kind, at), hit(a, b), reset(), bandAt, toys}
// or null when the map has no toys (the random arena). beat: the band's music clock in beats, or null.
// band: a route replacing the parade loop; drive: () => distance along it, so the game (Band Hill) moves the band
// itself: then the band never stops to watch and can't be knocked over.
export function createToys(T,level,mapId,{sound=()=>{},band:bandRoute=null,drive=null}={}){
 const list=layout(mapId,bandRoute)
 if(!list.length)return null
 const group=new T.Group();group.name='toys'
 const floor=(x,z,y=0)=>{const g=level.groundAt(x,z,y+.3,.05);return g>-1e3?g:y}
 const BR=bandRoute||PLACES[mapId]?.band,route=BR&&path(BR),bandY=route?floor(BR[0][0],BR[0][1]):0
 // Instance slots per shape.
 const counts=new Map()
 for(const t of list)for(const [,s] of KINDS[t.kind].parts)counts.set(s,(counts.get(s)||0)+1)
 const meshes=new Map(),mat=toon(T,0xffffff,{vc:true}),ink=inkMat(T),used=new Map()
 for(const [name,n] of counts){
  const g=shape(T,name),fill=new T.InstancedMesh(g.fill,mat,n),hull=new T.InstancedMesh(g.hull,ink,n)
  fill.frustumCulled=hull.frustumCulled=false
  group.add(fill,hull);meshes.set(name,{fill,hull});used.set(name,0)
 }
 const toys=list.map((t,i)=>{
  const K=KINDS[t.kind],o=t.o
  const y=o.at??(o.band!=null?bandY:floor(t.x,t.z,o.y??0))
  const parts=K.parts.map(([slot,s,parent,at])=>({slot,mesh:meshes.get(s),i:used.set(s,used.get(s)+1).get(s)-1,parent,at:at||[0,0,0],m:new T.Matrix4(),rot:[0,0,0]}))
  const bySlot=Object.fromEntries(parts.map(p=>[p.slot,p]))
  return {id:i,kind:t.kind,K,o,x:t.x,y,z:t.z,yaw:t.yaw,home:t.yaw,s:o.s??1,parts,bySlot,
   seed:random()*100,state:'idle',w:0,wait:0,watch:0,amuse:null,amuseT:0,look:{x:0,y:0,z:0},ko:false,
   down:0,fall:[0,0],lie:0,bob:0,rx:0,rz:0,spin:0,dist:0,dir:1,pause:0,goal:null,neighbour:null,
   path:o.path?path(o.path,!o.pingpong):null,speed:o.speed??0,cur:{x:0,z:0,yaw:0}}
 })
 for(const t of toys){
  let best=Infinity
  for(const q of toys)if(q!==t){const d=hypot(q.x-t.x,q.z-t.z);if(d<best){best=d;t.neighbour=q}}
 }
 const band=toys.filter(t=>t.o.band!=null)
 let clock=0,bandS=route?route.total*.25:0,bandV=0,heeCd=0,beat0=0
 const at={x:0,z:0,yaw:0}
 // Scratch for matrices.
 const V=new T.Vector3(),Q=new T.Quaternion(),Sc=new T.Vector3(),Eu=new T.Euler(),M=new T.Matrix4(),root=new T.Matrix4(),one=new T.Vector3(1,1,1)

 function event(kind,p){
  if(!p)return
  for(const t of toys){
   if(t.state==='down')continue
   const d=hypot(p.x-t.x,(p.y??t.y)-t.y,p.z-t.z)
   if(d>(kind==='ko'?14:12)||d<.8)continue
   t.look.x=p.x;t.look.y=(p.y??t.y)+1;t.look.z=p.z
   if(t.state==='idle'){t.state='watch';t.wait=.15+random()*.6;t.watch=3+random()*1.5;t.amuse=null;t.amuseT=0;t.ko=false}
   else t.watch=min(8,max(t.watch,2.5))
   // A K.O. may earn a polite golf clap from those with free hands.
   if(kind==='ko'){t.ko=true;if(t.K.amuse.includes('clap')&&random()<.35){t.amuse='clap';t.amuseT=0;t.watch=max(t.watch,2.6)}}
  }
 }
 // Segment a->b against each toy's body sphere: knocked over, back up a few seconds later.
 function hit(a,b){
  let n=0
  for(const t of toys){
   if(t.state==='down'||drive&&t.o.band!=null)continue
   const r=t.K.h*t.s*.45,cx=t.x,cy=t.y+t.K.h*t.s*.5,cz=t.z
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=dx*dx+dy*dy+dz*dz||1
   const k=clamp(((cx-a.x)*dx+(cy-a.y)*dy+(cz-a.z)*dz)/L,0,1)
   if(hypot(a.x+dx*k-cx,a.y+dy*k-cy,a.z+dz*k-cz)>r)continue
   // Tip over along the shot, in the toy's own frame.
   const f=PI-t.yaw,l=hypot(dx,dz)||1,wx=dx/l,wz=dz/l
   t.fall[0]=wx*sin(f)+wz*cos(f);t.fall[1]=wx*cos(f)-wz*sin(f)
   t.state='down';t.down=0;t.lie=2.5+random()*1.5;t.w=0;n++
   sound('boink',{x:t.x,y:t.y,z:t.z})
  }
  return n
 }
 function reset(){for(const t of toys){t.state='idle';t.w=0;t.down=0;t.amuse=null;t.yaw=t.o.band!=null?t.yaw:t.home}}

 // ---- per-frame pose ----
 const R=(t,slot)=>t.bySlot[slot]?.rot
 const set=(r,x=0,y=0,z=0)=>{if(r){r[0]=x;r[1]=y;r[2]=z}}
 const blend=(r,x,y,z,k)=>{if(r){r[0]=mixv(r[0],x,k);r[1]=mixv(r[1],y,k);r[2]=mixv(r[2],z,k)}}
 function idle(t,beat,dt){
  const c=clock+t.seed,K=t.K
  t.bob=0;t.rx=0;t.rz=0
  for(const p of t.parts)set(p.rot)
  const step=beat*PI // one leg per beat
  switch(K.act){
   case 'fife':case 'snare':case 'bass':case 'major':{
    const lift=bandV>.2?.5:.35
    set(R(t,'legL'),lift*sin(step));set(R(t,'legR'),-lift*sin(step))
    t.bob=.03*abs(sin(step));t.rz=.04*sin(step)
    if(K.act==='fife'){set(R(t,'armL'),-1.3+.04*sin(c*13),0,-.65);set(R(t,'armR'),-1.25,0,-.12+.03*sin(c*11))}
    else if(K.act==='snare'){const h=sin(beat*PI*2);set(R(t,'armL'),-.75+.35*max(0,h),0,-.3);set(R(t,'armR'),-.75+.35*max(0,-h),0,.3)}
    else if(K.act==='bass'){const h=sin(beat*PI);set(R(t,'armL'),-1+.35*max(0,-h),0,-.5);set(R(t,'armR'),-1+.35*max(0,h),0,.5)}
    else{set(R(t,'armR'),-2.5-.45*abs(sin(beat*PI*.5)),0,-.1);set(R(t,'armL'),-.25,0,.75);set(R(t,'baton'),0,beat*PI,0)}
    set(R(t,'head'),.05*sin(step*2))
    break}
   case 'guard':{
    const look=sin(c*.35)>.6?.7*sin(c*.9):0
    set(R(t,'head'),0,look);set(R(t,'armR'),-.35,0,.1);set(R(t,'armL'),-.5,0,-.15);t.rz=.02*sin(c*.8)
    break}
   case 'parked':{const rev=(c%7)<.7;t.bob=rev?.012*abs(sin(c*45)):0;t.rz=.015*sin(c*1.3);break}
   case 'spin':{t.spin+=dt*16;t.rx=.12*sin(c*3);t.rz=.12*cos(c*3);break}
   case 'tea':{
    const period=t.o.tips?6:9,ph=(c%period)/period,sip=ph<.25?sin(ph/.25*PI):0
    set(R(t,'armR'),-1-1.1*sip,0,.45*sip);set(R(t,'armL'),-.5,0,-.2)
    set(R(t,'head'),-(t.o.tips?.55:.25)*sip,0,0)
    // Between sips: chat with the next guest.
    if(!sip&&ph>.5){const q=t.neighbour,a=atan2(q.x-t.x,-(q.z-t.z));set(R(t,'head'),.08*sin(c*7),clamp(-wrap(a-t.yaw),-1,1),0)}
    t.rz=.02*sin(c*1.2)
    break}
   case 'wave':{
    const ph=c%5,wave=ph<2?min(1,ph*3,(2-ph)*3):0,hop=(c%7)<.8?sin((c%7)/.8*PI):0
    set(R(t,'armR'),-2.9*wave-.2,0,-.2+.35*sin(c*9)*wave);set(R(t,'armL'),-.3,0,-.2)
    t.bob=.18*hop;set(R(t,'head'),-.15*wave)
    break}
   case 'potter':{
    const moving=t.goal&&t.pause<=0
    t.bob=moving?.015*abs(sin(c*14)):0
    set(R(t,'head'),moving?0:.45+.06*sin(c*20),moving?0:.3*sin(c*.8))
    set(R(t,'tail'),0,.5*sin(c*(moving?9:4)));set(R(t,'key'),0,c*4)
    break}
   case 'graze':{
    const ph=(c%9)/9,down=ph<.65
    set(R(t,'head'),down?1.05+.07*sin(c*6):.1,down?.15*sin(c*.7):.5*sin(c*1.1),0);set(R(t,'tail'),0,.3*sin(c*1.4))
    break}
   case 'sway':{
    t.rz=.05*sin(c*1.6);set(R(t,'head'),0,0,.08*sin(c*1.6))
    const hi=(c%11)<1.4;set(R(t,'armR'),hi?-2.6:-.3,0,hi?-.3+.3*sin(c*8):.15);set(R(t,'armL'),-.3,0,-.15)
    break}
   case 'race':{t.bob=.015*abs(sin(c*18));break}
   case 'sail':{
    t.rz=.04*sin(c*1.1);const fence=(c%6)<2;set(R(t,'armR'),fence?-1.5+.5*sin(c*7):-.4,0,.1);set(R(t,'armL'),-.3,0,-.4)
    set(R(t,'head'),0,.3*sin(c*.5))
    break}
   case 'lookout':{set(R(t,'armR'),-1.85,0,.35);set(R(t,'armL'),-.3,0,-.2);set(R(t,'head'),-.1,.65*sin(c*.35));t.rz=.03*sin(c*1.1);break}
   case 'dig':{const d=sin(c*3);t.rx=.25+.15*d;set(R(t,'armR'),-.7+.6*d,0,.2);set(R(t,'armL'),-.6+.4*d,0,-.3);break}
   case 'carry':{
    const moving=t.pause<=0
    t.bob=moving?.02*abs(sin(c*9)):0;t.rz=moving?.04*sin(c*9):0
    set(R(t,'armL'),moving?-.15:-1.3*min(1,t.pause),0,-.1);set(R(t,'armR'),-.2,0,.15)
    break}
   case 'bob':{t.bob=.02*sin(c*2);t.rx=.06*sin(c*1.7);t.rz=.05*sin(c*2.3);set(R(t,'head'),0,.3*sin(c*.5));break}
  }
 }
 // Watching and amusement over the idle pose. k: watch weight, a: amusement envelope.
 function amused(t,dt){
  const c=clock+t.seed,k=t.w,head=R(t,'head')
  const ang=atan2(t.look.x-t.x,-(t.look.z-t.z)),rel=wrap(ang-t.yaw)
  // Stationary toys turn their body part of the way; the band and drivers keep their heading.
  const turns=!t.o.band&&!t.path&&t.K.act!=='spin'
  if(turns&&t.state==='watch'&&t.wait<=0)t.yaw+=clamp(wrap(t.home+clamp(wrap(rel+t.yaw-t.home),-1.8,1.8)-t.yaw),-dt*2.2,dt*2.2)
  const relNow=wrap(ang-t.yaw),pitch=-clamp(atan2(t.look.y-(t.y+t.K.h),hypot(t.look.x-t.x,t.look.z-t.z)),-.6,.5)
  if(head)blend(head,pitch,-clamp(relNow,-1.3,1.3),head[2],k)
  if(!t.amuse||k<.5)return
  const a=min(1,t.amuseT*3,max(0,(2.2-t.amuseT)*2))
  if(a<=0)return
  const shake=sin(c*30),nod=sin(c*15)
  switch(t.amuse){
   case 'chuckle':t.bob+=.012*abs(shake)*a;t.rz+=.03*nod*a;if(head)head[0]+=.08*nod*a;break
   case 'bounce':t.bob+=.03*abs(sin(c*20))*a;t.rz+=.04*nod*a;break
   case 'wobble':t.rx+=.15*sin(c*9)*a;t.rz+=.15*cos(c*9)*a;break
   case 'wag':set(R(t,'tail'),0,.9*sin(c*20)*a);t.bob+=.01*abs(shake)*a;if(head)head[2]=.3*a;break
   case 'tilt':if(head){head[2]=(t.seed%2<1?.35:-.35)*a;head[0]-=.1*a}break
   case 'cover':blend(R(t,'armR'),-2.5,0,.55,a);t.bob+=.01*abs(shake)*a;if(head)head[0]+=.1*a+.05*nod*a;break
   case 'beard':blend(R(t,'armR'),-1.9+.15*sin(c*5),0,.45,a);if(head)head[2]=.12*a;t.rz+=.02*nod*a;break
   case 'clap':{const tap=.12*sin(c*22);blend(R(t,'armL'),-1.2,0,-.5-tap,a);blend(R(t,'armR'),-1.2,0,.5+tap,a);break}
   case 'glance':if(head&&t.amuseT<1){const q=t.neighbour,g=atan2(q.x-t.x,-(q.z-t.z));head[1]=mixv(head[1],-clamp(wrap(g-t.yaw),-1.3,1.3),a)}t.bob+=.008*abs(shake)*a;break
  }
 }
 function compose(t){
  const fall=t.state==='down'?clamp(t.down/.25,0,1)*(t.down>t.lie+.25?clamp(1-(t.down-t.lie-.25)/.6,0,1):1):0
  Eu.set(t.rx+fall*1.5*t.fall[0],PI-t.yaw+t.spin,t.rz-fall*1.5*t.fall[1],t.K.order||'YXZ')
  root.compose(V.set(t.x,t.y+t.bob,t.z),Q.setFromEuler(Eu),Sc.set(t.s,t.s,t.s))
  for(const p of t.parts){
   const parent=p.parent?t.bySlot[p.parent].m:root
   Eu.set(p.rot[0],p.rot[1],p.rot[2],'YXZ')
   M.compose(V.set(p.at[0],p.at[1],p.at[2]),Q.setFromEuler(Eu),one)
   p.m.multiplyMatrices(parent,M)
   p.mesh.fill.setMatrixAt(p.i,p.m);p.mesh.hull.setMatrixAt(p.i,p.m)
  }
 }
 function move(t,dt){
  const busy=t.state!=='idle'
  if(t.path){
   const want=busy?0:t.speed
   t.v=mixv(t.v??0,want,min(1,dt*2))
   if(t.o.pingpong){
    if(t.pause>0)t.pause-=dt
    else{t.dist+=t.v*dt*t.dir;if(t.dist>=t.path.total||t.dist<=0){t.dist=clamp(t.dist,0,t.path.total);t.dir*=-1;t.pause=2.2}}
   }else t.dist+=t.v*dt
   t.path.at(t.dist,at)
   t.x=at.x;t.z=at.z;if(!busy)t.yaw+=clamp(wrap(at.yaw+(t.dir<0?PI:0)-t.yaw),-dt*3,dt*3)
  }else if(t.o.zone&&t.K.act==='potter'){
   const [zx,zz,zr]=t.o.zone
   if(t.pause>0){t.pause-=dt;return}
   if(!t.goal){const a=random()*PI*2,r=random()*zr;t.goal={x:zx+cos(a)*r,z:zz+sin(a)*r}}
   if(busy)return
   const dx=t.goal.x-t.x,dz=t.goal.z-t.z,d=hypot(dx,dz)
   if(d<.1){t.goal=null;t.pause=1.5+random()*2;return}
   const want=atan2(dx,-dz);t.yaw+=clamp(wrap(want-t.yaw),-dt*3,dt*3)
   if(abs(wrap(want-t.yaw))<.5){t.x+=sin(t.yaw)*.5*dt;t.z-=cos(t.yaw)*.5*dt}
  }else if(t.o.zone){
   const [zx,zz,zr]=t.o.zone,c=clock*(t.K.act==='spin'?.9:.25)+t.seed
   t.x=zx+cos(c)*zr;t.z=zz+sin(c)*zr
   if(t.K.act==='bob'&&!busy)t.yaw=t.home+.4*sin(c)
  }
 }
 function update(dt,beat=null){
  clock+=dt;heeCd=max(0,heeCd-dt)
  if(beat==null){beat0+=dt*116/60;beat=beat0}else beat0=beat
  // The band marks time on the spot while any member watches or picks itself up.
  if(route){
   const stop=!drive&&band.some(t=>t.state!=='idle')
   bandV=mixv(bandV,stop?0:PARADE,min(1,dt*2));bandS=drive?drive():bandS+bandV*dt
   band.forEach((t,i)=>{
    const row=i?Math.ceil(i/2):0,side=i?(i%2?.45:-.45):0
    route.at(bandS-row*1.3,at)
    t.x=at.x+cos(at.yaw)*side;t.z=at.z+sin(at.yaw)*side
    if(t.state!=='down')t.yaw+=clamp(wrap(at.yaw-t.yaw),-dt*4,dt*4)
   })
  }
  for(const t of toys){
   move(t,dt)
   if(t.state==='down'){
    t.down+=dt
    if(t.down>t.lie+.85){t.state='idle';t.down=0}
   }else if(t.state==='watch'){
    if(t.wait>0)t.wait-=dt
    else{
     t.w=min(1,t.w+dt*3);t.watch-=dt
     if(!t.amuse&&t.watch<2.2+(t.ko?.6:0)){t.amuse=t.K.amuse[Math.floor(random()*t.K.amuse.length)];t.amuseT=0
      if(heeCd<=0&&random()<.22){heeCd=3;sound('hee',{x:t.x,y:t.y,z:t.z})}}
     if(t.amuse){t.amuseT+=dt;if(t.amuse==='clap'&&t.amuseT<dt*1.5&&random()<.6)sound('patter',{x:t.x,y:t.y,z:t.z})}
     if(t.watch<=0){t.state='idle';t.amuse=null}
    }
   }else{t.w=max(0,t.w-dt*1.5);if(t.w===0&&!t.path&&!t.o.zone&&t.o.band==null)t.yaw+=clamp(wrap(t.home-t.yaw),-dt,dt)}
   if(t.state!=='down'){idle(t,beat,dt);amused(t,dt)}
   compose(t)
  }
  for(const {fill,hull} of meshes.values())fill.instanceMatrix.needsUpdate=hull.instanceMatrix.needsUpdate=true
 }
 update(0)
 return {group,toys,update,event,hit,reset,get bandAt(){const m=band[0];return m?{x:m.x,y:m.y,z:m.z}:null}}
}
