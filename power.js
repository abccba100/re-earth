// 3장 전력 분배: 통로 배전반 화면. 100 W 안에서 무엇을 끌지 고른다.
// 규칙의 숫자는 아래 CIRCUITS 표 하나에 둔다(game3.js와 맞출 것). 화면은 body에 직접 붙는다.
// 포인터 잠금은 건드리지 않는다. 열고 닫는 쪽(main)이 풀고 다시 잠근다.
import * as A from './c3audio.js'
import './power.css'

export const BUDGET=100   // 배전반 전체 예산
export const NEED=28      // 생명 유지실 문 모터 + 육묘 히터
export const SURGE=8      // 산소 발생기 기동 전류(20초)
// 회로 표. levels가 있으면 여러 단계(재배등), lock이면 끌 수 없음, mem이면 되돌릴 수 없는 기억 장치
export const CIRCUITS=[
 {id:'freezer',name:'종자 냉동고',w:18,lock:true,short:'냉동고',on:'씨앗 −18°C 유지',off:''},
 {id:'cond',name:'응축수 장치',w:8,lock:true,short:'응축',on:'식수 응축 · 하루 4 L',off:''},
 {id:'cap7',name:'7번 동면 캡슐',w:12,short:'캡슐 07',on:'빈 캡슐 · 유지 중',off:'돌아가 누울 자리가 없어집니다'},
 {id:'lamps',name:'온실 재배등',w:30,levels:[30,15,0],short:'재배등',on:'온실 재배 정상',half:'콩·해바라기 성장 느려짐',off:'온실 재배 멈춤'},
 {id:'hall',name:'통로 비상등',w:8,short:'비상등',on:'붉은 비상등 점등',off:'통로가 다시 어두워짐 · 손전등만'},
 {id:'memA',name:'EVO 기억 A',sub:'교신 기록 2199~2251',w:8,mem:true,short:'기억 A',on:'기억 장치 가동',off:'벙커 11·신호 관련 기억 상실',
  evo:'교신 기록이에요. 벙커 11과 주고받은 마지막 말들이 거기 있습니다. 그래도 괜찮다면요.'},
 {id:'memB',name:'EVO 기억 B',sub:'거주자 기록 2183~2199',w:8,mem:true,short:'기억 B',on:'기억 장치 가동',off:'한이솔·유나·도강현 기억 상실',
  evo:'그 기억에는 한이솔 박사와 유나가 있어요. 그래도 괜찮다면요.'},
 {id:'memC',name:'EVO 기억 C',sub:'재배 기록 2183~2241',w:8,mem:true,short:'기억 C',on:'기억 장치 가동',off:'재배 기록 상실',
  evo:'재배 기록 58년 치예요. 콩을 어떻게 키웠는지도 거기 있습니다. 그래도 괜찮다면요.'},
]
export const ALL_ON={cap7:true,lamps:30,hall:true,memA:true,memB:true,memC:true}
const BY=Object.fromEntries(CIRCUITS.map(c=>[c.id,c]))
// 회로 하나가 쓰는 W. 잠긴 회로는 늘 켜짐. 재배등은 숫자(30/15/0), 나머지는 true/false
export const watt=(c,id)=>{const d=BY[id];if(d.lock)return d.w;if(d.levels)return Math.max(0,+(c?.[id]??d.w)||0);return(c?.[id]??true)?d.w:0}
export const load=c=>CIRCUITS.reduce((s,d)=>s+watt(c,d.id),0)
export const spare=c=>BUDGET-load(c)

const fmtT=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const SCALE=110   // 막대 눈금 0~110 W (100 넘는 칸은 과부하 구역)

// onApply(circuits): 확정한 새 회로 상태 {cap7,lamps,hall,memA,memB,memC}
// onClose({applied}): 화면이 닫힐 때마다(적용 뒤에도 applied:true로 한 번)
// muted: true/false 또는 함수. true면 이 화면의 효과음을 내지 않는다
export function createPowerPanel({onApply=()=>{},onClose=()=>{},muted=false}={}){
 const quiet=()=>typeof muted==='function'?muted():muted
 const el=document.createElement('div');el.className='pw';el.hidden=true
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','배전반')
 const cells=Array.from({length:SCALE},(_,i)=>`<u data-i="${i}"></u>`).join('')
 el.innerHTML=`
 <div class="pw-cab">
  <div class="pw-head">
   <div class="pw-plate"><em class="pw-tag">POWER　/　07</em><strong>주 배전반</strong><em class="pw-sub">B-2 통로 · 분배 회로 8</em></div>
   <div class="pw-alarm"><em class="pw-led"></em><div><em class="pw-tag">SURGE　/　07</em><strong>기동 전류 경보</strong><em class="pw-sub">산소 발생기 +8 W · 20초</em></div><div class="pw-clock">0:20</div></div>
   <div class="pw-reads">
    <div class="pw-rd use"><em>사용</em><strong class="v">100</strong><em class="u">W / 100 W</em></div>
    <div class="pw-rd spare"><em>여유</em><strong class="v">0</strong><em class="u">W</em></div>
    <div class="pw-rd need"><em>필요</em><strong class="v">28</strong><em class="u">W</em><em class="st"></em></div>
   </div>
  </div>
  <div class="pw-meter">
   <div class="pw-bar">${cells}<div class="pw-zone"><em></em></div><div class="pw-limit"><em>한계 100 W</em></div><div class="pw-mark"><em></em></div></div>
   <div class="pw-groups"></div>
  </div>
  <div class="pw-rows"></div>
  <div class="pw-evo"><em class="pw-tag">EVO</em><div class="pw-say"></div></div>
  <div class="pw-foot">
   <div class="pw-keys"><kbd>↑</kbd><kbd>↓</kbd> 회로　<kbd>Space</kbd> 전환　<kbd>←</kbd><kbd>→</kbd> 재배등 단계　<kbd>Esc</kbd> 닫기</div>
   <button type="button" class="pw-btn ghost pw-close">닫기</button>
   <button type="button" class="pw-btn pw-apply" disabled>적용</button>
  </div>
 </div>`
 document.body.append(el)
 const $=s=>el.querySelector(s)
 const bar=$('.pw-bar'),cellEls=[...bar.querySelectorAll('u')],rowsEl=$('.pw-rows'),say=$('.pw-say'),applyBtn=$('.pw-apply')

 // 회로 줄 만들기
 for(const d of CIRCUITS){
  const r=document.createElement('div');r.className='pw-row'+(d.lock?' lock':'')+(d.mem?' mem':'');r.dataset.id=d.id
  const ctl=d.levels
   ?`<div class="pw-tri" role="radiogroup" aria-label="${d.name} 단계">${d.levels.map((lv,i)=>`<button type="button" class="pw-pos" role="radio" data-lv="${lv}" aria-label="${lv} W">${lv}</button>`).join('')}<em class="pw-knob"></em></div>`
   :`<button type="button" class="pw-sw" role="switch" aria-label="${d.name}" ${d.lock?'disabled':''}><em class="pw-slot"></em><em class="pw-hand"></em>${d.lock?'<em class="pw-cover"></em>':''}</button>`
  r.innerHTML=`
   <em class="pw-lamp"></em>
   ${ctl}
   <div class="pw-name"><strong>${d.name}</strong>${d.sub?`<em class="pw-subn">${d.sub}</em>`:''}${d.mem?'<em class="pw-irr">되돌릴 수 없음</em>':''}${d.lock?'<em class="pw-lk">잠금</em>':''}</div>
   <div class="pw-w"><strong class="v"></strong><em> W</em></div>
   <div class="pw-fx"></div>
   ${d.mem?`<div class="pw-confirm"><em class="pw-tag">EVO</em><div class="pw-q">“${d.evo}”</div><div class="pw-q2">한 번 더 누르면 차단 대기 · 적용하면 되돌릴 수 없음</div></div>`:''}`
  rowsEl.append(r)
 }
 const rows=[...rowsEl.querySelectorAll('.pw-row')],rowOf=id=>rows.find(r=>r.dataset.id===id)
 // 막대 아래 회로 이름
 const groups=$('.pw-groups')

 let open_=false,mode='normal',need=NEED,reserved=0,base={...ALL_ON},cur={...ALL_ON},armed=null,armTimer=0,secs=20,clockT=0,raf=0,last=0,closing=false

 // tag: 'EVO'면 EVO의 말, 아니면 배전반 시스템 문구
 function setSay(text,kind='',tag='POWER'){say.textContent=text;say.className='pw-say'+(kind?' '+kind:'');$('.pw-evo .pw-tag').textContent=tag}
 function can(id,v){
  const d=BY[id];if(d.lock)return false
  if(d.levels)return v<=(+base[id])
  return !v||!!base[id]  // 이미 꺼 둔(확정한) 회로는 다시 켤 수 없음
 }
 function set(id,v,{sound=true}={}){
  if(!can(id,v)||cur[id]===v)return
  cur[id]=v
  if(sound&&!quiet())A.switchClick(BY[id].levels?v>0:!!v)
  const r=rowOf(id);r.classList.remove('flip');void r.offsetWidth;r.classList.add('flip')
  render()
 }
 function toggle(id){
  const d=BY[id];if(d.lock)return
  if(d.levels){const i=d.levels.indexOf(+cur[id]);let j=(i+1)%d.levels.length;while(!can(id,d.levels[j])&&j!==i)j=(j+1)%d.levels.length;set(id,d.levels[j]);return}
  if(!base[id])return
  const v=!cur[id]
  // 기억 장치를 끌 때는 한 번 더 눌러야 한다
  if(d.mem&&!v&&armed!==id){arm(id);return}
  disarm();set(id,v)
  if(d.mem&&!v)setSay('기억 장치 '+id.slice(-1)+' 차단 대기. 적용하기 전에는 되돌릴 수 있어요.','mem','EVO')
 }
 function arm(id){
  disarm();armed=id;rowOf(id).classList.add('arm')
  if(!quiet())A.switchClick(false)
  setSay(BY[id].name+' · '+BY[id].sub+' · '+BY[id].w+' W · 차단 확인 대기','mem')
  armTimer=setTimeout(()=>{disarm();render()},9000)
 }
 function disarm(){if(!armed)return;clearTimeout(armTimer);rowOf(armed)?.classList.remove('arm');armed=null}

 function render(){
  const L=load(cur),sp=BUDGET-L-reserved,ok=sp>=need,surge=mode==='surge'
  // 읽기 창
  $('.pw-rd.use .v').textContent=L+reserved
  $('.pw-rd.spare .v').textContent=sp
  $('.pw-rd.need .v').textContent=(surge?'+':'')+need
  $('.pw-rd.need .st').textContent=ok?'확보':'부족 '+(need-sp)+' W'
  el.classList.toggle('ok',ok)
  $('.pw-rd.spare').classList.toggle('neg',sp<0)
  // 막대: 회로 칸 → (기동 때) 사용 중 칸 → 필요 칸
  const lim=BUDGET-reserved-need   // 회로가 이 선을 넘으면 모자람
  let i=0;const own=[]
  for(const d of CIRCUITS){const w=watt(cur,d.id);for(let k=0;k<w;k++)own[i++]=d}
  const L0=i
  cellEls.forEach((c,j)=>{
   let cls=''
   if(j<L0){const d=own[j];cls='on '+(d.mem?'m':d.lock?'k':d.id==='lamps'?'l':'c');if(j>=lim)cls+=' clash'}
   else if(surge&&j<L0+reserved)cls='res'
   if(j>=BUDGET)cls+=' over'
   c.className=cls
  })
  // 필요 구역(점선 테)과 기준선
  const zone=$('.pw-zone'),z0=surge?L0+reserved:lim
  const zs=surge?L0+reserved:lim,ze=zs+need
  zone.style.left=(zs/SCALE*100)+'%';zone.style.width=(need/SCALE*100)+'%'
  zone.querySelector('em').textContent=surge?'기동 전류 +'+need+' W':'문 모터 + 육묘 히터 '+need+' W'
  zone.classList.toggle('bad',ze>BUDGET)
  $('.pw-limit').style.left=(BUDGET/SCALE*100)+'%'
  const mk=$('.pw-mark');mk.style.left=(lim/SCALE*100)+'%';mk.querySelector('em').textContent='회로 '+lim+' W 이하'
  mk.classList.toggle('pass',L0<=lim)
  void z0
  // 막대 아래 이름
  let x=0;groups.innerHTML=''
  for(const d of CIRCUITS){const w=watt(cur,d.id);if(w){const g=document.createElement('em');g.style.left=(x/SCALE*100)+'%';g.style.width=(w/SCALE*100)+'%';g.textContent=w>=8?d.short:'';g.className=d.mem?'m':d.lock?'k':'';groups.append(g)}x+=w}
  if(surge&&reserved){const g=document.createElement('em');g.style.left=(x/SCALE*100)+'%';g.style.width=(reserved/SCALE*100)+'%';g.textContent='문·히터 (사용 중)';g.className='r';groups.append(g)}
  // 줄
  for(const r of rows){
   const id=r.dataset.id,d=BY[id],w=watt(cur,id),onNow=w>0
   const committed=!d.lock&&(d.levels?false:!base[id])
   r.classList.toggle('off',!onNow);r.classList.toggle('done',committed)
   r.classList.toggle('pend',!d.lock&&!committed&&(d.levels?+cur[id]!==+base[id]:cur[id]!==base[id]))
   r.querySelector('.pw-w .v').textContent=w
   const fx=r.querySelector('.pw-fx')
   if(d.lock)fx.innerHTML=`<em class="dim">${d.on} · 차단 불가</em>`
   else if(d.levels){
    const v=+cur[id],txt=v>=d.levels[0]?d.on:v>0?d.half:d.off
    fx.innerHTML=v>=d.levels[0]?`<em class="dim">${txt}</em>`:`<em class="warn">${txt}</em>`
    const ix=d.levels.indexOf(v);r.querySelector('.pw-tri').style.setProperty('--pos',ix)
    r.querySelectorAll('.pw-pos').forEach(b=>{const lv=+b.dataset.lv;b.setAttribute('aria-checked',lv===v);b.disabled=!can(id,lv);b.tabIndex=lv===v?0:-1})
   }else{
    const sw=r.querySelector('.pw-sw');sw.setAttribute('aria-checked',onNow);sw.disabled=committed
    fx.innerHTML=committed?`<em class="gone">${d.mem?'기록 소실 · 확정':'차단 · 확정'}</em>`
     :onNow?`<em class="dim">${d.on}</em><em class="pre">끄면 → ${d.off}</em>`
     :`<em class="warn">${d.off}</em>`
   }
  }
  applyBtn.disabled=!ok
  const goneMem=CIRCUITS.filter(d=>d.mem&&base[d.id]&&!cur[d.id]).map(d=>d.id.slice(-1))
  applyBtn.textContent=goneMem.length?'적용 · 기억 '+goneMem.join('·')+' 영구 차단':'적용'
  applyBtn.classList.toggle('mem',goneMem.length>0)
  if(!armed&&!say.classList.contains('mem')){
   if(ok)setSay(surge?'기동 전류 '+need+' W 확보 · 적용하면 발생기 회전 유지':'여유 '+sp+' W 확보 · 적용하면 생명 유지실 문 개방','good')
   else setSay(surge?'기동 전류 부족 · 시간 안에 '+(need-sp)+' W를 더 내려 주세요.':'회로를 내려 여유 '+need+' W를 만들어 주세요. 부족 '+(need-sp)+' W')
  }
 }

 // 마우스
 el.addEventListener('click',e=>{
  if(closing)return
  const pos=e.target.closest('.pw-pos');if(pos&&!pos.disabled){const id=pos.closest('.pw-row').dataset.id;disarm();set(id,+pos.dataset.lv);say.classList.remove('mem');render();return}
  const sw=e.target.closest('.pw-sw');if(sw&&!sw.disabled){const id=sw.closest('.pw-row').dataset.id;if(!BY[id].mem||armed!==id)say.classList.remove('mem');toggle(id);render();return}
  if(e.target.closest('.pw-apply')){apply();return}
  if(e.target.closest('.pw-close')){close();return}
  // 줄 아무 곳이나 눌러도 스위치를 누른 것처럼
  const r=e.target.closest('.pw-row');if(r&&!r.classList.contains('lock')&&!e.target.closest('.pw-confirm')){r.querySelector('.pw-sw:not(:disabled),.pw-pos[aria-checked=true]')?.focus();if(!BY[r.dataset.id].levels)r.querySelector('.pw-sw:not(:disabled)')?.click();return}
  if(armed&&!e.target.closest('.pw-row.arm')){disarm();say.classList.remove('mem');render()}
 })

 // 키보드: 캡처 단계에서 받아 main의 이동·메뉴 키가 먹지 않게 한다
 const focusables=()=>[...el.querySelectorAll('.pw-sw:not(:disabled),.pw-pos[aria-checked=true]:not(:disabled),.pw-close,.pw-apply:not(:disabled)')]
 function onKey(e){
  if(!open_)return
  e.stopImmediatePropagation()
  if(closing){e.preventDefault();return}
  const k=e.code,f=document.activeElement
  if(k==='Escape'){e.preventDefault();if(armed){disarm();say.classList.remove('mem');render()}else close();return}
  if(k==='ArrowDown'||k==='ArrowUp'||k==='KeyW'||k==='KeyS'){
   e.preventDefault();const list=focusables();const i=list.indexOf(f);const d=k==='ArrowDown'||k==='KeyS'?1:-1
   list[(i<0?(d>0?0:list.length-1):(i+d+list.length)%list.length)]?.focus();return
  }
  if(k==='ArrowLeft'||k==='ArrowRight'||k==='KeyA'||k==='KeyD'){
   const r=f?.closest?.('.pw-row');if(!r)return
   const d=BY[r.dataset.id];e.preventDefault()
   if(d.levels){const i=d.levels.indexOf(+cur[d.id]),j=i+(k==='ArrowRight'||k==='KeyD'?1:-1);if(j>=0&&j<d.levels.length&&can(d.id,d.levels[j])){disarm();say.classList.remove('mem');set(d.id,d.levels[j]);r.querySelector(`.pw-pos[data-lv="${d.levels[j]}"]`)?.focus()}}
   return
  }
  if((k==='Space'||k==='Enter')&&f?.classList?.contains('pw-pos')){
   e.preventDefault();toggle(f.closest('.pw-row').dataset.id);render()
   f.closest('.pw-row').querySelector('.pw-pos[aria-checked=true]')?.focus();return
  }
  // 그 밖의 키(Tab, Space, Enter)는 버튼 기본 동작에 맡긴다
  if(k==='Tab'||k==='Space'||k==='Enter')return
  e.preventDefault()
 }
 addEventListener('keydown',onKey,true)
 addEventListener('keyup',e=>{if(open_)e.stopImmediatePropagation()},true)

 function tick(t){
  raf=requestAnimationFrame(tick)
  const dt=last?Math.min(.1,(t-last)/1000):0;last=t
  if(mode!=='surge'||closing)return
  clockT=Math.max(0,clockT-dt)
  const c=$('.pw-clock');c.textContent=fmtT(clockT)
  el.classList.toggle('late',clockT<=6)
 }

 function open(state,opts={}){
  const c=state?.circuits??state??{}
  base={...ALL_ON};for(const k in ALL_ON)if(k in c)base[k]=BY[k].levels?+c[k]:!!c[k]
  cur={...base}
  mode=opts.mode==='surge'?'surge':'normal'
  need=opts.need??(mode==='surge'?SURGE:NEED)
  reserved=opts.reserved??(mode==='surge'?NEED:0)
  secs=opts.secondsLeft??20;clockT=secs
  disarm();closing=false;say.className='pw-say'
  el.classList.toggle('surge',mode==='surge');el.classList.remove('late','applied','out')
  $('.pw-clock').textContent=fmtT(clockT)
  el.hidden=false;open_=true;last=0
  document.body.classList.add('power-on')
  if(mode==='surge'&&!quiet())A.surgeAlarm(true)
  cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)
  render()
  requestAnimationFrame(()=>focusables()[0]?.focus({preventScroll:true}))
 }
 function finish(applied){
  open_=false;cancelAnimationFrame(raf);A.surgeAlarm(false);disarm()
  el.classList.add('out');document.body.classList.remove('power-on')
  setTimeout(()=>{el.hidden=true;el.classList.remove('out');closing=false},260)
  onClose({applied})
 }
 function close(){if(!open_||closing)return;closing=true;finish(false)}
 function apply(){
  if(!open_||closing||applyBtn.disabled)return
  closing=true;disarm()
  const out={cap7:!!cur.cap7,lamps:+cur.lamps,hall:!!cur.hall,memA:!!cur.memA,memB:!!cur.memB,memC:!!cur.memC}
  const lost=CIRCUITS.filter(d=>d.mem&&base[d.id]&&!cur[d.id])
  if(!quiet()){A.applyClunk();A.surgeAlarm(false);if(lost.length)setTimeout(()=>A.memoryOff(),350)}
  el.classList.add('applied')
  setSay(lost.length?'기억 장치 '+lost.map(d=>d.id.slice(-1)).join('·')+' 전원 차단 · 확정':'회로 확정 · 적용 완료',lost.length?'mem':'good')
  onApply(out)
  setTimeout(()=>finish(true),lost.length?1300:750)
 }
 // main이 남은 시간을 알려 줄 때(없어도 화면이 스스로 줄인다)
 function setSeconds(n){clockT=Math.max(0,+n||0);$('.pw-clock').textContent=fmtT(clockT)}
 return{open,close,isOpen:()=>open_,setSeconds,el}
}
