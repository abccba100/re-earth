// Synthesized in the browser. One persistent room tone; all accents are one-shots.
let ctx, bus, air, muted = false, music, phrase = 0

let vol=1
export function setVolume(v){vol=v;if(ctx)bus.gain.setTargetAtTime(muted?0:.58*vol,ctx.currentTime,.04)}
export function mute(value) {
  muted = value
  if (ctx) bus.gain.setTargetAtTime(muted ? 0 : .58*vol, ctx.currentTime, .04)
}

function init() {
  ctx = new AudioContext()
  bus = ctx.createGain()
  bus.gain.value = muted ? 0 : .58*vol
  bus.connect(ctx.destination)
  air = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = air.getChannelData(0)
  for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1
  for (const [frequency,level] of [[55,.068],[110.2,.025],[109.94,.016],[165,.012],[0,.105]]) {
    const src = frequency ? ctx.createOscillator() : ctx.createBufferSource()
    if (frequency) src.frequency.value = frequency
    else { src.buffer=air; src.loop=true }
    const filter=ctx.createBiquadFilter()
    filter.frequency.value=frequency?300:420
    const gain=ctx.createGain()
    gain.gain.value=0
    gain.gain.setTargetAtTime(level,ctx.currentTime,.65)
    src.connect(filter).connect(gain).connect(bus)
    src.start()
  }
}

function play(hz,vol,length,delay=0,end=hz,attack=.005,noise=false) {
  const t=ctx.currentTime+delay
  const src=noise?ctx.createBufferSource():ctx.createOscillator()
  const env=ctx.createGain()
  let freq
  if (noise) {
    src.buffer=air
    const filter=ctx.createBiquadFilter()
    filter.type='bandpass'
    filter.Q.value=.9
    freq=filter.frequency
    src.connect(filter).connect(env)
  } else {
    freq=src.frequency
    src.connect(env)
  }
  freq.setValueAtTime(hz,t)
  freq.exponentialRampToValueAtTime(end,t+length)
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(vol,t+attack)
  env.gain.exponentialRampToValueAtTime(.00001,t+length)
  env.connect(bus)
  src.start(t,noise?Math.random():0)
  src.stop(t+length+.02)
}

function key(midi,delay,vol=.1) {
  const hz=440*2**((midi-69)/12)
  play(hz,vol,4.4,delay,hz,.019)
  play(hz*1.0015,vol*.38,4.9,delay+.013)
  play(hz*2.003,vol*.28,2.4,delay)
  play(hz*3.01,vol*.09,1.35,delay)
  play(hz,vol*.18,4,delay+.34,hz,.12)
}

function melody() {
  if (muted || document.hidden || ctx.state!=='running') return
  const notes=[[50,57,64,66,69],[47,54,61,66,69],[43,50,59,62,69],[45,52,59,64,61]][phrase++%4]
  notes.forEach((n,i)=>key(n,[0,.41,1.05,1.86,3.24][i],.058))
}

export function sound(name) {
  if (!window.AudioContext) return
  if (!ctx) init()
  if (ctx.state==='suspended') ctx.resume().catch(()=>{})
  switch(name) {
    case 'start':
      play(265,.052,1.45,0,270,.1)
      play(397,.047,1.55,.3,402,.1)
      break
    case 'step':
      play(112,.13,.19,0,42)
      play(550+Math.random()*170,.19,.21,.011,190,.013,true)
      play(1600,.04,.18,.07,620,.012,true)
      break
    case 'tap':
      play(1350,.1,.13,0,475,.003,true)
      play(320,.065,.13,0,142)
      break
    case 'water':
      play(3600,.072,2,0,1200,.45,true)
      for(let i=0;i<25;i++) {
        const f=460+Math.random()*990
        play(f,.021,.1,Math.random()*1.13,f*1.72)
      }
      break
    case 'seed':
      for(let i=0;i<5;i++) play(1100+Math.random()*850,.086,.23,.054*i,320,.02,true)
      break
    case 'power':
      play(133,.23,.35,0,36)
      play(2400,.23,.24,0,450,.003,true)
      play(48,.13,2.9,.12,240,.65)
      play(170,.055,1.6,.25,490,.55)
      break
    case 'sprout':
      if(!music){melody();music=setInterval(melody,10500)}
      else key(74,0,.065)
      break
    case 'harvest':
      [62,66,69].forEach((n,i)=>key(n,.105*i))
      break
    case 'done':
      [50,57,62,66,69,76,74].forEach((n,i)=>key(n,.255*i))
      break
    case 'click':
      play(890,.055,.095,0,675)
      break
    case 'seeds':
      play(5200,.05,.9,0,1800,.08,true)
      for(let i=0;i<3;i++) play(1500+i*240,.05,.12,.2+.07*i,900,.004,true)
      break
    case 'soil':
      play(140,.12,.2,0,55)
      play(900,.12,.32,.02,260,.01,true)
      play(420,.08,.4,.12,180,.03,true)
      break
    case 'can':
      play(1800,.05,1.1,0,700,.2,true)
      for(let i=0;i<9;i++) play(300+i*55,.03,.09,.09*i,520+i*70)
      break
    case 'fuse':
      play(2650,.06,.35,0,2600,.002)
      play(3970,.03,.22,.002,3950,.002)
      play(1200,.05,.08,.09,700,.002,true)
      break
    case 'poke':
      play(2600+Math.random()*900,.05,.24,0,1100,.02,true)
      play(620+Math.random()*120,.045,.2,.015,520,.004)
      play(1240,.016,.5,.05,1260,.01)
      break
  }
}

// 길게 누르기 소리. 진행률 f(0..1)를 프레임마다 받는다. 1이면 완료음, 중간에 0이 오면 실패음.
let tone,toneGain,held=0
export function hold(f) {
  if (!window.AudioContext) return
  if (!ctx) init()
  if (ctx.state==='suspended') ctx.resume().catch(()=>{})
  const t=ctx.currentTime,was=held
  held=f>0&&f<1?f:0
  if (held) {
    if (!tone) {
      tone=ctx.createOscillator();tone.type='triangle'
      const lp=ctx.createBiquadFilter();lp.frequency.value=1500
      toneGain=ctx.createGain();toneGain.gain.value=0
      tone.connect(lp).connect(toneGain).connect(bus);tone.start()
    }
    tone.frequency.setTargetAtTime(196*2**(f*1.6),t,.03)
    toneGain.gain.setTargetAtTime(.018+.03*f,t,.05)
    if (was<.5&&f>=.5) play(2100,.06,.06,0,1700,.002)
    return
  }
  if (tone) { toneGain.gain.setTargetAtTime(0,t,.015);tone.stop(t+.12);tone=null }
  if (f>=1) {
    play(150,.16,.16,0,52)
    play(1046.5,.075,.55,.01,1046.5,.004)
    play(1568,.06,.7,.07,1568,.004)
    play(2093,.03,.8,.12,2093,.006)
  } else if (was>.06) {
    play(330*2**(was*1.6),.06,.26,0,110)
    play(700,.035,.2,0,240,.006,true)
  }
}
