// 소리 견본실(sound-lab.js)의 순수 함수: 앞 무음 자르기, 크기 맞추기, 고르기 결과 JSON
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyse,normGain,resultJson,CATS,SPACES} from '../sound-lab.js'

test('앞 무음을 찾아 10 ms 앞에서 시작한다',()=>{
 const sr=1000,d=new Float32Array(3000)
 for(let i=500;i<1500;i++)d[i]=.5*(i%2?1:-1)
 const a=analyse(d,sr)
 assert.ok(Math.abs(a.start-.49)<.002,'시작 '+a.start)
 assert.ok(a.end>1.49&&a.end<1.7,'끝 '+a.end)
 assert.ok(Math.abs(a.rms-.5)<.03,'rms '+a.rms)
})
test('크기 맞추기: 목표 RMS로, 봉우리는 0 dBFS를 넘지 않게',()=>{
 assert.equal(normGain({rms:.05,peak:.2}),2)
 assert.equal(normGain({rms:.01,peak:.5}),2)
 assert.equal(normGain({rms:0,peak:0}),1)
})
test('무음 파일은 그대로',()=>{
 assert.equal(analyse(new Float32Array(100),1000).rms,0)
})
test('결과 JSON: 종류별 id와 메모',()=>{
 const st={picks:{834029:'use',149232:'hold',637583:'use',406197:'drop'},notes:{door:'닫기는 더 둔하게'}}
 const r=resultJson(CATS,st)
 assert.deepEqual(r.쓰기,{'발소리 · 철판 격자':['fs_834029'],'녹슨 철문':['fs_637583']})
 assert.deepEqual(r.보류,{'발소리 · 콘크리트':['fs_149232']})
 assert.deepEqual(r.빼기,{'녹슨 철문':['fs_406197']})
 assert.deepEqual(r.메모,{'녹슨 철문':'닫기는 더 둔하게'})
})
test('후보 22개, 중복 없음, 잔향 공간 여섯 곳',()=>{
 const ids=CATS.flatMap(c=>c.items.map(i=>i.id))
 assert.equal(ids.length,22)
 assert.equal(new Set(ids).size,22)
 assert.equal(Object.values(SPACES).filter(s=>s.rt).length,6)
 for(const c of CATS)assert.ok(SPACES[c.space],c.key)
})
