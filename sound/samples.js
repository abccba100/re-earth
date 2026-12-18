// 녹음 소리(CC0) 불러오기와 재생: public/sfx/*.ogg 를 처음 필요할 때 받아 해독해 두고 쓴다.
//  - 논리 이름(step.grate, door.open …) → 파일 목록. 변형이 여럿이면 직전과 다른 것을 무작위로 고른다.
//  - 아직 안 불러왔거나 실패하면 부르는 쪽이 준 fallback(기존 합성 소리)을 대신 낸다. 소리가 아예 안 나는 일은 없다.
//  - 출처·바꾼 점은 public/sfx/CREDITS.md. 조각 자르기는 scripts/sfx-process.sh + sfx-manifest.json.
// 위쪽 순수 함수(이름 표, 변형 고르기)는 sound/samples.test.js로 확인한다(WebAudio 없이).
import * as E from './engine.js'
import {dbToGain} from './engine.js'

// 논리 이름 → 파일(확장자 없음). 같은 이름의 변형을 번갈아 쓴다.
export const SAMPLE_MAP={
 'step.grate':['step-grate-1','step-grate-2','step-grate-3','step-grate-4','step-grate-5'],
 'step.concrete':['step-concrete-1','step-concrete-2','step-concrete-3','step-concrete-4','step-concrete-5','step-concrete-6'],
 'step.wet':['step-wet-1','step-wet-2','step-wet-3','step-wet-4'],
 'door.open':['door-open'],
 'door.close':['door-close'],
 'hatch':['hatch'],
 'slide':['slide'],
 'pipe.hit':['pipe-hit-1','pipe-hit-2','pipe-hit-3'],
 'rust':['rust'],
 'drip':['drip-1','drip-2','drip-3'],
 'gurgle':['gurgle'],
 'pour':['pour'],
 'dig':['dig-1','dig-2','dig-3'],
 'soil':['soil'],
 'glass':['glass-1','glass-2'],
 'breaker':['breaker'],
 'lever':['lever'],
 'glove':['glove-1','glove-2','glove-3','glove-4'],
 'debris':['debris-1','debris-2'],
 'drag':['drag'],
 'page':['page'],
 'fluoro':['fluoro'],
}
// 계속 도는(이어 붙인) 소리
export const LOOPS=['gurgle','fluoro']
// 이름별 기본 크기(dB). 파일은 모두 같은 기준(짧은 건 −3 dBFS 봉우리, 긴 건 −16 LUFS)이라 여기서 쓰임새별로 맞춘다.
export const BASE_DB={
 'step.grate':-9,'step.concrete':-9,'step.wet':-10,
 'door.open':-8,'door.close':-8,'hatch':-8,'slide':-10,
 'pipe.hit':-14,'rust':-10,'drip':-20,'gurgle':-12,'pour':-12,
 'dig':-10,'soil':-12,'glass':-14,'breaker':-8,'lever':-8,
 'glove':-14,'debris':-10,'drag':-12,'page':-12,'fluoro':-14,
}
export const sampleNames=()=>Object.keys(SAMPLE_MAP)
export const sampleFiles=()=>[...new Set(Object.values(SAMPLE_MAP).flat())]
const BASE=(typeof import.meta!=='undefined'&&import.meta.env&&import.meta.env.BASE_URL)||'/'
export const sampleUrl=file=>BASE+'sfx/'+file+'.ogg'

// 변형 하나 고르기: 직전에 쓴 번호와 다른 것(변형이 하나면 0). rng는 0~1 함수(시험용 주입).
export function pickIndex(n,last=-1,rng=Math.random){
 if(n<=1)return 0
 let i=Math.floor(rng()*(n-1))
 if(i>=last&&last>=0)i++
 return Math.min(n-1,i)
}

// ── 불러오기 ──
const buffers=new Map()   // 파일 → AudioBuffer
const pending=new Map()   // 파일 → Promise
const failed=new Set()
const lastIdx=new Map()   // 이름 → 직전 번호

function load(file){
 if(buffers.has(file)||pending.has(file)||failed.has(file))return
 const ctx=E.context()
 if(!ctx||typeof fetch!=='function')return
 const p=fetch(sampleUrl(file))
  .then(r=>{if(!r.ok)throw new Error(r.status+' '+file);return r.arrayBuffer()})
  .then(ab=>ctx.decodeAudioData(ab))
  .then(buf=>{buffers.set(file,buf)})
  .catch(e=>{failed.add(file);console.warn('녹음 소리 불러오기 실패:',file,e?.message||e)})
  .finally(()=>pending.delete(file))
 pending.set(file,p)
}
// 이름의 변형을 모두 미리 불러온다(소리가 풀린 뒤에만 시작된다). names 생략 시 전부.
export function preload(names=sampleNames()){
 if(!E.ready())return false
 for(const n of names)for(const f of SAMPLE_MAP[n]||[])load(f)
 return true
}
// 불러온 변형 중 하나. 없으면 null(그리고 불러오기를 시작한다).
export function bufferOf(name,rng=Math.random){
 const files=SAMPLE_MAP[name]
 if(!files)return null
 if(!E.ready())return null
 for(const f of files)load(f)
 const ready=files.map((f,i)=>[f,i]).filter(([f])=>buffers.has(f))
 if(!ready.length)return null
 const k=pickIndex(ready.length,ready.findIndex(([,i])=>i===lastIdx.get(name)),rng)
 lastIdx.set(name,ready[k][1])
 return buffers.get(ready[k][0])
}
export const isLoaded=name=>(SAMPLE_MAP[name]||[]).some(f=>buffers.has(f))
export const loadState=()=>({loaded:buffers.size,pending:pending.size,failed:[...failed]})
// 환경음 층이 쓰는 입구: buffer(이름, rng) → AudioBuffer|null
export const bank={buffer:bufferOf}

// ── 재생 ──
// opts: gainDb(이름 기본 크기에 더함), rate(기본 1), lowpassHz, bus, at, key, maxVoices, pitchVar, gainVar, delay,
//       revNode+rev(잔향 보내기), fallback(함수: 못 불렀을 때 대신 낼 소리), rng
// 돌려주는 값: {stop} 또는 fallback의 결과 또는 null
export function playSample(name,opts={}){
 const files=SAMPLE_MAP[name]
 if(!files){console.warn('녹음 소리: 모르는 이름',name);return opts.fallback?.()??null}
 const buf=bufferOf(name,opts.rng||Math.random)
 if(!buf)return opts.fallback?.()??null
 const gain=dbToGain((BASE_DB[name]??-10)+(opts.gainDb||0))
 const {lowpassHz,rate:base=1,revNode=null,rev=0}=opts
 const synth=(ctx,out,{t,rate})=>{
  const s=ctx.createBufferSource();s.buffer=buf;s.playbackRate.value=rate*base
  let node=s
  if(lowpassHz){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=lowpassHz;f.Q.value=.5;node.connect(f);node=f}
  node.connect(out)
  if(revNode&&rev>0){const g=ctx.createGain();g.gain.value=rev;node.connect(g).connect(revNode)}
  s.start(t)
  return {duration:buf.duration/(rate*base)+.05,stop:when=>{try{s.stop(when)}catch{}}}
 }
 return E.play(synth,{bus:opts.bus||'sfx',at:opts.at||null,gain,key:opts.key||name,maxVoices:opts.maxVoices??4,
  pitchVar:opts.pitchVar??.04,gainVar:opts.gainVar??.12,delay:opts.delay||0,rng:opts.rng})
}
export default {playSample,preload,bufferOf,isLoaded,loadState,bank}
