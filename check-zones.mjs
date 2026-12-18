// 탐험 구역(무너진 통로·정비고 창고) + 간이침대 + 생명 유지실 충돌 상자 스크린샷 확인.
// 개발 서버 위에 확인용 페이지(아래 PAGE, 파일 없이 가로채기로 제공)를 열어 구역마다 여러 시점에서 찍는다.
// 실행: npx vite --host 127.0.0.1 --port 5173 를 띄운 뒤 GAME_URL=http://127.0.0.1:5173 node check-zones.mjs [이름 거르기]
// 결과: OUT(기본 scratchpad/zones)에 jpg, 콘솔에 메시·삼각형·광원 수와 프레임 시간
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const URL=(process.env.GAME_URL||'http://127.0.0.1:5173')+'/check-zones.html'
const OUT=process.env.OUT||'/private/tmp/claude-501/s/615214317422/scratchpad/zones'
mkdirSync(OUT,{recursive:true})
const only=process.argv[2]
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:720}})
const PAGE=`<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>탐험 구역 확인(임시)</title>
<style>html,body{margin:0;background:#000;overflow:hidden}#world canvas{display:block}</style>
<body><div id="world"></div>
<script type="module">
// 임시 확인 페이지: 실제 world() 렌더러(후처리 포함)로 구역을 그려 본다.
import {world} from './world.js'
import {debugRects} from './zone-kit.js'
import {createChapter3Scene} from './chapter3-scene.js'
import {createCollapsed} from './zone-collapsed.js'
import {createStorage} from './zone-storage.js'
const W=world()
const c3=createChapter3Scene(W.scene),col=createCollapsed(W.scene),sto=createStorage(W.scene)
window.Z={c3,col,sto}
let time=10
// 막힌 자리 보이기(빨간 판): 확인용
const dbg=debugRects(W.scene,[c3,col,sto].flatMap(z=>z.blockers));dbg.visible=false
// 걷는 범위(초록 판, 다 열린 상태)
const walkDbg=debugRects(W.scene,[...c3.walkable({c3:{lifeopen:true}}),...col.walkable({flags:{debris1:true}}),...sto.walkable()],0x00ff40);walkDbg.visible=false
window.shot=({pos,look,zone='col',s={},flashlight=1,clearing=0,steps=40,t,showBlockers=false,c3state=null})=>{
 const cam=W.camera
 if(t!=null)time=t
 dbg.visible=walkDbg.visible=showBlockers
 cam.position.set(...pos);cam.lookAt(...look);cam.updateMatrixWorld()
 const run=dt=>{
  time+=dt
  const c3s=c3state||{c3:{hatch:true,lights:true}}
  c3.update(dt,time,c3s,{visible:true,inZone:zone==='c3',viewer:cam.position,camera:cam,flashlight:!!flashlight})
  col.update(dt,time,s,{visible:true,inZone:zone==='col',viewer:cam.position,camera:cam,flashlight,clearing})
  sto.update(dt,time,s,{visible:true,inZone:zone==='sto',viewer:cam.position,camera:cam,flashlight})
 }
 for(let i=0;i<steps;i++)run(.1)
 // 위에서 내려다보는 확인 화면: 천장(높이 2.5 위)을 잠깐 감춘다
 const hidden=[]
 if(showBlockers)for(const z of [c3.root,col.root,sto.root])z.traverse(o=>{if(!o.isMesh||!o.visible)return;o.geometry.computeBoundingBox();if(o.geometry.boundingBox.min.y>2.3){o.visible=false;hidden.push(o)}})
 setTimeout(()=>hidden.forEach(o=>o.visible=true),0)
 for(let i=0;i<3;i++){run(1/60);W.draw(zone==='work'?{power:true,soil:true,water:true}:{},time,false,1/60,0)}
 // 프레임 시간(같은 시점에서 20번 그리기, 소프트웨어 렌더러라 참고용)
 const gl=document.querySelector('#world canvas').getContext('webgl2'),px=new Uint8Array(4)
 const t0=performance.now();for(let i=0;i<20;i++){run(1/60);W.draw({},time,false,1/60,0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}const ms=(performance.now()-t0)/20
 const R=zone==='col'?col.root:zone==='sto'?sto.root:c3.root
 let m=0,tri=0,lights=0;R.traverse(o=>{if(o.isMesh&&o.visible){m++;tri+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.count||1)}});W.scene.traverse(o=>{if(o.isLight)lights++})
 return {meshes:m,tri:Math.round(tri),lights,ms:Math.round(ms)}
}
window.ready=true
</script>
`
await p.route('**/check-zones.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:PAGE}))
p.on('pageerror',e=>console.error('pageerror',e.message))
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,200))})
await p.goto(URL);await p.waitForFunction(()=>window.ready,null,{timeout:30000});await p.waitForTimeout(2500)
// 무너진 통로 원점 (−40,0,12), 정비고 창고 원점 (−40,0,−40)
const X=-40,CZ=12,SZ=-40
const shots=[
 // 무너진 통로
 ['col_01_entry_north',{zone:'col',pos:[X,1.6,CZ-.25],look:[X+.05,1.4,CZ-6]}],
 ['col_02_collapse_mid',{zone:'col',pos:[X-.55,1.6,CZ-2.2],look:[X+.3,1.5,CZ-5]}],
 ['col_03_debris_blocked',{zone:'col',pos:[X-.3,1.6,CZ-5.6],look:[X,.9,CZ-7.6]}],
 ['col_04_cleared_south',{zone:'col',pos:[X,1.6,CZ-6.2],look:[X,1.3,CZ-11],s:{flags:{debris1:true}}}],
 ['col_05_from_corridor',{zone:'col',pos:[X,1.6,CZ-10.55],look:[X,1.5,CZ-4],s:{flags:{debris1:true}}}],
 ['col_07_blockers',{zone:'col',pos:[X,10,CZ-5],look:[X,0,CZ-5.01],showBlockers:true}],
 // 정비고 창고
 ['sto_01_entry',{zone:'sto',pos:[X+2.9,1.6,SZ],look:[X-3,1.3,SZ],flashlight:2}],
 ['sto_02_bench',{zone:'sto',pos:[X+.4,1.6,SZ-.9],look:[X-.6,1.1,SZ-3.3],flashlight:2}],
 ['sto_03_shelves',{zone:'sto',pos:[X+1.2,1.6,SZ+1.2],look:[X-2.5,1.2,SZ+2.9],flashlight:2}],
 ['sto_04_west',{zone:'sto',pos:[X-1.0,1.6,SZ+1.4],look:[X-3.9,1.0,SZ-1.5],flashlight:2}],
 ['sto_05_flash1',{zone:'sto',pos:[X+2.9,1.6,SZ],look:[X-3,1.3,SZ-1],flashlight:1}],
 ['sto_06_blockers',{zone:'sto',pos:[X,9,SZ],look:[X,0,SZ-.01],showBlockers:true,flashlight:2}],
 // 중앙 통로 쪽 창고 문, 방호복, 생명 유지실 충돌 상자
 ['c3_01_storage_door',{zone:'c3',pos:[X+.5,1.6,-19.4],look:[X-1.2,1.3,-21.8]}],
 ['c3_02_suits',{zone:'c3',pos:[X-.6,1.6,-21.6],look:[X+1.1,1.4,-22.7]}],
 ['c3_03_life_blockers',{zone:'c3',pos:[X-4,7.5,-17.5],look:[X-4,0,-17.51],showBlockers:true,c3state:{c3:{hatch:true,lights:true,lifeopen:true,gen:true}}}],
 // 작업실 간이침대
 ['work_01_cot',{zone:'work',pos:[1.2,1.6,-1.6],look:[3.6,.3,-4.6],flashlight:0}],
 ['work_02_cot_wide',{zone:'work',pos:[-1.6,1.7,-1.2],look:[3.6,.5,-4.7],flashlight:0}],
]
for(const [name,o] of shots){
 if(only&&!name.includes(only))continue
 const t0=Date.now()
 const info=await p.evaluate(o=>window.shot(o),o)
 await p.screenshot({path:`${OUT}/${name}.jpg`,quality:88})
 console.log(name,Date.now()-t0+'ms',JSON.stringify(info))
}
await b.close()
