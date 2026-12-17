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
