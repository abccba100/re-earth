import * as T from 'three'
const RADIUS=.55,SLOP=6,MIN_PX=14
export function targeting(canvas,camera,getPoint,onSelect,enabled){
 const c=new T.Vector3(),e=new T.Vector3()
 let down=null
 canvas.style.cursor='grab'
 function hit(ev){
  const p=getPoint()
  if(!p)return false
  const r=canvas.getBoundingClientRect()
  if(!r.width||!r.height)return false
  camera.updateMatrixWorld()
  c.set(p[0],p[1],p[2])
  e.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(RADIUS).add(c)
  c.project(camera);e.project(camera)
  if(Math.abs(c.z)>1||Math.abs(e.z)>1)return false
  const dx=ev.clientX-r.left-(c.x*.5+.5)*r.width,dy=ev.clientY-r.top-(.5-c.y*.5)*r.height
  const radius=Math.hypot((e.x-c.x)*.5*r.width,(e.y-c.y)*.5*r.height)
  return Math.hypot(dx,dy)<=Math.max(radius,MIN_PX)
 }
 const moved=ev=>Math.hypot(ev.clientX-down.x,ev.clientY-down.y)>SLOP
 function onDown(ev){
  down=ev.isPrimary&&ev.button===0&&enabled()?{id:ev.pointerId,x:ev.clientX,y:ev.clientY,drag:false}:null
 }
 function onMove(ev){
  if(down&&down.id===ev.pointerId){
   if(!down.drag&&moved(ev))down.drag=true
   if(down.drag)canvas.style.cursor='grabbing'
   return
  }
  canvas.style.cursor=ev.pointerType==='mouse'&&enabled()&&hit(ev)?'pointer':'grab'
 }
 function onUp(ev){
  const d=down
  down=null
  canvas.style.cursor=ev.pointerType==='mouse'&&enabled()&&hit(ev)?'pointer':'grab'
  if(d&&d.id===ev.pointerId&&!d.drag&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<=SLOP&&enabled()&&hit(ev))onSelect()
 }
 function onCancel(){down=null;canvas.style.cursor='grab'}
 canvas.addEventListener('pointerdown',onDown)
 canvas.addEventListener('pointermove',onMove)
 canvas.addEventListener('pointerup',onUp)
 canvas.addEventListener('pointercancel',onCancel)
 const onLost=()=>{down=null},onLeave=()=>{if(!down)canvas.style.cursor='grab'}
 canvas.addEventListener('lostpointercapture',onLost)
 canvas.addEventListener('pointerleave',onLeave)
 return()=>{
  canvas.removeEventListener('lostpointercapture',onLost)
  canvas.removeEventListener('pointerleave',onLeave)
  canvas.removeEventListener('pointerdown',onDown)
  canvas.removeEventListener('pointermove',onMove)
  canvas.removeEventListener('pointerup',onUp)
  canvas.removeEventListener('pointercancel',onCancel)
 }
}
