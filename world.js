import {gardening} from "./effects.js"
import {greenhouse} from "./greenhouse.js"
import * as T from 'three'
import {interior} from './interior.js'
import {props} from './props.js'
import {landscape} from './landscape.js'
import {createPlant} from './plant.js'
import {growth} from './game.js'
import {weather} from './weather.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {FXAAPass} from 'three/addons/postprocessing/FXAAPass.js'
export function world(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.035,130)
 const renderer=new T.WebGLRenderer({antialias:true})
 document.querySelector('#world').append(renderer.domElement)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 // 후처리: 접촉 그늘(GTAO, 절반 해상도) + 광원 번짐(약한 블룸). 실패하면 바로 그리기로 돌아간다.
 let composer=null,gtao=null,skip=[]
 if(!/nopost/.test(location.search))try{
  const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  composer=new EffectComposer(renderer,rt)
  composer.addPass(new RenderPass(scene,camera))
  gtao=new GTAOPass(scene,camera,1,1)
  gtao.updateGtaoMaterial({radius:.55,distanceExponent:1.6,thickness:1.4,scale:1.25,samples:8,distanceFallOff:1})
  gtao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,rings:2,samples:6})
  gtao.blendIntensity=1
  const size=gtao.setSize.bind(gtao);gtao.setSize=(w,h)=>size(Math.ceil(w/2),Math.ceil(h/2))
  // 그늘 계산용 깊이·법선 그리기에서는 반투명·스프라이트·먼지 알갱이를 뺀다(빈 사각형이 검게 뜨는 것 방지)
  const ao=gtao.render.bind(gtao)
  gtao.render=(...a)=>{
   const on=skip.filter(o=>o.visible)
   on.forEach(o=>o.visible=false);ao(...a);on.forEach(o=>o.visible=true)
  }
  composer.addPass(gtao)
  const bloom=new UnrealBloomPass(new T.Vector2(256,256),.24,.5,.85);composer.addPass(bloom)
  composer.addPass(new OutputPass())
  composer.addPass(new FXAAPass()) // 다중 표본(MSAA)보다 훨씬 싸다
 }catch(e){console.warn('후처리 끔',e);composer=null}
 function resize(){
 const pr=Math.min(1.5,devicePixelRatio,2000/innerWidth)
 renderer.setPixelRatio(pr)
 renderer.setSize(innerWidth,innerHeight)
 composer?.setPixelRatio(pr);composer?.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 const {effect,update,burst}=gardening(scene),chamber=greenhouse(scene),sky=landscape(scene),equipment=props(scene)
 interior(scene)
 const add=(o,x,y,z)=>{scene.add(o);o.position.set(x,y,z);return o}
 scene.add(new T.HemisphereLight(0xcfc2a8,0x3a3632,.42))
 scene.fog=new T.Fog(0x2a241c,9,30)
 const sun=add(new T.DirectionalLight(0xffbe84,2.25),4,4,-8)
 const point=(x,y,z,c,p,d)=>add(new T.PointLight(c,p,d),x,y,z)
 point(-3,3,1,0xb3ddff,12,7);const flick=point(3,3,1,0xffdc9b,13,7)
 point(0,2.9,-5,0xffb472,13,6)
 point(-4,2,3,0xff4518,4,3)
 // 재배등: 아래로 비추는 스포트라이트, 식물 그림자를 재배대에 떨어뜨린다
 const lamp=add(new T.SpotLight(0xffe6b0,0,4.2,1.05,.55,1.6),0,2.16,-3.6)
 lamp.target.position.set(0,0,-3.62);scene.add(lamp.target)
 lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);lamp.shadow.camera.near=.2;lamp.shadow.camera.far=4.5;lamp.shadow.bias=-.0004;lamp.shadow.normalBias=.01;lamp.shadow.radius=3
 const box=(w,h,d,c,x,y,z)=>add(new T.Mesh(new T.BoxGeometry(w,h,d),weather(new T.MeshStandardMaterial({color:c,roughness:.7,metalness:.2}))),x,y,z)
 const doors=[],gate=new T.Group()
 gate.name='door';scene.add(gate)
 for(const side of [-1,1]){
 const door=box(1.63,3.34,.18,0x384446,side*.81,1.65,6)
 doors.push(door);gate.add(door)
 for(let i=0;i<6;i++)door.add(...[new T.Mesh(new T.BoxGeometry(1.35,.43,.1),weather(new T.MeshStandardMaterial({color:i===3?0xb05a2c:0x6f7671,roughness:.7,metalness:.25})))].map(m=>{m.position.set(0,-1.3+i*.52,-.11);return m}))
 box(.2,3.5,.5,0x292d2e,side*1.68,1.72,5.9)
 }
 box(3.6,.34,.52,0xf79737,0,3.42,6)
 box(6,.2,6,0x3f423d,0,-.1,9);box(6,4,.2,0x4b514c,0,2,12)
 for(const i of [-1,1]){box(.2,4,6,0x45494a,3*i,2,9);box(1,.85,5,0x7a705c,1.65*i,.43,9)
 for(let j=0;j<5;j++) add(new T.Mesh(new T.CylinderGeometry(.3,.2,.4,16),weather(new T.MeshStandardMaterial({color:0x92472d}))),1.65*i,1.03,7+j)}
 point(0,2.3,8,0xf3e6c2,15,6)
 const plants=[0,-.85,.85].map(x=>{let p=createPlant();add(p.group,x,1.13,-3.65);return p})
 const parts=equipment.parts
 plants.forEach((p,i)=>parts[['pot','left','right'][i]].add(p.group))
 // 보이지 않는 판: 관측창과 벙커 번호판 (조준 판정 + 테두리 강조용)
 const proxy=(name,w,h,x,y,z,ry=0)=>{const m=add(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({visible:false})),x,y,z);m.name=name;m.rotation.y=ry;m.userData.frame=true;return m}
 const things={...parts,door:gate,window:proxy('window',7.7,2.4,0,2.23,-5.64),plate:proxy('plate',1.2,1,-5.92,2.45,5.5,Math.PI/2)}
 const center=o=>new T.Box3().setFromObject(o).getCenter(new T.Vector3()).toArray()
 const interactables=[
  ['pod','동면실',[-4.4,.93,2]],['desk','작업대',[4.8,1,2]],['tap','정수 장치',[-4.8,1.3,-2]],['panel','배전반',[4.8,1.45,-2]],
  ['pot','재배대',[0,1.22,-3.65]],['left','왼쪽 화분',[-.85,1.2,-3.65]],['right','오른쪽 화분',[.85,1.2,-3.65]],['door','온실',[0,1.6,5.9]],
  ['bench','종자 은행'],['lamp','재배등'],['window','관측창'],['plate','벙커 번호판']
 ].map(([key,name,point])=>({key,name,object3D:things[key],point:point||center(things[key])}))
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128
 const ctx=shadowCanvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#000e');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false})
 for(const [x,z] of [[0,-3.65],[5,-2],[5,2],[-5,-2],[-5,2]])add(new T.Mesh(new T.PlaneGeometry(x?3:5,x?5:2.7),shade),x,.026,z).rotation.x=-Math.PI/2
 for(const x of [-.85,0,.85]){
  add(new T.Mesh(new T.PlaneGeometry(.76,.74),shade),x,.872,-3.65).rotation.x=-Math.PI/2
 }
 const amber=new T.SpriteMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const glow=ctx.createRadialGradient(64,64,0,64,64,64)
 glow.addColorStop(0,'#ffefadbf');glow.addColorStop(.24,'#ffbe6044');glow.addColorStop(1,'#ffbf7000')
 const lightMap=document.createElement('canvas');lightMap.width=lightMap.height=128
 const lightCtx=lightMap.getContext('2d');lightCtx.fillStyle=glow;lightCtx.fillRect(0,0,128,128)
 amber.map=new T.CanvasTexture(lightMap)
 const glowBar=add(new T.Sprite(amber),0,2.18,-3.53)
 glowBar.scale.set(3.7,.48,1)
 const dust=new T.BufferGeometry(),pos=Array.from({length:1200},(_,i)=>(Math.random()-.5)*[10,4,9][i%3])
 dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 const motes=add(new T.Points(dust,new T.PointsMaterial({size:.012,color:0xffe1a1,transparent:true,opacity:.5})),0,2,0)
 function draw(s,time,title,dt,holding){
 const fov=T.MathUtils.damp(camera.fov,64-6*holding,8,dt)
 if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
 update(title?{soil:true}:s,time,holding);chamber(s,time);sky(time);equipment(title?{power:true,soil:true}:s,time)
 const g=title?1:growth(s,s.elapsed)
 plants.forEach((p,i)=>{let a=i===0?g:(title?.25+i*.12:s[i===1?'left':'right']?.27:0);p.group.visible=a>0;if(a)p.update(a,time,!title&&i===0&&s.harvest,title?null:camera.position)})
 lamp.intensity=title||s.power?6:0
 lamp.castShadow=lamp.intensity>0
 if((shadowTick-=dt)<=0){shadowTick=.5;plants.forEach(p=>p.group.traverse(o=>{if(o.isMesh)o.castShadow=true}));composer&&(skip=[],scene.traverse(o=>{linear(o);const m=o.material;if(o.isSprite||o.isPoints||m&&(Array.isArray(m)?m.some(x=>x.transparent):m.transparent||m.isMeshBasicMaterial&&!m.depthWrite))skip.push(o)}))}
 glowBar.visible=title||!!s.power
 amber.opacity=.56+Math.sin(time*2)*.05
 doors.forEach((d,i)=>d.position.x=T.MathUtils.damp(d.position.x,(i?1:-1)*(s.done?2.44:.81),2,dt))
 // 고장 나가는 천장등
 flick.intensity=(time%11)<.5&&Math.sin(time*53)>0?2:13
 motes.position.y=2+Math.sin(time*.2)*.15
 if(composer){quality(dt);composer.render(dt)}else renderer.render(scene,camera)
 }
 let shadowTick=0
 // 조준 강조 덧그림(focus.js)은 화면 색 기준으로 짜여 있어, 선형 HDR 후처리 안에서는 너무 밝게 뜬다 → 선형으로 되돌린다
 function linear(o){
  const m=o.userData.focusOverlay&&o.material
  if(!m||m.userData.linear)return
  m.userData.linear=true
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace(/}\s*$/,' gl_FragColor.rgb=pow(gl_FragColor.rgb,vec3(2.2))*.8;\n}')}
  m.customProgramCacheKey=()=>'focus-linear';m.needsUpdate=true
 }
 // 느린 기기: 2초 평균이 50fps 아래면 접촉 그늘 → 블룸 → 해상도 순으로 끈다
 let qt=0,qn=0,qs=0,qw=4
 function quality(dt){
  if(qs>2||document.hidden)return
  if(qw>0){qw-=dt;return} // 셰이더 컴파일 끊김은 빼고 잰다
  qt+=dt;qn++
  if(qt<2)return
  const fps=qn/qt;qt=qn=0
  if(fps>=50)return
  qs++
  if(qs===1&&gtao)gtao.enabled=false
  else if(qs===2)composer.passes.forEach(p=>{if(p instanceof UnrealBloomPass)p.enabled=false})
  else{renderer.setPixelRatio(1);composer.setPixelRatio(1);composer.setSize(innerWidth,innerHeight)}
 }
 // 식물 찌르기: 흔들림 + 꽃가루
 function poke(i,time,strength=1){const p=plants[i];if(!p.group.visible)return;p.poke(time,strength);burst('pollen',time,[[0,-.85,.85][i],1.4,-3.65])}
 return {camera,draw,effect,interactables,poke,burst}
}
