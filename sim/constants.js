// RE:EARTH S 데모 규칙 상수. DOM·three.js에 의존하지 않는다.
export const DAY_START = 360;   // 06:00
export const DAY_END = 1320;    // 22:00
export const SLEEP_FROM = 1080; // 18:00부터 잠들기 가능
export const FORCE_SLEEP = 1440; // 24:00 강제 잠
export const REAL_PER_MIN = 0.625; // 게임 1분 = 실제 0.625초

// 콩·느티나무 자라는 날 4→3은 자동 플레이(sim/playthrough.test.js)로 조정: 안 그러면 끝이 9~10일차
export const CROPS = {
  tomato: { days: 3, food: 1, seeds: 2, slots: 'workroom' },
  bean: { days: 3, food: 2, seeds: 1, slots: 'hydro' },
  sunflower: { days: 6, slots: 'sunbed' },
  zelkova: { days: 3, slots: 'nursery' },
};

// 슬롯 id 접두어 → 심을 수 있는 작물
export const SLOT_KIND = { pot: 'tomato', hydro: 'bean', sun: 'sunflower', nursery: 'zelkova' };
export const SLOT_IDS = [
  'pot0', 'pot1', 'pot2',
  'hydro0', 'hydro1', 'hydro2', 'hydro3',
  'sun0', 'sun1',
  'nursery0',
];

// 단계별 업그레이드 (키: 올릴 목표 단계)
// lamp.watts = 그 단계에서 늘어나는 전력 소비의 총량(W, 누적 아님: 2단계 +5, 3단계 +10, 재배등이 켜져 있을 때만), battery.budget = 전력 예산(W), blueprint = 설계도 필요
export const UPGRADES = {
  lamp: { 2: { mult: 1.3, watts: 5, parts: 2 }, 3: { mult: 1.6, watts: 10, parts: 4, blueprint: true } },
  cond: { 2: { water: 6, tank: 16, parts: 2 }, 3: { water: 8, tank: 20, parts: 4 } },
  battery: { 2: { budget: 120, parts: 3 }, 3: { budget: 140, parts: 5, blueprint: true } },
  torch: { 2: { minutes: 8, wide: true, parts: 2 } },
};
// 단계별 탱크 용량(L)·응축 하루 물(L)·전력 예산(W)
export const TANK = { 1: 12, 2: 16, 3: 20 };
export const COND_WATER = { 1: 4, 2: 6, 3: 8 };
export const BUDGET = { 1: 100, 2: 120, 3: 140 };

export const ZONES = ['workroom', 'greenhouse', 'collapsed', 'corridor', 'life', 'storage', 'airlock'];
export const START = { water: 4, food: 2, parts: 0 };
export const MEMORIES = ['memA', 'memB', 'memC'];
export const STORM_STATES = ['none', 'warn', 'active', 'done'];

// 기다리는 동안 할 일(12/18, 사용자 승인): 식물 돌보기·하루 작업 한도·신호 조각. 숫자는 sim/playthrough.test.js(PACING=1)로 맞춤
export const CARE = {
  bonus: 0.20,    // 돌본 작물: 다음 성장 계산에서 하루치 성장의 +20%를 한 번 더한다(처음 안 25%는 first가 7일·51.7분에 끝나 55분 미만이라 0.20으로)
  penalty: 0.1,   // 그날 돌보지 않은 자라는 작물: 하루 정산에서 하루치 성장의 10%를 깎는다(= 90%만 자란다)
  stakeAt: 0.2,   // 지지대는 이 성장(떡잎 뒤) 이상일 때 한 포기에 한 번
};
export const SUIT_ZONES = ['collapsed', 'storage']; // 방호복 공기를 쓰는 탐험 구역: 하루 한 번만 드나든다
export const SIGNAL_FIRST = 2; // 신호 조각은 2일차 아침부터 하루 하나, 7일차까지 여섯 개
export const SIGNAL_LAST = 7;
