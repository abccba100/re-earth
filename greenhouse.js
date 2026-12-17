import * as T from 'three'
import {weather} from './weather.js'

export function greenhouse(scene){
 const room = new T.Group()
 scene.add(room)
 const batches=new Map(), box=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,20)
 const iron=0x343a38,dark=0x191f1f,cream=0xa89f86,silver=0x7d8582,clay=0xa2512f
 const glow=new T.MeshBasicMaterial({color:0xd9c9a2}),failing=new T.MeshBasicMaterial({color:0xd9c9a2})
 const lime=new T.MeshBasicMaterial({color:0x9fffd5})
 function put(color,x,y,z,w,h,d,rx=0,ry=0,rz=0,shape=box){
   const k=shape===box?'box':'tube'
   if(!batches.has(color))batches.set(color,{box:[],tube:[]})
   const object=new T.Object3D()
   object.position.set(x,y,z);object.rotation.set(rx,ry,rz);object.scale.set(w,h,d)
   object.updateMatrix();batches.get(color)[k].push(object.matrix)
 }
 const cyl=(c,x,y,z,r,h,rx=0)=>put(c,x,y,z,r,h,r,rx,0,0,tube)
 let seed=12031
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=1024
 const ctx=canvas.getContext('2d')
 // 흐린 유리: 바깥은 먼지 하늘, 안쪽은 결로·물때·바닥 쪽 흙먼지
 const grad=ctx.createLinearGradient(0,0,0,1024)
 grad.addColorStop(0,'#6d6a5e');grad.addColorStop(.6,'#9a9078');grad.addColorStop(1,'#7c6d55')
 ctx.fillStyle=grad;ctx.fillRect(0,0,1024,1024)
 for(let i=0;i<1400;i++){
   const x=rand()*1024,y=rand()*1024,r=rand()**3*7+.6
   ctx.fillStyle=rand()>.5?'#e8e4d42a':'#3b352c22'
   ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()
 }
 for(let i=0;i<160;i++){
   const x=rand()*1024,y=rand()*700,l=rand()**2*320+20
   const g=ctx.createLinearGradient(0,y,0,y+l);g.addColorStop(0,'#f4f0e033');g.addColorStop(1,'#f4f0e000')
   ctx.fillStyle=g;ctx.fillRect(x,y,1.5+rand()*2,l)
 }
 for(let i=0;i<900;i++){
   ctx.fillStyle=rand()>.4?'#4a3b2a1e':'#2a241d18'
   ctx.fillRect(rand()*1024,1024-rand()**2*380,rand()*9,rand()*4)
 }
 const dirt=ctx.createLinearGradient(0,700,0,1024);dirt.addColorStop(0,'#4a3c2b00');dirt.addColorStop(1,'#4a3c2b88')
 ctx.fillStyle=dirt;ctx.fillRect(0,700,1024,324)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const glass=new T.MeshBasicMaterial({map,color:0xa49a86})
 put(glass,0,4.07,9,6.2,.1,6.2)
 for(let i=0;i<=6;i++){
   put(iron,0,3.96,6+i,6,.12,.09)
   put(iron,i-3,3.93,9,.06,.12,6)
 }
 put(glass,0,2.2,11.85,5.75,3.5,.05)
 for(let i=-4;i<=4;i++)put(iron,i*.63,2.1,11.78,.048,3.8,.09)
 for(let i=0;i<4;i++)put(iron,0,.64+i*.95,11.77,5.85,.055,.12)
 put(iron,0,.46,11.63,5.9,.9,.26)
 put(dark,0,.007,9,.92,.014,5.93)
 for(let i=0;i<85;i++)put(iron,0,.018,6.055+i*.07,.9,.015,.042)
 for(const s of [-1,1]){
   put(clay,s*.53,.009,9,.045,.015,5.9)
   put(dark,s*1.74,.01,9,1.53,.012,5.22)
   put(iron,s*1.65,.875,9,1.07,.049,5.04)
   put(silver,s*1.135,.935,9,.035,.084,5.04)
   for(let j=0;j<5;j++){
     const z=7+j,x=s*1.65
     cyl(clay,x,1.19,z,.32,.082)
     cyl(0x382824,x,1.227,z,.295,.02)
     for(let k=0;k<16;k++){
       const a=rand()*6.28,r=rand()*.25
       put(k%2?0x553726:0x291e1b,x+r*Math.cos(a),1.238,z+r*Math.sin(a),.042,.018,.038,0,a,.33)
     }
     put(dark,s*1.21,1,z,.014,.18,.28)
     put(cream,s*1.2,1.03,z,.018,.096,.24)
     put(iron,s*1.7,2.54,z,.93,.15,.77)
     put(s>0&&j===3?failing:glow,s*1.7,2.453,z,.84,.02,.65)
     for(let k=-1;k<=1;k++) put(dark,s*1.7,2.43,z+k*.19,.89,.028,.022)
     for(let k=0;k<2;k++)cyl(silver,s*(1.4+k*.55),3.27,z,.014,1.36)
   }
   for(let j=0;j<3;j++){
     cyl(j===1?clay:iron,2.74*s,2.57+j*.21,9,.082,5.9,Math.PI/2)
     const z=6.95+j*2
     cyl(0x4b5c56,2.53*s,1.29,z,.35,2.02)
     for(const y of [.32,.6,1.94,2.23])cyl(iron,2.53*s,y,z,.385,.15)
     cyl(lime,2.53*s,1.83,z,.362,.027)
     put(silver,s*2.48,2.08,z,.095,3.8,.09)
   }
   for(let j=0;j<3;j++){
     const z=7.4+j*1.72
     put(iron,0,3.75,z,6,.16,.112)
     put(iron,s*2.5,3.34,z,.14,1.21,.12,0,0,s*.8)
     const sag=.54+rand()*.76
     const curve=new T.QuadraticBezierCurve3(new T.Vector3(s*.15,3.76,z),new T.Vector3(s*.8,3.7-sag*2,z-.24),new T.Vector3(s*1.7,3.76,z))
     const cable=new T.Mesh(new T.TubeGeometry(curve,22,.017,6,false),weather(new T.MeshStandardMaterial({color:j%2?clay:dark})))
     room.add(cable)
   }
 }
 // Compact seed incubator at the end of the aisle
 cyl(iron,0,.44,11,.456,.88)
 for(const y of [.1,.78,1,2.12])cyl(cream,0,y,11,.49,.115)
 cyl(lime,0,.9,11,.464,.045)
 for(const s of [-1,1])cyl(silver,s*.39,1.53,11,.029,1.11)
 cyl(glow,0,2.045,11,.39,.023)
 cyl(iron,0,1.14,11,.22,.16)
 cyl(0x35281c,0,1.227,11,.19,.025)
 for(const [c,shapes] of batches){
   const mat=c.isMaterial?c:weather(new T.MeshStandardMaterial({color:c,roughness:.61,metalness:.18}))
   for(const [key,items] of Object.entries(shapes)){
     if(!items.length)continue
     const mesh=new T.InstancedMesh(key==='box'?box:tube,mat,items.length)
     items.forEach((m,i)=>mesh.setMatrixAt(i,m));room.add(mesh)
   }
 }
 room.visible=false
 return (state,time)=>{
   room.visible=!!state.done
   if(room.visible){
    // 수명이 다한 형광등 하나: 대부분 켜져 있다가 가끔 떨림
    const f=(time%7.3)<.7&&Math.sin(time*47)*Math.sin(time*13)>.15||(time%17)<.12
    failing.color.setScalar(f?.18:.92)
   }
   if(room.visible)lime.color.setScalar(.8+.16*Math.sin(time*2)).multiply(new T.Color(0x7bffd9))
 }
}
