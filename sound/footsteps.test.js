// 발소리 순수 함수 시험: 걸음 간격, 재질 표, 한 걸음 값
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stepInterval,WALK_S,RUN_S,MATERIALS,MATERIAL_NAMES,materialParams,stepParams} from './footsteps.js'
import {mulberry32} from './noise.js'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)

test('걸음 간격: 걷기 0.52 s, 달리기 0.34 s, 허기면 느리게',()=>{
 assert.equal(WALK_S,.52);assert.equal(RUN_S,.34)
 near(stepInterval({}),.52)
 near(stepInterval(),.52)
 near(stepInterval({run:true}),.34)
 assert.ok(stepInterval({hungry:true})>.52)
 assert.ok(stepInterval({run:true,hungry:true})>.34)
 assert.ok(stepInterval({run:true,hungry:true})<stepInterval({hungry:true}))
})

test('재질 넷, 모르는 재질은 콘크리트, 복사본',()=>{
 assert.deepEqual(MATERIAL_NAMES,['grate','concrete','wet','soil'])
 for(const m of MATERIAL_NAMES)assert.ok(MATERIALS[m])
 assert.deepEqual(materialParams('얼음'),materialParams('concrete'))
 const g=materialParams('grate');g.ring.length=0
 assert.equal(materialParams('grate').ring.length,3)
})

test('재질 성격: 철판만 울리고, 젖은 바닥만 물, 흙이 알갱이가 가장 많다, 고무창이라 높은 닿음 없음',()=>{
 assert.ok(MATERIALS.grate.ring.length>0)
 for(const m of ['concrete','wet','soil'])assert.equal(MATERIALS[m].ring.length,0)
 assert.ok(MATERIALS.wet.splash);for(const m of ['grate','concrete','soil'])assert.equal(MATERIALS[m].splash,null)
 assert.equal(Math.max(...MATERIAL_NAMES.map(m=>MATERIALS[m].grit?.count||0)),MATERIALS.soil.grit.count)
 // 무게 있는 발: 뒤꿈치 저음은 120 Hz 아래, 고무창 닿음은 1.2 kHz 아래
 for(const m of MATERIAL_NAMES){assert.ok(MATERIALS[m].thumpHz<120);assert.ok(MATERIALS[m].soleHz<1200)}
})

test('한 걸음 값: 걸음마다 다르고, 같은 rng면 같다',()=>{
 const a=stepParams({material:'grate'},mulberry32(1)),b=stepParams({material:'grate'},mulberry32(1)),c=stepParams({material:'grate'},mulberry32(2))
 assert.deepEqual(a,b)
 assert.notEqual(a.thumpHz,c.thumpHz)
 const r=mulberry32(9)
 for(let i=0;i<200;i++){
  const p=stepParams({material:'concrete'},r)
  assert.ok(p.thumpHz>=104*.92-1e-9&&p.thumpHz<=104*1.08+1e-9)
  assert.ok(p.gain>=.88-1e-9&&p.gain<=1.12+1e-9)
  assert.equal(p.drag,null);assert.equal(p.delay,0)
 }
})

test('달리기는 크고 앞꿈치가 빨리, 허기는 끌고 늦게',()=>{
 const avg=(o,k)=>{const r=mulberry32(4);let s=0;for(let i=0;i<300;i++)s+=stepParams(o,r)[k];return s/300}
 assert.ok(avg({run:true},'gain')>avg({},'gain'))
 assert.ok(avg({run:true},'toeDelay')<avg({},'toeDelay'))
 assert.ok(avg({hungry:true},'toeDelay')>avg({},'toeDelay'))
 const h=stepParams({hungry:true,material:'soil'},mulberry32(3))
 assert.ok(h.drag&&h.drag.len>0&&h.delay>0)
 assert.equal(stepParams({material:'뭐'},mulberry32(3)).material,'concrete')
})
