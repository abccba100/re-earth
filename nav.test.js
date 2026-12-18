import test from 'node:test'
import assert from 'node:assert/strict'
import {createNav,WORKROOM_ZONES,PLAYER_RADIUS} from './nav.js'

// 가짜 구역: 작업실 — 해치(동쪽) — 통로 — 동면실 — 생명 유지실(문 조건)
const fake=()=>({
 workroom:{walkable:[{x0:-4,x1:4,z0:-5,z1:5}],blockers:[{x0:-1,x1:1,z0:-1,z1:1}],
  doors:[{id:'hatch',to:'corridor',at:{x:3.6,z:0},arrival:{x:20,z:0,yaw:0}}]},
 corridor:{walkable:[{x0:19,x1:30,z0:-1,z1:1}],
  doors:[{id:'back',to:'workroom',at:{x:19.5,z:0},arrival:{x:3.6,z:0,yaw:1}},
         {id:'cryo',to:'cryo',at:{x:29.5,z:0},arrival:{x:29.5,z:3,yaw:2}}]},
 cryo:{walkable:[{x0:28,x1:31,z0:1,z1:6}],
  doors:[{id:'c-back',to:'corridor',at:{x:29.5,z:1.5},arrival:{x:29.5,z:0,yaw:3}},
         {id:'life',to:'life',at:{x:30,z:5.5},arrival:{x:30,z:8,yaw:4},open:s=>!!s?.lifeopen}]},
 life:{walkable:[{x0:28,x1:32,z0:6,z1:12}]}
})

test('벽을 넘지 못한다 (반경 여유 포함)',()=>{
 const nav=createNav(fake())
 const p=nav.move({x:3,z:0},5,0)
 assert.ok(p.x<=4-PLAYER_RADIUS+1e-9)
 const q=nav.move({x:0,z:-3},0,-9)
 assert.ok(q.z>=-5+PLAYER_RADIUS-1e-9)
})

test('blockers는 통과할 수 없고 막힌 축만 멈춰 미끄러진다',()=>{
 const nav=createNav(fake())
 // 블록 왼쪽 바깥에서 정면 돌진: x는 막히고 z는 미끄러짐
 const p=nav.move({x:-1.4,z:0},1,0.3)
 assert.ok(p.x<=-1-PLAYER_RADIUS+1e-9&&p.x>-1.26) // 경계까지만 다가가 멈춤
 assert.ok(Math.abs(p.z-0.3)<1e-9)             // z는 미끄러짐
 // 어떤 이동도 blocker(반경 포함) 내부로 들어가지 않는다
 let q={x:-3,z:0}
 for(let i=0;i<200;i++){q=nav.move(q,.1,.01)}
 assert.ok(!(q.x>-1&&q.x<1&&q.z>-1&&q.z<1))
})

test('이웃한 구역 사이 이음매는 걸어서 넘을 수 있다 (합집합 walkable)',()=>{
 const nav=createNav({a:{walkable:[{x0:0,x1:2,z0:0,z1:4}]},b:{walkable:[{x0:2,x1:4,z0:0,z1:4}]}})
 const p=nav.move({x:1.5,z:2},1,0)
 assert.ok(p.x>1.5+0.99)
 assert.equal(nav.zoneAt(1,1),'a');assert.equal(nav.zoneAt(3,1),'b');assert.equal(nav.zoneAt(9,9),null)
})

test('경로: 작업실→생명 유지실은 해치·통로·동면실 문을 순서대로 거친다',()=>{
 const nav=createNav(fake())
 const to={x:30,z:9}
 const wp=nav.path({x:-3,z:3},to,{lifeopen:true})
 const xs=wp.map(w=>`${w.x},${w.z}`)
 const idx=['3.6,0','20,0','29.5,0','29.5,3','30,5.5','30,8'].map(k=>xs.indexOf(k))
 assert.ok(idx.every(i=>i>=0),JSON.stringify(xs))
 assert.deepEqual([...idx].sort((a,b)=>a-b),idx)
 assert.deepEqual(wp[wp.length-1],to)
})

test('경로: 닫힌 문은 지나지 않는다 → null, 같은 구역은 직선',()=>{
 const nav=createNav(fake())
 assert.equal(nav.path({x:-3,z:3},{x:30,z:9},{lifeopen:false}),null)
 assert.deepEqual(nav.path({x:-3,z:3},{x:-2,z:4}),[{x:-2,z:4}])
})

test('transition: 맞는 문의 arrival을 돌려주고 없으면 null',()=>{
 const nav=createNav(fake())
 assert.deepEqual(nav.transition('workroom','corridor'),{x:20,z:0,yaw:0})
 assert.equal(nav.transition('workroom','life'),null)
 assert.equal(nav.transition('cryo','life',{lifeopen:false}),null)
 assert.deepEqual(nav.transition('cryo','life',{lifeopen:true}),{x:30,z:8,yaw:4})
})

test('범위 밖 시작점은 가장 가까운 걸을 수 있는 자리로',()=>{
 const nav=createNav(fake())
 const p=nav.move({x:-50,z:0},0,0)
 assert.equal(p.x,-4+PLAYER_RADIUS);assert.equal(p.z,0)
 // blocker 안쪽 시작점은 바깥으로 밀려난다
 const q=nav.move({x:0.9,z:0.1},0,0)
 const m=1+PLAYER_RADIUS-1e-9
 assert.ok(!(Math.abs(q.x)<m&&Math.abs(q.z)<m))
})

test('작업실·온실 실제 범위: 벽·재배대·온실 통로 폭',()=>{
 const nav=createNav(WORKROOM_ZONES)
 const r=PLAYER_RADIUS
 assert.equal(nav.zoneAt(0,0),'workroom');assert.equal(nav.zoneAt(0,7),'greenhouse')
 assert.ok(nav.move({x:0,z:0},9,0).x<=4-r+1e-9)
 assert.ok(nav.move({x:0,z:-1},0,-9).z>=-2.72+r-1e-9) // 재배대 앞에서 멈춤
 assert.ok(nav.move({x:3,z:-4.7},0,-9).z>=-5.1+r-1e-9) // 뒷벽 (재배대 밖)
 assert.ok(nav.move({x:0,z:7},3,0).x<=1-r+1e-9)
 assert.ok(nav.move({x:0,z:7},0,9).z<=9.6-r+1e-9)
 // 작업실에서 온실로 문을 지나 걸을 수 있다
 assert.ok(nav.move({x:0,z:5},0,1).z>5.9)
 // 온실에서 작업실 방향 경로
 const wp=nav.path({x:0,z:8},{x:-3,z:0})
 assert.ok(wp.length>=2);assert.deepEqual(wp[wp.length-1],{x:-3,z:0})
})
