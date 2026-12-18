import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {weather} from './weather.js'
import {createBean,createSunflower} from './crops.js'

// 2장 「작은 온실 — 물길」 소품. greenhouse.js(z 6~12) 위에 덧붙이기만 하고 원래 장면은 건드리지 않는다.
// createChapter2Scene(scene) -> {root, update(dt,time,state,opts), interactables, points, valve, gauge, tank, mixer, freezer, hydro, sunbed, lamp2, vents, radio, log, crops, poke}
// state.c2 플래그(chapter2.md 11절)로 모습이 정해지고, 각 setXxx(값)는 그 위에 덮어쓴다(null이면 다시 상태를 따름).
// opts = {visible, growth|{bean,sun}, viewer(Vector3)}

// 조준 지점 [x,y,z,이름] (chapter2.md points2에서 겹치는 곳만 옮김: mixer는 수조에 가려 위로, radio는 재배대 끝을 피해)
export const points2={
 log:[-1.66,.93,6.6,'정비 일지'],
 tank:[2.53,1.29,6.95,'양액 탱크'],
 valve:[2.52,1.15,7.95,'주 급수 밸브'],
 mixer:[-2.33,1.38,7.95,'양액 배합기'],
 freezer:[0,1,10.42,'종자 냉동고'],
 hydro:[-1.65,1.35,9,'수경 재배대'],
 sunbed:[1.65,1.3,9.5,'해바라기 화분'],
 lamp2:[1.7,2.45,10,'재배등'],
 vent1:[2.8,1.85,9.95,'환기창 레버'],
 vent2:[-2.8,1.85,9.95,'환기창 레버'],
 vent3:[-2.8,1.85,6.3,'환기창 레버'],
 radio:[-1.3,1.06,11.47,'통신 콘솔']
}

const damp=(a,b,k,dt)=>T.MathUtils.damp(a,b,k,dt)
const clamp01=x=>x<0?0:x>1?1:x

export function createChapter2Scene(scene){
 const root=new T.Group();root.name='Chapter2';scene.add(root)
 let seed=2314
 const rand=()=>(seed=seed*16807%2147483647)/2147483647

 // ---------------------------------------------------------------- 재질
 const loader=new T.TextureLoader(),photos={}
 const photo=n=>photos[n]??=loader.load('/tex/'+n+'.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4})
 const mats=new Map()
 const paint=(hex,{rough=.62,metal=.2,map=null,amount=.85,fade=.4}={})=>{
  const k=[hex,rough,metal,map,amount].join()
  if(!mats.has(k))mats.set(k,weather(new T.MeshStandardMaterial({color:hex,roughness:rough,metalness:metal,map:map&&photo(map)}),{amount,fade}))
  return mats.get(k)
 }
 const basic=hex=>new T.MeshBasicMaterial({color:hex})
 const iron=paint(0x343a38,{metal:.35}),ironD=paint(0x22282a,{metal:.3}),rust=paint(0x5a3322,{rough:.85,metal:.15}),steel=paint(0x6d7370,{rough:.45,metal:.55})
 const brass=paint(0x7d6a3e,{rough:.4,metal:.65,amount:.6}),rubber=paint(0x17191a,{rough:.9,metal:0,amount:.4}),red=paint(0x7a3a2a,{rough:.7,metal:.2})
 const olive=paint(0x9ea08c,{map:'wall',rough:.7,metal:.25,amount:.6}),drab=paint(0x6e7468,{map:'wall',rough:.72,metal:.25,amount:.6})
 const cement=paint(0x9a9284,{map:'concrete',rough:.85,metal:.05,amount:.5}),grey=paint(0x5a5f58,{map:'wall',rough:.65,metal:.2,amount:.7})
 const foam=paint(0x6c675b,{rough:.95,metal:0,amount:1}),wool=paint(0x9c8358,{rough:1,metal:0,amount:.3}),tape=paint(0xa89a78,{rough:.9,metal:0,amount:.3})
 const duct=paint(0x7a7c78,{rough:.5,metal:.3,amount:.4}),board=paint(0x4e3b2a,{rough:.85,metal:0,amount:.4})
 const lime=basic(0x8a5a22),dim=basic(0x2a2a26) // 수위 띠: 약한 호박색

 // 캔버스 텍스처
 function canvas(w,h,draw,{alpha=false}={}){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const c=cv.getContext('2d');draw(c,w,h)
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  t.userData={c,cv};return t
 }
 const decal=(tex,{rough=.9,transparent=true,emissive=false}={})=>emissive
  ?new T.MeshBasicMaterial({map:tex,transparent,toneMapped:true})
  :new T.MeshStandardMaterial({map:tex,transparent,roughness:rough,metalness:0,alphaTest:transparent?.02:0})
 // 낡은 손글씨: 흐린 연필 줄 + 한글 몇 마디
 function scribble(c,x,y,w,ink,n=1){
  c.strokeStyle=ink;c.lineWidth=1.4;c.beginPath()
  let px=x;c.moveTo(px,y)
  while(px<x+w){const s=4+rand()*7;c.quadraticCurveTo(px+s*.5,y-3-rand()*5*n,px+s,y+(rand()-.5)*3);px+=s;if(rand()<.08){px+=6;c.moveTo(px,y)}}
  c.stroke()
 }
 function stains(c,w,h,n,color){for(let i=0;i<n;i++){const r=rand()**2*w*.12+2;const g=c.createRadialGradient(0,0,0,0,0,r);c.save();c.translate(rand()*w,rand()*h);g.addColorStop(0,color);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()}}

 // ---------------------------------------------------------------- 묶음 그리기
 const tmp=new T.Object3D()
 const list=new Map()
 function add(geo,m,x,y,z,rx=0,ry=0,rz=0){
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(1,1,1);tmp.updateMatrix()
  geo.applyMatrix4(tmp.matrix)
  if(!list.has(m))list.set(m,[]);list.get(m).push(geo)
 }
 const box=(m,x,y,z,w,h,d,rx,ry,rz)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,rx,ry,rz)
 const cyl=(m,x,y,z,r,h,rx,ry,rz,seg=14,rt=r)=>add(new T.CylinderGeometry(rt,r,h,seg),m,x,y,z,rx,ry,rz)
 const quad=(m,x,y,z,w,h,rx,ry,rz)=>add(new T.PlaneGeometry(w,h),m,x,y,z,rx,ry,rz)
 // 두 점 사이 관
 function pipe(m,a,b,r,seg=12){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),len=A.distanceTo(B)
  const g=new T.CylinderGeometry(r,r,len,seg)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()))
  g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2)
  if(!list.has(m))list.set(m,[]);list.get(m).push(g)
 }
 function hose(m,r,...pts){add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),28,r,7,false),m,0,0,0)}
 function flush(target){
  for(const [m,geos] of list){
   const g=mergeGeometries(geos);geos.forEach(x=>x.dispose())
   const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;target.add(mesh)
  }
  list.clear();return target
 }
 // 평면 메시 방향: 글자 오른쪽·위쪽 축을 직접 준다
 const V=(x,y,z)=>new T.Vector3(x,y,z)
 function orient(m,r,u){m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(r,u,r.clone().cross(u)));return m}
 const group=(name,parent=root)=>{const g=new T.Group();g.name=name;parent.add(g);return g}
 // 경첩·손잡이처럼 따로 움직이는 부분: 피벗 그룹 안에서 지역 좌표로 만든다
 function pivot(parent,x,y,z,build){const p=new T.Group();p.position.set(x,y,z);parent.add(p);build();flush(p);return p}

 // ---------------------------------------------------------------- 주 급수 밸브 + 압력계 (오른쪽 벽, z 7.95)
 const valveG=group('valve')
 {
  const X=2.74,Z=7.95
  pipe(rust,[X,.72,Z],[X,2.5,Z],.045)
  cyl(iron,X,2.52,Z,.06,.08) // 위 주 배관과 만나는 이음
  pipe(rust,[X,.72,Z],[X,.72,7.26],.045)
  cyl(iron,X,.72,Z,.058,.1) // 꺾이는 곳
  cyl(iron,X,.72,7.28,.075,.025,Math.PI/2)
  for(let k=0;k<6;k++){const a=k/6*Math.PI*2;cyl(steel,X+Math.cos(a)*.058,.72+Math.sin(a)*.058,7.295,.007,.02,Math.PI/2,0,0,6)}
  // 벽 고정 띠
  for(const y of [.95,1.9,2.3]){box(ironD,X+.01,y,Z,.12,.03,.11);box(ironD,2.86,y,Z,.08,.05,.05)}
  // 게이트 밸브 몸통 + 플랜지 + 볼트
  cyl(iron,X,1.15,Z,.075,.2,0,0,0,16)
  for(const y of [1.04,1.26]){cyl(iron,X,y,Z,.09,.026,0,0,0,16);for(let k=0;k<6;k++){const a=k/6*Math.PI*2;cyl(steel,X+Math.cos(a)*.074,y+.016,Z+Math.sin(a)*.074,.008,.014,0,0,0,6)}}
  cyl(rust,X,1.15,Z,.078,.06,0,0,0,16)
  cyl(iron,X-.11,1.15,Z,.032,.16,0,0,Math.PI/2) // 보닛
  cyl(brass,X-.2,1.15,Z,.036,.03,0,0,Math.PI/2,6) // 패킹 너트
  cyl(steel,X-.24,1.15,Z,.012,.08,0,0,Math.PI/2,8) // 스핀들
  // 압력계: 짧은 티 위로 원형 눈금판(통로 쪽을 본다)
  pipe(rust,[X,1.5,Z],[X-.07,1.5,Z],.016,8)
  cyl(iron,X-.09,1.5,Z,.094,.035,0,0,Math.PI/2,24)
  cyl(brass,X-.105,1.5,Z,.1,.01,0,0,Math.PI/2,24)
  flush(valveG)
 }
 // 잠금 꼬리표(2241년 EVO 잠금)
 const tagTex=canvas(128,192,(c,w,h)=>{
  c.fillStyle='#b9a37a';c.fillRect(0,0,w,h);stains(c,w,h,14,'#5a3c1f66')
  c.fillStyle='#8a2a1c';c.fillRect(0,22,w,34);c.fillStyle='#e7d6b0';c.font='bold 22px monospace';c.fillText('LOCKED',18,48)
  c.fillStyle='#2b2620';c.font='15px monospace';c.fillText('MAIN SUPPLY',12,86);c.fillText('2241.06.02',12,108);c.fillText('— EVO',12,130)
  c.beginPath();c.arc(64,12,7,0,7);c.fillStyle='#2b2620';c.fill()
 },{alpha:false})
 {
  const tag=new T.Mesh(new T.PlaneGeometry(.06,.09),decal(tagTex,{transparent:false}))
  tag.position.set(2.6,1.02,7.99);tag.rotation.set(0,-Math.PI/2,.12);valveG.add(tag)
  hose(steel,.0015,[2.54,1.14,7.97],[2.58,1.09,7.99],[2.6,1.066,7.99])
  flush(valveG)
 }
 // 핸들: 붉은 칠이 벗겨진 바퀴(축은 x)
 const handle=pivot(valveG,2.48,1.15,7.95,()=>{
  add(new T.TorusGeometry(.16,.018,8,40),red,0,0,0,0,Math.PI/2)
  for(let k=0;k<5;k++){const a0=rand()*6.28;add(new T.TorusGeometry(.16,.0186,6,8,.25+rand()*.5),rust,0,0,0,a0,Math.PI/2)}
  for(let k=0;k<4;k++){const a=k/4*Math.PI*2+.4;cyl(red,0,Math.sin(a)*.08,Math.cos(a)*.08,.011,.16,a)}
  cyl(iron,0,0,0,.035,.05,0,0,Math.PI/2,12)
  cyl(steel,-.03,0,0,.016,.03,0,0,Math.PI/2,6)
  box(rust,0,.16,0,.04,.03,.025) // 손에 쥐어 녹이 닳은 자리
 })
 // 바늘과 눈금판
 const dialTex=canvas(256,256,(c,w)=>{
  c.fillStyle='#d8ceb4';c.fillRect(0,0,w,w)
  const cx=128,R=104,ang=b=>(-135+b/4*270-90)*Math.PI/180
  c.lineWidth=14;c.strokeStyle='#4f7a4a';c.beginPath();c.arc(cx,cx,R-12,ang(2),ang(2.6));c.stroke()
  c.strokeStyle='#8a2a1c';c.beginPath();c.arc(cx,cx,R-12,ang(3),ang(4));c.stroke()
  c.strokeStyle='#211d18';c.lineWidth=2
  for(let i=0;i<=40;i++){const a=ang(i/10),l=i%10?8:18;c.beginPath();c.moveTo(cx+Math.cos(a)*R,cx+Math.sin(a)*R);c.lineTo(cx+Math.cos(a)*(R-l),cx+Math.sin(a)*(R-l));c.stroke()}
  c.fillStyle='#211d18';c.font='bold 22px sans-serif';c.textAlign='center'
  for(let i=0;i<=4;i++){const a=ang(i);c.fillText(i,cx+Math.cos(a)*(R-34),cx+Math.sin(a)*(R-34)+8)}
  c.font='13px monospace';c.fillText('bar',cx,cx+46)
  stains(c,w,w,10,'#5b432566');const g=c.createRadialGradient(cx,cx,70,cx,cx,128);g.addColorStop(0,'#0000');g.addColorStop(1,'#3a2a1688');c.fillStyle=g;c.fillRect(0,0,w,w)
 })
 const dial=new T.Mesh(new T.CircleGeometry(.086,32),new T.MeshStandardMaterial({map:dialTex,roughness:.6}))
 dial.position.set(2.627,1.5,7.95);dial.rotation.y=-Math.PI/2;valveG.add(dial)
 const needle=new T.Group();needle.position.set(2.622,1.5,7.95);needle.rotation.y=-Math.PI/2;valveG.add(needle)
 {const n=new T.Mesh(new T.BoxGeometry(.006,.07,.002),basic(0x1a1512));n.position.y=.028;needle.add(n);const h=new T.Mesh(new T.CircleGeometry(.009,12),steel);needle.add(h)}
 const gaugeGlass=new T.Mesh(new T.CircleGeometry(.088,32),new T.MeshStandardMaterial({map:photo('grime'),color:0xd8d4c4,transparent:true,opacity:.35,roughness:.15,metalness:.1,depthWrite:false}))
 gaugeGlass.position.set(2.615,1.5,7.95);gaugeGlass.rotation.y=-Math.PI/2;valveG.add(gaugeGlass)
 // 물방울: 패킹 너트에서 3초에 한 방울, 바닥에 젖은 자국
 const drop=new T.Mesh(new T.SphereGeometry(.006,6,4),new T.MeshStandardMaterial({color:0x6f7d78,roughness:.05,metalness:.2}))
 drop.position.set(2.54,1.12,7.95);valveG.add(drop)
 const wetTex=canvas(128,128,(c)=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000a');g.addColorStop(.7,'#0006');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})
 const wet=new T.Mesh(new T.PlaneGeometry(.5,.4),new T.MeshBasicMaterial({map:wetTex,transparent:true,depthWrite:false,opacity:0}))
 wet.rotation.x=-Math.PI/2;wet.position.set(2.55,.03,7.95);valveG.add(wet)

 // ---------------------------------------------------------------- 양액 탱크 수위계 (오른쪽 앞 탱크 x 2.53, z 6.95)
 const tankG=group('tank')
 const TX=2.53,TZ=6.95,sx=TX-.405
 {
  for(const y of [.45,1.95]){pipe(steel,[sx,y,TZ],[TX-.33,y,TZ],.012,8);cyl(steel,sx,y,TZ,.026,.04,0,0,0,10)}
  box(ironD,sx-.004,1.2,TZ+.05,.01,1.46,.03) // 눈금 받침
  flush(tankG)
 }
 const scaleTex=canvas(32,512,(c,w,h)=>{c.fillStyle='#24292a';c.fillRect(0,0,w,h);c.fillStyle='#d8c9a0';c.font='bold 14px monospace'
  for(let i=0;i<=12;i++){const y=h-12-i/12*(h-24);c.fillRect(0,y,i%4?8:16,2);if(i%4===0)c.fillText(i,17,y+5)}stains(c,w,h,6,'#c9c2b055')})
 {const s=new T.Mesh(new T.PlaneGeometry(.03,1.46),new T.MeshStandardMaterial({map:scaleTex,roughness:.8}));s.position.set(sx-.01,1.2,TZ+.05);s.rotation.y=-Math.PI/2;tankG.add(s)}
 const sight=new T.Mesh(new T.CylinderGeometry(.02,.02,1.46,12,1,true),new T.MeshStandardMaterial({color:0xbfc4b8,map:photo('grime'),transparent:true,opacity:.3,roughness:.12,metalness:.1,depthWrite:false}))
 sight.position.set(sx,1.2,TZ);tankG.add(sight)
 const column=new T.Mesh(new T.CylinderGeometry(.015,.015,1,10),new T.MeshStandardMaterial({color:0x1d3a35,roughness:.1,metalness:.1,emissive:0x0c2421,emissiveIntensity:.6}))
 column.geometry.translate(0,.5,0);column.position.set(sx,.47,TZ);tankG.add(column)
 const crust=new T.Mesh(new T.CylinderGeometry(.0165,.0165,.05,10),paint(0xcfc7b4,{rough:1,metal:0,amount:.3}));crust.position.set(sx,.495,TZ);tankG.add(crust)
 const level=new T.Mesh(new T.CylinderGeometry(.366,.366,.022,40,1,true),lime);level.position.set(TX,.42,TZ);tankG.add(level)
 const tankPick=new T.Mesh(new T.CylinderGeometry(.42,.42,1.9,16),new T.MeshBasicMaterial({visible:false}));tankPick.position.set(TX,1.29,TZ);tankG.add(tankPick)

 // ---------------------------------------------------------------- 양액 배합기 (왼쪽 벽, z 7.95)
 const mixerG=group('mixer')
 const MX=-2.43,MZ=7.95
 {
  box(olive,MX,.66,MZ,.4,1.32,.66)
  box(ironD,MX,.04,MZ,.42,.08,.68)
  box(iron,MX+.205,.66,MZ,.012,1.2,.6) // 앞판 테
  for(let k=0;k<3;k++){box(ironD,MX+.212,.3+k*.08,MZ,.008,.02,.4)} // 통풍구
  box(steel,MX+.212,.86,MZ-.2,.012,.12,.04);box(steel,MX+.212,.86,MZ+.2,.012,.12,.04)
  // 위: 비스듬한 조작판
  box(drab,MX+.1,1.36,MZ,.24,.05,.62,0,0,-.55)
  for(let k=0;k<3;k++){cyl(ironD,MX+.13,1.385,MZ+.1+k*.075,.018,.03,0,0,-.55,10);cyl(steel,MX+.14,1.395,MZ+.1+k*.075,.012,.02,0,0,-.55,6)}
  box(drab,MX-.12,1.34,MZ,.16,.04,.64) // 병 받침
  for(const z of [MZ-.29,MZ+.29])box(iron,MX-.12,1.42,z,.16,.14,.02)
  // 병 입구에서 기계로 들어가는 가는 관
  for(let k=0;k<3;k++){const z=MZ-.19+k*.19;hose(rubber,.006,[MX-.12,1.6,z],[MX-.04,1.66,z],[MX+.02,1.5,z+.02],[MX+.05,1.37,z])}
  // 수조로 가는 굵은 호스
  hose(rubber,.016,[MX+.12,.95,MZ+.33],[MX+.2,.98,MZ+.42],[-2.0,1.28,8.0],[-1.98,1.36,8.05],[-1.96,1.31,8.06])
  flush(mixerG)
 }
 // 병 3개: 탁한 유리 + 줄어드는 액면
 const bottles=[]
 const glassM=new T.MeshStandardMaterial({color:0x8d8a78,transparent:true,opacity:.42,roughness:.18,metalness:.05,depthWrite:false})
 ;[['A',0x8f5f20,6],['B',0x2c5d58,6],['pH−',0x6e2a1f,8]].forEach(([name,hex,max],k)=>{
  const z=MZ-.19+k*.19,y0=1.36
  const liq=new T.Mesh(new T.CylinderGeometry(.043,.043,1,14),new T.MeshStandardMaterial({color:hex,roughness:.25,metalness:0,emissive:hex,emissiveIntensity:.12}))
  liq.geometry.translate(0,.5,0);liq.position.set(MX-.12,y0+.005,z);liq.scale.y=.17;mixerG.add(liq)
  const g=new T.Mesh(new T.CylinderGeometry(.048,.05,.2,16,1,true),glassM);g.position.set(MX-.12,y0+.1,z);mixerG.add(g)
  cyl(rubber,MX-.12,y0+.215,z,.022,.03,0,0,0,10)
  cyl(glassM,MX-.12,y0+.205,z,.03,.012,0,0,0,10,.048)
  const lab=canvas(128,96,(c,w,h)=>{c.fillStyle='#c6b893';c.fillRect(0,0,w,h);stains(c,w,h,6,'#6a4a2455');c.fillStyle='#262119';c.font='bold 40px sans-serif';c.fillText(name,10,50);c.font='14px monospace';c.fillText(['NUTRI-A','NUTRI-B','ACID 10%'][k],10,80)})
  const l=new T.Mesh(new T.CylinderGeometry(.0505,.0505,.075,16,1,true,Math.PI*.2,Math.PI*1.1),new T.MeshStandardMaterial({map:lab,roughness:.9}))
  l.position.set(MX-.12,y0+.08,z);mixerG.add(l)
  bottles.push({liq,max})
 })
 flush(mixerG)
 // 표시창: EC·pH (어두운 호박색 액정)
 const lcd=canvas(256,128,()=>{})
 let lcdKey=''
 function drawLcd(ec,ph,lit){
  const k=ec+'/'+ph+'/'+lit;if(k===lcdKey)return;lcdKey=k
  const c=lcd.userData.c;c.fillStyle='#120d07';c.fillRect(0,0,256,128)
  c.fillStyle=lit?'#e8973a':'#4a3420';c.font='bold 40px monospace'
  c.fillText('EC '+(ec/100).toFixed(2),14,52);c.fillText('pH '+(ph/100).toFixed(2),14,104)
  c.fillStyle='#ffffff10';for(let y=0;y<128;y+=3)c.fillRect(0,y,256,1)
  lcd.needsUpdate=true
 }
 drawLcd(20,740,true)
 {const s=new T.Mesh(new T.PlaneGeometry(.2,.1),new T.MeshBasicMaterial({map:lcd}));s.position.set(MX+.128,1.392,MZ-.12);orient(s,V(0,0,-1),V(-Math.cos(.55),Math.sin(.55),0));mixerG.add(s)}
 // 한이솔 메모(배합기 옆판)
 {const t=canvas(160,200,(c,w,h)=>{c.fillStyle='#cdbf98';c.fillRect(0,0,w,h);stains(c,w,h,10,'#7a582a55');c.fillStyle='#2c2a36';c.font='italic 17px serif';c.fillText('EC 1.4',14,40);c.fillText('pH 6.0 언저리',14,66);c.fillText('진하게 주지',14,100);c.fillText('말 것.',14,124);c.font='13px serif';c.fillText('— 이솔',70,176)})
  const m=new T.Mesh(new T.PlaneGeometry(.11,.14),decal(t,{transparent:false}));m.position.set(MX+.213,1.08,MZ+.16);m.rotation.set(0,Math.PI/2,.06);mixerG.add(m)
  const tp=new T.Mesh(new T.PlaneGeometry(.05,.016),tape);tp.position.set(MX+.214,1.148,MZ+.16);tp.rotation.set(0,Math.PI/2,.1);mixerG.add(tp)}

 // ---------------------------------------------------------------- 종자 냉동고 앞판 (배양기 앞, z 10.4)
 const freezerG=group('freezer')
 const FZ=10.46,cols=[.24,.08,-.08,-.24],rows=[1.17,1,.83]
 {
  box(grey,0,1,FZ,.68,.56,.1)
  box(iron,0,1.29,FZ,.7,.025,.11);box(iron,0,.71,FZ,.7,.025,.11)
  for(const x of [-.35,.35])box(iron,x,1,FZ,.025,.6,.11)
  // 문 열 개(B-2, C-4 빼고)
  rows.forEach((y,r)=>cols.forEach((x,c)=>{if(r===1&&c===1||r===2&&c===3)return;box(drab,x,y,FZ-.06,.145,.14,.02);box(steel,x-.05,y,FZ-.075,.012,.05,.012)}))
  // 은색 덕트 테이프로 막은 금(위쪽 모서리)
  box(duct,-.17,1.27,FZ-.052,.2,.035,.004,0,0,.18);box(duct,.2,.73,FZ-.071,.16,.03,.004,0,0,-.1)
  // 배선과 컴프레서 관
  hose(rubber,.012,[.34,.75,FZ+.03],[.42,.6,FZ+.06],[.45,.2,10.7],[.45,.02,10.8])
  flush(freezerG)
 }
 // 위 표시판: 이름과 온도(빨간 숫자)
 {const t=canvas(256,48,(c,w,h)=>{c.fillStyle='#16191a';c.fillRect(0,0,w,h);c.fillStyle='#c9b48a';c.font='bold 18px monospace';c.fillText('SEED VAULT / 07',10,30);c.fillStyle='#0a0606';c.fillRect(176,8,72,32);c.fillStyle='#ff4a2a';c.font='bold 20px monospace';c.fillText('-18.2',182,31)})
  box(ironD,0,1.335,FZ-.01,.5,.06,.06);flush(freezerG)
  const m=new T.Mesh(new T.PlaneGeometry(.46,.05),new T.MeshBasicMaterial({map:t,color:0xb0a8a0}));m.position.set(0,1.335,FZ-.041);m.rotation.y=Math.PI;freezerG.add(m)}
 // 칸 표지·성에·테이프 이름표: 앞판 위 한 장
 const faceTex=canvas(512,420,(c,w,h)=>{
  c.clearRect(0,0,w,h)
  const px=x=>(.34-x)/.68*w,py=y=>(1.28-y)/.56*h
  c.font='bold 13px monospace';c.fillStyle='#d8d4c455'
  rows.forEach((y,r)=>cols.forEach((x,k)=>c.fillText('ABC'[r]+'-'+(k+1),px(x+.065),py(y+.055))))
  // 성에: 가장자리와 문틈
  for(let i=0;i<420;i++){const e=rand()**3,x=rand()<.5?e*w*.4:w-e*w*.4,y=rand()*h;c.fillStyle=`rgba(232,236,236,${.04+rand()*.12})`;c.fillRect(x,y,2+rand()*6,1+rand()*3)}
  for(let i=0;i<160;i++){c.fillStyle=`rgba(230,234,232,${.04+rand()*.07})`;c.fillRect(rand()*w,py(rows[Math.floor(rand()*3)]+.075)+rand()*4,3+rand()*10,1.5)}
 },{alpha:true})
 {const m=new T.Mesh(new T.PlaneGeometry(.68,.56),decal(faceTex));m.position.set(0,1,FZ-.0505);m.rotation.y=Math.PI;freezerG.add(m)}
 // 움직이는 문: 왼쪽 경첩, 앞면에 손글씨 테이프
 function door(x,y,label,sub){
  const p=new T.Group();p.position.set(x+.0725,y,FZ-.06);freezerG.add(p)
  box(drab,-.0725,0,0,.145,.14,.02);box(steel,-.122,0,-.015,.012,.05,.012);flush(p)
  const t=canvas(160,64,(c,w,h)=>{c.fillStyle='#b5a780';c.fillRect(0,0,w,h);stains(c,w,h,5,'#6a4a2444');c.fillStyle='#1f1c2a';c.font='bold 26px sans-serif';c.fillText(label,8,30);c.font='italic 16px serif';c.fillText(sub,8,54)})
  const m=new T.Mesh(new T.PlaneGeometry(.12,.048),decal(t,{transparent:false}));m.position.set(-.07,.03,-.0105);m.rotation.set(0,Math.PI,-.04);p.add(m)
  // 열린 칸 속: 어두운 구멍 + 성에 낀 테두리
  const hole=new T.Mesh(new T.PlaneGeometry(.13,.125),new T.MeshBasicMaterial({color:0x07090a}));hole.position.set(x,y,FZ-.0505);hole.rotation.y=Math.PI;freezerG.add(hole)
  const led=new T.Mesh(new T.SphereGeometry(.009,8,6),basic(0xff3a20));led.position.set(x-.058,y+.058,FZ-.074);freezerG.add(led)
  return {p,led,open:0,openAt:-1e9,was:false}
 }
 const doorB2=door(cols[1],rows[1],'B-2','콩·해바라기'),doorC4=door(cols[3],rows[2],'C-4','열지 말 것')
 // 문 열릴 때 찬 김
 const mistTex=canvas(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#eef3f3aa');g.addColorStop(1,'#eef3f300');c.fillStyle=g;c.fillRect(0,0,64,64)})
 const mists=[doorB2,doorC4].map(d=>{const s=new T.Sprite(new T.SpriteMaterial({map:mistTex,transparent:true,depthWrite:false,opacity:0}));s.position.copy(d.p.position).add(new T.Vector3(-.07,0,-.06));s.scale.setScalar(.2);freezerG.add(s);return s})
 // 옆판 종이: 전원 뽑지 말 것
 {const t=canvas(150,190,(c,w,h)=>{c.fillStyle='#d4c7a2';c.fillRect(0,0,w,h);stains(c,w,h,12,'#73552a55');c.fillStyle='#8a2a1c';c.font='bold 22px sans-serif';c.fillText('−18 ℃',14,40);c.fillStyle='#262119';c.font='16px sans-serif';c.fillText('전원 뽑지',14,82);c.fillText('말 것',14,106);c.font='12px monospace';c.fillText('정비 도강현',14,160)})
  const m=new T.Mesh(new T.PlaneGeometry(.1,.125),decal(t,{transparent:false}));m.position.set(-.29,.84,FZ-.0515);m.rotation.set(0,Math.PI,-.05);freezerG.add(m)
  box(tape,-.29,.905,FZ-.053,.05,.014,.002);flush(freezerG)}

 // ---------------------------------------------------------------- 수경 재배대 (왼쪽 재배대 z 7.65~10.35, 원래 화분 셋을 덮는다)
 const hydroG=group('hydro')
 const HX=-1.65,HZ=9,HL=2.72,HW=.94,top=1.335
 {
  const yb=.9,h=top-yb,ym=(top+yb)/2
  for(const s of [-1,1]){box(grey,HX+s*(HW/2-.018),ym,HZ,.036,h,HL);box(grey,HX,ym,HZ+s*(HL/2-.018),HW,h,.036)}
  for(const s of [-1,1]){box(steel,HX+s*(HW/2-.018),top+.006,HZ,.05,.012,HL+.02);box(steel,HX,top+.006,HZ+s*(HL/2-.018),HW+.02,.012,.05)}
  // 통로 쪽 이름판
  flush(hydroG)
 }
 const hTag=canvas(256,48,(c,w,h)=>{c.fillStyle='#1c2122';c.fillRect(0,0,w,h);c.fillStyle='#c9b48a';c.font='bold 24px monospace';c.fillText('HYDRO  B · 03',14,32);stains(c,w,h,8,'#9a907a44')})
 {const m=new T.Mesh(new T.PlaneGeometry(.3,.056),new T.MeshStandardMaterial({map:hTag,roughness:.7}));m.position.set(HX+HW/2+.002,1.24,HZ-.6);m.rotation.y=Math.PI/2;hydroG.add(m)}
 // 바닥: 말라붙은 소금 고리와 물때(물이 차면 가려진다)
 const saltTex=canvas(256,512,(c,w,h)=>{c.fillStyle='#3a3630';c.fillRect(0,0,w,h);for(let i=0;i<7;i++){c.strokeStyle=`rgba(214,206,186,${.25+rand()*.3})`;c.lineWidth=2+rand()*6;c.strokeRect(6+i*4,6+i*5,w-12-i*8,h-12-i*10)}stains(c,w,h,40,'#cfc5ad66');stains(c,w,h,30,'#4a2e1a88')})
 {const m=new T.Mesh(new T.PlaneGeometry(HW-.07,HL-.07),new T.MeshStandardMaterial({map:saltTex,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(HX,1.256,HZ);hydroG.add(m)}
 const water=new T.Mesh(new T.PlaneGeometry(HW-.07,HL-.07),new T.MeshStandardMaterial({color:0x183230,roughness:.06,metalness:.25,transparent:true,opacity:.9,emissive:0x061210}))
 water.rotation.x=-Math.PI/2;water.position.set(HX,1.258,HZ);water.visible=false;hydroG.add(water)
 // 뜨는 판(스티로폼 깔판, 누렇게 바램) + 암면 자리 넷
 const raft=new T.Group();raft.position.set(HX,1.262,HZ);hydroG.add(raft)
 const beanZ=[-.9,-.3,.3,.9]
 {
  const RW=.56,side=(RW-.1)/2,L=HL-.16
  for(const s of [-1,1])box(foam,s*(.05+side/2),.012,0,side,.024,L)
  let z0=-L/2
  for(const hz of beanZ){box(foam,0,.012,(z0+hz-.05)/2,.1,.024,hz-.05-z0);cyl(rubber,0,.02,hz,.045,.012,0,0,0,12);z0=hz+.05}
  box(foam,0,.012,(z0+L/2)/2,.1,.024,L/2-z0)
  flush(raft)
 }
 const blocks=beanZ.map((z,i)=>{const b=new T.Mesh(new T.BoxGeometry(.06,.06,.06),wool);b.position.set(0,.03,z);b.rotation.y=i*.3;raft.add(b);return b})
 const beans=beanZ.map((z,i)=>{const b=createBean({seed:i+1,pods:[2,1,2,1][i]});b.group.position.set(0,.061,z);b.group.rotation.y=i*1.7;raft.add(b.group);return b})

 // ---------------------------------------------------------------- 해바라기 화분 (오른쪽 z 9, 10)
 const sunG=group('sunbed')
 const soilTex=(wet)=>canvas(256,256,(c,w)=>{
  c.fillStyle=wet?'#2e2218':'#7d6a52';c.beginPath();c.arc(128,128,128,0,7);c.fill()
  stains(c,w,w,30,wet?'#140c0866':'#a8957555')
  if(!wet){c.strokeStyle='#3a2d20';for(let i=0;i<26;i++){c.lineWidth=1+rand()*2.5;c.beginPath();let x=128+(rand()-.5)*200,y=128+(rand()-.5)*200;c.moveTo(x,y);for(let k=0;k<5;k++){x+=(rand()-.5)*60;y+=(rand()-.5)*60;c.lineTo(x,y)}c.stroke()}}
  else for(let i=0;i<60;i++){c.fillStyle=rand()<.5?'#4a3624':'#1a120c';c.fillRect(rand()*w,rand()*w,4+rand()*10,3+rand()*8)}
 },{alpha:true})
 const dryT=soilTex(false),wetT=soilTex(true)
 const sunZ=[9,10]
 const soils=sunZ.map(z=>{const m=new T.Mesh(new T.CircleGeometry(.29,40),new T.MeshStandardMaterial({map:dryT,transparent:true,alphaTest:.1,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(1.65,1.252,z);sunG.add(m);return m})
 // 부순 흙덩이(심은 뒤에만)
 const clods=new T.Group();sunG.add(clods)
 for(const z of sunZ)for(let k=0;k<9;k++){const a=rand()*6.28,r=.08+rand()*.17;box(paint(0x2c2117,{rough:1,metal:0,amount:.2}),1.65+Math.cos(a)*r,1.26,z+Math.sin(a)*r,.03+rand()*.03,.018,.025+rand()*.03,0,a)}
 flush(clods)
 // 화분 옆 긁힌 이름: 유나
 {const t=canvas(128,48,(c)=>{c.clearRect(0,0,128,48);c.strokeStyle='#d9b49acc';c.lineWidth=2.2;c.font='30px serif';c.strokeText('유나',18,36)},{alpha:true})
  const m=new T.Mesh(new T.PlaneGeometry(.1,.038),decal(t));m.position.set(1.65-.322,1.19,9.12);m.rotation.y=-Math.PI/2;sunG.add(m)}
 const suns=sunZ.map((z,i)=>{const s=createSunflower({seed:i+1,height:i?.74:.82});s.group.position.set(1.65+(i?-.03:.04),1.252,z+(i?.03:-.04));s.group.rotation.y=i*2.1+.5;sunG.add(s.group);return s})

 // 1장 때부터 말라 죽은 줄기(빈 화분 몇 개)
 const deadG=group('dead')
 const dry=paint(0x4a3a28,{rough:1,metal:0,amount:.3}),dryLeaf=paint(0x5a4630,{rough:1,metal:0,amount:.2})
 for(const [x,z] of [[1.65,7],[-1.65,11],[1.65,11]]){
  for(let k=0;k<4+Math.floor(rand()*4);k++){
   const a=rand()*6.28,r0=.03+rand()*.08,l1=.08+rand()*.14,l2=.05+rand()*.12,t1=.1+rand()*.4,t2=t1+.4+rand()*.9
   const p0=[x+Math.cos(a)*r0,1.245,z+Math.sin(a)*r0],p1=[p0[0]+Math.cos(a)*Math.sin(t1)*l1,p0[1]+Math.cos(t1)*l1,p0[2]+Math.sin(a)*Math.sin(t1)*l1]
   const p2=[p1[0]+Math.cos(a)*Math.sin(t2)*l2,p1[1]+Math.cos(t2)*l2,p1[2]+Math.sin(a)*Math.sin(t2)*l2]
   pipe(dry,p0,p1,.0028,4);pipe(dry,p1,p2,.002,4)
   if(rand()<.5)add(new T.PlaneGeometry(.025,.012),dryLeaf,p2[0],p2[1],p2[2],rand()*3,rand()*3,rand()*3)
  }
  cyl(paint(0x5e4a33,{rough:1,metal:0,amount:.3}),x,1.248,z,.27,.012,0,0,0,20)
  for(let k=0;k<6;k++){const a=rand()*6.28,r=rand()*.22;add(new T.PlaneGeometry(.03,.015),dryLeaf,x+Math.cos(a)*r,1.256,z+Math.sin(a)*r,-Math.PI/2,a,0)}
 }
 flush(deadG)

 // ---------------------------------------------------------------- 재배등 10·11번 (기존 판 위에 덮어 그린다)
 const lampG=group('lamp2')
 const WARM=0x9c8058,tubeOn=new T.MeshBasicMaterial({color:WARM}),tube10=new T.MeshBasicMaterial({color:WARM}),tube11=new T.MeshBasicMaterial({color:WARM})
 const lampPanel=(z,m)=>{const p=new T.Mesh(new T.BoxGeometry(.85,.022,.66),m);p.position.set(1.7,2.451,z);lampG.add(p);return p}
 lampPanel(10,tube10);lampPanel(11,tube11)
 // 검게 탄 관 끝(교체 전 10번)
 const burnt=new T.Group();lampG.add(burnt)
 for(const s of [-1,1])box(paint(0x1a1410,{rough:1,metal:0,amount:.2}),1.7+s*.38,2.438,10,.06,.006,.6)
 flush(burnt)

 // ---------------------------------------------------------------- 환기창 셋: 벽 레버 + 연결봉 + 지붕 덮개
 const skyM=new T.MeshBasicMaterial({color:0xc2a47a})
 const paneM=new T.MeshStandardMaterial({map:photo('grime'),color:0x6e675a,roughness:.35,metalness:.1})
 function makeVent(name,side,z,hz){
  const g=group(name),LY=1.85,HX=side*.5
  box(ironD,side*2.86,LY-.1,z,.08,.3,.12)
  box(steel,side*2.84,LY-.23,z,.05,.03,.1) // 멈춤쇠
  // 연결봉: 벽을 타고 올라가 지붕 밑을 가로질러 덮개까지
  pipe(steel,[side*2.875,LY+.07,z],[side*2.875,3.86,z],.011,6)
  box(ironD,side*2.875,3.86,z,.06,.08,.08)
  pipe(steel,[side*2.875,3.86,z],[side*2.875,3.86,hz],.009,6)
  pipe(steel,[side*2.875,3.86,hz],[HX+side*.45,3.86,hz],.009,6)
  for(let k=1;k<5;k++)box(ironD,side*(2.875-k*.45),3.9,hz,.03,.07,.03) // 매달이 고리
  // 하늘이 보이는 틈(덮개가 닫히면 가려짐)
  quad(skyM,HX,4.012,hz,.86,.56,Math.PI/2)
  for(const s of [-1,1]){box(iron,HX,3.97,hz+s*.3,.92,.05,.04);box(iron,HX+s*.45,3.97,hz,.04,.05,.6)}
  flush(g)
  // 레버: 벽면 안에서 돈다(축 = 벽 법선 x). 위 45°(열림) → 아래 45°(닫힘)
  const lever=pivot(g,side*2.8,LY,z,()=>{
   cyl(steel,0,0,0,.03,.05,0,0,Math.PI/2,10)
   cyl(steel,0,.0,0,.012,.03,0,0,Math.PI/2,6)
   pipe(red,[0,0,0],[0,0,-.33],.025,10)
   cyl(rubber,0,0,-.33,.03,.09,Math.PI/2,0,0,10)
  })
  // 덮개: 벽 쪽 모서리에 경첩, 통로 쪽 모서리가 아래로 25° 열린다
  const hatch=pivot(g,HX+side*.43,3.955,hz,()=>{
   const c=-side*.43
   for(const s of [-1,1]){box(iron,c,0,s*.28,.86,.03,.035);box(iron,c+s*.42,0,0,.035,.03,.56)}
   quad(paneM,c,-.004,0,.82,.52,Math.PI/2)
   box(steel,c-side*.4,-.02,0,.02,.04,.1)
   pipe(steel,[c-side*.4,-.02,0],[0,.06,0],.006,5) // 여닫이 팔
  })
  return {g,lever,hatch,side,closed:0,force:null,setClosed(v){this.force=v==null?null:clamp01(v)}}
 }
 const vents=[makeVent('vent1',1,9.95,9.5),makeVent('vent2',-1,9.95,9.5),makeVent('vent3',-1,6.3,6.5)]

 // ---------------------------------------------------------------- 통신 콘솔 (뒷유리 아래 받침 위, x −1.3)
 const radioG=group('radio')
 const RX=-1.3,RZ=11.6,RY=.91
 {
  box(drab,RX,RY+.14,RZ,.5,.28,.3)
  box(iron,RX,RY+.005,RZ,.52,.01,.32)
  for(const s of [-1,1]){box(steel,RX+s*.265,RY+.14,RZ-.12,.02,.24,.02);box(steel,RX+s*.265,RY+.26,RZ,.02,.02,.24)}
  box(ironD,RX,RY+.14,RZ-.152,.46,.24,.006)
  for(let k=0;k<7;k++)box(rubber,RX+.12,RY+.08+k*.018,RZ-.157,.16,.007,.004) // 스피커 그릴
  for(let k=0;k<3;k++){cyl(rubber,RX+.06+k*.06,RY+.21,RZ-.165,.017,.022,Math.PI/2,0,0,12);box(steel,RX+.06+k*.06,RY+.222,RZ-.177,.003,.012,.002)}
  // 수화기와 꼬인 줄
  box(rubber,RX-.31,RY+.2,RZ-.08,.04,.16,.05);box(steel,RX-.29,RY+.14,RZ-.05,.03,.02,.06)
  hose(rubber,.005,[RX-.31,RY+.12,RZ-.08],[RX-.3,RY+.05,RZ-.12],[RX-.26,RY+.03,RZ-.1],[RX-.25,RY+.08,RZ-.05])
  // 안테나 선: 뒤로 올라가 천장 유리 틀로
  hose(rubber,.009,[RX+.1,RY+.25,RZ+.14],[RX+.14,RY+.6,RZ+.2],[RX+.2,2.2,11.7],[RX+.25,3.8,11.7],[RX+.3,3.93,11.4])
  box(ironD,RX+.3,3.9,11.4,.08,.06,.08)
  flush(radioG)
 }
 const scope=canvas(256,128,()=>{})
 function drawScope(t,active){
  const c=scope.userData.c;c.fillStyle='#071108';c.fillRect(0,0,256,128)
  c.strokeStyle='#1c3a22';c.lineWidth=1;for(let x=0;x<256;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,128);c.stroke()}for(let y=0;y<128;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke()}
  c.strokeStyle=active?'#7fe08a':'#2f6a3a';c.lineWidth=2;c.beginPath()
  for(let x=0;x<256;x+=2){
   const u=(x/256+t*.25)%1,pulse=active?[.1,.2,.3,.4].some(p=>Math.abs(u-p)<.03):false
   const y=64+(Math.sin(x*.9+t*30)*2+(Math.random()-.5)*4)*(active?1:.6)-(pulse?34:0)
   x?c.lineTo(x,y):c.moveTo(x,y)
  }
  c.stroke();c.fillStyle=active?'#7fe08a':'#2f6a3a';c.font='12px monospace';c.fillText(active?'3.712 MHz  RX':'NO CARRIER',8,120)
  scope.needsUpdate=true
 }
 drawScope(0,false)
 {const s=new T.Mesh(new T.PlaneGeometry(.18,.09),new T.MeshBasicMaterial({map:scope}));s.position.set(RX-.1,RY+.17,RZ-.157);s.rotation.y=Math.PI;radioG.add(s)}
 const rLed=new T.Mesh(new T.SphereGeometry(.012,8,6),basic(0x5a1008));rLed.position.set(RX+.2,RY+.24,RZ-.158);radioG.add(rLed)
 {const t=canvas(256,40,(c,w,h)=>{c.fillStyle='#1d2021';c.fillRect(0,0,w,h);c.fillStyle='#c9b48a';c.font='bold 20px monospace';c.fillText('COMM / 07   HF',10,27)})
  const m=new T.Mesh(new T.PlaneGeometry(.22,.034),new T.MeshStandardMaterial({map:t,roughness:.7}));m.position.set(RX-.1,RY+.245,RZ-.156);m.rotation.y=Math.PI;radioG.add(m)}

 // ---------------------------------------------------------------- 정비 일지 (왼쪽 재배대 입구 쪽)
 const logG=group('log')
 const LX=-1.66,LY=.902,LZ=6.6
 const pageTex=(back)=>canvas(320,230,(c,w,h)=>{
  c.fillStyle='#c4b38c';c.fillRect(0,0,w,h);stains(c,w,h,18,'#6e4d2466');stains(c,w,h,8,'#2e231544')
  c.strokeStyle='#8a9aa855';c.lineWidth=1;for(let y=34;y<h;y+=17){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  if(back){c.fillStyle='#2a2630';for(let k=0;k<4;k++){c.beginPath();c.arc(120+k*24,140,5.5,0,7);c.fill()}c.globalAlpha=.25;for(let y=40;y<100;y+=17)scribble(c,20,y,260,'#2a2a3a');c.globalAlpha=1}
  else{c.fillStyle='#262535';c.font='italic 15px serif';c.fillText('2196.11.30   정비 책임자 도강현',14,28)
   c.font='italic 13px serif';c.fillText('급수 펌프 2번 교체. 예비품은 이걸로 끝.',14,48)
   for(let y=66;y<h-10;y+=17)scribble(c,14,y,240+rand()*50,'#2b2a3c')}
  // 구겨진 주름
  for(let i=0;i<5;i++){c.strokeStyle='#ffffff22';c.beginPath();c.moveTo(rand()*w,0);c.lineTo(rand()*w,h);c.stroke()}
 })
 const logInner=new T.Group();logInner.position.set(LX,LY,LZ);logInner.rotation.y=.12;logG.add(logInner)
 {
  add(new T.BoxGeometry(.34,.006,.25),board,0,0,0)
  add(new T.BoxGeometry(.03,.014,.09),steel,-.155,.008,0)
  add(new T.CylinderGeometry(.004,.004,.14,6),paint(0x8a6a2a,{rough:.7,metal:0}),.08,.007,.16,0,.4,Math.PI/2) // 연필
  flush(logInner)
  const under=new T.Mesh(new T.PlaneGeometry(.3,.215),new T.MeshStandardMaterial({map:pageTex(false),roughness:.95}));orient(under,V(0,0,-1),V(-1,0,0));under.position.set(.005,.0035,0);logInner.add(under)
 }
 // 맨 윗장: 클립 쪽(−x) 모서리로 넘어간다. 앞면 일지, 뒷면 점 넷
 const sheet=new T.Group();sheet.position.set(-.145,.005,0);logInner.add(sheet)
 {
  const f=new T.Mesh(new T.PlaneGeometry(.3,.215),new T.MeshStandardMaterial({map:pageTex(false),roughness:.95}))
  orient(f,V(0,0,-1),V(-1,0,0));f.position.x=.15;sheet.add(f)
  const b=new T.Mesh(new T.PlaneGeometry(.3,.215),new T.MeshStandardMaterial({map:pageTex(true),roughness:.95}))
  orient(b,V(0,0,-1),V(1,0,0));b.position.set(.15,-.0006,0);sheet.add(b)
 }

 // 입구 옆 녹슨 물뿌리개와 모래 더미(살펴보기 대상은 아님)
 const clutter=group('clutter')
 {
  const can=paint(0x6a6a5c,{rough:.6,metal:.4})
  cyl(can,-.75,.12,6.35,.09,.22,0,0,0,16,.08);pipe(can,[-.68,.08,6.35],[-.55,.24,6.35],.012,8);cyl(can,-.55,.245,6.35,.025,.02,0,0,-.9,10)
  add(new T.TorusGeometry(.07,.008,6,16,Math.PI),can,-.75,.22,6.35,0,Math.PI/2)
  const sand=paint(0x6b5a44,{rough:1,metal:0,amount:.3})
  for(const [x,z,s] of [[2.75,11.6,1],[-2.7,11.65,.8],[2.7,6.2,.6]]){add(new T.SphereGeometry(.3*s,10,6,0,6.29,0,1.2),sand,x,-.17*s,z)}
  // 뒷유리 금과 덕트 테이프
  flush(clutter)
 }
 const crackTex=canvas(512,512,(c)=>{c.clearRect(0,0,512,512);c.strokeStyle='#e8e4d8aa';c.lineWidth=1.3
  const ray=(x,y,a,l,d)=>{if(d>4)return;let px=x,py=y;c.beginPath();c.moveTo(px,py);for(let i=0;i<8;i++){a+=(rand()-.5)*.5;px+=Math.cos(a)*l/8;py+=Math.sin(a)*l/8;c.lineTo(px,py)}c.stroke();if(rand()<.7)ray(px,py,a+(rand()-.5)*1.4,l*.6,d+1);if(rand()<.4)ray(px,py,a-(rand()-.5)*1.4,l*.5,d+1)}
  for(let k=0;k<9;k++)ray(256,256,k/9*6.28+rand()*.3,120+rand()*120,0)
  c.fillStyle='#9a957ecc';c.save();c.translate(256,256);c.rotate(-.5);c.fillRect(-150,-14,300,28);c.rotate(1.1);c.fillRect(-120,-13,240,26);c.restore()},{alpha:true})
 {const m=new T.Mesh(new T.PlaneGeometry(1.1,1.1),decal(crackTex,{rough:.5}));m.position.set(1.3,2.9,11.79);m.rotation.y=Math.PI;clutter.add(m)}

 // ---------------------------------------------------------------- 127년 방치: greenhouse.js 위에 덧씌우는 풍화
 // (원래 파일을 고칠 수 없어 같은 자리에 조금 큰 껍데기·데칼을 겹친다. greenhouse.js가 바뀌면 이 절은 지워도 된다)
 const age=group('aging')
 // 화분: 바랜 테라코타 + 흰 백화 + 이끼·흙때 + 깨진 테두리
 const potTex=canvas(512,256,(c,w,h)=>{
  c.fillStyle='#6e5546';c.fillRect(0,0,w,h)
  stains(c,w,h,60,'#4a3a3055');stains(c,w,h,25,'#8a7a6a44')
  // 백화: 테두리 아래와 바닥 쪽에 흰 소금 띠
  for(const [y0,y1,a] of [[0,.35,.55],[.8,1,.4]])for(let i=0;i<700;i++){c.fillStyle=`rgba(222,214,196,${rand()*a*.35})`;const y=(y0+(y1-y0)*rand()**1.6)*h;c.fillRect(rand()*w,y,2+rand()*10,1+rand()*3)}
  // 흘러내린 물때, 이끼
  for(let i=0;i<40;i++){const x=rand()*w,l=h*(.2+rand()*.6);const g=c.createLinearGradient(0,0,0,l);g.addColorStop(0,'#2e2a1c66');g.addColorStop(1,'#2e2a1c00');c.fillStyle=g;c.fillRect(x,h*.1,2+rand()*5,l)}
  stains(c,w,h,18,'#3d4a2a77')
 })
 const potM=paint(0xffffff,{rough:.95,metal:0,amount:.6,fade:.2});potM.map=potTex
 const chip=paint(0x3a2a20,{rough:1,metal:0,amount:.3})
 for(const sd of [-1,1])for(let j=0;j<5;j++){
  const x=sd*1.65,z=7+j
  if(sd<0&&j>=1&&j<=3)continue // 수조 아래
  add(new T.CylinderGeometry(.327,.327,.088,28,1,true),potM,x,1.19,z,0,rand()*6)
  add(new T.CylinderGeometry(.306,.206,.405,28,1,true),potM,x,1.03,z,0,rand()*6)
  add(new T.TorusGeometry(.316,.012,4,28),potM,x,1.234,z,Math.PI/2)
  for(let k=0;k<2+Math.floor(rand()*2);k++){const a=rand()*6.28;box(chip,x+Math.cos(a)*.318,1.226,z+Math.sin(a)*.318,.05,.03,.03,0,-a)}
 }
 // 탱크의 청록 발광 띠를 덮는 띠(쇠) + 탱크마다 아주 약한 호박색 표시등 하나
 const band=paint(0x2e3230,{rough:.7,metal:.4,amount:1}),amberDot=basic(0x5a3612)
 for(const sd of [-1,1])for(let j=0;j<3;j++){
  const z=6.95+j*2;add(new T.CylinderGeometry(.374,.374,.044,32),band,sd*2.53,1.83,z)
  add(new T.SphereGeometry(.011,6,4),amberDot,sd*(2.53-.375),1.83,z+(j===1?.12:-.1))
 }
 add(new T.CylinderGeometry(.484,.484,.07,32),band,0,.9,11)
 // 천장 재배등: 몇 개는 꺼지거나 깨졌고, 나머지는 따뜻하고 어둡게
 const lampOff=basic(0x1d1b18),lampWarm=new T.MeshBasicMaterial({color:WARM}),lampDim=new T.MeshBasicMaterial({color:0x6e5a3e})
 for(const [sd,z,m] of [[-1,7,lampDim],[-1,8,lampOff],[-1,9,lampWarm],[-1,10,lampDim],[-1,11,lampOff],[1,7,lampOff],[1,8,lampWarm],[1,9,lampWarm]]){
  box(m,sd*1.7,2.451,z,.85,.022,.66)
  if(m===lampOff){ // 깨진 관 하나가 한쪽 끝만 걸려 늘어졌다
   pipe(paint(0x8a877c,{rough:.3,metal:.1,amount:.6}),[sd*1.7-.4,2.43,z+.1],[sd*1.7+.15,2.2,z+.16],.012,6)
   box(paint(0x2a2622,{rough:1,metal:0,amount:.5}),sd*1.7,2.437,z,.8,.004,.6)
  }
 }
 // 배양기 꼭대기 원형 등도 어둡게
 add(new T.CylinderGeometry(.395,.395,.026,32),lampDim,0,2.045,11)
 flush(age)
 // 녹물 자국: 벽 이음새·배관 아래로 흘러내린 줄
 const rustTex=canvas(128,512,(c,w,h)=>{c.clearRect(0,0,w,h);for(let i=0;i<14;i++){const x=10+rand()*108,l=h*(.3+rand()*.7),wd=2+rand()*9;const g=c.createLinearGradient(0,0,0,l);g.addColorStop(0,'rgba(84,50,28,.6)');g.addColorStop(.5,'rgba(70,46,28,.3)');g.addColorStop(1,'rgba(60,42,28,0)');c.fillStyle=g;c.fillRect(x,0,wd,l)}stains(c,w,h*.25,10,'#4a301c66')},{alpha:true})
 const rustM=new T.MeshStandardMaterial({map:rustTex,transparent:true,depthWrite:false,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2})
 for(const sd of [-1,1])for(const z of [6.4,7.6,9.9,11.5]){const m=new T.Mesh(new T.PlaneGeometry(.35+rand()*.3,1.8+rand()*.6),rustM);m.position.set(sd*2.895,2.35-rand()*.3,z+(rand()-.5)*.3);m.rotation.y=-sd*Math.PI/2;age.add(m)}
 for(const x of [-2.1,-.6,.9,2.2]){const m=new T.Mesh(new T.PlaneGeometry(.4,1.6),rustM);m.position.set(x,2.7,11.77);m.rotation.y=Math.PI;age.add(m)}
 // 바닥: 통로 배수구 둘레 물때·먼지·흙 발자국 없는 고운 먼지
 const floorTex=canvas(128,1024,(c,w,h)=>{c.clearRect(0,0,w,h)
  stains(c,w,h,70,'#5a4a3488');stains(c,w,h,40,'#2a221a99')
  for(let i=0;i<14;i++){c.strokeStyle=`rgba(190,180,155,${.06+rand()*.1})`;c.lineWidth=1+rand()*3;c.beginPath();const a=rand()*6;c.ellipse(20+rand()*88,rand()*h,10+rand()*40,6+rand()*25,rand(),a,a+1+rand()*3);c.stroke()} // 마른 물자국(끊긴 고리)
  const e=c.createLinearGradient(0,0,w,0);e.addColorStop(0,'#3a2e2099');e.addColorStop(.2,'#3a2e2000');e.addColorStop(.8,'#3a2e2000');e.addColorStop(1,'#3a2e2099');c.fillStyle=e;c.fillRect(0,0,w,h)},{alpha:true})
 {const m=new T.Mesh(new T.PlaneGeometry(1.25,5.9),new T.MeshStandardMaterial({map:floorTex,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;m.position.set(0,.03,8.95);age.add(m)}
 // 마른 잎 부스러기: 통로 가장자리·재배대 위·구석에 흩어진 갈색 조각 (인스턴스 한 번)
 {
  const leafG=new T.PlaneGeometry(.04,.022,2,1);{const p=leafG.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.abs(p.getX(i))*.25)};leafG.computeVertexNormals()
  const n=150,litter=new T.InstancedMesh(leafG,new T.MeshStandardMaterial({color:0x5c4a32,roughness:1,side:T.DoubleSide}),n),o=new T.Object3D(),cc=new T.Color()
  for(let i=0;i<n;i++){
   const r=rand();let x,y,z
   if(r<.5){x=(rand()<.5?-1:1)*(.45+rand()*.55);y=.022;z=6.1+rand()*5.6}
   else if(r<.8){x=(rand()<.5?-1:1)*(1.15+rand()*.95);y=.905;z=6.6+rand()*4.8}
   else{x=(rand()<.5?-1:1)*(2.3+rand()*.55);y=.02;z=6.1+rand()*5.6}
   o.position.set(x,y,z);o.rotation.set(-Math.PI/2+(rand()-.5)*.5,0,rand()*6.28);o.scale.setScalar(.6+rand()*.9);o.updateMatrix();litter.setMatrixAt(i,o.matrix)
   litter.setColorAt(i,cc.setHSL(.08+rand()*.04,.3+rand()*.2,.18+rand()*.14))
  }
  age.add(litter)
 }

 // ---------------------------------------------------------------- 상태 반영
 const overrides={valve:null,pressure:null,tank:null,water:null,fixed:null}
 const doors={'B-2':doorB2,'C-4':doorC4}
 let turn=0,pressure=0,tankLevel=0,hydroLevel=0,flip=0,scopeT=0,prev={}
 const lampPos=[7,8,9,10,11].map(z=>new T.Vector3(1.7,2.45,z)),glassP=new T.Vector3(1.7,2.2,11.9),sunT=new T.Vector3()
 function update(dt,time,state={},opts={}){
  const c=state.c2||{}
  root.visible=opts.visible??!!state.done
  if(!root.visible)return
  dt=Math.min(dt,.1)
  // 밸브와 압력: 상태(열림=4바퀴, 2.3바) 또는 직접 조작값
  const tTurn=overrides.valve!=null?overrides.valve*6:c.valve?4.3:0
  const tP=overrides.pressure!=null?overrides.pressure:c.valve?2.3+Math.sin(time*.7)*.03:0
  turn=overrides.valve!=null?tTurn:damp(turn,tTurn,2,dt)
  pressure=damp(pressure,tP,overrides.pressure!=null?12:1.2,dt)
  handle.rotation.x=-turn*Math.PI*2
  needle.rotation.z=-(-135+clamp01(pressure/4)*270)*Math.PI/180+Math.sin(time*23)*.004*pressure
  const flowing=c.valve||overrides.pressure>0
  drop.visible=!!flowing
  if(flowing){const k=(time%3)/3;drop.position.y=k<.6?1.12:1.12-((k-.6)/.4)**2*1.09;drop.scale.setScalar(k<.6?.4+k:1)}
  wet.material.opacity=damp(wet.material.opacity,flowing?.55:0,.3,dt)
  // 탱크 수위(0~12L → 0~1)
  const tL=overrides.tank!=null?overrides.tank:clamp01((c.water??0)/12)
  tankLevel=damp(tankLevel,tL,1.4,dt)
  level.position.y=.42+tankLevel*1.41;level.material=tankLevel>.01?lime:dim
  column.scale.y=Math.max(.001,tankLevel*1.43);column.visible=tankLevel>.005;crust.visible=tankLevel<.02
  // 배합기 화면과 병
  drawLcd(c.ec??20,c.ph??740,true)
  const d=c.doses||{a:6,b:6,acid:8};[d.a,d.b,d.acid].forEach((n,i)=>{bottles[i].liq.scale.y=Math.max(.002,.17*(n??bottles[i].max)/bottles[i].max)})
  // 수조: 양액을 맞추면 물이 차고 뜨는 판이 올라온다
  const hL=overrides.water!=null?overrides.water:c.nutrient?1:0
  hydroLevel=damp(hydroLevel,hL,.8,dt)
  water.visible=hydroLevel>.01;water.position.y=1.256+.05*hydroLevel
  raft.position.y=1.262+.048*hydroLevel
  const g=typeof opts.growth==='number'?{bean:opts.growth,sun:opts.growth}:opts.growth||{}
  const wind=c.storm==='on'?1.8:.12+.45*(1-vents.reduce((a,v)=>a+v.closed,0)/3)
  const env={wind,dust:c.dusted&&!c.washed?1:0}
  const viewer=opts.viewer||null
  blocks.forEach(b=>b.visible=!!c.beans||g.bean>0)
  beans.forEach(b=>{b.group.visible=true;b.update(c.beans||g.bean>0?g.bean??0:0,time,!!c.pods,viewer,env)})
  // 해바라기: 흙을 부숴 심으면 젖은 흙, 빛은 켜진 재배등과 뒷유리 쪽으로
  const planted=!!c.sunflower||g.sun>0
  soils.forEach(s=>s.material.map=planted?wetT:dryT);clods.visible=planted
  const fixed=overrides.fixed!=null?overrides.fixed:!!c.relamp
  suns.forEach((s,i)=>{
   sunT.set(0,0,0);let wsum=0
   const base=s.group.getWorldPosition(new T.Vector3())
   lampPos.forEach((p,k)=>{const on=k<3||(k===3?fixed:!fixed);if(!on)return;const w=1/Math.max(.3,p.distanceToSquared(base));sunT.addScaledVector(p,w);wsum+=w})
   const wg=.35/Math.max(.3,glassP.distanceToSquared(base));sunT.addScaledVector(glassP,wg);wsum+=wg
   s.setLight(sunT.multiplyScalar(1/wsum))
   s.update(planted?g.sun??0:0,time,false,viewer,env)
  })
  // 재배등: 고치기 전 10번은 깜빡이고 11번은 빈 화분 위에서 켜져 있다
  const f=(time%7.3)<.7&&Math.sin(time*47)*Math.sin(time*13)>.15||(time%17)<.12
  tube10.color.setScalar(fixed?.95:f?.16:.9).multiply(tubeOn.color)
  tube11.color.setHex(fixed?0x24221e:WARM)
  burnt.visible=!fixed
  // 환기창: 폭풍 전 열림, 닫은 것은 닫힘. 레버가 먼저, 덮개가 따라간다
  vents.forEach((v,i)=>{
   const t=v.force!=null?v.force:c.storm&&c.storm!=='none'?(c['v'+(i+1)]||c.storm==='over'?1:0):0
   v.closed=damp(v.closed,t,3,dt)
   v.lever.rotation.x=v.side*(-Math.PI/4+v.closed*Math.PI/2)
   v.hatch.rotation.z=v.side*.5*(1-clamp01(v.closed*1.15-.1))
  })
  // 냉동고 칸: 꺼낼 때 5초 열렸다 닫힌다. C-4 LED는 잠금 풀리면 초록
  for(const [id,dr,flag] of [['B-2',doorB2,'vault'],['C-4',doorC4,'zelkova']]){
   if(c[flag]&&!dr.was)dr.openAt=time;dr.was=!!c[flag]
   const t=dr.force!=null?dr.force:time-dr.openAt<5?1:0
   dr.open=damp(dr.open,t,t>dr.open?3:1.5,dt)
   dr.p.rotation.y=-dr.open*1.9
   const m=mists[id==='B-2'?0:1];const age=time-dr.openAt;m.material.opacity=age>0&&age<3?(1-age/3)*.35:0;m.scale.setScalar(.12+age*.1);m.position.y=dr.p.position.y-age*.03
  }
  if(!doorC4.ledForce)doorC4.led.material.color.setHex(c.zelkova?0x3cff7a:0xff3a20).multiplyScalar(c.zelkova?1:.55+.45*Math.sin(time*3)**2)
  if(!doorB2.ledForce)doorB2.led.material.color.setHex(c.vault?0x2a2a26:0xffa040)
  // 통신 콘솔: 신호가 들어오면 점 넷(80ms) 깜빡임과 파형
  const active=!!c.zelkova
  const ph=(time%2.6),dot=ph<.64&&(ph%.16)<.08
  rLed.material.color.setHex(active?(dot?0xff5030:0x3a0a06):0x5a1008)
  if((scopeT-=dt)<=0){scopeT=.1;drawScope(time,active)}
  // 일지: 읽고 나면 맨 윗장이 넘어가 있다
  flip=damp(flip,c.log?1:0,2.5,dt)
  sheet.rotation.z=flip*(Math.PI-.1)
  prev=c
 }

 // ---------------------------------------------------------------- 공개 API
 const parts={log:logG,tank:tankG,valve:valveG,mixer:mixerG,freezer:freezerG,hydro:hydroG,sunbed:sunG,lamp2:lampG,vent1:vents[0].g,vent2:vents[1].g,vent3:vents[2].g,radio:radioG}
 const interactables=Object.entries(points2).map(([key,[x,y,z,name]])=>({key,name,object3D:parts[key],point:[x,y,z]}))
 function poke(key,time,strength=1){
  if(key==='hydro')beans.forEach((b,i)=>b.poke(time+i*.05,strength))
  if(key==='sunbed')suns.forEach(s=>s.poke(time,strength))
 }
 return {
  root,update,interactables,points:points2,poke,
  valve:{object3D:valveG,handle,setOpen(v){overrides.valve=v==null?null:clamp01(v)},setTurn(t){overrides.valve=t==null?null:clamp01(t/6)}},
  gauge:{setPressure(p){overrides.pressure=p}},
  tank:{object3D:tankG,setLevel(v){overrides.tank=v==null?null:clamp01(v)}},
  mixer:{object3D:mixerG},
  hydro:{object3D:hydroG,setWater(v){overrides.water=v==null?null:clamp01(v)}},
  freezer:{object3D:freezerG,open(id,v){doors[id].force=v==null?null:clamp01(v)},setLed(id,hex){const d=doors[id];d.ledForce=hex!=null;if(hex!=null)d.led.material.color.setHex(hex)}},
  lamp2:{object3D:lampG,setFixed(v){overrides.fixed=v}},
  vents,
  radio:{object3D:radioG},
  log:{object3D:logG},
  crops:{beans,sunflowers:suns}
 }
}
