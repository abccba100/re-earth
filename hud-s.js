// S 데모 화면: 하루 HUD(날짜·시각·자원 다섯 칸) · 「할 수 있는 일」 · 날짜 카드 · 하루 정산 · 산소 비네트.
// 규칙은 sim/이 정하고 여기서는 받은 상태를 그리기만 한다. index.html은 건드리지 않고 DOM을 JS로 붙인다.
// 켜져 있는 동안 body에 hs-on 클래스를 달아 옛 #stats·#mission을 감춘다(옛 요소는 지우지 않는다).
import './hud-s.css'

const pad=n=>String(n).padStart(2,'0')
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const h=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
const setText=(el,t)=>{t=String(t);if(el.textContent!==t)el.textContent=t}
const setHTML=(el,t)=>{if(el.__h!==t){el.__h=t;el.innerHTML=t}}
// 소수는 한 자리까지(느티나무 물 0.5 L 같은 값)
const num=v=>{const r=Math.round((+v||0)*10)/10;return Number.isInteger(r)?String(r):r.toFixed(1)}

export const CROP_NAME={tomato:'토마토',bean:'콩',sunflower:'해바라기',zelkova:'느티나무'}
export const MARKER_MODES=['always','picked','off']
export const MARKER_LABEL={always:'항상',picked:'고른 것만',off:'끄기'}

// 날짜: 1일차 = 2314.04.17
export function dateFor(day){
 const d=new Date(Date.UTC(2314,3,16+Math.max(1,day|0)))
 return d.getUTCFullYear()+'.'+pad(d.getUTCMonth()+1)+'.'+pad(d.getUTCDate())
}
// 게임 분(0..1440) → "14:32"
export function clockText(minute){
 const m=Math.max(0,Math.min(1440,Math.floor(+minute||0)))
 return pad(Math.floor(m/60))+':'+pad(m%60)
}
export const dayTag=day=>'DAY '+pad(Math.max(0,day|0))

// 자원 부족 판단. 'low' = 호박색 깜빡임, 'crit' = 붉은 깜빡임
export function resourceLevels(s,power){
 const lv={water:'',power:'',o2:'',food:'',parts:''}
 if(!s)return lv
 const w=s.res?.water??0,f=s.res?.food??0,o=s.o2??100
 if(w<=0)lv.water='crit';else if(w<2)lv.water='low'
 if(f<=0)lv.food='low'
 if(o<60)lv.o2='crit';else if(o<70)lv.o2='low'
 if(power&&power.budget>0){
  if(power.load>power.budget)lv.power='crit'
  else if(power.budget-power.load<10)lv.power='low'
 }
 return lv
}

// 작물 자람 단계 이름(docs/story/s-demo-text.md 7절 문턱값). 첫 문턱 전은 '흙 속'
const STAGES={
 tomato:[[.12,'싹'],[.35,'본잎'],[.6,'꽃'],[.8,'열매'],[1,'익음']],
 bean:[[.06,'발아'],[.16,'떡잎'],[.3,'본잎'],[.6,'꽃'],[.78,'꼬투리'],[1,'풋콩']],
 sunflower:[[.1,'싹'],[.3,'본잎'],[.55,'줄기'],[.8,'봉오리']],
 zelkova:[[.08,'불림'],[.22,'발아'],[.4,'떡잎'],[.82,'줄기'],[1,'본잎']],
}
export function stageOf(kind,growth){
 let name='흙 속'
 for(const [at,n] of STAGES[kind]||[])if(growth>=at)name=n
 return name
}
const signed=v=>(v<0?'−':'+')+Math.abs(v).toFixed(1)
const cropName=c=>CROP_NAME[typeof c==='string'?c:c?.kind]||(typeof c==='string'?c:'작물')

// 하루 정산 자료: 머리 + 자원 세 줄(물·식량·산소) + 식물 한 줄(hero). 글은 docs/story/s-demo-text.md 2.4절 그대로.
// report는 sim/clock.js sleep()의 결과 {day(깨어난 날), water, food, o2, hunger, grown:[{kind,growth}]}.
// report.day−1이 방금 끝난 날이다. 있으면 쓰는 것: tank, cond(밤새 모인 물), o2delta, overflow(넘친 L),
// wilted(시든 작물: 종류 배열·{kind} 배열·개수), dry(물 못 받은 포기 수), recordsRead({n,total} 또는 수, recordsTotal)
export function settlementData(r={}){
 const ended=Math.max(1,(r.day|0)-1)
 // 물
 const water={d:r.cond!=null?'+'+num(r.cond)+' L':'',v:r.tank!=null?num(r.water)+' / '+num(r.tank)+' L':num(r.water)+' L',note:r.overflow>0?'넘침 '+num(r.overflow)+' L':'',tone:''}
 // 식량: 먹을 게 없었으면 −1 대신 0끼 그대로 + 허기
 const food={d:r.hunger?'−0끼':'−1끼',v:num(r.food??0)+'끼',note:r.hunger?'허기':'',tone:r.hunger?'warn':''}
 // 산소
 const o=Math.round(r.o2??0)
 const o2={d:isFinite(r.o2delta)?signed(+r.o2delta):'',v:o+'%',note:'',tone:o<70?'warn':''}
 // 식물 한 줄: 하나만, 위가 먼저(시듦 → 물 못 받음 → 기록 → 성장 → 작물 없음)
 const wil=Array.isArray(r.wilted)?r.wilted:r.wilted>0?Array(r.wilted|0).fill('작물'):[]
 const recN=typeof r.recordsRead==='object'&&r.recordsRead?r.recordsRead.n:r.recordsRead
 const recT=typeof r.recordsRead==='object'&&r.recordsRead?r.recordsRead.total:r.recordsTotal
 const g=(r.grown||[]).filter(c=>c&&CROP_NAME[c.kind])
 let hero
 if(wil.length)hero={t:cropName(wil[0])+' 시듦 · 이틀째 물 없음',tone:'warn'}
 else if(r.dry>0)hero={t:'물 못 받은 작물 '+(r.dry|0)+'포기 · 내일 못 받으면 시듦',tone:'warn'}
 else if(recN>0)hero={t:'기록 '+(recN|0)+'건 추가'+(recT!=null?' · 보관함 '+(recT|0)+'건':''),tone:''}
 else if(g.length){
  const best=g.reduce((a,c)=>c.growth>a.growth?c:a)
  hero={t:'작물 '+g.length+'포기 성장 · '+CROP_NAME[best.kind]+' '+stageOf(best.kind,best.growth),tone:'life'}
 }
 else hero={t:'작물 없음',tone:'dim'}
 return {ended,head:'LOG　/　07　'+dayTag(ended)+' 마감 · '+dateFor(ended),water,food,o2,hero}
}

// 하루 정산 기록 5줄(머리 1 + 본문 4). settlementData를 한 줄 글로 편 것
export function settlementLines(r={}){
 const D=settlementData(r)
 const {water:w,food:f,o2:o}=D
 return [
  {t:D.head,tone:'head'},
  {t:'물　'+(w.d?w.d+'　→　':'→　')+'탱크 '+w.v+(w.note?'　· '+w.note:'')},
  {t:'식량　'+f.d+'　→　'+f.v+(f.note?'　· '+f.note:''),tone:f.tone},
  {t:'산소 여유량　'+o.v+(o.d?'　('+o.d+')':''),tone:o.tone},
  D.hero.tone?D.hero:{t:D.hero.t}
 ]
}

// 「할 수 있는 일」 글을 본문 · 덧말로 나눈다("온실 탱크가 비었다 — 급수 밸브")
const splitTask=t=>{const i=String(t).indexOf(' — ');return i<0?[String(t),'']:[t.slice(0,i),t.slice(i+3)]}

const CELLS=[
 ['water','H₂O','물'],
 ['power','PWR','전력'],
 ['o2','O₂','산소'],
 ['food','FOOD','식량'],
 ['parts','PARTS','부품'],
]

export function createHud({getTasks,onPick,canOpen,onToggle,sound}={}){
 const hud=document.getElementById('hud')||document.body
 const tick=name=>{try{sound?.(name)}catch{}}

 // ── 산소 비네트: HUD보다 아래, 3D 화면보다 위 ──
 const vig=h('div','hs-vig');vig.setAttribute('aria-hidden','true')
 hud.parentNode?hud.before(vig):document.body.append(vig)

 // ── 왼쪽 위: 날짜·시각 + 하루 막대 + 목표 한 줄 + 상태 표시 ──
 const clock=h('div','hs-clock',
  '<div class="hs-row1"><b class="hs-day"></b><strong class="hs-time"></strong><em class="hs-phase"></em></div>'+
  '<small class="hs-date"></small>'+
  '<div class="hs-bar" title="06:00 ─ 22:00"><i class="hs-fill"></i><i class="hs-sleep"></i></div>'+
  '<div class="hs-goal"></div>'+
  '<div class="hs-chips"></div>')
 const Q=s=>clock.querySelector(s)
 const el={day:Q('.hs-day'),time:Q('.hs-time'),phase:Q('.hs-phase'),date:Q('.hs-date'),fill:Q('.hs-fill'),goal:Q('.hs-goal'),chips:Q('.hs-chips')}

 // ── 오른쪽 위: 자원 다섯 칸 ──
 const res=h('div','hs-res');res.setAttribute('role','group');res.setAttribute('aria-label','자원')
 const cell={}
 for(const [k,tag,name] of CELLS){
  const c=h('div','hs-cell hs-'+k,'<small>'+tag+'</small><b><span class="hs-v"></span><u class="hs-u"></u></b><i class="hs-m"><i></i></i>')
  c.dataset.name=name
  res.append(c)
  cell[k]={el:c,v:c.querySelector('.hs-v'),u:c.querySelector('.hs-u'),m:c.querySelector('.hs-m>i'),prev:null}
 }
 hud.append(clock,res)

 // 조작 안내 줄에 Tab 안내를 붙인다
 const keys=document.getElementById('keys')
 let keysTab=null
 if(keys&&!keys.querySelector('.hs-key')){keysTab=h('span','hs-key','　Tab 할 수 있는 일');keys.append(keysTab)}

 let active=false,marker='picked',picked=null,lastDay=1,lastMin=360
 let overlay=null  // 지금 덮고 있는 날짜 카드·정산 화면

 // 조작 안내 줄: 처음 12초는 늘 보이고, 첫 입력 8초 뒤 숨는다. 한참(25초) 입력이 없으면 6초만 다시 보인다
 const KEYS={show:12000,learn:8000,idle:25000,again:6000}
 let kT0=0,kFirst=0,kLast=0,kHidden=false,kHiddenAt=0,kShownAt=0,kTimer=0
 const kWake=()=>{const n=performance.now();if(!kFirst)kFirst=n;kLast=n}
 function keysTick(){
  if(!keys)return
  const n=performance.now()
  if(!kHidden){
   const learned=kShownAt?n-kShownAt>KEYS.again:kFirst&&n-kFirst>KEYS.learn&&n-kT0>KEYS.show
   if(learned){kHidden=true;kHiddenAt=n;keys.classList.add('hs-idle')}
  }else if(n-Math.max(kLast,kHiddenAt)>KEYS.idle){
   kHidden=false;kShownAt=n;keys.classList.remove('hs-idle')
  }
 }
 const kEvents=['keydown','pointerdown','mousemove']
 function keysOn(on){
  clearInterval(kTimer)
  for(const t of kEvents)removeEventListener(t,kWake,true)
  if(!keys)return
  if(on){
   kT0=performance.now();kFirst=kLast=kHiddenAt=kShownAt=0;kHidden=false
   keys.classList.remove('hs-idle')
   for(const t of kEvents)addEventListener(t,kWake,true)
   kTimer=setInterval(keysTick,500)
  }else keys.classList.remove('hs-idle')
 }
 function setActive(on){
  active=!!on
  document.body.classList.toggle('hs-on',active)
  clock.hidden=res.hidden=!active
  if(keysTab)keysTab.hidden=!active
  keysOn(active)
  if(!active){vignette(0);tasks.close()}
 }

 // 바뀐 값 옆에 +2 / −1을 잠깐 띄운다(물·식량·부품만: 산소는 계속 조금씩 바뀌어 시끄럽다)
 function delta(k,d){
  if(!d)return
  const e=h('em','hs-d'+(d<0?' neg':''),(d>0?'+':'−')+num(Math.abs(d)))
  cell[k].el.append(e);setTimeout(()=>e.remove(),1900)
 }
 // 방금 바뀐 칸: 값이 밝아지고 막대가 잠깐 나타난다(평소엔 막대 없음)
 const chgT={}
 function bump(k){
  const c=cell[k].el
  c.classList.add('chg');clearTimeout(chgT[k])
  chgT[k]=setTimeout(()=>c.classList.remove('chg'),2600)
 }
 function setCell(k,value,unit,frac,lv,title){
  const c=cell[k]
  setText(c.v,value);setText(c.u,unit)
  c.m.style.width=Math.max(0,Math.min(1,frac))*100+'%'
  c.el.classList.toggle('low',lv==='low');c.el.classList.toggle('crit',lv==='crit')
  if(title&&c.el.title!==title){c.el.title=title;c.el.setAttribute('aria-label',title)}
 }

 // view={goalName, goalDist, near, caption, hold, power:{load,budget}, pin:{left,top}|null, guide, picked}
 function update(s,view={}){
  if(!s||!active)return
  lastDay=s.day;lastMin=s.minute
  // 날짜·시각
  setText(el.day,dayTag(s.day));setText(el.time,clockText(s.minute));setText(el.date,dateFor(s.day)+' · 벙커 07')
  const m=s.minute
  const phase=m>=1320?['취침 시각 지남','late']:m>=1080?['잠들 수 있음','eve']:['','']
  setText(el.phase,phase[0]);el.phase.className='hs-phase '+phase[1]
  el.fill.style.width=Math.max(0,Math.min(1,(m-360)/960))*100+'%'
  clock.classList.toggle('late',m>=1320)

  // 자원
  const p=view.power,lv=resourceLevels(s,p)
  const w=s.res?.water??0,tank=s.tank||12
  setCell('water',num(w),' / '+num(tank)+' L',w/tank,lv.water,'물 '+num(w)+' L · 탱크 '+num(tank)+' L')
  if(p)setCell('power',num(p.load),' / '+num(p.budget)+' W',p.budget?p.load/p.budget:0,lv.power,'전력 '+num(p.load)+' W 사용 · 예산 '+num(p.budget)+' W')
  else setCell('power','--',' W',0,'','전력')
  const o=Math.round(s.o2??0)
  setCell('o2',String(o),'%',(o-50)/40,lv.o2,'산소 여유량 '+o+'%')
  const f=s.res?.food??0,pt=s.res?.parts??0
  setCell('food',num(f),'끼',Math.min(1,f/4),lv.food,'식량 '+num(f)+'끼')
  setCell('parts',num(pt),'개',Math.min(1,pt/6),'','부품 '+num(pt)+'개')
  for(const k of ['water','food','parts','power','o2']){
   const v=k==='water'?w:k==='food'?f:k==='parts'?pt:k==='power'?(p?p.load:null):o,c=cell[k]
   if(v!=null&&c.prev!=null&&Math.abs(v-c.prev)>1e-6){
    if(k!=='power'&&k!=='o2')delta(k,v-c.prev)
    bump(k)
   }
   c.prev=v
  }

  // 위치 표시: 안내 중엔 늘, 아니면 설정(항상/고른 것만/끄기)을 따른다
  const pin=document.getElementById('pin')
  let pinOn=false
  if(pin&&'pin' in view){
   const want=!!view.pin&&!!view.goalName&&!view.near&&(view.guide||marker==='always'||(marker==='picked'&&!!view.picked))
   pinOn=want
   pin.hidden=!want
   if(want){
    pin.style.left=view.pin.left+'%';pin.style.top=view.pin.top+'%'
    setHTML(pin,'<i class="hs-gm">◇</i>'+esc(view.goalName)+(view.goalDist!=null?'<em>'+(+view.goalDist).toFixed(1)+' m</em>':''))
   }
  }

  // 목표 한 줄: 1일차 안내 또는 고른 일. 없으면 Tab 안내. 거리는 월드 위치 표시가 이미 보이면 거기에만 둔다
  if(view.goalName){
   const dist=!pinOn&&view.goalDist!=null&&isFinite(view.goalDist)?'<em>'+(+view.goalDist).toFixed(1)+' m</em>':''
   setHTML(el.goal,'<small>'+(view.guide?'목표':'고른 일')+'</small><span><i class="hs-gm">◇</i>'+esc(view.goalName)+'</span>'+dist)
   el.goal.className='hs-goal on'
  }else{
   setHTML(el.goal,'<kbd>Tab</kbd><span>할 수 있는 일</span>')
   el.goal.className='hs-goal hint'
  }

  // 상태 표시: 허기 · 폭풍 · 산소 부족
  const chips=[]
  // 폭풍 상태: sim/constants.js STORM_STATES = none | warn | active | done
  if(s.storm?.state==='active')chips.push('<b class="warn"><i></i>먼지 폭풍　환기창 닫기　'+clockText(Math.max(0,Math.ceil(s.storm.left??0)))+'</b>')  // 남은 초를 분:초로
  else if(s.storm?.state==='warn')chips.push('<b class="faint"><i></i>먼지 폭풍 예보</b>')
  if(s.hunger)chips.push('<b class="hunger"><i></i>허기　이동 느림</b>')
  if(o<70)chips.push('<b class="'+(o<60?'warn':'')+'"><i></i>산소 부족　'+(o<60?'오늘 밤 강제 잠':'달리기 불가')+'</b>')
  setHTML(el.chips,chips.join(''))

  // 행동 버튼
  const act=document.getElementById('action')
  if(act&&view.caption!==undefined){
   act.hidden=!view.near||!view.caption
   const hold=view.hold||''
   if(act.dataset.caption!==view.caption||act.dataset.hold!==String(hold)){
    act.dataset.caption=view.caption||'';act.dataset.hold=String(hold)
    act.innerHTML='<kbd>E</kbd> '+esc(view.caption||'')+(hold?' <em>길게</em>':'')
   }
  }
  if(tasks.isOpen())setText(tasksClock,dayTag(s.day)+'　'+clockText(s.minute))
 }

 // ── 산소 비네트 ──
 let vigLevel=0
 function vignette(level){
  vigLevel=Math.max(0,Math.min(1,+level||0))
  vig.style.setProperty('--v',vigLevel.toFixed(3))
  vig.classList.toggle('on',vigLevel>0.001)
  vig.classList.toggle('deep',vigLevel>.55)
 }

 // ── 「할 수 있는 일」 ──
 const layer=h('section','hs-tasks')
 layer.hidden=true
 layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','할 수 있는 일')
 layer.innerHTML=
  '<div class="hs-tk">'+
   '<header><small class="hs-tk-tag">TASKS　/　07</small><small class="hs-tk-clock"></small></header>'+
   '<h2>할 수 있는 일</h2>'+
   '<ol class="hs-tk-list" role="listbox"></ol>'+
   '<footer><span class="hs-tk-keys"></span><span class="hs-tk-mode"></span></footer>'+
  '</div>'
 document.body.append(layer)
 const tasksClock=layer.querySelector('.hs-tk-clock'),list=layer.querySelector('.hs-tk-list')
 const keysEl=layer.querySelector('.hs-tk-keys'),modeEl=layer.querySelector('.hs-tk-mode')
 let items=[],sel=0,pick=null,isOpenT=false,hideTimer=0
 function render(){
  list.innerHTML=''
  if(!items.length){
   // task.empty (s-demo-text.md 4.5절)
   list.append(h('li','hs-tk-empty','<span class="hs-tk-t">지금 할 수 있는 일이 없다<em>곁에서 몇 시간 보내거나 잠들기</em></span>'))
  }
  items.forEach((it,i)=>{
   const [a,b]=splitTask(it.text)
   const li=h('li','hs-tk-item'+(it.id===picked?' picked':'')+(it.tone==='warn'?' warn':''),
    '<b>'+pad(i+1)+'</b><span class="hs-tk-t">'+esc(a)+(b?'<em>'+esc(b)+'</em>':'')+'</span>'+(it.id===picked?'<i>◇ 표시 중</i>':''))
   li.setAttribute('role','option');li.dataset.i=i
   li.onpointerenter=()=>{if(sel!==i){sel=i;mark();tick('move')}}
   li.onclick=e=>{e.stopPropagation();choose(i)}
   list.append(li)
  })
  mark()
  keysEl.innerHTML='<kbd>↑↓</kbd> 고르기　<kbd>Enter</kbd> '+(marker==='off'?'정하기':'위치 표시')+'　<kbd>Tab</kbd> 닫기'
  modeEl.textContent='위치 표시　'+MARKER_LABEL[marker]
 }
 function mark(){
  ;[...list.children].forEach((li,i)=>{const on=i===sel&&items.length>0;li.classList.toggle('sel',on);li.setAttribute('aria-selected',on?'true':'false')})
 }
 function choose(i){
  const it=items[i];if(!it)return
  picked=it.id
  tick('pick')
  const cb=pick
  close()
  cb?.(it)
 }
 function open(list_,onPick_){
  items=(list_||[]).slice(0,6);pick=onPick_||onPick||null
  const pi=items.findIndex(x=>x.id===picked);sel=pi<0?0:pi
  clearTimeout(hideTimer)
  render()
  setText(tasksClock,dayTag(lastDay)+'　'+clockText(lastMin))
  layer.hidden=false;layer.classList.remove('out')
  requestAnimationFrame(()=>layer.classList.add('in'))
  if(!isOpenT){isOpenT=true;tick('open');onToggle?.(true)}
 }
 function close(){
  if(!isOpenT)return
  isOpenT=false
  layer.classList.remove('in');layer.classList.add('out')
  clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(!isOpenT)layer.hidden=true},160)
  tick('close');onToggle?.(false)
 }
 layer.addEventListener('pointerdown',e=>{if(e.target===layer)close()})
 const tasks={open,close,isOpen:()=>isOpenT,toggle:(l,cb)=>isOpenT?close():open(l,cb),get picked(){return picked},set picked(id){picked=id??null}}

 // 다른 화면이 떠 있으면 Tab으로 열지 않는다
 const modalUp=()=>document.querySelector('dialog[open],.mm-layer,.t3:not([hidden]),.mm-card-title')||(document.getElementById('title')&&!document.getElementById('title').hidden)
 addEventListener('keydown',e=>{
  if(overlay)return
  if(!isOpenT){
   // 게임 중 Tab은 늘 막는다(초점이 브라우저로 새지 않게). 다른 창이 떠 있으면 그 창의 초점 이동에 맡긴다
   if(e.code==='Tab'&&active&&!modalUp()){
    e.preventDefault()
    if(!e.repeat&&getTasks&&!(canOpen&&!canOpen())){e.stopImmediatePropagation();open(getTasks())}
   }
   return
  }
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat&&!/Arrow|Key[WS]/.test(e.code))return
  const n=items.length
  if(e.code==='ArrowDown'||e.code==='KeyS'){if(n){sel=(sel+1)%n;mark();tick('move')}}
  else if(e.code==='ArrowUp'||e.code==='KeyW'){if(n){sel=(sel+n-1)%n;mark();tick('move')}}
  else if(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space'||e.code==='KeyE')choose(sel)
  else if(/^Digit[1-6]$/.test(e.code)){const i=+e.code.slice(5)-1;if(i<n){sel=i;mark();choose(i)}}
  else if(e.code==='Escape'||e.code==='Tab')close()
 },true)

 // ── 덮는 화면(날짜 카드·정산) 공통: 클릭·키로 건너뛰기 ──
 function cover(cls,html,{onSkip}){
  const o=h('div','hs-cover '+cls,html)
  o.setAttribute('role','status')
  document.body.append(o)
  const key=e=>{if(overlay!==o)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)onSkip()}
  o.addEventListener('pointerdown',e=>{e.preventDefault();onSkip()})
  addEventListener('keydown',key,true)
  overlay=o
  onToggle?.(true)
  return {o,remove(after,ms){
   removeEventListener('keydown',key,true)
   o.classList.add('out')
   setTimeout(()=>{o.remove();if(overlay===o)overlay=null;onToggle?.(false);after?.()},ms)
  }}
 }

 // ── 날짜 카드: 약 2.6초. 장 제목 카드보다 작고 빠르게 ──
 // 글은 s-demo-text.md 2.1절: `DAY {day} · 2314.{mm}.{dd}`, 작은 줄(선택) `{time} · 산소 여유량 {o2}% · 탱크 {water} L`
 // info={time?, o2, water} — o2·water가 있을 때만 작은 줄을 보인다
 function dayCard(day,dateStr,onDone,info){
  tasks.close()
  const date=dateStr||dateFor(day)
  let ended=false,timer=0
  const end=()=>{if(ended)return;ended=true;clearTimeout(timer);c.remove(onDone,380)}
  const sub=info&&info.o2!=null&&info.water!=null?'<small class="hs-dc-sub">'+esc((info.time||'06:00')+' · 산소 여유량 '+Math.round(info.o2)+'% · 탱크 '+num(info.water)+' L')+'</small>':''
  const c=cover('hs-daycard',
   '<div class="hs-dc-in"><small class="hs-dc-tag">WAKE　/　07</small>'+
   '<h2><span>DAY</span><b>'+pad(day)+'</b></h2><i class="hs-dc-rule"></i>'+
   '<p>'+esc(date)+'</p>'+sub+'</div><small class="hs-skip">클릭하여 건너뛰기</small>',{onSkip:end})
  c.o.setAttribute('aria-label','DAY '+pad(day)+' · '+date)
  tick('day')
  timer=setTimeout(end,2600)
  return end
 }

 // ── 하루 정산: 날짜 카드와 같은 결. 머리 → 식물 → 물·식량·산소 → 다음 날 순으로 차례로 나타난다(약 1.8초) ──
 // report는 sim/clock.js sleep()의 결과 그대로(day = 깨어난 날). 자료는 settlementData 참고
 const reducedMotion=()=>!!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)
 function settlement(report,onDone){
  tasks.close()
  const D=settlementData(report||{})
  const row=(i,name,x)=>'<div class="hs-st-row'+(x.tone?' '+x.tone:'')+'" style="--i:'+i+'"><b>'+name+(x.note?'<em>'+esc(x.note)+'</em>':'')+'</b>'+
   '<span class="hs-st-d">'+esc(x.d)+'</span><span class="hs-st-v">'+esc(x.v)+'</span></div>'
  const [main,...rest]=D.hero.t.split(' · ')
  const heroLabel=/^기록/.test(D.hero.t)?'기록':'식물'
  const c=cover('hs-settle',
   '<div class="hs-st-in">'+
   '<div class="hs-st-head"><div><small class="hs-st-tag">BUNKER　07</small><strong class="hs-st-title">하루 기록</strong><span class="hs-st-date">'+esc(dateFor(D.ended))+'</span></div>'+
   '<div class="hs-st-day"><span>DAY</span><b>'+pad(D.ended)+'</b></div></div>'+
   '<i class="hs-st-rule"></i>'+
   '<div class="hs-st-hero '+(D.hero.tone||'')+'"><small>'+heroLabel+'</small><strong>'+esc(main)+'</strong>'+(rest.length?'<em>'+esc(rest.join(' · '))+'</em>':'')+'</div>'+
   '<i class="hs-st-rule"></i>'+
   '<div class="hs-st-rows">'+row(0,'물',D.water)+row(1,'식량',D.food)+row(2,'산소',{...D.o2,d:D.o2.d&&D.o2.d+'%'})+'</div>'+
   '<div class="hs-st-cta"><small>클릭 · 아무 키</small><kbd>Enter</kbd>다음 날</div></div>',{onSkip:skip})
  c.o.setAttribute('aria-label',D.head+' · '+D.hero.t)
  const calm=reducedMotion()
  let done=false,ended=false,hold=0,fin=0
  const ticks=[]
  if(!calm){
   ticks.push(setTimeout(()=>tick('type'),550))
   for(let i=0;i<3;i++)ticks.push(setTimeout(()=>tick('type'),950+i*90))
  }
  function finish(){
   ticks.forEach(clearTimeout);clearTimeout(fin)
   done=true;c.o.classList.add('typed','skipped')
   clearTimeout(hold);hold=setTimeout(end,calm?4000:2600)
  }
  function end(){if(ended)return;ended=true;ticks.forEach(clearTimeout);clearTimeout(fin);clearTimeout(hold);c.remove(onDone,320)}
  function skip(){done?end():finish()}
  fin=setTimeout(finish,calm?200:1900)
  return end
 }

 const api={
  update,vignette,dayCard,settlement,tasks,setActive,
  // 게임이 멈춰야 하는 화면이 떠 있나
  isOpen:()=>isOpenT||!!overlay,
  get markerMode(){return marker},
  set markerMode(v){if(MARKER_MODES.includes(v)){marker=v;if(isOpenT)render()}},
  get active(){return active},
  get vignetteLevel(){return vigLevel},
  destroy(){setActive(false);Object.values(chgT).forEach(clearTimeout);clock.remove();res.remove();vig.remove();layer.remove();keysTab?.remove();overlay?.remove();overlay=null}
 }
 setActive(true)
 return api
}
