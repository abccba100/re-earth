// 위치 소리·환경음 순수 함수 시험: 막힘 판단, 통로 안 세부 구역, 환경음 층 표, 밤·폭풍 크기
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isOccluded,occlusion,corridorSubZone,PANNER,OCCLUDED_HZ} from './space.js'
import {ZONE_LAYERS,LAYER_KINDS,STORM_EXPOSURE,nightGain,stormMix,NIGHT_DB} from './ambience.js'
import {ZONES} from './reverb.js'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)

test('막힘: 직접 준 값이 먼저, 없으면 구역 비교',()=>{
 assert.equal(isOccluded(null,'workroom'),false)
 assert.equal(isOccluded({x:0,y:0,z:0},'workroom'),false)
 assert.equal(isOccluded({zone:'greenhouse'},'workroom'),true)
 assert.equal(isOccluded({zone:'workroom'},'workroom'),false)
 assert.equal(isOccluded({zone:'greenhouse',occluded:false},'workroom'),false)
 assert.equal(isOccluded({occluded:true},'workroom'),true)
 assert.equal(isOccluded({zone:'greenhouse'},null),false)
})

test('막히면 저역만, 조금 작게',()=>{
 const o=occlusion(true),c=occlusion(false)
 assert.equal(o.hz,OCCLUDED_HZ);assert.ok(o.hz<1000)
 assert.ok(o.gain<1&&o.gain>0);assert.equal(c.gain,1);assert.ok(c.hz>=20000)
 assert.equal(PANNER.panningModel,'HRTF')
})

test('통로 안: 동면실·생명 유지실·중앙 통로',()=>{
 assert.equal(corridorSubZone({x:-4,z:-7}),'cryo')
 assert.equal(corridorSubZone({x:-4,z:-17}),'life')
 assert.equal(corridorSubZone({x:0,z:-7}),'corridor')
 assert.equal(corridorSubZone({x:0,z:-20}),'corridor')
 assert.equal(corridorSubZone({x:-4,z:-12.5}),'corridor')
})

test('환경음: 구역마다 2~4겹, 아는 종류만, 아주 작게',()=>{
 assert.deepEqual(Object.keys(ZONE_LAYERS).sort(),[...ZONES].sort())
 for(const [z,ls] of Object.entries(ZONE_LAYERS)){
  assert.ok(ls.length>=2&&ls.length<=4,z)
  for(const [k,db] of ls){assert.ok(LAYER_KINDS.includes(k),k);assert.ok(db<=-25,z+' '+k+' '+db)}
  // 같은 구역에 같은 층 두 번 없음
  assert.equal(new Set(ls.map(l=>l[0])).size,ls.length)
 }
})

test('밤 −4 dB',()=>{
 assert.equal(NIGHT_DB,-4)
 near(nightGain(true),10**(-4/20))
 assert.equal(nightGain(false),1)
})

test('폭풍: 0이면 조용, 온실이 가장 크게, 벽 안쪽은 저역만',()=>{
 for(const z of ZONES)assert.ok(STORM_EXPOSURE[z]>=0&&STORM_EXPOSURE[z]<=1,z)
 assert.equal(stormMix(0,'greenhouse').gain,0)
 assert.ok(stormMix(1,'greenhouse').gain>stormMix(1,'workroom').gain)
 assert.ok(stormMix(1,'workroom').gain>stormMix(1,'cryo').gain)
 assert.ok(stormMix(.5,'greenhouse').gain<stormMix(1,'greenhouse').gain)
 assert.ok(stormMix(1,'cryo').hz<2000);assert.ok(stormMix(1,'greenhouse').hz>5000)
 // 범위 밖·이상한 값은 잘림
 assert.equal(stormMix(5,'greenhouse').gain,stormMix(1,'greenhouse').gain)
 assert.equal(stormMix('x','greenhouse').gain,0)
})
