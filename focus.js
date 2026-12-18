import * as T from 'three'
import {growth} from './game.js'
import {waterNow} from './game2.js'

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
 case 'window':if(s.c2)return ['폭풍 뒤라 관측창 밖이 더 어두워요. 온실 쪽 공기가 더 맑습니다.','저 바람 너머 어딘가에서 신호가 온다면… 아니에요, 기록부터 정리할게요.']
  return s.done?['언젠가 저 땅에도 토마토가 자라겠죠.','모래바람이 조금 잦아들었어요. 기분 탓일까요?']
  :['지상 거주 가능성 0.3%. 저 바람 속에선 아무것도 자라지 못해요.','저 모래 언덕 아래에 도시가 있었습니다. 이름은… 기록이 손상됐어요.','바깥 기온 47도. 그래도 하늘 색은 예전 그대로랍니다.']
 // ── 2장 「작은 온실」 (chapter2.md 7절) ──
 case 'log':return !s.c2?.log
  ?['클립보드에 정비 일지가 끼워져 있어요. 종이가 바스러질 것 같습니다.','마지막으로 이 온실에 들어온 사람의 글씨예요.']
  :['도강현. 벙커 07 정비 책임자였습니다.','일지 뒷면에 아이 글씨로 점 네 개가 찍혀 있어요.','종이는 제가 스캔해 두었어요. 그대로 두셔도 됩니다.']
 case 'tank':return !s.c2?.valve
  ?['양액 탱크 3번. 바닥에 하얀 소금기만 말라붙어 있어요.','탱크 여섯 개 중 다섯 개는 금이 갔습니다. 이것 하나면 충분해요.']
  :['수위 '+Math.floor(waterNow(s.c2,s.elapsed||0))+'리터. 물소리가 나는 온실은 오랜만입니다.','응축수가 1분에 1리터씩 다시 모입니다. 조급해하지 않아도 돼요.']
 case 'valve':return !s.c2?.valve
  ?['주 급수 밸브. 2241년 이후로 한 번도 돌아간 적이 없어요.','핸들에 녹이 슬었습니다. 천천히 돌려야 해요.']
  :['압력 2.3바 유지 중. 배관이 아직은 버텨 줍니다.','밸브 이음새에서 물이 한 방울씩 맺혀요. 3초에 한 방울. 기록해 둘게요.']
 case 'mixer':return !s.c2?.nutrient
  ?['양액 배합기. A액, B액, 산. 병 세 개가 전부예요.','농도가 너무 진하면 뿌리가 타고, 너무 묽으면 굶습니다.']
  :['배합 기록 저장 완료. 한이솔 박사 값과 비교해 오차 4%.','남은 원액으로 열한 번은 더 섞을 수 있어요.']
 case 'freezer':return !s.c2?.vault
  ?['종자 냉동고. 영하 18도. 127년 동안 한 번도 꺼지지 않았어요.','칸이 마흔 개인데 이름표가 남은 건 둘뿐이에요. B-2, C-4.']
  :!s.c2?.zelkova
  ?['C-4 칸은 잠겨 있습니다. 온실 산소 여유량 70% 이상에서만 열리게 설정돼 있어요.','누가 이런 조건을 걸어 뒀는지는 기록에 없습니다. 짐작은 가요.']
  :['C-4 칸이 비었어요. 서리 자국이 씨앗 모양으로 남았습니다.','남은 칸 서른여덟 개는 비어 있어요. 처음부터 비어 있었는지는… 모르겠습니다.']
 case 'hydro':return !s.c2?.beans
  ?['수경 재배대. 흙 대신 양액 위에 뿌리를 띄웁니다.','물이 없으면 그냥 빈 수조예요.']
  :!s.c2?.pods
  ?['뿌리가 양액 쪽으로 하얗게 내려가고 있어요.','콩잎은 밤이 되면 접힙니다. 여긴 밤이 없지만요.','잎 세 장이 한 묶음이에요. 세 잎 클로버처럼.']
  :['꼬투리를 딴 자리에 새 꽃이 올라옵니다.','콩 뿌리혹 확인. 흙을 살리는 첫 번째 일꾼이에요.']
 case 'sunbed':return !s.c2?.sunflower
  ?['화분 흙이 돌처럼 굳었어요. 부수고 적셔야 합니다.','해바라기 자리예요. 화분에 유나라고 긁힌 자국이 있어요.']
  :['해바라기는 아직 봉오리예요. 꽃은 다음에 볼 수 있을 겁니다.','이 해바라기는 먹지 마세요. 나중에 독을 빨아들이게 할 거예요.','줄기가 재배등 쪽으로 고개를 돌렸어요.']
 case 'lamp2':return !s.c2?.relamp
  ?['형광관 수명이 다했습니다. 7초에 한 번씩 깜빡여요.','옆 칸은 빈 화분 위에서 괜히 켜져 있어요.']
  :['재배등 10번 정상. 11번은 꺼 두었습니다.','관 하나를 옮겼을 뿐인데 이 줄이 살았어요.']
 case 'vent1':case 'vent2':case 'vent3':return !s.c2||s.c2.storm==='none'
  ?['환기창 레버. 지붕 창을 여닫습니다.','열어 두면 열기는 빠지지만 먼지가 들어와요.']
  :s.c2.storm==='on'
  ?['당겨 주세요. 시간이 없어요.','레버가 뻑뻑합니다. 끝까지 내려야 잠겨요.']
  :['잠김 확인. 환기는 폭풍이 지나간 뒤에 할게요.','레버 손잡이에 모래가 끼었어요.']
 case 'radio':return !s.c2?.zelkova
  ?['통신 콘솔. 마지막 송신 기록은 2251년, 벙커 11과의 교신이에요.','수신기는 살아 있습니다. 들을 게 없었을 뿐이에요.']
  :!s.c2?.done
  ?['신호가 들어오고 있어요. 확인해 주세요.','LED가 네 번씩 깜빡입니다.']
  :['점 넷. 11분마다. 방위 212도, 거리 약 38킬로미터.','안테나가 망가져서 대답은 못 해요. 듣기만 할 수 있습니다.','지상에서 오는 신호예요. 다시 말씀드려도 믿기지 않네요.']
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
 let allow=null
 function aim(){
  ray.setFromCamera(center,camera)
  let best=null,dist=reach
  for(const o of items){
   if(allow&&!allow(o.it))continue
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
 // filter(it): 지금 장에서 다룰 대상만 조준·강조 (없으면 전부)
 function update(dt,{goalKey,enabled=true,filter=null}={}){
  time+=dt;allow=filter
  if((boxTime-=dt)<=0){boxTime=.5;for(const o of items)if(!o.poke)o.box.setFromObject(o.it.object3D)}
  camera.updateMatrixWorld()
  const f=enabled?aim():null
  focused=f?.it||null
  for(const o of items){
   const hover=o===f,goal=enabled&&o.it.key===goalKey&&(!allow||allow(o.it))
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
