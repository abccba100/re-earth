import * as T from 'three'
import {makeKit,zoneRig,zoneAmbience,aimFlash,glintSprite,litBy,glowTexture,FACE,KO,damp} from './zone-kit.js'

// 탐험 구역 1 「무너진 통로」: 작업실 서쪽 정비 해치 ↔ 무너진 통로 ↔ 중앙 통로 입구(chapter3의 hatchB 자리)
// 세계 좌표 O=(−40,0,12)에 따로 짓는다. 아래 좌표는 모두 O 기준 지역 좌표(북쪽 끝 z≈0, 남쪽 끝 z −11.15).
// 남쪽 끝 벽(지역 z −11.15~−11.4)은 중앙 통로 뒷벽(세계 z 0.6~0.85)과 같은 자리 → 해치 하나의 양면처럼 이어진다.
//
// createCollapsed(scene) -> {root, O, points, interactables, walkable(s), blockers, arrival, update(dt,time,s,opts), poke(key,time,amount)}
// s.flags = {debris1, partC1..5, recC1, recC2}  (true = 치움/주움/읽음)
// opts = {visible, inZone, viewer(Vector3), viewDir|camera, flashlight(false|true|1|2), clearing(0~1 잔해 길게 누르는 중)}
// 어둠: 손전등이 주 조명. 실용등 셋(깜빡이는 붉은 비상등, 끊긴 전선 불꽃, 남쪽 끝 형광관 하나)만 희미하게.

export const O_COL=new T.Vector3(-40,0,12)
const LOCAL={
 colToWork:[0,1.25,.32,'정비 해치 · 재배 작업실'],
 colToHall:[0,1.25,-11.05,'정비 해치 · 중앙 통로'],
 debris1:[0,.85,-7.2,'무너진 잔해'],
 partC1:[.78,.66,-1.32,'계전기'],
 partC2:[.16,.08,-5.95,'밸브'],
 partC3:[-1.08,1.22,-4.25,'전선 뭉치'],
 partC4:[-.56,.05,-6.45,'회로 기판'],
 partC5:[.6,.13,-9.75,'소형 모터'],
 recC1:[-1.15,1.42,-1.1,'점검표'],
 recC2:[-.62,.62,-9.25,'떨어진 수첩']
}
const KIND={colToWork:'door',colToHall:'door',debris1:'debris',recC1:'record',recC2:'record'}
// 걷는 범위(지역 좌표). 잔해(debris1)를 치우기 전에는 북쪽 반만
const WALK_N={name:'무너진 통로 북쪽',x0:-.95,x1:.95,z0:-6.75,z1:.1}
const WALK_S={name:'무너진 통로 남쪽',x0:-.95,x1:.95,z0:-10.8,z1:-6.75}
// 막힌 자리(지역 좌표): nav가 walkable에서 뺀다
const BLOCK=[
 {name:'기운 천장판',x0:.05,x1:1.2,z0:-5.75,z1:-3.25},
 {name:'넘어진 배전함',x0:.42,x1:1.2,z0:-1.8,z1:-.9},
 {name:'밀어 둔 잔해 서쪽',x0:-1.2,x1:-.6,z0:-8.4,z1:-6.8},
 {name:'밀어 둔 잔해 동쪽',x0:.6,x1:1.2,z0:-8.4,z1:-6.8},
 {name:'상자',x0:-.95,x1:-.35,z0:-9.6,z1:-8.95}
]

export function createCollapsed(scene){
 const O=O_COL.clone()
 const root=new T.Group();root.name='ZoneCollapsed';root.position.copy(O);scene.add(root)
 const K=makeKit(root,2191)
 const {rand,paint,basic,canvas,stains,specks,stencilTex,decal,hazardTex,noteTex,add,box,rbox,cyl,pipe,hose,sag,slab,chunk,rebar,flush,group,plane}=K
 const rig=zoneRig(scene),amb=zoneAmbience(scene)
 const AMB={hemi:.08,sun:0,fog:{color:0x050506,near:2.5,far:18}}

 // ---------------------------------------------------------------- 재질(chapter3와 같은 말투)
 const wallM=paint(0x8a877a,{map:'wall',rough:.8,metal:.1,amount:.85,fade:.4}),wallD=paint(0x4a4c46,{map:'wall',rough:.75,metal:.2,amount:.9})
 const concrete=paint(0x77736a,{map:'concrete',rough:.92,metal:.02,amount:.7}),ceilM=paint(0x3f3e3a,{map:'concrete',rough:.95,metal:.02,amount:.6})
 const floorC=paint(0x56544d,{map:'concrete',rough:.88,metal:.05,amount:.85}),rubble=paint(0x6e6a60,{map:'concrete',rough:.95,metal:0,amount:.9,fade:.5})
 const rubbleD=paint(0x4d4a43,{map:'concrete',rough:.95,metal:0,amount:.9}),cavity=paint(0x24221e,{map:"concrete",rough:1,metal:0,amount:.5})
 const iron=paint(0x3a3f3d,{metal:.4}),ironD=paint(0x1e2224,{metal:.35}),rust=paint(0x5e3422,{rough:.88,metal:.15}),steel=paint(0x6f7471,{rough:.45,metal:.55})
 const rebarM=paint(0x4a2a1a,{rough:.8,metal:.4,amount:.5}),brass=paint(0x7d6a3e,{rough:.4,metal:.65,amount:.6}),rubber=paint(0x141617,{rough:.92,metal:0,amount:.3})
 const red=paint(0x7a2f22,{rough:.7,metal:.2}),orange=paint(0xa4542a,{rough:.65,metal:.2}),olive=paint(0x5a6150,{rough:.6,metal:.3})
 const foam=paint(0x70695a,{rough:.95,metal:0,amount:1}),cream=paint(0xa69d86,{rough:.6,metal:.15,amount:.9}),wood=paint(0x4e3b2a,{rough:.85,metal:0,amount:.4})
 const green=paint(0x2f4a3a,{rough:.5,metal:.3}),plastic=paint(0x23272a,{rough:.7,metal:0,amount:.4})
 const voidM=basic(0x020202),deadTube=basic(0x1d1f1e)

 // ================================================================ 1. 껍데기(바닥 z 0.65 ~ −11.15, 천장 2.8, 가운데 −3 ~ −8 무너짐)
 const shell=group('shell')
 {
  slab(floorC,-1.45,1.45,-.12,0,.65,-11.15,1.4)
  // 천장: 무너진 구간은 비운다
  slab(ceilM,-1.45,1.45,2.8,2.95,.65,-3.0,2);slab(ceilM,-1.45,1.45,2.8,2.95,-8.0,-11.15,2)
  // 무너진 구멍 위: 위층 바닥 밑면까지 드러난 공간(어둡게)
  slab(cavity,-1.45,1.45,3.9,4.05,-3.0,-8.0,1.6)
  slab(cavity,-1.45,-1.2,2.8,3.9,-3.0,-8.0);slab(cavity,1.2,1.45,2.8,3.9,-3.0,-8.0)
  slab(cavity,-1.45,1.45,2.95,3.9,-2.75,-3.0);slab(cavity,-1.45,1.45,2.95,3.9,-8.0,-8.25) // 구멍 남북 끝 벽(바깥이 비쳐 보이지 않게)
  // 벽
  slab(wallM,1.2,1.45,0,2.8,.65,-11.15);slab(wallM,-1.45,-1.2,0,2.8,.65,-11.15)
  slab(wallM,-1.45,1.45,0,2.8,.4,.65);slab(wallM,-1.45,1.45,0,2.8,-11.15,-11.4)
  flush(shell)
 }
 // 벽 아랫단·주황 띠·걸레받이·보강재·들보(통로와 같은 말투)
 const trim=group('trim')
 {
  for(const s of [-1,1]){
   const x=s*1.2
   box(wallD,x-s*.012,.45,-5.25,.03,.9,11.8)
   box(orange,x-s*.03,.93,-5.25,.012,.05,11.8)
   box(ironD,x-s*.05,.12,-5.25,.1,.24,11.8)
  }
  for(let z=-.4;z>-11;z-=2){
   const broken=z<-2.8&&z>-8.2
   for(const s of [-1,1]){box(iron,s*1.15,1.4,z,.1,2.8,.16);box(ironD,s*1.1,1.4,z,.02,2.6,.08)}
   if(!broken)box(iron,0,2.74,z,2.4,.12,.16)
  }
  // 무너진 구간의 들보: 한쪽이 떨어져 비스듬히 걸림
  box(iron,-.25,2.35,-4.4,2.2,.12,.16,0,0,.42)
  box(iron,.1,2.6,-6.4,2.4,.12,.16,0,.08,-.18)
  flush(trim)
 }
 // 바닥: 먼지 덮인 얕은 배수로 + 배관
 const floorG=group('floor')
 {
  for(const s of [-1,1]){box(voidM,s*.82,.004,-5.25,.16,.004,11.6);pipe(rust,[s*1.06,.32,.4],[s*1.06,.32,-11.1],.035,8)}
  for(let z=.2;z>-11;z-=1.2)box(iron,0,.01,z,1.7,.012,.04)
  flush(floorG)
  // 무너진 자리 둘레의 두꺼운 먼지(투명 얼룩)
  const dustTex=canvas(256,256,(c,w,h)=>{for(let k=0;k<26;k++){const x=w/2+(rand()-.5)*w*.6,y=h/2+(rand()-.5)*h*.6,r=w*(.06+rand()*.2),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(150,140,120,.5)');g.addColorStop(1,'rgba(150,140,120,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}specks(c,w,h,2500)})
  const dustM=new T.MeshStandardMaterial({map:dustTex,transparent:true,depthWrite:false,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1})
  for(const [x,z,w,d] of [[.1,-4.6,2.6,4],[0,-7.6,2.6,2.6],[0,-1.8,2.2,2],[0,-9.8,2.2,2.2]])plane(floorG,dustM,w,d,x,.006,z,-Math.PI/2,0,rand()*6)
 }

 // ================================================================ 2. 천장 배관·전선(무너진 구간에서 끊김)
 const ceiling=group('ceiling')
 {
  const runs=[[-.86,2.6,.1,rust],[-.58,2.66,.055,iron],[.78,2.56,.13,foam],[.46,2.67,.045,brass]]
  for(const [x,y,r,m] of runs){pipe(m,[x,y,.4],[x,y,-3.0],r,12);pipe(m,[x,y,-8.0],[x,y,-11.1],r,12);cyl(voidM,x,y,-3.0,r*.8,.004,Math.PI/2,0,0,12);cyl(voidM,x,y,-8.0,r*.8,.004,Math.PI/2,0,0,12)}
  // 녹슨 굵은 관: 끊기지 않고 축 처짐
  sag(rust,.1,[-.86,2.6,-3.0],[-.86,2.6,-8.0],.75)
  // 단열관: 북쪽 토막은 기운 천장판 위로 꺾여 내려옴, 남쪽 토막은 천장에 매달림
  hose(foam,.13,[.78,2.56,-3.0],[.82,2.3,-3.45],[.9,1.9,-3.7])
  hose(foam,.13,[.78,2.56,-8.0],[.7,2.4,-7.4],[.55,2.0,-7.1])
  // 가는 관 토막
  hose(iron,.055,[-.58,2.66,-3.0],[-.56,2.4,-3.2],[-.5,2.1,-3.25]);hose(brass,.045,[.46,2.67,-8.0],[.42,2.45,-7.8])
  // 걸이쇠·전선 받침
  for(let z=-.7;z>-11;z-=1.6){if(z<-2.8&&z>-8.2)continue;box(ironD,0,2.77,z,2.2,.03,.05);for(const x of [-.86,-.58,.78])box(ironD,x,2.7,z,.02,.16,.02)}
  box(steel,.12,2.72,-1.2,.36,.02,3.2);box(steel,.12,2.72,-9.6,.36,.02,3.1)
  // 처진 전선 + 구멍으로 늘어진 전선 다발
  for(const [a,b] of [[.4,-1.4],[-1.4,-2.9],[-8.1,-9.6],[-9.6,-11]]){sag(rubber,.009,[.05,2.71,a],[.05,2.71,b],.08+rand()*.1);sag(red,.007,[.2,2.71,a],[.2,2.71,b],.05+rand()*.08)}
  for(let k=0;k<5;k++){const x=-.3+k*.16,z=-3.05-rand()*.1;hose(k%2?red:rubber,.009,[x,2.72,z],[x+.05,2.2,z-.2],[x-.04,1.6+rand()*.4,z-.35-rand()*.3])}
  for(let k=0;k<4;k++){const x=-.2+k*.13,z=-7.95;hose(k%2?rubber:red,.008,[x,2.72,z],[x-.06,2.3,z+.2],[x+.05,1.85+rand()*.3,z+.4])}
  // 꺼진 형광등(남·북) + 전선 하나에 매달린 등기구
  for(const z of [-1.5,-10.2]){box(ironD,-.2,2.75,z,.3,.07,1.3);box(deadTube,-.2,2.71,z,.2,.02,1.2)}
  box(ironD,-.35,1.92,-5.3,.3,.07,1.3,.5,0,.3);box(deadTube,-.33,1.88,-5.3,.2,.02,1.2,.5,0,.3)
  hose(rubber,.007,[-.35,2.78,-4.9],[-.37,2.4,-4.85],[-.4,2.0,-4.82])
  // 구멍 가장자리에 걸린 깨진 천장 판
  box(ceilM,-.6,2.55,-3.25,1.2,.12,.7,-.55,0,.2)
  box(ceilM,.35,2.62,-7.85,1.5,.12,.5,.45,0,-.15)
  flush(ceiling)
 }
 // 구멍 가장자리·천장판 끝에서 삐져나온 휜 철근
 const bars=group('rebar')
 {
  for(let i=0;i<9;i++)rebar(rebarM,[-1.1+i*.27,2.82,-3.0],[0,-.6,-.4],.5+rand()*.6,{r:.008})
  for(let i=0;i<8;i++)rebar(rebarM,[-1.0+i*.28,2.82,-8.0],[0,-.6,.4],.4+rand()*.7,{r:.008})
  for(let i=0;i<5;i++)rebar(rebarM,[-1.2,2.9,-3.3-i*.9],[1,-.4,0],.4+rand()*.5,{r:.009})
  flush(bars)
 }

 // ================================================================ 3. 기운 천장판(동쪽) + 발치 잔해 더미(작은 더미)
 const fallen=group('fallen')
 {
  // 한쪽 끝은 바닥(x 0.1), 다른 끝은 동쪽 벽(높이 2.1)에 기댄 두꺼운 판
  const len=Math.hypot(1.1,2.1),ang=Math.atan2(2.1,1.1)
  add(new T.BoxGeometry(len,.22,2.3),concrete,.65,1.05,-4.5,0,0,ang)
  // 판 아래 그늘진 틈
  box(voidM,1.0,.3,-4.5,.35,.6,2.1)
  // 판 끝에 드러난 철근 격자
  for(let i=0;i<7;i++){rebar(rebarM,[.12,.08,-3.45-i*.33],[-.8,.4,(rand()-.5)*.4],.2+rand()*.3,{r:.008,bend:.4})}
  for(let i=0;i<6;i++)rebar(rebarM,[.66,1.05,-3.35],[0,(rand()-.5)*.5,1],.15+rand()*.2,{r:.007})
  // 발치 잔해: 모난 덩어리 + 판 조각
  for(let i=0;i<14;i++)chunk(i%3?rubble:rubbleD,.18+rand()*.5,.06+rand()*.08,-3.5-rand()*2.1,.08+rand()*.14,{sy:.55+rand()*.3,ry:rand()*6})
  for(let i=0;i<5;i++)box(concrete,.3+rand()*.5,.05,-3.6-rand()*1.9,.3+rand()*.3,.06,.2+rand()*.3,(rand()-.5)*.4,rand()*3,(rand()-.5)*.3)
  // 서쪽 벽에 흩어진 작은 조각(걷는 길)
  for(let i=0;i<22;i++)chunk(rubble,-.9+rand()*.9,.02,-2.6-rand()*4,.02+rand()*.04,{sy:.6})
  // 구멍 아래 들보 끝에 떨어진 벽 판
  box(wallD,-1.08,.6,-5.6,.06,1.2,.9,0,0,.15)
  flush(fallen)
 }
 // 넘어진 배전함(북동쪽): 문이 떨어지고 전선이 쏟아짐
 const cab=group('cabinet')
 {
  const x=.82,z=-1.35
  rbox(olive,x,.27,z,.55,.5,.8,.02,0,0,.05)
  box(ironD,x-.27,.28,z,.02,.42,.7)
  box(olive,x-.55,.03,z+.3,.5,.03,.7,0,.4,0) // 떨어진 문짝
  for(let k=0;k<5;k++)hose(k%2?red:rubber,.012,[x-.25,.3,z-.2+k*.1],[x-.4,.15,z-.25+k*.12],[x-.5-rand()*.2,.02,z-.3+k*.15])
  for(let i=0;i<3;i++)box(plastic,x-.05,.3,z-.25+i*.22,.3,.18,.05)
  flush(cab)
 }
 // 벽 표지·경고(스텐실, 스프레이)
 const signs=group('signs')
 {
  const S=(lines,w,h,x,y,z,face,opt)=>plane(signs,decal(stencilTex(lines,{w:1024,h:Math.max(64,Math.round(1024*h/w)),...opt})),w,h,x,y,z,0,FACE[face])
  S([['MAINT. LINK 07-W',3],['정비 연결 통로',2,KO]],1.3,.36,-1.185,2.45,-.6,'px',{})
  S([['B-07 중앙 통로 →',2,KO]],1.0,.18,1.18,1.25,-.8,'nx',{})
  S([['위험 · 붕괴',3,KO]],1.1,.3,-1.18,1.7,-2.6,'px',{color:'rgba(150,40,26,.85)'})
  S([['출입 금지',3,KO]],.8,.22,1.18,1.75,-8.9,'nx',{color:'rgba(150,40,26,.8)'})
  S([['MAINT. HATCH 07-W',3],['정비 해치 → 재배 작업실',2,KO]],1.2,.3,0,2.28,.39,'nz',{align:'center'})
  S([['MAIN CORRIDOR',3],['정비 해치 → 중앙 통로',2,KO]],1.2,.3,0,2.28,-11.14,'pz',{align:'center'})
  // 찢어진 경고 띠: 한쪽 끝만 벽에 붙어 늘어짐
  const tapeTex=hazardTex(4);tapeTex.repeat.set(5,1)
  const tape=new T.MeshStandardMaterial({map:tapeTex,roughness:.8,side:T.DoubleSide})
  const g=new T.PlaneGeometry(1.4,.07,20,1),p=g.attributes.position
  for(let i=0;i<p.count;i++){const u=(p.getX(i)+.7)/1.4;p.setY(i,p.getY(i)-u*u*.9);p.setZ(i,Math.sin(u*9)*.03)}
  g.computeVertexNormals()
  const t=new T.Mesh(g,tape);t.position.set(-.5,1.85,-2.8);t.rotation.y=-.1;signs.add(t)
 }

 // ================================================================ 4. 큰 잔해 더미(debris1, 치워야 남쪽으로 감)
 const debrisG=group('debris1')
 const debrisFull=group('full',debrisG),debrisDone=group('cleared',debrisG)
 {
  // 무더기 높이: 가운데 남쪽(z −7.6)이 가장 높고(1.7) 북쪽 앞자락으로 흘러내린다
  const mound=(x,z)=>Math.max(0,1.7*(1-(x/1.6)**2*.55)*Math.exp(-(((z+7.6)/(z>-7.6?.8:1.1))**2)))
  // 큰 덩어리부터 쌓고, 사이를 작은 덩어리로 메운다
  for(let i=0;i<46;i++){const x=-1.1+rand()*2.2,z=-6.7-rand()*1.6,top=mound(x,z),r=.16+rand()*.26
   chunk(i%4?rubble:rubbleD,x,Math.max(r*.4,top*(.55+rand()*.45)-r*.3),z,r,{sy:.55+rand()*.35,sx:.9+rand()*.5,ry:rand()*6,rx:(rand()-.5)*.8,rz:(rand()-.5)*.8})}
  for(let i=0;i<40;i++){const x=-1.15+rand()*2.3,z=-6.55-rand()*1.9,top=mound(x,z)
   chunk(rubble,x,top*rand()*.9+.03,z,.05+rand()*.09,{sy:.6,ry:rand()*6})}
  // 무더기에 박힌 천장판 조각(철근이 드러남)
  add(new T.BoxGeometry(1.6,.2,.9),concrete,-.35,.85,-7.0,0,.3,.42)
  add(new T.BoxGeometry(1.4,.18,1.0),concrete,.45,1.05,-7.35,-.55,-.4,-.3)
  add(new T.BoxGeometry(1.1,.18,.8),rubbleD,-.55,1.5,-7.9,.7,.5,.25)
  // 천장 구멍 남쪽 가장자리에서 무더기 위로 걸쳐 내려온 큰 판
  add(new T.BoxGeometry(2.3,.22,1.5),concrete,.05,2.05,-8.1,.75,0,.06)
  for(let i=0;i<9;i++)rebar(rebarM,[-1.0+i*.25,1.6,-7.55],[0,-.5,1],.3+rand()*.4,{r:.009,bend:.5})
  for(let i=0;i<12;i++)rebar(rebarM,[-.9+rand()*1.8,.7+rand()*.8,-6.9-rand()*.9],[(rand()-.5),.3+rand()*.5,(rand()-.5)+.4],.4+rand()*.7,{r:.009})
  // 무더기 사이로 박힌 관 토막과 떨어진 문짝
  pipe(rust,[-1.0,.25,-6.9],[.6,1.3,-7.9],.07,10);box(olive,.62,.55,-6.85,.6,.9,.04,.3,.5,.25)
  for(let i=0;i<30;i++)chunk(rubble,-1+rand()*2,.02,-6.4-rand()*.4,.03+rand()*.06,{sy:.5})
  flush(debrisFull)
  // 치운 뒤: 양쪽 벽으로 밀어 둔 낮은 더미 + 끌린 자국
  for(const s of [-1,1])for(let i=0;i<12;i++)chunk(i%3?rubble:rubbleD,s*(.85+rand()*.25),.06+rand()*.18,-6.9-rand()*1.4,.1+rand()*.15,{sy:.6,ry:rand()*6})
  add(new T.BoxGeometry(1.1,.18,.8),concrete,-.9,.35,-7.6,0,1.3,.55)
  for(let i=0;i<5;i++)rebar(rebarM,[.9,.3,-7.2-rand()*.8],[-.3,.6,0],.4,{r:.008})
  for(let i=0;i<14;i++)chunk(rubble,-.5+rand(),.02,-6.8-rand()*1.6,.02+rand()*.035,{sy:.5})
  flush(debrisDone)
  const scrape=canvas(256,128,(c,w,h)=>{for(let i=0;i<40;i++){c.strokeStyle=`rgba(200,190,170,${.08+rand()*.2})`;c.lineWidth=1+rand()*3;c.beginPath();const y=rand()*h;c.moveTo(w*.1,y);c.lineTo(w*.9,y+(rand()-.5)*30);c.stroke()}})
  plane(debrisDone,new T.MeshStandardMaterial({map:scrape,transparent:true,opacity:.5,depthWrite:false,roughness:1,metalness:0}),1.4,1.6,0,.008,-7.6,-Math.PI/2,0,Math.PI/2)
  // 치운 뒤에도 천장 구멍에서 걸친 판은 남는다(머리 위 2.1 m 이상)
  add(new T.BoxGeometry(2.3,.22,1.0),concrete,.05,2.45,-8.15,.55,0,.06);flush(debrisDone)
 }

 // ================================================================ 5. 남쪽(잔해 너머): 상자·수첩·형광등 하나
 const south=group('south')
 {
  // 나무 상자 둘(수첩이 놓인 자리)
  rbox(wood,-.65,.28,-9.28,.55,.56,.55,.015,0,.15);box(ironD,-.65,.17,-9.28,.56,.03,.56,0,.15)
  rbox(wood,-.8,.2,-10.3,.4,.4,.4,.015,0,-.2)
  // 서쪽 벽에 기댄 들것(비어 있음)
  box(green,-1.0,.9,-10.2,.06,1.8,.55,0,0,.12);for(const s of [-1,1])pipe(steel,[-1.02+s*0,.05,-10.2+s*.3],[-.92,1.8,-10.2+s*.3],.015,6)
  // 벽 배관 밸브
  cyl(iron,1.12,1.9,-10.4,.07,.12,0,0,Math.PI/2,12);add(new T.TorusGeometry(.09,.012,6,20),red,1.0,1.9,-10.4,0,Math.PI/2,0)
  pipe(iron,[1.12,1.9,-10.4],[1.12,2.75,-10.4],.035,8)
  flush(south)
 }

 // ================================================================ 6. 정비 해치 둘(북: 작업실, 남: 중앙 통로)
 function hatch(name,z,face){ // face: +1 = +z를 바라봄
  const g=group(name),f=face,zz=z
  rbox(iron,0,1.25,zz+f*.04,1.1,1.6,.08,.03)
  rbox(olive,0,1.25,zz+f*.1,.9,1.4,.06,.04)
  for(const s of [-1,1]){box(steel,s*.5,.85,zz+f*.1,.06,.16,.1);box(steel,s*.5,1.65,zz+f*.1,.06,.16,.1)}
  add(new T.TorusGeometry(.16,.016,8,28),red,0,1.25,zz+f*.15)
  for(let k=0;k<3;k++){const a=k/3*Math.PI*2;box(red,Math.cos(a)*.08,1.25+Math.sin(a)*.08,zz+f*.15,.16,.016,.016,0,0,a)}
  cyl(steel,0,1.25,zz+f*.15,.03,.04,Math.PI/2)
  flush(g)
  const hz=decal(hazardTex(8),{transparent:false})
  plane(g,hz,.9,.06,0,.5,zz+f*.131,0,f>0?0:Math.PI);plane(g,hz,.9,.06,0,2.0,zz+f*.131,0,f>0?0:Math.PI)
  const lamp=new T.Mesh(new T.CircleGeometry(.025,14),new T.MeshBasicMaterial({color:0x2a1404}));lamp.position.set(.62,2.05,zz+f*.012);lamp.rotation.y=f>0?0:Math.PI;g.add(lamp)
  return {g,lamp}
 }
 const hN=hatch('colToWork',.4,-1),hS=hatch('colToHall',-11.15,1)

 // ================================================================ 7. 줍는 부품 다섯 + 기록 둘
 const pick={},glints={}
 function pickup(key,build){const g=group(key);build(g);flush(g);const [x,y,z]=LOCAL[key];glints[key]=glintSprite(g,x,y+.05,z);pick[key]=g;return g}
 pickup('partC1',()=>{const [x,y,z]=LOCAL.partC1;rbox(paint(0x2b3a40,{rough:.5,metal:.4}),x,y,z,.16,.1,.12,.01);for(let i=0;i<4;i++)cyl(brass,x-.06+i*.04,y-.06,z,.004,.04);box(cream,x,y+.051,z,.1,.002,.06)})
 pickup('partC2',()=>{const [x,y,z]=LOCAL.partC2;cyl(brass,x,y,z,.05,.08,0,0,Math.PI/2,14);add(new T.TorusGeometry(.06,.01,6,18),red,x,y+.08,z,Math.PI/2,0,0);cyl(steel,x,y+.04,z,.01,.08)})
 pickup('partC3',()=>{const [x,y,z]=LOCAL.partC3;box(ironD,-1.18,y+.12,z,.04,.03,.06);for(let k=0;k<5;k++)add(new T.TorusGeometry(.09+k*.004,.007,6,24),k%2?red:rubber,x+.02,y-.02,z,0,Math.PI/2+.1,(rand()-.5)*.3)})
 pickup('partC4',()=>{const [x,y,z]=LOCAL.partC4;box(green,x,y,z,.18,.01,.12,0,.5);for(let i=0;i<6;i++)box(plastic,x-.05+(i%3)*.04,y+.01,z-.02+(i>2?.04:0),.025,.012,.02,0,.5);box(brass,x+.07,y+.006,z+.03,.03,.004,.05,0,.5)})
 pickup('partC5',()=>{const [x,y,z]=LOCAL.partC5;cyl(paint(0x3c4a52,{rough:.45,metal:.6}),x,y,z,.08,.16,0,0,Math.PI/2,18);cyl(steel,x+.1,y,z,.012,.06,0,0,Math.PI/2);for(let i=0;i<6;i++)cyl(ironD,x-.08+i*.03,y,z,.083,.006,0,0,Math.PI/2,18)})
 // 기록 1: 서쪽 벽 점검표(클립보드)
 const recs={}
 {
  const g=group('recC1'),[x,y,z]=LOCAL.recC1
  box(ironD,x-.02,y+.22,z,.03,.03,.03);box(wood,x,y,z,.012,.32,.24)
  flush(g)
  plane(g,decal(noteTex('정비 연결 통로 점검표'),{transparent:false}),.21,.26,x+.008,y-.02,z,0,FACE.px,.03)
  recs.recC1=g
 }
 // 기록 2: 상자 위에 떨어진 수첩
 {
  const g=group('recC2'),[x,y,z]=LOCAL.recC2
  box(paint(0x3a2a24,{rough:.8,metal:0}),x,y-.005,z,.2,.012,.27,0,.35)
  flush(g)
  plane(g,decal(noteTex('수첩',{w:256,h:340,lines:9}),{transparent:false}),.17,.23,x,y+.003,z,-Math.PI/2,.35,0)
  // 옆에 떨어진 펜
  cyl(red,x+.15,y-.005,z+.05,.006,.13,0,.9,Math.PI/2,8);flush(g)
  recs.recC2=g
 }
 for(const k of ['recC1','recC2']){const [x,y,z]=LOCAL[k];glints[k]=glintSprite(recs[k],x,y,z,0xcfe6ff,.14)}

 // ================================================================ 8. 실용등 겉모습(빛은 공용 rig가 맡음)
 const glow=glowTexture()
 // 붉은 비상등(서쪽 벽 북쪽, 깜빡임)
 const emerMat=new T.MeshBasicMaterial({color:0x200303})
 const emerSp=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff2a14,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}))
 {
  const g=group('emer')
  box(ironD,-1.13,2.38,-1.6,.08,.14,.2);cyl(emerMat,-1.08,2.36,-1.6,.055,.1,0,0,Math.PI/2,12)
  flush(g);emerSp.position.set(-1.03,2.36,-1.6);emerSp.scale.setScalar(.55);g.add(emerSp)
 }
 // 끊긴 전선 불꽃(구멍 북쪽 가장자리)
 const SPARK_AT=new T.Vector3(-.25,2.45,-8.0)
 const sparkSp=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffa050,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}))
 sparkSp.position.copy(SPARK_AT);sparkSp.scale.setScalar(.3);root.add(sparkSp)
 const SN=40,sparkGeo=new T.BufferGeometry(),sparkPos=new Float32Array(SN*3),sparkVel=new Float32Array(SN*3),sparkLife=new Float32Array(SN)
 sparkGeo.setAttribute('position',new T.BufferAttribute(sparkPos,3))
 const sparks=new T.Points(sparkGeo,new T.PointsMaterial({size:.018,color:0xffc070,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 sparks.frustumCulled=false;root.add(sparks)
 // 남쪽 끝 살아남은 형광관 하나(차갑고 어둡게, 가끔 떨림)
 const tubeMat=new T.MeshBasicMaterial({color:0x101414})
 {
  const g=group('tube')
  box(ironD,.35,2.75,-9.3,.3,.07,1.3);flush(g)
  const m=new T.Mesh(new T.BoxGeometry(.2,.02,1.2),tubeMat);m.position.set(.35,2.71,-9.3);g.add(m)
 }
 // 먼지 알갱이(무너진 구간에 몰림)
 const moteGeo=new T.BufferGeometry(),mp=[]
 for(let i=0;i<360;i++){const c=rand()<.6;mp.push((rand()-.5)*2.3,.2+rand()*(c?3.4:2.5),c?-2.8-rand()*5.4:.3-rand()*11.2)}
 moteGeo.setAttribute('position',new T.Float32BufferAttribute(mp,3))
 const motes=new T.Points(moteGeo,new T.PointsMaterial({size:.012,color:0x8f8778,transparent:true,opacity:.4,depthWrite:false}))
 root.add(motes)

 // ================================================================ 공개 정보
 const W=(x,y,z)=>new T.Vector3(x+O.x,y+O.y,z+O.z)
 const toWorld=([x,y,z,n])=>[x+O.x,y+O.y,z+O.z,n]
 const points={};for(const [k,v] of Object.entries(LOCAL))points[k]=toWorld(v)
 const parts={colToWork:hN.g,colToHall:hS.g,debris1:debrisFull,...pick,...recs}
 const interactables=Object.entries(points).map(([key,[x,y,z,name]])=>({key,name,object3D:parts[key],point:[x,y,z],chapter:'s',kind:KIND[key]||'part',...(key==='debris1'?{hold:1400}:{})}))
 const toW=r=>({name:r.name,x0:r.x0+O.x,x1:r.x1+O.x,z0:r.z0+O.z,z1:r.z1+O.z})
 const blockers=BLOCK.map(toW)
 function walkable(s={}){return (s.flags?.debris1?[WALK_N,WALK_S]:[WALK_N]).map(toW)}
 const arrival={
  workroom:{pos:W(0,1.6,-.25),yaw:0},          // 작업실 해치로 들어옴: 북쪽 끝에서 남쪽(−z)을 본다
  corridor:{pos:W(0,1.6,-10.55),yaw:Math.PI}   // 중앙 통로에서 들어옴: 남쪽 끝에서 북쪽(+z)을 본다
 }

 // ================================================================ 상태 반영
 const self={}
 const pokes=new Map(),base=new Map()
 for(const [k,o] of Object.entries(parts))base.set(k,o.position.clone())
 let flick=1,spark=0,sparkT=1.5,tube=0,clear=0
 const wp=new T.Vector3()
 function update(dt,time,s={},opts={}){
  const f=s.flags||{}
  const visible=opts.visible??true,inZone=visible&&(opts.inZone??true)
  root.visible=inZone
  if(!inZone){if(amb.active===AMB)amb.active=null;rig.release(self);return}
  dt=Math.min(dt,.1)
  amb.active=AMB;rig.claim(self)
  // 줍거나 치운 것 감추기
  for(const k of Object.keys(pick))pick[k].visible=!f[k]
  debrisFull.visible=!f.debris1;debrisDone.visible=!!f.debris1
  // 잔해 치우는 중: 덩어리가 들썩인다
  clear=damp(clear,opts.clearing||0,10,dt)
  const shake=clear>.01&&!f.debris1?clear*.012:0
  debrisFull.position.set(Math.sin(time*41)*shake,Math.abs(Math.sin(time*23))*shake*.5,Math.sin(time*37)*shake)
  // 해치 표시등: 작업실 쪽은 호박색, 통로 쪽은 잔해를 치운 뒤 초록
  hN.lamp.material.color.setHex(0xffa040).multiplyScalar(.4+.3*Math.sin(time*2)**2)
  hS.lamp.material.color.setHex(f.debris1?0x40ff70:0xff3010).multiplyScalar(.5+.3*Math.sin(time*2.4)**2)
  const [flash,L1,L2,L3]=[rig.flash,...rig.lamps]
  // 붉은 비상등: 낡아서 자주 더듬는다
  const fl=(time%6.3)<.4&&Math.sin(time*53)>0?.15:(time%17)<.1?0:1
  flick=damp(flick,fl,20,dt)
  L1.color.setHex(0xff2a12);L1.distance=7;L1.decay=1.6;L1.position.copy(W(-.85,2.3,-1.6));L1.intensity=2.2*flick
  emerSp.material.opacity=.8*flick;emerMat.color.setHex(0x200303).lerp(new T.Color(0xff2a12),flick)
  // 불꽃: 몇 초마다 튀고 사이에는 희미한 주황 불씨
  if((sparkT-=dt)<=0){sparkT=1.2+rand()*3.5;spark=1
   for(let i=0;i<SN;i++)if(sparkLife[i]<=0&&rand()<.7){sparkLife[i]=.4+rand()*.6;sparkPos.set([SPARK_AT.x,SPARK_AT.y,SPARK_AT.z],i*3);sparkVel.set([(rand()-.5)*1.4,rand()*.8,(rand()-.5)*1.4],i*3)}}
  spark=Math.max(0,spark-dt*5)
  for(let i=0;i<SN;i++){if(sparkLife[i]>0){sparkLife[i]-=dt;sparkVel[i*3+1]-=9.8*dt;for(let a=0;a<3;a++)sparkPos[i*3+a]+=sparkVel[i*3+a]*dt;if(sparkPos[i*3+1]<.02){sparkPos[i*3+1]=.02;sparkVel[i*3+1]*=-.3}}else sparkPos[i*3+1]=-50}
  sparkGeo.attributes.position.needsUpdate=true
  L2.color.setHex(0xff9a48);L2.distance=5.5;L2.decay=1.7;L2.position.copy(W(-.1,2.2,-7.1))
  L2.intensity=1.5+.4*Math.sin(time*7)*Math.sin(time*3.1)+spark*7*(.6+.4*Math.sin(time*90))
  sparkSp.material.opacity=.25+spark*.9;sparkSp.scale.setScalar(.2+spark*.4)
  // 형광관: 늘 어둡게 켜져 있다가 가끔 떨림
  const tf=(time%8.9)<.3?(Math.sin(time*80)>.3?1:.1):1
  tube=damp(tube,tf,25,dt)
  L3.color.setHex(0xb8d4e6);L3.distance=6.5;L3.decay=1.5;L3.position.copy(W(.35,2.5,-9.3));L3.intensity=1.4*tube
  tubeMat.color.setHex(0x101414).lerp(new T.Color(0x9ab8c0),tube*.8)
  // 손전등 + 줍는 물건 반짝임
  aimFlash(flash,dt,time,opts)
  for(const [k,sp] of Object.entries(glints)){if(f[k]){sp.material.opacity=0;continue}
   sp.getWorldPosition(wp);sp.material.opacity=damp(sp.material.opacity,litBy(flash,wp)*(.35+.25*Math.sin(time*3+wp.z)),8,dt)}
  motes.position.y=Math.sin(time*.13)*.08
  // 찌르기 반응
  for(const [k,o] of Object.entries(parts)){if(k==='debris1')continue;const b=base.get(k),w=wobble(k,time);o.position.set(b.x+w*.006,b.y+Math.abs(w)*.003,b.z)}
 }
 function wobble(key,time){const p=pokes.get(key);if(!p)return 0;const t=time-p.t;if(t>1.5||t<0){pokes.delete(key);return 0}return p.a*Math.exp(-t*4)*Math.sin(t*38)}
 function poke(key,time,amount=1){pokes.set(key,{t:time,a:amount})}

 return {root,O,points,interactables,walkable,blockers,arrival,update,poke,lights:rig}
}
