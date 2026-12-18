// 2장 합성음: 밸브 삐걱임·배관 울림·물 흐름·안전 밸브 분출, 양액 거품, 폭풍 경보·환기창 철컹.
// lampaudio.js처럼 따로 문맥을 만들고 setMuted()로 음소거를 따른다.
let ctx,bus,noise,muted=false,unlocked=false
const LEVEL=.6
for(const e of ['pointerdown','keydown'])globalThis.addEventListener?.(e,()=>{unlocked=true;if(ctx?.state==='suspended')ctx.resume().catch(()=>{})},{capture:true})
let vol=1
export function setMuted(v){muted=!!v;if(ctx)bus.gain.setTargetAtTime(muted?0:LEVEL*vol,ctx.currentTime,.04)}
export function setVolume(v){vol=v;if(ctx)bus.gain.setTargetAtTime(muted?0:LEVEL*vol,ctx.currentTime,.04)}
function ready(){
 if(!unlocked||!globalThis.AudioContext)return false
 if(!ctx){
  ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=muted?0:LEVEL*vol;bus.connect(ctx.destination)
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const d=noise.getChannelData(0);let b=0
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  // 뒤쪽 절반은 갈색 잡음(낮은 울림용)
  for(let i=d.length>>1;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.5}
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 return ctx.state!=='closed'
}
const now=()=>ctx.currentTime
function env(g,t,a,peak,len){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+a,len/4);return g}
function burst(t,{peak=.3,a=.002,len=.1,type='highpass',freq=2000,q=.7,brown=false,to}){
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,t);f.Q.value=q
 if(to)f.frequency.exponentialRampToValueAtTime(to,t+len)
 s.connect(f).connect(env(g,t,a,peak,len)).connect(bus)
 const half=noise.duration/2,off=(brown?half:0)+Math.random()*Math.max(0,half-len-.05)
 s.start(t,off,len+.3)
}
function tone(t,{hz,to,peak=.2,a=.004,len=.3,type='sine'}){
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.setValueAtTime(hz,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len)
 o.connect(env(g,t,a,peak,len)).connect(bus);o.start(t);o.stop(t+len*1.6+.05)
}
// 끝나지 않는 잡음 한 줄(필터·크기만 바꿔 쓴다)
function loop(type,freq,q,brown){
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;s.loop=true
 if(brown){s.loopStart=noise.duration/2;s.loopEnd=noise.duration}
 f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0
 s.connect(f).connect(g).connect(bus);s.start(0,brown?noise.duration/2:0)
 return{f,g}
}

// ── 밸브 ──
// 매 프레임 호출. flow 0~1: 물 흐름·배관 울림, strain 0~1: 너무 빨리 돌릴 때 끼익
let pipe=null
export function valveLoop(flow=0,strain=0){
 if(!ready())return
 const t=now()
 if(!pipe){
  const water=loop('bandpass',700,.8,false),rush=loop('lowpass',260,.6,true)
  const o=ctx.createOscillator(),og=ctx.createGain(),of=ctx.createBiquadFilter()
  o.type='sawtooth';o.frequency.value=58;of.type='lowpass';of.frequency.value=180;of.Q.value=6;og.gain.value=0
  o.connect(of).connect(og).connect(bus);o.start()
  // 끼익: 대역 잡음 + 높은 톱니가 흔들리며
  const sq=ctx.createOscillator(),sqf=ctx.createBiquadFilter(),sqg=ctx.createGain()
  sq.type='sawtooth';sq.frequency.value=920;sqf.type='bandpass';sqf.frequency.value=1400;sqf.Q.value=9;sqg.gain.value=0
  sq.connect(sqf).connect(sqg).connect(bus);sq.start()
  pipe={water,rush,o,og,sq,sqg,sqf}
 }
 const f=Math.max(0,Math.min(1,flow)),k=Math.max(0,Math.min(1,strain))
 pipe.water.g.gain.setTargetAtTime(.09*f*f,t,.12)
 pipe.water.f.frequency.setTargetAtTime(450+900*f,t,.2)
 pipe.rush.g.gain.setTargetAtTime(.35*f,t,.15)
 pipe.og.gain.setTargetAtTime(.05*f,t,.2)
 pipe.o.frequency.setTargetAtTime(52+14*f+Math.random()*1.5,t,.1)
 const wob=Math.sin(t*23)*60+Math.sin(t*7.1)*90
 pipe.sq.frequency.setTargetAtTime(820+380*k+wob,t,.03)
 pipe.sqf.frequency.setTargetAtTime(1100+900*k,t,.05)
 pipe.sqg.gain.setTargetAtTime(k>.15?.05*(k-.15)/.85:0,t,.05)
}
export function valveStop(){if(!pipe||!ctx)return;const t=now();for(const g of [pipe.water.g,pipe.rush.g,pipe.og,pipe.sqg])g.gain.setTargetAtTime(0,t,.25)}
// 핸들이 한 칸 돌아갈 때 녹슨 쇠 삐걱임 + 딸깍
export function creak(force=.5){
 if(!ready())return
 const t=now()
 burst(t,{peak:.08+.1*force,a:.02,len:.22,type:'bandpass',freq:180,to:90,q:3,brown:false})
 tone(t,{hz:140+Math.random()*30,to:95,peak:.05*force,a:.01,len:.2,type:'sawtooth'})
 tone(t+.12,{hz:2300,to:2100,peak:.025,a:.001,len:.05,type:'triangle'})
}
// 안전 밸브 분출: 퍽 + 넓은 쉬익 1.2초 + 물 튀는 소리
export function hiss(){
 if(!ready())return
 const t=now()
 tone(t,{hz:90,to:40,peak:.6,a:.002,len:.4})
 burst(t,{peak:.55,a:.002,len:.08,type:'highpass',freq:900})
 burst(t+.01,{peak:.38,a:.03,len:1.4,type:'highpass',freq:2600,to:4200})
 burst(t+.01,{peak:.22,a:.05,len:1.2,type:'bandpass',freq:1200,q:.5})
 for(let i=0;i<18;i++){const d=.05+Math.random()*1.1;burst(t+d,{peak:.03+Math.random()*.05,len:.03,type:'bandpass',freq:1500+Math.random()*2500,q:3})}
 // 배관이 탕 울리는 잔향
 for(const [hz,p,l] of [[113,.08,1.8],[187,.05,1.4],[301,.03,1]])tone(t+.02,{hz,to:hz*.98,peak:p,a:.01,len:l,type:'triangle'})
}
// 압력이 맞았을 때: 묵직한 쿵 + 맑은 확인음
export function settle(){
 if(!ready())return
 const t=now()
 tone(t,{hz:70,to:48,peak:.3,a:.01,len:.6})
 tone(t+.1,{hz:880,peak:.05,a:.004,len:.5,type:'triangle'})
 tone(t+.22,{hz:1320,peak:.045,a:.004,len:.7,type:'triangle'})
}

// ── 양액 ──
// kind: 'a' 'b' 'acid' 'water'
export function pour(kind='a'){
 if(!ready())return
 const t=now()
 if(kind==='water'){burst(t,{peak:.12,a:.06,len:.9,type:'bandpass',freq:900,q:.6});for(let i=0;i<10;i++){const f=380+Math.random()*500;tone(t+Math.random()*.7,{hz:f,to:f*1.6,peak:.02,len:.09})};return}
 // 유리병 딸깍 + 방울 몇 개 + 거품
 tone(t,{hz:2700,peak:.03,a:.001,len:.12,type:'triangle'})
 const n=kind==='acid'?4:6
 for(let i=0;i<n;i++){const f=600+Math.random()*800;tone(t+.08+i*.06+Math.random()*.03,{hz:f,to:f*1.9,peak:.035,a:.003,len:.08})}
 if(kind==='acid')burst(t+.1,{peak:.05,a:.02,len:.5,type:'highpass',freq:4000})
}
export function blip(ok=true){
 if(!ready())return
 const t=now()
 if(ok){tone(t,{hz:660,peak:.05,len:.12,type:'square'});tone(t+.11,{hz:990,peak:.05,len:.22,type:'square'})}
 else{tone(t,{hz:220,peak:.05,len:.18,type:'square'});tone(t+.14,{hz:185,peak:.05,len:.28,type:'square'})}
}

// ── 폭풍 ──
// 두 음(330/247Hz) 번갈아, 낮고 둔하게
export function siren(n=2){
 if(!ready())return
 const t=now()
 for(let i=0;i<n;i++){
  tone(t+i*1.1,{hz:330,peak:.05,a:.05,len:.5,type:'square'})
  tone(t+i*1.1+.55,{hz:247,peak:.05,a:.05,len:.5,type:'square'})
 }
}
// 바람: 폭풍 세기 0~1을 매 프레임
let wind=null
export function windLoop(level=0){
 if(!ready())return
 const t=now()
 if(!wind)wind={a:loop('bandpass',500,1.2,false),b:loop('lowpass',160,.7,true)}
 const k=Math.max(0,Math.min(1,level)),gust=.75+.25*Math.sin(t*.9)*Math.sin(t*.37)
 wind.a.g.gain.setTargetAtTime(.05*k*gust,t,.3)
 wind.a.f.frequency.setTargetAtTime(380+500*gust*k,t,.4)
 wind.b.g.gain.setTargetAtTime(.32*k,t,.4)
}
// 유리에 모래 부딪히는 소리(가끔 호출)
export function grit(k=.5){
 if(!ready())return
 const t=now()
 for(let i=0;i<Math.round(8+k*30);i++)burst(t+Math.random()*.8,{peak:.01+Math.random()*.03*k,len:.01+Math.random()*.02,type:'highpass',freq:3500+Math.random()*3000})
}
// 환기창 철판 닫힘: 55Hz 짧게 + 잡음 + 걸쇠
export function ventClank(){
 if(!ready())return
 const t=now()
 tone(t,{hz:55,to:40,peak:.75,a:.002,len:.5})
 burst(t,{peak:.5,a:.001,len:.18,type:'lowpass',freq:700,to:120,brown:true})
 burst(t,{peak:.3,a:.001,len:.06,type:'bandpass',freq:1600,q:1.4})
 for(const [hz,p,l] of [[211,.06,1.2],[347,.04,.9],[523,.02,.7]])tone(t+.01,{hz,to:hz*.99,peak:p,a:.004,len:l,type:'triangle'})
 burst(t+.16,{peak:.22,a:.001,len:.04,type:'bandpass',freq:2400,q:2})
 tone(t+.16,{hz:1800,peak:.03,a:.001,len:.12,type:'triangle'})
}
// 비상 셔터가 내려오는 굉음
export function shutter(){
 if(!ready())return
 const t=now()
 burst(t,{peak:.3,a:.2,len:1.6,type:'bandpass',freq:300,to:140,q:1.5})
 for(let i=0;i<12;i++)tone(t+i*.12,{hz:90+Math.random()*20,peak:.06,a:.002,len:.08,type:'square'})
 tone(t+1.5,{hz:50,to:36,peak:.8,a:.002,len:.7})
 burst(t+1.5,{peak:.5,a:.001,len:.3,type:'lowpass',freq:500,brown:true})
}

// ── 신호 ──
// 모스 점 넷(H): 700Hz 사인, 점 80ms · 간격 80ms. reps번 반복(사이 1.1초 쉼)
export function morse(reps=2){
 if(!ready())return
 const t=now()
 for(let r=0;r<reps;r++)for(let i=0;i<4;i++)tone(t+r*1.75+i*.16,{hz:700,peak:.12,a:.004,len:.08})
}
