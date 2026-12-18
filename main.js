// RE:EARTH S 데모 통합: 하루 순환. 규칙은 sim/(act·availableTasks·advance)이 정하고, 여기서는
// 조준 대상 → 행동 key로 바꿔 act()에 넘기고, 결과(글 id·보상·fx)를 화면·소리·3D에 그리기만 한다.
//
// 통합 약속(검토 묶음 10·12·15·16):
//  - scene.onBeforeRender / onAfterRender는 여기서 절대 직접 대입하지 않는다. chapter3-scene과 zone-kit이 이어 붙인 고리를 쓴다.
//  - 무너진 통로·정비고 창고(zone-kit 어둡게 하기)에 있을 때는 chapter3 쪽 inZone을 false로 넘겨 반구광이 두 번 줄지 않게 한다.
//  - 구역 모듈의 arrival {pos:Vector3,yaw}는 arrive()로 nav 모양 {x,z,yaw}로 바꿔 쓴다.
//  - nav는 상태(잔해·구역 열림·간이침대)가 바뀔 때만 다시 만든다(navSig).
//  - 소리 setter(환경음·듣는 사람)는 값이 바뀔 때만 부른다(모듈 안에서도 같은 값은 건너뛴다).
import * as T from 'three'
import {world,setBaseFov} from './world.js'
import {createFocus} from './focus.js'
import {controls,shake,punch,setLook,rig} from './controls.js'
import {targeting} from './targeting.js'
import {holdAction} from './interaction.js'
import {sound as sfx,mute as muteOld,hold as holdSnd,setVolume as volMain} from './audio.js'
import {setMuted as lampMute,setVolume as volLamp} from './lampaudio.js'
import * as c2a from './c2audio.js'
import {createValve,valveActive} from './valve.js'
import {nutrientBoard} from './nutrient.js'
import {createStorm} from './storm.js'
import {createPowerPanel,load as panelLoad} from './power.js'
import {createTerminal3} from './terminal3.js'
import {createHud} from './hud-s.js'
import {createNav,WORKROOM_ZONES} from './nav.js'
import {loadMeta,META_KEY,award as awardRule,collect,bump,ACHIEVEMENTS,RECORDS as META_RECORDS,plateName} from './meta.js'
import {createMenu,applySubtitle} from './menu.js'
import {valveTick as valveRule,valveStart,mix as mixRule,mixOk} from './game2.js'
import * as snd from './sound/index.js'
import {newGame,restore,serialize} from './sim/state.js'
import {act} from './sim/act.js'
import {availableTasks} from './sim/tasks.js'
import {advance,condRate} from './sim/clock.js'
import {HOOKS} from './sim/bot.js'
import {TUTORIAL,inTutorial,checkEvents,readRecord,RECORDS,stormLines} from './sim/story.js'
import {t} from './sim/text.js'
import {loadOf,budget} from './sim/power.js'
import {careable} from './sim/crops.js'
import {canUpgrade,PICKUPS} from './sim/base.js'
import {UPGRADES,SLOT_KIND,SUIT_ZONES} from './sim/constants.js'

const $=id=>document.getElementById(id)
function init(){
 try{return world()}catch(error){
  $('play').textContent='3D 연결 실패'
  document.querySelector('main p').textContent='3D 화면을 시작하지 못했습니다. Chrome에서 그래픽 가속을 확인해 주세요.'
  throw error
 }
}
const W=init()
const {camera,draw,effect,interactables,poke,setTimeOfDay,vm,fruitSpot,c2,sky,c3,col,sto,partM,equipment}=W
const focus=createFocus(camera,interactables)
const byKey=Object.fromEntries(interactables.map(it=>[it.key,it]))

// ───────────────────────── 저장 ─────────────────────────
const SAVE='re-earth.01' // 옛 장 저장(version 1~3)과 같은 자리: 읽으면 notice 'old'로 알린 뒤 새로 시작
let s=newGame(),notice='',hasSave=false,canSave=true
{
 let raw=null
 try{raw=localStorage.getItem(SAVE)}catch{canSave=false}
 if(raw){const r=restore(raw);s=r.state;notice=r.notice;hasSave=r.notice===''}
}
function save(){if(!canSave)return;try{localStorage.setItem(SAVE,serialize(s));hasSave=true}catch{canSave=false}}

// ───────────────────────── 메타(업적·기록·설정) ─────────────────────────
let meta=loadMeta((()=>{try{return localStorage.getItem(META_KEY)}catch{return null}})())
function setMeta(m){meta=m;try{localStorage.setItem(META_KEY,JSON.stringify(m))}catch{}}
function award(id){const r=awardRule(meta,id);if(r.isNew){setMeta(r.meta);gameMenu?.toast(id)}}
let muted=false
function setMute(v){muted=v;muteOld(v);lampMute(v);c2a.setMuted(v);snd.mute(v);try{localStorage.setItem('re-mute',v?'1':'0')}catch{}}
try{setMute(localStorage.getItem('re-mute')==='1')}catch{}
function applySettings(o){
 setLook(o);setBaseFov(o.fov);applySubtitle(o.subtitle);volMain(o.volume);volLamp(o.volume);c2a.setVolume?.(o.volume)
 snd.applyVolumes(o);if(hud)hud.markerMode=o.marker||'picked'
}

// ───────────────────────── 화면 조각 ─────────────────────────
let playing=false,clock=0,last=performance.now(),keys={}
const box=$('box')
$('closeBox').onclick=()=>box.close()
let menuAt=0
box.addEventListener('cancel',e=>{if(performance.now()-menuAt<300)e.preventDefault()})
box.addEventListener('close',()=>setTimeout(()=>{if(!box.open&&!overlayUp())ctl.resume()}))
function modal(tag,h,p,buttons){
 keys={};ctl.stop();ctl.release()
 $('tag').textContent=tag;$('heading').textContent=h;$('copy').textContent=p
 $('buttons').replaceChildren()
 for(const [i,[name,action]] of buttons.entries()){
  const b=document.createElement('button');b.textContent=name;if(i)b.className='ghost'
  b.onclick=()=>{box.close();action?.()};$('buttons').append(b)
 }
 if(!box.open)box.showModal()
}
// 옛 HUD 칸(장 진행 막대·키트)은 쓰지 않는다
$('items').hidden=true;$('loot').hidden=true

// EVO 대사: 줄을 차례로 띄운다. 말하는 동안 환경·음악을 낮춘다
const speech=[];let speakUntil=0,speaking=false
function say(text,sec){if(text)speech.push({text,sec})}
function sayIds(ids,vars={}){for(const id of ids||[])say(t(id,vars))}
function speechTick(){
 if(clock>=speakUntil&&speech.length){
  const {text,sec}=speech.shift()
  $('words').textContent=text
  speakUntil=clock+(sec||Math.min(9,Math.max(3.2,text.length*.075)))
 }
 const on=clock<speakUntil
 $('dialog').hidden=!on
 if(on!==speaking){speaking=on;snd.duck(on)}
}
const fade=document.createElement('div')
fade.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .28s;z-index:40'
document.body.append(fade)
const blink=(fn)=>{fade.style.opacity='1';setTimeout(()=>{fn();fade.style.opacity='0'},300)}

// ───────────────────────── HUD ─────────────────────────
let picked=null // 고른 일 {id,target,text}
const hud=createHud({
 getTasks:()=>{
  // 안내 마지막 단계(「할 수 있는 일」 처음 열기)는 Tab을 여는 것 자체가 행동이다
  if(inTutorial(s)&&TUTORIAL[s.tut][0]==='terminal')doAct('terminal')
  return availableTasks(s)
 },
 onPick:task=>pickTask(task),
 canOpen:()=>playing&&!box.open&&!skip.on&&!valveActive()&&!panel.isOpen()&&!term.isOpen(),
 onToggle:on=>{if(on){keys={};ctl.stop();ctl.release()}else setTimeout(()=>{if(!overlayUp())ctl.resume()})},
 sound:n=>sfx(n==='type'?'poke':'click')
})
hud.setActive(false)
const panel=createPowerPanel({onApply:c=>panelApply?.(c),onClose:()=>{snd.muffle(false);setTimeout(()=>ctl.resume())},muted:()=>muted})
let panelApply=null
const term=createTerminal3()
const overlayUp=()=>box.open||hud.isOpen()||panel.isOpen()||term.isOpen()||valveActive()||!!gameMenu?.open
function pickTask(task){
 if(task.target==='journal'){journal();return}
 picked=task
 if(task.id==='sleep'||task.id==='empty')picked={...task,target:s.bed}
}

// ───────────────────────── 구역·이동(nav) ─────────────────────────
const arrive=a=>({x:a.pos.x,z:a.pos.z,yaw:a.yaw}) // 구역 모듈 {pos,yaw} → nav {x,z,yaw}
const open=z=>s=>s.zones[z]==='open'
// 문(순간 이동). at = 이쪽 구역에서 문 앞에 서는 자리, to·arrival = 건너편
const DOORS={
 hatch:{from:'workroom',to:'collapsed',at:arrive(c3.arrival.workroom),arrival:arrive(col.arrival.workroom),open:open('collapsed'),snd:'hatch',why:'base.why.collapsed'},
 colToWork:{from:'collapsed',to:'workroom',at:arrive(col.arrival.workroom),arrival:arrive(c3.arrival.workroom),snd:'hatch'},
 colToHall:{from:'collapsed',to:'corridor',at:arrive(col.arrival.corridor),arrival:arrive(c3.arrival.corridor),open:open('corridor'),snd:'hatch',why:'base.why.debris'},
 hatchB:{from:'corridor',to:'collapsed',at:arrive(c3.arrival.corridor),arrival:arrive(col.arrival.corridor),snd:'hatch'},
 storageDoor:{from:'corridor',to:'storage',at:arrive(c3.arrival.storage),arrival:arrive(sto.arrival.corridor),open:open('storage'),snd:'door.open'},
 storageExit:{from:'storage',to:'corridor',at:arrive(sto.arrival.corridor),arrival:arrive(c3.arrival.storage),snd:'door.close'},
}
// 3D 문 자리는 nav 문으로도 쓴다(자동 걷기 경로)
const navDoors=z=>Object.entries(DOORS).filter(([,d])=>d.from===z).map(([id,d])=>({id,to:d.to,at:d.at,arrival:d.arrival,open:d.open}))
const c3v={c3:{}} // chapter3-scene이 읽는 모양
function c3State(){
 const f=s.flags,c=c3v.c3
 c.hatch=s.zones.collapsed==='open';c.lights=!!s.circ.hall;c.caplog=Object.hasOwn(s.records,'caplog');c.tried=!!f.lifeTried
 c.evo=!!f.evoSeen;c.power=c.lifeopen=s.zones.life==='open';c.filter=!!f.filter;c.gen=!!f.gen
 c.plant3=!!s.slots.nursery0;c.order=Object.hasOwn(s.records,'order');c.sprout=!!f.sprout;c.done=!!f.end;c.circuits=s.circ
 return c3v
}
let nav=null,navSig=''
function navZones(){
 const wr=WORKROOM_ZONES.workroom,cot=s.bed==='cot'
 const z={
  workroom:{walkable:wr.walkable,blockers:[...wr.blockers,...(cot?[equipment.cotRect]:[])],doors:[...(s.zones.greenhouse==='open'?wr.doors:[]),...navDoors('workroom')]},
  collapsed:{walkable:col.walkable(s),blockers:col.blockers,doors:navDoors('collapsed')},
  corridor:{walkable:c3.walkable(c3State()),blockers:c3.blockers,doors:navDoors('corridor')},
  storage:{walkable:sto.walkable(s),blockers:sto.blockers,doors:navDoors('storage')},
 }
 if(s.zones.greenhouse==='open')z.greenhouse=WORKROOM_ZONES.greenhouse
 return z
}
function navUpdate(){
 const sig=[s.zones.greenhouse,s.zones.collapsed,s.zones.corridor,s.zones.life,s.zones.storage,!!s.flags.debris1,s.bed].join()
 if(sig!==navSig){navSig=sig;nav=createNav(navZones())}
}
let here='workroom'
// 소리·sim 쪽 구역 이름: 통로 안은 동면실·생명 유지실로 나눈다
const subZone=()=>here==='corridor'?snd.corridorSubZone({x:camera.position.x+40,z:camera.position.z}):here
const simZone=()=>{const z=subZone();return z==='cryo'?'corridor':z}
const STEP_MAT={workroom:'concrete',greenhouse:'grate',collapsed:'wet',corridor:'grate',cryo:'concrete',life:'concrete',storage:'concrete',airlock:'grate'}

function place(x,z,yaw,pitch=-.05){camera.position.set(x,1.6,z);ctl.aim(yaw,pitch);ctl.stop();keys={}}
// 문 건너기. 방호복 구역(무너진 통로·창고)은 바깥에서 들어갈 때만 하루 한 번(sim이 판단)
function crossDoor(id){
 const d=DOORS[id]
 if(d.open&&!d.open(s)){say(t(d.why||'act.why.far'));sfx('click');return false}
 const deep=d.from==='corridor'&&d.to==='collapsed'
 if(SUIT_ZONES.includes(d.to)&&!deep){
  const r=act(s,'enter:'+d.to)
  if(!handle(r,'enter:'+d.to))return false
 }else if(!s.flags['visit_'+d.to]){handle(act(s,'enter:'+d.to),'enter:'+d.to)}
 snd.playSample(d.snd)
 auto=null
 blink(()=>{here=d.to;place(d.arrival.x,d.arrival.z,d.arrival.yaw);zoneChanged()})
 save()
 return true
}
let lastSoundZone=''
function zoneChanged(){
 const z=simZone()
 if(z==='life'&&!s.flags.visit_life)handle(act(s,'enter:life'),'enter:life')
 if(z==='greenhouse'&&!s.flags.visit_greenhouse)handle(act(s,'enter:greenhouse'),'enter:greenhouse')
 const sz=subZone()
 if(sz!==lastSoundZone){lastSoundZone=sz;snd.setZone(sz)}
}

// ───────────────────────── 조준 → 행동 key ─────────────────────────
// 새 act key는 여기 한 줄이면 된다. 값: act key 문자열 | (s)=>key | {door:id}
const slotOf=k=>s=>k // 자리 하나짜리
const group=prefix=>s=>{
 // 같은 묶음(수경 4·해바라기 2) 중: 고른 일이 가리키는 자리 → 할 일이 있는 자리 → 빈 자리
 const ids=Object.keys(s.slots).filter(k=>k.startsWith(prefix))
 if(picked&&ids.includes(picked.target))return picked.target
 const rank=k=>{const p=slotPlan(k);return p.skip?3:p.kind==='plant'?(s.seed[SLOT_KIND[prefix]]>0?2:4):p.kind==='care'?1:0}
 return ids.reduce((a,b)=>rank(b)<rank(a)?b:a)
}
const door=id=>()=>({door:id})
const AIM={
 pod:s=>inTutorial(s)?'pod':s.bed==='capsule'?'capsule':'pod',
 cot:'cot',
 pot:slotOf('pot1'),left:slotOf('pot0'),right:slotOf('pot2'),nursery:slotOf('nursery0'),
 hydro:group('hydro'),sunbed:group('sun'),
 tap:'tap',desk:'desk',panel:'panel','c3.panel':'panel',breaker:'panel',
 // 빈 화분은 식물 메시가 없어 재배대(bench)에 맞는다: 시선이 재배대 앞면(z=-3.65)에 닿는 x로 세 자리 중 하나를 고른다
 bench:()=>{camera.getWorldDirection(fwdV);const t=(-3.65-camera.position.z)/(fwdV.z||-1e-6),x=camera.position.x+fwdV.x*Math.max(0,t);return x<-.43?'pot0':x>.43?'pot2':'pot1'},
 hatch:s=>s.zones.collapsed==='open'?{door:'hatch'}:'hatch',
 colToWork:door('colToWork'),colToHall:door('colToHall'),hatchB:door('hatchB'),storageExit:door('storageExit'),
 storageDoor:s=>s.zones.storage==='open'?{door:'storageDoor'}:'storageDoor',
 lifedoor:'lifeDoor',locker:'filter',generator:'gen','c3.desk':'order',suits:'airlock',
 tank:'valve',lamp2:'care:lamp',
}
// 살펴보기만 하는 것(행동 없음)
const LOOK_ONLY=new Set(['window','plate','lamp','door'])
function aimKey(it){
 if(!it||LOOK_ONLY.has(it.key))return null
 const v=Object.hasOwn(AIM,it.key)?AIM[it.key]:it.key
 return typeof v==='function'?v(s):v
}
// 자리(화분·수경·육묘)에서 지금 할 일. 순수하게 상태만 본다
const HOLD={plant:620,water:620,wash:620,harvest:620,care:900,skip:900,soil:620,hatch:1400,debris1:1400,pick:450}
function slotPlan(slot){
 const id=s.slots[slot],c=id&&s.crops.find(x=>x.id===id),kind=SLOT_KIND[slot.replace(/\d+$/,'')]
 if(!c||c.wilted)return {key:slot,kind:'plant',cap:c?'다시 심기':'씨앗 심기',hand:'seed'}
 if(c.dusty&&s.storm.state!=='active')return {key:slot,kind:'wash',cap:'잎 씻기',hand:'water'}
 if(c.growth>=1)return {key:slot,kind:'harvest',cap:kind==='sunflower'?'살펴보기':'수확하기',hand:'harvest'}
 if(c.wateredDay!==s.day)return {key:slot,kind:'water',cap:'물 주기',hand:'water'}
 if(careable(s,c))return {key:'care:'+slot,kind:'care',cap:'돌보기'}
 return {key:slot,kind:'skip',skip:true,cap:'곁에서 몇 시간 보내기'}
}
const POT_SPOT={pot0:'left',pot1:'pot',pot2:'right'}
const TUT_CAP={tutSoil:['흙 채우기','soil','soil'],tutPlant:['씨앗 심기','seed','plant'],tutCan:['물 받기','can','water'],tutWater:['물 주기','water','water']}
// 조준한 것 → {key, cap, hold, hand?, door?, skip?}
function planOf(it){
 const k=aimKey(it)
 if(k==null)return null
 if(typeof k==='object')return {door:k.door,cap:it.name+'　·　지나가기',hold:0}
 if(inTutorial(s)){
  const [goal,textId,flag]=TUTORIAL[s.tut]
  if(k!==goal)return {key:k,cap:it.name,hold:0}
  const tc=TUT_CAP[flag]
  return {key:k,cap:tc?tc[0]:t(textId),hold:tc?HOLD[tc[2]]:0,hand:tc?[tc[1],k==='tap'?'tap':'pot']:null}
 }
 if(Object.hasOwn(s.slots,k)){
  const p=slotPlan(k)
  const spot=POT_SPOT[k]
  return {...p,hold:HOLD[p.kind],hand:spot&&p.hand?[p.hand,p.hand==='harvest'?fruitSpot()||'fruit':spot]:null}
 }
 if(k==='capsule'||k==='cot')return {key:k,cap:'잠들기',hold:900}
 if(k.startsWith('care:'))return {key:k,cap:'재배등 높이 맞추기',hold:900}
 const isPick=PICKUPS.some(p=>p.id===k)
 const cap=isPick?'줍기':k==='hatch'?'해치 열기':k==='debris1'?'잔해 치우기':k==='storageDoor'?'문 열기':it.name
 return {key:k,cap,hold:HOLD[k]??(isPick?HOLD.pick:0),hand:k==='tap'?['can','tap']:null}
}

// 대상 key → 화면 위 점·구역 (위치 표시·자동 걷기·디버그 이동)
const REV={pot0:'left',pot1:'pot',pot2:'right',nursery0:'nursery',lifeDoor:'lifedoor',filter:'locker',gen:'generator',order:'c3.desk',
 capsule:'pod',battery:'generator',terminal:'panel','zone:greenhouse':'log'}
function targetItem(key){
 if(!key)return null
 if(key.startsWith('care:'))key=key.slice(5)==='lamp'?'lamp2':key.slice(5)
 if(key.startsWith('upgrade:'))key='desk'
 if(/^hydro\d/.test(key))key='hydro'
 if(/^sun\d/.test(key))key='sunbed'
 return byKey[REV[key]||key]||null
}
const zoneOfItem=it=>it.zone||(it.chapter===2?'greenhouse':'workroom')
// 조준 대상: 지금 구역 것만, 온실 것은 온실이 열린 뒤
const aimFilter=it=>{const z=zoneOfItem(it);return (z===here||here==='greenhouse'&&z==='workroom'||here==='workroom'&&z==='greenhouse')&&(it.chapter!==2||s.zones.greenhouse==='open')}

// ───────────────────────── 행동 ─────────────────────────
let progressAt=0,idle=0,lastHint=''
function doAct(key,extra){return handle(act(s,key,undefined,extra),key)}
// act 결과 처리. 성공이면 true
function handle(r,key){
 for(const e of r.events||[]){sayIds(e.lines);if(e.reward?.achievement)award(e.reward.achievement)}
 if(!r.ok){
  if(!String(key).startsWith('enter:')||r.why!=='act.why.far')say(t(r.why,r.vars),5)
  sfx('click');return false
 }
 idle=0
 const rw=r.reward||{}
 if(rw.achievement)award(rw.achievement)
 if(r.fx==='sleep'){sleepFlow(r);return true}
 sayIds(r.lines,r.vars)
 if(rw.sys)say(t(rw.sys))
 if(rw.parts){sfx('click');snd.playSample('glove')}
 if(rw.upgrade){sfx('power');shake(.2)}
 if(key==='hatch'){snd.playSample('hatch');shake(.3)}
 if(key==='debris1'){snd.playSample('debris');shake(.5);punch(3)}
 if(key==='storageDoor')snd.playSample('door.open')
 if(/^vent\d/.test(key)){snd.playSample('lever');storm.close(key)}
 if(r.lines?.includes('storm.wash'))storm.wash()
 if(key==='panel'&&r.lines?.length&&!inTutorial(s))snd.playSample('breaker')
 if(Array.isArray(s.flags.lost)&&s.flags.lost.length)award('forgot')
 switch(r.fx){
  case 'panel':openPanel();break
  case 'lifePanel':openLifePanel();break
  case 'surge':openSurge();break
  case 'valve':enterValve();break
  case 'mixer':mixBoard();break
  case 'upgrade':upgradeBoard();break
  case 'tasks':if(!hud.isOpen())setTimeout(()=>hud.tasks.open(availableTasks(s),pickTask),400);break
  case 'record':if(rw.record)setTimeout(()=>showRecord(rw.record),500);break
  case 'signal':signalView(r);break
  case 'end':setTimeout(demoEnd,2500);break
 }
 checkMeta()
 save();gameMenu?.saving()
 return true
}
// 조준한 대상에 대해 행동(길게 누르기가 끝났을 때)
function perform(plan){
 if(!plan||skip.on)return false
 if(plan.door)return crossDoor(plan.door)
 if(plan.skip){startSkip();return true}
 const before=JSON.stringify(s.res)
 const ok=doAct(plan.key)
 if(ok){
  if(looked)focus.poke(looked.key)
  const pi={pot1:0,pot0:1,pot2:2}[plan.key]
  if(pi!=null)poke(pi,clock,.8)
  if(plan.kind==='water'||plan.kind==='wash'){snd.playSample('pour');sfx('water')}
  if(plan.kind==='plant'){snd.playSample('soil');sfx('seed')}
  if(plan.kind==='harvest')sfx('harvest')
  if(plan.kind==='care')snd.playSample('glove')
  if(plan.hand&&plan.hand[0]==='soil')snd.playSample('dig')
  if(before!==JSON.stringify(s.res))effect(plan.kind||'',clock)
 }
 return ok
}
// 업적 중 상태를 보고 정하는 것
function checkMeta(){
 const all=PICKUPS.filter(p=>p.parts&&p.zone!=='corridor')
 if(all.every(p=>s.flags[p.id]))award('deep')
 const ids=META_RECORDS.s.map(r=>r.id)
 if(ids.every(id=>s.records[id]==='read'))award('all_records')
}

// ───────────────────────── 기록 ─────────────────────────
const J={
 j01:'2187.03.05　식물학자 한이솔\n\n“오늘 마지막 토마토를 아이들과 나눠 먹었다. 유나는 씨앗을 삼키면 배 속에 숲이 생기냐고 물었다. 세 알은 말려서 7번 캡슐에 넣어 두었다. 누군가 이걸 발견한다면 첫 열매는 꼭 당신이 먹었으면 좋겠다.”',
 j02:'2196.11.30　정비 책임자 도강현\n\n급수 펌프 2번 교체. 예비품은 이걸로 끝.\n유나가 오늘 처음 혼자 퓨즈를 갈았다. 열다섯 살 손이 나보다 빠르다. 저녁엔 모스 부호를 가르쳐 줬는데 자기 성 첫 글자 H부터 외웠다. 점 넷. 하루 종일 탁자를 톡톡톡톡 두드리고 다닌다.\nEVO가 4번 캡슐 냉각이 불안하다고 보고했다. 전력 배분을 다시 짜자고 한다. 누구를 먼저 지킬지 순서를 정하자는 말을 저 기계는 참 공손하게도 한다. 대답은 내일 하기로 했다.\n이솔 씨, 해바라기는 올해도 폈어요.',
 j03:'2187.02.27　식물학자 한이솔\n\n콩 여섯, 해바라기 넷. B-2 칸.\n콩은 흙을 먹여 살리고 해바라기는 흙을 씻는다. 둘 다 바깥 흙 때문에 남긴다. 바깥 흙엔 카드뮴이랑 납이 너무 많다. 해바라기는 그걸 빨아올린다. 그렇게 자란 해바라기는 먹으면 안 된다는 것만 잊지 말 것.\n양액은 EC 1.4, pH 6.0 언저리. 진하게 주지 말 것. 어린 뿌리는 배가 부르면 게을러진다.\n유나가 해바라기 씨를 까먹다 걸렸다. 두 알. 넷 남았다.',
 j04:'2187.03.06　한이솔\n\n근무는 어제 끝났는데 또 왔다.\n유나는 캡슐에 못 들어간다. 여덟 살 아래는 다시 깨어나지 못할 확률이 너무 높다고 한다. 그래서 우리 둘은 깨어 있기로 했다.\n이 칸에 느티나무 씨앗 스무 알을 넣는다. 우리 동네 어귀에 있던 나무다. 여름이면 그 그늘 평상에서 할머니들이 마늘을 깠다. 토마토는 먹으라고 남겼고, 이건 앉으라고 남긴다.\n7번 캡슐에 있는 당신. 제일 무거운 걸 맡겨서 미안해요. 그래도 당신이라서 맡길 수 있었어요.'
}
function recordTitle(id){
 const def=RECORDS.find(r=>r.id===id)
 if(!def)return id
 const vars={...(def.vars||{})}
 if(vars.nn)vars.name=plateName(vars.nn) // 이름판 제목의 {name}
 return t(def.title,vars)
}
function showRecord(id,onDone){
 const finish=()=>{
  snd.muffle(false)
  const r=readRecord(s,id)
  if(r.ok){sayIds(r.lines,r.vars);const c=collect(meta,id);if(c.isNew)setMeta(c.meta)}
  checkMeta();save();onDone?.()
  setTimeout(()=>{if(!overlayUp())ctl.resume()})
 }
 keys={};ctl.stop();ctl.release();snd.playSample('page')
 const plate=id.match(/^plate(\d\d)$/)
 if(id==='caplog'||plate||id==='order'||id==='airlock'){
  snd.muffle(true)
  if(id==='caplog')term.capLog(finish)
  else if(plate)term.plate(plate[1],finish)
  else if(id==='order')term.order(s.circ.memB===false,finish)
  else term.airlock(finish)
  return
 }
 const body=J[id]||t(id)
 modal('ARCHIVE　/　07',recordTitle(id),body,[['닫기']])
 box.addEventListener('close',finish,{once:true})
}
function journal(){
 const got=META_RECORDS.s.filter(r=>Object.hasOwn(s.records,r.id))
 modal('ARCHIVE　/　07','기록 보관함',got.length?'읽고 싶은 기록을 고르세요. 기록 '+got.length+' / 23':'아직 모은 기록이 없습니다.',[['닫기']])
 const list=document.createElement('div');list.className='s-journal';list.style.cssText='display:grid;gap:4px;margin-top:10px;max-height:46vh;overflow:auto'
 for(const r of got){
  const b=document.createElement('button');b.className='ghost';b.style.textAlign='left'
  b.textContent=(s.records[r.id]===true?'●　':'　　')+recordTitle(r.id)
  b.onclick=()=>{box.close();setTimeout(()=>showRecord(r.id),50)}
  list.append(b)
 }
 const sig=s.flags.signals||[]
 for(const id of sig){
  const b=document.createElement('button');b.className='ghost';b.style.textAlign='left'
  b.textContent='　　SIGNAL · '+id.split('.').pop().padStart(2,'0')
  b.onclick=()=>{box.close();setTimeout(()=>signalText(id),50)}
  list.append(b)
 }
 $('copy').append(list)
}
// 통신 콘솔: 첫 신호, 그 뒤 하루 하나 신호 조각(기록 팝업처럼)
function signalText(id){
 modal('SIGNAL　/　07','미확인 신호 · 조각 '+id.split('.').pop().padStart(2,'0'),t(id).split(' / ').join('\n'),[['닫기']])
}
function signalView(r){
 c2a.morse(2)
 const frag=(r.lines||[]).find(x=>x.startsWith('story.signal.'))
 if(frag){speech.length=0;setTimeout(()=>signalText(frag),300);return}
 setTimeout(()=>modal('SIGNAL　/　07','미확인 신호','주파수　3.712 MHz\n방위　212°　·　거리 약 38 km\n발신 고도　지표면\n벙커 목록 대조　일치 없음',[['닫기']]),300)
}

// ───────────────────────── 미니게임 ─────────────────────────
// 배전반: power.js 화면은 예산 100 W 기준이라, sim 예산·생명 유지실 몫·재배등 개조 W 차이를 reserved로 넘긴다
const reservedFor=()=>loadOf(s)-panelLoad(s.circ)+(100-budget(s))
function openPanel(){
 snd.muffle(true);ctl.release()
 panelApply=c=>{handle(act(s,'panel',undefined,{proof:c}),'panel')}
 panel.open(s.circ,{need:0,reserved:reservedFor()})
}
function openLifePanel(){
 snd.muffle(true);ctl.release()
 panelApply=c=>{if(handle(act(s,'lifeDoor',undefined,{proof:c}),'lifeDoor'))snd.playSample('door.open')}
 panel.open(s.circ,{need:28,reserved:reservedFor()})
}
function openSurge(){
 snd.muffle(true);ctl.release()
 panelApply=c=>{const ok=handle(act(s,'panel',undefined,{proof:c}),'panel');handle(act(s,'gen',undefined,{proof:ok}),'gen')}
 panel.open(s.circ,{mode:'surge',reserved:reservedFor(),secondsLeft:20})
}
// 급수 밸브: game2 규칙(급하게 돌리면 물망치)
const vstate=valveStart()
let valveBursts=0,valveBack=null
const valve=createValve({camera,object3D:c2.valve.handle,setOpen:v=>c2.valve.setOpen(v),state:vstate,muted:()=>muted,
 tick:(v,{turn},dt)=>{const n=valveRule(v,turn,dt);Object.assign(v,n);if(n.burst)valveBursts++;return n.burst?'burst':n.ok?'done':undefined},
 release:()=>ctl.release(),say:(tx,sec)=>say(tx,sec),
 onDone:()=>{handle(act(s,'valve',undefined,{proof:{ok:true,bursts:valveBursts}}),'valve')},
 onExit:()=>{keys={};valveBack={yaw:ctl.view.yaw,pitch:ctl.view.pitch};if(s.flags.valve)c2.valve.setOpen(null)}
})
const restPos=new T.Vector3()
function enterValve(){
 Object.assign(vstate,valveStart());valveBursts=0
 restPos.copy(camera.position);keys={};ctl.stop();valve.enter()
}
// 양액: 물 4 L로 배합. 두 계기가 초록 칸이면 [배합 완료]
function mixBoard(){
 let m={ec:20,ph:720,doses:{a:6,b:6,acid:8},water:2}
 modal('NUTRIENT　/　07','양액 배합','탱크 물 4 L를 받아 섞습니다. 두 계기 바늘을 초록 칸에 넣어 주세요.',[['배합 완료',()=>handle(act(s,'mixer',undefined,{proof:{ok:mixOk(m)}}),'mixer')],['나중에']])
 nutrientBoard($('copy'),{state:()=>m,add:k=>{m=mixRule(m,k)},dilute:()=>{m=mixRule(m,'water')},confirm:$('buttons').firstChild})
}
// 개조: 작업대·축전지 뱅크
const UP_NAME={lamp:'재배등',cond:'응축수 장치',battery:'축전지',torch:'손전등'}
function upgradeBoard(){
 modal('UPGRADE　/　07','장비 개조','부품 '+s.res.parts+'개 · 전력 '+loadOf(s)+' / '+budget(s)+' W',[['닫기']])
 const list=document.createElement('div');list.style.cssText='display:grid;gap:6px;margin-top:10px'
 for(const kind of Object.keys(UPGRADES)){
  const to=s.up[kind]+1,def=UPGRADES[kind][to]
  const b=document.createElement('button');b.className='ghost';b.style.textAlign='left'
  if(!def){b.textContent=UP_NAME[kind]+' '+s.up[kind]+'단계 · 끝 단계';b.disabled=true;list.append(b);continue}
  const c=canUpgrade(s,kind)
  b.textContent=UP_NAME[kind]+' '+to+'단계 · 부품 '+def.parts+(c.ok?'':'　─　'+t(c.why,{have:s.res.parts,need:def.parts,lack:Math.max(0,def.parts-s.res.parts)}))
  b.disabled=!c.ok
  b.onclick=()=>{box.close();doAct('upgrade:'+kind)}
  list.append(b)
 }
 $('copy').append(list)
}
// 먼지 폭풍 화면(경보판·먼지): 규칙(남은 시간)은 sim이
const ventInfo=['vent1','vent2','vent3'].map(key=>({key,name:c2.points[key][3],pos:c2.points[key].slice(0,3)}))
const storm=createStorm({camera,vents:ventInfo,leaves:[[-1.65,1.45,8.3],[-1.65,1.45,9.7]],hooks:{sky:k=>sky.setStorm?.(k)},say:()=>{}})
function stormSync(){
 if(s.storm.state==='active'&&storm.state.phase!=='on')storm.start(s.storm.left,(s.flags.stormVents||[]).map((v,i)=>v&&'vent'+(i+1)).filter(Boolean))
 if(s.storm.state!=='active'&&storm.state.phase==='on')storm.stop()
}

// ───────────────────────── 몇 시간 보내기 ─────────────────────────
const SKIP_SCALE=60
const skip={on:false,started:0}
function startSkip(){
 if(s.minute>=1260){say(t('skip.stop.night'));return}
 skip.on=true;keys={};ctl.stop();ctl.release()
 say(t('skip.start'),3)
 if(!s.flags.skipped){s.flags.skipped=true;say(t('skip.first'))}
 const r=bump(meta,'wait');setMeta(r.meta);if(r.count>=3)award('patient')
 document.body.classList.add('s-skip')
}
function stopSkip(why){
 if(!skip.on)return
 skip.on=false;document.body.classList.remove('s-skip')
 if(why)say(t(why))
}
addEventListener('keydown',e=>{if(skip.on&&!e.repeat){stopSkip();e.preventDefault();e.stopImmediatePropagation()}},true)
addEventListener('pointerdown',()=>{if(skip.on)stopSkip()},true)

// ───────────────────────── 잠·정산 ─────────────────────────
let sleeping=false
function sleepFlow(r){
 sleeping=true;stopSkip();storm.stop()
 const rw=r.reward||{},rep=rw.report||{}
 const wilted=s.crops.filter(c=>c.wilted&&!wiltSeen.has(c.id)).map(c=>c.kind)
 const report={...rep,tank:s.tank,cond:condRate(s),o2delta:s.o2-o2Before,wilted}
 if(s.hunger)s.flags.everHungry=true
 sayIds(r.lines,r.vars)
 save()
 setTimeout(()=>{
  hud.settlement(report,()=>{
   here='workroom';const bed=s.bed==='cot'?[3.55,-3.7,Math.PI]:[-3.3,2,-Math.PI/2]
   place(bed[0],bed[1],bed[2]);zoneChanged()
   hud.dayCard(s.day,null,()=>{
    sleeping=false;o2Before=s.o2;wiltSeen=new Set(s.crops.filter(c=>c.wilted).map(c=>c.id))
    if(r.morning)sayIds([r.morning.id,...(r.morning.extra||[])],r.morning.vars)
    save()
   },{o2:s.o2,water:s.res.water})
  })
 },1400)
}
let o2Before=s.o2,wiltSeen=new Set(s.crops.filter(c=>c.wilted).map(c=>c.id))

// ───────────────────────── 시간 ─────────────────────────
let evTimer=0
function tickTime(dt){
 const ev=advance(s,dt,{scale:skip.on?SKIP_SCALE:1,hooks:HOOKS})
 for(const e of ev){
  if(e.type==='forceSleep'){stopSkip();handle(act(s,s.bed,undefined,{forced:e.why}),s.bed);return}
  if(e.type==='o2low')say(t('warn.o2.70',{o2:s.o2}))
  if(e.type==='nudge')say(t('hint.sleep',{time:'22:00'}))
  if(e.id){ // 폭풍 사건
   stopSkip(e.id==='storm_start'?'skip.stop.storm':null)
   sayIds(stormLines(s,e))
   if(e.id==='storm_start'){storm.start(s.storm.left);snd.playSample('glass')}
   if(e.id==='storm_fail')storm.update(0,0)
   save()
  }
 }
 if(skip.on&&s.minute>=1260)stopSkip('skip.stop.night')
 // 시간이 흘러 생기는 사건(싹·본잎): 0.5초마다 확인
 if((evTimer-=dt)<=0){
  evTimer=.5
  const evs=checkEvents(s)
  if(evs.length){stopSkip('skip.stop.event');for(const e of evs){sayIds(e.lines);if(e.reward?.achievement)award(e.reward.achievement)};save()}
 }
 if(s.storm.state==='active'){storm.update(dt,s.storm.left);save()} // 새로고침으로 타이머를 피하지 못하게
}
// 귀띔: 진척(행동 성공) 없이 실제 60초면 맨 위 할 일을 한 줄로
function nudge(dt){
 idle+=dt
 if(idle<60)return
 idle=0
 const top=availableTasks(s)[0]
 if(!top)return
 const line=inTutorial(s)?'목표　'+top.text:top.hint
 if(line===lastHint)return
 lastHint=line;say(line)
}

// ───────────────────────── 입력 ─────────────────────────
let looked=null,plan=null,holding=0,handOn=false,auto=null
const canvas=document.querySelector('canvas')
const ctl=controls(canvas,{
 ready:()=>playing&&!overlayUp()&&!skip.on&&!sleeping,grab:()=>{auto=null},select:()=>{if(plan&&!$('action').dataset.hold)perform(plan)},aimed:()=>!!plan,
 step:()=>{if(!snd.isUnlocked())return sfx('step');snd.footsteps.step({material:STEP_MAT[subZone()]||'concrete',run:rig.running,hungry:s.hunger})},
 escape:()=>{if(playing&&!overlayUp()){menuAt=performance.now();menu()}}
})
targeting(canvas,camera,()=>pinPoint,()=>{auto=pinItem?{item:pinItem}:null},()=>playing&&!overlayUp()&&!ctl.locked&&!!pinPoint)
function handStart(){
 if(!plan?.hand||here!=='workroom')return false
 vm.play(plan.hand[0],plan.hand[1]);return true
}
holdAction($('action'),()=>{
 holding=0
 if(!handOn&&plan?.hand)handOn=handStart()
 const p=plan,ok=perform(p)
 if(handOn){ok&&!p?.door&&!p?.skip?vm.complete():vm.cancel()}
 handOn=false
},f=>{
 holdSnd(f)
 if(f>0){if(!handOn)handOn=handStart();if(handOn)vm.progress(f)}
 else if(handOn){vm.cancel();handOn=false}
 holding=f;$('action').style.setProperty('--fill',f===1?'0%':100*f+'%')
})
addEventListener('keydown',e=>{
 if(!playing||overlayUp()||e.repeat||sleeping)return
 if(!$('boot').hidden){$('boot').hidden=true;return}
 keys[e.code]=true
 if(e.code==='KeyE'&&!e.defaultPrevented&&$('action').hidden&&looked){focus.poke(looked.key);say(focus.examine(looked.key,{}),4);sfx('click')}
 if(e.code==='Escape'){e.preventDefault();menuAt=performance.now();menu()}
 if(e.code==='KeyJ')journal()
 if(e.code==='KeyH')$('hud').classList.toggle('clean')
 if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code))auto=null
})
addEventListener('keyup',e=>keys[e.code]=false)
addEventListener('blur',()=>{keys={};ctl.stop();if(playing)save()})
addEventListener('pagehide',()=>{if(playing)save()})

// 이동: nav(구역 기준), 산소 70 미만이면 달리기 막기, 허기면 ×0.75
const walkKeys={}
function move(dt){
 const p=camera.position
 let dx=0,dz=0
 if(auto){
  const goal=autoStep(dt)
  if(goal){dx=goal[0];dz=goal[1]}
 }else{
  let k=keys
  if(s.o2<70){for(const c of ['KeyW','KeyA','KeyS','KeyD'])walkKeys[c]=keys[c];k=walkKeys}
  ;[dx,dz]=ctl.walk(dt,k)
 }
 if(s.hunger){dx*=.75;dz*=.75}
 const n=nav.move({x:p.x,z:p.z},dx,dz)
 p.x=n.x;p.z=n.z
 const z=nav.zoneAt(p.x,p.z)
 if(z&&z!==here){here=z}
 ctl.apply(camera,dt,Math.hypot(dx,dz))
}
// 자동 걷기(위치 표시를 누르면): nav 경로, 문은 건너뛴다
function autoStep(dt){
 const it=auto.item,goalZone=zoneOfItem(it)
 if(!auto.wp){
  const spot=standSpot(it)
  auto.wp=nav.path({x:camera.position.x,z:camera.position.z},spot,s)
  if(!auto.wp){auto=null;return null}
 }
 const p=camera.position,w=auto.wp[0]
 const dx=w.x-p.x,dz=w.z-p.z,d=Math.hypot(dx,dz)
 const yaw=Math.atan2(-dx,-dz)
 if(d<.12){
  auto.wp.shift()
  const nx=auto.wp[0]
  if(nx&&nav.zoneAt(nx.x,nx.z)!==here){
   const id=Object.keys(DOORS).find(k=>DOORS[k].from===here&&DOORS[k].to===nav.zoneAt(nx.x,nx.z))
   const keep=auto
   if(!id||!crossDoor(id)){auto=null;return null}
   auto=keep;auto.wp.shift()
   return null
  }
  if(!nx){faceItem(it);auto=null}
  return null
 }
 let a=yaw-ctl.view.yaw;a=Math.atan2(Math.sin(a),Math.cos(a))
 ctl.aim(ctl.view.yaw+a*(1-Math.exp(-6*dt)),T.MathUtils.damp(ctl.view.pitch,-.05,6,dt))
 const m=Math.min(1,2.6*dt/d)
 return [dx*m,dz*m]
}
// 대상 앞에 설 자리: 대상에서 1.1 m 안팎의 걸을 수 있는 곳 중 지금 자리에서 가까운 곳
function standSpot(it){
 const [x,,z]=it.point
 let best=null,bd=1e9
 // 가까운 반경부터: 한 반경에서 하나라도 서 있을 수 있으면 그중 지금 자리에서 가까운 곳
 for(const r of [1.1,1.5,.8,1.9,2.3]){
  for(let i=0;i<16;i++){
   const a=i/16*Math.PI*2,q={x:x+Math.sin(a)*r,z:z+Math.cos(a)*r}
   if(!nav.valid(q.x,q.z)||nav.zoneAt(q.x,q.z)!==zoneOfItem(it))continue
   const d=Math.hypot(q.x-camera.position.x,q.z-camera.position.z)
   if(d<bd){bd=d;best=q}
  }
  if(best)return best
 }
 return {x,z}
}
// 바라볼 점: 보이는 메시 상자의 가운데(빈 화분처럼 point가 허공인 대상도 맞게)
const faceBox=new T.Box3(),faceV=new T.Vector3()
function facePoint(it){
 faceBox.makeEmpty()
 it.object3D.traverseVisible(o=>{if(o.isMesh&&!o.userData.focusOverlay)faceBox.expandByObject(o)})
 if(faceBox.isEmpty())return it.point
 faceBox.getCenter(faceV)
 return faceV.distanceTo(pinV.fromArray(it.point))<.6?faceV.toArray():it.point
}
function faceItem(it){
 const [x,y,z]=facePoint(it),p=camera.position
 ctl.aim(Math.atan2(p.x-x,p.z-z),Math.atan2(y-1.6,Math.hypot(x-p.x,z-p.z)))
}

// ───────────────────────── 메뉴 ─────────────────────────
function help(){modal('FIELD GUIDE','조작 방법','W A S D　걷기　/　Shift　달리기(산소 70% 아래면 불가)\n화면 클릭　시점 고정\nE　행동 (길게 표시가 있으면 계속 누르기)\nTab　할 수 있는 일 · 고르면 위치 표시\nJ　기록 보관함　/　Esc　일시 정지\n\n하루는 06:00에 시작해 22:00에 저물어요. 18:00부터 7번 캡슐에서 잘 수 있고, 자는 동안 응축수가 모이고 작물이 자랍니다. 물을 준 작물 곁에서 E를 길게 누르면 몇 시간 보낼 수 있어요.',[['확인']])}
function menu(){modal('BUNKER　07','일시 정지',canSave?'진행 상황이 이 브라우저에 자동 저장됩니다.':'저장 공간을 사용할 수 없습니다.',[['계속하기'],['설정',()=>gameMenu.settings()],['조작법',help],['기록',journal],[muted?'음향 켜기':'음향 끄기',()=>{setMute(!muted);menu()}],['타이틀',toTitle]])}
function toTitle(){save();playing=false;ctl.release();storm.stop();stopSkip();hud.setActive(false);$('title').hidden=false;$('hud').hidden=true;label()}
function label(){
 gameMenu?.showTitleMenu()
 $('play').textContent=hasSave?'이어하기':'탐사 시작';$('play').disabled=false
 const ep=document.querySelector('#title main small')
 if(ep)ep.innerHTML='ARCHIVE LOG 07 &nbsp; ─── &nbsp; '+(hasSave?'DAY '+String(s.day).padStart(2,'0'):'2314.04.17')
 const foot=document.querySelector('#title footer b');if(foot)foot.textContent='DEMO · S'
 if(notice==='old'){
  const p=document.querySelector('#title main p')
  if(p&&!p.dataset.old){p.dataset.old='1';p.innerHTML='새 버전입니다. 처음부터 시작합니다.<br><small>업적과 설정은 그대로 남아 있어요.</small>'}
 }
}
function newRun(){s=newGame();notice='';o2Before=s.o2;wiltSeen=new Set();save();launch()}
function launch(){
 playing=true;auto=null;picked=null;idle=0;speech.length=0
 $('title').hidden=true;$('hud').hidden=false;$('hud').classList.remove('clean')
 hud.setActive(true);hud.markerMode=meta.settings.marker||'picked'
 here='workroom';place(0,.55,0);zoneChanged();navSig='';navUpdate()
 sfx('start')
 const fresh=s.day===1&&s.tut===0
 if(fresh){
  $('boot').hidden=false
  $('boot').getAnimations().forEach(a=>{a.currentTime=0;a.play()})
  setTimeout(()=>{$('boot').hidden=true;hud.dayCard(1,null,()=>{for(const e of checkEvents(s))sayIds(e.lines);save()})},3700)
 }else{
  for(const e of checkEvents(s))sayIds(e.lines)
  say(inTutorial(s)?t(TUTORIAL[s.tut][1]):'돌아오셨군요. '+String(s.day).padStart(2,'0')+'일차입니다.',5)
 }
 stormSync()
}
$('boot').onclick=()=>$('boot').hidden=true
$('play').onclick=()=>hasSave?launch():newRun()
$('pause').onclick=menu;$('help').onclick=help
let gameMenu=null
gameMenu=createMenu({getMeta:()=>meta,setMeta,onContinue:launch,onNew:newRun,onSettings:applySettings,canContinue:()=>hasSave,continueLabel:()=>'DAY '+String(s.day).padStart(2,'0')})

// ── 데모 끝 화면 ──
const fmtTime=sec=>{const m=Math.floor(sec/60),r=Math.floor(sec%60);return (m?m+'분 ':'')+r+'초'}
let deTimer=0
function demoEnd(){
 if(!(s.flags.lost||[]).length)award('keep_memory')
 if(!s.flags.everHungry)award('never_hungry')
 playing=false;keys={};ctl.release();storm.stop();save();hud.setActive(false)
 $('hud').hidden=true
 const time=fmtTime(s.playTime||0),reached=String(s.day).padStart(2,'0')+'일차 · 기밀문'
 $('deTime').textContent=time;$('deChapter').textContent=reached
 const lines=['> 세션 기록 저장 중 ............ 완료','> 산소 여유량 '+s.o2+'%','> 미확인 신호 3.712 MHz ─ 수신 대기 유지','> 다음 근무자를 기다립니다_']
 const log=$('deLog');log.textContent='';clearInterval(deTimer)
 let i=0;const txt=lines.join('\n')
 deTimer=setInterval(()=>{log.textContent=txt.slice(0,i+=2);if(i>=txt.length)clearInterval(deTimer)},28)
 $('deFeedback').onclick=()=>open('https://github.com/abccba100/re-earth/issues/new?title='+encodeURIComponent('[데모 의견] ')+'&body='+encodeURIComponent('플레이 시간: '+time+'\n도달: '+reached+'\n\n## 좋았던 점\n\n\n## 막히거나 헷갈린 곳\n\n'),'_blank','noopener')
 $('deRestart').onclick=()=>{$('demoEnd').hidden=true;newRun()}
 $('deTitle').onclick=()=>{$('demoEnd').hidden=true;$('title').hidden=false;label()}
 $('demoEnd').hidden=false
 sfx('done')
}

// ───────────────────────── 그리기 보기 ─────────────────────────
// world.draw는 옛 장 상태 모양을 읽는다: S 상태에서 필요한 칸만 채운 보기를 매 프레임 갱신(새 객체 없음)
const L={sview:true,elapsed:0,harvest:false,pots:[0,0,0],c2:{},c2growth:{bean:0,sun:0}}
function cropOf(slot){const id=s.slots[slot];return id?s.crops.find(c=>c.id===id):null}
function legacy(){
 const f=s.flags
 L.seeds=!!f.tutSeeds;L.soil=!!f.tutSoil;L.seed=!!f.tutPlant;L.can=!!f.tutCan;L.water=!!f.tutWater;L.fuse=!!f.tutFuse;L.power=!!f.tutPower||!inTutorial(s)
 L.done=s.zones.greenhouse==='open';L.step=s.tut
 ;['pot1','pot0','pot2'].forEach((k,i)=>{const c=cropOf(k);L.pots[i]=c&&!c.wilted?Math.max(.001,c.growth):0})
 let bean=0,sun=0,beans=false,sunf=false,dusty=false
 for(const c of s.crops){if(c.kind==='bean'){beans=true;bean=Math.max(bean,c.growth)}if(c.kind==='sunflower'){sunf=true;sun=Math.max(sun,c.growth)}if(c.dusty)dusty=true}
 const c2s=L.c2
 c2s.valve=!!f.valve;c2s.log=Object.hasOwn(s.records,'j02');c2s.vault=!!f.vault;c2s.nutrient=!!f.ghMix;c2s.beans=beans;c2s.sunflower=sunf
 c2s.zelkova=!!f.c4Open;c2s.storm=s.storm.state==='active'?'on':'none';c2s.dusted=dusty;c2s.washed=!dusty;c2s.water=s.res.water
 const v=f.stormVents||[];c2s.v1=!!v[0];c2s.v2=!!v[1];c2s.v3=!!v[2]
 L.c2growth.bean=bean;L.c2growth.sun=sun
 return L
}
const zs={flags:{}} // 구역 모듈 보기: 창고 문은 flags.storageDoor로 읽는다
function zoneState(){Object.assign(zs.flags,s.flags);zs.flags.storageDoor=s.zones.storage==='open';return zs}

// ───────────────────────── 프레임 ─────────────────────────
const pinV=new T.Vector3(),fwdV=new T.Vector3()
let pinPoint=null,pinItem=null,lastNight=null,lastStorm=-1,soundT=0,pickCheck=0
function frame(now){
 const dt=Math.min(.12,(now-last)/1000);last=now;clock+=dt
 // 시간은 플레이 중이고 탭이 보이며 덮는 화면이 없을 때만 흐른다(새로고침·탭 이동으로 시간 피하기 방지)
 const running=playing&&!document.hidden&&!overlayUp()&&!sleeping&&$('boot').hidden&&!(gameMenu?.open)
 if(!playing){
  camera.position.set(-1.65+.08*Math.sin(clock*.24),1.57,-.55)
  camera.lookAt(-1.44,1.35,-3.65)
 }else{
  navUpdate()
  if(running){tickTime(dt);nudge(dt)}
  if(valveActive()){}
  else if(valveBack){ctl.aim(valveBack.yaw,valveBack.pitch);camera.position.copy(restPos);valveBack=null}
  else if(!overlayUp()&&!skip.on&&!sleeping)move(dt)
  else ctl.apply(camera,dt,0)
  valve.update(dt)
  const sz=subZone();if(sz!==lastSoundZone)zoneChanged()
 }
 // 조준: 지금 구역 대상만
 const enabled=playing&&!overlayUp()&&!skip.on&&!sleeping&&$('boot').hidden
 looked=focus.update(dt,{goalKey:targetItem(goalKey())?.key,enabled,filter:aimFilter})
 plan=enabled&&looked?planOf(looked):null
 if(holding>0&&holding<1&&!plan)plan=null
 // 3D 상태 반영
 const v=legacy()
 const inC3=playing&&here==='corridor'
 c3.update(dt,clock,c3State(),{visible:true,inZone:inC3,growth:cropOf('nursery0')?.growth??0,viewer:camera.position,camera,flashlight:inC3})
 const z=zoneState()
 col.update(dt,clock,z,{visible:true,inZone:playing&&here==='collapsed',viewer:camera.position,camera,flashlight:s.up.torch>1?2:true,clearing:plan?.key==='debris1'?holding:0})
 sto.update(dt,clock,z,{visible:true,inZone:playing&&here==='storage',viewer:camera.position,camera,flashlight:s.up.torch>1?2:true})
 partM.partM1.visible=!s.flags.partM1;partM.partM2.visible=!s.flags.partM2
 equipment.parts.cot.visible=s.bed==='cot'
 setTimeOfDay(skip.on?{roomLevel:.75,lampLevel:1,outsideDim:.6}:null)
 if(!playing)ctl.release()
 draw(playing?v:{},clock,!playing,dt,holding)
 if(playing){ui();sounds(dt)}
 speechTick()
 requestAnimationFrame(frame)
}
const goalKey=()=>inTutorial(s)?TUTORIAL[s.tut][0]:picked?.target||null
function ui(){
 // 고른 일이 끝났으면(목록에서 사라짐) 표시를 내린다
 if(picked&&(pickCheck-=1/60)<=0){pickCheck=.5;if(!availableTasks(s).some(x=>x.id===picked.id))picked=null}
 const guide=inTutorial(s)
 const it=targetItem(goalKey())
 let goalName=null,dist=null
 pinPoint=null;pinItem=null
 if(guide)goalName=t(TUTORIAL[s.tut][1])
 else if(picked)goalName=picked.text.split(' — ')[0]
 if(it){
  const zi=zoneOfItem(it)
  if(zi===here||(here!=='corridor'&&zi!=='corridor'&&zi!=='collapsed'&&zi!=='storage'&&here!=='collapsed'&&here!=='storage')){
   const [x,y,zz]=it.point;dist=Math.hypot(x-camera.position.x,zz-camera.position.z)
   pinV.set(x,y,zz).project(camera)
   const behind=pinV.z>1||pinV.z<-1
   pinPoint=it.point;pinItem=it
   var pin={left:T.MathUtils.clamp(behind?(pinV.x>0?10:90):50+50*pinV.x,12,88),top:T.MathUtils.clamp(behind?52:50-50*pinV.y,28,66)}
  }else{pinItem=it;goalName&&(goalName+='　· '+({workroom:'작업실',greenhouse:'온실',collapsed:'무너진 통로',corridor:'중앙 통로',storage:'정비고 창고'})[zi])}
 }
 const hold=plan?.hold?Math.round(plan.hold*(s.hunger?1.3:1)):0
 hud.update(s,{goalName,goalDist:dist,near:!!plan,caption:plan?plan.cap:'',hold,power:{load:loadOf(s),budget:budget(s)},pin:pin||null,guide,picked:!!picked})
 hud.vignette(s.o2<70?Math.min(1,(70-s.o2)/12+.25):0)
 $('dot').classList.toggle('aim',!!plan)
}
// 소리: 값이 바뀔 때만 부른다
function sounds(dt){
 soundT+=dt
 if(soundT>.05){
  soundT=0
  camera.getWorldDirection(fwdV)
  snd.setListener(camera.position,fwdV)
 }
 const night=s.minute>=1260
 if(night!==lastNight){lastNight=night;snd.ambience.setNight(night)}
 const st=s.storm.state==='active'?1:0
 if(st!==lastStorm){lastStorm=st;snd.ambience.setStorm(st)}
}

// ───────────────────────── 시작 ─────────────────────────
const mobile=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
if(mobile){$('title').classList.add('mobile');$('mobileNote').hidden=false}
applySettings(meta.settings)
navUpdate()
frame(last);label()

// 개발용 손잡이(빌드에는 들어가지 않음): 자동 확인 스크립트가 행동 창구를 실제 입력 경로로 부른다
if(import.meta.env.DEV)window.__s={
 get s(){return s},get here(){return here},get plan(){return plan},get looked(){return looked?.key||null},
 act:(k,e)=>doAct(k,e),tasks:()=>availableTasks(s),
 // 대상 앞으로 옮기고 바라보게 한다(같은 구역이 아니면 그 구역으로 옮긴다)
 goto(key){const it=targetItem(key)||byKey[key];if(!it)return false;here=zoneOfItem(it)==='corridor'?'corridor':zoneOfItem(it);navUpdate();const q=standSpot(it);place(q.x,q.z,0);faceItem(it);zoneChanged();return true},
 setMinute(m){s.minute=m},ctl,get nav(){return nav},fp:k=>[facePoint(byKey[k]),byKey[k].point],
 items:()=>interactables.map(i=>i.key+':'+(i.zone||'')+':'+(i.chapter||'')+':'+i.point.map(v=>v.toFixed(1))).join(' '),
 dbg:()=>({cam:camera.position.toArray().map(v=>+v.toFixed(2)),yaw:+ctl.view.yaw.toFixed(2),pitch:+ctl.view.pitch.toFixed(2),playing,overlay:overlayUp(),box:box.open,hud:hud.isOpen(),panel:panel.isOpen(),term:term.isOpen(),valve:valveActive(),menu:!!gameMenu?.open,skip:skip.on,sleeping,boot:$('boot').hidden}),
}
