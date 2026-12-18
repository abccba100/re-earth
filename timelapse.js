// 곁에서 기다리기: 화분 앞에 앉아 시간이 흐르는 걸 지켜보는 연출(타임랩스).
// 게임 규칙은 그대로 — 바깥에서 s.elapsed += dt*timeScale 로만 시간을 앞당긴다.
// createTimelapse({camera,getPlantPos,scene?,muted?}) → {start,stop,active,update,afterRender}
import * as T from 'three'
import {growth} from './game.js'
import * as E from './sound/engine.js'

const GROW=300           // game.js growth(): 심은 뒤 300초에 1
const DAYS=36            // 화면에 보이는 재배 일수 (Day 1 → Day 36). 낮밤이 깜빡이지 않고 숨 쉬듯 보이는 한계
const HOUR0=5.3          // 심은 시각 05:18 — 마지막 날 같은 시각에 익고, 곧 재배등이 켜지며 붉은 열매가 드러난다
const PEAK=11.5          // 최고 배속. 처음부터 다 보면 약 28초
const RAMP=3.2           // 배속이 오르는 시간(초, 실제 시간)
const ENTER=2.6,LEAVE=1.9 // 카메라가 앉고 일어나는 시간
const BASE=Date.UTC(2314,3,17)

// 성장 단계 기록 (growth 값, 이름, EVO 기록)
const MILESTONES=[
 [.04,'발아','흙 표면 균열. 흰 뿌리 끝을 확인했습니다.'],
 [.1,'떡잎','떡잎 두 장 전개. 광합성 반응 기록 중.'],
 [.22,'본잎','첫 본잎. 잎 표면에서 토마토 특유의 휘발 성분 감지.'],
 [.33,'','지상 풍속 41 m/s. 오늘도 하늘은 보이지 않습니다.'],
 [.44,'개화','노란 꽃 개화. 수분은 진동 모터로 돕겠습니다.'],
 [.55,'첫 열매','첫 열매 착과. 지름 4 mm.'],
 [.7,'','급수 31회차. 재배등 85 W 안정.'],
 [.86,'착색','열매 착색 시작. 초록에서 주황으로.'],
 [1,'붉게 익음','붉게 익었습니다. 수확할 시간이에요.']
]
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
const smoother=x=>(x=Math.min(1,Math.max(0,x)),x*x*x*(x*(x*6-15)+10))
const mix=(a,b,t)=>a+(b-a)*t
const pad=n=>String(n).padStart(2,'0')
function stamp(day,hour){
 const d=new Date(BASE+(day-1)*864e5)
 return {date:d.getUTCFullYear()+'.'+pad(d.getUTCMonth()+1)+'.'+pad(d.getUTCDate()),time:pad(Math.floor(hour))+':'+pad(Math.floor(hour%1*60))}
}
// 재배등 일정: 06시 켜짐, 22시 꺼짐 (각 1시간에 걸쳐 밝아지고 어두워짐)
const lampAt=h=>.05+.95*smooth(h-5.5)*(1-smooth(h-21.5))
// 바깥 빛: 먼지 너머 해가 뜨고 짐
const sunAt=h=>smooth((h-5)/2.5)*(1-smooth((h-17.5)/2.5))

export function createTimelapse({camera,getPlantPos,scene=null,muted=()=>false}={}){
 // 무엇을 지켜보는지: 기본은 1장 토마토. 2장은 start(clock,s,{growth,planted,grow,milestones,plantPos,pose})로 바꿔 넣는다
 const DEF={growth:s=>growth(s,s.elapsed),planted:s=>s.planted||0,grow:GROW,milestones:MILESTONES,plantPos:null,pose:null}
 let cfg=DEF
 const plantPos=()=>cfg.plantPos||getPlantPos()
 let blurV=0,phase='off',t0=0,w=0,wFrom=0,speed=1,ripeAt=null,lp=1,sunLp=1,storm=0,seen=0,lastDay=0,startG=0
 const from={p:new T.Vector3(),q:new T.Quaternion()}
 const pose={position:new T.Vector3(),quaternion:new T.Quaternion()}
 const tgt={p:new T.Vector3(),q:new T.Quaternion(),look:new T.Vector3()},m4=new T.Matrix4()
 const out={timeScale:1,cameraPose:null,lampLevel:1,roomLevel:1,outsideDim:1,night:0,weight:0,day:0}

 // ── 오버레이 DOM ──
 const root=document.createElement('div');root.id='tl';root.setAttribute('aria-hidden','true')
 root.innerHTML='<canvas class="tl-ghost"></canvas><div class="tl-film"></div><div class="tl-bar top"></div><div class="tl-bar bot"></div>'+
  '<div class="tl-clock"><small><i></i>재배 기록　/　BUNKER 07</small><b>DAY <span>01</span></b><em>2314.04.17　06:00</em><u><s></s></u></div>'+
  '<ol class="tl-log"></ol><div class="tl-hint">아무 키나 누르면 일어납니다</div>'
 document.body.append(root)
 const $=s=>root.querySelector(s)
 const ghost=$('.tl-ghost'),gctx=ghost.getContext('2d'),log=$('.tl-log'),dayEl=$('.tl-clock span'),dateEl=$('.tl-clock em'),barEl=$('.tl-clock s')

 // ── 장면 소품: 밤에 켜지는 붉은 대기 표시등 + 관측창 바깥 어둠 ──
 let led=null,ledLight=null,veil=null,veilMat=null
 if(scene){
  const P=getPlantPos()
  const c=document.createElement('canvas');c.width=c.height=64
  const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32)
  gr.addColorStop(0,'#fff0e8');gr.addColorStop(.18,'#ff3b2acc');gr.addColorStop(.5,'#ff20103a');gr.addColorStop(1,'#ff100000')
  x.fillStyle=gr;x.fillRect(0,0,64,64)
  led=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}))
  led.scale.setScalar(.06);led.position.set(P.x+.62,P.y+.89,P.z+.24);led.visible=false;scene.add(led)
  ledLight=new T.PointLight(0xff2a14,0,1.6,1.6);ledLight.position.copy(led.position).add(new T.Vector3(0,-.05,.05));scene.add(ledLight)
  veilMat=new T.MeshBasicMaterial({color:0x08070a,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false})
  veil=new T.Mesh(new T.PlaneGeometry(24,9),veilMat);veil.position.set(0,2.2,-6.8);veil.visible=false;scene.add(veil)
 }
 const NIGHT=new T.Color(0x07080c),DUST=new T.Color(0x3a2612)

 // ── 낮게 깔리는 소리: 저음 두 줄 + 바람 소음 + 하루마다 작은 똑딱 ──
 // 문맥은 소리 엔진 하나를 쓴다: 저음·바람 → amb 버스, 똑딱 → ui 버스
 let ac=null,bus=null
 function audioOn(){
  if(muted()||!E.ready())return
  try{
   ac=E.context()
   bus=ac.createGain();bus.gain.value=0;bus.connect(E.bus('amb'))
   const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;lp.connect(bus)
   for(const [f,v] of [[55,.5],[82.6,.28],[110.3,.12]]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=v;o.connect(g).connect(lp);o.start();bus._o=(bus._o||[]).concat(o)}
   const n=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=n.getChannelData(0);let b=0
   for(let i=0;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.5}
   const src=ac.createBufferSource();src.buffer=n;src.loop=true
   const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=300;bp.Q.value=.6
   const ng=ac.createGain();ng.gain.value=.5;src.connect(bp).connect(ng).connect(bus);src.start();bus._o.push(src);bus._wind=ng
   bus.gain.setTargetAtTime(.06,ac.currentTime,.9)
  }catch{bus=null}
 }
 function audioOff(){
  if(!bus||!ac)return
  const b=bus;bus=null
  b.gain.setTargetAtTime(0,ac.currentTime,.4)
  setTimeout(()=>{b._o?.forEach(o=>{try{o.stop()}catch{}});b.disconnect()},2200)
 }
 function blip(f,v,len){
  if(!bus||!ac)return
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
  o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(1e-4,t+len)
  o.connect(g).connect(E.bus('ui'));o.start(t);o.stop(t+len+.05)
 }

 // ── 기록 한 줄 ──
 function write(day,hour,name,text,cls=''){
  const {date,time}=stamp(day,hour)
  const li=document.createElement('li');li.className=cls
  li.innerHTML='<time>'+date.slice(5)+'　'+time+'</time>'+(name?'<b>'+name+'</b>':'')+'<span></span>'
  li.lastChild.textContent=text
  log.append(li)
  while(log.children.length>5)log.firstChild.remove()
  ;[...log.children].forEach((el,i,a)=>el.style.opacity=String(.35+.65*((i+1)/a.length)**1.4))
 }
 const clockOf=s=>{const f=Math.max(0,(s.elapsed-cfg.planted(s))/cfg.grow)*(DAYS-1)+HOUR0/24;return {day:1+Math.floor(f),hour:(f%1)*24}}

 function start(clock,s,opts){
  if(phase==='in'||phase==='run')return
  cfg=opts?{...DEF,...opts}:DEF
  if(phase==='off'){from.p.copy(camera.position);from.q.copy(camera.quaternion);speed=1;log.replaceChildren();audioOn()
  if(s){const h=clockOf(s).hour;lp=lampAt(h);sunLp=sunAt(h)}}
  else if(!bus)audioOn()
  wFrom=w;phase='in';t0=clock;ripeAt=null;gctx.clearRect(0,0,ghost.width,ghost.height)
  const g=s?cfg.growth(s):0
  startG=g;seen=cfg.milestones.findIndex(m=>m[0]>g);if(seen<0)seen=cfg.milestones.length
  if(s){const {day,hour}=clockOf(s);lastDay=day;write(day,hour,'','관찰 기록 시작. 곁에 있을게요.','sys')}
  document.body.classList.add('tl-on');root.classList.add('on')
 }
 function stop(clock){
  if(phase!=='in'&&phase!=='run')return
  wFrom=w;phase='out';t0=clock
  document.body.classList.remove('tl-on');root.classList.remove('on')
  audioOff()
 }

 function update(dt,clock,s){
  if(phase==='off'){out.timeScale=1;out.cameraPose=null;out.lampLevel=out.roomLevel=out.outsideDim=1;out.night=out.weight=0;return out}
  const g=cfg.growth(s),rem=(1-g)*cfg.grow,e=clock-t0
  // 카메라 무게: 들어갈 땐 천천히 앉고, 나올 땐 조금 더 빨리 일어남
  if(phase==='in'){w=mix(wFrom,1,smoother(e/ENTER));if(e>=ENTER)phase='run'}
  else if(phase==='out'){w=wFrom*(1-smoother(e/(LEAVE*Math.max(.4,wFrom))));if(w<=1e-3){w=0;phase='off'}}
  // 배속: 앉고 나서 서서히 빨라지고, 익기 직전엔 천천히 느려진다
  if(phase==='out')speed=mix(1,speed,Math.exp(-dt*3.2))
  else{
   const ramp=smoother((e-.6)/RAMP)
   const cap=g>=1?1:Math.min(PEAK,Math.max(1.4,rem*.5))
   speed=mix(speed,1+(cap-1)*ramp,1-Math.exp(-dt*5))
  }
  if(phase==='run'&&g>=1){ripeAt??=clock;if(clock-ripeAt>3.2)stop(clock)}
  out.timeScale=g>=1?1:speed;out.weight=w

  // 시각과 빛
  const {day,hour}=clockOf(s)
  const k=1-Math.exp(-dt/.12)
  lp+=(lampAt(hour)-lp)*k;sunLp+=(sunAt(hour)-sunLp)*k
  const dayF=(s.elapsed-cfg.planted(s))/cfg.grow*(DAYS-1)
  storm=.5+.32*Math.sin(dayF*.55+1.3)+.18*Math.sin(dayF*1.7)
  const vis=phase==='off'?0:w
  out.night=(1-lp)*vis
  out.lampLevel=mix(1,lp,vis)
  out.roomLevel=mix(1,.28+.72*lp,vis)
  const outside=.06+.94*sunLp*(1-.6*storm)
  out.outsideDim=mix(1,outside,vis)
  out.day=day
  if(led){
   led.visible=veil.visible=vis>.001 // 빛은 켜고 끄지 않고 세기만 바꾼다(셰이더 재컴파일 방지)
   led.material.opacity=out.night*(.75+.25*Math.sin(clock*2.2))
   ledLight.intensity=out.night*.9
   veilMat.color.copy(DUST).lerp(NIGHT,1-sunLp);veilMat.opacity=(1-outside)*.9*vis
  }
  if(bus){
   bus._wind.gain.setTargetAtTime(.3+.7*storm,ac.currentTime,.3)
   if(day!==lastDay&&speed>2)blip(1900,.006,.05)
  }
  lastDay=day
  // 성장 단계 기록
  while(seen<cfg.milestones.length&&g>=cfg.milestones[seen][0]){
   const [,name,text]=cfg.milestones[seen++]
   write(day,hour,name,text,name?'':'dim')
   if(name&&bus)blip(name==='붉게 익음'?784:587,.018,1.6)
  }
  // 화면 표시
  if(phase!=='off'){
   const st=stamp(day,hour)
   dayEl.textContent=pad(day);dateEl.textContent=st.date+'　'+st.time
   barEl.style.width=(g*100).toFixed(1)+'%'
   root.style.setProperty('--night',out.night.toFixed(3))
   blurV=Math.min(1,(speed-1)/(PEAK-1))*vis
   root.style.setProperty('--blur',blurV.toFixed(3))
  }else{blurV=0;root.style.setProperty('--blur','0');gctx.clearRect(0,0,ghost.width,ghost.height)}

  // 카메라: 화분 앞 무릎 높이, 자라는 만큼 시선이 올라가고 아주 천천히 다가감
  if(w<=0){out.cameraPose=null;return out}
  const P=plantPos(),push=smooth(Math.min(1,g*1.15))
  if(cfg.pose)cfg.pose(P,push,tgt.p,tgt.look)
  else{tgt.p.set(P.x+.34+.04*push,P.y+.12+.2*push,P.z+.98+.72*push);tgt.look.set(P.x-.03,P.y+.08+.36*push,P.z)}
  tgt.p.x+=Math.sin(clock*.21)*.006;tgt.p.y+=Math.sin(clock*.33)*.004
  m4.lookAt(tgt.p,tgt.look,camera.up);tgt.q.setFromRotationMatrix(m4)
  pose.position.lerpVectors(from.p,tgt.p,w)
  pose.quaternion.slerpQuaternions(from.q,tgt.q,w)
  out.cameraPose=pose
  return out
 }

 // 잔상: 렌더 직후 화면을 반 해상도로 겹쳐 쌓는다 (빠를수록 진하게)
 function afterRender(gl){
  if(blurV<.02||!gl)return
  const W=gl.width>>1,H=gl.height>>1
  if(ghost.width!==W||ghost.height!==H){ghost.width=W;ghost.height=H}
  gctx.globalAlpha=.3;gctx.drawImage(gl,0,0,W,H)
 }

 return {start,stop,update,afterRender,get active(){return phase!=='off'},get leaving(){return phase==='out'},get phase(){return phase},el:root}
}
