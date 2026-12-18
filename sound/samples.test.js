// 녹음 소리 시험(WebAudio 없이): 매니페스트, 이름 → 파일 표, 출처 문서, 변형 고르기
import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {SAMPLE_MAP,LOOPS,BASE_DB,sampleFiles,sampleNames,sampleUrl,pickIndex} from './samples.js'

const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8')
const manifest=JSON.parse(read('../scripts/sfx-manifest.json')).slices
const picks=read('../docs/sound/picks.md')
const pickIds=new Set([...picks.matchAll(/fs_(\d+)/g)].map(m=>m[1]))
const oggs=fs.readdirSync(new URL('../public/sfx/',import.meta.url)).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4))

test('매니페스트: 원본은 모두 고른 소리 목록에 있고, 길이·시작이 올바르며, 이름이 겹치지 않는다',()=>{
 assert.ok(pickIds.size===22,'고른 소리 22개: '+pickIds.size)
 const names=new Set()
 for(const s of manifest){
  assert.ok(pickIds.has(s.src),s.out+' 원본 '+s.src)
  assert.ok(s.dur>0,s.out+' 길이')
  assert.ok(s.start>=0,s.out+' 시작')
  assert.ok(!names.has(s.out),'중복 '+s.out);names.add(s.out)
  if(s.fadeOutMs!=null)assert.ok(s.fadeOutMs*.001<=s.dur,s.out+' 페이드가 소리보다 길다')
 }
 // 고른 22개가 한 번 이상 쓰인다
 for(const id of pickIds)assert.ok(manifest.some(s=>s.src===id),'안 쓰인 원본 '+id)
})

test('이름 표: 파일이 모두 public/sfx 에 있고, 매니페스트와 어긋남이 없다',()=>{
 assert.ok(sampleNames().length>=22)
 for(const f of sampleFiles())assert.ok(oggs.includes(f),'없는 파일 '+f)
 assert.deepEqual([...sampleFiles()].sort(),manifest.map(s=>s.out).sort())
 assert.deepEqual([...oggs].sort(),[...sampleFiles()].sort(),'표에 없는 ogg')
 for(const n of LOOPS)assert.ok(SAMPLE_MAP[n],n)
 for(const n of sampleNames())assert.equal(typeof BASE_DB[n],'number',n+' 기본 크기')
 assert.equal(sampleUrl('drip-1'),'/sfx/drip-1.ogg')
})

test('필요한 이름이 모두 있다(발소리 세 재질·문·해치·배관·방울·꾸르륵 …)',()=>{
 const need=['step.grate','step.concrete','step.wet','door.open','door.close','hatch','slide','pipe.hit','rust','drip','gurgle','pour','dig','soil','glass','breaker','lever','glove','debris','drag','page','fluoro']
 for(const n of need)assert.ok(SAMPLE_MAP[n],n)
 for(const n of ['step.grate','step.concrete','step.wet','pipe.hit','drip','dig','glove'])assert.ok(SAMPLE_MAP[n].length>=3,n+' 변형')
})

test('출처 문서: 모든 ogg가 한 줄씩, CC0 1.0과 Freesound 주소 포함',()=>{
 const doc=read('../public/sfx/CREDITS.md')
 for(const f of oggs){
  const line=doc.split('\n').find(l=>l.startsWith('| '+f+'.ogg |'))
  assert.ok(line,f+' 출처 없음')
  assert.ok(line.includes('CC0 1.0')&&line.includes('https://freesound.org/people/'),f)
 }
})

test('용량: public/sfx 합계 3 MB 이하',()=>{
 let sum=0
 for(const f of fs.readdirSync(new URL('../public/sfx/',import.meta.url)))sum+=fs.statSync(new URL('../public/sfx/'+f,import.meta.url)).size
 assert.ok(sum<=3*1024*1024,sum+' bytes')
})

test('변형 고르기: 직전과 다른 번호, 하나뿐이면 0, 범위 안',()=>{
 assert.equal(pickIndex(1,0),0)
 assert.equal(pickIndex(0),0)
 for(let n=2;n<=6;n++)for(let last=-1;last<n;last++)for(const r of [0,.2,.5,.99,.9999]){
  const i=pickIndex(n,last,()=>r)
  assert.ok(i>=0&&i<n,'범위')
  if(last>=0)assert.notEqual(i,last,`n${n} last${last} r${r}`)
 }
 // 모든 번호가 나온다
 const seen=new Set();let last=-1
 for(let k=0;k<200;k++){last=pickIndex(4,last);seen.add(last)}
 assert.equal(seen.size,4)
})
