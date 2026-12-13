export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function arena(seed,de){
 let s=17
 for(const c of seed)s=Math.imul(s,31)+c.charCodeAt(0)|0
 const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 const n=de?15:13,m=(n-1)/2,tiles=[],walls=[]
 const at=(i,j)=>tiles[j*n+i]
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const edge=!i||!j||i===n-1||j===n-1
  const solid=edge||(!(i%2)&&!(j%2))||((i+j)%2===1&&i>1&&j>1&&i<n-2&&j<n-2&&i!==3&&i!==n-4&&i!==m&&j!==m&&random()<.23)
  const t={x:4*(i-m),z:4*(j-m),i,j,solid,edge,h:edge?5:2.7+random()*2.8,color:random(),near:[]}
  tiles.push(t)
  if(solid)walls.push(t)
 }
 const open=tiles.filter(t=>!t.solid)
 for(const t of open)t.near=[at(t.i-1,t.j),at(t.i+1,t.j),at(t.i,t.j-1),at(t.i,t.j+1)].filter(v=>!v.solid)
 // Remove enclosed passages before computing routes.
 const connected=new Set([at(1,1)])
 for(const t of connected)for(const v of t.near)connected.add(v)
 for(const t of open)if(!connected.has(t)){t.solid=true;walls.push(t)}
 const floor=[...connected]
 const tile=(x,z)=>at(Math.round(x/4)+m,Math.round(z/4)+m)
 function next(a,b){
  const src=tile(a.x,a.z),dst=tile(b.x,b.z)
  if(src===dst)return b
  if(!dst.routes){
   dst.routes=new Map([[dst,dst]])
   for(const [t] of dst.routes)for(const v of t.near)if(!dst.routes.has(v))dst.routes.set(v,t)
  }
  return dst.routes.get(src)||src
 }
 function clear(a,b){
  const steps=Math.ceil(dist(a,b)*4)
  for(let i=1;i<steps;i++)if(tile(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps)?.solid)return false
  return true
 }
 function move(a,x,z){
  const valid=(x,z)=>[-.39,.39].every(dx=>[-.39,.39].every(dz=>tile(x+dx,z+dz)?.solid===false))
  if(valid(a.x+x,a.z))a.x+=x
  if(valid(a.x,a.z+z))a.z+=z
 }
 return {n,m,tile,floor,walls,next,clear,move,sites:[at(3,3),at(n-4,3)]}
}
