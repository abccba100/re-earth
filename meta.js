// 메타 진행(장 해금·업적·수집 기록·설정) 규칙. 순수 함수만 둔다(DOM·localStorage 없음).
// 저장 키는 META_KEY. 읽기는 loadMeta(문자열), 쓰기는 JSON.stringify(meta)를 main.js가 맡는다.
// 모든 변경 함수는 원본을 건드리지 않고 새 객체를 돌려준다.

export const META_KEY='re-earth.meta'
export const CHAPTERS=[
 {n:1,tag:'01',title:'마지막 씨앗',sub:'2314.04.17　·　벙커 07 재배 작업실',synopsis:'127년 만에 깨어나 방울토마토 씨앗 세 알을 틔운다.'},
 {n:2,tag:'02',title:'작은 온실',sub:'2314.04　·　벙커 07 온실',synopsis:'끊긴 물길을 잇고 먼지 폭풍 속에서 온실을 지킨다.'},
 {n:3,tag:'03',title:'첫 번째 나무',sub:'2314.04.29　·　벙커 07 중앙 통로',synopsis:'100 W 안에서 무엇을 끌지 고르며 느티나무를 틔운다.'}
]

// 업적(S 데모, 글 문서 11절). strand = 'wake'|'water'|'capsules'|0(줄기와 무관). hidden은 얻기 전까지 제목·설명을 가린다.
export const STRANDS={wake:'깨어남',water:'온실과 물',capsules:'꺼진 캡슐과 EVO'}
export const ACHIEVEMENTS=[
 {id:'first_sprout',strand:'wake',title:'첫 싹',desc:'방울토마토 싹 확인'},
 {id:'fuse',strand:'wake',title:'손으로 고친 빛',desc:'예비 퓨즈로 재배등 복구'},
 {id:'first_harvest',strand:'wake',title:'첫 수확',desc:'방울토마토 첫 열매 수확'},
 {id:'valve_clean',strand:'water',title:'물망치 없이',desc:'안전 밸브를 한 번도 터뜨리지 않고 급수 밸브 개방'},
 {id:'storm_clear',strand:'water',title:'폭풍 속 셋',desc:'90초 안에 환기창 셋 모두 닫기'},
 {id:'strand_water',strand:'water',title:'점 넷',desc:'「온실과 물」 줄기 완료 · 첫 신호 수신'},
 {id:'all_plates',strand:'capsules',title:'열한 개의 이름',desc:'동면실 이름판 11개 모두 읽기'},
 {id:'forgot',strand:'capsules',title:'빈칸',desc:'EVO의 기억 장치 하나를 끔',hidden:true},
 {id:'keep_memory',strand:'capsules',title:'아무것도 잊지 않게',desc:'기억 장치를 하나도 끄지 않고 데모 끝까지'},
 {id:'strand_capsules',strand:'capsules',title:'첫 번째 나무',desc:'「꺼진 캡슐과 EVO」 줄기 완료 · 느티나무 본잎'},
 {id:'demo_end',strand:0,title:'걸이 하나',desc:'통로 끝 기밀문에서 데모 끝 화면 보기'},
 {id:'storm_twice',strand:0,title:'두 번 버틴 유리',desc:'두 번의 먼지 폭풍 모두 90초 안에 넘기기'},
 {id:'all_records',strand:0,title:'기록 보관함',desc:'기록 23개 모두 읽기'},
 {id:'deep',strand:0,title:'손전등 아래',desc:'무너진 통로와 정비고 창고의 부품을 모두 줍기'},
 {id:'cot',strand:0,title:'간이침대',desc:'7번 캡슐을 끄고 간이침대에서 잠들기',hidden:true},
 {id:'never_hungry',strand:0,title:'굶지 않은 일주일',desc:'허기 없이 데모 끝까지'},
 {id:'patient',strand:0,title:'곁에서',desc:'화분 곁에서 몇 시간 보내기 3회'}
]
const ACH=new Map(ACHIEVEMENTS.map(a=>[a.id,a]))

// 수집 기록 23개(글 문서 11절). 이름판은 07을 뺀 11개.
const PLATE_NAMES={'01':'박영진','02':'오미란','03':'이재석','04':'정다온','05':'최서윤','06':'김태오','08':'윤하람','09':'문지수','10':'강보리','11':'서은호','12':'배선영'}
export const PLATES=Object.keys(PLATE_NAMES).map(k=>'plate'+k)
export const plateName=n=>PLATE_NAMES[n]||''
export const RECORDS={
 s:[
  {id:'j01',title:'J-01 · 마지막 근무일'},{id:'j02',title:'J-02 · 정비 일지 마지막 장'},{id:'j03',title:'J-03 · 냉동고 문 안쪽 메모'},{id:'j04',title:'J-04 · C-4 칸 녹음 테이프'},
  {id:'rec.collapsed.1',title:'J-05 · 마지막 반입 목록'},{id:'rec.collapsed.2',title:'J-06 · W-2 구조 점검 자동 기록'},
  {id:'rec.depot.1',title:'J-07 · 정비 일지 · 재배등과 지열'},{id:'rec.depot.2',title:'J-08 · 정비 일지 · 렌즈'},{id:'rec.depot.3',title:'J-09 · 낱장 메모 · 서명'},
  {id:'caplog',title:'캡슐 기록 단말기'},{id:'order',title:'순서표'},
  ...Object.entries(PLATE_NAMES).map(([k,name])=>({id:'plate'+k,title:'이름판 '+k+' · '+name})),
  {id:'airlock',title:'기밀문과 방호복 걸이'}
 ]
}
const RECORD_IDS=new Set(Object.values(RECORDS).flat().map(r=>r.id))

// 설정 범위. volume은 전체, volSfx·volAmb·volMusic은 버스별(효과·환경·음악) 음량. subtitle은 세 단계(작게·보통·크게) 중 가장 가까운 값으로 맞춘다.
export const SETTING_RANGE={sens:[.3,2.5,.05],fov:[55,85,1],volume:[0,1,.05],volSfx:[0,1,.05],volAmb:[0,1,.05],volMusic:[0,1,.05]}
export const SUBTITLE_SIZES=[.9,1,1.15]
// marker: 위치 표시 'always'(항상) | 'picked'(고른 것만, 기본) | 'off'(끄기)
export const MARKERS=['always','picked','off']
export const defaultSettings=()=>({sens:1,invertY:false,fov:64,volume:1,volSfx:1,volAmb:1,volMusic:1,subtitle:1,bob:true,marker:'picked'})
export const defaultMeta=()=>({version:1,unlocked:[1],best:{},achievements:{},records:{},counters:{},settings:defaultSettings()})

const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const snap=(v,[lo,hi,step])=>{
 const c=Math.min(hi,Math.max(lo,v))
 return Math.round(Math.round((c-lo)/step)*step*1000+lo*1000)/1000
}

// 설정 하나 검증. 잘못된 값이면 undefined.
function checkSetting(k,v){
 if(k==='invertY'||k==='bob')return typeof v==='boolean'?v:undefined
 if(k==='marker')return MARKERS.includes(v)?v:undefined
 if(typeof v!=='number'||!Number.isFinite(v))return undefined
 if(k==='subtitle')return SUBTITLE_SIZES.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a)
 if(k in SETTING_RANGE)return snap(v,SETTING_RANGE[k])
 return undefined
}

// 저장 문자열을 읽어 메타를 만든다. 망가진 칸은 기본값으로, 나머지는 살린다.
export function loadMeta(str){
 const m=defaultMeta()
 let raw
 try{raw=JSON.parse(str)}catch{return m}
 if(!isObj(raw))return m
 if(Array.isArray(raw.unlocked))
  m.unlocked=[...new Set([1,...raw.unlocked.filter(n=>Number.isInteger(n)&&n>=1&&n<=CHAPTERS.length)])].sort((a,b)=>a-b)
 if(isObj(raw.best))for(const [k,v] of Object.entries(raw.best))if(Number.isFinite(v)&&v>0)m.best[k]=v
 if(isObj(raw.achievements))for(const [k,v] of Object.entries(raw.achievements))if(ACH.has(k)&&Number.isFinite(v))m.achievements[k]=v
 if(isObj(raw.records))for(const [k,v] of Object.entries(raw.records))if(RECORD_IDS.has(k)&&v===true)m.records[k]=true
 if(isObj(raw.counters))for(const [k,v] of Object.entries(raw.counters))if(Number.isInteger(v)&&v>0)m.counters[k]=v
 if(isObj(raw.settings))for(const k of Object.keys(m.settings)){const v=checkSetting(k,raw.settings[k]);if(v!==undefined)m.settings[k]=v}
 return m
}

export const isUnlocked=(meta,n)=>meta.unlocked.includes(n)
// n장을 연다(보통 n-1장을 마쳤을 때 n을 넘긴다). 범위 밖이면 그대로.
export function unlock(meta,n){
 if(!Number.isInteger(n)||n<1||n>CHAPTERS.length||meta.unlocked.includes(n))return meta
 return {...meta,unlocked:[...meta.unlocked,n].sort((a,b)=>a-b)}
}

// 업적 달성. 이미 있거나 모르는 id면 isNew=false, meta 그대로.
export function award(meta,id,now=Date.now()){
 if(!ACH.has(id)||meta.achievements[id])return {meta,isNew:false}
 return {meta:{...meta,achievements:{...meta.achievements,[id]:now}},isNew:true}
}
export const hasAchievement=(meta,id)=>!!meta.achievements[id]

// 기록 수집. 모르는 id면 그대로.
export function collect(meta,recordId){
 if(!RECORD_IDS.has(recordId)||meta.records[recordId])return {meta,isNew:false}
 return {meta:{...meta,records:{...meta.records,[recordId]:true}},isNew:true}
}
export const platesRead=meta=>PLATES.filter(id=>meta.records[id]).length

// 횟수 세기(예: 'wait' 곁에서 기다리기). 새 meta와 올린 뒤의 값.
export function bump(meta,key,by=1){
 const count=(meta.counters[key]||0)+by
 return {meta:{...meta,counters:{...meta.counters,[key]:count}},count}
}

// 장별 최고 기록(초). 더 짧을 때만 바꾼다.
export function setBest(meta,n,seconds){
 if(!Number.isFinite(seconds)||seconds<=0)return meta
 const old=meta.best[n]
 if(old&&old<=seconds)return meta
 return {...meta,best:{...meta.best,[n]:seconds}}
}

// 설정 하나 바꾸기. 모르는 키·잘못된 값이면 그대로.
export function setSetting(meta,k,v){
 if(!(k in meta.settings))return meta
 const c=checkSetting(k,v)
 if(c===undefined||c===meta.settings[k])return meta
 return {...meta,settings:{...meta.settings,[k]:c}}
}

// 줄기·기록 집계: 기록 x/y(RECORDS[n]), 업적 x/y(strand n)
export function chapterStats(meta,n){
 const recs=RECORDS[n]||[],achs=ACHIEVEMENTS.filter(a=>a.strand===n)
 return {
  records:[recs.filter(r=>meta.records[r.id]).length,recs.length],
  achievements:[achs.filter(a=>meta.achievements[a.id]).length,achs.length]
 }
}
export const achievementById=id=>ACH.get(id)
