// 1인칭 손·도구 모델 조각: 장갑 낀 손, 흙 봉투, 씨앗 병, 알루미늄 수통, 질감 캔버스
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// 결정적 난수와 값 잡음 (모양이 매번 같게)
let rs=7
export const rnd=()=>(rs=rs*16807%2147483647)/2147483647
const sat=v=>v<0?0:v>1?1:v
const h3=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)}
export function noise(x,y,z){
 const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz
 const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz),L=(a,b,t)=>a+(b-a)*t
 const c=(a,b,d)=>h3(ix+a,iy+b,iz+d)
 return L(L(L(c(0,0,0),c(1,0,0),u),L(c(0,1,0),c(1,1,0),u),v),L(L(c(0,0,1),c(1,0,1),u),L(c(0,1,1),c(1,1,1),u),v),w)*2-1
}

function canvas(w,h,draw,repeat=true){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const x=c.getContext('2d');rs=w*3+h;draw(x,w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
const specks=(x,w,h,n,cols,s0,s1,a=1)=>{for(let i=0;i<n;i++){x.globalAlpha=a*(.3+rnd()*.7);x.fillStyle=cols[i%cols.length];const s=s0+rnd()*(s1-s0);x.fillRect(rnd()*w,rnd()*h,s,s)}x.globalAlpha=1}
const blot=(x,cx,cy,r,col,a)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,col.replace('A',a));g.addColorStop(1,col.replace('A',0));x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2)}

// 질감: 낡은 캔버스 장갑, 가죽 덧댐, 크라프트 봉투, 흙, 알루미늄, 작업복
export function textures(){
 const glove=canvas(256,256,(x,w,h)=>{
  x.fillStyle='#8c7c5e';x.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=2){x.fillStyle=`rgba(${y%4?40:255},${y%4?30:240},20,.06)`;x.fillRect(0,y,w,1)}
  for(let X=0;X<w;X+=3){x.fillStyle='rgba(30,20,10,.05)';x.fillRect(X,0,1,h)}
  for(let i=0;i<10;i++)blot(x,rnd()*w,rnd()*h,40+rnd()*70,'rgba(52,36,22,A)',.18+rnd()*.15)
  for(let i=0;i<5;i++)blot(x,rnd()*w,rnd()*h,30+rnd()*40,'rgba(20,14,8,A)',.22)
  specks(x,w,h,900,['#3b2a1a','#5a4630','#b3a07c'],1,2.4,.5)
 })
 const leather=canvas(256,256,(x,w,h)=>{
  x.fillStyle='#4a3628';x.fillRect(0,0,w,h)
  for(let i=0;i<40;i++){x.strokeStyle=`rgba(${rnd()<.5?20:150},${rnd()<.5?12:110},8,.25)`;x.lineWidth=.6+rnd();x.beginPath();const a=rnd()*w,b=rnd()*h;x.moveTo(a,b);x.quadraticCurveTo(a+rnd()*30-15,b+rnd()*20-10,a+rnd()*50-25,b+rnd()*10-5);x.stroke()}
  for(let i=0;i<10;i++)blot(x,rnd()*w,rnd()*h,20+rnd()*40,'rgba(28,18,10,A)',.4)
  for(let i=0;i<8;i++)blot(x,rnd()*w,rnd()*h,10+rnd()*20,'rgba(140,110,80,A)',.25)
  specks(x,w,h,500,['#2a1a10','#806048'],1,2,.5)
 })
 const cloth=canvas(128,128,(x,w,h)=>{
  x.fillStyle='#3c4036';x.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=2){x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,y,w,1)}
  for(let i=0;i<8;i++)blot(x,rnd()*w,rnd()*h,10+rnd()*30,'rgba(20,18,14,A)',.4)
  specks(x,w,h,300,['#585c4c','#24261f'],1,2,.6)
 })
 const kraft=canvas(512,256,(x,w,h)=>{
  x.fillStyle='#7d5c38';x.fillRect(0,0,w,h)
  for(let i=0;i<2500;i++){x.strokeStyle=rnd()<.5?'rgba(70,48,25,.12)':'rgba(200,170,120,.1)';x.lineWidth=.6;x.beginPath();const a=rnd()*w,b=rnd()*h;x.moveTo(a,b);x.lineTo(a+rnd()*8-4,b+rnd()*3-1.5);x.stroke()}
  // 구김 자국
  for(let i=0;i<30;i++){const a=rnd()*w,b=rnd()*h,l=20+rnd()*70,t=rnd()*Math.PI;x.strokeStyle='rgba(60,40,20,.22)';x.lineWidth=1.2;x.beginPath();x.moveTo(a,b);x.lineTo(a+Math.cos(t)*l,b+Math.sin(t)*l);x.stroke();x.strokeStyle='rgba(230,200,150,.18)';x.beginPath();x.moveTo(a+1,b+1);x.lineTo(a+1+Math.cos(t)*l,b+1+Math.sin(t)*l);x.stroke()}
  // 흙 얼룩과 찍힌 글씨 (앞면 = u .25 근처)
  for(let i=0;i<12;i++)blot(x,rnd()*w,h*.1+rnd()*h*.4,10+rnd()*30,'rgba(40,26,14,A)',.35)
  x.save();x.translate(w*.5,h*.52);x.fillStyle='rgba(28,22,16,.82)'
  x.font='bold 30px monospace';x.textAlign='center';x.fillText('SUBSTRATE',0,0)
  x.font='bold 17px monospace';x.fillText('BUNKER 07 · 5 L',0,26)
  x.fillRect(-90,40,180,5);x.font='13px monospace';x.fillText('PEAT / PERLITE / BIOCHAR',0,62)
  x.strokeStyle='rgba(28,22,16,.8)';x.lineWidth=3;x.beginPath();x.arc(0,-62,20,0,Math.PI*2);x.stroke()
  x.beginPath();x.moveTo(0,-48);x.lineTo(0,-72);x.quadraticCurveTo(14,-80,14,-66);x.moveTo(0,-62);x.quadraticCurveTo(-14,-70,-12,-56);x.stroke()
  x.restore()
  x.fillStyle='rgba(150,70,30,.45)';x.fillRect(0,h*.88,w,10)
 })
 const soil=canvas(256,256,(x,w,h)=>{
  x.fillStyle='#3a291c';x.fillRect(0,0,w,h)
  for(let i=0;i<70;i++)blot(x,rnd()*w,rnd()*h,6+rnd()*22,rnd()<.5?'rgba(16,11,7,A)':'rgba(66,50,36,A)',.45)
  specks(x,w,h,3200,['#1c140d','#34261a','#47362a','#140e09','#2a1e14'],1,3.2)
  specks(x,w,h,70,['#bdb6a6','#9c958a'],1.2,2.2,.8) // 펄라이트
  specks(x,w,h,120,['#4a3424','#55402e'],2,4.5,.7) // 나무껍질 조각
 })
 // 무광 알루미늄: 바랜 회색 바탕, 산화 얼룩(희뿌연 반점), 긁힘, 손때·녹물
 const metal=canvas(256,256,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#6c6e67');g.addColorStop(.6,'#62645d');g.addColorStop(1,'#56544a')
  x.fillStyle=g;x.fillRect(0,0,w,h)
  for(let i=0;i<26;i++)blot(x,rnd()*w,rnd()*h,8+rnd()*26,'rgba(190,188,170,A)',.22+rnd()*.2) // 산화 반점
  for(let i=0;i<18;i++)blot(x,rnd()*w,rnd()*h,6+rnd()*22,'rgba(34,30,24,A)',.35+rnd()*.25) // 손때
  for(let i=0;i<9;i++)blot(x,rnd()*w,h*.55+rnd()*h*.45,6+rnd()*18,'rgba(110,62,30,A)',.4) // 녹물
  for(let i=0;i<520;i++){const lt=rnd()<.6;x.strokeStyle=lt?`rgba(200,200,190,${.08+rnd()*.2})`:`rgba(20,18,14,${.1+rnd()*.2})`;x.lineWidth=.5+rnd()*.6;x.beginPath();const a=rnd()*w,b=rnd()*h,l=2+rnd()*18,t=rnd()*Math.PI;x.moveTo(a,b);x.lineTo(a+Math.cos(t)*l,b+Math.sin(t)*l);x.stroke()}
  specks(x,w,h,900,['#4a4840','#8f8c80','#3a3328'],1,2.2,.45)
  x.fillStyle='rgba(28,30,26,.6)';x.font='bold 22px monospace';x.textAlign='center';x.fillText('H₂O · 07',w*.5,h*.3)
 })
 // 수통 천 덮개: 바랜 국방색 모직, 바느질 솔기, 흙·물 얼룩
 const cover=canvas(256,256,(x,w,h)=>{
  x.fillStyle='#55583c';x.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=2){x.fillStyle='rgba(0,0,0,.04)';x.fillRect(0,y,w,1)}
  for(let i=0;i<14;i++)blot(x,rnd()*w,rnd()*h,14+rnd()*40,rnd()<.5?'rgba(22,20,12,A)':'rgba(96,92,66,A)',.35)
  for(let i=0;i<6;i++)blot(x,rnd()*w,h*.7+rnd()*h*.3,20+rnd()*30,'rgba(40,26,14,A)',.5) // 아래쪽 흙
  // 세로 솔기 두 줄과 윗단 바이어스
  for(const u of [.25,.75]){x.fillStyle='rgba(18,18,10,.7)';x.fillRect(u*w-2,0,4,h);x.fillStyle='rgba(150,140,100,.5)';for(let y=2;y<h;y+=7)x.fillRect(u*w+3,y,1.5,4)}
  x.fillStyle='#2a2b1e';x.fillRect(0,0,w,10)
  specks(x,w,h,900,['#2a2b1e','#565740','#1c1c12'],1,2,.6)
 })
 // 작업복 소매: 거친 능직, 아래쪽 솔기 하나, 닳아 하얗게 일어난 결
 const sleeve=canvas(256,256,(x,w,h)=>{
  x.fillStyle='#4b4e3c';x.fillRect(0,0,w,h)
  for(let i=-h;i<w;i+=3){x.strokeStyle='rgba(0,0,0,.14)';x.lineWidth=1;x.beginPath();x.moveTo(i,0);x.lineTo(i+h,h);x.stroke()}
  for(let i=0;i<16;i++)blot(x,rnd()*w,rnd()*h,10+rnd()*40,rnd()<.6?'rgba(16,16,12,A)':'rgba(92,92,74,A)',.35)
  // 아래쪽 솔기(u=.75)
  x.fillStyle='rgba(20,20,14,.45)';x.fillRect(w*.75-1.5,0,3,h)
  x.fillStyle='rgba(120,116,90,.3)';for(let y=1;y<h;y+=6)x.fillRect(w*.75+2.5,y,1.2,3)
  // 소맷단 쪽(v=0 근처) 닳음
  for(let i=0;i<400;i++){x.fillStyle=`rgba(150,146,120,${.1+rnd()*.25})`;x.fillRect(rnd()*w,h-rnd()**2*h*.12,1+rnd()*2,1)}
  specks(x,w,h,700,['#4c5040','#1e2019','#61614e'],1,2,.5)
 })
 const streak=canvas(64,256,(x,w,h)=>{
  x.fillStyle='#000';x.fillRect(0,0,w,h)
  for(let i=0;i<70;i++){const a=rnd()*w,l=20+rnd()*120,b=rnd()*h;const g=x.createLinearGradient(0,b,0,b+l);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${.3+rnd()*.7})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(a,b,1+rnd()*2.5,l);x.fillRect(a,b-h,1+rnd()*2.5,l)}
 })
 streak.colorSpace=T.NoColorSpace
 const puff=canvas(64,64,(x)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.4,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)},false)
 return {glove,leather,cloth,kraft,soil,metal,cover,sleeve,streak,puff}
}

// 장갑 낀 오른손. 원점=손목, 손가락 -Z, 손등 +Y, 엄지 -X. 왼손은 바깥 그룹 scale.x=-1
export function makeHand(m){
 const root=new T.Group(),hand=new T.Group();root.add(hand)
 // 손가락 마디: 살짝 납작한 캡슐(손등 쪽이 평평), 끝으로 갈수록 가늘게
 const seg=(r,len,mat)=>{const g=new T.CapsuleGeometry(r,Math.max(.001,len-r*.7),3,8);g.rotateX(-Math.PI/2);g.translate(0,0,-len/2);g.scale(1.06,.86,1);return new T.Mesh(g,mat)}
 // 손바닥: 단면은 둥근 모서리 사각(초타원), 손목 쪽이 좁고 손등이 살짝 솟음
 const pg=new T.BoxGeometry(.084,.03,.098,8,4,6),pp=pg.attributes.position
 for(let i=0;i<pp.count;i++){
  const x=pp.getX(i),y=pp.getY(i),z=pp.getZ(i),t=(z+.049)/.098 // 0=손가락 쪽,1=손목 쪽
  const ex=x/.042,ey=y/.015,an=Math.atan2(ey,ex),c=Math.cos(an),sn=Math.sin(an),n=2.6
  const rs=Math.max(Math.abs(ex),Math.abs(ey))/Math.pow(Math.abs(c)**n+Math.abs(sn)**n,1/n)
  let X=c*rs*.042,Y=sn*rs*.015
  X*=1-.2*t*t
  Y+=(Y>0?.004:.0015*(1-t))*(1-(X/.042)**2)
  Y*=1-.18*t;pp.setXYZ(i,X,Y,z)
 }
 pg.computeVertexNormals()
 const palm=new T.Mesh(pg,m.glove);palm.position.set(0,.002,-.052)
 // 손바닥 가죽: 손바닥 모양을 따라 손목 쪽이 좁게
 const padG=new T.BoxGeometry(.07,.005,.084,8,1,4);{const q=padG.attributes.position;for(let i=0;i<q.count;i++){const t=(q.getZ(i)+.042)/.084,x=q.getX(i)*(1-.24*t*t);q.setX(i,x);q.setY(i,q.getY(i)+(x/.037)**2*.0085)}padG.computeVertexNormals()}
 const pad=new T.Mesh(padG,m.leather);pad.position.set(-.001,-.0135,-.054)
 // 손바닥 쪽 엄지 두덩
 const thenar=new T.Mesh(new T.SphereGeometry(.025,9,7),m.leather);thenar.scale.set(.8,.55,1.2);thenar.position.set(-.024,-.008,-.032)
 // 손등 가죽 덧댐(마디 보호대) + 박음질 테두리
 const kg=new RoundedBoxGeometry(.074,.008,.026,2,.0035),kp=kg.attributes.position
 for(let i=0;i<kp.count;i++){const x=kp.getX(i);kp.setY(i,kp.getY(i)-.5*x*x/.04*.6)}
 kg.computeVertexNormals()
 const knPad=new T.Mesh(kg,m.leather);knPad.position.set(.0,.0185,-.086);knPad.rotation.x=-.12
 const back=new T.Mesh(new RoundedBoxGeometry(.04,.005,.04,2,.002),m.patch);back.position.set(.008,.0185,-.04);back.rotation.set(-.05,.12,0)
 hand.add(palm,pad,thenar,knPad,back)
 const fingers=[]
 const knuck=new T.SphereGeometry(1,8,6)
 for(const [x,z,L,r] of [[-.029,-.098,[.044,.027,.023],.0092],[-.0095,-.102,[.048,.03,.024],.0096],[.0102,-.099,[.045,.028,.022],.0091],[.0285,-.092,[.035,.022,.019],.0082]]){
  let parent=hand;const joints=[]
  // 손등 마디뼈 볼록
  const kb=new T.Mesh(knuck,m.glove);kb.scale.set(r*1.05,r*.7,r*1.1);kb.position.set(x,.011,z+.004);hand.add(kb)
  L.forEach((l,i)=>{
   const j=new T.Group();j.position.set(i?0:x,i?0:-.001,i?-L[i-1]:z);parent.add(j)
   const rr=r*(1-i*.07)
   j.add(seg(rr,l,i===2?m.gloveTip:m.glove));joints.push(j);parent=j
   // 가운데·끝 마디 볼록과 주름 (손등 쪽 반 고리)
   if(i){const b=new T.Mesh(knuck,m.glove);b.scale.set(rr*1.12,rr*.98,rr*1.05);b.position.y=rr*.05;j.add(b)}
   if(i<2){const k=new T.Mesh(new T.TorusGeometry(rr*.96,rr*.13,3,8,Math.PI),m.gloveIn);k.rotation.y=0;k.position.set(0,rr*.04,-l*.92);k.scale.set(1.06,.9,1);j.add(k)}
  })
  const tip=new T.Object3D();tip.position.z=-L[2]-r*.75;parent.add(tip)
  fingers.push({joints,tip,base:joints[0]})
 }
 // 엄지: 손바닥 안쪽 모서리에서 앞-옆으로
 const tb=new T.Group();tb.position.set(-.036,-.006,-.028);hand.add(tb)
 const tj=[tb];tb.add(seg(.0128,.038,m.glove))
 const t1=new T.Group();t1.position.z=-.038;tb.add(t1);t1.add(seg(.0108,.032,m.glove));tj.push(t1)
 {const b=new T.Mesh(knuck,m.glove);b.scale.setScalar(.0118);t1.add(b)}
 const t2=new T.Group();t2.position.z=-.032;t1.add(t2);t2.add(seg(.0101,.027,m.gloveTip));tj.push(t2)
 const ttip=new T.Object3D();ttip.position.z=-.035;t2.add(ttip)
 // 장갑 목(짧은 건틀릿, 살짝 구겨짐)과 손목 조임 띠
 const cuffG=new T.CylinderGeometry(.039,.03,.064,16,4,false);cuffG.rotateX(Math.PI/2);cuffG.translate(0,0,.008)
 {const p=cuffG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(y,x),k=1+.06*noise(a*2,z*60,4);p.setXYZ(i,x*k,y*k,z)}cuffG.computeVertexNormals()}
 const cuff=new T.Mesh(cuffG,m.gloveIn);cuff.scale.set(1.08,.8,1)
 const band=new T.Mesh(new T.TorusGeometry(.0345,.005,5,16),m.leather);band.position.z=.006;band.scale.set(1.08,.8,1)
 const tab=new T.Mesh(new RoundedBoxGeometry(.03,.006,.016,2,.0025),m.leather);tab.position.set(.012,.029,.006);tab.rotation.z=-.15
 hand.add(cuff,band,tab)
 const tipT=ttip
 // 자세: curl[4] 0..1, spread, thumb={a:모음,c:굽힘}
 function pose(p){
  fingers.forEach((f,i)=>{
   const c=p.curl[i]
   f.joints[0].rotation.set(-c*1.15,(i-1.4)*(p.spread??.15)*.14,0)
   f.joints[1].rotation.x=-c*1.45
   f.joints[2].rotation.x=-c*1.0
  })
  const a=p.thumb.a,c=p.thumb.c
  tb.rotation.set(-.25-a*.45,.85-a*.75,-.5-a*.3,'YXZ')
  t1.rotation.set(-c*.7,-c*.1,0);t2.rotation.set(-c*.95,0,0)
 }
 return {root,hand,fingers,thumb:{joints:tj,tip:tipT},pose}
}

// 자세 모음 (손가락 굽힘 검지→새끼)
export const POSES={
 relax:{curl:[.3,.36,.42,.5],spread:.2,thumb:{a:.25,c:.25}},
 grip:{curl:[.86,.9,.92,.95],spread:.05,thumb:{a:.95,c:.55}},
 wide:{curl:[.62,.66,.7,.74],spread:.1,thumb:{a:.75,c:.25}},
 pinch:{curl:[.62,.82,.9,.94],spread:.05,thumb:{a:.9,c:.45}},
 point:{curl:[.04,.95,1,1],spread:0,thumb:{a:.7,c:.6}},
 press:{curl:[.12,.14,.85,.95],spread:.02,thumb:{a:.6,c:.5}},
 cup:{curl:[.45,.5,.55,.6],spread:.08,thumb:{a:.55,c:.3}},
 open:{curl:[.12,.12,.15,.2],spread:.35,thumb:{a:.1,c:.1}}
}
export function mixPose(a,b,t,out={curl:[0,0,0,0],spread:0,thumb:{a:0,c:0}}){
 for(let i=0;i<4;i++)out.curl[i]=a.curl[i]+(b.curl[i]-a.curl[i])*t
 out.spread=(a.spread??0)+((b.spread??0)-(a.spread??0))*t
 out.thumb.a=a.thumb.a+(b.thumb.a-a.thumb.a)*t;out.thumb.c=a.thumb.c+(b.thumb.c-a.thumb.c)*t
 return out
}

// 작업복 소매: +Z로 길이 1 → 손목에서 팔꿈치까지 늘린다
// 손목 쪽은 가늘고(접어 올린 두툼한 소맷단) 팔꿈치로 갈수록 굵어진다. 접힌 주름은 비스듬한 고리
export function sleeveGeometry(){
 const g=new T.CylinderGeometry(1,1,1,20,40,true);g.rotateX(Math.PI/2);g.translate(0,0,.5)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),t=p.getZ(i),a=Math.atan2(y,x)
  let r=.0385+.0075*Math.min(1,t*1.3)**1.2
  // 접어 올린 소맷단: 턱이 분명한 두툼한 띠, 가장자리는 살짝 말려 있음
  const roll=(.0052+.0008*noise(a*3,1,7))*sat((.105+.008*noise(a*2,2,7)-t)/.01)*sat(t/.008)+.0016*Math.exp(-(((t-.1)/.008)**2))
  // 소맷단 위로 몰린 주름: 고르지 않은 비스듬한 골, 팔 안쪽(아래)이 더 깊다
  const fz=Math.exp(-(((t-.3)/.2)**2))
  const fold=fz*(.0042*noise(a*.9+t*4,t*13,3)+.0018*Math.sin(t*37+a*1.6+noise(a*.7,t*2,2)*3))
  const lump=.0014*noise(a*1.6,t*6,1)
  r+=roll+fold*(1+.6*Math.max(0,Math.sin(a)))+lump
  p.setXYZ(i,Math.cos(a)*r,Math.sin(a)*r*.86,t)
 }
 g.computeVertexNormals();return g
}

// 윗팔: 팔꿈치→어깨, 굵기 거의 같음
export function upperGeometry(){
 const g=new T.CylinderGeometry(.05,.052,1,12,1,true);g.rotateX(Math.PI/2);g.translate(0,0,.5);return g
}

// 크라프트 흙 봉투: 원점 = 입구 중심, 몸통은 -Y. 반환 {group, fill(0..1), lip(입구 앞 끝, 지역좌표)}
export function makeBag(m){
 const W=.15,D=.075,H=.2,group=new T.Group()
 const g=new T.CylinderGeometry(1,1,1,28,10,true),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),c=Math.cos(a),s=Math.sin(a),t=y+.5
  let X=W/2*Math.sign(c)*Math.abs(c)**.42,Z=D/2*Math.sign(s)*Math.abs(s)**.42
  const top=Math.max(0,t-.82)/.18,k=1+.05*top-.06*(1-t)**3
  const n=noise(a*2.3,t*5,3)*(.006+.012*t)
  X=X*k+c*n;Z=Z*k*(1+.25*top)+s*n
  p.setXYZ(i,X,(t-1)*H+top*.004*noise(a*5,1,1),Z)
 }
 g.computeVertexNormals()
 const outer=new T.Mesh(g,m.kraft),inner=new T.Mesh(g,m.kraftIn),body=new T.Group();body.rotation.y=Math.PI
 // 바닥
 const sh=new T.Shape();for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,c=Math.cos(a),s=Math.sin(a);sh[i?'lineTo':'moveTo'](W/2*.94*Math.sign(c)*Math.abs(c)**.42,D/2*.94*Math.sign(s)*Math.abs(s)**.42)}
 const bg=new T.ShapeGeometry(sh);bg.rotateX(Math.PI/2);bg.translate(0,-H*.94,0)
 const bottom=new T.Mesh(bg,m.kraft)
 // 안쪽 흙 표면
 const sg=new T.ShapeGeometry(sh);sg.rotateX(-Math.PI/2);sg.scale(.93,1,.9)
 const surf=new T.Mesh(sg,m.soilIn)
 // 입구 쪽 흙더미 (붓는 동안 입구에 걸린 덩어리)
 const heap=new T.Group()
 for(let i=0;i<9;i++){const c=new T.Mesh(new T.IcosahedronGeometry(.008+rnd()*.008,0),m.soilIn);c.position.set((rnd()-.5)*W*.6,-.012-rnd()*.02,-D*.25+(rnd()-.5)*.02);c.rotation.set(rnd()*3,rnd()*3,0);heap.add(c)}
 body.add(outer,inner,bottom);group.add(body,surf,heap)
 return {group,H,W,D,lip:new T.Vector3(-W*.5,.004,0),pour:new T.Vector3(-.75,.65,0).normalize(),fill(f){surf.position.y=-H*(.12+.78*(1-f))},heap}
}

// 씨앗 유리병: 원점=바닥, +Y 입구
export function makeVial(m){
 const pts=[[0,0],[.009,0],[.0115,.003],[.0118,.008],[.0118,.05],[.0105,.055],[.0095,.058],[.0102,.0605],[.0094,.062]].map(([x,y])=>new T.Vector2(x,y))
 const group=new T.Group()
 const glass=new T.Mesh(new T.LatheGeometry(pts,18),m.glass)
 glass.renderOrder=2
 const seeds=[]
 for(let i=0;i<3;i++){const s=new T.Mesh(new T.SphereGeometry(.0042,10,6),m.seed);s.scale.set(1,.38,.8);s.position.set((i-1)*.004,.004+i*.002,(i%2)*.003);s.rotation.set(i,i*2,i);group.add(s);seeds.push(s)}
 // 라벨 띠
 const lab=new T.Mesh(new T.CylinderGeometry(.0121,.0121,.018,18,1,true),m.label);lab.position.y=.028
 group.add(glass,lab)
 return {group,seeds,mouth:new T.Vector3(0,.062,0)}
}

// 찌그러진 알루미늄 수통: 원점=바닥 중심, +Y 목
export function makeCanteen(m){
 const prof=[[0,0],[.036,0],[.044,.004],[.047,.014],[.048,.03],[.048,.14],[.046,.158],[.038,.175],[.026,.188],[.018,.196],[.017,.212],[.0195,.214],[.0195,.226],[.017,.229],[.0145,.229],[.014,.215]]
 const g=new T.LatheGeometry(prof.map(([x,y])=>new T.Vector2(x,y)),28),p=g.attributes.position
 // 찌그러짐 두 군데 + 미세한 울퉁불퉁
 const dents=[[1.1,.09,.022,.006],[3.6,.05,.03,.004],[5.2,.13,.015,.003]]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);if(r<.02)continue
  const a=Math.atan2(z,x);let d=0
  for(const [da,dy,s,k] of dents){const aa=Math.atan2(Math.sin(a-da),Math.cos(a-da))*.048;d+=k*Math.exp(-(aa*aa+(y-dy)**2)/(s*s))}
  d+=.0007*noise(a*4,y*40,2)
  const q=(r-d)/r;p.setXYZ(i,x*q,y,z*q)
 }
 g.computeVertexNormals()
 const group=new T.Group(),body=new T.Mesh(g,m.metal)
 // 천 덮개: 몸통 아래 2/3를 감싸는 낡은 모직 주머니(약간 헐렁하게 우글거림) + 윗단 바이어스 띠
 const cprof=[[0,.003],[.03,.0025],[.044,.006],[.0505,.016],[.0512,.04],[.0512,.128],[.0498,.142],[.0488,.146]]
 const cg=new T.LatheGeometry(cprof.map(([x,y])=>new T.Vector2(x,y)),28,0,Math.PI*2);const cp=cg.attributes.position
 for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),r=Math.hypot(x,z);if(r<.01)continue;const a=Math.atan2(z,x),k=1+.035*noise(a*2.5,y*30,5)+.012*Math.sin(y*160+a*3)*Math.min(1,(y-.02)*30);cp.setXYZ(i,x*k,y,z*k)}
 cg.computeVertexNormals()
 const strap=new T.Group(),coverM=new T.Mesh(cg,m.cover)
 const bind=new T.Mesh(new T.TorusGeometry(.0492,.0026,4,28),m.webbing);bind.rotation.x=Math.PI/2;bind.position.y=.145
 // 덮개 고정 똑딱단추 둘
 for(const a of [.4,2.6]){const b=new T.Mesh(new T.CylinderGeometry(.0045,.0045,.002,8),m.metalDark);b.position.set(Math.cos(a)*.0518,.132,Math.sin(a)*.0518);b.rotation.set(Math.PI/2,0,0);b.lookAt(Math.cos(a),.132,Math.sin(a));b.rotateX(Math.PI/2);strap.add(b)}
 strap.add(coverM,bind)
 // 뚜껑: 끈에 매달려 옆으로 늘어짐
 const cap=new T.Group(),cb=new T.Mesh(new T.CylinderGeometry(.021,.021,.018,16),m.capMat);cap.add(cb)
 const ring=new T.Mesh(new T.TorusGeometry(.021,.0025,5,16),m.metalDark);ring.rotation.x=Math.PI/2;ring.position.y=-.009;cap.add(ring)
 cap.position.set(.045,.17,.012);cap.rotation.set(.3,0,-1.9)
 const tether=new T.Mesh(new T.TorusGeometry(.016,.0017,4,12,Math.PI*1.2),m.metalDark);tether.position.set(.03,.198,.006);tether.rotation.set(Math.PI/2,0,-.5)
 const neckRing=new T.Mesh(new T.TorusGeometry(.0185,.0022,5,16),m.metalDark);neckRing.rotation.x=Math.PI/2;neckRing.position.y=.198
 // 입구 안쪽 어둠
 const hole=new T.Mesh(new T.CircleGeometry(.0142,16),m.dark);hole.rotation.x=-Math.PI/2;hole.position.y=.222
 group.add(body,strap,cap,tether,neckRing,hole)
 return {group,mouth:new T.Vector3(0,.229,0),cap}
}

// 수확용 토마토 복제
export function makeTomato(m){
 const g=new T.Group(),f=new T.Mesh(new T.SphereGeometry(.024,16,12),m.tomato);f.scale.set(1,.86,1);g.add(f)
 for(let i=0;i<5;i++){const s=new T.Mesh(new T.ConeGeometry(.005,.022,3),m.sepal);const a=i/5*Math.PI*2;s.position.set(Math.cos(a)*.009,.02,Math.sin(a)*.009);s.rotation.set(Math.sin(a)*1.3,0,-Math.cos(a)*1.3);g.add(s)}
 const st=new T.Mesh(new T.CylinderGeometry(.0018,.0022,.014,5),m.sepal);st.position.y=.028;g.add(st)
 return g
}
