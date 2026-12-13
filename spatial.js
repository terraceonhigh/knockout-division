// World +X is right at yaw zero. Screen-right rotates with the camera.
export function spatial(listener,source,clear,range=32){
 if(!source||listener===source)return {pan:0,gain:1,cutoff:18000}
 const x=source.x-listener.x,z=source.z-listener.z,d=Math.hypot(x,z)
 if(d>=range)return null
 const sin=Math.sin(listener.yaw),cos=Math.cos(listener.yaw)
 const pan=(x*cos+z*sin)/Math.max(.5,d)
 const behind=Math.max(0,(z*cos-x*sin)/Math.max(.5,d))
 const open=clear(listener,source)
 return {
  pan:Math.min(.97,Math.max(-.97,pan)),
  gain:(1-d/range)**1.5*(open?1:.48),
  cutoff:(open?15500:2000)*(1-.68*behind)*(1-.45*d/range)
 }
}
