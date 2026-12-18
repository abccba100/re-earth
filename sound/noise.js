// 합성 재료: 잡음 버퍼와 작은 도우미. 문맥마다 한 번만 만들어 나눠 쓴다.
// 길이를 서로 다른 소수 초로 잡아 겹친 고리가 같은 자리에서 맞물려 반복이 들리지 않게 한다.

// 결정적 난수(시험·오프라인 녹음 재현용). seed가 같으면 같은 수열.
export function mulberry32(seed=1){
 let a=seed>>>0
 return ()=>{
  a=(a+0x6D2B79F5)>>>0
  let t=a
  t=Math.imul(t^(t>>>15),t|1)
  t^=t+Math.imul(t^(t>>>7),t|61)
  return ((t^(t>>>14))>>>0)/4294967296
 }
}

// 갈색 잡음(낮은 울림), 분홍 잡음(바람), 흰 잡음(모래·사각임)
export function fillNoise(d,kind,rng=Math.random){
 let b=0,b0=0,b1=0,b2=0
 for(let i=0;i<d.length;i++){
  const w=rng()*2-1
  if(kind==='brown'){b=(b+.02*w)/1.02;d[i]=b*3.5}
  else if(kind==='pink'){b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*.1848)*.16}
  else d[i]=w
 }
 return d
}

const cache=new WeakMap()
const LEN={white:7.3,pink:11.3,brown:13.7}
// 문맥별 잡음 버퍼(모노)
export function noise(ctx,kind='white'){
 let m=cache.get(ctx)
 if(!m){m={};cache.set(ctx,m)}
 if(!m[kind]){
  const n=Math.floor(ctx.sampleRate*(LEN[kind]||7.3))
  const buf=ctx.createBuffer(1,n,ctx.sampleRate)
  fillNoise(buf.getChannelData(0),kind)
  m[kind]=buf
 }
 return m[kind]
}

// 끝없이 도는 잡음 소스(시작 위치는 무작위)
export function noiseLoop(ctx,kind,t=ctx.currentTime,rng=Math.random){
 const s=ctx.createBufferSource()
 s.buffer=noise(ctx,kind);s.loop=true
 s.start(t,rng()*s.buffer.duration)
 return s
}

export function biquad(ctx,type,hz,q=.7){
 const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q
 return f
}
export function gainNode(ctx,v=0){const g=ctx.createGain();g.gain.value=v;return g}
