// 3장 읽을거리 화면: 캡슐 기록 단말기, 캡슐 이름판, 책상 위 순서표, 기밀문 단말기.
// 화면은 body에 직접 붙는다. 포인터 잠금은 건드리지 않는다(main이 풀고 다시 잠근다).
// 단말기 글은 한 글자씩 찍히고, 클릭이나 아무 키로 건너뛴다. Esc·Enter·[닫기]로 닫으면 콜백을 부른다.
import * as A from './c3audio.js'
import './terminal3.css'

// 캡슐 이름판(기획서 5절). 07은 이름판이 없다
export const CAPSULES=[
 ['01','박영진','토양 미생물','2219.08.11','깨우면 흙부터 보여 줘. 냄새로 안다'],
 ['02','오미란','의사','2226.02.03','혈압약 C-2 서랍. 나 말고 다른 사람 거'],
 ['03','이재석','전기 정비','2231.11.19','3번 배전반 퓨즈 규격 틀림. 고쳐 놓을 것'],
 ['04','정다온','수문학','2238.05.27','강이 돌아오면 제일 먼저 깨워 주세요'],
 ['05','최서윤','유전체 보존','2244.09.02','샘플 목록 원본은 내 사물함'],
 ['06','김태오','조리','2251.12.24','첫 끼는 내가 한다. 약속'],
 ['08','윤하람','기상 관측','2259.03.14','하늘 색 기록해 둘 것. 매일'],
 ['09','문지수','곤충학','2266.07.30','벌이 없으면 해바라기는 씨를 못 맺어요'],
 ['10','강보리','학생, 17세','2273.10.08','유나야 내 만화책 너 가져'],
 ['11','서은호','건축','2281.01.16','온실 유리 규격표 2부 복사함'],
 ['12','배선영','식물 병리','2296.04.17','07 옆으로 옮겨 줘. 혼자 두지 말고'],
]
const CAP=Object.fromEntries(CAPSULES.map(c=>[c[0],c]))
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
// 손글씨: 글자마다 조금씩 기울이고 띄운다(같은 글은 늘 같은 모양)
function hand(text,seed=7){
 let s=seed
 const rnd=()=>{s=(s*9301+49297)%233280;return s/233280}
 let k=0
 const ch=c=>`<em class="hc" style="--d:${k++};--r:${((rnd()-.5)*9).toFixed(1)}deg;--y:${((rnd()-.5)*3).toFixed(1)}px;--s:${(.92+rnd()*.16).toFixed(2)}">${esc(c)}</em>`
 // 낱말 단위로 묶어 줄바꿈이 낱말 가운데서 일어나지 않게
 return text.split(' ').map(w=>`<em class="hw">${[...w].map(ch).join('')}</em>`).join('<em class="hs"> </em>')
}

// 방호복 걸이 그림(빈 걸이는 점선 윤곽)
const SUIT=(empty)=>`<svg viewBox="0 0 58 92" aria-hidden="true"><path d="M22 4h14M29 4v6"/><path d="M18 10h22"/><g class="${empty?'ghost':''}"><circle cx="29" cy="22" r="9"/><path d="M24 22h10"/><path d="M17 34c4-3 20-3 24 0l5 26-5 1-3-18v44H33l-4-26-4 26H20V43l-3 18-5-1z"/></g></svg>`

export function createTerminal3(){
 const el=document.createElement('div');el.className='t3';el.hidden=true
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true')
 document.body.append(el)
 let open_=false,done=true,cb=null,raf=0,queue=[],qi=0,acc=0,last=0,speed=90,afterType=null

 function show(kind,html,{label='',type=true,cps=90}={}){
  cancelAnimationFrame(raf)
  el.className='t3 v-'+kind;el.setAttribute('aria-label',label)
  el.innerHTML=html+`<div class="t3-bar"><em class="t3-hint">클릭 · 아무 키 건너뛰기</em><button type="button" class="t3-x">닫기 <kbd>Enter</kbd></button></div>`
  el.hidden=false;open_=true;speed=cps
  document.body.classList.add('t3-on')
  // 한 글자씩 찍을 요소들(.ty)의 글을 비워 두고 차례로 채운다
  // 글자 자리는 미리 잡아 두고(보이지 않게) 앞에서부터 드러낸다. 그래야 화면 크기가 흔들리지 않는다
  queue=type?[...el.querySelectorAll('.ty')].map(n=>{const t=n.textContent;n.textContent='';const a=document.createElement('em'),b=document.createElement('em');a.className='tv';b.className='th';b.textContent=t;n.append(a,b);n.classList.add('wait');return{n,t,a,b,k:0}}):[]
  qi=0;acc=0;last=0;done=!queue.length
  el.classList.toggle('typing',!done)
  if(!done)raf=requestAnimationFrame(step);else finishType()
  requestAnimationFrame(()=>el.querySelector('.t3-x')?.focus({preventScroll:true}))
 }
 function step(t){
  if(!open_||done)return
  const dt=last?Math.min(.1,(t-last)/1000):0;last=t
  acc+=dt*speed
  let ticked=false
  while(acc>=1&&qi<queue.length){
   const q=queue[qi]
   if(q.k===0){q.n.classList.remove('wait');q.n.classList.add('now')}
   if(q.k<q.t.length){
    if(q.t[q.k]!==' ')ticked=true
    q.k++;q.a.textContent=q.t.slice(0,q.k);q.b.textContent=q.t.slice(q.k);acc-=1
   }
   if(q.k>=q.t.length){
    q.n.classList.remove('now');qi++
    // 다음 줄 앞에서 잠깐 쉰다(data-pause 초)
    const nx=queue[qi];if(nx?.n.dataset.pause)acc-=+nx.n.dataset.pause*speed
   }
  }
  if(ticked)A.terminalType()
  if(qi>=queue.length){finishType();return}
  raf=requestAnimationFrame(step)
 }
 function finishType(){
  for(const q of queue){q.n.textContent=q.t;q.n.classList.remove('wait','now')}  // 다 찍히면 원래 글로 되돌린다
  qi=queue.length;done=true;el.classList.remove('typing');el.classList.add('typed')
  afterType?.()
 }
 function skip(){if(!done){cancelAnimationFrame(raf);finishType()}}
 function close(){
  if(!open_)return
  open_=false;cancelAnimationFrame(raf)
  el.classList.add('out');document.body.classList.remove('t3-on')
  setTimeout(()=>{if(!open_){el.hidden=true;el.innerHTML='';el.className='t3'}},240)
  const f=cb;cb=null;f?.()
 }

 el.addEventListener('click',e=>{
  if(!open_)return
  if(e.target.closest('.t3-x')){close();return}
  skip()
 })
 // 캡처 단계에서 받아 main의 이동·메뉴 키가 먹지 않게 한다
 addEventListener('keydown',e=>{
  if(!open_)return
  e.stopImmediatePropagation()
  if(e.code==='Tab')return
  e.preventDefault()
  if(e.repeat)return
  if(e.code==='Escape'){close();return}
  if(!done){skip();return}
  if(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space'||e.code==='KeyE')close()
 },true)
 addEventListener('keyup',e=>{if(open_)e.stopImmediatePropagation()},true)

 // ── 캡슐 기록 단말기: 12줄, 07이 맨 끝에 호박색 ──
 // name07: 07의 이름 칸(기본은 손상 표시)
 function capLog(onClose,{name07='▒▒▒ · 손상'}={}){
  cb=onClose;afterType=null
  const row=([n,name,,date])=>`<div class="t3-r cut"><em class="ty c-n">${n}</em><em class="ty c-name">${esc(name)}</em><em class="ty c-st">전원 차단 · 실행 EVO · ${date}</em></div>`
  show('log',`
  <div class="t3-crt"><div class="t3-scr">
   <div class="t3-h"><em class="ty">ARCHIVE　/　07</em><em class="ty t3-r2">CRYO LOG · 동면실 B-1 단말기 C-07</em></div>
   <div class="t3-title ty">동면 캡슐 전원 기록</div>
   <div class="t3-rule"></div>
   <div class="t3-r th"><em>번호</em><em>이름</em><em>상태</em></div>
   ${CAPSULES.map(row).join('')}
   <div class="t3-r keep"><em class="ty c-n" data-pause=".5">07</em><em class="ty c-name">${esc(name07)}</em><em class="ty c-st">유지 → 2296.04.18 재배 작업실로 이송 → 2314.04.17 동면 해제</em></div>
   <div class="t3-rule"></div>
   <div class="t3-sum ty">기록 12건 · 차단 11 · 유지 1</div>
   <div class="t3-prompt">&gt; <em class="t3-cur"></em></div>
  </div></div>`,{label:'캡슐 기록 단말기',cps:110})
 }

 // ── 캡슐 이름판: 찍힌 철판 + 테이프로 붙인 쪽지 ──
 function plate(num,onClose){
  cb=onClose;afterType=null
  const id=String(num).padStart(2,'0'),c=CAP[id]
  const row=+id<=6?'A':'B'
  if(!c){
   // 07: 빈 받침, 이송 꼬리표
   show('plate',`
   <div class="t3-cap"><div class="t3-frost"></div>
    <div class="t3-plate empty"><em class="sc tl"></em><em class="sc tr"></em><em class="sc bl"></em><em class="sc br"></em>
     <div class="pl-top">BIOSPHERE 07 · CRYO ${row}-${id}</div>
     <div class="pl-num">${id}</div>
     <div class="pl-name">빈 받침</div>
     <div class="pl-role">배관 절단 · 캡슐 없음</div>
    </div>
    <div class="t3-tagcard"><em class="tg-hole"></em>이송　재배 작업실<br>2296.04.18</div>
   </div>`,{label:'캡슐 '+id+' 자리',type:false})
   return
  }
  const [,name,role,date,note]=c
  show('plate',`
  <div class="t3-cap"><div class="t3-frost"></div>
   <div class="t3-plate"><em class="sc tl"></em><em class="sc tr"></em><em class="sc bl"></em><em class="sc br"></em>
    <div class="pl-top">BIOSPHERE 07 · CRYO ${row}-${id}</div>
    <div class="pl-num">${id}</div>
    <div class="pl-name">${esc(name)}</div>
    <div class="pl-role">${esc(role)}</div>
    <div class="pl-cut"><em>전원 차단</em><em>${date}</em></div>
   </div>
   <div class="t3-note"><em class="tape t1"></em><em class="tape t2"></em><div class="nt-text">${hand(note,+id*31)}</div></div>
  </div>`,{label:'캡슐 '+id+' 이름판',type:false})
 }

 // ── 책상 위 순서표: 클립보드 종이 ──
 // memBOff: 거주자 기록을 지웠으면 도강현 이름이 깨져 보인다
 function order(memBOff,onClose){
  cb=onClose;afterType=null
  const li=([n,name,role])=>`<li><em class="o-n">${n}</em><em class="o-name">${esc(name)}</em><em class="o-role">${esc(role)}</em></li>`
  const who=memBOff?'<em class="o-red" aria-label="판독 불가">██████</em><em class="o-glitch">기록 없음</em>':'<em class="o-typed">도강현</em>'
  show('order',`
  <div class="t3-board"><div class="t3-clip"><em class="cl-ring"></em></div>
   <div class="t3-paper">
    <div class="o-head"><em>BIOSPHERE 07 · 운영 지침 C-3</em><em>2196.11.28</em></div>
    <div class="o-title">전력 감소 시 동면 캡슐 유지 순서</div>
    <div class="o-body">01부터 차례로 끈다. 07은 마지막까지 유지한다.<br>기준 · 씨앗을 맡은 캡슐은 끝까지. 나머지는 깨어났을 때 혼자 버티기 어려운 순으로.</div>
    <ol class="o-list">
     ${CAPSULES.map(li).join('')}
     <li class="last"><em class="o-n">07</em><em class="o-name smudge" aria-label="번져 읽을 수 없음">■■■</em><em class="o-role">종자 보존</em><em class="o-keep">마지막까지 유지</em></li>
    </ol>
    <div class="o-sign">
     <div><em class="o-k">작성</em><em class="o-typed">EVO</em></div>
     <div class="${memBOff?'gone':''}"><em class="o-k">확인 서명</em>${who}${memBOff?'':'<svg class="o-scrawl" viewBox="0 0 120 40" aria-hidden="true"><path d="M4 28c8-14 14-20 17-17s-6 18-2 16 9-17 14-15-3 14 1 13 7-9 11-9 2 7 6 7 8-6 13-6c4 0 3 5 7 5 6 0 14-8 22-9 6-1 10 1 14 0"/></svg>'}</div>
    </div>
    <div class="o-hand">${hand('순서를 정한 건 EVO, 받아들인 건 나. 이솔이었으면 다르게 정했을까.',41)}</div>
    <em class="o-stain"></em>
   </div>
  </div>`,{label:'순서표',type:false})
 }

 // ── 기밀문 단말기 + 방호복 걸이 ──
 function airlock(onClose){
  cb=onClose;afterType=null
  show('air',`
  <div class="t3-crt"><div class="t3-scr">
   <div class="t3-h"><em class="ty">AIRLOCK　/　07</em><em class="ty t3-r2">기밀문 A-1 · 중앙 통로 끝</em></div>
   <div class="t3-big ty">외기 47°C · 분진 농도 높음 · 개방 잠금</div>
   <div class="t3-kv"><em class="ty">내부 압력</em><em class="ty">정상</em><em class="ty">외부 문</em><em class="ty warn">잠김 · 수동 해제 불가</em><em class="ty">마지막 개방</em><em class="ty">2199.06.02</em></div>
   <div class="t3-rule"></div>
   <div class="t3-h"><em class="ty">SUIT RACK　/　07</em><em class="ty t3-r2">방호복 걸이</em></div>
   <div class="t3-suits">
    <div class="t3-suit"><em class="ty">걸이 1</em><em class="ty">방호복 보관 · 이상 없음</em>${SUIT(false)}</div>
    <div class="t3-suit empty"><em class="ty">걸이 2</em><em class="ty">비어 있음</em>${SUIT(true)}</div>
   </div>
   <div class="t3-big amber ty" data-pause=".6">방호복 2벌 중 1벌 반출 · 2199.06.02 · 한유나</div>
   <div class="t3-prompt">&gt; <em class="t3-cur"></em></div>
  </div></div>`,{label:'기밀문 단말기',cps:70})
 }

 return{capLog,plate,order,airlock,close,isOpen:()=>open_,el}
}
