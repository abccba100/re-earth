import {gardening} from "./effects.js"
import {greenhouse} from "./greenhouse.js"
import * as T from 'three'
import {interior} from './interior.js'
import {props} from './props.js'
import {landscape} from './landscape.js'
import {createPlant} from './plant.js'
import {growth} from './game.js'
export function world(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.035,130)
 const renderer=new T.WebGLRenderer({antialias:true})
 document.querySelector('#world').append(renderer.domElement)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 function resize(){
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,2000/innerWidth))
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 const {effect,update,burst}=gardening(scene),chamber=greenhouse(scene),sky=landscape(scene),equipment=props(scene)
 interior(scene)
 const add=(o,x,y,z)=>{scene.add(o);o.position.set(x,y,z);return o}
 scene.add(new T.HemisphereLight(0xd8cdb8,0x5a5f66,.7))
 scene.fog=new T.Fog(0x2a241c,9,30)
 const sun=add(new T.DirectionalLight(0xffbe84,2.25),4,4,-8)
 const point=(x,y,z,c,p,d)=>add(new T.PointLight(c,p,d),x,y,z)
 point(-3,3,1,0xb3ddff,12,7);const flick=point(3,3,1,0xffdc9b,13,7)
 point(0,2.9,-5,0xffb472,13,6)
 point(-4,2,3,0xff4518,4,3)
 const lamp=point(0,2.18,-3.54,0xffedbc,0,3.6)
 const box=(w,h,d,c,x,y,z)=>add(new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c})),x,y,z)
 const doors=[],gate=new T.Group()
 gate.name='door';scene.add(gate)
 for(const side of [-1,1]){
 const door=box(1.63,3.34,.18,0x384446,side*.81,1.65,6)
 doors.push(door);gate.add(door)
 for(let i=0;i<6;i++)door.add(...[new T.Mesh(new T.BoxGeometry(1.35,.43,.1),new T.MeshStandardMaterial({color:i===3?0xe87730:0x87908a}))].map(m=>{m.position.set(0,-1.3+i*.52,-.11);return m}))
 box(.2,3.5,.5,0x292d2e,side*1.68,1.72,5.9)
 }
 box(3.6,.34,.52,0xf79737,0,3.42,6)
 box(6,.2,6,0x545c55,0,-.1,9);box(6,4,.2,0x627870,0,2,12)
 for(const i of [-1,1]){box(.2,4,6,0x525558,3*i,2,9);box(1,.85,5,0xa49879,1.65*i,.43,9)
 for(let j=0;j<5;j++) add(new T.Mesh(new T.CylinderGeometry(.3,.2,.4,16),new T.MeshStandardMaterial({color:0xa75031})),1.65*i,1.03,7+j)}
 point(0,2.3,8,0xf9ffd3,26,6)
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
 lamp.intensity=title||s.power?3:0
 glowBar.visible=title||!!s.power
 amber.opacity=.56+Math.sin(time*2)*.05
 doors.forEach((d,i)=>d.position.x=T.MathUtils.damp(d.position.x,(i?1:-1)*(s.done?2.44:.81),2,dt))
 // 고장 나가는 천장등
 flick.intensity=(time%11)<.5&&Math.sin(time*53)>0?2:13
 motes.position.y=2+Math.sin(time*.2)*.15
 renderer.render(scene,camera)
 }
 // 식물 찌르기: 흔들림 + 꽃가루
 function poke(i,time,strength=1){const p=plants[i];if(!p.group.visible)return;p.poke(time,strength);burst('pollen',time,[[0,-.85,.85][i],1.4,-3.65])}
 return {camera,draw,effect,interactables,poke,burst}
}
