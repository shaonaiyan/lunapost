import * as T from './three.module.min.js'
const {abs,sin,cos,min,max,exp}=Math
const vec=(...a)=>new T.Vector3(...a)
const up=vec(0,1,0), half=vec(5.2,7.325,4.3)
const corners=[]
for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1])corners.push(vec(x,y,z).multiply(half))
const diag=vec(3/(half.y**2+half.z**2),3/(half.x**2+half.z**2),3/(half.x**2+half.y**2))
// Integrate the eight potential contacts with the table at a fixed rate.
// Keeping a pose track lets slow devices sample the same short impacts.
export function fall(gentle=false){
 const step=1/720,pos=vec(0,gentle?7.87:28.1,0),v=gentle?vec(0,-10,0):vec(4.5,-12,-2.3)
 let q=new T.Quaternion().setFromEuler(new T.Euler(...(gentle?[.019,-.39,.036]:[-.074,-.61,.148]),'YXZ'))
 let spin=gentle?vec(.04,0,.02):vec(.13,.94,-.17)
 let hits=[],timeline=[]
 for(let i=0;i<=960;i++){
 let t=i*step,inv=q.clone().invert()
 let mass=p=>p.clone().applyQuaternion(inv).multiply(diag).applyQuaternion(q)
 v.y-=981*step;pos.addScaledVector(v,step)
 let dq=new T.Quaternion().setFromAxisAngle(spin.clone().normalize(),spin.length()*step)
 q.premultiply(dq).normalize()
 let pts=corners.map(p=>p.clone().applyQuaternion(q)).sort((a,b)=>a.y-b.y)
 let gap=pos.y+pts[0].y
 if(gap<=.0001){
 pos.y-=gap
 const on=pts.filter(p=>p.y-pts[0].y<.001)
 const speed=r=>spin.clone().cross(r).add(v)
 const push=(r,n,j)=>{v.addScaledVector(n,j);spin.addScaledVector(mass(r.clone().cross(n)),j)}
 const factor=(r,n)=>1+mass(r.clone().cross(n)).cross(r).dot(n)
 for(let k=0;k<6;k++)for(let r of on){
 let vel=speed(r),vn=vel.y
 if(vn>=0)continue
 if(-vn>13&&(!hits.length||t-hits.at(-1).t>.021))hits.push({t,v:-vn})
 let j=-vn*(vn<-14?1.19:1)/factor(r,up)
 push(r,up,j)
 let tangent=speed(r);tangent.y=0
 let f=tangent.length();tangent.normalize()
 push(r,tangent,-min(.49*j,f/factor(r,tangent)))
 }
 spin.multiplyScalar(.988);v.x*=.996;v.z*=.996
 }
 timeline.push({t,pos:pos.clone(),q:q.clone()})
 if(pos.y<7.328&&gap<.001&&spin.length()<.06&&v.length()<.38&&t>.075)break
 }
 let stop=timeline.at(-1),yaw=new T.Euler().setFromQuaternion(stop.q,'YXZ').y
 let fix=new T.Quaternion().setFromAxisAngle(up,-.39-yaw)
 for(let f of timeline){
 f.pos.x-=stop.pos.x;f.pos.z-=stop.pos.z
 f.pos.applyQuaternion(fix);f.q.premultiply(fix)
 }
 stop.q.setFromAxisAngle(up,-.39);stop.pos.set(0,half.y,0)
 return {duration:stop.t,hits,at(t){return timeline[Math.max(0,min(timeline.length-1,Math.round(t/step)))]}}
}
export const entry=fall(),settle=fall(true)
export const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export const REST=-.39
export function matrixFor(m){
 let p=vec(),rot=new T.Quaternion()
 const f=smooth(m.focus||0),lid=smooth(m.lid/1.58)
 if(m.drop){
 let s=m.drop.at(m.time);p.copy(s.pos);rot.copy(s.q)
 }else{
 let pitch=(m.pitch-.31+.145*lid)*f
 rot.setFromEuler(new T.Euler(pitch,m.yaw,m.lean+.014*sin(f*Math.PI),'XYZ'))
 // The box travels toward the eye. A small upward arc clears the table.
 let near=22.8-18.3*lid+(1-1/m.zoom)*(48+15*lid)
 let z=near*f
 p.set(0,7.325+z*.326+1.45*sin(Math.PI*f)-2.68*lid*f+(1.48-.58*lid)*f,z)
 if(m.lowering){
   const u=1-smooth(f/.22),landing=settle.at(0)
   rot.slerp(landing.q,u)
   p.addScaledVector(landing.pos.clone().sub(vec(0,half.y,0)),u)
 }
 let low=Math.min(...corners.map(x=>x.clone().applyQuaternion(rot).y))
 p.y=max(p.y,-low+.05*f)
 }
 p.sub(vec(0,half.y,0).applyQuaternion(rot))
 return new T.Matrix4().compose(p,rot,vec(1,1,1))
}

