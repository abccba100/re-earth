// 2장 주 급수 밸브 조작 모드: 시점을 핸들에 고정하고 원을 그리며 돌리거나 A/D로 연다.
// 3D 밸브는 chapter2-scene.js가 만든다. 여기서는 object3D(위치)와 setOpen(0~1)만 쓴다.
// 규칙(valveTick)은 game2.js에서 주입받고, 없으면 아래 기본 규칙을 쓴다.
import * as T from 'three'
import * as A from './c2audio.js'
import './valve.css'

const MAX_TURN=6,KEY_RATE=.8,PX_TURN=400
let active=false
// main.js의 controls ready()에 && !valveActive() 로 넣어 이동·시점 입력을 막는다
export const valveActive=()=>active

// 기본 규칙(기획서 5절) + 물망치: 초당 1바퀴보다 빨리 돌리면 압력이 덧붙어 튄다
export function valveTick(v,{turn=0}={},dt){
 const rate=dt>0?Math.abs(turn)/dt:0
 if(v.lock>0){v.lock=Math.max(0,v.lock-dt);turn=0}
 v.turn=Math.max(0,Math.min(MAX_TURN,v.turn+turn))
 v.p+=(v.turn*.6-v.p)*(1-Math.exp(-dt/1.5))
 if(!v.lock&&rate>1)v.p+=(rate-1)*.9*dt
 if(v.p>3){v.p=1;v.turn=0;v.lock=3;v.inBand=0;return'burst'}
 v.inBand=v.p>=2&&v.p<=2.6?v.inBand+dt:0
 if(v.inBand>=2)return'done'
}

const svg=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e}
// 0~4바를 225°(왼쪽 아래)에서 -45°(오른쪽 아래)까지 270°로
const ang=p=>(225-270*Math.max(0,Math.min(4.2,p))/4)*Math.PI/180
const pt=(p,r)=>[60+r*Math.cos(ang(p)),60-r*Math.sin(ang(p))]
const arc=(a,b,r)=>{const [x1,y1]=pt(a,r),[x2,y2]=pt(b,r);return`M${x1} ${y1}A${r} ${r} 0 ${(b-a)/4*270>180?1:0} 1 ${x2} ${y2}`}

function gauge(){
 const s=svg('svg',{viewBox:'0 0 120 120',class:'vg-dial'})
 s.append(svg('circle',{cx:60,cy:60,r:56,class:'vg-rim'}),svg('circle',{cx:60,cy:60,r:50,class:'vg-face'}))
 s.append(svg('path',{d:arc(2,2.6,43),class:'vg-ok'}),svg('path',{d:arc(3,4,43),class:'vg-red'}))
 for(let i=0;i<=40;i++){
  const p=i/10,big=i%5===0,[x1,y1]=pt(p,47),[x2,y2]=pt(p,big?38:42)
  s.append(svg('line',{x1,y1,x2,y2,class:big?'vg-tk big':'vg-tk'}))
  if(i%10===0){const [x,y]=pt(p,30);const t=svg('text',{x,y:y+3,class:'vg-num'});t.textContent=p;s.append(t)}
 }
 const u=svg('text',{x:60,y:84,class:'vg-unit'});u.textContent='BAR'
 const needle=svg('g',{class:'vg-needle'})
 needle.append(svg('path',{d:'M58.6 64 L60 16 L61.4 64 Z'}),svg('circle',{cx:60,cy:60,r:5}))
 s.append(u,needle,svg('circle',{cx:60,cy:60,r:50,class:'vg-glass'}))
 return{s,needle}
}

// 증기·물 분출 입자(화면 위 2D)
function spray(){
 const c=document.createElement('canvas');c.className='vg-spray'
 const g=c.getContext('2d'),parts=[]
 let w=0,h=0
 const fit=()=>{const r=devicePixelRatio||1;w=innerWidth;h=innerHeight;c.width=w*r;c.height=h*r;g.setTransform(r,0,0,r,0,0)}
 fit();addEventListener('resize',fit)
 return{c,
  emit(x,y,n=1){
   for(let i=0;i<n;i++){
    const steam=Math.random()<.7,side=Math.random()<.5?-1:1
    // 증기: 위·옆으로 뿜는 좁은 줄기 → 퍼지며 흩어짐 / 물: 넓게 튀고 떨어짐
    const a=steam?-Math.PI/2+side*(.25+Math.random()*.55):-Math.PI/2+(Math.random()-.5)*2.6,v=(steam?520:430)*(.45+Math.random()*.8)
    parts.push({x:x+(Math.random()-.5)*8,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0,max:steam?.9+Math.random()*.9:.6+Math.random()*.5,steam,r:steam?4+Math.random()*7:1.2+Math.random()*2.2,s:Math.random()*6})
   }
  },
  step(dt){
   g.clearRect(0,0,w,h)
   for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];p.life+=dt
    if(p.life>p.max){parts.splice(i,1);continue}
    const k=p.life/p.max
    if(p.steam){p.vx=p.vx*(1-3*dt)+Math.sin(p.life*9+p.s)*120*dt;p.vy=p.vy*(1-3*dt)-50*dt;p.r+=(40+80*k)*dt
     const al=.2*(1-k)*Math.min(1,p.life*12)
     const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r);gr.addColorStop(0,`rgba(232,228,216,${al})`);gr.addColorStop(.6,`rgba(220,214,200,${al*.45})`);gr.addColorStop(1,'rgba(220,214,200,0)')
     g.fillStyle=gr;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill()}
    else{p.vy+=900*dt;g.strokeStyle=`rgba(170,196,204,${.85*(1-k)})`;g.lineWidth=p.r;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.02,p.y-p.vy*.02);g.stroke()}
    p.x+=p.vx*dt;p.y+=p.vy*dt
   }
   return parts.length
  }}
}

// camera, object3D, setOpen(0~1) 필수. 나머지는 선택.
// tick: game2.js의 valveTick(v,input,dt) → 'burst' | 'done' | 없음
// onExit({yaw,pitch,done}): 나갈 때 main이 ctl.aim(yaw,pitch)로 시점을 이어받는다
export function createValve({camera,object3D,relief=[0,.2,0],setOpen=()=>{},tick=valveTick,state=null,release=()=>{},say=()=>{},onDone=()=>{},onBurst=()=>{},onExit=()=>{},root=document.body,muted=()=>false}){
 const v=state||{turn:0,p:0,inBand:0,lock:0}
 const ui=document.createElement('div');ui.className='vg';ui.hidden=true
 const {s:dial,needle}=gauge()
 ui.innerHTML='<div class="vg-plate"><small>MAIN FEED　/　07</small><b>주 급수 밸브</b></div>'
 const box=document.createElement('div');box.className='vg-box'
 const read=document.createElement('div');read.className='vg-read'
 const band=document.createElement('div');band.className='vg-band';band.innerHTML='<i></i><span>압력 안정 대기</span>'
 const turns=document.createElement('div');turns.className='vg-turns'
 box.append(dial,read,band,turns)
 const tip=document.createElement('div');tip.className='vg-tip'
 tip.innerHTML='<kbd>D</kbd> 열기　<kbd>A</kbd> 잠그기　 마우스로 핸들 둘레를 시계 방향으로 끌기　 <kbd>Esc</kbd> <kbd>S</kbd> 나가기'
 const fx=spray(),flash=document.createElement('div');flash.className='vg-flash'
 ui.append(box,tip)
 root.append(fx.c,flash,ui)

 const keys={},rest={pos:new T.Vector3(),quat:new T.Quaternion()},goal={pos:new T.Vector3(),quat:new T.Quaternion()}
 const center=new T.Vector3(),tmp=new T.Vector3(),m=new T.Matrix4()
 let drag=null,pending=0,rate=0,shown=0,trauma=0,quake=0,done=0,t=0,blend=0,leaving=false,hissed=0
 const handleXY=(off)=>{object3D.getWorldPosition(tmp);if(off)tmp.add(off);tmp.project(camera);return[(tmp.x+1)/2*innerWidth,(1-tmp.y)/2*innerHeight]}
 const reliefV=new T.Vector3(...relief)

 function enter(){
  if(active)return
  active=true;leaving=false;done=0;blend=0;release()
  for(const k in keys)keys[k]=false
  rest.pos.copy(camera.position);rest.quat.copy(camera.quaternion)
  // 핸들 앞 .62m, 눈높이는 핸들보다 살짝 위
  object3D.getWorldPosition(center)
  tmp.copy(camera.position).sub(center);tmp.y=0
  if(tmp.lengthSq()<1e-4)tmp.set(0,0,1)
  tmp.normalize().multiplyScalar(.62)
  goal.pos.copy(center).add(tmp);goal.pos.y=center.y+.16
  m.lookAt(goal.pos,center,camera.up);goal.quat.setFromRotationMatrix(m)
  ui.hidden=false;ui.classList.remove('out');document.body.classList.add('valve-on')
  say(v.turn?'이어서 돌립니다. 압력계를 보면서요.':'핸들을 잡았습니다. 천천히 열어 주세요. 압력계 초록 칸이 목표예요.',5)
 }
 function exit(){
  if(!active||leaving)return
  leaving=true;drag=null;A.valveStop()
  ui.classList.add('out');document.body.classList.remove('valve-on')
  setTimeout(()=>{ui.hidden=true},260)
  active=false
  const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ')
  onExit({yaw:e.y,pitch:e.x,done:done>0})
 }

 // 입력: 캡처 단계에서 가로채 main.js의 키 처리(이동·메뉴)가 받지 않게 한다
 const ours=['KeyA','KeyD','KeyS','KeyW','KeyE','Escape','ArrowLeft','ArrowRight']
 addEventListener('keydown',e=>{
  if(!active||!ours.includes(e.code))return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat)return
  if(e.code==='Escape'||e.code==='KeyS'||e.code==='KeyE'&&t>.4){exit();return}
  keys[e.code]=true
 },true)
 // E를 뗀 것은 흘려보낸다: 행동 버튼(interaction.js)이 '뗌'을 받아야 다음 E 누르기가 먹는다
 addEventListener('keyup',e=>{if(!active||!ours.includes(e.code))return;keys[e.code]=false;if(e.code!=='KeyE')e.stopImmediatePropagation()},true)
 addEventListener('pointerdown',e=>{
  if(!active||e.button!==0||e.target.closest?.('dialog'))return
  const [cx,cy]=handleXY();drag={a:Math.atan2(e.clientY-cy,e.clientX-cx)}
  ui.classList.add('grab');e.stopImmediatePropagation()
 },true)
 addEventListener('pointermove',e=>{
  if(!active||!drag)return
  const [cx,cy]=handleXY(),a=Math.atan2(e.clientY-cy,e.clientX-cx)
  let d=a-drag.a;d=Math.atan2(Math.sin(d),Math.cos(d))
  // 핸들 바로 위에서 돌리면 각도가 튀니 가까우면 좌우 이동으로
  if(Math.hypot(e.clientX-cx,e.clientY-cy)<40)d=e.movementX/PX_TURN*Math.PI*2
  pending+=d/(Math.PI*2);drag.a=a
 },true)
 addEventListener('pointerup',()=>{drag=null;ui.classList.remove('grab')},true)

 function update(dt){
  if(!active&&!leaving)return
  t=active?t+dt:0
  // 카메라: 들어갈 땐 핸들로, 나갈 땐 그대로 둔다(main이 이어받음)
  if(active){
   blend=Math.min(1,blend+dt/.55)
   const k=1-(1-blend)**3
   camera.position.lerpVectors(rest.pos,goal.pos,k)
   camera.quaternion.slerpQuaternions(rest.quat,goal.quat,k)
  }
  // 입력 합치기
  const key=(+!!(keys.KeyD||keys.ArrowRight)-+!!(keys.KeyA||keys.ArrowLeft))*KEY_RATE*dt
  const turn=blend<1||done?0:pending+key;pending=0
  rate=T.MathUtils.damp(rate,dt?turn/dt:0,10,dt)
  const was=v.turn
  const ev=active&&!done?tick(v,{turn},dt):null
  if(Math.floor(was*4)!==Math.floor(v.turn*4)&&!v.lock)A.creak(Math.min(1,.35+Math.abs(rate)))
  if(ev==='burst')burst()
  if(ev==='done'&&!done){done=1;A.settle();ui.classList.add('ok');say('압력 안정. 물이 들어갑니다.',4);onDone(v);setTimeout(exit,1400)}
  shown=T.MathUtils.damp(shown,v.turn,v.lock?3:14,dt)
  setOpen(shown/MAX_TURN)
  // 소리: 흐름은 압력, 끼익은 돌리는 속도와 빨간 구간
  const strain=Math.max(0,Math.min(1,(Math.abs(rate)-.6)/1.2))+Math.max(0,v.p-2.7)*2
  if(active)A.valveLoop(Math.min(1,v.p/2.3),strain)
  // 계기
  const jit=(Math.sin(t*41)+Math.sin(t*67))*(.012+.05*Math.min(1,strain))+(v.p>2.8?Math.sin(t*90)*.04:0)
  needle.style.transform=`rotate(${(225-270*Math.max(0,Math.min(4.2,v.p+jit))/4-90)*-1}deg)`
  read.innerHTML=`<b>${v.p.toFixed(2)}</b> bar`
  read.className='vg-read'+(v.p>2.8?' hot':v.p>=2&&v.p<=2.6?' good':'')
  band.style.setProperty('--vgf',Math.min(1,(v.inBand||0)/2))
  band.querySelector('span').textContent=v.lock?'안전 밸브 개방 · 입력 잠김 '+v.lock.toFixed(1)+'s':done?'압력 안정':v.inBand>0?'안정 유지 중 '+(v.inBand||0).toFixed(1)+' / 2.0s':v.p>2.6?'과압 · 핸들을 조금 잠그세요':'압력 안정 대기'
  band.classList.toggle('lock',v.lock>0)
  turns.innerHTML=`<span>개방 <b>${v.turn.toFixed(1)}</b> / ${MAX_TURN} 바퀴</span>`+(Math.abs(rate)>1&&!v.lock?'<em>너무 빠릅니다</em>':'')
  ui.classList.toggle('hot',v.p>2.8||Math.abs(rate)>1)
  // 터짐: 분출, 흔들림
  if(hissed>0){hissed-=dt;const [x,y]=handleXY(reliefV);fx.emit(x,y,Math.round(26*dt*60*Math.max(.12,hissed/1.4)))}
  const alive=fx.step(dt)
  trauma=Math.max(0,trauma-dt*.9)
  if(active&&trauma>0){
   const q=trauma*trauma,n=i=>Math.sin(t*(37+i*9.1)+i)*Math.sin(t*(19-i*2.3))
   camera.position.x+=.012*q*n(0);camera.position.y+=.012*q*n(1)
   camera.rotateZ(.03*q*n(2));camera.rotateX(.02*q*n(3))
  }
  if(!active&&!alive)leaving=false
 }
 function burst(){
  A.hiss();trauma=1;hissed=1.4
  flash.classList.remove('go');void flash.offsetWidth;flash.classList.add('go')
  ui.classList.remove('shake');void ui.offsetWidth;ui.classList.add('shake')
  say('안전 밸브가 열렸어요. 배관이 127년 묵었습니다. 천천히요.',5)
  onBurst(v)
 }
 return{enter,exit,update,state:v,get active(){return active},el:ui}
}
