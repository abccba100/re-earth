// 2장 복원 키트 여섯 칸. 상태를 바꾸지 않는다.
import {waterNow,beanGrowth} from './game2.js'

export function inventory2(s){
 const c=s?.c2
 if(!c)return []
 const t=Number.isFinite(s.elapsed)?s.elapsed:0
 const w=Math.floor(waterNow(c,t)+1e-9)

 const water=!c.valve
  ?{name:'정수된 물',count:0,unit:'L',status:'잠김',
    description:'급수관이 잠겨 있습니다. 탱크 바닥엔 소금기만 남았습니다.'}
  :{name:'정수된 물',count:w,unit:'L',status:'탱크 '+w+' L',
    description:'오늘 쓸 수 있는 물입니다. 응축수가 1분에 1리터씩 다시 모입니다.'}

 const bean=!c.vault
  ?{name:'확인되지 않은 씨앗',count:0,unit:'알',status:'잠김',
    description:'종자 냉동고 어딘가에 이름표가 남은 칸이 있습니다.'}
  :{name:'콩 씨앗',count:c.beans?2:6,unit:'알',status:c.beans?'보관':'보유',
    description:c.beans
     ?'네 알은 수경 재배대에, 두 알은 종자 은행용으로 남겼습니다.'
     :'B-2 칸에서 꺼낸 콩입니다. 껍질이 단단하고 반들반들합니다. 흙을 기름지게 하는 작물이에요.'}

 const sunseed=!c.vault
  ?{name:'확인되지 않은 씨앗',count:0,unit:'알',status:'잠김',
    description:'아직 꺼내지 않았습니다.'}
  :{name:'해바라기 씨앗',count:c.sunflower?2:4,unit:'알',status:c.sunflower?'보관':'보유',
    description:c.sunflower
     ?'두 알은 화분에, 두 알은 남겨 두었습니다. 한 박사 메모에는 원래 여섯 알이었다고 적혀 있어요.'
     :'B-2 칸의 해바라기 씨앗입니다. 흙의 독을 빨아올리는 꽃이라 먹으면 안 됩니다.'}

 const nutrient=!c.nutrient
  ?{name:'양액 원액',count:0,unit:'회분',status:'잠김',
    description:'배합기에 A액, B액, 산 병 세 개가 남아 있습니다.'}
  :{name:'양액 원액',count:11,unit:'회분',status:'배합 완료',
    description:'EC 1.4, pH 6.0 언저리로 맞췄습니다. 남은 원액으로 열한 번은 더 섞을 수 있어요.'}

 const g=beanGrowth(c,t)
 const pod=!c.beans
  ?{name:'확인되지 않은 수확물',count:0,unit:'개',status:'잠김',
    description:'아직 심은 것이 없습니다.'}
  :{name:'풋콩',count:c.pods?6:0,unit:'개',status:c.pods?'수확함':g>=1?'수확 가능':'자라는 중',
    description:c.pods
     ?'꼬투리 여섯 개. 콩 뿌리에는 질소를 붙잡는 혹이 생겼습니다.'
     :'양액 위에서 뿌리를 내리는 중입니다.'}

 const zelkova=!c.zelkova
  ?{name:'확인되지 않은 칸',count:0,unit:'알',status:'잠김',
    description:'이름표만 남은 칸이 하나 더 있습니다. 조건이 걸려 잠겨 있어요.'}
  :{name:'느티나무 씨앗',count:20,unit:'알',status:'보유',
    description:'좁쌀만 한 씨앗 스무 알. 다 자라면 그늘 아래 사람 열 명이 앉을 수 있다고 합니다.'}

 return [
  {id:'water',...water},
  {id:'bean',...bean},
  {id:'sunseed',...sunseed},
  {id:'nutrient',...nutrient},
  {id:'pod',...pod},
  {id:'zelkova',...zelkova}
 ]
}
