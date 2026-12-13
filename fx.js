// Pooled comic effects: tracers, sparks/confetti, talc smoke, booms, onomatopoeia sprites, camera shake.
import {toon,inkMat,geo,canvas} from './mesh.js'
const CONFETTI=[0xff5037,0xffcf3c,0x2f7fe0,0x2fa860,0xff8fa8,0x9a52d0,0xffffff]
const rand=(a,b)=>a+Math.random()*(b-a)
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
 const sprites=[],textures=new Map()
 let tq=0,pq=0,fq=0,bq=0,sq=0,trauma=0,time=0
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
 function tracer(a,b,color=0xfff2a0){
  tr[tq]={a:v3(a),b:v3(b),life:.1,max:.1,i:tq};tracers.setColorAt(tq,C.set(color));tq=(tq+1)%64
  tracers.instanceColor.needsUpdate=true
 }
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
 function impact(point,color=0xffe08a){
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
   const k=1-o.life/o.max,a=P.lerpVectors(o.a,o.b,k*.7),len=a.distanceTo(o.b),w=.035*(1-k*.6)
   Q.setFromUnitVectors(Z,S.subVectors(o.b,a).normalize())
   tracers.setMatrixAt(o.i,M.compose(P.lerpVectors(a,o.b,.5),Q,S.set(w,w,len)))
  }
  tracers.instanceMatrix.needsUpdate=true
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
  for(const m of [tracers,bits,puffs,puffInk,balls]){for(let i=0;i<m.count;i++)m.setMatrixAt(i,ZERO);m.instanceMatrix.needsUpdate=true}
  for(const o of sprites){o.life=0;o.s.visible=false}
  trauma=0;shake.pitch=shake.yaw=shake.roll=0
 }
 // Call after the camera is posed each frame.
 function applyShake(cam){cam.rotation.x+=shake.pitch;cam.rotation.y+=shake.yaw;cam.rotation.z+=shake.roll}
 return {root,tracer,impact,burst,ko,smoke,boom,flash,update,clear,shake:addShake,offset:shake,applyShake}
}
