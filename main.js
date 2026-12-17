import {targeting} from './targeting.js'
import {holdAction} from './interaction.js'
import {openKit,icon} from './kit.js'
import {inventory} from './inventory.js'
import * as T from 'three'
import {world} from './world.js'
import {start,restore,act,goal,growth} from './game.js'
import {sound,mute,hold} from './audio.js'
import {controls,shake,punch} from './controls.js'
import {setMuted as lampMute} from './lampaudio.js'
import {createTimelapse} from './timelapse.js'
import './timelapse.css'
const $=id=>document.getElementById(id)
function init(){
 try{return world()}catch(error){
 $('play').textContent='3D 연결 실패'
 document.querySelector('main p').textContent='3D 화면을 시작하지 못했습니다. Chrome에서 그래픽 가속을 확인해 주세요.'
 throw error
 }
}
import {createFocus} from './focus.js'
const {camera,scene,draw,effect,interactables,poke,lampEvent,setTimeOfDay,vm,fruitSpot}=init()
const focus=createFocus(camera,interactables)
let looked=null
// 조준점 아래 작은 글씨: 목표가 아닌 물체를 보고 있을 때 이름과 살펴보기 안내
const lookTip=document.createElement('div');lookTip.id='looktip';lookTip.hidden=true
lookTip.style.cssText='position:absolute;left:50%;top:calc(50% + 18px);translate:-50% 0;font:600 12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:1px;color:#eaa94c;background:#0e0c09d0;padding:2px 8px;text-shadow:0 1px 4px #000;white-space:nowrap;pointer-events:none'
document.getElementById('hud').append(lookTip)
const goalKey=()=>goal(s,s.elapsed)[0]
const storage='re-earth.01'
let s=start(),canSave=true
try{s=restore(localStorage.getItem(storage))}catch{canSave=false}
let playing=false,auto=false,muted=false,keys={},last=performance.now(),clock=0,spoken=0,saveTime=0
const points={
 pod:[-4.4,.93,2,'동면실'],desk:[4.8,1,2,'작업대'],tap:[-4.8,1.3,-2,'정수 장치'],panel:[4.8,1.45,-2,'배전반'],
 pot:[0,1.22,-3.65,'재배대'],left:[-.85,1.2,-3.65,'왼쪽 화분'],right:[.85,1.2,-3.65,'오른쪽 화분'],door:[0,1.6,5.9,'온실']
}
try{muted=localStorage.getItem("re-mute")==="1";mute(muted);lampMute(muted)}catch{}
// 재배등 사건: EVO 대사와 충돌 순간 고개가 천장 쪽으로 들리는 반응
lampEvent.onLine=(text,sec)=>say(text,sec)
lampEvent.onLook=p=>{if(!auto)ctl.view.tp=Math.max(ctl.view.tp,p)}
// 곁에서 기다리기(타임랩스): 화분 앞에 앉아 시간이 흐르는 걸 지켜본다
const plantPos=new T.Vector3(0,1.13,-3.65)
const tl=createTimelapse({camera,scene,getPlantPos:()=>plantPos,muted:()=>muted})
function save(){try{localStorage.setItem(storage,JSON.stringify(s))}catch{canSave=false}}
function say(text,seconds=6){$('words').textContent=text;spoken=clock+seconds}
function label(){ $('play').textContent=s.step?'이어서 하기':'탐사 시작';$('play').disabled=false }
function launch(){
 lootUntil=0;playing=true;auto=false;tl.stop(clock)
 $('hud').classList.remove('clean')
 $('boot').hidden=!!s.step
 if(!s.step){
  $('boot').getAnimations().forEach(a=>{a.currentTime=0;a.play()})
  setTimeout(()=>$('boot').hidden=true,3700)
 }
 $('title').hidden=true;$('hud').hidden=false
 camera.position.set(0,1.6,.55);ctl.aim(0,-.05);ctl.stop()
 sound('start')
 say(s.done?'온실이 열렸습니다. 첫 번째 기록을 남겨 두었어요.':s.step?'돌아오셨군요. 마지막 작업부터 이어가겠습니다.':'127년 만에 생체 신호를 감지했습니다. 저는 시설 관리 AI, EVO입니다. 동면 캡슐에 종자가 남아 있어요.',8)
}
const box=$('box')
$('closeBox').onclick=()=>box.close()
let menuAt=0
// 시점 고정을 Esc로 푼 직후 같은 Esc가 메뉴를 바로 닫지 않게 막는다
box.addEventListener('cancel',e=>{if(performance.now()-menuAt<300)e.preventDefault()})
box.addEventListener('close',()=>setTimeout(()=>{if(!box.open)ctl.resume()}))
let itemStamp=-1,hoverItem='seed',lootUntil=0,holding=0
const tools=['seed','soil','seed','water','water','fuse','fuse','tomato','seed','seed','seed']
function refreshItems(){
 if(itemStamp===s.step)return
 itemStamp=s.step
 const available=inventory(s).filter(o=>o.count)
 $('items').innerHTML='<kbd>I</kbd> 복원 키트'+available.map(o=>'<span>'+icon(o.id)+o.count+'</span>').join('')
}
function kit(){auto=false;sound('click');openKit(s,modal,sound,hoverItem)}
$('items').onclick=kit
function modal(tag,h,p,buttons){
 keys={};ctl.stop();ctl.release()
 $('tag').textContent=tag;$('heading').textContent=h;$('copy').textContent=p
 $('buttons').replaceChildren()
 for(const [i,[name,action]] of buttons.entries()){
 const b=document.createElement('button');b.textContent=name;if(i)b.className='ghost'
 b.onclick=()=>{box.close();action?.()};$('buttons').append(b)
 }
 box.showModal()
}
function help(){modal('FIELD GUIDE','조작 방법','W A S D　걷기　/　Shift　달리기\n화면 클릭　시점 고정 (마우스로 바로 둘러보기)\n마우스 드래그　둘러보기 (고정하지 않을 때)\nE　행동 (길게 표시가 있으면 계속 누르기)\nI　복원 키트\nJ　연구 기록　/　Esc　일시 정지 (시점 고정도 풀림)\n\n대상 물체나 호박색 위치 표시를 누르면 목표로 이동해요. 시점 고정 중에는 가운데 점을 대상에 맞추고 클릭하세요. 길게 하는 행동은 마우스를 누르고 있으면 돼요. 식물이 자라는 동안 화분 앞에서 E를 길게 누르면 곁에 앉아 기다릴 수 있어요. 아무 키나 누르면 일어납니다.',[['확인']])}
function reset(){modal('RESET','처음부터 시작할까요?','이 브라우저에 저장된 진행 상황이 사라집니다.',[['취소'],['초기화',()=>{s=start();save();launch()}]])}
function journal(){modal('ARCHIVE　/　07','마지막 근무일','2187.03.05　식물학자 한이솔\n\n“오늘 마지막 토마토를 아이들과 나눠 먹었다. 유나는 씨앗을 삼키면 배 속에 숲이 생기냐고 물었다. 세 알은 말려서 7번 캡슐에 넣어 두었다. 누군가 이걸 발견한다면 첫 열매는 꼭 당신이 먹었으면 좋겠다.”'+(s.harvest?'\n\n2314.04.17　첫 수확 기록 완료.':' '),[['닫기']])}
function menu(){modal('BUNKER　07', '일시 정지',canSave?'진행 상황이 이 브라우저에 자동 저장됩니다.':'저장 공간을 사용할 수 없습니다.',[['계속하기'],['조작법',help],['기록',journal],[muted?'음향 켜기':'음향 끄기',()=>{muted=!muted;mute(muted);lampMute(muted);try{localStorage.setItem('re-mute',muted?'1':'0')}catch{}menu()}],['처음부터',reset],['타이틀',()=>{playing=false;ctl.release();$('title').hidden=false;$('hud').hidden=true;label()}]])}
$('boot').onclick=()=>$('boot').hidden=true;$('play').onclick=launch;$('pause').onclick=menu;$('help').onclick=help
const target=()=>points[goal(s,s.elapsed)[0]]
const distance=()=>Math.hypot(target()[0]-camera.position.x,target()[2]-camera.position.z)
// 목표가 화면 가운데 쪽(deg도 안)에 있는지. flat이면 위아래는 무시하고 좌우 방향만 본다
const fwd=new T.Vector3(),toGoal=new T.Vector3()
const facing=(deg,flat)=>{
 const [x,y,z]=target();camera.getWorldDirection(fwd);toGoal.set(x,y,z).sub(camera.position)
 if(flat)fwd.y=toGoal.y=0
 return fwd.normalize().dot(toGoal.normalize())>Math.cos(deg*Math.PI/180)
}
// 화분이 놓인 종자 은행·위의 재배등은 화분과 한 몸처럼 취급: 화분 쪽을 보고 있으면 화분 행동이 우선
const holders=['bench','lamp']
const near=()=>{
 if(auto)return false
 if(looked?.key===goalKey())return true
 const [x,,z]=target(),p=camera.position,yaw=ctl.view.yaw
 if(distance()>=2.35||(p.x-x)*Math.sin(yaw)+(p.z-z)*Math.cos(yaw)<=0)return false
 // 조준에 걸린 게 없으면 목표가 시야 50도 안, 받침·조명이면 좌우 25도 안, 다른 물체(옆 화분 등)면 28도 안일 때 목표 행동 우선
 if(!looked)return facing(50)
 if(holders.includes(looked.key)&&['pot','left','right'].includes(goalKey()))return facing(25,true)
 return facing(28)
}
function fuseBoard(){
 const circuits=[['산소 공급',35,true],['정수 장치',20,true],['폐쇄 구역 난방',25,true],['재배등',30,false]]
 const total=()=>circuits.reduce((n,[,watts,on])=>n+(on?watts:0),0)
 const toggle=i=>{
 if(i<2){$('hint').textContent='생명 유지 회로는 끌 수 없습니다.';return}
 circuits[i][2]=!circuits[i][2];sound('click');renderBoard()
 }
 function renderBoard(){
 const watts=total()
 $('board').innerHTML=''
 circuits.forEach(([name,w,on],i)=>{
 const btn=document.createElement('button')
 btn.className=on?'live':'off';btn.disabled=i<2
 btn.innerHTML='<span>'+(i<2?'고정':on?'ON':'OFF')+'</span>'+name+'<b>'+w+' W</b>'
 btn.onclick=()=>toggle(i);$('board').append(btn)
 })
 $('watts').textContent=watts+' / 100 W'
 $('watts').style.color=watts>100?'#ff965c':''
 $('hint').textContent=watts>100?'과부하 경고 · 사용하지 않는 회로를 꺼 주세요.':!circuits[3][2]?'재배등 회로를 켜 주세요.':'안정적인 전력 공급이 가능합니다.'
 $('buttons').firstChild.disabled=watts>100||!circuits[3][2]
 }
 modal('POWER　/　07','전력 재분배','퓨즈를 교체하고 재배등에 전력을 공급하세요.',[['전력 연결',()=>perform(true)],['취소']])
 $('copy').insertAdjacentHTML('beforeend','<strong id="watts"></strong><div id="board"></div><span id="hint"></span>')
 renderBoard()
}
function perform(solved=false){
 if(tl.active)return
 if(!near()){auto=true;return}
 const [key,,flag]=goal(s,s.elapsed)
 if(s.done){finish();return}
 if(!flag){if(!tl.active){poke(0,clock,.6);ctl.release();keys={};tl.start(clock,s)}return}
 if(flag==='power'&&solved!==true){fuseBoard();return}
 const line=act(s,key,s.elapsed)
 if(line){
 focus.poke(key)
 hoverItem=tools[s.step-1]
 const reward={seeds:'종자 3알 회수',soil:'배양토 충전',seed:'파종 완료',can:'정수 완료',water:'수분 공급 완료',fuse:'예비 퓨즈 획득',power:'재배등 가동',harvest:'토마토 1개 · 종자 2알',left:'파종 완료',right:'파종 완료'}[flag]
 if(reward){
  $('loot').innerHTML=icon(hoverItem)+reward
  lootUntil=clock+2.5
  $('loot').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:240})
 }
 effect(flag,clock)
 sound(flag==='left'||flag==='right'?'seed':flag)
 const [k,f]={power:[.55,5],done:[.5,6],harvest:[.35,3],soil:[.15,1.5],water:[.12,1.5]}[flag]||[.1,1.2]
 shake(k);punch(f)
 if(flag==='harvest')poke(0,clock,1.4)
 if(flag==='left'||flag==='right')poke(flag==='left'?1:2,clock,.8)
 say(line);save()
 
 if(s.done)setTimeout(()=>{if(s.done&&playing&&!box.open)finish()},2300)
 }
}
function finish(){modal('CHAPTER 01　/　COMPLETE','첫 번째 생명','“당신이 이 기록을 듣고 있다면 첫 번째 식물이 자란 거군요. 이제 나무를 키워 주세요. 언젠가는 우리도 다시 하늘 아래에서 숨을 쉴 수 있도록.”\n\n온실이 열렸습니다. 이번 프롤로그는 여기까지입니다.',[['벙커 둘러보기'],['다시 시작',reset]])}
// 1인칭 손 연출: 목표 행동 플래그 → [손 동작 종류, 대상 위치]
const HAND={soil:['soil','pot'],seed:['seed','pot'],can:['can','tap'],water:['water','pot'],harvest:['harvest','fruit'],left:['seed','left'],right:['seed','right']}
let handOn=false
function handStart(){
 const v=HAND[goal(s,s.elapsed)[2]]
 if(!v||tl.active||box.open||!near())return false
 vm.play(v[0],v[0]==='harvest'?fruitSpot()||'fruit':v[1])
 return true
}
holdAction($('action'),()=>{
 holding=0
 const before=s.step
 // 즉시 행동(길게가 아닌 것)도 손 동작이 있는 종류면 짧게 보여 준다
 if(!handOn)handOn=handStart()
 perform()
 if(handOn){if(s.step>before)vm.complete();else vm.cancel()}
 handOn=false
},f=>{
 hold(f)
 // 누르기 시작하면 손이 나오고, 진행률을 따라 동작하다가, 일찍 떼면(f=0) 물러난다
 if(f>0){if(!handOn)handOn=handStart();if(handOn)vm.progress(f)}
 else if(handOn){vm.cancel();handOn=false}
 if(f===0&&holding<.75&&holding>0&&!box.open&&near())say('행동 버튼이나 E 키를 표시가 가득 찰 때까지 눌러 주세요.',3)
 holding=f;$('action').style.setProperty('--fill',f===1?'0%':100*f+'%')
})
$('pin').onclick=()=>{auto=true}
addEventListener('keydown',e=>{
 if(!playing||box.open||e.repeat)return
 if(!$('boot').hidden){$('boot').hidden=true;return}
 // 타임랩스 중에는 아무 키나 누르면 일어난다(그 키로 다른 행동은 하지 않음)
 if(tl.active){if(!tl.leaving)tl.stop(clock);e.preventDefault();return}
 keys[e.code]=true
 // E는 행동 버튼이 떠 있으면 행동만, 없을 때만 살펴보기 (한 번 누름에 둘 다 일어나지 않게)
 if(e.code==='KeyE'&&!e.defaultPrevented&&$('action').hidden)examine()
 if(e.code==='Escape'){e.preventDefault();menuAt=performance.now();$('hud').classList.remove('clean');menu()}
 if(e.code==='KeyJ')journal()
 if(e.code==='KeyH')$('hud').classList.toggle('clean')
 if(e.code==='KeyI')kit()
 if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code))auto=false
})
addEventListener('keyup',e=>keys[e.code]=false)
addEventListener('blur',()=>{keys={};ctl.stop();if(playing)save()})
addEventListener('pagehide',()=>{if(playing)save()})
// 목표가 아닌 물체를 살펴보기: EVO가 한마디 하고 물체가 살짝 반응
function examine(){
 if(!looked||looked.key===goalKey()||near())return false
 focus.poke(looked.key);say(focus.examine(looked.key,s),4)
 const pi=['pot','left','right'].indexOf(looked.key)
 if(pi>=0){poke(pi,clock,.7);sound('poke')}else sound('click')
 return true
}
const canvas=document.querySelector('canvas')
canvas.addEventListener('mousedown',e=>{if(tl.active){if(!tl.leaving)tl.stop(clock);return}if(e.button===0&&ctl.locked&&playing&&!box.open&&!aimed())examine()})
// 목표 클릭: 멀면 걸어가고, 이미 앞이면 즉시 행동은 바로 하고 길게 누르는 행동은 E를 안내
const pick=()=>{
 if(near()){
  if(!$('action').dataset.hold)perform()
  // 시점 고정 중: 마우스를 누르고 있는 동안 E를 누른 것과 같게 길게 누르기
  else if(ctl.locked){
   const key=t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e'}))
   key('keydown');addEventListener('pointerup',()=>key('keyup'),{once:true})
  }else say('E 키나 마우스를 표시가 가득 찰 때까지 길게 눌러 주세요.',3)
  return
 }
 auto=true;sound('click')
},aimV=new T.Vector3()
// 시점 고정 중 화면 가운데 점이 목표 근처인지
const aimed=()=>{
 if(!$('boot').hidden||auto)return false
 const [x,y,z]=target();aimV.set(x,y,z).project(camera)
 return Math.abs(aimV.z)<1&&Math.hypot(aimV.x*innerWidth,aimV.y*innerHeight)/2<70
}
targeting(canvas,camera,target,()=>ctl.select(),()=>playing&&!box.open&&$('boot').hidden&&!auto&&!ctl.locked)
const ctl=controls(canvas,{
 ready:()=>playing&&!box.open&&!tl.active,grab:()=>{auto=false},select:pick,aimed,step:()=>sound('step'),
 escape:()=>{if(playing&&!box.open){menuAt=performance.now();$('hud').classList.remove('clean');menu()}}
})
function move(dt){
 const p=camera.position,[x,y,z]=target()
 let dx=0,dz=0,{yaw,pitch}=ctl.view
 if(auto){
 const gx=Math.abs(x)>4?Math.sign(x)*2.82:x,gz=z<-3?-2.38:z>4?4:z
 dx=gx-p.x;dz=gz-p.z
 if(p.z<-2.72){
  const side=p.x<0?-1:1
  if(p.z<=-4.55&&Math.abs(p.x)<1.87){dx=side*2-p.x;dz=0}
  else{dx=side*2-p.x;dz=-2.5-p.z}
 }
 const d=Math.hypot(dx,dz)
 let a=Math.atan2(p.x-x,p.z-z)-yaw
 yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-6*dt))
 pitch=T.MathUtils.damp(pitch,Math.atan2((z<-3&&s.power?1.51:y)-1.6,distance()),6,dt)
 if(d<.05&&Math.abs(Math.sin(a/2))<.025)auto=false
 if(d>.001){let m=Math.min(1,3.3*dt/d);dx*=m;dz*=m}
 ctl.aim(yaw,pitch);ctl.stop()
 }else{
 [dx,dz]=ctl.walk(dt,keys)
 }
 let nx=T.MathUtils.clamp(p.x+dx,-4,4),nz=T.MathUtils.clamp(p.z+dz,-5.1,5.32)
 const hit=(a,b)=>Math.abs(a)<1.72&&b<-2.72&&b>-4.55
 if(!hit(nx,p.z))p.x=nx
 if(!hit(p.x,nz))p.z=nz
 ctl.apply(camera,dt,Math.hypot(dx,dz))
}
function ui(){
 const [key,task]=goal(s,s.elapsed),[x,y,z,name]=target(),g=growth(s,s.elapsed)
 const grow=s.step===7&&g<1
 $('meter').style.width=((s.step+(grow?g:0))/11*100)+'%'
 $('progress').textContent=String(Math.min(11,s.step+1)).padStart(2,'0')+' / 11'
 const marker=new T.Vector3(x,y,z).project(camera)
 const behind=marker.z>1 || marker.z< -1
 const pin=$('pin')
 pin.hidden=near()||auto
 pin.style.left=T.MathUtils.clamp(behind?(marker.x>0?10:90):50+50*marker.x,12,88)+'%'
 pin.style.top=T.MathUtils.clamp(behind?52:50-50*marker.y,28,66)+'%'
 pin.textContent='◇　'+name+'　'+distance().toFixed(1)+' m'
 $('action').hidden=!near()
 const hold=grow?900:([1,2,3,4,8,9].includes(s.step)||s.step===7)?(s.step===4?1050:620):0
 const caption=grow?'곁에서 기다리기':task
 if($('action').dataset.caption!==caption){
  $('action').dataset.caption=caption
  $('action').dataset.hold=hold||''
  $('action').innerHTML='<kbd>E</kbd> '+caption+(hold?' <em>길게</em>':'')
 }
 $('dot').classList.toggle('aim',ctl.locked&&aimed())
 const tip=looked&&looked.key!==key&&$('action').hidden&&!box.open?looked.name+'　·　E 살펴보기':''
 if(lookTip.textContent!==tip){lookTip.textContent=tip;lookTip.hidden=!tip}
 $('loot').hidden=clock>lootUntil
 refreshItems()
 $('task').textContent=grow?['발아 준비','새싹','성장','개화','결실'][Math.floor(g*5)]+'　'+Math.floor(g*100)+'%':s.done?'온실 개방 완료':task
 $('oxygen').textContent=Math.round(64+g*7+(s.right?2:0))+'%'
 $('power').textContent=s.power?'85 W':'80 W'
 $('dialog').hidden=clock>spoken
}
function frame(now){
 const dt=Math.min(.12,(now-last)/1000);last=now;clock+=dt
 if(!playing){
 camera.position.set(-1.65+.08*Math.sin(clock*.24),1.57,-.55)
 camera.lookAt(-1.44,1.35,-3.65)
 }else if(!box.open){
 const prev=growth(s,s.elapsed)
 const t=tl.update(dt,clock,s)
 s.elapsed+=dt*t.timeScale
 setTimeOfDay(t)
 const g=growth(s,s.elapsed)
 if(prev<.12&&g>=.12){sound('sprout');say('광합성 반응 확인. 이 신호를 마지막으로 기록한 건… 127년 전입니다.')}
 if(prev<1&&g===1)say('빨갛게 익었네요. 첫 열매를 수확해 주세요.')
 if(clock>saveTime){saveTime=clock+2;save()}
 if(t.cameraPose){camera.position.copy(t.cameraPose.position);camera.quaternion.copy(t.cameraPose.quaternion)}
 else move(dt)
 }
 looked=focus.update(dt,{goalKey:goalKey(),enabled:playing&&!box.open&&$('boot').hidden&&!auto&&!tl.active})
 if(!playing||box.open)ctl.release()
 draw(s,clock,!playing,dt,holding)
 tl.afterRender(canvas)
 if(playing)ui()
 requestAnimationFrame(frame)
}
frame(last);label()
