// 2장 양액 맞추기: main.js의 modal() 안(#copy)에 낡은 계측 장비 화면을 그린다(fuseBoard와 같은 방식).
// 계산은 game2.js가 한다. 여기서는 state()를 읽어 그리고 add/dilute를 부를 뿐이다.
import * as A from './c2audio.js'
import './nutrient.css'

// 값은 정수(EC×100, pH×100)
const DEF={ec:[120,160],ph:[580,640],max:{a:6,b:6,acid:8},ecScale:[0,300],phScale:[400,800]}
const BOTTLES=[['a','A액','질산칼슘'],['b','B액','인산·칼륨'],['acid','산','pH 다운']]
const NAME={a:'A액',b:'B액',acid:'산',water:'물 타기'}
const sgn=n=>(n>=0?'+':'−')+Math.abs(n/100).toFixed(2)
const where=(v,[lo,hi])=>v<lo?-1:v>hi?1:0

// root: 그릴 곳(보통 $('copy'))
// state(): {ec,ph,doses:{a,b,acid},water}  (객체를 넘겨도 된다. 매번 다시 읽는다)
// add(kind) kind='a'|'b'|'acid', dilute(): 물 1L로 묽히기. 둘 다 state를 바꾸면 된다(반환값 무시)
// confirm: 이미 있는 확정 버튼(예: $('buttons').firstChild). 없으면 onDone을 부르는 버튼을 직접 만든다
export function nutrientBoard(root,{state,add=()=>{},dilute=()=>{},onDone=()=>{},confirm=null,target={},memo='“EC 1.4, pH 6.0 언저리. 진하게 주지 말 것.”'}={}){
 const cfg={...DEF,...target,max:{...DEF.max,...target.max}}
 const read=()=>typeof state==='function'?state():state
 const el=document.createElement('div');el.className='nb'
 el.innerHTML=`
 <div class="nb-meters">
  ${meter('ec','EC','mS/cm',cfg.ecScale,cfg.ec,[0,1,2,3],v=>v/100)}
  ${meter('ph','pH','',cfg.phScale,cfg.ph,[4,5,6,7,8],v=>v/100)}
 </div>
 <div class="nb-rack">
  ${BOTTLES.map(([k,n,sub])=>`<button type="button" class="nb-btl" data-k="${k}"><span class="nb-glass"><i></i><u></u></span><b>${n} <em>+1</em></b><small>${sub}</small><span class="nb-left"></span></button>`).join('')}
  <button type="button" class="nb-btl nb-water" data-k="water"><span class="nb-tank"><i></i><s></s></span><b>물 타기 <em>−1 L</em></b><small>탱크</small><span class="nb-left"></span></button>
 </div>
 <div class="nb-hint"></div>
 <div class="nb-memo"><small>한이솔 메모</small>${memo}</div>`
 root.append(el)
 let own=null
 if(!confirm){own=document.createElement('button');own.type='button';own.className='nb-done';own.textContent='배합 완료';own.onclick=()=>{if(!own.disabled)onDone(read())};el.append(own)}
 const btn=confirm||own
 let first=true,wasOk=false,hint='병을 눌러 한 번씩 넣어 보세요. 계기 바늘이 초록 칸에 들어가면 됩니다.'
 el.addEventListener('click',e=>{
  const b=e.target.closest('.nb-btl');if(!b||b.disabled)return
  const k=b.dataset.k,before={...read()}
  if(k==='water')dilute();else add(k)
  const after=read()
  const dEC=after.ec-before.ec,dPH=after.ph-before.ph
  A.pour(k);hint=`${NAME[k]}　·　EC ${sgn(dEC)}　·　pH ${sgn(dPH)}`+(k==='water'?'　·　물 −1 L':'')
  b.classList.remove('drip');void b.offsetWidth;b.classList.add('drip')
  render()
 })
 function render(){
  const s=read(),ec=where(s.ec,cfg.ec),ph=where(s.ph,cfg.ph),ok=!ec&&!ph
  set('ec',s.ec,cfg.ecScale,ec,['미달','적정','초과'],(s.ec/100).toFixed(2))
  set('ph',s.ph,cfg.phScale,ph,['낮음','적정','높음'],(s.ph/100).toFixed(2))
  for(const b of el.querySelectorAll('.nb-btl')){
   const k=b.dataset.k
   if(k==='water'){
    const w=s.water??0
    b.disabled=w<=0
    b.querySelector('.nb-left').textContent='탱크 '+w+' L'
    b.style.setProperty('--nblv',Math.min(1,w/12))
   }else{
    const n=s.doses?.[k]??0
    b.disabled=n<=0
    b.querySelector('.nb-left').textContent='남은 양 '+n
    b.style.setProperty('--nblv',n/cfg.max[k])
   }
  }
  const h=el.querySelector('.nb-hint')
  const over=ec>0||ph<0
  h.textContent=(s.water??0)<=0&&!ok?'물이 모이면 다시 묽힐 수 있어요.':hint+(over?'　→　넘쳤어요. 물을 타서 묽혀 주세요.':ok?'　→　목표 범위.':'')
  h.classList.toggle('warn',over);h.classList.toggle('good',ok)
  el.classList.toggle('ok',ok)
  if(btn)btn.disabled=!ok
  if(ok&&!wasOk&&!first)A.blip(true)
  if(!ok&&wasOk)A.blip(false)
  wasOk=ok;first=false
 }
 function set(id,v,[lo,hi],w,words,txt){
  const m=el.querySelector('.nb-m.'+id)
  const f=Math.max(-.04,Math.min(1.04,(v-lo)/(hi-lo)))
  m.style.setProperty('--nbn',(-60+120*f)+'deg')
  m.querySelector('.nb-val').textContent=txt
  const st=m.querySelector('.nb-st');st.textContent=words[w+1];st.dataset.w=w
 }
 render()
 return{render,el}
}

// 반원 계기 SVG: 눈금, 초록 목표 칸, 바늘
function meter(id,name,unit,[lo,hi],[a,b],labels,fmt){
 const P=v=>(v-lo)/(hi-lo),R=62,cx=80,cy=78
 const at=(f,r)=>{const t=(-150+120*f)*Math.PI/180;return[cx+r*Math.cos(t),cy+r*Math.sin(t)]}
 const arcd=(f1,f2,r)=>{const [x1,y1]=at(f1,r),[x2,y2]=at(f2,r);return`M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
 let ticks=''
 for(let i=0;i<=40;i++){const f=i/40,big=i%10===0,[x1,y1]=at(f,R),[x2,y2]=at(f,R-(big?9:5));ticks+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${big?'big':''}"/>`}
 const nums=labels.map(l=>{const [x,y]=at(P(l*100),R-18);return`<text x="${x.toFixed(1)}" y="${(y+3).toFixed(1)}">${l}</text>`}).join('')
 return`<div class="nb-m ${id}">
 <svg viewBox="0 0 160 100" class="nb-dial">
  <rect x="2" y="2" width="156" height="96" rx="5" class="face"/>
  <path d="${arcd(P(a),P(b),R-3)}" class="band"/>
  <g class="ticks">${ticks}</g><g class="nums">${nums}</g>
  <text x="14" y="90" class="name" text-anchor="start">${name}</text><text x="146" y="90" class="unit" text-anchor="end">${unit}</text>
  <g class="ndl"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy-R+2}"/></g>
  <circle cx="${cx}" cy="${cy}" r="6" class="hub"/>
  <rect x="2" y="2" width="156" height="96" rx="5" class="glass"/>
 </svg>
 <div class="nb-read"><span class="nb-val"></span><span class="nb-st"></span><small>목표 ${fmt(a).toFixed(1)} ~ ${fmt(b).toFixed(1)}</small></div>
 </div>`
}
