// 3D 위치 소리: engine.play(...,{at})로 온 소리를 HRTF 패너에 태우고,
// 듣는 사람과 다른 구역(벽 너머)이면 저역만 남긴다. 위치 소리는 지금 구역 잔향으로도 조금 보낸다.
// 게임은 매 프레임 setListener(위치, 앞 방향)를 부르고, 구역이 바뀌면 setListenerZone(구역).
// 위쪽 순수 함수(거리 설정·막힘 주파수·통로 안 세부 구역)는 sound/space.test.js로 확인한다.
import * as E from './engine.js'
import {createReverb} from './reverb.js'

export const OPEN_HZ=20000
export const OCCLUDED_HZ=650
export const OCCLUDED_DB=-7
// 패너 거리 설정: 벙커 방은 좁으므로 1.2 m 안은 그대로, 그 밖은 빠르게 줄인다.
export const PANNER={panningModel:'HRTF',distanceModel:'inverse',refDistance:1.2,maxDistance:30,rolloffFactor:1.4,coneInnerAngle:360,coneOuterAngle:360,coneOuterGain:1}
// 위치 소리를 잔향으로 보내는 크기(가까운 벽에 부딪혀 돌아오는 몫)
export const SEND=.55

// 막혔는지: at.occluded가 있으면 그대로, 없으면 at.zone과 듣는 사람 구역이 다를 때
export function isOccluded(at,listenerZone){
 if(!at)return false
 if(typeof at.occluded==='boolean')return at.occluded
 return !!(at.zone&&listenerZone&&at.zone!==listenerZone)
}
// 막힘 → 저역 통과 주파수와 크기
export function occlusion(occluded){
 return occluded?{hz:OCCLUDED_HZ,gain:10**(OCCLUDED_DB/20)}:{hz:OPEN_HZ,gain:1}
}
// 3장 공간(chapter3-scene.js 지역 좌표) 안에서 통로·동면실·생명 유지실 가르기.
// 동면실 x −7.1~−1.3, z −11.5~−2.5 / 생명 유지실 x −7.1~−1.3, z −20.9~−13.7 / 그 밖은 중앙 통로
export function corridorSubZone({x,z}){
 if(x<-1.2&&z<=-2.4&&z>=-11.6)return 'cryo'
 if(x<-1.2&&z<-13.4)return 'life'
 return 'corridor'
}

// ── 브라우저 쪽 ──
let reverb=null,rctx=null,listenerZone=null
// 지금 문맥의 잔향(효과 버스로 나감). 문맥이 없으면 null.
export function getReverb(){
 const ctx=E.context()
 if(!ctx)return null
 if(rctx!==ctx){rctx=ctx;reverb=createReverb(ctx,E.bus('sfx'));reverb.setZone(listenerZone||'workroom',0)}
 return reverb
}

const setP=(p,v,t)=>p.setTargetAtTime(v,t,.015)
function placePanner(ctx,panner,at){
 const t=ctx.currentTime
 if(panner.positionX){setP(panner.positionX,at.x||0,t);setP(panner.positionY,at.y||0,t);setP(panner.positionZ,at.z||0,t)}
 else panner.setPosition(at.x||0,at.y||0,at.z||0)
}

// 위치 처리 마디 한 벌: 입력 → 패너 → 막힘 저역 통과 → dest, 패너 → 잔향 보내기
export function chain(ctx,at,dest,{send=SEND,rev=getReverb()}={}){
 const input=ctx.createGain()
 const panner=ctx.createPanner()
 Object.assign(panner,PANNER)
 placePanner(ctx,panner,at)
 const occ=occlusion(isOccluded(at,listenerZone))
 const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.Q.value=.5;lp.frequency.value=occ.hz
 const og=ctx.createGain();og.gain.value=occ.gain
 input.connect(panner).connect(lp).connect(og).connect(dest)
 if(rev&&send>0){const s=ctx.createGain();s.gain.value=send*(occ.gain);og.connect(s).connect(rev.input)}
 return {input,panner,lp,og,
  move(a){placePanner(ctx,panner,a);this.occlude(isOccluded(a,listenerZone))},
  occlude(on){const o=occlusion(on),t=ctx.currentTime;lp.frequency.setTargetAtTime(o.hz,t,.12);og.gain.setTargetAtTime(o.gain,t,.12)},
  dispose(){try{input.disconnect();og.disconnect()}catch{}}}
}

// 엔진 고리: fn(ctx, at, dest) → 위치 처리 입력 마디
export function spatialize(ctx,at,dest){return chain(ctx,at,dest).input}
let installed=false
export function install(){if(!installed){E.setSpatializer(spatialize);installed=true}}

// 계속 도는 소리(발생기·환풍기 등)를 한 자리에 붙인다. 소리를 input에 연결하고, 움직이면 move(at).
export function place(at,{bus='amb'}={}){
 if(!E.ready())return null
 return chain(E.context(),at,E.bus(bus))
}

// 듣는 사람: position {x,y,z}, forward {x,y,z}(카메라가 보는 방향), up 기본 위쪽
const lastL={x:NaN,y:0,z:0,fx:0,fy:0,fz:0}
export function setListener(position,forward,up={x:0,y:1,z:0}){
 const ctx=E.context()
 if(!ctx||!position)return
 const L=ctx.listener,t=ctx.currentTime
 const f=forward||{x:0,y:0,z:-1}
 // 위치 0.02 m 미만·방향 거의 그대로면 건너뛴다(매 프레임 불러도 자동화 이벤트가 쌓이지 않게)
 const moved=Math.hypot(position.x-lastL.x,position.y-lastL.y,position.z-lastL.z)
 const turned=Math.hypot(f.x-lastL.fx,f.y-lastL.fy,f.z-lastL.fz)
 if(moved<.02&&turned<.01)return
 Object.assign(lastL,{x:position.x,y:position.y,z:position.z,fx:f.x,fy:f.y,fz:f.z})
 if(L.positionX){
  setP(L.positionX,position.x,t);setP(L.positionY,position.y,t);setP(L.positionZ,position.z,t)
  setP(L.forwardX,f.x,t);setP(L.forwardY,f.y,t);setP(L.forwardZ,f.z,t)
  setP(L.upX,up.x,t);setP(L.upY,up.y,t);setP(L.upZ,up.z,t)
 }else{
  L.setPosition(position.x,position.y,position.z)
  L.setOrientation(f.x,f.y,f.z,up.x,up.y,up.z)
 }
}
// 듣는 사람 구역: 잔향을 1초에 걸쳐 바꾸고, 이후 위치 소리의 막힘 판단에 쓴다.
export function setListenerZone(zone){
 listenerZone=zone
 getReverb()?.setZone(zone)
}
export const getListenerZone=()=>listenerZone

export const space={install,spatialize,place,setListener,setListenerZone,getListenerZone,getReverb,isOccluded,occlusion,corridorSubZone}
export default space
