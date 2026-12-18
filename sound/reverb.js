// 구역 잔향: 구역마다 합성한 임펄스 응답(잡음 × 지수 감쇠, 성격별 필터)을 컨볼버에 넣는다.
// 구역이 바뀌면 컨볼버 둘을 1초 동안 같은 힘(equal-power)으로 교차한다.
// 위쪽 표와 임펄스 계산은 DOM·WebAudio 없는 순수 함수라 노드 테스트(sound/reverb.test.js)로 확인한다.
import {mulberry32} from './noise.js'

export const ZONES=['workroom','greenhouse','collapsed','corridor','cryo','life','storage','airlock']
export const FADE_S=1

// 구역별 잔향 성격
//  seconds 잔향 길이(−60 dB까지), predelay 첫 반사까지, damp0→damp1 시간에 따라 내려가는 저역 통과(Hz),
//  hp 저역 자르기(Hz), metal 금속 공진 비율, combs 공진 주파수(Hz), early 이른 반사 수, wet 보내는 크기, width 좌우 폭
// 탐험 구역(무너진 통로·정비고 창고)은 1.8 s. 기밀문은 중앙 통로 끝이라 통로 값을 쓴다.
const T={
 workroom:  {seconds:.6, predelay:.005,damp0:5200,damp1:2200,hp:170,metal:0,  combs:[],        early:5,wet:.20,width:.55},
 greenhouse:{seconds:1.1,predelay:.012,damp0:11000,damp1:6000,hp:240,metal:.08,combs:[1730,2410],early:4,wet:.26,width:.8},
 corridor:  {seconds:2.4,predelay:.022,damp0:6000,damp1:1700,hp:140,metal:.5, combs:[187,293,431],early:3,wet:.30,width:.7},
 cryo:      {seconds:3.0,predelay:.030,damp0:2600,damp1:650, hp:110,metal:.14,combs:[143,229], early:2,wet:.30,width:.85},
 life:      {seconds:1.2,predelay:.010,damp0:4000,damp1:1400,hp:180,metal:.2, combs:[251,377], early:5,wet:.16,width:.6},
 collapsed: {seconds:1.8,predelay:.016,damp0:4200,damp1:1300,hp:130,metal:.22,combs:[211,337], early:6,wet:.26,width:.7},
 storage:   {seconds:1.8,predelay:.016,damp0:4600,damp1:1500,hp:140,metal:.3, combs:[199,317], early:5,wet:.26,width:.7},
}
T.airlock={...T.corridor}

// 구역 → 잔향 값(모르는 구역은 작업실). 돌려준 객체는 복사본이라 고쳐도 표는 그대로.
export function irParams(zone){
 const p=T[zone]||T.workroom
 return {...p,combs:[...p.combs]}
}

// 임펄스 응답 계산: [왼쪽, 오른쪽] Float32Array. rng를 넣으면 같은 결과(재현 가능).
export function impulseData(p,sampleRate=48000,rng=mulberry32(7)){
 const sr=sampleRate
 const pre=Math.round(p.predelay*sr),len=Math.ceil(p.seconds*sr)
 const n=pre+len
 const out=[new Float32Array(n),new Float32Array(n)]
 const k=6.907755/p.seconds              // ln(1000): seconds 뒤 −60 dB
 const hpA=1-Math.exp(-2*Math.PI*p.hp/sr)
 for(let ch=0;ch<2;ch++){
  const d=out[ch]
  let lp=0,hpLow=0
  for(let i=0;i<len;i++){
   const t=i/sr
   const w=p.width*(rng()*2-1)+(1-p.width)*commonNoise(i)
   // 시간이 갈수록 어두워지는 저역 통과(높은 소리가 먼저 사라짐)
   const fc=p.damp0*Math.pow(p.damp1/p.damp0,Math.min(1,t/p.seconds))
   const a=1-Math.exp(-2*Math.PI*fc/sr)
   lp+=a*(w-lp)
   hpLow+=hpA*(lp-hpLow)
   d[pre+i]=(lp-hpLow)*Math.exp(-k*t)
  }
  // 금속성: 감쇠하는 빗살 필터(관·철판 공진)
  if(p.metal>0&&p.combs.length){
   const src=Float32Array.from(d),acc=new Float32Array(n)
   for(const hz of p.combs){
    const D=Math.max(1,Math.round(sr/hz*(ch?1.013:1)))
    const g=Math.pow(10,-3*D/(sr*p.seconds*.85))
    const c=new Float32Array(n)
    for(let i=0;i<n;i++){c[i]=src[i]+(i>=D?g*c[i-D]:0);acc[i]+=c[i]}
   }
   // 빗살 결과는 크기가 커지므로 원래 꼬리와 크기를 맞춰 섞는다
   const sa=rms(src),sc=rms(acc)||1
   for(let i=0;i<n;i++)d[i]=(1-p.metal)*src[i]+p.metal*acc[i]*(sa/sc)
  }
  // 이른 반사: 벽이 가까울수록 또렷한 몇 번
  for(let e=0;e<p.early;e++){
   const at=pre+Math.floor((.002+rng()*.035)*sr)
   if(at<n)d[at]+=(rng()<.5?-1:1)*(.35+rng()*.4)*Math.exp(-e*.35)
  }
 }
 // 두 채널을 같은 비율로 맞춰 최고점 1
 let peak=0
 for(const d of out)for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(d[i]))
 if(peak>0)for(const d of out)for(let i=0;i<n;i++)d[i]/=peak
 return out
 // 좌우 공통 성분(폭이 좁을수록 많이 섞임). 표본 번호로 정해지는 값이라 두 채널이 같다.
 function commonNoise(i){const x=Math.sin(i*12.9898+p.seconds*78.233)*43758.5453;return (x-Math.floor(x))*2-1}
}
const rms=d=>{let s=0;for(let i=0;i<d.length;i++)s+=d[i]*d[i];return Math.sqrt(s/Math.max(1,d.length))}

// 같은 힘 교차 곡선: p(0~1) → [나가는 쪽, 들어오는 쪽], 두 제곱의 합은 늘 1
export function crossfadeGains(p){
 const x=Math.min(1,Math.max(0,p))
 return [Math.cos(x*Math.PI/2),Math.sin(x*Math.PI/2)]
}
// 지금 크기에서 시작하는 교차 지점들(시각 비율, 크기). 진행 중에 또 바뀌어도 튀지 않게.
export function crossfadeSteps(fromOut=1,fromIn=0,steps=12){
 const pts=[]
 for(let k=1;k<=steps;k++){
  const [o,i]=crossfadeGains(k/steps)
  pts.push([k/steps,fromOut*o,fromIn+(1-fromIn)*i])
 }
 return pts
}

// ── 브라우저 쪽: 잔향 한 벌 ──
// input에 보내면 지금 구역의 잔향이 dest로 나간다.
// 임펄스 응답 공유 캐시: 구역·표본율마다 한 번만 계산한다(space와 ambience의 잔향 두 벌이 함께 쓴다)
const IR=new Map()
export function irData(zone,sampleRate){
 const k=zone+'@'+sampleRate
 if(!IR.has(k))IR.set(k,impulseData(irParams(zone),sampleRate,mulberry32(11+ZONES.indexOf(zone)*101)))
 return IR.get(k)
}
// 소리가 풀린 뒤 한가할 때 구역 잔향을 하나씩 미리 계산(구역 첫 입장 끊김 방지)
export function warmIR(sampleRate,zones=ZONES){
 const list=zones.filter(z=>!IR.has(z+'@'+sampleRate))
 const idle=globalThis.requestIdleCallback||(f=>setTimeout(f,60))
 const next=()=>{const z=list.shift();if(z===undefined)return;irData(z,sampleRate);idle(next)}
 idle(next)
}
export function createReverb(ctx,dest,{seed=11}={}){
 const input=ctx.createGain()
 const wet=ctx.createGain();wet.gain.value=0
 const conv=[ctx.createConvolver(),ctx.createConvolver()]
 const g=[ctx.createGain(),ctx.createGain()]
 const cache=new Map()
 let active=0,zone=null
 for(let i=0;i<2;i++){
  g[i].gain.value=0
  input.connect(conv[i]).connect(g[i]).connect(wet)
 }
 wet.connect(dest)
 function buffer(z){
  if(!cache.has(z)){
   const [l,r]=irData(z,ctx.sampleRate)
   const b=ctx.createBuffer(2,l.length,ctx.sampleRate)
   b.copyToChannel(l,0);b.copyToChannel(r,1)
   cache.set(z,b)
  }
  return cache.get(z)
 }
 function ramp(param,pts,t,sec){
  param.cancelScheduledValues(t)
  param.setValueAtTime(param.value,t)
  for(const [p,v] of pts)param.linearRampToValueAtTime(v,t+p*sec)
 }
 // 구역 바꾸기. 처음엔 바로, 그다음부터는 sec(기본 1초)에 걸쳐 교차.
 function setZone(z,sec=FADE_S){
  if(!ZONES.includes(z))z='workroom'
  if(z===zone)return
  const t=ctx.currentTime,first=zone===null
  zone=z
  const next=1-active
  conv[next].buffer=buffer(z)
  const w=irParams(z).wet
  if(first||sec<=0){
   g[active].gain.setValueAtTime(0,t);g[next].gain.setValueAtTime(1,t);wet.gain.setValueAtTime(w,t)
  }else{
   const pts=crossfadeSteps(g[active].gain.value,g[next].gain.value)
   ramp(g[active].gain,pts.map(([p,o])=>[p,o]),t,sec)
   ramp(g[next].gain,pts.map(([p,,i])=>[p,i]),t,sec)
   ramp(wet.gain,[[1,w]],t,sec)
  }
  active=next
 }
 // 소리 하나를 잔향으로 보내는 마디(크기 level)
 function send(level=1){const s=ctx.createGain();s.gain.value=level;s.connect(input);return s}
 return {input,output:wet,setZone,send,zone:()=>zone}
}
