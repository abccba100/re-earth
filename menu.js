// 타이틀 메뉴 확장: 장 선택·설정·업적 화면, 업적 알림, 장 제목 카드, 저장 표시.
// 규칙(해금·집계·설정 검증)은 meta.js에 두고 여기서는 화면만 만든다.
import {CHAPTERS,ACHIEVEMENTS,SETTING_RANGE,SUBTITLE_SIZES,defaultSettings,setSetting,chapterStats,isUnlocked,achievementById,STRANDS} from './meta.js'
import './menu.css'

const h=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const ROMAN=['','I','II','III']

// 장 카드 그림(선화). 초록은 생명에만 쓰는 테마 규칙을 따른다
const ART={
 1:'<svg viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M38 84h44l-6 26H44z"/><path d="M34 84h52"/><path d="M60 84V62"/><path d="M60 70q-18 0-20-16q18 0 20 16z"/><path d="M60 64q14-2 16-16q-14 2-16 16z"/></g><g fill="currentColor"><circle cx="24" cy="30" r="1.6"/><circle cx="96" cy="22" r="1.2"/><circle cx="88" cy="44" r="1"/></g></svg>',
 2:'<svg viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 104V62q46-44 92 0v42"/><path d="M14 104h92"/><path d="M37 104V45M60 104V36M83 104V45"/><path d="M14 74h92"/><path d="M28 104v-12q4-8 8 0M48 104v-16q5-10 10 0M72 104v-12q4-8 8 0"/></g><g stroke="currentColor" stroke-width="1" opacity=".6"><path d="M2 30h24M8 40h30M90 22h26"/></g></svg>',
 3:'<svg viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M60 110V58"/><path d="M60 80l-16-14M60 72l15-13M60 92l-12-8"/><path d="M60 60q-34-2-34-26q0-22 34-24q34 2 34 24q0 24-34 26z"/><path d="M40 110h40"/></g><g stroke="currentColor" stroke-width="1" opacity=".55" fill="none"><path d="M42 30q8-6 16 0M62 22q8-6 16 0M50 44q8-6 16 0"/></g></svg>'
}
// 업적 아이콘(24 격자 선화)
const ICON={
 first_sprout:'<path d="M12 21v-9"/><path d="M12 14q-7 0-8-7q7 0 8 7zM12 12q6-1 7-7q-6 1-7 7z"/>',
 fuse:'<rect x="8" y="5" width="8" height="14" rx="1"/><path d="M12 2v3M12 19v3M10 9l4 3-4 3"/>',
 first_harvest:'<circle cx="12" cy="14" r="6.5"/><path d="M12 7.5V4M9 6l3 1.5L15 6"/>',
 ch1:'<path d="M12 4q6 5 6 10a6 6 0 0 1-12 0q0-5 6-10z"/><path d="M12 11v7"/>',
 valve_clean:'<circle cx="12" cy="12" r="7"/><path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="2"/>',
 storm_clear:'<path d="M3 8h12a3 3 0 1 0-3-3M3 13h16a3 3 0 1 1-3 3M3 18h8"/>',
 ch2:'<path d="M3 20v-8q9-9 18 0v8zM12 20V7M3 20h18"/>',
 all_plates:'<rect x="3" y="7" width="18" height="10" rx="1"/><path d="M6 11h7M6 14h4"/><circle cx="17.5" cy="12" r="1"/>',
 forgot:'<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M8 6v-2M12 6v-2M16 6v-2M8 20v-2M12 20v-2M16 20v-2M9 10l6 4M15 10l-6 4"/>',
 keep_memory:'<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M8 6v-2M12 6v-2M16 6v-2M8 20v-2M12 20v-2M16 20v-2"/><rect x="8" y="10" width="8" height="4"/>',
 ch3:'<path d="M12 21v-8"/><path d="M12 13q-8 0-8-5q0-5 8-5q8 0 8 5q0 5-8 5z"/><path d="M8 21h8"/>',
 patient:'<path d="M7 3h10M7 21h10M8 3q0 6 4 9q-4 3-4 9M16 3q0 6-4 9q4 3 4 9"/>'
}
const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+(ICON[id]||'<circle cx="12" cy="12" r="7"/>')+'</g></svg>'
const LOCK='<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g></svg>'

// 자막 크기는 CSS 변수 하나로 바로 반영한다(main.js가 따로 할 일 없음)
export function applySubtitle(v){document.body.style.setProperty('--sub',String(v))}

export function createMenu({getMeta,setMeta,onContinue,onChapter,onNew,onSettings,canContinue=()=>false,continueLabel=()=>'',onClose}={}){
 const meta=()=>getMeta()
 let layer=null,opener=null
 applySubtitle(meta().settings.subtitle)

 // ── 겹쳐 뜨는 화면 틀: 머리 꼬리표 + 제목 + 닫기 ──
 function open(kind,tag,title,body,foot){
  close(true)
  opener=document.activeElement
  layer=h('section','mm-layer mm-'+kind)
  layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label',title)
  const panel=h('div','mm-panel')
  const head=h('header','mm-head','<small class="mm-tag">'+esc(tag)+'</small><h2>'+esc(title)+'</h2>')
  const x=h('button','mm-x','닫기');x.type='button';x.onclick=()=>close();x.setAttribute('aria-label','닫기')
  head.append(x)
  panel.append(head,body)
  if(foot)panel.append(foot)
  layer.append(panel)
  layer.addEventListener('pointerdown',e=>{if(e.target===layer)close()})
  document.body.append(layer)
  requestAnimationFrame(()=>layer?.classList.add('on'))
  // 첫 초점: 지정한 칸 → 첫 버튼·입력 → 없으면 틀 자체(닫기 버튼이 눌린 것처럼 보이지 않게)
  panel.tabIndex=-1
  const first=layer.querySelector('[data-first]')||layer.querySelector('.mm-panel button:not(.mm-x):not(:disabled),.mm-panel input')||panel
  first.focus({preventScroll:true})
  return layer
 }
 function close(silent){
  if(!layer)return
  const l=layer;layer=null
  l.classList.remove('on');l.classList.add('off')
  setTimeout(()=>l.remove(),silent?0:180)
  if(!silent){
   if(opener&&document.contains(opener))opener.focus({preventScroll:true})
   onClose?.()
  }
 }
 // Esc는 하위 화면만 닫고 게임 쪽 키 처리로 넘기지 않는다. 좌우 화살표로 카드·칸 이동
 addEventListener('keydown',e=>{
  if(!layer)return
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   const group=e.target.closest?.('[data-nav]');if(!group)return
   const items=[...group.querySelectorAll('[data-item]')];const i=items.indexOf(e.target.closest('[data-item]'))
   if(i<0)return
   e.preventDefault();items[(i+(e.key==='ArrowRight'?1:items.length-1))%items.length].focus()
  }
 },true)

 // ── 타이틀: #help 옆에 [장 선택][설정][업적] ──
 function showTitleMenu(){
  close(true)
  const title=document.getElementById('title');if(!title)return
  title.hidden=false
  let row=title.querySelector('.mm-row')
  if(!row){
   row=h('div','mm-row')
   const help=document.getElementById('help')
   const play=document.getElementById('play')
   const mk=(id,text,fn)=>{const b=h('button','ghost mm-tb',text);b.id=id;b.type='button';b.onclick=fn;return b}
   // S 데모: 장 선택 대신 「새로 시작」(이어할 저장이 있으면 확인을 받는다). 이어하기는 #play가 맡는다
   const btns=[...(onNew?[mk('mmNew','새로 시작',newGame)]:[mk('mmChapters','장 선택',chapterSelect)]),mk('mmSettings','설정',settings),mk('mmAch','업적',achievements)]
   if(help){help.classList.add('mm-tb');help.after(row);row.append(help)}
   else play?.after(row)
   row.append(...btns)
   row.setAttribute('data-nav','');[...row.children].forEach(b=>b.setAttribute('data-item',''))
  }
  const nb=row.querySelector('#mmNew');if(nb)nb.hidden=!canContinue()
  const m=meta(),got=Object.keys(m.achievements).length
  row.querySelector('#mmAch').innerHTML='업적 <em>'+got+'/'+ACHIEVEMENTS.length+'</em>'
 }

 // ── 새로 시작: 저장을 지우기 전에 한 번 묻는다 ──
 function newGame(){
  const body=h('div','mm-confirm','<p>이 브라우저에 저장된 진행 상황이 사라집니다. 업적·설정은 남습니다.</p>')
  const foot=h('div','mm-foot')
  const yes=h('button','mm-cont','<span>처음부터 시작</span>');yes.type='button';yes.setAttribute('data-first','')
  yes.onclick=()=>{close(true);onNew?.()}
  const no=h('button','ghost mm-tb','취소');no.type='button';no.onclick=()=>close()
  foot.append(yes,no)
  open('confirm','NEW GAME　/　07','새로 시작할까요?',body,foot)
 }
 // ── 장 선택 ──
 function chapterSelect(){
  const m=meta()
  const body=h('div','mm-cards');body.setAttribute('data-nav','')
  for(const c of CHAPTERS){
   const open_=isUnlocked(m,c.n),st=chapterStats(m,c.n),done=!!m.achievements['ch'+c.n]
   const card=h('article','mm-card'+(open_?'':' locked')+(done?' done':''))
   card.style.setProperty('--i',c.n)
   card.innerHTML=
    '<div class="mm-art">'+ART[c.n]+'</div>'+
    '<div class="mm-num"><b>'+c.tag+'</b><small>CHAPTER '+ROMAN[c.n]+'</small></div>'+
    '<h3>'+esc(c.title)+'</h3>'+
    '<p class="mm-sub">'+esc(c.sub)+'</p>'+
    (open_?'<p class="mm-syn">'+esc(c.synopsis)+'</p>':'<p class="mm-syn mm-lockline">'+LOCK+'이전 장을 마치면 열립니다</p>')+
    '<dl class="mm-stat"><div><dt>기록</dt><dd>'+st.records[0]+' / '+st.records[1]+'</dd></div><div><dt>업적</dt><dd>'+st.achievements[0]+' / '+st.achievements[1]+'</dd></div>'+
    '</dl>'
   const b=h('button','mm-go',open_?'이 장 플레이':'잠김');b.type='button';b.disabled=!open_
   b.setAttribute('data-item','')
   if(open_)b.onclick=()=>{close(true);onChapter?.(c.n)}
   card.append(b)
   body.append(card)
  }
  let foot=null
  if(canContinue()){
   foot=h('div','mm-foot')
   const c=h('button','mm-cont','<span>이어하기</span><em>'+esc(continueLabel())+'</em>');c.type='button';c.setAttribute('data-first','')
   c.onclick=()=>{close(true);onContinue?.()}
   foot.append(c,h('small','mm-hint','← → 이동　 Enter 선택　 Esc 돌아가기'))
  }else{
   foot=h('div','mm-foot',"<small class='mm-hint'>← → 이동　 Enter 선택　 Esc 돌아가기</small>")
  }
  open('chapters','CHAPTER SELECT　/　07','장 선택',body,foot)
  if(!canContinue())body.querySelector('.mm-go:not(:disabled)')?.focus()
 }

 // ── 설정 ──
 function settings(){
  let cur={...meta().settings}
  const body=h('div','mm-set')
  const commit=(k,v)=>{
   const m=setSetting(meta(),k,v)
   if(m!==meta())setMeta(m)
   cur={...m.settings}
   if(k==='subtitle')applySubtitle(cur.subtitle)
   onSettings?.({...cur})
   render()
  }
  const pct=v=>Math.round(v*100)+'%'
  const fmt={sens:v=>v.toFixed(2)+'×',fov:v=>v+'°',volume:pct,volSfx:pct,volAmb:pct,volMusic:pct}
  const rows={}
  const slider=(k,label,note)=>{
   const [lo,hi,step]=SETTING_RANGE[k]
   const r=h('div','mm-row-set')
   r.innerHTML='<label for="mm-'+k+'">'+label+(note?'<small>'+note+'</small>':'')+'</label>'
   const wrap=h('div','mm-range')
   const inp=h('input');Object.assign(inp,{type:'range',id:'mm-'+k,min:lo,max:hi,step});inp.setAttribute('data-item','')
   const out=h('output','mm-val')
   inp.oninput=()=>commit(k,+inp.value)
   wrap.append(inp,out);r.append(wrap);body.append(r)
   rows[k]=()=>{inp.value=cur[k];out.textContent=fmt[k](cur[k]);inp.style.setProperty('--p',((cur[k]-lo)/(hi-lo)*100)+'%')}
  }
  const toggle=(k,label,note)=>{
   const r=h('div','mm-row-set')
   r.innerHTML='<span class="mm-lab">'+label+(note?'<small>'+note+'</small>':'')+'</span>'
   const b=h('button','mm-switch');b.type='button';b.setAttribute('role','switch');b.setAttribute('aria-label',label)
   b.onclick=()=>commit(k,!cur[k])
   r.append(b);body.append(r)
   rows[k]=()=>{b.setAttribute('aria-checked',String(cur[k]));b.innerHTML='<i></i><span>'+(cur[k]?'켜짐':'꺼짐')+'</span>'}
  }
  const seg=()=>{
   const r=h('div','mm-row-set')
   r.innerHTML='<span class="mm-lab" id="mm-sublab">자막 크기<small>EVO 대사 글자</small></span>'
   const g=h('div','mm-seg');g.setAttribute('role','radiogroup');g.setAttribute('aria-labelledby','mm-sublab');g.setAttribute('data-nav','')
   const names=['작게','보통','크게']
   const bs=SUBTITLE_SIZES.map((v,i)=>{const b=h('button',null,names[i]);b.type='button';b.setAttribute('role','radio');b.setAttribute('data-item','');b.onclick=()=>commit('subtitle',v);return b})
   g.append(...bs);r.append(g);body.append(r)
   rows.subtitle=()=>bs.forEach((b,i)=>b.setAttribute('aria-checked',String(SUBTITLE_SIZES[i]===cur.subtitle)))
  }
  body.append(h('div','mm-grp','<small>CONTROL</small>조작'))
  slider('sens','마우스 감도')
  toggle('invertY','상하 반전','마우스를 올리면 아래를 봄')
  body.append(h('div','mm-grp','<small>VIEW</small>화면'))
  slider('fov','시야각','FOV')
  toggle('bob','화면 흔들림','걸음·충격 흔들림. 멀미가 나면 꺼 주세요')
  body.append(h('div','mm-grp','<small>AUDIO · TEXT</small>소리와 글자'))
  slider('volume','전체 음량')
  slider('volSfx','효과음','손·문·장비 소리')
  slider('volAmb','환경음','벙커 공기·바람·기계 웅웅거림')
  slider('volMusic','음악')
  seg()
  // 위치 표시: 항상 / 고른 것만 / 끄기 (1일차 안내 중엔 늘 보임)
  {
   const r=h('div','mm-row-set')
   r.innerHTML='<span class="mm-lab" id="mm-mklab">위치 표시<small>「할 수 있는 일」 목표 위치</small></span>'
   const g=h('div','mm-seg');g.setAttribute('role','radiogroup');g.setAttribute('aria-labelledby','mm-mklab');g.setAttribute('data-nav','')
   const opts=[['always','항상'],['picked','고른 것만'],['off','끄기']]
   const bs=opts.map(([v,n])=>{const b=h('button',null,n);b.type='button';b.setAttribute('role','radio');b.setAttribute('data-item','');b.onclick=()=>commit('marker',v);return b})
   g.append(...bs);r.append(g);body.append(r)
   rows.marker=()=>bs.forEach((b,i)=>b.setAttribute('aria-checked',String(opts[i][0]===(cur.marker||'picked'))))
  }
  const preview=h('div','mm-preview','<small>▥　EVO　/　07</small><div>광합성 반응 확인. 이 신호를 마지막으로 기록한 건… 127년 전입니다.</div>')
  body.append(preview)
  function render(){for(const f of Object.values(rows))f();preview.style.setProperty('--sub',cur.subtitle)}
  render()
  const foot=h('div','mm-foot')
  const reset=h('button','mm-reset','기본값으로');reset.type='button'
  reset.onclick=()=>{
   let m=meta();for(const [k,v] of Object.entries(defaultSettings()))m=setSetting(m,k,v)
   if(m!==meta())setMeta(m)
   cur={...m.settings};applySubtitle(cur.subtitle);onSettings?.({...cur});render()
  }
  foot.append(reset,h('small','mm-hint','변경 사항은 바로 저장됩니다　 Esc 돌아가기'))
  open('settings','SETTINGS　/　07','설정',body,foot)
 }

 // ── 업적 ──
 function achievements(){
  const m=meta(),got=ACHIEVEMENTS.filter(a=>m.achievements[a.id]).length
  const body=h('div','mm-achwrap')
  body.append(h('div','mm-achsum','<b>'+got+'<span> / '+ACHIEVEMENTS.length+'</span></b><div class="mm-bar"><i style="width:'+(got/ACHIEVEMENTS.length*100)+'%"></i></div><small>달성한 업적</small>'))
  const grid=h('div','mm-ach')
  const date=t=>{const d=new Date(t);return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')}
  for(const a of ACHIEVEMENTS){
   const have=!!m.achievements[a.id],secret=a.hidden&&!have
   const tile=h('div','mm-a'+(have?' got':'')+(secret?' secret':''))
   tile.tabIndex=0
   tile.innerHTML='<div class="mm-ai">'+(secret?'<span>?</span>':icon(a.id))+'</div>'+
    '<div class="mm-at"><b>'+(secret?'???':esc(a.title))+'</b><span>'+(secret?'숨겨진 업적':esc(a.desc))+'</span></div>'+
    '<div class="mm-ad">'+(have?date(m.achievements[a.id]):a.strand?STRANDS[a.strand]||'—':'—')+'</div>'
   grid.append(tile)
  }
  body.append(grid)
  open('achievements','ACHIEVEMENTS　/　07','업적',body,h('div','mm-foot',"<small class='mm-hint'>Esc 돌아가기</small>"))
 }

 // ── 업적 알림: 오른쪽 아래에서 밀려 들어옴. 여러 개면 차례로 ──
 const queue=[];let toasting=false
 let tray=null
 function toast(id){
  const a=achievementById(id);if(!a)return
  queue.push(a);if(!toasting)next()
 }
 function next(){
  const a=queue.shift();if(!a){toasting=false;return}
  toasting=true
  if(!tray||!document.contains(tray)){tray=h('div','mm-tray');tray.setAttribute('aria-live','polite');document.body.append(tray)}
  const t=h('div','mm-toast','<div class="mm-ti">'+icon(a.id)+'</div><div class="mm-tt"><small>ACHIEVEMENT　/　07</small><b>업적 달성 · '+esc(a.title)+'</b><span>'+esc(a.desc)+'</span></div><i class="mm-tbar"></i>')
  tray.append(t)
  requestAnimationFrame(()=>requestAnimationFrame(()=>t.classList.add('on')))
  setTimeout(()=>{t.classList.remove('on');t.classList.add('out');setTimeout(()=>{t.remove();next()},420)},4000)
 }

 // ── 장 제목 카드: 약 4.5초, 클릭·키로 건너뛰기 ──
 function titleCard(n,onDone){
  const c=CHAPTERS.find(x=>x.n===n);if(!c){onDone?.();return}
  const el=h('div','mm-card-title',
   '<div class="mm-ct-in"><small class="mm-ct-ch">CHAPTER '+c.tag+'</small><i class="mm-ct-rule"></i><h2>'+esc(c.title)+'</h2><p>'+esc(c.sub)+'</p></div><small class="mm-ct-skip">클릭하여 건너뛰기</small>')
  el.setAttribute('role','status')
  document.body.append(el)
  let ended=false
  const end=()=>{
   if(ended)return;ended=true
   el.classList.add('out');removeEventListener('keydown',key,true)
   setTimeout(()=>{el.remove();onDone?.()},450)
  }
  const key=e=>{e.preventDefault();e.stopImmediatePropagation();end()}
  el.addEventListener('pointerdown',end)
  addEventListener('keydown',key,true)
  setTimeout(end,4500)
  return end
 }

 // ── 저장 표시: 왼쪽 아래 1.2초 ──
 let saveEl=null,saveTimer=0
 function saving(){
  if(!saveEl||!document.contains(saveEl)){saveEl=h('div','mm-saving','<i></i><span>SAVE</span>저장 중');document.body.append(saveEl)}
  saveEl.classList.add('on')
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveEl.classList.remove('on'),1200)
 }

 return {showTitleMenu,chapterSelect,settings,achievements,toast,titleCard,saving,close:()=>close(),get open(){return !!layer}}
}
