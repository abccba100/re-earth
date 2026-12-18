// 개발용 소리 확인 화면: 구역·밤·폭풍·발소리 재질·위치 소리를 눌러 들어 본다.
// 나중에 녹음 후보를 비교하는 견본 페이지로 넓힌다.
// window.__soundDev.render(...)는 검사 스크립트가 오프라인으로 녹음(WAV)할 때 쓴다.
import * as S from './sound/index.js'
import {createAmbience} from './sound/ambience.js'
import {stepParams,stepSynth,stepInterval} from './sound/footsteps.js'
import {createReverb} from './sound/reverb.js'
import {playSample,SAMPLE_MAP,BASE_DB,sampleUrl,loadState} from './sound/samples.js'

const ZONE_NAMES={workroom:'작업실',greenhouse:'온실',collapsed:'무너진 통로',corridor:'중앙 통로',cryo:'동면실',life:'생명 유지실',storage:'정비고 창고',airlock:'기밀문'}
const MAT_NAMES={grate:'철판 격자',concrete:'콘크리트',wet:'젖은 바닥',soil:'흙길'}
// 듣는 사람은 (0,1.6,0)에서 −z를 본다
const SPOTS=[['앞 3 m',{x:0,y:1.6,z:-3}],['왼쪽 2 m',{x:-2,y:1.6,z:0}],['오른쪽 2 m',{x:2,y:1.6,z:0}],['뒤 3 m',{x:0,y:1.6,z:3}],['멀리 앞 12 m',{x:0,y:1.6,z:-12}],['벽 너머 앞 3 m',{x:0,y:1.6,z:-3,occluded:true}]]

const st={zone:'workroom',night:false,storm:0,material:'concrete',walking:null}
const $=id=>document.getElementById(id)
function show(){
 const ctx=S.context()
 $('status').textContent=[
  ctx?`소리 켜짐 · ${ctx.state} · ${ctx.sampleRate} Hz`:'소리 꺼짐(아무 단추나 누르면 켜짐)',
  `구역 ${ZONE_NAMES[st.zone]} · ${st.night?'밤 −4 dB':'낮'} · 폭풍 ${st.storm}`,
  `발 ${MAT_NAMES[st.material]}${$('run').checked?' · 달리기':''}${$('hungry').checked?' · 허기':''} · 간격 ${stepInterval(opts()).toFixed(2)} s${st.walking?' · 걷는 중':''}`,
 ].join('\n')
}
function group(el,items,get,set){
 for(const [k,label] of items){
  const b=document.createElement('button');b.className='ghost';b.textContent=label;b.dataset.key=k
  b.onclick=()=>{set(k);for(const x of el.children)x.setAttribute('aria-pressed',String(x.dataset.key===get()));show()}
  b.setAttribute('aria-pressed',String(k===get()))
  el.append(b)
 }
}
const opts=()=>({material:st.material,run:$('run').checked,hungry:$('hungry').checked})

group($('zones'),Object.entries(ZONE_NAMES),()=>st.zone,z=>{st.zone=z;S.setZone(z)})
group($('materials'),Object.entries(MAT_NAMES),()=>st.material,m=>{st.material=m})
$('night').onclick=e=>{st.night=!st.night;e.target.setAttribute('aria-pressed',String(st.night));S.ambience.setNight(st.night);show()}
$('storm').oninput=e=>{st.storm=+e.target.value;$('stormV').textContent=st.storm;S.ambience.setStorm(st.storm);show()}
$('run').onchange=$('hungry').onchange=()=>{if(st.walking){stopWalk();walk()}show()}
$('step').onclick=()=>{S.footsteps.step(opts());show()}
function walk(){
 const tick=()=>{S.footsteps.step(opts());st.walking=setTimeout(tick,stepInterval(opts())*1000*(.97+Math.random()*.06))}
 tick()
}
function stopWalk(){clearTimeout(st.walking);st.walking=null}
$('walk').onclick=e=>{if(st.walking)stopWalk();else walk();e.target.setAttribute('aria-pressed',String(!!st.walking));show()}

// 위치 확인용 소리: 두꺼운 배관을 장갑 낀 손으로 두드림(낮고 둔하게)
function knock(ctx,out,{t}){
 for(const [hz,pk,len] of [[148,.7,.5],[331,.25,.35],[602,.08,.2]]){
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type='triangle';o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.97,t+len)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+.004);g.gain.setTargetAtTime(0,t+.004,len/4)
  o.connect(g).connect(out);o.start(t);o.stop(t+len*1.8)
 }
 return {duration:1}
}
for(const [label,at] of SPOTS){
 const b=document.createElement('button');b.className='ghost';b.textContent=label
 b.onclick=()=>{S.setListener({x:0,y:1.6,z:0},{x:0,y:0,z:-1});S.play(knock,{at,key:'knock',gain:.8})}
 $('spots').append(b)
}
// ── 녹음 조각: 이름마다 한 줄. 이름 단추 = 게임과 같은 playSample, 숫자 단추 = 그 파일 하나 ──
const fileBufs=new Map()
async function playFile(file){
 if(!S.ready())return
 const ctx=S.context()
 if(!fileBufs.has(file))fileBufs.set(file,fetch(sampleUrl(file)).then(r=>r.arrayBuffer()).then(ab=>ctx.decodeAudioData(ab)))
 const buf=await fileBufs.get(file)
 S.play(buf,{bus:'sfx',gain:.5,pitchVar:0,gainVar:0,key:'dev-'+file})
}
for(const [name,files] of Object.entries(SAMPLE_MAP)){
 const row=document.createElement('div');row.className='row';row.style.marginBottom='6px'
 const b=document.createElement('button');b.className='ghost';b.textContent=name;b.dataset.sample=name
 b.onclick=()=>{playSample(name,{fallback:()=>{console.warn('아직 안 불러옴',name);return null}});setTimeout(show,50)}
 row.append(b)
 files.forEach((f,i)=>{
  const c=document.createElement('button');c.className='ghost';c.textContent=String(i+1);c.title=f;c.dataset.file=f
  c.onclick=()=>playFile(f).catch(e=>console.error('녹음 재생 실패',f,e))
  row.append(c)
 })
 $('samples').append(row)
}
// 처음 누를 때 구역을 걸어 둔다(소리가 풀리면 환경음이 시작됨)
S.setZone(st.zone)
addEventListener('pointerdown',()=>setTimeout(show,50))
show()

// ── 검사용: 오프라인 녹음 ──
// kind 'zone'(구역 환경음), 'steps'(재질별 발소리 여덟 걸음). WAV(16비트) base64와 최고점·평균 크기(dBFS)를 돌려준다.
// 오프라인 문맥에서 쓸 녹음 변형을 미리 해독한다
async function offlineBank(ctx,names){
 const map={}
 for(const n of names)map[n]=await Promise.all(SAMPLE_MAP[n].map(async f=>ctx.decodeAudioData(await (await fetch(sampleUrl(f))).arrayBuffer())))
 return {map,buffer:(n,rng=Math.random)=>{const a=map[n];return a?a[Math.floor(rng()*a.length)]:null}}
}
const dbg=db=>10**(db/20)
// kind: 'zone' 환경음(samples:true면 녹음 방울·꾸르륵·형광등), 'steps' 발소리(samples:true면 녹음), 'door' 문 열기 한 번
async function render({kind='zone',zone='workroom',seconds=6,night=false,storm=0,material='concrete',run=false,hungry=false,seed=1,sampleRate=48000,samples=false}={}){
 const ctx=new OfflineAudioContext(2,Math.ceil(seconds*sampleRate),sampleRate)
 if(kind==='door'){
  const rev=createReverb(ctx,ctx.destination);rev.setZone(zone,0)
  const bank=await offlineBank(ctx,['door.open'])
  const s=ctx.createBufferSource();s.buffer=bank.map['door.open'][0]
  const g=ctx.createGain();g.gain.value=dbg(BASE_DB['door.open']);const send=ctx.createGain();send.gain.value=.4
  s.connect(g).connect(ctx.destination);g.connect(send).connect(rev.input);s.start(.3)
 }else if(kind==='zone'){
  const bank=samples?await offlineBank(ctx,['drip','gurgle','fluoro']):null
  const a=createAmbience(ctx,ctx.destination,{seed,samples:bank})
  a.setZone(zone);a.setNight(night);if(storm)a.setStorm(storm)
  a.schedule(seconds+1)
 }else{
  const rev=createReverb(ctx,ctx.destination);rev.setZone(zone,0)
  const dry=ctx.createGain();dry.gain.value=.6;dry.connect(ctx.destination)
  const bank=samples?await offlineBank(ctx,['step.'+(material==='soil'?'concrete':material)]):null
  let t=.2
  for(let i=0;t<seconds-1;i++){
   const p=stepParams({material,run,hungry});p.pan=(i%2?1:-1)*.06
   if(bank){
    const nm='step.'+(material==='soil'?'concrete':material)
    const s=ctx.createBufferSource();s.buffer=bank.buffer(nm);s.playbackRate.value=.96+Math.random()*.08
    const g=ctx.createGain();g.gain.value=dbg(BASE_DB[nm])*p.gain;const sd=ctx.createGain();sd.gain.value=p.rev*.5
    s.connect(g).connect(dry);g.connect(sd).connect(rev.input);s.start(t)
   }else stepSynth(p,{rev:rev.input})(ctx,dry,{t,rate:1})
   t+=stepInterval({run,hungry})
  }
 }
 const buf=await ctx.startRendering()
 let peak=0,sum=0
 const chs=[buf.getChannelData(0),buf.getChannelData(1)]
 for(const d of chs)for(let i=0;i<d.length;i++){const v=d[i];peak=Math.max(peak,Math.abs(v));sum+=v*v}
 const rms=Math.sqrt(sum/(chs[0].length*2))
 const db=v=>v>0?20*Math.log10(v):-120
 return {peakDb:db(peak),rmsDb:db(rms),wav:toWav(chs,sampleRate)}
}
function toWav(chs,sr){
 const n=chs[0].length,bytes=44+n*4,dv=new DataView(new ArrayBuffer(bytes))
 const w=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))}
 w(0,'RIFF');dv.setUint32(4,bytes-8,true);w(8,'WAVE');w(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,2,true)
 dv.setUint32(24,sr,true);dv.setUint32(28,sr*4,true);dv.setUint16(32,4,true);dv.setUint16(34,16,true);w(36,'data');dv.setUint32(40,n*4,true)
 for(let i=0,o=44;i<n;i++)for(const d of chs){const v=Math.max(-1,Math.min(1,d[i]));dv.setInt16(o,v*32767,true);o+=2}
 const u=new Uint8Array(dv.buffer);let s=''
 for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768))
 return btoa(s)
}
window.__soundDev={render,samples:loadState,state:()=>({...st,walking:!!st.walking,ctx:S.context()?.state||null})}
