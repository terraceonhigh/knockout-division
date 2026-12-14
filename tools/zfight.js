// Z-fight finder for baked level meshes (headless, no WebGL). Two surfaces fight when they lie in (nearly) the same
// plane, face the same way and overlap: the depth buffer can't order them, so their colours flicker as you move.
//  - Every triangle of every mesh counts as drawn: a BackSide mesh (the ink hulls) with its normal flipped, so a hull
//    lying flush on another part's face is caught too.
//  - Coplanar = closer than `eps` (just under the 1 cm STANDOFF of docs/RENO.md; at the game camera's near plane a
//    24-bit depth buffer resolves about z²/670000 m, so 1 cm holds out to ~80 m, deep in the fog).
//  - Overlaps that look identical (same material, vertex colour and atlas cell: toon materials take the level atlas,
//    textured or not) can't flicker visibly: skipped.
//  - Near misses (gap > 0.5 mm) are skipped when the overlap is a sliver under a pixel wide at the distance where the
//    depth buffer stops parting the two faces (sqrt(gap/K)); an exact coplanar overlap always counts.
//  - Buried overlaps are skipped: when the spot just in front of every sample point of the overlap lies inside some
//    other solid part (a closed convex primitive of an opaque fill mesh), nobody can see it. That needs the part table
//    mesh.js keeps with bakeTrace.on; without it every overlap counts. Below `ground` (the lowest floor top) counts as
//    solid too: no camera ever looks up from under the floor.
// Limits: planes are bucketed by normal (to ~0.1°), so two faces tilted a hair apart are not compared; occlusion is
// only by single convex parts (a spot hidden by two parts together still counts); decals and hulls never hide anything.
//   node tools/zfight.js [map ...]   prints every fight per map with the code that made each side ('random' = generated maps, mapgen.js)
export const EPS=.009
// Depth resolution at distance z is about z²·K (24-bit buffer, near .04 m, main.js); a pixel spans about PX rad.
export const K=1/(.04*2**24),PX=1e-3
export function zfights(T,root,{eps=EPS,minArea=4e-4,lift=.012,ground=-Infinity}={}){
 const groups=new Map(),solids=[],out=[],col=new T.Color(),e1=new T.Vector3(),e2=new T.Vector3(),nn=new T.Vector3()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh||o.visible===false)return
  if(Array.isArray(o.material))throw new Error('zfights: one material per mesh')
  const m=o.material,flip=m.side===T.BackSide,g=o.geometry,P=g.attributes.position,C=g.attributes.color,U=g.attributes.uv,I=g.index
  const parts=g.userData.parts,opaque=!flip&&!m.alphaTest&&!m.transparent
  const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],n=I?I.count/3:P.count/3
  let pi=-1,solid=null
  for(let t=0;t<n;t++){
   if(parts)while(pi+1<parts.length&&parts[pi+1][1]<=t*3){
    pi++;solid=opaque&&parts[pi][2]?{planes:[],lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]}:null
    if(solid)solids.push(solid)
   }
   const ix=[0,1,2].map(k=>I?I.getX(t*3+k):t*3+k)
   ix.forEach((x,k)=>v[k].fromBufferAttribute(P,x).applyMatrix4(o.matrixWorld))
   nn.crossVectors(e1.subVectors(v[1],v[0]),e2.subVectors(v[2],v[0]))
   const area=nn.length()/2;if(area<1e-7)continue
   nn.normalize()
   if(solid){solid.planes.push([nn.x,nn.y,nn.z,nn.dot(v[0])]);for(const p of v)for(let k=0;k<3;k++){const c=p.getComponent(k);solid.lo[k]=Math.min(solid.lo[k],c);solid.hi[k]=Math.max(solid.hi[k],c)}}
   if(flip)nn.negate()
   // what it looks like: material, vertex colour, atlas cell
   let look=m.uuid
   if(C)look+=':'+col.setRGB(C.getX(ix[0]),C.getY(ix[0]),C.getZ(ix[0])).getHexString()
   if(U&&(m.map||m.isMeshToonMaterial)){const u=(U.getX(ix[0])+U.getX(ix[1])+U.getX(ix[2]))/3,w=(U.getY(ix[0])+U.getY(ix[1])+U.getY(ix[2]))/3;look+=':'+(Math.floor(u*8)+8*Math.floor((1-w)*8))}
   const key=[nn.x,nn.y,nn.z].map(c=>Math.round(c*500)).join(),p=v.map(q=>q.clone())
   const tri={p,n:nn.clone(),d:nn.dot(v[0]),look,part:pi<0?null:o.uuid+':'+pi,src:pi<0?'':parts[pi][3]||'',
    lo:[0,1,2].map(a=>Math.min(p[0].getComponent(a),p[1].getComponent(a),p[2].getComponent(a))),
    hi:[0,1,2].map(a=>Math.max(p[0].getComponent(a),p[1].getComponent(a),p[2].getComponent(a)))}
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(tri)
  }
 })
 // solid parts in a 2 m grid, for "is this spot inside something"
 const S=2,grid=new Map(),cell=q=>q.map(c=>Math.floor(c/S)).join()
 for(const s of solids)for(let x=Math.floor(s.lo[0]/S);x<=Math.floor(s.hi[0]/S);x++)for(let y=Math.floor(s.lo[1]/S);y<=Math.floor(s.hi[1]/S);y++)
  for(let z=Math.floor(s.lo[2]/S);z<=Math.floor(s.hi[2]/S);z++){const k=x+','+y+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}
 const inside=q=>q[1]<ground||(grid.get(cell(q))||[]).some(s=>q.every((c,k)=>c>s.lo[k]&&c<s.hi[k])&&s.planes.every(([a,b,c,d])=>a*q[0]+b*q[1]+c*q[2]-d<-1e-4))
 for(const list of groups.values()){
  list.sort((a,b)=>a.d-b.d)
  for(let i=0;i<list.length;i++){
   const a=list[i]
   for(let j=i+1;j<list.length&&list[j].d-a.d<eps;j++){
    const b=list[j]
    if(a.look===b.look||a.part!=null&&a.part===b.part)continue
    let apart=false
    for(let k=0;k<3&&!apart;k++)if(a.lo[k]>b.hi[k]+eps||b.lo[k]>a.hi[k]+eps)apart=true
    if(apart)continue
    const poly=overlap(a,b),gap=b.d-a.d;if(!poly||poly.area<minArea)continue
    // a near miss only flickers beyond the range where the depth buffer still parts the two faces; a sliver that is
    // under a pixel wide by then (an outline's 1 cm rim around a foot, say) can't be seen
    if(gap>5e-4&&poly.width<Math.sqrt(gap/K)*PX)continue
    const n=[a.n.x,a.n.y,a.n.z],c=poly.pts.reduce((s,q)=>s.map((v,k)=>v+q[k]/poly.pts.length),[0,0,0])
    const samples=[c,...poly.pts.map(q=>q.map((v,k)=>c[k]+(v-c[k])*.8))].map(q=>q.map((v,k)=>v+n[k]*(lift+(b.d-a.d))))
    if(samples.every(inside))continue
    out.push({at:c,n,gap:b.d-a.d,area:poly.area,looks:[a.look,b.look],srcs:[a.src,b.src],tris:[a,b]})
   }
  }
 }
 return out
}
// Shared area of two (nearly) coplanar triangles: project onto the plane's dominant axes, clip one by the other.
// Returns the area and the overlap's corners back on a's plane.
function overlap(a,b){
 const n=a.n,ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z),drop=ax>=ay&&ax>=az?0:ay>=az?1:2
 const [i,j]=[[1,2],[0,2],[0,1]][drop],s=1/Math.max(ax,ay,az),N=[n.x,n.y,n.z]
 const P=t=>{const q=t.p.map(v=>[v.getComponent(i),v.getComponent(j)]);return sa(q)<0?q.reverse():q}
 let poly=P(a)
 const clip=P(b)
 for(let k=0;k<3&&poly.length;k++){
  const [p,q]=[clip[k],clip[(k+1)%3]],side=v=>(q[0]-p[0])*(v[1]-p[1])-(q[1]-p[1])*(v[0]-p[0]),next=[]
  for(let m=0;m<poly.length;m++){
   const A=poly[m],B=poly[(m+1)%poly.length],sA=side(A),sB=side(B)
   if(sA>=0)next.push(A)
   if((sA>=0)!==(sB>=0)){const t=sA/(sA-sB);next.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}
  }
  poly=next
 }
 if(poly.length<3)return null
 const pts=poly.map(([x,y])=>{const r=[0,0,0];r[i]=x;r[j]=y;r[drop]=(a.d-N[i]*x-N[j]*y)/N[drop];return r})
 const ext=k=>Math.max(...poly.map(q=>q[k]))-Math.min(...poly.map(q=>q[k]))
 return {area:Math.abs(sa(poly))*s,pts,width:Math.min(ext(0),ext(1))}
}
const sa=q=>{let s=0;for(let k=0;k<q.length;k++){const [x0,y0]=q[k],[x1,y1]=q[(k+1)%q.length];s+=x0*y1-x1*y0}return s/2}
// Fights merged into readable spots: one per pair of looks within ~1.5 m.
export function summarize(list){
 const spots=[]
 for(const f of list){
  const key=[...f.looks].sort().join('|')
  const s=spots.find(s=>s.key===key&&Math.hypot(...s.at.map((v,k)=>v-f.at[k]))<1.5)
  if(s){s.n++;s.area+=f.area;s.gap=Math.max(s.gap,f.gap)}
  else spots.push({key,at:f.at,n:1,area:f.area,gap:f.gap,normal:f.n,srcs:f.srcs})
 }
 return spots
}
export const groundOf=lv=>Math.min(...lv.areas.map(a=>a.y||0))
export const describe=s=>{
 const look=l=>{const [,c,cell]=l.split(':');return c?'#'+c+(cell&&cell!=='26'?' cell '+cell:''):'ink'}
 return `at ${s.at.map(v=>v.toFixed(2)).join(',')} facing ${s.normal.map(v=>+v.toFixed(2)).join(',')}: ${s.key.split('|').map(look).join(' vs ')}, gap ${(s.gap*1000).toFixed(1)} mm, ${(s.area*1e4).toFixed(0)} cm²`
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const T=await import('../vendor/three.js'),{compile}=await import('../level.js'),{generate}=await import('../mapgen.js'),{maps}=await import('../maps.js'),{buildLevel,bakeTrace}=await import('../mesh.js')
 bakeTrace.on=bakeTrace.src=true
 const want=process.argv.slice(2)
 for(const m of [...maps,...[1,2,7,19].map(s=>({id:'random'+s,graph:generate(s)}))]){
  if(want.length&&!want.some(w=>m.id.startsWith(w)))continue
  const lv=compile(m.graph),spots=summarize(zfights(T,buildLevel(T,lv,lv.theme),{ground:groundOf(lv)}))
  console.log(`${m.id}: ${spots.length} spots`)
  for(const s of spots)console.log('  '+describe(s)+'\n    '+s.srcs.map(x=>x.split(' < ').filter(f=>!/^(box|Object\.put|put|Object\.add|add|Object\.box|slices) /.test(f)).slice(0,2).join(' < ')).join('\n    '))
 }
}
