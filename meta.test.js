import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadMeta,defaultMeta,unlock,award,collect,setSetting,bump,setBest,chapterStats,platesRead,isUnlocked,
 ACHIEVEMENTS,RECORDS,PLATES,CHAPTERS,SUBTITLE_SIZES,SETTING_RANGE} from './meta.js'

test('기본 메타: 1장만 열림, 설정 기본값',()=>{
 const m=defaultMeta()
 assert.deepEqual(m.unlocked,[1])
 assert.deepEqual(m.settings,{sens:1,invertY:false,fov:64,volume:1,volSfx:1,volAmb:1,volMusic:1,subtitle:1,bob:true,marker:'picked'})
 assert.deepEqual(m.achievements,{})
 assert.deepEqual(m.records,{})
})

test('loadMeta: 빈 값·깨진 JSON·배열·null이면 기본값',()=>{
 for(const s of [null,undefined,'','{',  '[]','null','42','"x"'])assert.deepEqual(loadMeta(s),defaultMeta())
})

test('loadMeta: 저장한 메타를 그대로 되읽는다',()=>{
 let m=defaultMeta()
 m=unlock(m,2);m=award(m,'demo_end',123).meta;m=collect(m,'j01').meta;m=setSetting(m,'fov',72);m=bump(m,'wait').meta;m=setBest(m,1,600)
 assert.deepEqual(loadMeta(JSON.stringify(m)),m)
})

test('loadMeta: 잘못된 칸은 버리고 나머지는 살린다',()=>{
 const m=loadMeta(JSON.stringify({
  unlocked:[3,3,9,0,'2',2.5],
  achievements:{fuse:5,nope:6,ch1:7,demo_end:'x'},
  records:{j01:true,j02:1,zzz:true,plate07:true},
  counters:{wait:2,bad:-1,f:1.5},
  best:{1:300,2:-5},
  settings:{sens:9,fov:'wide',volume:-1,volSfx:.33,volAmb:'loud',volMusic:7,subtitle:1.1,invertY:'yes',bob:false,extra:1,marker:'always'}
 }))
 assert.deepEqual(m.unlocked,[1,3])
 assert.deepEqual(m.achievements,{fuse:5})
 assert.deepEqual(m.records,{j01:true})
 assert.deepEqual(m.counters,{wait:2})
 assert.deepEqual(m.best,{1:300})
 assert.deepEqual(m.settings,{sens:2.5,invertY:false,fov:64,volume:0,volSfx:.35,volAmb:1,volMusic:1,subtitle:1.15,bob:false,marker:'always'})
})

test('unlock: 범위 안만 열고, 중복 없이 정렬, 원본 불변',()=>{
 const m=defaultMeta()
 const a=unlock(m,3)
 assert.deepEqual(a.unlocked,[1,3])
 assert.deepEqual(m.unlocked,[1])
 assert.deepEqual(unlock(a,2).unlocked,[1,2,3])
 assert.equal(unlock(a,3),a)
 assert.equal(unlock(a,4),a)
 assert.equal(unlock(a,0),a)
 assert.equal(unlock(a,1.5),a)
 assert.ok(isUnlocked(a,3)&&!isUnlocked(a,2))
})

test('award: 처음만 isNew, 시각 기록, 모르는 id 무시',()=>{
 const m=defaultMeta()
 const r=award(m,'fuse',1000)
 assert.equal(r.isNew,true)
 assert.equal(r.meta.achievements.fuse,1000)
 assert.deepEqual(m.achievements,{})
 const again=award(r.meta,'fuse',2000)
 assert.equal(again.isNew,false)
 assert.equal(again.meta.achievements.fuse,1000)
 const bad=award(m,'nope',1)
 assert.equal(bad.isNew,false)
 assert.equal(bad.meta,m)
})

test('collect: 기록 수집과 이름판 집계',()=>{
 let m=defaultMeta()
 const r=collect(m,'plate01')
 assert.equal(r.isNew,true)
 assert.equal(collect(r.meta,'plate01').isNew,false)
 assert.equal(collect(m,'plate07').isNew,false)
 m=r.meta
 assert.equal(platesRead(m),1)
 for(const id of PLATES)m=collect(m,id).meta
 assert.equal(PLATES.length,11)
 assert.equal(platesRead(m),11)
})

test('setSetting: 범위 고정·단계 맞춤·형 검사',()=>{
 const m=defaultMeta()
 assert.equal(setSetting(m,'sens',.1).settings.sens,.3)
 assert.equal(setSetting(m,'sens',3).settings.sens,2.5)
 assert.equal(setSetting(m,'sens',1.03).settings.sens,1.05)
 assert.equal(setSetting(m,'fov',40).settings.fov,55)
 assert.equal(setSetting(m,'fov',90).settings.fov,85)
 assert.equal(setSetting(m,'fov',70.4).settings.fov,70)
 assert.equal(setSetting(m,'volume',1.5).settings.volume,1)
 assert.equal(setSetting(m,'volume',.42).settings.volume,.4)
 assert.equal(setSetting(m,'subtitle',.95).settings.subtitle,.9)
 assert.equal(setSetting(m,'subtitle',2).settings.subtitle,1.15)
 for(const v of SUBTITLE_SIZES)assert.equal(setSetting(m,'subtitle',v).settings.subtitle,v)
 assert.equal(setSetting(m,'invertY',true).settings.invertY,true)
 assert.equal(setSetting(m,'bob',false).settings.bob,false)
 // 잘못된 값·모르는 키는 그대로(같은 객체)
 assert.equal(setSetting(m,'invertY',1),m)
 assert.equal(setSetting(m,'fov',NaN),m)
 assert.equal(setSetting(m,'fov','70'),m)
 assert.equal(setSetting(m,'speed',2),m)
 assert.equal(setSetting(m,'fov',64),m)
 assert.equal(m.settings.fov,64)
})

test('bump·setBest',()=>{
 let m=defaultMeta(),c
 ;({meta:m,count:c}=bump(m,'wait'));assert.equal(c,1)
 ;({meta:m,count:c}=bump(m,'wait'));assert.equal(c,2)
 ;({meta:m,count:c}=bump(m,'wait'));assert.equal(c,3)
 m=setBest(m,1,500);assert.equal(m.best[1],500)
 assert.equal(setBest(m,1,600),m)
 assert.equal(setBest(m,1,400).best[1],400)
 assert.equal(setBest(m,1,-1),m)
})

test('목록: S 업적 17개·id 중복 없음·느낌표 없음, 기록 23개',()=>{
 assert.equal(ACHIEVEMENTS.length,17)
 assert.equal(new Set(ACHIEVEMENTS.map(a=>a.id)).size,17)
 for(const a of ACHIEVEMENTS){assert.ok(!/!/.test(a.title+a.desc));assert.ok([0,'wake','water','capsules'].includes(a.strand))}
 assert.ok(ACHIEVEMENTS.find(a=>a.id==='forgot').hidden)
 for(const gone of ['ch1','ch2','ch3'])assert.ok(!ACHIEVEMENTS.some(a=>a.id===gone))
 assert.equal(RECORDS.s.length,23)
 assert.ok(!RECORDS.s.some(r=>r.id==='plate07'))
 assert.equal(CHAPTERS.length,3)
})

test('chapterStats: 기록·줄기 업적 집계',()=>{
 let m=defaultMeta()
 assert.deepEqual(chapterStats(m,'s').records,[0,23])
 m=collect(m,'j02').meta;m=collect(m,'plate04').meta;m=award(m,'storm_clear',1).meta;m=award(m,'patient',1).meta
 assert.deepEqual(chapterStats(m,'s').records,[2,23])
 assert.deepEqual(chapterStats(m,'water').achievements,[1,3])
})

test('위치 표시 설정: 세 가지만',()=>{
 const m=defaultMeta()
 assert.equal(setSetting(m,'marker','off').settings.marker,'off')
 assert.equal(setSetting(m,'marker','sometimes'),m)
})

test('버스별 음량(효과·환경·음악): 0~1, 0.05 단위, 기본 1',()=>{
 const m=defaultMeta()
 for(const k of ['volSfx','volAmb','volMusic']){
  assert.equal(m.settings[k],1)
  assert.deepEqual(SETTING_RANGE[k],[0,1,.05])
  assert.equal(setSetting(m,k,-.2).settings[k],0)
  assert.equal(setSetting(m,k,1.4).settings[k],1)
  assert.equal(setSetting(m,k,.42).settings[k],.4)
  assert.equal(setSetting(m,k,'.5'),m)
 }
 // 옛 메타(키 없음)를 읽으면 기본 1로 채운다
 const old=loadMeta(JSON.stringify({settings:{volume:.3}}))
 assert.equal(old.settings.volume,.3)
 assert.equal(old.settings.volSfx,1)
 assert.equal(old.settings.volMusic,1)
})
