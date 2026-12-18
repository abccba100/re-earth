// 환경음 층: 구역마다 2~4겹을 모두 합성으로 깐다(녹음 0).
// 기준: 127년 버려진 지하 40 m 벙커에서 혼자 깨어난 사람이 듣는 소리. 아주 작고, 낮고, 되풀이가 들리지 않게.
//  - 계속 도는 층(바닥 웅웅거림, 덕트 바람, 환풍기 등)은 길고 불규칙한 무작위 흔들림으로 크기·높이가 천천히 바뀐다.
//  - 드문 한 번 소리(먼 배관 틱, 응축수 방울, 먼 금속 신음, 잔해 흘러내림)는 간격을 무작위로 뽑는다.
//  - 밤에는 −4 dB, 폭풍은 바깥에 가까운 구역일수록 크게(온실 유리에 모래).
// 브라우저에서는 ambience.setZone(구역)·setNight(참/거짓)·setStorm(0~1)만 부르면 된다.
// createAmbience(ctx, dest)는 오프라인 녹음(검사용 WAV)에도 그대로 쓴다.
import * as E from './engine.js'
import {noiseLoop,noise,biquad,gainNode,mulberry32} from './noise.js'
import {createReverb} from './reverb.js'
import {bank as sampleBank,preload} from './samples.js'

export const NIGHT_DB=-4
export const ZONE_FADE_S=2.5
// 구역 → 층 목록 [종류, 크기 dB, 추가 값]
export const ZONE_LAYERS={
 workroom:  [['hum',-31,{hz:50}],['duct',-35,{hz:420}],['drip',-27],['ticks',-33]],
 greenhouse:[['hum',-36,{hz:45}],['glass',-34],['rustle',-37],['drip',-30]],
 corridor:  [['hum',-32,{hz:42}],['duct',-32,{hz:300}],['groan',-29],['ticks',-34]],
 cryo:      [['cold',-31],['groan',-31],['drip',-29],['gurgle',-40]],
 life:      [['fan',-29],['hum',-31,{hz:55}],['ticks',-35],['fluoro',-41]],
 collapsed: [['duct',-36,{hz:240}],['settle',-31],['drip',-31],['gurgle',-42]],
 storage:   [['hum',-35,{hz:38}],['settle',-33],['groan',-32],['gurgle',-39]],
 airlock:   [['duct',-33,{hz:180,gusty:true}],['groan',-31],['ticks',-35]],
}
export const LAYER_KINDS=['hum','duct','drip','ticks','glass','rustle','groan','cold','fan','settle','gurgle','fluoro']
// 폭풍이 들리는 정도(바깥과 얼마나 가까운가). 0.5 아래는 벽 너머처럼 저역만.
export const STORM_EXPOSURE={greenhouse:1,airlock:.6,workroom:.3,corridor:.2,collapsed:.25,storage:.12,cryo:.1,life:.12}
export const STORM_DB=-22
export const dbToGain=db=>10**(db/20)
export const nightGain=night=>night?dbToGain(NIGHT_DB):1
// 폭풍 크기(0~1)와 구역 → 모래·바람 크기, 저역 통과 주파수
export function stormMix(level,zone){
 const l=Math.min(1,Math.max(0,Number(level)||0)),x=STORM_EXPOSURE[zone]??.15
 return {gain:l*x*dbToGain(STORM_DB),hz:x>=.5?9000:900+x*1600}
}

// ── 층 만들기(브라우저·오프라인 공통) ──
// 각 층: {out, tick(until), stop(t)} — tick은 until 시각까지 흔들림·한 번 소리를 미리 잡아 둔다.
function makeLayer(ctx,kind,db,opt,io,rng){
 const R=(a,b)=>a+(b-a)*rng()
 const out=gainNode(ctx,dbToGain(db));out.connect(io.dest)
 const srcs=[]
 const t0=ctx.currentTime
 const send=lvl=>{const s=gainNode(ctx,lvl);s.connect(io.rev);return s}
 // 공통 한 번 소리: 잡음 조각
 function grain(t,{kind:nk='white',type='bandpass',hz=2000,q=1,len=.05,peak=1,a=.002,to,dest=out,rev=0}){
  const s=ctx.createBufferSource();s.buffer=noise(ctx,nk)
  const f=biquad(ctx,type,hz,q);if(to)f.frequency.exponentialRampToValueAtTime(to,t+len)
  const g=gainNode(ctx,0)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+a,len/4)
  s.connect(f).connect(g).connect(dest)
  if(rev)g.connect(send(rev))
  s.start(t,R(0,s.buffer.duration-len-1),len+.6)
 }
 function tone(t,{hz,to,type='sine',len=.3,peak=1,a=.005,dest=out,rev=0,filter}){
  const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(hz,t)
  if(to)o.frequency.exponentialRampToValueAtTime(to,t+len)
  const g=gainNode(ctx,0)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+a,len/4)
  let n=o;if(filter){n=o.connect(filter)}
  n.connect(g).connect(dest)
  if(rev)g.connect(send(rev))
  o.start(t);o.stop(t+a+len*1.8+.1)
 }
 const osc=(type,hz)=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=hz;o.start(t0);srcs.push(o);return o}
 const loop=k=>{const s=noiseLoop(ctx,k,t0,rng);srcs.push(s);return s}
 // 흔들림·한 번 소리 일정: [다음 시각, 간격 뽑기, 할 일]
 const jobs=[]
 const every=(first,next,fn)=>jobs.push({at:t0+first,next,fn})

 if(kind==='hum'){
  // 바닥 웅웅거림: 기본음 + 살짝 어긋난 2배음 + 아주 낮은 갈색 잡음
  const hz=opt.hz||48
  const a=osc('sine',hz),b=osc('sine',hz*2.003),ga=gainNode(ctx,.7),gb=gainNode(ctx,.22)
  const rum=loop('brown'),lp=biquad(ctx,'lowpass',110,.5),gr=gainNode(ctx,.5)
  const amp=gainNode(ctx,1)
  a.connect(ga).connect(amp);b.connect(gb).connect(amp);rum.connect(lp).connect(gr).connect(amp);amp.connect(out)
  every(R(1,4),()=>R(4,11),t=>{
   amp.gain.setTargetAtTime(dbToGain(R(-3.5,1)),t,R(1.5,4))
   a.frequency.setTargetAtTime(hz*R(.992,1.008),t,R(2,5));b.frequency.setTargetAtTime(hz*2.003*R(.994,1.006),t,R(2,5))
   gb.gain.setTargetAtTime(R(.12,.3),t,R(2,6))
  })
 }else if(kind==='duct'){
  // 덕트 바람: 분홍 잡음 대역 통과, 중심과 크기가 천천히 떠돈다. gusty면 가끔 크게 분다.
  const hz=opt.hz||400
  const s=loop('pink'),bp=biquad(ctx,'bandpass',hz,.9),lp=biquad(ctx,'lowpass',hz*3,.4),amp=gainNode(ctx,1)
  s.connect(bp).connect(lp).connect(amp).connect(out)
  every(R(.5,3),()=>R(3,9),t=>{
   bp.frequency.setTargetAtTime(hz*R(.7,1.4),t,R(1.5,4))
   amp.gain.setTargetAtTime(dbToGain(opt.gusty&&rng()<.25?R(0,3):R(-6,-1)),t,R(1,3.5))
  })
 }else if(kind==='drip'){
  // 응축수 한 방울: 짧은 높이 떨어짐 + 잔향 넉넉히. 가끔 두 방울 잇달아.
  // 녹음 방울이 불러와져 있으면 그것을, 아니면 합성을 낸다(응축수 떨어지는 자리·간격은 같다)
  const dripSample=(t,peak)=>{
   const b=io.samples?.buffer('drip',rng);if(!b)return false
   const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=R(.94,1.06)
   const g=gainNode(ctx,peak*dbToGain(R(-8,-3)))
   s.connect(g).connect(out);g.connect(send(.5));s.start(t)
   return true
  }
  every(R(.8,4),()=>R(2.5,9),t=>{
   const hz=R(950,1500)
   if(!dripSample(t,1)){
    tone(t,{hz,to:hz*R(.55,.7),len:.045,peak:1,a:.001,rev:.9})
    grain(t,{hz:hz*2.2,q:3,len:.012,peak:.25,rev:.5})
   }
   if(rng()<.2){
    const dt=R(.35,.9)
    if(!dripSample(t+dt,.6)){const h2=hz*R(.9,1.05);tone(t+dt,{hz:h2,to:h2*.6,len:.04,peak:.6,a:.001,rev:.9})}
   }
  })
 }else if(kind==='ticks'){
  // 먼 배관이 식으며 내는 틱: 좁은 대역 딸깍 1~3번, 저역 통과로 멀게
  const far=biquad(ctx,'lowpass',2200,.5);far.connect(out)
  every(R(1.5,6),()=>R(5,16),t=>{
   const n=1+Math.floor(rng()*3);let tt=t
   for(let i=0;i<n;i++){grain(tt,{hz:R(1500,3000),q:7,len:.018,peak:R(.5,1),dest:far,rev:.8});tt+=R(.25,.9)}
  })
 }else if(kind==='glass'){
  // 두꺼운 온실 유리가 바람에 낮게 떠는 소리: 갈색 잡음 좁은 대역, 느린 맥놀이
  const s=loop('brown'),bp=biquad(ctx,'bandpass',140,5),amp=gainNode(ctx,1)
  const lfo=osc('sine',R(.05,.11)),lg=gainNode(ctx,.35)
  lfo.connect(lg).connect(amp.gain)
  s.connect(bp).connect(amp).connect(out)
  every(R(1,4),()=>R(5,12),t=>{bp.frequency.setTargetAtTime(R(115,175),t,R(2,5));lfo.frequency.setTargetAtTime(R(.04,.13),t,3)})
 }else if(kind==='rustle'){
  // 잎 스침: 아주 작고 따뜻하게(높은 대역 짧은 알갱이 몇 개)
  every(R(2,7),()=>R(6,15),t=>{
   const n=3+Math.floor(rng()*5);let tt=t
   for(let i=0;i<n;i++){grain(tt,{type:'bandpass',hz:R(2500,4500),q:1.2,len:R(.04,.12),peak:R(.3,.8),a:.01,rev:.25});tt+=R(.03,.12)}
  })
 }else if(kind==='groan'){
  // 먼 금속 신음: 낮은 삼각파가 천천히 휘며, 비정수 배음을 조금 얹는다. 드물게.
  const lp=biquad(ctx,'lowpass',420,.6);lp.connect(out)
  every(R(4,16),()=>R(18,45),t=>{
   const hz=R(58,105),len=R(2.5,5),bend=R(.92,1.08)
   for(const [ratio,pk] of [[1,1],[2.76,.28],[5.4,.08]]){
    const o=ctx.createOscillator();o.type='triangle'
    o.frequency.setValueAtTime(hz*ratio,t);o.frequency.linearRampToValueAtTime(hz*ratio*bend,t+len)
    const g=gainNode(ctx,0)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+len*.35);g.gain.linearRampToValueAtTime(pk*.6,t+len*.7);g.gain.linearRampToValueAtTime(0,t+len)
    o.connect(g).connect(lp);g.connect(send(.6))
    o.start(t);o.stop(t+len+.05)
   }
  })
 }else if(kind==='cold'){
  // 동면실: 아주 낮은 냉기 울림 + 통풍구의 가는 쉿
  const a=osc('sine',31),ga=gainNode(ctx,.8)
  const h=loop('white'),hp=biquad(ctx,'highpass',5200,.4),gh=gainNode(ctx,.035)
  const rum=loop('brown'),lp=biquad(ctx,'lowpass',70,.5),gr=gainNode(ctx,.6)
  a.connect(ga).connect(out);h.connect(hp).connect(gh).connect(out);rum.connect(lp).connect(gr).connect(out)
  every(R(1,4),()=>R(5,13),t=>{ga.gain.setTargetAtTime(R(.5,1),t,R(2,5));gh.gain.setTargetAtTime(R(.015,.045),t,R(2,6));a.frequency.setTargetAtTime(R(29.5,32.5),t,4)})
 }else if(kind==='fan'){
  // 생명 유지실 환풍기: 낡은 모터라 회전이 고르지 않다. 가끔 작게 삐걱.
  const m=osc('sawtooth',24),lp=biquad(ctx,'lowpass',170,.7),gm=gainNode(ctx,.6)
  const blade=loop('pink'),bp=biquad(ctx,'bandpass',850,.8),gbl=gainNode(ctx,.35)
  const wob=osc('sine',R(.3,.6)),wg=gainNode(ctx,.6);wob.connect(wg).connect(m.frequency)
  m.connect(lp).connect(gm).connect(out);blade.connect(bp).connect(gbl).connect(out)
  every(R(.5,2),()=>R(2,5),t=>{m.frequency.setTargetAtTime(R(22,26.5),t,R(.6,1.8));gbl.gain.setTargetAtTime(R(.22,.45),t,1.2);wob.frequency.setTargetAtTime(R(.2,.8),t,1)})
  every(R(10,30),()=>R(25,60),t=>{const hz=R(1100,1400);tone(t,{hz,to:hz*R(.82,.95),len:R(.18,.35),peak:.12,a:.03,type:'triangle',rev:.4})})
 }else if(kind==='settle'){
  // 무너진 곳 잔해가 조금씩 흘러내림: 낮은 알갱이 무더기, 드물게
  every(R(2,9),()=>R(10,25),t=>{
   const n=4+Math.floor(rng()*9);let tt=t
   for(let i=0;i<n;i++){grain(tt,{kind:'brown',type:'lowpass',hz:R(700,1600),q:.7,len:R(.02,.07),peak:R(.3,1),rev:.5});tt+=R(.02,.15)}
  })
 }
 else if(kind==='gurgle'||kind==='fluoro'){
  // 녹음 반복음: 불러와지는 대로 이어 붙여 돌린다(합성 층은 그대로 아래에 깔려 있다).
  //  gurgle 배관 꾸르륵: 벽 너머처럼 저역만, fluoro 형광등: 아주 작게 + 고역을 눕힘
  const lp=biquad(ctx,'lowpass',kind==='gurgle'?650:5200,.5),amp=gainNode(ctx,1);lp.connect(amp).connect(out)
  if(kind==='gurgle')amp.connect(send(.4))
  let src=null
  const tryStart=t=>{
   if(src)return
   const b=io.samples?.buffer(kind,rng);if(!b)return
   src=ctx.createBufferSource();src.buffer=b;src.loop=true
   amp.gain.setValueAtTime(0,t);amp.gain.setTargetAtTime(1,t,1.2)
   src.connect(lp);src.start(t,R(0,b.duration));srcs.push(src)
  }
  every(.2,()=>1.5,t=>{
   tryStart(t)
   // 꾸르륵은 크기가 천천히 오르내려 되풀이가 들리지 않게
   if(kind==='gurgle'&&src)amp.gain.setTargetAtTime(dbToGain(R(-8,0)),t+2,R(2,5))
  })
 }
 function tick(until){
  for(const j of jobs)while(j.at<until){j.fn(Math.max(j.at,ctx.currentTime));j.at+=j.next()}
 }
 function stop(t){
  for(const s of srcs)try{s.stop(t)}catch{}
  jobs.length=0
  setTimeout?.(()=>{try{out.disconnect()}catch{}},Math.max(0,(t-ctx.currentTime)*1000+200))
 }
 return {out,tick,stop}
}

// 폭풍 층: 모래가 유리에 부딪히는 알갱이(흰 잡음을 빠르게 떨리는 크기로) + 낮은 바람
function makeStorm(ctx,dest,rng){
 const R=(a,b)=>a+(b-a)*rng()
 const t0=ctx.currentTime
 const master=gainNode(ctx,0),lp=biquad(ctx,'lowpass',9000,.4)
 master.connect(lp).connect(dest)
 const sand=noiseLoop(ctx,'white',t0,rng),sbp=biquad(ctx,'bandpass',4200,.6),sAmp=gainNode(ctx,.25)
 // 알갱이 밀도: 갈색 잡음을 25 Hz 아래로 걸러 절댓값으로 바꿔 크기에 더한다
 const mod=noiseLoop(ctx,'brown',t0,rng),mlp=biquad(ctx,'lowpass',25,.5),ws=ctx.createWaveShaper()
 const curve=new Float32Array(257);for(let i=0;i<257;i++)curve[i]=Math.abs(i/128-1)*1.6
 ws.curve=curve
 sand.connect(sbp).connect(sAmp).connect(master)
 mod.connect(mlp).connect(ws).connect(sAmp.gain)
 const wind=noiseLoop(ctx,'pink',t0,rng),wlp=biquad(ctx,'lowpass',380,.6),wAmp=gainNode(ctx,.9)
 wind.connect(wlp).connect(wAmp).connect(master)
 let next=t0
 return {
  set(level,zone,sec=1.5){const m=stormMix(level,zone),t=ctx.currentTime;master.gain.setTargetAtTime(m.gain,t,sec/3);lp.frequency.setTargetAtTime(m.hz,t,sec/3)},
  tick(until){while(next<until){const t=Math.max(next,ctx.currentTime);wlp.frequency.setTargetAtTime(R(250,600),t,R(.8,2.5));wAmp.gain.setTargetAtTime(R(.5,1.2),t,R(.6,2));next+=R(1.5,5)}},
  stop(t){for(const s of [sand,mod,wind])try{s.stop(t)}catch{}}
 }
}

// 환경음 한 벌. dest는 출력(엔진의 환경 버스 또는 오프라인 문맥의 destination).
export function createAmbience(ctx,dest,{rng=Math.random,seed,samples=null}={}){
 if(seed!=null)rng=mulberry32(seed)
 const master=gainNode(ctx,1);master.connect(dest)
 const rev=createReverb(ctx,master,{seed:23})
 let zone=null,group=null,storm=null,stormLevel=0,night=false
 function setZone(z,sec=ZONE_FADE_S){
  if(!ZONE_LAYERS[z])z='workroom'
  if(z===zone)return
  const t=ctx.currentTime,first=zone===null
  zone=z
  rev.setZone(z,first?0:sec)
  if(group){
   const old=group
   old.g.gain.cancelScheduledValues(t);old.g.gain.setTargetAtTime(0,t,sec/4)
   for(const l of old.layers)l.stop(t+sec+.5)
  }
  const g=gainNode(ctx,first?1:0);g.connect(master)
  if(!first)g.gain.setTargetAtTime(1,t,sec/4)
  const io={dest:g,rev:rev.input,samples}
  group={g,layers:ZONE_LAYERS[z].map(([k,db,o])=>makeLayer(ctx,k,db,o||{},io,rng))}
  storm?.set(stormLevel,zone,sec)
  schedule(4)
 }
 function setNight(on){night=!!on;master.gain.setTargetAtTime(nightGain(night),ctx.currentTime,.8)}
 function setStorm(level){
  stormLevel=Math.min(1,Math.max(0,Number(level)||0))
  if(!storm&&stormLevel>0)storm=makeStorm(ctx,master,rng)
  storm?.set(stormLevel,zone||'workroom')
 }
 // 앞으로 horizon초 동안 일어날 흔들림·한 번 소리를 미리 잡는다
 function schedule(horizon=4){
  const until=ctx.currentTime+horizon
  if(group)for(const l of group.layers)l.tick(until)
  storm?.tick(until)
 }
 let timer=null
 function start(){if(!timer)timer=setInterval(()=>schedule(4),1000)}
 function stop(){
  clearInterval(timer);timer=null
  const t=ctx.currentTime
  master.gain.setTargetAtTime(0,t,.3)
  if(group)for(const l of group.layers)l.stop(t+1.5)
  storm?.stop(t+1.5)
  group=null;storm=null;zone=null
 }
 return {setZone,setNight,setStorm,schedule,start,stop,zone:()=>zone,isNight:()=>night,storm:()=>stormLevel,output:master}
}

// ── 게임에서 쓰는 한 벌(엔진의 환경 버스) ──
// 소리가 풀리기 전에 부른 값은 기억했다가 풀리는 순간 적용한다.
const want={zone:null,night:false,storm:0}
let inst=null,ictx=null
function live(){
 if(!E.ready())return null
 const ctx=E.context()
 if(ictx!==ctx){ictx=ctx;inst=createAmbience(ctx,E.bus('amb'),{samples:sampleBank});inst.start()
  preload(['drip','gurgle','fluoro'])}
 return inst
}
function sync(){
 const a=live();if(!a)return
 if(want.zone)a.setZone(want.zone)
 a.setNight(want.night);a.setStorm(want.storm)
}
E.onUnlock(sync)
// 같은 값이면 아무것도 하지 않는다(매 프레임 불러도 자동화 이벤트가 쌓이지 않게). 폭풍은 0.01 단위로 비교
export const ambience={
 setZone(z){if(z===want.zone&&inst)return;want.zone=z;sync()},
 setNight(on){on=!!on;if(on===want.night&&inst)return;want.night=on;sync()},
 setStorm(level){const v=Math.round(Math.min(1,Math.max(0,Number(level)||0))*100)/100;if(v===want.storm&&inst)return;want.storm=v;sync()},
 stop(){want.zone=null;if(inst){inst.stop();inst=null;ictx=null}},
 state:()=>({...want}),
}
export default ambience
