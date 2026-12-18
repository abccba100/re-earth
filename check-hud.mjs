// S 데모 HUD 확인: 개발 서버 위에 확인용 페이지(아래 PAGE, 파일 없이 가로채기로 제공)를 열어
// 하루 HUD·할 수 있는 일·날짜 카드·정산·비네트를 찍고, 키보드·콜백 동작을 검사한다.
// 실행: npx vite --host 127.0.0.1 --port 5191 --strictPort 를 띄운 뒤 GAME_URL=http://127.0.0.1:5191 node check-hud.mjs [이름 거르기]
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const PAGE_URL=(process.env.GAME_URL||'http://127.0.0.1:5191')+'/check-hud.html'
const OUT=process.env.OUT||join(tmpdir(),'reearth-hud')
const only=process.argv[2]
mkdirSync(OUT,{recursive:true})

// 실제 index.html의 #hud 묶음을 그대로 가져와 쓴다(숨김만 푼다)
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const HUD=html.slice(html.indexOf('<div id="hud"'),html.indexOf('<div id="boot"')).replace('<div id="hud" hidden>','<div id="hud">')

const PAGE=`<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>HUD 확인(임시)</title>
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">
<body><div id="world"></div><div id="shade"></div>
${HUD}
<script type="module">
// 임시 확인 페이지: 작업실 3D 화면 위에 새 HUD를 얹어 본다. 파일로 남기지 않는다.
import {world} from './world.js'
import {createHud,dateFor,clockText,settlementLines,resourceLevels} from './hud-s.js'
import {newGame,absMin} from './sim/state.js'
import {sleep} from './sim/clock.js'
import {plant,water as waterCrop,growCrops,endOfDay} from './sim/crops.js'
const W=world()
W.camera.position.set(0,1.6,.55);W.camera.lookAt(0,1.5,-4);W.camera.updateMatrixWorld()
// 타이틀 모드는 손에 흙 봉지를 들려 화면을 가린다. 빈 상태로 그려 보고 안 되면 타이틀 모드로
let t=10;window.redraw=()=>{for(let i=0;i<4;i++){t+=1/60;try{W.draw({power:true},t,false,1/60,0)}catch(e){W.draw({},t,true,1/60,0)}}};redraw()
// 게임 쪽(main.js)이 채우는 빈 자리는 감춘다
for(const id of ['items','dialog','action','pin','loot'])document.getElementById(id).hidden=true
window.picks=[]
window.TASKS=[
 {id:'t1',text:'온실 탱크가 비었다 — 급수 밸브',target:'valve',tone:'warn'},
 {id:'t2',text:'부품 2개 더 있으면 생명 유지실 문',target:'lifeDoor'},
 {id:'t3',text:'토마토 수확 가능 — 작업실 화분 2',target:'pot1'},
 {id:'t4',text:'재배등 2단계 업그레이드 — 부품 2',target:'panel'},
 {id:'t5',text:'읽지 않은 기록 — 캡슐 03 이름판',target:'plate03'},
]
window.toggles=[]
window.hud=createHud({getTasks:()=>window.TASKS,onPick:it=>window.picks.push(it.id),onToggle:v=>window.toggles.push(v)})
window.H={dateFor,clockText,settlementLines,resourceLevels}
// 가짜 상태는 실제 생성기(newGame)로 만들고 바꾼다: 상태 모양이 바뀌면 여기서 드러나게
const merge=(s,o)=>{for(const [k,v] of Object.entries(o)){if(v&&typeof v==='object'&&!Array.isArray(v)&&s[k]&&typeof s[k]==='object')Object.assign(s[k],v);else s[k]=v}return s}
window.S=(o={})=>{const s=newGame();merge(s,{day:3,minute:872,o2:76,res:{water:7,food:2,parts:3}});return merge(s,o)}
// 실제 sleep() 결과: 작물을 심고 물을 준 뒤 18:20에 잠든다
window.realSleep=({food=2,water=5,grow=[.5,.58],skipWater=false}={})=>{
 const s=newGame();merge(s,{day:3,minute:420,res:{water,food,parts:0}});s.seed.bean=2;s.zones.greenhouse='open'
 const now=()=>absMin(s)
 const a=plant(s,'pot0','tomato',now()),b=plant(s,'hydro0','bean',now())
 if(!a.ok||!b.ok)throw new Error('심기 실패 '+JSON.stringify([a,b]))
 s.crops.forEach((c,i)=>{c.growth=grow[i]??0;if(!skipWater)waterCrop(s,c.id,now())})
 s.minute=1100
 const before=s.o2
 const r=sleep(s,{hooks:{grow:growCrops,endOfDay}})
 if(!r)throw new Error('잠들기 실패')
 return {r,tank:s.tank,o2delta:s.o2-before,wilted:s.crops.filter(c=>c.wilted).map(c=>c.kind),dry:s.crops.filter(c=>!c.wilted&&c.dryDays>0).length}
}
window.ready=true
</script>`

const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.route('**/check-hud.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:PAGE}))
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)})
p.on('console',m=>{if(m.type()==='error'&&!/WebSocket|websocket|Vite server/.test(m.text()))console.log(m.type(),m.text().slice(0,200))})
await p.goto(PAGE_URL);await p.waitForFunction(()=>window.ready,null,{timeout:30000});await p.waitForTimeout(600)

// ── 순수 계산 검사 ──
const pure=await p.evaluate(()=>({
 d1:H.dateFor(1),d4:H.dateFor(4),d15:H.dateFor(15),c1:H.clockText(872),c2:H.clockText(360),c3:H.clockText(1440),
 // 덧붙는 값이 모두 있을 때(넘침·o2delta·시듦이 위)
 full:H.settlementLines({day:4,water:12,food:1,o2:74,hunger:false,grown:[{kind:'bean',growth:.65}],tank:12,cond:4,overflow:1,o2delta:1.4,wilted:['tomato']}),
 // 실제 sleep() 결과 그대로(덧붙는 값 없음)
 real:(()=>{const x=realSleep();return {day:x.r.day,lines:H.settlementLines(x.r)}})(),
 // 실제 sleep() + 허기 + 물 못 받음
 hungry:(()=>{const x=realSleep({food:0,skipWater:true});return {r:x.r,lines:H.settlementLines({...x.r,tank:x.tank,dry:x.dry,o2delta:x.o2delta})}})(),
 rec:H.settlementLines({day:5,water:3,food:2,o2:70,grown:[],recordsRead:{n:2,total:9}}),
 none:H.settlementLines({day:2,water:4,food:1,o2:72,grown:[]}),
 lv:H.resourceLevels({res:{water:1,food:0},o2:58},{load:95,budget:100})
}))
const T=a=>a.map(l=>l.t)
assert.equal(pure.d1,'2314.04.17');assert.equal(pure.d4,'2314.04.20');assert.equal(pure.d15,'2314.05.01')
assert.equal(pure.c1,'14:32');assert.equal(pure.c2,'06:00');assert.equal(pure.c3,'24:00')
// s-demo-text.md 2.4절 글 그대로
assert.deepEqual(T(pure.full),[
 'LOG　/　07　DAY 03 마감 · 2314.04.19',
 '물　+4 L　→　탱크 12 / 12 L　· 넘침 1 L',
 '식량　−1끼　→　1끼',
 '산소 여유량　74%　(+1.4)',
 '토마토 시듦 · 이틀째 물 없음'])
assert.equal(pure.real.day,4,'sleep()은 깨어난 날을 준다')
assert.equal(pure.real.lines[0].t,'LOG　/　07　DAY 03 마감 · 2314.04.19','끝난 날 = report.day−1')
assert.match(pure.real.lines[4].t,/^작물 2포기 성장 · /)
assert.equal(pure.hungry.r.hunger,true)
assert.match(pure.hungry.lines[2].t,/　· 허기$/)
assert.match(pure.hungry.lines[4].t,/^물 못 받은 작물 2포기 · 내일 못 받으면 시듦$/)
assert.equal(pure.rec[4].t,'기록 2건 추가 · 보관함 9건')
assert.equal(pure.none[4].t,'작물 없음')
for(const L of [pure.full,pure.real.lines,pure.hungry.lines,pure.rec,pure.none]){
 assert.equal(L.length,5,'머리 1 + 본문 4')
 assert.ok(L.every(l=>!/!|undefined|NaN/.test(l.t)),'느낌표·빈 값 없음 '+T(L).join(' | '))
}
assert.deepEqual(pure.lv,{water:'low',power:'low',o2:'crit',food:'low',parts:''})
console.log('순수 계산 통과\n '+T(pure.real.lines).join('\n ')+'\n '+T(pure.hungry.lines).join('\n '))

const P={power:{load:85,budget:100}}
const shot=async(name,fn,wait=250)=>{
 if(only&&!name.includes(only))return
 await p.evaluate(fn)
 await p.waitForTimeout(wait)
 await p.screenshot({path:`${OUT}/${name}.jpg`,quality:90})
 console.log('찍음',name)
}
const up=(s,v)=>p.evaluate(([s,v])=>{hud.update(S(s),v)},[s,v])

// 1) 평소: 3일차 오후, 고른 일 없음
await shot('01_hud_normal',()=>{hud.vignette(0);hud.update(S(),{power:{load:85,budget:100}})})
// 2) 1일차 안내: 목표 하나 + 위치 표시 + 행동 버튼
await shot('02_hud_day1_guide',()=>{hud.update(S({day:1,minute:402,res:{water:4,food:2,parts:0}}),{power:{load:72,budget:100},guide:true,goalName:'작업실 화분',goalDist:3.4,pin:{left:38,top:52},near:false,caption:'흙 붓기',hold:620})})
await shot('03_hud_day1_near',()=>{hud.update(S({day:1,minute:405,res:{water:4,food:2,parts:0}}),{power:{load:72,budget:100},guide:true,goalName:'작업실 화분',goalDist:.9,pin:{left:38,top:52},near:true,caption:'흙 붓기',hold:620})})
// 3) 부족: 저녁, 물 1, 전력 빠듯, 산소 66, 식량 0, 허기, 폭풍, 고른 일 + 부품 +2
if(!only||'04'.includes(only)||only.includes('04')){
 await up({day:5,minute:1250,res:{water:1,food:0,parts:1},o2:66,hunger:true,storm:{state:'active',left:72}},{power:{load:96,budget:100},goalName:'생명 유지실 문',goalDist:8.4,pin:{left:62,top:48},picked:true})
 await p.waitForTimeout(1600)
}
await shot('04_hud_low',()=>{hud.vignette(.4);hud.update(S({day:5,minute:1262,res:{water:1,food:0,parts:3},o2:66,hunger:true,storm:{state:'active',left:61}}),{power:{load:96,budget:100},goalName:'생명 유지실 문',goalDist:8.4,pin:{left:62,top:48},picked:true,caption:''})},450)
// 4) 위험: 22시 지남, 물 0, 산소 57, 비네트 진하게, 위치 표시 끄기
await shot('05_hud_crit',()=>{hud.markerMode='off';hud.vignette(.85);hud.update(S({day:6,minute:1340,res:{water:0,food:1,parts:0},o2:57}),{power:{load:104,budget:100},goalName:'동면 캡슐 07',goalDist:12.6,pin:{left:50,top:50},picked:true,caption:''})},800)
if(!only){
 const pinHidden=await p.evaluate(()=>document.getElementById('pin').hidden)
 assert.equal(pinHidden,true,'위치 표시 끄기면 핀 숨김')
 await p.evaluate(()=>{hud.markerMode='picked';hud.vignette(0)})
}

// 5) 할 수 있는 일: Tab으로 열고 ↓ 한 번
await p.evaluate(()=>{hud.vignette(0);hud.tasks.picked='t3';hud.update(S({day:4,minute:640}),{power:{load:85,budget:100}})})
await p.mouse.move(5,5)
await p.keyboard.press('Tab');await p.waitForTimeout(80)
assert.equal(await p.evaluate(()=>hud.isOpen()&&hud.tasks.isOpen()),true,'Tab으로 열림')
await p.keyboard.press('ArrowDown');await p.waitForTimeout(260)
if(!only||'06_tasks'.includes(only))await p.screenshot({path:`${OUT}/06_tasks.jpg`,quality:90}),console.log('찍음 06_tasks')
await p.keyboard.press('Enter');await p.waitForTimeout(250)
assert.deepEqual(await p.evaluate(()=>window.picks),['t4'],'고른 일(t3)에서 시작해 ↓ 뒤 Enter로 t4')
assert.equal(await p.evaluate(()=>hud.isOpen()),false,'고르면 닫힘')
// 다시 열면 고른 것에 표시 · Esc로 닫힘
await p.keyboard.press('Tab');await p.waitForTimeout(260)
if(!only||'07_tasks'.includes(only))await p.screenshot({path:`${OUT}/07_tasks_picked.jpg`,quality:90}),console.log('찍음 07_tasks_picked')
await p.keyboard.press('Escape');await p.waitForTimeout(200)
assert.equal(await p.evaluate(()=>hud.tasks.isOpen()),false,'Esc로 닫힘')
// 마우스로 고르기
await p.evaluate(()=>hud.tasks.open(TASKS));await p.waitForTimeout(250)
await p.click('.hs-tk-item:nth-child(2)')
assert.deepEqual(await p.evaluate(()=>window.picks),['t4','t2'],'클릭으로 고름')
// 빈 목록
await shot('08_tasks_empty',()=>hud.tasks.open([]))
await p.evaluate(()=>hud.tasks.close());await p.waitForTimeout(200)

// 6) 날짜 카드: 중간 모습, 끝나면 onDone
await p.evaluate(()=>{window.dcDone=0;hud.dayCard(4,undefined,()=>window.dcDone++)})
await p.waitForTimeout(1000)
if(!only||'09'.includes(only))await p.screenshot({path:`${OUT}/09_daycard.jpg`,quality:90}),console.log('찍음 09_daycard')
assert.equal(await p.evaluate(()=>hud.isOpen()),true,'날짜 카드 동안 멈춤')
await p.waitForFunction(()=>window.dcDone===1,null,{timeout:5000})
assert.equal(await p.evaluate(()=>hud.isOpen()),false)
// 건너뛰기
await p.evaluate(()=>{hud.dayCard(5,'2314.04.21',()=>window.dcDone++)});await p.waitForTimeout(200)
await p.keyboard.press('Space');await p.waitForFunction(()=>window.dcDone===2,null,{timeout:1500})

assert.deepEqual(await p.evaluate(()=>window.toggles.slice(-4)),[true,false,true,false],'날짜 카드도 onToggle')

// 7) 하루 정산: 실제 sleep() 결과 + 게임이 덧붙일 값. 타자 중간 · 다 찍힌 모습, 끝나면 onDone
await p.evaluate(()=>{window.stDone=0;const x=realSleep();hud.settlement({...x.r,tank:x.tank,cond:4,o2delta:x.o2delta},()=>window.stDone++)})
await p.waitForTimeout(1500)
if(!only||'10'.includes(only))await p.screenshot({path:`${OUT}/10_settle_typing.jpg`,quality:90}),console.log('찍음 10_settle_typing')
await p.waitForFunction(()=>document.querySelector('.hs-settle.typed'),null,{timeout:6000})
await p.waitForTimeout(200)
if(!only||'11'.includes(only))await p.screenshot({path:`${OUT}/11_settle_done.jpg`,quality:90}),console.log('찍음 11_settle_done')
const t0=Date.now()
await p.waitForFunction(()=>window.stDone===1,null,{timeout:5000})
console.log('정산 다 찍힌 뒤 닫힘까지',Date.now()-t0,'ms')
// 허기 + 물 못 받은 작물 정산(실제 sleep() 결과, 덧붙는 값 없이) + 클릭 두 번으로 건너뛰기
await p.evaluate(()=>{const x=realSleep({food:0,skipWater:true});hud.settlement({...x.r,dry:x.dry},()=>window.stDone++)})
await p.waitForTimeout(400)
await p.mouse.click(640,360);await p.waitForTimeout(250)
if(!only||'12'.includes(only))await p.screenshot({path:`${OUT}/12_settle_hunger.jpg`,quality:90}),console.log('찍음 12_settle_hunger')
await p.mouse.click(640,360)
await p.waitForFunction(()=>window.stDone===2,null,{timeout:1500})
assert.deepEqual(await p.evaluate(()=>window.toggles.slice(-4)),[true,false,true,false],'정산도 onToggle')
// 폭풍 예보(warn) 상태는 옅은 표시
await p.evaluate(()=>hud.update(S({storm:{state:'warn'}}),{power:{load:85,budget:100}}))
assert.equal(await p.evaluate(()=>document.querySelector('.hs-chips b.faint')?.textContent),'먼지 폭풍 예보')
// 막힌 Tab도 기본 동작(초점 이동)은 막는다
assert.equal(await p.evaluate(()=>{const e=new KeyboardEvent('keydown',{code:'Tab',key:'Tab',cancelable:true,bubbles:true});document.body.dispatchEvent(e);const r=e.defaultPrevented;hud.tasks.close();return r}),true)

// 8) 큰 화면 한 장
await p.setViewportSize({width:1920,height:1080});await p.waitForTimeout(200);await p.evaluate(()=>redraw())
await shot('13_hud_1920',()=>{hud.update(S({day:5,minute:1100,res:{water:9,food:3,parts:5},tank:16,o2:78,storm:{state:'warn'}}),{power:{load:113,budget:120},goalName:'정비고 창고',goalDist:21.3,pin:{left:70,top:46},picked:true})})

// 9) 맥락별 표시 · 글자 위 주사선 없음 · 서체 · 움직임 줄이기 (이 항목들은 이름 거르기 없이만 돈다)
if(!only){
 await p.setViewportSize({width:1280,height:720});await p.waitForTimeout(150)
 // 평소엔 막대(미터)가 숨고, 모자라면 나타난다
 await p.evaluate(()=>{hud.update(S({res:{water:7,food:2,parts:3},o2:76}),{power:{load:50,budget:100}})})
 await p.waitForTimeout(3000)  // 방금 바뀜 표시가 사라질 때까지
 const m=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.hs-cell')].map(c=>[c.className.split(' ')[1].slice(3),+getComputedStyle(c.querySelector('.hs-m')).opacity])))
 const rest=await m()
 assert.ok(Object.values(rest).every(v=>v<.05),'평소엔 막대 숨김 '+JSON.stringify(rest))
 await p.evaluate(()=>{hud.update(S({res:{water:1,food:2,parts:3},o2:76}),{power:{load:50,budget:100}})});await p.waitForTimeout(500)
 const low=await m()
 assert.ok(low.water>.9&&low.food<.05,'모자란 칸만 막대 표시 '+JSON.stringify(low))
 // 같은 값이 바뀌면 잠깐 나타났다가 사라진다
 await p.evaluate(()=>{hud.update(S({res:{water:1,food:2,parts:4},o2:76}),{power:{load:50,budget:100}})});await p.waitForTimeout(500)
 assert.ok((await m()).parts>.9,'바뀐 칸 막대 표시')
 await p.waitForTimeout(3200)
 assert.ok((await m()).parts<.05,'몇 초 뒤 다시 숨김')
 // 글자 위로 주사선이 지나지 않는다: 단말기·덮는 화면의 겹침 그림에 반복 줄무늬가 없다
 const scan=await p.evaluate(()=>{hud.tasks.open(TASKS);const a=getComputedStyle(document.querySelector('.hs-tk'),'::after').backgroundImage;hud.tasks.close()
  hud.dayCard(6,undefined,()=>{});const b=getComputedStyle(document.querySelector('.hs-cover'),'::before').backgroundImage;return {a,b,g:+getComputedStyle(document.body,'::after').opacity}})
 assert.ok(!/repeating/.test(scan.a)&&!/repeating/.test(scan.b),'글자 위 주사선 없음 '+JSON.stringify(scan))
 assert.ok(scan.g<=.05,'전역 주사선 3~5% 이하 '+scan.g)
 await p.keyboard.press('Space');await p.waitForTimeout(500)
 // 한글·숫자 모두 하나의 가족으로 그려진다
 const fam=await p.evaluate(async()=>{await document.fonts.ready;return {sans:document.fonts.check('700 16px "RE Sans"','가나다 123'),num:document.fonts.check('700 30px "RE Num"','0123'),
  tnum:getComputedStyle(document.querySelector('.hs-v')).fontVariantNumeric}})
 assert.ok(fam.sans&&fam.num,'웹폰트 적재 '+JSON.stringify(fam));assert.match(fam.tnum,/tabular/)
 // 위치 표시가 있으면 목표 줄에는 거리를 두지 않는다(같은 거리를 두 번 쓰지 않음)
 await p.evaluate(()=>hud.update(S(),{power:{load:50,budget:100},goalName:'동면 캡슐 07',goalDist:5.5,pin:{left:50,top:50},picked:true}))
 assert.equal(await p.evaluate(()=>!!document.querySelector('.hs-goal em')),false,'핀이 보이면 목표 줄에 거리 없음')
 await p.evaluate(()=>{hud.markerMode='off';hud.update(S(),{power:{load:50,budget:100},goalName:'동면 캡슐 07',goalDist:5.5,pin:{left:50,top:50},picked:true})})
 assert.equal(await p.evaluate(()=>document.querySelector('.hs-goal em')?.textContent),'5.5 m','핀이 없으면 목표 줄에 거리')
 await p.evaluate(()=>{hud.markerMode='picked'})
 // 조작 안내 줄: 처음 12초·첫 입력 8초가 지나면 숨는다(여기까지 키 입력과 시간이 충분히 지났다)
 await p.waitForTimeout(700)
 assert.equal(await p.evaluate(()=>document.getElementById('keys').classList.contains('hs-idle')),true,'익숙해진 뒤 조작 안내 숨김')
 assert.ok(+await p.evaluate(()=>getComputedStyle(document.getElementById('keys')).opacity)<.1)
 // 움직임 줄이기: 정산이 바로 완성된 모습으로 나온다
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>{const x=realSleep();hud.settlement({...x.r,tank:x.tank},()=>{})})
 await p.waitForFunction(()=>document.querySelector('.hs-settle.typed'),null,{timeout:1000})
 const anim=await p.evaluate(()=>getComputedStyle(document.querySelector('.hs-st-row')).animationName)
 assert.equal(anim,'none','움직임 줄이기: 정산 연출 없음')
 await p.mouse.click(640,360);await p.waitForTimeout(100);await p.mouse.click(640,360);await p.waitForTimeout(500)
 await p.emulateMedia({reducedMotion:'no-preference'})
 // 큰 화면 2560×1440: 위험 상태와 정산
 await p.setViewportSize({width:2560,height:1440});await p.waitForTimeout(200);await p.evaluate(()=>redraw())
 await shot('14_hud_2560_low',()=>{hud.vignette(.4);hud.update(S({day:5,minute:1262,res:{water:0,food:0,parts:3},o2:66,hunger:true,storm:{state:'active',left:61}}),{power:{load:96,budget:100},goalName:'생명 유지실 문',goalDist:8.4,pin:{left:62,top:48},picked:true})},900)
 await p.evaluate(()=>{hud.vignette(0);const x=realSleep();hud.settlement({...x.r,tank:x.tank,cond:4,o2delta:x.o2delta},()=>{})})
 await p.waitForFunction(()=>document.querySelector('.hs-settle.typed'),null,{timeout:6000});await p.waitForTimeout(200)
 await p.screenshot({path:`${OUT}/15_settle_2560.jpg`,quality:90}),console.log('찍음 15_settle_2560')
 await p.mouse.click(1280,720)
 await p.waitForTimeout(500)
}

assert.equal(errors.length,0,'페이지 오류 없음')
console.log('검사 모두 통과')
await b.close()
