import * as T from 'three'
export function gardening(scene){
 const seed=new T.Mesh(new T.SphereGeometry(.019,12,8),new T.MeshStandardMaterial({color:0xf9d577}))
 seed.scale.set(1,.54,1.45)
 const pebbles=new T.InstancedMesh(new T.DodecahedronGeometry(.012),new T.MeshStandardMaterial(),180)
 const m=new T.Object3D()
 for(let i=0;i<180;i++){
 const a=i*2.4,r=.185*Math.sqrt(i/180)
 m.position.set(Math.sin(a)*r,1.135,Math.cos(a)*r-3.65)
 m.scale.setScalar(.4+Math.random()*.7);m.rotation.set(i,0,i);m.updateMatrix()
 pebbles.setMatrixAt(i,m.matrix);pebbles.setColorAt(i,new T.Color([0x795138,0x996344,0x553823][i%3]))
 }
 const drops=new T.InstancedMesh(new T.SphereGeometry(.008,5,4),new T.MeshBasicMaterial({color:0xabedff,transparent:true,opacity:.8}),80)
 const spout=new T.Group()
 for(const [r,y,h,c] of [[.035,.23,.43,0x789598],[.08,.038,.09,0xd67b23],[.077,-.01,.014,0x485252]]){
 const tube=new T.Mesh(new T.CylinderGeometry(r===.08?.035:r,r,h,24),new T.MeshStandardMaterial({color:c}))
 tube.position.y=y;spout.add(tube)
 }
 spout.position.set(.24,1.53,-3.55);spout.rotation.z=-.88
 scene.add(spout,drops,seed,pebbles)
 const vial=new T.Group(),grains=new T.Group()
 scene.add(vial,grains)
 for(const [r,h,y,c] of [[.054,.16,.08,0x496c68],[.057,.06,.08,0xffe9bb],[.059,.026,.016,0xf48a32],[.043,.014,-.004,0x181c1a],[.05,.01,.16,0x90aca6]]){
 const m=new T.Mesh(new T.CylinderGeometry(r,r,h,24),new T.MeshStandardMaterial({color:c}))
 m.position.y=y;vial.add(m)
 }
 for(let i=0;i<42;i++){
 const m=new T.Mesh(new T.DodecahedronGeometry(.009+i%4*.002),new T.MeshStandardMaterial({color:i%2?0x90572e:0x69381f}))
 grains.add(m)
 }
 let last='',when=-10
 function effect(flag,clock){last=flag;when=clock}
 function update(state,time,f=0){
 const t=time-when
 const planting=f>0&&[2,8,9].includes(state.step)
 const pouring=f>0&&state.step===4
 vial.visible=planting
 if(planting){
  const x=state.step===8?-.85:state.step===9?.85:0
  vial.position.set(x+.035+.4*(1-f)**3,1.53+.13*(1-f),-3.63)
  vial.rotation.z=-.35-.7*f
 }
 grains.visible=f>0&&state.step===1
 if(grains.visible)grains.children.forEach((m,i)=>{
  const u=(f*1.65+i/42)%1
  m.position.set(Math.cos(i*1.72)*.14,1.15+.36*(1-u*u),-3.65+.13*Math.sin(i))
  m.rotation.x=time*4+i
 })
 
 seed.visible=!!state.seed&&!state.power
 seed.position.set(0,1.15+(last==='seed'?Math.max(0,.38-t*t*1.8):0),-3.65)
 pebbles.visible=!!state.soil
 pebbles.position.y=last==='soil'?Math.max(0,.13-t*.34):0
 pebbles.material.color.setScalar(state.water?.36:1)
 const pourTime=pouring?f*1.12:1.12+t
 drops.visible=spout.visible=pouring||(last==='water'&&t<.73)
 if(!drops.visible)return
 spout.position.x=.24+Math.max(0,Math.max(.35-pourTime,pourTime-1.45))*2
 drops.visible=pourTime>.33&&pourTime<1.55
 for(let i=0;i<80;i++){
 const f=(pourTime*2.1+i*.137)%1
 m.position.set(.24-.23*f+Math.sin(i*9)*.04,1.53-.39*f*f,-3.55-.1*f+Math.cos(i)*.05)
 m.scale.set(1,1.9,1);m.rotation.set(0,0,-.58);m.updateMatrix();drops.setMatrixAt(i,m.matrix)
 }
 drops.instanceMatrix.needsUpdate=true
 }
 return {effect,update}
}
