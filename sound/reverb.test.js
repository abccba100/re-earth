// 구역 잔향 표·임펄스 응답·교차 곡선(순수 함수) 시험
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ZONES,irParams,impulseData,crossfadeGains,crossfadeSteps,FADE_S} from './reverb.js'
import {mulberry32} from './noise.js'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)
const rms=(d,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=d[i]*d[i];return Math.sqrt(s/(b-a))}
// 높은 대역 비율: 이웃 표본 차이의 힘 / 전체 힘
const hf=d=>{let s=0,e=0;for(let i=1;i<d.length;i++){const x=d[i]-d[i-1];s+=x*x;e+=d[i]*d[i]}return s/e}

test('구역 여덟 개, 잔향 길이는 설계값 그대로',()=>{
 assert.deepEqual(ZONES,['workroom','greenhouse','collapsed','corridor','cryo','life','storage','airlock'])
 const want={workroom:.6,greenhouse:1.1,corridor:2.4,cryo:3.0,life:1.2,collapsed:1.8,storage:1.8,airlock:2.4}
 for(const z of ZONES)assert.equal(irParams(z).seconds,want[z],z)
 assert.equal(FADE_S,1)
})

test('모르는 구역은 작업실, 돌려준 값을 고쳐도 표는 그대로',()=>{
 assert.deepEqual(irParams('없는곳'),irParams('workroom'))
 const p=irParams('corridor');p.seconds=99;p.combs.push(1)
 assert.equal(irParams('corridor').seconds,2.4)
 assert.equal(irParams('corridor').combs.length,3)
})

test('성격: 통로가 가장 금속성, 동면실이 가장 어둡고, 온실이 가장 밝다',()=>{
 const m=ZONES.map(z=>irParams(z).metal)
 assert.equal(Math.max(...m),irParams('corridor').metal)
 const d1=ZONES.map(z=>irParams(z).damp1)
 assert.equal(Math.min(...d1),irParams('cryo').damp1)
 assert.equal(Math.max(...d1),irParams('greenhouse').damp1)
})

test('임펄스 응답: 길이 = 앞지연 + 잔향, 두 채널, 최고점 1, 꼬리는 −40 dB 아래로',()=>{
 const sr=16000
 for(const z of ZONES){
  const p=irParams(z),[l,r]=impulseData(p,sr,mulberry32(3))
  const n=Math.round(p.predelay*sr)+Math.ceil(p.seconds*sr)
  assert.equal(l.length,n,z);assert.equal(r.length,n,z)
  let peak=0;for(const d of [l,r])for(const v of d)peak=Math.max(peak,Math.abs(v))
  near(peak,1,1e-6)
  const pre=Math.round(p.predelay*sr),ten=Math.floor((n-pre)/10)
  const head=rms(l,pre,pre+ten),tail=rms(l,n-ten,n)
  assert.ok(20*Math.log10(tail/head)< -40,z+' 꼬리 '+20*Math.log10(tail/head))
  // 앞지연 동안은 조용
  assert.equal(rms(l,0,Math.max(1,pre-1)),0)
 }
})

test('임펄스 응답: 같은 rng면 같은 결과, 좌우는 다르다',()=>{
 const p=irParams('workroom')
 const a=impulseData(p,8000,mulberry32(5)),b=impulseData(p,8000,mulberry32(5))
 assert.deepEqual(a[0],b[0])
 assert.notDeepEqual(a[0],a[1])
})

test('온실 잔향은 동면실보다 밝다(높은 대역 비율)',()=>{
 const g=impulseData(irParams('greenhouse'),16000,mulberry32(1))[0]
 const c=impulseData(irParams('cryo'),16000,mulberry32(1))[0]
 assert.ok(hf(g)>hf(c)*1.5,hf(g)+' vs '+hf(c))
})

test('교차 곡선: 같은 힘, 끝점',()=>{
 assert.deepEqual(crossfadeGains(0),[1,0])
 const [o1,i1]=crossfadeGains(1);near(o1,0,1e-12);near(i1,1)
 for(let p=0;p<=1;p+=.05){const [o,i]=crossfadeGains(p);near(o*o+i*i,1,1e-12);assert.ok(o>=0&&i>=0)}
 // 범위 밖은 잘린다
 assert.deepEqual(crossfadeGains(-1),[1,0])
 const [o2]=crossfadeGains(2);near(o2,0,1e-12)
 // 중간: 둘 다 −3 dB
 const [om,im]=crossfadeGains(.5);near(om,Math.SQRT1_2,1e-12);near(im,Math.SQRT1_2,1e-12)
})

test('교차 단계: 지금 크기에서 시작해 끝은 0과 1',()=>{
 const pts=crossfadeSteps(.6,.3,10)
 assert.equal(pts.length,10)
 const last=pts.at(-1);near(last[0],1);near(last[1],0,1e-12);near(last[2],1)
 // 나가는 쪽은 줄기만, 들어오는 쪽은 늘기만
 for(let k=1;k<pts.length;k++){assert.ok(pts[k][1]<=pts[k-1][1]);assert.ok(pts[k][2]>=pts[k-1][2])}
 assert.ok(pts[0][1]<=.6&&pts[0][2]>=.3)
})
