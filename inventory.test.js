import test from 'node:test'
import assert from 'node:assert/strict'
import {start,act} from './game.js'
import {inventory} from './inventory.js'

const IDS=['seed','soil','water','fuse','tomato']
const HANGUL=/[가-힣]/
const count=(s,id)=>inventory(s).find(i=>i.id===id)?.count

// 단계를 순서대로 진행한다. 시각은 고정값이라 결과가 항상 같다.
const play=(keys,t=0,s=start())=>{for(const k of keys)assert.ok(act(s,k,t),`${k} 단계가 진행되어야 한다`);return s}
const PLANT_AT=['pod','pot','pot','tap','pot','desk','panel']
const HARVEST_T=300 // 점등 시각 0 + 성장 시간 300초

test('inventory는 항상 정해진 id 순서의 항목 배열을 돌려준다',()=>{
 const s=start()
 for(const state of [s,play(['pod'],0,start()),play(PLANT_AT)]){
  const items=inventory(state)
  assert.ok(Array.isArray(items))
  assert.deepEqual(items.map(i=>i.id),IDS)
 }
})

test('각 항목은 id,name,count,unit,description,status를 갖고 글은 한국어다',()=>{
 for(const item of inventory(start())){
  assert.deepEqual(Object.keys(item).sort(),['count','description','id','name','status','unit'])
  assert.ok(Number.isInteger(item.count)&&item.count>=0,`${item.id} count`)
  for(const k of ['name','unit','description','status']){
   assert.equal(typeof item[k],'string',`${item.id}.${k}`)
   assert.match(item[k],HANGUL,`${item.id}.${k}는 한국어여야 한다`)
  }
 }
})

test('처음에는 씨앗이 0개다',()=>{
 assert.equal(count(start(),'seed'),0)
})

test('동면 캡슐에서 회수하면 씨앗이 3개다',()=>{
 assert.equal(count(play(['pod']),'seed'),3)
})

test('씨앗을 심으면 씨앗이 2개로 줄어든다',()=>{
 assert.equal(count(play(['pod','pot','pot']),'seed'),2)
})

test('수확하면 토마토가 생긴다',()=>{
 const s=play(PLANT_AT)
 assert.equal(count(s,'tomato'),0)
 act(s,'pot',HARVEST_T)
 assert.ok(s.harvest)
 assert.ok(count(s,'tomato')>=1)
})

test('수확하면 씨앗이 2개 늘고, 양쪽 화분에 모두 심으면 2개가 남는다',()=>{
 const s=play(PLANT_AT)
 act(s,'pot',HARVEST_T)
 assert.equal(count(s,'seed'),4)
 play(['left','right'],HARVEST_T,s)
 assert.equal(count(s,'seed'),2)
})

test('inventory는 상태를 바꾸지 않는다',()=>{
 const s=play(PLANT_AT)
 const before=JSON.stringify(s)
 inventory(s)
 assert.equal(JSON.stringify(s),before)
})
