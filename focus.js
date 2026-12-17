import * as T from 'three'
import {growth} from './game.js'

// 화면 중앙 조준점으로 바라보는 물체를 찾고, 겹쳐 그리는 테두리 빛으로 강조한다.
// 원래 재질은 건드리지 않는다: 같은 지오메트리를 쓰는 덧그림 메시를 자식으로 붙인다.
const vertexShader=`varying vec3 vN;varying vec3 vV;varying vec2 vUv;
void main(){
 vUv=uv;vec4 p=vec4(position,1.);vec3 n=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
 #endif
 vec4 mv=modelViewMatrix*p;vN=normalize(normalMatrix*n);vV=-mv.xyz;gl_Position=projectionMatrix*mv;
}`
const fragmentShader=`uniform vec3 color;uniform float amount,frame,aspect;varying vec3 vN;varying vec3 vV;varying vec2 vUv;
void main(){
 float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4);
 float e=min(min(vUv.x,1.-vUv.x)*aspect,min(vUv.y,1.-vUv.y));
 float edge=1.-smoothstep(.0,.05,e);
 gl_FragColor=vec4(color*amount*mix(.16+rim*1.1,edge*.9+.03,frame),1.);
}`
const HOVER=new T.Color(0xffd28f),GOAL=new T.Color(0x9dffcf)
const pick=a=>a[Math.floor(Math.random()*a.length)]

// EVO 대사: 상태별 2~3줄
export function lines(key,s={}){
 const g=growth(s,s.elapsed||0)
 switch(key){
 case 'pod':return !s.seeds?['7번 동면 캡슐입니다. 발치의 주황색 케이스에 종자가 남아 있어요.','캡슐 표면 온도 영하 4도. 127년 동안 당신이 잠들어 있던 곳이에요.','캡슐 유리에 성에가 꼈네요. 안쪽은 아직 차갑습니다.']
  :['종자 케이스를 꺼낸 자리에 서리 자국만 남았어요.','7번 캡슐 상태 · 오프라인. 다시 쓸 일이 없길 바랍니다.','다시 눕고 싶어도 참아 주세요. 할 일이 많아요.']
 case 'desk':return !s.fuse?['정비 작업대입니다. 예비 부품 상자가 잠겨 있지 않네요.','공구가 가지런히 걸려 있어요. 마지막 정비사가 꼼꼼했나 봅니다.']
  :['12A 퓨즈 자리가 비었습니다. 남은 예비품은 없어요.','공구 아홉 개, 전부 제자리. 정비 기록에 남겨 둘게요.']
 case 'tap':return !s.can?['응축수 재활용 장치. 정수율 98%, 마셔도 됩니다… 아마도요.','벙커 공기의 습기를 모아 물로 바꿉니다. 하루 4리터가 한계예요.']
  :['물탱크 수위 안정. 한 방울도 헛되지 않게 쓰고 있어요.','정수 필터 수명 31%. 아껴 쓰면 몇 년은 버팁니다.']
 case 'panel':return !s.power?['배전반 A. 재배등 회로의 퓨즈가 타 버렸습니다.','산소 공급과 정수 장치만 겨우 살아 있어요. 전력이 빠듯합니다.']
  :['재배등 회로 정상. 남은 여유 전력은 15W뿐이에요.','퓨즈가 따뜻하네요. 제대로 일하고 있다는 뜻입니다.']
 case 'pot':return !s.soil?['가운데 화분이 비어 있습니다. 배양토부터 채워야 해요.','127년 동안 아무것도 자라지 않은 화분입니다.']
  :!s.seed?['흙이 부드럽습니다. 씨앗 한 알 들어갈 자리를 내 두었어요.','배양토 산도 6.3. 토마토가 좋아하는 흙이에요.']
  :!s.water?['씨앗이 목말라 보여요. 정수 장치에서 물을 받아 주세요.','흙 수분 4%. 이대로면 싹이 트지 않습니다.']
  :!s.power?['물은 충분한데 빛이 없어요. 재배등을 살려야 합니다.','어둠 속에서도 씨앗은 기다리고 있어요.']
  :s.harvest?['첫 열매를 딴 자리에 새 꽃눈이 올라오고 있어요.','이 포기에서 씨앗을 더 얻을 수 있겠어요.']
  :g<.12?['아직 흙 속에서 준비 중이에요. 조금만 기다려 주세요.','흙 온도 22도. 발아하기 딱 좋은 조건입니다.']
  :g<.6?['잎이 재배등 쪽으로 기울고 있어요.','줄기가 어제보다 굵어졌습니다. 아니, 방금보다요.']
  :g<1?['꽃이 피었네요. 127년 만의 꽃입니다.','작은 초록 열매가 맺혔어요. 붉어질 때까지 기다려요.']
  :['빨갛게 익었습니다. 따도 좋아요.','달콤한 냄새가 나요. 제 후각 센서가 맞다면요.']
 case 'left':case 'right':{
  const side=key==='left'?'왼쪽':'오른쪽'
  return s[key]?[side+' 화분 자동 급수 연결 완료. 곧 싹이 올라올 거예요.','두 번째 세대입니다. 처음보다 훨씬 빨리 자라겠죠.']
  :s.harvest?['씨앗을 기다리는 '+side+' 화분이에요.','흙은 준비돼 있어요. 씨앗만 있으면 됩니다.']
  :['예비 화분입니다. 씨앗이 더 생기면 쓸 수 있어요.',side+' 화분은 백업용이에요. 지금은 가운데 화분에 집중해요.']}
 case 'door':return s.done?['온실이 열렸습니다. 다음 씨앗은 저 안에서 키워요.','안쪽 공기가 달라요. 흙 냄새가 납니다.']
  :['온실로 통하는 격벽입니다. 생태 복원 1단계를 마쳐야 열려요.','문 너머 온도 21도, 습도 63%. 누군가 온실을 유지해 왔나 봐요.']
 case 'bench':return s.harvest?['종자 은행에 새 기록이 생겼습니다. 방울토마토 · 2세대.','빈 칸이 하나 채워졌어요. 남은 칸은 213개입니다.']
  :['07번 종자 은행. 등록 종자 214종, 남은 건 방울토마토 세 알뿐이었어요.','발아용 화분 하나, 백업 화분 둘. 처음부터 셋이 한 팀이었죠.']
 case 'lamp':return !s.power?['재배등이 꺼져 있습니다. 식물에겐 해가 필요해요.','전구는 멀쩡합니다. 문제는 전기예요.']
  :['지상의 햇빛을 흉내 내는 빛이에요. 파장 450과 660나노미터.','이 불빛이 지금 벙커에서 가장 따뜻한 겁니다.']
 case 'window':return s.done?['언젠가 저 땅에도 토마토가 자라겠죠.','모래바람이 조금 잦아들었어요. 기분 탓일까요?']
  :['지상 거주 가능성 0.3%. 저 바람 속에선 아무것도 자라지 못해요.','저 모래 언덕 아래에 도시가 있었습니다. 이름은… 기록이 손상됐어요.','바깥 기온 47도. 그래도 하늘 색은 예전 그대로랍니다.']
 case 'plate':return ['벙커 07. 응답하는 다른 벙커는 아직 없습니다.','BIO / RESERVE. 생물 보존 구역이라는 뜻이에요.','페인트는 벗겨졌어도 숫자는 선명하네요.']
 }
 return ['특별한 건 없어 보여요.']
}

export function createFocus(camera,interactables,{reach=2.6}={}){
 const ray=new T.Raycaster(),center=new T.Vector2(),hit=new T.Vector3(),tmp=new T.Vector3()
 ray.far=reach
 let time=0,boxTime=0,focused=null,last=''
 const items=interactables.map(it=>({it,box:new T.Box3(),amount:0,mix:0,overlays:new Map(),poke:0,base:null,off:new T.Vector3(),
  mat:null,frame:!!it.object3D.userData.frame}))
 const byKey=Object.fromEntries(items.map(o=>[o.it.key,o]))
 const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
 function material(o){
  if(o.mat)return o.mat
  const g=o.frame&&o.it.object3D.geometry?.parameters
  return o.mat=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false,
   uniforms:{color:{value:new T.Color()},amount:{value:0},frame:{value:+o.frame},aspect:{value:g?g.width/g.height:1}}})
 }
 // 강조할 때만 덧그림 메시를 만들고, 지오메트리가 바뀌는 식물도 따라간다
 function sync(o){
  const mat=material(o)
  o.it.object3D.traverse(src=>{
   if(!src.isMesh||src.userData.focusOverlay)return
   let ov=o.overlays.get(src)
   if(!ov){
    ov=src.isInstancedMesh?new T.InstancedMesh(src.geometry,mat,src.count):new T.Mesh(src.geometry,mat)
    ov.userData.focusOverlay=true;ov.raycast=()=>{};ov.renderOrder=5;ov.frustumCulled=src.frustumCulled
    o.overlays.set(src,ov);src.add(ov)
   }
   ov.geometry=src.geometry
   if(src.isInstancedMesh){ov.instanceMatrix=src.instanceMatrix;ov.count=src.count}
  })
 }
 function show(o,on){for(const ov of o.overlays.values())ov.visible=on}
 function aim(){
  ray.setFromCamera(center,camera)
  let best=null,dist=reach
  for(const o of items){
   const origin=ray.ray.origin
   if(!o.box.containsPoint(origin)&&(!ray.ray.intersectBox(o.box,hit)||hit.distanceTo(origin)>dist))continue
   for(const h of ray.intersectObject(o.it.object3D,true)){
    if(h.distance>=dist)break
    if(!visible(h.object))continue
    best=o;dist=h.distance;break
   }
  }
  return best
 }
 function update(dt,{goalKey,enabled=true}={}){
  time+=dt
  if((boxTime-=dt)<=0){boxTime=.5;for(const o of items)if(!o.poke)o.box.setFromObject(o.it.object3D)}
  camera.updateMatrixWorld()
  const f=enabled?aim():null
  focused=f?.it||null
  for(const o of items){
   const hover=o===f,goal=enabled&&o.it.key===goalKey
   const target=hover?.75+.25*Math.sin(time*6):goal?.5+.25*Math.sin(time*2.4):0
   o.amount=T.MathUtils.damp(o.amount,target,hover?14:6,dt)
   o.mix=T.MathUtils.damp(o.mix,hover?1:0,10,dt)
   if(o.amount>.004){
    sync(o);show(o,true)
    o.mat.uniforms.amount.value=o.amount*(o.frame?1.4:.8)
    o.mat.uniforms.color.value.copy(GOAL).lerp(HOVER,o.mix)
   }else if(o.mat){o.amount=0;show(o,false)}
   if(o.poke)squash(o,dt)
  }
  return focused
 }
 // 눌렀을 때 살짝 눌렸다 돌아오는 반응 (중심 기준 크기 변화)
 function squash(o,dt){
  const obj=o.it.object3D
  o.poke=Math.max(0,o.poke-dt)
  const k=Math.sin(Math.PI*(1-o.poke/.25)),sy=1-.04*k,sx=1+.015*k
  o.box.getCenter(tmp);obj.parent?.worldToLocal(tmp)
  const off=new T.Vector3((tmp.x-obj.position.x)*(1-sx),(tmp.y-obj.position.y)*(1-sy),(tmp.z-obj.position.z)*(1-sx))
  if(!o.poke){off.set(0,0,0);obj.scale.copy(o.base);o.base=null}
  else obj.scale.set(o.base.x*sx,o.base.y*sy,o.base.z*sx)
  obj.position.sub(o.off).add(off);o.off.copy(off)
 }
 function poke(key){
  const o=byKey[key]
  if(!o||o.frame)return
  if(!o.base)o.base=obj3(o).scale.clone()
  o.poke=.25
 }
 const obj3=o=>o.it.object3D
 function examine(key,state){
  const list=lines(key,state)
  let line=pick(list)
  if(line===last&&list.length>1)line=list[(list.indexOf(line)+1)%list.length]
  return last=line
 }
 function dispose(){
  for(const o of items){for(const [src,ov] of o.overlays)src.remove(ov);o.mat?.dispose()}
 }
 return {update,poke,examine,dispose,get focused(){return focused},byKey:k=>byKey[k]?.it}
}
