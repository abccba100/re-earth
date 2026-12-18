// 소리 엔진: AudioContext 하나, 버스 다섯 개 → 마스터 → 리미터 → 스피커.
//   버스마다: 입력(버스 음량) → 더킹 → (환경·효과만) 먹먹함 저역 통과 → 마스터
//   sfx 효과 · amb 환경 · music 음악 · ui 화면 · evo EVO 신호음
// 기존 소리 모듈(audio·lampaudio·c2audio·c3audio·timelapse)은 자기 문맥을 만들지 않고
// out(버스, 크기)로 받은 마디에 연결한다. 음소거·음량은 모두 여기로 모인다.
// 위쪽의 순수 함수(섞기 규칙)는 노드 테스트(sound/engine.test.js)로 확인한다.

// ── 섞기 규칙(순수 함수) ──
export const BUSES=['sfx','amb','music','ui','evo']
export const MUFFLE_HZ=800
export const OPEN_HZ=20000
// EVO가 말할 때 낮추는 버스, 단말기를 열면 먹먹해지는 버스
export const DUCKED=['amb','music']
export const MUFFLED=['amb','sfx']

const clamp01=v=>Math.min(1,Math.max(0,v))
export const dbToGain=db=>10**(db/20)
export const gainToDb=g=>g>0?20*Math.log10(g):-120
// 더킹 목표 크기. 켜면 db(음수)만큼, 끄면 1. 양수 dB는 받지 않는다.
export const duckGain=(on,db=-6)=>on?dbToGain(Math.min(0,db)):1

// 반복음이 기계적으로 들리지 않게 높이·크기를 조금씩 바꾼다. rng는 0~1을 돌려주는 함수(시험용 주입).
// pitchVar .06 → 재생 배율 0.94~1.06, gainVar .1 → 크기 ±10%.
export function vary({gain=1,pitchVar=.06,gainVar=.1}={},rng=Math.random){
 const p=rng()*2-1,g=rng()*2-1
 return {rate:Math.max(.25,1+p*pitchVar),gain:Math.max(0,gain*(1+g*gainVar))}
}

// 같은 소리가 꽉 찼으면 가장 오래된 것의 번호, 자리가 있으면 -1.
export function pickSteal(voices,maxVoices=4){
 const max=Math.max(1,maxVoices|0)
 if(voices.length<max)return -1
 let k=0
 for(let i=1;i<voices.length;i++)if(voices[i].t<voices[k].t)k=i
 return k
}
// now 시각에 이미 끝난 소리를 뺀 새 목록
export const pruneVoices=(voices,now)=>voices.filter(v=>v.end>now)

// 설정(meta.settings) → 버스 음량. 없는 키는 1, 범위 밖은 0~1로 자른다.
export function volumesFrom(s){
 const get=k=>{const v=s?.[k];return typeof v==='number'&&Number.isFinite(v)?clamp01(v):1}
 return {master:get('volume'),sfx:get('volSfx'),amb:get('volAmb'),music:get('volMusic')}
}

// ── 엔진 본체(브라우저 전용) ──
let ctx=null,master=null,limiter=null,unlocked=false,muted=false,spatial=null
const nodes={}                       // 버스 이름 → {input,duck,filter}
const vol={master:1,sfx:1,amb:1,music:1,ui:1,evo:1}
const voices=new Map()               // 소리 키 → [{t,end,g,stop}]
const pending=new Set()              // 소리가 풀리면 부를 함수(계속 도는 소리 다시 켜기)
const hasAudio=()=>!!globalThis.AudioContext

function build(){
 ctx=new AudioContext()
 // 리미터: −3 dB 위를 거의 눌러 찢어짐 방지(안전장치, 평소엔 닿지 않는 크기)
 limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-3;limiter.knee.value=0;limiter.ratio.value=20
 limiter.attack.value=.003;limiter.release.value=.25
 master=ctx.createGain();master.gain.value=muted?0:vol.master
 master.connect(limiter).connect(ctx.destination)
 for(const name of BUSES){
  const input=ctx.createGain(),duck=ctx.createGain()
  input.gain.value=vol[name]
  input.connect(duck)
  let filter=null
  if(MUFFLED.includes(name)){
   filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=OPEN_HZ;filter.Q.value=0
   duck.connect(filter).connect(master)
  }else duck.connect(master)
  nodes[name]={input,duck,filter}
 }
}

// 사용자가 처음 누르거나 키를 칠 때 소리를 푼다(브라우저 자동재생 정책).
function unlock(){
 const first=!unlocked
 unlocked=true
 ready()
 if(first)setTimeout(()=>{for(const f of pending)try{f()}catch(e){console.warn(e)}},0)
}
for(const e of ['pointerdown','keydown'])globalThis.addEventListener?.(e,unlock,{capture:true})

// 소리를 낼 수 있으면 true. 처음 부를 때 문맥을 만들고, 멈춰 있으면 깨운다.
export function ready(){
 if(!unlocked||!hasAudio())return false
 if(!ctx)build()
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 return ctx.state!=='closed'
}
export const isUnlocked=()=>unlocked
export const context=()=>ctx
export const now=()=>ctx?ctx.currentTime:0
// 소리가 풀리는 순간 부를 함수. 계속 도는 소리(통로 공기 등)를 켜 둔 상태로 기다리게 할 때.
export function onUnlock(fn){pending.add(fn);return ()=>pending.delete(fn)}

// 버스 입력 마디. 문맥이 없으면 null.
export function bus(name='sfx'){
 if(!ctx)return null
 return (nodes[name]||nodes.sfx).input
}
// 모듈 전용 출력: 고정 크기(모듈 LEVEL) 마디 하나를 버스에 붙여 돌려준다.
export function out(name='sfx',level=1){
 if(!ready())return null
 const g=ctx.createGain();g.gain.value=level;g.connect(bus(name))
 return g
}

// 음량: 'master' 또는 버스 이름, 0~1
export function setVolume(name,v){
 if(!(name in vol)||typeof v!=='number'||!Number.isFinite(v))return
 vol[name]=clamp01(v)
 if(!ctx)return
 if(name==='master')master.gain.setTargetAtTime(muted?0:vol.master,ctx.currentTime,.04)
 else nodes[name].input.gain.setTargetAtTime(vol[name],ctx.currentTime,.04)
}
export const getVolume=name=>vol[name]
// main.js가 설정을 바꿀 때 부른다
export function applyVolumes(settings){
 const v=volumesFrom(settings)
 for(const k of Object.keys(v))setVolume(k,v[k])
}
export function mute(on){
 muted=!!on
 if(ctx)master.gain.setTargetAtTime(muted?0:vol.master,ctx.currentTime,.04)
}
export const isMuted=()=>muted

// EVO가 말할 때 환경·음악을 db만큼 ms에 걸쳐 낮춘다.
export function duck(on,{db=-6,ms=300}={}){
 if(!ctx)return
 const g=duckGain(on,db),tc=Math.max(.005,ms/1000/3)
 for(const name of DUCKED)nodes[name].duck.gain.setTargetAtTime(g,ctx.currentTime,tc)
}
// 단말기·배전반 화면을 열면 세계 소리(환경·효과)를 저역만 남긴다.
export function muffle(on){
 if(!ctx)return
 for(const name of MUFFLED)nodes[name].filter.frequency.setTargetAtTime(on?MUFFLE_HZ:OPEN_HZ,ctx.currentTime,.08)
}

// 3D 위치 소리 고리(Task 15): fn(ctx, at, dest) → 위치 처리 마디(그 마디가 dest로 연결돼 있어야 함)
export function setSpatializer(fn){spatial=typeof fn==='function'?fn:null}

const isBuffer=src=>!!src&&typeof src.getChannelData==='function'
// 소리 하나 재생. src는 AudioBuffer 또는 합성 함수 synth(ctx, out, {t, rate}) → {duration?, stop?(when)}
// opts: bus, at(Vector3, 지금은 고리만), gain, pitchVar, gainVar, maxVoices, key, delay, rng
// 같은 key가 maxVoices개 넘게 겹치면 가장 오래된 소리를 짧게 줄이며 끊는다.
export function play(src,opts={}){
 if(!src||!ready())return null
 const {bus:name='sfx',at=null,maxVoices=4,delay=0}=opts
 const key=opts.key??src
 const {rate,gain}=vary({gain:opts.gain??1,pitchVar:opts.pitchVar??.06,gainVar:opts.gainVar??.1},opts.rng||Math.random)
 const t=ctx.currentTime+Math.max(0,delay)
 let dest=bus(name)
 if(at&&spatial)dest=spatial(ctx,at,dest)||dest
 // 동시 발음 정리: 끝난 것 빼고, 꽉 찼으면 가장 오래된 것 끊기
 let list=pruneVoices(voices.get(key)||[],ctx.currentTime)
 const k=pickSteal(list,maxVoices)
 if(k>=0){stopVoice(list[k]);list=list.filter((_,i)=>i!==k)}
 const g=ctx.createGain();g.gain.value=gain;g.connect(dest)
 let end,stop
 if(isBuffer(src)){
  const s=ctx.createBufferSource();s.buffer=src;s.playbackRate.value=rate
  s.connect(g);s.start(t)
  end=t+src.duration/rate
  stop=when=>{try{s.stop(when)}catch{}}
 }else if(typeof src==='function'){
  const r=src(ctx,g,{t,rate})||{}
  end=t+(Number.isFinite(r.duration)?r.duration:2)
  stop=typeof r.stop==='function'?r.stop:null
 }else{g.disconnect();return null}
 const v={t,end,g,stop}
 list.push(v);voices.set(key,list)
 return {stop:()=>stopVoice(v)}
}
function stopVoice(v){
 if(!ctx||v.done)return
 v.done=true
 const n=ctx.currentTime
 v.g.gain.setTargetAtTime(0,n,.015)
 v.stop?.(n+.1)
 v.end=Math.min(v.end,n)
 setTimeout(()=>{try{v.g.disconnect()}catch{}},250)
}
// 지금 key로 울리고 있는 소리 개수(확인용)
export const voiceCount=key=>ctx?pruneVoices(voices.get(key)||[],ctx.currentTime).filter(v=>!v.done).length:0

export const engine={ready,isUnlocked,context,now,onUnlock,bus,out,setVolume,getVolume,applyVolumes,mute,isMuted,duck,muffle,setSpatializer,play,voiceCount}
export default engine
