// 소리 엔진의 섞기 규칙(순수 함수)만 시험한다. 노드에는 WebAudio가 없으므로 엔진 본체는 브라우저에서 확인.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BUSES,dbToGain,gainToDb,duckGain,vary,pickSteals,pruneVoices,volumesFrom,MUFFLE_HZ,OPEN_HZ,LIMITER_TRIM} from './engine.js'

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)

test('버스 다섯 개',()=>{
 assert.deepEqual(BUSES,['sfx','amb','music','ui','evo'])
})

test('dB ↔ 크기 변환',()=>{
 near(dbToGain(0),1)
 near(dbToGain(-6),.501187,1e-5)
 near(dbToGain(-20),.1)
 near(gainToDb(1),0)
 near(gainToDb(.1),-20)
 near(gainToDb(dbToGain(-3)),-3)
 // 0은 -∞ 대신 아주 작은 값으로
 assert.ok(Number.isFinite(gainToDb(0))&&gainToDb(0)<=-100)
})

test('더킹 목표: 켜면 db만큼, 끄면 1',()=>{
 near(duckGain(true),dbToGain(-6))
 near(duckGain(true,-12),dbToGain(-12))
 assert.equal(duckGain(false),1)
 assert.equal(duckGain(false,-12),1)
 // 양수 dB는 더킹이 아니므로 1로 묶는다
 assert.equal(duckGain(true,4),1)
})

test('변주: 주입한 난수로 높이·크기가 정해진다',()=>{
 // rng 0.5 → 변화 없음
 const mid=vary({gain:.8,pitchVar:.06,gainVar:.1},()=>.5)
 near(mid.rate,1);near(mid.gain,.8)
 // rng 0 → 최저, 1에 가까우면 최고
 const lo=vary({gain:1,pitchVar:.06,gainVar:.1},()=>0)
 near(lo.rate,.94);near(lo.gain,.9)
 const hi=vary({gain:1,pitchVar:.06,gainVar:.1},()=>1)
 near(hi.rate,1.06);near(hi.gain,1.1)
 // 높이와 크기는 서로 다른 난수를 쓴다
 const seq=[0,1];let i=0
 const mix=vary({gain:1,pitchVar:.06,gainVar:.1},()=>seq[i++])
 near(mix.rate,.94);near(mix.gain,1.1)
})

test('변주: 기본값과 경계',()=>{
 const d=vary({},()=>0)
 near(d.rate,.94);near(d.gain,.9)
 // 변주 0이면 그대로
 const z=vary({gain:.5,pitchVar:0,gainVar:0},()=>0)
 near(z.rate,1);near(z.gain,.5)
 // 크기는 음수가 되지 않는다
 assert.ok(vary({gain:.1,gainVar:2},()=>0).gain>=0)
 // 높이 배율은 너무 낮아지지 않는다
 assert.ok(vary({pitchVar:5},()=>0).rate>=.25)
})

test('동시 발음 제한: 자리가 있으면 뺏지 않는다',()=>{
 assert.deepEqual(pickSteals([],4),[])
 assert.deepEqual(pickSteals([{t:1},{t:2},{t:3}],4),[])
})

test('동시 발음 제한: 꽉 차면 가장 오래된 소리를 뺏는다',()=>{
 assert.deepEqual(pickSteals([{t:3},{t:1},{t:2},{t:4}],4),[1])
 assert.deepEqual(pickSteals([{t:5}],1),[0])
 // 제한이 0 이하이거나 없으면 1로 본다
 assert.deepEqual(pickSteals([{t:5},{t:2}],0),[1,0])
})

test('동시 발음 제한: 제한이 줄었으면 제한 아래로 내려갈 때까지 오래된 것부터',()=>{
 // 6개가 울리는데 제한 2 → 새 소리 자리까지 5개를 끊는다
 const v=[{t:6},{t:1},{t:5},{t:2},{t:4},{t:3}]
 assert.deepEqual(pickSteals(v,2),[1,3,5,4,2])
 // 같은 시각이면 앞 번호부터
 assert.deepEqual(pickSteals([{t:1},{t:1},{t:1}],2),[0,1])
})

test('리미터 보정: +1.71 dB 보정 이득을 되돌린다',()=>{
 near(gainToDb(LIMITER_TRIM),-1.71,.01)
})

test('끝난 소리는 목록에서 빠진다',()=>{
 const v=[{t:0,end:1},{t:0,end:3},{t:2,end:5}]
 assert.deepEqual(pruneVoices(v,2).map(x=>x.end),[3,5])
 assert.deepEqual(pruneVoices(v,10),[])
 // 원본은 그대로
 assert.equal(v.length,3)
})

test('설정 → 버스 음량',()=>{
 assert.deepEqual(volumesFrom({volume:.5,volSfx:.2,volAmb:1,volMusic:0}),{master:.5,sfx:.2,amb:1,music:0})
 // 없는 키는 1, 범위 밖은 잘라낸다
 assert.deepEqual(volumesFrom({volume:2,volSfx:-1}),{master:1,sfx:0,amb:1,music:1})
 assert.deepEqual(volumesFrom(null),{master:1,sfx:1,amb:1,music:1})
 assert.deepEqual(volumesFrom({volume:'x'}),{master:1,sfx:1,amb:1,music:1})
})

test('먹먹함 필터 주파수',()=>{
 assert.equal(MUFFLE_HZ,800)
 assert.ok(OPEN_HZ>=18000)
})
