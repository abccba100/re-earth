// 2장 규칙 테스트 (chapter2.md 12절 1~15). 시간은 인자로만 넘기고 난수는 쓰지 않는다.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,act} from './game.js'
import {
 start2,toChapter2,chapterOf,goal2,act2,why2,tick2,condense,waterNow,
 beanGrowth,sunGrowth,o2,valveStart,valveTick,mix,mixOk,openMix,mixAct,mixHint,restore2,stormClock,FLAGS2
} from './game2.js'
import {inventory2} from './inventory2.js'

const T0=500           // 1장 끝 게임 시각
const OK={ok:true}     // 밸브 조작 성공 증표
const RECIPE=['a','a','b','b','acid','acid','acid']

// 1장 완료 저장
function ch1Done(){
 const s=start()
 for(const k of ['pod','pot','pot','tap','pot','desk','panel'])act(s,k,0)
 for(const k of ['pot','left','right','door'])act(s,k,300)
 s.elapsed=T0
 return s
}
const fresh=()=>toChapter2(ch1Done())
// 한 단계 진행(필요한 준비 포함). 시각 t.
function stepOnce(s,t){
 const [key,,flag]=goal2(s,t)
 if(flag==='nutrient'){openMix(s,t);for(const a of RECIPE)mixAct(s,a,t)}
 return act2(s,key,t,flag==='valve'?OK:undefined)
}
// relamp까지(8단계) 진행. germ = G
const G=T0+10
function toLamp(){
 const s=fresh()
 for(let i=0;i<8;i++)assert.ok(stepOnce(s,i<7?T0:G),'단계 '+i)
 s.elapsed=G
 return s
}
// 폭풍 시작 시각(콩 성장 0.4 = 96초)
const ST=G+96
function inStorm(){const s=toLamp();s.elapsed=ST;tick2(s,ST,0);assert.equal(s.c2.storm,'on');return s}
function closeVents(s,t){for(const k of ['vent1','vent2','vent3'])assert.ok(act2(s,k,t),k)}
const rt=s=>restore2(JSON.stringify(s))

test('1. 순서: 앞 8단계 목표 key가 정해진 순서, 다른 key는 상태를 바꾸지 않는다',()=>{
 const s=fresh()
 const order=['log','tank','valve','mixer','freezer','hydro','sunbed','lamp2']
 for(const [i,k] of order.entries()){
  assert.equal(goal2(s,T0)[0],k)
  const before=JSON.stringify(s)
  for(const other of [...order,'vent1','radio','nope',undefined])if(other!==k)assert.equal(act2(s,other,T0,OK),undefined)
  assert.equal(JSON.stringify(s),before,'단계 '+i)
  assert.ok(stepOnce(s,T0))
  assert.equal(s.c2.step,i+1)
 }
 // 밸브는 조작 성공 증표 없이는 진행되지 않는다
 const v=fresh();stepOnce(v,T0);stepOnce(v,T0)
 assert.equal(act2(v,'valve',T0),undefined)
 assert.equal(act2(v,'valve',T0,{ok:false}),undefined)
 assert.equal(v.c2.step,2)
 // 1장 상태(chapter 1)에는 act2가 아무것도 하지 않는다
 assert.equal(act2({...ch1Done(),c2:start2()},'log',T0),undefined)
})

test('2. 밸브: 천천히 4바퀴면 성공, 한 번에 빨리 돌리면 터져 처음부터·3초 입력 무시, 범위 밖이면 inBand 0',()=>{
 // 키보드 속도(초당 0.8바퀴)로 4바퀴까지 연 뒤 기다리면 성공
 let v=valveStart()
 for(let i=0;i<100&&v.turn<4;i++)v=valveTick(v,Math.min(.04,4-v.turn),.05)
 for(let i=0;i<200&&!v.ok;i++)v=valveTick(v,0,.05)
 assert.equal(v.burst,false);assert.equal(v.ok,true)
 // 한 번에 6바퀴: 물망치로 바로 터지고 처음부터
 const burst=valveTick(valveStart(),6,.05)
 assert.equal(burst.burst,true);assert.equal(burst.ok,false)
 assert.equal(burst.p,1);assert.equal(burst.turn,0);assert.equal(burst.lock,3)
 // 잠금 3초 동안 입력 무시
 let w=burst
 for(let i=0;i<6;i++){w=valveTick(w,.1,.5);assert.equal(w.turn,0,'잠금 중 '+i)}
 assert.equal(w.lock,0);assert.equal(w.ok,false)
 w=valveTick(w,.01,.05);assert.equal(w.turn,.01,'3초 뒤엔 입력이 먹는다')
 // 범위 밖이면 0
 let b={turn:4,p:2.3,inBand:1.5,lock:0,ok:false}
 b=valveTick(b,-4,5)                                   // 목표 0 → 압력이 2.0 아래로
 assert.ok(b.p<2);assert.equal(b.inBand,0)
 // turn은 0~6 (느린 입력)
 assert.equal(valveTick(valveStart(),-3,10).turn,0)
 assert.equal(valveTick({...valveStart(),turn:5.9},.5,1).turn,6)
})

test('3. 양액 계산: 레시피, 산 과다, 물 타기, 확정 조건, 빈 병',()=>{
 let c={...start2(),water:8}
 for(const a of RECIPE)c=mix(c,a)
 assert.equal(c.ec,136);assert.equal(c.ph,610);assert.ok(mixOk(c))
 c=mix(c,'acid')
 assert.equal(c.ph,570);assert.equal(c.ec,138);assert.ok(!mixOk(c))
 const d=mix(c,'water')
 assert.equal(d.ec,Math.round(138*.6));assert.equal(d.ph,570+Math.round((740-570)*.4))
 assert.equal(d.water,7)
 assert.equal(c.water,8,'mix는 원본을 바꾸지 않는다')
 // 빈 병·물 없음은 무시
 const empty={...start2(),doses:{a:0,b:6,acid:8}}
 assert.deepEqual(mix(empty,'a'),empty)
 const dry={...start2(),water:0}
 assert.deepEqual(mix(dry,'water'),dry)
 assert.equal(mixHint({ec:20,ph:740},{ec:50,ph:730},'a'),'A액 · EC +0.30 · pH −0.10')
 // 확정: 목표 밖이면 act2 불가, 안이면 가능
 const s=fresh();stepOnce(s,T0);stepOnce(s,T0);stepOnce(s,T0)
 openMix(s,T0)
 assert.equal(act2(s,'mixer',T0),undefined)
 assert.ok(why2(s,'mixer',T0))
 for(const a of RECIPE)mixAct(s,a,T0)
 assert.ok(act2(s,'mixer',T0));assert.equal(s.c2.nutrient,true)
})

test('4. 기본 물: 양액 모달을 두 번 열어도 4L는 한 번만',()=>{
 const s=fresh();stepOnce(s,T0);stepOnce(s,T0);stepOnce(s,T0)
 assert.equal(s.c2.water,12)
 assert.ok(openMix(s,T0));assert.equal(s.c2.water,8)
 assert.ok(openMix(s,T0));assert.equal(s.c2.water,8)
 // 양액 단계가 아니면 열리지 않는다
 const early=fresh();assert.equal(openMix(early,T0),false);assert.equal(early.c2.mixWater,false)
})

test('5. 물 부족: 1L에서 해바라기 심기 막힘, 60초 뒤 2L면 진행',()=>{
 const s=fresh()
 for(let i=0;i<6;i++)stepOnce(s,T0)
 assert.equal(goal2(s,T0)[2],'sunflower')
 s.c2.water=1;s.c2.waterAt=T0
 assert.equal(act2(s,'sunbed',T0),undefined)
 assert.equal(s.c2.water,1);assert.equal(s.c2.step,6)
 assert.match(why2(s,'sunbed',T0),/물이 1리터 모자랍니다/)
 assert.equal(s.c2.water,1,'why2는 상태를 바꾸지 않는다')
 assert.ok(act2(s,'sunbed',T0+60))
 assert.equal(s.c2.water,0);assert.equal(s.c2.step,7)
})

test('6. 응축수: 12L 상한, 쪼개 불러도(×20 관찰 포함) 같은 게임 시간이면 같은 양',()=>{
 const make=()=>{const s=fresh();for(let i=0;i<4;i++)stepOnce(s,T0);return s}   // 물 8
 const a=make(),b=make()
 condense(a,T0+150)                                       // 한 번에
 for(let t=T0;t<=T0+150;t+=2.5)condense(b,t)             // 잘게(×20이면 프레임당 게임 시간이 클 뿐)
 assert.ok(Math.abs(a.c2.water-10.5)<1e-9);assert.ok(Math.abs(b.c2.water-a.c2.water)<1e-9)
 condense(a,T0+1e6);assert.equal(a.c2.water,12)
 assert.equal(waterNow(a.c2,T0+2e6),12)
 // 밸브 전에는 모이지 않는다
 const c=fresh();condense(c,T0+600);assert.equal(c.c2.water,0)
})

test('7. 폭풍 시작: 0.39 없음, 0.4에서 한 번, 지난 뒤엔 다시 안 옴',()=>{
 const s=toLamp()
 const t39=G+.39*240
 assert.deepEqual(tick2(s,t39,1),[]);assert.equal(s.c2.storm,'none')
 assert.deepEqual(goal2(s,t39),['hydro','작물 관찰 · 시간 보내기'])
 const ev=tick2(s,ST,1)
 assert.equal(ev.length,1);assert.equal(ev[0].type,'storm');assert.equal(s.c2.storm,'on');assert.equal(s.c2.stormLeft,90)
 assert.deepEqual(tick2(s,ST+1,0),[],'두 번 시작하지 않는다')
 closeVents(s,ST+1);assert.equal(s.c2.storm,'over')
 for(const t of [ST+2,G+.4*240,G+1e4])assert.ok(tick2(s,t,1).every(e=>e.type!=='storm'))
 assert.equal(s.c2.storm,'over')
 // 재배등 전에는 성장도 폭풍도 없다
 const early=fresh();tick2(early,T0+1e4,1);assert.equal(early.c2.storm,'none')
})

test('8. 폭풍 타이머: 실제 시간 인자로만 줄고 게임 시간 배속과 무관',()=>{
 const a=inStorm(),b=inStorm()
 for(let i=0;i<10;i++){tick2(a,ST+i*1,1);tick2(b,ST+i*20,1)}   // b는 ×20
 assert.equal(a.c2.stormLeft,80);assert.equal(b.c2.stormLeft,80)
 tick2(a,ST+1e3,0);assert.equal(a.c2.stormLeft,80)
 assert.equal(stormClock(a.c2),'1:20')
 assert.equal(stormClock({stormLeft:71.2}),'1:12')
})

test('9. 폭풍 성공: 90초 안에 v1~v3 → over, 먼지 없음, 씻기 없음',()=>{
 const s=inStorm()
 tick2(s,ST,89)
 closeVents(s,ST)
 assert.equal(s.c2.storm,'over');assert.equal(s.c2.dusted,false);assert.equal(s.c2.step,11)
 assert.deepEqual(tick2(s,ST+5,10),[])
 assert.deepEqual(goal2(s,ST),['hydro','작물 관찰 · 시간 보내기'])
 assert.equal(goal2(s,G+240)[2],'pods')
})

test('10. 폭풍 실패: 시간 초과 → v1~v3, step 11, 먼지, 목표 wash, 씻기 전 절반 속도',()=>{
 const s=inStorm()
 assert.ok(act2(s,'vent1',ST))
 tick2(s,ST,60)
 const ev=tick2(s,ST,30)
 assert.equal(ev[0].type,'stormFail')
 const c=s.c2
 assert.ok(c.v1&&c.v2&&c.v3);assert.equal(c.step,11);assert.equal(c.dusted,true);assert.equal(c.storm,'over')
 assert.equal(goal2(s,ST)[2],'wash')
 assert.equal(act2(s,'vent2',ST),undefined)
 // 씻기 전: 40초에 성장 20초분
 const g0=beanGrowth(c,ST)
 assert.ok(Math.abs(beanGrowth(c,ST+40)-g0-20/240)<1e-9)
 assert.equal(o2(s,ST),Math.round(66+6*g0+3*sunGrowth(c,ST)-4))
 assert.ok(act2(s,'hydro',ST+40));assert.equal(c.washed,true);assert.equal(c.step,11)
 // 씻은 뒤: 정상 속도
 const g1=beanGrowth(c,ST+40)
 assert.ok(Math.abs(beanGrowth(c,ST+80)-g1-40/240)<1e-9)
 assert.notEqual(goal2(s,ST+80)[2],'wash')
 // 물이 모자라면 씻기 막힘
 const d=inStorm();tick2(d,ST,90);d.c2.water=1.5;d.c2.waterAt=ST
 assert.equal(act2(d,'hydro',ST),undefined);assert.equal(d.c2.washed,false)
})

test('11. 폭풍 전 환기창: 눌러도 진행 안 됨, 목표는 관찰',()=>{
 const s=toLamp()
 const before=JSON.stringify(s)
 for(const k of ['vent1','vent2','vent3','hydro'])assert.equal(act2(s,k,G+10),undefined)
 assert.equal(JSON.stringify(s),before)
 assert.deepEqual(goal2(s,G+10),['hydro','작물 관찰 · 시간 보내기'])
})

test('12. 산소 여유량: 수확 시점 ≥70, 70 미만이면 C-4 막힘',()=>{
 const s=inStorm();closeVents(s,ST)
 const H=G+240
 assert.equal(o2(s,H),Math.round(66+6+3*.6))
 assert.ok(o2(s,H)>=70)
 assert.ok(act2(s,'hydro',H))
 assert.ok(act2(s,'freezer',H))
 assert.ok(act2(s,'radio',H))
 assert.equal(s.c2.done,true);assert.equal(s.c2.step,14)
 assert.deepEqual(goal2(s,H),['radio','신호 다시 듣기'])
 assert.equal(act2(s,'radio',H),undefined)
 // 성장이 안 된 상태(조작)로 C-4: 66% → 막힘
 const low=fresh();low.c2={...low.c2,step:12}
 FLAGS2.slice(0,12).forEach(f=>low.c2[f]=true)
 assert.equal(o2(low,T0),66)
 assert.equal(act2(low,'freezer',T0),undefined)
 assert.match(why2(low,'freezer',T0),/70%/)
 // 폭풍 중 −3
 const st=inStorm()
 assert.equal(o2(st,ST),Math.round(66+6*.4+3*96/400-3))
})

test('13. 저장 복구: 정상 그대로, 폭풍 중 남은 시간 유지, 어긋나면 2장 처음(1장 유지)',()=>{
 // 모든 단계 왕복
 const s=fresh()
 for(let i=0;i<=14;i++){
  if(i===8){s.elapsed=ST;tick2(s,ST,0)}
  if(i===11)s.elapsed=G+240
  assert.deepEqual(rt(s),s,'step '+i)
  if(i<14)assert.ok(stepOnce(s,i<7?T0:i<8?G:i<11?ST:G+240),'단계 '+i)
 }
 // 폭풍 중 저장
 const st=inStorm();tick2(st,ST,17.5)
 const r=rt(st)
 assert.equal(r.c2.storm,'on');assert.equal(r.c2.stormLeft,72.5)
 tick2(r,ST,72.5);assert.equal(r.c2.dusted,true,'새로고침해도 타이머는 이어진다')
 // 먼지 실패 후 씻기 전/후 저장
 const f=inStorm();tick2(f,ST,90);assert.deepEqual(rt(f),f)
 act2(f,'hydro',ST+5);f.elapsed=ST+5;assert.deepEqual(rt(f),f)
 // 잘못된 저장들
 const base=toLamp()
 const ch1=JSON.stringify(ch1Done())
 const bad=[
  c=>{c.log=false},                       // 앞 flag 빠짐
  c=>{c.v1=true},                         // 뒤 flag 선점
  c=>{c.water=13},
  c=>{c.water=-1},
  c=>{c.step=4},                          // step 4인데 relamp 등 true
  c=>{c.germ=G+1},                        // germ > elapsed
  c=>{c.germ=null},
  c=>{c.washed=true},                     // washed만 true
  c=>{c.ec=1.5},
  c=>{c.doses={a:7,b:6,acid:8}},
  c=>{c.stormLeft=91},
  c=>{c.storm='over'},
  c=>{c.storm='rain'},
  c=>{c.dusted=true,c.dustAt=G}           // step 8인데 먼지
 ]
 for(const [i,patch] of bad.entries()){
  const x=structuredClone(base);patch(x.c2)
  const out=rt(x)
  assert.equal(out.chapter,2,'case '+i);assert.deepEqual(out.c2,start2(),'case '+i)
  assert.equal(out.done,true);assert.equal(out.step,11);assert.equal(out.elapsed,G)
 }
 // storm 'on'인데 step 4
 const early=fresh();for(let i=0;i<4;i++)stepOnce(early,T0)
 early.c2.storm='on'
 assert.deepEqual(rt(early).c2,start2())
 // c2 없음 / 깨진 c2
 for(const c2 of [undefined,null,'x',[],{}])assert.deepEqual(rt({...base,c2}).c2,start2())
 // 1장 부분이 끝나지 않았으면 1장 처음으로
 const notDone={...base,done:undefined,step:10}
 assert.deepEqual(rt(notDone),{...start(),chapter:1})
 assert.equal(chapterOf(rt(base)),2);assert.equal(JSON.stringify(rt(base).c2),JSON.stringify(base.c2))
 assert.ok(ch1)
})

test('14. 버전 호환: version 1 완료 저장은 그대로 chapter 1, 1장 → 2장 이동',()=>{
 const s1=ch1Done()
 const r=restore2(JSON.stringify(s1))
 assert.deepEqual(r,{...s1,chapter:1})
 assert.equal(chapterOf(r),1)
 assert.deepEqual(restore2('???'),{...start(),chapter:1})
 assert.deepEqual(restore2(null),{...start(),chapter:1})
 // 이동
 const c2=toChapter2(s1)
 assert.equal(c2.version,2);assert.equal(c2.chapter,2);assert.deepEqual(c2.c2,start2())
 assert.equal(c2.elapsed,T0);assert.equal(c2.done,true)
 assert.deepEqual(rt(c2),c2)
 // 1장이 안 끝났으면 이동 불가
 assert.equal(toChapter2(start()),undefined)
 assert.equal(toChapter2({...s1,done:undefined,step:10}),undefined)
 assert.equal(toChapter2(null),undefined)
 // 다른 형식
 assert.deepEqual(restore2(JSON.stringify({version:3,chapter:2})),{...start(),chapter:1})
 assert.deepEqual(restore2(JSON.stringify({...s1,version:2,chapter:1})),{...s1,version:1,chapter:1})
})

test('15. 인벤토리: 단계별 수량과 잠김 문구',()=>{
 const HANGUL=/[가-힣]/
 const get=(s,id)=>inventory2(s).find(i=>i.id===id)
 const s=fresh()
 assert.deepEqual(inventory2(s).map(i=>i.id),['water','bean','sunseed','nutrient','pod','zelkova'])
 for(const item of inventory2(s)){
  assert.deepEqual(Object.keys(item).sort(),['count','description','id','name','status','unit'])
  assert.ok(Number.isInteger(item.count)&&item.count>=0)
  for(const k of ['name','unit','description','status'])if(!(k==='unit'&&item.unit==='L'))assert.match(item[k],HANGUL)  // 물 단위는 설계대로 L
 }
 // 단계 전에는 이름을 숨긴다
 const text=JSON.stringify(inventory2(s))
 for(const hidden of ['콩','해바라기','느티나무','풋콩'])assert.ok(!text.includes(hidden),hidden)
 assert.equal(get(s,'water').count,0)
 stepOnce(s,T0);stepOnce(s,T0);stepOnce(s,T0)                  // valve
 assert.equal(get(s,'water').count,12)
 stepOnce(s,T0)                                                // nutrient (−4)
 assert.equal(get(s,'water').count,8);assert.equal(get(s,'nutrient').count,11)
 stepOnce(s,T0)                                                // vault
 assert.equal(get(s,'bean').count,6);assert.equal(get(s,'sunseed').count,4)
 assert.ok(!JSON.stringify(inventory2(s)).includes('느티나무'))
 stepOnce(s,T0);assert.equal(get(s,'bean').count,2)
 stepOnce(s,T0);assert.equal(get(s,'sunseed').count,2);assert.equal(get(s,'water').count,6)
 stepOnce(s,G);s.elapsed=ST;tick2(s,ST,0);closeVents(s,ST)
 assert.equal(get(s,'pod').count,0)
 s.elapsed=G+240
 assert.equal(get(s,'pod').status,'수확 가능')
 stepOnce(s,s.elapsed);assert.equal(get(s,'pod').count,6)
 assert.equal(get(s,'zelkova').count,0)
 stepOnce(s,s.elapsed);assert.equal(get(s,'zelkova').count,20)
 // 상태를 바꾸지 않는다
 const before=JSON.stringify(s);inventory2(s);assert.equal(JSON.stringify(s),before)
})

test('총 플레이 시간(playTime)은 2장으로 넘어가도, 저장을 다시 읽어도 유지된다', () => {
 const s1={version:1,step:11,elapsed:420,seeds:true,soil:true,seed:true,can:true,water:true,fuse:true,power:true,planted:10,harvest:true,left:true,right:true,done:true,playTime:512.5}
 const s2=toChapter2(s1)
 assert.equal(s2.playTime,512.5)
 const back=restore2(JSON.stringify({...s2,playTime:900}))
 assert.equal(back.chapter,2)
 assert.equal(back.playTime,900)
})
