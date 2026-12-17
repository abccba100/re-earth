import {growth} from './game.js'

const num=v=>Number.isFinite(v)?v:0

export function inventory(s){
 s=s||{}
 const t=num(s.elapsed)
 const planted=[s.seed,s.left,s.right].filter(Boolean).length
 const seedCount=s.seeds?Math.max(0,3-planted+(s.harvest?2:0)):0
 const g=s.power?growth(s,t):0

 const seed=!s.seeds
  ?{name:'방울토마토 씨앗',count:0,unit:'알',status:'잠김',
    description:'아직 손에 넣지 못했습니다. 오래 잠들어 있던 무언가가 어딘가에서 기다리고 있습니다.'}
  :{name:'방울토마토 씨앗',count:seedCount,unit:'알',
    status:s.right?'모두 심음':s.seed?'보유':'보유',
    description:s.harvest
     ?'127년을 건너온 씨앗과 첫 열매에서 얻은 새 씨앗입니다. 심을 때마다 한 알씩 줄어듭니다.'
     :s.seed
      ?'밀봉 용기에 있던 세 알 중 하나는 이미 흙 속에 있습니다. 남은 씨앗은 소중히 보관 중입니다.'
      :'밀봉 용기에 담겨 있던 세 알의 씨앗입니다. 127년 동안 한 번도 햇빛을 보지 못했습니다.'}

 const soil=!s.seeds
  ?{name:'배양토',count:0,unit:'포',status:'잠김',
    description:'아직 사용할 수 있는 단계가 아닙니다.'}
  :{name:'배양토',count:s.soil?0:1,unit:'포',status:s.soil?'사용함':'사용 가능',
    description:s.soil
     ?'가운데 화분에 채웠습니다. 보슬보슬하고 촉촉해서 씨앗이 숨 쉬기 좋은 흙입니다.'
     :'재배대 곁에 놓인 배양토입니다. 상태가 좋아 보이며, 화분에 채울 수 있습니다.'}

 const water=!s.soil
  ?{name:'정수된 물',count:0,unit:'통',status:'잠김',
    description:'아직 사용할 수 있는 단계가 아닙니다.'}
  :{name:'정수된 물',count:s.can&&!s.water?1:0,unit:'통',
    status:s.water?'사용함':s.can?'보유':'받기 전',
    description:s.water
     ?'씨앗 위로 조심스럽게 부었습니다. 응축수를 정화한 물이라 한 방울도 헛되지 않았습니다.'
     :s.can
      ?'물뿌리개에 가득 담긴 정화수입니다. 씨앗이 기다리는 화분으로 가져가세요.'
      :'정수기에서 물뿌리개에 받아 쓸 수 있습니다. 아직 물뿌리개는 비어 있습니다.'}

 const fuse=!s.water
  ?{name:'확인되지 않은 물건',count:0,unit:'개',status:'잠김',
    description:'아직 필요한 이유도, 있는 곳도 알 수 없습니다.'}
  :{name:'예비 퓨즈',count:s.fuse&&!s.power?1:0,unit:'개',
    status:s.power?'사용함':s.fuse?'보유':'찾는 중',
    description:s.power
     ?'배전반에 끼워 넣었습니다. 퓨즈가 제 몫을 다하며 재배등이 다시 빛나고 있습니다.'
     :s.fuse
      ?'규격이 꼭 맞는 예비 퓨즈입니다. 배전반에 끼우면 조명이 켜질 겁니다.'
      :'끊어진 재배등을 되살릴 부품입니다. 작업대 어딘가에 있을 법합니다.'}

 const tomato=!s.power
  ?{name:'방울토마토',count:0,unit:'개',status:'잠김',
    description:'아직 열매는커녕 싹도 없습니다. 빛과 시간이 필요합니다.'}
  :{name:'방울토마토',count:s.harvest?1:0,unit:'개',
    status:s.harvest?'수확함':g>=1?'수확 가능':'자라는 중',
    description:s.harvest
     ?'127년 만에 맺은 첫 열매입니다. 윤기가 흐르고 향이 진합니다. 안에는 다음 세대의 씨앗이 들어 있었습니다.'
     :g>=1
      ?'붉게 익었습니다. 지금 따면 가장 맛있을 때입니다.'
      :'재배등 아래에서 천천히 자라고 있습니다. 기다린 만큼 열매는 단단해집니다.'}

 return [
  {id:'seed',...seed},
  {id:'soil',...soil},
  {id:'water',...water},
  {id:'fuse',...fuse},
  {id:'tomato',...tomato}
 ]
}
