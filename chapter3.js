// 3장 「첫 번째 나무」 진행 담당. 규칙은 game3.js, 3D는 chapter3-scene.js, 화면은 power.js·terminal3.js, 소리는 c3audio.js.
// main.js는 3장일 때 여기 함수(goal·target·perform·move·tick·ui·launch)를 부른다.
import * as T from 'three'
import {goal3,act3,applyPower,tick3,travel,readPlate,platesRead,treeGrowth,o2,spare,load,forgotten,endText3,surgeClock,HOLD3,REWARD3,LINES3,PLATES,NEED,SURGE_NEED,steps3} from './game3.js'
import {createPowerPanel} from './power.js'
import {createTerminal3} from './terminal3.js'
import * as c3a from './c3audio.js'

export function createChapter3(ctx){
 const {camera,scene3,tl,say,modal,sound,save,S,ctl,shake,punch,loot,focus,box,onFinish,onStep}=ctx
 const P=scene3.points3
 const term=createTerminal3()
 let fade=null,fadeEl=null,prevTree=0,surgeShown=false,ambience=false
 const panel=createPowerPanel({
  muted:ctx.muted,
  onApply:circ=>{
   const s=S(),before={...s.c3.circuits}
   const line=applyPower(s,circ,s.elapsed)
   if(!line){say(LINES3.noPower,4);return false}
   panel.close();c3a.applyClunk();c3a.surgeAlarm(false)
   if(forgotten({circuits:before}).length<forgotten(s.c3).length)c3a.memoryOff()
   if(s.c3.gen){c3a.generatorStart();scene3.poke?.('generator',ctx.clock(),1)}
   shake(.3);punch(3)
   showLoot(s.c3.gen?'gen':'power');say(line,10);save();onStep?.()
   return true
  },
  onClose:()=>{ctl.resume?.()}
 })

 // ── 위치 ──
 const zone=()=>S().c3.zone
 const target=()=>{const k=goal3(S(),S().elapsed)[0];return P[k]||P.hatch}
 const goal=()=>goal3(S(),S().elapsed)
 // 걷는 범위: 직사각형 합집합 안에 있는지
 const inside=(x,z,rects)=>rects.some(r=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1)
 // 목표가 있는 구역(방)과 들어가는 문 앞 지점
 const O=scene3.O
 const L=(x,z)=>[O.x+x,O.z+z]
 const rooms={
  hall:{test:(x,z)=>x<O.x-1.2&&z<O.z-2.4&&z>O.z-11.8,door:L(-.4,-7),inner:L(-3.6,-7)},
  life:{test:(x,z)=>x<O.x-1.2&&z<O.z-13.4&&z>O.z-21.2,door:L(-.4,-16.5),inner:L(-2.4,-16.5)}
 }
 const roomOf=(x,z)=>Object.keys(rooms).find(k=>rooms[k].test(x,z))||'corridor'
 // 목표 지점에서 가장 가까운 걷는 자리
 function standAt(x,z,rects){
  let best=null,bd=1e9
  for(const r of rects){
   const px=Math.max(r.x0+.15,Math.min(r.x1-.15,x)),pz=Math.max(r.z0+.15,Math.min(r.z1-.15,z))
   const d=Math.hypot(px-x,pz-z);if(d<bd){bd=d;best=[px,pz]}
  }
  return best
 }
 function move(dt,keys,auto){
  const p=camera.position,rects=scene3.walkable(S())
  let dx=0,dz=0,stop=false
  if(auto){
   const [x,y,z]=target()
   let [gx,gz]=standAt(x,z,rects),via=false
   const from=roomOf(p.x,p.z),to=roomOf(x,z)
   if(from!==to){
    // 방을 나가거나 들어갈 때는 문 앞을 거친다
    const r=rooms[from!=='corridor'?from:to],[ix,iz]=from!=='corridor'?r.inner:r.door
    if(Math.hypot(p.x-ix,p.z-iz)>.25){gx=ix;gz=iz;via=true}
    else{const [nx,nz]=from!=='corridor'?r.door:r.inner;gx=nx;gz=nz;via=true}
   }
   dx=gx-p.x;dz=gz-p.z
   const d=Math.hypot(dx,dz)
   let {yaw,pitch}=ctl.view
   const lookX=via?gx:x,lookZ=via?gz:z
   let a=Math.atan2(p.x-lookX,p.z-lookZ)-yaw
   yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-6*dt))
   pitch=T.MathUtils.damp(pitch,via?-.05:Math.atan2(y-1.6,Math.max(.4,Math.hypot(x-p.x,z-p.z))),6,dt)
   if(!via&&d<.05&&Math.abs(Math.sin(a/2))<.03)stop=true
   if(d>.001){const m=Math.min(1,3.3*dt/d);dx*=m;dz*=m}
   ctl.aim(yaw,pitch);ctl.stop()
  }else [dx,dz]=ctl.walk(dt,keys)
  // 벽에 미끄러지기: x, z 따로
  if(inside(p.x+dx,p.z,rects))p.x+=dx
  if(inside(p.x,p.z+dz,rects))p.z+=dz
  // 범위 밖(이어하기 직후 등)이면 가장 가까운 자리로
  if(!inside(p.x,p.z,rects)){const [sx,sz]=standAt(p.x,p.z,rects);p.x=sx;p.z=sz}
  ctl.apply(camera,dt,Math.hypot(dx,dz))
  return stop
 }

 // ── 화면 전환(해치) ──
 function blackout(mid){
  if(!fadeEl){fadeEl=document.createElement('div');fadeEl.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40;transition:opacity .55s'
   document.body.append(fadeEl)}
  fade=true;fadeEl.style.opacity=1
  setTimeout(()=>{mid();setTimeout(()=>{fadeEl.style.opacity=0;fade=null},350)},600)
 }
 function placeZone(){
  const a=scene3.arrival[zone()]
  camera.position.copy(a.pos);ctl.aim(a.yaw,-.04);ctl.stop()
  setAmbience(zone()==='corridor')
 }
 function setAmbience(on){if(on===ambience)return;ambience=on;c3a.corridorAmbience(on);if(!on)c3a.generatorHum(false);else if(S().c3.gen)c3a.generatorHum(true)}
 function goThrough(){
  if(fade)return
  c3a.hatch()
  blackout(()=>{travel(S());placeZone();save()})
 }

 // ── 행동 ──
 const busy=()=>fade||panel.isOpen()||tl.active
 function perform(solved){
  if(busy())return 'busy'
  const s=S(),c=s.c3,t=s.elapsed,[key,,flag]=goal()
  if(c.done){term.airlock(()=>{});c3a.morse(1);return}
  if(!flag){watch();return}
  if(flag==='power'||flag==='surge'){openPanel();return}
  if(flag==='caplog'&&solved!==true){term.capLog(()=>perform(true));return}
  if(flag==='order'&&solved!==true){term.order(forgotten(c).includes('memB'),()=>perform(true));return}
  if(flag==='done'&&solved!==true){c3a.airlockHiss();term.airlock(()=>perform(true));return}
  const line=act3(s,key,t)
  if(!line){say('지금은 할 수 없어요.',4);sound('click');return}
  if(c.surge==='on'){surgeStart(line);return}
  done(flag,key,line)
 }
 function openPanel(){
  const s=S(),c=s.c3
  ctl.release();ctx.clearKeys()
  panel.open(s,c.surge==='on'?{mode:'surge',need:SURGE_NEED,secondsLeft:c.surgeLeft}:{mode:'normal',need:NEED})
 }
 function surgeStart(line){
  c3a.surgeAlarm(true);c3a.generatorStart()
  shake(.25);say(line,8);save()
  setTimeout(()=>{if(S().c3?.surge==='on'&&!panel.isOpen())say('배전반으로 가 주세요. 남은 시간 '+surgeClock(S().c3)+'.',4)},2500)
 }
 function showLoot(flag){const r=REWARD3[flag];if(r)loot(r)}
 function done(flag,key,line){
  focus.poke(key);showLoot(flag)
  const snd={hatch:null,lights:null,lifeopen:null,filter:'seeds',plant3:'seed',sprout:'sprout',tried:'click',evo:'click'}[flag]
  if(snd)sound(snd)
  if(flag==='lights')c3a.breaker()
  if(flag==='lifeopen')c3a.doorSlide()
  if(flag==='tried'){c3a.doorSlide?.(true);shake(.12)}
  if(flag==='plant3')scene3.poke?.('nursery',ctx.clock(),1)
  if(flag==='sprout'){c3a.sprout();scene3.poke?.('nursery',ctx.clock(),1.2)}
  const [k,f]={hatch:[.35,3],lights:[.2,2],lifeopen:[.3,3],sprout:[.2,3],done:[.3,3]}[flag]||[.1,1.2]
  shake(k);punch(f)
  if(flag==='hatch'){blackout(()=>{placeZone();say(line,8)});save();onStep?.();return}
  say(line,flag==='sprout'?10:8)
  if(flag==='done'){c3a.morse(2);setTimeout(()=>{if(S().c3?.done)finish()},3600)}
  save();onStep?.()
 }
 // 곁에서 기다리기: 육묘 상자를 지켜본다
 const TREE_LOG=[[.08,'불림','씨앗 껍질이 갈라졌어요. 흰 뿌리 끝이 보입니다.'],[.22,'발아','하얀 뿌리가 흙을 붙잡았습니다. 히터 온도 24.6도.'],[.4,'떡잎','떡잎 두 장. 아직은 나무라고 부르기 어렵네요.'],[.62,'','산소 발생기 소음 52 dB. 아무도 불평하지 않습니다.'],[.82,'줄기','줄기가 붉어졌어요. 느티나무 어린 줄기 색입니다.'],[1,'본잎','톱니 있는 잎이 펴지고 있어요. 와서 봐 주세요.']]
 function watch(){
  const pos=new T.Vector3(...P.nursery.slice(0,3))
  ctl.release();ctx.clearKeys()
  tl.start(ctx.clock(),S(),{growth:x=>treeGrowth(x.c3,x.elapsed),planted:x=>x.c3.germ??0,grow:180,milestones:TREE_LOG,plantPos:pos,
   pose:(Q,push,p,look)=>{p.set(Q.x+.85,Q.y+.42+.08*push,Q.z+.6-.1*push);look.set(Q.x,Q.y+.08+.12*push,Q.z)}})
 }
 // 목표가 아닌 것 살펴보기: 이름판은 읽기 화면, 해치는 오가기
 function examine(key){
  if(/^plate\d\d$/.test(key)){
   const n=key.slice(5),s=S(),first=readPlate(s,n)
   ctl.release();ctx.clearKeys()
   term.plate(n,()=>{if(first){const k=platesRead(s.c3);loot('이름판 '+k+' / '+PLATES.length);ctx.onPlate?.(k);save()}})
   return true
  }
  if(key==='hatchB'||key==='hatch'&&S().c3.hatch){goThrough();return true}
  if(key==='panel'&&S().c3.power){panelInfo();return true}
  return false
 }
 function panelInfo(){
  const c=S().c3.circuits
  say('사용 '+load(c)+' W · 여유 '+spare(c)+' W. 꺼 둔 기억 장치 '+forgotten(S().c3).length+'개.',5)
 }

 // ── 매 프레임 ──
 function tick(real){
  const s=S(),c=s.c3
  for(const e of tick3(s,s.elapsed,real)){
   if(e.type==='surgeFail'){panel.close();c3a.surgeAlarm(false);c3a.generatorHum(false);say(e.line,8);shake(.4);save()}
  }
  if(c.surge==='on'){
   if(panel.isOpen())panel.setSeconds(c.surgeLeft)
   save()
  }
  const g=treeGrowth(c,s.elapsed)
  if(prevTree<.4&&g>=.4&&!tl.active)say('떡잎이 올라왔어요.',4)
  if(prevTree<1&&g>=1&&!tl.active)say('본잎이 펴졌어요. 육묘 상자로 와 주세요.',6)
  prevTree=g
 }
 function sceneState(){
  const s=S()
  return {growth:treeGrowth(s.c3,s.elapsed),inZone:zone()==='corridor',flashlight:zone()==='corridor'&&!(s.c3.lights&&s.c3.circuits.hall)}
 }

 // ── 화면 ──
 const $=id=>document.getElementById(id)
 function ui(near,marker,caption,common){
  const s=S(),c=s.c3,t=s.elapsed,[key,task,flag]=goal(),[x,y,z,name]=target(),g=treeGrowth(c,t)
  const watching=!flag&&!c.done
  $('chapter').textContent='첫 번째 나무';$('waterStat').hidden=true
  $('meter').style.width=((c.step+(watching?g:0))/steps3.length*100)+'%'
  $('progress').textContent=String(Math.min(steps3.length,c.step+1)).padStart(2,'0')+' / '+steps3.length
  marker(x,y,z,name)
  $('action').hidden=!near()
  caption(watching?'곁에서 기다리기 · 느티나무':c.done?'기밀문 다시 보기':flag==='surge'?'배전반 열기':task,watching?900:c.done?0:HOLD3[flag]||0)
  common(key)
  $('task').textContent=c.surge==='on'?task+'　남은 '+surgeClock(c)
   :watching?'느티나무 싹 트는 중　'+Math.floor(g*100)+'%'
   :c.done?'첫 번째 나무 · 기록 완료':task
  $('oxygen').textContent=o2(s,t)+'%'
  $('power').textContent='여유 '+spare(c.circuits)+' W'
 }
 function launch(){
  prevTree=treeGrowth(S().c3,S().elapsed)
  placeZone()
  const c=S().c3
  if(c.done)say('점 넷은 지금도 들어와요. 둘러보셔도 됩니다.',8)
  else if(c.step)say('돌아오셨군요. 이어서 하겠습니다.',6)
  else{say(LINES3.brief[0],7);setTimeout(()=>{if(S().c3&&!S().c3.step)say(LINES3.brief[1],10)},7000)}
 }
 function finish(){
  const s=S()
  modal('CHAPTER 03　/　COMPLETE','첫 번째 나무',endText3(s,s.elapsed),[['데모 마치기',onFinish],['통로 둘러보기']])
 }
 function stop(){panel.close();c3a.surgeAlarm(false);setAmbience(false)}
 return {goal,target,perform,move,tick,ui,launch,examine,sceneState,stop,finish,busy,panelOpen:()=>panel.isOpen(),setMuted:c3a.setMuted,goThrough,zone}
}
