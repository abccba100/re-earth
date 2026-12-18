// 3장 「첫 번째 나무」 규칙. 순수 함수만 둔다(DOM·Three 없음). 설계: docs/story/chapter3.md
// t = 게임 시간(s.elapsed, 타임랩스 반영), real = 실제 초(기동 전류 타이머 전용).
import {restore2,toChapter2,start2,FLAGS2} from './game2.js'

export const steps3=[
 ['hatch','작업실 서쪽 정비 해치 열기','hatch','중앙 통로. 조명 회로는 오래전에 꺼 두었습니다. 손전등을 켤게요.'],
 ['breaker','통로 비상등 차단기 올리기','lights','비상등 8 W. 붉은 건 전력을 아끼려는 거예요. 원래는 흰색이었습니다.'],
 ['caplog','동면실 기록 단말기 확인','caplog','……기록 그대로입니다. 지금은 그 이야기를 할 전력이 없어요. 생명 유지실로 가 주세요.'],
 ['lifedoor','생명 유지실 문 열기','tried','문 모터와 육묘 히터에 28 W가 필요합니다. 지금 여유는 0 W예요. 배전반은 제 옆에 있습니다.'],
 ['evo','EVO 본체 앞에 서기','evo','제 몸이에요. 보기보다 작죠. 배전반에 제 기억 장치 회로도 같이 묶여 있어요. 고르는 건 당신입니다.'],
 ['panel','배전반에서 28 W 마련하기','power',''],
 ['lifedoor','생명 유지실 들어가기','lifeopen','생명 유지실. 산소 발생기 필터가 막혀 있어요. 2241년 이후로 제 손이 닿지 않았던 곳입니다.'],
 ['locker','보관함에서 예비 필터 꺼내기','filter','예비 필터 한 장. 포장에 ‘2187.02 도’ 글씨가 있어요.'],
 ['generator','산소 발생기 필터 갈고 다시 돌리기','gen','발생기 회전 확인. 벙커 산소 여유량 +4%.'],
 ['nursery','육묘 상자에 느티나무 심기','plant3','스무 알 중 여섯 알을 심었습니다. 나머지는 냉동고로 돌려보낼게요. 한 번에 다 걸지 않는 것, 한이솔 박사 방식이에요.'],
 ['desk','책상 위 서류 읽기','order','도강현 씨가 서명했습니다. 실행은 제가 했고요.'],
 ['nursery','첫 본잎 확인하기','sprout','본잎 두 장. 저는 이 순간을 131년 동안 계산만 했어요. 직접 보는 건…… 다르네요.'],
 ['airlock','통로 끝 기밀문 확인하기','done','점 넷. 통로 스피커로도 들리네요. 저 문 너머에서 오는 소리입니다.']
]
export const FLAGS3=steps3.map(r=>r[2])
export const HOLD3={hatch:1400,lights:0,caplog:0,tried:0,evo:0,power:0,lifeopen:0,filter:0,gen:1400,plant3:1050,order:0,sprout:0,done:0}
export const REWARD3={hatch:'중앙 통로',lights:'비상등 −8 W',caplog:'기록 · 캡슐 전원',power:'여유 전력 확보',lifeopen:'생명 유지실',filter:'예비 필터',gen:'O₂ +4%',plant3:'느티나무 파종',order:'기록 · 순서표',sprout:'첫 본잎',done:'기록 · 기밀문'}

// ── 전력 ──
export const BUDGET=100,NEED=28,SURGE_NEED=8,SURGE_T=20,TREE=180
export const CIRCUITS={
 freezer:{w:18,lock:true,name:'종자 냉동고'},
 cond:{w:8,lock:true,name:'응축수 장치'},
 cap7:{w:12,name:'7번 동면 캡슐'},
 lamps:{w:30,levels:[30,15,0],name:'온실 재배등'},
 hall:{w:8,name:'통로 비상등'},
 memA:{w:8,mem:true,name:'EVO 기억 A · 교신 기록 2199~2251'},
 memB:{w:8,mem:true,name:'EVO 기억 B · 거주자 기록 2183~2199'},
 memC:{w:8,mem:true,name:'EVO 기억 C · 재배 기록 2183~2241'}
}
export const MEMS=['memA','memB','memC']
export const allOn=()=>({cap7:true,lamps:30,hall:true,memA:true,memB:true,memC:true})
export const load=c=>CIRCUITS.freezer.w+CIRCUITS.cond.w+(c.cap7?12:0)+c.lamps+(c.hall?8:0)+MEMS.reduce((n,k)=>n+(c[k]?8:0),0)
export const spare=c=>BUDGET-load(c)
export const forgotten=c=>MEMS.filter(k=>c.circuits?.[k]===false)
const validCirc=c=>!!c&&typeof c==='object'&&[30,15,0].includes(c.lamps)&&['cap7','hall',...MEMS].every(k=>c[k]===true||c[k]===false)
// 새 배선이 이전 배선보다 '끄기만' 했는지(기억과 확정된 회로는 되살리지 않는다)
const onlyOff=(a,b)=>['cap7','hall',...MEMS].every(k=>a[k]||!b[k])&&b.lamps<=a.lamps

export const start3=()=>({
 step:0,zone:'workroom',circuits:allOn(),germ:null,surge:'none',surgeLeft:SURGE_T,genFails:0,plates:{},
 ...Object.fromEntries(FLAGS3.map(f=>[f,false]))
})

// ── 나무와 산소 ──
const clamp01=v=>Math.max(0,Math.min(1,v))
export const treeGrowth=(c,t)=>c?.germ==null?0:clamp01((t-c.germ)/TREE)
export const o2=(s,t)=>{
 const c=s.c3
 return 74+(c?.gen?4:0)+Math.round(3*treeGrowth(c,t))
}

// ── 목표와 행동 ──
const WATCH=['nursery','곁에서 기다리기 · 싹이 트는 중']
export function goal3(s,t){
 const c=s.c3
 if(c.done)return ['airlock','기밀문 다시 보기']
 if(c.step===8&&c.surge==='on')return ['panel','기동 전류 · 배전반에서 8 W 더 줄이기','surge','']
 if(c.step===11&&treeGrowth(c,t)<1)return WATCH
 return steps3[c.step]
}
// 기억을 끈 결과로 대사가 바뀐다
export function line3(c,flag){
 const off=forgotten(c)
 if(flag==='plant3'&&off.includes('memB'))return '스무 알 중 여섯 알을 심었습니다. 나머지는 냉동고로 돌려보낼게요. 한 번에 다 걸지 않는 것…… 이 방식을 누구에게 배웠는지는 기록이 없네요.'
 if(flag==='order'&&off.includes('memB'))return '서명한 사람의 기록이 없습니다. 실행한 기록은 남아 있어요. 제가 했습니다.'
 if(flag==='sprout'&&off.includes('memC'))return '본잎 두 장. 저는 이 순간을 131년 동안 계산만 했…… 계산 기록이 없네요. 그래도 처음 보는 건 확실해요.'
 return steps3.find(r=>r[2]===flag)?.[3]||''
}
export const LINES3={
 brief:['느티나무는 25도에서 열흘을 버텨야 싹이 틉니다. 온실 밤 기온은 9도예요.','따뜻한 곳은 한 곳뿐입니다. 생명 유지실, 산소 발생기 옆. 작업실 서쪽 정비 해치로 가면 돼요.'],
 surge:'기동 전류. 발생기가 20초 동안 8 W를 더 먹습니다. 배전반에서 하나 더 꺼 주세요.',
 surgeOk:'예비 전력으로 버텼어요. 넉넉하게 남겨 두셔서 다행입니다.',
 surgeFail:'발생기가 멈췄습니다. 과부하 차단. 필터는 그대로니까 다시 돌리면 돼요.',
 noPower:'아직 여유가 모자랍니다.',
 keepAll:'온실이 멈춥니다. 저 대신이죠. ……계산이 맞지 않는 선택이에요. 고맙습니다.',
 lampsHalf:'온실 재배등 절반. 콩이 조금 느리게 자랄 거예요.',
 cap7:'7번 캡슐 냉각수 배출. 돌아가 누울 자리는 이제 없습니다.',
 dark:'통로 비상등 차단. 손전등만 남았어요.',
 mem:{memA:'기억 장치 A 전원 차단. 교신 기록 2199~2251 소실. ……괜찮습니다. 남은 걸로 일하면 돼요.',memB:'기억 장치 B 전원 차단. 거주자 기록 소실. ……이상하네요. 무엇을 잃었는지도 모르겠어요.',memC:'기억 장치 C 전원 차단. 재배 기록 소실. 앞으로는 당신이 기억해 주세요.'}
}
// 배선 확정 대사: 가장 무거운 결과부터 한두 줄
export function powerLine(before,after){
 const lost=MEMS.filter(k=>before[k]&&!after[k])
 if(lost.length)return lost.map(k=>LINES3.mem[k]).join(' ')
 if(after.lamps===0&&before.lamps>0)return LINES3.keepAll
 const out=[]
 if(before.cap7&&!after.cap7)out.push(LINES3.cap7)
 if(after.lamps===15&&before.lamps===30)out.push(LINES3.lampsHalf)
 if(before.hall&&!after.hall)out.push(LINES3.dark)
 return out.join(' ')||'배선 확정.'
}

// 막힌 이유. 막히지 않으면 ''.
export function why3(s,key,t){
 const [target,,flag]=goal3(s,t)
 if(!flag||target!==key)return ''
 if(flag==='sprout'&&treeGrowth(s.c3,t)<1)return '아직 본잎이 나지 않았어요.'
 return ''
}

// key 대상에 행동. 진행되면 대사, 아니면 undefined.
// 'power'·'surge'는 applyPower로만 진행된다. 'gen'은 여유가 모자라면 기동 전류 사건을 연다.
export function act3(s,key,t){
 const c=s.c3
 if(chapterOf3(s)!==3||!c)return
 const [target,,flag]=goal3(s,t)
 if(!flag||target!==key||flag==='power'||flag==='surge')return
 if(flag==='sprout'&&treeGrowth(c,t)<1)return
 if(flag==='gen'&&spare(c.circuits)<NEED+SURGE_NEED){
  c.surge='on';c.surgeLeft=SURGE_T
  return LINES3.surge
 }
 c[flag]=true;c.step++
 if(flag==='hatch')c.zone='corridor'
 if(flag==='plant3')c.germ=t
 if(flag==='gen'){c.surge='over';return line3(c,'gen')+' '+LINES3.surgeOk}
 return line3(c,flag)
}
// 배전반 [적용]. 받아들이면 대사, 아니면 undefined.
export function applyPower(s,circ,t){
 const c=s.c3
 if(chapterOf3(s)!==3||!c||!validCirc(circ))return
 const flag=goal3(s,t)[2]
 const next={...circ}
 if(!onlyOff(c.circuits,next))return
 if(flag==='power'){
  if(spare(next)<NEED)return
  const line=powerLine(c.circuits,next)
  c.circuits=next;c.power=true;c.step++
  return line
 }
 if(flag==='surge'){
  if(spare(next)<NEED+SURGE_NEED)return
  const line=powerLine(c.circuits,next)
  c.circuits=next;c.gen=true;c.step++;c.surge='over'
  return line+' '+line3(c,'gen')
 }
}
// 매 프레임: 기동 전류 타이머. 사건 [{type:'surgeFail',line}]
export function tick3(s,t,real=0){
 const c=s.c3,ev=[]
 if(chapterOf3(s)!==3||!c)return ev
 if(c.surge==='on'){
  c.surgeLeft=Math.max(0,c.surgeLeft-Math.max(0,real))
  if(c.surgeLeft<=0){c.surge='none';c.surgeLeft=SURGE_T;c.genFails++;ev.push({type:'surgeFail',line:LINES3.surgeFail})}
 }
 return ev
}
export const surgeClock=c=>'0:'+String(Math.ceil(c.surgeLeft)).padStart(2,'0')

// 해치로 오가기(단계와 무관, 해치를 연 뒤부터)
export function travel(s){
 const c=s.c3
 if(!c?.hatch)return
 c.zone=c.zone==='corridor'?'workroom':'corridor'
 return c.zone
}
// 동면실 이름판(07 제외 11개). 처음 읽으면 true
export const PLATES=['01','02','03','04','05','06','08','09','10','11','12']
export function readPlate(s,n){
 const c=s.c3
 if(!c||!PLATES.includes(n)||c.plates[n])return false
 c.plates[n]=true;return true
}
export const platesRead=c=>PLATES.filter(n=>c?.plates?.[n]).length

// 장 끝 문장
export function endText3(s,t){
 const c=s.c3,off=forgotten(c)
 const last={memA:'그 주파수를 어디서 들었던 것 같은데, 기록이 없습니다.',memB:'그 이름표의 사람을 저는 기억하지 못해요.',memC:'콩을 어떻게 키웠는지 기억나지 않습니다. 당신이 기억해 주세요.'}
 return '“느티나무 본잎 두 장. 벙커 산소 여유량 '+o2(s,t)+'%.\n기밀문 옆 걸이 하나가 115년째 비어 있습니다.\n점 넷은 지금도 11분마다 들어와요.\n'+(off.length?off.map(k=>last[k]).join('\n'):'저는 전부 기억하고 있어요. 그게 다행인지는 아직 모르겠습니다.')+'”'
}

// ── 장 번호와 저장 ──
export const chapterOf3=s=>s?.version===3&&s.chapter===3&&s.c3?3:s?.version===2&&s.chapter===2?2:1
function validC3(c,t){
 if(!c||typeof c!=='object')return false
 if(!Number.isInteger(c.step)||c.step<0||c.step>steps3.length)return false
 if(!FLAGS3.every((f,i)=>i<c.step?c[f]===true:c[f]===false))return false
 if(!['workroom','corridor'].includes(c.zone)||(!c.hatch&&c.zone!=='workroom'))return false
 if(!validCirc(c.circuits)||(c.power&&spare(c.circuits)<NEED)||(!c.power&&load(c.circuits)!==BUDGET))return false
 if(c.gen&&spare(c.circuits)<NEED+SURGE_NEED)return false
 if(c.plant3?!(Number.isFinite(c.germ)&&c.germ>=0&&c.germ<=t):c.germ!==null)return false
 if(!['none','on','over'].includes(c.surge)||(c.surge==='over')!==!!c.gen||(c.surge==='on'&&c.step!==8))return false
 if(!Number.isFinite(c.surgeLeft)||c.surgeLeft<0||c.surgeLeft>SURGE_T||!Number.isInteger(c.genFails)||c.genFails<0)return false
 if(!c.plates||typeof c.plates!=='object'||!Object.keys(c.plates).every(k=>PLATES.includes(k)&&c.plates[k]===true))return false
 if(c.sprout&&treeGrowth(c,t)<1)return false
 return true
}
// 2장 완료 저장 → 3장 시작 상태. 아니면 undefined.
export function toChapter3(s2){
 const r=restore2(JSON.stringify(s2??null))
 if(r.chapter!==2||!r.c2?.done)return
 return {...r,version:3,chapter:3,c3:start3()}
}
// 문자열 → 상태. 3장 저장은 2장 부분을 restore2로 검사하고, c3만 잘못되면 3장 처음으로.
export function restore3(str){
 let s
 try{s=JSON.parse(str)}catch{}
 if(s?.version===3&&s.chapter===3){
  const {c3,...rest}=s
  const r=restore2(JSON.stringify({...rest,version:2,chapter:2}))
  if(r.chapter!==2||!r.c2?.done)return r
  const c={...c3??{}}
  if(c3&&typeof c3==='object'){c.circuits={...c3.circuits};c.plates={...c3.plates}}
  // 기동 전류 중에 저장된 것은 처음 상태로(타이머는 실제 시간이라 이어 가지 않는다)
  if(c.surge==='on'){c.surge='none';c.surgeLeft=SURGE_T}
  return {...r,version:3,chapter:3,c3:validC3(c,r.elapsed)?c:start3()}
 }
 return restore2(str)
}

// ── 장 선택: 각 장을 처음부터 시작하는 표준 상태 ──
const ch1Done=()=>({version:1,step:11,elapsed:420,seeds:true,soil:true,seed:true,can:true,water:true,fuse:true,power:true,planted:10,harvest:true,left:true,right:true,done:true})
function ch2Done(){
 const s=toChapter2(ch1Done()),T0=s.elapsed,G=T0+20
 const c={...start2(),...Object.fromEntries(FLAGS2.map(f=>[f,true])),step:FLAGS2.length,water:8,waterAt:G+400,mixWater:true,ec:140,ph:600,germ:G,storm:'over'}
 s.c2=c;s.elapsed=G+400
 return s
}
export function startAt(n){
 if(n===2)return toChapter2(ch1Done())
 if(n===3)return toChapter3(ch2Done())
 return {version:1,step:0,elapsed:0}
}
