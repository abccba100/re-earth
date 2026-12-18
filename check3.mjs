// 3장 구역 스크린샷 확인: 개발 서버 위에 확인용 페이지(아래 PAGE, 파일 없이 가로채기로 제공)를 열어 여러 시점에서 찍는다.
// 실행: npx vite --host 127.0.0.1 --port 5180 를 띄운 뒤 GAME_URL=http://127.0.0.1:5180 node check3.mjs [이름 거르기]
import {chromium} from 'playwright'
const URL=(process.env.GAME_URL||'http://127.0.0.1:5180')+'/check3.html'
const OUT=process.env.OUT||'/private/tmp/claude-501/s/615214317422/scratchpad/c3shots'
const only=process.argv[2]
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:720}})
const PAGE=`<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>3장 장면 확인(임시)</title>
<style>html,body{margin:0;background:#000;overflow:hidden}#world canvas{display:block}</style>
<body><div id="world"></div>
<script type="module">
// 임시 확인 페이지: 3장 구역을 실제 world() 렌더러(후처리 포함)로 그려 본다. 확인 뒤 지운다.
import {world} from './world.js'
import {createChapter3Scene} from './chapter3-scene.js'
const W=world()
const c3=createChapter3Scene(W.scene)
window.c3=c3
let time=10
window.shot=({pos,look,state={},growth=0,flashlight=false,inZone=true,steps=40,t})=>{
 const cam=W.camera
 if(t!=null)time=t
 cam.position.set(...pos);cam.lookAt(...look);cam.updateMatrixWorld()
 for(let i=0;i<steps;i++){time+=.1;c3.update(.1,time,state,{visible:true,inZone,growth,viewer:cam.position,camera:cam,flashlight})}
 for(let i=0;i<3;i++){time+=1/60;c3.update(1/60,time,state,{visible:true,inZone,growth,viewer:cam.position,camera:cam,flashlight});W.draw({},time,true,1/60,0)}
 let m=0,tri=0,lights=0;c3.root.traverse(o=>{if(o.isMesh&&o.visible){m++;tri+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.count||1)}});W.scene.traverse(o=>{if(o.isLight)lights++});return {meshes:m,tri:Math.round(tri),lights}
}
window.ready=true
</script>
`
await p.route('**/check3.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:PAGE}))
p.on('pageerror',e=>console.error('pageerror',e.message))
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,200))})
await p.goto(URL);await p.waitForFunction(()=>window.ready,null,{timeout:30000});await p.waitForTimeout(2500)
const X=-40
const C=(c3)=>({c3:{hatch:true,...c3}})
const all={lights:true,caplog:true,tried:true,evo:true,power:true,lifeopen:true}
const shots=[
 ['01_corridor_dark_flashlight',{pos:[X,1.6,-.3],look:[X+.1,1.35,-8],state:C({}),flashlight:true}],
 ['02_corridor_lit',{pos:[X,1.6,-.3],look:[X,1.4,-10],state:C({lights:true}),flashlight:true}],
 ['03_corridor_lit_mid',{pos:[X+.5,1.6,-11],look:[X-.3,1.3,-23],state:C({...all}),flashlight:true}],
 ['04_cryo_aisle',{pos:[X-4.3,1.6,-3.1],look:[X-4.6,.9,-9],state:C({lights:true}),flashlight:true}],
 ['05_cryo_entrance',{pos:[X-1.3,1.6,-7.2],look:[X-6,.8,-5.5],state:C({lights:true}),flashlight:true}],
 ['06_cryo_bay07',{pos:[X-4.2,1.55,-7.6],look:[X-2.4,.5,-8.6],state:C({lights:true}),flashlight:true}],
 ['07_caplog',{pos:[X-3.8,1.6,-9.8],look:[X-3.8,1.3,-11.6],state:C({lights:true,caplog:true}),flashlight:true}],
 ['08_evo_memB_off',{pos:[X+.1,1.6,-13.8],look:[X+2.2,1.45,-13.8],state:C({...all,circuits:{memB:false,lamps:30,hall:true,cap7:true,memA:true,memC:true}})}],
 ['09_panel',{pos:[X-.4,1.6,-9.3],look:[X+1.2,1.4,-10],state:C({...all,circuits:{memB:false,lamps:15,cap7:false,hall:true}})}],
 ['10_lifedoor_closed',{pos:[X+.6,1.6,-14.8],look:[X-1.2,1.3,-16.6],state:C({lights:true,tried:true}),flashlight:true}],
 ['11_life_room',{pos:[X-1.6,1.6,-15.2],look:[X-5,1,-19.4],state:C({...all,filter:true,gen:true,plant3:true}),growth:.2,flashlight:true}],
 ['12_nursery_g02',{pos:[X-3.75,1.3,-19.0],look:[X-4.2,.95,-19.6],state:C({...all,filter:true,gen:true,plant3:true}),growth:.2}],
 ['13_nursery_g1',{pos:[X-3.75,1.3,-19.0],look:[X-4.2,.95,-19.6],state:C({...all,filter:true,gen:true,plant3:true,order:true,sprout:true}),growth:1}],
 ['14_life_locker_desk',{pos:[X-4,1.6,-16.5],look:[X-6.8,1.1,-15],state:C({...all,filter:true}),growth:0,flashlight:true}],
 ['15_airlock',{pos:[X,1.6,-19.8],look:[X+.2,1.3,-24],state:C({...all}),flashlight:true}],
 ['16_suits',{pos:[X-.6,1.6,-21.6],look:[X+1.1,1.4,-22.7],state:C({...all}),flashlight:true}],
 ['17_workroom_hatch',{pos:[-2.5,1.6,3.2],look:[-6,1.1,4.3],state:{c3:{}},inZone:false}],
 ['18_hatchB',{pos:[X+.3,1.6,-2.6],look:[X,1.3,.6],state:C({lights:true}),flashlight:true}],
 ['19_desk',{pos:[X-2.1,1.5,-19.3],look:[X-2.2,.8,-20.5],state:C({...all,filter:true,gen:true,plant3:true}),growth:.5,flashlight:true}],
]
for(const [name,o] of shots){
 if(only&&!name.includes(only))continue
 const t0=Date.now()
 const info=await p.evaluate(o=>window.shot(o),o)
 await p.screenshot({path:`${OUT}/${name}.jpg`,quality:88})
 console.log(name,Date.now()-t0+'ms',JSON.stringify(info))
}
await b.close()
