import * as T from 'three'
import {makeKit,zoneRig,zoneAmbience,aimFlash,glintSprite,litBy,glowTexture,FACE,KO,STENCIL,damp} from './zone-kit.js'

// 탐험 구역 2 「정비고 창고」: 중앙 통로 서쪽 벽(기밀문 옆, chapter3 지역 z −21.6) 문 ↔ 창고
// 세계 좌표 O=(−40,0,−40)에 따로 짓는다. 아래 좌표는 모두 O 기준 지역 좌표.
// 방 안쪽: x −4.2 ~ 3.6, z −3.4 ~ 3.4, 천장 3.0. 들어오는 문은 동쪽 벽(x 3.6, z 0).
// 중앙 통로 쪽 문짝(storageDoor)은 이 모듈이 세계 좌표로 따로 짓는다(doorRoot, 늘 보임).
//
// createStorage(scene) -> {root, doorRoot, O, points, interactables, walkable(s), blockers, arrival, update(dt,time,s,opts), poke(key,time,amount)}
// s.flags = {storageDoor(문 열림), bp_lamp3, bp_battery3, partS1..7, recS1..3}
// opts = {visible, inZone, viewer, viewDir|camera, flashlight(false|true|1|2)}  — 창고는 손전등 2단계 기준으로 맞춤

export const O_STO=new T.Vector3(-40,0,-40)
// 중앙 통로 쪽 문 자리(세계 좌표): chapter3 통로 서쪽 벽 x −1.2, 지역 z −21.6
const DOOR_W={x:-41.2,z:-21.6}
const LOCAL={
 storageExit:[3.5,1.25,0,'창고 문 · 중앙 통로'],
 bp_lamp3:[.55,1.75,-3.33,'설계도 · 재배등 3단계'],
 bp_battery3:[-3.7,.97,-2.55,'설계도 · 축전지 3단계'],
 partS1:[-1.2,.96,-2.85,'퓨즈 상자'],
 partS2:[.6,1.03,2.95,'구리선 타래'],
 partS3:[-.2,.57,-.22,'베어링'],
 partS4:[1.75,.07,2.2,'펌프 부품'],
 partS5:[-3.35,.07,-.15,'압력 조절기'],
 partS6:[3.32,.98,-2.25,'전원 모듈'],
 partS7:[-3.0,1.49,2.95,'팬 모터'],
 recS1:[-.55,.93,-2.95,'정비 일지 · 도강현'],
 recS2:[1.9,1.06,-3.0,'음성 기록기'],
 recS3:[3.17,1.52,-1.3,'사물함 쪽지 · 도강현']
}
const KIND={storageExit:'door',bp_lamp3:'blueprint',bp_battery3:'blueprint',recS1:'record',recS2:'record',recS3:'record'}
const WALK=[{name:'정비고 창고',x0:-3.9,x1:3.3,z0:-3.1,z1:3.1}]
const BLOCK=[
 {name:'북쪽 선반',x0:-3.95,x1:1.45,z0:2.6,z1:3.4},
 {name:'가운데 선반',x0:-2.45,x1:.85,z0:-.4,z1:.4},
 {name:'작업대',x0:-1.65,x1:1.05,z0:-3.4,z1:-2.55},
 {name:'공구 수레',x0:1.5,x1:2.3,z0:-3.35,z1:-2.65},
 {name:'도면 서랍장',x0:-4.2,x1:-3.25,z0:-3.3,z1:-1.85},
 {name:'가스통',x0:-4.2,x1:-3.55,z0:-1.3,z1:-.35},
 {name:'기름통',x0:2.0,x1:3.4,z0:2.35,z1:3.4},
 {name:'사물함',x0:3.05,x1:3.6,z0:-2.75,z1:-.9},
 {name:'손수레',x0:2.1,x1:3.05,z0:1.2,z1:1.95},
 {name:'작업등 삼각대',x0:-3.5,x1:-2.9,z0:1.1,z1:1.7}
]

export function createStorage(scene){
 const O=O_STO.clone()
 const root=new T.Group();root.name='ZoneStorage';root.position.copy(O);scene.add(root)
 const doorRoot=new T.Group();doorRoot.name='StorageDoorCorridor';scene.add(doorRoot)
 const K=makeKit(root,2187)
 const {rand,paint,basic,canvas,stains,specks,wear,stencilTex,decal,hazardTex,noteTex,add,box,rbox,cyl,pipe,hose,sag,slab,chunk,flush,group,plane}=K
 const rig=zoneRig(scene),amb=zoneAmbience(scene)
 const AMB={hemi:.08,sun:0,fog:{color:0x050506,near:2.5,far:16}}

 // ---------------------------------------------------------------- 재질
 const wallM=paint(0x7f7d72,{map:'wall',rough:.8,metal:.1,amount:.85,fade:.4}),wallD=paint(0x44473f,{map:'wall',rough:.75,metal:.2,amount:.9})
 const ceilM=paint(0x3a3936,{map:'concrete',rough:.95,metal:.02,amount:.6}),floorC=paint(0x5a574f,{map:'concrete',rough:.85,metal:.05,amount:.85})
 const iron=paint(0x3a3f3d,{metal:.4}),ironD=paint(0x1e2224,{metal:.35}),rust=paint(0x5e3422,{rough:.88,metal:.15}),steel=paint(0x6f7471,{rough:.45,metal:.55})
 const shelfM=paint(0x4c5550,{rough:.55,metal:.45}),olive=paint(0x5a6150,{rough:.6,metal:.3}),red=paint(0x7a2f22,{rough:.7,metal:.2}),redChest=paint(0x8a2e22,{rough:.5,metal:.35})
 const orange=paint(0xa4542a,{rough:.65,metal:.2}),cream=paint(0xa69d86,{rough:.6,metal:.15,amount:.9}),wood=paint(0x4e3b2a,{rough:.85,metal:0,amount:.4})
 const card=paint(0x7a6648,{rough:.95,metal:0,amount:.6}),rubber=paint(0x141617,{rough:.92,metal:0,amount:.3}),brass=paint(0x7d6a3e,{rough:.4,metal:.65,amount:.6})
 const yellow=paint(0x9a7c30,{rough:.7,metal:.2}),blueGas=paint(0x2c4250,{rough:.5,metal:.4}),green=paint(0x2f4a3a,{rough:.5,metal:.3}),plastic=paint(0x23272a,{rough:.7,metal:0,amount:.4})
 const peg=paint(0x6b6352,{rough:.9,metal:0,amount:.7})
 const voidM=basic(0x020202),deadTube=basic(0x1d1f1e),deadGlass=new T.MeshStandardMaterial({color:0x1a1c1a,roughness:.15,metalness:.3})

 // ================================================================ 1. 껍데기
 const shell=group('shell')
 {
  slab(floorC,-4.45,3.85,-.12,0,3.65,-3.65,1.5)
  slab(ceilM,-4.45,3.85,3.0,3.15,3.65,-3.65,2)
  slab(wallM,-4.45,-4.2,0,3.0,3.65,-3.65);slab(wallM,-4.45,3.85,0,3.0,3.4,3.65);slab(wallM,-4.45,3.85,0,3.0,-3.4,-3.65)
  slab(wallM,3.6,3.85,0,3.0,3.65,.6);slab(wallM,3.6,3.85,0,3.0,-.6,-3.65);slab(wallM,3.6,3.85,2.2,3.0,.6,-.6)
  flush(shell)
 }
 const trim=group('trim')
 {
  // 아랫단 어두운 판 + 주황 띠 + 걸레받이(문 자리 빼고)
  const band=(x0,x1,z0,z1,nx,nz)=>{const cx=(x0+x1)/2,cz=(z0+z1)/2,w=Math.abs(x1-x0)||.03,d=Math.abs(z1-z0)||.03
   box(wallD,cx+nx*.012,.45,cz+nz*.012,w,.9,d);box(orange,cx+nx*.03,.93,cz+nz*.03,nx?.012:w,.05,nz?.012:d);box(ironD,cx+nx*.05,.12,cz+nz*.05,nx?.1:w,.24,nz?.1:d)}
  band(-4.2,-4.2,3.4,-3.4,1,0);band(-4.2,3.6,3.4,3.4,0,-1);band(-4.2,3.6,-3.4,-3.4,0,1)
  band(3.6,3.6,3.4,.6,-1,0);band(3.6,3.6,-.6,-3.4,-1,0)
  // 천장 들보·배관
  for(let x=-3.6;x<3.6;x+=1.8)box(iron,x,2.92,0,.16,.14,6.8)
  for(const [z,r,m] of [[2.9,.08,rust],[2.6,.05,iron],[-2.9,.06,steel]])pipe(m,[-4.2,2.75,z],[3.6,2.75,z],r,12)
  for(let x=-3.4;x<3.6;x+=1.6)box(ironD,x,2.8,2.75,.04,.2,.06)
  // 문틀(안쪽)
  for(const s of [-1,1])box(ironD,3.56,1.1,s*.64,.12,2.2,.1);box(ironD,3.56,2.24,0,.12,.1,1.38)
  flush(trim)
  const hz=decal(hazardTex(1/8),{transparent:false,rough:.75})
  for(const s of [-1,1])plane(trim,hz,.06,2.1,3.495,1.06,s*.64,0,FACE.nx)
 }
 // 바닥: 기름 얼룩, 노란 구획선
 const floorG=group('floor')
 {
  const lines=canvas(512,512,(c,w,h)=>{c.strokeStyle='rgba(170,130,40,.55)';c.lineWidth=10;c.strokeRect(30,30,w-60,h-60);c.setLineDash([30,22]);c.beginPath();c.moveTo(w/2,30);c.lineTo(w/2,h-30);c.stroke();wear(c,w,h,1800)})
  plane(floorG,new T.MeshStandardMaterial({map:lines,transparent:true,depthWrite:false,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1}),3.0,3.0,1.6,.004,.4,-Math.PI/2,0,Math.PI/2)
  const oil=canvas(256,256,(c,w,h)=>{for(let k=0;k<9;k++){const x=w/2+(rand()-.5)*w*.5,y=h/2+(rand()-.5)*h*.5,r=w*(.08+rand()*.2),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(10,8,6,.75)');g.addColorStop(.7,'rgba(10,8,6,.4)');g.addColorStop(1,'rgba(10,8,6,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}})
  const oilM=new T.MeshStandardMaterial({map:oil,transparent:true,depthWrite:false,roughness:.15,metalness:.2,polygonOffset:true,polygonOffsetFactor:-1})
  for(const [x,z,s] of [[-.3,-2.0,1.4],[2.4,1.4,1.2],[-2.8,1.9,1]])plane(floorG,oilM,s,s,x,.005,z,-Math.PI/2,0,rand()*6)
  const dust=canvas(256,256,(c,w,h)=>{for(let k=0;k<24;k++){const x=rand()*w,y=rand()*h,r=w*(.05+rand()*.18),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(140,130,110,.35)');g.addColorStop(1,'rgba(140,130,110,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}specks(c,w,h,2000)})
  plane(floorG,new T.MeshStandardMaterial({map:dust,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-1}),7.6,6.6,-.3,.006,0,-Math.PI/2,0,0)
 }

 // ================================================================ 2. 선반(북쪽 벽, 가운데 섬)
 const shelves=group('shelves')
 function rack(x0,x1,zc,depth,levels,h){
  const len=x1-x0
  for(let x=x0;x<=x1+.01;x+=len/Math.round(len/1.1))for(const s of [-1,1])box(shelfM,x,h/2,zc+s*depth/2,.04,h,.04)
  for(const y of levels){box(shelfM,(x0+x1)/2,y,zc,len+.04,.025,depth);box(shelfM,(x0+x1)/2,y-.03,zc-depth/2,len+.04,.06,.02);box(shelfM,(x0+x1)/2,y-.03,zc+depth/2,len+.04,.06,.02)}
  // 대각 버팀
  for(const s of [-1,1])pipe(ironD,[x0,.1,zc+s*depth/2],[x0+.6,h-.1,zc+s*depth/2],.008,4)
 }
 const crate=(x,y,z,w,h,d,ry=0,m=card)=>{rbox(m,x,y+h/2,z,w,h,d,.01,0,ry);if(m===card)box(cream,x,y+h*.6,z+d/2+.001,w*.5,h*.25,.002,0,ry)}
 {
  const LV=[.1,.55,1.0,1.45,1.9]
  rack(-3.9,1.4,3.0,.62,LV,2.0)
  // 선반 물건: 상자·통·코일·바구니. 빈자리도 둔다(오래 뒤져 간 흔적)
  for(let i=0;i<LV.length;i++)for(let x=-3.7;x<1.3;x+=.42+rand()*.3){
   if(rand()<.28)continue
   const y=LV[i]+.013,r=rand()
   if(r<.45)crate(x,y,3.0+(rand()-.5)*.1,.28+rand()*.15,.16+rand()*.2,.36+rand()*.15,(rand()-.5)*.2,rand()<.3?olive:card)
   else if(r<.65){cyl(i%2?yellow:red,x,y+.17,2.95,.1,.34,0,0,0,14);cyl(ironD,x,y+.35,2.95,.03,.04)}
   else if(r<.8){add(new T.TorusGeometry(.12,.035,8,20),i%2?rubber:orange,x,y+.04,3.0,Math.PI/2,0,0)}
   else{box(plastic,x,y+.08,3.0,.32,.16,.4);for(let k=0;k<3;k++)box(steel,x-.1+k*.1,y+.17,3.0,.05,.03,.05)}
  }
  // 가운데 섬 선반(양면)
  rack(-2.4,.8,0,.62,[.1,.5,.95,1.4,1.85],1.95)
  for(let i=0;i<5;i++)for(let x=-2.25;x<.7;x+=.38+rand()*.3){
   if(rand()<.35)continue
   const y=[.1,.5,.95,1.4,1.85][i]+.013,z=(rand()<.5?-1:1)*.16
   if(rand()<.6)crate(x,y,z,.26+rand()*.12,.14+rand()*.18,.26,(rand()-.5)*.3)
   else{cyl(steel,x,y+.1,z,.07,.2,0,0,0,12)}
  }
  // 선반에 붙은 라벨 띠
  flush(shelves)
  const lab=(t,x,y,z,ry)=>plane(shelves,decal(stencilTex([[t,2]],{w:256,h:64,color:'rgba(30,28,24,.85)',bar:'#c9bd9a',drips:false}),{transparent:false}),.22,.055,x,y,z,0,ry)
  ;[['A-1',-3.2,.5],['A-2',-1.5,.95],['A-3',.4,1.4],['A-4',-2.4,1.85]].forEach(([t,x,y])=>lab(t,x,y,2.68,0))
  ;[['B-1',-1.6,.45],['B-2',.1,.9]].forEach(([t,x,y])=>{lab(t,x,y,-.32,Math.PI);lab(t,x,y,.32,0)})
 }

 // ================================================================ 3. 작업대 + 공구판(남쪽 벽), 공구 수레
 const bench=group('bench')
 let benchLampHead
 {
  const x=-.3,z=-2.98
  box(wood,x,.9,z,2.6,.06,.75)
  box(ironD,x,.86,z,2.62,.04,.77)
  for(const sx of [-1,1])for(const sz of [-1,1])box(ironD,x+sx*1.25,.43,z+sz*.33,.05,.86,.05)
  box(ironD,x,.25,z,2.5,.03,.7) // 아래 선반
  for(let i=0;i<4;i++)crate(x-1+i*.6,.265,z+.05,.4,.2+rand()*.15,.45,(rand()-.5)*.2,i%2?olive:card)
  // 바이스
  box(iron,x-.95,.98,z+.3,.18,.1,.12);box(iron,x-.95,1.0,z+.42,.18,.12,.04);cyl(steel,x-.95,1.0,z+.5,.012,.25,0,0,Math.PI/2)
  // 공구판(벽)
  box(peg,x,1.7,-3.37,2.5,1.1,.03)
  flush(bench)
  // 공구 자리 윤곽(빠진 공구는 윤곽만 남음)
  const pegTex=canvas(1024,450,(c,w,h)=>{c.fillStyle='#6b6352';c.fillRect(0,0,w,h)
   c.fillStyle='rgba(20,18,14,.75)';for(let y=20;y<h;y+=28)for(let x=20;x<w;x+=28){c.beginPath();c.arc(x,y,3.2,0,7);c.fill()}
   c.fillStyle='rgba(225,215,190,.55)'
   const outline=(x,y,ww,hh,r=0)=>{c.save();c.translate(x,y);c.rotate(r);c.fillRect(-ww/2,-hh/2,ww,hh);c.restore()}
   for(let i=0;i<9;i++){const X=80+i*95;outline(X,140,18,150,(rand()-.5)*.2);outline(X,72,44,30)}
   for(let i=0;i<6;i++)outline(120+i*140,330,110,22,(rand()-.5)*.4)
   stains(c,w,h,20,'rgba(30,25,18,.5)',.15);specks(c,w,h,1200)})
  plane(bench,new T.MeshStandardMaterial({map:pegTex,roughness:.9}),2.5,1.1,x,1.7,-3.353,0,0)
  // 남은 공구 몇 개(렌치·드라이버·망치)
  for(const i of [0,2,3,6]){const X=x-1.25+(80+i*95)/1024*2.5;box(steel,X,1.73,-3.33,.03,.33,.012);box(i%2?red:yellow,X,1.88,-3.33,.05,.08,.02)}
  box(ironD,x-.6,1.25,-3.33,.25,.04,.02,0,0,.1);box(wood,x-.75,1.25,-3.33,.06,.06,.05)
  flush(bench)
  // 작업대 위 잡동사니: 납땜 인두대, 부품 바구니, 꺼진 집게 등
  box(plastic,x+.85,.97,z-.1,.3,.08,.22);cyl(steel,x+.85,1.05,z-.1,.008,.14,0,0,.8)
  for(let i=0;i<10;i++)box(rand()<.5?steel:brass,x+.2+rand()*.4,.94,z+(rand()-.5)*.4,.02+rand()*.03,.01,.01+rand()*.03,0,rand()*3)
  cyl(ironD,x+1.1,.94,z+.2,.07,.02);pipe(ironD,[x+1.1,.95,z+.2],[x+1.02,1.35,z+.05],.01);pipe(ironD,[x+1.02,1.35,z+.05],[x+.85,1.42,z+.1],.01)
  flush(bench)
  benchLampHead=new T.Mesh(new T.CylinderGeometry(.03,.08,.12,14,1,true),iron);benchLampHead.position.set(x+.82,1.37,z+.12);benchLampHead.rotation.z=1.2;bench.add(benchLampHead)
 }
 const chest=group('chest')
 {
  const x=1.9,z=-3.0
  rbox(redChest,x,.52,z,.75,.95,.5,.02)
  for(let i=0;i<6;i++){box(ironD,x,.2+i*.13,z+.252,.7,.008,.01);box(steel,x,.25+i*.13,z+.26,.3,.015,.02)}
  for(const sx of [-1,1])cyl(rubber,x+sx*.3,.05,z+.15,.04,.04,Math.PI/2,0,0,10)
  box(ironD,x,1.0,z,.76,.02,.51)
  flush(chest)
 }
 // ================================================================ 4. 서쪽: 도면 서랍장, 가스통, 꺼진 작업등 삼각대
 const west=group('west')
 {
  const x=-3.72,z=-2.58
  rbox(olive,x,.47,z,.85,.94,1.3,.015)
  for(let i=0;i<5;i++){box(ironD,x+.43,.16+i*.17,z,.01,.008,1.2);box(steel,x+.44,.22+i*.17,z,.02,.02,.3)}
  flush(west)
  // 가스통 셋(사슬로 벽에 묶임)
  for(const [dz,m] of [[-1.15,blueGas],[-.8,green],[-.48,blueGas]]){cyl(m,-3.92,.72,dz,.12,1.44,0,0,0,18);cyl(m,-3.92,1.48,dz,.08,.08,0,0,0,12,.05);cyl(brass,-3.92,1.56,dz,.025,.08)}
  pipe(steel,[-4.15,1.1,-1.35],[-4.15,1.1,-.3],.008,4);for(const dz of [-1.15,-.8,-.48])add(new T.TorusGeometry(.13,.006,4,18),steel,-3.92,1.1,dz,Math.PI/2,0,0)
  // 삼각대 작업등(꺼짐): 깨진 유리
  const tx=-3.2,tz=1.4
  for(let k=0;k<3;k++){const a=k/3*Math.PI*2;pipe(ironD,[tx,1.0,tz],[tx+Math.cos(a)*.28,0,tz+Math.sin(a)*.28],.012,6)}
  pipe(ironD,[tx,1.0,tz],[tx,1.6,tz],.015,6)
  rbox(yellow,tx,1.72,tz,.32,.24,.12,.02,0,.6)
  flush(west)
  const g=new T.Mesh(new T.PlaneGeometry(.26,.18),deadGlass);g.position.set(tx+.035,1.72,tz+.05);g.rotation.y=.6;west.add(g)
  // 서쪽 벽 대형 투광등(꺼짐)
  rbox(ironD,-4.1,2.45,1.0,.15,.3,.5,.02);const fg=new T.Mesh(new T.PlaneGeometry(.42,.24),deadGlass);fg.position.set(-4.02,2.45,1.0);fg.rotation.y=FACE.px;west.add(fg)
  box(ironD,-4.15,2.45,1.0,.1,.05,.6);flush(west)
 }
 // ================================================================ 5. 동쪽: 사물함 셋(가운데가 도강현), 손수레, 북동쪽 기름통
 const east=group('east')
 let lockerDoor
 {
  for(const [i,zc] of [[0,-2.4],[1,-1.85],[2,-1.3]]){
   if(i===0){box(olive,3.33,1.0,zc,.5,2.0,.02);box(olive,3.33,1.0,zc+.26,.5,2.0,.02);box(olive,3.58,1.0,zc+.13,.02,2.0,.54)}
   else rbox(olive,3.35,1.0,zc,.5,2.0,.53,.01)
   if(i)for(let k=0;k<6;k++)box(ironD,3.098,1.65+k*.04,zc,.004,.012,.3)
  }
  box(olive,3.35,2.01,-1.85,.52,.02,1.65);box(olive,3.35,.01,-1.85,.52,.02,1.65)
  // 열린 사물함 안 선반
  box(iron,3.35,.94,-2.27,.46,.02,.48);box(iron,3.35,1.55,-2.27,.46,.02,.48)
  hose(rubber,.012,[3.4,1.9,-2.2],[3.38,1.6,-2.15],[3.36,1.25,-2.18])
  flush(east)
  lockerDoor=new T.Group();lockerDoor.position.set(3.1,1.0,-2.66);east.add(lockerDoor)
  {const d=new T.Mesh(new T.BoxGeometry(.02,1.96,.5),olive);d.position.z=.25;lockerDoor.add(d)}
  lockerDoor.rotation.y=-1.9
  // 손수레
  const cx=2.6,cz=1.6
  box(steel,cx,.35,cz,.85,.03,.5);for(const sx of [-1,1])for(const sz of [-1,1])cyl(rubber,cx+sx*.36,.08,cz+sz*.2,.07,.05,Math.PI/2,0,0,12)
  pipe(steel,[cx+.42,.35,cz-.22],[cx+.42,1.05,cz-.22],.015);pipe(steel,[cx+.42,.35,cz+.22],[cx+.42,1.05,cz+.22],.015);pipe(steel,[cx+.42,1.05,cz-.22],[cx+.42,1.05,cz+.22],.015)
  crate(cx-.1,.365,cz,.5,.35,.4,.1);crate(cx-.1,.715,cz+.02,.35,.22,.3,-.15,olive)
  // 기름통
  for(const [x,z,m] of [[2.35,2.85,rust],[2.95,2.95,yellow],[2.6,2.5,red]]){cyl(m,x,.45,z,.28,.9,0,0,0,20);for(const y of [.25,.62])cyl(ironD,x,y,z,.285,.03,0,0,0,20);cyl(ironD,x+.12,.905,z,.03,.02)}
  flush(east)
  // 사물함 이름판(도강현) + 붙은 쪽지
  const np=canvas(256,64,(c,w,h)=>{c.fillStyle='#d8cfb3';c.fillRect(0,0,w,h);c.fillStyle='#231f18';c.font=`bold 30px ${KO}`;c.fillText('도강현',14,42);c.font='bold 18px monospace';c.fillText('MAINT.',150,40);wear(c,w,h,90)})
  plane(east,decal(np,{transparent:false}),.2,.05,3.093,1.86,-1.3,0,FACE.nx)
  for(const [zc,t] of [[-1.85,'02'],[-2.4,'01']])plane(east,decal(stencilTex([[t,2]],{w:128,h:64,color:'rgba(30,28,24,.8)',bar:'#c9bd9a',drips:false}),{transparent:false}),.08,.04,3.093,1.86,zc,0,FACE.nx)
 }
 // ================================================================ 6. 천장: 꺼진 형광등, 매달린 철망 전구, 문 위 호박색 전구
 const ceil=group('ceil')
 const cageBulbs=[]
 const bulbMat=new T.MeshBasicMaterial({color:0x1a1206})
 const coldMat=new T.MeshBasicMaterial({color:0x101414})
 {
  for(const [x,z] of [[-2.4,1.6],[0,1.6],[-1.2,-1.6],[1.6,-1.6]]){box(ironD,x,2.95,z,.3,.07,1.3);box(deadTube,x,2.91,z,.2,.02,1.2)}
  for(const [x,z,l] of [[-1.0,1.5,.7],[1.0,-.9,.9],[-2.8,-1.2,.6]]){
   hose(rubber,.007,[x,3.0,z],[x+.02,3-l/2,z],[x,3-l,z])
   cyl(ironD,x,3-l-.03,z,.05,.06,0,0,0,10)
   for(let k=0;k<4;k++){const a=k/4*Math.PI*2;pipe(steel,[x,3-l-.06,z],[x+Math.cos(a)*.07,3-l-.2,z+Math.sin(a)*.07],.004,4)}
   const b=new T.Mesh(new T.SphereGeometry(.045,10,8),deadGlass);b.position.set(x,3-l-.15,z);ceil.add(b)
  }
  // 문 위 철망 전구(호박색, 혼자 남은 불)
  box(ironD,3.52,2.55,0,.1,.1,.1);cyl(ironD,3.47,2.5,0,.04,.04)
  for(let k=0;k<4;k++){const a=k/4*Math.PI*2;pipe(steel,[3.47,2.48,0],[3.47+Math.cos(a)*.06,2.32,Math.sin(a)*.06],.004,4)}
  flush(ceil)
  const b=new T.Mesh(new T.SphereGeometry(.04,10,8),bulbMat);b.position.set(3.47,2.38,0);ceil.add(b);cageBulbs.push(b)
  // 서북쪽 형광등 하나: 차갑게 약하게 켜짐
  const t=new T.Mesh(new T.BoxGeometry(.2,.02,1.2),coldMat);t.position.set(-2.4,2.9,1.6);ceil.add(t)
 }
 // 축전지 충전기(북쪽 선반 2단, 초록 표시등 하나 살아 있음)
 const chargerLed=new T.Mesh(new T.CircleGeometry(.012,10),new T.MeshBasicMaterial({color:0x40ff70}))
 {
  const g=group('charger')
  rbox(paint(0x30363a,{rough:.45,metal:.55}),-.6,1.12,2.92,.42,.22,.3,.015)
  for(let k=0;k<4;k++)box(voidM,-.75+k*.1,1.12,2.765,.06,.1,.004)
  hose(rubber,.01,[-.4,1.05,2.8],[-.3,.95,2.72],[-.2,1.02,2.85])
  flush(g)
  chargerLed.position.set(-.42,1.18,2.768);g.add(chargerLed)
 }
 // 벽 표지
 const signs=group('signs')
 {
  const S=(lines,w,h,x,y,z,face,opt)=>plane(signs,decal(stencilTex(lines,{w:1024,h:Math.max(64,Math.round(1024*h/w)),...opt})),w,h,x,y,z,0,FACE[face])
  S([['MAINT. STORE 07',3],['정비고 창고 · 공구 반출 기록할 것',2,KO]],1.8,.4,-1.4,2.55,3.385,'nz',{})
  S([['B-07 중앙 통로 →',2,KO]],.9,.17,3.585,2.4,0,'nx',{align:'center'})
  S([['공구 제자리',3,KO]],.8,.18,-.3,2.4,-3.385,'pz',{align:'center'})
  S([['화기 엄금',3,KO]],.6,.16,-4.185,1.8,-.8,'px',{color:'rgba(150,40,26,.8)'})
 }

 // ================================================================ 7. 설계도 둘
 const bpTex=(title,draw)=>canvas(512,380,(c,w,h)=>{
  c.fillStyle='#1d3e66';c.fillRect(0,0,w,h);stains(c,w,h,14,'rgba(10,20,30,.45)',.25)
  c.strokeStyle='rgba(200,220,240,.18)';c.lineWidth=1;for(let x=0;x<w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<h;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  c.strokeStyle='rgba(225,235,245,.85)';c.lineWidth=2.4;draw(c,w,h)
  c.fillStyle='rgba(230,238,245,.92)';c.font=`bold 26px ${KO}`;c.fillText(title,20,h-58);c.font='bold 16px monospace';c.fillText('B-07 MAINT. · DWG REV.3',20,h-30)
  c.strokeRect(10,10,w-20,h-20);c.strokeRect(w-170,h-80,160,70);specks(c,w,h,500)
 })
 const bpLamp=bpTex('재배등 3단계 · 확산판',(c,w)=>{c.strokeRect(60,60,w-140,46);for(let i=0;i<8;i++){c.beginPath();c.moveTo(80+i*44,106);c.lineTo(70+i*46,190);c.stroke()}c.beginPath();c.moveTo(60,83);c.lineTo(20,83);c.moveTo(w-80,83);c.lineTo(w-30,83);c.stroke();c.font='14px monospace';c.fillStyle='rgba(225,235,245,.8)';c.fillText('1260',w/2-20,50)})
 const bpBat=bpTex('축전지 3단계 · 뱅크 증설',(c,w)=>{for(let i=0;i<4;i++){c.strokeRect(50+i*100,70,80,130);c.strokeRect(70+i*100,56,16,14);c.strokeRect(104+i*100,56,16,14)}c.beginPath();c.moveTo(78,56);c.lineTo(78,36);c.lineTo(412,36);c.lineTo(412,56);c.stroke()})
 const bps={}
 {
  const g=group('bp_lamp3'),[x,y,z]=LOCAL.bp_lamp3
  plane(g,decal(bpLamp,{transparent:false,rough:.95}),.58,.43,x,y,z+.012,0,0,-.03)
  box(red,x-.26,y+.19,z+.016,.02,.02,.012);box(red,x+.26,y+.2,z+.016,.02,.02,.012);flush(g)
  bps.bp_lamp3=g
 }
 {
  const g=group('bp_battery3'),[x,y,z]=LOCAL.bp_battery3
  plane(g,decal(bpBat,{transparent:false,rough:.95}),.5,.37,x,y,z,-Math.PI/2,.4,0)
  // 말린 끝 + 누름쇠
  cyl(paint(0x1d3e66,{rough:.95,metal:0,amount:.3}),x-.2,y+.02,z+.12,.02,.42,0,.4,Math.PI/2,10)
  box(steel,x+.15,y+.015,z-.1,.12,.03,.05,0,.6);flush(g)
  bps.bp_battery3=g
 }
 // ================================================================ 8. 부품 일곱
 const pick={},glints={}
 function pickup(key,build){const g=group(key);const [x,y,z]=LOCAL[key];build(x,y,z);flush(g);glints[key]=glintSprite(g,x,y+.06,z);pick[key]=g;return g}
 pickup('partS1',(x,y,z)=>{rbox(paint(0x2b3a40,{rough:.5,metal:.4}),x,y,z,.18,.08,.12,.01);for(let i=0;i<3;i++)cyl(brass,x-.05+i*.05,y+.05,z,.012,.04,0,0,Math.PI/2,8)})
 pickup('partS2',(x,y,z)=>{for(let k=0;k<4;k++)add(new T.TorusGeometry(.08,.018,8,22),paint(0x9a5a2a,{rough:.35,metal:.8,amount:.4}),x,y+.02+k*.022,z,Math.PI/2,0,0)})
 pickup('partS3',(x,y,z)=>{add(new T.TorusGeometry(.045,.018,10,22),steel,x,y,z,Math.PI/2,0,0);add(new T.TorusGeometry(.025,.008,8,18),brass,x,y+.01,z,Math.PI/2,0,0)})
 pickup('partS4',(x,y,z)=>{cyl(paint(0x3c4a52,{rough:.45,metal:.6}),x,y,z,.07,.14,0,0,Math.PI/2,16);cyl(brass,x,y+.07,z,.03,.06);cyl(steel,x+.1,y,z,.025,.06,0,0,Math.PI/2)})
 pickup('partS5',(x,y,z)=>{cyl(brass,x,y,z,.05,.1,0,0,0,14);cyl(ironD,x,y+.06,z,.06,.02,0,0,0,14);cyl(steel,x+.06,y,z,.012,.06,0,0,Math.PI/2)})
 pickup('partS6',(x,y,z)=>{rbox(paint(0x30363a,{rough:.45,metal:.55}),x,y,z,.14,.1,.2,.01);box(green,x-.071,y,z,.002,.06,.12)})
 pickup('partS7',(x,y,z)=>{cyl(ironD,x,y+.06,z,.1,.04,Math.PI/2,0,0,18);for(let k=0;k<5;k++)box(steel,x,y+.06,z+.02,.17,.03,.004,0,0,k*Math.PI/5);box(iron,x,y,z,.2,.02,.1)})
 // ================================================================ 9. 도강현 기록 셋
 const recs={}
 {
  // 1: 작업대 위 펼친 정비 일지
  const g=group('recS1'),[x,y,z]=LOCAL.recS1
  box(paint(0x3a2a24,{rough:.8,metal:0}),x,y-.006,z,.42,.012,.3,0,.12)
  flush(g)
  for(const s of [-1,1])plane(g,decal(noteTex(s<0?'정비 일지':'2196.11',{w:256,h:340,lines:9,bg:'#d6ccad'}),{transparent:false}),.19,.27,x+s*.1*Math.cos(.12),y+.002,z-s*.1*Math.sin(.12),-Math.PI/2,.12,0)
  cyl(ironD,x+.26,y,z+.1,.006,.14,0,.5,Math.PI/2,8);flush(g)
  recs.recS1=g
 }
 {
  // 2: 공구 수레 위 음성 기록기
  const g=group('recS2'),[x,y,z]=LOCAL.recS2
  rbox(paint(0x2a2c2a,{rough:.5,metal:.3}),x,y+.025,z,.12,.05,.2,.01,0,.3)
  box(voidM,x+.02,y+.051,z-.03,.07,.002,.05,0,.3);cyl(red,x-.03,y+.055,z+.06,.008,.01,0,0,0,10)
  flush(g);recs.recS2=g
 }
 {
  // 3: 사물함 문에 테이프로 붙인 쪽지
  const g=group('recS3'),[x,y,z]=LOCAL.recS3
  plane(g,decal(noteTex('유나에게',{w:256,h:300,lines:6}),{transparent:false}),.17,.2,x-.005,y,z,0,FACE.nx,.06)
  plane(g,new T.MeshStandardMaterial({color:0xb8ad88,roughness:.6,transparent:true,opacity:.7}),.08,.025,x-.007,y+.1,z,0,FACE.nx,.06)
  recs.recS3=g
 }
 for(const k of ['recS1','recS2','recS3']){const [x,y,z]=LOCAL[k];glints[k]=glintSprite(recs[k],x,y+.03,z,0xcfe6ff,.14)}
 for(const k of ['bp_lamp3','bp_battery3']){const [x,y,z]=LOCAL[k];glints[k]=glintSprite(bps[k],x,y,z,0xa8d0ff,.2)}

 // ================================================================ 10. 안쪽 문짝(나가는 문)
 const exitG=group('storageExit')
 {
  rbox(olive,3.52,1.08,0,.06,2.12,1.16,.01)
  for(let i=0;i<4;i++)box(ironD,3.485,.35+i*.5,0,.01,.04,1.05)
  box(steel,3.47,1.05,-.42,.04,.3,.04)
  flush(exitG)
  plane(exitG,decal(hazardTex(8),{transparent:false}),1.1,.08,3.484,.12,0,0,FACE.nx)
 }
 // 먼지
 const moteGeo=new T.BufferGeometry(),mp=[]
 for(let i=0;i<300;i++)mp.push(-4+rand()*7.4,.2+rand()*2.6,-3.2+rand()*6.4)
 moteGeo.setAttribute('position',new T.Float32BufferAttribute(mp,3))
 const motes=new T.Points(moteGeo,new T.PointsMaterial({size:.011,color:0x8f8778,transparent:true,opacity:.35,depthWrite:false}))
 root.add(motes)

 // ================================================================ 11. 중앙 통로 쪽 문(세계 좌표, 통로 서쪽 벽 x −41.2, z −21.6, +x를 바라봄)
 const outer=makeKit(doorRoot,77)
 let outerPanel,outerLamp
 {
  const x=DOOR_W.x,z=DOOR_W.z
  // 뒤 어둠(문이 열리면 보임) + 문틀
  outer.box(voidM,x+.02,1.05,z,.02,2.1,1.04)
  for(const s of [-1,1])outer.box(ironD,x+.1,1.1,z+s*.6,.2,2.2,.12)
  outer.box(ironD,x+.1,2.24,z,.2,.12,1.32)
  outer.box(ironD,x+.1,.02,z,.2,.04,1.3)
  outer.flush(doorRoot)
  const hz=outer.decal(outer.hazardTex(1/8),{transparent:false,rough:.75})
  for(const s of [-1,1])outer.plane(doorRoot,hz,.06,2.1,x+.205,1.06,z+s*.6,0,FACE.px)
  // 미닫이 문짝(+z 쪽으로 밀려 열림)
  outerPanel=new T.Group();outerPanel.position.set(x+.15,0,z);doorRoot.add(outerPanel)
  outer.rbox(olive,0,1.06,0,.05,2.1,1.1,.01)
  for(let i=0;i<4;i++)outer.box(ironD,.03,.35+i*.5,0,.01,.04,1.0)
  outer.box(steel,.05,1.05,.42,.04,.3,.04) // 손잡이
  outer.box(steel,.045,1.25,-.38,.03,.12,.08);outer.cyl(steel,.07,1.22,-.38,.025,.04,0,0,Math.PI/2) // 걸쇠·자물쇠
  outer.flush(outerPanel)
  outer.plane(outerPanel,outer.decal(outer.stencilTex([['MAINT. STORE',3],['정비고 창고 · 출입 관리',2,KO]],{w:1024,h:300})),.9,.26,.031,1.55,0,0,FACE.px)
  outer.plane(outerPanel,outer.decal(outer.hazardTex(8),{transparent:false}),1.0,.08,.031,.12,0,0,FACE.px)
  // 상태등 + 꺼진 번호판
  outer.box(ironD,x+.22,1.3,z-.78,.05,.24,.14);outer.flush(doorRoot)
  outerLamp=new T.Mesh(new T.PlaneGeometry(.1,.035),new T.MeshBasicMaterial({color:0xff2a10}));outerLamp.position.set(x+.25,2.36,z);outerLamp.rotation.y=FACE.px;doorRoot.add(outerLamp)
  outer.box(ironD,x+.22,2.36,z,.04,.08,.18);outer.flush(doorRoot)
 }

 // ================================================================ 공개 정보
 const W=(x,y,z)=>new T.Vector3(x+O.x,y+O.y,z+O.z)
 const toWorld=([x,y,z,n])=>[x+O.x,y+O.y,z+O.z,n]
 const points={storageDoor:[DOOR_W.x+.2,1.3,DOOR_W.z,'정비고 창고 문']}
 for(const [k,v] of Object.entries(LOCAL))points[k]=toWorld(v)
 const parts={storageDoor:outerPanel,storageExit:exitG,...pick,...recs,...bps}
 const interactables=Object.entries(points).map(([key,[x,y,z,name]])=>({key,name,object3D:parts[key],point:[x,y,z],chapter:'s',kind:KIND[key]||(key==='storageDoor'?'door':'part')}))
 const toW=r=>({name:r.name,x0:r.x0+O.x,x1:r.x1+O.x,z0:r.z0+O.z,z1:r.z1+O.z})
 const blockers=BLOCK.map(toW)
 function walkable(){return WALK.map(toW)}
 const arrival={
  corridor:{pos:W(2.9,1.6,0),yaw:Math.PI/2} // 중앙 통로에서 들어옴: 문 안쪽에서 서쪽(−x)을 본다
 }

 // ================================================================ 상태 반영
 const self={}
 const pokes=new Map(),base=new Map()
 for(const [k,o] of Object.entries(parts))base.set(k,o.position.clone())
 let doorOpen=0,amber=1,cold=0
 const wp=new T.Vector3()
 function update(dt,time,s={},opts={}){
  const f=s.flags||{}
  dt=Math.min(dt,.1)
  // 통로 쪽 문은 늘 보인다(통로 구역 안일 때만 의미 있음)
  doorOpen=damp(doorOpen,f.storageDoor?1:0,f.storageDoor?1.4:3,dt)
  outerPanel.position.z=base.get('storageDoor').z+doorOpen*1.05
  outerLamp.material.color.setHex(f.storageDoor?0x40ff70:0xff2a10).multiplyScalar(f.storageDoor?.85:.45+.3*Math.sin(time*2)**2)
  applyPokes(time,['storageDoor'])
  const visible=opts.visible??true,inZone=visible&&(opts.inZone??true)
  root.visible=inZone
  if(!inZone){if(amb.active===AMB)amb.active=null;rig.release(self);return}
  amb.active=AMB;rig.claim(self)
  for(const k of Object.keys(pick))pick[k].visible=!f[k]
  for(const k of Object.keys(bps))bps[k].visible=!f[k]
  const [flash,L1,L2,L3]=[rig.flash,...rig.lamps]
  // 문 위 호박색 전구: 전압이 낮아 흔들린다
  const a=(time%7.3)<.5&&Math.sin(time*47)>-.2?.3:1
  amber=damp(amber,a*(.85+.15*Math.sin(time*11)*Math.sin(time*3.7)),18,dt)
  L1.color.setHex(0xffa860);L1.distance=7;L1.decay=1.5;L1.position.copy(W(3.3,2.35,0));L1.intensity=2.6*amber
  bulbMat.color.setHex(0x1a1206).lerp(new T.Color(0xffb870),amber)
  // 충전기 초록 표시등
  const g=.7+.3*Math.sin(time*1.4)
  L2.color.setHex(0x50ff90);L2.distance=2.8;L2.decay=1.8;L2.position.copy(W(-.5,1.3,2.45));L2.intensity=.4*g
  chargerLed.material.color.setHex(0x40ff70).multiplyScalar(.6+.4*g)
  // 서북쪽 형광관: 약하게 켜져 있다가 가끔 끊김
  const c=(time%11.3)<.35?(Math.sin(time*70)>0?1:.05):1
  cold=damp(cold,c,25,dt)
  L3.color.setHex(0xaecbe0);L3.distance=6;L3.decay=1.5;L3.position.copy(W(-2.4,2.7,1.6));L3.intensity=1.1*cold
  coldMat.color.setHex(0x101414).lerp(new T.Color(0x8fb0bc),cold*.8)
  aimFlash(flash,dt,time,opts)
  for(const [k,sp] of Object.entries(glints)){if(f[k]){sp.material.opacity=0;continue}
   sp.getWorldPosition(wp);sp.material.opacity=damp(sp.material.opacity,litBy(flash,wp)*(.35+.25*Math.sin(time*3+wp.x)),8,dt)}
  motes.position.y=Math.sin(time*.11)*.08
  applyPokes(time,Object.keys(parts).filter(k=>k!=='storageDoor'))
 }
 function wobble(key,time){const p=pokes.get(key);if(!p)return 0;const t=time-p.t;if(t>1.5||t<0){pokes.delete(key);return 0}return p.a*Math.exp(-t*4)*Math.sin(t*38)}
 function applyPokes(time,keys){for(const k of keys){const o=parts[k],b=base.get(k);if(!o||!b)continue;const w=wobble(k,time);if(!w&&k==='storageDoor')continue;o.position.x=b.x+w*.006;o.position.y=b.y+Math.abs(w)*.003;if(k!=='storageDoor')o.position.z=b.z}}
 function poke(key,time,amount=1){pokes.set(key,{t:time,a:amount})}

 return {root,doorRoot,O,points,interactables,walkable,blockers,arrival,update,poke,lights:rig}
}
