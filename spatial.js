// World +X is right at yaw zero. Screen-right rotates with the camera.
// Heights are feet y. |dy|>1.6 is another floor: blocked sound from there comes through the slab
// (quieter, much darker). Above reads slightly brighter, below slightly darker. The cutoff never drops
// below 400 Hz before that hint, so muffled steps keep the low thud that lifts them over the room tone.
export function spatial(listener,source,clear,range=32){
 if(!source||listener===source)return {pan:0,gain:1,cutoff:18000}
 const x=source.x-listener.x,z=source.z-listener.z,dy=(source.y??0)-(listener.y??0),d=Math.hypot(x,z,dy)
 if(d>=range)return null
 const sin=Math.sin(listener.yaw),cos=Math.cos(listener.yaw)
 const pan=(x*cos+z*sin)/Math.max(.5,d)
 const behind=Math.max(0,(z*cos-x*sin)/Math.max(.5,d))
 const open=clear(listener,source),floor=Math.abs(dy)>1.6,slab=floor&&!open
 const tilt=1+.15*Math.max(-1,Math.min(1,dy/4))
 return {
  pan:Math.min(.97,Math.max(-.97,pan)),
  gain:(1-d/range)**1.5*(open?1:.48)*(slab?.55:1),
  cutoff:Math.max(400,(open?15500:2000)*(slab?.5:1)*(1-.68*behind)*(1-.45*d/range))*tilt,
  floor
 }
}
