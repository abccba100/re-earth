// 구역 기준 이동 — 순수 모듈(three.js 없음).
// zones = {[이름]: {walkable: Rect[], blockers?: Rect[], doors?: Door[]}}
//   Rect = {x0,x1,z0,z1} (세계 좌표), Door = {id, to, at:{x,z}, arrival:{x,z,yaw}, open?:(state)=>bool}
// 걸을 수 있는 곳 = 모든 구역 walkable의 합집합 − 모든 blockers. 플레이어는 반지름 0.25 m 원으로 본다.

export const PLAYER_RADIUS=0.25
const EPS=1e-9
const K=Math.SQRT1_2

const inRect=(r,x,z)=>x>=r.x0-EPS&&x<=r.x1+EPS&&z>=r.z0-EPS&&z<=r.z1+EPS

export function createNav(zones,{radius=PLAYER_RADIUS}={}){
 const names=Object.keys(zones)
 const rects=[],blockers=[]
 for(const n of names){
  for(const r of zones[n].walkable||[])rects.push({...r,zone:n})
  for(const b of zones[n].blockers||[])blockers.push(b)
 }
 // 반지름만큼 부풀린 blocker (안쪽 엄밀히 들어오면 막힘, 경계는 허용)
 const grown=blockers.map(b=>({x0:b.x0-radius,x1:b.x1+radius,z0:b.z0-radius,z1:b.z1+radius}))
 const inUnion=(x,z)=>rects.some(r=>inRect(r,x,z))
 const SAMPLE=[[1,0],[-1,0],[0,1],[0,-1],[K,K],[K,-K],[-K,K],[-K,-K]]
 // 원 둘레 8점이 모두 걸을 수 있는 합집합 안이고, 중심이 부풀린 blocker 안이 아니면 유효
 function valid(x,z){
  if(!inUnion(x,z))return false
  for(const [a,b] of SAMPLE)if(!inUnion(x+a*radius,z+b*radius))return false
  for(const g of grown)if(x>g.x0+EPS&&x<g.x1-EPS&&z>g.z0+EPS&&z<g.z1-EPS)return false
  return true
 }
 // 한 축으로 최대한 다가간다(이진 탐색). 시작점은 유효하다고 가정
 function approach(p,dx,dz){
  if(!dx&&!dz)return p
  if(valid(p.x+dx,p.z+dz))return {x:p.x+dx,z:p.z+dz}
  let lo=0,hi=1
  for(let i=0;i<40;i++){const m=(lo+hi)/2;valid(p.x+dx*m,p.z+dz*m)?lo=m:hi=m}
  return {x:p.x+dx*lo,z:p.z+dz*lo}
 }
 // 범위 밖·blocker 안 시작점을 가장 가까운 유효한 자리로
 function clamp(x,z){
  if(valid(x,z))return {x,z}
  const cands=[]
  const c=(v,lo,hi)=>lo>hi?(lo+hi)/2:Math.min(hi,Math.max(lo,v))
  const push=(cx,cz)=>cands.push({x:cx,z:cz})
  for(const r of rects){
   const cx=c(x,r.x0+radius,r.x1-radius),cz=c(z,r.z0+radius,r.z1-radius)
   push(cx,cz)
   // 그 자리가 blocker 안이면 blocker 바깥 변으로 밀어낸 후보도 추가
   for(const g of grown){
    push(g.x0,cz);push(g.x1,cz);push(cx,g.z0);push(cx,g.z1)
    push(g.x0,c(z,r.z0+radius,r.z1-radius));push(g.x1,c(z,r.z0+radius,r.z1-radius))
   }
  }
  let best=null,bd=Infinity,bestAny=null,ba=Infinity
  for(const q of cands){
   const d=(q.x-x)**2+(q.z-z)**2
   if(d<ba){ba=d;bestAny=q}
   if(d<bd&&valid(q.x,q.z)){bd=d;best=q}
  }
  return best||bestAny||{x,z}
 }
 // 이동: 전체 → x만 → z만 (막힌 축은 닿는 데까지 가서 멈추고 나머지 축은 미끄러짐)
 function move(p,dx,dz){
  const s=clamp(p.x,p.z)
  const full=approach(s,dx,dz)
  if(valid(s.x+dx,s.z+dz))return full
  const a=approach(s,dx,0)
  return approach(a,0,dz)
 }
 function zoneAt(x,z){
  for(const r of rects)if(inRect(r,x,z))return r.zone
  return null
 }
 const zoneOf=pt=>zoneAt(pt.x,pt.z)??zoneAt(...Object.values(clamp(pt.x,pt.z)))
 const doorOpen=(d,state)=>typeof d.open==='function'?!!d.open(state):true
 // 문 그래프 BFS. 반환: [{x,z}...] (문 앞 → 문 건너편 → … → 목적지). 같은 구역이면 [to], 못 가면 null
 function path(from,to,state){
  const zf=zoneOf(from),zt=zoneOf(to)
  if(zf==null||zt==null)return null
  if(zf===zt)return [{x:to.x,z:to.z}]
  const prev=new Map([[zf,null]]),queue=[zf]
  while(queue.length){
   const cur=queue.shift()
   if(cur===zt)break
   for(const d of zones[cur].doors||[]){
    if(!zones[d.to]||prev.has(d.to)||!doorOpen(d,state))continue
    prev.set(d.to,{from:cur,door:d});queue.push(d.to)
   }
  }
  if(!prev.has(zt))return null
  const doors=[]
  for(let z=zt;prev.get(z);z=prev.get(z).from)doors.unshift(prev.get(z).door)
  const wp=[]
  for(const d of doors){wp.push({x:d.at.x,z:d.at.z});wp.push({x:d.arrival.x,z:d.arrival.z})}
  wp.push({x:to.x,z:to.z})
  return wp
 }
 // 인접 구역으로 넘어갈 때의 도착 위치. 문이 없거나 닫혀 있으면 null
 function transition(fromZone,toZone,state){
  const d=(zones[fromZone]?.doors||[]).find(d=>d.to===toZone&&doorOpen(d,state))
  return d?{...d.arrival}:null
 }
 return {move,path,zoneAt,transition,valid}
}

// 작업실·온실 (main.js 범위를 그대로 옮김)
// 작업실 x −4~4, z −5.1~5.32 / 재배대 충돌 |x|<1.72, z −4.55~−2.72 / 온실 통로 x −1~1, z 5.32~9.6
// yaw 0은 −z 방향(카메라 기준), π는 +z 방향
export const WORKROOM_ZONES={
 workroom:{
  walkable:[{x0:-4,x1:4,z0:-5.1,z1:5.32}],
  blockers:[{x0:-1.72,x1:1.72,z0:-4.55,z1:-2.72}],
  doors:[{id:'to-greenhouse',to:'greenhouse',at:{x:0,z:4.9},arrival:{x:0,z:5.8,yaw:Math.PI}}]
 },
 greenhouse:{
  walkable:[{x0:-1,x1:1,z0:5.32,z1:9.6}],
  doors:[{id:'to-workroom',to:'workroom',at:{x:0,z:5.8},arrival:{x:0,z:4.9,yaw:0}}]
 }
}
