// 3장 합성음: 통로 공기·물방울·쇠 삐걱임, 비상등 차단기, 정비 해치, 단말기 타자, 미닫이문,
// 산소 발생기(기동·회전), 기동 전류 경보, 배전반 계전기, 기억 장치 차단, 본잎, 모스 신호, 기밀문 쉬익.
// c2audio.js처럼 따로 문맥을 만들고 setMuted()로 음소거를 따른다.
// 계속 도는 소리(corridorAmbience, generatorHum, surgeAlarm)는 켜 둔 상태를 기억했다가
// 사용자가 처음 누르거나 클릭해 소리가 풀리는 순간 시작한다.
let ctx,bus,noise,muted=false,unlocked=false
const LEVEL=.6
const want={amb:false,gen:false,alarm:false}
for(const e of ['pointerdown','keydown'])globalThis.addEventListener?.(e,()=>{
 const first=!unlocked;unlocked=true
 if(ctx?.state==='suspended')ctx.resume().catch(()=>{})
 if(first)setTimeout(sync,0)
},{capture:true})
export function setMuted(v){muted=!!v;if(ctx)bus.gain.setTargetAtTime(muted?0:LEVEL,ctx.currentTime,.04)}
function ready(){
 if(!unlocked||!globalThis.AudioContext)return false
 if(!ctx){
  ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=muted?0:LEVEL;bus.connect(ctx.destination)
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
function burst(t,{peak=.3,a=.002,len=.1,type='highpass',freq=2000,q=.7,brown=false,to,out=bus}){
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,t);f.Q.value=q
 if(to)f.frequency.exponentialRampToValueAtTime(to,t+len)
 s.connect(f).connect(env(g,t,a,peak,len)).connect(out)
 const half=noise.duration/2,off=(brown?half:0)+Math.random()*Math.max(0,half-len-.05)
 s.start(t,off,len+.3)
}
function tone(t,{hz,to,peak=.2,a=.004,len=.3,type='sine',out=bus}){
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.setValueAtTime(hz,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len)
 o.connect(env(g,t,a,peak,len)).connect(out);o.start(t);o.stop(t+len*1.6+.05)
}
// 끝나지 않는 잡음 한 줄(필터·크기만 바꿔 쓴다)
function loop(type,freq,q,brown,out=bus){
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;s.loop=true
 if(brown){s.loopStart=noise.duration/2;s.loopEnd=noise.duration}
 f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0
 s.connect(f).connect(g).connect(out);s.start(0,brown?noise.duration/2:0)
 return{s,f,g}
}
function osc(type,hz,out){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=hz;g.gain.value=0;o.connect(g).connect(out);o.start();return{o,g}}
// 짧은 울림(통로 메아리): 지연 두 번
let echo=null
function room(){
 if(echo)return echo
 const inp=ctx.createGain(),d1=ctx.createDelay(1),d2=ctx.createDelay(1),fb=ctx.createGain(),lp=ctx.createBiquadFilter()
 d1.delayTime.value=.19;d2.delayTime.value=.31;fb.gain.value=.34;lp.type='lowpass';lp.frequency.value=1800
 inp.connect(bus);inp.connect(d1);d1.connect(lp);lp.connect(fb);fb.connect(d2);d2.connect(d1);lp.connect(bus)
 echo=inp;return inp
}
function sync(){corridorAmbience(want.amb);generatorHum(want.gen);surgeAlarm(want.alarm)}

// ── 통로 공기 ──
// 낮은 웅웅(환기 모터 50 Hz) + 멀리 떨어지는 물방울 + 가끔 철골이 삐걱
let amb=null
export function corridorAmbience(on=true){
 want.amb=!!on
 if(!ready())return
 const t=now()
 if(on&&!amb){
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=220;lp.connect(bus)
  const a=osc('sawtooth',50,lp),b=osc('sine',100.6,bus),air=loop('lowpass',180,.5,true),hiss=loop('bandpass',900,.4,false)
  a.g.gain.setTargetAtTime(.05,t,1.2);b.g.gain.setTargetAtTime(.018,t,1.2);air.g.gain.setTargetAtTime(.2,t,1.5);hiss.g.gain.setTargetAtTime(.008,t,1.5)
  amb={parts:[a,b,air,hiss],timers:[]}
  const drip=()=>{if(!amb)return;dripOnce();amb.timers[0]=setTimeout(drip,1800+Math.random()*4200)}
  const creak=()=>{if(!amb)return;creakOnce();amb.timers[1]=setTimeout(creak,9000+Math.random()*14000)}
  amb.timers=[setTimeout(drip,900),setTimeout(creak,5000+Math.random()*5000)]
 }else if(!on&&amb){
  for(const p of amb.parts){p.g.gain.setTargetAtTime(0,t,.5);const n=p.o||p.s;setTimeout(()=>{try{n.stop()}catch{}},2500)}
  for(const id of amb.timers)clearTimeout(id)
  amb=null
 }
}
function dripOnce(){
 if(!ready()||muted)return
 const t=now(),r=room(),f=1100+Math.random()*900,p=.02+Math.random()*.03
 tone(t,{hz:f,to:f*2.2,peak:p,a:.002,len:.06,out:r})
 tone(t+.004,{hz:f*.5,to:f*.9,peak:p*.6,a:.002,len:.05,type:'triangle',out:r})
}
function creakOnce(){
 if(!ready()||muted)return
 const t=now(),r=room(),hz=70+Math.random()*50
 burst(t,{peak:.05,a:.25,len:1.2,type:'bandpass',freq:260+Math.random()*200,to:160,q:6,out:r})
 tone(t,{hz,to:hz*.8,peak:.02,a:.3,len:1.1,type:'sawtooth',out:r})
}

// ── 비상등 차단기: 무거운 철컥 + 형광등이 깜빡이며 붙는 웅웅 ──
export function breaker(){
 if(!ready())return
 const t=now()
 tone(t,{hz:62,to:42,peak:.55,a:.002,len:.35})
 burst(t,{peak:.45,a:.001,len:.12,type:'lowpass',freq:900,to:150,brown:true})
 burst(t,{peak:.25,a:.001,len:.04,type:'bandpass',freq:2100,q:1.6})
 for(const [hz,p,l] of [[190,.05,.8],[311,.03,.6]])tone(t+.01,{hz,to:hz*.99,peak:p,a:.004,len:l,type:'triangle'})
 // 등 켜짐: 120 Hz 웅웅이 몇 번 튀다가 붙는다
 const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=240;bp.Q.value=3;bp.connect(bus)
 const o=ctx.createOscillator(),g=ctx.createGain();o.type='sawtooth';o.frequency.value=120;o.connect(g).connect(bp)
 g.gain.setValueAtTime(0,t)
 const flick=[[.35,.06],[.42,0],[.55,.07],[.6,0],[.78,.05],[.83,0],[1.0,.06]]
 for(const [d,v] of flick){g.gain.setValueAtTime(v,t+d);if(v)burst(t+d,{peak:.04,len:.03,type:'highpass',freq:5000})}
 g.gain.setTargetAtTime(.03,t+1.05,.2);g.gain.setTargetAtTime(0,t+2.2,.6)
 o.start(t);o.stop(t+5)
}

// ── 정비 해치: 녹슨 경첩이 길게 끼이익 + 마지막에 쿵 ──
export function hatch(){
 if(!ready())return
 const t=now(),L=1.35
 const o=ctx.createOscillator(),of=ctx.createBiquadFilter(),g=ctx.createGain()
 o.type='sawtooth';of.type='bandpass';of.Q.value=8
 o.frequency.setValueAtTime(110,t)
 for(let i=1;i<=14;i++)o.frequency.linearRampToValueAtTime(95+Math.random()*80+i*3,t+i*L/14)
 of.frequency.setValueAtTime(700,t);of.frequency.linearRampToValueAtTime(1100,t+L*.6);of.frequency.linearRampToValueAtTime(600,t+L)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.15)
 for(let i=0;i<10;i++)g.gain.linearRampToValueAtTime(.04+Math.random()*.08,t+.2+i*L/12)
 g.gain.linearRampToValueAtTime(0,t+L)
 o.connect(of).connect(g).connect(room());o.start(t);o.stop(t+L+.1)
 burst(t,{peak:.12,a:.2,len:L,type:'bandpass',freq:320,to:180,q:2,brown:true})
 for(let i=0;i<7;i++)burst(t+Math.random()*L,{peak:.03,len:.03,type:'highpass',freq:3000+Math.random()*2000})
 // 끝: 철판이 벽에 닿는 쿵
 tone(t+L,{hz:52,to:36,peak:.7,a:.002,len:.6})
 burst(t+L,{peak:.45,a:.001,len:.25,type:'lowpass',freq:600,to:110,brown:true})
 for(const [hz,p,l] of [[147,.06,1.4],[233,.04,1.1],[389,.02,.8]])tone(t+L+.01,{hz,to:hz*.985,peak:p,a:.005,len:l,type:'triangle',out:room()})
}

// ── 단말기 타자: 아주 작은 딸깍 ──
let lastTick=0
export function terminalType(){
 if(!ready())return
 const t=now();if(t-lastTick<.03)return;lastTick=t
 burst(t,{peak:.035+Math.random()*.02,a:.0005,len:.012,type:'bandpass',freq:3200+Math.random()*1400,q:2.5})
 if(Math.random()<.4)tone(t,{hz:1900+Math.random()*300,peak:.008,a:.001,len:.02,type:'square'})
}

// ── 미닫이문: 모터 윙 + 레일 끌림 + 끝에 쿵 ──
export function doorSlide(){
 if(!ready())return
 const t=now(),L=1.1
 tone(t,{hz:180,to:240,peak:.05,a:.08,len:L,type:'sawtooth'})
 tone(t,{hz:360,to:470,peak:.02,a:.08,len:L,type:'square'})
 burst(t,{peak:.14,a:.1,len:L,type:'bandpass',freq:500,to:900,q:1.2})
 burst(t+.02,{peak:.1,a:.002,len:.05,type:'bandpass',freq:1600,q:2})
 tone(t+L,{hz:70,to:48,peak:.4,a:.002,len:.35})
 burst(t+L,{peak:.25,a:.001,len:.12,type:'lowpass',freq:700,brown:true})
 tone(t+L+.03,{hz:1500,peak:.02,a:.001,len:.1,type:'triangle'})
}

// ── 산소 발생기 ──
// 기동: 낮은 소리에서 3초 동안 끌어올리는 회전음 → 일정한 웅웅(generatorHum)으로 이어진다
export function generatorStart(){
 if(!ready())return
 const t=now()
 tone(t,{hz:48,to:30,peak:.5,a:.002,len:.3})
 burst(t,{peak:.3,a:.001,len:.1,type:'lowpass',freq:800,brown:true})
 const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter()
 o.type='sawtooth';f.type='lowpass';f.Q.value=4
 o.frequency.setValueAtTime(30,t);o.frequency.exponentialRampToValueAtTime(220,t+3);o.frequency.setTargetAtTime(150,t+3,.4)
 f.frequency.setValueAtTime(200,t);f.frequency.exponentialRampToValueAtTime(1600,t+3);f.frequency.setTargetAtTime(700,t+3,.4)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+2.8);g.gain.setTargetAtTime(0,t+3.2,.5)
 o.connect(f).connect(g).connect(bus);o.start(t);o.stop(t+6)
 // 바람 소리가 점점 차오른다
 burst(t+.2,{peak:.12,a:2.6,len:3.4,type:'bandpass',freq:300,to:1400,q:.8})
 // 덜컹거림: 처음엔 느리게, 점점 빠르게
 let d=.15
 for(let i=0;i<16;i++){d+=.32*Math.pow(.86,i);burst(t+d,{peak:.06,a:.001,len:.04,type:'bandpass',freq:500+i*40,q:2})}
 want.gen=true
 setTimeout(()=>generatorHum(true),2900)
}
let gen=null
export function generatorHum(on=true){
 want.gen=!!on
 if(!ready())return
 const t=now()
 if(on&&!gen){
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=520;lp.connect(bus)
  const a=osc('sawtooth',150,lp),b=osc('sine',75,bus),c=osc('triangle',301,bus),air=loop('bandpass',650,.9,false)
  const lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=6.2;lg.gain.value=1.4;lfo.connect(lg).connect(a.o.frequency);lfo.start()
  a.g.gain.setTargetAtTime(.045,t,.4);b.g.gain.setTargetAtTime(.06,t,.4);c.g.gain.setTargetAtTime(.008,t,.4);air.g.gain.setTargetAtTime(.05,t,.6)
  gen={parts:[a,b,c,air],lfo}
 }else if(!on&&gen){
  for(const p of gen.parts){p.g.gain.setTargetAtTime(0,t,.6);const n=p.o||p.s;setTimeout(()=>{try{n.stop()}catch{}},3000)}
  const l=gen.lfo;setTimeout(()=>{try{l.stop()}catch{}},3000)
  gen=null
 }
}

// ── 기동 전류 경보: 짧은 두 음이 0.5초마다. 끌 때 false ──
let alarm=null
export function surgeAlarm(on=true){
 want.alarm=!!on
 if(on&&!alarm){
  const beat=()=>{if(!ready())return;const t=now();tone(t,{hz:880,peak:.05,a:.003,len:.12,type:'square'});tone(t+.14,{hz:660,peak:.05,a:.003,len:.16,type:'square'})}
  beat();alarm=setInterval(beat,600)
 }else if(!on&&alarm){clearInterval(alarm);alarm=null}
}

// ── 배전반 ──
// 스위치 하나 젖힘: 작은 딸깍
export function switchClick(on=true){
 if(!ready())return
 const t=now()
 burst(t,{peak:.18,a:.0005,len:.025,type:'bandpass',freq:on?2600:1900,q:1.4})
 tone(t,{hz:on?140:110,to:70,peak:.12,a:.001,len:.08})
}
// 적용: 큰 계전기가 철컥 + 전류가 다시 흐르는 웅
export function applyClunk(){
 if(!ready())return
 const t=now()
 tone(t,{hz:58,to:38,peak:.7,a:.002,len:.45})
 burst(t,{peak:.5,a:.001,len:.15,type:'lowpass',freq:1000,to:140,brown:true})
 burst(t+.006,{peak:.3,a:.001,len:.03,type:'bandpass',freq:2800,q:1.5})
 burst(t+.09,{peak:.2,a:.001,len:.03,type:'bandpass',freq:2400,q:1.5})
 tone(t+.12,{hz:100,peak:.05,a:.15,len:.8,type:'sawtooth'})
 tone(t+.12,{hz:200,peak:.02,a:.15,len:.8,type:'triangle'})
}
// 기억 장치 차단: 부드럽게 내려가는 음 + 데이터가 바스러지는 지직임. 조용하고 슬프게
export function memoryOff(){
 if(!ready())return
 const t=now(),r=room()
 // 내려가는 다섯 음(라 단조 쪽으로)
 const notes=[880,784,659,587,440]
 notes.forEach((hz,i)=>{tone(t+i*.32,{hz,to:hz*.995,peak:.05-i*.006,a:.02,len:.9,type:'sine',out:r});tone(t+i*.32,{hz:hz*2,peak:.008,a:.02,len:.5,type:'triangle',out:r})})
 // 마지막에 아래로 미끄러지며 꺼진다
 tone(t+1.6,{hz:440,to:110,peak:.035,a:.02,len:1.8,type:'sine',out:r})
 // 지직임: 처음엔 촘촘하다가 성겨진다
 for(let i=0;i<34;i++){const d=Math.pow(i/34,1.8)*2.6;burst(t+d,{peak:.035*(1-i/40),a:.0005,len:.008+Math.random()*.02,type:'highpass',freq:2500+Math.random()*5000})}
 burst(t,{peak:.03,a:.3,len:2.2,type:'bandpass',freq:3000,to:600,q:1})
}

// ── 본잎: 따뜻한 화음이 천천히 ──
export function sprout(){
 if(!ready())return
 const t=now(),r=room()
 // 바장조 add9: F3 C4 A4 G5 + 위에 C6 한 번
 const ch=[[174.6,.05],[261.6,.045],[440,.04],[784,.02]]
 ch.forEach(([hz,p],i)=>{tone(t+i*.12,{hz,peak:p,a:.5,len:3.2,type:'triangle',out:r});tone(t+i*.12,{hz:hz*1.003,peak:p*.6,a:.6,len:3,type:'sine',out:r})})
 tone(t+1.1,{hz:1046.5,peak:.02,a:.05,len:1.6,type:'sine',out:r})
 tone(t+1.5,{hz:1318.5,peak:.012,a:.05,len:1.4,type:'sine',out:r})
}

// ── 신호 ──
// 모스 점 넷(H): 700 Hz 사인, 점 80 ms · 간격 80 ms. reps번 반복(사이 1.1초 쉼). 통로 스피커라 살짝 울린다
export function morse(reps=1){
 if(!ready())return
 const t=now(),r=room()
 for(let k=0;k<reps;k++)for(let i=0;i<4;i++)tone(t+k*1.75+i*.16,{hz:700,peak:.12,a:.004,len:.08,out:r})
}

// ── 기밀문: 압력 빠지는 쉬익 2초 + 걸쇠 ──
export function airlockHiss(){
 if(!ready())return
 const t=now()
 burst(t,{peak:.25,a:.001,len:.05,type:'bandpass',freq:1800,q:2})
 tone(t,{hz:80,to:50,peak:.3,a:.002,len:.3})
 burst(t+.05,{peak:.3,a:.08,len:2.2,type:'highpass',freq:3200,to:1400})
 burst(t+.05,{peak:.18,a:.15,len:2,type:'bandpass',freq:900,to:300,q:.6})
 burst(t+2.1,{peak:.2,a:.001,len:.06,type:'bandpass',freq:2200,q:2})
 tone(t+2.1,{hz:65,to:45,peak:.35,a:.002,len:.4})
}
