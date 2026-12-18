// 하루 시계·잠·자원 정산. 순수 모듈(DOM·three.js 없음).
// 작물 성장·폭풍은 훅으로 받는다(Task 4·7이 기본값을 연결).
import { DAY_START, DAY_END, SLEEP_FROM, FORCE_SLEEP, REAL_PER_MIN, COND_WATER, TANK } from './constants.js';
import { absMin } from './state.js';

const MAX_DT = 0.12; // 큰 프레임 간격은 0.12초로 자른다
const O2_FORCE = 60;  // 이 아래면 강제 잠
const O2_LOW = 70;    // 이 아래면 달리기 불가
const O2_FLOOR = 62;  // 아침 정산 뒤 산소 하한
const MORNING_END = 720; // 12:00
const CROP_O2 = { tomato: 0.5, bean: 1, sunflower: 2, zelkova: 1 };

const noop = () => {};
const withHooks = (h = {}) => ({
  grow: h.grow || noop,
  endOfDay: h.endOfDay || noop,
  storm: h.storm || noop,
  stormCheck: h.stormCheck || noop,
});

export const condRate = (s) => COND_WATER[s.up.cond];
export const tankOf = (s) => TANK[s.up.cond];

// 산소(%): 작물 성장 + 발전기 − 열린 구역 부담, 정수.
// flags.o2Pen(선택): 사건이 일시로 깎는 양(폭풍 피해 등 뒤 작업이 사용).
export function o2Of(s) {
  let v = 72;
  for (const c of s.crops) v += (CROP_O2[c.kind] || 0) * c.growth;
  if (s.flags.gen) v += 6;
  const open = Object.values(s.zones).filter((z) => z === 'open').length;
  v -= open - 2;
  v -= Math.max(0, Number(s.flags.o2Pen) || 0);
  return Math.max(0, Math.min(100, Math.round(v)));
}

// 시간을 흘린다. 사건 배열을 돌려준다.
export function advance(s, realSec, { scale = 1, hooks = {} } = {}) {
  const h = withHooks(hooks);
  const ev = [];
  if (!(realSec > 0) || s.minute >= FORCE_SLEEP) return ev;
  const dt = Math.min(realSec, MAX_DT);
  const before = s.minute;
  const fromAbs = absMin(s);
  s.minute = Math.min(FORCE_SLEEP, before + (dt / REAL_PER_MIN) * scale);
  s.playTime += dt;
  h.grow(s, fromAbs, absMin(s));
  const st = h.storm(s, dt);
  if (Array.isArray(st)) ev.push(...st);

  if (before < DAY_END && s.minute >= DAY_END && s.flags.nudgeDay !== s.day) {
    s.flags.nudgeDay = s.day;
    ev.push({ type: 'nudge' });
  }
  const prevO2 = s.o2;
  s.o2 = o2Of(s);
  // 잠든 날 오전(12:00 전)에는 하한 62 유지: 아침 강제 잠 반복 고리 방지
  if (s.flags.floorDay === s.day && s.minute < MORNING_END) s.o2 = Math.max(O2_FLOOR, s.o2);
  if (prevO2 >= O2_LOW && s.o2 < O2_LOW) ev.push({ type: 'o2low' });
  if (s.o2 < O2_FORCE && s.flags.o2SleepDay !== s.day) {
    s.flags.o2SleepDay = s.day;
    ev.push({ type: 'forceSleep', why: 'o2' });
  }
  if (s.minute >= FORCE_SLEEP) ev.push({ type: 'forceSleep', why: 'late' });
  return ev;
}

// 잘 수 있나: 18:00 이후, 24:00 도달, 산소 부족 강제
export const canSleep = (s) => s.minute >= SLEEP_FROM || s.minute >= FORCE_SLEEP || s.o2 < O2_FORCE;

// 잠들고 다음 날 06:00로. 못 자는 때는 null.
export function sleep(s, { hooks = {} } = {}) {
  if (!canSleep(s)) return null;
  const h = withHooks(hooks);
  const target = s.day * 1440 + DAY_START;
  h.grow(s, absMin(s), target); // 잠든 동안도 게임 시간은 흐른다
  h.endOfDay(s);
  s.day += 1;
  s.minute = DAY_START;
  delete s.flags.o2Pen; // 일시 감소는 하룻밤 지나면 풀린다
  s.res.water = Math.min(tankOf(s), s.res.water + condRate(s));
  if (s.res.food > 0) { s.res.food -= 1; s.hunger = false; } else s.hunger = true;
  h.stormCheck(s); // 훅이 o2Pen을 올릴 수 있으니 하한은 그 뒤에 적용
  s.flags.floorDay = s.day;
  s.o2 = Math.max(O2_FLOOR, o2Of(s)); // 강제 잠 반복 고리 방지
  return {
    day: s.day,
    water: s.res.water,
    food: s.res.food,
    o2: s.o2,
    hunger: s.hunger,
    grown: s.crops.map((c) => ({ kind: c.kind, growth: c.growth })),
  };
}
