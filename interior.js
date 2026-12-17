import * as THREE from 'three'
import {weather} from './weather.js'

// The long axis of a panel texture is vertical on a wall and fore/aft on the floor.
export function interior(scene) {
  let seed=3901
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  function panel(base,kind,number='') {
    const canvas=document.createElement('canvas')
    canvas.width=512; canvas.height=768
    const c=canvas.getContext('2d')
    const rect=(color,...args)=>{ c.fillStyle=color;c.fillRect(...args) }
    rect(base,0,0,512,768)
    const metal=kind==='deck'
    if(metal) {
      for(let i=0;i<2;i++){
        c.lineWidth=3
        c.strokeStyle=i?'#1b2225':'#ffffff33'
        c.beginPath(); c.roundRect(14,15-i*2,484,738,24);c.stroke()
      }
      for(let y=65;y<720;y+=19) for(let x=40;x<470;x+=29){
        const xx=x+((y-65)%38?12:0)
        rect('#11171a3a',xx,y,14,4);rect('#ffffff18',xx,y+4,14,1)
      }
      for(const y of [30,720]) {
        rect('#272e31',200,y,112,15);rect('#abb0aa',200,y+15,112,2)
        rect('#495154',208,y+1,96,5)
      }
    } else if(kind==='wall'){
      rect('#98927f',0,510,512,258)
      rect('#e77929',0,486,512,18)
      rect('#313839',0,510,512,5)
      c.fillStyle='#3e413c'
      c.font='900 148px sans-serif'
      c.fillText(number,50,306)
      c.font='bold 21px monospace'
      c.fillText('BIO  /  RESERVE',60,346)
      rect('#353838',60,371,43,7)
      for(let i=0;i<12;i++) rect('#56574c',57+rand()*75,553+6*i,rand()*94,2)
      for(let i=0;i<8;i++){
        rect('#262c2c',302,560+i*13,144,7);rect('#efe2ca',302,567+i*13,144,2)
      }
    }
    for(let side=0;side<4;side++){
      const vertical=side%2===0
      const tx=side===2?512:0,ty=side===3?768:0
      const grd=c.createLinearGradient(tx,ty,tx+(vertical?(tx?-46:46):0),ty+(vertical?0:(ty?-54:54)))
      grd.addColorStop(0,'#130d07aa');grd.addColorStop(.18,'#311b1140');grd.addColorStop(1,'#37231100')
      rect(grd,0,0,512,768)
    }
    for(const x of [37,475]) for(const y of [40,728]) {
      for(const [r,col] of [[11,'#fffa'],[10,'#292922'],[6,'#77756a']]){
        c.beginPath();c.fillStyle=col;c.arc(x,y+(r===11?2:0),r,0,7);c.fill()
      }
      rect('#333',x-5,y-1,10,2)
    }
    for(let i=0;i<3900;i++){
      const edge=rand()**5*240
      rect(rand()<.6?'#2d211733':'#fff5',rand()<.5?edge:512-edge,rand()*768,rand()*4,rand()*5)
    }
    for(let i=0;i<120;i++){
      c.strokeStyle=rand()<.5?'#fff2':'#22160825';c.beginPath()
      const x=rand()*512,y=rand()*768
      c.moveTo(x,y);c.lineTo(x+rand()*25,y+rand()*80);c.stroke()
    }
    const data=c.getImageData(0,0,512,768)
    for(let i=0;i<data.data.length;i+=4){
      const d=(rand()-.5)*20
      for(let k=0;k<3;k++)data.data[i+k]+=d
    }
    c.putImageData(data,0,0)
    const map=new THREE.CanvasTexture(canvas)
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
    // 사진 텍스처(코덱스 생성)를 겹쳐 실제 녹·때·얼룩을 입힌다. 못 불러오면 절차 텍스처 그대로.
    const photo={deck:'floor',wall:'wall',plain:'concrete'}[kind]
    const img=new Image()
    img.onload=()=>{
      c.save()
      c.globalCompositeOperation='soft-light';c.globalAlpha=1
      c.drawImage(img,0,0,512,768)
      c.globalCompositeOperation='multiply';c.globalAlpha=metal?.55:.45
      c.drawImage(img,0,0,512,768)
      c.restore()
      map.needsUpdate=true
    }
    img.src='/tex/'+photo+'.webp'
    return new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.008,roughness:.73,metalness:metal?.24:.05})
  }
  const paint=(color,metalness=.24)=>weather(new THREE.MeshStandardMaterial({color,roughness:.56,metalness}))
  const iron=paint(0x414749),dark=paint(0x171e22),silver=paint(0x929691,.48),ivory=paint(0xccc2a7,.1),orange=paint(0xb4552a)
  const lamp=new THREE.MeshBasicMaterial({color:0xffecd0})
  const amber=new THREE.MeshBasicMaterial({color:0xff983e})
  const floor=panel('#60696a','deck'),wall=panel('#d5cdb8','wall','07'),plain=panel('#c7bfa9','plain')
  const cube=new THREE.BoxGeometry(),pipe=new THREE.CylinderGeometry(1,1,1,12)
  const groups=new Map(),obj=new THREE.Object3D()
  function add(m,x,y,z,w,h,d,ry=0,rz=0,rx=0,geo=cube){
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
    if(!groups.has(m))groups.set(m,new Map())
    const byShape=groups.get(m)
    if(!byShape.has(geo))byShape.set(geo,[])
    byShape.get(geo).push(obj.matrix.clone())
  }
  const rail=(m,x,y,z,r,len,horizontal=false)=>add(m,x,y,z,r,len,r,0,horizontal?Math.PI/2:0,horizontal?0:Math.PI/2,pipe)
  add(dark,0,-.12,0,12.2,.13,12.2)
  add(dark,0,4.1,0,12.2,.2,12.2)
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
    const x=i*1.5-5.25,z=j*2-5
    add(floor,x,-.035,z,1.49,.07,1.99)
    add(plain,x,4,z,1.477,.078,1.98)
  }
  for(const s of [-1,1]){
    // recessed cable trenches edging the walkway
    add(dark,s*1.5,.002,0,.22,.005,12)
    for(let j=0;j<160;j++) add(iron,s*1.5,.006,j*.075-5.96,.198,.008,.043)
    for(let j=0;j<12;j++) add(orange,s*1.335,.003,j-5.5,.036,.005,.96)
    add(dark,s*6.09,2,0,.2,4,12.1)
    for(let j=0;j<8;j++) {
      add(j%3===1?wall:plain,6*s,1.99,j*1.5-5.25,1.481,3.41,.13,-s*Math.PI/2)
    }
    add(iron,5.92*s,.19,0,.18,.38,12)
    add(silver,5.81*s,.34,0,.04,.04,12)
    for(let i=0;i<4;i++)rail([iron,orange,silver,dark][i],s*(4.04+i*.26),3.73,0,.106,12)
    rail(iron,s*.58,3.83,0,.083,12)
    for(let j=0;j<4;j++){
      const z=j*3-4.5
      add(dark,s*2.32,3.835,z,.56,.24,2.72)
      add(silver,s*2.32,3.706,z,.465,.05,2.64)
      for(const edge of [-1,1])add(lamp,s*2.32+edge*.093,3.669,z,.15,.03,2.48)
      for(const dz of [-.97,.97])add(iron,s*2.32,3.653,z+dz,.5,.045,.046)
    }
    for(let j=0;j<=4;j++) {
      const z=j*2.9-5.8
      add(dark,5.8*s,1.86,z,.42,3.72,.26)
      add(iron,5.58*s,1.48,z,.083,2.96,.19)
      add(orange,5.53*s,1.48,z,.032,.31,.205)
      add(dark,5.28*s,3.24,z,.31,1.55,.264,0,s*Math.PI/4)
      add(silver,5.185*s,3.14,z,.043,1.35,.163,0,s*Math.PI/4)
      add(iron,0,3.84,z,10.95,.25,.24)
      add(iron,4.42*s,3.594,z,1.2,.055,.15)
    }
    // Observation window reveals, trim and structural posts
    for(const z of [-6,6]){
      const width=z<0?2:4.4
      add(plain,(6-width/2)*s,2,z,width,4,.2)
      add(iron,(6-width/2)*s,.24,z-Math.sign(z)*.13,width,.48,.14)
    }
    add(iron,s*4.085,2.22,-5.839,.22,2.8,.24)
    add(silver,s*4.165,2.22,-5.695,.055,2.78,.05)
    add(dark,s*3.985,2.22,-5.96,.095,2.55,.13)
    add(iron,s*3.12,2.22,-5.97,.067,2.55,.147)
    add(silver,s*3.12,2.22,-5.885,.025,2.55,.025)
    for(const t of [-1,1]){
      add(iron,s*3.89,2.23+1.13*t,-5.84,.18,.54,.23,0,s*t*Math.PI/4)
    }
    for(let i=0;i<6;i++)add(silver,4.07*s,1.17+i*.42,-5.706,.038,.038,.03)
    add(dark,1.79*s,1.7,5.9,.38,3.4,.44)
    add(orange,1.77*s,1.66,5.665,.15,3.32,.058)
    add(amber,1.78*s,2.59,5.629,.085,.46,.03)
  }
  add(plain,0,3.65,6,3.2,.7,.2)
  add(iron,0,3.42,5.89,3.96,.24,.5)
  add(dark,0,.49,-6,8,.98,.26)
  for(let i=-3;i<=3;i++) add(plain,i*1.13,.48,-5.817,1.107,.77,.14)
  add(iron,0,3.74,-6,8,.52,.25)
  for(const y of [.96,3.5]){
    add(dark,0,y,-5.956,8.12,.108,.26)
    add(iron,0,y,-5.789,8.28,.151,.25)
    add(silver,0,y-.014,-5.652,8.273,.016,.031)
  }
  add(ivory,0,.92,-5.693,8.24,.072,.62)
  for(let i=0;i<3;i++) rail(i===1?orange:iron,0,3.655+i*.115,-5.796,.05,8,true)
  // 관측창 유리의 먼지·손자국·물자국 (흰색=깨끗한 유리, 곱하기 합성)
  const grime=new THREE.TextureLoader().load('/tex/grime.webp',t=>{t.colorSpace=THREE.SRGBColorSpace})
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(8,2.5),new THREE.MeshBasicMaterial({map:grime,transparent:true,blending:THREE.MultiplyBlending,premultipliedAlpha:true,depthWrite:false,toneMapped:false}))
  glass.position.set(0,2.23,-5.86);glass.name='Window grime'
  scene.add(glass)
  for(const [material,byShape] of groups)for(const [geo,matrices] of byShape){
    const mesh=new THREE.InstancedMesh(geo,material,matrices.length)
    matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat))
    mesh.receiveShadow=true
    mesh.name='Bunker shell'
    scene.add(mesh)
  }
}
