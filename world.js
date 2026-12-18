import {gardening} from "./effects.js"
import {greenhouse} from "./greenhouse.js"
import * as T from 'three'
import {interior} from './interior.js'
import {props} from './props.js'
import {landscape} from './landscape.js'
import {createPlant} from './plant.js'
import {growth} from './game.js'
import {beanGrowth,sunGrowth,chapterOf} from './game2.js'
import {createChapter2Scene} from './chapter2-scene.js'
import {createChapter3Scene} from './chapter3-scene.js'
import {createCollapsed} from './zone-collapsed.js'
import {createStorage} from './zone-storage.js'
import {weather} from './weather.js'
import {createLampEvent} from './lampevent.js'
import {createViewmodel} from './viewmodel.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {FXAAPass} from 'three/addons/postprocessing/FXAAPass.js'
// 설정의 시야각(기본 64)
let baseFov=64
export const setBaseFov=v=>{baseFov=v||64}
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
 // 1인칭 손 연출: 행동하는 동안 손·도구를 덧그리고, 흙더미·물줄기·젖은 자국은 세계 장면에 남긴다
 const vm=createViewmodel(camera,scene,renderer)
 const {effect,update,burst}=gardening(scene),chamber=greenhouse(scene),sky=landscape(scene),equipment=props(scene)
 interior(scene)
 // 2장 「작은 온실」 소품: 온실(z 6~12) 위에 덧붙인다. 1장 끝(문이 열린 뒤)부터 보인다
 const c2=createChapter2Scene(scene)
 // 천장 형광관(조명 영향을 안 받는 재질): 정전·밤에 혼자 하얗게 남지 않게 실내 밝기를 따라가게 모아 둔다
 const ceilTint=new T.Color(0xffecd0),ceilMats=[];scene.traverse(o=>{const m=o.material;if(o.isMesh&&m?.isMeshBasicMaterial&&m.color.equals(ceilTint)&&!ceilMats.includes(m))ceilMats.push(m)})
 const ceilBase=ceilMats.map(m=>m.color.clone())
 const add=(o,x,y,z)=>{scene.add(o);o.position.set(x,y,z);return o}
 const hemi=new T.HemisphereLight(0xcfc2a8,0x3a3632,.42);scene.add(hemi)
 scene.fog=new T.Fog(0x2a241c,9,30)
 const sun=add(new T.DirectionalLight(0xffbe84,2.25),4,4,-8)
 const point=(x,y,z,c,p,d)=>add(new T.PointLight(c,p,d),x,y,z)
 const cool=point(-3,3,1,0xb3ddff,12,7),flick=point(3,3,1,0xffdc9b,13,7)
 const back=point(0,2.9,-5,0xffb472,13,6)
 // 실내 조명 기준 세기: 매 프레임 여기로 되돌린 뒤 재배등 사건(정전)·타임랩스(밤) 배율을 곱한다
 const roomLights=[hemi,cool,flick,back],roomBase=roomLights.map(l=>l.intensity)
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
 // 문판: 리벳·벗겨진 도장·녹물 자국을 그린 판. 3번째 판은 낡은 경고 띠, 4·2번째 판에는 스텐실 글씨
 for(let i=0;i<6;i++){
  const text=i===4?(side<0?'GREENHOUSE':'B-07  ZONE'):i===1?(side<0?'생물 격리 구역':'보호구 착용'):''
  const m=new T.Mesh(new T.BoxGeometry(1.35,.43,.06),weather(new T.MeshStandardMaterial({map:plate(i===3?'hazard':'paint',text,side*10+i),roughness:.72,metalness:.25}),{amount:.55,fade:.2}))
  m.position.set(0,-1.3+i*.52,-.1);door.add(m)
 }
 box(.2,3.5,.5,0x292d2e,side*1.68,1.72,5.9)
 }
 const beam=box(3.6,.34,.52,0xffffff,0,3.42,6);beam.material.map=plate('hazard','',99,3.6/.34);beam.material.needsUpdate=true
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
 // 온실 대상(chapter 2 표시: 온실이 열리기 전에는 조준·강조하지 않는다)
 for(const it of c2.interactables)interactables.push({...it,chapter:2})
 // S 데모 구역: 중앙 통로·동면실·생명 유지실(c3), 무너진 통로(col), 정비고 창고(sto).
 // 작업실과 이름이 겹치는 c3 대상(desk·panel)은 'c3.'를 붙여 구분한다.
 const c3=createChapter3Scene(scene),col=createCollapsed(scene),sto=createStorage(scene)
 for(const it of c3.interactables)interactables.push({...it,key:['desk','panel'].includes(it.key)?'c3.'+it.key:it.key,zone:it.key==='hatch'?'workroom':'corridor'})
 for(const it of col.interactables)interactables.push({...it,zone:'collapsed'})
 for(const it of sto.interactables)interactables.push({...it,zone:it.key==='storageDoor'?'corridor':'storage'})
 // 작업실 단말기: 오른쪽 벽 기둥 앞 작은 콘솔. 「할 수 있는 일」을 연다(Tab과 같은 창)
 {
  const g=new T.Group();g.name='terminal';g.position.set(5.42,0,0);scene.add(g)
  const body=new T.MeshStandardMaterial({color:0x3b4244,roughness:.65,metalness:.4})
  const stand=new T.Mesh(new T.BoxGeometry(.42,.95,.5),weather(body));stand.position.set(.05,.475,0);g.add(stand)
  const head=new T.Mesh(new T.BoxGeometry(.34,.66,.62),weather(body));head.position.set(-.02,1.28,0);head.rotation.z=.12;g.add(head)
  const cv=document.createElement('canvas');cv.width=256;cv.height=256
  const c=cv.getContext('2d');c.fillStyle='#072328';c.fillRect(0,0,256,256)
  c.fillStyle='#92ffe5';c.font='bold 30px monospace';c.textAlign='center';c.fillText('TASKS',128,70);c.font='bold 22px monospace';c.fillText('/ 07',128,104)
  c.fillRect(40,128,176,4);for(let i=0;i<3;i++)c.fillRect(40,150+i*26,100+i*30,8)
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
  const scr=new T.Mesh(new T.PlaneGeometry(.5,.5),new T.MeshBasicMaterial({map:tex}))
  scr.position.set(-.215,1.3,0);scr.rotation.y=-Math.PI/2;scr.rotation.x=.0;g.add(scr)
  scr.rotation.order='YXZ';scr.rotation.z=0
  interactables.push({key:'terminal',name:'단말기',object3D:g,point:[5.3,1.3,0],zone:'workroom'})
 }
 // 간이침대(7번 캡슐을 끈 뒤에만 보임)
 if(parts.cot)interactables.push({key:'cot',name:'간이침대',object3D:parts.cot,point:center(parts.cot),zone:'workroom'})
 // 중앙 통로 바닥 부품 두 개(partM1·partM2): 3D 구역 모듈에 없어 여기서 작은 상자로 둔다
 const partM={}
 for(const [id,x,z,name] of [['partM1',-40.72,-6.2,'떨어진 계전기'],['partM2',-39.3,-8.9,'굴러온 베어링 상자']]){
  const g=new T.Group();g.position.set(x,0,z);scene.add(g)
  const m=new T.Mesh(new T.BoxGeometry(.22,.12,.16),weather(new T.MeshStandardMaterial({color:0x5a5f5a,roughness:.5,metalness:.6})));m.position.y=.06;g.add(m)
  const led=new T.Mesh(new T.BoxGeometry(.04,.02,.02),new T.MeshBasicMaterial({color:0xffa040}));led.position.set(.06,.13,.05);g.add(led)
  partM[id]=g
  interactables.push({key:id,name,object3D:g,point:[x,.1,z],chapter:'s',zone:'corridor'})
 }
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
 // 재배등 고장 사건: 켜짐 → 충돌·스파크 → 깨짐 → 비상등 → 퓨즈 교체 후 재점등 (조명 세기는 lampEvent가 맡는다)
 const lampEvent=createLampEvent(scene,{lampLight:lamp,glowBar,lampParts:parts.lamp,roomLights,power:4.5})
 // 재배등 앞면 환기구: 공용 검정 재질이라 검은 구멍처럼 떠 보였다 → 이 메시만 따로 바랜 금속 + 켜지면 안쪽 열기가 비치게
 const ventMat=new T.MeshStandardMaterial({color:0x3a352e,roughness:.8,metalness:.3,emissive:0xff9a48,emissiveIntensity:0})
 parts.lamp.traverse(m=>{if(m.isMesh&&!m.material.isMeshBasicMaterial&&m.material.color?.getHex()===0x0e1315)m.material=ventMat})
 const lampMats=[];parts.lamp.traverse(m=>{if(m.isMesh&&m.material?.isMeshBasicMaterial&&!lampMats.includes(m.material))lampMats.push(m.material)})
 // 하루 시각 배율(타임랩스): 재배등·실내등·바깥 해. 기본은 모두 1
 const tod={lampLevel:1,roomLevel:1,outsideDim:1},sunBase=sun.intensity
 function setTimeOfDay(o){tod.lampLevel=o?.lampLevel??1;tod.roomLevel=o?.roomLevel??1;tod.outsideDim=o?.outsideDim??1}
 const dust=new T.BufferGeometry(),pos=Array.from({length:1200},(_,i)=>(Math.random()-.5)*[10,4,9][i%3])
 dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 const motes=add(new T.Points(dust,new T.PointsMaterial({size:.012,color:0xffe1a1,transparent:true,opacity:.5})),0,2,0)
 function draw(s,time,title,dt,holding){
 const fov=T.MathUtils.damp(camera.fov,baseFov-6*holding,8,dt)
 if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
 update(title?{soil:true}:s,time,holding);chamber(s,time);sky(time);equipment(title?{power:true,soil:true}:s,time)
 // S 보기: s.c2·s.c2growth를 main이 채워 준다(옛 장 저장 모양이 아님)
 const t2=s.elapsed||0,ch2=!title&&(s.sview?!!s.c2:chapterOf(s)===2&&s.c2)
 c2.update(dt,time,ch2?s:{},{visible:!title&&!!s.done&&s.ghVisible!==false,growth:s.c2growth||(ch2?{bean:beanGrowth(s.c2,t2),sun:sunGrowth(s.c2,t2)}:{bean:0,sun:0}),viewer:camera.position})
 vm.update(dt,time,title?{soil:true}:s)
 const g=title?1:s.pots?s.pots[0]:growth(s,s.elapsed)
 // 옆 화분: 막 심었으면(이번 판에 false→true) 손이 물러난 뒤 새싹이 천천히 올라온다. 불러온 저장은 바로 다 자란 모습
 for(const i of [1,2]){const on=!title&&!!s[i===1?'left':'right'];if(on&&!side[i].was&&side[i].seen)side[i].t=-1.1;if(on)side[i].t+=dt;side[i].was=on;side[i].seen=!title}
 plants.forEach((p,i)=>{let a=i===0?g:(title?.25+i*.12:s.pots?s.pots[i]:s[i===1?'left':'right']?.27*Math.min(1,Math.max(0,side[i].t)/2.2)**.7:0);p.group.visible=a>0;if(a)p.update(a,time,!title&&i===0&&s.harvest,title?null:camera.position)})
 // 손에 쥔 토마토가 보이는 동안 그 열매는 줄기에서 감춘다(두 개로 보이지 않게)
 if(picked&&vm.holdingFruit)picked.visible=false
 if((shadowTick-=dt)<=0){shadowTick=.5;plants.forEach(p=>p.group.traverse(o=>{if(o.isMesh)o.castShadow=true}));composer&&(skip=[],scene.traverse(o=>{linear(o);const m=o.material;if(o.isSprite||o.isPoints||m&&(Array.isArray(m)?m.some(x=>x.transparent):m.transparent||m.isMeshBasicMaterial&&!m.depthWrite))skip.push(o)}))}
 amber.opacity=.56+Math.sin(time*2)*.05
 doors.forEach((d,i)=>d.position.x=T.MathUtils.damp(d.position.x,(i?1:-1)*(s.done?2.44:.81),2,dt))
 roomLights.forEach((l,i)=>l.intensity=roomBase[i])
 // 고장 나가는 천장등
 flick.intensity=(time%11)<.5&&Math.sin(time*53)>0?2:13
 lampEvent.update(dt,time,title?{power:true}:s,title)
 if(!title){
  const L=tod.lampLevel,R=tod.roomLevel
  lamp.intensity*=L;amber.opacity*=L
  if(L<1)lampMats.forEach(m=>m.color.multiplyScalar(L))
  roomLights.forEach(l=>l.intensity*=R)
  sun.intensity=sunBase*tod.outsideDim
 }else sun.intensity=sunBase
 ventMat.emissiveIntensity=.12*Math.min(1.5,lamp.intensity/4.5)
 const room=Math.min(1,back.intensity/roomBase[3])
 ceilMats.forEach((m,i)=>m.color.copy(ceilBase[i]).multiplyScalar(.04+.96*room**1.6))
 motes.position.y=2+Math.sin(time*.2)*.15
 // 손 연출은 '다가간 눈'으로 카메라를 잠깐 옮겨 세계(후처리 포함)를 그린 뒤 손 장면을 덧그린다
 vm.render(renderer,()=>{if(composer){quality(dt);composer.render(dt)}else renderer.render(scene,camera)})
 }
 // 수확할 열매: 가운데 식물에서 보이는 열매 중 카메라에 가장 가까운 것의 세계 좌표 (없으면 null)
 let picked=null
 const fruitV=new T.Vector3()
 function fruitSpot(){
  let best=null,bd=1e9
  plants[0].group.updateMatrixWorld(true)
  plants[0].group.traverseVisible(o=>{
   if(!o.isMesh||!o.material?.isMeshPhysicalMaterial||o.scale.x<.012)return
   o.getWorldPosition(fruitV)
   const d=fruitV.distanceTo(camera.position)+Math.abs(fruitV.y-1.42)*.8 // 너무 높거나 낮은 열매는 덜 고른다
   if(d<bd){bd=d;best=o}
  })
  picked=best
  return best?best.getWorldPosition(fruitV).toArray():null
 }
 let shadowTick=0
 const side=[null,{t:9,was:false,seen:false},{t:9,was:false,seen:false}]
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
 return {camera,scene,draw,effect,interactables,poke,burst,lampEvent,setTimeOfDay,vm,fruitSpot,c2,sky,c3,col,sto,partM,equipment}
}

// 문판 그림(캔버스): 도장면 + 긁힘 + 녹물 + 가장자리 리벳. kind=hazard면 바랜 노랑·검정 사선 띠
function plate(kind,text,seed,aspect=1.35/.43){
 const W=512,H=Math.round(512/aspect),c=document.createElement('canvas');c.width=W;c.height=H
 const g=c.getContext('2d');let r=(Math.abs(seed)*9301+49297)%233280;const rnd=()=>(r=(r*9301+49297)%233280)/233280
 if(kind==='hazard'){
  g.fillStyle='#1b1915';g.fillRect(0,0,W,H)
  g.fillStyle='#9a7633';for(let x=-H;x<W+H;x+=64){g.beginPath();g.moveTo(x,H);g.lineTo(x+32,H);g.lineTo(x+32+H,0);g.lineTo(x+H,0);g.fill()}
 }else{
  g.fillStyle='#5d6460';g.fillRect(0,0,W,H)
 }
 // 얼룩·긁힘
 if(kind==='hazard')for(let i=0;i<60;i++){const x=rnd()*W,y=rnd()*H,R=6+rnd()*26,gr=g.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,'rgba(18,15,11,.55)');gr.addColorStop(1,'rgba(18,15,11,0)');g.fillStyle=gr;g.fillRect(x-R,y-R,R*2,R*2)}
 for(let i=0;i<900;i++){const v=rnd();g.fillStyle=v<.5?`rgba(20,16,12,${.05+rnd()*.12})`:`rgba(220,205,170,${.03+rnd()*.06})`;g.fillRect(rnd()*W,rnd()*H,1+rnd()*3,1+rnd()*2)}
 g.lineWidth=1;for(let i=0;i<40;i++){g.strokeStyle=`rgba(225,215,190,${.08+rnd()*.15})`;const x=rnd()*W,y=rnd()*H;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*90,y+(rnd()-.5)*14);g.stroke()}
 // 도장이 벗겨져 드러난 녹
 for(let i=0;i<14;i++){const x=rnd()*W,y=rnd()<.5?rnd()*14:H-rnd()*14,R=4+rnd()*16;const gr=g.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,'rgba(110,52,24,.8)');gr.addColorStop(1,'rgba(110,52,24,0)');g.fillStyle=gr;g.fillRect(x-R,y-R,R*2,R*2)}
 // 아래로 흐른 녹물
 for(let i=0;i<7;i++){const x=rnd()*W,h=H*(.3+rnd()*.7),gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(95,45,20,.45)');gr.addColorStop(1,'rgba(95,45,20,0)');g.fillStyle=gr;g.fillRect(x,0,2+rnd()*4,h)}
 if(text){g.font='bold '+Math.round(H*.27)+'px "DIN Condensed","Arial Narrow","Apple SD Gothic Neo",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(214,200,164,.62)';g.fillText(text,W/2,H/2+2)
  // 스텐실이 닳은 자리
  g.globalCompositeOperation='destination-out';for(let i=0;i<260;i++){g.fillStyle=`rgba(0,0,0,${rnd()*.6})`;g.fillRect(W*.15+rnd()*W*.7,H*.25+rnd()*H*.5,1+rnd()*4,1+rnd()*3)}g.globalCompositeOperation='source-over'}
 // 테두리 그늘 + 리벳
 g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=6;g.strokeRect(3,3,W-6,H-6)
 const rivet=(x,y)=>{const gr=g.createRadialGradient(x-1.5,y-1.5,0,x,y,6);gr.addColorStop(0,'#b5ad9a');gr.addColorStop(.6,'#5b5548');gr.addColorStop(1,'rgba(0,0,0,.7)');g.fillStyle=gr;g.beginPath();g.arc(x,y,5.5,0,7);g.fill()}
 for(let x=18;x<W;x+=(W-36)/9){rivet(x,13);rivet(x,H-13)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
