import * as THREE from 'three'

// Distant matte painting with a separate foreground for parallax.
export function landscape(scene) {
  let seed = 715
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const W = 4096, H = 2048, cx = 2048, horizon = 1150
  const layer = () => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    return canvas.getContext('2d')
  }
  let c = layer()
  function mount(depth, transparent = false) {
    const map = new THREE.CanvasTexture(c.canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.MirroredRepeatWrapping
    map.repeat.x = 3
    map.anisotropy = 4
    const mat = new THREE.MeshBasicMaterial({map, transparent, fog:false, toneMapped:false})
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3 * W, H * 5), mat)
    map.repeat.y = 5
    map.offset.y = -2
    plane.scale.setScalar(depth / 1170)
    plane.position.set(0,1.6 + (horizon-H/2)*plane.scale.y,-depth)
    scene.add(plane)
  }
  function gradient(y, end, ...colors) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((a,i) => g.addColorStop(i/(colors.length-1), a))
    return g
  }
  function rect(x,y,w,h,color) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function path(points,color) {
    c.fillStyle = color
    c.beginPath()
    for (const [x,y] of points) c.lineTo(x,y)
    c.fill()
  }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color)
    g.addColorStop(1,color.slice(0,7)+'00')
    rect(x-r,y-r,2*r,2*r,g)
  }
  const sun=2415
  rect(0,0,W,H,gradient(450,1140,'#655879','#c97877','#ffab78','#ffdb94'))
  glow(sun,1002,630,'#fff798b0')
  // Wisps dragged by high winds
  for(let i=0;i<180;i++){
    const x=rand()*W,y=585+rand()*480,w=rand()*260+15
    const color=rand()>.6?'#86405915':'#ffe4b22b'
    for(let k=0;k<18;k++){
      const u=rand(),xx=x+u*w,yy=y-12*u+rand()*8
      c.fillStyle=color
      c.beginPath()
      c.ellipse(xx,yy,rand()*w*.4,rand()*8*Math.sin(u*Math.PI),-.036,0,Math.PI*2)
      c.fill()
    }
  }
  glow(sun,1002,185,'#fff68aae')
  glow(sun,1002,74,'#fffdd1')
  c.fillStyle='#fffee4'
  c.beginPath()
  c.arc(sun,1002,42,0,2*Math.PI)
  c.fill()
  function ridge(y,amp,color,phase) {
    const pts=[[0,H]]
    let d=0
    for(let x=0;x<W+3;x+=2){
      d=.88*d+rand()-.5
      const wave = Math.sin(x*.016+phase)+.58*Math.sin(x*.035)+.3*Math.sin(x*.071+phase)+.15*Math.sin(x*.17)
      pts.push([x,y+amp*(wave+d*.3)])
    }
    pts.push([W,H])
    path(pts,color)
  }
  ridge(1099,19,'#e7a074',.5)
  ridge(1110,23,'#da896b',2)
  // Torn city silhouette. Broken floors reveal the sky between columns.
  function tower(x,y,w,h,color,lean) {
    c.save()
    c.translate(x,y)
    c.rotate(lean)
    rect(0,-h,w,h,color)
    rect(w*.82,-h,w*.18,h,'#ffc38c42')
    rect(w-1.5,-h,1.5,h,'#ffc89b65')
    for(let j=0;j<5;j++) {
      const u=rand()*w
      rect(u,-h,1+rand()*w*.19,-rand()*h*.16,color)
    }
    for(let j=0;j<3;j++) rect(rand()*w,-h,1,-rand()*h*.34,color)
    for(let k=6;k<h;k+=6) {
      rect(-1,-k,w+2,1,'#482f443d')
      if (rand()<.6) rect(w*.2,-k,w*.4,1,'#ffc2a052')
    }
    if (w>22) {
      rect(w*.1,-h,3,h,'#34253b4d')
      rect(w*.53,-h,2,h,'#34253b4d')
      rect(-3,-h*.83,w+6,6,color)
    }
    c.restore()
  }
  for(let i=0;i<300;i++) {
    const x=rand()*W
    if(Math.abs(x-sun)>110) tower(x,1160,rand()*20+4,rand()*68+8,'#bf7968',0)
  }
  ridge(1151,14,'#c37965',5)
  for (const [x,w,h,lean] of [[1490,50,109,-.15],[1580,27,165,.08],[1650,65,185,-.02],[1740,31,234,-.09],[1772,42,141,-.09],[1870,19,86,0],[2010,38,54,.17],[2164,18,102,.05],[2600,58,148,.12],[2680,20,191,.07],[2790,80,66,0]]){
    tower(x,1170,w,h,'#9f6060',lean)
  }
  glow(sun,1080,400,'#ffd77f84')
  rect(0,1070,W,150,gradient(1070,1200,'#ffbd8600','#ffbe86bf'))
  ridge(1167,15,'#ae665a',9)
  ridge(1184,10,'#925258',5)
  rect(0,1180,W,H,gradient(1180,1410,'#de906702','#d78e65','#72414a'))
  mount(56)
  c=layer()
  // Remnants of an elevated rail line
  for(const x of [1250,1430,1610,1790,2670,2850]){
    rect(x,1120,13,128,'#653e49')
    rect(x+12,1120,3,128,'#aa6253')
    rect(x-24,1110,61,13,'#71404a')
    path([[x-24,1120],[x,1144],[x+16,1144],[x+37,1120]],'#76434a')
    if(x===1790) continue
    rect(x,1108,180,6,'#603746')
    rect(x,1107,180,1,'#f9b389')
    c.beginPath()
    c.moveTo(x,1112)
    c.quadraticCurveTo(x+100,1175,x+180,1112)
    c.strokeStyle='#784046'
    c.lineWidth=2
    c.stroke()
  }
  for(let n=0;n<4;n++){
    const y=1180+n*42
    const points=[[0,H]]
    for(let x=0;x<=W;x+=4) {
      points.push([x,y+17*Math.sin(x*.008+n*2)+22*Math.sin(x*.014+n)+rand()*1.6])
    }
    points.push([W,H])
    path(points,gradient(y-35,y+48,'#f9ad75','#bd6f56','#603943'))
  }
  ridge(1338,21,gradient(1280,1440,'#9c5c4b','#4a3240'),6)
  for(let i=0;i<4600;i++){
    const x=rand()*W,y=1280+rand()*550,w=1+rand()**5*28
    path([[x-w,y],[x-w*.4,y-w*.3],[x+w*.5,y-w*.45],[x+w,y]],'#3b273768')
    rect(x,y-w*.43,w*.5,.7,'#ffc78274')
  }
  mount(14,true)
  const geom=new THREE.BufferGeometry()
  const p=new Float32Array(3*340)
  for(let j=0;j<p.length;j+=3){
    p[j]=rand()*22-11
    p[j+1]=rand()*5
    p[j+2]=-6.4-rand()*6
  }
  geom.setAttribute('position',new THREE.BufferAttribute(p,3))
  const dust=new THREE.Points(geom,new THREE.PointsMaterial({size:.017,color:0xffdfad,transparent:true,opacity:.63,depthWrite:false,toneMapped:false}))
  scene.add(dust)
  return t=>{
    dust.position.x=Math.sin(t*.2)*2.6
    dust.position.y=Math.sin(t*.5)*.26
  }
}
