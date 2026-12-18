// 먼지 폭풍 규칙. 순수 모듈(DOM·three 없음). 수치는 game2.js의 2장 규칙(90초·환기창 셋·잎 씻기 2 L)을 따른다.
// 상태 이름은 sim/constants.js STORM_STATES: none → active → done.
// 닫은 환기창은 저장에 남도록 s.flags.stormVents에 둔다(state.js 검증 변경 없음).

export const STORM_SEC = 90;        // 실제 초
export const STORM_DAYS = [3, 5];   // 폭풍이 오는 날
export const STORM_FROM = 840;      // 14:00
export const WASH_WATER = 2;        // 잎 씻기 물(L)

// 이야기 글 id → 문장 (game2.js LINES2와 같은 말투)
export const STORM_LINES = {
  storm_start: '경보. 남서쪽에서 먼지 폭풍이 다가옵니다. 환기창 세 개를 90초 안에 닫아 주세요. 레버는 양쪽 벽과 입구 쪽에 있어요.',
  storm_fail: '늦었습니다. 비상 셔터를 내렸지만 먼지가 조금 들어왔어요. 괜찮아요, 잎을 씻어 내면 됩니다.',
  storm_clear: '전부 닫혔습니다. 이 온실은 2203년 폭풍도 버텼어요. 오늘도 버틸 겁니다.',
  vent_closed: '환기창 닫힘.',
  wash: '잎이 다시 숨을 쉽니다. 물 2리터를 썼어요. 이 정도면 싼 값이죠.',
};
const ev = (type, id) => ({ type, id, line: STORM_LINES[id] });

// 온실 작물: 수경(hydro)·해바라기(sun) 슬롯
const inGreenhouse = (c) => /^(hydro|sun)\d+$/.test(c.slot);
const vents = (s) => (s.flags.stormVents ??= [false, false, false]);

// 환기창 상태 사본
export const ventState = (s) => [...vents(s)];

// 시작 조건: 온실 개방, 3·5일차 14:00 이후, 그날 아직 안 지나감. 시계가 호출한다.
export function stormCheck(s) {
  if (s.zones.greenhouse !== 'open') return [];
  if (!STORM_DAYS.includes(s.day) || s.minute < STORM_FROM) return [];
  if (s.storm.day === s.day || s.storm.state === 'active') return [];
  s.storm.day = s.day;
  s.storm.state = 'active';
  s.storm.left = STORM_SEC;
  s.flags.stormVents = [false, false, false];
  return [ev('storm', 'storm_start')];
}

// 환기창 n(1~3) 닫기. 셋 모두 닫으면 성공.
export function closeVent(s, n) {
  if (s.storm.state !== 'active' || !Number.isInteger(n) || n < 1 || n > 3) return [];
  const v = vents(s);
  if (v[n - 1]) return [];
  v[n - 1] = true;
  if (v.every(Boolean)) {
    s.storm.state = 'done';
    return [ev('stormClear', 'storm_clear')];
  }
  return [ev('vent', 'vent_closed')];
}

// 실제 초만큼 감소(게임 시간·배속과 무관). 0이면 실패: 온실 작물 먼지.
export function stormTick(s, realSec) {
  if (s.storm.state !== 'active') return [];
  s.storm.left = Math.max(0, s.storm.left - Math.max(0, realSec));
  if (s.storm.left > 0) return [];
  s.storm.state = 'done';
  for (const c of s.crops) if (inGreenhouse(c)) c.dusty = true;
  return [ev('stormFail', 'storm_fail')];
}

// 잎 씻기: 물 2 L, 먼지 제거
export function wash(s, cropId) {
  const c = s.crops.find((x) => x.id === cropId);
  if (!c) return { ok: false, why: 'nocrop' };
  if (!c.dusty) return { ok: false, why: 'clean' };
  if (s.res.water < WASH_WATER) return { ok: false, why: 'water' };
  s.res.water -= WASH_WATER;
  c.dusty = false;
  return { ok: true, id: 'wash', line: STORM_LINES.wash };
}
