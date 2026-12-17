import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,act,goal,growth,restore} from './game.js'

const ORDER=['pod','pot','pot','tap','pot','desk','panel','pot','left','right','door']
const FLAGS=['seeds','soil','seed','can','water','fuse','power','harvest','left','right','done']
const GROW=300

// 지정한 단계까지 진행한 새 상태를 만든다. 전력 연결 시각(powerAt)과 수확 가능 시각을 통제한다.
function playTo(step,powerAt=10){
 const s=start()
 for(let i=0;i<step;i++){
  const t=i<6?powerAt:i===6?powerAt:powerAt+GROW
  assert.ok(act(s,ORDER[i],t),'단계 '+i+' 진행 실패')
 }
 return s
}
const roundTrip=s=>restore(JSON.stringify(s))

test('모든 단계는 정해진 순서로 하나씩만 진행되고 대사를 돌려준다',()=>{
 const s=start()
 for(let i=0;i<11;i++){
  assert.equal(s.step,i)
  assert.equal(goal(s,10+GROW)[0],ORDER[i])
  const line=act(s,ORDER[i],i<7?10:10+GROW)
  assert.equal(typeof line,'string')
  assert.ok(line.length>0)
  assert.equal(s.step,i+1)
  assert.equal(s[FLAGS[i]],true)
  // 다음 단계 이후의 플래그는 아직 없어야 한다
  for(const f of FLAGS.slice(i+1))assert.ok(!s[f],f+' 플래그가 일찍 켜짐')
 }
 assert.equal(s.done,true)
})

test('잘못된 대상은 어느 단계에서도 상태를 바꾸지 않는다',()=>{
 for(let step=0;step<11;step++){
  const s=playTo(step)
  const before=JSON.stringify(s)
  for(const key of ['pod','pot','tap','desk','panel','left','right','door','nope',undefined,null,'']){
   if(key===ORDER[step])continue
   assert.equal(act(s,key,10+GROW*2),undefined,'단계 '+step+' / '+key)
  }
  assert.equal(JSON.stringify(s),before)
 }
})

test('완료 상태에서는 어떤 상호작용도 상태를 바꾸지 않는다',()=>{
 const s=playTo(11)
 const before=JSON.stringify(s)
 assert.deepEqual(goal(s,0),['door','온실 살펴보기'])
 for(const key of [...ORDER,'x'])assert.equal(act(s,key,99999),undefined)
 assert.equal(JSON.stringify(s),before)
})

test('성장은 0~1로 제한되고 경계 시각이 정확하다',()=>{
 const s={power:true,planted:100}
 assert.equal(growth(s,0),0)            // 심기 전(시계 역행)
 assert.equal(growth(s,100),0)
 assert.equal(growth(s,250),.5)
 assert.equal(growth(s,100+GROW-.001)<1,true)
 assert.equal(growth(s,100+GROW),1)
 assert.equal(growth(s,1e9),1)
 assert.equal(growth({power:false,planted:0},1e9),0)
 assert.equal(growth(start(),1e9),0)
})

test('성장이 끝나기 직전에는 수확할 수 없고 끝나는 순간 수확된다',()=>{
 const s=playTo(7,1234.5)   // planted=1234.5
 assert.equal(s.planted,1234.5)
 for(const t of [0,1234.5,1234.5+GROW-.001]){
  assert.deepEqual(goal(s,t),['pot','식물 관찰 · 시간 보내기'])
  assert.equal(act(s,'pot',t),undefined)
  assert.ok(!s.harvest)
  assert.equal(s.step,7)
 }
 assert.equal(goal(s,1234.5+GROW)[2],'harvest')
 assert.ok(act(s,'pot',1234.5+GROW))
 assert.equal(s.harvest,true)
 assert.equal(s.step,8)
})

test('관찰 단계에서 다른 대상을 눌러도 성장 완료 전에는 진행되지 않는다',()=>{
 const s=playTo(7)
 for(const key of ['left','right','door','panel'])assert.equal(act(s,key,10+GROW*5),undefined)
 assert.equal(s.step,7)
})

test('전력 연결 시각이 성장 시작점으로 기록된다',()=>{
 const s=playTo(6,0)
 assert.ok(!s.power&&s.planted===undefined)
 act(s,'panel',777)
 assert.equal(s.planted,777)
 assert.equal(growth(s,777),0)
 assert.equal(growth(s,777+GROW/2),.5)
})

test('모든 단계의 저장·복원이 동일한 상태를 돌려준다',()=>{
 for(let step=0;step<=11;step++){
  const s=playTo(step)
  s.elapsed=step>=7?10+GROW:10
  assert.deepEqual(roundTrip(s),s,'step '+step)
 }
})

test('복원 후 성장은 저장된 시각에서 이어지고 같은 시간에 끝난다',()=>{
 const s=playTo(7,50)
 s.elapsed=50+100
 const r=roundTrip(s)
 assert.ok(Math.abs(growth(r,r.elapsed)-1/3)<1e-9)
 r.elapsed+=GROW-100-.5
 assert.equal(act(r,'pot',r.elapsed),undefined)
 r.elapsed+=.5
 assert.ok(act(r,'pot',r.elapsed))
})

test('전력 직후(planted === elapsed) 저장도 유효하다',()=>{
 const s=playTo(7,42);s.elapsed=42
 assert.deepEqual(roundTrip(s),s)
})

test('손상되었거나 비정상적인 저장 값은 새 게임으로 복구된다',()=>{
 const bad=[
  undefined,null,'','???','null','42','"text"','[]','{}','{"version":1',
  JSON.stringify({version:2,step:0,elapsed:0}),
  JSON.stringify({step:0,elapsed:0}),
  JSON.stringify({version:1,step:-1,elapsed:0}),
  JSON.stringify({version:1,step:12,elapsed:0}),
  JSON.stringify({version:1,step:1.5,elapsed:0}),
  JSON.stringify({version:1,step:'0',elapsed:0}),
  JSON.stringify({version:1,step:0,elapsed:-1}),
  JSON.stringify({version:1,step:0,elapsed:'5'}),
  JSON.stringify({version:1,step:0,elapsed:null}),
  JSON.stringify({version:1,step:0}),
  '{"version":1,"step":0,"elapsed":1e999}'
 ]
 for(const raw of bad)assert.deepEqual(restore(raw),start(),String(raw))
})

test('플래그와 단계가 어긋난 저장은 거부된다',()=>{
 for(let step=1;step<=11;step++){
  const base=playTo(step);base.elapsed=10+GROW
  // 이미 끝난 단계의 플래그 제거
  const missing={...base};delete missing[FLAGS[step-1]]
  assert.deepEqual(restore(JSON.stringify(missing)),start(),'missing '+FLAGS[step-1])
  // 아직 하지 않은 단계의 플래그 선점
  if(step<11){
   const early={...base,[FLAGS[step]]:true}
   assert.deepEqual(restore(JSON.stringify(early)),start(),'early '+FLAGS[step])
  }
 }
 for(const step of [7,11])assert.deepEqual(restore(JSON.stringify({version:1,step,elapsed:3})),start())
})

test('전력이 켜진 저장은 심은 시각이 유효해야 한다',()=>{
 const s=playTo(7,100)
 for(const patch of [{elapsed:99},{planted:undefined},{planted:null},{planted:'100'},{planted:101,elapsed:100}]){
  const raw=JSON.stringify({...s,elapsed:150,...patch})
  assert.deepEqual(restore(raw),start(),JSON.stringify(patch))
 }
})

test('복구된 새 게임은 끝까지 다시 플레이할 수 있다',()=>{
 let s=restore('{broken')
 for(let i=0;i<11;i++)assert.ok(act(s,ORDER[i],i<7?5:5+GROW),'step '+i)
 assert.equal(s.done,true)
})

test('start()는 호출마다 독립된 상태를 만든다',()=>{
 const a=start(),b=start()
 act(a,'pod',1)
 assert.notEqual(a,b)
 assert.deepEqual(b,{version:1,step:0,elapsed:0})
 const r=restore('bad')
 r.step=5
 assert.equal(start().step,0)
})

test('나중 시각으로 호출한 act가 이전 단계를 건너뛰게 하지 못한다',()=>{
 const s=start()
 assert.equal(act(s,'door',1e9),undefined)
 assert.equal(act(s,'pot',1e9),undefined)
 assert.equal(s.step,0)
 act(s,'pod',1e9)
 assert.equal(s.step,1)
})

test('조작된 저장: 음수 planted는 성장 대기를 건너뛰게 해선 안 된다',()=>{
 const s=playTo(7,100)
 const r=restore(JSON.stringify({...s,planted:-1e6,elapsed:150}))
 assert.ok(growth(r,r.elapsed)<1)
})

test('조작된 저장: 불리언이 아닌 플래그 값은 정규화되거나 거부되어야 한다',()=>{
 const s=playTo(1);s.seeds='yes'
 const r=restore(JSON.stringify(s))
 assert.ok(r.seeds===true||r.step===0)
})
