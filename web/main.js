import * as T from './three.module.min.js'
import {Physics,camera,V,W,Y,H,D,Z,N,clamp} from './box.js'
import {matrixFor,entry,settle,smooth,REST} from './motion.js'
import {renderer,fallback} from './render.js'
import * as snd from './sound.js'
const el=id=>document.getElementById(id),stage=el('stage'),spot=el('spot')
const mod=x=>Math.atan2(Math.sin(x),Math.cos(x))
const show=(id,txt)=>{if(el(id).textContent!==txt)el(id).textContent=txt}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let m,engine,cam,grip,auto,moving=2,scale=1,lastTime=0
let aim=1,targetPitch=.31,points=new Map(),pinch=0,transition,catchup,queued=false
const box=new T.Box3(V(-W-.18,-.1,-D-.12),V(W+.18,H+.16,D+.27))
const lidBox=new T.Box3(V(-W-.14,-1.26,-.12),V(W+.14,.27,2*D+.27))
function wake(t=1){moving=Math.max(moving,t)}
function begin(reset){
 grip=auto=catchup=transition=null;aim=1;m=new Physics();targetPitch=m.pitch;points.clear();pinch=0;queued=false
 if(!reduced||reset)m.drop=entry
 if(reset)snd.start()
 stage.style.cursor='pointer'
 lastTime=performance.now();wake(1.45)
}
el('reset').onclick=()=>begin(true)
el('sound').onclick=()=>{snd.mute();el('waves').setAttribute('d',snd.muted?'M17 9l5 6M17 15l5-6':'M16 8q4 4 0 8M19 5q7 7 0 14');el('sound').ariaLabel=snd.muted?'打开声音':'关闭声音'}
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
if(!document.fullscreenEnabled)el('full').style.display='none'
function point(p){
 const a=p.clone().applyMatrix4(matrixFor(m)).project(cam)
 return [(a.x+1)*innerWidth/2,(1-a.y)*innerHeight/2]
}
function localRay(x,y){
 let origin=cam.position.clone(),ray=V(x*2/innerWidth-1,1-y*2/innerHeight,.5).unproject(cam).sub(origin).normalize()
 return new T.Ray(origin,ray).applyMatrix4(matrixFor(m).invert())
}
function near(x,y,a,b){
 let u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v+.01),0,1)
 return Math.hypot(x-a[0]-u*t,y-a[1]-v*t)
}
function handle(x,y){
 if(!cam||auto||transition||m.drop||catchup)return 'wait'
 let ray=localRay(x,y)
 let hit=ray.intersectBox(box,V())
 let front=Math.abs(mod(m.yaw))<1.13,r=Math.max(20,scale*.038)
 if(m.focus===0)return hit||ray.clone().applyMatrix4(new T.Matrix4().makeRotationX(m.lid).multiply(new T.Matrix4().makeTranslation(0,-H,D))).intersectsBox(lidBox)?'take':'empty'
 if(!m.free&&front){
   const anchor=point(m.p[m.cut+5]),hand=point(m.hand)
   if(near(x,y,hand,anchor)<r*1.2||near(x,y,anchor,point(V(W,Y,Z)))<r*.84)return 'peel'
 }
 if(m.free){
   let capRay=ray.clone()
   capRay.origin.sub(V(0,H,-D))
   capRay.applyMatrix4(new T.Matrix4().makeRotationX(m.lid))
   let a=capRay.intersectBox(lidBox,V())
   if(a&&(!hit||a.distanceTo(capRay.origin)<hit.distanceTo(ray.origin)+.52))return m.lid>1?'close':'lift'
   if(m.lid<.5&&front&&near(x,y,point(V(-W,H-.49,Z)),point(V(W,H-.49,Z)))<r*1.1)return 'lift'
 }
 return hit?'body':'outside'
}
function changeView(){
 if(m.drop||transition||auto||grip)return
 let taking=m.focus===0
 transition={taking,t:0,turn:!engine.real&&!taking&&Math.abs(mod(m.yaw-REST))>.16?.42:0,yaw:mod(m.yaw-REST),pitch:m.pitch,zoom:m.zoom}
 m.speed=0;aim=1;targetPitch=.31
 snd.rustle(taking?.51:.34);wake(1.5)
}
function updateView(dt){
 if(!transition)return
 const a=transition
 a.t+=dt/(reduced?.12:a.taking?.53:.58)
 let f=clamp(a.t,0,1)
 m.focus=a.taking?f:1-clamp((f-a.turn)/(1-a.turn),0,1);m.lowering=!a.taking&&!reduced
 if(!a.taking){
   let u=smooth(a.turn?f/a.turn:f*1.33)
   m.yaw=REST+a.yaw*(1-u)
   m.pitch=.31+(a.pitch-.31)*(1-u)
   m.zoom=1+(a.zoom-1)*(1-u)
 }
 if(f>=1){
   m.lowering=false
   if(!a.taking&&!reduced){m.drop=settle;m.time=0}
   transition=null
 }
}
function applyPull(g,dx,dy){
 if(!engine.real||!cam||!grip){m.pull(g,clamp(-dy*13/scale,-2.5,2.5));return}
 const ray=localRay(grip.tip[0]+dx,grip.tip[1]+dy)
 let origin=ray.origin,dir=ray.direction
 let len=g*2*W+1,anchor=V(-W+g*2*W,Y,Z)
 origin.sub(anchor)
 let b=origin.dot(dir),delta=len*len-origin.lengthSq()+b*b
 let vector=origin.addScaledVector(dir,-b-Math.sqrt(Math.max(0,delta)))
 vector.z=Math.max(.16,vector.z)
 vector.x=Math.max(-len*.65,vector.x)
 vector.setLength(len+.13*clamp(g*9,0,1)+.22*clamp((g-.96)*25,0,1))
 m.hold=anchor.add(vector)
}
function grab(e){
 if(e.button!==0)return
 snd.start()
 if(m.drop){if(m.drop===entry)queued=true;return}
 if(auto||transition||catchup)return
 stage.setPointerCapture(e.pointerId);points.set(e.pointerId,e)
 if(points.size===2&&m.focus===1){
   pinch=span()/aim;grip=null;m.release();wake();return
 }
 if(points.size>1)return
 let x=e.clientX,y=e.clientY,mode=handle(x,y)
 if(mode==='empty'||mode==='wait')return
 m.speed=0
 grip={id:e.pointerId,mode,x,y,tip:point(m.hand),lastX:x,last:performance.now(),startYaw:m.yaw,startPitch:m.pitch,g:m.cut/N,start:m.lid,dist:0}
 if(!engine.real&&(mode==='peel'||mode==='lift'||mode==='close'))m.yaw=REST
 if(mode==='peel'||mode==='lift')snd.rustle(.48)
 stage.style.cursor='grabbing';wake()
}
function span(){let [a,b]=[...points.values()];return Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY)}
function drag(e){
 let x=e.clientX,y=e.clientY
 if(points.has(e.pointerId))points.set(e.pointerId,e)
 if(points.size===2&&pinch){aim=clamp(span()/pinch,1,1.65);wake();return}
 if(!grip||auto){
   let mode=handle(x,y)
   stage.style.cursor=mode==='peel'?'ew-resize':mode==='lift'||mode==='close'?'ns-resize':mode==='body'?'grab':mode==='take'||mode==='outside'?'pointer':'default'
   return
 }
 if(grip.id!==e.pointerId)return
 let dx=x-grip.x,dy=y-grip.y,t=performance.now(),v=(x-grip.lastX)/Math.max(8,t-grip.last)
 let mode=grip.mode
 grip.dist=Math.max(grip.dist,Math.hypot(dx,dy))
 if(grip.dist<5)return
 if(mode==='outside'||mode==='body'){
   if(engine.real||!m.cut||m.free){
     m.yaw=grip.startYaw+dx/scale*5.14
     if(engine.real)targetPitch=clamp(grip.startPitch+dy/scale*1.63,-.45,1.28)
     grip.speed=clamp(v*3600/scale,-4.6,4.6)
   }
 }else if(mode==='peel'&&!m.free){
   let travel=Math.min(scale*.457,Math.max(44,innerWidth-grip.x-19)/Math.max(.01,1-grip.g))
   grip.goal=clamp(grip.g+dx/travel,grip.g,1.05)
   if(dx>1)applyPull(grip.goal,dx,dy)
 }else if(mode==='lift'||mode==='close'){
   aim=1
   m.goal=clamp(grip.start-dy/scale*10.8,.036,2.37)
   snd.scrape(.23,m.goal)
 }
 grip.lastX=x;grip.last=t;wake()
}
function guide(){
 if(auto||grip||transition||m.drop)return
 snd.start();aim=1
 if(m.focus===0){changeView();return}
 if(!m.free){auto={t:0,g:m.cut/N};targetPitch=.31;m.speed=0}
 else if(m.goal<1){m.goal=2.35;snd.rustle(.8)}
 else{m.goal=.036;snd.rustle(.8)}
 wake(2.4)
}
function release(e){
 points.delete(e.pointerId);pinch=0
 if(!grip||e.pointerId!==grip.id)return
 if(e.clientX!==grip.lastX)drag(e)
 let {dist,mode,speed,last,goal}=grip;grip=null;stage.style.cursor='pointer'
 if(mode==='take'){if(dist<12)changeView()}
 else if(mode==='body'||mode==='outside'){
   if(dist<6)changeView()
   else if(performance.now()-last<75)m.speed=speed||0
 }else if(dist<5){m.release();guide()}
 else if(mode==='peel'){
   if(!m.free&&goal>m.cut/N&&m.hold)catchup={t:0,goal}
   else{m.release();snd.rustle(.39)}
 }else{
   m.goal=m.goal>.51?2.35:.036;snd.rustle(.65)
 }
 wake(2)
}
function ui(){
 let near=m.focus===1,front=Math.abs(mod(m.yaw))<1.13
 let label=!near?'点击盒子，拿近看看':!front&&!m.free?'转回正面，找到红色拉片':m.free?(m.goal>1?'轻点盒盖合上':'向上掀开盒盖'):m.cut?'抓住封条，继续向右撕':'按住红色拉片，向右撕开'
 show('hint',label)
 show('sub',near?(!engine.real&&m.cut&&!m.free?'轻点盒身放回桌面':'拖动旋转　·　轻点盒身放回'):'')
 let hide=!!m.drop||!!grip||!!auto||!!transition||m.zoom>1.14
 el('hint').classList.toggle('off',hide);el('sub').classList.toggle('off',hide)
 spot.classList.toggle('off',hide||!near||!front||m.free&&m.goal>1)
 if(!hide&&near&&front){
   let [x,y]=point(m.free?V(0,H-.45,Z):m.cut?m.hand:V(-W-.47,Y,Z+.2))
   spot.style.transform='translate('+x+'px,'+y+'px)'
 }
 let f=smooth(m.focus)
 el('room').style.filter='brightness('+(.91-.22*f)+') saturate(.93) blur('+(f*Math.min(14,innerWidth*.017))+'px)'
 el('app').classList.toggle('close',near)
}
function loop(now){
 requestAnimationFrame(loop)
 const dt=clamp((now-lastTime)/1000,.0001,.06);lastTime=now
 if(moving<=0&&!auto&&!grip&&!transition&&!m.drop&&!catchup)return
 moving-=dt
 if(m.drop){
   let before=m.time
   m.time+=dt*(m.drop===entry?.82:.76)
   for(let h of m.drop.hits)if(h.t>before&&h.t<=m.time)snd.touch(clamp(h.v/137,.33,1.12))
   if(m.time>=m.drop.duration){m.drop=null;if(queued){queued=false;changeView()}}
 }
 let ease=1-Math.exp(-dt*14)
 m.zoom+=(aim-m.zoom)*ease;m.pitch+=(targetPitch-m.pitch)*ease
 updateView(dt)
 if(auto&&!m.free){
   auto.t+=dt
   m.yaw+=mod(REST-m.yaw)*ease
   let f=clamp((auto.t-.12)/Math.max(.28,(1-auto.g)*1.04),0,1)
   m.pull(auto.g+(1.04-auto.g)*smooth(f))
 }
 if(catchup&&!m.free){
   catchup.t+=dt
   if(catchup.t>.22||m.cut>=Math.round(catchup.goal*N)){
      const finish=catchup.goal>.975
      catchup=null;m.release()
      if(finish)auto={t:.24,g:m.cut/N}
   }
 }
 let n=m.cut,fall=m.fallen
 m.advance(dt)
 if(m.cut!==n){
   if(m.free){auto=catchup=null;snd.rip(4,1);snd.touch(.33);aim=1;engine.preload?.();wake(2)}
   else snd.rip(m.cut-n,m.cut/N)
 }
 if(fall<.239&&m.fallen>=.239)snd.rustle(.46)
 scale=Math.min(innerHeight,innerWidth/.785)*m.zoom
 cam=camera(m,innerWidth/innerHeight)
 engine.draw(m,cam);ui()
}
async function init(){
 try{engine=await renderer(stage);m=new Physics();m.drop=entry;engine.draw(m,camera(m,innerWidth/innerHeight));el('still').hidden=true}
 catch(e){console.info('兼容模式',e.message);engine=await fallback(stage)}
 begin(false)
 stage.onpointerdown=grab;stage.onpointermove=drag;stage.onpointerup=release
 stage.onpointercancel=()=>{points.clear();grip=null;m.release();pinch=0;wake()}
 stage.onwheel=e=>{e.preventDefault();if(m.focus===1&&!grip&&!transition){aim=clamp(aim*Math.exp(-e.deltaY*.001),1,1.65);wake()}}
 addEventListener('resize',()=>{engine.resize();wake()})
 addEventListener('keydown',e=>{
   if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)guide()}
   if(e.key.toLowerCase()==='r')begin(true)
   if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&m.focus===1){m.yaw+=e.key==='ArrowRight'?.13:-.13;wake()}
   if(e.key==='Escape'&&m.focus===1)changeView()
 })
 requestAnimationFrame(loop)
}
init()
