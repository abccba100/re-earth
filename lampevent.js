import * as T from 'three'
import {shake,punch,rig} from './controls.js'
import * as sfx from './lampaudio.js'
// 재배등 사건: 물 주기 직후 천장 충돌 → 등 보호유리 파손·퓨즈 단선 → 배전반 복구 때 재점등.
// 모드: on(켜짐·웅웅) / event(사건 진행) / broken(고장) / restore(재점등)
const DELAY=1.2,POP=.95,CUT=1.08,END=8
export const LINES=[
 [.55,'충격 감지! 상부 차폐층에 무언가 떨어졌습니다.',3],
 [3.5,'재배등 회로 과전류… 퓨즈가 끊어졌어요. 비상 조명으로 전환합니다.',4],
 [7.6,'구조물은 무사합니다. 깨진 건 등의 보호 유리뿐이에요. 작업대에 예비 퓨즈가 있을 겁니다.',7]
]
const LAMP=[0,2.19,-3.64],CABLE=[1.16,1.86,-3.56],PANEL=[4.67,1.45,-2]
// 켜진 관·빛은 방의 호박색 조명에 맞춘 따뜻한 색(흰색으로 뜨지 않게), 꺼진 관은 검은 구멍처럼 보이지 않게 바랜 회갈색
const ON=new T.Color(0xf2b868),DEAD=new T.Color(0x4a443c),DYING=new T.Color(0xff8a3c),WARM=new T.Color(0xffc987)
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
let seed=7
const rnd=()=>(seed=seed*16807%2147483647)/2147483647
// 바닥 높이: 재배대 상판, 화분 윗면, 그 밖은 바닥
function ground(x,z){
 for(const px of [-.85,0,.85])if((x-px)**2+(z+3.65)**2<.05)return 1.13
 if(Math.abs(x)<1.4&&Math.abs(z+3.65)<.57)return .845
 return .005
}
// 점 입자 풀(가산=스파크, 일반=먼지). 스파크는 속도 방향 꼬리선(streak)을 함께 그린다
function pool(scene,max,additive){
 const P=new Float32Array(max*3),V=new Float32Array(max*3),C=new Float32Array(max*3),S=new Float32Array(max),A=new Float32Array(max)
 const age=new Float32Array(max).fill(9),life=new Float32Array(max).fill(1),s0=new Float32Array(max),g=new Float32Array(max),dr=new Float32Array(max),a0=new Float32Array(max),bn=new Uint8Array(max)
 const geo=new T.BufferGeometry()
 for(const [n,a,k] of [['position',P,3],['tint',C,3],['size',S,1],['alpha',A,1]])geo.setAttribute(n,new T.BufferAttribute(a,k).setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{scale:{value:400}},
  vertexShader:'attribute float size,alpha;attribute vec3 tint;uniform float scale;varying vec3 c;varying float a;void main(){c=tint;a=alpha;vec4 m=modelViewMatrix*vec4(position,1.);float z=-m.z;a*=smoothstep(.25,.6,z);gl_PointSize=clamp(size*scale*projectionMatrix[1][1]/z,1.5,48.);gl_Position=projectionMatrix*m;}',
  fragmentShader:'varying vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c,a*'+(additive?'smoothstep(1.,.2,r)':'pow(1.-r,1.5)')+');}'})
 const pts=new T.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=4;pts.visible=false;scene.add(pts)
 let L,LP,LC
 if(additive){
  LP=new Float32Array(max*6);LC=new Float32Array(max*6);const lg=new T.BufferGeometry()
  lg.setAttribute('position',new T.BufferAttribute(LP,3).setUsage(T.DynamicDrawUsage));lg.setAttribute('color',new T.BufferAttribute(LC,3).setUsage(T.DynamicDrawUsage))
  L=new T.LineSegments(lg,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));L.frustumCulled=false;L.renderOrder=4;L.visible=false;scene.add(L)
 }
 let next=0,live=0
 // o:{at,box,vel,spread,life,size,color,grav,drag,alpha,bounce,delay}
 function emit(n,o){
  for(let k=0;k<n;k++){
   const i=next,b=o.box||[0,0,0],v=o.vel||[0,0,0],sp=o.spread||0;next=(next+1)%max
   for(let j=0;j<3;j++){P[i*3+j]=o.at[j]+(rnd()*2-1)*b[j];V[i*3+j]=v[j]+(rnd()*2-1)*sp}
   const c=o.color[Math.floor(rnd()*o.color.length)];C[i*3]=c.r;C[i*3+1]=c.g;C[i*3+2]=c.b
   life[i]=o.life[0]+rnd()*(o.life[1]-o.life[0]);s0[i]=o.size[0]+rnd()*(o.size[1]-o.size[0])
   g[i]=o.grav??9.8;dr[i]=o.drag??.3;a0[i]=o.alpha??1;bn[i]=o.bounce?1:0;age[i]=-(o.delay?rnd()*o.delay:0)
  }
  live=1;pts.visible=true;if(L)L.visible=true
 }
 function step(dt,px){
  if(!live)return
  mat.uniforms.scale.value=px;let any=0
  for(let i=0;i<max;i++){
   if(age[i]>=life[i]){if(A[i]){A[i]=S[i]=0;if(L)LC.fill(0,i*6,i*6+6)}continue}
   age[i]+=dt;any=1;if(age[i]<0)continue
   const k=Math.min(1,age[i]/life[i]),f=Math.exp(-dr[i]*dt),j=i*3
   V[j+1]-=g[i]*dt;V[j]*=f;V[j+1]*=f;V[j+2]*=f
   P[j]+=V[j]*dt;P[j+1]+=V[j+1]*dt;P[j+2]+=V[j+2]*dt
   if(bn[i]){const y=ground(P[j],P[j+2]);if(P[j+1]<y){P[j+1]=y;V[j+1]*=-.32;V[j]*=.55;V[j+2]*=.55}}
   S[i]=s0[i]*(bn[i]?1-.6*k:1+k*.8);A[i]=a0[i]*Math.min(1,age[i]*20)*(1-k)**(bn[i]?.8:1.3)
   if(L){const q=i*6,h=A[i]*1.6,u=.022
    LP[q]=P[j];LP[q+1]=P[j+1];LP[q+2]=P[j+2];LP[q+3]=P[j]-V[j]*u;LP[q+4]=P[j+1]-V[j+1]*u;LP[q+5]=P[j+2]-V[j+2]*u
    LC[q]=C[j]*h;LC[q+1]=C[j+1]*h;LC[q+2]=C[j+2]*h;LC[q+3]=C[j]*h*.15;LC[q+4]=C[j+1]*h*.08;LC[q+5]=0}
  }
  if(L){L.geometry.attributes.position.needsUpdate=L.geometry.attributes.color.needsUpdate=true}
  for(const n of ['position','tint','size','alpha'])geo.attributes[n].needsUpdate=true
  if(!any){live=0;pts.visible=false;if(L)L.visible=false}
 }
 return {emit,step,mat}
}
// 떨어지는 물체(유리 조각·콘크리트 부스러기): 인스턴스 메시 + 간단한 튕김
function bits(scene,geo,mat,max){
 const mesh=new T.InstancedMesh(geo,mat,max);mesh.count=0;mesh.frustumCulled=false;scene.add(mesh)
 const p=[],v=[],r=[],w=[],sc=[],sleep=[],o=new T.Object3D()
 for(let i=0;i<max;i++){p.push(new T.Vector3());v.push(new T.Vector3());r.push(new T.Euler());w.push(new T.Vector3());sc.push(1);sleep.push(1)}
 let awake=0
 function put(i){o.position.copy(p[i]);o.rotation.copy(r[i]);o.scale.setScalar(sc[i]);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)}
 function emit(n,f){for(let k=0;k<n&&mesh.count<max;k++){const i=mesh.count++;f(p[i],v[i],w[i],r[i]);sc[i]=.6+rnd()*.9;sleep[i]=0;awake++;put(i)}mesh.instanceMatrix.needsUpdate=true}
 // 이미 떨어져 있는 상태로 바로 놓기(불러오기용)
 function scatter(n,area){mesh.count=0;for(let k=0;k<n;k++){const i=mesh.count++,[x,z]=area();p[i].set(x,ground(x,z)+.003,z);r[i].set(-Math.PI/2+(rnd()-.5)*.3,0,rnd()*6.28);sc[i]=.6+rnd()*.9;sleep[i]=1;put(i)}mesh.instanceMatrix.needsUpdate=true;awake=0}
 function step(dt){
  if(!awake)return
  awake=0
  for(let i=0;i<mesh.count;i++){
   if(sleep[i])continue
   const P=p[i],V=v[i];V.y-=9.8*dt;P.addScaledVector(V,dt)
   r[i].x+=w[i].x*dt;r[i].y+=w[i].y*dt;r[i].z+=w[i].z*dt
   const y=ground(P.x,P.z)+.003
   if(P.y<y){P.y=y;if(V.y<-.6){V.y*=-.25;V.x*=.4;V.z*=.4;w[i].multiplyScalar(.4)}else{sleep[i]=1;r[i].x=-Math.PI/2+(rnd()-.5)*.3;r[i].y=0}}
   if(!sleep[i])awake++
   put(i)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
 return {mesh,emit,scatter,step,clear(){mesh.count=0;awake=0}}
}
// 다른 모듈이 매 프레임 덮어쓰는 값도, 한 번만 정한 값도 안전하게 배율을 곱하는 도우미
function scaler(obj,key){
 let base=obj[key],wrote=NaN
 return k=>{if(obj[key]!==wrote)base=obj[key];wrote=obj[key]=base*k}
}
export function createLampEvent(scene,{lampLight,glowBar,lampParts,roomLights=[],power=6,onLine,onLook}={}){
 const api={onLine,onLook}
 const tubes=[];lampParts?.traverse(m=>{if(m.isMesh&&m.material?.isMeshBasicMaterial&&!tubes.includes(m.material))tubes.push(m.material)})
 const room=roomLights.map(l=>scaler(l,'intensity'))
 const glowA=glowBar&&scaler(glowBar.material,'opacity')
 const glowS=glowBar?.scale.clone()
 // 상시 존재하는 조명 두 개(개수가 바뀌면 셰이더가 다시 컴파일되므로 처음부터 넣어 둔다)
 // 비상등: 천장 들보를 붉은 띠로 칠하지 않게 낮고 좁게, 세기도 은은하게
const red=new T.PointLight(0xff3418,0,6,1.8);red.position.set(-2.6,2.5,-1.6);scene.add(red)
 const zap=new T.PointLight(0xffb070,0,3.2,2);zap.position.set(...LAMP);scene.add(zap)
 const sparks=pool(scene,360,true),dust=pool(scene,520,false)
 const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-.012,-.008,0,.014,-.006,0,.002,.016,0],3));tri.computeVertexNormals()
 const glass=bits(scene,tri,new T.MeshStandardMaterial({color:0xdfe8e4,roughness:.12,metalness:.6,transparent:true,opacity:.75,side:T.DoubleSide,emissive:0x1b2020}),70)
 const rock=bits(scene,new T.DodecahedronGeometry(.011,0),new T.MeshStandardMaterial({color:0x9a9184,roughness:.95,flatShading:true}),46)
 // 끊어진 채 늘어진 전선(고장 상태에서만)
 const cablePath=new T.CatmullRomCurve3([[1.24,2.2,-3.6],[1.26,2.08,-3.56],[1.2,1.95,-3.54],CABLE].map(a=>new T.Vector3(...a)))
 const cable=new T.Mesh(new T.TubeGeometry(cablePath,16,.009,6),new T.MeshStandardMaterial({color:0x1a1c1d,roughness:.6}));cable.visible=false;scene.add(cable)
 const tip=new T.Mesh(new T.SphereGeometry(.012,8,6),new T.MeshBasicMaterial({color:0xffc890}));tip.position.set(...CABLE);tip.visible=false;scene.add(tip)
 const col=hex=>new T.Color(hex)
 const SPARK=[col(0xffffff),col(0xffe0a0),col(0xffb050),col(0xff8a30)],DUST=[col(0x8a7f70),col(0x9c917f),col(0x6f665a)],HAZE=[col(0x7a6f60)]
 let mode=null,t0=0,last=null,dim=1,level=1,next=0,dying=0,dyingEnd=0,drip=0,pending=[],hum=1,lookDone=false
 const tubeLevel={v:1}
 const area=()=>{const a=rnd();return a<.6?[(rnd()-.5)*2.5,-3.65+(rnd()-.5)*1]:[(rnd()-.5)*3,-2.6-rnd()*.9]}
 function settle(state){
  mode=state.power?'on':state.water?'broken':'on'
  sparks.step(99,400);dust.step(99,400);pending=[]
  if(state.water){glass.scatter(30,area);rock.scatter(18,()=>[(rnd()-.5)*3.6,-1.6-rnd()*3])}else{glass.clear();rock.clear()}
 }
 // 사건 시작(물 주기 완료 순간에 부른다). 실제 충돌은 DELAY초 뒤
 function trigger(time){if(mode==='event')return;mode='event';t0=time+DELAY;pending=[];lookDone=false;sfx.rumble(DELAY-.75)}
 function restore(time){mode='restore';t0=time;sfx.clunk();sfx.ignite([.25,.38,.52,.7,.82])}
 // 저장 불러오기 등: 연출 없이 상태 맞추기
 function sync(state){settle(state);last=state.power?'on':state.water?'broken':'idle'}
 const at=(t,when,f,id=when)=>{if(t>=when&&!pending.includes(id)){pending.push(id);f()}}
 const px=()=>innerHeight*Math.min(1.5,devicePixelRatio)/2
 function burstDust(n,around){
  const c=rig.camera?.position
  for(let k=0;k<n;k++){
   const near=c&&rnd()<around,x=near?c.x+(rnd()-.5)*2.4:(rnd()-.5)*3.4,z=near?c.z-rnd()*1.6:-2.2-rnd()*2.6
   dust.emit(1,{at:[x,3.55,z],box:[.05,.08,.05],vel:[0,-.4-rnd()*1.6,0],spread:.25,life:[2,4.2],size:[.02,.06],color:DUST,grav:.9,drag:1.2,alpha:.75})
  }
 }
 function event(t,time){
  // 충돌 직전: 미세한 떨림
  if(t<0){const s=ss(-.45,0,t);dim=1-.08*s*(rnd()<.5);level=1-.25*s*(rnd()<.3?1:0);return}
  at(t,0,()=>{
   shake(1);punch(7);sfx.impact();api.onLook?.(.26)
   burstDust(260,.5)
   // 천장 이음매에서 흘러내리는 먼지 줄기
   for(const [x,z] of [[-.7,-3.2],[.4,-2.6],[1.5,-4],[-1.6,-2.2]])dust.emit(45,{at:[x,3.6,z],box:[.04,.02,.04],vel:[0,-1,0],spread:.12,life:[1.2,2.4],size:[.015,.04],color:DUST,grav:3,drag:.4,delay:1.6,alpha:.9})
   // 천장 근처 뿌연 먼지 구름
   dust.emit(40,{at:[0,3.3,-3],box:[2,.2,1.6],vel:[0,-.12,0],spread:.12,life:[3.5,5.5],size:[.35,.7],color:HAZE,grav:0,drag:.6,alpha:.16})
   rock.emit(24,(p,v,w)=>{const c=rig.camera?.position;const near=c&&rnd()<.35;p.set(near?c.x+(rnd()-.5)*1.8:(rnd()-.5)*3,3.6,near?c.z-.4-rnd()*1.4:-2.4-rnd()*2.4);v.set((rnd()-.5)*.6,-rnd()*1.5,(rnd()-.5)*.6);w.set(rnd()*9,rnd()*9,rnd()*9)})
  })
  at(t,.48,()=>{shake(.35);sfx.jolt();burstDust(80,.3);sfx.crackle(.5,.3)})
  at(t,POP,()=>{
   shake(.25);punch(2);sfx.pop();sfx.crackle(1,.9)
   glass.emit(46,(p,v,w)=>{p.set((rnd()-.5)*2.4,LAMP[1]-.02,LAMP[2]+(rnd()-.5)*.2);v.set((rnd()-.5)*1.4,-rnd()*1.2+.3,(rnd()-.5)*1.4);w.set((rnd()-.5)*30,(rnd()-.5)*30,(rnd()-.5)*30)})
   sparks.emit(180,{at:[0,LAMP[1]-.03,LAMP[2]],box:[1.15,.01,.08],vel:[0,-1.3,0],spread:2,life:[.35,1.1],size:[.012,.026],color:SPARK,grav:9.8,drag:.6,bounce:1})
   sparks.emit(60,{at:CABLE,box:[.02,.02,.02],vel:[0,-.3,0],spread:2,life:[.3,.9],size:[.011,.022],color:SPARK,grav:9.8,drag:.5,bounce:1})
  })
  at(t,CUT,()=>{
   sfx.brownout();sfx.crackle(.8,.7,.05)
   sparks.emit(90,{at:PANEL,box:[.03,.25,.3],vel:[-1.2,.4,0],spread:1.8,life:[.3,1],size:[.011,.022],color:SPARK,grav:9.8,drag:.5,bounce:1})
  })
  at(t,1.7,()=>sfx.alarm(2))
  at(t,2.9,()=>sparks.emit(25,{at:CABLE,vel:[0,-.2,0],spread:1.2,life:[.3,.7],size:[.007,.014],color:SPARK,grav:9.8,bounce:1}))
  at(t,3.1,()=>sfx.crackle(.5,.35))
  for(const [lt,text,sec] of LINES)at(t,lt,()=>api.onLine?.(text,sec),'L'+lt)
  // 밝기 곡선
  if(t<POP){const f=t<.25?.3+.7*ss(0,.25,t):1;dim=(.35+.65*f)*(rnd()<.25?.7:1);level=[0,.15,1,1.5,.4][Math.floor(rnd()*5)]*(t<.05?.3:1)}
  else if(t<POP+.07){level=5;dim=1.1}
  else{
   level=0
   dim=t<CUT?.8:t<CUT+.12?(rnd()<.5?.5:.08):t<4.6?.05:t<5.6?(rnd()<.35?.15:.05+.45*ss(4.6,5.6,t)):.5
  }
  if(t>END){mode='broken';last='broken'}
 }
 function brokenTick(t,time){
  dim=.5;level=0
  // 가끔 죽어가는 깜빡임 + 끊어진 전선 스파크
  if(time>next){next=time+2.8+rnd()*4.5;dying=time;dyingEnd=time+.25+rnd()*.45;sfx.crackle(.55,dyingEnd-time)
   sparks.emit(10+(rnd()*16|0),{at:CABLE,vel:[0,-.2,0],spread:1.3,life:[.25,.8],size:[.007,.015],color:SPARK,grav:9.8,bounce:1})}
  if(time<dyingEnd)level=rnd()<.45?.08+rnd()*.3:0
  if(time>drip){drip=time+.7+rnd()*1.6;sparks.emit(1+(rnd()*3|0),{at:CABLE,vel:[0,-.1,0],spread:.6,life:[.2,.6],size:[.006,.012],color:SPARK,grav:9.8,bounce:1})}
 }
 function restoreTick(t){
  dim=t<.12?.5:t<.32?(rnd()<.5?.3:1):1
  const seg=[[.25,.29,.6],[.38,.41,.35],[.52,.6,.8],[.7,.73,.5]]
  level=0
  for(const [a,b,v] of seg)if(t>=a&&t<b)level=v
  if(t>=.82)level=.55+.6*ss(.82,1.1,t)-.15*ss(1.1,2,t)+(t<1.05&&rnd()<.3?-.3:0)
  if(t>2.2){mode='on';last='on'}
 }
 function update(dt,time,state,snap=false){
  const want=state.power?'on':state.water?'broken':'idle'
  // 타이틀 화면은 늘 켜진 상태, 게임으로 넘어오거나 처음 불릴 때는 연출 없이 맞춘다
  if(snap){if(last!=='title'){settle({power:true});last='title'}}
  else if(last===null||last==='title'){settle(state);last=want}
  else if(last!==want){
   if(last==='idle'&&want==='broken'&&mode!=='event')trigger(time)
   else if(want==='on'&&(mode==='broken'||mode==='event'))restore(time)
   else settle(state)
   last=want
  }
  const t=time-t0
  if(mode==='event')event(t,time)
  else if(mode==='broken')brokenTick(t,time)
  else if(mode==='restore')restoreTick(t)
  else{dim=1;level=1+.025*Math.sin(time*37)*Math.sin(time*5.3)}
  const broken=mode==='broken'||mode==='event'&&t>POP+.07
  // 적용
  for(const r of room)r(dim)
  const hot=level>1.5
  // 0으로 두지 않는다: 그림자 켜고 끄기(셰이더 재컴파일)가 깜빡일 때마다 일어나지 않게
  if(lampLight)lampLight.intensity=Math.max(1e-4,power*level*(mode==='broken'?.35:1))
  if(lampLight)lampLight.color.copy(mode==='broken'?DYING:WARM)
  if(glowA){glowA(Math.min(1.4,level)*(broken?.3:1));glowBar.visible=level>.01;glowBar.scale.set(glowS.x*(hot?1.2:1),glowS.y*(hot?1.6:1),1)}
  const tl=broken?Math.min(1,level*2):Math.min(1.6,level)
  // 꺼진 관은 방 밝기(dim)를 따라 어두워진다: 조명을 안 받는 재질이라 정전 때 혼자 떠 보이지 않게
const dead=.25+.75*Math.min(1,dim)
for(const m of tubes){m.color.copy(DEAD).multiplyScalar(dead);if(broken)m.color.lerp(DYING,tl);else m.color.lerp(ON,Math.min(1,tl));if(tl>1)m.color.multiplyScalar(Math.min(1.25,tl))}
  const emerg=mode==='event'?(t<CUT?0:t<4.6?1:1-.7*ss(4.6,5.6,t)):mode==='broken'?.3:mode==='restore'?Math.max(0,.3-t):0
  red.intensity=emerg*(1.1+1.9*Math.max(0,Math.sin(time*3.6))**2)
  cable.visible=tip.visible=broken
  tip.material.color.setScalar(.2).lerp(SPARK[1],Math.min(1,level*4+(time<dyingEnd?.5:0)))
  // 스파크 순간 빛
  const z=mode==='event'&&t>=POP&&t<POP+.5?1-(t-POP)/.5:mode==='event'&&t>=CUT&&t<CUT+.4?.7:mode==='broken'&&time<dyingEnd?rnd()*.7:0
  zap.intensity=z*6*(rnd()*.6+.4);zap.position.set(...(mode==='event'&&t>=CUT&&t<CUT+.4?PANEL:mode==='broken'?CABLE:LAMP))
  const p=px();sparks.step(dt,p);dust.step(dt,p);glass.step(dt);rock.step(dt)
  // 웅웅거림: 켜짐 정도와 카메라 거리
  const c=rig.camera?.position
  hum=T.MathUtils.damp(hum,mode==='on'||mode==='restore'&&t>.82||mode==='event'&&t<POP?Math.min(1.4,level):0,mode==='event'?30:6,dt)
  sfx.setHum(hum,c?Math.hypot(c.x-LAMP[0],c.y-LAMP[1],c.z-LAMP[2]):2)
 }
 Object.defineProperty(api,'mode',{get:()=>mode})
 return Object.assign(api,{update,trigger,restore,sync,lines:LINES,setMuted:sfx.setMuted})
}
