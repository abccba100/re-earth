// 소리 견본실(개발용, /sound-lab.html). 녹음 후보를 원본·게임 처리로 들어 보고 쓰기·보류·빼기를 고른다.
// 소리는 모두 sound/engine.js의 문맥 하나와 버스(효과 sfx, 배경 amb)를 거친다 → 리미터가 걸린다.
// 미리듣기 파일은 assets-src/sfx-preview/(저장소·배포 제외)에 있다. 후보 목록은 docs/sound/candidates.md.
import engine from './sound/engine.js'

const SRC=id=>`/assets-src/sfx-preview/fs_${id}.mp3`
const CAP=20            // 긴 파일은 앞 20초만
const TARGET_RMS=.1     // 맞출 크기(−20 dBFS, 소리 나는 구간 기준)
const KENNEY='Kenney 묶음 — 원본 받은 뒤 추가'
const STORE='reearth-soundlab-v1'

// 구역 잔향: 길이(초, −60 dB까지), 꼬리 밝기(저역 통과 Hz), 금속성 울림, 섞는 양, 앞 지연
export const SPACES={
 none:{name:'잔향 없음'},
 work:{name:'작업실 0.6초',rt:.6,lp:6500,wet:.22,pre:.006},
 green:{name:'온실 1.1초 · 밝게',rt:1.1,lp:11000,wet:.28,pre:.012},
 hall:{name:'통로 2.4초 · 금속성',rt:2.4,lp:5200,metal:true,wet:.32,pre:.02},
 sleep:{name:'동면실 3.0초 · 어둡게',rt:3,lp:2400,wet:.34,pre:.026},
 life:{name:'생명 유지실 1.2초',rt:1.2,lp:4000,wet:.24,pre:.01},
 explore:{name:'탐험 구역 1.8초',rt:1.8,lp:4600,wet:.3,pre:.018},
}

// 종류별 후보(미리듣기를 받은 Freesound CC0 22개). pitch는 게임 처리 때 내리는 반음 수(금속만).
const c=(id,name,by,why,pitch=0)=>({id,name,by,why,pitch})
export const CATS=[
 {key:'step-metal',title:'발소리 · 철판 격자',space:'hall',items:[
  c(834029,'Footsteps On Metal','IENBA','철 구조물 위 걸음을 한 걸음씩 잘라 둔 게임용 녹음. 낮게 울리는 철판 격자에 맞음',-2)],
  others:'SoftDistortionFX 398937 · Oilcan03 786977(달리기)'},
 {key:'step-concrete',title:'발소리 · 콘크리트',space:'work',items:[
  c(149232,'FOLEY_Footsteps_Sidewalk_002','conleec','딱딱한 고무창 장화를 가까이서 녹음. 요구와 가장 가까움')],
  kenney:'Impact Sounds · footstep_concrete',others:'SoftDistortionFX 465299'},
 {key:'step-water',title:'발소리 · 얕은 물',space:'hall',items:[
  c(531566,'puddle footsteps','patchytherat','웅덩이 걷기. 철벅이 과하지 않은 걸음만 골라 크기를 낮춰 씀')],
  others:'Kodack 253735(젖은 철판) · bruno.auzet 670304'},
 {key:'step-dirt',title:'발소리 · 흙길',space:'green',items:[],
  synth:'콘크리트 발소리에 합성 모래 사각임을 겹쳐 만듦 — 게임 안에서 확인',others:'goochiano 632363(138.9 MB라 제외)'},
 {key:'door',title:'녹슨 철문',space:'hall',items:[
  c(637583,'gate big rusty metal door … open heavy creak','kyles','열기. 오래 안 쓴 큰 철문을 힘으로 여는 끼익과 덜컹',-1.5),
  c(406197,'door metal big heavy close … thud echo','kyles','닫기. 둔한 쿵과 금속 울림, 떨어져서 녹음',-1)],
  others:'qubodup 218888 · laserlife 385988'},
 {key:'hatch',title:'해치',space:'hall',items:[
  c(407323,'metal heavy dungeon door … hatch open close slide','kyles','걸쇠 풀기·열기·닫기·해치 미닫이까지 한 파일. 배경에 부엌 소리가 섞여 있음',-1)],
  others:'gokalp_gonen 640564(물탱크 뚜껑)'},
 {key:'slide',title:'미닫이 철문',space:'hall',items:[
  c(509114,'Door sliding along a metal track','wlabarron','오래된 문이 쇠 레일 위로 밀리고 끝에 부드러운 쿵',-2)],
  others:'kyles 451223 · humi74 432268'},
 {key:'metal-hit',title:'금속 타격',space:'work',items:[],
  kenney:'Impact Sounds · impactMetal_heavy · impactPlate_heavy',others:'qubodup 812592 · mickyman5000 340598'},
 {key:'pipe',title:'배관 두드림',space:'life',items:[
  c(455808,'metal pipe or sign sheet hit thud soft resonate','kyles','부드럽게 울리는 둔한 쿵. 저역만 남기면 벽 너머 먼 금속 신음',-2)],
  others:'Joao_Janz 478679'},
 {key:'grind',title:'녹 긁기',space:'work',items:[
  c(743250,'Rusty Grind Sound','qubodup','녹슨 주철이 갈리는 0.25초. 반복·변형해 끌림 소리에도 씀',-1)],
  others:'nellylongarms 627523 · mmmtoop 674024'},
 {key:'drip',title:'물방울',space:'sleep',items:[
  c(22438,'Drip.wav','Lunardrive','응축수 한 방울과 옅은 잔향. 위치 소리로 놓고 간격·높이를 바꿈')],
  others:'banasz 583804 · LilMati 348022'},
 {key:'gurgle',title:'배관 꾸르륵',space:'life',items:[
  c(454291,'water run through water pipe basement … gurgle','kyles','지하실 배관 속 물 흐름과 꾸르륵. 벽 너머(저역만)로 깔면 맞음')],
  others:'titi2 564426'},
 {key:'pour',title:'물 붓기',space:'green',items:[
  c(810382,'Watering Can in a Potted Plant','Melon11','화분에 조심스럽게 물 주기. 귀한 물을 아껴 붓는 느낌')],
  others:'Iamgiorgio 371712'},
 {key:'soil',title:'흙 파기 · 쓸기',space:'green',items:[
  c(260130,'Hand digging dirt, leaves crunch','SpliceSound','손으로 빽빽한 흙 파기. 낙엽 바스락 구간은 빼고 씀'),
  c(426175,'Soil Brush','NeoSpica','손으로 땅을 쓸기. 굳은 흙이 부서지는 가까운 소리')],
  others:'ernstBWP 568846 · dhallcomposer 696531'},
 {key:'glass',title:'유리',space:'green',items:[
  c(511480,'Rubber scrub over glass surface - THICK GLASS','pepotx','두꺼운 유리 위 고무장갑 문지름. 장갑 낀 손으로 온실 유리 만지기')],
  others:'bpwebster 658607 · risto_alcinov 371256'},
 {key:'breaker',title:'차단기',space:'life',items:[
  c(130152,'Circuit Breaker 1 SP','sribubba','실제 차단기 철컥. 가정용이라 가벼워 음높이를 내리고 저역 쿵을 겹칠 예정',-2)],
  others:'sribubba 130154 · clgood 454590'},
 {key:'lever',title:'레버',space:'life',items:[
  c(151271,'Metal Lever 1','timgormly','중간 크기 금속 레버 젖히기. 앞에 녹 긁기를 붙여 저항 뒤 철컥',-2)],
  others:'SoundsofTheMachine 843093 · BMacZero 94121'},
 {key:'glove',title:'장갑 · 천',space:'work',items:[
  c(154872,'work gloves cloth','pawsound','작업 장갑 비비기. 요구와 정확히 맞고 짧게 여러 조각으로 잘라 씀')],
  kenney:'RPG Audio · cloth1~4 · handleSmallLeather',others:'Err0rC0de 704770 · LordForklift 448391'},
 {key:'debris',title:'잔해',space:'explore',items:[
  c(843339,'Concrete Breaks Several Denoised','loganzsound','콘크리트 조각을 떨어뜨림, 잡음 정리됨',-1),
  c(453366,'sheet metal pieces drag on workshop floor','kyles','작업장 바닥에서 철판 조각 끌기. 그대로 맞음',-1)],
  kenney:'Impact Sounds · impactMining · impactMetal_light(작은 잔해)',others:'loganzsound 874699 · bsumusictech 62332'},
 {key:'paper',title:'종이',space:'work',items:[
  c(856497,'Turning page (heavy paper)','xkeril','두꺼운 종이 넘김. 기록 단말기 옆 클립보드')],
  kenney:'RPG Audio · bookFlip1~3 · bookClose',others:'kyles 450803 · cambrianman 418331'},
 {key:'fluor',title:'형광등',space:'life',items:[
  c(777053,'Flickering Fluorescent Light with Background Hum (Loop)','kentspublicdomain','깜박임 틱과 웅웅, 이미 끊김 없는 고리. 틱만 따로 잘라 씀')],
  others:'ImpendingOfficial 531063(켜짐)'},
]

// 녹음 대신 합성으로 만드는 것(candidates.md 3장)
const SYNTH=[
 ['전기 웅웅','안정기·변압기·재배등, 전기 들어올 때 낮은 웅'],
 ['모래 유리','폭풍 세기에 따라 모래 알갱이 밀도를 바꿈'],
 ['바람 덕트','환경음 층, 바닥 웅웅거림과 함께'],
 ['먼 금속 신음','배관 두드림을 저역만 남겨 섞어도 됨'],
 ['밸브 물 쏟아짐','관 속 쉭 흐름을 걸러진 잡음으로'],
 ['흙 갈라짐 · 잎 스침','식물 소리는 아주 작고 따뜻하게'],
 ['흙길 사각임 층','콘크리트 발소리 위에 겹침'],
 ['기계','발생기·응축수 장치·환풍기'],
]

// ── 분석(순수 함수): 앞 무음 자르기와 크기 맞추기 ──
// data: Float32Array(모노), sr: 표본율. 소리 시작·끝(초)과 소리 나는 구간의 RMS, 봉우리를 돌려준다.
export function analyse(data,sr,cap=CAP){
 let peak=0
 for(let i=0;i<data.length;i++){const a=Math.abs(data[i]);if(a>peak)peak=a}
 if(peak<1e-6)return {start:0,end:data.length/sr,rms:0,peak:0}
 const gate=Math.max(peak*.0158,.0015),tailGate=Math.max(peak*.0056,.001)   // 시작은 봉우리보다 36 dB, 끝은 45 dB 아래
 let a=0,b=data.length-1
 while(a<data.length&&Math.abs(data[a])<gate)a++
 while(b>a&&Math.abs(data[b])<tailGate)b--
 const start=Math.max(0,a/sr-.01),end=Math.min(data.length/sr,b/sr+.15)
 // 50 ms 창 RMS 중 가장 큰 창에서 20 dB 안쪽만 평균(쉬는 틈은 빼고 잰다)
 const w=Math.max(1,Math.round(sr*.05)),from=Math.floor(start*sr),to=Math.min(data.length,Math.floor(Math.min(end,start+cap)*sr))
 const wins=[]
 for(let i=from;i<to;i+=w){let s=0,n=0;for(let j=i;j<Math.min(to,i+w);j++){s+=data[j]*data[j];n++}if(n)wins.push(s/n)}
 const top=Math.max(...wins,0)
 const live=wins.filter(p=>p>=top*.01)
 const rms=Math.sqrt(live.reduce((s,p)=>s+p,0)/Math.max(1,live.length))
 return {start,end,rms,peak}
}
// RMS를 목표로 맞추는 배율. 봉우리가 0 dBFS를 넘지 않게, 너무 키우지 않게(+22 dB) 자른다.
export function normGain({rms,peak},target=TARGET_RMS){
 if(!(rms>0))return 1
 return Math.min(target/rms,1/Math.max(peak,1e-6),12.6)
}
const db=g=>(20*Math.log10(Math.max(g,1e-6)))
const fmtDb=v=>(v>=0?'+':'−')+Math.abs(v).toFixed(1)+' dB'

// ── 잔향: 지수 감쇠 잡음으로 만든 임펄스 응답(구역별로 한 번만 만든다) ──
const irCache=new Map()
function impulse(ctx,key){
 if(irCache.has(key))return irCache.get(key)
 const s=SPACES[key],sr=ctx.sampleRate,len=Math.ceil(sr*(s.rt*1.05+s.pre))
 const buf=ctx.createBuffer(2,len,sr),pre=Math.floor(s.pre*sr)
 for(let ch=0;ch<2;ch++){
  const d=buf.getChannelData(ch)
  // 금속성: 짧은 되먹임 빗살 필터 세 개로 쇠 울림 봉우리를 만든다
  const combs=s.metal?[5.3,7.9,11.7].map(ms=>({n:Math.round(ms*(1+ch*.07)*sr/1000),z:new Float32Array(Math.round(ms*(1+ch*.07)*sr/1000)),i:0})):null
  let y=0
  for(let i=pre;i<len;i++){
   const t=(i-pre)/sr
   let x=Math.random()*2-1
   if(combs){let sum=0;for(const cf of combs){const o=cf.z[cf.i];const v=x+o*.62;cf.z[cf.i]=v;cf.i=(cf.i+1)%cf.n;sum+=v}x=x*.4+sum*.25}
   // 시간이 갈수록 고역이 먼저 사라지게: 저역 통과 기준을 꼬리 쪽으로 낮춘다
   const fc=s.lp*(1-.55*Math.min(1,t/s.rt)),k=1-Math.exp(-2*Math.PI*fc/sr)
   y+=k*(x-y)
   const env=10**(-3*t/s.rt)*Math.min(1,t/.003)
   d[i]=y*env
  }
 }
 irCache.set(key,buf)
 return buf
}

// ── 불러오기 ──
const buffers=new Map()   // id → Promise<{buf,mono,an}>
function load(id){
 if(!buffers.has(id))buffers.set(id,(async()=>{
  const res=await fetch(SRC(id))
  if(!res.ok)throw new Error('파일 없음 '+res.status)
  const buf=await engine.context().decodeAudioData(await res.arrayBuffer())
  let mono=buf.getChannelData(0)
  if(buf.numberOfChannels>1){const r=buf.getChannelData(1);mono=mono.map((v,i)=>(v+r[i])/2)}
  return {buf,mono,an:analyse(mono,buf.sampleRate)}
 })())
 const p=buffers.get(id)
 p.catch(()=>buffers.delete(id))
 return p
}

// ── 재생: 한 번에 하나 ──
let current=null
const $=s=>document.querySelector(s)
const nowEl=()=>$('#now')
function setNow(t){const n=nowEl();if(n)n.innerHTML=t}

function stopCurrent(){
 if(!current)return
 const cur=current;current=null
 cur.stop()
}

async function play(cand,mode,btn,spaceKey){
 const same=current&&current.btn===btn
 stopCurrent()
 if(same)return
 if(!engine.ready()){setNow('소리가 아직 풀리지 않음 — 한 번 더 누르기');return}
 const ctx=engine.context()
 btn.dataset.playing='true'
 const token={btn,stop:()=>{}}
 current=token
 let item
 try{item=await load(cand.id)}catch(e){
  console.warn('견본 불러오기 실패',cand.id,e)
  btn.dataset.playing='false';if(current===token)current=null
  info(cand.id,'파일을 읽지 못함: '+SRC(cand.id));return
 }
 if(current!==token){btn.dataset.playing='false';return}   // 불러오는 동안 다른 걸 눌렀음
 const {buf,mono,an}=item
 drawWave(cand.id,mono,buf.sampleRate,an)
 const processed=mode==='game'
 const rate=processed?2**(cand.pitch/12):1
 const offset=processed?an.start:0
 const region=processed?an.end-an.start:buf.duration
 const dur=Math.min(CAP,region)
 const real=dur/rate
 const t=ctx.currentTime+.02
 const src=ctx.createBufferSource();src.buffer=buf;src.playbackRate.value=rate
 const env=ctx.createGain()
 const nodes=[src,env]
 env.gain.setValueAtTime(1,t)
 if(region>CAP){env.gain.setValueAtTime(1,t+real-.4);env.gain.linearRampToValueAtTime(0,t+real)}
 const out=engine.bus('sfx')
 let tail=.1
 const g=processed?normGain(an):1
 if(processed){
  const shelf=ctx.createBiquadFilter();shelf.type='highshelf';shelf.frequency.value=9000;shelf.gain.value=-4
  const norm=ctx.createGain();norm.gain.value=g
  src.connect(shelf).connect(norm).connect(env)
  env.connect(out)
  nodes.push(shelf,norm)
  const s=SPACES[spaceKey]
  if(s&&s.rt){
   const conv=ctx.createConvolver();conv.buffer=impulse(ctx,spaceKey)
   const wet=ctx.createGain();wet.gain.value=s.wet
   env.connect(conv).connect(wet).connect(out)
   nodes.push(conv,wet);tail=s.rt+.2
  }
 }else{src.connect(env).connect(out)}
 src.start(t,offset,dur)
 const done=()=>{
  btn.dataset.playing='false'
  setTimeout(()=>{for(const n of nodes)try{n.disconnect()}catch{}},tail*1000)
  if(current===token){current=null;setNow('대기 중')}
 }
 src.onended=done
 token.stop=()=>{
  const n=ctx.currentTime
  env.gain.cancelScheduledValues(n);env.gain.setValueAtTime(env.gain.value,n);env.gain.linearRampToValueAtTime(0,n+.04)
  try{src.stop(n+.05)}catch{}
  btn.dataset.playing='false'
 }
 const space=processed&&SPACES[spaceKey]?.rt?' · '+SPACES[spaceKey].name:''
 setNow(`<strong>${processed?'게임 처리':'원본'}</strong> · fs_${cand.id} ${esc(cand.name)}${space} · ${real.toFixed(1)}초`)
 info(cand.id,[
  `길이 ${buf.duration.toFixed(1)}초`,
  `앞 ${an.start.toFixed(2)}초 자름`,
  `소리 구간 ${(an.end-an.start).toFixed(1)}초`,
  `크기 ${fmtDb(db(an.rms))} → ${fmtDb(db(g))} 맞춤`,
  cand.pitch?`음높이 ${cand.pitch<0?'−':'+'}${Math.abs(cand.pitch)}반음`:'음높이 그대로',
 ].join(' · '))
}

// ── 배경: 아주 옅은 벙커 공기(합성) → 환경 버스 ──
let bg=null
function roomTone(ctx){
 const sr=ctx.sampleRate,len=sr*6,buf=ctx.createBuffer(1,len,sr),d=buf.getChannelData(0)
 let b=0
 for(let i=0;i<len;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.5}
 // 끝과 처음이 이어지게 기울기를 뺀다(고리 이음새 딸깍 방지)
 const drift=(d[len-1]-d[0])/len
 for(let i=0;i<len;i++)d[i]-=drift*i
 const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true
 const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=180
 const hum=[50,100,150].map((f,i)=>{const o=ctx.createOscillator();o.frequency.value=f;const g=ctx.createGain();g.gain.value=[.05,.025,.01][i];o.connect(g);return {o,g}})
 const mix=ctx.createGain();mix.gain.value=0
 const lfo=ctx.createOscillator(),lfoG=ctx.createGain();lfo.frequency.value=.07;lfoG.gain.value=.25
 const breathe=ctx.createGain();breathe.gain.value=1
 lfo.connect(lfoG).connect(breathe.gain)
 noise.connect(lp).connect(breathe)
 for(const h of hum)h.g.connect(breathe)
 breathe.connect(mix).connect(engine.bus('amb'))
 const t=ctx.currentTime
 noise.start(t);lfo.start(t);for(const h of hum)h.o.start(t)
 mix.gain.setValueAtTime(0,t);mix.gain.linearRampToValueAtTime(.32,t+.8)
 return {stop(){
  const n=ctx.currentTime
  mix.gain.cancelScheduledValues(n);mix.gain.setValueAtTime(mix.gain.value,n);mix.gain.linearRampToValueAtTime(0,n+.6)
  for(const s of [noise,lfo,...hum.map(h=>h.o)])s.stop(n+.7)
  setTimeout(()=>{for(const x of [noise,lp,lfo,lfoG,breathe,mix,...hum.map(h=>h.o),...hum.map(h=>h.g)])try{x.disconnect()}catch{}},900)
 }}
}
function setBg(on){
 const btn=$('#bg')
 if(on){
  if(!engine.ready())return
  if(!bg)bg=roomTone(engine.context())
 }else if(bg){bg.stop();bg=null}
 btn.setAttribute('aria-pressed',String(!!bg))
 btn.textContent=bg?'배경: 벙커 공기 켜짐':'배경: 벙커 공기 꺼짐'
}

// ── 고르기 저장 ──
const state=(()=>{try{return {picks:{},notes:{},spaces:{},...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return {picks:{},notes:{},spaces:{}}}})()
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(state))}catch{}}
const PICK={use:'쓰기',hold:'보류',drop:'빼기'}

export function resultJson(cats=CATS,st=state){
 const out={쓰기:{},보류:{},빼기:{},메모:{}}
 for(const cat of cats){
  for(const v of Object.keys(PICK)){
   const ids=cat.items.filter(it=>st.picks[it.id]===v).map(it=>'fs_'+it.id)
   if(ids.length)out[PICK[v]][cat.title]=ids
  }
  const note=(st.notes[cat.key]||'').trim()
  if(note)out.메모[cat.title]=note
 }
 return out
}

// ── 화면 ──
function esc(s){return String(s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))}
function info(id,text){const el=document.querySelector(`[data-info="${id}"]`);if(el)el.textContent=text}
function drawWave(id,mono,sr,an){
 const cv=document.querySelector(`canvas[data-wave="${id}"]`)
 if(!cv||cv.dataset.drawn)return
 const w=cv.width=cv.clientWidth*2||800,h=cv.height=60,g=cv.getContext('2d')
 const len=Math.min(mono.length,Math.floor(CAP*sr*1.2)),step=Math.max(1,Math.floor(len/w))
 g.fillStyle='#0b0907';g.fillRect(0,0,w,h)
 const x0=an.start*sr/len*w,x1=Math.min(w,an.end*sr/len*w)
 g.fillStyle='#eaa94c14';g.fillRect(x0,0,x1-x0,h)
 g.fillStyle='#eaa94c';
 for(let x=0;x<w;x++){let m=0;const i0=x*step;for(let j=i0;j<Math.min(len,i0+step);j++){const a=Math.abs(mono[j]);if(a>m)m=a}const y=m/(an.peak||1)*(h/2-2);g.fillRect(x,h/2-y,1,Math.max(1,y*2))}
 g.fillStyle='#ffd58f';g.fillRect(x0,0,2,h)
 cv.dataset.drawn='1'
}

function spaceOptions(sel){return Object.entries(SPACES).map(([k,s])=>`<option value="${k}"${k===sel?' selected':''}>${s.name}</option>`).join('')}

function render(){
 const root=$('#cards')
 root.innerHTML=CATS.map(cat=>{
  const sp=state.spaces[cat.key]||cat.space
  const items=cat.items.map(it=>`
   <div class="cand" data-id="${it.id}">
    <div><span class="name">${esc(it.name)}</span><span class="who">${esc(it.by)} · fs_${it.id}</span></div>
    <div class="why">${esc(it.why)}</div>
    <div class="row">
     <button class="play dry" data-mode="dry" type="button">원본</button>
     <button class="play" data-mode="game" type="button">게임 처리</button>
     <span class="sep"></span>
     <span class="pick" role="group" aria-label="고르기">${Object.entries(PICK).map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${state.picks[it.id]===v}">${l}</button>`).join('')}</span>
    </div>
    <canvas class="wave" data-wave="${it.id}" aria-hidden="true"></canvas>
    <div class="info" data-info="${it.id}">아직 듣지 않음</div>
   </div>`).join('')
  const kenney=cat.kenney?`<div class="note kenney">${KENNEY}<br><span class="kfile">${esc(cat.kenney)}</span></div>`:''
  const synth=cat.synth?`<div class="note">${esc(cat.synth)}</div>`:''
  return `<section class="card" data-cat="${cat.key}">
   <div class="head"><h2>${esc(cat.title)}<span class="tag">${cat.items.length?cat.items.length+'개':'녹음 없음'}</span></h2>
    ${cat.items.length?`<label>공간 <select data-space aria-label="${esc(cat.title)} 공간">${spaceOptions(sp)}</select></label>`:''}</div>
   ${items}${kenney}${synth}
   ${cat.others?`<div class="others">다른 후보(미리듣기 받지 않음): ${esc(cat.others)}</div>`:''}
   <textarea data-note placeholder="메모 (예: 2번째 걸음만, 더 낮게)" aria-label="${esc(cat.title)} 메모">${esc(state.notes[cat.key]||'')}</textarea>
  </section>`
 }).join('')
 $('#synth').innerHTML=SYNTH.map(([n,d])=>`<li>${n}<span>${d}</span></li>`).join('')
 $('#allSpace').insertAdjacentHTML('beforeend',spaceOptions(''))
 summary()
}

function summary(){
 $('#sum').innerHTML=CATS.map(cat=>{
  let s
  if(!cat.items.length)s=cat.kenney?'<span class="wait">Kenney 대기</span>':'<span>합성</span>'
  else{
   const n=v=>cat.items.filter(it=>state.picks[it.id]===v).length
   const u=n('use'),h=n('hold'),d=n('drop')
   s=u?`<span class="ok">쓰기 ${u}</span>`:h?`<span class="wait">보류 ${h}</span>`:d===cat.items.length?'<span>모두 뺌</span>':'<span>아직</span>'
  }
  return `<li>${esc(cat.title)} ${s}</li>`
 }).join('')
 $('#out').textContent=JSON.stringify(resultJson(),null,1)
}

async function copy(){
 const text=JSON.stringify(resultJson(),null,2)
 $('#out').textContent=text
 let ok=false
 try{await navigator.clipboard.writeText(text);ok=true}catch{
  const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0'
  document.body.append(ta);ta.select()
  try{ok=document.execCommand('copy')}catch{}
  ta.remove()
 }
 $('#copied').textContent=ok?'복사함':'복사 안 됨 — 아래 글을 직접 복사'
}

function wire(){
 const root=$('#cards')
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  const cand=b.closest('.cand'),card=b.closest('.card')
  if(b.classList.contains('play')){
   const cat=CATS.find(c=>c.key===card.dataset.cat),it=cat.items.find(i=>String(i.id)===cand.dataset.id)
   play(it,b.dataset.mode,b,card.querySelector('[data-space]').value)
  }else if(b.dataset.v){
   const id=cand.dataset.id,v=b.dataset.v
   state.picks[id]=state.picks[id]===v?undefined:v
   if(!state.picks[id])delete state.picks[id]
   for(const x of cand.querySelectorAll('.pick button'))x.setAttribute('aria-pressed',String(state.picks[id]===x.dataset.v))
   save();summary()
  }
 })
 root.addEventListener('change',e=>{
  if(e.target.matches('[data-space]')){state.spaces[e.target.closest('.card').dataset.cat]=e.target.value;save()}
 })
 root.addEventListener('input',e=>{
  if(e.target.matches('[data-note]')){state.notes[e.target.closest('.card').dataset.cat]=e.target.value;save();summary()}
 })
 $('#allSpace').addEventListener('change',e=>{
  const v=e.target.value
  for(const card of document.querySelectorAll('.card')){
   const sel=card.querySelector('[data-space]');if(!sel)continue
   const cat=CATS.find(c=>c.key===card.dataset.cat)
   sel.value=v||cat.space
   if(v)state.spaces[cat.key]=v;else delete state.spaces[cat.key]
  }
  save()
 })
 $('#bg').addEventListener('click',()=>setBg(!bg))
 $('#stopAll').addEventListener('click',()=>{stopCurrent();setNow('대기 중')})
 $('#copy').addEventListener('click',copy)
 addEventListener('keydown',e=>{if(e.key==='Escape'){stopCurrent();setNow('대기 중')}})
}

if(typeof document!=='undefined'&&document.getElementById('cards')){render();wire()}
