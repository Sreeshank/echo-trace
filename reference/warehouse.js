import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)), V=T.Vector3
const lanes=[4.7,12.8,10.1,7.4], positions=[15.8,9.8,15.3,11.35]
const ink=0x24374f,steel=0x637b94,frost=0xd1e2ef,bright=0xf9fcff,blue=0x1a54ff,gold=0xff9a31
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function build(){
 const world=new T.Scene(), geo=new T.BoxGeometry(), rounds=new RoundedBoxGeometry(1,1,1,1,.045)
 const cyl=new T.CylinderGeometry(.5,.5,1,10).rotateX(Math.PI/2)
 const mat=new T.MeshPhongMaterial({shininess:21,specular:0x151b22}), batches=new Map(),shadowbatch=[]
 let obj=new T.Object3D()
 function box(x,y,z,w,h,d,col,g=geo,angle=0){
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=angle;obj.updateMatrix()
  if(!batches.has(g))batches.set(g,[])
  batches.get(g).push([obj.matrix.clone(),col])
 }
 function shadow(x,y,z,w,d){shadowbatch.push([x,y+.009,z,w,d])}
 function flush(parent){
  for(let [g,parts] of batches){
   const m=new T.InstancedMesh(g,mat,parts.length)
   parts.forEach(([mx,c],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,new T.Color(c))})
   parent.add(m)
  }batches.clear()
 }
 function carton(x,y,z,w,h,d,col,detail=false){
  box(x,y+h/2,z,w,h,d,col,rounds)
  const c=col===blue?0x8eb6ff:0xffdfa4
  box(x,y+h+.004,z,w*.21,.013,d*.97,c)
  box(x,y+h*.86,z+d/2,w*.21,h*.23,.012,c)
  box(x+.21*w,y+h*.51,z+d/2+.008,w*.34,h*.39,.016,bright)
  if(detail){
   box(x-.26*w,y+h+.012,z+.07,w*.27,.018,d*.46,bright)
   for(let i=0;i<9;i++){
    let thick=i%3===0?.025:.013
    box(x+w*.09+i*w*.029,y+h*.52,z+d/2+.019,thick,h*.17,.006,ink)
    box(x-w*.26,y+h+.023,z-.065+.027*i,w*.17,.005,thick,ink)
   }
   box(x+w/2,y+h*.54,z-.23,.01,h*.29,w*.25,0xf0f3f7)
   box(x+w/2+.01,y+h*.54,z-.23,.012,.037,w*.19,ink)
  }
 }
 box(10,-.34,8,20.1,.3,16.1,0x96a9c2,rounds)
 box(10,-.11,8,20,.22,16,0xdbe5ef,rounds)
 for(let i=1;i<20;i++) box(i,.002,8,.018,.005,15.95,0xb6c8d9)
 for(let i=1;i<16;i++) box(10,.002,i,19.95,.005,.018,0xb6c8d9)
 for(let i=1;i<19;i++)box(i,.008,15.55,.59,.01,.105,bright)
 for(let i=1;i<16;i++)box(19.47,.008,i,.105,.01,.59,bright)
 for(let i=0;i<2;i++)box(2.46+i*.12,.012,8.62,.066,.018,12.6,0xffb447)
 function rack(x,z,side){
 const b=(u,h,v,w,y,d,c)=>side?box(x+v,h,z+u,d,y,w,c):box(x+u,h,z+v,w,y,d,c)
 shadow(x,0,z,side?2.8:5,side?5:2.8)
 for(let i of [-1.68,1.68])for(let j of [-.61,.61]){
   b(i,1.69,j,.108,3.38,.108,ink);b(i,.16,j,.16,.32,.16,gold)
 }
 for(let k=0;k<3;k++){
  let h=.21+1.038*k
  b(0,h,0,3.4,.12,1.28,steel);b(0,h,.641,3.4,.146,.08,0xf69a30)
  b(.86,h,.69,.36,.083,.012,bright)
  for(let j=-1;j<2;j++){
   const n=Math.floor((x+z)*3+j+3*k)
   if(n%13===0)continue
   let a=j*1.04
   carton(x+(side?0:a),h+.065,z+(side?a:0),.92,.59+.095*(n%4),.94,[0xe2a361,0xd29350,0xf1bc7a,0xcf854f][n%4])
  }
 }
 }
 for(let i=0;i<4;i++)rack(2.28+i*3.75,1.15,false)
 for(let i=0;i<3;i++)rack(1.05,4.51+i*3.92,true)
 for(let z of [1.26,2.62])for(let x of [16.73,18.14]){
  shadow(x,0,z,2.1,2.1)
  for(let j=0;j<1+(z<2||x>18);j++)carton(x,j*.92,z,1.3,.91,1.23,0xe3a566,true)
 }
 for(let z of lanes){
  shadow(11.72,0,z,17.6,2.8)
  for(let x of [5.83,11.2,17.6]){
   for(let a of [-.61,.61]){
    box(x,.52,z+a,.148,1.04,.148,steel)
    box(x,.075,z+a,.24,.15,.24,ink)
   }
   box(x,.38,z,.12,.1,1.26,steel)
  }
  box(11.72,1.03,z,13.48,.24,1.55,ink)
  for(let x=5.12;x<18.44;x+=.212)box(x,1.19,z,.17,.17,1.42,0x9fb5c9,cyl)
  for(let a of [-.76,.76]){
    box(11.73,1.205,z+a,13.54,.2,.095,steel)
    box(11.73,1.31,z+a,13.54,.035,.105,frost)
    for(let x=5.4;x<18.4;x+=1.03)box(x,1.09,z+a,.068,.07,.13,0xa6b3c9)
  }
  for(let j=0;j<5;j++)box(18.22-j*.17,.98,z+.784,.098,.092,.02,0xffb645)
  shadow(4.02,0,z,3.1,2.84)
  box(4.06,.62,z,1.62,1.24,1.68,0xa4b8cd,rounds)
  box(4.06,1.28,z,1.86,.18,1.84,ink)
  box(4.04,1.66,z-.16,1.04,.58,.96,0xe9f1fa,rounds)
  box(4.04,1.64,z+.322,.8,.127,.036,ink)
  box(4.08,1.59,z+.46,.53,.039,.33,bright)
  box(4.06,2.025,z-.21,.83,.15,.55,steel,rounds)
  box(3.47,1.94,z+.6,.085,1.19,.085,steel)
  box(3.47,2.58,z+.6,.18,.25,.18,z===7.4?gold:0x36c7ad,rounds)
  box(4.48,1.83,z+.58,.71,.5,.105,ink,rounds)
  box(4.48,1.83,z+.646,.59,.38,.035,0x408be9)
  for(let j=0;j<3;j++)box(4.41,1.93-j*.09,z+.67,.33-j*.04,.026,.015,bright)
  box(4.48,1.51,z+.58,.091,.37,.095,ink)
  shadow(positions[lanes.indexOf(z)],1.285,z,2.14,1.73)
 }
 flush(world)
 const tex=document.createElement('canvas');tex.width=tex.height=128
 let c=tex.getContext('2d'),gr=c.createRadialGradient(64,64,0,64,64,64)
 gr.addColorStop(0,'#0b2149a0');gr.addColorStop(.55,'#132d5259');gr.addColorStop(1,'#20345100')
 c.fillStyle=gr;c.fillRect(0,0,128,128)
 let shade=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}),shadowbatch.length)
 shadowbatch.forEach(([x,y,z,w,d],i)=>{obj.position.set(x,y,z);obj.scale.set(w,1,d);obj.rotation.set(0,0,0);obj.updateMatrix();shade.setMatrixAt(i,obj.matrix)})
 world.add(shade)
 let packages=lanes.map((z,i)=>{
  let group=new T.Group();group.position.set(positions[i],1.29,z);world.add(group)
  let forms=[0xefad65,blue,0x22b796,0xed8b37].map(col=>{
   let f=new T.Group();carton(0,0,0,1.49,1.1,1.21,col,true);flush(f);group.add(f);return f
  })
  return {group,forms}
 })
 let beacon=new T.PointLight(0xff9832,0,4)
 beacon.position.set(3.57,2.9,8.14)
 world.add(beacon)
 let fill=new T.PointLight(0x508eff,0,5)
 fill.position.set(11.6,3.55,8)
 world.add(fill)
 const tracks=lanes.map((z,i)=>{
  const group=new T.Group();world.add(group)
  for(let a of [-.729,.729])box(6.76,.0,a,13.51,.108,.12,blue)
  for(let x=.46;x<positions[i]-5.68;x+=1.23){
   for(let a of [-1,1])box(x,.06,a*.121,.417,.043,.103,blue,geo,a*.64)
  }
  flush(group);group.position.set(5,1.366,z)
  return group
 })
 let dash=new T.Group()
 for(let x=5.2;x<18.4;x+=.65)box(x,1.396,lanes[1]+.72,.39,.07,.122,gold)
 flush(dash);world.add(dash)
 const key=new T.DirectionalLight(0xfff2dc,2.22);key.position.set(-5,12,6)
 const rim=new T.DirectionalLight(0xd5eaff,1.24);rim.position.set(6,5,-7)
 const sky=new T.HemisphereLight(0xf0f7ff,0xb3c4de,1.73)
 world.add(key,rim,sky)
 return {beacon,fill,world,packages,tracks,dash,sky,key,rim}
}
let model,renderers=[],lost=false,ang=.775,tilt=.474,dx=0,dz=0,scale=1,prog=1,frame,stopBindings=()=>{}
function renderer(i){
 if(lost)return
 if(renderers[i])return renderers[i]
 let canvas=document.createElement('canvas')
 try{
  let context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
  if(!context)return
  let r=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
  let ext=context.getExtension('WEBGL_debug_renderer_info')
  let soft=ext&&/swiftshader|llvmpipe/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  r.setPixelRatio(soft?(i?.72:1):Math.min(window.devicePixelRatio||1,1.65))
  r.userData={soft}
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;document.querySelectorAll('.ready').forEach(el=>el.classList.remove('ready'))})
  model??=build()
  renderers[i]=r;return r
 }catch(e){console.warn('Using vector view',e);return}
}
function paint(node,i,state,t=0){
 if(!node||!node.isConnected||lost)return
 const r=renderer(i)
 if(!r){node.classList.remove('ready');if(i===0){document.querySelector('.hint').textContent='Vector view · Select a parcel';let b=document.querySelector('[data-do="plan:0"]');if(b)b.textContent='Iso'}return}
 const w=node.clientWidth,h=node.clientHeight
 if(!w||!h)return
 const {world,packages,tracks,dash,sky,key,rim}=model
 if(r.domElement.parentElement!==node)node.prepend(r.domElement)
 if(r.domElement.style.width!==w+'px'||r.domElement.style.height!==h+'px')r.setSize(w,h)
 model.beacon.intensity=i?clamp(1-t*2)*5.8:0
 model.fill.intensity=i?t*6:0
 const sel=i?3:state.idx, narrow=w<620
 let cam
 packages.forEach(({forms,group},j)=>{
  let color=i?j===sel?1:0:state.colors[j]||(j===sel?1:0)
  forms.forEach((f,k)=>f.visible=k===color)
  group.position.y=1.29+(i?0:state.hover===j?.23:j===sel?.068:0)
  tracks[j].visible=j===sel
  tracks[j].scale.x=i?clamp(t*2.6-.16,.01,1):clamp(prog,.001)
 })
 dash.visible=!i&&state.past
 sky.intensity=i?1.04:1.59;key.intensity=i?2.12:2.38;rim.intensity=i?2.91:1.01
 if(!i){
  let span=Math.max(27.8,14.7*w/h)/scale
  cam=new T.OrthographicCamera(-span/2,span/2,span*h/w/2,-span*h/w/2,.1,120)
  const target=new V(10+dx,.91,8+dz)
  cam.position.copy(target).add(new V(Math.sin(ang)*Math.cos(tilt),Math.sin(tilt),Math.cos(ang)*Math.cos(tilt)).multiplyScalar(52))
  cam.lookAt(target)
 }else{
  const mobile=w<780
  cam=new T.PerspectiveCamera(mobile?45:34,w/h,.1,105)
  let u=t*t*(3-2*t),angle=1.08-u*1.7,dist=(mobile?12:10.8)+Math.sin(u*Math.PI)*6.4-u*3.8
  let target=new V(4.05+7.3*u,1.7,7.4)
  target.addScaledVector(new V(Math.cos(angle),0,-Math.sin(angle)),mobile?0:-dist*Math.min(.28,.119*w/h))
  cam.position.copy(target).add(new V(Math.sin(angle)*.91,.43+Math.sin(u*3.1416)*.29,Math.cos(angle)*.91).multiplyScalar(dist))
  cam.lookAt(target)
 }
 cam.updateMatrixWorld()
 r.render(world,cam)
 node.classList.add('ready')
 const point=(x,y,z)=>{const v=new V(x,y,z).project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2]}
 if(i){
   const pin=node.querySelector('.casepin'),k=t<.267?0:t<.73?1:2
   const [x,y]=k===0?point(3.47,2.76,8):k===1?point(8,1.55,7.4):point(11.35,2.45,7.4)
   pin.style.left=clamp(x,69,w-69)+'px';pin.style.top=clamp(y,58,h-20)+'px'
   pin.style.opacity=clamp(Math.min(Math.abs(t-.267),Math.abs(t-.73))*15,0,1)
   pin.textContent=['Printer P-04','Scan SC-194','#303 · Verified'][k]
   return
 }
 node.querySelectorAll('.hotspot').forEach((el,j)=>{
  let [x,y]=point(positions[j],1.9,lanes[j]);el.style.left=x+'px';el.style.top=y+'px'
 })
 let [x,y]=point(positions[sel],2.51,lanes[sel]),[x2,y2]=point(3.47,2.72,8)
 const mark=node.querySelector('.callout'),other=node.querySelector('.trigger')
 let labelX=clamp(x,64,w-64),labelY=clamp(y,55,h-8)
 const near=(xx,yy)=>lanes.some((z,j)=>{
  if(sel===j)return false
  const [a,b]=point(positions[j],1.94,z)
  return Math.abs(xx-a)<(narrow?69:94)&&Math.abs(yy-b)<(narrow?28:45)
 })
 const down=near(labelX,labelY-40)&&labelY<h-95
 mark.classList.toggle('down',down)
 mark.style.left=labelX+'px';mark.style.top=labelY+'px'
 other.style.left=clamp(x2,80,w-15)+'px';other.style.top=clamp(y2,10,h-45)+'px'
 other.hidden=narrow||near(x2-50,y2+44)||Math.abs(x-x2)<96&&Math.abs(y-y2)<75
}
let prev=-1,oldZoom=1
export function attach(state){
 stopBindings()
 let el=document.querySelector('.floor'),story=document.querySelector('.story'),mount=document.querySelector('.movie'),root=document.querySelector('.scene')
 let paintNow=()=>{if(!state.plan)paint(el,0,state)}
 if(!el)return
 const ac=new AbortController(),on=(o,n,fn)=>o?.addEventListener(n,fn,{signal:ac.signal,passive:true})
 let ticket,oldT=-10,chapter=-1
 function film(){
  ticket=0
  const rect=story.getBoundingClientRect(),panel=story.firstElementChild
  if(rect.top>innerHeight-16||rect.bottom<0)return
  let u=clamp((parseFloat(getComputedStyle(panel).top)-rect.top)/Math.max(1,story.offsetHeight-panel.offsetHeight))
  if(reduced())u=Math.round(u*2)/2
  const k=u<.267?0:u<.73?1:2
  if(k!==chapter){
   chapter=k
   story.querySelectorAll('[data-slide]').forEach((e,j)=>{e.hidden=k!==j})
   story.querySelectorAll('.jump').forEach((e,j)=>e.setAttribute('aria-pressed',j===k))
   story.querySelector('.clock').textContent=['12:18','12:19','14:09'][k]+' IST'
  }
  if(Math.abs(u-oldT)>.0001){
   oldT=u;story.style.setProperty('--progress',u)
   paint(mount,1,state,u)
  }
 }
 let lastFilm=-Infinity
 function schedule(){if(!ticket)ticket=requestAnimationFrame(now=>{
   ticket=0
   if(renderers[1]?.userData?.soft&&now-lastFilm<110){schedule();return}
   lastFilm=now;film()
 })}
 on(window,'scroll',schedule)
 let resize=new ResizeObserver(()=>{oldT=-10;paintNow();schedule()})
 resize.observe(el);resize.observe(mount)
 let drag
 function move(zoom=1,reset=false){
  cancelAnimationFrame(frame)
  const changed=prev!==state.id,idx=state.idx
  let from=[ang,tilt,dx,dz,scale,changed?0:1],to=[reset?.775:ang,reset?.474:tilt,(positions[idx]-10)*(reset?0:zoom===1?.06:.38),(lanes[idx]-8)*(reset?0:zoom===1?.06:.38),zoom,1]
  let tm=performance.now()
  let last=-Infinity
  function tick(now){
   if(renderers[0]?.userData?.soft&&now-last<115&&now-tm<480){frame=requestAnimationFrame(tick);return}
   last=now
   const v=reduced()?1:1-Math.pow(1-clamp((now-tm)/480),3)
   ;[ang,tilt,dx,dz,scale,prog]=from.map((a,i)=>a+(to[i]-a)*v)
   paintNow()
   if(v<1)frame=requestAnimationFrame(tick)
  }
  if(!changed&&oldZoom===zoom&&!reset){prog=1;paintNow()}else tick(tm)
  prev=state.id;oldZoom=zoom
 }
 if(!state.plan){
  move(state.zoom)
  on(el,'pointerdown',e=>{
   if(e.target.closest('button')||e.button!==0||!el.classList.contains('ready'))return
   cancelAnimationFrame(frame);prog=1;el.setPointerCapture(e.pointerId)
   drag=[e.clientX,e.clientY,ang,tilt];el.classList.add('moving')
  })
  let dragFrame
  on(el,'pointermove',e=>{
   if(drag){ang=clamp(drag[2]-(e.clientX-drag[0])*.005,-.75,1.55);tilt=clamp(drag[3]+(e.clientY-drag[1])*.003,.27,.91);if(!dragFrame)dragFrame=requestAnimationFrame(()=>{dragFrame=0;paintNow()})}
  })
  on(el,'lostpointercapture',()=>{drag=null;el.classList.remove('moving')})
  el.querySelectorAll('.hotspot').forEach((b,i)=>{
   let row=document.querySelector('.item[data-do="'+b.dataset.do+'"]')
   for(let q of [row,b]){
    let set=k=>{state.hover=k;row.classList.toggle('preview',k===i);paintNow()}
    on(q,'pointerenter',()=>set(i));on(q,'pointerleave',()=>set(-1))
    on(q,'focus',()=>set(i));on(q,'blur',()=>set(-1))
   }
  })
 }
 window.adjustCamera=move
 schedule()
 stopBindings=()=>{ac.abort();resize.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(ticket)}
}
export function clear(){stopBindings()}
