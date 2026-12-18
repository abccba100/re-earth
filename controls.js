import * as T from 'three'
const {damp,clamp}=T.MathUtils
const SPEED=2.6,RUN=1.6,STRIDE=.82,ROLL=.026
// 다른 모듈에서 부르는 화면 흔들림(0~1 누적)과 화각 반동(도 단위)
const fx={trauma:0,kick:0}
export function shake(strength=.4){fx.trauma=Math.min(1,fx.trauma+strength)}
export function punch(fovKick=4){fx.kick=clamp(fx.kick+fovKick,-15,15)}
// 현재 카메라와 이동 속도(m/s), 달리기 여부를 다른 모듈이 읽을 수 있게 둔다
export const rig={camera:null,speed:0,running:false}
// 설정 화면 값: 마우스 감도 배율, 상하 반전, 기본 화각(0이면 카메라 처음 값), 걸음 흔들림. 기본값은 기존 동작과 같다
const look={sens:1,invertY:false,fov:0,bob:true}
export function setLook(o={}){
 if(Number.isFinite(o.sens))look.sens=clamp(o.sens,.1,5)
 if(typeof o.invertY==='boolean')look.invertY=o.invertY
 if(Number.isFinite(o.fov))look.fov=o.fov>0?clamp(o.fov,30,110):0
 if(typeof o.bob==='boolean')look.bob=o.bob
}
// 입력·이동 가감속·시점 보간·카메라 연출을 묶는다
export function controls(canvas,{ready,grab,select,aimed,escape,step}){
 const view={yaw:0,pitch:0,ty:0,tp:0}
 let vx=0,vz=0,walked=0,amp=0,fwd0=0,lean=0,lv=0,roll=0,run=0,base=0,t=0,running=false
 let drag=null,picked=0,quiet=false,relock=false
 const locked=()=>document.pointerLockElement===canvas
 const turn=(dx,dy,k)=>{k*=look.sens;view.ty-=dx*k;view.tp=clamp(view.tp-(look.invertY?-dy:dy)*k,-1.25,1.2)}
 // 가능하면 OS 가속 없는 원시 마우스 입력으로 고정하고, 안 되면 일반 고정
 function lock(){
  const plain=()=>{try{canvas.requestPointerLock?.()?.catch?.(()=>{})}catch{}}
  try{const r=canvas.requestPointerLock?.({unadjustedMovement:true});r?.catch?r.catch(plain):0}catch{plain()}
 }
 function release(){if(locked()){quiet=true;relock=true;document.exitPointerLock()}}
 document.addEventListener('pointerlockchange',()=>{
  if(locked()){drag=null;quiet=false;relock=false;return}
  // 사용자가 Esc로 고정을 풀면 브라우저가 키를 가져가므로 여기서 메뉴를 연다
  if(!quiet){relock=true;escape()}
  quiet=false
 })
 canvas.addEventListener('pointerdown',e=>{
  if(!ready())return
  grab()
  if(locked()){if(e.button===0&&aimed())select();return}
  if(drag)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,mouse:e.pointerType==='mouse'}
  canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
  if(locked()){turn(clamp(e.movementX,-150,150),clamp(e.movementY,-150,150),.0022);return}
  if(drag?.id===e.pointerId){turn(e.clientX-drag.x,e.clientY-drag.y,drag.mouse?.004:.006);drag.x=e.clientX;drag.y=e.clientY}
 })
 function up(e){
  if(drag?.id!==e.pointerId)return
  // 끌지 않은 짧은 클릭이고 목표 선택이 아니면 시점 고정
  const tap=drag.mouse&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<=6
  drag=null
  if(tap&&performance.now()-picked>80&&ready())lock()
 }
 canvas.addEventListener('pointerup',up)
 canvas.addEventListener('pointercancel',up)
 canvas.addEventListener('lostpointercapture',up)
 return{
  view,
  get locked(){return locked()},
  // 목표 클릭 선택(targeting.js)과 시점 고정 클릭을 구분하기 위해 감싼다
  select(){picked=performance.now();select()},
  aim(yaw,pitch){view.yaw=view.ty=yaw;view.pitch=view.tp=pitch},
  stop(){vx=vz=0;drag=null},
  release,
  resume(){if(relock&&ready())lock();relock=false},
  // 키보드 입력을 부드럽게 가감속한 이번 프레임 이동량
  walk(dt,k){
   const f=+!!k.KeyW-+!!k.KeyS,r=+!!k.KeyD-+!!k.KeyA
   const n=Math.max(1,Math.hypot(f,r)),y=view.yaw
   running=!!(k.ShiftLeft||k.ShiftRight)&&(f||r)
   const sp=SPEED*(running?RUN:1)/n
   const tx=(r*Math.cos(y)-f*Math.sin(y))*sp,tz=(-f*Math.cos(y)-r*Math.sin(y))*sp
   const rate=f||r?25:11
   vx=damp(vx,tx,rate,dt);vz=damp(vz,tz,rate,dt)
   if(Math.hypot(vx,vz)<.003)vx=vz=0
   return[vx*dt,vz*dt]
  },
  // 시점 보간, 걸음 흔들림, 발소리, 기울기, 흔들림·화각 반동을 카메라에 적용
  apply(camera,dt,dist){
   t+=dt;rig.camera=camera
   const k=locked()?38:20
   view.yaw=damp(view.yaw,view.ty,k,dt);view.pitch=damp(view.pitch,view.tp,k,dt)
   const old=walked;walked+=dist
   if(Math.floor(old/STRIDE)!==Math.floor(walked/STRIDE))step()
   rig.speed=dist/Math.max(dt,1e-4);rig.running=running
   amp=damp(amp,Math.min(1.6,rig.speed/SPEED),8,dt)
   const ph=walked/STRIDE*Math.PI*2,y=view.yaw
   const fwd=-vx*Math.sin(y)-vz*Math.cos(y),side=vx*Math.cos(y)-vz*Math.sin(y)
   const acc=(fwd-fwd0)/Math.max(dt,1e-4);fwd0=fwd
   // 가감속 때 고개가 살짝 쏠렸다가 스프링처럼 돌아온다
   lv+=((clamp(acc*.004,-.025,.025)-lean)*90-lv*9)*dt;lean+=lv*dt
   roll=damp(roll,clamp(-side/SPEED,-1,1)*ROLL,6,dt)
   fx.trauma=Math.max(0,fx.trauma-dt*1.4);fx.kick=damp(fx.kick,0,5,dt)
   // 화면 흔들림을 끄면 걸음 흔들림·기울기는 없애고 충격 흔들림은 30%만 남긴다
   const b=look.bob?1:0,q=fx.trauma*fx.trauma*(look.bob?1:.3),n=i=>Math.sin(t*(31+i*7.3)+i*2.1)*Math.sin(t*(17-i*3.1))
   base||=camera.fov
   const base0=look.fov||base
   run=damp(run,running?6:0,4,dt)
   const fov=base0+run*(look.bob?1:.5)+fx.kick
   if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
   camera.position.y=1.6-.028*b*amp*Math.cos(ph)+.03*q*n(0)
   camera.rotation.set(view.pitch+lean*b+.035*q*n(1),y+.035*q*n(2),(roll+.005*amp*Math.sin(ph/2))*b+.05*q*n(3),'YXZ')
  }
 }
}
