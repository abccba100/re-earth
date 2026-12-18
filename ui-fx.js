// 화면 연출: 타이틀 기록 영상 느낌, 외부 감시 경고, O₂ 판독 끊김, EVO 대사 타자 효과.
const $=id=>document.getElementById(id)
const calm=matchMedia('(prefers-reduced-motion: reduce)')
const pick=a=>a[Math.floor(Math.random()*a.length)]
const pad=n=>String(n).padStart(2,'0')

// ── 타이틀: 복구된 기록 ──
const title=$('title'),h1=title?.querySelector('h1')
if(h1)h1.dataset.text=h1.textContent
if(title){
 const log=document.createElement('div');log.id='log'
 const lost=document.createElement('div');lost.id='lost';lost.textContent='▌ 신호 손실 ─ 재동기화 중 ░░░▒▒'
 title.append(log,lost)
 let sec=3*3600+12*60+44
 const draw=()=>{
  const t=pad(Math.floor(sec/3600))+':'+pad(Math.floor(sec/60)%60)+':'+pad(sec%60)
  log.innerHTML='<b>● REC</b>  2314.04.17  '+t+'\n지상 관측 카메라 07 ─ 신호 약함\n외기 독성 <em>치명</em>  ·  방사선 '+(3.6+Math.random()*.5).toFixed(2)+' Sv/h\n마지막 응답 벙커 ─ 없음 (127년 43일)'
 }
 draw();setInterval(()=>{sec++;draw()},1000)
 if(!calm.matches){
  const tick=()=>{
   if(!title.hidden){
    const r=Math.random()
    if(r<.3){title.classList.add('tear');setTimeout(()=>title.classList.remove('tear'),90+Math.random()*120)}
    else if(r<.42){title.classList.add('lost');setTimeout(()=>title.classList.remove('lost'),380+Math.random()*500)}
   }
   setTimeout(tick,2200+Math.random()*4200)
  }
  setTimeout(tick,1800)
 }
}

// ── HUD: 외부 감시 경고 ──
const hud=$('hud')
if(hud){
 const hz=document.createElement('div');hz.id='hazard'
 hud.append(hz)
 const lines=[
  ()=>'외부 대기 독성  <em>치명</em>  ·  CO₂ '+(4+Math.random()*.3).toFixed(1)+'%',
  ()=>'방사선  '+(3.6+Math.random()*.5).toFixed(2)+' Sv/h  <em>▲</em>',
  ()=>'지표 온도  '+(58+Math.floor(Math.random()*6))+' °C  ·  습도 0%',
  ()=>'풍속 '+(24+Math.floor(Math.random()*9))+' m/s  ·  먼지 폭풍 지속',
  ()=>'지상 생체 신호  0  ·  응답 벙커  0',
 ]
 let i=0
 const show=()=>{
  const off=Math.random()<.14
  hz.className=off?'off':''
  hz.innerHTML='<b>외부 감시 ─ 지표</b><span>'+(off?'센서 07  응답 없음  ░░▒░':lines[i++%lines.length]())+'</span>'
  setTimeout(show,off?1400:3800)
 }
 show()
 // O₂ 판독이 가끔 흐려지거나 끊긴다
 if(!calm.matches){
  const flick=()=>{
   const o=$('oxygen')
   if(o&&!hud.hidden){
    const k=Math.random()<.35?'drop':'dim'
    o.classList.add(k);setTimeout(()=>o.classList.remove(k),k==='drop'?260+Math.random()*500:70+Math.random()*90)
   }
   setTimeout(flick,3000+Math.random()*6000)
  }
  setTimeout(flick,4000)
 }
}

// ── EVO 대사: 한 글자씩, 가끔 깨진 글자 ──
const words=$('words')
if(words){
 const noise='▓▒░#%&/<>¦'
 let timer=0,text='',shown=''
 const obs=new MutationObserver(()=>{
  const next=words.textContent
  if(next===text)return
  text=next
  clearTimeout(timer)
  if(calm.matches||!text)return
  let n=0
  const cur='<span class="cur"></span>'
  const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])
  const step=()=>{
   if(n&&words.textContent!==shown)return // 그사이 대사가 바뀜
   n++
   const glitch=n<text.length&&Math.random()<.05
   obs.disconnect()
   shown=text.slice(0,n)+(glitch?pick(noise):'')
   words.innerHTML=esc(shown)+(n<text.length?cur:'')
   obs.observe(words,{childList:true,characterData:true,subtree:true})
   if(n<text.length)timer=setTimeout(step,text[n-1]===' '?18:26+Math.random()*22)
  }
  obs.disconnect();words.textContent='';obs.observe(words,{childList:true,characterData:true,subtree:true})
  step()
 })
 obs.observe(words,{childList:true,characterData:true,subtree:true})
}

// ── 모달: 벙커 현장 단말기 (금속 베젤 + 호박색 CRT 화면) ──
// main.js는 #tag #heading #copy #buttons #closeBox를 id로만 찾으므로 화면 틀(.scr)로 옮겨 감싸도 된다.
const box=$('box')
if(box){
 const scr=document.createElement('div');scr.className='scr'
 scr.append(...box.childNodes)
 const top=document.createElement('div');top.className='bz-top'
 top.innerHTML='<span class="stencil">FIELD TERMINAL ─ T-07</span><span class="led"></span>'
 const bot=document.createElement('div');bot.className='bz-bot'
 bot.innerHTML='<span class="tape"></span><span class="stencil">SN 07-2291 ─ 정비 4회</span><span class="grill"></span>'
 const screws=['tl','tr','bl','br'].map(k=>{const s=document.createElement('i');s.className='screw '+k;return s})
 const wm=document.createElement('div');wm.className='wm';wm.innerHTML='<span></span><i></i><u></u>'
 box.append(top,scr,bot,...screws)
 const kinds=[['BUNKER','menu'],['FIELD GUIDE','help'],['ARCHIVE','journal'],['FIELD KIT','kit'],['POWER','power'],['NUTRIENT','nutrient'],['SIGNAL','signal'],['RESET','reset'],['CHAPTER','complete']]
 const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])
 // 전력 계기: #watts 글자를 읽어 막대·바늘을 움직인다(#board는 매번 다시 그려지므로 그 바깥에 둔다)
 function meter(){
  const w=$('watts');if(!w)return
  if(wm.parentNode!==w.parentNode)w.after(wm)
  const n=parseFloat(w.textContent)||0,over=n>100
  wm.style.setProperty('--w',Math.min(1,n/130))
  box.classList.toggle('over',over)
  const t=over?'과부하':'정격',sp=wm.querySelector('span')
  if(sp.textContent!==t)sp.textContent=t // 같은 값이면 건드리지 않음(관찰자 무한 반복 방지)
 }
 function dress(){
  const tag=$('tag').textContent
  const kind=(kinds.find(([k])=>tag.includes(k))||[,'menu'])[1]
  box.dataset.kind=kind
  box.classList.remove('over')
  const copy=$('copy')
  if(kind==='journal'&&!copy.querySelector('.stamp')){
   // 손상된 기록 인쇄물: 머리 도장 + 지워진 줄
   const parts=copy.textContent.split('\n\n')
   copy.innerHTML='<span class="stamp">REC 07-A ─ 인쇄 2314.04.17 03:12 ─ 손상 섹터 3</span>'
    +parts.map((t,i)=>'<span class="para">'+esc(t)+'</span>'+(i===1?'<span class="redact">█████ ███ ██████ ████ ███</span><span class="lost">[ 판독 불가 ─ 자기 매체 손상 ]</span>':'')).join('')
  }
  // 2장: 통신 콘솔 수신 기록(점 넷 펄스) / 2장 완료도 송신이 아니라 수신 기록으로
  const rx=kind==='signal'||kind==='complete'&&tag.includes('02')
  if(rx&&!copy.querySelector('.tx')){
   const bars=Array.from({length:44},(_,i)=>{const k=i%11,on=k<7&&k%2===0;return '<i style="--h:'+(on?.95:.12)+';--d:-'+(i*.05%1).toFixed(2)+'s"></i>'}).join('')
   copy.insertAdjacentHTML('afterbegin','<span class="tx rx"><b>RX ─ 3.712 MHz → BUNKER 07</b><em>짧은 펄스 넷 · 11분 간격 · 2314.04.17 이후 계속</em><span class="wave">'+bars+'</span></span>')
   copy.insertAdjacentHTML('beforeend','<span class="txe">'+(kind==='signal'?'■ 수신 중 ─ 발신 고도 지표면 ─ 응답 불가(안테나 손상)':'■ 수신 기록 저장 ─ 미확인 신호 1 ─ 다음 장 · 첫 번째 나무')+'</span>')
  }
  if(kind==='complete'&&!rx&&!copy.querySelector('.tx')){
   // 송신 기록: 머리줄 + 음성 파형 + 송신 결과
   const bars=Array.from({length:44},(_,i)=>'<i style="--h:'+(.25+Math.abs(Math.sin(i*1.7)*Math.cos(i*.37))*.75).toFixed(2)+';--d:-'+(i*.07%1).toFixed(2)+'s"></i>').join('')
   copy.insertAdjacentHTML('afterbegin','<span class="tx"><b>TX ─ BUNKER 07 → 전 주파수</b><em>2314.04.17 · 첨부 음성 07-A 한이솔 (2187.03.05)</em><span class="wave">'+bars+'</span></span>')
   copy.insertAdjacentHTML('beforeend','<span class="txe">■ 송신 완료 ─ 응답 벙커 0 ─ 6시간 뒤 자동 재송신</span>')
  }
  if(kind==='power')meter()
  // 첫 단말기 키에 초점(Enter로 바로 누름). 잠긴 키는 건너뛴다.
  const first=[...$('buttons').children].find(b=>!b.disabled)
  if(first&&document.activeElement?.id==='closeBox')first.focus()
 }
 new MutationObserver(()=>{if(box.open)dress()}).observe(box,{attributes:true,attributeFilter:['open']})
 new MutationObserver(()=>{if(box.open&&box.dataset.kind==='power')meter()}).observe(scr,{childList:true,subtree:true,characterData:true})
 // 닫힐 때: 화면이 가로줄로 접히며 꺼지는 잔상(대화창 자체는 즉시 닫힌다)
 let rect=null
 const keep=()=>{if(box.open)rect=box.getBoundingClientRect()}
 new ResizeObserver(keep).observe(box)
 box.addEventListener('close',()=>{
  if(calm.matches||!rect)return
  requestAnimationFrame(()=>{
   if(box.open)return // 곧바로 다른 창이 열림
   const g=document.createElement('div');g.className='crt-off'
   Object.assign(g.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'})
   document.body.append(g);setTimeout(()=>g.remove(),240)
  })
 })
}
