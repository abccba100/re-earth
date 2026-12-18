// 1인칭 손 + 도구 행동 연출 (흙 붓기·씨앗 심기·물 받기·물 주기·수확)
// 손과 도구는 카메라에 붙은 별도 장면에 그려 세계 물체를 뚫지 않는다(깊이만 지우고 덧그림).
// 흙줄기·물줄기·튀는 물·흙더미·젖은 자국·씨앗 구멍은 세계 장면에 둔다.
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {textures,makeHand,POSES,mixPose,sleeveGeometry,upperGeometry,makeBag,makeVial,makeCanteen,makeTomato,noise} from './viewmodel-parts.js'

const sat=x=>x<0?0:x>1?1:x,seg=(x,a,b)=>sat((x-a)/(b-a)),sm=t=>t*t*(3-2*t),eo=t=>1-(1-t)**3,lerp=(a,b,t)=>a+(b-a)*t
const G=9.8
// 화분 흙 표면(가운데·왼쪽·오른쪽), 정수 장치 꼭지, 기본 열매 위치
const SPOTS={pot:[0,1.1355,-3.65],left:[-.85,1.1322,-3.65],right:[.85,1.1322,-3.65],tap:[-4.737,1.248,-2],fruit:[.05,1.45,-3.6]}
// 종류별: 몸을 기울여 다가가는 거리(수평), 마무리 동작 길이(초)
// aim: 시선을 대상보다 얼마나 위로 둘지(손과 도구가 화면 가운데~아래에 오게)
const KIND={soil:{keep:.6,ft:1.35,drop:.15,aim:.28},seed:{keep:.44,ft:.8,drop:.16,aim:.1},can:{keep:.78,ft:1,drop:.14,aim:-.1},water:{keep:.68,ft:.8,drop:.1,aim:.2},harvest:{keep:.45,ft:1.05,drop:.05}}

export function createViewmodel(camera,scene,renderer){
 const tx=textures()
 tx.cloth.repeat.set(3,2)
 const M=(o)=>new T.MeshStandardMaterial(o)
 const m={
  glove:M({map:tx.glove,roughness:.95,bumpMap:tx.glove,bumpScale:1.4}),
  // 손끝: 닳아 반들거리는 가죽에 흙이 박힘
  gloveTip:M({map:tx.leather,color:0xa08670,roughness:.8,bumpMap:tx.leather,bumpScale:1.2}),
  gloveIn:M({map:tx.glove,color:0xa89c86,roughness:.95,side:T.DoubleSide}),
  patch:M({map:tx.glove,color:0x857a62,roughness:.9,bumpMap:tx.glove,bumpScale:2}),
  leather:M({map:tx.leather,color:0xe0c8b0,roughness:.72,bumpMap:tx.leather,bumpScale:1}),
  cloth:M({map:tx.sleeve,roughness:.97,side:T.DoubleSide,bumpMap:tx.sleeve,bumpScale:1.5}),
  cover:M({map:tx.cover,roughness:.98,bumpMap:tx.cover,bumpScale:1.6}),
  kraft:M({map:tx.kraft,roughness:.88,bumpMap:tx.kraft,bumpScale:1.5}),
  kraftIn:M({color:0x4a3522,roughness:1,side:T.BackSide}),
  soilIn:M({map:tx.soil,roughness:1,color:0x9a8a80}),
  glass:new T.MeshPhysicalMaterial({color:0xe4f2ea,transparent:true,opacity:.3,roughness:.06,metalness:0,clearcoat:1,side:T.DoubleSide,depthWrite:false,envMapIntensity:2.2}),
  seed:M({color:0xe8d9b4,roughness:.75}),
  label:M({color:0xcfc2a2,roughness:.9}),
  // 무광 알루미늄: 금속성은 남기되 거칠게, 주변 반사는 아주 약하게
  metal:M({map:tx.metal,metalness:.45,roughness:.66,bumpMap:tx.metal,bumpScale:.8,envMapIntensity:.35}),
  metalDark:M({color:0x45443e,metalness:.5,roughness:.6,envMapIntensity:.3}),
  webbing:M({map:tx.cloth,color:0x6e6e58,roughness:.95}),
  capMat:M({color:0x3f4a3c,roughness:.55,metalness:.25}),
  dark:new T.MeshBasicMaterial({color:0x070605}),
  tomato:new T.MeshPhysicalMaterial({color:0xa62a18,roughness:.42,clearcoat:.3,clearcoatRoughness:.4}),
  sepal:M({color:0x3d6a2a,roughness:.8})
 }
 // 손 장면 재질 공통 보정: 카메라에 가까운 팔·화면 아래쪽은 몸 그늘처럼 어둡게, 위쪽 가장자리에만 약한 방 빛 테두리
 const VMU={vmRim:{value:new T.Color(0xffb878).multiplyScalar(.22)}}
 const shadeHook=sh=>{
  sh.uniforms.vmRim=VMU.vmRim
  sh.fragmentShader='uniform vec3 vmRim;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`{
   float dz=vViewPosition.z,ny=-vViewPosition.y/max(dz,.01);
   float shade=mix(.5,1.,smoothstep(.12,.36,dz))*mix(.55,1.,smoothstep(-.62,-.12,ny));
   vec3 vv=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,vv),0.,1.),3.);
   outgoingLight=outgoingLight*shade+vmRim*fr*smoothstep(-.2,.6,normal.y)*diffuseColor.rgb*2.;
  }
  #include <opaque_fragment>`)
 }
 for(const k of ['glove','gloveTip','gloveIn','patch','leather','cloth','cover','kraft','kraftIn','soilIn','seed','label','metal','metalDark','webbing','capMat','tomato','sepal'])m[k].onBeforeCompile=shadeHook
 // ── 손 장면 ──
 const vs=new T.Scene(),vcam=new T.PerspectiveCamera()
 vcam.matrixAutoUpdate=false
 // 방은 따뜻하고 어둑하다: 하늘빛은 약하게, 재배등 쪽 주광 + 좌우 머리 위 등의 약한 채움
 const hemi=new T.HemisphereLight(0xb09a7c,0x17120c,.5),key=new T.DirectionalLight(0xffd6a0,1.8),fillL=new T.DirectionalLight(0x9ec4ff,.22),fillR=new T.DirectionalLight(0xffd29b,.4)
 vs.add(hemi,key,key.target,fillL,fillL.target,fillR,fillR.target)
 const rig=new T.Group(),work=new T.Group();work.matrixAutoUpdate=false
 vs.add(rig);rig.add(work)
 const R=makeHand(m),L=makeHand(m);L.root.scale.x=-1
 const sleeveG=sleeveGeometry(),upG=upperGeometry(),sR=new T.Mesh(sleeveG,m.cloth),sL=new T.Mesh(sleeveG,m.cloth),uR=new T.Mesh(upG,m.cloth),uL=new T.Mesh(upG,m.cloth)
 const elbG=new T.SphereGeometry(.051,12,8),eR=new T.Mesh(elbG,m.cloth),eL=new T.Mesh(elbG,m.cloth)
 rig.add(R.root,L.root,sR,sL,uR,uL,eR,eL)
 // 어깨는 화면 아래 밖(카메라 좌표). 팔은 손목→팔꿈치→어깨 두 토막
 // 팔은 카메라 쪽으로 다가오지 않고 화면 아래로 곧장 빠져야 화면을 덜 덮는다(아래팔 끝만 보이게)
 const shoulder={R:new T.Vector3(.34,-.78,-.3),L:new T.Vector3(-.34,-.78,-.3)}
 const bag=makeBag(m),vial=makeVial(m),can=makeCanteen(m),tomato=makeTomato(m)
 vial.group.scale.setScalar(1.5) // 화면에서 알아보게 실제보다 조금 크게
 bag.group.scale.setScalar(.72) // 봉투를 줄여 붓는 손이 화면 위로 덜 올라가게
 work.add(bag.group,vial.group,can.group,tomato)
 const tools=[bag.group,vial.group,can.group,tomato]
 vs.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
 rig.visible=false

 // ── 세계 장면 쪽 결과물 ──
 const fx=new T.Group();fx.name='viewmodel-fx';scene.add(fx)
 const pots={}
 const NR=16,NS=48
 for(const [k,[x,y,z]] of Object.entries(SPOTS)){
  if(!['pot','left','right'].includes(k))continue
  const n=1+NR*NS,pos=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),nu=new Float32Array(n),idx=[]
  const rr=new Float32Array(n),aa=new Float32Array(n),nl=new Float32Array(n)
  for(let i=0,v=1;i<NR;i++)for(let j=0;j<NS;j++,v++){rr[v]=(i+1)/NR*.2;aa[v]=j/NS*Math.PI*2}
  for(let v=0;v<n;v++){const px=Math.cos(aa[v])*rr[v],pz=Math.sin(aa[v])*rr[v];nu[v]=noise(px*40,pz*40,k.length);nl[v]=noise(px*14,pz*14,k.length+3);uv[v*2]=px*2.5+.5;uv[v*2+1]=pz*2.5+.5}
  for(let j=0;j<NS;j++)idx.push(0,1+(j+1)%NS,1+j)
  for(let i=0;i<NR-1;i++)for(let j=0;j<NS;j++){const a=1+i*NS+j,b=1+i*NS+(j+1)%NS,c=a+NS,d=b+NS;idx.push(a,b,d,a,d,c)}
  const g=new T.BufferGeometry();g.setIndex(idx)
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
  const mat=M({map:tx.soil,vertexColors:true,roughness:.96,bumpMap:tx.soil,bumpScale:2,color:k==='pot'?0x9a8c84:0xd8c0b0})
  const mesh=new T.Mesh(g,mat);mesh.position.set(x,0,z);mesh.receiveShadow=true;mesh.visible=false;fx.add(mesh)
  pots[k]={k,x,y,z,mesh,g,pos,col,rr,aa,nu,nl,base:y,A:0,cx:0,cz:0,D:0,bump:0,wet:0,wr:0,wx:0,wz:0,sig:.08,sink:0,key:''}
 }
 function shapePot(p){
  const sig2=p.sig*p.sig
  for(let v=0;v<p.rr.length;v++){
   const r=p.rr[v],px=Math.cos(p.aa[v])*r,pz=Math.sin(p.aa[v])*r,edge=1-(r/.2)**4
   const d2=(px-p.cx)**2+(pz-p.cz)**2,dh=Math.hypot(px,pz)
   const hp=Math.exp(-d2/sig2)*edge*(1+.22*p.nl[v])
   let y=p.base-p.sink+p.A*hp+.0011*p.nu[v]*edge
   y+=-p.D*Math.exp(-dh*dh/.000121)+p.D*.35*Math.exp(-((dh-.017)**2)/.000036)+p.bump*Math.exp(-dh*dh/.0002)
   p.pos[v*3]=px;p.pos[v*3+1]=y;p.pos[v*3+2]=pz
   const wd=Math.hypot(px-p.wx,pz-p.wz),wf=p.wet*(1-sm(seg(wd,p.wr*.6,p.wr+.012+.01*p.nu[v])))
   const hole=Math.max(0,p.D*Math.exp(-dh*dh/.000121))*28
   // 새로 부은 흙더미는 마르고 푸석해 조금 밝게
   const c=(1-.74*wf)*(1-Math.min(.6,hole))*(.92+.08*p.nu[v])*(1+9*p.A*hp)
   p.col[v*3]=c;p.col[v*3+1]=c*(1-.06*wf);p.col[v*3+2]=c*(1-.02*wf)
  }
  p.g.attributes.position.needsUpdate=p.g.attributes.color.needsUpdate=true
  p.g.computeVertexNormals();p.g.computeBoundingSphere()
 }
 const potY=(p,x,z)=>{const dx=x-p.x,dz=z-p.z;if(dx*dx+dz*dz>.04)return -9;return p.base-p.sink+p.A*Math.exp(-((dx-p.cx)**2+(dz-p.cz)**2)/(p.sig*p.sig))}

 // 입자 묶음: 흙 덩어리(인스턴스), 고운 흙가루(점), 물방울(인스턴스), 먼지 뭉게(스프라이트)
 function pool(n){return {n,p:new Float32Array(n*3),v:new Float32Array(n*3),l:new Float32Array(n),s:new Float32Array(n),i:0}}
 function emit(P,x,y,z,vx,vy,vz,life,s){const i=P.i++%P.n;P.p.set([x,y,z],i*3);P.v.set([vx,vy,vz],i*3);P.l[i]=life;P.s[i]=s}
 const clumpP=pool(360),grainP=pool(600),dropP=pool(90)
 const clumps=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),M({roughness:1}),clumpP.n)
 const cc=new T.Color(),cols=[0x4a3322,0x3a2819,0x5a3f2a,0x302116,0x553a26]
 for(let i=0;i<clumpP.n;i++)clumps.setColorAt(i,cc.setHex(i%17===0?0x9d968a:cols[i%5]))
 const gg=new T.BufferGeometry();gg.setAttribute('position',new T.BufferAttribute(new Float32Array(grainP.n*3).fill(-50),3))
 const grains=new T.Points(gg,new T.PointsMaterial({color:0x5e4430,size:.003,sizeAttenuation:true}))
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({color:0x9fb2b4,roughness:.05,metalness:0,transparent:true,opacity:.42,depthWrite:false}),dropP.n)
 // 시작할 때 모든 조각을 크기 0으로: 그대로 두면 단위 행렬이라 원점에 1 m 흰 덩어리가 보인다
 { const z=new T.Matrix4().makeScale(0,0,0); for(let i=0;i<clumpP.n;i++)clumps.setMatrixAt(i,z); for(let i=0;i<dropP.n;i++)drops.setMatrixAt(i,z) }
 for(const o of [clumps,grains,drops]){o.frustumCulled=false;fx.add(o)}
 const puffs=[...Array(10)].map(()=>{const s=new T.Sprite(new T.SpriteMaterial({map:tx.puff,color:0x6d5a47,transparent:true,opacity:0,depthWrite:false}));s.visible=false;fx.add(s);return {s,t:9,life:1,x:0,y:0,z:0,sz:.1}})
 let puffI=0
 const puff=(x,y,z,sz,life)=>{const o=puffs[puffI++%puffs.length];o.t=0;o.life=life;o.x=x;o.y=y;o.z=z;o.sz=sz}
 // 땅에 떨어진 씨앗
 const seedW=new T.Mesh(new T.SphereGeometry(.006,10,6),m.seed);seedW.scale.set(1,.38,.8);seedW.visible=false;fx.add(seedW)
 const seedS={on:false,x:0,y:0,z:0,vy:0,floor:0,pot:null}
 // 젖은 흙 위 잠깐 고이는 물의 반짝임
 const sheen=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshStandardMaterial({color:0x1a120b,roughness:.06,metalness:.1,transparent:true,opacity:0,alphaMap:tx.puff,depthWrite:false}))
 sheen.rotation.x=-Math.PI/2;sheen.visible=false;fx.add(sheen)

 // ── 물줄기: 시간에 따라 내보낸 물의 궤적(출발점 기록)을 따라 휘는 관 ──
 const RN=30,RS=8,sp=new Float32Array((RN+1)*(RS+1)*3),sn=new Float32Array(sp.length),su=new Float32Array((RN+1)*(RS+1)*2),sf=new Float32Array((RN+1)*(RS+1))
 const sidx=[];for(let i=0;i<RN;i++)for(let j=0;j<RS;j++){const a=i*(RS+1)+j,b=a+1,c=a+RS+1,d=c+1;sidx.push(a,c,b,b,c,d)}
 const sgeo=new T.BufferGeometry();sgeo.setIndex(sidx)
 sgeo.setAttribute('position',new T.BufferAttribute(sp,3));sgeo.setAttribute('normal',new T.BufferAttribute(sn,3));sgeo.setAttribute('uv',new T.BufferAttribute(su,2));sgeo.setAttribute('fade',new T.BufferAttribute(sf,1))
 const smat=new T.ShaderMaterial({
  uniforms:{map:{value:tx.streak},time:{value:0},tint:{value:new T.Color(0x8fa7ad)},hi:{value:new T.Color(0xfff1dc)}},
  vertexShader:`attribute float fade;varying float vF;varying vec3 vN;varying vec3 vV;varying vec2 vUv;
  void main(){vUv=uv;vF=fade;vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;uniform float time;uniform vec3 tint;uniform vec3 hi;varying float vF;varying vec3 vN;varying vec3 vV;varying vec2 vUv;
  void main(){vec3 n=normalize(vN),v=normalize(vV);float fr=pow(1.-abs(dot(n,v)),2.2);
  float s=texture2D(map,vec2(vUv.x,vUv.y*.9-time*2.6)).r,s2=texture2D(map,vec2(vUv.x*2.+.37,vUv.y*.5-time*1.7)).r;
  float core=pow(max(0.,dot(n,v)),6.);
  vec3 c=tint*(.35+.45*fr)+hi*(pow(s*s2,1.2)*1.6+fr*.55+core*.25*s);
  float a=clamp(.16+fr*.7+s*.22,0.,.9)*vF;gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,
  transparent:true,depthWrite:false
 })
 const stream=new T.Mesh(sgeo,smat);stream.frustumCulled=false;stream.visible=false;fx.add(stream)
 const hist=[],hitV=new T.Vector3();let histT=0
 const S={on:false,head:0,tail:0,r0:.006,floor:null,hit:null,time:0,mode:''}
 const g3=new T.Vector3(0,-G,0)
 function histAt(age,out,vel){
  // age초 전 출발점과 속도 (기록 사이 보간)
  const tt=histT-age
  let i=hist.length-1
  while(i>0&&hist[i-1].t>tt)i--
  const a=hist[Math.max(0,i-1)],b=hist[i]
  const k=b===a?0:sat((tt-a.t)/(b.t-a.t))
  out.lerpVectors(a.p,b.p,k);vel.lerpVectors(a.v,b.v,k)
 }
 const _p=new T.Vector3(),_v=new T.Vector3(),_q=new T.Vector3(),_t=new T.Vector3(),_n=new T.Vector3(),_b=new T.Vector3(),_up=new T.Vector3()
 const pts=[...Array(RN+1)].map(()=>new T.Vector3())
 function updateStream(dt,time){
  smat.uniforms.time.value=time
  if(S.on||S.head>0){S.head+=dt;if(!S.on)S.tail+=dt}
  const T0=S.tail,T1=Math.min(S.head,.7)
  stream.visible=hist.length>1&&T1>T0+.005
  if(!stream.visible){if(!S.on&&S.tail>.8){S.head=S.tail=0}return}
  // 바닥에 닿는 시점 찾기
  let tHit=T1,hit=false
  for(let k=0;k<=40;k++){const a=T0+(T1-T0)*k/40;histAt(a,_p,_v);_q.copy(_p).addScaledVector(_v,a).addScaledVector(g3,.5*a*a);if(_q.y<S.floor(_q.x,_q.z)){tHit=a;hit=true;break}}
  S.hit=hit?hitV.copy(_q):null
  for(let i=0;i<=RN;i++){const a=T0+(tHit-T0)*i/RN;histAt(a,_p,_v);pts[i].copy(_p).addScaledVector(_v,a).addScaledVector(g3,.5*a*a)}
  for(let i=0;i<=RN;i++){
   const a=T0+(tHit-T0)*i/RN
   _t.subVectors(pts[Math.min(RN,i+1)],pts[Math.max(0,i-1)]).normalize()
   _up.set(1,0,0);if(Math.abs(_t.x)>.9)_up.set(0,0,1)
   _n.crossVectors(_t,_up).normalize();_b.crossVectors(_t,_n)
   histAt(a,_p,_v);const v0=Math.max(.15,_v.length()),vv=Math.hypot(_v.x,_v.y-G*a,_v.z)
   const wob=1+.16*Math.sin(a*70-time*34)+.1*Math.sin(a*130+time*21)
   let r=S.r0*Math.sqrt(v0/vv)*wob
   if(S.on&&S.head<.1)r*=sat(S.head/.1)*.6+.4
   const fa=sat(i/3)*(i===RN?.85:1)*(S.on?1:sat(1-S.tail*2))
   for(let j=0;j<=RS;j++){
    const ang=j/RS*Math.PI*2,c=Math.cos(ang),s=Math.sin(ang),o=(i*(RS+1)+j)
    const nx=_n.x*c+_b.x*s,ny=_n.y*c+_b.y*s,nz=_n.z*c+_b.z*s
    sp[o*3]=pts[i].x+nx*r;sp[o*3+1]=pts[i].y+ny*r;sp[o*3+2]=pts[i].z+nz*r
    sn[o*3]=nx;sn[o*3+1]=ny;sn[o*3+2]=nz
    su[o*2]=j/RS;su[o*2+1]=a*6;sf[o]=fa
   }
  }
  for(const k of ['position','normal','uv','fade'])sgeo.attributes[k].needsUpdate=true
 }

 // ── 흙 줄기: 봉투 입구에서 화분까지 포물선을 따라 카메라를 향한 띠. 가는 줄과 알갱이 무늬가 흘러내린다 ──
 const SN=26,dp=new Float32Array((SN+1)*2*3),du=new Float32Array((SN+1)*2*2),df=new Float32Array((SN+1)*2),didx=[]
 for(let i=0;i<SN;i++){const a=i*2;didx.push(a,a+1,a+2,a+1,a+3,a+2)}
 const dgeo=new T.BufferGeometry();dgeo.setIndex(didx)
 dgeo.setAttribute('position',new T.BufferAttribute(dp,3));dgeo.setAttribute('uv',new T.BufferAttribute(du,2));dgeo.setAttribute('fade',new T.BufferAttribute(df,1))
 const dmat=new T.ShaderMaterial({
  uniforms:{map:{value:tx.streak},time:{value:0},col:{value:new T.Color(0xb48c62)},op:{value:0}},
  vertexShader:`attribute float fade;varying float vF;varying vec2 vUv;void main(){vUv=uv;vF=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D map;uniform float time,op;uniform vec3 col;varying float vF;varying vec2 vUv;
  void main(){float x=vUv.x,e=smoothstep(0.,.42,x)*smoothstep(1.,.58,x);
  float s1=texture2D(map,vec2(x*.7,vUv.y*.7-time*2.2)).r,s2=texture2D(map,vec2(x*1.6+.31,vUv.y*1.9-time*3.4)).r,s3=texture2D(map,vec2(x*3.1+.7,vUv.y*3.3-time*4.6)).r;
  float core=smoothstep(.3,.5,x)*smoothstep(.7,.5,x);
  float a=clamp(e*(s1*1.1+.35)+core*.35+s2*smoothstep(0.,.3,x)*smoothstep(1.,.7,x)*.6+step(.8,s3)*.6*smoothstep(0.,.15,x)*smoothstep(1.,.85,x),0.,1.)*vF*op;
  vec3 c=col*(.45+.4*s2+.55*step(.88,s3)-.15*core);gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 })
 const dirt=new T.Mesh(dgeo,dmat);dirt.frustumCulled=false;dirt.visible=false;fx.add(dirt)
 const _dv=new T.Vector3(),_dq=new T.Vector3()
 function updateDirt(time){
  dmat.uniforms.time.value=time
  dirt.visible=kind==='soil'&&flow>.03
  if(!dirt.visible)return
  dmat.uniforms.op.value=sat(flow*1.3)
  // 입구에서의 평균 출발 속도(알갱이와 같게)
  _dv.copy(lipD).multiplyScalar(.255);_dv.y-=.08
  const fl=(x,z)=>{const y=pot?potY(pot,x,z):-9;return y>-1?y:.85}
  let tEnd=.6
  for(let k=1;k<=60;k++){const t=k*.01;_dq.copy(lipW).addScaledVector(_dv,t);_dq.y-=.5*G*t*t;if(_dq.y<fl(_dq.x,_dq.z)){tEnd=t;break}}
  for(let i=0;i<=SN;i++){
   const u=i/SN,t=tEnd*u
   _p.copy(lipW).addScaledVector(_dv,t);_p.y-=.5*G*t*t
   _t.copy(_dv);_t.y-=G*t;_t.normalize()
   _n.subVectors(eye.position,_p);_b.crossVectors(_t,_n).normalize()
   const w=(.009+.014*u)*(.6+.4*flow)*(1+.15*Math.sin(u*23-time*17))
   for(let j=0;j<2;j++){const o=i*2+j,sg=j?1:-1;dp[o*3]=_p.x+_b.x*w*sg;dp[o*3+1]=_p.y+_b.y*w*sg;dp[o*3+2]=_p.z+_b.z*w*sg;du[o*2]=j;du[o*2+1]=t*6;df[o]=sat(u*12)*sat((1-u)*14+.25)}
  }
  for(const k of ['position','uv','fade'])dgeo.attributes[k].needsUpdate=true
 }

 // ── 상태 ──
 let kind=null,phase='idle',f=0,ft=0,lastF=0,show=0,engage=0,doneAt=0,stuck=0,pot=null,target=new T.Vector3(),seedDropped=false,flow=0,fill=0,poured=0
 const eye=new T.Object3D(),eyeF=new T.Object3D(),eyeM=new T.Matrix4(),eyeInv=new T.Matrix4(),wM=new T.Matrix4()
 const save={p:new T.Vector3(),q:new T.Quaternion()}
 const prevQ=new T.Quaternion(),lag=new T.Vector3(),lagV=new T.Vector3()
 let env=null,first=true

 // 눈 위치: 대상 쪽으로 몸을 기울이고 살짝 숙인다 + 시선 보정 (e=0 현재 카메라, 1 완전히 다가감)
 const look=new T.Quaternion()
 function lean(o,e){
  o.position.copy(camera.position);o.quaternion.copy(camera.quaternion)
  if(e<.001||!kind)return
  const dx=target.x-camera.position.x,dz=target.z-camera.position.z,d=Math.hypot(dx,dz)||1
  const K=KIND[kind],go=Math.min(1.9,Math.max(0,d-K.keep))*e
  o.position.x+=dx/d*go;o.position.z+=dz/d*go;o.position.y-=K.drop*e
  _m.lookAt(o.position,_q.copy(target).add(_p.set(0,K.aim??.075,0)),_up.set(0,1,0))
  look.setFromRotationMatrix(_m);o.quaternion.slerp(look,.6*e)
 }
 // props.js의 가운데 화분 흙 원판(반지름 .201, 두께 .009)은 이 흙 메시 아래로 내린다(구멍 바닥에 비치지 않게)
 let sunk=false
 function sinkPropSoil(){
  sunk=true
  scene.traverse(o=>{const q=o.geometry?.parameters;if(o.isMesh&&q&&q.radiusTop===.201&&q.height===.009&&Math.abs(o.position.y-1.129)<.002)o.position.y-=.015})
 }
 function play(k,where){
  if(!KIND[k])return
  if(!sunk)sinkPropSoil()
  const key=typeof where==='string'?where:k==='can'?'tap':k==='harvest'?'fruit':'pot'
  const at=Array.isArray(where)?where:SPOTS[key]||SPOTS.pot
  // 화분은 흙 표면 높이로 맞춘다
  pot=pots[key]||(k!=='can'&&k!=='harvest'?Object.values(pots).reduce((a,b)=>Math.hypot(at[0]-a.x,at[2]-a.z)<Math.hypot(at[0]-b.x,at[2]-b.z)?a:b):null)
  target.set(at[0],pot?pot.y:at[1],at[2])
  kind=k;phase='hold';f=lastF=0;ft=0;seedDropped=false;flow=0;stuck=0;poured=0
  if(kind==='soil'&&pot){fill=0;pot.A=0;pot.sink=0}
  if(kind==='seed')vial.seeds.forEach(s=>s.visible=true)
  if(kind==='water'&&pot){pot.wx=0;pot.wz=0}
  tools.forEach(o=>o.visible=false)
  ;({soil:bag.group,seed:vial.group,can:can.group,water:can.group,harvest:tomato})[kind].visible=true
  tomato.visible=false
  rig.visible=true
 }
 function progress(x){
  if(!kind||phase!=='hold')return
  if(x===0&&lastF>0){cancel();return}
  f=Math.max(f,x);lastF=x
 }
 function complete(){if(kind&&phase==='hold'){phase='follow';f=1;ft=0}}
 function cancel(){if(kind&&phase!=='idle'&&phase!=='follow')phase='cancel'}

 // 도구 지역 좌표의 손 잡는 자리 → 손 배치
 const _w=new T.Vector3(),_F=new T.Vector3(),_U=new T.Vector3(),_x=new T.Vector3(),_y=new T.Vector3(),_z=new T.Vector3(),_m=new T.Matrix4()
 const pose={R:{curl:[0,0,0,0],spread:0,thumb:{a:0,c:0}},L:{curl:[0,0,0,0],spread:0,thumb:{a:0,c:0}}}
 // arm: 어깨→손목 방향으로 손끝을 얼마나 끌어당길지(손목 꺾임 완화)
 function place(H,obj,wrist,F,U,arm=0){
  obj.updateWorldMatrix(true,false)
  _w.copy(wrist).applyMatrix4(obj.matrixWorld).sub(rig.position)
  _F.copy(F).transformDirection(obj.matrixWorld);_U.copy(U).transformDirection(obj.matrixWorld)
  if(arm)_F.lerp(_p.subVectors(_w,H===R?shoulder.R:shoulder.L).normalize(),arm).normalize()
  H.root.position.copy(_w);orient(H.root,_F,_U)
 }
 function orient(o,F,U){_z.copy(F).negate().normalize();_x.crossVectors(U,_z).normalize();_y.crossVectors(_z,_x);_m.makeBasis(_x,_y,_z);o.quaternion.setFromRotationMatrix(_m)}
 // 손가락 끝을 목표점(작업 좌표)에 맞춘다
 function reach(H,tip,pt){
  H.root.updateWorldMatrix(true,true);tip.getWorldPosition(_p)
  _q.copy(pt).applyMatrix4(work.matrixWorld)
  H.root.position.add(_q.sub(_p))
 }
 const _e=new T.Vector3(),_h=new T.Vector3()
 function sleeve(H,s,u,e,sh){
  H.root.updateWorldMatrix(true,false)
  s.position.set(0,0,.03).applyMatrix4(H.root.matrix)
  // 팔꿈치: 손등 뒤쪽 방향과 어깨 방향 사이, 조금 아래·바깥으로
  _h.set(0,0,1).transformDirection(H.root.matrix)
  _e.subVectors(sh,s.position).normalize().lerp(_h,.15).normalize()
  _e.multiplyScalar(.25).add(s.position);_e.y-=.04;_e.x+=sh.x>0?.03:-.03
  s.lookAt(_p.copy(_e).add(rig.position));s.scale.set(1,1,s.position.distanceTo(_e))
  e.position.copy(_e)
  u.position.copy(_e);u.lookAt(_p.copy(sh).add(rig.position));u.scale.set(1,1,_e.distanceTo(sh))
 }

 // ── 종류별 동작 (작업 좌표: 원점=대상, x 오른쪽, y 위, z 플레이어 쪽) ──
 const V=(x,y,z)=>new T.Vector3(x,y,z)
 const tmp={a:V(0,0,0),b:V(0,0,0),c:V(0,0,0)}
 function animate(dt,time){
  const holdT=phase==='follow'?1+ft:f // 진행 축: 누르는 동안 0..1, 완료 뒤 1+초
  const wob=Math.sin(time*7.3)*.5+Math.sin(time*11.1)*.5
  R.root.visible=L.root.visible=sR.visible=sL.visible=uR.visible=uL.visible=eR.visible=eL.visible=true
  if(kind==='soil'){
   // 봉투를 옆으로 기울여(오른쪽 몸통, 왼쪽 입구) 화분에 붓는다. 라벨은 눈 쪽
   const a=eo(seg(f,0,.42)),back=sm(seg(ft,.72,1.05))
   let tip=lerp(.12,1.5,sm(seg(f,.05,.6)))+.12*sm(seg(ft,0,.35))-1.6*back
   tip+=Math.sin(time*31)*.04*flow // 털어내는 흔들림
   const g=bag.group
   // 붓는 동안 봉투를 제 길이축으로 굴려 폭이 시선 쪽으로 눕게 → 화면에서 위로 솟지 않는다
   g.rotation.set(lerp(-.4,.35,a)*(1-back),.05,tip)
   g.position.set(0,0,0);g.updateMatrix();tmp.a.copy(bag.lip).applyMatrix4(g.matrix)
   const lx=lerp(.1,-.015,a)+.02*back,ly=lerp(.0,.1,a)+.008*Math.sin(time*26)*flow,lz=lerp(.24,.05,a)+.05*back
   g.position.set(lx-tmp.a.x,ly-tmp.a.y,lz-tmp.a.z)
   const want=phase==='cancel'?0:sm(seg(tip,1.05,1.42))
   flow=lerp(flow,want,1-Math.exp(-dt*18))
   poured=Math.min(1,poured+flow*dt*.95)
   bag.fill(1-poured*.85)
   bag.heap.visible=tip>1.1
   R.pose(mixPose(POSES.relax,POSES.grip,a,pose.R))
   place(R,g,V(.025,-bag.H-.04,.035),V(-.15,.1,-1),V(0,-1,.1),.3)
   L.pose(mixPose(POSES.relax,POSES.cup,a,pose.L))
   place(L,g,V(-bag.W/2-.03,-.135,.04),V(.05,0,-1),V(-1,.1,0),.3)
  }else if(kind==='seed'){
   // 오른손 검지: 구멍 찌르기 → 비켜서기 → 덮고 두드리기
   const ap=eo(seg(f,0,.3)),push=sm(seg(f,.26,.44))-sm(seg(f,.46,.6)),aside=sm(seg(f,.46,.62))
   const cover=sm(seg(holdT,1.0,1.14)),pat=Math.max(0,Math.sin(seg(holdT,1.14,1.5)*Math.PI*2)),lift=sm(seg(holdT,1.55,1.75))
   const sweep=.014*Math.sin(seg(holdT,1.0,1.16)*Math.PI*3)
   const tipPt=V(lerp(.1,.003,ap)+.07*aside-.07*cover+sweep,lerp(.12,.025,ap)-.04*push+.05*aside-.05*cover,lerp(.2,.012,ap)+.02*aside-.02*cover)
   if(holdT>1.14)tipPt.y=.01-.013*pat+.05*lift
   const press=holdT>1.0
   R.pose(mixPose(POSES.relax,press?POSES.press:POSES.point,eo(seg(f,0,.2)),pose.R))
   tmp.c.copy(tipPt).applyMatrix4(work.matrixWorld).sub(rig.position)
   _F.subVectors(tmp.c,shoulder.R).normalize().lerp(_U.set(0,-1,0).transformDirection(work.matrixWorld),.45).normalize()
   _U.set(0,1,0).transformDirection(work.matrixWorld).addScaledVector(_F,-.3)
   R.root.position.copy(tmp.c);orient(R.root,_F,_U)
   reach(R,R.fingers[press?1:0].tip,tipPt)
   // 왼손 씨앗 병: 왼쪽에서 들고 와 구멍 위로 기울여 한 알 떨어뜨림
   const over=sm(seg(f,.4,.66))-sm(seg(holdT,.98,1.2)),tap=Math.sin(time*42)*.06*seg(f,.64,.72)*(1-seg(f,.8,.86))
   const tilt=over*1.95+tap
   const vg=vial.group
   vg.rotation.set(-.35,0,-tilt)
   const mx=lerp(-.14,-.006,over),my=lerp(.07,.055,over)+.02*Math.sin(over*Math.PI),mz=lerp(.2,.02,over)
   vg.position.set(0,0,0);vg.updateMatrix();tmp.a.copy(vial.mouth).applyMatrix4(vg.matrix)
   vg.position.set(mx-tmp.a.x,my-tmp.a.y,mz-tmp.a.z)
   L.pose(mixPose(POSES.relax,POSES.pinch,eo(seg(f,0,.25)),pose.L))
   place(L,vg,V(-.022,-.012,.03),V(.25,.45,-1),V(-1,.2,0),.25)
   if(!seedDropped&&f>.72&&phase==='hold'){
    seedDropped=true;vial.seeds[2].visible=false
    vg.updateWorldMatrix(true,false);tmp.b.copy(vial.mouth).applyMatrix4(vg.matrixWorld).applyMatrix4(eyeM)
    Object.assign(seedS,{on:true,x:tmp.b.x,y:tmp.b.y,z:tmp.b.z,vy:0,pot})
   }
   if(pot&&phase!=='cancel'){
    pot.D=Math.max(pot.D,.012*sm(seg(f,.28,.44)));if(holdT>1.04)pot.D=.012*(1-sm(seg(holdT,1.04,1.3)))
    pot.bump=.0028*sm(seg(holdT,1.2,1.5))
   }
  }else if(kind==='can'||kind==='water'){
   const g=can.group
   let tilt,mx,my,mz,pitch
   if(kind==='can'){
    const a=eo(seg(f,0,.38)),away=sm(seg(ft,.4,.85))
    tilt=lerp(-.3,.04,a)-.35*away;pitch=lerp(.35,.12,a)+.3*away
    mx=lerp(.08,0,a)+.03*away;my=lerp(-.3,-.085,a)-.008*seg(f,.4,1)*(1-away)-.12*away+.002*wob;mz=lerp(.22,.005,a)+.18*away
    const want=phase==='cancel'?0:seg(f,.32,.38)*(1-seg(ft,.32,.36))
    if(want>.5&&!S.on)startStream('tap');if(want<.5&&S.on)S.on=false
   }else{
    const a=eo(seg(f,0,.3)),back=sm(seg(ft,.28,.6))
    tilt=lerp(.2,1.5,sm(seg(f,.04,.32)))+.18*sm(seg(f,.3,1))+.06*sm(seg(ft,0,.25))-1.7*back
    pitch=-.25
    const circ=seg(f,.3,1)*(1-back),w=time*5.5
    mx=lerp(.1,-.005,a)+.025*Math.cos(w)*circ+.04*back;my=lerp(.04,.1,a)+.03*back;mz=lerp(.22,.06,a)+.02*Math.sin(w)*circ+.05*back
    if(phase==='cancel')tilt=Math.min(tilt,.4)
    const on=tilt>1.4&&phase!=='cancel'
    if(on&&!S.on)startStream('pour');if(!on&&S.on)S.on=false
   }
   g.rotation.set(pitch,-.5,tilt)
   g.position.set(0,0,0);g.updateMatrix();tmp.a.copy(can.mouth).applyMatrix4(g.matrix)
   g.position.set(mx-tmp.a.x,my-tmp.a.y,mz-tmp.a.z)
   R.pose(mixPose(POSES.relax,POSES.grip,eo(seg(f,0,.25)),pose.R))
   if(kind==='can')place(R,g,V(.07,.09,.05),V(0,.05,-1),V(1,0,.15),.25)
   else place(R,g,V(-.066,.05,.035),V(.1,.2,-1),V(-1,0,.1),.3)
   L.pose(mixPose(POSES.relax,POSES.cup,eo(seg(f,0,.25)),pose.L))
   if(kind==='can')place(L,g,V(-.005,-.032,.05),V(.15,0,-1),V(0,-1,0),.25)
   else place(L,g,V(-.075,.13,.04),V(.1,0,-1),V(-1,0,0),.25)
  }else if(kind==='harvest'){
   const a=eo(seg(f,0,.55)),close=sm(seg(f,.5,.75)),tw=sm(seg(f,.75,1)),pull=eo(seg(ft,0,.45)),drop=sm(seg(ft,.6,1))
   L.root.visible=sL.visible=uL.visible=eL.visible=false
   const pt=V(lerp(.12,.0,a)+.04*pull,lerp(-.2,-.035,a)+.06*pull-.1*drop,lerp(.25,.03,a)+.2*pull)
   R.pose(mixPose(mixPose(POSES.open,POSES.grip,close,pose.L),POSES.wide,.25,pose.R))
   const roll=-1.0*tw+.25*pull
   tmp.c.copy(pt).applyMatrix4(work.matrixWorld).sub(rig.position)
   _F.subVectors(tmp.c,shoulder.R).normalize().add(_U.set(-.2,.5,-.3).transformDirection(work.matrixWorld)).normalize()
   _U.set(Math.cos(roll)*.9,-.3,Math.sin(roll)*.5).transformDirection(work.matrixWorld)
   orient(R.root,_F,_U);R.root.position.copy(tmp.c)
   // 일찍 떼면(취소) 딴 열매는 줄기로 돌려놓는다: 손에서 감춤
   tomato.visible=f>.6&&phase!=='cancel'||phase==='follow'||phase==='out'
   R.root.updateWorldMatrix(true,true)
   tomato.position.set(-.01,-.035,-.07).applyMatrix4(R.root.matrixWorld).applyMatrix4(_m.copy(work.matrixWorld).invert())
   tomato.rotation.set(0,roll,0)
  }
  sleeve(R,sR,uR,eR,shoulder.R);if(L.root.visible)sleeve(L,sL,uL,eL,shoulder.L)
 }
 function startStream(mode){
  S.on=true;S.head=0;S.tail=0;S.mode=mode;hist.length=0
  S.r0=mode==='tap'?.0048:.0062
  S.floor=mode==='tap'?(()=>{const y=mouthW.y;return()=>y})():(x,z)=>{const p=pot?potY(pot,x,z):-9;return p>-1?p:.9}
 }
 const mouthW=new T.Vector3(),mouthV=new T.Vector3()

 // 세계 쪽: 흙 입자·물 궤적 출발점 갱신
 const lipW=new T.Vector3(),lipD=new T.Vector3();let cAcc=0,gAcc=0
 function emitters(dt,time){
  if(!kind)return
  if(kind==='soil'&&flow>.02){
   bag.group.updateWorldMatrix(true,false)
   lipW.copy(bag.lip).applyMatrix4(bag.group.matrixWorld).applyMatrix4(eyeM)
   lipD.copy(bag.pour).transformDirection(bag.group.matrixWorld).transformDirection(eyeM)
   cAcc+=flow*dt*220;gAcc+=flow*dt*1100;const nC=Math.floor(cAcc),nG=Math.floor(gAcc);cAcc-=nC;gAcc-=nG
   for(let i=0;i<nC+nG;i++){
    const sx=(Math.random()-.5)*.014,sz=(Math.random()-.5)*.03,sp=.19+Math.random()*.14
    const px=lipW.x+sx,py=lipW.y+(Math.random()-.5)*.01,pz=lipW.z+sz
    if(i<nC)emit(clumpP,px,py,pz,lipD.x*sp+(Math.random()-.5)*.1,lipD.y*sp-.1,lipD.z*sp+(Math.random()-.5)*.1,2,.0016+Math.random()**3*.0055)
    else emit(grainP,px,py,pz,lipD.x*sp+(Math.random()-.5)*.07,lipD.y*sp-.08,lipD.z*sp+(Math.random()-.5)*.07,2,0)
   }
   // 흙더미는 떨어지는 곳을 중심으로
   if(pot){
    const tl=Math.sqrt(Math.max(0,2*(lipW.y-pot.y)/G))
    const ix=lipW.x+lipD.x*.25*tl-pot.x,iz=lipW.z+lipD.z*.25*tl-pot.z
    pot.cx=lerp(pot.cx,T.MathUtils.clamp(ix,-.06,.06),.2);pot.cz=lerp(pot.cz,T.MathUtils.clamp(iz,-.06,.06),.2)
   }
  }
  if(S.on&&(kind==='can'||kind==='water')){
   can.group.updateWorldMatrix(true,false)
   mouthW.copy(can.mouth).applyMatrix4(can.group.matrixWorld).applyMatrix4(eyeM)
   if(S.mode==='tap'){
    // 꼭지 → 수통 입구
    hist.push({t:histT,p:V(SPOTS.tap[0]+.002*Math.sin(time*9),SPOTS.tap[1],SPOTS.tap[2]),v:V(0,-.35,0)})
    S.floor=()=>mouthW.y
   }else{
    mouthV.set(0,1,0).transformDirection(can.group.matrixWorld).transformDirection(eyeM)
    _t.set(0,1,0).transformDirection(can.group.matrixWorld).transformDirection(eyeM)
    // 입구 아래쪽 가장자리에서 흘러나온다
    _p.copy(mouthW).addScaledVector(V(0,-1,0).projectOnPlane(_t).normalize(),.012)
    const spd=.42+.1*Math.sin(time*6)
    hist.push({t:histT,p:_p.clone(),v:mouthV.clone().multiplyScalar(spd)})
   }
   while(hist.length>90)hist.shift()
  }else if(S.on===false&&hist.length&&S.head>0){
   // 끊긴 뒤에도 마지막 기록을 이어 꼬리가 떨어지게
  }
 }
 let pdirty=false,dropAcc=0
 function stepParticles(dt,time){
  const live=[clumpP,grainP,dropP].some(P=>P.l.some(l=>l>0))
  if(!live&&!pdirty)return
  pdirty=live
  const o=new T.Object3D(),gp=grains.geometry.attributes.position
  for(const P of [clumpP,grainP,dropP]){
   for(let i=0;i<P.n;i++){
    if(P.l[i]<=0){if(P===grainP)gp.setXYZ(i,0,-50,0);else if(P.s[i]>0){P.s[i]=0;o.scale.setScalar(0);o.updateMatrix();(P===clumpP?clumps:drops).setMatrixAt(i,o.matrix)}continue}
    const k=i*3;P.l[i]-=dt;P.v[k+1]-=G*dt;P.p[k]+=P.v[k]*dt;P.p[k+1]+=P.v[k+1]*dt;P.p[k+2]+=P.v[k+2]*dt
    const x=P.p[k],y=P.p[k+1],z=P.p[k+2]
    const fl=pot?potY(pot,x,z):-9
    if(y<(fl>-1?fl:.85)){
     if(P===dropP&&P.v[k+1]<-.6&&Math.random()<.15){P.v[k+1]*=-.2;P.v[k]*=.5;P.v[k+2]*=.5;P.p[k+1]=fl+.001}
     else{P.l[i]=0;if(P===clumpP&&fl>-1&&Math.random()<.04)puff(x,fl+.01,z,.05+Math.random()*.05,.9)}
    }
    if(P===grainP)gp.setXYZ(i,P.l[i]>0?x:0,P.l[i]>0?y:-50,P.l[i]>0?z:0)
    else{
     o.position.set(x,y,z)
     if(P===clumpP){o.rotation.set(i+time*3,i*2.1,time*2);o.scale.setScalar(P.s[i])}
     else{const v=Math.hypot(P.v[k],P.v[k+1],P.v[k+2]);o.quaternion.setFromUnitVectors(_up.set(0,1,0),_n.set(P.v[k],P.v[k+1],P.v[k+2]).normalize());o.scale.set(P.s[i],P.s[i]*(1+v*1.2),P.s[i])}
     o.updateMatrix();(P===clumpP?clumps:drops).setMatrixAt(i,o.matrix)
    }
   }
  }
  gp.needsUpdate=true;clumps.instanceMatrix.needsUpdate=true;drops.instanceMatrix.needsUpdate=true
 }

 // 매 프레임: 상태·카메라에 맞춰 갱신 (world.draw 안에서 그리기 전에)
 function update(dt,time,state={}){
  dt=Math.min(dt,.05)
  histT+=dt
  // 진행 단계
  if(kind){
   if(phase==='follow'){ft+=dt;if(ft>KIND[kind].ft)phase='out'}
   if(phase==='hold'&&f>=1){stuck+=dt;if(stuck>.5)phase='cancel'}
  }
  const want=kind&&(phase==='hold'||phase==='follow')?1:0
  show=T.MathUtils.damp(show,want,want?13:7,dt)
  engage=T.MathUtils.damp(engage,want,want?9:4,dt)
  if(kind&&!want&&show<.01){kind=null;phase='idle';rig.visible=false;S.on=false}
  // 눈 위치: 대상 쪽으로 몸을 기울이고 살짝 숙인다 + 대상 쪽으로 시선 보정
  lean(eye,sm(engage));lean(eyeF,1)
  eye.updateMatrix();eyeM.copy(eye.matrix);eyeInv.copy(eyeM).invert()
  // 작업 좌표
  if(kind){
   const dx=target.x-eyeF.position.x,dz=target.z-eyeF.position.z,d=Math.hypot(dx,dz)||1
   _z.set(-dx/d,0,-dz/d);_y.set(0,1,0);_x.crossVectors(_y,_z)
   wM.makeBasis(_x,_y,_z).setPosition(target)
   eyeF.updateMatrix();work.matrix.copy(eyeF.matrix).invert().multiply(wM);work.matrixWorldNeedsUpdate=true
  }
  // 시선 회전에 손이 살짝 늦게 따라오는 흔들림
  _q.set(0,0,0)
  if(!first){const dq=prevQ.clone().invert().multiply(eye.quaternion);const s=dq.w<0?-1:1;_q.set(dq.x*s,dq.y*s,0).multiplyScalar(2/Math.max(dt,1e-3))}
  first=false;prevQ.copy(eye.quaternion)
  _p.set(-_q.y*.012,_q.x*.012,0).clampLength(0,.05)
  lagV.addScaledVector(_p.sub(lag),dt*160).multiplyScalar(Math.exp(-dt*14));lag.addScaledVector(lagV,dt)
  const lo=1-eo(show)
  rig.position.set(lag.x+.002*Math.sin(time*1.3),lag.y-.34*lo+.002*Math.sin(time*1.9),lag.z+.12*lo)
  rig.updateMatrixWorld(true)
  if(kind){animate(dt,time);emitters(dt,time)}
  // 결과물 (화분)
  for(const p of Object.values(pots)){
   const mine=kind&&pot===p
   const persist=p.k==='pot'?!!state.soil:!!state[p.k]
   const kfill=p.k==='pot'?(mine&&kind==='soil'?1:persist?1:0):1
   if(mine&&kind==='soil'){
    if(phase==='cancel'||phase==='out'&&!persist)fill=Math.max(0,fill-dt*2);else fill=Math.max(fill,Math.min(1,poured*1.15),phase==='follow'?sm(seg(ft,.2,1)):0)
    const lev=phase==='follow'||phase==='out'?sm(seg(ft,.75,1.3)):0
    p.base=lerp(p.y-.006,p.y,sm(fill));p.A=.052*sm(Math.min(1,fill*1.4))*(1-lev)*(phase==='cancel'?sat(fill):1);p.sig=.06+.05*fill
    if(phase==='follow'&&ft>.75&&ft<.8)puff(p.x,p.y+.01,p.z,.16,1.1)
   }else{p.base=p.y;p.A=T.MathUtils.damp(p.A,0,6,dt)}
   if(!(mine&&kind==='seed')){
    const planted=p.k==='pot'?!!state.seed:!!state[p.k]
    p.D=T.MathUtils.damp(p.D,0,6,dt);p.bump=T.MathUtils.damp(p.bump,planted?.0028:0,6,dt)
   }else if(phase==='cancel'){p.D=T.MathUtils.damp(p.D,0,5,dt);p.bump=T.MathUtils.damp(p.bump,0,5,dt)}
   // 젖은 자국: 물줄기가 닿은 곳에서 번진다
   if(mine&&kind==='water'){
    if(S.hit&&S.on){p.wx=lerp(p.wx,S.hit.x-p.x,.15);p.wz=lerp(p.wz,S.hit.z-p.z,.15);poured+=dt}
    p.wet=Math.max(p.wet,sat(poured*3));p.wr=Math.max(p.wr,.02+.2*sm(sat(poured/1.1)))
    if(phase==='cancel'&&!state.water){p.wet=Math.max(0,p.wet-dt*.8)}
   }else if(p.k==='pot'){
    const w=!!state.water;p.wet=T.MathUtils.damp(p.wet,w?.85:0,3,dt);if(w)p.wr=T.MathUtils.damp(p.wr,.26,2,dt);else if(p.wet<.01)p.wr=0
   }
   p.mesh.visible=(p.k==='pot'?persist||mine&&kind==='soil'&&fill>.001:persist||mine)&&(kfill>0)
   if(p.mesh.visible){
    const key=[p.base,p.A,p.cx,p.cz,p.D,p.bump,p.wet,p.wr,p.wx,p.wz,p.sink].map(v=>v.toFixed(4)).join()
    if(key!==p.key){p.key=key;shapePot(p)}
   }
  }
  // 씨앗 낙하
  if(seedS.on){
   seedS.vy-=G*dt;seedS.y+=seedS.vy*dt
   const fl=(seedS.pot?seedS.pot.y-seedS.pot.D*.7:1.1)
   if(seedS.y<fl){seedS.y=fl;seedS.vy=0}
   seedW.position.set(seedS.x,seedS.y,seedS.z);seedW.rotation.set(.3,time*0,0)
   seedW.visible=!(seedS.pot&&seedS.pot.D<.004&&seedS.vy===0&&phase!=='hold')
   if(!seedW.visible)seedS.on=false
  }else seedW.visible=false
  // 물방울 튀김
  if(S.on&&S.hit&&S.head>.08){
   dropAcc+=dt*(S.mode==='tap'?14:24)
   for(;dropAcc>=1;dropAcc--){const a=Math.random()*6.28,s=.12+Math.random()*.3;emit(dropP,S.hit.x,S.hit.y+.003,S.hit.z,Math.cos(a)*s*.6,.3+Math.random()*.5,Math.sin(a)*s*.6,.16+Math.random()*.12,.0007+Math.random()*.0009)}
   if(S.mode==='pour'&&pot){
    if(Math.random()<dt*14)emit(clumpP,S.hit.x,S.hit.y+.003,S.hit.z,(Math.random()-.5)*.5,.4+Math.random()*.4,(Math.random()-.5)*.5,.5,.002+Math.random()*.002)
    if(!sheen.visible){sheen.scale.setScalar(.005);sheen.material.opacity=0}
    sheen.visible=true;sheen.position.set(S.hit.x,potY(pot,S.hit.x,S.hit.z)+.0015,S.hit.z)
    sheen.scale.setScalar(T.MathUtils.damp(sheen.scale.x,.045,3,dt))
    sheen.material.opacity=T.MathUtils.damp(sheen.material.opacity,.75,6,dt)
   }
  }else if(sheen.visible){sheen.material.opacity-=dt*.5;sheen.scale.multiplyScalar(1+dt*.4);if(sheen.material.opacity<=0)sheen.visible=false}
  updateStream(dt,time)
  updateDirt(time)
  stepParticles(dt,time)
  for(const o of puffs){o.t+=dt;const k=o.t/o.life;o.s.visible=k<1;if(!o.s.visible)continue;o.s.position.set(o.x,o.y+.05*k,o.z);o.s.scale.setScalar(o.sz*(.5+eo(k)));o.s.material.opacity=.32*(1-k)*sat(k*8)}
  // 손 조명: 방 조명 위치를 카메라 좌표로 옮겨 맞춘다
  if(rig.visible){
   const lit=state.power?[0,2.2,-3.54]:[0,2.9,-5]
   key.position.set(...lit).applyMatrix4(eyeInv);key.target.position.set(target.x,target.y,target.z).applyMatrix4(eyeInv)
   key.intensity=state.power?2:1.3;key.color.setHex(state.power?0xffe2b4:0xffbf88)
   // 방의 머리 위 점광원 두 개(왼쪽 차갑고 오른쪽 따뜻함) 방향
   fillL.position.set(-3,3,1).applyMatrix4(eyeInv);fillL.target.position.copy(key.target.position)
   fillR.position.set(3,3,1).applyMatrix4(eyeInv);fillR.target.position.copy(key.target.position)
  }
 }

 // 세계를 그린 뒤 손 장면을 덧그린다. drawWorld는 composer.render 등 기존 그리기
 function render(r,drawWorld){
  r=r||renderer
  if(!env&&r){const pm=new T.PMREMGenerator(r);env=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();vs.environment=env;vs.environmentIntensity=.1 // 반사 하이라이트용으로만 약하게
   for(const mm of [smat,drops.material,sheen.material])if(mm.isMeshStandardMaterial){mm.envMap=env;mm.envMapIntensity=.8;mm.needsUpdate=true}}
  const moved=engage>.001
  if(moved){save.p.copy(camera.position);save.q.copy(camera.quaternion);camera.position.copy(eye.position);camera.quaternion.copy(eye.quaternion);camera.updateMatrixWorld()}
  drawWorld?drawWorld():r.render(scene,camera)
  if(rig.visible){
   vcam.projectionMatrix.copy(camera.projectionMatrix);vcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
   const ac=r.autoClear;r.autoClear=false;r.clearDepth();r.render(vs,vcam);r.autoClear=ac
  }
  if(moved){camera.position.copy(save.p);camera.quaternion.copy(save.q);camera.updateMatrixWorld()}
 }
 return {play,progress,complete,cancel,update,render,get active(){return kind&&phase!=='out'&&phase!=='cancel'?kind:null},get busy(){return kind},get holdingFruit(){return kind==='harvest'&&rig.visible&&tomato.visible}}
}
