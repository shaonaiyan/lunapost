import {matrixFor,smooth} from './motion.js'
import * as T from './three.module.min.js'
export const V=(x,y,z)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp
const {sin,cos,PI,abs,max,min,sqrt}=Math
export const W=5.2,D=4.3,H=14.65,Y=12.98,Z=D+.137,N=52,A=5,S=.2
export const maps=['cover','side','back','left','top','strip','lip','paper','flap','wood']
const hash=i=>Math.abs(Math.sin(i*34.212+5)*3758)%1
const UP=V(0,1,0)
export class Physics{
 constructor(){
 this.time=0;this.focus=0;this.clock=0;this.p=Array.from({length:N+A+1},(_,i)=>V(-W+(i-A)*S,Y,Z+.19*max(0,1-i/A)**2))
 this.last=this.p.map(p=>p.clone());this.cut=0;this.yaw=-.39;this.speed=0;this.pitch=.31;this.zoom=1
 this.lid=0;this.lspeed=0;this.ears=[.0,.0];this.esp=[0,0];this.goal=0;this.tug=0;this.lean=0;this.lv=0;this.fallen=0;this.force=0
 }
 get free(){return this.cut===N}
 get hand(){return this.p[0]}
 pull(g,dy=0){
 // Target follows an arc out from the glued face, then along it.
 let len=g*10.4+1, a=clamp(g*13+.25,0,1), dx=.76*a-.87*(1-a)
 this.hold=V(-W+10.4*g+dx*len,Y+dy+.34*sin(g*3),Z+len*sqrt(1-dx*dx))
 }
 release(){this.hold=null}
 advance(dt){
 this.clock+=Math.min(dt,.1)
 while(this.clock+1e-10>=1/240){this.tick(1/240);this.clock-=1/240}
 }
 tick(h){
 this.speed*=Math.exp(-h*5.9)
 this.yaw+=this.speed*h
 this.lv+=h*(-670*this.lean-28*this.lv)
 this.lean+=h*this.lv
 if(this.free){
 this.lspeed+=h*((this.goal-this.lid)*105-this.lspeed*15)
 this.lid=clamp(this.lid+h*this.lspeed,0,2.64)
 for(let i=0;i<2;i++){
 let gap=clamp((this.lid-1.34-i*.09)*1.67,0,1)
 let angle=gap*(i?1.98:2.13)
 this.esp[i]+=h*((angle-this.ears[i])*(i?107:139)-this.esp[i]*10)
 this.ears[i]=clamp(this.ears[i]+this.esp[i]*h,0,clamp((this.lid-1.12)*4.3,0,2.56))
 }
 }
 if((!this.cut&&!this.hold)||(this.free&&this.fallen>1.18))return
 const p=this.p,l=this.last, j=this.cut+A, bound=this.free?j+1:j
 if(this.free)this.fallen+=h
 const temp=V(),v=V()
 for(let i=0;i<bound;i++){
 let q=p[i],o=l[i];temp.copy(q)
 q.add(v.subVectors(q,o).clampLength(0,h*235).multiplyScalar(Math.exp(-(this.free?2.5:5.1)*h)))
 o.copy(temp);q.y-=(this.free?981:572)*h*h
 }
 if(this.hold&&!this.free){
 let strain=this.hold.distanceTo(p[j])-j*S
 this.force=clamp(strain*4,0,1)
 this.tug+=h
 if(strain>.055+hash(j)*.128 && this.tug>.0038){
 this.cut++;this.tug=0;this.lv-=.022+this.force*.025
 if(this.free){
 const world=matrixFor(this)
 // Carry the printed side through separation, in world coordinates.
 this.releaseWidths=stripAxes(this,false).map(w=>w.transformDirection(world))
 for(let i=0;i<p.length;i++){
 l[i].lerp(p[i],.964);l[i].x-=h*(3-i*.02);l[i].z+=h*(25-i*.38)
 p[i].applyMatrix4(world);l[i].applyMatrix4(world)
 }
 this.hold=null;this.goal=.036;this.lv=.26;return
 }
 }
 }
 const held=this.hold&&!this.free
 if(held){
 v.subVectors(this.hold,p[j]).clampLength(0,j*S+.027)
 temp.copy(p[j]).add(v);p[0].lerp(temp,1-Math.exp(-h*86));l[0].copy(p[0])
 }
 // Distance and paper bending constraints with alternating sweep direction.
 for(let k=0;k<17;k++){
 for(let m=1;m<=j;m++){
 let i=k%2?m:j-m+1
 for(let d=1;d<=(i>=2?2:1);d++){
 let a=p[i-d],b=p[i],u=(i===d&&held)?0:1,w=i===bound?0:1
 v.subVectors(b,a);let len=v.length()
 if(len<.00001||!(u+w))continue
 let rest=d===1?S:S*(this.free?1.998:1.9996)
 v.multiplyScalar((len-rest)/len/(u+w)*(d===1?1:.21))
 a.addScaledVector(v,u);b.addScaledVector(v,-w)
 }
 }
 for(let i=0;i<bound;i++){
 let q=p[i]
 if(!this.free)q.z=max(q.z,Z+.105)
 else{
 if(q.y<.055){q.y=.055;l[i].x+=.064*(q.x-l[i].x);l[i].z+=.064*(q.z-l[i].z);l[i].y=.055}
 v.copy(q).applyAxisAngle(UP,.39)
 if(abs(v.x)<W+.25&&abs(v.z)<D+.27){v.z=Math.sign(v.z)*(D+.27);q.copy(v).applyAxisAngle(UP,-.39)}
 }
 }
 }
 }
}
// Each printed sheet has a thin board core, separate inner stock and a scored perimeter.
class Build{
 constructor(){this.data=[]}
 point(p,n,u,v,id,ao){this.data.push(...p,...n,u,v,id,ao)}
 quad(a,b,c,d,id,u=0,v=0,U=1,F=1,ao=1,norm=null){
 let n=norm||new T.Triangle(a,b,c).getNormal(V())
 let r=Array.isArray(ao)?ao:[ao,ao,ao,ao]
 this.point(a,n,u,v,id,r[0]);this.point(b,n,U,v,id,r[1]);this.point(c,n,U,F,id,r[2])
 this.point(a,n,u,v,id,r[0]);this.point(c,n,U,F,id,r[2]);this.point(d,n,u,F,id,r[3])
 }
 plate(origin,right,up,id,inside=7,t=.072,bevel=.036,shade=1){
 let n=V().crossVectors(right,up).normalize(),x=right.length(),y=up.length()
 const ring=(a,h)=>[[a,a],[x-a,a],[x-a,y-a],[a,y-a]].map(([i,j])=>origin.clone().addScaledVector(right,i/x).addScaledVector(up,j/y).addScaledVector(n,h))
 let front=ring(bevel,0),back=ring(.009,-t),last=front
 this.quad(...front,id,0,0,1,1,shade)
 this.quad(back[1],back[0],back[3],back[2],inside)
 for(let i=1;i<=5;i++){
 let a=min(1,i/4)*PI/2,r=i===5?back:ring(bevel*(1-sin(a)),bevel*(cos(a)-1))
 for(let j=0;j<4;j++){
 let k=(j+1)%4
 this.quad(last[k],last[j],r[j],r[k],i===5?9:10,0,0,1,1,1)
 }
 last=r
 }
 }
 geometry(){
 const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(this.data),10)
 for(let [name,size,off] of [['position',3,0],['normal',3,3],['uv',2,6],['stock',2,8]])g.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,off))
 return g
 }
}
function body(){
 let b=new Build()
 b.plate(V(-W,0,D),V(W*2,0,0),V(0,12.48,0),0,7,.083,.049)
 b.plate(V(W,0,D-.044),V(0,0,-2*D+.088),V(0,H-.09,0),1,7,.084,.06)
 b.plate(V(W,0,-D),V(-W*2,0,0),V(0,H-.042,0),2,7,.08,.05)
 b.plate(V(-W,0,-D+.044),V(0,0,2*D-.088),V(0,H-.09,0),3,7,.084,.06)
 b.plate(V(-W,0,-D),V(2*W,0,0),V(0,0,2*D),8,7)
 for(let i=0;i<2;i++)b.plate(V(-W+.11,.106+i*.066,i?.51:D-.09),V(2*W-.22,0,0),V(0,0,-D-.42),7,7,.048)
 // Underlap behind the detachable band. Tapered exposed uncoated cut.
 b.plate(V(-W+.038,12.45,D-.022),V(W*2-.076,0,0),V(0,1.86,0),11,7,.066)
 b.plate(V(-W+.12,.12,-D+.172),V(1.02,0,0),V(0,H-.35,0),7,7,.038,.01,.84)
 for(let s of [-1,1]){
 for(let i=0;i<236;i++){
 let x=-W+i*W/118,y=Y+s*(.536+hash(i+s)*.027),u=hash(i*11+s)
 let end=Y+s*(.497-u*.056)
 b.quad(V(x,y,D+.012),V(x+.044,y,D+.012),V(x+.049,end,D+.019),V(x+.01,end+.038*s,D+.026),9,0,0,1,1,.85+.15*u)
 }
 }
 return b.geometry()
}
function lid(){
 let b=new Build()
 b.plate(V(-W,0,D*2+.105),V(2*W,0,0),V(0,0,-D*2-.105),4,7,.079,.053)
 b.plate(V(-W,-1.15,2*D+.108),V(2*W,0,0),V(0,1.128,0),6,7,.068,.032)
 for(let i=0;i<150;i++){
 let x=-W+i*2*W/150,y=-1.145-hash(i)*.043
 b.quad(V(x,y,8.694),V(x+.07,y-.013,8.696),V(x+.07,-1.13,8.696),V(x,-1.13,8.695),9)
 }
 return b.geometry()
}
function wing(s){
 let b=new Build(),R=3.46
 // clipped corners on the inner dust flaps
 const P=(x,z,y=0)=>V(-s*x,y,z)
 let contour=[[0,-4.17],[.49,-4.17],[R-.35,-3.86],[R,-3.45],[R,3.45],[R-.35,3.86],[.49,4.17],[0,4.17]]
 for(let i=0;i<8;i++){
 let a=contour[i],c=contour[(i+1)%8]
 b.quad(P(...a),P(...c),P(...c,-.062),P(...a,-.062),9)
 for(let h of [0,-.062]){
 let o=P(R/2,0,h),n=V(0,h? -1:1,0)
 for(let k of [a,c,[R/2,0]])b.point(P(...k,h),n,s*(.5-k[0]/R)+.5,.5-k[1]/8.34,h?7:8,1)
 }
 }
 return b.geometry()
}
function stripAxes(m,loose){
 let p=m.p,axes=[],wide=V(0,1,0),prev=null

 for(let i=p.length-1;i>=0;i--){
   let t=p[min(p.length-1,i+1)].clone().sub(p[max(0,i-1)]).normalize()
   // Parallel transport from the seam prevents random 180-degree UV reversals.
   if(prev)wide.applyQuaternion(new T.Quaternion().setFromUnitVectors(prev,t))
   else if(loose)wide.copy(m.releaseWidths[i])
   wide.addScaledVector(t,-wide.dot(t))
   if(wide.lengthSq()<.0001)wide.crossVectors(V(0,0,1),t)
   wide.normalize()
   if(loose){
     const u=max(i-5,0),v=min(i+5,p.length-1)
     const span=p[v].clone().sub(p[u]).normalize()
     const axis=m.releaseWidths[i].clone()
     const final=V().crossVectors(UP,span).normalize()
     let angle=1.31*smooth(m.fallen/.24)
     axis.applyAxisAngle(span,angle)
     wide.copy(axis).lerp(final,smooth((m.fallen-.17)/.09)).normalize()
   }else if(i>=A+m.cut){wide.copy(UP)}
   axes[i]=wide.clone();prev=t
 }
 return axes
}
function ribbon(m){
 let b=new Build(),p=m.p,edges=[],axes=stripAxes(m,m.free)
 let tangent=V()
 for(let i=p.length-1;i>=0;i--){
 tangent.subVectors(p[min(p.length-1,i+1)],p[max(0,i-1)]).normalize()
 let wide=axes[i],f=V().crossVectors(tangent,wide).normalize()
 if(!m.free&&i>=A+m.cut)f.set(0,0,1)
 let scale=i==0?.28:i==1?.44:.506
 edges.unshift([1,-1].flatMap(s=>{
 let e=p[i].clone().addScaledVector(wide,s*(scale+.018*hash(i+s)))
 let reverse=e.clone().addScaledVector(f,-.045)
 if(m.free){e.y=max(e.y,.018);reverse.y=max(reverse.y,.012)}
 return [e,reverse]
 }))
 }
 for(let i=1;i<p.length;i++){
 let [a,e,c,g]=edges[i-1],[d,f,r,t]=edges[i],u=(i-1)/(p.length-1),U=i/(p.length-1)
 b.quad(c,r,d,a,5,u,0,U,1)
 b.quad(t,g,e,f,14,1-U,0,1-u,1)
 b.quad(a,d,f,e,9);b.quad(r,c,g,t,9)
 if(i===1)b.quad(c,a,e,g,9)
 if(i===p.length-1)b.quad(d,r,t,f,9)

 }
 return b.geometry()
}
export function model(material){
 const scene=new T.Scene(),root=new T.Group()
 scene.add(root)
 function mesh(name,g,parent=root){
 let m=new T.Mesh(g,material);m.name=name;m.frustumCulled=false;parent.add(m);return m
 }
 mesh('Carton',body())
 const cap=mesh('Cover',lid()),flaps=[mesh('Left',wing(-1)),mesh('Right',wing(1))]
 let strip=mesh('Seal',new T.BufferGeometry())
 cap.position.set(0,H,-D)
 flaps.forEach((m,i)=>m.position.set((i?1:-1)*(W-.043),H-.103,0))
 function pose(m){
 root.matrixAutoUpdate=false;root.matrix.copy(matrixFor(m));root.matrixWorldNeedsUpdate=true
 cap.rotation.x=-m.lid
 flaps.forEach((f,i)=>f.rotation.z=(i?-1:1)*m.ears[i])
 let parent=m.free?scene:root
 if(strip.parent!==parent)parent.add(strip)
 let next=ribbon(m),old=strip.geometry.attributes.position
 if(!old){strip.geometry=next;next.attributes.position.data.setUsage(T.DynamicDrawUsage)}
 else{old.data.array.set(next.attributes.position.data.array);old.data.needsUpdate=true}
 scene.updateMatrixWorld()
 }
 return {scene,root,pose,strip,cap}
}
export function camera(m,aspect){
 const ratio=max(1,.785/aspect)*(1+(.145-.079*smooth(m.focus))*smooth(m.lid/1.58))
 let cam=new T.PerspectiveCamera(2*Math.atan(.230868*ratio)*180/Math.PI,aspect,1,190)
 let target=V(0,7.75+(3.54+.39*(1-smooth(m.focus)))*smooth(m.lid/1.58),0)
 cam.position.set(0,30.46,69.54)
 cam.lookAt(target);cam.updateMatrixWorld()
 return cam
}
export function keyCam(m){
 let c=new T.OrthographicCamera(-26,26,26,-26,1,150)
 let center=V(0,6.,0)
 if(m)center.lerp(V(0,7,0).applyMatrix4(matrixFor(m)),.86)
 c.position.copy(center).add(V(-40,49,30));c.lookAt(center);c.updateMatrixWorld()
 return c
}
