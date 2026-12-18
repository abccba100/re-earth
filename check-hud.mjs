// S 데모 HUD 확인: 개발 서버 위에 확인용 페이지(아래 PAGE, 파일 없이 가로채기로 제공)를 열어
// 하루 HUD·할 수 있는 일·날짜 카드·정산·비네트를 찍고, 키보드·콜백 동작을 검사한다.
// 실행: npx vite --host 127.0.0.1 --port 5191 --strictPort 를 띄운 뒤 GAME_URL=http://127.0.0.1:5191 node check-hud.mjs [이름 거르기]
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const PAGE_URL=(process.env.GAME_URL||'http://127.0.0.1:5191')+'/check-hud.html'
const OUT=process.env.OUT||'/private/tmp/claude-501/s/615214317422/scratchpad/hud'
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
window.hud=createHud({getTasks:()=>window.TASKS,onPick:it=>window.picks.push(it.id)})
window.H={dateFor,clockText,settlementLines,resourceLevels}
window.S=(o={})=>({version:4,day:3,minute:872,res:{water:7,food:2,parts:3},tank:12,o2:76,crops:[],zones:{},up:{lamp:1,cond:1,battery:1,torch:1},circ:{},flags:{},hunger:false,storm:{state:'none',left:90},...o,res:{water:7,food:2,parts:3,...(o.res||{})}})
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
 lines:H.settlementLines({day:3,water:10,food:1,o2:74,hunger:false,grown:[{kind:'tomato',growth:.67},{kind:'bean',growth:1}],tank:12,gain:4}),
 lv:H.resourceLevels({res:{water:1,food:0},o2:58},{load:95,budget:100})
}))
assert.equal(pure.d1,'2314.04.17');assert.equal(pure.d4,'2314.04.20');assert.equal(pure.d15,'2314.05.01')
assert.equal(pure.c1,'14:32');assert.equal(pure.c2,'06:00');assert.equal(pure.c3,'24:00')
assert.ok(pure.lines.length<=5)
assert.ok(pure.lines.every(l=>!/!/.test(l.t)),'느낌표 금지')
assert.deepEqual(pure.lv,{water:'low',power:'low',o2:'crit',food:'low',parts:''})
console.log('순수 계산 통과',pure.lines.map(l=>l.t).join(' | '))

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
 await up({day:5,minute:1250,res:{water:1,food:0,parts:1},o2:66,hunger:true,storm:{state:'on',left:72}},{power:{load:96,budget:100},goalName:'생명 유지실 문',goalDist:8.4,pin:{left:62,top:48},picked:true})
 await p.waitForTimeout(1600)
}
await shot('04_hud_low',()=>{hud.vignette(.4);hud.update(S({day:5,minute:1262,res:{water:1,food:0,parts:3},o2:66,hunger:true,storm:{state:'on',left:61}}),{power:{load:96,budget:100},goalName:'생명 유지실 문',goalDist:8.4,pin:{left:62,top:48},picked:true,caption:''})},450)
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

// 7) 하루 정산: 타자 중간 · 다 찍힌 모습, 끝나면 onDone
const R={day:3,water:10,food:1,o2:74,hunger:false,grown:[{kind:'tomato',growth:.67},{kind:'bean',growth:.25},{kind:'zelkova',growth:1}],tank:12,gain:4}
await p.evaluate(R=>{window.stDone=0;hud.settlement(R,()=>window.stDone++)},R)
await p.waitForTimeout(1500)
if(!only||'10'.includes(only))await p.screenshot({path:`${OUT}/10_settle_typing.jpg`,quality:90}),console.log('찍음 10_settle_typing')
await p.waitForFunction(()=>document.querySelector('.hs-settle.typed'),null,{timeout:6000})
await p.waitForTimeout(200)
if(!only||'11'.includes(only))await p.screenshot({path:`${OUT}/11_settle_done.jpg`,quality:90}),console.log('찍음 11_settle_done')
const t0=Date.now()
await p.waitForFunction(()=>window.stDone===1,null,{timeout:5000})
console.log('정산 다 찍힌 뒤 닫힘까지',Date.now()-t0,'ms')
// 허기 정산 + 클릭 두 번으로 건너뛰기
await p.evaluate(()=>hud.settlement({day:6,water:3,food:0,o2:63,hunger:true,grown:[],tank:16},()=>window.stDone++))
await p.waitForTimeout(400)
await p.mouse.click(640,360);await p.waitForTimeout(250)
if(!only||'12'.includes(only))await p.screenshot({path:`${OUT}/12_settle_hunger.jpg`,quality:90}),console.log('찍음 12_settle_hunger')
await p.mouse.click(640,360)
await p.waitForFunction(()=>window.stDone===2,null,{timeout:1500})

// 8) 큰 화면 한 장
await p.setViewportSize({width:1920,height:1080});await p.waitForTimeout(200);await p.evaluate(()=>redraw())
await shot('13_hud_1920',()=>{hud.update(S({day:4,minute:1100,res:{water:9,food:3,parts:5},tank:16,o2:78}),{power:{load:113,budget:120},goalName:'정비고 창고',goalDist:21.3,pin:{left:70,top:46},picked:true})})

assert.equal(errors.length,0,'페이지 오류 없음')
console.log('검사 모두 통과')
await b.close()
