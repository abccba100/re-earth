// Synthesized in the browser. One persistent room tone; all accents are one-shots.
let ctx, bus, air, muted = false, music, phrase = 0

export function mute(value) {
  muted = value
  if (ctx) bus.gain.setTargetAtTime(muted ? 0 : .58, ctx.currentTime, .04)
}

function init() {
  ctx = new AudioContext()
  bus = ctx.createGain()
  bus.gain.value = muted ? 0 : .58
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
  }
}
