import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {weather} from './weather.js'

// 탐험 구역(무너진 통로·정비고 창고) 공용 도구: chapter3-scene.js와 같은 말투의 재질·캔버스 글씨·묶음 그리기,
// 두 구역이 함께 쓰는 조명 4개(손전등 1 + 실용등 3)와 구역 안 어둡게 하기.
// 두 구역은 동시에 보이지 않으므로 조명을 나눠 쓴다 → 장면 전체 광원 수는 4개만 늘어난다.

export const KO='"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
export const STENCIL='"DIN Condensed","Arial Narrow","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
export const FACE={px:Math.PI/2,nx:-Math.PI/2,pz:0,nz:Math.PI} // 평면이 바라보는 방향 → ry
export const clamp01=x=>x<0?0:x>1?1:x
export const damp=(a,b,k,dt)=>T.MathUtils.damp(a,b,k,dt)

const loader=new T.TextureLoader(),photos={}
const photo=n=>photos[n]??=loader.load('/tex/'+n+'.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4})

export function makeKit(root,seed0=1){
 let seed=seed0
 const rand=()=>(seed=seed*16807%2147483647)/2147483647
 const mats=new Map()
 const paint=(hex,{rough=.62,metal=.2,map=null,amount=.85,fade=.4}={})=>{
  const k=[hex,rough,metal,map,amount,fade].join()
  if(!mats.has(k))mats.set(k,weather(new T.MeshStandardMaterial({color:hex,roughness:rough,metalness:metal,map:map&&photo(map)}),{amount,fade}))
  return mats.get(k)
 }
 const basic=hex=>new T.MeshBasicMaterial({color:hex})
 function canvas(w,h,draw,{repeat=false}={}){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const c=cv.getContext('2d');draw(c,w,h)
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  t.userData={c,cv};return t
 }
 function stains(c,w,h,n,color,size=.12){for(let i=0;i<n;i++){const r=rand()**2*w*size+2;const g=c.createRadialGradient(0,0,0,0,0,r);c.save();c.translate(rand()*w,rand()*h);g.addColorStop(0,color);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()}}
 function specks(c,w,h,n){for(let i=0;i<n;i++){c.fillStyle=rand()<.55?`rgba(20,16,12,${.05+rand()*.15})`:`rgba(220,205,170,${.03+rand()*.07})`;c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*2)}}
 function wear(c,w,h,n=400){c.globalCompositeOperation='destination-out';for(let i=0;i<n;i++){c.fillStyle=`rgba(0,0,0,${rand()*.7})`;const s=1+rand()*5;c.fillRect(rand()*w,rand()*h,s,s*(.5+rand()))}
  for(let i=0;i<6;i++){c.fillStyle='rgba(0,0,0,.5)';c.fillRect(rand()*w,rand()*h,rand()*w*.3,1+rand()*2)}c.globalCompositeOperation='source-over'}
 // 닳은 스텐실 글씨(투명 바탕). lines: [글, 비율, 글꼴]
 function stencilTex(lines,{w=1024,h=256,color='rgba(214,200,164,.78)',bar=null,align='left',drips=true}={}){
  return canvas(w,h,(c)=>{
   if(bar){c.fillStyle=bar;c.fillRect(0,0,w,h)}
   c.fillStyle=color;c.textBaseline='middle';c.textAlign=align
   let y=0;const total=lines.reduce((a,l)=>a+l[1],0)
   for(const [text,size,font] of lines){const px=h*size/total*.86;c.font=`bold ${px}px ${font||STENCIL}`;y+=h*size/total;c.fillText(text,align==='center'?w/2:align==='right'?w-20:20,y-h*size/total/2,w-40)}
   if(drips)for(let i=0;i<5;i++){const x=40+rand()*(w-80),l=10+rand()*30;c.fillRect(x,h*.62,2,l)}
   wear(c,w,h,Math.round(w*h/700))
  })
 }
 const decal=(tex,{rough=.9,emissive=false,transparent=true,opacity=1}={})=>emissive
  ?new T.MeshBasicMaterial({map:tex,transparent,opacity,depthWrite:!transparent})
  :new T.MeshStandardMaterial({map:tex,transparent,opacity,roughness:rough,metalness:0,alphaTest:transparent?.03:0,depthWrite:!transparent,polygonOffset:true,polygonOffsetFactor:-2})
 const hazardTex=(aspect=4)=>canvas(512,Math.max(16,Math.round(512/aspect)),(c,w,h)=>{
  c.fillStyle='#1b1915';c.fillRect(0,0,w,h)
  c.fillStyle='#9a7633';const s=Math.max(h,40);for(let x=-s;x<w+s;x+=s*1.4){c.beginPath();c.moveTo(x,h);c.lineTo(x+s*.7,h);c.lineTo(x+s*.7+h,0);c.lineTo(x+h,0);c.fill()}
  stains(c,w,h,40,'rgba(18,15,11,.6)',.06);specks(c,w,h,1200)
 },{repeat:true})
 // 손글씨 종이(쪽지·기록): 줄 몇 개 + 얼룩
 const noteTex=(title,{w=256,h=320,bg='#cfc4a3',ink='rgba(30,30,60,.8)',lines=7}={})=>canvas(w,h,(c)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h);stains(c,w,h,10,'rgba(110,80,40,.4)',.3);specks(c,w,h,300)
  c.fillStyle='#231f18';c.font=`bold ${Math.round(w/11)}px ${KO}`;c.fillText(title,w*.08,h*.13,w*.84)
  c.strokeStyle=ink;c.lineWidth=1.4
  for(let k=0;k<lines;k++){c.beginPath();let x=w*.08;const y=h*.25+k*h*.09;c.moveTo(x,y);while(x<w*(.6+rand()*.32)){x+=4+rand()*7;c.lineTo(x,y+(rand()-.5)*4)}c.stroke()}
 })

 // ------------------------------------------------ 묶음 그리기: 재질별로 합쳐 한 메시
 const tmp=new T.Object3D(),list=new Map()
 function add(geo,m,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=null){
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');if(s)tmp.scale.set(...s);else tmp.scale.set(1,1,1);tmp.updateMatrix()
  geo.applyMatrix4(tmp.matrix)
  if(!list.has(m))list.set(m,[]);list.get(m).push(geo)
 }
 const box=(m,x,y,z,w,h,d,rx,ry,rz)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,rx,ry,rz)
 const rbox=(m,x,y,z,w,h,d,r=.03,rx,ry,rz)=>add(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,rx,ry,rz)
 const cyl=(m,x,y,z,r,h,rx,ry,rz,seg=14,rt=r)=>add(new T.CylinderGeometry(rt,r,h,seg),m,x,y,z,rx,ry,rz)
 function pipe(m,a,b,r,seg=12){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),len=A.distanceTo(B)
  const g=new T.CylinderGeometry(r,r,len,seg)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()))
  g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2)
  if(!list.has(m))list.set(m,[]);list.get(m).push(g)
 }
 function hose(m,r,...pts){add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),Math.max(8,pts.length*8),r,6,false),m)}
 function sag(m,r,a,b,drop){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2-drop,(a[2]+b[2])/2];hose(m,r,a,[(a[0]*3+b[0])/4,(a[1]*3+b[1])/4-drop*.75,(a[2]*3+b[2])/4],mid,[(a[0]+b[0]*3)/4,(a[1]+b[1]*3)/4-drop*.75,(a[2]+b[2]*3)/4],b)}
 // 사진 재질을 크기에 맞춰 반복시키는 상자(벽·바닥)
 function slab(m,x0,x1,y0,y1,z0,z1,tile=1.6){
  const w=Math.abs(x1-x0),h=Math.abs(y1-y0),d=Math.abs(z1-z0),g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv
  const ox=rand()*3,oy=rand()*3
  for(let i=0;i<uv.count;i++){const f=Math.floor(i/4),[su,sv]=f<2?[d,h]:f<4?[w,d]:[w,h];uv.setXY(i,uv.getX(i)*su/tile+ox,uv.getY(i)*sv/tile+oy)}
  add(g,m,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
 }
 // 깨진 콘크리트 덩어리: 십이면체 정점을 흔들어 모난 돌을 만든다
 function chunk(m,x,y,z,r,{sx=1,sy=.7,sz=1,rough=.28,ry=0,rx=0,rz=0}={}){
  const g=new T.DodecahedronGeometry(r,0),p=g.attributes.position
  // 같은 꼭짓점은 같은 양만큼 움직여야 면이 갈라지지 않는다
  const key=new Map()
  for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join()
   if(!key.has(k))key.set(k,[1+(rand()-.5)*rough*2,1+(rand()-.5)*rough*2,1+(rand()-.5)*rough*2])
   const [a,b,c]=key.get(k);p.setXYZ(i,p.getX(i)*a,p.getY(i)*b,p.getZ(i)*c)}
  g.computeVertexNormals()
  add(g,m,x,y,z,rx,ry,rz,[sx,sy,sz])
 }
 // 휜 철근: 시작점에서 방향을 조금씩 틀며 나아가는 관
 function rebar(m,start,dir,len,{r=.009,bend=.6,steps=5}={}){
  const pts=[new T.Vector3(...start)],d=new T.Vector3(...dir).normalize(),step=len/steps
  for(let i=0;i<steps;i++){d.x+=(rand()-.5)*bend;d.y+=(rand()-.5)*bend-(i>2?.15:0);d.z+=(rand()-.5)*bend;d.normalize();pts.push(pts[i].clone().addScaledVector(d,step))}
  add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),steps*6,r,5,false),m)
 }
 function flush(target){
  for(const [m,geos] of list){
   const mixed=geos.some(g=>!g.index)
   const g=mergeGeometries(mixed?geos.map(x=>x.index?x.toNonIndexed():x):geos);geos.forEach(x=>x.dispose())
   const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;target.add(mesh)
  }
  list.clear();return target
 }
 const group=(name,parent=root)=>{const g=new T.Group();g.name=name;parent.add(g);return g}
 function plane(parent,mat,w,h,x,y,z,rx=0,ry=0,rz=0){const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');parent.add(m);return m}
 return {rand,paint,basic,canvas,stains,specks,wear,stencilTex,decal,hazardTex,noteTex,add,box,rbox,cyl,pipe,hose,sag,slab,chunk,rebar,flush,group,plane,photo}
}

// 빛 번짐 스프라이트 그림(공용)
let glowTex=null
export function glowTexture(){
 if(glowTex)return glowTex
 const cv=document.createElement('canvas');cv.width=cv.height=64
 const c=cv.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#ffffffff');g.addColorStop(.3,'#ffffff55');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)
 glowTex=new T.CanvasTexture(cv);return glowTex
}

// ------------------------------------------------ 공용 조명 4개(장면마다 하나)
// 구역에 들어간 쪽이 claim()으로 가져가 위치·색·세기를 쓰고, 나가면 release()로 끈다.
// 광원 수가 바뀌면 모든 셰이더를 다시 만들므로 4개는 늘 장면에 두고 세기만 0으로 내린다.
const rigs=new WeakMap()
export function zoneRig(scene){
 if(rigs.has(scene))return rigs.get(scene)
 const g=new T.Group();g.name='ZoneLights';scene.add(g)
 const flash=new T.SpotLight(0xfff0d8,0,20,.42,.6,1.0)
 const lamps=[0,1,2].map(()=>new T.PointLight(0xffffff,0,6,1.6))
 g.add(flash,flash.target,...lamps)
 const rig={group:g,flash,lamps,owner:null,
  claim(o){rig.owner=o},
  release(o){if(rig.owner!==o)return;rig.owner=null;flash.intensity=0;lamps.forEach(l=>l.intensity=0)},
  mine(o){return rig.owner===o}}
 rigs.set(scene,rig);return rig
}
const fwd=new T.Vector3(),right=new T.Vector3(),view=new T.Vector3(),UP=new T.Vector3(0,1,0)
// 손전등: 카메라 조금 오른쪽 아래에서 시선 방향으로. level 2(업그레이드)는 더 넓고 조금 더 밝다
export function aimFlash(flash,dt,time,opts){
 const lv=opts.flashlight===true?1:+opts.flashlight||0
 if(lv>0&&opts.viewer){
  if(opts.viewDir)fwd.copy(opts.viewDir).normalize();else if(opts.camera)opts.camera.getWorldDirection(fwd);else fwd.set(0,0,-1)
  right.crossVectors(fwd,UP).normalize()
  view.copy(opts.viewer).addScaledVector(right,.18).addScaledVector(UP,-.22)
  const k=dt>.09?1:1-Math.exp(-30*dt)
  flash.position.lerp(view,k)
  flash.target.position.lerp(view.addScaledVector(fwd,6),dt>.09?1:1-Math.exp(-14*dt))
  flash.target.updateMatrixWorld()
  flash.angle=lv>=2?.62:.42;flash.penumbra=lv>=2?.7:.6;flash.distance=lv>=2?24:20
  flash.intensity=damp(flash.intensity,(lv>=2?14:11)*((time%13)<.12?.6:1),12,dt)
 }else flash.intensity=damp(flash.intensity,0,14,dt)
 return fwd
}

// ------------------------------------------------ 구역 안 어둡게(작업실 반구광·해·안개)
// 그리기 직전에 줄이고 그린 뒤 바로 되돌린다: 다른 모듈이 같은 값을 매 프레임 다시 써도 꼬이지 않는다.
const ambs=new WeakMap()
export function zoneAmbience(scene){
 if(ambs.has(scene))return ambs.get(scene)
 const amb={active:null} // active={hemi,sun,fog:{color,near,far}}
 const saved=[];let fogSaved=null
 const pb=scene.onBeforeRender,pa=scene.onAfterRender
 scene.onBeforeRender=function(...a){
  pb?.apply(this,a)
  const A=amb.active;if(!A)return
  saved.length=0
  for(const l of scene.children){
   if(!(l.isHemisphereLight||l.isDirectionalLight||l.isAmbientLight))continue
   saved.push([l,l.intensity]);l.intensity*=l.isDirectionalLight?A.sun:A.hemi
  }
  if(scene.fog){fogSaved=[scene.fog.color.getHex(),scene.fog.near,scene.fog.far];scene.fog.color.setHex(A.fog.color);scene.fog.near=A.fog.near;scene.fog.far=A.fog.far}
 }
 scene.onAfterRender=function(...a){
  for(const [l,v] of saved)l.intensity=v
  saved.length=0
  if(fogSaved&&scene.fog){scene.fog.color.setHex(fogSaved[0]);scene.fog.near=fogSaved[1];scene.fog.far=fogSaved[2]}
  fogSaved=null
  pa?.apply(this,a)
 }
 ambs.set(scene,amb);return amb
}

// 확인용: 막힌 자리·걷는 범위(Rect[])를 바닥 위 색 판으로 보여 준다(check-zones.mjs에서 씀)
export function debugRects(scene,rects,color=0xff0000){
 const g=new T.Group();g.name='DebugRects';scene.add(g)
 for(const r of rects){const m=new T.Mesh(new T.BoxGeometry(r.x1-r.x0,.04,r.z1-r.z0),new T.MeshBasicMaterial({color,transparent:true,opacity:.4,depthWrite:false,depthTest:false}));m.renderOrder=color===0xff0000?21:20;m.position.set((r.x0+r.x1)/2,.03,(r.z0+r.z1)/2);g.add(m)}
 return g
}

// 줍는 물건 반짝임: 손전등이 비추면 살짝 빛난다(찾기 쉽게)
export function glintSprite(parent,x,y,z,color=0xffe2a8,size=.16){
 const s=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}))
 s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s
}
const tv=new T.Vector3(),td=new T.Vector3()
// 손전등 원뿔 안에 들어온 정도(0~1)
export function litBy(flash,worldPos){
 if(flash.intensity<.5)return 0
 tv.copy(worldPos).sub(flash.position);const d=tv.length();if(d>9)return 0
 tv.divideScalar(d)
 const dir=td.copy(flash.target.position).sub(flash.position).normalize()
 const c=tv.dot(dir),edge=Math.cos(flash.angle)
 return clamp01((c-edge)/(1-edge)*2.2)*clamp01((9-d)/4)
}
