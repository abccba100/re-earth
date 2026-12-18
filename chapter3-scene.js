import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {weather} from './weather.js'

// 3장 「첫 번째 나무」 구역: 중앙 통로 · 동면실 · EVO 본체 · 생명 유지실 · 기밀문 (chapter3.md 4절)
// 작업실·온실과 겹치지 않게 세계 좌표 O=(−40,0,0)에 따로 짓는다. 아래 좌표는 모두 O 기준 지역 좌표.
// 작업실 서쪽 벽 정비 해치만 세계 좌표로 작업실 안에 붙는다(모든 장에서 보이고, 조준은 chapter:3일 때만).
//
// createChapter3Scene(scene) -> {
//  root, O, points3, interactables, walkable(state), blockers, arrival, update(dt,time,state,opts), poke(key,time,amount),
//  setDoor(open01|null), flashlight, capsules, ambience
// }
// state.c3 = {hatch,lights,caplog,tried,evo,power,lifeopen,filter,gen,plant3,order,sprout,done,
//             circuits:{cap7,lamps:30|15|0,hall,memA,memB,memC}}  (true = 전원 들어옴)
// opts = {visible, inZone, growth(0~1 느티나무 싹), viewer(Vector3), viewDir(Vector3)|camera, flashlight(bool), ambience(기본 true)}

export const O3=new T.Vector3(-40,0,0)
// 작업실 서쪽 벽 해치: 벽 면 x≈−5.93. z는 CRYO/07 캐비닛(z 0.96~3.04)과 기둥(z 5.8) 사이 빈 벽
const HATCH_Z=4.3,WALL_X=-5.93

// 조준 지점(지역 좌표)
const LOCAL={
 hatchB:[0,1.3,.45,'정비 해치'],
 breaker:[1.15,1.45,-1.6,'비상등 차단기'],
 caplog:[-3.8,1.35,-11.2,'캡슐 기록 단말기'],
 lifedoor:[-1.15,1.4,-16.5,'생명 유지실 문'],
 evo:[1.9,1.5,-13.8,'EVO 본체'],
 panel:[1.15,1.45,-10,'배전반'],
 locker:[-6.7,1.3,-15.2,'보관함'],
 generator:[-5.4,1.3,-19.0,'산소 발생기'],
 nursery:[-4.2,1.0,-19.6,'육묘 상자'],
 desk:[-2.2,.95,-20.3,'책상 위 서류'],
 airlock:[0,1.5,-23.6,'기밀문'],
 suits:[.9,1.5,-22.6,'방호복 걸이']
}
// 동면 캡슐 11기(07은 빈 자리). A줄은 앞에서 안쪽으로 01~06,
// B줄은 앞에서 08·09·10, 07 빈 자리 다음이 12·11 — 12번 배선영의 쪽지대로 07 옆으로 옮겨진 흔적
export const CAPSULES=[
 {no:'01',name:'박영진',job:'토양 미생물',off:'2219.08.11',note:'깨우면 흙부터 보여 줘. 냄새로 안다',x:-6.3,z:-3.4},
 {no:'02',name:'오미란',job:'의사',off:'2226.02.03',note:'혈압약 C-2 서랍. 나 말고 다른 사람 거',x:-6.3,z:-4.84},
 {no:'03',name:'이재석',job:'전기 정비',off:'2231.11.19',note:'3번 배전반 퓨즈 규격 틀림. 고쳐 놓을 것',x:-6.3,z:-6.28},
 {no:'04',name:'정다온',job:'수문학',off:'2238.05.27',note:'강이 돌아오면 제일 먼저 깨워 주세요',x:-6.3,z:-7.72},
 {no:'05',name:'최서윤',job:'유전체 보존',off:'2244.09.02',note:'샘플 목록 원본은 내 사물함',x:-6.3,z:-9.16},
 {no:'06',name:'김태오',job:'조리',off:'2251.12.24',note:'첫 끼는 내가 한다. 약속',x:-6.3,z:-10.6},
 {no:'08',name:'윤하람',job:'기상 관측',off:'2259.03.14',note:'하늘 색 기록해 둘 것. 매일',x:-2.4,z:-3.4},
 {no:'09',name:'문지수',job:'곤충학',off:'2266.07.30',note:'벌이 없으면 해바라기는 씨를 못 맺어요',x:-2.4,z:-4.6},
 {no:'10',name:'강보리',job:'학생, 17세',off:'2273.10.08',note:'유나야 내 만화책 너 가져',x:-2.4,z:-5.8},
 {no:'12',name:'배선영',job:'식물 병리',off:'2296.04.17',note:'07 옆으로 옮겨 줘. 혼자 두지 말고',x:-2.4,z:-9.4},
 {no:'11',name:'서은호',job:'건축',off:'2281.01.16',note:'온실 유리 규격표 2부 복사함',x:-2.4,z:-10.6}
]
const BAY07={x:-2.4,z:-8.2}
// 걷는 범위(지역 좌표, chapter3.md 4절 표)
const WALK=[
 {name:'통로',x0:-.95,x1:.95,z0:-23.2,z1:.2},
 {name:'동면실 입구',x0:-3.3,x1:-.95,z0:-7.5,z1:-6.5},
 {name:'동면실 복도',x0:-5.3,x1:-3.3,z0:-11,z1:-3},
 {name:'EVO 벽감',x0:.95,x1:1.9,z0:-14.6,z1:-13}
]
const WALK_LIFE=[
 {name:'유지실 문',x0:-1.5,x1:-.95,z0:-17,z1:-16},
 {name:'유지실',x0:-6.4,x1:-1.5,z0:-20.6,z1:-14.6}
]

// 생명 유지실 안 막힌 자리(지역 좌표): nav가 walkable에서 뺀다. 발 둘레 여유 0.05
const BLOCK=[
 {name:'산소 발생기',x0:-6.2,x1:-4.62,z0:-20.2,z1:-18.6},
 {name:'육묘 상자',x0:-4.7,x1:-3.7,z0:-19.93,z1:-19.27},
 {name:'책상',x0:-2.83,x1:-1.57,z0:-20.98,z1:-20.26},
 {name:'의자',x0:-2.7,x1:-1.95,z0:-20.2,z1:-19.6},
 {name:'소화기',x0:-1.75,x1:-1.45,z0:-15.7,z1:-15.4}
]
// 정비고 창고 문 자리(통로 서쪽 벽, 기밀문 옆): 문짝은 zone-storage.js가 짓고, 여기선 바닥 배관만 비켜 준다
const STORE_Z=-21.6
const damp=(a,b,k,dt)=>T.MathUtils.damp(a,b,k,dt)
const clamp01=x=>x<0?0:x>1?1:x
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x)}
const KO='"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
const STENCIL='"DIN Condensed","Arial Narrow","Apple SD Gothic Neo","Malgun Gothic",sans-serif'

export function createChapter3Scene(scene){
 const O=O3.clone()
 const root=new T.Group();root.name='Chapter3';root.position.copy(O);scene.add(root)
 // 작업실 해치는 구역 밖(작업실)에 있으므로 따로 둔다
 const hatchRoot=new T.Group();hatchRoot.name='Chapter3Hatch';scene.add(hatchRoot)
 // 구역 조명: root를 숨겨도 광원 수가 바뀌지 않게(전체 셰이더 재컴파일 방지) 따로 두고 세기만 0으로 내린다
 const rig=new T.Group();rig.name='Chapter3Lights';scene.add(rig)
 let seed=2296
 const rand=()=>(seed=seed*16807%2147483647)/2147483647

 // ---------------------------------------------------------------- 재질
 const loader=new T.TextureLoader(),photos={}
 const photo=n=>photos[n]??=loader.load('/tex/'+n+'.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4})
 const mats=new Map()
 const paint=(hex,{rough=.62,metal=.2,map=null,amount=.85,fade=.4}={})=>{
  const k=[hex,rough,metal,map,amount,fade].join()
  if(!mats.has(k))mats.set(k,weather(new T.MeshStandardMaterial({color:hex,roughness:rough,metalness:metal,map:map&&photo(map)}),{amount,fade}))
  return mats.get(k)
 }
 const basic=hex=>new T.MeshBasicMaterial({color:hex})
 const wallM=paint(0x8a877a,{map:'wall',rough:.8,metal:.1,amount:.8,fade:.35}),wallD=paint(0x4a4c46,{map:'wall',rough:.75,metal:.2,amount:.9})
 const concrete=paint(0x77736a,{map:'concrete',rough:.9,metal:.02,amount:.7}),ceilM=paint(0x3f3e3a,{map:'concrete',rough:.95,metal:.02,amount:.6})
 const deck=paint(0x5b6162,{map:'floor',rough:.7,metal:.25,amount:.7}),floorC=paint(0x56544d,{map:'concrete',rough:.85,metal:.05,amount:.8})
 const iron=paint(0x3a3f3d,{metal:.4}),ironD=paint(0x1e2224,{metal:.35}),rust=paint(0x5e3422,{rough:.88,metal:.15}),steel=paint(0x6f7471,{rough:.45,metal:.55})
 const brass=paint(0x7d6a3e,{rough:.4,metal:.65,amount:.6}),rubber=paint(0x141617,{rough:.92,metal:0,amount:.3}),red=paint(0x7a2f22,{rough:.7,metal:.2})
 const orange=paint(0xa4542a,{rough:.65,metal:.2}),cream=paint(0xa69d86,{rough:.6,metal:.15,amount:.9}),olive=paint(0x5a6150,{rough:.6,metal:.3})
 const foam=paint(0x70695a,{rough:.95,metal:0,amount:1}),suitM=paint(0x6b5320,{rough:.95,metal:0,amount:1,fade:.15}),paper=paint(0xc9bfa4,{rough:.95,metal:0,amount:.35})
 const yellow=paint(0x9a7c30,{rough:.7,metal:.2}),wood=paint(0x4e3b2a,{rough:.85,metal:0,amount:.4}),plastic=paint(0x23272a,{rough:.7,metal:0,amount:.4})
 const tray=paint(0x2d3a35,{rough:.6,metal:.3})
 const voidM=basic(0x020202)

 // 캔버스 텍스처
 function canvas(w,h,draw,{repeat=false}={}){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const c=cv.getContext('2d');draw(c,w,h)
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  t.userData={c,cv};return t
 }
 function stains(c,w,h,n,color,size=.12){for(let i=0;i<n;i++){const r=rand()**2*w*size+2;const g=c.createRadialGradient(0,0,0,0,0,r);c.save();c.translate(rand()*w,rand()*h);g.addColorStop(0,color);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()}}
 function specks(c,w,h,n){for(let i=0;i<n;i++){c.fillStyle=rand()<.55?`rgba(20,16,12,${.05+rand()*.15})`:`rgba(220,205,170,${.03+rand()*.07})`;c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*2)}}
 // 닳은 스텐실 글씨(투명 바탕)
 function wear(c,w,h,n=400){c.globalCompositeOperation='destination-out';for(let i=0;i<n;i++){c.fillStyle=`rgba(0,0,0,${rand()*.7})`;const s=1+rand()*5;c.fillRect(rand()*w,rand()*h,s,s*(.5+rand()))}
  for(let i=0;i<6;i++){c.fillStyle='rgba(0,0,0,.5)';c.fillRect(rand()*w,rand()*h,rand()*w*.3,1+rand()*2)}c.globalCompositeOperation='source-over'}
 function stencilTex(lines,{w=1024,h=256,color='rgba(214,200,164,.78)',bar=null,align='left'}={}){
  return canvas(w,h,(c)=>{
   if(bar){c.fillStyle=bar;c.fillRect(0,0,w,h)}
   c.fillStyle=color;c.textBaseline='middle';c.textAlign=align
   let y=0;const total=lines.reduce((a,l)=>a+l[1],0)
   for(const [text,size,font] of lines){const px=h*size/total*.86;c.font=`bold ${px}px ${font||STENCIL}`;y+=h*size/total;c.fillText(text,align==='center'?w/2:align==='right'?w-20:20,y-h*size/total/2,w-40)}
   // 흘러내린 페인트
   for(let i=0;i<5;i++){const x=40+rand()*(w-80),l=10+rand()*30;c.fillRect(x,h*.62,2,l)}
   wear(c,w,h,Math.round(w*h/700))
  })
 }
 const decal=(tex,{rough=.9,emissive=false,transparent=true,opacity=1}={})=>emissive
  ?new T.MeshBasicMaterial({map:tex,transparent,opacity,depthWrite:!transparent})
  :new T.MeshStandardMaterial({map:tex,transparent,opacity,roughness:rough,metalness:0,alphaTest:transparent?.03:0,depthWrite:!transparent,polygonOffset:true,polygonOffsetFactor:-2})
 // 바랜 노랑·검정 사선 띠
 const hazardTex=(aspect=4)=>canvas(512,Math.max(16,Math.round(512/aspect)),(c,w,h)=>{
  c.fillStyle='#1b1915';c.fillRect(0,0,w,h)
  c.fillStyle='#9a7633';const s=Math.max(h,40);for(let x=-s;x<w+s;x+=s*1.4){c.beginPath();c.moveTo(x,h);c.lineTo(x+s*.7,h);c.lineTo(x+s*.7+h,0);c.lineTo(x+h,0);c.fill()}
  stains(c,w,h,40,'rgba(18,15,11,.6)',.06);specks(c,w,h,1200)
  for(let i=0;i<10;i++){const x=rand()*w,gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(95,45,20,.5)');gr.addColorStop(1,'rgba(95,45,20,0)');c.fillStyle=gr;c.fillRect(x,0,2+rand()*4,h)}
 },{repeat:true})

 // ---------------------------------------------------------------- 묶음 그리기(c2와 같은 방식: 재질별로 합쳐 한 메시)
 const tmp=new T.Object3D(),list=new Map()
 function add(geo,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(1,1,1);tmp.updateMatrix()
  geo.applyMatrix4(tmp.matrix)
  if(!list.has(m))list.set(m,[]);list.get(m).push(geo)
 }
 const box=(m,x,y,z,w,h,d,rx,ry,rz)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,rx,ry,rz)
 const rbox=(m,x,y,z,w,h,d,r=.03,rx,ry,rz)=>add(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,rx,ry,rz)
 const cyl=(m,x,y,z,r,h,rx,ry,rz,seg=14,rt=r)=>add(new T.CylinderGeometry(rt,r,h,seg),m,x,y,z,rx,ry,rz)
 const quad=(m,x,y,z,w,h,rx,ry,rz)=>add(new T.PlaneGeometry(w,h),m,x,y,z,rx,ry,rz)
 function pipe(m,a,b,r,seg=12){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),len=A.distanceTo(B)
  const g=new T.CylinderGeometry(r,r,len,seg)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()))
  g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2)
  if(!list.has(m))list.set(m,[]);list.get(m).push(g)
 }
 function hose(m,r,...pts){add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),Math.max(8,pts.length*8),r,6,false),m)}
 // 처진 전선: 두 점 사이 아래로 늘어진 곡선
 function sag(m,r,a,b,drop){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2-drop,(a[2]+b[2])/2];hose(m,r,a,[(a[0]*3+b[0])/4,(a[1]*3+b[1])/4-drop*.75,(a[2]*3+b[2])/4],mid,[(a[0]+b[0]*3)/4,(a[1]+b[1]*3)/4-drop*.75,(a[2]+b[2]*3)/4],b)}
 // 사진 재질을 크기에 맞춰 반복시키는 상자(벽·바닥)
 function slab(m,x0,x1,y0,y1,z0,z1,tile=1.6){
  const w=Math.abs(x1-x0),h=Math.abs(y1-y0),d=Math.abs(z1-z0),g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv
  const ox=rand()*3,oy=rand()*3
  for(let i=0;i<uv.count;i++){const f=Math.floor(i/4),[su,sv]=f<2?[d,h]:f<4?[w,d]:[w,h];uv.setXY(i,uv.getX(i)*su/tile+ox,uv.getY(i)*sv/tile+oy)}
  add(g,m,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
 }
 function flush(target,{shadow=false}={}){
  for(const [m,geos] of list){
   const mixed=geos.some(g=>!g.index)
   const g=mergeGeometries(mixed?geos.map(x=>x.index?x.toNonIndexed():x):geos);geos.forEach(x=>x.dispose())
   const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=shadow;target.add(mesh)
  }
  list.clear();return target
 }
 const group=(name,parent=root)=>{const g=new T.Group();g.name=name;parent.add(g);return g}
 function pivot(parent,x,y,z,build){const p=new T.Group();p.position.set(x,y,z);parent.add(p);build();flush(p);return p}
 // 평면 하나(따로 움직이거나 글씨가 있는 판)
 function plane(parent,mat,w,h,x,y,z,rx=0,ry=0,rz=0){const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');parent.add(m);return m}
 const FACE={px:Math.PI/2,nx:-Math.PI/2,pz:0,nz:Math.PI} // 평면이 바라보는 방향 → ry

 // ================================================================ 1. 껍데기(통로·동면실·유지실·벽감)
 const shell=group('shell')
 {
  // 통로 바닥·천장·벽 (천장 2.8)
  slab(floorC,-1.45,1.45,-.12,0,.85,-24.3,1.4)
  slab(ceilM,-1.45,1.45,2.8,2.95,.85,-24.3,2)
  slab(wallM,1.2,1.45,0,2.8,.85,-12.6);slab(wallM,1.2,1.45,0,2.8,-15,-24.3)
  slab(wallM,1.2,1.45,2.45,2.8,-12.6,-15)
  slab(wallM,-1.45,-1.2,0,2.8,.85,-6.4);slab(wallM,-1.45,-1.2,0,2.8,-7.6,-16);slab(wallM,-1.45,-1.2,0,2.8,-17,-24.3)
  slab(wallM,-1.45,-1.2,2.2,2.8,-6.4,-7.6);slab(wallM,-1.45,-1.2,2.2,2.8,-16,-17)
  slab(wallM,-1.45,1.45,0,2.8,.6,.85);slab(wallM,-1.45,1.45,0,2.8,-23.9,-24.3)
  // 동면실
  slab(deck,-7.45,-1.2,-.12,0,-2.15,-11.85,1.5);slab(ceilM,-7.45,-1.2,2.8,2.95,-2.15,-11.85,2)
  slab(wallM,-7.45,-7.2,0,2.8,-2.15,-11.85);slab(wallM,-7.45,-1.45,0,2.8,-2.15,-2.4);slab(wallM,-7.45,-1.45,0,2.8,-11.6,-11.85)
  // 생명 유지실
  slab(deck,-7.45,-1.2,-.12,0,-13.35,-21.25,1.5);slab(ceilM,-7.45,-1.2,2.8,2.95,-13.35,-21.25,2)
  slab(wallM,-7.45,-7.2,0,2.8,-13.35,-21.25);slab(wallM,-7.45,-1.45,0,2.8,-13.35,-13.6);slab(wallM,-7.45,-1.45,0,2.8,-21,-21.25)
  // EVO 벽감 (천장 2.45)
  slab(deck,1.2,2.85,-.12,0,-12.35,-15.25,1.5);slab(ceilM,1.2,2.85,2.45,2.6,-12.35,-15.25)
  slab(wallD,2.6,2.85,0,2.45,-12.35,-15.25);slab(wallD,1.2,2.85,0,2.45,-12.35,-12.6);slab(wallD,1.2,2.85,0,2.45,-15,-15.25)
  flush(shell)
 }
 // 벽 아랫단(어두운 도장 판) + 바랜 주황 띠 + 세로 보강재 + 천장 들보: 작업실과 같은 말투
 const trim=group('trim')
 {
  const band=(x,z0,z1,side)=>{ // side: 벽면이 바라보는 x 방향 부호
   const xx=x+side*.012
   box(wallD,xx,.45,(z0+z1)/2,.03,.9,Math.abs(z1-z0))
   box(orange,x+side*.03,.93,(z0+z1)/2,.012,.05,Math.abs(z1-z0))
   box(ironD,x+side*.05,.12,(z0+z1)/2,.1,.24,Math.abs(z1-z0)) // 걸레받이 겸 배선 덮개
  }
  for(const [z0,z1] of [[.6,-6.4],[-7.6,-16],[-17,-23.9]])band(-1.2,z0,z1,1)
  for(const [z0,z1] of [[.6,-12.6],[-15,-23.9]])band(1.2,z0,z1,-1)
  // 보강재·들보 (2 m마다)
  for(let z=-.6;z>-23.5;z-=2){
   for(const s of [-1,1]){
    const open=s<0?(z<-6.2&&z>-7.8)||(z<-15.8&&z>-17.2):z<-12.4&&z>-15.2
    if(!open){box(iron,s*1.15,1.4,z,.1,2.8,.16);box(ironD,s*1.1,1.4,z,.02,2.6,.08)}
   }
   box(iron,0,2.74,z,2.4,.12,.16)
  }
  // 동면실·유지실 벽 띠
  for(const [z0,z1] of [[-2.4,-11.6],[-13.6,-21]])band(-7.2,z0,z1,1)
  box(wallD,-4.3,.45,-2.42,5.8,.9,.03);box(wallD,-4.3,.45,-11.58,5.8,.9,.03)
  box(wallD,-4.3,.45,-13.62,5.8,.9,.03);box(wallD,-4.3,.45,-20.98,5.8,.9,.03)
  for(const z of [-2.4,-11.6,-13.6,-21])box(orange,-4.3,.93,z+(z===-2.4||z===-13.6?-.03:.03),5.8,.05,.012)
  // 문틀(동면실 입구, 유지실 문): 줄무늬 기둥
  for(const zc of [-7,-16.5])for(const s of [-1,1]){box(ironD,-1.2,1.1,zc+s*.64,.32,2.2,.1);box(ironD,-1.2,2.24,zc,.32,.1,1.38)}
  flush(trim)
  // 문틀 줄무늬
  const hz=decal(hazardTex(1/8),{transparent:false,rough:.75})
  for(const zc of [-7,-16.5])for(const s of [-1,1])plane(trim,hz,.06,2.1,-1.03,1.06,zc+s*.64,0,FACE.px)
 }

 // 바닥 철망(가운데) + 배수로
 const floorG=group('floor')
 {
  const grate=canvas(256,256,(c,w,h)=>{
   c.fillStyle='#0b0c0c';c.fillRect(0,0,w,h)
   for(let y=0;y<h;y+=16){c.fillStyle='#3c3f3b';c.fillRect(0,y,w,6);c.fillStyle='#6b6e66';c.fillRect(0,y,w,1.5)}
   for(let x=0;x<w;x+=64){c.fillStyle='#2f322f';c.fillRect(x,0,8,h);c.fillStyle='#5a5d57';c.fillRect(x,0,1.5,h)}
   stains(c,w,h,30,'rgba(70,40,20,.5)',.2);specks(c,w,h,900)
  },{repeat:true})
  const gm=new T.MeshStandardMaterial({map:grate,roughness:.55,metalness:.55,bumpMap:grate,bumpScale:.01})
  weather(gm,{amount:.6,fade:.2})
  const g=new T.PlaneGeometry(1.2,24),uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.2/.6,uv.getY(i)*24/.6)
  const m=new T.Mesh(g,gm);m.rotation.x=-Math.PI/2;m.position.set(0,.012,-11.7);m.receiveShadow=true;floorG.add(m)
  // 철망 틀·고정쇠
  for(const s of [-1,1])box(steel,s*.62,.016,-11.7,.05,.03,24)
  for(let z=.4;z>-23.8;z-=1.2)box(iron,0,.018,z,1.24,.022,.05)
  // 배수로 + 바닥 배관
  for(const s of [-1,1]){box(voidM,s*.82,.004,-11.7,.18,.004,24);if(s>0)pipe(rust,[s*1.06,.32,.55],[s*1.06,.32,-23.8],.035,8)}
  // 서쪽 배관은 창고 문 앞에서 바닥 아래로 꺾여 지나간다
  {const a=STORE_Z+.72,b=STORE_Z-.72
   pipe(rust,[-1.06,.32,.55],[-1.06,.32,a],.035,8);hose(rust,.035,[-1.06,.32,a],[-1.06,.2,a-.05],[-1.06,.02,a-.12]);cyl(ironD,-1.06,.01,a-.12,.06,.02)
   hose(rust,.035,[-1.06,.02,b+.12],[-1.06,.2,b+.05],[-1.06,.32,b]);pipe(rust,[-1.06,.32,b],[-1.06,.32,-23.8],.035,8);cyl(ironD,-1.06,.01,b+.12,.06,.02)}
  pipe(iron,[1.0,.48,.55],[1.0,.48,-12.4],.022,8)
  flush(floorG)
 }

 // 천장 배관·전선 받침·꺼진 형광등
 const ceiling=group('ceiling')
 const deadTube=basic(0x1d1f1e)
 {
  const runs=[[-.86,2.6,.1,rust],[-.58,2.66,.055,iron],[.78,2.56,.13,foam],[.46,2.67,.045,brass],[-.32,2.7,.03,steel]]
  for(const [x,y,r,m] of runs){pipe(m,[x,y,.6],[x,y,-23.85],r,12);for(let z=-1.5;z>-23.5;z-=3)cyl(m===foam?tape():iron,x,y,z,r*1.18,.07,Math.PI/2,0,0,12)}
  // 단열재 테이프가 감긴 자리
  function tape(){return paint(0xa89a78,{rough:.9,metal:0,amount:.4})}
  // 걸이쇠
  for(let z=-.7;z>-23.6;z-=1.6){box(ironD,0,2.77,z,2.2,.03,.05);for(const x of [-.86,-.58,.78])box(ironD,x,2.7,z,.02,.16,.02)}
  // 전선 받침 + 처진 전선
  box(steel,.12,2.72,-11.6,.36,.02,24.2);for(const s of [-1,1])box(steel,.12+s*.18,2.74,-11.6,.01,.06,24.2)
  for(let z=.4;z>-23.4;z-=2.2){const d=.05+rand()*.12;sag(rubber,.009,[.05,2.71,z],[.05,2.71,z-2.2],d);if(rand()<.6)sag(red,.007,[.2,2.71,z],[.2,2.71,z-2.2],d*.6+rand()*.05)}
  // 끊겨 늘어진 전선 몇 가닥
  for(const z of [-5.2,-13.9,-20.4])hose(rubber,.008,[.15,2.71,z],[.12,2.4,z-.05],[.18,2.05,z-.02],[.16,1.9,z+.04])
  // 꺼진 형광등(통로 3 m마다)
  for(let z=-1.5;z>-23;z-=3){box(ironD,-.2,2.75,z,.3,.07,1.3);box(deadTube,-.2,2.71,z,.2,.02,1.2)}
  // 동면실·유지실 천장 배관
  for(const x of [-6.9,-4.3]){pipe(iron,[x,2.62,-2.45],[x,2.62,-11.55],.06,10)}
  pipe(rust,[-1.5,2.5,-14.8],[-6.6,2.5,-14.8],.09,12);pipe(steel,[-1.5,2.62,-18],[-5.2,2.62,-18],.05,10)
  for(const z of [-4.5,-8,-11]){box(ironD,-4.3,2.76,z,.32,.07,1.2);box(deadTube,-4.3,2.72,z,.22,.02,1.1)}
  for(const z of [-15.5,-19.5]){box(ironD,-3.2,2.76,z,.32,.07,1.2);box(deadTube,-3.2,2.72,z,.22,.02,1.1)}
  flush(ceiling)
 }

 // 붉은 비상등 갓(벽, 4 m마다): 빛은 rig의 점광원 둘이 맡고, 여기는 빛나는 겉모습만
 const emerMat=new T.MeshBasicMaterial({color:0x200303})
 const emerGlowTex=canvas(64,64,(c,w)=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffffff');g.addColorStop(.3,'#ffffff55');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,w,w)})
 const emerSprite=new T.SpriteMaterial({map:emerGlowTex,color:0xff2a14,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0})
 const emerFixtures=[]
 {
  const g=group('emergency')
  const spots=[[1,-.4],[-1,-4.2],[1,-8.2],[-1,-12.2],[1,-17.4],[-1,-20.2],[1,-23.4],[-1,-23.4]]
  for(const [s,z] of spots){
   const x=s*1.13
   box(ironD,x,2.38,z,.08,.14,.2);cyl(emerMat,x-s*.05,2.36,z,.055,.1,0,0,Math.PI/2,12)
   for(let k=0;k<3;k++)box(steel,x-s*.06,2.36,z-.06+k*.06,.11,.006,.006,0,0,0)
   const sp=new T.Sprite(emerSprite);sp.position.set(x-s*.1,2.36,z);sp.scale.setScalar(.55);g.add(sp);emerFixtures.push(sp)
  }
  // 동면실 안 비상등 둘
  for(const z of [-3,-11.2]){box(ironD,-7.13,2.38,z,.08,.14,.2);cyl(emerMat,-7.08,2.36,z,.055,.1,0,0,Math.PI/2,12);const sp=new T.Sprite(emerSprite);sp.position.set(-7.0,2.36,z);sp.scale.setScalar(.5);g.add(sp);emerFixtures.push(sp)}
  flush(g)
 }

 // 벽 스텐실 표지
 const signs=group('signs')
 {
  const S=(lines,w,h,x,y,z,face,opt)=>plane(signs,decal(stencilTex(lines,{w:1024,h:Math.max(64,Math.round(1024*h/w)),...opt})),w,h,x,y,z,0,FACE[face])
  S([['CRYO BAY',3],['동면실 · 캡슐 01–12',2,KO]],1.3,.42,-1.185,2.52,-7,'px',{})
  S([['LIFE SUPPORT',3],['생명 유지실',2,KO]],1.2,.4,-1.185,2.52,-16.5,'px',{})
  S([['EVO · CORE 07',3],['시설 관리 본체 — 접근 주의',2,KO]],1.5,.3,1.19,2.62,-13.8,'nx',{})
  S([['B-07  중앙 통로',2,KO],['MAIN CORRIDOR',2]],1.4,.32,-1.18,1.55,-2.6,'px',{})
  S([['← 동면실  CRYO',2,KO]],1.0,.18,1.18,1.25,-5.5,'nx',{})
  S([['생명 유지실 · 기밀문 →',2,KO]],1.2,.18,1.18,1.25,-6.2,'nx',{})
  S([['AIRLOCK 07',3],['외기 차단 구역 · 방호복 착용',2,KO]],1.5,.27,0,2.63,-23.88,'pz',{align:'center'})
  S([['MAINT. HATCH 07-W',3],['정비 해치 → 재배 작업실',2,KO]],1.2,.3,0,2.28,.59,'nz',{align:'center'})
  S([['CRYO BAY',3],['동면실',2,KO]],1.6,.5,-4.3,2.2,-2.43,'nz',{align:'center'})
  S([['O₂ GENERATOR',3],['산소 발생기 · 화기 엄금',2,KO]],1.4,.36,-7.18,2.3,-19.3,'px',{})
  S([['A',1]],.28,.28,-7.18,1.75,-7,'px',{color:'rgba(200,190,160,.5)'})
  S([['B',1]],.28,.28,-1.47,1.75,-4.5,'nx',{color:'rgba(200,190,160,.5)'})
 }

 // ================================================================ 2. 동면실 캡슐 11기 + 빈 07
 const frostTex=canvas(512,256,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#8f9a98');g.addColorStop(.5,'#b9c2bf');g.addColorStop(1,'#8a9391');c.fillStyle=g;c.fillRect(0,0,w,h)
  stains(c,w,h,60,'rgba(255,255,255,.18)',.15);stains(c,w,h,40,'rgba(40,50,50,.25)',.12)
  // 맺힌 물방울
  for(let i=0;i<900;i++){const x=rand()*w,y=rand()*h,r=rand()**3*4+.6;c.fillStyle=`rgba(255,255,255,${.15+rand()*.3})`;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.fillStyle='rgba(30,40,40,.25)';c.beginPath();c.arc(x+r*.3,y+r*.4,r*.6,0,7);c.fill()}
  // 흘러내린 자국
  for(let i=0;i<50;i++){const x=rand()*w,y=rand()*h*.5,l=rand()*h*.6,gr=c.createLinearGradient(0,y,0,y+l);gr.addColorStop(0,'rgba(60,70,70,.35)');gr.addColorStop(1,'rgba(60,70,70,0)');c.fillStyle=gr;c.fillRect(x,y,1+rand()*2.5,l)}
  // 먼지
  stains(c,w,h,30,'rgba(90,75,55,.35)',.2);specks(c,w,h,1500)
 })
 const lidM=new T.MeshStandardMaterial({map:frostTex,color:0xaeb6b3,roughness:.28,metalness:.08});weather(lidM,{amount:.45,fade:.2})
 const podShell=paint(0x8c8b80,{rough:.55,metal:.25,amount:.9,fade:.45}),podDark=paint(0x2a2e2e,{rough:.6,metal:.35})
 const deadLed=basic(0x2a0705),deadScreen=new T.MeshStandardMaterial({color:0x050807,roughness:.15,metalness:.4})
 const plates={},plateGroups=[]
 const cryo=group('cryo')
 function nameplateTex(cap){
  return canvas(320,200,(c,w,h)=>{
   c.fillStyle='#5f625b';c.fillRect(0,0,w,h);specks(c,w,h,1400);stains(c,w,h,10,'rgba(90,45,20,.55)',.18)
   c.fillStyle='#1c1d1a';c.fillRect(10,10,w-20,h-20);c.fillStyle='#bfb59a';c.fillRect(14,14,w-28,h-28)
   specks(c,w,h,500);stains(c,w,h,6,'rgba(80,60,30,.4)',.2)
   c.fillStyle='#1f1c17';c.textBaseline='alphabetic';c.font=`bold 62px ${STENCIL}`;c.fillText(cap.no,26,82)
   c.font=`bold 34px ${KO}`;c.fillText(cap.name,118,62)
   c.font=`22px ${KO}`;c.fillText(cap.job,120,92)
   c.fillStyle='#6b1d12';c.fillRect(24,112,w-48,3)
   c.fillStyle='#1f1c17';c.font=`20px ${KO}`;c.fillText('전원 차단',28,146);c.font=`bold 24px monospace`;c.fillText(cap.off,140,147)
   c.font=`16px monospace`;c.fillStyle='#3d3a33';c.fillText('EXEC · EVO / BUNKER 07',28,176)
   // 나사
   for(const [x,y] of [[22,22],[w-22,22],[22,h-22],[w-22,h-22]]){const g=c.createRadialGradient(x-1,y-1,0,x,y,6);g.addColorStop(0,'#c9c0aa');g.addColorStop(1,'#3a372f');c.fillStyle=g;c.beginPath();c.arc(x,y,5,0,7);c.fill()}
  })
 }
 const noteTex=canvas(128,96,(c,w,h)=>{c.fillStyle='#cfc4a3';c.fillRect(0,0,w,h);stains(c,w,h,8,'rgba(110,80,40,.45)',.3)
  c.strokeStyle='rgba(30,30,60,.75)';c.lineWidth=1.4;for(let k=0;k<4;k++){c.beginPath();let x=10;c.moveTo(x,24+k*18);while(x<w-14){x+=4+rand()*6;c.lineTo(x,24+k*18+(rand()-.5)*4)}c.stroke()}
  c.fillStyle='rgba(200,190,150,.7)';c.fillRect(w/2-20,0,40,10)})
 const noteM=decal(noteTex,{transparent:false})
 function capsule(cap){
  const head=cap.x<-4?1:-1 // 머리(이름판) 쪽 x 방향: 복도 쪽
  const cx=cap.x,cz=cap.z // 몸체는 동면실 전체를 한 번에 합쳐 그린다(그리기 호출 절약)
  const L=1.62,hx=cx+head*(L/2+.07) // 머리 기둥 위치
  // 받침
  rbox(podDark,cx-head*.06,.17,cz,L-.1,.34,.62,.03)
  for(const s of [-1,1])box(ironD,cx-head*.06,.02,cz+s*.28,L,.04,.06)
  // 몸통 통(욕조형)
  rbox(podShell,cx-head*.04,.5,cz,L,.34,.84,.08)
  box(ironD,cx-head*.04,.68,cz,L-.04,.03,.86) // 뚜껑 밀폐 고무
  // 서리 낀 뚜껑(반원통, 축 x)
  add(new T.CylinderGeometry(.4,.4,L-.12,24,1,false,Math.PI,Math.PI),lidM,cx-head*.04,.69,cz,0,0,-Math.PI/2)
  // 뚜껑 경첩·잠금 걸쇠
  for(const t of [-.5,0,.5]){box(steel,cx-head*.04+t*L*.8,.71,cz+.42,.08,.05,.03);box(steel,cx-head*.04+t*L*.8,.71,cz-.42,.06,.04,.03)}
  // 발치 냉각 배관
  const fx=cx-head*(L/2+.02)
  pipe(rust,[fx,.4,cz-.2],[fx,.4,cz+.2],.03,8)
  hose(rubber,.022,[fx,.42,cz+.18],[fx-head*.15,.3,cz+.3],[fx-head*.2,.05,cz+.36])
  hose(rubber,.018,[fx,.38,cz-.18],[fx-head*.12,.22,cz-.32],[fx-head*.16,.03,cz-.4])
  // 머리 기둥(계기판)
  rbox(podDark,hx,.6,cz,.14,1.2,.56,.03)
  box(deadScreen,hx+head*.072,1.0,cz+.09,.004,.14,.2)
  for(let k=0;k<4;k++)box(deadLed,hx+head*.072,.86,cz-.18+k*.04,.006,.018,.018)
  box(steel,hx+head*.072,.64,cz,.006,.02,.44)
  // 천장에서 내려오는 굵은 관
  hose(iron,.035,[hx,1.2,cz-.15],[hx,1.6,cz-.15],[hx-head*.1,2.3,cz-.2],[hx-head*.1,2.62,cz-.3])
  // 이름판(조준 대상) + 쪽지
  const pg=group('plate'+cap.no,cryo)
  const tex=nameplateTex(cap)
  plane(pg,new T.MeshStandardMaterial({map:tex,roughness:.55,metalness:.3}),.3,.19,hx+head*.073,.74,cz-.1,-.0,head>0?FACE.px:FACE.nx)
  const nt=plane(pg,noteM,.1,.075,hx+head*.073,.98,cz+.17,0,head>0?FACE.px:FACE.nx,(rand()-.5)*.3)
  nt.position.x+=head*.002
  plates['plate'+cap.no]={group:pg,point:[hx+head*.09,.85,cz-.05],cap}
  plateGroups.push(pg)
 }
 CAPSULES.forEach(capsule);flush(cryo)
 // 빈 07 자리: 받침, 잘린 배관, 꼬리표, 끌린 자국
 const bay07=group('bay07',cryo)
 {
  const {x,z}=BAY07
  rbox(podDark,x,.12,z,1.5,.24,.62,.03)
  for(const s of [-1,1])box(ironD,x,.02,z+s*.28,1.62,.04,.06)
  // 잘린 관: 끝이 비스듬히 잘린 짧은 관들
  for(const [dx,dz,r,h] of [[-.4,.12,.04,.32],[-.25,-.14,.03,.26],[.35,.05,.05,.22],[.55,-.12,.025,.4]]){
   cyl(rust,x+dx,.24+h/2,z+dz,r,h,(rand()-.5)*.2,0,(rand()-.5)*.2,10)
   cyl(voidM,x+dx,.24+h+.001,z+dz,r*.7,.004,0,0,0,10)
  }
  hose(rubber,.02,[x-.75,.26,z],[x-.9,.2,z+.2],[x-.95,.02,z+.45],[x-.6,.015,z+.7])
  // 천장에서 내려오다 잘린 관
  hose(iron,.035,[x-.88,2.62,z-.3],[x-.88,2.2,z-.15],[x-.9,1.75,z-.1])
  cyl(voidM,x-.9,1.745,z-.1,.026,.004)
  box(cream,x-.88,.25,z+.31,.5,.02,.002) // 받침 옆 번호 띠
  flush(bay07)
  // 꼬리표: 잘린 관에 철사로 매단 종이
  const tag=canvas(160,220,(c,w,h)=>{c.fillStyle='#b8a57c';c.fillRect(0,0,w,h);stains(c,w,h,12,'rgba(90,60,30,.5)',.3)
   c.fillStyle='#8a2a1c';c.fillRect(0,26,w,40);c.fillStyle='#ecdcb6';c.font=`bold 26px ${KO}`;c.fillText('이송 07',22,56)
   c.fillStyle='#231f18';c.font=`20px ${KO}`;c.fillText('재배 작업실',16,100);c.font='bold 22px monospace';c.fillText('2296.04.18',14,132)
   c.font=`16px ${KO}`;c.fillText('— EVO',16,168);c.beginPath();c.arc(w/2,13,7,0,7);c.fill()})
  const t=plane(bay07,decal(tag,{transparent:false}),.09,.124,x+.55-.035,.5,z-.12,0,FACE.nx,.1)
  hose(steel,.0012,[x+.55,.64,z-.12],[x+.53,.6,z-.12],[x+.52,.565,z-.12]);flush(bay07)
  const scrape=canvas(256,64,(c,w,h)=>{for(let i=0;i<30;i++){c.strokeStyle=`rgba(0,0,0,${.15+rand()*.3})`;c.lineWidth=1+rand()*3;c.beginPath();const y=8+rand()*48;c.moveTo(0,y);c.lineTo(w,y+(rand()-.5)*10);c.stroke()}})
  plane(bay07,new T.MeshBasicMaterial({map:scrape,transparent:true,opacity:.6,depthWrite:false}),2.2,.5,x-1.1,.006,z,-Math.PI/2,0,0)
  void t
 }
 // 캡슐 기록 단말기 (안쪽 끝 벽, 통로를 바라봄 +z)
 const caplogG=group('caplog')
 const logTex=canvas(512,384,()=>{})
 function drawLog(t,read){
  const {c,cv}=logTex.userData,w=cv.width,h=cv.height
  c.fillStyle='#020604';c.fillRect(0,0,w,h)
  c.font='bold 17px monospace';c.fillStyle='#62d39a';c.fillText('CRYO LOG · BUNKER 07',18,28);c.fillStyle='#2f6b4c';c.fillRect(18,36,w-36,2)
  const rows=[['01','2219.08.11'],['02','2226.02.03'],['03','2231.11.19'],['04','2238.05.27'],['05','2244.09.02'],['06','2251.12.24'],['07',null],['08','2259.03.14'],['09','2266.07.30'],['10','2273.10.08'],['11','2281.01.16'],['12','2296.04.17']]
  c.font=`15px ${KO}`
  rows.forEach(([n,d],i)=>{const y=62+i*25
   if(d){c.fillStyle='#3e8f68';c.fillText(n+'  전원 차단 · 실행 EVO · '+d,22,y)}
   else{c.fillStyle='#b5f0c8';c.fillText(n+'  유지 → 2296.04.18 이송 → 2314.04.17 해제',22,y)}
  })
  if((t*1.6|0)%2){c.fillStyle='#62d39a';c.fillRect(22,62+12*25-12,9,14)}
  // 주사선
  c.fillStyle='rgba(0,0,0,.28)';for(let y=0;y<h;y+=3)c.fillRect(0,y,w,1)
  c.fillStyle=read?'rgba(0,0,0,0)':'rgba(0,0,0,.25)';c.fillRect(0,0,w,h)
  logTex.needsUpdate=true
 }
 drawLog(0,false)
 const logScreen=new T.MeshBasicMaterial({map:logTex,color:0x8fae9a})
 {
  const x=-3.8,z=-11.6
  rbox(iron,x,1.35,z+.12,.78,.62,.2,.03)
  box(ironD,x,1.38,z+.225,.62,.42,.02)
  box(iron,x,.98,z+.3,.7,.04,.3,-.25) // 자판 받침
  for(let i=0;i<4;i++)for(let j=0;j<10;j++)box(plastic,x-.27+j*.06,.995+i*.012,z+.2+i*.05,.045,.015,.04,-.25)
  pipe(iron,[x+.3,1.66,z+.08],[x+.3,2.7,z+.08],.03,8);pipe(rubber,[x-.3,1.66,z+.06],[x-.3,2.7,z+.06],.015,6)
  box(ironD,x,.5,z+.06,.12,1,.08)
  flush(caplogG)
  const s=plane(caplogG,logScreen,.58,.4,x,1.38,z+.237);s.name='caplogScreen'
  const glass=new T.MeshStandardMaterial({map:photo('grime'),color:0x9fb0a8,transparent:true,opacity:.1,roughness:.45,metalness:.1,depthWrite:false})
  plane(caplogG,glass,.6,.42,x,1.38,z+.242)
 }

 // ================================================================ 3. 통로 장비: 비상등 차단기, 배전반, 정비 해치(통로 쪽)
 const breakerG=group('breaker')
 let breakerLever,breakerLed
 {
  const x=1.2,z=-1.6
  rbox(olive,x-.07,1.45,z,.14,.46,.34,.02)
  box(ironD,x-.145,1.45,z,.01,.36,.24)
  pipe(iron,[x-.07,1.68,z],[x-.07,2.7,z],.025,8)
  flush(breakerG)
  breakerLever=pivot(breakerG,x-.15,1.42,z,()=>{box(ironD,0,0,0,.04,.06,.08);box(red,-.1,0,0,.2,.03,.03);box(rubber,-.21,0,0,.05,.05,.12)})
  breakerLed=plane(breakerG,new T.MeshBasicMaterial({color:0x3a0806}),.025,.025,x-.152,1.62,z+.09,0,FACE.nx)
  plane(breakerG,decal(stencilTex([['비상등 EMERGENCY LIGHT',2,KO],['8 W · HALL-E',2]],{w:512,h:128,color:'rgba(230,220,190,.85)',bar:'#2a2c27'}),{transparent:false}),.3,.075,x-.143,1.2,z,0,FACE.nx)
 }
 const panelG=group('panel')
 const toggles=[]
 const CIRCUITS=[['freezer','종자 냉동고',18],['cond','응축수',8],['cap7','캡슐 07',12],['lamps','재배등',30],['hall','통로 비상등',8],['memA','기억 A',8],['memB','기억 B',8],['memC','기억 C',8]]
 let panelNeedle,panelDoor
 {
  const x=1.2,z=-10
  // 캐비닛
  rbox(iron,x-.12,1.45,z,.24,1.25,.92,.02)
  box(ironD,x-.245,1.45,z,.01,1.15,.82)
  // 위로 올라가는 굵은 전선 다발
  for(let k=0;k<5;k++)hose(rubber,.018+k*.002,[x-.12,2.06,z-.3+k*.15],[x-.14,2.3,z-.3+k*.15],[x-.08,2.6,z-.2+k*.1],[x-.08,2.7,z-.1+k*.06])
  pipe(iron,[x-.12,.85,z+.3],[x-.12,.1,z+.3],.03,8)
  flush(panelG)
  // 회로 이름 띠
  const strip=canvas(1024,128,(c,w,h)=>{c.fillStyle='#d3c8a8';c.fillRect(0,0,w,h);specks(c,w,h,600);stains(c,w,h,8,'rgba(90,60,30,.4)',.15)
   c.fillStyle='#1f1c17';c.textAlign='center'
   CIRCUITS.forEach(([id,n,wt],i)=>{const cx=(i+.5)*w/8;c.font=`bold 26px ${KO}`;c.fillText(n,cx,52,w/8-8);c.font='bold 26px monospace';c.fillText(wt+' W',cx,96);if(i)c.fillRect(i*w/8-1,8,2,h-16)})
   c.fillStyle='#7a2a1c';c.fillRect((5)*w/8+4,h-14,3*w/8-8,6)})
  plane(panelG,new T.MeshBasicMaterial({map:strip,color:0x5a5448}),.76,.095,x-.252,1.62,z,0,FACE.nx)
  // 차단기 손잡이 8개
  CIRCUITS.forEach(([id],i)=>{
   const zz=z+.333-i*.095
   const p=pivot(panelG,x-.26,1.45,zz,()=>{box(ironD,.01,0,0,.03,.07,.05);box(steel,-.025,0,0,.05,.012,.012);box(id.startsWith('mem')?red:rubber,-.05,0,0,.02,.025,.03)})
   p.userData.id=id;toggles.push(p)
   const led=new T.Mesh(new T.PlaneGeometry(.026,.026),new T.MeshBasicMaterial({color:0x103010}));led.position.set(x-.252,1.34,zz);led.rotation.y=FACE.nx;panelG.add(led);p.userData.led=led
  })
  // 전력계(바늘)
  const dialTex=canvas(256,256,(c,w)=>{c.fillStyle='#d8ceb4';c.fillRect(0,0,w,w)
   const cx=128,R=100,ang=b=>(-135+b*270-90)*Math.PI/180
   c.lineWidth=14;c.strokeStyle='#8a2a1c';c.beginPath();c.arc(cx,cx,R-12,ang(.9),ang(1));c.stroke()
   c.strokeStyle='#211d18';c.lineWidth=2;for(let i=0;i<=20;i++){const a=ang(i/20),l=i%5?8:18;c.beginPath();c.moveTo(cx+Math.cos(a)*R,cx+Math.sin(a)*R);c.lineTo(cx+Math.cos(a)*(R-l),cx+Math.sin(a)*(R-l));c.stroke()}
   c.fillStyle='#211d18';c.font='bold 20px sans-serif';c.textAlign='center';for(let i=0;i<=4;i++){const a=ang(i/4);c.fillText(i*25,cx+Math.cos(a)*(R-36),cx+Math.sin(a)*(R-36)+7)}
   c.font='bold 22px monospace';c.fillText('W',cx,cx+50);stains(c,w,w,10,'#5b432566')})
  plane(panelG,new T.MeshBasicMaterial({map:dialTex,color:0x6a6250}),.22,.22,x-.252,1.86,z+.2,0,FACE.nx)
  panelNeedle=new T.Group();panelNeedle.position.set(x-.256,1.86,z+.2);panelNeedle.rotation.y=FACE.nx;panelG.add(panelNeedle)
  {const n=new T.Mesh(new T.BoxGeometry(.004,.08,.002),basic(0x1a1512));n.position.y=.03;panelNeedle.add(n)}
  plane(panelG,decal(stencilTex([['POWER DIST. 07',2],['배전반 · 100 W',2,KO]],{w:512,h:128,color:'rgba(225,215,185,.85)',bar:'#2b2d29'}),{transparent:false}),.34,.085,x-.252,1.86,z-.2,0,FACE.nx)
  // 열린 문짝(+z 쪽 경첩)
  panelDoor=pivot(panelG,x-.25,1.45,z+.46,()=>{rbox(iron,0,0,-.45,.03,1.2,.9,.01);box(ironD,-.02,0,-.8,.03,.18,.03)})
  panelDoor.rotation.y=2.7
  // 꼬리표(이재석 쪽지와 이어짐)
  const tag=canvas(128,160,(c,w,h)=>{c.fillStyle='#bba67c';c.fillRect(0,0,w,h);stains(c,w,h,10,'rgba(90,60,30,.5)',.3);c.fillStyle='#231f18';c.font=`bold 18px ${KO}`;c.fillText('퓨즈 규격',12,40);c.fillText('확인 요망',12,66);c.font='14px monospace';c.fillText('2231 · L.J.S',12,104)})
  plane(panelG,decal(tag,{transparent:false}),.06,.075,x-.25,1.05,z-.3,0,FACE.nx,.15)
 }
 // 통로 쪽 정비 해치 (뒤쪽 벽 z 0.6, -z를 바라봄)
 const hatchBG=group('hatchB')
 {
  const z=.6
  rbox(iron,0,1.25,z-.04,1.1,1.6,.08,.03)
  rbox(olive,0,1.25,z-.1,.9,1.4,.06,.04)
  for(const s of [-1,1]){box(steel,s*.5,.85,z-.1,.06,.16,.1);box(steel,s*.5,1.65,z-.1,.06,.16,.1)}
  add(new T.TorusGeometry(.16,.016,8,28),red,0,1.25,z-.15)
  for(let k=0;k<3;k++){const a=k/3*Math.PI*2;box(red,Math.cos(a)*.08,1.25+Math.sin(a)*.08,z-.15,.16,.016,.016,0,0,a)}
  cyl(steel,0,1.25,z-.15,.03,.04,Math.PI/2)
  flush(hatchBG)
  plane(hatchBG,decal(hazardTex(8),{transparent:false}),.9,.06,0,.5,z-.131,0,FACE.nz)
  plane(hatchBG,decal(hazardTex(8),{transparent:false}),.9,.06,0,2.0,z-.131,0,FACE.nz)
 }

 // ================================================================ 4. EVO 본체(오른쪽 벽감): 서버 랙 2기 + 기억 장치 A·B·C
 const evoG=group('evo')
 const LED_N=2*16*7
 const ledMat=new T.MeshBasicMaterial({color:0xffffff})
 const leds=new T.InstancedMesh(new T.BoxGeometry(.006,.012,.012),ledMat,LED_N)
 const ledInfo=[],ledCol=new T.Color()
 const memMods=[]
 let eye,eyeGlow
 {
  for(const zc of [-13.13,-14.47]){
   const x0=1.95,depth=.64,xc=x0+depth/2
   rbox(ironD,xc,1.05,zc,depth,2.1,.66,.02)
   box(iron,x0-.005,1.05,zc,.01,2.0,.6)
   // 서버 칸 16개
   for(let i=0;i<16;i++){
    const y=.22+i*.115
    box(i%5===3?plastic:paint(0x2c3133,{rough:.5,metal:.5}),x0-.012,y,zc,.014,.1,.56)
    for(let k=0;k<6;k++)box(voidM,x0-.02,y-.02,zc+.08+k*.03,.004,.04,.012) // 환기 구멍
   }
   // 뒤로 빠지는 전선
   for(let k=0;k<6;k++)hose(rubber,.012,[xc,2.1,zc-.2+k*.08],[xc-.05,2.3,zc-.2+k*.08],[xc-.3+k*.05,2.44,zc-.1+k*.03])
  }
  // 기억 장치 받침(랙 사이)
  box(iron,2.38,1.3,-13.8,.42,2.3,.62)
  for(let i=0;i<3;i++)rbox(paint(0x30363a,{rough:.45,metal:.55}),2.12,.85+i*.48,-13.8,.12,.4,.54,.02)
  // 바닥 전선 덕트
  box(ironD,2.2,.03,-13.8,.75,.06,2.4)
  // 천장 배기 팬 틀
  cyl(ironD,1.9,2.44,-13.8,.25,.04,0,0,0,24)
  flush(evoG)
  // LED (16칸 × 7개 × 2기). 기억 장치에 묶인 칸은 group 1~3
  let n=0
  for(const [ri,zc] of [[0,-13.13],[1,-14.47]])for(let i=0;i<16;i++)for(let k=0;k<7;k++){
   tmp.position.set(1.925,.22+i*.115+.025,zc-.24+k*.022);tmp.rotation.set(0,0,0);tmp.updateMatrix();leds.setMatrixAt(n,tmp.matrix)
   const grp=ri===0?(i>=11?1:i>=6?2:0):(i>=11?3:0)
   const hue=rand()<.7?0:rand()<.5?1:2
   ledInfo.push({grp,hue,on:rand()<.6,rate:.5+rand()*6,dead:rand()<.08});n++
  }
  leds.instanceMatrix.needsUpdate=true;evoG.add(leds)
  // 기억 장치 판: 이름·상태 글씨(상태가 바뀌면 다시 그림)
  const MEM=[['A','교신 기록','2199–2251'],['B','거주자 기록','2183–2199'],['C','재배 기록','2183–2241']]
  MEM.forEach(([id,nm,yr],i)=>{
   const y=1.81-i*.48 // 위에서부터 A·B·C
   const tex=canvas(256,192,()=>{})
   const mesh=plane(evoG,new T.MeshBasicMaterial({map:tex,color:0x9a9a9a}),.32,.24,2.054,y,-13.8,0,FACE.nx)
   const lamp=new T.Mesh(new T.CircleGeometry(.022,16),new T.MeshBasicMaterial({color:0x46ff8a}));lamp.position.set(2.054,y+.155,-13.585);lamp.rotation.y=FACE.nx;evoG.add(lamp)
   const halo=new T.Sprite(new T.SpriteMaterial({map:emerGlowTex,color:0x46ff8a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.6}));halo.position.set(2.04,y+.155,-13.585);halo.scale.setScalar(.12);evoG.add(halo)
   const mod={id:'mem'+id,tex,lamp,halo,state:null,draw(on){
    const {c,cv}=tex.userData,w=cv.width,h=cv.height
    c.fillStyle='#0d1113';c.fillRect(0,0,w,h);c.strokeStyle='#3b4246';c.lineWidth=4;c.strokeRect(4,4,w-8,h-8)
    c.fillStyle=on?'#b8e6cf':'#6a3a32';c.font=`bold 58px ${STENCIL}`;c.fillText('MEM·'+id,16,64)
    c.font=`bold 26px ${KO}`;c.fillStyle=on?'#8fc4ad':'#5a3a34';c.fillText(nm,18,108);c.font='20px monospace';c.fillText(yr,18,138)
    c.font='bold 22px monospace';c.fillStyle=on?'#46ff8a':'#a2281a';c.fillText(on?'● ONLINE  8 W':'■ OFFLINE',18,174)
    tex.needsUpdate=true}}
   memMods.push(mod);mod.draw(true)
  })
  // EVO 눈(기억 장치 위): 둥근 렌즈, 천천히 숨쉬듯 빛남
  const eg=new T.Group();eg.position.set(2.06,2.26,-13.8);evoG.add(eg)
  const ring=new T.Mesh(new T.TorusGeometry(.075,.014,10,32),steel);ring.rotation.y=Math.PI/2;eg.add(ring)
  eye=new T.Mesh(new T.CircleGeometry(.062,32),new T.MeshBasicMaterial({color:0x2fd6c0}));eye.rotation.y=FACE.nx;eye.position.x=-.004;eg.add(eye)
  const pupil=new T.Mesh(new T.CircleGeometry(.022,24),basic(0x031413));pupil.rotation.y=FACE.nx;pupil.position.x=-.007;eg.add(pupil)
  eyeGlow=new T.Sprite(new T.SpriteMaterial({map:emerGlowTex,color:0x2fd6c0,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.5}));eyeGlow.position.set(-.03,0,0);eyeGlow.scale.setScalar(.4);eg.add(eyeGlow)
 }

 // ================================================================ 5. 생명 유지실 문(미닫이, 통로 벽 x −1.2, z −16~−17)
 const doorG=group('lifedoor')
 let doorPanel,doorLamp
 {
  doorPanel=new T.Group();doorPanel.position.set(-1.31,0,-16.5);doorG.add(doorPanel)
  const dp=new T.Group();doorPanel.add(dp)
  rbox(iron,0,1.08,0,.05,2.16,1.0,.01)
  for(let i=0;i<4;i++)box(ironD,.03,.35+i*.5,0,.01,.04,.92)
  box(paint(0x1a1d1e,{rough:.2,metal:.4}),.03,1.6,0,.01,.3,.22) // 작은 창(어둡게 흐림)
  flush(dp)
  plane(dp,decal(stencilTex([['LIFE SUPPORT',3],['생명 유지실 · 관계자 외 출입 금지',2,KO]],{w:1024,h:300,color:'rgba(214,200,164,.8)'})),.86,.25,.036,1.18,0,0,FACE.px)
  plane(dp,decal(hazardTex(8),{transparent:false}),.96,.08,.036,.12,0,0,FACE.px)
  // 문 위 상태등 + 개폐 버튼 함
  box(ironD,-1.14,2.33,-16.5,.06,.1,.2);box(ironD,-1.13,1.25,-17.25,.05,.24,.14)
  flush(doorG)
  doorLamp=new T.Mesh(new T.PlaneGeometry(.12,.04),new T.MeshBasicMaterial({color:0xff2a10}));doorLamp.position.set(-1.105,2.33,-16.5);doorLamp.rotation.y=FACE.px;doorG.add(doorLamp)
 }

 // ================================================================ 6. 생명 유지실 안: 산소 발생기, 정수기, 보관함, 육묘 상자, 책상
 const life=group('life')
 const genG=group('generator',life)
 let rotor,genLamp,filterCart
 {
  const x=-5.4,z=-19.4
  cyl(ironD,x,.1,z,.74,.2,0,0,0,32)
  cyl(paint(0x56604f,{rough:.55,metal:.35,amount:.9}),x,1.1,z,.6,1.8,0,0,0,40)
  for(const y of [.35,1.1,1.85])cyl(iron,x,y,z,.615,.06,0,0,0,40)
  cyl(iron,x,2.05,z,.45,.1,0,0,0,32,.58)
  // 천장으로 오르는 관 둘
  pipe(rust,[x-.2,2.1,z-.15],[x-.2,2.8,z-.15],.11,14);pipe(steel,[x+.25,2.1,z],[x+.25,2.5,z],.07,12)
  hose(steel,.07,[x+.25,2.5,z],[x+.4,2.65,z+.2],[x+1.2,2.62,z+1.4])
  // 앞 흡입구(+z): 원형 덮개
  cyl(iron,x,1.15,z+.6,.44,.14,Math.PI/2,0,0,32)
  add(new T.TorusGeometry(.42,.03,8,40),ironD,x,1.15,z+.68)
  for(let k=0;k<6;k++)add(new T.TorusGeometry(.07*k+.05,.006,6,36),steel,x,1.15,z+.72)
  for(let k=0;k<4;k++)box(steel,x,1.15,z+.72,.84,.012,.012,0,0,k*Math.PI/4)
  cyl(voidM,x,1.15,z+.605,.41,.01,Math.PI/2,0,0,32)
  // 필터 서랍(+x 쪽)
  box(iron,x+.6,1.0,z,.12,.5,.44)
  // 계기판
  box(ironD,x+.42,1.65,z+.42,.3,.2,.04,0,-Math.PI/4)
  flush(genG)
  rotor=new T.Group();rotor.position.set(x,1.15,z+.64);genG.add(rotor)
  {
   for(let k=0;k<6;k++){const b=new T.Mesh(new T.BoxGeometry(.06,.36,.01),steel);b.geometry.translate(0,.2,0);b.rotation.set(0,.5,k/6*Math.PI*2,'ZYX');rotor.add(b)}
   const hub=new T.Mesh(new T.CylinderGeometry(.07,.07,.06,16),ironD);hub.rotation.x=Math.PI/2;rotor.add(hub)
  }
  filterCart=new T.Mesh(new T.BoxGeometry(.04,.42,.38),new T.MeshStandardMaterial({color:0x3b2a18,roughness:1}));filterCart.position.set(x+.67,1.0,z);genG.add(filterCart)
  genLamp=new T.Mesh(new T.CircleGeometry(.025,16),new T.MeshBasicMaterial({color:0xff2a10}));genLamp.position.set(x+.43,1.67,z+.45);genLamp.rotation.y=Math.PI/4;genG.add(genLamp)
  const lab=canvas(256,96,(c,w,h)=>{c.fillStyle='#1d201e';c.fillRect(0,0,w,h);c.fillStyle='#d6c8a4';c.font=`bold 30px ${STENCIL}`;c.fillText('O₂-GEN 3',14,40);c.font=`bold 22px ${KO}`;c.fillText('산소 발생기',14,78);wear(c,w,h,120)})
  plane(genG,decal(lab,{transparent:false}),.34,.13,x,1.72,z+.612,0,0)
 }
 // 정수 본체(서쪽 벽, z −17.6)
 const purG=group('purifier',life)
 {
  const x=-6.82,z=-17.6
  rbox(cream,x,.75,z,.7,1.5,1.0,.03)
  for(const dz of [-.25,.25]){cyl(paint(0x7f8a86,{rough:.2,metal:.1,amount:.6}),x,1.85,z+dz,.18,.7,0,0,0,20);cyl(iron,x,2.22,z+dz,.19,.04,0,0,0,20);cyl(iron,x,1.5,z+dz,.19,.04,0,0,0,20)}
  pipe(steel,[x+.1,2.22,z-.25],[x+.1,2.62,z-.25],.03,8);pipe(steel,[x+.1,2.22,z+.25],[x+.1,2.62,z+.25],.03,8)
  pipe(rust,[x+.36,.4,z-.3],[x+.6,.4,z-.3],.035,8);hose(rubber,.03,[x+.6,.4,z-.3],[x+.8,.2,z-.4],[x+1.1,.03,z-.6])
  for(let i=0;i<3;i++)cyl(steel,x+.36,1.1-i*.18,z+.25,.035,.02,0,0,Math.PI/2,12)
  flush(purG)
  plane(purG,decal(stencilTex([['H₂O PURIFIER',3],['정수 본체',2,KO]],{w:512,h:180,color:'rgba(40,36,30,.85)'})),.5,.17,x+.352,1.3,z-.15,0,FACE.px)
 }
 // 보관함(서쪽 벽, z −15). 문은 +z 쪽 경첩에서 방 안으로 열린다
 const lockerG=group('locker',life)
 let lockerDoor,filterBox
 {
  const x=-6.88,z=-15
  box(olive,x,.95,z-.38,.6,1.9,.03);box(olive,x,.95,z+.38,.6,1.9,.03);box(olive,x-.28,.95,z,.04,1.9,.78)
  box(olive,x,1.89,z,.6,.03,.78);box(olive,x,.02,z,.6,.04,.78)
  for(const y of [.45,1.0,1.45])box(iron,x,y,z,.56,.02,.74)
  // 안쪽 잡동사니
  box(paper,x-.1,1.06,z+.2,.3,.1,.22);cyl(rust,x-.05,1.56,z-.2,.06,.2,0,0,0,12);box(rubber,x-.1,.5,z,.3,.08,.5)
  flush(lockerG)
  filterBox=new T.Group();lockerG.add(filterBox)
  {const fb=new T.Mesh(new T.BoxGeometry(.32,.06,.3),paper);fb.position.set(x-.05,1.49,z+.12);filterBox.add(fb)
   const lt=canvas(256,256,(c,w,h)=>{c.fillStyle='#cbbf9e';c.fillRect(0,0,w,h);stains(c,w,h,10,'rgba(100,70,30,.4)',.3);c.fillStyle='#231f18';c.font='bold 30px monospace';c.fillText('FILTER',20,60);c.fillText('O₂-3',20,100);c.font=`bold 34px ${KO}`;c.fillStyle='#3a2a8a';c.fillText('2187.02 도',20,190)})
   const l=new T.Mesh(new T.PlaneGeometry(.22,.22),decal(lt,{transparent:false}));l.rotation.x=-Math.PI/2;l.position.set(x-.05,1.521,z+.12);filterBox.add(l)}
  lockerDoor=pivot(lockerG,x+.3,.95,z+.39,()=>{box(olive,.0,0,-.39,.03,1.86,.76);for(let i=0;i<6;i++)box(ironD,.017,.7+i*.04,-.39,.005,.012,.4);box(steel,.03,0,-.7,.03,.14,.03)})
  const lab=canvas(256,80,(c,w,h)=>{c.fillStyle='#ddd2b2';c.fillRect(0,0,w,h);c.fillStyle='#231f18';c.font=`bold 30px ${KO}`;c.fillText('예비 부품 L-2',14,52);wear(c,w,h,80)})
  plane(lockerDoor,decal(lab,{transparent:false}),.2,.06,.018,.5,-.39,0,FACE.px)
 }
 // 육묘 상자(발생기 옆 따뜻한 자리) + 느티나무 싹
 const nurseryG=group('nursery',life)
 let heaterMat,soilMat
 const seedlings=[]
 {
  const x=-4.2,z=-19.6
  for(const sx of [-1,1])for(const sz of [-1,1])box(steel,x+sx*.4,.39,z+sz*.24,.035,.78,.035)
  box(steel,x,.3,z,.84,.02,.5)
  rbox(tray,x,.84,z,.9,.12,.56,.02)
  box(ironD,x,.77,z,.86,.02,.52)
  flush(nurseryG)
  heaterMat=new T.MeshBasicMaterial({color:0x1a0a04})
  const heater=new T.Mesh(new T.BoxGeometry(.8,.012,.46),heaterMat);heater.position.set(x,.755,z);nurseryG.add(heater)
  // 흙(마른 흙 → 심은 뒤 젖은 흙)
  const soilTex=canvas(256,160,(c,w,h)=>{c.fillStyle='#4a3424';c.fillRect(0,0,w,h);for(let i=0;i<2500;i++){c.fillStyle=`rgba(${20+rand()*60|0},${14+rand()*40|0},${8+rand()*25|0},${.4+rand()*.5})`;c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*3)}})
  soilMat=new T.MeshStandardMaterial({map:soilTex,color:0xb8a58c,roughness:1})
  const cells=[]
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)cells.push([x-.28+i*.28,z-.13+j*.26])
  // 칸마다 얇은 테두리 화분 + 테두리보다 조금 낮은 흙
  cells.forEach(([cx,cz])=>{
   for(const s of [-1,1]){box(plastic,cx+s*.115,.93,cz,.012,.07,.22);box(plastic,cx,.93,cz+s*.105,.24,.07,.012)}
   const s=new T.Mesh(new T.PlaneGeometry(.22,.2),soilMat);s.rotation.x=-Math.PI/2;s.position.set(cx,.952,cz);nurseryG.add(s)
  })
  flush(nurseryG)
  // 플라스틱 덮개 틀 + 이름표
  for(const sz of [-1,1])box(steel,x,1.12,z+sz*.27,.9,.012,.012)
  for(const sx of [-1,1])for(const sz of [-1,1])box(steel,x+sx*.44,1.0,z+sz*.27,.012,.24,.012)
  flush(nurseryG)
  const lab=canvas(256,64,(c,w,h)=>{c.fillStyle='#d8cfb3';c.fillRect(0,0,w,h);c.fillStyle='#231f18';c.font=`bold 26px ${KO}`;c.fillText('육묘 · 25°C 유지',12,42)})
  plane(nurseryG,decal(lab,{transparent:false}),.22,.055,x,.84,z+.283,0,0)
  cells.forEach(([cx,cz],i)=>seedlings.push(makeSeedling(nurseryG,cx+(rand()-.5)*.04,.953,cz+(rand()-.5)*.04,i===3?0:.04+rand()*.14,rand()*6.28,i===3?1.15:.8+rand()*.2)))
 }
 // 유지실 잡동사니: 상자, 소화기, 벽 배관·밸브, 바닥을 기는 호스
 const clutter=group('clutter',life)
 {
  const crate=(x,z,w,h,d,ry=0)=>{rbox(wood,x,h/2,z,w,h,d,.015,0,ry);box(ironD,x,h*.3,z,w+.01,.03,d+.01,0,ry);box(ironD,x,h*.8,z,w+.01,.03,d+.01,0,ry)}
  crate(-2.7,-14.0,.6,.45,.5,.1);crate(-3.4,-14.05,.45,.35,.4,-.2)
  box(rubber,-2.0,.02,-14.1,.5,.04,.4,0,.3) // 깔개
  // 소화기(문 안쪽)
  cyl(red,-1.62,.35,-15.55,.08,.6,0,0,0,16);cyl(ironD,-1.62,.7,-15.55,.03,.1);hose(rubber,.012,[-1.62,.72,-15.55],[-1.55,.7,-15.5],[-1.56,.45,-15.48])
  box(ironD,-1.47,.5,-15.55,.04,.2,.14)
  // 북쪽 벽 배관 + 밸브 바퀴
  pipe(rust,[-7.1,2.15,-13.75],[-1.5,2.15,-13.75],.06,10);pipe(iron,[-7.1,1.95,-13.72],[-3.6,1.95,-13.72],.035,8)
  for(const x of [-6.1,-4.4]){cyl(iron,x,2.15,-13.75,.075,.12,0,0,Math.PI/2,12);add(new T.TorusGeometry(.09,.012,6,20),red,x,2.15,-13.9)}
  pipe(iron,[-3.6,1.95,-13.72],[-3.6,.1,-13.72],.035,8)
  // 발생기 → 정수 본체로 바닥을 기는 호스
  hose(rubber,.04,[-5.9,.3,-19.0],[-6.2,.05,-18.6],[-6.3,.05,-18.2],[-6.45,.2,-17.9])
  // 벽 계기판
  rbox(iron,-1.5,1.55,-19.8,.08,.4,.5,.02);for(let i=0;i<3;i++)cyl(cream,-1.55,1.62,-19.95+i*.15,.05,.02,0,0,Math.PI/2,16)
  // 천장 환기 팬
  cyl(ironD,-4.6,2.78,-16,.32,.05,0,0,0,24);for(let k=0;k<4;k++)box(iron,-4.6,2.74,-16,.6,.01,.06,0,k*Math.PI/4)
  flush(clutter)
 }
 // 책상 + 순서표 클립보드
 const deskG=group('desk',life)
 let clipSheet
 {
  const x=-2.2,z=-20.62
  box(iron,x,.76,z,1.15,.04,.62)
  for(const sx of [-1,1])for(const sz of [-1,1])box(ironD,x+sx*.53,.38,z+sz*.26,.04,.76,.04)
  box(iron,x+.35,.55,z,.38,.38,.56) // 서랍
  for(let i=0;i<2;i++)box(steel,x+.35,.45+i*.18,z+.285,.1,.015,.01)
  cyl(paint(0x6c6255,{rough:.6,metal:.1}),x-.42,.83,z-.15,.04,.1,0,0,0,14) // 머그
  box(paper,x+.1,.79,z-.12,.24,.012,.32,0,.2)
  // 의자(밀려나 있음)
  box(ironD,x-.2,.45,z+.75,.42,.04,.42,0,.4);box(ironD,x-.2+.08,.75,z+.94,.4,.5,.03,0,.4);cyl(ironD,x-.2,.22,z+.75,.02,.44)
  // 꺼진 스탠드
  cyl(ironD,x-.4,.79,z-.22,.07,.02);pipe(ironD,[x-.4,.8,z-.22],[x-.36,1.1,z-.2],.008);cyl(ironD,x-.3,1.1,z-.15,.06,.07,.4,0,.8,12,.02)
  flush(deskG)
  // 클립보드
  box(wood,x,.785,-20.38,.24,.01,.33);box(steel,x,.795,-20.24,.08,.012,.03)
  flush(deskG)
  const order=canvas(256,352,(c,w,h)=>{c.fillStyle='#d9d0b6';c.fillRect(0,0,w,h);stains(c,w,h,10,'rgba(110,80,40,.35)',.3)
   c.fillStyle='#231f18';c.font=`bold 17px ${KO}`;c.fillText('동면 캡슐 유지 순서',18,36);c.font='12px monospace';c.fillText('2196.11.28 · BUNKER 07',18,56)
   c.font='13px monospace';['01','02','03','04','05','06','08','09','10','11','12'].forEach((n,i)=>c.fillText((i+1)+'. CAP '+n,24,84+i*18))
   c.fillStyle='#8a2a1c';c.fillText('— 07 : 마지막까지 유지',24,84+11*18+4)
   c.strokeStyle='rgba(30,30,70,.8)';c.lineWidth=1.3;c.beginPath();let px=24;c.moveTo(px,h-30);while(px<w-40){px+=5+rand()*7;c.lineTo(px,h-30+(rand()-.5)*6)}c.stroke()})
  clipSheet=plane(deskG,decal(order,{transparent:false}),.21,.29,x,.792,-20.4,-Math.PI/2,0,0)
 }

 // ================================================================ 7. 기밀문 + 방호복 걸이
 const airG=group('airlock')
 let beacon,airScreen
 {
  const z=-23.9,cy=1.2
  // 둥근 문틀(줄무늬 고리) + 문짝 + 바퀴
  add(new T.TorusGeometry(1.0,.1,14,48),iron,0,cy,z+.06)
  cyl(paint(0x4b5350,{rough:.5,metal:.45}),0,cy,z+.12,.9,.16,Math.PI/2,0,0,48)
  cyl(iron,0,cy,z+.21,.78,.04,Math.PI/2,0,0,48)
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2;cyl(steel,Math.cos(a)*.84,cy+Math.sin(a)*.84,z+.21,.025,.04,Math.PI/2,0,0,8)}
  add(new T.TorusGeometry(.32,.025,10,36),red,0,cy,z+.36)
  for(let k=0;k<4;k++)box(red,0,cy,z+.36,.64,.03,.03,0,0,k*Math.PI/4)
  cyl(steel,0,cy,z+.3,.06,.14,Math.PI/2,0,0,16)
  // 경첩(오른쪽)
  for(const dy of [-.5,.5])box(ironD,.98,cy+dy,z+.14,.24,.22,.18)
  // 잠금 빗장
  box(ironD,-.95,cy,z+.18,.22,.5,.16);box(steel,-.8,cy,z+.27,.34,.06,.06)
  flush(airG)
  const ring=new T.Mesh(new T.RingGeometry(1.02,1.24,64),decal(hazardTex(1),{transparent:false,rough:.75}));ring.position.set(0,cy,z+.005);airG.add(ring)
  // 표시 화면(왼쪽 벽)
  const scr=canvas(512,256,(c,w,h)=>{c.fillStyle='#120403';c.fillRect(0,0,w,h);c.fillStyle='#ff5a3a';c.font=`bold 40px ${STENCIL}`;c.fillText('AIRLOCK  /  07',22,56)
   c.font=`bold 30px ${KO}`;c.fillStyle='#e0472d';c.fillText('외기 47°C',22,112);c.fillText('분진 농도 높음',22,156);c.fillStyle='#ff7a50';c.fillText('■ 개방 잠금',22,206)
   c.fillStyle='rgba(0,0,0,.3)';for(let y=0;y<h;y+=3)c.fillRect(0,y,w,1)})
  rbox(ironD,-1.16,1.5,-23.3,.08,.36,.6,.02);flush(airG)
  airScreen=plane(airG,new T.MeshBasicMaterial({map:scr,color:0xa0a0a0}),.52,.26,-1.115,1.5,-23.3,0,FACE.px)
  // 회전 경광등(문 위 왼쪽)
  box(ironD,-.95,2.45,-23.82,.16,.08,.16);flush(airG)
  beacon=new T.Mesh(new T.CylinderGeometry(.06,.07,.12,16),new T.MeshBasicMaterial({color:0x400806}));beacon.position.set(-.95,2.55,-23.76);airG.add(beacon)
 }
 const suitG=group('suits')
 {
  const x=1.17,z=-22.6
  box(steel,x-.06,2.0,z,.04,.04,1.2);for(const s of [-1,1])box(ironD,x-.02,2.0,z+s*.58,.06,.1,.06)
  // 걸이 둘
  for(const dz of [.3,-.3]){box(steel,x-.12,1.96,z+dz,.14,.02,.02);box(steel,x-.18,1.93,z+dz,.02,.07,.02)}
  // 걸린 방호복(z +0.3 쪽): 사람 모양 인형이 아니라 옷걸이에 걸린 빈 옷 한 벌.
  // 몸통·어깨·팔·다리를 부드럽게 이은 윤곽(거리장) 안쪽만 얇게 부풀린 천 한 장. 윤곽 밖은 그림의 투명으로 잘라 낸다.
  // 어깨에서 옷걸이 쪽으로 모이는 대각 주름, 허리·발목에 뭉친 주름, 축 늘어진 소매. 두건은 등 뒤로 접혀 목깃만 보인다
  const sx=x-.2,sz=z+.3
  const seg=(u,v,a,b,c,d)=>{const pu=u-a,pv=v-b,eu=c-a,ev=d-b,h=Math.max(0,Math.min(1,(pu*eu+pv*ev)/(eu*eu+ev*ev)));return Math.hypot(pu-eu*h,pv-ev*h)}
  const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4}
  const sdf=(u,v)=>{ // u: 옆(z), v: 높이(m). 음수 = 천 안쪽
   let d=seg(u,v,0,1.72,0,1.1)-.16                                  // 몸통(아래로 갈수록 처짐)
   d=smin(d,seg(u,v,-.15,1.81,.15,1.81)-.045,.07)                   // 옷걸이에 걸린 어깨
   d=smin(d,seg(u,v,0,1.84,0,1.88)-.06,.04)                         // 목깃
   for(const s of [-1,1]){
    d=smin(d,seg(u,v,s*.19,1.76,s*.225,1.13)-.05+.012*(v-1.13),.03) // 소매(위가 조금 넓음)
    d=smin(d,seg(u,v,s*.088,1.0,s*.1,.46)-.064,.05)                  // 바짓가랑이
   }
   return d}
  const folds=(u,v)=>{
   let f=.004*Math.sin(v*23+u*17)
   if(v>1.3)f+=.009*Math.sin(28*(Math.abs(u)*1.5+(1.9-v)))*Math.min(1,(v-1.3)*4) // 어깨 대각 주름
   f+=.013*Math.sin(v*72)*Math.exp(-(((v-1.18)/.07)**2))                       // 허리에 뭉친 천
   f+=.011*Math.sin(v*64+u*9)*Math.exp(-(((v-.55)/.09)**2))                     // 발목
   f+=.008*Math.sin(v*58)*Math.exp(-(((v-1.2)/.08)**2))*(Math.abs(u)>.17?1:0)   // 소맷부리
   return f}
  const U0=-.33,U1=.33,V0=.38,V1=1.94
  // 천 그림: 빛바랜 겨자색 고무천 + 주름 음영 + 지퍼·반사띠·가슴 표지. 알파 = 윤곽
  const cloth=canvas(224,528,(c,w,h)=>{
   const img=c.createImageData(w,h),D=img.data
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=U0+(i+.5)/w*(U1-U0),v=V1-(j+.5)/h*(V1-V0),d=sdf(u,v),k=(j*w+i)*4
    const edge=Math.min(1,-d/.05),sh=(.55+.45*Math.sqrt(Math.max(0,edge)))*(1+folds(u,v)*16)*(1-.25*Math.max(0,(1.0-v))) // 가장자리·아래쪽 어둡게
    const band=(Math.abs(v-1.27)<.022&&Math.abs(u)>.15)||(Math.abs(v-.66)<.022&&v<.95) // 반사띠(바랜 회색)
    const [r,g,b]=band?[118,118,108]:[107,86,40]
    D[k]=r*sh;D[k+1]=g*sh;D[k+2]=b*sh;D[k+3]=d<0?255:0
   }
   c.putImageData(img,0,0)
   c.globalCompositeOperation='source-atop'
   const px=(u,v)=>[(u-U0)/(U1-U0)*w,(V1-v)/(V1-V0)*h]
   // 지퍼(목깃 ~ 사타구니)
   let [a,b]=px(-.01,1.83),[,e]=px(0,1.02);c.fillStyle='#1d1a14';c.fillRect(a,b,3,e-b);c.fillStyle='rgba(190,180,150,.6)';for(let y=b;y<e;y+=4)c.fillRect(a+(y%8?0:2),y,1.5,2)
   // 가슴 표지(바랜 붉은 천) + 이름 띠
   ;[a,b]=px(-.13,1.66);c.fillStyle='#6e2a1c';c.fillRect(a,b,26,18);[a,b]=px(.04,1.66);c.fillStyle='rgba(200,190,160,.7)';c.fillRect(a,b,30,8)
   // 솔기
   c.strokeStyle='rgba(30,24,12,.45)';c.lineWidth=1.2;for(const s of [-1,1]){const [x0,y0]=px(s*.155,1.8),[x1,y1]=px(s*.17,1.2);c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(x0+s*4,(y0+y1)/2,x1,y1);c.stroke()}
   // 얼룩·먼지·긁힘
   stains(c,w,h,26,'rgba(40,30,14,.35)',.25);stains(c,w,h,10,'rgba(170,150,110,.18)',.2);specks(c,w,h,1600)
   c.globalCompositeOperation='source-over'
  })
  const clothM=weather(new T.MeshStandardMaterial({map:cloth,alphaTest:.5,side:T.DoubleSide,roughness:.92,metalness:0}),{amount:.8,fade:.15})
  {
   const sheet=(front)=>{
    const g=new T.PlaneGeometry(U1-U0,V1-V0,44,104),p=g.attributes.position
    for(let i=0;i<p.count;i++){const u=p.getX(i),v=p.getY(i)+(V0+V1)/2,d=sdf(u,v),inside=Math.min(1,Math.max(0,-d/.07))
     const puff=.055*inside**.6
     p.setXYZ(i,u,v,front?puff+folds(u,v)*inside:-puff*.35)}
    g.computeVertexNormals();return g}
   add(sheet(true),clothM,sx,0,sz,0,-Math.PI/2,0);add(sheet(false),clothM,sx,0,sz,0,-Math.PI/2,0)
  }
  // 옷걸이(철사 삼각형) + 처진 장갑 + 허리에서 늘어진 호흡관
  box(steel,sx+.02,1.9,sz,.03,.025,.4)
  hose(steel,.005,[sx+.01,1.93,sz],[sx-.01,1.84,sz-.17],[sx-.01,1.84,sz+.17],[sx+.01,1.93,sz])
  for(const s of [-1,1]){rbox(rubber,sx-.025,1.06,sz+s*.228,.05,.15,.075,.02,0,0,s*.06);box(rubber,sx-.02,1.15,sz+s*.226,.06,.03,.09)}
  hose(rubber,.016,[sx-.04,1.3,sz+.1],[sx-.08,1.05,sz+.15],[sx-.06,.82,sz+.12],[sx-.03,.7,sz+.08])
  // 아래 장화 선반
  box(iron,x-.2,.25,z,.36,.03,1.0);for(const s of [-1,1])box(iron,x-.2,.12,z+s*.48,.36,.25,.03)
  for(const dz of [.15,.4])rbox(rubber,x-.2,.36,z+dz,.24,.2,.12,.03)
  flush(suitG)
  // 빈 걸이 이름표
  const tag=canvas(256,160,(c,w,h)=>{c.fillStyle='#c4b28a';c.fillRect(0,0,w,h);stains(c,w,h,12,'rgba(100,70,30,.45)',.3);c.fillStyle='#231f18';c.font=`bold 30px ${KO}`;c.fillText('한유나',18,48);c.font='bold 22px monospace';c.fillText('SUIT B-07-02',18,88);c.font=`20px ${KO}`;c.fillText('반출 2199.06.02',18,126)})
  plane(suitG,decal(tag,{transparent:false}),.12,.075,x-.185,1.84,z-.3,0,FACE.nx,.06)
  hose(steel,.0015,[x-.18,1.93,z-.3],[x-.183,1.9,z-.3],[x-.185,1.878,z-.3]);flush(suitG)
  plane(suitG,decal(stencilTex([['SUIT 01',2]],{w:256,h:96})),.24,.09,x-.03,2.2,z+.3,0,FACE.nx)
  plane(suitG,decal(stencilTex([['SUIT 02',2]],{w:256,h:96})),.24,.09,x-.03,2.2,z-.3,0,FACE.nx)
 }

 // ================================================================ 8. 작업실 서쪽 벽 정비 해치(세계 좌표)
 const hatchG=group('hatch',hatchRoot)
 let hatchLamp,hatchDoor
 {
  const x=WALL_X,z=HATCH_Z,cy=1.08
  // 벽에 붙은 틀 + 뒤의 어두운 구멍
  box(iron,x+.04,cy,z,.08,1.5,1.1)
  box(voidM,x+.081,cy,z,.002,1.28,.88)
  for(const s of [-1,1])box(ironD,x+.07,cy,z+s*.6,.1,1.62,.1)
  box(ironD,x+.07,cy+.81,z,.1,.1,1.3);box(ironD,x+.07,cy-.81,z,.1,.1,1.3)
  // 바닥 쪽 배관 덮개와 위로 오르는 관
  pipe(rust,[x+.08,cy+.86,z+.45],[x+.08,3.8,z+.45],.04,8)
  flush(hatchG)
  for(const s of [-1,1])plane(hatchG,decal(hazardTex(1/12),{transparent:false}),.06,1.56,x+.121,cy,z+s*.6,0,FACE.px)
  hatchDoor=pivot(hatchG,x+.1,cy,z+.45,()=>{
   rbox(olive,.02,0,-.45,.06,1.26,.86,.03)
   for(const dy of [-.4,.4])box(steel,.03,dy,-.05,.08,.14,.08)
   add(new T.TorusGeometry(.14,.015,8,28),red,.065,0,-.45,0,Math.PI/2)
   for(let k=0;k<3;k++){const a=k/3*Math.PI*2;box(red,.065,Math.sin(a)*.07,-.45+Math.cos(a)*.07,.014,.014,.14,a)}
   cyl(steel,.06,0,-.45,.028,.04,0,0,Math.PI/2)
  })
  plane(hatchDoor,decal(stencilTex([['MAINT. 07-W',3],['정비 해치 · 중앙 통로',2,KO]],{w:512,h:170,color:'rgba(220,206,170,.8)'})),.62,.2,.052,.4,-.45,0,FACE.px)
  hatchLamp=new T.Mesh(new T.CircleGeometry(.025,14),new T.MeshBasicMaterial({color:0x3a1a04}));hatchLamp.position.set(x+.125,cy+.81,z);hatchLamp.rotation.y=FACE.px;hatchG.add(hatchLamp)
 }

 // ================================================================ 9. 물웅덩이·물방울·먼지
 const fx=group('fx')
 const puddleTex=canvas(256,256,(c,w)=>{for(let k=0;k<16;k++){const x=w/2+(rand()-.5)*w*.55,y=w/2+(rand()-.5)*w*.45,r=w*(.05+rand()*.16),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.7,'#ffffffcc');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,w,w)}})
 const puddleM=new T.MeshStandardMaterial({color:0x232624,roughness:.02,metalness:.1,alphaMap:puddleTex,transparent:true,depthWrite:false,opacity:.42})
 const drips=[]
 const dropM=new T.MeshStandardMaterial({color:0x8a9a98,roughness:.05,metalness:.3})
 const rippleM=new T.MeshBasicMaterial({color:0x9aa6a2,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
 for(const [x,z,s,top] of [[-.5,-3.3,1.1,2.55],[.35,-9.1,.8,2.48],[-.3,-15.2,1.3,2.55],[.2,-21.6,1,2.48],[-4.6,-8.8,.9,2.56],[-3.3,-17.6,.7,2.45]]){
  const p=new T.Mesh(new T.PlaneGeometry(s*1.2,s),puddleM);p.rotation.set(-Math.PI/2,0,rand()*6);p.position.set(x,.014+rand()*.002,z);fx.add(p)
  const d=new T.Mesh(new T.SphereGeometry(.008,6,4),dropM);d.scale.y=1.6;d.position.set(x,top,z);fx.add(d)
  const r=new T.Mesh(new T.RingGeometry(.9,1,24),rippleM.clone());r.rotation.x=-Math.PI/2;r.position.set(x,.02,z);fx.add(r)
  drips.push({d,r,top,period:2.2+rand()*3,off:rand()*5})
 }
 const moteGeo=new T.BufferGeometry(),mp=[]
 for(let i=0;i<420;i++){const zone=rand();if(zone<.6)mp.push((rand()-.5)*2.2,.2+rand()*2.5,.4-rand()*23.6);else if(zone<.8)mp.push(-1.3-rand()*5.8,.2+rand()*2.5,-2.5-rand()*9);else mp.push(-1.3-rand()*5.8,.2+rand()*2.5,-13.7-rand()*7.2)}
 moteGeo.setAttribute('position',new T.Float32BufferAttribute(mp,3))
 const motes=new T.Points(moteGeo,new T.PointsMaterial({size:.011,color:0x8f8778,transparent:true,opacity:.35,depthWrite:false}))
 fx.add(motes)

 // ================================================================ 10. 조명(최대 5개: 손전등 1 + 비상등 2 + EVO 1 + 유지실 1)
 const W=(x,y,z)=>new T.Vector3(x+O.x,y+O.y,z+O.z)
 const emerA=new T.PointLight(0xff2a12,0,10,1.6);emerA.position.copy(W(.5,2.3,-5.6))
 const emerB=new T.PointLight(0xff2a12,0,10,1.6);emerB.position.copy(W(.5,2.3,-20.2))
 const evoLight=new T.PointLight(0x5fd8c4,0,5,1.8);evoLight.position.copy(W(1.55,2.0,-13.8))
 const lifeLight=new T.PointLight(0xffb070,0,7,1.6);lifeLight.position.copy(W(-3.7,2.3,-18.4))
 const flashlight=new T.SpotLight(0xfff0d8,0,20,.42,.6,1.0);flashlight.position.copy(W(0,1.5,0))
 flashlight.target.position.copy(W(0,1.4,-5))
 rig.add(emerA,emerB,evoLight,lifeLight,flashlight,flashlight.target)

 // ---------------------------------------------------------------- 느티나무 싹
 function makeSeedling(parent,x,y,z,delay,yaw,size=1){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(size);parent.add(g)
  const stemM=new T.MeshStandardMaterial({color:0x8a4535,roughness:.6})
  const stem=new T.Mesh(new T.CylinderGeometry(.0022,.0032,1,6),stemM);stem.geometry.translate(0,.5,0);g.add(stem)
  // 떡잎: 둥근 타원 두 장
  const cotM=new T.MeshStandardMaterial({color:0x86ad52,roughness:.55,side:T.DoubleSide})
  const cot=new T.Group();g.add(cot)
  const cotL=[-1,1].map(s=>{const p=new T.Group();p.rotation.y=s>0?0:Math.PI;cot.add(p);const m=new T.Mesh(ellipseLeaf(.022,.0105),cotM);m.rotation.x=-Math.PI/2;p.add(m);return p})
  // 본잎: 톱니 가장자리 긴 타원 두 장
  const leafM=new T.MeshStandardMaterial({color:0x4f8a34,roughness:.5,side:T.DoubleSide})
  const tl=new T.Group();g.add(tl)
  const trueL=[-1,1].map(s=>{const p=new T.Group();p.rotation.y=s>0?Math.PI/2:-Math.PI/2;tl.add(p);const m=new T.Mesh(serratedLeaf(.072,.029,7),leafM);m.rotation.x=-Math.PI/2;p.add(m)
   const pet=new T.Mesh(new T.CylinderGeometry(.0009,.0011,.008,4),stemM);pet.rotation.z=Math.PI/2;pet.position.x=-.004;void pet;return p})
  return {g,stem,cot,cotL,tl,trueL,delay,update(growth,time,wob){
   const k=clamp01((growth-delay)/(1-delay))
   g.visible=k>.02
   if(!g.visible)return
   const hypo=.005+.045*smooth(k/.38),epi=.03*smooth((k-.45)/.5)
   stem.scale.y=hypo+epi
   const sway=Math.sin(time*1.3+yaw*3)*.03+wob
   g.rotation.z=sway*.4;g.rotation.x=sway*.25
   // 막 나온 싹(갈고리 모양): 떡잎이 아래로 접혀 있다가 펼쳐진다
   const open=smooth((k-.12)/.25),cs=.35+.65*smooth((k-.04)/.3)
   cot.position.y=hypo;cot.scale.setScalar(cs)
   cotL.forEach(p=>{p.rotation.z=0;p.children[0].rotation.x=-Math.PI/2+(1-open)*1.35})
   cot.rotation.z=(1-open)*.5
   const ts=smooth((k-.45)/.5)
   tl.visible=ts>.01;tl.position.y=hypo+epi;tl.scale.setScalar(.15+.85*ts)
   trueL.forEach(p=>{p.children[0].rotation.x=-Math.PI/2+.75-.45*ts})
  }}
 }
 function ellipseLeaf(len,wid){const s=new T.Shape();s.moveTo(0,0);s.bezierCurveTo(wid,len*.1,wid*1.1,len*.85,0,len);s.bezierCurveTo(-wid*1.1,len*.85,-wid,len*.1,0,0);const g=new T.ShapeGeometry(s,8);return g}
 function serratedLeaf(len,wid,teeth){
  const s=new T.Shape();s.moveTo(0,0)
  const N=teeth*2,side=[]
  for(let i=1;i<=N;i++){const t=i/(N+1),w=Math.sin(Math.PI*Math.pow(t,.85))**.9*wid*(1-.15*t);side.push([w*(i%2?1:.8),t*len+(i%2?len*.012:0)])}
  side.forEach(([x,y])=>s.lineTo(x,y));s.lineTo(0,len*1.04)
  side.slice().reverse().forEach(([x,y])=>s.lineTo(-x,y));s.lineTo(0,0)
  const g=new T.ShapeGeometry(s)
  // 가운데 잎맥을 따라 살짝 접힌 모양
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i);p.setZ(i,Math.abs(X)*.35)}
  g.computeVertexNormals();return g
 }

 // ================================================================ 공개 정보
 const toWorld=([x,y,z,n])=>[x+O.x,y+O.y,z+O.z,n]
 const points3={hatch:[WALL_X+.12,1.08,HATCH_Z,'정비 해치']}
 for(const [k,v] of Object.entries(LOCAL))points3[k]=toWorld(v)
 for(const [k,p] of Object.entries(plates))points3[k]=toWorld([...p.point,'캡슐 '+p.cap.no+' 이름판'])
 const parts={hatch:hatchG,hatchB:hatchBG,breaker:breakerG,caplog:caplogG,lifedoor:doorG,evo:evoG,panel:panelG,locker:lockerG,generator:genG,nursery:nurseryG,desk:deskG,airlock:airG,suits:suitG}
 for(const [k,p] of Object.entries(plates))parts[k]=p.group
 const interactables=Object.entries(points3).map(([key,[x,y,z,name]])=>({key,name,object3D:parts[key],point:[x,y,z],chapter:3}))
 function walkable(state={}){
  const rects=state.c3?.lifeopen?WALK.concat(WALK_LIFE):WALK
  return rects.map(r=>({name:r.name,x0:r.x0+O.x,x1:r.x1+O.x,z0:r.z0+O.z,z1:r.z1+O.z}))
 }
 const arrival={
  corridor:{pos:W(0,1.6,-.35),yaw:0},          // 통로 입구, 안쪽(−z)을 본다
  workroom:{pos:new T.Vector3(-3.7,1.6,HATCH_Z),yaw:-Math.PI/2}, // 작업실 해치 앞, 방 안(+x)을 본다
  storage:{pos:W(-.6,1.6,STORE_Z),yaw:-Math.PI/2}  // 정비고 창고에서 나옴: 창고 문 앞에서 통로 쪽(+x)을 본다
 }
 // 막힌 자리(세계 좌표). 생명 유지실 안이라 lifeopen 전에는 어차피 걷는 범위 밖
 const blockers=BLOCK.map(r=>({name:r.name,x0:r.x0+O.x,x1:r.x1+O.x,z0:r.z0+O.z,z1:r.z1+O.z}))
 // 구역 안 공용 조명 어둡게: 작업실 반구광·해·안개는 world.js가 매 프레임 되돌리므로,
 // 장면 그리기 직전(scene.onBeforeRender, 광원 정리 전)에 구역 안일 때만 배율을 곱한다. 같은 프레임의 여러 번 그리기에도 한 번만.
 const ambience={hemi:.1,sun:0,fog:{color:0x050506,near:3,far:22},enabled:true}
 let inZoneNow=false,savedFog=null
 const scaled=new Map()
 const prevBefore=scene.onBeforeRender
 scene.onBeforeRender=function(...a){
  prevBefore?.apply(this,a)
  if(!ambience.enabled)return
  for(const l of scene.children){
   if(!(l.isHemisphereLight||l.isDirectionalLight||l.isAmbientLight))continue
   const last=scaled.get(l)
   if(!inZoneNow){scaled.delete(l);continue}
   if(last!=null&&Math.abs(l.intensity-last)<1e-6)continue // 이번 프레임에 이미 줄임
   const k=l.isDirectionalLight?ambience.sun:ambience.hemi
   l.intensity*=k;scaled.set(l,l.intensity)
  }
 }
 function setFog(on){
  if(!scene.fog)return
  if(on&&!savedFog){savedFog={c:scene.fog.color.getHex(),n:scene.fog.near,f:scene.fog.far};scene.fog.color.setHex(ambience.fog.color);scene.fog.near=ambience.fog.near;scene.fog.far=ambience.fog.far}
  else if(!on&&savedFog){scene.fog.color.setHex(savedFog.c);scene.fog.near=savedFog.n;scene.fog.far=savedFog.f;savedFog=null}
 }

 // ================================================================ 상태 반영
 const pokes=new Map()
 const base=new Map()
 for(const [k,o] of Object.entries(parts))base.set(k,o.position.clone())
 let leakA=1,leakB=1,doorOpen=0,doorForce=null,spin=0,ang=0,lockOpen=0,breakerUp=0,ledT=0,memKey='',logT=0,flick=1,hatchOpen=0
 const lv=new T.Vector3(),view=new T.Vector3(),fwd=new T.Vector3(),right=new T.Vector3(),UP=new T.Vector3(0,1,0)
 const DEFAULT_CIRC={cap7:true,lamps:30,hall:true,memA:true,memB:true,memC:true}
 function update(dt,time,state={},opts={}){
  const c=state.c3||{},circ={...DEFAULT_CIRC,...(c.circuits||{})}
  const visible=opts.visible??true,inZone=visible&&(opts.inZone??true)
  hatchRoot.visible=true
  // 작업실 해치: 3장에서만 호박색 표시등이 깜빡인다
  hatchLamp.material.color.setHex(visible&&!c.hatch?0xffa040:0x2a1404).multiplyScalar(visible&&!c.hatch?.55+.45*Math.sin(time*3)**2:1)
  dt=Math.min(dt,.1)
  hatchOpen=damp(hatchOpen,0,4,dt);hatchDoor.rotation.y=-hatchOpen
  applyPokes(time,['hatch'])
  root.visible=inZone;rig.visible=visible
  inZoneNow=inZone&&ambience.enabled&&opts.ambience!==false;setFog(inZoneNow)
  if(!inZone){for(const l of [emerA,emerB,evoLight,lifeLight,flashlight])l.intensity=0;return}

  // 비상등: 차단기 올림 + 통로 회로 켜짐
  const hall=!!c.lights&&circ.hall!==false
  breakerUp=damp(breakerUp,c.lights?1:0,10,dt);breakerLever.rotation.z=-(breakerUp-.5)*1.4
  breakerLed.material.color.setHex(hall?0x40ff60:c.lights?0xffa020:0x3a0806)
  // 낡은 비상등: 가끔 깜빡이고 켜질 때 한 번 더듬는다
  const f=(time%9.7)<.25&&Math.sin(time*61)>.2?.35:(time%23)<.08?.1:1
  flick=damp(flick,hall?f:0,hall?18:6,dt)
  emerA.intensity=9*flick;emerB.intensity=9*flick*(.92+.08*Math.sin(time*.7))
  // 그림자 없는 점광원이 벽을 뚫고 방 안을 붉게 물들이지 않게: 보는 사람이 방 안이면 통로 비상등을 줄인다
  if(opts.viewer){lv.copy(opts.viewer).sub(O)
   const inRoom=lv.x<-1.3,inLife=inRoom&&lv.z<-13.4,inCryo=inRoom&&lv.z>-11.8
   leakA=damp(leakA,inCryo?.45:1,5,dt);leakB=damp(leakB,inLife?.15:1,5,dt)}
  emerA.intensity*=leakA;emerB.intensity*=leakB
  emerSprite.opacity=.85*flick;emerMat.color.setHex(0x200303).lerp(new T.Color(0xff2a12),flick)
  // EVO: 늘 켜짐(눈과 LED가 통로 가운데의 표지가 된다)
  const memOn={A:circ.memA!==false,B:circ.memB!==false,C:circ.memC!==false}
  const breathe=.75+.25*Math.sin(time*(c.evo?1.6:.9))
  evoLight.intensity=(1.6+(c.evo?.6:0))*breathe
  eye.material.color.setHex(0x2fd6c0).multiplyScalar(.55+.45*breathe);eyeGlow.material.opacity=.35+.3*breathe
  const mk=''+memOn.A+memOn.B+memOn.C
  if(mk!==memKey){memKey=mk;memMods.forEach(m=>m.draw(memOn[m.id.slice(3)]))}
  memMods.forEach((m,i)=>{const on=memOn[m.id.slice(3)];m.lamp.material.color.setHex(on?0x46ff8a:0x2a0503).multiplyScalar(on?.75+.25*Math.sin(time*2+i):1);m.halo.material.opacity=on?.55:0})
  if((ledT-=dt)<=0){ledT=.06
   ledInfo.forEach((L,i)=>{
    const dead=L.dead||(L.grp&&!memOn['ABC'[L.grp-1]])
    if(!dead&&rand()<L.rate*.06)L.on=!L.on
    const on=!dead&&L.on
    ledCol.setHex(on?[0x3cff70,0xffb030,0x4aa8ff][L.hue]:dead&&L.grp?0x1a0302:0x050605)
    leds.setColorAt(i,ledCol)
   })
   leds.instanceColor.needsUpdate=true
  }
  // 배전반 손잡이·전력계
  const on={freezer:true,cond:true,cap7:circ.cap7!==false,lamps:circ.lamps,hall:circ.hall!==false,memA:memOn.A,memB:memOn.B,memC:memOn.C}
  toggles.forEach(p=>{const v=on[p.userData.id],t=typeof v==='number'?v/30:v?1:0;p.rotation.z=damp(p.rotation.z,-(t-.5)*1.2,10,dt);p.userData.led.material.color.setHex(t>0?0x30c050:0x401008)})
  const used=18+8+(on.cap7?12:0)+(on.lamps??30)+(on.hall?8:0)+(memOn.A?8:0)+(memOn.B?8:0)+(memOn.C?8:0)
  panelNeedle.rotation.z=-(-135+clamp01(used/100)*270)*Math.PI/180+Math.sin(time*17)*.006
  // 캡슐 기록 단말기
  if((logT-=dt)<=0){logT=.3;drawLog(time,!!c.caplog)}
  logScreen.color.setScalar(.5+.06*Math.sin(time*40)*((time%5)<.2?1:0)+(c.caplog?.15:0))
  // 생명 유지실 문
  const tDoor=doorForce!=null?doorForce:c.lifeopen?1:0
  doorOpen=damp(doorOpen,tDoor,tDoor>doorOpen?1.6:3,dt)
  doorPanel.position.z=-16.5-doorOpen*1.0
  doorPanel.position.x=-1.31+Math.sin(time*30)*.0015*(doorOpen>.02&&doorOpen<.97?1:0)
  doorLamp.material.color.setHex(doorOpen>.5?0x40ff70:c.tried&&!c.power?0xffa020:0xff2a10).multiplyScalar(!c.lifeopen&&c.tried?.5+.5*((time*2|0)%2):.85)
  // 유지실 안: 문이 열리면 비상 조명, 발생기가 돌면 밝아짐
  const lifeVis=doorOpen>.01||!!c.lifeopen
  life.visible=lifeVis
  spin=damp(spin,c.gen?14:0,c.gen?.45:.25,dt);ang+=spin*dt;rotor.rotation.z=ang
  lifeLight.intensity=lifeVis?(c.gen?5.5:2.2)*(c.gen?1:.85+.15*Math.sin(time*5.3)*Math.sin(time*2.1)):0
  lifeLight.color.setHex(c.gen?0xffd6a8:0xffa060)
  genLamp.material.color.setHex(c.gen?0x40ff70:0xff2a10).multiplyScalar(c.gen?.9:.4+.6*((time*1.5|0)%2))
  genG.position.x=base.get('generator').x+(spin>.5&&spin<13?Math.sin(time*70)*.002:0)
  filterCart.material.color.setHex(c.gen?0x55554c:0x3b2a18)
  lockOpen=damp(lockOpen,c.filter?1:0,2.5,dt);lockerDoor.rotation.y=-lockOpen*1.75
  filterBox.visible=!c.filter
  heaterMat.color.setHex(c.lifeopen?0xff6a20:0x1a0a04).multiplyScalar(c.lifeopen?.45+.1*Math.sin(time*1.1):1)
  soilMat.color.setHex(c.plant3?0x8a7058:0xb8a58c)
  const g=c.plant3||opts.growth>0?clamp01(opts.growth??0):0
  const nw=wobble('nursery',time)
  seedlings.forEach(s=>s.update(g,time,nw*.5))
  clipSheet.rotation.z=c.order?.12:0
  // 기밀문 경광등: 천천히 도는 붉은 빛
  const b=(Math.sin(time*2.4)+1)/2
  beacon.material.color.setHex(0x400806).lerp(new T.Color(0xff3015),b**3)
  airScreen.material.color.setScalar(.75+.05*Math.sin(time*13)*((time%7)<.3?1:0))
  // 물방울: 관에서 떨어져 웅덩이에 고리를 남긴다
  drips.forEach(D=>{const k=((time+D.off)%D.period)/D.period,fall=.35
   if(k<1-fall/D.period*2.5){D.d.position.y=D.top;D.d.scale.setScalar(.4+k*.6);D.r.material.opacity=Math.max(0,.35-(k*D.period)*.25);D.r.scale.setScalar(.03+k*D.period*.09)}
   else{const u=(k-(1-fall/D.period*2.5))/(fall/D.period*2.5);D.d.position.y=D.top-(D.top-.02)*u*u;D.d.scale.setScalar(1);D.r.material.opacity=0}})
  motes.position.y=Math.sin(time*.13)*.08;motes.position.x=Math.sin(time*.07)*.05
  // 찌르기 반응
  applyPokes(time,Object.keys(parts).filter(k=>k!=='hatch'&&k!=='nursery'))
  // 손전등: 카메라 조금 오른쪽 아래에서 시선 방향으로
  if(opts.flashlight&&opts.viewer){
   if(opts.viewDir)fwd.copy(opts.viewDir).normalize();else if(opts.camera)opts.camera.getWorldDirection(fwd);else fwd.set(0,0,-1)
   right.crossVectors(fwd,UP).normalize()
   view.copy(opts.viewer).addScaledVector(right,.18).addScaledVector(UP,-.22)
   flashlight.position.lerp(view,1-Math.exp(-30*dt))
   flashlight.target.position.lerp(view.addScaledVector(fwd,6),1-Math.exp(-14*dt))
   flashlight.target.updateMatrixWorld()
   flashlight.intensity=damp(flashlight.intensity,11*((time%13)<.12?.6:1),12,dt)
  }else flashlight.intensity=damp(flashlight.intensity,0,14,dt)
 }
 function wobble(key,time){const p=pokes.get(key);if(!p)return 0;const t=time-p.t;if(t>1.5||t<0){pokes.delete(key);return 0}return p.a*Math.exp(-t*4)*Math.sin(t*38)}
 function applyPokes(time,keys){
  for(const k of keys){const o=parts[k],b=base.get(k);if(!o||!b)continue
   const w=wobble(k,time);o.position.set(b.x+w*.006,b.y+Math.abs(w)*.003,b.z)}
 }
 function poke(key,time,amount=1){pokes.set(key,{t:time,a:amount})}
 function setDoor(v){doorForce=v==null?null:clamp01(v)}

 return {
  root,O,points3,interactables,walkable,blockers,arrival,update,poke,setDoor,
  flashlight,lights:{emerA,emerB,evoLight,lifeLight,flashlight},capsules:CAPSULES,ambience,
  hatch:{object3D:hatchG,root:hatchRoot,open(v=1){hatchOpen=v}}
 }
}
