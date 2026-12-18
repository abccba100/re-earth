import * as THREE from 'three'

// 죽은 지표: 사진 원경 + 지평선 안개 + 먼지막 + 먼지 알갱이. 돌풍이 오면 빛이 어두워지고 멀리 번개가 친다.
export function landscape(scene) {
  let seed = 715
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const W = 4096, H = 2048, horizon = 1150
  const layer = (w=W,h=H) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    return canvas.getContext('2d')
  }
  let c = layer()
  function mount(depth, transparent = false) {
    const map = new THREE.CanvasTexture(c.canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.MirroredRepeatWrapping
    map.repeat.x = 3
    map.anisotropy = 4
    const mat = new THREE.MeshBasicMaterial({map, transparent, fog:false, toneMapped:false, depthWrite:!transparent})
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3 * W, H * 5), mat)
    map.repeat.y = 5
    map.offset.y = -2
    plane.scale.setScalar(depth / 1170)
    plane.position.set(0,1.6 + (horizon-H/2)*plane.scale.y,-depth)
    scene.add(plane)
    return mat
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
  function streaks(n,y0,y1,colors,len=420,thick=14) {
    for(let i=0;i<n;i++){
      const x=rand()*W,y=y0+rand()*(y1-y0),w=rand()*len+60
      c.fillStyle=colors[i%colors.length]
      c.beginPath()
      c.ellipse(x,y,w,rand()*thick+2,-.02+rand()*.03,0,Math.PI*2)
      c.fill()
    }
  }
  // 주 배경: 사진 한 장을 눈높이 원통에 감는다 (지평선이 눈높이에 오도록)
  const R=60,arc=Math.PI*10/9,span=2.1,tall=R*arc/span*9/16
  const photoMat=new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false,color:0xd8d2c4})
  const backdrop=new THREE.Mesh(new THREE.CylinderGeometry(R,R,tall,64,1,true,Math.PI-arc/2,arc),photoMat)
  // 지평선을 눈높이보다 조금 내려 창 안에 폐허와 해가 함께 들어오게
  backdrop.position.set(0,1.6-4.5+tall*(640/1152-.5),0)
  backdrop.renderOrder=-2
  new THREE.TextureLoader().load('/tex/wasteland.webp',map=>{
    map.colorSpace=THREE.SRGBColorSpace
    map.wrapS=THREE.MirroredRepeatWrapping
    map.repeat.x=-span;map.offset.x=.5+span/2
    map.anisotropy=8
    photoMat.map=map;photoMat.needsUpdate=true
    scene.add(backdrop)
    far=photoMat
  },undefined,()=>painted())
  // 지평선 먼지 안개: 사진 앞에 한 겹, 돌풍 때 짙어짐
  c=layer(64,512)
  c.fillStyle=gradient(0,512,'#b39d7700','#b39d775c','#b39d7790','#a08a6648','#a08a6600');c.fillRect(0,0,64,512)
  const hazeMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c.canvas),transparent:true,opacity:.12,depthWrite:false,fog:false,toneMapped:false})
  hazeMat.map.colorSpace=THREE.SRGBColorSpace
  const hazeWall=new THREE.Mesh(new THREE.PlaneGeometry(90,14),hazeMat)
  hazeWall.position.set(0,1.2,-24)
  scene.add(hazeWall)

  // 사진을 못 불러오면 손으로 그린 원경·근경으로 대신한다
  let far,near
  function painted(){
  c=layer()
  // 하늘: 회갈색 스모그, 지평선 쪽으로 황토빛 먼지
  const sun=2415, sunY=905
  rect(0,0,W,H,gradient(380,1150,'#3c3a35','#57524a','#7f7461','#a49274','#b6a382'))
  glow(sun,sunY,560,'#cdb98a38')
  glow(sun,sunY,170,'#e3d4a855')
  // 해: 매연 너머 흐릿한 원반, 눈부시지 않게
  c.fillStyle='#e6dcc0c8'
  c.beginPath(); c.arc(sun,sunY,30,0,2*Math.PI); c.fill()
  glow(sun,sunY,60,'#efe4c860')
  // 해를 가로지르는 매연 띠
  streaks(260,520,1080,['#4a443b30','#6b615128','#a8977a1c','#3a362f24'],520,18)
  streaks(40,sunY-50,sunY+40,['#5d554a40','#7a6e5c36'],300,6)
  // 위쪽 두꺼운 먼지 구름
  for(let i=0;i<70;i++){
    const x=rand()*W,y=380+rand()*360
    const r=120+rand()*260
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,rand()>.5?'#2f2c2740':'#4b453c38')
    g.addColorStop(1,'#2f2c2700')
    c.fillStyle=g;c.beginPath();c.ellipse(x,y,r*2.4,r*.55,0,0,Math.PI*2);c.fill()
  }
  function ridge(y,amp,color,phase,rough=.3) {
    const pts=[[0,H]]
    let d=0
    for(let x=0;x<W+3;x+=2){
      d=.88*d+rand()-.5
      const wave = Math.sin(x*.016+phase)+.58*Math.sin(x*.035)+.3*Math.sin(x*.071+phase)+.15*Math.sin(x*.17)
      pts.push([x,y+amp*(wave+d*rough)])
    }
    pts.push([W,H])
    path(pts,color)
  }
  // 깊이마다 안개를 한 겹씩 덮어 멀수록 하늘색에 녹아들게
  const haze=(y,h,a)=>rect(0,y-h,W,h+40,gradient(y-h,y+40,'#b3a07f00','#b3a07f'+a,'#b3a07f'+a))
  // 무너진 건물: 부러진 꼭대기, 기울기, 드러난 철골
  function tower(x,y,w,h,color,lean,edge) {
    c.save()
    c.translate(x,y)
    c.rotate(lean)
    // 부러진 윤곽
    const cut=rand()
    const pts=[[0,0],[0,-h*(.75+cut*.25)]]
    const steps=3+Math.floor(rand()*4)
    for(let k=1;k<steps;k++) pts.push([w*k/steps,-h*(.55+rand()*.45)])
    pts.push([w,-h*(.6+rand()*.4)],[w,0])
    path(pts,color)
    // 층 사이 빈 창: 하늘이 비쳐 보임
    for(let k=8;k<h*.9;k+=7) if(rand()<.35) rect(w*(.1+rand()*.5),-k,w*rand()*.35,2,edge)
    // 드러난 철골
    for(let j=0;j<3;j++) rect(rand()*w,-h*(.9+rand()*.15),1,h*.2*rand(),color)
    c.restore()
  }
  // 가장 먼 도시: 거의 안개에 묻힘
  ridge(1112,16,'#a39073',.5)
  for(let i=0;i<220;i++){
    const x=rand()*W
    tower(x,1140,rand()*24+5,rand()*80+10,'#97856a',(rand()-.5)*.08,'#ad9b7c')
  }
  haze(1140,120,'90')
  ridge(1130,20,'#8a785e',2)
  // 중간 도시
  for(let i=0;i<120;i++){
    const x=rand()*W
    tower(x,1165,rand()*30+6,rand()*110+14,'#76664f',(rand()-.5)*.14,'#9a8a6e')
  }
  haze(1165,90,'70')
  ridge(1152,13,'#6c5d48',5)
  // 가까운 폐허: 기울어진 고층 잔해
  for (const [x,w,h,lean] of [[1490,50,109,-.15],[1580,27,165,.08],[1650,65,185,-.02],[1740,31,234,-.12],[1772,42,141,-.09],[1870,19,86,0],[2010,38,54,.17],[2164,18,102,.05],[2600,58,148,.12],[2680,20,191,.21],[2790,80,66,0],[3300,44,120,-.06],[700,36,140,.1],[880,60,90,-.03]]){
    tower(x,1180,w,h,'#55493b',lean,'#8b7b62')
  }
  haze(1180,70,'48')
  ridge(1172,14,'#5e503f',9)
  ridge(1188,10,'#4f4336',5)
  rect(0,1185,W,H,gradient(1185,1420,'#6e604b','#594c3c','#3a3129'))
  // 지평선 먼지 띠
  rect(0,1060,W,170,gradient(1060,1230,'#b6a38200','#b6a3826a','#a8957500'))
  far=mount(56)

  c=layer()
  // 무너진 고가 선로 잔해
  for(const x of [1250,1430,1610,1790,2670,2850]){
    rect(x,1120,13,128,'#2f2924')
    rect(x+12,1120,3,128,'#5a4c3e')
    rect(x-24,1110,61,13,'#352d27')
    path([[x-24,1120],[x,1144],[x+16,1144],[x+37,1120]],'#3a312a')
    if(x===1790||x===2670) {
      // 끊어진 상판이 바닥으로 늘어짐
      path([[x,1108],[x+70,1110],[x+150,1230],[x+138,1236],[x+60,1116],[x,1114]],'#2f2924')
      continue
    }
    rect(x,1108,180,6,'#2f2924')
    rect(x,1107,180,1,'#8a7a62')
    c.beginPath()
    c.moveTo(x,1112)
    c.quadraticCurveTo(x+100,1175,x+180,1112)
    c.strokeStyle='#2a2420'
    c.lineWidth=2
    c.stroke()
  }
  // 쓰러진 송전탑
  c.save();c.translate(3150,1215);c.rotate(-.55)
  c.strokeStyle='#2c2621';c.lineWidth=3
  for(let k=0;k<9;k++){c.beginPath();c.moveTo(-14+k*1.2,-k*22);c.lineTo(14-k*1.2,-k*22-22);c.moveTo(14-k*1.2,-k*22);c.lineTo(-14+k*1.2,-k*22-22);c.stroke()}
  c.lineWidth=4;c.beginPath();c.moveTo(-16,0);c.lineTo(-3,-200);c.moveTo(16,0);c.lineTo(3,-200);c.stroke()
  c.restore()
  // 말라 죽은 나무
  function deadTree(x,y,s){
    c.strokeStyle='#241f1b';c.lineCap='round'
    const branch=(x,y,a,l,w)=>{
      if(l<5)return
      const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l
      c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
      branch(x2,y2,a-.35-rand()*.4,l*(.6+rand()*.15),w*.65)
      if(rand()<.7)branch(x2,y2,a+.3+rand()*.4,l*(.5+rand()*.2),w*.6)
    }
    branch(x,y,-Math.PI/2+(rand()-.5)*.2,38*s,5*s)
  }
  for(const [x,s] of [[980,1.1],[1120,.7],[2300,.9],[3480,1.3],[3620,.6],[560,.8]]) deadTree(x,1236+rand()*30,s)
  // 모래 언덕: 회갈색, 바람 자국
  for(let n=0;n<4;n++){
    const y=1180+n*42
    const points=[[0,H]]
    for(let x=0;x<=W;x+=4) {
      points.push([x,y+17*Math.sin(x*.008+n*2)+22*Math.sin(x*.014+n)+rand()*1.6])
    }
    points.push([W,H])
    path(points,gradient(y-35,y+48,'#8f7d61','#625341','#382f27'))
  }
  ridge(1338,21,gradient(1280,1440,'#54473a','#29231e'),6)
  // 잔해 조각
  for(let i=0;i<4200;i++){
    const x=rand()*W,y=1280+rand()*550,w=1+rand()**5*28
    path([[x-w,y],[x-w*.4,y-w*.3],[x+w*.5,y-w*.45],[x+w,y]],'#1e1a1670')
    rect(x,y-w*.43,w*.5,.7,'#a8957548')
  }
  // 근경 위로 옅은 먼지 안개
  rect(0,1100,W,300,gradient(1100,1400,'#a8957500','#a8957530','#a8957500'))
  near=mount(14,true)

  }

  // 바람에 끌려가는 먼지막: 가로로 흐르는 얇은 띠
  c=layer(1024,512)
  for(let i=0;i<260;i++){
    const x=rand()*1024,y=rand()*512,w=60+rand()*320
    const g=c.createLinearGradient(x-w,0,x+w,0)
    g.addColorStop(0,'#c2ad8400');g.addColorStop(.5,rand()>.5?'#c2ad8430':'#8f7d6126');g.addColorStop(1,'#c2ad8400')
    c.fillStyle=g;c.beginPath();c.ellipse(x,y,w,2+rand()*9,0,0,Math.PI*2);c.fill()
  }
  const sheetMap=new THREE.CanvasTexture(c.canvas)
  sheetMap.colorSpace=THREE.SRGBColorSpace
  sheetMap.wrapS=sheetMap.wrapT=THREE.RepeatWrapping
  sheetMap.repeat.set(3,1)
  const sheet=new THREE.MeshBasicMaterial({map:sheetMap,transparent:true,opacity:.3,depthWrite:false,fog:false,toneMapped:false})
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(60,9),sheet)
  veil.position.set(0,2.2,-9.5)
  scene.add(veil)

  // 떠다니는 먼지 알갱이
  const geom=new THREE.BufferGeometry()
  const p=new Float32Array(3*520)
  for(let j=0;j<p.length;j+=3){
    p[j]=rand()*22-11
    p[j+1]=rand()*5
    p[j+2]=-6.4-rand()*6
  }
  geom.setAttribute('position',new THREE.BufferAttribute(p,3))
  const dust=new THREE.Points(geom,new THREE.PointsMaterial({size:.016,color:0xcdb995,transparent:true,opacity:.5,depthWrite:false,toneMapped:false}))
  scene.add(dust)

  // 돌풍(빛이 어두워짐)과 먼 번개
  let gStart=14,gLen=8,boltAt=22,bolt=-9,storm=0
  // 2장 먼지 폭풍: setStorm(0~1)로 돌풍 세기를 그 아래로 내려가지 않게 붙잡는다
  const step=t=>{
    for(let j=0;j<p.length;j+=3){
      p[j]+= .018+.012*Math.sin(j+t)
      if(p[j]>11)p[j]-=22
    }
    geom.attributes.position.needsUpdate=true
    dust.position.y=Math.sin(t*.5)*.2
    if(t>gStart+gLen){gStart=t+18+rand()*26;gLen=6+rand()*5}
    const u=(t-gStart)/gLen,gust=Math.max(storm,u>0&&u<1?Math.sin(u*Math.PI)**2:0)
    sheetMap.offset.x=(sheetMap.offset.x+.0006+gust*.004)%1
    sheetMap.offset.y=Math.sin(t*.13)*.04
    sheet.opacity=.22+gust*.55
    if(t>boltAt){bolt=t;boltAt=t+9+rand()*25}
    const flash=t-bolt<.32?Math.max(0,Math.sin((t-bolt)*60))*(1-(t-bolt)/.32):0
    const light=1-gust*.32
    far?.color.setScalar((far===photoMat?.86:1)*(light+flash*.4))
    near?.color.setScalar(light*.96+flash*.12)
    hazeMat.opacity=.1+gust*.45
    dust.material.opacity=.45+gust*.35
  }
  step.setStorm=k=>{storm=Math.max(0,Math.min(1,k||0))}
  return step
}
