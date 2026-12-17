import * as T from './three.module.min.js'
import {model,keyCam,maps,clamp} from './box.js'
import {smooth,entry} from './motion.js'
import {vs,fs,depth} from './light.js'
export async function renderer(canvas){
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:false})
 if(!context)throw Error("WebGL 2")
 const r=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true,premultipliedAlpha:false})
 let bad=false
 r.debug.onShaderError=(gl,p,v,f)=>{bad=true;console.warn(gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))}
 const size=Math.min(2048,r.capabilities.maxTextureSize)
 const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)})
 const light=keyCam()
 const mirror=new T.WebGLRenderTarget(2,2,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const flip=new T.Matrix4().makeScale(1,-1,1)
 const dummy=new T.DataTexture(new Uint8Array(4),1,1);dummy.needsUpdate=true
 let uniforms={eye:{value:new T.Vector3()},occlusion:{value:target.depthTexture},lightPV:{value:new T.Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)},focus:{value:0},reflected:{value:dummy},resolution:{value:new T.Vector2()},toBox:{value:new T.Matrix4()},openLid:{value:0}}
 const loader=new T.TextureLoader()
 await Promise.all(maps.map(async(n,i)=>{
 const t=await loader.loadAsync('./'+n+'.webp')
 if(i===7||i===9)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy())
 uniforms['t'+i]={value:t}
 }))
 let raw=(fragmentShader,extra={})=>new T.RawShaderMaterial({uniforms,glslVersion:T.GLSL3,vertexShader:vs,fragmentShader,side:T.DoubleSide,...extra})
 let carton=model(raw(fs)),shadow=raw(depth,{colorWrite:false,uniforms:{}})
 let g=new T.PlaneGeometry(80,80);g.rotateX(-Math.PI/2)
 g.setAttribute('stock',new T.Float32BufferAttribute([13,1,13,1,13,1,13,1],2))
 let floor=new T.Mesh(g,raw(fs,{depthWrite:false}));floor.renderOrder=-1;carton.scene.add(floor)
 function resize(){
 const d=Math.min(2.25,window.devicePixelRatio*1.26,Math.sqrt(4400000/(innerWidth*innerHeight)))
 r.setSize(Math.floor(innerWidth*d),Math.floor(innerHeight*d),false)
 r.getDrawingBufferSize(uniforms.resolution.value)
 mirror.setSize(Math.max(1,canvas.width>>1),Math.max(1,canvas.height>>1))
 }
 resize()
 function draw(m,cam){
 carton.pose(m)
 const light=keyCam(m)
 uniforms.lightPV.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
 uniforms.toBox.value.copy(carton.root.matrixWorld).invert()
 uniforms.focus.value=m.focus;uniforms.openLid.value=Math.min(1,m.lid);uniforms.eye.value.copy(cam.position)
 floor.visible=false;carton.scene.overrideMaterial=shadow
 r.setRenderTarget(target);r.render(carton.scene,light)
 carton.scene.overrideMaterial=null
 if(m.focus<1){
   const inverse=cam.clone()
   inverse.matrixAutoUpdate=false
   inverse.matrix.multiplyMatrices(flip,cam.matrixWorld)
   inverse.matrixWorldNeedsUpdate=true
   inverse.updateMatrixWorld(true)
   uniforms.eye.value.setFromMatrixPosition(inverse.matrixWorld)
   uniforms.reflected.value=dummy
   r.setRenderTarget(mirror);r.render(carton.scene,inverse)
   uniforms.eye.value.copy(cam.position)
   uniforms.reflected.value=mirror.texture
   floor.visible=true
 }
 r.setRenderTarget(null);r.render(carton.scene,cam)
 if(bad)throw Error('shader')
 }
 return {resize,draw,real:true}
}
// Reduced mode. Decode the next image before replacing the previous one.
export async function fallback(canvas){
 const view=document.getElementById('still'),ctx=view.getContext('2d')
 canvas.style.opacity=0;view.hidden=false
 let cache=new Map(),want='',current='',keep=false
 function get(name){
   if(cache.has(name))return cache.get(name)
   let im=new Image()
   im.src='./frames/'+name+'.webp'
   let item={im,ready:false}
   item.wait=im.decode().then(()=>{
     item.ready=true
     if(name===want)paint(name,item)
     if(cache.size>86){
       for(let [key,old] of cache)if(old.ready&&key!==want&&key!==current){cache.delete(key);break}
     }
   }).catch(()=>cache.delete(name))
   cache.set(name,item);return item
 }
 function paint(name,it){
   if(current===name||!it.ready)return
   ctx.globalCompositeOperation='copy'
   ctx.drawImage(it.im,0,0,1030,1030);current=name
 }
 const series=(p,n)=>Array.from({length:n},(_,j)=>p+j)
 async function warm(names){
   for(let j=0;j<names.length;j+=5)await Promise.all(names.slice(j,j+5).map(n=>get(n).wait))
 }
 await warm(['lift0','home',...series('fall',33)])
 warm([...series('lift',17),...series('set',6)])
 function draw(m){
   let k=(Math.round(m.yaw*24/Math.PI)%48+48)%48,home=k===45
   let f=Math.round(m.focus*16),idx=Math.min(48,Math.max(4,Math.round(m.cut/4)*4))
   let x=m.lowering&&f<2?'set0':'lift'+f
   if(m.drop){
     let isEntry=m.drop===entry,n=isEntry?32:5
     x=(isEntry?'fall':'set')+Math.min(n,Math.round(n*m.time/m.drop.duration))
     if(m.free||m.cut)x=m.free?(m.lid>1?'out0':'bare0'):'b'+idx
   }else if(m.free){
     if(m.fallen<.35)x='d'+Math.min(21,Math.floor(m.fallen*60))
     else if(m.lid>.06&&m.lid<2.25)x='a'+Math.round(m.lid/.084)
     else if(m.lid>=2.25)x=f<16?'out'+f:home?'open':'o'+k
     else x=f<16?'bare'+f:home?'free':'f'+k
   }else if(m.hold||m.cut){
     x=m.hold?'p'+Math.min(51,m.cut):(f<8?'b':'h')+idx
   }else if(f===16)x=home?'home':'r'+k
   want=x;paint(x,get(x))
   let s=m.zoom
   if(m.cut&&!m.free&&!m.hold){
     let u=smooth(m.focus)
     s*=f<8?1+.44*u:.695+.305*u
   }
   view.style.width=Math.min(innerHeight,innerWidth/.785)*s+'px'
   if(m.focus===1&&!keep){keep=true;warm(['free','open',...series('p',52),...series('d',22)])}
 }
 return {draw,real:false,resize(){},preload:()=>warm(series('a',29))}
}
