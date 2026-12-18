import * as T from 'three'

// 2장 작물: 덤불콩과 해바라기.
// createBean({seed,pods}) / createSunflower({seed}) -> {group, update(growth 0..1, time, picked, viewer?, env?), poke(time,strength), water(time), setLight(worldPos)}
// growth만으로 기본 모양이 정해지고, 흔들림(찌르기·바람)과 기울기(플레이어·빛)는 그 위에 더해진다.
// env = {wind: 0(고요)~1(환기창 바람)~2(폭풍), dust: 0~1(잎에 앉은 먼지)}
// 뼈대는 Object3D로 움직이고, 그리기는 부위별 InstancedMesh 몇 개로만 한다(포기당 4~6번).
// group 원점 = 흙(암면) 윗면, +Y 위.

const clamp01=x=>x<0?0:x>1?1:x
const smooth=x=>(x=clamp01(x),x*x*(3-2*x))
const span=(g,a,b)=>smooth((g-a)/(b-a))
const lerp=(a,b,t)=>a+(b-a)*t
const easeOut=x=>(x=clamp01(x),1-(1-x)**3)
function rng(seed){let s=seed>>>0;return()=>{s=s+0x6d2b79f5>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const col=h=>new T.Color(h)

// ---------------------------------------------------------------- 형태

// 잎 한 장: +Z 방향, 앞면 +Y. heart>0이면 밑이 심장 모양으로 패인다.
function blade(o){
 const {len=1,wid=.4,skew=.6,tip=0,heart=0,cup=.2,arch=.05,curl=-.08,teeth=0,serr=0,wave=0,nu=12,nv=4,veins=0,seed=0,burn=0,
  base,edge,vein,tipC=base}=o
 const brown=new T.Color(0x6a5230)
 const P=[],C=[],I=[],c=new T.Color()
 for(let i=0;i<=nu;i++){
  const u=i/nu
  const uu=heart?.16+.84*u:u
  let shape=Math.max(0,Math.sin(Math.PI*uu**skew))**.85
  shape*=1-tip*smooth((u-.62)/.38)*.55 // 끝이 길게 빠지는 잎
  let tooth=1
  if(teeth){const s=(u*teeth+.3)%1;tooth=s<.7?s/.7:(1-s)/.3}
  const sa=serr*smooth(u/.2)*(1-smooth((u-.85)/.15))
  const w=wid*len*shape*(1-sa*(1-tooth))
  for(let j=0;j<=nv;j++){
   const v=-1+2*j/nv,av=Math.abs(v)
   const x=v*w
   const z=u*len-heart*.16*len*av**1.4*(1-u)**2.5
   const y=cup*av*av*w+arch*Math.sin(Math.PI*u)*len+curl*u*u*u*len+wave*Math.sin(u*13+seed+v*2.3)*av*len*.04
   P.push(x,y,z)
   c.copy(base).lerp(edge,av*av*.55).lerp(tipC,u*u*.3)
   let vv=Math.exp(-v*v/.02)*.5*(1-u*.6)
   if(veins){for(const k of [-1,1])vv+=Math.exp(-((v-k*.45*(1-u))**2)/.012)*.25*(1-u)*veins}
   c.lerp(vein,Math.min(.8,vv*1.35))
   // 끝과 가장자리부터 마르는 갈변
   if(burn)c.lerp(brown,Math.min(.85,burn*(smooth((u-.72)/.28)*(.5+.5*av)+smooth((av-.8)/.2)*.45*(.4+u))))
   C.push(c.r,c.g,c.b)
  }
 }
 const row=nv+1
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*row+j,b=a+1,d=a+row,e=d+1;I.push(a,d,b,b,d,e)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3))
 g.setAttribute('color',new T.Float32BufferAttribute(C,3))
 g.setIndex(I)
 return g
}
// 여러 조각을 한 지오메트리로(색 없으면 단색)
function merge(parts){
 let nV=0,nI=0
 for(const p of parts){nV+=p.geo.attributes.position.count;nI+=p.geo.index?p.geo.index.count:p.geo.attributes.position.count}
 const P=new Float32Array(nV*3),Cc=new Float32Array(nV*3),I=new Uint32Array(nI),v=new T.Vector3()
 let vo=0,io=0
 for(const p of parts){
  const pa=p.geo.attributes.position,ca=p.geo.attributes.color
  for(let i=0;i<pa.count;i++){
   v.fromBufferAttribute(pa,i);if(p.m)v.applyMatrix4(p.m)
   const k=(vo+i)*3;P[k]=v.x;P[k+1]=v.y;P[k+2]=v.z
   if(ca){Cc[k]=ca.getX(i);Cc[k+1]=ca.getY(i);Cc[k+2]=ca.getZ(i)}
   else{const cc=p.color;Cc[k]=cc.r;Cc[k+1]=cc.g;Cc[k+2]=cc.b}
  }
  if(p.geo.index){const ia=p.geo.index;for(let i=0;i<ia.count;i++)I[io+i]=ia.getX(i)+vo;io+=ia.count}
  else{for(let i=0;i<pa.count;i++)I[io+i]=i+vo;io+=pa.count}
  vo+=pa.count;p.geo.dispose()
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(P,3))
 g.setAttribute('color',new T.BufferAttribute(Cc,3))
 g.setIndex(new T.BufferAttribute(I,1))
 g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
const mat4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(sx,sy,sz))
// 잎자루: 가는 원기둥을 +Z로 눕힌 것
function stalk(len,r,color){
 const g=new T.CylinderGeometry(r*.8,r,len,5,1,true);g.deleteAttribute('uv');g.deleteAttribute('normal')
 g.rotateX(Math.PI/2);g.translate(0,0,len/2)
 return {geo:g,color:col(color)}
}

// 공유 지오메트리·재질(포기가 여러 개여도 한 벌)
let shared=null
function geos(){
 if(shared)return shared
 const stem=new T.CylinderGeometry(.85,1,1,7,1,true);stem.translate(0,.5,0)
 const knot=new T.SphereGeometry(1,6,4)
 // 콩: 세 잎 묶음(잎자루 포함 길이 약 1.75), 첫 홑잎(심장형), 떡잎, 꽃, 꼬투리
 const leaflet=(len,seed,m)=>({geo:blade({len,wid:.44,skew:.55,tip:.5,cup:.14,arch:.06,curl:-.1,nu:10,nv:4,veins:.8,seed,burn:.4,
  base:col(0x4b642b),edge:col(0x384f20),vein:col(0x7d8c50),tipC:col(0x445c27)}),m})
 const beanLeaf=merge([
  stalk(.6,.02,0x6a7f3a),
  leaflet(.9,1,mat4(0,.01,.6,.4)),
  leaflet(.72,2,mat4(.02,0,.55,.42,1.2,-.3)),
  leaflet(.72,3,mat4(-.02,0,.55,.42,-1.2,.3)),
 ])
 const beanFirst=merge([stalk(.3,.025,0x6a7f3a),{geo:blade({len:.85,wid:.42,skew:.7,heart:.7,tip:.3,cup:.2,arch:.06,curl:-.1,nu:10,nv:4,veins:.6,
  base:col(0x5b7531),edge:col(0x435d25),vein:col(0x8c9c58)}),m:mat4(0,0,.3)}])
 const coty=new T.SphereGeometry(1,8,5);coty.scale(.6,.32,1);coty.translate(0,0,.85)
 paint(coty,0xa7a55a)
 const flower=merge([
  {geo:blade({len:1,wid:.75,skew:.9,cup:.6,arch:.1,nu:5,nv:4,base:col(0xd7cbcf),edge:col(0xb9a3b5),vein:col(0xe8e0dc)}),m:mat4(0,0,0,-1.2)},
  {geo:blade({len:.8,wid:.45,skew:.8,cup:.5,nu:4,nv:2,base:col(0xcfc4c2),edge:col(0xa995a8),vein:col(0xe0d8d0)}),m:mat4(0,0,0,.3,.5)},
  {geo:blade({len:.8,wid:.45,skew:.8,cup:.5,nu:4,nv:2,base:col(0xcfc4c2),edge:col(0xa995a8),vein:col(0xe0d8d0)}),m:mat4(0,0,0,.3,-.5)},
 ])
 const pod=podGeometry()
 // 해바라기: 심장형 톱니 잎(잎자루 .55 + 잎몸 1), 떡잎, 봉오리(꽃받침 조각들), 노란 혀꽃 끝
 const sunLeaf=merge([stalk(.55,.03,0x6f8440),{geo:blade({len:1,wid:.52,skew:.62,heart:.55,tip:.35,cup:.12,arch:.06,curl:-.14,teeth:13,serr:.22,wave:.35,nu:14,nv:6,veins:1.2,seed:4,burn:.45,
  base:col(0x46602a),edge:col(0x34491f),vein:col(0x73854a),tipC:col(0x405827)}),m:mat4(0,0,.52,.85)}])
 const sunCoty=new T.SphereGeometry(1,8,5);sunCoty.scale(.42,.12,1);sunCoty.translate(0,0,.9);paint(sunCoty,0x8f9a4d)
 const bud=budGeometry(),rays=raysGeometry()
 const leafMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82,metalness:0,emissive:0x0b1404,emissiveIntensity:.2})
 const stemMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.75,metalness:0})
 const podMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0,emissive:0x0a1204,emissiveIntensity:.4})
 const budMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,metalness:0,emissive:0x0b1404,emissiveIntensity:.4})
 const rayMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.6,emissive:0x2a1800,emissiveIntensity:.5})
 dusty(leafMat);dusty(budMat);dusty(podMat)
 // 해바라기 줄기 잔털: 줄기 바깥에 한 겹 더, 짧은 흰 선만 남기고 잘라 낸다
 const hairCv=document.createElement('canvas');hairCv.width=64;hairCv.height=128
 {const c=hairCv.getContext('2d'),r=rng(5);c.strokeStyle='#e8e6d6';c.lineWidth=1;for(let i=0;i<260;i++){const x=r()*64,y=r()*128;c.globalAlpha=.6+r()*.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*3,y-2-r()*4);c.stroke()}}
 const hairTex=new T.CanvasTexture(hairCv);hairTex.wrapS=hairTex.wrapT=T.RepeatWrapping;hairTex.repeat.set(3,1)
 const hairMat=new T.MeshStandardMaterial({map:hairTex,alphaTest:.45,transparent:false,side:T.DoubleSide,roughness:.9,color:0xb8b8a0})
 return shared={hairMat,stem,knot,beanLeaf,beanFirst,coty,flower,pod,sunLeaf,sunCoty,bud,rays,leafMat,stemMat,podMat,budMat,rayMat}
}
function paint(g,hex){const c=col(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new T.BufferAttribute(a,3));return g}
// 먼지 폭풍 뒤 잎 윗면에 앉은 흙먼지: 전역 값 하나로(재질 공유)
const dustU={value:0}
function dusty(m){
 m.onBeforeCompile=sh=>{
  sh.uniforms.uDust=dustU
  // 온실 조명(호박색·낮은 조도)에 맞춰 잎을 약간 어둡고 채도 낮게: 밝고 평평한 초록이 떠 보이지 않게
  sh.fragmentShader='uniform float uDust;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
  diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,.74)*vec3(.84,.82,.76);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.27),uDust*.55);`)
 }
 m.customProgramCacheKey=()=>'crop-dust-muted'
}

// 꼬투리: 길이 1(-Y로 매달림), 씨앗 자리마다 볼록, 끝은 부리처럼 휜다
function podGeometry(){
 const nu=16,na=8,P=[],Cc=[],I=[],c=new T.Color(),a0=col(0x7d9a48),a1=col(0x9fb466)
 for(let i=0;i<=nu;i++){
  const u=i/nu
  const body=Math.sin(Math.PI*Math.min(1,u*1.08)**.8)
  const bump=1+.16*Math.max(0,Math.cos(u*Math.PI*2*5.2+.4))
  const r=.09*body*bump
  const bend=.18*u*u+.12*smooth((u-.85)/.15)
  for(let j=0;j<=na;j++){
   const a=j/na*Math.PI*2
   P.push(bend+Math.cos(a)*r*.62,-u,Math.sin(a)*r)
   c.copy(a0).lerp(a1,.5+.5*Math.cos(a*2)).multiplyScalar(.85+.15*bump)
   Cc.push(c.r,c.g,c.b)
  }
 }
 for(let i=0;i<nu;i++)for(let j=0;j<na;j++){const a=i*(na+1)+j,b=a+1,d=a+na+1,e=d+1;I.push(a,b,d,b,e,d)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(Cc,3));g.setIndex(I)
 g.computeVertexNormals();return g
}
// 해바라기 봉오리: 납작한 꽃받침 + 겹겹이 오므린 뾰족한 총포 조각(반지름 약 1)
function budGeometry(){
 const parts=[]
 const disc=new T.SphereGeometry(.55,12,6);disc.scale(1,.5,1);disc.deleteAttribute('uv');disc.deleteAttribute('normal')
 parts.push({geo:disc,color:col(0x4d6328)})
 const r=rng(77)
 for(let k=0;k<7;k++){const az=k/7*Math.PI*2+.3;parts.push({geo:blade({len:1.45,wid:.42,skew:.6,tip:.7,cup:.25,arch:.04,curl:.12,nu:8,nv:3,veins:.6,burn:.5,seed:k,base:col(0x4a6328),edge:col(0x384d20),vein:col(0x6f8445),tipC:col(0x55682e)}),m:mat4(Math.cos(az)*.4,-.18,Math.sin(az)*.4,-.18,Math.PI/2-az)})}
 // 바깥 고리는 벌어지고 안쪽으로 갈수록 서서 끝을 오므린다
 ;[[10,.42,-.05,.35,.95,.2,0x46602a],[12,.32,.05,.85,.85,.35,0x51692c],[14,.2,.12,1.22,.75,.5,0x5d7432]].forEach(([n,rad,y,tilt,len,curl,hex],ring)=>{
  for(let k=0;k<n;k++){
   const az=(k+ring*.5)/n*Math.PI*2+r()*.1
   const g=blade({len,wid:.32,skew:.75,tip:.9,cup:.35,arch:.04,curl,nu:6,nv:2,seed:k,base:col(hex),edge:col(0x3a4f20),vein:col(0x768a45),tipC:col(0x6b7538)})
   parts.push({geo:g,m:mat4(Math.cos(az)*rad,y,Math.sin(az)*rad,-tilt,Math.PI/2-az)})
  }
 })
 return merge(parts)
}
// 총포 틈으로 비치는 노란 혀꽃 끝: 봉오리 한가운데서 곧게 선다(아래로 줄이면 총포에 숨는다)
function raysGeometry(){
 const parts=[]
 for(let k=0;k<18;k++){
  const az=(k+.25)/18*Math.PI*2
  parts.push({geo:blade({len:.72,wid:.26,skew:.8,cup:.4,curl:.15,nu:4,nv:2,base:col(0xc08e2a),edge:col(0x9a6a1c),vein:col(0xd4a640)}),m:mat4(Math.cos(az)*.1,.18,Math.sin(az)*.1,-1.38,Math.PI/2-az)})
 }
 return merge(parts)
}

// ---------------------------------------------------------------- 뼈대 + 인스턴스 그리기

// 부위 묶음: 노드(뼈대)와 크기·색을 매 프레임 인스턴스 행렬로 옮긴다
function batch(group,geo,mat,n,name){
 const mesh=new T.InstancedMesh(geo,mat,n);mesh.name=name
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.setColorAt(0,new T.Color(1,1,1))
 mesh.frustumCulled=false // 뼈대가 계속 움직여 경계 구가 맞지 않는다
 group.add(mesh)
 return {mesh,i:0}
}
const ZERO=new T.Matrix4().makeScale(0,0,0)

function rig(name){
 const group=new T.Group();group.name=name
 const root=new T.Group();group.add(root)
 const inv=new T.Matrix4(),m=new T.Matrix4(),sc=new T.Matrix4(),view=new T.Vector3()
 // 찌르기 흔들림과 플레이어 쪽 기울기(plant.js와 같은 식)
 const st={pokeAt:-1e9,amp:0,dir:.4,leanX:0,leanZ:0,lastT:null}
 const sway=(t,lag=0,k=3)=>{const d=t-st.pokeAt-lag;return d<0||d>3?0:st.amp*Math.exp(-k*d)*Math.sin(13*d)}
 function poke(time,strength=1){
  const t=Number.isFinite(time)?time:0
  st.amp=Math.min(1.6,st.amp*Math.exp(-3*Math.max(0,t-st.pokeAt))+strength);st.pokeAt=t
  st.dir=st.leanX||st.leanZ?Math.atan2(-st.leanX,-st.leanZ):st.dir+2.1
 }
 function lean(viewer,dt,reach=1.2,amount=.07){
  let tx=0,tz=0
  if(viewer&&Number.isFinite(viewer.x)){
   group.updateWorldMatrix(true,false)
   view.copy(viewer);group.worldToLocal(view)
   const d=Math.hypot(view.x,view.z),k=amount*(1-smooth((d-.5)/(reach-.5)))
   if(d>1e-3&&k>0){tx=view.x/d*k;tz=view.z/d*k}
  }
  const a=1-Math.exp(-3*dt)
  st.leanX+=(tx-st.leanX)*a;st.leanZ+=(tz-st.leanZ)*a
  root.rotation.set(st.leanZ,0,-st.leanX)
 }
 function begin(){root.updateMatrixWorld(true);group.updateWorldMatrix(true,false);inv.copy(group.matrixWorld).invert()}
 // 노드의 현재 자세에 크기를 곱해 넣는다
 function put(b,node,sx,sy=sx,sz=sx,color){
  if(sx<1e-4){b.mesh.setMatrixAt(b.i++,ZERO);return}
  m.multiplyMatrices(inv,node.matrixWorld).multiply(sc.makeScale(sx,sy,sz))
  b.mesh.setMatrixAt(b.i,m);if(color)b.mesh.setColorAt(b.i,color);b.i++
 }
 function putM(b,matrix,color){b.mesh.setMatrixAt(b.i,matrix);if(color)b.mesh.setColorAt(b.i,color);b.i++}
 function end(...bs){for(const b of bs){b.mesh.count=b.i;b.i=0;b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true}}
 return {group,root,st,sway,poke,lean,begin,put,putM,end,inv}
}
function chain(parent,n,specs){
 const segs=[];let p=parent
 for(let i=0;i<n;i++){
  const pivot=new T.Object3D();pivot.rotation.order='YXZ';p.add(pivot)
  const tip=new T.Object3D();pivot.add(tip)
  segs.push({pivot,tip,...specs(i)});p=tip
 }
 return segs
}
function windOf(t,env){
 const a=env?.wind??.4
 const w1=(Math.sin(t*.73)*.6+Math.sin(t*1.61+1.3)*.3+Math.sin(t*3.1+.4)*.1)*a
 const w2=(Math.sin(t*.53+2.1)*.7+Math.sin(t*1.37)*.3)*a
 // 폭풍: 빠르고 거친 떨림이 더해진다
 const gust=a>1?(Math.sin(t*7.3)*Math.sin(t*2.9+1)*.5+Math.sin(t*11.7)*.2)*(a-1):0
 return [w1+gust,w2+gust*.7]
}
const tint=new T.Color(),young=new T.Color(1.12,1.12,.95),old=new T.Color(1,1,1),sere=new T.Color(1.5,1.18,.5),pale=new T.Color(1.35,1.3,1.05)
function leafTint(unf,age,sen,out=tint){return out.copy(young).lerp(old,clamp01(unf*.4+age*.6)).lerp(sere,sen)}

// ---------------------------------------------------------------- 콩

export function createBean({seed=1,pods=2,height=.42}={}){
 const G=geos(),R=rig('Bean'),rand=rng(9001+seed*131),{group,root}=R
 const N=7
 const lens=[.06,.05,.055,.06,.055,.05,.04],scaleH=height/.37
 const segs=chain(root,N,i=>({len:lens[i]*scaleH,r:lerp(.0058,.0034,i/(N-1)),start:i===0?.03:i===1?.09:.12+(i-2)*.085,dur:i<2?.12:.16,
  bx:(rand()-.5)*.14,bz:(i%2?1:-1)*(.1+rand()*.08)}))
 const leaves=[]
 // 떡잎 둘(일찍 시들어 떨어짐), 첫 홑잎 한 쌍, 그 위로 어긋나는 세 잎
 const node=(seg,az,o)=>{const pivot=new T.Object3D();pivot.rotation.order='YXZ';seg.tip.add(pivot);const L={pivot,az,phase:rand()*6.28,roll:(rand()-.5)*.3,...o};leaves.push(L);return L}
 for(const s of [0,1])node(segs[0],s*Math.PI+.2,{kind:'coty',size:.014,start:.035,eY:.4,eO:.1,sen:[.3,.45],drop:.47})
 for(const s of [0,1])node(segs[1],s*Math.PI+1.77,{kind:'first',size:.07*scaleH,start:.08,eY:1.1,eO:.25,sen:[.82,1.05]})
 for(let i=2;i<N;i++)node(segs[i],i*Math.PI+.2+(rand()-.5)*.6,{kind:'tri',size:lerp(.11,.08,(i-2)/4)*scaleH,start:segs[i].start+.03,eY:1.2,eO:.5+rand()*.2,sen:i===2?[.9,1.15]:null})
 // 곁순에서 나온 잎(덤불처럼 보이게): 원잎과 90° 어긋나게, 조금 늦게
 for(const i of [2,3,4,5])node(segs[i],i*Math.PI+1.7+(rand()-.5)*.5,{kind:'tri',size:.08*scaleH,start:segs[i].start+.16,eY:1.1,eO:.55+rand()*.2})
 // 꽃(잎겨드랑이 송이)과 꼬투리
 const flowers=[],podList=[]
 for(const i of [2,3,4])for(let k=0;k<2;k++)flowers.push({seg:segs[i],az:i*Math.PI+1.6+k*.5,t0:.5+(i-2)*.03+k*.02,phase:rand()*6})
 for(let k=0;k<pods;k++)podList.push({seg:segs[3+k%2],az:(3+k)*Math.PI+1.4+k*.7,t0:.6+k*.05,len:(.085+rand()*.02)*scaleH,phase:rand()*6,tilt:.25+rand()*.2})
 const stems=batch(group,G.stem,G.stemMat,N,'bean-stem'),knots=batch(group,G.knot,G.stemMat,N,'bean-knot'),lv=batch(group,G.beanLeaf,G.leafMat,leaves.filter(l=>l.kind==='tri').length,'bean-leaf')
 const first=batch(group,G.beanFirst,G.leafMat,2,'bean-first'),coty=batch(group,G.coty,G.podMat,2,'bean-coty')
 const fl=batch(group,G.flower,G.budMat,flowers.length,'bean-flower'),pd=batch(group,G.pod,G.podMat,Math.max(1,pods),'bean-pod')
 const stemC=new T.Color(),sGreen=col(0x6f8a3c),sOld=col(0x7d7a45)
 const p=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),s=new T.Vector3(),mm=new T.Matrix4(),podC=new T.Color()
 function update(growth,time=0,picked=false,viewer=null,env=null){
  const g=clamp01(Number.isFinite(growth)?growth:0),t=Number.isFinite(time)?time:0
  const dt=R.st.lastT===null?0:Math.min(.1,Math.max(0,t-R.st.lastT));R.st.lastT=t
  R.lean(viewer,dt)
  group.visible=g>.03
  if(!group.visible)return
  const [w1,w2]=windOf(t,env),w=R.sway(t),wx=Math.cos(R.st.dir)*w,wz=Math.sin(R.st.dir)*w
  for(let i=0;i<N;i++){
   const sg=segs[i],gr=span(g,sg.start,sg.start+sg.dur),h=(i+1)/N
   sg.cur=sg.len*Math.max(1e-4,gr);sg.th=sg.r*(.35+.65*span(g,sg.start,sg.start+.45));sg.gr=gr
   sg.tip.position.y=sg.cur
   sg.pivot.rotation.set(sg.bx*gr+w2*.02*h+wx*.05,0,sg.bz*gr+w1*.03*h+wz*.05)
  }
  // 떡잎 밑 줄기는 갈고리로 굽어 올라오다 펴진다
  segs[0].pivot.rotation.x+=1.5*(1-span(g,.03,.1))
  for(const L of leaves){
   const k=span(g,L.start,L.start+.14)
   L.vis=k>.001&&!(L.drop&&g>L.drop)
   if(!L.vis)continue
   const unf=span(g,L.start+.02,L.start+.17),age=span(g,L.start+.17,L.start+.55),sen=L.sen?span(g,L.sen[0],L.sen[1]):0
   L.s=L.size*(.12+.88*easeOut(k))*(1-.25*sen)
   L.unf=unf;L.age=age;L.senV=sen
   let el=lerp(1.45,L.eY,unf);el=lerp(el,L.eO,age)-.6*sen
   const kick=R.st.amp?R.sway(t,.05+(L.phase%1)*.08,2.4)*.25:0
   const fl=Math.sin(t*2.1+L.phase)*.03*(env?.wind??.4)+w1*.05+kick-.8*Math.hypot(R.st.leanX,R.st.leanZ)
   L.pivot.rotation.set(-el+fl,L.az+Math.sin(t*1.5+L.phase)*.04*(env?.wind??.4),L.roll+Math.sin(t*2.7+L.phase)*.05*(env?.wind??.4))
  }
  R.begin()
  // 줄기: 연두 → 아래쪽은 누렇게 굳는다
  for(let i=0;i<N;i++){const sg=segs[i];stemC.copy(sGreen).lerp(sOld,(1-i/N)*span(g,.5,1)*.7);R.put(stems,sg.pivot,sg.gr>.001?sg.th:0,sg.cur,sg.th,stemC);R.put(knots,sg.tip,sg.gr>.3?sg.th*1.3:0,sg.th*1.6,sg.th*1.3,stemC)}
  for(const L of leaves){
   const b=L.kind==='tri'?lv:L.kind==='first'?first:coty
   if(!L.vis){R.put(b,L.pivot,0);continue}
   const c=L.kind==='coty'?tint.copy(pale).lerp(sere,L.senV):leafTint(L.unf,L.age,L.senV)
   R.put(b,L.pivot,L.kind==='tri'?L.s*(.35+.65*L.unf):L.s,L.s,L.s,c)
  }
  // 꽃: 잎겨드랑이에서 살짝 늘어진 작은 나비 모양, 시들면 꼬투리에 자리를 내준다
  for(const f of flowers){
   const bud=span(g,f.t0,f.t0+.04),open=span(g,f.t0+.04,f.t0+.08),wither=span(g,f.t0+.12,f.t0+.18)
   const sz=.011*bud*(.6+.4*open)*(1-wither)
   if(sz<1e-4){R.putM(fl,ZERO);continue}
   p.setFromMatrixPosition(f.seg.tip.matrixWorld).applyMatrix4(R.inv)
   p.x+=Math.sin(f.az)*.012;p.z+=Math.cos(f.az)*.012
   e.set(lerp(1.3,.2,open)+Math.sin(t*2+f.phase)*.05*(env?.wind??.4)+wx*.3,f.az,0);q.setFromEuler(e)
   R.putM(fl,mm.compose(p,q,s.setScalar(sz)),tint.setRGB(1,1-wither*.2,1-wither*.4))
  }
  // 꼬투리: 무게로 아래로 매달리고 바람에 그네처럼 흔들린다
  for(const P of podList){
   const pg=span(g,P.t0,P.t0+.36)
   if(picked||pg<.01){R.putM(pd,ZERO);continue}
   p.setFromMatrixPosition(P.seg.tip.matrixWorld).applyMatrix4(R.inv)
   p.x+=Math.sin(P.az)*.015;p.z+=Math.cos(P.az)*.015
   const swing=Math.sin(t*1.3+P.phase)*.06*(env?.wind??.4)+R.sway(t,.12,2)*.3+w1*.05
   e.set(P.tilt+swing,P.az,swing*.5);q.setFromEuler(e)
   const L=P.len*(.15+.85*easeOut(pg))
   podC.setRGB(1.25,1.25,1).lerp(old,span(g,P.t0+.15,1))
   R.putM(pd,mm.compose(p,q,s.set(L*(.5+.5*pg),L,L*(.5+.5*pg))),podC)
  }
  R.end(stems,knots,lv,first,coty,fl,pd)
  dustU.value=clamp01(env?.dust??dustU.value)
 }
 update(0,0)
 return {group,update,poke:R.poke,water:t=>R.poke(t,.5),setLight(){}}
}

// ---------------------------------------------------------------- 해바라기

export function createSunflower({seed=1,height=.82}={}){
 const G=geos(),R=rig('Sunflower'),rand=rng(4242+seed*977),{group,root}=R
 const N=11,scaleH=height/.82
 const segs=chain(root,N,i=>({len:(i===0?.07:lerp(.085,.062,i/(N-1)))*scaleH,r:lerp(.0125,.0062,(i/(N-1))**.8),start:i===0?.03:.06+i*.058,dur:.2,
  bx:(rand()-.5)*.06,bz:(rand()-.5)*.06}))
 const leaves=[]
 const node=(seg,az,o)=>{const pivot=new T.Object3D();pivot.rotation.order='YXZ';seg.tip.add(pivot);const L={pivot,az,phase:rand()*6.28,roll:(rand()-.5)*.3,...o};leaves.push(L)}
 for(const s of [0,1])node(segs[0],s*Math.PI+.4,{kind:'coty',size:.026,start:.035,eY:.5,eO:.05,sen:[.35,.55],drop:.58})
 // 아래 두 마디는 마주나기, 그 위는 황금각으로 어긋나기. 아래 잎일수록 크다
 for(const s of [0,1])node(segs[1],s*Math.PI+1.97,{kind:'leaf',size:.19*scaleH,start:.1,eY:1.1,eO:.3,sen:[.75,1.1]})
 for(const s of [0,1])node(segs[2],s*Math.PI+.4,{kind:'leaf',size:.24*scaleH,start:.17,eY:1.15,eO:.4,sen:[.95,1.3]})
 for(let i=3;i<N;i++)node(segs[i],i*2.4+rand()*.3,{kind:'leaf',size:lerp(.26,.13,(i-3)/7)*scaleH,start:segs[i].start+.03,eY:1.3,eO:lerp(.55,1.1,(i-3)/7)})
 const stems=batch(group,G.stem,G.stemMat,N,'sun-stem'),hair=batch(group,G.stem,G.hairMat,N,'sun-hair'),knots=batch(group,G.knot,G.stemMat,N,'sun-knot'),lv=batch(group,G.sunLeaf,G.leafMat,leaves.length-2,'sun-leaf')
 const coty=batch(group,G.sunCoty,G.podMat,2,'sun-coty'),bud=batch(group,G.bud,G.budMat,1,'sun-bud'),ray=batch(group,G.rays,G.rayMat,1,'sun-ray')
 const head=new T.Object3D();head.rotation.order='YXZ';segs[N-1].tip.add(head)
 // 빛 쪽 기울기: 낮에 해를 따라가듯 천천히(초당 약 0.4) 돌아선다
 const light=new T.Vector3(0,5,0),toL=new T.Vector3(),track={x:0,z:0}
 let hasLight=false
 const stemC=new T.Color(),sGreen=col(0x6f7f45),sOld=col(0x7e7a4e)
 function update(growth,time=0,picked=false,viewer=null,env=null){
  const g=clamp01(Number.isFinite(growth)?growth:0),t=Number.isFinite(time)?time:0
  const dt=R.st.lastT===null?0:Math.min(.1,Math.max(0,t-R.st.lastT));R.st.lastT=t
  R.lean(viewer,dt,1.2,.04)
  group.visible=g>.03
  if(!group.visible)return
  // 빛 방향(포기 기준 수평 성분)
  let tx=0,tz=0
  if(hasLight){group.updateWorldMatrix(true,false);toL.copy(light);group.worldToLocal(toL);const d=Math.hypot(toL.x,toL.z),k=Math.min(1,d/Math.max(.2,toL.y));if(d>1e-3){tx=toL.x/d*k;tz=toL.z/d*k}}
  const a=dt?1-Math.exp(-.4*dt):1;track.x+=(tx-track.x)*a;track.z+=(tz-track.z)*a
  const [w1,w2]=windOf(t,env),w=R.sway(t),wx=Math.cos(R.st.dir)*w,wz=Math.sin(R.st.dir)*w
  const heavy=span(g,.6,1) // 봉오리 무게로 끝이 살짝 숙는다
  for(let i=0;i<N;i++){
   const sg=segs[i],gr=span(g,sg.start,sg.start+sg.dur),h=(i+1)/N,top=smooth((i-3)/(N-4))
   sg.cur=sg.len*Math.max(1e-4,gr);sg.th=sg.r*(.3+.7*span(g,sg.start,sg.start+.5));sg.gr=gr
   sg.tip.position.y=sg.cur
   const bend=.16*top*gr // 위쪽 마디가 빛 쪽으로
   sg.pivot.rotation.set(sg.bx*gr+track.z*bend+w2*.012*h+wx*.025*h,0,sg.bz*gr-track.x*bend+w1*.018*h+wz*.025*h)
  }
  segs[0].pivot.rotation.x+=1.4*(1-span(g,.03,.1))
  // 봉오리는 빛을 향해 고개를 든다(성장점이 가장 민감)
  head.rotation.set(track.z*.55+heavy*.12+wx*.1,0,-track.x*.55+wz*.1)
  for(const L of leaves){
   const k=span(g,L.start,L.start+.15)
   L.vis=k>.001&&!(L.drop&&g>L.drop)
   if(!L.vis)continue
   const unf=span(g,L.start+.02,L.start+.18),age=span(g,L.start+.18,L.start+.6),sen=L.sen?span(g,L.sen[0],L.sen[1]):0
   L.s=L.size*(.1+.9*easeOut(k))*(1-.2*sen);L.unf=unf;L.age=age;L.senV=sen
   let el=lerp(1.45,L.eY,unf);el=lerp(el,L.eO,age)-.55*sen
   const kick=R.st.amp?R.sway(t,.06+(L.phase%1)*.1,2.2)*.2:0
   const wa=env?.wind??.4
   L.pivot.rotation.set(-el+Math.sin(t*1.9+L.phase)*.035*wa+w1*.06+kick-.6*Math.hypot(R.st.leanX,R.st.leanZ),L.az+Math.sin(t*1.3+L.phase)*.05*wa,L.roll+Math.sin(t*2.5+L.phase)*.06*wa)
  }
  R.begin()
  for(let i=0;i<N;i++){const sg=segs[i],on=sg.gr>.001;stemC.copy(sGreen).lerp(sOld,(1-i/N)*span(g,.55,1)*.6);R.put(stems,sg.pivot,on?sg.th:0,sg.cur,sg.th,stemC);R.put(hair,sg.pivot,on?sg.th*1.5:0,sg.cur,sg.th*1.5,tint.setRGB(1,1,1));R.put(knots,sg.tip,sg.gr>.3?sg.th*1.25:0,sg.th*1.4,sg.th*1.25,stemC)}
  for(const L of leaves){
   const b=L.kind==='coty'?coty:lv
   if(!L.vis){R.put(b,L.pivot,0);continue}
   const c=L.kind==='coty'?tint.copy(pale).lerp(sere,L.senV):leafTint(L.unf,L.age,L.senV)
   R.put(b,L.pivot,L.s*(.4+.6*L.unf),L.s,L.s,c)
  }
  const bs=.045*span(g,.55,1)**.8
  head.position.y=bs*.35;head.updateMatrixWorld(true)
  R.put(bud,head,bs,bs*(.8+.2*span(g,.7,1)),bs,tint.setRGB(1.2,1.2,1).lerp(old,span(g,.6,.9)))
  // 노란 틈: 2장 끝 무렵에야 총포 사이로 보인다(꽃은 피지 않는다)
  const yr=span(g,.86,1)
  R.put(ray,head,yr>.01?bs*1.1:0,bs*(.55+.75*yr),bs*1.1,tint.setRGB(1,1,1))
  R.end(stems,hair,knots,lv,coty,bud,ray)
 }
 update(0,0)
 return {group,update,poke:R.poke,water:t=>R.poke(t,.5),setLight(v){if(v){light.copy(v);hasLight=true}else hasLight=false}}
}
