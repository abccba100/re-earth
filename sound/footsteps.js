// 발소리(합성): 장화 고무창, 느리고 무게 있게. 뒤꿈치 쿵 → 고무창 닿음 → 앞꿈치 구름 + 바닥 재질 층.
//  grate 철판 격자: 낮게 울리는 철판 + 녹 가루 사각거림
//  concrete 콘크리트: 둔한 닿음 + 짧은 모래 긁힘
//  wet 젖은 바닥: 얕은 물 찰박 + 작은 출렁임
//  soil 흙길: 마르고 굳은 흙 부서지는 알갱이
// 허기: 느리고 발을 끄는 소리(앞에 긁힘, 뒤꿈치·앞꿈치 사이가 길어짐). 달리기: 조금 크고 짧게.
// 발을 디딜 시점은 부르는 쪽이 정한다: stepInterval({run,hungry}) 초마다 footsteps.step({...}).
// 위쪽 순수 함수(재질 표, 간격, 한 걸음 값 뽑기)는 sound/footsteps.test.js로 확인한다.
import * as E from './engine.js'
import {noise,biquad,gainNode} from './noise.js'
import {getReverb} from './space.js'
import {playSample,isLoaded} from './samples.js'

export const WALK_S=.52
export const RUN_S=.34
export const HUNGRY_SLOW=1.25
export const MATERIAL_NAMES=['grate','concrete','wet','soil']
// 걸음 간격(초). 허기면 1.25배 느리다.
export function stepInterval({run=false,hungry=false}={}){
 return (run?RUN_S:WALK_S)*(hungry?HUNGRY_SLOW:1)
}

// 재질별 기본 값
//  thump 뒤꿈치 저음(Hz·길이·크기), sole 고무창 닿음 저역 통과(Hz), ring 철판 울림, grit 사각임, splash 물, rev 잔향 보내기
export const MATERIALS={
 grate:   {thumpHz:92, thumpLen:.10,thumpPeak:.85,soleHz:900, solePeak:.55,ring:[[176,.32,.22],[259,.26,.13],[413,.18,.05]],grit:{count:5,hz:3800,len:.014,peak:.14},splash:null,rev:.5},
 concrete:{thumpHz:104,thumpLen:.08,thumpPeak:.9, soleHz:1100,solePeak:.6, ring:[],grit:{count:2,hz:2400,len:.03,peak:.12},splash:null,rev:.35},
 wet:     {thumpHz:84, thumpLen:.09,thumpPeak:.6, soleHz:800, solePeak:.4, ring:[],grit:null,splash:{hz:1500,to:600,len:.15,peak:.5,slosh:.25},rev:.4},
 soil:    {thumpHz:76, thumpLen:.08,thumpPeak:.55,soleHz:700, solePeak:.4, ring:[],grit:{count:10,hz:3000,len:.012,peak:.2},splash:null,rev:.2},
}
// 재질 이름 → 값(모르는 재질은 콘크리트). 복사본을 돌려준다.
export function materialParams(name){
 const m=MATERIALS[name]||MATERIALS.concrete
 return JSON.parse(JSON.stringify(m))
}

// 한 걸음 값: 재질 + 달리기·허기 + 걸음마다 조금씩 다르게(rng 주입 가능)
export function stepParams({material='concrete',run=false,hungry=false}={},rng=Math.random){
 const m=materialParams(material)
 const R=(a,b)=>a+(b-a)*rng()
 const pitch=R(.92,1.08)
 const gain=(run?1.2:1)*(hungry?.85:1)*R(.88,1.12)
 const drag=hungry?{len:R(.13,.2),hz:R(900,1500),peak:R(.18,.28)}:null
 return {
  material:MATERIALS[material]?material:'concrete',
  gain,
  delay:drag?drag.len*.6:0,                    // 끌다가 뒤꿈치가 닿는다
  thumpHz:m.thumpHz*pitch*(run?1.06:1),thumpLen:m.thumpLen*R(.9,1.1),thumpPeak:m.thumpPeak,
  soleHz:m.soleHz*R(.85,1.15),solePeak:m.solePeak*R(.85,1.1),
  toeDelay:(run?.035:.075)*(hungry?1.4:1)*R(.85,1.15),toePeak:(run?.6:.45)*R(.8,1.15),
  ring:m.ring.map(([hz,len,pk])=>[hz*pitch*R(.98,1.02),len*R(.85,1.15),pk*R(.7,1.2)]),
  grit:m.grit&&{...m.grit,count:Math.max(1,Math.round(m.grit.count*R(.6,1.4)*(run?1.3:1))),hz:m.grit.hz*R(.85,1.2)},
  splash:m.splash&&{...m.splash,hz:m.splash.hz*R(.85,1.15),len:m.splash.len*R(.85,1.2)},
  drag,
  rev:m.rev,
  pan:0,
 }
}

// 한 걸음을 소리로: engine.play에 넘기는 합성 함수 synth(ctx, out, {t}) → {duration}
export function stepSynth(p,{rev=null}={}){
 return (ctx,out,{t})=>{
  const bus=gainNode(ctx,p.gain)
  let dest=bus
  if(p.pan&&ctx.createStereoPanner){const sp=ctx.createStereoPanner();sp.pan.value=p.pan;bus.connect(sp).connect(out)}else bus.connect(out)
  if(rev&&p.rev>0){const s=gainNode(ctx,p.rev);bus.connect(s).connect(rev)}
  const env=(g,at,a,peak,len)=>{g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+a);g.gain.setTargetAtTime(0,at+a,len/4);return g}
  const nz=(kind,type,hz,q,at,a,peak,len,to)=>{
   const s=ctx.createBufferSource();s.buffer=noise(ctx,kind)
   const f=biquad(ctx,type,hz,q);if(to)f.frequency.exponentialRampToValueAtTime(to,at+len)
   s.connect(f).connect(env(gainNode(ctx,0),at,a,peak,len)).connect(dest)
   s.start(at,Math.random()*(s.buffer.duration-1),len+.5)
  }
  const tone=(type,hz,to,at,a,peak,len)=>{
   const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(hz,at);if(to)o.frequency.exponentialRampToValueAtTime(to,at+len)
   o.connect(env(gainNode(ctx,0),at,a,peak,len)).connect(dest);o.start(at);o.stop(at+a+len*1.8+.05)
  }
  let end=t
  // 허기: 발을 끌며 바닥을 긁는다
  if(p.drag){nz('pink','bandpass',p.drag.hz,.7,t,p.drag.len*.7,p.drag.peak,p.drag.len,p.drag.hz*.7);end=t+p.drag.len}
  const h=t+p.delay
  // 뒤꿈치: 낮은 쿵(높이가 떨어지며) + 고무창 닿음(둔한 잡음, 높은 대역 없음)
  tone('sine',p.thumpHz,p.thumpHz*.6,h,.004,p.thumpPeak,p.thumpLen)
  nz('brown','lowpass',p.soleHz,.6,h,.003,p.solePeak,.07)
  // 앞꿈치 구름
  const toe=h+p.toeDelay
  nz('brown','lowpass',p.soleHz*1.1,.6,toe,.006,p.solePeak*p.toePeak,.06)
  tone('sine',p.thumpHz*1.15,p.thumpHz*.75,toe,.004,p.thumpPeak*p.toePeak*.6,p.thumpLen*.7)
  end=Math.max(end,toe+.2)
  // 철판이 낮게 울림
  for(const [hz,len,pk] of p.ring){tone('triangle',hz,hz*.985,h+.002,.003,pk,len);end=Math.max(end,h+len*1.5)}
  // 녹 가루·모래·흙 알갱이
  if(p.grit){
   let tt=h+.004
   for(let i=0;i<p.grit.count;i++){nz('white','highpass',p.grit.hz*(.85+Math.random()*.3),.8,tt,.001,p.grit.peak*(.6+Math.random()*.6),p.grit.len);tt+=.006+Math.random()*.02}
   end=Math.max(end,tt+.05)
  }
  // 얕은 물
  if(p.splash){
   const s=p.splash
   nz('white','bandpass',s.hz,.9,h+.005,.008,s.peak,s.len,s.to)
   nz('white','bandpass',s.hz*.6,1.2,toe+.02,.02,s.peak*s.slosh,s.len*.9,s.to*.8)
   end=Math.max(end,toe+s.len+.1)
  }
  return {duration:end-t+.15}
 }
}

// ── 게임에서 쓰는 쪽 ──
let foot=0
// 한 걸음 크기(배율) → dB
const gainDbOf=g=>20*Math.log10(Math.max(1e-3,g))
export const footsteps={
 // 한 걸음 디디기. 좌우 발이 번갈아 아주 조금 다른 쪽에서 들린다.
 step(opts={}){
  const p=stepParams(opts)
  p.pan=(foot++%2?1:-1)*.06
  if(!E.ready())return null
  const rev=getReverb()?.input||null
  const synth=()=>E.play(stepSynth(p,{rev}),{bus:'sfx',key:'footstep',maxVoices:3,pitchVar:0,gainVar:0,gain:.6})
  // 녹음 발소리: 철판·콘크리트·물은 그대로, 흙은 콘크리트를 −8 dB로 낮추고 저역만 남긴 뒤 합성 사각임을 얹는다.
  const m=p.material,soil=m==='soil'
  const name='step.'+(soil?'concrete':m)
  const g=gainDbOf(p.gain)+(soil?-8:0)
  const sample=()=>playSample(name,{gainDb:g,rate:opts.run?1.06:opts.hungry?.94:1,lowpassHz:soil?1800:undefined,
   key:'footstep',maxVoices:3,delay:p.delay,revNode:rev,rev:p.rev*.5,fallback:synth})
  if(soil&&isLoaded('step.concrete')){
   // 사각임(알갱이)만: 뒤꿈치 쿵·고무창은 녹음이 맡는다
   const grit={...p,thumpPeak:0,solePeak:0,ring:[],drag:null,gain:p.gain*.7}
   const r=sample()
   E.play(stepSynth(grit,{rev}),{bus:'sfx',key:'footstep-grit',maxVoices:3,pitchVar:0,gainVar:0,gain:.6})
   return r
  }
  return sample()
 },
 interval:stepInterval,
}
export default footsteps
