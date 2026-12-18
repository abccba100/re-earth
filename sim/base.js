// 구역 수리·줍기·장비 업그레이드. DOM·three.js 없는 순수 모듈.
// 반환은 {ok, line?, why?} — line/why는 이야기 글 id.
import { UPGRADES, TANK } from './constants.js';
import { fits } from './power.js';

const fail = (why) => ({ ok: false, why });

// 줍기 목록. id는 3D 구역 모듈의 키와 같고, 주운 상태는 flags[id]에 둔다.
const mk = (zone, prefix, n, line) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, zone, parts: 1, line: line ? `${line}.${i + 1}` : undefined }));
export const PICKUPS = [
  ...mk('collapsed', 'partC', 5, 'pick.col'),
  { id: 'recC1', zone: 'collapsed', record: 'rec.collapsed.1' },
  { id: 'recC2', zone: 'collapsed', record: 'rec.collapsed.2' },
  ...mk('corridor', 'partM', 2, 'pick.hall'),
  ...mk('storage', 'partS', 7, 'pick.depot'),
  { id: 'bp_lamp3', zone: 'storage', blueprint: 'lamp', line: 'ev.depot.blueprint' },
  { id: 'bp_battery3', zone: 'storage', blueprint: 'battery', line: 'ev.depot.blueprint' },
  { id: 'recS1', zone: 'storage', record: 'rec.depot.1' },
  { id: 'recS2', zone: 'storage', record: 'rec.depot.2' },
  { id: 'recS3', zone: 'storage', record: 'rec.depot.3' },
];

export function pickup(s, id) {
  const p = PICKUPS.find((x) => x.id === id);
  if (!p) return fail('base.why.unknown');
  if (s.flags[id]) return fail('base.why.picked');
  if (s.zones[p.zone] !== 'open') return fail('base.why.zoneClosed'); // 그 구역이 열려야 주울 수 있다
  s.flags[id] = true;
  if (p.parts) s.res.parts += p.parts;
  if (p.record) s.records[p.record] = true;
  // 부품 줍기 글은 구역 안에서 주운 순서대로
  if (p.parts) {
    const n = PICKUPS.filter((x) => x.zone === p.zone && x.parts && s.flags[x.id]).length;
    const base = p.line.replace(/\.\d+$/, '');
    return { ok: true, line: `${base}.${n}` };
  }
  return { ok: true, line: p.line ?? p.record };
}

const STORAGE_PARTS = 3;
const LIFE_PARTS = 2;

// 구역 조건 확인
export function canOpen(s, zone) {
  if (!Object.hasOwn(s.zones, zone) || zone === 'workroom') return fail('base.why.unknown');
  if (s.zones[zone] === 'open') return fail('base.why.opened');
  switch (zone) {
    case 'greenhouse':
      return s.flags.tutDone ? { ok: true } : fail('base.why.tut');
    case 'collapsed':
      return { ok: true }; // 해치 길게 누르기, 비용 없음
    case 'corridor':
      if (s.zones.collapsed !== 'open') return fail('base.why.collapsed');
      return s.flags.debris1 ? { ok: true } : fail('base.why.debris');
    case 'life': // 전력 분배 선택이 필요해 power.js openLifeDoor로만 연다
      return fail('base.why.lifeDoor');
    case 'storage':
      if (s.zones.corridor !== 'open') return fail('base.why.corridor');
      if (s.up.torch < 2) return fail('base.why.torch');
      if (s.res.parts < STORAGE_PARTS) return fail('warn.parts.short');
      return { ok: true };
    case 'airlock':
      if (!s.flags.sprout) return fail('base.why.sprout');
      return s.zones.storage === 'open' ? { ok: true } : fail('base.why.depot');
    default:
      return fail('base.why.unknown');
  }
}

export function openZone(s, zone) {
  const c = canOpen(s, zone);
  if (!c.ok) return c;
  if (zone === 'storage') s.res.parts -= STORAGE_PARTS;
  s.zones[zone] = 'open';
  const line = { collapsed: 'ev.hatch', corridor: 'ev.col.clear', storage: 'ev.depot.open', airlock: 'ev.airlock.call' }[zone];
  return line ? { ok: true, line } : { ok: true };
}

// 아직 안 주운 부품 수
// 지금 닿을 수 있는 구역의 것만 센다(창고는 열린 뒤에만, 중앙 통로는 열렸거나 잔해를 치웠을 때)
const reachable = (s, zone) => {
  if (zone === 'storage') return s.zones.storage === 'open';
  if (zone === 'corridor') return s.zones.corridor === 'open' || (s.zones.collapsed === 'open' && !!s.flags.debris1);
  return s.zones[zone] === 'open';
};
const unpickedParts = (s) => PICKUPS.filter((p) => p.parts && !s.flags[p.id] && reachable(s, p.zone)).length;
// 남은 필수 수리비(생명 유지실 2 + 정비고 창고 3, 이미 연 것은 제외)
// 필수 수리비: 생명 유지실 2 + 손전등 2단계 2 + 정비고 창고 3(이미 한 것은 제외)
const mandatoryLeft = (s) =>
  (s.zones.life === 'open' ? 0 : LIFE_PARTS) + (s.up.torch >= 2 ? 0 : UPGRADES.torch[2].parts) + (s.zones.storage === 'open' ? 0 : STORAGE_PARTS);

const LINE = { lamp: { 2: 'up.lamp2', 3: 'up.lamp3' }, cond: { 2: 'up.cond2', 3: 'up.cond3' }, battery: { 2: 'up.bat2', 3: 'up.bat3' }, torch: { 2: 'up.torch2' } };

// 재배등 단계 전환의 전력 증가분(W). 재배등이 꺼져 있으면 0. 총량이 아니라 차이.
const lampDelta = (s, to) => {
  if (s.circ.lamps <= 0) return 0;
  const cur = UPGRADES.lamp[s.up.lamp]?.watts ?? 0;
  return UPGRADES.lamp[to].watts - cur;
};

export function canUpgrade(s, kind) {
  if (!Object.hasOwn(UPGRADES, kind)) return fail('base.why.unknown');
  const to = s.up[kind] + 1;
  const def = UPGRADES[kind][to];
  if (!def) return fail('base.why.max');
  if (kind === 'battery' && s.zones.life !== 'open') return fail('base.why.batteryLife');
  if (def.blueprint && !s.flags[`bp_${kind}${to}`]) return fail('warn.blueprint');
  if (s.res.parts < def.parts) return fail('warn.parts.short');
  if (kind === 'lamp' && !fits(s, lampDelta(s, to))) return fail('power.why.over');
  // 필수 수리 몫 보호: 업그레이드로 문을 못 여는 막다른 길 방지
  // 손전등 2단계는 필수 경로 자체라 검사하지 않는다
  // 첫 풋콩(C-4)을 보기 전: 생명 유지실을 열면 재배등이 꺼져 콩이 멈추므로, 되살릴 축전지 2단계 몫도 지킨다(자동 플레이로 찾은 막다른 길)
  const batRecover = kind !== 'battery' && s.up.battery < 2 && !s.flags.c4 ? UPGRADES.battery[2].parts : 0;
  if (kind !== 'torch' && s.res.parts - def.parts + unpickedParts(s) < mandatoryLeft(s) + batRecover) return fail('base.reserve');
  return { ok: true };
}

// 응축수는 단계와 탱크를 이 한 곳에서 함께 바꾼다(저장 검증 일치)
export function upgrade(s, kind) {
  const c = canUpgrade(s, kind);
  if (!c.ok) return c;
  const to = s.up[kind] + 1;
  const def = UPGRADES[kind][to];
  s.res.parts -= def.parts;
  s.up[kind] = to;
  if (kind === 'cond') s.tank = TANK[to];
  const line = LINE[kind][to];
  // 축전지 안내: 이미 잃은 것이 있으면 되돌릴 수 없다는 글을 덧붙인다
  const lines = [line];
  if (kind === 'battery') {
    if (s.circ.cap7 === false) lines.push('up.bat.cap7note');
    if (['memA', 'memB', 'memC'].some((m) => s.circ[m] === false)) lines.push('up.bat.memnote');
  }
  return { ok: true, line, lines };
}
