// 글 id → 한글 문장. 순수 모듈.
// 글은 sim/text-data.js(문서에서 생성), 규칙 모듈이 쓰는 다른 이름은 sim/text-alias.js가 이어 준다.
import { TEXT } from './text-data.js';
import { ALIAS } from './text-alias.js';

// 별칭을 따라가 실제 글 id를 찾는다. 없으면 null
export function resolveId(id) {
  let k = id;
  for (let i = 0; i < 8; i++) {
    if (Object.hasOwn(TEXT, k)) return k;
    if (!Object.hasOwn(ALIAS, k)) return null;
    k = ALIAS[k];
  }
  return null;
}

export const has = (id) => typeof id === 'string' && resolveId(id) !== null;

// 글 하나. {자리}는 vars에 값이 있을 때만 채우고, 없는 id는 [id]로 돌려준다
export function t(id, vars = {}) {
  const k = resolveId(id);
  if (!k) return `[${id}]`;
  return TEXT[k].replace(/\{(\w+)\}/g, (m, name) => (vars[name] === undefined || vars[name] === null ? m : String(vars[name])));
}

// [L2] 줄: 말투 온도가 2 미만이면 .l1 대체 줄을 쓴다
export const warm = (id, w) => (w < 2 && has(id + '.l1') ? id + '.l1' : id);

// 작물 이름(조사 포함 형태는 문서 0절 규칙)
export const CROP_NAME = { tomato: '토마토', bean: '콩', sunflower: '해바라기', zelkova: '느티나무' };
export const CROP_SUBJ = { tomato: '토마토가', bean: '콩이', sunflower: '해바라기가', zelkova: '느티나무가' };

// 06:00 같은 시각 글자
export function hhmm(minute) {
  const m = Math.max(0, Math.floor(minute));
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// 일차 → 2314.04.17부터 센 날짜(4월은 30일까지)
export function dateOf(day) {
  const d = new Date(Date.UTC(2314, 3, 17 + day - 1));
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
}
