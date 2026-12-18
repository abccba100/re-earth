// 소리 묶음 입구: main.js(Task 13)는 여기 하나만 가져다 쓴다.
//  engine 버스·음량·더킹·먹먹함·재생 / space 위치 소리·듣는 사람 / reverb 구역 잔향 / ambience 환경음 층 / footsteps 발소리
// 구역이 바뀌면 setZone(구역) 하나로 잔향·환경음·막힘 판단이 함께 바뀐다.
import * as engineMod from './engine.js'
import {space,install} from './space.js'
import {ambience} from './ambience.js'
export * from './engine.js'
export {space,install,setListener,setListenerZone,getListenerZone,place,corridorSubZone,isOccluded} from './space.js'
export {ZONES,irParams,impulseData,irData,warmIR,crossfadeGains,createReverb} from './reverb.js'
export {playSample,preload,isLoaded,bufferOf,SAMPLE_MAP} from './samples.js'
export {ambience,createAmbience,ZONE_LAYERS,STORM_EXPOSURE,NIGHT_DB} from './ambience.js'
export {footsteps,stepInterval,stepParams,stepSynth,materialParams,MATERIALS} from './footsteps.js'

import {preload} from './samples.js'
import {warmIR} from './reverb.js'
// 위치 소리 고리를 엔진에 건다(가져오기만 해도 걸린다)
install()
// 소리가 풀리면 녹음 조각(약 1 MB)을 모두 불러오고, 구역 잔향을 한가할 때 미리 계산한다
engineMod.onUnlock(()=>{preload();const c=engineMod.context();if(c)warmIR(c.sampleRate)})

// 듣는 사람이 다른 구역으로 들어갔을 때
export function setZone(zone){
 space.setListenerZone(zone)
 ambience.setZone(zone)
}
export const sound={engine:engineMod.engine,space,ambience,setZone}
export default sound
