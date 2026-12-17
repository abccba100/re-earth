// 2장 「작은 온실 — 물길」 규칙. 순수 함수만 둔다(DOM·Three 없음).
// 시간은 인자로 받는다: t = 게임 시간(s.elapsed, ×20 관찰 반영), real = 실제 초(폭풍 타이머 전용).
import {restore} from './game.js'

export const steps2=[
 ['log','입구의 정비 일지 읽기','log','정비 책임자 도강현의 일지예요. 마지막 장이 2196년 11월입니다. 기록 보관함(J)에 옮겨 두었어요.'],
 ['tank','양액 탱크 수위 확인','tank','수위 0%. 2241년에 제가 주 급수관을 잠갔습니다. 그때는 물을 다른 데 써야 했어요. 오른쪽 벽 밸브를 열어 주세요.'],
 ['valve','주 급수 밸브 열기','valve','압력 2.3바, 안정. 탱크 차는 소리 들리시죠. 12리터입니다. 오늘 쓸 수 있는 물은 이게 전부예요.'],
 ['mixer','양액 배합하기','nutrient','EC와 pH 모두 목표 범위. 한이솔 박사 메모에 적힌 값과 거의 같네요.'],
 ['freezer','종자 냉동고에서 새 씨앗 꺼내기','vault','B-2 칸, 콩 여섯 알과 해바라기 네 알. 영하 18도를 127년 동안 지켰습니다. 문 안쪽에 메모가 붙어 있었어요.'],
 ['hydro','수경 재배대에 콩 심기','beans','콩 네 알을 암면 블록에 꽂았습니다. 흙 없이 양액만으로 자라요. 뿌리가 물을 직접 마십니다.'],
 ['sunbed','마른 흙을 부수고 해바라기 심기','sunflower','흙이 127년 동안 돌처럼 굳어 있었네요. 물 2리터로 겨우 풀렸습니다. 그런데 이 줄 재배등이 계속 깜빡여요.'],
 ['lamp2','끝 칸 재배등 관을 옮겨 끼우기','relamp','빛이 고르게 들어갑니다. 빈 화분 위에서 켜져 있던 관이었어요. 빛은 필요한 곳에 있어야죠.'],
 ['vent1','오른쪽 환기창 닫기','v1','하나. 바깥 풍속 초속 31미터.'],
 ['vent2','왼쪽 환기창 닫기','v2','둘. 유리에 모래 부딪히는 소리, 들리시죠.'],
 ['vent3','입구 쪽 환기창 닫기','v3','전부 닫혔습니다. 이 온실은 2203년 폭풍도 버텼어요. 오늘도 버틸 겁니다.'],
 ['hydro','풋콩 수확하기','pods','꼬투리 여섯 개. 단백질이에요. 그리고 콩 뿌리에 작은 혹이 생겼어요. 흙에 질소를 넣어 주는 균입니다. 127년 만에 처음 보는 미생물이에요.'],
 ['freezer','냉동고 C-4 칸 열기','zelkova','온실 산소 여유량이 70%를 넘어서 잠금이 풀렸습니다. 느티나무 씨앗 스무 알. 그리고 녹음 테이프가 하나 있어요. 틀어 볼게요.'],
 ['radio','통신 콘솔 확인하기','done','짧은 신호 넷, 11분마다 반복됩니다. 발신 위치는 벙커 목록에 없어요. 지표면입니다.']
]
export const FLAGS2=steps2.map(r=>r[2])
const WATCH=['hydro','작물 관찰 · 시간 보내기']
const WASH=['hydro','잎에 앉은 먼지 씻어 내기','wash','잎이 다시 숨을 쉽니다. 물 2리터를 썼어요. 이 정도면 싼 값이죠.']
export const LINES2={
 storm:'경보. 남서쪽에서 먼지 폭풍이 다가옵니다. 환기창 세 개를 90초 안에 닫아 주세요. 레버는 양쪽 벽과 입구 쪽에 있어요.',
 stormFail:'늦었습니다. 비상 셔터를 내렸지만 먼지가 조금 들어왔어요. 괜찮아요, 잎을 씻어 내면 됩니다.',
 burst:'안전 밸브가 열렸어요. 배관이 127년 묵었습니다. 천천히요.',
 noMixWater:'물이 모이면 다시 묽힐 수 있어요.'
}
// 길게 누르기(ms). 0 = 짧게. valve·nutrient·done은 조작 모드/모달.
export const HOLD2={log:0,tank:0,valve:0,nutrient:0,vault:0,beans:620,sunflower:1050,relamp:1050,v1:620,v2:620,v3:620,wash:620,pods:620,zelkova:0,done:0}
export const REWARD2={log:'기록 J-02',valve:'물 12 L',nutrient:'양액 완성',vault:'콩 6 · 해바라기 4',beans:'파종 완료',sunflower:'파종 완료 · 물 −2 L',relamp:'재배등 복구',v1:'환기창 닫힘',v2:'환기창 닫힘',v3:'환기창 닫힘',wash:'잎 세척 · 물 −2 L',pods:'풋콩 6',zelkova:'느티나무 씨앗 20 · 기록 J-04'}

const TANK=12,COND=60,STORM=90,BEAN=240,SUN=400
const DOSES={a:6,b:6,acid:8}
const cost={sunflower:2,wash:2}

export const start2=()=>({
 step:0,water:0,waterAt:0,mixWater:false,ec:20,ph:740,doses:{...DOSES},
 germ:null,storm:'none',stormLeft:STORM,dusted:false,washed:false,dustAt:null,washAt:null,
 ...Object.fromEntries(FLAGS2.map(f=>[f,false]))
})

// 1장 완료 저장(version 1, done) → 2장 시작 상태. 아니면 undefined.
export function toChapter2(s1){
 const r=restore(JSON.stringify(s1??null))
 if(!r.done)return
 return {...r,version:2,chapter:2,c2:start2()}
}
export const chapterOf=s=>s?.version===2&&s.chapter===2?2:1

// ── 물 ──
// 응축수: 밸브를 연 뒤 게임 시간 60초마다 +1L, 최대 12L. 쪼개서 불러도 결과가 같다.
export const waterNow=(c,t)=>c.valve?Math.min(TANK,c.water+Math.max(0,t-c.waterAt)/COND):c.water
export function condense(s,t){
 const c=s.c2
 if(!c.valve)return c.water
 c.water=waterNow(c,t);c.waterAt=Math.max(c.waterAt,t)
 return c.water
}

// ── 성장 ──
// 재배등 복구(germ)부터 흐른 '유효 시간'. 먼지 묻은 동안(dustAt~washAt)은 절반 속도.
export function growTime(c,t){
 if(c?.germ==null)return 0
 const d=c.dustAt??Infinity,w=c.washAt??Infinity
 const full1=Math.max(0,Math.min(t,d)-c.germ)
 const half=Math.max(0,Math.min(t,w)-Math.max(c.germ,d))/2
 const full2=Math.max(0,t-Math.max(c.germ,w))
 return full1+half+full2
}
const clamp01=v=>Math.max(0,Math.min(1,v))
export const beanGrowth=(c,t)=>clamp01(growTime(c,t)/BEAN)
// 해바라기는 콩보다 느리다(콩 수확 시 0.6). 2장에선 꽃이 피지 않는다.
export const sunGrowth=(c,t)=>clamp01(growTime(c,t)/SUN)
// 산소 여유량(%) = 66 + 6×콩 + 3×해바라기 − 폭풍 중 3 − 먼지 4
export function o2(s,t){
 const c=s.c2
 return Math.round(66+6*beanGrowth(c,t)+3*sunGrowth(c,t)-(c.storm==='on'?3:0)-(c.dusted&&!c.washed?4:0))
}

// ── 목표와 행동 ──
export function goal2(s,t){
 const c=s.c2
 if(c.done)return ['radio','신호 다시 듣기']
 if(c.step>=8&&c.step<=10&&c.storm!=='on')return WATCH
 if(c.step===11&&c.dusted&&!c.washed)return WASH
 if(c.step===11&&beanGrowth(c,t)<1)return WATCH
 return steps2[c.step]
}
// 막힌 이유(EVO 대사). 막히지 않으면 ''.
export function why2(s,key,t){
 const [target,,flag]=goal2(s,t)
 if(!flag||target!==key)return ''
 const need=cost[flag]
 if(need){
  const lack=Math.ceil(need-waterNow(s.c2,t)-1e-9)
  if(lack>0)return '물이 '+lack+'리터 모자랍니다. 응축수가 모이려면 '+lack+'분쯤 걸려요. 작물을 보면서 기다려 주세요.'
 }
 if(flag==='zelkova'&&o2(s,t)<70)return 'C-4 칸은 산소 여유량 70% 이상에서만 열립니다. 지금 '+o2(s,t)+'%예요.'
 if(flag==='nutrient'&&!mixOk(s.c2))return 'EC 1.2~1.6, pH 5.8~6.4에 맞춰 주세요.'
 return ''
}
// key 대상에 행동. 진행되면 완료 대사, 아니면 undefined(상태 그대로).
// proof: valve 단계에서는 valveTick 결과(ok:true)가 있어야 한다.
export function act2(s,key,t,proof){
 const c=s.c2
 if(chapterOf(s)!==2||!c)return
 const [target,,flag,line]=goal2(s,t)
 if(!flag||target!==key)return
 condense(s,t)
 if(flag==='valve'&&!proof?.ok)return
 if(flag==='nutrient'&&!(c.mixWater&&mixOk(c)))return
 if(cost[flag]&&c.water<cost[flag])return
 if(/^v\d$/.test(flag)&&!(c.storm==='on'&&c.stormLeft>0))return
 if(flag==='pods'&&beanGrowth(c,t)<1)return
 if(flag==='zelkova'&&o2(s,t)<70)return
 if(cost[flag])c.water-=cost[flag]
 if(flag==='wash'){c.washed=true;c.washAt=t;return line}
 c[flag]=true;c.step++
 if(flag==='valve'){c.water=TANK;c.waterAt=t}
 if(flag==='relamp')c.germ=t
 if(flag==='v3')c.storm='over'
 return line
}

// 매 프레임: 응축수, 폭풍 시작·타이머·실패. t=게임 시간, real=이번 프레임 실제 초.
// 돌려주는 사건: [{type:'storm'|'stormFail',line}]
export function tick2(s,t,real=0){
 const c=s.c2,ev=[]
 if(chapterOf(s)!==2||!c)return ev
 condense(s,t)
 if(c.storm==='none'&&c.step===8&&beanGrowth(c,t)>=.4){
  c.storm='on';c.stormLeft=STORM;ev.push({type:'storm',line:LINES2.storm})
 }else if(c.storm==='on'){
  c.stormLeft=Math.max(0,c.stormLeft-Math.max(0,real))
  if(c.stormLeft<=0){
   c.v1=c.v2=c.v3=true;c.step=11;c.storm='over';c.dusted=true;c.dustAt=t
   ev.push({type:'stormFail',line:LINES2.stormFail})
  }
 }
 return ev
}
// HUD용 남은 시간 'm:ss'
export const stormClock=c=>{const n=Math.ceil(c.stormLeft);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}

// ── 밸브 (5절) ──
// v={turn,p,inBand,lock}, input=이번 틱에 돌린 바퀴 수(+연다/−잠근다), dt=초
export const VALVE={keyRate:.8,mousePx:400,max:6,perTurn:.6,lag:1.5,burstAt:3,lo:2,hi:2.6,need:2,lock:3}
export const valveStart=()=>({turn:0,p:0,inBand:0,lock:0,ok:false,burst:false})
export function valveTick(v,input,dt){
 const n={...v,burst:false}
 if(n.ok)return n
 const rate=dt>0?Math.abs(input||0)/dt:0
 const locked=n.lock>0
 if(locked)n.lock=Math.max(0,n.lock-dt)
 else n.turn=Math.max(0,Math.min(VALVE.max,n.turn+(input||0)))
 const target=n.turn*VALVE.perTurn
 n.p+=(target-n.p)*(1-Math.exp(-dt/VALVE.lag))
 // 물망치: 초당 1바퀴보다 빨리 돌리면 압력이 덧붙어 튄다(valve.js와 같은 규칙)
 if(!locked&&rate>1)n.p+=(rate-1)*.9*dt
 // 터지면 처음부터 다시
 if(n.p>VALVE.burstAt){n.p=1;n.turn=0;n.lock=VALVE.lock;n.inBand=0;n.burst=true;return n}
 n.inBand=n.p>=VALVE.lo&&n.p<=VALVE.hi?n.inBand+dt:0
 if(n.inBand>=VALVE.need)n.ok=true
 return n
}

// ── 양액 (6절) ── 정수: EC×100, pH×100
export const MIX={a:[30,-10],b:[25,5],acid:[2,-40]}
export const mixOk=c=>c.ec>=120&&c.ec<=160&&c.ph>=580&&c.ph<=640
// 순수: 새 c2를 돌려준다. 병이 비었거나 물이 없으면 그대로(같은 값의 사본).
export function mix(c,action){
 const n={...c,doses:{...c.doses}}
 if(MIX[action]){
  if(!(n.doses[action]>0))return n
  n.doses[action]--;n.ec+=MIX[action][0];n.ph+=MIX[action][1]
 }else if(action==='water'){
  if(!(n.water>=1))return n
  n.water-=1;n.ec=Math.round(n.ec*.6);n.ph=n.ph+Math.round((740-n.ph)*.4)
 }
 return n
}
// 모달을 열 때: 처음 한 번만 탱크에서 4L. 물이 모자라면 false.
export function openMix(s,t){
 const c=s.c2
 if(goal2(s,t)[2]!=='nutrient')return false
 condense(s,t)
 if(c.mixWater)return true
 if(c.water<4)return false
 c.water-=4;c.mixWater=true
 return true
}
// 모달 버튼: 응축수 반영 후 mix 적용. 값이 바뀌었으면 true.
export function mixAct(s,action,t){
 if(goal2(s,t)[2]!=='nutrient'||!s.c2.mixWater)return false
 condense(s,t)
 const before=JSON.stringify(s.c2)
 s.c2=mix(s.c2,action)
 return JSON.stringify(s.c2)!==before
}
// 힌트 줄: 'A액 · EC +0.30 · pH −0.10'
export function mixHint(before,after,action){
 const name={a:'A액',b:'B액',acid:'산',water:'물 타기'}[action]||action
 const f=v=>(v<0?'−':'+')+(Math.abs(v)/100).toFixed(2)
 return name+' · EC '+f(after.ec-before.ec)+' · pH '+f(after.ph-before.ph)
}

// ── 저장 ──
const int=v=>Number.isInteger(v)
const fin=v=>Number.isFinite(v)
const bool=v=>v===true||v===false
function validC2(c,t){
 if(!c||typeof c!=='object')return false
 if(!int(c.step)||c.step<0||c.step>14)return false
 if(!FLAGS2.every((f,i)=>i<c.step?c[f]===true:(c[f]===false||c[f]===undefined)))return false
 if(!fin(c.water)||c.water<0||c.water>TANK||!fin(c.waterAt)||c.waterAt<0||c.waterAt>t)return false
 if(!c.valve&&c.water!==0)return false
 if(!bool(c.mixWater)||(c.nutrient&&!c.mixWater)||(!c.valve&&c.mixWater))return false
 if(!int(c.ec)||!int(c.ph)||!c.doses||typeof c.doses!=='object')return false
 if(!Object.keys(DOSES).every(k=>int(c.doses[k])&&c.doses[k]>=0&&c.doses[k]<=DOSES[k]))return false
 if(c.nutrient&&!mixOk(c))return false
 if(c.relamp?!(fin(c.germ)&&c.germ>=0&&c.germ<=t):c.germ!==null)return false
 const ok={none:c.step<=8,on:c.step>=8&&c.step<=10,over:c.step>=11}[c.storm]
 if(!ok||(c.step>=9&&c.step<=10&&c.storm!=='on'))return false
 if(!fin(c.stormLeft)||c.stormLeft<0||c.stormLeft>STORM)return false
 if(!bool(c.dusted)||!bool(c.washed)||(c.washed&&!c.dusted)||(c.dusted&&c.step<11))return false
 if(c.dusted?!(fin(c.dustAt)&&c.dustAt>=c.germ&&c.dustAt<=t):c.dustAt!==null)return false
 if(c.washed?!(fin(c.washAt)&&c.washAt>=c.dustAt&&c.washAt<=t):c.washAt!==null)return false
 if(c.pods&&(beanGrowth(c,t)<1||(c.dusted&&!c.washed)))return false
 if(c.zelkova&&o2({c2:c},t)<70)return false
 return true
}
// 문자열 → 상태. version 1은 1장 규칙대로(chapter:1). version 2는 1장 완료 + c2 검사.
// c2만 잘못되면 2장 처음으로(1장 진행 유지). 1장 부분이 잘못되면 1장 처음으로.
export function restore2(str){
 let s
 try{s=JSON.parse(str)}catch{}
 if(s?.version===2&&s.chapter===2){
  const {c2,chapter,version,...ch1}=s
  const r=restore(JSON.stringify({...ch1,version:1}))
  if(!r.done||r.step!==11)return {...restore(''),chapter:1}
  const c={...c2??{}}
  const keep=validC2(c,r.elapsed)
  return {...r,version:2,chapter:2,c2:keep?c:start2()}
 }
 // version 2인데 chapter 1이면 1장 필드만 본다
 const v1=s?.version===1?str:s?.version===2&&s.chapter===1?JSON.stringify({...s,version:1}):''
 const r=restore(v1)
 delete r.c2
 return {...r,version:1,chapter:1}
}
