// Pooled comic effects: tracers, toy projectiles (foam and suction darts that stick, bubbles, pom-poms), sparks/confetti, talc smoke, booms, onomatopoeia sprites, camera shake.
import {toon,inkMat,geo,canvas} from './mesh.js'
import {ACCENTS} from './robots.js'
const CONFETTI=[0xff5037,0xffcf3c,0x2f7fe0,0x2fa860,0xff8fa8,0x9a52d0,0xffffff]
const rand=(a,b)=>a+Math.random()*(b-a)
// Toy blaster projectiles by weapon id, in the gun's accent colour: darts fly the hitscan path then stick to walls (or bounce off robots);
// bubbles and pom-poms just fly. speed m/s, but every flight lasts at most FLIGHT s so hits never lag far.
export const DARTS={popper:{body:ACCENTS.popper,tip:0xff8a1f,len:.2,r:.034,speed:70,cup:false},
 ratchet:{body:ACCENTS.ratchet,tip:0xff8a1f,len:.28,r:.027,speed:90,cup:true},
 longspring:{body:ACCENTS.longspring,tip:0xff8a1f,len:.5,r:.042,speed:110,cup:true}}
// Stuck darts hang on the wall for DART_HOLD seconds, then drop off and vanish: nothing is left lying in the world.
export const DART_FLY=24,DART_STUCK=48,DART_HOLD=1.5
const FLIGHT=.3
export function createFx(T,scene,camera=null){
 const root=new T.Group();root.name='fx';scene.add(root)
 const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),Z=new T.Vector3(0,0,1),E=new T.Euler(),C=new T.Color()
 const ZERO=new T.Matrix4().makeScale(0,0,0)
 function pool(g,mat,n){
  const m=new T.InstancedMesh(g,mat,n);m.frustumCulled=false
  for(let i=0;i<n;i++){m.setMatrixAt(i,ZERO);m.setColorAt?.(i,C.set(0xffffff))}
  root.add(m);return m
 }
 const basic=c=>new T.MeshBasicMaterial({color:c})
 const tracers=pool(geo(T,'box'),basic(0xffffff),64),tr=[]
 const bits=pool(geo(T,'box'),basic(0xffffff),480),pt=[]
 const puffs=pool(geo(T,'ball'),toon(T,0xffffff),120),puffInk=pool(geo(T,'ball'),inkMat(T),120),pf=[]
 const balls=pool(geo(T,'ball'),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false}),10),bl=[]
 // Darts: slots [0,DART_FLY) fly (and bounce off robots), [DART_FLY,+DART_STUCK) stick in walls for DART_HOLD s, then fall away.
 const dartBody=pool(geo(T,'cyl8'),toon(T,0xffffff),DART_FLY+DART_STUCK),dartTip=pool(geo(T,'ball8'),toon(T,0xffffff),DART_FLY+DART_STUCK)
 const slot=i=>({i,on:0,kind:null,a:new T.Vector3(),b:new T.Vector3(),d:new T.Vector3(),v:new T.Vector3(),t:0,dur:0,s:0,land:null})
 const ds=Array.from({length:DART_FLY+DART_STUCK},(_,i)=>slot(i))
 const bubbles=pool(geo(T,'ball8'),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthWrite:false}),48)
 const poms=pool(geo(T,'ball8'),toon(T,0xffffff),40)
 const bs=Array.from({length:48},(_,i)=>slot(i)),ps=Array.from({length:40},(_,i)=>slot(i))
 const Y=new T.Vector3(0,1,0),D=new T.Vector3()
 const sprites=[],textures=new Map()
 let tq=0,pq=0,fq=0,bq=0,sq=0,trauma=0,time=0,dq=0,dsq=0,bbq=0,pmq=0
 const shake={pitch:0,yaw:0,roll:0}
 // Starburst sign with outlined text. No measureText: size from text length.
 function sign(text,color){
  const key=text+color
  if(textures.has(key))return textures.get(key)
  const el=canvas(256,256),c=el?.getContext?.('2d')
  let map=null
  try{
   c.translate(128,128);c.rotate(-.12)
   c.beginPath()
   for(let i=0;i<28;i++){const r=i%2?78:122-((i*37)%5)*6,a=i*Math.PI/14;c.lineTo(Math.cos(a)*r,Math.sin(a)*r*.78)}
   c.closePath();c.fillStyle='#'+new T.Color(color).getHexString();c.fill();c.lineWidth=8;c.strokeStyle='#10131f';c.stroke()
   c.fillStyle='#fff6d0';c.beginPath();c.ellipse(0,0,74,52,0,0,7);c.fill()
   const n=Math.min(78,300/Math.max(2,text.length))
   c.font='900 '+n+'px Impact,Arial Black,sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.lineJoin='round';c.lineWidth=n*.22;c.strokeStyle='#10131f';c.strokeText(text,0,4);c.fillStyle='#ff3b2a';c.fillText(text,0,4)
   map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  }catch{map=null}
  const mat=new T.SpriteMaterial({map,color:map?0xffffff:color,depthWrite:false})
  textures.set(key,mat);return mat
 }
 for(let i=0;i<16;i++){const s=new T.Sprite(sign('POW!',0xffcf3c));s.visible=false;root.add(s);sprites.push({s,life:0})}
 const v3=p=>new T.Vector3(p.x,p.y,p.z)
 // kind (optional): weapon id, adds its toy projectile. land: 'wall' sticks a dart there, 'bot' bounces it off.
 function tracer(a,b,color=0xfff2a0,kind=null,land=null){
  tr[tq]={a:v3(a),b:v3(b),life:.1,max:.1,i:tq,w:kind?.5:1};tracers.setColorAt(tq,C.set(color));tq=(tq+1)%64
  tracers.instanceColor.needsUpdate=true
  if(DARTS[kind]){
   const o=ds[dq];dq=(dq+1)%DART_FLY
   launch(o,a,b,DARTS[kind].speed);o.kind=kind;o.land=land;o.on=1
   dartBody.setColorAt(o.i,C.set(DARTS[kind].body));dartTip.setColorAt(o.i,C.set(DARTS[kind].tip))
   dartBody.instanceColor.needsUpdate=dartTip.instanceColor.needsUpdate=true
  }else if(kind==='buzzer'){
   for(let j=0;j<3;j++){
    const o=bs[bbq];bbq=(bbq+1)%bs.length
    launch(o,a,b,40);o.a.addScaledVector(o.d,-j*.3);o.t=-j*.02;o.s=rand(.05,.1);o.on=1
    bubbles.setColorAt(o.i,C.set(j%2?0xb4f0ec:0xeafffd))
   }
   bubbles.instanceColor.needsUpdate=true
  }else if(kind==='clapper'){
   const o=ps[pmq];pmq=(pmq+1)%ps.length
   launch(o,a,b,45);o.s=rand(.06,.09);o.on=1
   poms.setColorAt(o.i,C.set(CONFETTI[Math.floor(Math.random()*6)]));poms.instanceColor.needsUpdate=true
   for(let j=0;j<2;j++)bit(a,D.copy(o.d).multiplyScalar(rand(4,9)).add(P.set(rand(-1,1),rand(0,1.5),rand(-1,1))).clone(),CONFETTI[(j+pmq)%7],{life:.7,size:.05,g:4,drag:2.5,flat:true})
  }
 }
 function launch(o,a,b,speed){
  o.a.set(a.x,a.y,a.z);o.b.set(b.x,b.y,b.z);o.d.subVectors(o.b,o.a)
  const len=o.d.length();o.d.multiplyScalar(len>0?1/len:0)
  o.t=0;o.dur=Math.max(.02,Math.min(FLIGHT,len/speed))
 }
 // Dart with its nose at `head`, pointing along d: foam ball tip, or a flat suction cup.
 function placeDart(o,head){
  const k=DARTS[o.kind]
  Q.setFromUnitVectors(Y,o.d)
  dartBody.setMatrixAt(o.i,M.compose(P.copy(head).addScaledVector(o.d,-k.len/2-k.r*.5),Q,S.set(k.r*2,k.len,k.r*2)))
  dartTip.setMatrixAt(o.i,M.compose(P.copy(head).addScaledVector(o.d,-(k.cup?k.r*.3:k.r)),Q,k.cup?S.set(k.r*3.4,k.r*.9,k.r*3.4):S.setScalar(k.r*2.4)))
 }
 function stick(o){
  const s=ds[DART_FLY+dsq];dsq=(dsq+1)%DART_STUCK
  s.on=3;s.t=0;s.kind=o.kind;s.d.copy(o.d);s.b.copy(o.b).addScaledVector(o.d,.02)
  dartBody.setColorAt(s.i,C.set(DARTS[o.kind].body));dartTip.setColorAt(s.i,C.set(DARTS[o.kind].tip))
  dartBody.instanceColor.needsUpdate=dartTip.instanceColor.needsUpdate=true
  placeDart(s,s.b)
 }
 const hide=(m,o)=>{o.on=0;m.setMatrixAt(o.i,ZERO)}
 function bit(p,vel,color,{life=.5,size=.06,g=0,drag=2,flat=false}={}){
  pt[pq]={p:v3(p),v:vel,life,max:life,size,g,drag,flat,rot:new T.Vector3(rand(0,6),rand(0,6),rand(0,6)),spin:rand(-12,12),i:pq}
  bits.setColorAt(pq,C.set(color));pq=(pq+1)%480;bits.instanceColor.needsUpdate=true
 }
 function puff(p,size,life,{grow=.25,rise=.3,ink=true}={}){
  pf[fq]={p:v3(p),size,life,max:life,grow,rise,ink,i:fq};fq=(fq+1)%120
 }
 function spray(point,n,speed,colors,opts){
  for(let i=0;i<n;i++){
   const v=new T.Vector3(rand(-1,1),rand(-.2,1.2),rand(-1,1)).normalize().multiplyScalar(speed*rand(.4,1))
   bit(point,v,colors[i%colors.length],opts)
  }
 }
 function burst(point,text='POW!',color=0xffcf3c,size=1.4,delay=0){
  const o=sprites[sq];sq=(sq+1)%sprites.length
  o.s.material=sign(text,color);o.s.visible=!delay;o.s.scale.setScalar(0);o.s.position.set(point.x,point.y+.4,point.z)
  Object.assign(o,{life:.9,max:.9,size,delay,drift:rand(.4,.8)})
  return o.s
 }
 // kind: weapon id. Bubbles pop and confetti flutters in `color` (the shooter's); everything else sparks.
 function impact(point,color=0xffe08a,kind=null){
  if(kind==='buzzer'){spray(point,6,3,[color,0xffffff,0xb4f0ec],{life:.25,size:.035,g:2});puff(point,.14,.25,{grow:.5,rise:0,ink:false});return}
  if(kind==='clapper'){spray(point,6,3.5,[color,...CONFETTI],{life:.9,size:.06,g:4,drag:2.5,flat:true});return}
  spray(point,7,4.5,[color,0xffffff,0xffcf3c],{life:.28,size:.045,g:9})
  puff(point,.18,.45,{grow:1.2,rise:.4,ink:false})
 }
 // point is about head height (feet+2). K.O.! sits left of the popped head, BOING! a beat later on its right, so
 // neither hides the spring-neck gag (head column is about +-.6 m). Sideways = camera right when known.
 function ko(point,color=0xffcf3c){
  const r=camera?P.setFromMatrixColumn(camera.matrixWorld,0).setY(0).normalize():P.set(1,0,0),rx=r.x,rz=r.z
  burst({x:point.x-rx*2.2,y:point.y+.8,z:point.z-rz*2.2},'K.O.!',color,2.4)
  burst({x:point.x+rx*1.5,y:point.y+.5,z:point.z+rz*1.5},'BOING!',0x62dbff,1.3,.15)
  spray({x:point.x,y:point.y+1.8,z:point.z},50,5.5,CONFETTI,{life:2.2,size:.11,g:5,drag:1.8,flat:true})
  spray({x:point.x,y:point.y+1.5,z:point.z},12,3,[0xffcf3c,0xffffff],{life:.6,size:.12,g:0})
 }
 function smoke(point,r=3.5,t=15){
  for(let i=0;i<16;i++){
   const a=i*2.4,d=r*Math.sqrt((i+.5)/16)*.75
   puff({x:point.x+Math.cos(a)*d,y:point.y+.5+rand(0,r*.45),z:point.z+Math.sin(a)*d},r*rand(.45,.65),t+rand(0,1),{grow:.8,rise:.02})
  }
  burst({x:point.x,y:point.y+r*.6,z:point.z},'POOF!',0xffffff,1.6)
 }
 function ball(p,life,r,color){bl[bq]={p:v3(p),life,max:life,r,i:bq};balls.setColorAt(bq,C.set(color));balls.instanceColor.needsUpdate=true;bq=(bq+1)%10}
 function boom(point,amount,k=1){
  ball(point,.35*Math.sqrt(k),3.2*k,0xffa21f)
  if(k>1)ball({x:point.x,y:point.y+k,z:point.z},.6,2.4*k,0xff5037)
  spray(point,Math.round(40*k),11*Math.sqrt(k),[0xffcf3c,0xff5037,0xffffff],{life:.5*Math.sqrt(k),size:.08*Math.sqrt(k),g:12})
  spray(point,Math.round(16*k),6*Math.sqrt(k),[0x3a2a1a,0x5b3a22],{life:1.1*Math.sqrt(k),size:.13*Math.sqrt(k),g:14})
  // ponytail: a tall smoke column for big blasts so it reads over walls; puff pool is 120.
  for(let i=0;i<4*k;i++)puff({x:point.x+rand(-k,k),y:point.y+.4+(k>1?i*.5:0),z:point.z+rand(-k,k)},rand(.9,1.4)*Math.sqrt(k),1.6*Math.sqrt(k),{grow:.9,rise:.8*k})
  burst({x:point.x,y:point.y+1.2*k,z:point.z},'BOOM!',0xff8a3c,2.6*k)
  const d=camera?camera.position.distanceTo(P.set(point.x,point.y,point.z)):Infinity
  addShake(amount??Math.max(0,1-d/18))
 }
 function flash(point){
  ball(point,.25,2.2,0xffffff)
  spray(point,24,8,[0xffffff,0xfff2a0],{life:.35,size:.06})
  burst({x:point.x,y:point.y+1,z:point.z},'FLASH!',0xfff2a0,1.8)
 }
 function addShake(k){trauma=Math.min(1,trauma+k)}
 function update(dt){
  time+=dt
  for(const o of tr){
   if(!o||o.life<=0)continue
   o.life-=dt
   if(o.life<=0){tracers.setMatrixAt(o.i,ZERO);continue}
   // streak slides toward the target and thins out
   const k=1-o.life/o.max,a=P.lerpVectors(o.a,o.b,k*.7),len=a.distanceTo(o.b),w=.035*(1-k*.6)*o.w
   Q.setFromUnitVectors(Z,S.subVectors(o.b,a).normalize())
   tracers.setMatrixAt(o.i,M.compose(P.lerpVectors(a,o.b,.5),Q,S.set(w,w,len)))
  }
  tracers.instanceMatrix.needsUpdate=true
  for(const o of ds){
   if(!o.on)continue
   o.t+=dt
   if(o.on===3){if(o.t>DART_HOLD){o.on=2;o.t=.25;o.v.set(0,0,0).addScaledVector(o.d,-1.2)}else continue}
   if(o.on===1){
    const k=Math.min(1,o.t/o.dur)
    placeDart(o,D.lerpVectors(o.a,o.b,k))
    if(k<1)continue
    if(o.land==='wall'){stick(o);hide(dartBody,o);dartTip.setMatrixAt(o.i,ZERO)}
    else if(o.land==='bot'){o.on=2;o.t=0;o.v.copy(o.d).multiplyScalar(-2.5);o.v.y+=2.5}
    else{hide(dartBody,o);dartTip.setMatrixAt(o.i,ZERO)}
   }else{
    // bounced off a robot: hang a beat, then tumble down and vanish
    if(o.t>.25){o.v.y-=14*dt;o.b.addScaledVector(o.v,dt);o.d.applyAxisAngle(Y,dt*6).normalize()}
    if(o.t>.8){hide(dartBody,o);dartTip.setMatrixAt(o.i,ZERO);continue}
    placeDart(o,o.b)
   }
  }
  dartBody.instanceMatrix.needsUpdate=dartTip.instanceMatrix.needsUpdate=true
  for(const [m,list,arc] of [[bubbles,bs,0],[poms,ps,.6]]){
   for(const o of list){
    if(!o.on)continue
    o.t+=dt
    if(o.t<0)continue
    const k=o.t/o.dur
    if(k>=1){hide(m,o);continue}
    D.lerpVectors(o.a,o.b,k);D.y+=arc*k*(1-k)*Math.min(1,o.dur*4)
    if(!arc){D.x+=Math.sin(o.t*40+o.i)*.04;D.y+=Math.cos(o.t*33+o.i)*.04}
    m.setMatrixAt(o.i,M.compose(D,Q.identity(),S.setScalar(o.s*Math.min(1,.4+k*3))))
   }
   m.instanceMatrix.needsUpdate=true
  }
  for(const o of pt){
   if(!o||o.life<=0)continue
   o.life-=dt
   if(o.life<=0){bits.setMatrixAt(o.i,ZERO);continue}
   o.v.y-=o.g*dt;o.v.multiplyScalar(Math.max(0,1-o.drag*dt));o.p.addScaledVector(o.v,dt)
   o.rot.x+=o.spin*dt;o.rot.z+=o.spin*.7*dt
   const s=o.size*Math.min(1,o.life/o.max*3)
   bits.setMatrixAt(o.i,M.compose(o.p,Q.setFromEuler(E.set(o.rot.x,o.rot.y,o.rot.z)),S.set(s,o.flat?s*.15:s,o.flat?s*.6:s)))
  }
  bits.instanceMatrix.needsUpdate=true
  Q.identity()
  for(const o of pf){
   if(!o||o.life<=0)continue
   o.life-=dt
   if(o.life<=0){puffs.setMatrixAt(o.i,ZERO);puffInk.setMatrixAt(o.i,ZERO);continue}
   const age=o.max-o.life,s=o.size*Math.min(1,.3+age/o.grow)*Math.min(1,o.life/Math.min(1.5,o.max*.4))
   o.p.y+=o.rise*dt
   puffs.setMatrixAt(o.i,M.compose(o.p,Q,S.setScalar(s)))
   puffInk.setMatrixAt(o.i,o.ink?M.compose(o.p,Q,S.setScalar(s*1.07+.03)):ZERO)
  }
  puffs.instanceMatrix.needsUpdate=puffInk.instanceMatrix.needsUpdate=true
  for(const o of bl){
   if(!o||o.life<=0)continue
   o.life-=dt
   const k=1-o.life/o.max,s=o.life>0?o.r*Math.sin(Math.min(1,k*1.4)*Math.PI*.5)*(1-k*k):0
   balls.setMatrixAt(o.i,M.compose(o.p,Q,S.setScalar(s)))
  }
  balls.instanceMatrix.needsUpdate=true
  for(const o of sprites){
   if(o.life<=0)continue
   if(o.delay>0){o.delay-=dt;if(o.delay>0)continue}
   o.life-=dt
   const k=1-o.life/o.max,pop=k<.15?k/.15*1.25:k<.3?1.25-(k-.15)/.15*.25:1-Math.max(0,k-.75)/.25
   o.s.visible=o.life>0;o.s.scale.setScalar(o.size*Math.max(0,pop));o.s.position.y+=o.drift*dt
  }
  trauma=Math.max(0,trauma-dt*1.5)
  const q=trauma*trauma
  shake.pitch=q*.05*Math.sin(time*47.3);shake.yaw=q*.05*Math.sin(time*39.1+1);shake.roll=q*.04*Math.sin(time*31.7+2)
 }
 function clear(){
  for(const a of [tr,pt,pf,bl])a.length=0
  for(const o of [...ds,...bs,...ps])o.on=0
  for(const m of [tracers,bits,puffs,puffInk,balls,dartBody,dartTip,bubbles,poms]){for(let i=0;i<m.count;i++)m.setMatrixAt(i,ZERO);m.instanceMatrix.needsUpdate=true}
  for(const o of sprites){o.life=0;o.s.visible=false}
  trauma=0;shake.pitch=shake.yaw=shake.roll=0
 }
 // Call after the camera is posed each frame.
 function applyShake(cam){cam.rotation.x+=shake.pitch;cam.rotation.y+=shake.yaw;cam.rotation.z+=shake.roll}
 return {root,tracer,impact,stuck:()=>ds.reduce((n,o)=>n+(o.on===3),0),burst,ko,smoke,boom,flash,update,clear,shake:addShake,offset:shake,applyShake}
}
