import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { weather } from './weather.js'

export function props(scene) {
  const batches = new Map()
  const dry=new Set([0x2e1f15,0x3a281b]) // 흙 면: 풍화 제외
  // 127년 묵은 장비: 크림색·주황은 바래고 때가 탄 쪽으로
  const ink=0x262a2b, shell=0xb9ad92, steel=0x6f7674, orange=0xb95a2b, black=0x0e1315, rust=0x9c4a2e
  const glow = color => new THREE.MeshBasicMaterial({color})
  const cyan=glow(0x4a8a80), amber=glow(0xe8973a) // 청록 표시등은 먼지 낀 유리 너머처럼 흐리게
  const lamp=glow(0x635f58), live=glow(0xff6134)
  const pivot = new THREE.Object3D()
  // 상호작용 대상별로 메시를 따로 묶는다 (재질은 공유)
  const parts={}, mats=new Map()
  const part=name=>parts[name]??=(()=>{const g=new THREE.Group();g.name=name;scene.add(g);return g})()
  const pos = new THREE.Object3D()
  let seed=879
  function random(){ seed=seed*16807%2147483647; return seed/2147483647 }
  function site(x,z,angle=0){
    pivot.position.set(x,0,z)
    pivot.rotation.y=angle
    pivot.updateMatrix()
  }
  function add(geo,material,x,y,z,rx=0,rz=0){
    pos.position.set(x,y,z)
    pos.rotation.set(rx,0,rz)
    pos.updateMatrix()
    geo.applyMatrix4(pos.matrix).applyMatrix4(pivot.matrix)
    const flat=geo.index ? geo.toNonIndexed() : geo
    if(!batches.has(material)) batches.set(material,[])
    batches.get(material).push(flat)
  }
  function box(m,x,y,z,w,h,d,r=0,a=0){
    add(r? new RoundedBoxGeometry(w,h,d,1,r): new THREE.BoxGeometry(w,h,d),m,x,y,z,0,a)
  }
  function cyl(m,x,y,z,r,h,t=r,angle=0){
    add(new THREE.CylinderGeometry(t,r,h,32),m,x,y,z,angle)
  }
  const dial=(m,x,y,z,r,h=.025)=>cyl(m,x,y,z,r,h,r,Math.PI/2)
  function hose(m,r,...points){
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    add(new THREE.TubeGeometry(path,24,r,8,false),m,0,0,0)
  }
  function label(str,x,y,z,w,h,lit=false) {
    const canvas=document.createElement('canvas')
    canvas.width=512; canvas.height=Math.round(512*h/w)
    const c=canvas.getContext('2d')
    c.fillStyle=lit?'#072328':'#212729'
    c.fillRect(0,0,512,canvas.height)
    c.fillStyle=lit?'#92ffe5':'#ff903f'
    c.fillRect(0,0,21,canvas.height)
    c.font='bold '+Math.round(canvas.height*.68)+'px monospace'
    c.textBaseline='middle'
    if(!lit)c.fillStyle='#fff0d7'
    c.fillText(str,40,canvas.height*.54,450)
    const map=new THREE.CanvasTexture(canvas)
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
    add(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}),x,y,z)
  }
  function vent(x,y,z,w,n){
    for(let i=0;i<n;i++)box(black,x,y+i*.046,z,w,.023,.018)
  }
  function panel(x,y,z,w,h,m=shell){
    box(m,x,y,z,w,h,.09,.025)
    for(const i of [-1,1])for(const j of [-1,1])dial(steel,x+i*(w/2-.045),y+j*(h/2-.045),z+.045,.014,.009)
    for(let k=0;k<w*h*30;k++)
      box(steel,x+(random()-.5)*w*.95,y+(random()-.5)*h*.98,z+.0455,.006+.024*random(),.002,.001,0,random()*.5)
  }
  // Nursery gantry and insulated planting trays
  site(0,-3.65)
  for(const i of [-1,1]){
    box(ink,i*1.19,.36,0,.3,.72,1,.05)
    box(steel,i*1.19,.07,0,.38,.13,1.07,.03)
    box(orange,i*1.19,.43,.5,.19,.48,.045,.017)
    box(ink,i*1.24,1.52,-.46,.082,1.54,.09,.012)
    box(steel,i*1.24,2.29,-.21,.08,.07,.57,.01)
    box(orange,i*1.24,1.03,-.46,.12,.38,.13,.02)
    hose(ink,.021,[i*1.24,2.14,-.46],[i*1.32,2.03,-.25],[i*1.28,2.24,0])
  }
  box(ink,0,.55,0,2.2,.37,1)
  panel(0,.525,.485,1.96,.26,steel)
  label('07    /    SEED BANK',0,.53,.532,1.04,.114)
  box(shell,0,.753,0,2.8,.174,1.15,.037)
  box(ink,0,.744,.58,2.58,.108,.022)
  flush(part('bench'))
  for(let i=-1;i<=1;i++){
    const x=i*.85
    label(['01   BACKUP','02   GERMINATION','03   BACKUP'][i+1],x,.745,.593,.52,.073)
    box(i?steel:amber,x-.315,.743,.596,.04,.04,.01)
    box(steel,x,.85,0,.74,.02,.79,.01)
    cyl(rust,x,.983,0,.151,.25,.216)
    cyl(0xa45f3a,x,1.092,0,.227,.065)
    cyl(0x2e1f15,x,1.125,0,.201,.002)
    cyl(0xb06d45,x,1.052,0,.21,.012)
    box(shell,x,.987,.189,.09,.052,.015)
    if(i)cyl(0x3a281b,x,1.127,0,.197,.006) // 빈 화분: 마른 흙
    flush(part(['left','pot','right'][i+1]))
  }
  const soil=new THREE.Mesh(new THREE.CylinderGeometry(.201,.2,.009,48),new THREE.MeshStandardMaterial({color:0x89512d}))
  soil.position.set(0,1.129,-3.65)
  soil.visible=false
  part('pot').add(soil)
  box(ink,0,2.28,0,2.7,.127,.25,.026)
  box(shell,0,2.30,.117,2.61,.075,.042,.014)
  box(lamp,0,2.22,.01,2.53,.054,.236,.02)
  for(let i=-1;i<=1;i++)vent(i*.82,2.304,.142,.47,1)
  flush(part('lamp'))

  function cabinet(z,left,w,title) {
    site(left?-5.25:5.25,z,left?Math.PI/2:-Math.PI/2)
    box(ink,0,1.38,-.22,w,2.76,.94,.09)
    box(steel,0,.13,-.08,w+.06,.25,1.15,.04)
    box(shell,0,2.55,-.05,w+.05,.36,1.2,.07)
    label(title,0,2.555,.554,w*.8,.21)
    for(const i of [-1,1]){
      box(orange,i*(w/2-.082),1.29,.339,.13,2.13,.19,.04)
      box(steel,i*(w/2-.08),1.24,.445,.072,1.42,.05,.02)
    }
  }
  cabinet(-2,true,2.16,'H₂O   /   RECYCLER')
  for(const i of [-1,1]){
    const x=i*.59
    cyl(0x34595a,x,1.3,.31,.245,1.77)
    for(const y of [.47,.78,1.97,2.16])cyl(steel,x,y,.31,.262,.1)
    for(let k=0;k<9;k++)box(k<6?cyan:ink,x,1+k*.1,.553,.088,.047,.02)
    hose(steel,.046,[x,2.21,.31],[x,2.31,.34],[i*.15,2.29,.36],[0,2.05,.32])
  }
  panel(0,1.81,.38,.59,.82)
  label('PURE 98%',0,1.98,.428,.44,.123,true)
  dial(ink,0,1.66,.437,.143)
  dial(cyan,0,1.66,.457,.11)
  box(black,0,1.12,.35,.58,.64,.2)
  cyl(steel,0,1.34,.513,.068,.17)
  cyl(cyan,0,1.26,.513,.055,.026)
  box(steel,0,.804,.461,.63,.068,.457,.016)
  panel(0,.44,.505,.68,.4)
  vent(0,.356,.558,.47,5)
  flush(part('tap'))

  cabinet(2,true,2.08,'CRYO    /    07')
  box(black,0,1.32,.25,1.46,2.14,.36,.16)
  for(let k=0;k<9;k++)box(0x42494a,0,.61+k*.16,.424,.77,.145,.166,.064)
  box(steel,0,2,.47,.53,.357,.18,.08)
  for(const i of [-1,1]){
    box(shell,i*.675,1.338,.447,.23,1.986,.36,.103)
    box(cyan,i*.68,1.43,.631,.03,1.48,.016)
    hose(ink,.039,[i*.49,1.94,.49],[i*.325,1.49,.63],[i*.49,1.31,.46])
  }
  box(shell,0,.393,.433,1.39,.35,.492,.086)
  box(ink,0,.396,.681,1.11,.12,.02)
  label('STASIS    OFFLINE',0,.396,.695,.72,.096,true)
  flush(part('pod'))
  cabinet(-2,false,2.4,'PWR   /   DISTRIBUTION')
  panel(-.51,1.32,.34,.92,1.99)
  label('FUSE   A',-.51,2.054,.39,.69,.146)
  box(ink,-.51,1.447,.422,.726,.84,.1,.023)
  for(let i=0;i<3;i++){
    const x=-.74+.23*i
    box(black,x,1.457,.493,.16,.69,.055)
    for(const y of [1.185,1.727])box(steel,x,y,.523,.151,.112,.15,.02)
    cyl(i===1?live:shell,x,1.46,.532,.059,.48)
  }
  vent(-.51,.54,.395,.67,7)
  panel(.51,1.5,.337,.94,1.64,steel)
  dial(black,.51,1.9,.428,.295,.12)
  dial(shell,.51,1.9,.495,.249)
  box(orange,.56,1.954,.517,.017,.2,.02,0,-.75)
  for(let i=0;i<4;i++){
    const x=.226+.19*i
    box(ink,x,1.153,.44,.14,.536,.083,.023)
    box(live,x,1.31,.491,.077,.045,.023)
    box(orange,x,1.077,.515,.101,.188,.102,.022)
  }
  for(let k=0;k<5;k++)hose(k%2?ink:orange,.031,[.22+k*.13,.69,.342],[.2+k*.119,.53,.465],[.3+k*.12,.24,.287])
  flush(part('panel'))

  site(5.25,2,-Math.PI/2)
  box(ink,0,.51,-.085,2.37,1,1.08,.051)
  box(shell,0,1,0,2.54,.128,1.3,.036)
  box(steel,0,1.644,-.522,2.372,1.258,.206,.052)
  label('MAINTENANCE    /    TOOLS',0,2.085,-.415,1.69,.185)
  for(const i of [-1,1])for(let k=0;k<3;k++){
    panel(i*.58,.245+k*.273,.482,1.107,.252,k===2?orange:steel)
    box(ink,i*.58,.282+k*.273,.544,.55,.055,.052,.012)
  }
  for(let i=0;i<9;i++){
    const x=-.96+i*.231
    box(ink,x,1.55,-.389,.049,.556,.056)
    cyl(i%2?orange:steel,x,1.365,-.35,.053,.255)
    dial(steel,x,1.839,-.35,.083)
    dial(ink,x,1.839,-.33,.048)
  }
  box(orange,-.676,1.248,.175,.85,.365,.511,.053)
  box(ink,-.676,1.32,.175,.858,.044,.526)
  label('SPARES',-.676,1.213,.434,.436,.115)
  for(let k=0;k<3;k++){
    cyl(steel,.32+k*.244,1.187,.22,.072,.251)
    cyl(orange,.32+k*.244,1.327,.22,.057,.034)
  }
  flush(part('desk'))
  // Paired insulated supply lines with metal retaining clips
  site(0,-3.65)
  for(const side of [-1,1]){
    for(let i=0;i<2;i++){
      const x=side*(.89-i*.067)
      hose(i?ink:orange,.021,[x,.416,.374],[x,.248,.375],[x*.78,.172+i*.063,.377],[x*.42,.21+i*.059,.375],[x*.33,.424,.37])
    }
    box(steel,side*.824,.319,.381,.218,.039,.075,.014)
    box(steel,side*.31,.329,.381,.136,.04,.074,.014)
    for(let k=0;k<5;k++)box(orange,side*(.668+.052*k),.523,.534,.025,.115,.004,0,-.42)
    box(ink,side*1.244,.869,0,.095,.053,.7,.012)
    for(let k=0;k<6;k++)box(steel,side*1.244,.896,k*.092-.22,.067,.004,.019)
  }
  function flush(target){
    for(const [key,list] of batches){
    if(!mats.has(key))mats.set(key,key.isMaterial?key:new THREE.MeshStandardMaterial({color:key,roughness:dry.has(key)?1:.61,metalness:key===steel?.5:.1}))
    // 흙 면은 윗면 먼지를 덮으면 뚜껑처럼 보여서 풍화를 건너뛴다
    const material=dry.has(key)?mats.get(key):weather(mats.get(key),{amount:.95,fade:.45})
    const mesh=new THREE.Mesh(mergeGeometries(list),material)
    mesh.castShadow=mesh.receiveShadow=!material.isMeshBasicMaterial
    target.add(mesh)
    list.forEach(g=>g.dispose())
    }
    batches.clear()
  }
  flush(part('bench'))

  const kit=new THREE.Group(), fuse=new THREE.Group()
  part('pod').add(kit);part('desk').add(fuse)
  site(-5.25,2,Math.PI/2)
  // Hinged orange specimen case resting on the cryopod foot shelf
  box(orange,0,.686,.603,.626,.236,.236,.034)
  box(ink,0,.808,.604,.612,.039,.223,.018)
  box(orange,0,.941,.485,.62,.295,.045,.021)
  box(ink,0,.944,.513,.568,.245,.028,.013)
  label('SEED  /  03',.063,.691,.724,.395,.101)
  const gold=glow(0xffe38d)
  dial(ink,-.213,.688,.724,.074,.011)
  box(gold,-.213,.682,.735,.006,.071,.004)
  for(const side of [-1,1]){
    const leaf=new THREE.SphereGeometry(1,14,8)
    leaf.scale(.013,.029,.005)
    add(leaf,gold,-.213+side*.018,.708,.735,0,-side*.84)
    box(steel,side*.238,.8,.724,.058,.066,.021,.006)
  }
  for(let i=-1;i<=1;i++){
    const x=i*.158
    cyl(steel,x,.923,.606,.048,.203)
    cyl(gold,x,.922,.606,.049,.141)
    cyl(shell,x,1.018,.606,.054,.038)
    cyl(orange,x,1.042,.606,.047,.011)
    cyl(ink,x,.93,.606,.05,.032)
  }
  flush(kit)
  site(5.25,2,-Math.PI/2)
  box(ink,.477,1.087,.492,.566,.046,.203,.012)
  for(const side of [-1,1]){
    box(orange,.477+side*.164,1.14,.489,.091,.082,.168,.014)
    dial(steel,.477+side*.164,1.138,.58,.021)
  }
  label('FUSE   12A',.478,1.103,.598,.29,.065)
  function barrel(mat,x,r,l){
    add(new THREE.CylinderGeometry(r,r,l,24),mat,x,1.201,.486,0,Math.PI/2)
  }
  barrel(gold,.477,.057,.29)
  for(const side of [-1,1]){
    barrel(steel,.477+side*.171,.069,.103)
    barrel(ink,.477+side*.13,.07,.018)
    barrel(gold,.477+side*.236,.032,.031)
  }
  flush(fuse)
  // 간이침대: 작업실 남동쪽, 관측창 아래와 배전반 사이 빈 바닥. 7번 캡슐을 끄면 여기서 잔다
  // 세계 좌표 x 2.6~4.5, z −5.0~−4.25 (막힌 자리는 cotRect)
  site(3.55,-4.62,0)
  const frame=0x5b605c,cloth=0x4f5541
  for(const s of [-1,1]){
    box(frame,0,.42,s*.34,1.9,.035,.035,.008)
    box(frame,s*.93,.42,0,.035,.035,.72,.008)
  }
  // 접이식 X자 다리 셋 + 바닥 받침
  for(const x of [-.82,0,.82]){
    for(const s of [-1,1])add(new THREE.CylinderGeometry(.012,.012,.6,8),frame,x,.21,0,s*.74,0)
    box(frame,x,.015,0,.03,.03,.5,.008)
  }
  // 처진 천(가운데가 몸 모양으로 내려앉음)
  {
    const g=new THREE.PlaneGeometry(1.84,.66,18,6),p=g.attributes.position
    for(let i=0;i<p.count;i++){const u=p.getX(i)/.92,v=p.getY(i)/.33;const a=Math.max(0,1-u*u),b=Math.max(0,1-v*v);p.setZ(i,-.045*a**.6*b-.012*Math.sin(u*9)*b)}
    g.computeVertexNormals()
    add(g,cloth,0,.435,0,-Math.PI/2,0)
  }
  // 발치에 갠 담요, 머리맡 납작한 베개
  box(0x6d6a60,.62,.45,0,.46,.08,.6,.025)
  box(0x5f5c52,.62,.495,.05,.44,.02,.5,.01)
  box(0xa39b84,-.72,.44,0,.3,.06,.5,.03)
  flush(part('cot'))
  const cotRect={name:'간이침대',x0:2.58,x1:4.52,z0:-5.0,z1:-4.24}
  return Object.assign((state,t)=>{
    kit.visible=!state.seeds
    fuse.visible=!state.fuse
    soil.visible=!!state.soil
    soil.material.color.setHex(state.water?0x362417:0x89512d)
    lamp.color.setHex(state.power?0xe6cf98:0x635f58)
    live.color.setHex(state.power?0x60ffc9:0xff5835).multiplyScalar(state.power?1:.73+.27*Math.sin(t*4))
  },{parts,cotRect})
}
