// 2장 먼지 폭풍 경보 연출: 상단 붉은 카운트다운, 환기창 위치 표시, 실내 먼지, 경보음.
// 규칙(남은 시간·단계)은 game2.js가 가진다. 여기서는 보여 주고 들려 줄 뿐이다.
// 창밖(landscape.js)은 직접 고치지 않고 hooks.sky(k)로 세기만 알린다.
import * as T from 'three'
import * as A from './c2audio.js'
import './storm.css'

const fmt=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const V=new T.Vector3()

// camera: 위치 표시 투영용
// vents: [{key:'vent1',pos:[x,y,z],name:'오른쪽'}…] 순서대로 진행 칸
// leaves: 먼지가 앉을 잎 위치 [[x,y,z]…] (실패 표시용, 선택)
// hooks.sky(k 0~1): 창밖을 짙게. hooks.dust(k 0~1): 실내 3D 먼지. hooks.leaves(true): 잎에 먼지 재질
// onTimeout(): 시간이 다 됨(main이 game2 상태를 바꾼다). onClear(): 셋 다 닫힘 표시가 끝남
export function createStorm({camera,vents=[],leaves=[],hooks={},say=()=>{},onTimeout=()=>{},onClear=()=>{},root=document.getElementById('hud')||document.body,total=90}){
 const el=document.createElement('div');el.className='st';el.hidden=true
 el.innerHTML=`
 <div class="st-bar">
  <div class="st-head"><i></i><b>먼지 폭풍 경보</b><span class="st-wind">풍속 31 m/s · 남서</span></div>
  <div class="st-time">0:00</div>
  <div class="st-drain"><i></i></div>
  <div class="st-pips">환기창 ${vents.map(()=>'<i></i>').join('')}<span class="st-n"></span></div>
 </div>
 <div class="st-marks">${vents.map(v=>`<div class="st-mk" data-k="${v.key}"><b>▼</b><span>환기창 레버<br><small>${v.name||''}</small></span><em></em></div>`).join('')}</div>
 <div class="st-leaf"><b>잎 먼지</b><span>광합성 저하 · 성장 속도 절반 · O₂ −4</span><small>물 2 L로 잎을 씻어 주세요</small></div>
 <div class="st-tags">${leaves.map(()=>'<i><b>먼지</b></i>').join('')}</div>`
 const edge=document.createElement('div');edge.className='st-edge'
 const haze=document.createElement('div');haze.className='st-haze'
 const cv=document.createElement('canvas');cv.className='st-dust'
 document.body.append(haze,cv,edge);root.append(el)
 const $=s=>el.querySelector(s),marks=[...el.querySelectorAll('.st-mk')],tags=[...el.querySelectorAll('.st-tags i')]
 const g=cv.getContext('2d'),motes=[]
 let W=0,H=0
 const fit=()=>{const r=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0)}
 fit();addEventListener('resize',fit)
 for(let i=0;i<260;i++)motes.push({x:Math.random(),y:Math.random(),z:.3+Math.random()*.7,s:Math.random()*7})

 // phase: 'off' | 'on' | 'clear' | 'fail'
 const st={phase:'off',left:total,closed:new Set(),k:0,after:0,t:0,sirenAt:0,gritAt:0,dusted:false}

 function start(left=total,closed=[]){
  st.phase='on';st.left=left;st.closed=new Set(closed);st.after=0;st.sirenAt=0;st.gritAt=2;st.dusted=false
  el.hidden=false;el.className='st on';haze.classList.add('on');edge.classList.add('on');document.body.classList.add('storm-on')
  for(const m of marks)m.classList.toggle('done',st.closed.has(m.dataset.k))
  pips()
  say('경보. 남서쪽에서 먼지 폭풍이 다가옵니다. 환기창 세 개를 90초 안에 닫아 주세요. 레버는 양쪽 벽과 입구 쪽에 있어요.',9)
 }
 function pips(){
  const n=st.closed.size
  el.querySelectorAll('.st-pips i').forEach((p,i)=>p.classList.toggle('on',i<n))
  $('.st-n').textContent=n+' / '+vents.length
 }
 // 환기창 하나를 닫았을 때(game2가 v1~v3를 처리한 뒤 부른다)
 function close(key){
  if(st.phase!=='on'||st.closed.has(key))return
  st.closed.add(key);A.ventClank()
  const m=marks.find(m=>m.dataset.k===key);m?.classList.add('done','hit')
  setTimeout(()=>m?.classList.remove('hit'),700)
  pips();el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')
  if(st.closed.size>=vents.length)clear()
 }
 function clear(){
  st.phase='clear';st.after=0
  el.className='st clear';edge.classList.remove('on')
  $('.st-head b').textContent='봉쇄 완료';$('.st-wind').textContent='외기 차단 · 폭풍 통과 대기'
 }
 function fail(){
  st.phase='fail';st.after=0;st.dusted=true
  A.shutter();el.className='st fail';edge.classList.remove('on')
  $('.st-head b').textContent='비상 셔터 하강';$('.st-wind').textContent='먼지 유입 · 잎 오염'
  hooks.leaves?.(true)
  say('늦었습니다. 비상 셔터를 내렸지만 먼지가 조금 들어왔어요. 괜찮아요, 잎을 씻어 내면 됩니다.',8)
  onTimeout()
 }
 // 실제 경과 시간(배속과 무관)을 넘긴다. game2가 남은 시간을 갖고 있으면 left로 덮어쓴다
 function update(dt,left){
  st.t+=dt
  if(st.phase==='off')return
  if(st.phase==='dusted'){leafTags();return}
  const open=Math.max(0,vents.length-st.closed.size)/Math.max(1,vents.length)
  if(st.phase==='on'){
   st.left=left??Math.max(0,st.left-dt)
   st.k=Math.min(1,st.k+dt/5)
   $('.st-time').textContent=fmt(st.left)
   el.querySelector('.st-drain i').style.width=(st.left/total*100)+'%'
   el.classList.toggle('late',st.left<=20)
   if(st.t>=st.sirenAt){st.sirenAt=st.t+6;A.siren(st.left<=20?3:2)}
   if(st.t>=st.gritAt){st.gritAt=st.t+1.5+Math.random()*3;A.grit(.3+.7*open)}
   if(st.left<=0)fail()
  }else{
   // 성공은 20초에 걸쳐 잦아들고, 실패는 셔터가 내려 3초 만에 실내가 가라앉는다
   st.after+=dt
   st.k=Math.max(0,1-st.after/(st.phase==='clear'?20:14))
   if(st.phase==='clear'&&st.after>2.4&&!st.cleared){st.cleared=true;onClear()}
  }
  const inside=st.phase==='on'?st.k*(.25+.75*open):st.phase==='fail'?Math.max(0,1-st.after/3)*.8:st.k*.15
  A.windLoop(st.k*(st.phase==='fail'?.5:1))
  hooks.sky?.(st.k);hooks.dust?.(inside)
  haze.style.setProperty('--stk',inside.toFixed(3))
  haze.style.setProperty('--sto',st.k.toFixed(3))
  dust(dt,inside)
  markers()
  if(st.phase!=='on'&&st.k<=0&&st.after>3){
   el.classList.add('gone');edge.classList.remove('on');haze.classList.remove('on');document.body.classList.remove('storm-on')
   A.windLoop(0)
   if(st.phase==='clear'){el.hidden=true}
   st.phase=st.dusted?'dusted':'off'
  }
  if(st.dusted)leafTags()
 }
 function markers(){
  for(const [i,v] of vents.entries()){
   const m=marks[i]
   if(st.phase!=='on'&&(st.after>2.5||!m.classList.contains('done'))){m.style.display='none';continue}
   m.style.display=''
   V.set(...v.pos).project(camera)
   const back=V.z>1,dx=back?-V.x:V.x,dy=back?-V.y:V.y
   let x=(dx+1)/2*W,y=(1-dy)/2*H
   const off=back||x<70||x>W-70||y<110||y>H-90
   if(back){
    // 뒤쪽: 아래 가장자리 왼쪽/오른쪽에 붙이고 화살표는 아래로
    x=dx<0?70:W-70;y=H*.72
    m.style.setProperty('--str',(dx<0?45:-45)+'deg')
   }else if(off){
    // 화면 밖이면 가장자리에 붙여 방향만 알린다
    const cx=W/2,cy=H/2,ax=x-cx||1,ay=y-cy
    const s=Math.min((W/2-70)/Math.abs(ax),(H/2-110)/Math.abs(ay||1e-3))
    x=cx+ax*s;y=cy+ay*s
    m.style.setProperty('--str',(Math.atan2(ay,ax)*180/Math.PI-90)+'deg')
   }
   m.classList.toggle('off',off)
   m.style.translate=x.toFixed(1)+'px '+y.toFixed(1)+'px'
   if(camera.position){const d=Math.hypot(v.pos[0]-camera.position.x,v.pos[2]-camera.position.z);m.querySelector('em').textContent=m.classList.contains('done')?'닫힘':d.toFixed(1)+' m'}
  }
 }
 function leafTags(){
  el.classList.add('dusted')
  for(const [i,p] of leaves.entries()){
   const t=tags[i];V.set(...p).project(camera)
   const ok=V.z<1&&Math.abs(V.x)<1&&Math.abs(V.y)<1
   t.style.display=ok?'':'none'
   if(ok)t.style.translate=((V.x+1)/2*W).toFixed(1)+'px '+((1-V.y)/2*H).toFixed(1)+'px'
  }
 }
 // 실내 먼지: 바람 방향으로 흐르는 알갱이 + 가끔 굵은 덩어리
 function dust(dt,k){
  g.clearRect(0,0,W,H)
  if(k<.01)return
  const n=Math.round(motes.length*Math.min(1,k*1.1)),gust=.6+.4*Math.sin(st.t*.9)*Math.sin(st.t*.37)
  for(let i=0;i<n;i++){
   const m=motes[i]
   m.x+=dt*(.05+.22*k*gust)*m.z;m.y+=dt*(Math.sin(st.t*1.3+m.s)*.03+.012)*m.z
   if(m.x>1.05){m.x=-.05;m.y=Math.random()}if(m.y>1.05)m.y=-.05
   const a=(.18+.42*m.z)*Math.min(1,k*1.4),r=.6+m.z*1.8
   g.fillStyle=`rgba(214,190,146,${a})`
   g.fillRect(m.x*W,m.y*H,r*(1+gust*k*2.5),r)
  }
 }
 // 잎을 씻은 뒤(wash) 먼지 표시를 걷는다
 function wash(){st.dusted=false;el.classList.remove('dusted');el.hidden=true;hooks.leaves?.(false);if(st.phase==='dusted')st.phase='off'}
 function stop(){
  st.phase='off';st.k=0;st.dusted=false;el.hidden=true;el.className='st'
  edge.classList.remove('on');haze.classList.remove('on');document.body.classList.remove('storm-on')
  g.clearRect(0,0,W,H);A.windLoop(0);hooks.sky?.(0);hooks.dust?.(0)
 }
 return{start,close,update,wash,stop,state:st,el}
}
