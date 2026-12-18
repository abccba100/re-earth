import {targeting} from './targeting.js'
import {holdAction} from './interaction.js'
import {openKit,icon} from './kit.js'
import {inventory} from './inventory.js'
import {inventory2} from './inventory2.js'
import * as T from 'three'
import {world} from './world.js'
import {start,act,goal,growth} from './game.js'
import {restore2,toChapter2,chapterOf,goal2,act2,why2,tick2,o2,waterNow,stormClock,HOLD2,REWARD2,beanGrowth,openMix,mixAct,valveTick as valveRule,valveStart} from './game2.js'
import {sound,mute,hold} from './audio.js'
import {controls,shake,punch} from './controls.js'
import {setMuted as lampMute} from './lampaudio.js'
import * as c2a from './c2audio.js'
import {createTimelapse} from './timelapse.js'
import {createValve,valveActive} from './valve.js'
import {nutrientBoard} from './nutrient.js'
import {createStorm} from './storm.js'
import './timelapse.css'
import {restore3,toChapter3,chapterOf3,startAt} from './game3.js'
import {loadMeta,META_KEY,award as awardRule,unlock,collect,bump} from './meta.js'
import {createMenu,applySubtitle} from './menu.js'
import {setLook} from './controls.js'
import {setVolume as volMain} from './audio.js'
import {setVolume as volLamp} from './lampaudio.js'
import {setBaseFov} from './world.js'
const $=id=>document.getElementById(id)
function init(){
 try{return world()}catch(error){
 $('play').textContent='3D 연결 실패'
 document.querySelector('main p').textContent='3D 화면을 시작하지 못했습니다. Chrome에서 그래픽 가속을 확인해 주세요.'
 throw error
 }
}
import {createFocus} from './focus.js'
const {camera,scene,draw,effect,interactables,poke,lampEvent,setTimeOfDay,vm,fruitSpot,c2,sky}=init()
const focus=createFocus(camera,interactables)
let looked=null
// 조준점 아래 작은 글씨: 목표가 아닌 물체를 보고 있을 때 이름과 살펴보기 안내
const lookTip=document.createElement('div');lookTip.id='looktip';lookTip.hidden=true
lookTip.style.cssText='position:absolute;left:50%;top:calc(50% + 18px);translate:-50% 0;font:600 12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:1px;color:#eaa94c;background:#0e0c09d0;padding:2px 8px;text-shadow:0 1px 4px #000;white-space:nowrap;pointer-events:none'
document.getElementById('hud').append(lookTip)
const storage='re-earth.01'
let s=start(),canSave=true
// 저장은 restore2로만 읽는다(version 1도 읽고 chapter:1을 붙인다. 2장 진행이 지워지지 않게)
try{s=restore3(localStorage.getItem(storage))}catch{canSave=false}
// 장 번호: 3장 저장(version 3)은 2장 완료 + c3, 2장 저장은 1장 완료 + c2
const ch2=()=>chapterOf3(s)===2&&!!s.c2
const ch3=()=>chapterOf3(s)===3&&!!s.c3
// ── 메타(업적·기록·설정·열린 장): 진행 저장과 따로 둔다 ──
let meta=loadMeta((()=>{try{return localStorage.getItem(META_KEY)}catch{return null}})())
function setMeta(m){meta=m;try{localStorage.setItem(META_KEY,JSON.stringify(m))}catch{}}
function award(id){const r=awardRule(meta,id);if(r.isNew){setMeta(r.meta);gameMenu?.toast(id)}}
function record(id){const r=collect(meta,id);if(r.isNew)setMeta(r.meta);return r.isNew}
function opened(n){if(!meta.unlocked.includes(n))setMeta(unlock(meta,n))}
function applySettings(o){setLook(o);setBaseFov(o.fov);applySubtitle(o.subtitle);volMain(o.volume);volLamp(o.volume);c2a.setVolume?.(o.volume);c3?.setVolume?.(o.volume)}
let gameMenu=null,c3=null

const G=()=>ch2()?goal2(s,s.elapsed):goal(s,s.elapsed)
const goalKey=()=>G()[0]
let playing=false,auto=false,muted=false,keys={},last=performance.now(),clock=0,spoken=0,saveTime=0
const points={
 pod:[-4.4,.93,2,'동면실'],desk:[4.8,1,2,'작업대'],tap:[-4.8,1.3,-2,'정수 장치'],panel:[4.8,1.45,-2,'배전반'],
 pot:[0,1.22,-3.65,'재배대'],left:[-.85,1.2,-3.65,'왼쪽 화분'],right:[.85,1.2,-3.65,'오른쪽 화분'],door:[0,1.6,5.9,'온실']
}
const points2=c2.points
function setMute(v){muted=v;mute(v);lampMute(v);c2a.setMuted(v)}
try{setMute(localStorage.getItem("re-mute")==="1")}catch{}
// 재배등 사건: EVO 대사와 충돌 순간 고개가 천장 쪽으로 들리는 반응
lampEvent.onLine=(text,sec)=>say(text,sec)
lampEvent.onLook=p=>{if(!auto)ctl.view.tp=Math.max(ctl.view.tp,p)}
// 곁에서 기다리기(타임랩스): 화분 앞에 앉아 시간이 흐르는 걸 지켜본다
const plantPos=new T.Vector3(0,1.13,-3.65)
const tl=createTimelapse({camera,scene,getPlantPos:()=>plantPos,muted:()=>muted})
// 곁에서 기다리기 3번이면 업적
{const tlStart=tl.start;tl.start=(...a)=>{const r=bump(meta,'wait');setMeta(r.meta);if(r.count>=3)award('patient');return tlStart(...a)}}
function save(){try{localStorage.setItem(storage,JSON.stringify(s))}catch{canSave=false}}
function say(text,seconds=6){$('words').textContent=text;spoken=clock+seconds}
function label(){
 gameMenu?.showTitleMenu()
 $('play').textContent=s.step?'이어서 하기':'탐사 시작';$('play').disabled=false
 const ep=document.querySelector('#title main small')
 if(ep)ep.innerHTML=ch2()?'ARCHIVE LOG 07-B &nbsp; ─── &nbsp; EPISODE 02 &nbsp;작은 온실':'ARCHIVE LOG 07-A &nbsp; ─── &nbsp; EPISODE 01 &nbsp;마지막 씨앗'
}
// 2장 시작·이어하기: 온실 입구(0,1.6,5.4)에서 온실 쪽을 본다
function placeCh2(){camera.position.set(0,1.6,5.4);ctl.aim(Math.PI,-.05);ctl.stop()}
function launch(){
 lootUntil=0;playing=true;auto=false;tl.stop(clock)
 $('hud').classList.remove('clean')
 $('boot').hidden=!!s.step
 if(!s.step){
  $('boot').getAnimations().forEach(a=>{a.currentTime=0;a.play()})
  setTimeout(()=>$('boot').hidden=true,3700)
 }
 $('title').hidden=true;$('hud').hidden=false
 itemStamp=-1
 if(ch2()){
  placeCh2();resume2()
  sound('start')
  const c=s.c2
  say(c.done?'신호는 여전히 11분마다 들어옵니다. 온실을 둘러보셔도 돼요.':c.storm==='on'?'폭풍이 아직 지나가지 않았어요. 환기창을 마저 닫아 주세요.':c.step?'돌아오셨군요. 온실 일을 이어가겠습니다.':LINE_IN,9)
  return
 }
 camera.position.set(0,1.6,.55);ctl.aim(0,-.05);ctl.stop()
 sound('start')
 say(s.done?'온실이 열렸습니다. 첫 번째 기록을 남겨 두었어요.':s.step?'돌아오셨군요. 마지막 작업부터 이어가겠습니다.':'127년 만에 생체 신호를 감지했습니다. 저는 시설 관리 AI, EVO입니다. 동면 캡슐에 종자가 남아 있어요.',8)
}
const LINE_IN='온실 공기가 벙커와 섞이면서 산소 여유량이 66%로 잠깐 내려갔어요. 작물이 자라면 다시 올라갑니다. 입구 오른쪽 재배대 끝에 정비 일지가 있어요.'
const box=$('box')
$('closeBox').onclick=()=>box.close()
let menuAt=0
// 시점 고정을 Esc로 푼 직후 같은 Esc가 메뉴를 바로 닫지 않게 막는다
box.addEventListener('cancel',e=>{if(performance.now()-menuAt<300)e.preventDefault()})
box.addEventListener('close',()=>setTimeout(()=>{if(!box.open)ctl.resume()}))
let itemStamp=-1,hoverItem='seed',lootUntil=0,holding=0
const tools=['seed','soil','seed','water','water','fuse','fuse','tomato','seed','seed','seed']
// 2장 행동 → 키트 아이콘
const ITEM2={valve:'water',nutrient:'nutrient',vault:'bean',beans:'bean',sunflower:'sunseed',wash:'water',pods:'pod',zelkova:'zelkova'}
function refreshItems(){
 const stamp=ch2()?'c2:'+s.c2.step+':'+Math.floor(waterNow(s.c2,s.elapsed)+1e-9)+':'+s.c2.washed:s.step
 if(itemStamp===stamp)return
 itemStamp=stamp
 const available=(ch2()?inventory2(s):inventory(s)).filter(o=>o.count)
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
function help(){modal('FIELD GUIDE','조작 방법','W A S D　걷기　/　Shift　달리기\n화면 클릭　시점 고정 (마우스로 바로 둘러보기)\n마우스 드래그　둘러보기 (고정하지 않을 때)\nE　행동 (길게 표시가 있으면 계속 누르기)\nI　복원 키트\nJ　연구 기록　/　Esc　일시 정지 (시점 고정도 풀림)\n\n대상 물체나 호박색 위치 표시를 누르면 목표로 이동해요. 시점 고정 중에는 가운데 점을 대상에 맞추고 클릭하세요. 길게 하는 행동은 마우스를 누르고 있으면 돼요. 식물이 자라는 동안 화분 앞에서 E를 길게 누르면 곁에 앉아 기다릴 수 있어요. 아무 키나 누르면 일어납니다.'+(ch2()?'\n\n밸브는 D로 열고 A로 잠가요. 압력계 초록 칸에서 2초 버티면 됩니다. 급하게 돌리면 안전 밸브가 터져요.':''),[['확인']])}
// 2장 상태 정리(폭풍·밸브 연출을 처음으로)
function reset2(){storm.stop();Object.assign(vstate,valveStart());c2.valve.setOpen(null);washed=false}
function reset(){
 const both=ch2()
 const all=()=>{s=start();reset2();save();launch()}
 if(!both){modal('RESET','처음부터 시작할까요?','이 브라우저에 저장된 진행 상황이 사라집니다.',[['취소'],['초기화',all]]);return}
 modal('RESET','어디서부터 다시 할까요?','2장만 처음으로 돌리면 1장 기록은 그대로 남습니다. 전부 초기화하면 저장된 진행 상황이 모두 사라집니다.',[['취소'],['2장 처음부터',()=>{const {c2:_c,chapter:_h,version:_v,...ch1}=s;s=toChapter2({...ch1,version:1})||start();reset2();save();launch()}],['전부 초기화',all]])
}
// 기록 보관함: 최근 것이 위. 2장에서 J-02~J-04가 쌓인다
const J={
 j01:'2187.03.05　식물학자 한이솔\n\n“오늘 마지막 토마토를 아이들과 나눠 먹었다. 유나는 씨앗을 삼키면 배 속에 숲이 생기냐고 물었다. 세 알은 말려서 7번 캡슐에 넣어 두었다. 누군가 이걸 발견한다면 첫 열매는 꼭 당신이 먹었으면 좋겠다.”',
 j02:'J-02 · 정비 일지 마지막 장　─　2196.11.30　정비 책임자 도강현\n급수 펌프 2번 교체. 예비품은 이걸로 끝.\n유나가 오늘 처음 혼자 퓨즈를 갈았다. 열다섯 살 손이 나보다 빠르다. 저녁엔 모스 부호를 가르쳐 줬는데 자기 성 첫 글자 H부터 외웠다. 점 넷. 하루 종일 탁자를 톡톡톡톡 두드리고 다닌다.\nEVO가 4번 캡슐 냉각이 불안하다고 보고했다. 전력 배분을 다시 짜자고 한다. 누구를 먼저 지킬지 순서를 정하자는 말을 저 기계는 참 공손하게도 한다. 대답은 내일 하기로 했다.\n이솔 씨, 해바라기는 올해도 폈어요.',
 j03:'J-03 · 냉동고 문 안쪽 메모　─　2187.02.27　식물학자 한이솔\n콩 여섯, 해바라기 넷. B-2 칸.\n콩은 흙을 먹여 살리고 해바라기는 흙을 씻는다. 둘 다 바깥 흙 때문에 남긴다. 바깥 흙엔 카드뮴이랑 납이 너무 많다. 해바라기는 그걸 빨아올린다. 그렇게 자란 해바라기는 먹으면 안 된다는 것만 잊지 말 것.\n양액은 EC 1.4, pH 6.0 언저리. 진하게 주지 말 것. 어린 뿌리는 배가 부르면 게을러진다.\n유나가 해바라기 씨를 까먹다 걸렸다. 두 알. 넷 남았다.',
 j04:'J-04 · C-4 칸 녹음 테이프　─　2187.03.06　한이솔\n근무는 어제 끝났는데 또 왔다.\n유나는 캡슐에 못 들어간다. 여덟 살 아래는 다시 깨어나지 못할 확률이 너무 높다고 한다. 그래서 우리 둘은 깨어 있기로 했다.\n이 칸에 느티나무 씨앗 스무 알을 넣는다. 우리 동네 어귀에 있던 나무다. 여름이면 그 그늘 평상에서 할머니들이 마늘을 깠다. 토마토는 먹으라고 남겼고, 이건 앉으라고 남긴다.\n7번 캡슐에 있는 당신. 제일 무거운 걸 맡겨서 미안해요. 그래도 당신이라서 맡길 수 있었어요.'
}
function journal(){
 if(!ch2()){modal('ARCHIVE　/　07','마지막 근무일',J.j01+(s.harvest?'\n\n2314.04.17　첫 수확 기록 완료.':' '),[['닫기']]);return}
 const c=s.c2,recs=[c.zelkova&&J.j04,c.vault&&J.j03,c.log&&J.j02,'J-01 · 마지막 근무일　─　'+J.j01.replace('\n\n','\n')+'\n2314.04.17　첫 수확 기록 완료.'].filter(Boolean)
 modal('ARCHIVE　/　07','기록 보관함',recs.join('\n\n'),[['닫기']])
}
function menu(){modal('BUNKER　07', '일시 정지',canSave?'진행 상황이 이 브라우저에 자동 저장됩니다.':'저장 공간을 사용할 수 없습니다.',[['계속하기'],['설정',()=>gameMenu.settings()],['조작법',help],['기록',journal],[muted?'음향 켜기':'음향 끄기',()=>{setMute(!muted);try{localStorage.setItem('re-mute',muted?'1':'0')}catch{}menu()}],['처음부터',reset],['타이틀',()=>{playing=false;ctl.release();storm.stop();c3?.stop();$('title').hidden=false;$('hud').hidden=true;label()}]])}
$('boot').onclick=()=>$('boot').hidden=true;$('play').onclick=launch;$('pause').onclick=menu;$('help').onclick=help
const target=()=>(ch2()?points2:points)[goalKey()]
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
 if(auto||valveActive()||back)return false
 // 행동 버튼 위에 마우스를 올리거나 누르는 중이면 유지: 버튼 뒤 물체(옆 화분 등)가 조준으로 잡혀 버튼이 사라지지 않게
 const btn=$('action')
 if(!btn.hidden&&distance()<2.6&&(holding>0&&holding<1||btn.matches(':hover')||btn.classList.contains('held')))return true
 if(looked?.key===goalKey())return true
 const [x,,z]=target(),p=camera.position,yaw=ctl.view.yaw
 if(distance()>=2.35||(p.x-x)*Math.sin(yaw)+(p.z-z)*Math.cos(yaw)<=0)return false
 // 조준에 걸린 게 없으면 목표가 시야 50도 안, 받침·조명이면 좌우 25도 안, 다른 물체(옆 화분 등)면 28도 안일 때 목표 행동 우선
 if(!looked)return facing(50)
 if(!ch2()&&holders.includes(looked.key)&&['pot','left','right'].includes(goalKey()))return facing(25,true)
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
 if(ch2()){perform2(solved);return}
 if(!near()){auto=true;return}
 const [key,,flag]=goal(s,s.elapsed)
 if(s.done){finish();return}
 if(!flag){if(!tl.active){poke(0,clock,.6);ctl.release();keys={};tl.start(clock,s)}return}
 if(flag==='power'&&solved!==true){fuseBoard();return}
 const line=act(s,key,s.elapsed)
 if(line){
 focus.poke(key)
 if(flag==='power')award('fuse')
 if(flag==='harvest'){award('first_harvest');record('j01')}
 if(flag==='done'){award('ch1');opened(2)}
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
 if(flag==='harvest'){
  // 첫 수확: 한이솔의 마지막 근무일 기록을 펼쳐 읽는다. 닫으면 EVO가 이어서 말한다
  say(line,4)
  setTimeout(()=>{if(!playing||box.open||ch2())return;modal('ARCHIVE　/　07','마지막 근무일',J.j01,[['닫기']]);box.addEventListener('close',()=>say(line,8),{once:true})},1600)
 }else say(line)
 save()

 if(s.done)setTimeout(()=>{if(s.done&&playing&&!box.open&&!ch2())finish()},2300)
 }
}
function finish(){modal('CHAPTER 01　/　COMPLETE','첫 번째 생명','“당신이 이 기록을 듣고 있다면 첫 번째 식물이 자란 거군요. 이제 나무를 키워 주세요. 언젠가는 우리도 다시 하늘 아래에서 숨을 쉴 수 있도록.”\n\n온실이 열렸습니다. 다음 장에서는 127년 멈춰 있던 온실을 다시 돌립니다.',[['다음 장 · 작은 온실',nextChapter],['벙커 둘러보기'],['다시 시작',reset]])}
// 1장 완료 → 2장: 저장을 2장으로 올리고 온실 입구에 선다
function nextChapter(){
 const n=toChapter2(s)
 if(!n)return
 s=n;reset2();prevBean=0;save();itemStamp=-1;auto=false;tl.stop(clock)
 playing=false;$('hud').hidden=true
 gameMenu.titleCard(2,()=>launch())
}

// ───────────────────────── 2장 「작은 온실 — 물길」 ─────────────────────────
// 밸브 조작 모드: game2.valveTick 규칙을 valve.js 화면에 끼운다(급하게 돌리면 물망치, 터지면 처음부터)
const vstate=valveStart()
let valveBursts=0
let back=null // 밸브에서 빠져나올 때 원래 자리로 돌아가는 연출
const valve=createValve({camera,object3D:c2.valve.handle,setOpen:v=>c2.valve.setOpen(v),state:vstate,muted:()=>muted,
 tick:(v,{turn},dt)=>{const n=valveRule(v,turn,dt);Object.assign(v,n);if(n.burst)valveBursts++;return n.burst?'burst':n.ok?'done':undefined},
 release:()=>ctl.release(),say:(t,sec)=>say(t,sec),
 onDone:()=>{const line=act2(s,'valve',s.elapsed,{ok:true});if(line)done2('valve','valve',line,1.4)},
 onExit:()=>{keys={};back={t:0,p:camera.position.clone(),q:camera.quaternion.clone(),...rest};if(s.c2?.valve)c2.valve.setOpen(null)}
})
const rest={to:new T.Vector3(),yaw:0,pitch:0}
const backQ=new T.Quaternion(),backE=new T.Euler()
function enterValve(){
 rest.to=camera.position.clone();rest.yaw=ctl.view.yaw;rest.pitch=ctl.view.pitch
 auto=false;keys={};ctl.stop()
 valve.enter()
}
// 먼지 폭풍: 규칙(남은 시간)은 game2가, 경보판·먼지·경보음은 storm.js가 맡는다
const ventInfo=[['vent1','왼쪽 벽'],['vent2','오른쪽 벽'],['vent3','입구 오른쪽']].map(([key,name])=>({key,name,pos:points2[key].slice(0,3)}))
let washed=false
const storm=createStorm({camera,vents:ventInfo,leaves:[[-1.65,1.45,8.3],[-1.65,1.45,9.7]],
 hooks:{sky:k=>sky.setStorm?.(k)},say:(t,sec)=>say(t,sec)})
// 이어하기: 폭풍이 진행 중이면 남은 시간부터
function resume2(){
 storm.stop()
 const c=s.c2
 prevBean=beanGrowth(c,s.elapsed)
 if(c.storm==='on')storm.start(c.stormLeft,['v1','v2','v3'].filter(f=>c[f]).map(f=>'vent'+f[1]))
}
// 2장 관찰(타임랩스): 수경 재배대의 콩을 지켜본다
const hydroPos=new T.Vector3(-1.65,1.27,9)
const BEAN_LOG=[[.06,'발아','암면 블록 아래로 흰 뿌리 확인. 양액을 마시기 시작했어요.'],[.16,'떡잎','두툼한 떡잎 두 장. 콩은 떡잎에 양분을 싸 들고 나와요.'],[.3,'본잎','세 잎 한 묶음, 첫 본잎이 펴졌습니다.'],[.45,'','응축수 회수 중. 탱크 수위 기록.'],[.6,'개화','하얀 콩꽃. 스스로 꽃가루받이를 합니다.'],[.78,'꼬투리','꼬투리 맺힘. 길이 3 cm.'],[1,'여묾','꼬투리가 통통하게 여물었어요. 수확할 시간입니다.']]
function watch2(){
 c2.poke('hydro',clock,.6);ctl.release();keys={}
 tl.start(clock,s,{growth:x=>beanGrowth(x.c2,x.elapsed),planted:x=>x.c2.germ??0,grow:240,milestones:BEAN_LOG,plantPos:hydroPos,
  pose:(P,push,p,look)=>{p.set(P.x+1.05,P.y+.34+.08*push,P.z+.55-.1*push);look.set(P.x-.05,P.y+.1+.16*push,P.z-.15)}})
}
// 양액 배합: 처음 열 때 탱크에서 4L. 두 계기가 초록 칸이면 [배합 완료]가 켜진다
function mixBoard(){
 const t=s.elapsed
 if(!openMix(s,t)){say('양액에 쓸 물이 4리터 필요해요. 지금 '+Math.floor(waterNow(s.c2,t)+1e-9)+'리터예요. 응축수가 모이면 다시 와 주세요.',6);return}
 save()
 modal('NUTRIENT　/　07','양액 배합','탱크 물 4 L를 받아 섞습니다. 두 계기 바늘을 초록 칸에 넣어 주세요.',[['배합 완료',()=>{const line=act2(s,'mixer',s.elapsed);if(line)done2('nutrient','mixer',line)}],['나중에']])
 nutrientBoard($('copy'),{
  state:()=>({...s.c2,water:Math.floor(waterNow(s.c2,s.elapsed)+1e-9)}),
  add:k=>{mixAct(s,k,s.elapsed);save()},dilute:()=>{mixAct(s,'water',s.elapsed);save()},
  confirm:$('buttons').firstChild
 })
}
// 통신 콘솔: 수신 기록 화면. again이면 다시 듣기만
function signal(again){
 modal('SIGNAL　/　07','미확인 신호','주파수　3.712 MHz\n방위　212°　·　거리 약 38 km\n발신 고도　지표면\n벙커 목록 대조　일치 없음',again?[['닫기'],['데모 마치기',demoEnd]]:[['기록',()=>{
  const line=act2(s,'radio',s.elapsed)
  if(line){done2('done','radio',line);setTimeout(()=>{if(playing&&!box.open&&s.c2?.done)finish2()},3200)}
 }]])
 c2a.morse(2)
}
function finish2(){
 modal('CHAPTER 02　/　COMPLETE','작은 온실','“온실 산소 여유량 '+o2(s,s.elapsed)+'%. 벙커 전체로는 1.9% 올랐습니다.\n그리고 지상에서 신호가 하나 들어오고 있어요. 점 넷, 11분마다.\n지상 거주 가능성 0.3%. 저는 그 숫자를 127년 동안 믿어 왔습니다.\n틀렸으면 좋겠네요.”',[['다음 장 · 첫 번째 나무',nextChapter3],['데모 마치기',demoEnd],['온실 둘러보기']])
}
// 2장 완료 → 3장: 장 제목 카드 뒤 작업실에서 시작
function nextChapter3(){
 const n=toChapter3(s)
 if(!n)return
 storm.stop();tl.stop(clock);s=n;save();itemStamp=-1;auto=false
 playing=false;$('hud').hidden=true
 gameMenu.titleCard(3,()=>launch())
}
// ── 데모 끝 화면: 벙커 단말기. 총 플레이 시간은 저장(s.playTime, 실제 초)에 누적된다 ──
const fmtTime=sec=>{const m=Math.floor(sec/60),r=Math.floor(sec%60);return (m?m+'분 ':'')+r+'초'}
function browserInfo(){
 const u=navigator.userAgent,b=u.match(/(Edg|Firefox|Chrome|Version)\/(\d+)/)
 const name=b?{Edg:'Edge',Version:'Safari'}[b[1]]||b[1]:'기타'
 const os=/Mac OS X/.test(u)?'macOS':/Windows/.test(u)?'Windows':/Linux/.test(u)?'Linux':'기타'
 return name+' '+(b?b[2]:'')+' · '+os+' · '+innerWidth+'×'+innerHeight
}
let deTimer=0
function demoEnd(){
 playing=false;keys={};ctl.release();storm.stop();tl.stop(clock);save()
 $('hud').hidden=true
 const time=fmtTime(s.playTime||0),reached=ch2()?(s.c2.done?'2장 「작은 온실」 완료':'2장 「작은 온실」'):s.done?'1장 「마지막 씨앗」 완료':'1장 「마지막 씨앗」'
 $('deTime').textContent=time;$('deChapter').textContent=reached
 const lines=['> 세션 기록 저장 중 ............ 완료','> 온실 산소 여유량 '+(ch2()?o2(s,s.elapsed):66)+'%','> 미확인 신호 3.712 MHz ─ 수신 대기 유지','> 다음 근무자를 기다립니다_']
 const log=$('deLog');log.textContent='';clearInterval(deTimer)
 let i=0,txt=lines.join('\n')
 deTimer=setInterval(()=>{log.textContent=txt.slice(0,i+=2);if(i>=txt.length)clearInterval(deTimer)},28)
 $('deFeedback').onclick=()=>{
  const body='플레이 시간: '+time+'\n도달한 장: '+reached+'\n브라우저: '+browserInfo()+'\n\n## 좋았던 점\n\n\n## 막히거나 헷갈린 곳\n\n\n## 그 밖의 의견\n\n'
  open('https://github.com/abccba100/re-earth/issues/new?title='+encodeURIComponent('[데모 의견] ')+'&body='+encodeURIComponent(body),'_blank','noopener')
 }
 $('deRestart').onclick=()=>{$('demoEnd').hidden=true;s=start();reset2();save();launch()}
 $('deTitle').onclick=()=>{$('demoEnd').hidden=true;$('title').hidden=false;label()}
 $('demoEnd').hidden=false
 sound('done')
}
// C-4 칸 녹음: 세 번에 나눠 흐르고, 3초 침묵 뒤 통신 콘솔에서 점 넷
let tapeId=0,tapeUntil=0
function tape(){
 const id=++tapeId,c=s.c2
 const parts=['(녹음) “근무는 어제 끝났는데 또 왔다. 유나는 캡슐에 못 들어간다. 그래서 우리 둘은 깨어 있기로 했다.”','(녹음) “이 칸에 느티나무 씨앗 스무 알을 넣는다. 토마토는 먹으라고 남겼고, 이건 앉으라고 남긴다.”','(녹음) “7번 캡슐에 있는 당신. 제일 무거운 걸 맡겨서 미안해요. 그래도 당신이라서 맡길 수 있었어요.”']
 const live=()=>id===tapeId&&playing&&c===s.c2&&!c.done
 parts.forEach((p,i)=>setTimeout(()=>{if(live())say(p,7)},5000+i*7000))
 tapeUntil=clock+5+3*7+3
 setTimeout(()=>{if(live()){c2a.morse(2);say('……통신 콘솔이에요. 확인해 주세요.',6)}},(5+3*7+3)*1000)
}
// 1인칭 손: 콩·해바라기 심기는 씨앗 동작
const HAND2={beans:['seed',[-1.65,1.26,9]],sunflower:['seed',[1.65,1.2,9]],wash:['water',[-1.65,1.3,9]]}
function perform2(solved){
 if(valveActive()||back)return
 if(!near()){auto=true;return}
 const c=s.c2,t=s.elapsed,[key,,flag]=goal2(s,t)
 if(c.done){signal(true);return}
 if(!flag){watch2();return}
 if(flag==='valve'){enterValve();return}
 if(flag==='nutrient'){mixBoard();return}
 if(flag==='done'&&clock<tapeUntil){say('녹음이 아직 재생 중이에요. 끝까지 들어 주세요.',3);return}
 if(flag==='done'&&solved!==true){signal();return}
 const line=act2(s,key,t)
 if(!line){say(why2(s,key,t)||'지금은 할 수 없어요.',6);sound('click');return}
 done2(flag,key,line)
}
// 2장 행동 성공: 보상 표시, 소리, 흔들림, 대사, 저장
function done2(flag,key,line,delay=0){
 focus.poke(key)
 const rec={log:'j02',vault:'j03',zelkova:'j04'}[flag];if(rec)record(rec)
 if(flag==='v3')award('storm_clear')
 if(flag==='valve'&&!valveBursts)award('valve_clean')
 if(flag==='done'){award('ch2');opened(3)}
 if(id)hoverItem=id
 const reward=REWARD2[flag]
 if(reward){
  $('loot').innerHTML=(id?icon(id):'')+reward
  lootUntil=clock+2.8
  $('loot').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:240})
 }
 const snd={log:'click',tank:'click',nutrient:'water',vault:'seeds',beans:'seed',sunflower:'soil',relamp:'power',wash:'water',pods:'harvest',zelkova:'done',done:'click'}[flag]
 if(snd)sound(snd)
 if(/^v\d$/.test(flag))storm.close('vent'+flag[1])
 if(flag==='wash'){washed=true;storm.wash()}
 const [k,f]={valve:[.3,3],relamp:[.4,4],pods:[.3,3],zelkova:[.35,4],v1:[.3,2],v2:[.3,2],v3:[.45,3]}[flag]||[.1,1.2]
 shake(k);punch(f)
 if(flag==='beans'||flag==='pods'||flag==='wash')c2.poke('hydro',clock,1.2)
 if(flag==='sunflower')c2.poke('sunbed',clock,1)
 // 정비 일지·냉동고 메모는 문서로 펼쳐 읽게 한다. 닫으면 EVO가 이어서 말한다
 const doc={log:['ARCHIVE　/　J-02','정비 일지 마지막 장',J.j02],vault:['ARCHIVE　/　J-03','냉동고 문 안쪽 메모',J.j03]}[flag]
 if(doc){
  const [tag,h,text]=doc,i=text.indexOf('\n')
  setTimeout(()=>{
   if(!playing||box.open){say(line,8);return}
   modal(tag,h,text.slice(0,i)+'\n\n'+text.slice(i+1),[['닫기']])
   box.addEventListener('close',()=>say(line,8),{once:true})
  },700)
 }else setTimeout(()=>say(line,8),delay*1000)
 if(flag==='zelkova')tape()
 itemStamp=-1;save();gameMenu?.saving()
}
// 매 프레임 2장 규칙: 응축수, 폭풍 시작·타이머·실패. real = 이번 프레임 실제 초
let prevBean=0
function tick2frame(real){
 const c=s.c2
 for(const e of tick2(s,s.elapsed,real)){
  if(e.type==='storm'){if(tl.active)tl.stop(clock);auto=false;storm.start(c.stormLeft)}
  // 실패 대사·셔터는 storm.update가 남은 시간 0을 받아 처리한다
  save()
 }
 storm.update(real,c.stormLeft)
 if(c.storm==='on')save() // 새로고침으로 타이머를 피할 수 없게 매 프레임 저장
 const g=beanGrowth(c,s.elapsed)
 if(prevBean<.12&&g>=.12&&c.storm==='none')say('콩 떡잎이 올라왔어요. 양액만으로도 잘 자랍니다.',5)
 if(prevBean<1&&g>=1&&c.step===11&&!(c.dusted&&!c.washed))say('꼬투리가 여물었어요. 풋콩을 수확해 주세요.',6)
 prevBean=g
}

const HAND={soil:['soil','pot'],seed:['seed','pot'],can:['can','tap'],water:['water','pot'],harvest:['harvest','fruit'],left:['seed','left'],right:['seed','right']}
let handOn=false
function handStart(){
 const v=ch2()?HAND2[G()[2]]:HAND[goal(s,s.elapsed)[2]]
 if(!v||tl.active||box.open||!near())return false
 vm.play(v[0],v[0]==='harvest'?fruitSpot()||'fruit':v[1])
 return true
}
holdAction($('action'),()=>{
 holding=0
 const before=ch2()?s.c2.step:s.step
 // 즉시 행동(길게가 아닌 것)도 손 동작이 있는 종류면 짧게 보여 준다
 if(!handOn)handOn=handStart()
 perform()
 if(handOn){if((ch2()?s.c2.step:s.step)>before)vm.complete();else vm.cancel()}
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
 if(!playing||box.open||e.repeat||valveActive())return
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
 if(pi>=0){poke(pi,clock,.7);sound('poke')}
 else if(looked.key==='hydro'||looked.key==='sunbed'){c2.poke(looked.key,clock,.7);sound('poke')}
 else sound('click')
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
targeting(canvas,camera,target,()=>ctl.select(),()=>playing&&!box.open&&$('boot').hidden&&!auto&&!ctl.locked&&!valveActive()&&!back)
const ctl=controls(canvas,{
 ready:()=>playing&&!box.open&&!tl.active&&!valveActive()&&!back,grab:()=>{auto=false},select:pick,aimed,step:()=>sound('step'),
 escape:()=>{if(playing&&!box.open&&!valveActive()){menuAt=performance.now();$('hud').classList.remove('clean');menu()}}
})
// 온실(2장): 통로 x −1~1, z 5.32~9.6. 벙커와는 문(가운데)으로만 오간다
const GX=1,GZ=9.6,DOOR=5.32
function move(dt){
 const p=camera.position,[x,y,z]=target(),two=ch2()
 let dx=0,dz=0,{yaw,pitch}=ctl.view
 if(auto){
 let gx,gz,via=false
 if(two){
  gx=T.MathUtils.clamp(x,-.9,.9);gz=T.MathUtils.clamp(z,5.6,GZ)
  // 벙커에 있으면 먼저 문 앞 가운데로
  if(p.z<DOOR+.08&&Math.abs(p.x)>.6&&gz>DOOR){gx=0;gz=4.9;via=true}
 }else{gx=Math.abs(x)>4?Math.sign(x)*2.82:x;gz=z<-3?-2.38:z>4?4:z}
 dx=gx-p.x;dz=gz-p.z
 if(p.z<-2.72){
  const side=p.x<0?-1:1
  if(p.z<=-4.55&&Math.abs(p.x)<1.87){dx=side*2-p.x;dz=0}
  else{dx=side*2-p.x;dz=-2.5-p.z}
  via=true
 }
 const d=Math.hypot(dx,dz)
 let a=Math.atan2(p.x-x,p.z-z)-yaw
 yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-6*dt))
 pitch=T.MathUtils.damp(pitch,Math.atan2((z<-3&&s.power&&!two?1.51:y)-1.6,distance()),6,dt)
 if(!via&&d<.05&&Math.abs(Math.sin(a/2))<.025)auto=false
 if(d>.001){let m=Math.min(1,3.3*dt/d);dx*=m;dz*=m}
 ctl.aim(yaw,pitch);ctl.stop()
 }else{
 [dx,dz]=ctl.walk(dt,keys)
 }
 let nx=T.MathUtils.clamp(p.x+dx,-4,4),nz=T.MathUtils.clamp(p.z+dz,-5.1,two?GZ:DOOR)
 if(two){
  // 온실 안에서는 통로 폭을 넘지 않게(밸브에서 돌아올 때처럼 밖에 있으면 부드럽게 안으로)
  if(p.z>DOOR&&Math.abs(nx)>GX)nx=Math.abs(p.x)>GX+.01?T.MathUtils.damp(p.x,Math.sign(p.x)*GX,10,dt):Math.sign(nx)*GX
  if(nz>DOOR&&Math.abs(nx)>GX&&p.z<=DOOR)nz=DOOR
 }
 const hit=(a,b)=>Math.abs(a)<1.72&&b<-2.72&&b>-4.55
 if(!hit(nx,p.z))p.x=nx
 if(!hit(p.x,nz))p.z=nz
 ctl.apply(camera,dt,Math.hypot(dx,dz))
}
// 밸브에서 빠져나오기: 들어가기 전 자리·시선으로 0.45초에 돌아간다
function backStep(dt){
 back.t=Math.min(1,back.t+dt/.45)
 const k=1-(1-back.t)**3
 camera.position.lerpVectors(back.p,back.to,k)
 backE.set(back.pitch,back.yaw,0,'YXZ');backQ.setFromEuler(backE)
 camera.quaternion.slerpQuaternions(back.q,backQ,k)
 if(back.t>=1){ctl.aim(back.yaw,back.pitch);ctl.stop();back=null}
}
function ui(){
 if(ch2()){ui2();return}
 $('chapter').textContent='마지막 씨앗';$('waterStat').hidden=true
 const [key,task]=goal(s,s.elapsed),[x,y,z,name]=target(),g=growth(s,s.elapsed)
 const grow=s.step===7&&g<1
 $('meter').style.width=((s.step+(grow?g:0))/11*100)+'%'
 $('progress').textContent=String(Math.min(11,s.step+1)).padStart(2,'0')+' / 11'
 marker(x,y,z,name)
 $('action').hidden=!near()
 const hold=grow?900:([1,2,3,4,8,9].includes(s.step)||s.step===7)?(s.step===4?1050:620):0
 const caption=grow?'곁에서 기다리기':task
 caption1(caption,hold)
 common(key)
 $('task').textContent=grow?['발아 준비','새싹','성장','개화','결실'][Math.floor(g*5)]+'　'+Math.floor(g*100)+'%':s.done?'온실 개방 완료':task
 $('oxygen').textContent=Math.round(64+g*7+(s.right?2:0))+'%'
 $('power').textContent=s.power?'85 W':'80 W'
}
function marker(x,y,z,name){
 const m=new T.Vector3(x,y,z).project(camera)
 const behind=m.z>1 || m.z< -1
 const pin=$('pin')
 pin.hidden=near()||auto||valveActive()||!!back||tl.active
 pin.style.left=T.MathUtils.clamp(behind?(m.x>0?10:90):50+50*m.x,12,88)+'%'
 pin.style.top=T.MathUtils.clamp(behind?52:50-50*m.y,28,66)+'%'
 pin.textContent='◇　'+name+'　'+distance().toFixed(1)+' m'
}
function caption1(caption,hold){
 if($('action').dataset.caption!==caption||$('action').dataset.hold!==String(hold||'')){
  $('action').dataset.caption=caption
  $('action').dataset.hold=hold||''
  $('action').innerHTML='<kbd>E</kbd> '+caption+(hold?' <em>길게</em>':'')
 }
}
function common(key){
 $('dot').classList.toggle('aim',ctl.locked&&aimed())
 const tip=looked&&looked.key!==key&&$('action').hidden&&!box.open&&!valveActive()?looked.name+'　·　E 살펴보기':''
 if(lookTip.textContent!==tip){lookTip.textContent=tip;lookTip.hidden=!tip}
 $('loot').hidden=clock>lootUntil
 refreshItems()
 $('dialog').hidden=clock>spoken
}
const STAGE2=['싹 틔우는 중','떡잎','본잎','꽃','꼬투리']
function ui2(){
 const c=s.c2,t=s.elapsed,[key,task,flag]=goal2(s,t),[x,y,z,name]=target(),g=beanGrowth(c,t)
 const watch=!flag&&!c.done
 $('chapter').textContent='작은 온실';$('waterStat').hidden=false
 $('meter').style.width=((c.step+(watch&&c.step===11?g:0))/14*100)+'%'
 $('progress').textContent=String(Math.min(14,c.step+1)).padStart(2,'0')+' / 14'
 marker(x,y,z,name)
 $('action').hidden=!near()
 const hold=watch?900:c.done?0:HOLD2[flag]||0
 caption1(watch?'곁에서 기다리기 · 콩 관찰':c.done?'신호 다시 듣기':task,hold)
 common(key)
 $('task').textContent=c.storm==='on'?task+'　남은 '+stormClock(c)
  :watch?(c.step===11?'풋콩 여무는 중':'작물 관찰 · '+STAGE2[Math.min(4,Math.floor(g*5))])+'　'+Math.floor(g*100)+'%'
  :c.done?'작은 온실 복구 완료':flag==='done'&&clock<tapeUntil?'녹음 테이프 재생 중…':task
 $('oxygen').textContent=o2(s,t)+'%'
 $('power').textContent='85 W'
 $('water').textContent=Math.floor(waterNow(c,t)+1e-9)+' L'
}
function frame(now){
 const dt=Math.min(.12,(now-last)/1000);last=now;clock+=dt
 // 총 플레이 시간: 플레이 중이면 문서·배합 창을 읽는 시간도 센다(일시정지 메뉴와 탭을 떠난 동안만 뺀다)
 if(playing&&!document.hidden&&!(box.open&&$('tag').textContent.startsWith('BUNKER')))s.playTime=(s.playTime||0)+dt
 if(!playing){
 camera.position.set(-1.65+.08*Math.sin(clock*.24),1.57,-.55)
 camera.lookAt(-1.44,1.35,-3.65)
 }else if(!box.open){
 const two=ch2()
 const prev=growth(s,s.elapsed)
 const t=tl.update(dt,clock,s)
 s.elapsed+=dt*t.timeScale
 setTimeOfDay(t)
 if(two)tick2frame(dt)
 else{
  const g=growth(s,s.elapsed)
  if(prev<.12&&g>=.12){sound('sprout');award('first_sprout');say('광합성 반응 확인. 이 신호를 마지막으로 기록한 건… 127년 전입니다.')}
  if(prev<1&&g===1)say('빨갛게 익었네요. 첫 열매를 수확해 주세요.')
 }
 if(clock>saveTime){saveTime=clock+2;save()}
 if(valveActive()){}
 else if(back)backStep(dt)
 else if(t.cameraPose){camera.position.copy(t.cameraPose.position);camera.quaternion.copy(t.cameraPose.quaternion)}
 else move(dt)
 valve.update(dt)
 }
 looked=focus.update(dt,{goalKey:goalKey(),filter:ch2()?null:it=>it.chapter!==2,enabled:playing&&!box.open&&$('boot').hidden&&!auto&&!tl.active&&!valveActive()&&!back})
 if(!playing||box.open)ctl.release()
 draw(s,clock,!playing,dt,holding)
 tl.afterRender(canvas)
 if(playing)ui()
 requestAnimationFrame(frame)
}
// 모바일(터치 전용·좁은 화면): 시작 버튼 대신 데스크톱 안내만
const mobile=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
if(mobile){$('title').classList.add('mobile');$('mobileNote').hidden=false}
// 타이틀 메뉴: 장 선택·설정·업적. 장 선택은 그 장 처음 상태로 저장을 바꾼다
gameMenu=createMenu({getMeta:()=>meta,setMeta,
 onContinue:()=>launch(),
 onChapter:n=>{const pt=s.playTime||0;c3?.stop();storm.stop();tl.stop(clock);s=startAt(n);s.playTime=pt;reset2();save();itemStamp=-1;$('title').hidden=true;gameMenu.titleCard(n,()=>launch())},
 onSettings:applySettings,
 canContinue:()=>!!s.step||ch2()||ch3(),
 continueLabel:()=>ch3()?'3장 · 첫 번째 나무':ch2()?'2장 · 작은 온실':'1장 · 마지막 씨앗'})
applySettings(meta.settings)
// 예전 저장으로 이미 끝낸 장은 열어 둔다
if(ch2()||ch3()||s.done)opened(2);if(ch3()||s.c2?.done)opened(3)
frame(last);label()
