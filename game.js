export const start=()=>({version:1,step:0,elapsed:0})
export function restore(str){
 try{let s=JSON.parse(str);if(s?.version===1 && Number.isInteger(s.step)&&s.step>=0&&s.step<=11&&Number.isFinite(s.elapsed)&&s.elapsed>=0
 &&steps.every((row,i)=>i<s.step?s[row[2]]===true:(s[row[2]]===undefined||s[row[2]]===false))
 &&(!s.power||(Number.isFinite(s.planted)&&s.planted>=0&&s.planted<=s.elapsed))
 &&(!s.harvest||growth(s,s.elapsed)>=1))return s}catch{}
 return start()
}
export const growth=(s,t)=>s.power?Math.max(0,Math.min(1,(t-s.planted)/300)):0
const steps=[
 ['pod','동면 캡슐에서 종자 회수','seeds','밀봉 용기에 방울토마토 씨앗 세 알이 남아 있습니다. 창가의 재배대로 가져가세요.'],
 ['pot','가운데 화분에 흙 채우기','soil','배양토의 상태가 좋습니다. 손끝으로 작은 구멍을 내 볼까요?'],
 ['pot','방울토마토 씨앗 심기','seed','127년을 기다린 씨앗입니다. 정수기에서 물을 받아 주세요.'],
 ['tap','물뿌리개에 물 받기','can','응축수 정화 완료. 한 방울도 헛되지 않도록.'],
 ['pot','씨앗에 물 주기','water','흙의 수분이 충분합니다. 그런데… 재배등의 퓨즈가 끊어졌군요.'],
 ['desk','작업대에서 예비 퓨즈 찾기','fuse','규격이 맞네요. 배전반에 끼우면 조명이 켜질 겁니다.'],
 ['panel','퓨즈 교체 · 재배등 켜기','power','빛이 돌아왔습니다. 재배대에서 자라는 모습을 보거나, 기록을 읽으며 쉬어 가세요.'],
 ['pot','토마토 수확하기','harvest','첫 수확입니다! 잘 익은 열매에서 씨앗을 얻었어요. 옆 화분에도 심어 볼까요?'],
 ['left','왼쪽 화분에 파종하기','left','자동 급수를 연결했습니다. 이제 오른쪽 화분도 부탁합니다.'],
 ['right','오른쪽 화분에 파종하기','right','생태 복원 1단계 달성. 뒤쪽 온실의 잠금을 해제할 수 있습니다.'],
 ['door','온실 문 열기','done','다음은 나무입니다. 언젠가는 우리도 저 하늘 아래서 숨을 쉴 수 있겠죠.']
]
export function goal(s,t){
 if(s.done)return ['door','온실 살펴보기']
 if(s.step===7&&growth(s,t)<1)return ['pot','식물 관찰 · 시간 보내기']
 return steps[s.step]
}
export function act(s,key,t){
 const [target,,flag,line]=goal(s,t)
 if(!flag||target!==key)return
 s[flag]=true
 s.step++
 if(flag==='power')s.planted=t
 return line
}
