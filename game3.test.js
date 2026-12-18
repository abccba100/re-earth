import test from 'node:test'
import assert from 'node:assert/strict'
import {startAt,toChapter3,restore3,chapterOf3,goal3,act3,applyPower,tick3,travel,readPlate,platesRead,treeGrowth,load,spare,allOn,forgotten,endText3,o2,steps3,TREE,NEED,SURGE_T} from './game3.js'
import {restore2} from './game2.js'

const fresh=()=>startAt(3)
// 단계 key 대상에 행동(목표가 맞을 때만)
const go=(s,t=s.elapsed)=>{const [k]=goal3(s,t);return act3(s,k,t)}
// 배전반 단계까지 진행
function toPanel(){const s=fresh();for(let i=0;i<5;i++)assert.ok(go(s));assert.equal(goal3(s,s.elapsed)[2],'power');return s}

test('장 선택 시작 상태: 2·3장이 저장 검사를 통과한다',()=>{
 const s2=startAt(2),s3=fresh()
 assert.equal(chapterOf3(s2),2);assert.equal(chapterOf3(s3),3)
 assert.equal(restore2(JSON.stringify(s2)).chapter,2)
 assert.ok(restore2(JSON.stringify({...s3,version:2,chapter:2,c3:undefined})).c2.done)
 assert.deepEqual(restore3(JSON.stringify(s3)).c3,s3.c3)
})

test('2장 미완료 저장은 3장으로 넘어가지 않는다',()=>{
 const s2=startAt(2)
 assert.equal(toChapter3(s2),undefined)
 assert.equal(toChapter3(null),undefined)
})

test('전력: 시작은 100 W 가득, 여유 0',()=>{
 assert.equal(load(allOn()),100);assert.equal(spare(allOn()),0)
 assert.equal(spare({...allOn(),cap7:false,lamps:15}),27)
})

test('해치를 열면 통로로, 해치로 다시 오갈 수 있다',()=>{
 const s=fresh()
 assert.equal(travel(s),undefined,'열기 전에는 못 간다')
 assert.ok(go(s));assert.equal(s.c3.zone,'corridor')
 assert.equal(travel(s),'workroom');assert.equal(travel(s),'corridor')
})

test('틀린 대상에는 반응하지 않는다',()=>{
 const s=fresh()
 assert.equal(act3(s,'panel',0),undefined);assert.equal(s.c3.step,0)
})

test('배전반: 28 W 미만이면 적용 안 됨, act3로는 넘어가지 않음',()=>{
 const s=toPanel()
 assert.equal(act3(s,'panel',s.elapsed),undefined)
 assert.equal(applyPower(s,{...allOn(),cap7:false,lamps:15},s.elapsed),undefined)
 assert.equal(s.c3.power,false)
 const line=applyPower(s,{...allOn(),cap7:false,lamps:15,hall:false},s.elapsed)
 assert.match(line,/캡슐/);assert.equal(s.c3.power,true);assert.equal(s.c3.step,6)
})

test('배전반: 기억을 끄면 대사가 바뀌고 되살릴 수 없다',()=>{
 const s=toPanel()
 const line=applyPower(s,{...allOn(),cap7:false,hall:false,memB:false},s.elapsed)
 assert.match(line,/기억 장치 B/)
 assert.deepEqual(forgotten(s.c3),['memB'])
 // 이후 단계에서 memB를 다시 켜려는 배선은 거부
 for(let i=0;i<2;i++)go(s)
 const t=s.elapsed
 assert.equal(goal3(s,t)[2],'gen')
 assert.ok(go(s));assert.equal(s.c3.surge,'on')
 assert.equal(applyPower(s,{...s.c3.circuits,memB:true,lamps:0},t),undefined)
})

test('기동 전류: 여유 36 W 이상이면 자동 통과',()=>{
 const s=toPanel()
 applyPower(s,{...allOn(),cap7:false,lamps:0},s.elapsed) // 여유 42
 go(s);go(s)
 const line=go(s)
 assert.match(line,/예비 전력/);assert.equal(s.c3.gen,true);assert.equal(s.c3.surge,'over')
})

test('기동 전류: 20초 안에 8 W 더 끄면 통과, 늦으면 발생기를 다시',()=>{
 const s=toPanel()
 applyPower(s,{...allOn(),cap7:false,lamps:15,hall:false},s.elapsed) // 여유 35
 go(s);go(s)
 assert.match(go(s),/기동 전류/)
 assert.equal(goal3(s,s.elapsed)[2],'surge')
 // 시간 초과
 const ev=tick3(s,s.elapsed,SURGE_T+.1)
 assert.equal(ev[0].type,'surgeFail');assert.equal(s.c3.surge,'none');assert.equal(s.c3.genFails,1)
 assert.equal(goal3(s,s.elapsed)[2],'gen')
 // 다시: 이번엔 기억 C를 꺼서 버팀
 go(s);tick3(s,s.elapsed,5)
 assert.equal(applyPower(s,{...s.c3.circuits,memC:true},s.elapsed),undefined,'아무것도 안 끄면 거부')
 const line=applyPower(s,{...s.c3.circuits,memC:false},s.elapsed)
 assert.match(line,/기억 장치 C/);assert.equal(s.c3.gen,true);assert.equal(s.c3.step,9)
})

test('끝까지: 파종 → 서류 → 성장 기다림 → 본잎 → 기밀문',()=>{
 const s=toPanel()
 applyPower(s,{...allOn(),cap7:false,lamps:0},s.elapsed)
 for(let i=0;i<4;i++)assert.ok(go(s))
 assert.equal(s.c3.germ,s.elapsed)
 assert.ok(go(s)) // order
 assert.equal(goal3(s,s.elapsed)[0],'nursery');assert.equal(goal3(s,s.elapsed)[2],undefined)
 assert.equal(act3(s,'nursery',s.elapsed),undefined)
 s.elapsed+=TREE
 assert.equal(treeGrowth(s.c3,s.elapsed),1)
 assert.match(go(s),/저는/)
 assert.ok(go(s));assert.equal(s.c3.done,true)
 assert.match(endText3(s,s.elapsed),/전부 기억/)
 assert.equal(o2(s,s.elapsed),81)
 // 저장·복원 유지
 assert.deepEqual(restore3(JSON.stringify(s)).c3,s.c3)
})

test('기억을 끄면 장 끝 문장도 바뀐다',()=>{
 const s=toPanel()
 applyPower(s,{...allOn(),cap7:false,hall:false,memA:false},s.elapsed)
 assert.match(endText3(s,s.elapsed),/주파수/)
})

test('이름판: 07 제외 11개, 한 번씩만 센다',()=>{
 const s=fresh()
 assert.equal(readPlate(s,'07'),false)
 assert.equal(readPlate(s,'01'),true);assert.equal(readPlate(s,'01'),false)
 assert.equal(platesRead(s.c3),1)
})

test('저장: 잘못된 c3는 3장 처음으로, 기동 전류 중 저장은 사건 전으로',()=>{
 const s=fresh()
 const bad=restore3(JSON.stringify({...s,c3:{...s.c3,step:5}}))
 assert.equal(bad.chapter,3);assert.equal(bad.c3.step,0)
 const p=toPanel()
 applyPower(p,{...allOn(),cap7:false,lamps:15,hall:false},p.elapsed);go(p);go(p);go(p)
 const r=restore3(JSON.stringify(p))
 assert.equal(r.c3.surge,'none');assert.equal(r.c3.step,8)
 // 회로를 몰래 켠 저장은 거부
 const q=toPanel();applyPower(q,{...allOn(),cap7:false,lamps:0},q.elapsed)
 assert.equal(restore3(JSON.stringify({...q,c3:{...q.c3,circuits:allOn()}})).c3.step,0)
})

test('옛 저장(1·2장)은 그대로 읽는다',()=>{
 assert.equal(restore3(JSON.stringify(startAt(2))).chapter,2)
 assert.equal(restore3('').chapter,1)
 assert.equal(steps3.length,13);assert.equal(NEED,28)
})
