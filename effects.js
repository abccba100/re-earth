import * as T from 'three'
// 완료 순간의 입자 터짐. 풀 두 개(빛=가산 혼합, 물질=일반)에 모아 한 번에 그린다.
const MAX=640
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255]
const pick=(r,a)=>a[0]+(a[1]-a[0])*r()
function pool(scene,additive,soft,opacity=1){
 const P=new Float32Array(MAX*3),V=new Float32Array(MAX*3),C=new Float32Array(MAX*3),S=new Float32Array(MAX),A=new Float32Array(MAX)
 const age=new Float32Array(MAX),life=new Float32Array(MAX),s0=new Float32Array(MAX),grav=new Float32Array(MAX),drag=new Float32Array(MAX),grow=new Float32Array(MAX)
 const geo=new T.BufferGeometry()
 for(const [n,a,k] of [['position',P,3],['tint',C,3],['size',S,1],['alpha',A,1]])geo.setAttribute(n,new T.BufferAttribute(a,k).setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,
  uniforms:{scale:{value:400},soft:{value:soft?1:0},opacity:{value:opacity}},
  vertexShader:'attribute float size,alpha;attribute vec3 tint;uniform float scale;varying vec3 c;varying float a;void main(){c=tint;a=alpha;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale*projectionMatrix[1][1]/-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader:'uniform float soft,opacity;varying vec3 c;varying float a;void main(){vec2 q=(gl_PointCoord-.5)*2.;if(soft<.5){q=vec2(q.x+q.y,q.x-q.y)*.707;q.x*=2.1;}float r=length(q);if(r>1.)discard;gl_FragColor=vec4(c,opacity*a*(soft>.5?pow(1.-r,1.7):smoothstep(1.,.65,r)));}'})
 const pts=new T.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=3;scene.add(pts)
 let next=0,live=0
 // o: at, box(퍼짐), dir(기본 속도), speed(무작위 속도), life, size, colors, grav, drag, delay, grow
 function emit(n,o,r){
  for(let k=0;k<n;k++){
   const i=next;next=(next+1)%MAX
   const b=o.box||[0,0,0],d=o.dir||[0,0,0],sp=pick(r,o.speed||[0,0])
   const th=r()*6.283,u=o.up??.5,y=u+(1-u)*(r()*2-1),h=Math.sqrt(Math.max(0,1-y*y))
   for(let j=0;j<3;j++)P[i*3+j]=o.at[j]+(r()*2-1)*b[j]
   V[i*3]=d[0]+Math.cos(th)*h*sp;V[i*3+1]=d[1]+y*sp;V[i*3+2]=d[2]+Math.sin(th)*h*sp
   C.set(hex(o.colors[Math.floor(r()*o.colors.length)]),i*3)
   life[i]=pick(r,o.life);s0[i]=pick(r,o.size);grav[i]=o.grav??0;drag[i]=o.drag??1;grow[i]=o.grow??0
   age[i]=-pick(r,o.delay||[0,0]);S[i]=0;A[i]=0
  }
  live=MAX
 }
 function step(dt,px){
  mat.uniforms.scale.value=px
  if(!live)return
  pts.visible=true;let any=0
  for(let i=0;i<MAX;i++){
   if(age[i]>=life[i]){if(A[i]){A[i]=0;S[i]=0}continue}
   age[i]+=dt;any=1
   if(age[i]<0)continue
   const k=Math.min(1,age[i]/life[i]),f=Math.exp(-drag[i]*dt)
   V[i*3+1]-=grav[i]*dt
   for(let j=0;j<3;j++){V[i*3+j]*=f;P[i*3+j]+=V[i*3+j]*dt}
   S[i]=s0[i]*(1+grow[i]*k);A[i]=Math.min(1,age[i]*14)*(1-k)**1.4
  }
  for(const n of ['position','tint','size','alpha'])geo.attributes[n].needsUpdate=true
  if(!any){live=0;pts.visible=false}
 }
 return {emit,step}
}
function radial(){
 const c=document.createElement('canvas');c.width=c.height=64
 const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fffffff0');g.addColorStop(.25,'#ffffff55');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64)
 return new T.CanvasTexture(c)
}
export function gardening(scene){
 // 흙 붓기·씨앗·물뿌리개 같은 옛 떠다니는 도형은 없앴다: 1인칭 손 연출(viewmodel.js)이 손·도구·흙더미·물줄기를 맡는다
 let prev=null
 const glow=pool(scene,true,true),matter=pool(scene,false,false),haze=pool(scene,false,true,.4)
 let seedN=1;const r=()=>(seedN=(seedN*16807)%2147483647)/2147483647
 // 물 고리와 빛 번짐: 몇 개만 돌려 쓴다
 const rings=[0,1,2].map(()=>{const m=new T.Mesh(new T.RingGeometry(.82,1,36),new T.MeshBasicMaterial({color:0xc8f2ff,transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return {m,t0:0,dur:1,s:[0,1]}})
 const map=radial()
 const blooms=[0,1].map(()=>{const m=new T.Sprite(new T.SpriteMaterial({map,color:0xffffff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));m.visible=false;scene.add(m);return {m,t0:0,dur:1,s:[0,1],peak:1}})
 let ri=0,bi=0
 function ring(time,at,from,to,dur,delay=0){const o=rings[ri++%rings.length];o.t0=time+delay;o.dur=dur;o.s=[from,to];o.m.position.set(...at)}
 function bloom(time,at,color,from,to,dur,peak=1,delay=0){const o=blooms[bi++%blooms.length];o.t0=time+delay;o.dur=dur;o.s=[from,to];o.peak=peak;o.m.material.color.setHex(color);o.m.position.set(...at)}
 const brown=[0x7a4d2f,0x5c3a22,0x9a6844,0x3f2918],gold=[0xffe28a,0xfff3c4,0xffc95c]
 // 종류별 입자 묶음. 위치는 [x,y,z]
 function burst(kind,time,at=[0,1.15,-3.65],n=1){
  const [x,y,z]=at
  switch(kind){
  case 'dust':matter.emit(36*n|0,{at:[x,y+.02,z],box:[.12,.01,.12],speed:[.35,1],up:.75,life:[.5,.9],size:[.012,.024],colors:brown,grav:4.5,drag:2.2},r)
   haze.emit(10*n|0,{at:[x,y+.04,z],box:[.15,.02,.15],speed:[.05,.15],up:.9,life:[.8,1.3],size:[.05,.08],colors:[0x6b5442,0x7d6450],drag:2,grow:1.5},r);break
  case 'glints':glow.emit(12*n|0,{at:[x,y+.05,z],box:[.06,.04,.06],speed:[.2,.6],up:.6,life:[.4,.8],size:[.009,.017],colors:gold,grav:.6,drag:2.5},r);break
  case 'mist':haze.emit(26*n|0,{at:[x,y,z],box:[.3,.15,.3],dir:[0,.12,0],speed:[.05,.25],up:.4,life:[1,1.8],size:[.08,.16],colors:[0xd6f2f6,0xbfe6ee,0xeefbff],drag:1.4,grow:1.2},r);break
  case 'splash':matter.emit(28*n|0,{at:[x,y+.03,z],box:[.08,0,.08],speed:[.6,1.3],up:.85,life:[.35,.6],size:[.008,.014],colors:[0xbfefff,0x8fd8f4,0xe8fbff],grav:7,drag:1},r)
   ring(time,[x,y+.004,z],.03,.24,.7);ring(time,[x,y+.004,z],.02,.17,.6,.16);break
  case 'sparks':glow.emit(54*n|0,{at:[x,y,z],box:[.04,.08,.06],dir:[-1.3,.5,0],speed:[.8,2.6],up:.3,life:[.3,.7],size:[.02,.04],colors:[0xfff1b0,0xffb050,0xff7a2a,0xffffff],grav:6,drag:1.5},r)
   bloom(time,at,0xffb35c,.15,.7,.28,.9);break
  case 'lamp':bloom(time,at,0xffe7b0,.4,4.2,1.1,1,.12)
   glow.emit(36*n|0,{at:[x,y-.08,z],box:[1.6,.04,.12],dir:[0,-.18,0],speed:[.02,.08],up:0,life:[1.6,2.6],size:[.01,.02],colors:gold,drag:.6,delay:[.15,.5]},r);break
  case 'leaves':matter.emit(44*n|0,{at:[x,y,z],box:[.1,.12,.1],speed:[.9,1.9],up:.55,life:[.8,1.3],size:[.014,.026],colors:[0x4f7f34,0x6f9a4a,0x3b6326,0x8fae5c],grav:3.2,drag:2.6},r)
   matter.emit(8*n|0,{at:[x,y,z],box:[.05,.05,.05],speed:[.5,1.1],up:.6,life:[.6,.9],size:[.016,.024],colors:[0xe2352a,0xff6a3d],grav:3.5,drag:2.4},r)
   burst('glints',time,at,1.4);bloom(time,at,0xd8ff9c,.1,1.1,.55,.7);break
  case 'pollen':glow.emit(7*n|0,{at:[x,y,z],box:[.12,.1,.12],dir:[0,.08,0],speed:[.04,.14],up:.5,life:[1.4,2.4],size:[.004,.008],colors:[0xffe3a0,0xf0e7b0],grav:-.02,drag:1.2},r)
   matter.emit(3*n|0,{at:[x,y,z],box:[.08,.06,.08],speed:[.2,.4],up:.4,life:[.6,1],size:[.008,.012],colors:[0x6fb444,0x8ccf5e],grav:1.6,drag:2.2},r);break
  case 'gate':bloom(time,at,0xdfffd0,.5,5,1.6,.9)
   glow.emit(60*n|0,{at:[x,y,z-.3],box:[1.2,1.2,.2],dir:[0,.05,-.5],speed:[.05,.25],up:.3,life:[2,3.4],size:[.012,.024],colors:[0xf6ffd8,0xd5f68c,0xffffff],drag:.5,delay:[0,.8]},r);break
  }
 }
 const spot={pod:[-4.4,.95,2],desk:[4.8,1.02,2],tap:[-4.8,1.05,-2],panel:[4.72,1.35,-2],pot:[0,1.14,-3.65],left:[-.85,1.14,-3.65],right:[.85,1.14,-3.65],lamp:[0,2.12,-3.54],door:[0,1.6,5.7]}
 // 흙·파종·물 받기·물 주기는 손 연출이 흙가루·물방울을 직접 내므로 완료 입자는 비운다. 옆 화분 파종은 반짝임만 약하게
 const plan={
  seeds:[['mist','pod'],['glints','pod',1.2]],
  fuse:[['glints','desk',1.4],['sparks','desk',.15]],
  power:[['sparks','panel'],['lamp','lamp']],
  harvest:[['leaves',[0,1.45,-3.65],.7]],
  left:[['glints','left',.45]],
  right:[['glints','right',.45]],
  done:[['gate','door']]
 }
 // 행동 완료 때 main이 부른다
 const queue=[]
 function effect(flag,clock){
  for(const [kind,where,n] of plan[flag]||[])queue.push([clock,kind,Array.isArray(where)?where:spot[where],n??1])
 }
 function tickFx(time){
  const dt=prev===null?0:Math.min(.1,Math.max(0,time-prev));prev=time
  for(let i=queue.length-1;i>=0;i--)if(time>=queue[i][0]){const [,k,a,n]=queue.splice(i,1)[0];burst(k,time,a,n)}
  const px=innerHeight*Math.min(1.5,devicePixelRatio,2000/innerWidth)/2
  glow.step(dt,px);matter.step(dt,px);haze.step(dt,px)
  for(const o of rings){const k=(time-o.t0)/o.dur;o.m.visible=k>=0&&k<1;if(!o.m.visible)continue;const e=1-(1-k)**3;o.m.scale.setScalar(o.s[0]+(o.s[1]-o.s[0])*e);o.m.material.opacity=.55*(1-k)}
  for(const o of blooms){const k=(time-o.t0)/o.dur;o.m.visible=k>=0&&k<1;if(!o.m.visible)continue;const e=1-(1-k)**2;o.m.scale.setScalar(o.s[0]+(o.s[1]-o.s[0])*e);o.m.material.opacity=o.peak*Math.min(1,k*10)*(1-k)**2}
 }
 function update(state,time){tickFx(time)}
 return {effect,update,burst}
}
