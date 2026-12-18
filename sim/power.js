// 상시 전력 할당. 순수 모듈(DOM·three 없음). 회로 표 의미는 game3.js CIRCUITS와 같다.
import { UPGRADES, BUDGET, MEMORIES } from './constants.js';

const FIXED = 18 + 8;      // 종자 냉동고 + 응축수 장치(끌 수 없음)
const CAP7 = 12, HALL = 8, MEM = 8;
const LIFE = 28;           // 생명 유지실 문 모터·육묘 히터·발생기 몫(열린 뒤 계속 묶임)
const LIFE_PARTS = 2;
const LAMP_LEVELS = [30, 15, 0];
const KEYS = ['cap7', 'lamps', 'hall', ...MEMORIES];

export const budget = (s) => BUDGET[s.up.battery];

// 재배등 업그레이드 추가 전력: 단계별 총량(누적 아님), 재배등이 켜져 있을 때만
const lampExtra = (s, circ) => (circ.lamps > 0 ? (UPGRADES.lamp[s.up.lamp]?.watts ?? 0) : 0);

// 주어진 배선과 생명 유지실 상태로 계산한 부하
function loadFor(s, circ, lifeOpen) {
  let w = FIXED + (circ.cap7 ? CAP7 : 0) + circ.lamps + lampExtra(s, circ) + (circ.hall ? HALL : 0);
  for (const m of MEMORIES) if (circ[m]) w += MEM;
  if (lifeOpen) w += LIFE;
  return Math.round(w);
}
export const loadOf = (s) => loadFor(s, s.circ, s.zones.life === 'open');

// 기억·7번 캡슐을 껐는가(잃은 것)
export const forgotten = (s) => MEMORIES.filter((m) => s.circ[m] === false);

// 업그레이드 설치 전 확인: 추가 W를 얹어도 예산 안인가
export const fits = (s, extraW) => loadOf(s) + extraW <= budget(s);

const fail = (why) => ({ ok: false, why });

// 새 배선의 모양 검사
function shapeOk(next) {
  if (next === null || typeof next !== 'object' || Array.isArray(next)) return false;
  const k = Object.keys(next);
  if (k.length !== KEYS.length || !KEYS.every((x) => k.includes(x))) return false;
  if (typeof next.cap7 !== 'boolean' || typeof next.hall !== 'boolean') return false;
  if (!MEMORIES.every((m) => typeof next[m] === 'boolean')) return false;
  return LAMP_LEVELS.includes(next.lamps);
}

// 되살리기 시도 여부: 기억·캡슐은 끄기만 가능
function revives(s, next) {
  if (next.cap7 && (s.circ.cap7 === false || s.flags.capDrained === true)) return true;
  return MEMORIES.some((m) => next[m] && s.circ[m] === false);
}

// 확정 결과 반영. 가장 무거운 결과의 글 id를 line으로 돌려준다.
function commit(s, next) {
  const before = s.circ;
  const lost = MEMORIES.filter((m) => before[m] && !next[m]);
  const capOff = before.cap7 && !next.cap7;
  if (lost.length) {
    const list = Array.isArray(s.flags.lost) ? s.flags.lost : [];
    for (const m of lost) if (!list.includes(m)) list.push(m);
    s.flags.lost = list;
  }
  if (capOff) { s.bed = 'cot'; s.flags.capDrained = true; }
  const lines = lost.map((m) => 'power.mem.' + m);
  if (capOff) lines.push('power.cap7');
  if (next.lamps === 0 && before.lamps > 0) lines.push('power.lamps.off');
  if (next.lamps === 15 && before.lamps === 30) lines.push('power.lamps.half');
  if (before.hall && !next.hall) lines.push('power.dark');
  s.circ = { ...next };
  return { ok: true, line: lines[0] ?? 'power.ok', lines };
}

// 배전반 [적용]. 기억·캡슐은 끄기만, 재배등·통로등은 자유, 결과 부하는 예산 안.
export function applyCircuits(s, next) {
  if (!shapeOk(next)) return fail('power.why.shape');
  if (revives(s, next)) return fail('power.why.revive');
  if (loadFor(s, next, s.zones.life === 'open') > budget(s)) return fail('power.why.over');
  return commit(s, next);
}

// 생명 유지실을 여는 순간의 선택: 28 W를 마련하는 배선 + 부품 2 소비.
export function openLifeDoor(s, next) {
  if (s.zones.life === 'open') return fail('power.why.opened');
  if (!shapeOk(next)) return fail('power.why.shape');
  if (revives(s, next)) return fail('power.why.revive');
  if (s.res.parts < LIFE_PARTS) return fail('power.why.parts');
  if (loadFor(s, next, true) > budget(s)) return fail('power.why.over');
  const r = commit(s, next);
  s.res.parts -= LIFE_PARTS;
  s.zones.life = 'open';
  return r;
}
