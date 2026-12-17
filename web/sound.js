let ac,master,buf
export let muted=false
export function start(){
 if(!window.AudioContext)return
 if(!ac){
 ac=new AudioContext();master=ac.createGain();master.gain.value=muted?0:.72
 const limiter=ac.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=4
 master.connect(limiter).connect(ac.destination)
 buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
 const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{})
}
export function mute(){muted=!muted;start();if(ac)master.gain.setTargetAtTime(muted?0:.72,ac.currentTime,.01)}
function sound(noise,f0,f1,len,v,wait=0,pan=0,attack=.002,q=.83){
 if(!ac||muted)return
 const t=ac.currentTime+wait,amp=ac.createGain(),p=ac.createStereoPanner()
 let src,f
 if(noise){src=ac.createBufferSource();src.buffer=buf;f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=q;src.connect(f)}
 else{src=ac.createOscillator();f=src}
 f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+len)
 amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(v,t+attack);amp.gain.exponentialRampToValueAtTime(.0001,t+len)
 p.pan.value=pan;f.connect(amp).connect(p).connect(master)
 src.start(t,noise?Math.random()*.57:0);src.stop(t+len+.005)
}
const r=Math.random
export function rip(n,p){
 let x=p-.5
 sound(true,1180+900*r(),420,.084,.26,0,x)
 for(let j=0;j<Math.min(n,6);j++){
 let dt=.008*j
 sound(true,3300+r()*3400,1740,.012+r()*.023,.28+.24*r(),dt,x,.0004)
 sound(false,640+r()*320,129,.036,.055,dt,x)
 }
}
export function rustle(i=1){
 sound(true,880,2900,.15,.27*i,.0,0,.03)
 sound(true,2630,680,.23,.23*i,.055)
 sound(false,244,80,.095,.105*i)
}
export function pop(){
 rip(5,1);sound(true,2200,400,.25,.55,.012,.32);sound(false,490,97,.14,.21,.019)
 sound(true,430,1800,.42,.25,.09,0,.066)
 sound(true,1630,550,.2,.32,.37,-.36);sound(false,220,105,.13,.37,.37,-.32)
 sound(true,1520,460,.24,.38,.48,.36);sound(false,256,123,.13,.32,.48,.32)
}
export function shine(pick){
 sound(true,480,2400,.88,.115,.0,0,.24)
 const seq={cat:[392,587.33,783.99,987.77,1174.66],sun:[349.23,523.25,698.46,880,1046.5],snow:[440,659.26,987.77,1108.73,1318.51]}[pick]
 seq.forEach((f,i)=>{let t=[0,.13,.24,.46,.72][i]
 sound(false,f,f*.999,1.23,.044,t,(i-2)*.18,.006)
 sound(false,f*2.005,f*2,.75,.013,t,0,.005)
 sound(false,f*2.73,f*2.73,.27,.011,t)
 sound(false,f,f,1.76,.033,t+.19,(2-i)*.2,.02)})
}
let lastSlide=0
export function scrape(speed,dist){
 if(!ac||muted||speed<.012||ac.currentTime-lastSlide<.038)return
 lastSlide=ac.currentTime
 let v=Math.min(1,speed)*.14, tone=dist<.42?1280:581
 sound(true,tone*(.91+r()*.3),tone*.6,.18,v,0,.08,.027,.76)
 sound(true,261,128,.16,v*.93,.005,0,.034,1.1)
}
export function touch(g){
 sound(false,178,78,.122,.29*g)
 sound(true,720,149,.145,.47*g)
 sound(false,288,169,.06,.084*g,.01)
 sound(true,281,130,.18,.148*g,.042)
}
