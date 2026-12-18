// 재배등 사건 전용 합성음: 웅웅거림, 충돌, 스파크, 유리 깨짐, 차단기, 점등 더듬거림.
// audio.js가 버스를 내보내지 않아서 따로 문맥을 만들고, setMuted()로 음소거를 따른다.
let ctx,bus,noise,hum,muted=false,unlocked=false
const LEVEL=.62
// 사용자 입력 전에는 문맥을 만들지 않는다(자동재생 정책)
for(const e of ['pointerdown','keydown'])globalThis.addEventListener?.(e,()=>{unlocked=true;if(ctx?.state==='suspended')ctx.resume().catch(()=>{})},{capture:true})
let vol=1
export function setMuted(v){muted=!!v;if(ctx)bus.gain.setTargetAtTime(muted?0:LEVEL*vol,ctx.currentTime,.04)}
export function setVolume(v){vol=v;if(ctx)bus.gain.setTargetAtTime(muted?0:LEVEL*vol,ctx.currentTime,.04)}
function ready(){
 if(!unlocked)return false
 if(!ctx){
  ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=muted?0:LEVEL*vol;bus.connect(ctx.destination)
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const d=noise.getChannelData(0);let b=0
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  // 두 번째 절반은 갈색 잡음(낮은 우르릉용)
  for(let i=d.length>>1;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.5}
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 return ctx.state!=='closed'&&!document.hidden
}
const now=()=>ctx.currentTime
function env(g,t,a,peak,len,curve=1){
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a)
 g.gain.setTargetAtTime(0,t+a,len/(4*curve));return g
}
// 잡음 한 방: type/freq/q 필터, brown이면 저역 잡음
function burst(t,{peak=.3,a=.002,len=.1,type='highpass',freq=2000,q=.7,brown=false,to,dest=bus}){
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,t);f.Q.value=q
 if(to)f.frequency.exponentialRampToValueAtTime(to,t+len)
 s.connect(f).connect(env(g,t,a,peak,len)).connect(dest)
 const half=noise.duration/2,off=brown?half+Math.random()*(half-len-.05):Math.random()*(half-len-.05)
 s.start(t,Math.max(0,off),len+.3);return g
}
function tone(t,{hz,to,peak=.2,a=.004,len=.3,type='sine',dest=bus}){
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.setValueAtTime(hz,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len)
 o.connect(env(g,t,a,peak,len)).connect(dest);o.start(t);o.stop(t+len*1.6+.05)
}
// 형광등 같은 웅웅거림: 120Hz 톱니 + 고조파, 밝기·거리로 크기 조절. 매 프레임 불러도 된다.
export function setHum(level,dist=2){
 if(!ready()&&!hum)return
 if(!ctx)return
 if(!hum){
  const g=ctx.createGain(),f=ctx.createBiquadFilter();g.gain.value=0;f.type='lowpass';f.frequency.value=900;f.Q.value=2
  const o1=ctx.createOscillator(),o2=ctx.createOscillator(),o3=ctx.createOscillator()
  o1.type='sawtooth';o1.frequency.value=120;o2.type='square';o2.frequency.value=240.4;o3.type='sine';o3.frequency.value=60
  const m=ctx.createGain();m.gain.value=.25;o2.connect(m)
  const lo=ctx.createGain();lo.gain.value=1.6;o3.connect(lo)
  o1.connect(f);m.connect(f);lo.connect(f);f.connect(g).connect(bus)
  for(const o of [o1,o2,o3])o.start()
  hum={g,f}
 }
 const v=Math.max(0,level)*.034*Math.min(1,1.8/Math.max(.6,dist))
 hum.g.gain.setTargetAtTime(v,now(),.05)
 hum.f.frequency.setTargetAtTime(500+700*Math.min(1.5,level),now(),.05)
}
// 멀리서 다가오는 낮은 우르릉
export function rumble(delay=0){
 if(!ready())return
 const t=now()+delay
 const g=burst(t,{peak:.5,a:.7,len:1.6,type:'lowpass',freq:90,q:.5,brown:true})
 tone(t+.2,{hz:31,to:26,peak:.18,a:.5,len:1.4})
}
// 무거운 낙하물 충돌: 쿵 + 금속 울림 + 부스러기 달그락
export function impact(){
 if(!ready())return
 const t=now()
 tone(t,{hz:62,to:28,peak:.9,a:.004,len:1.1})
 tone(t,{hz:120,to:45,peak:.35,a:.002,len:.35,type:'triangle'})
 burst(t,{peak:.9,a:.003,len:.9,type:'lowpass',freq:420,to:80,brown:true})
 burst(t,{peak:.35,a:.002,len:.25,type:'bandpass',freq:900,to:300,q:.8})
 // 벙커 철골 울림(비정수배 부분음)
 for(const [hz,p,l] of [[173,.07,2.2],[241,.05,1.8],[389,.035,1.4],[612,.02,1.1]])tone(t+.01,{hz,to:hz*.985,peak:p,a:.01,len:l,type:'triangle'})
 // 천장에서 떨어지는 부스러기
 for(let i=0;i<26;i++){const d=.12+Math.random()**1.6*1.6;burst(t+d,{peak:.03+Math.random()*.09,len:.02+Math.random()*.05,type:'bandpass',freq:1200+Math.random()*3500,q:2})}
}
// 작은 여진
export function jolt(){
 if(!ready())return
 const t=now()
 tone(t,{hz:48,to:30,peak:.35,len:.5})
 burst(t,{peak:.3,len:.4,type:'lowpass',freq:260,brown:true})
}
// 전기 스파크 지직거림. 세기 0~1, 길이(초)
export function crackle(power=1,len=.5,delay=0){
 if(!ready())return
 const t=now()+delay,n=Math.round(6+power*len*60)
 for(let i=0;i<n;i++){
  const d=Math.random()*len
  burst(t+d,{peak:(.04+Math.random()*.16)*power,a:.0008,len:.006+Math.random()*.03,type:'highpass',freq:1800+Math.random()*4000})
 }
 // 아크의 지글거림
 const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 s.buffer=noise;f.type='bandpass';f.frequency.value=3200;f.Q.value=1.4
 g.gain.setValueAtTime(0,t)
 for(let k=0;k<len;k+=.025)g.gain.setValueAtTime(Math.random()<.5?0:.07*power*Math.random(),t+k)
 g.gain.setValueAtTime(0,t+len)
 s.connect(f).connect(g).connect(bus);s.start(t,Math.random(),len+.05)
}
// 보호 유리 깨짐: 퍽 + 높은 조각 소리 + 바닥에 흩어지는 짤랑임
export function pop(){
 if(!ready())return
 const t=now()
 burst(t,{peak:.75,a:.001,len:.12,type:'highpass',freq:1200,to:400})
 tone(t,{hz:180,to:60,peak:.4,a:.001,len:.12})
 for(let i=0;i<14;i++)tone(t+.005+Math.random()*.05,{hz:2600+Math.random()*5200,peak:.025+Math.random()*.04,a:.001,len:.15+Math.random()*.4,type:'sine'})
 for(let i=0;i<34;i++){const d=.35+Math.random()**1.3*1.4;tone(t+d,{hz:3000+Math.random()*6000,peak:.008+Math.random()*.03,a:.001,len:.05+Math.random()*.15})
  if(i%3===0)burst(t+d,{peak:.04,len:.02,type:'highpass',freq:5000})}
}
// 전원이 꺼지며 내려가는 소리
export function brownout(){
 if(!ready())return
 const t=now()
 tone(t,{hz:120,to:30,peak:.16,a:.01,len:1.2,type:'sawtooth'})
 burst(t,{peak:.12,a:.01,len:.5,type:'lowpass',freq:300,to:60})
}
// 비상 경보: 낮고 짧은 두 음, n회
export function alarm(n=2,delay=0){
 if(!ready())return
 const t=now()+delay
 for(let i=0;i<n;i++){
  tone(t+i*.9,{hz:392,peak:.045,a:.02,len:.38,type:'square'})
  tone(t+i*.9+.42,{hz:311,peak:.04,a:.02,len:.38,type:'square'})
 }
}
// 차단기 올리는 철컥
export function clunk(){
 if(!ready())return
 const t=now()
 burst(t,{peak:.6,a:.001,len:.05,type:'bandpass',freq:1800,q:1.2})
 tone(t+.004,{hz:95,to:55,peak:.55,a:.002,len:.22})
 burst(t+.07,{peak:.25,a:.001,len:.04,type:'bandpass',freq:900,q:1.5})
 tone(t+.01,{hz:740,to:735,peak:.04,a:.002,len:.4,type:'triangle'})
}
// 점등 시 틱틱(stutter 구간마다) — 시작 시각 배열(초)
export function ignite(ticks){
 if(!ready())return
 const t=now()
 for(const d of ticks){
  burst(t+d,{peak:.14,a:.001,len:.025,type:'highpass',freq:2500})
  tone(t+d,{hz:120,peak:.05,a:.003,len:.06,type:'sawtooth'})
 }
}
