import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, restore, serialize } from './state.js';
import { loadOf, budget } from './power.js';
import { PICKUPS, canOpen, openZone, pickup, canUpgrade, upgrade } from './base.js';

const wiring = (o = {}) => ({ cap7: true, lamps: 30, hall: true, memA: true, memB: true, memC: true, ...o });
const bare = (o = {}) => wiring({ cap7: false, hall: false, memA: false, memB: false, memC: false, ...o });
const roundTrip = (s) => assert.equal(restore(serialize(s)).notice, '');

test('줍기 목록: 구역별 개수와 키', () => {
  const by = (z, k) => PICKUPS.filter((p) => p.zone === z && p[k]).length;
  assert.equal(by('collapsed', 'parts'), 5);
  assert.equal(by('collapsed', 'record'), 2);
  assert.equal(by('corridor', 'parts'), 2);
  assert.equal(by('storage', 'parts'), 7);
  assert.equal(by('storage', 'record'), 3);
  const ids = PICKUPS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const k of ['partC1', 'partC5', 'recC2', 'partM2', 'partS7', 'bp_lamp3', 'bp_battery3', 'recS3']) assert.ok(ids.includes(k), k);
});

test('줍기: 한 번만, 부품·기록·설계도 반영', () => {
  const s = newGame();
  assert.equal(pickup(s, 'partC1').why, 'base.why.zoneClosed'); // 해치를 열기 전
  assert.equal(s.res.parts, 0);
  s.zones.collapsed = 'open';
  const r = pickup(s, 'partC1');
  assert.equal(r.ok, true);
  assert.equal(r.line, 'pick.col.1');
  assert.equal(s.res.parts, 1);
  assert.equal(s.flags.partC1, true);
  assert.equal(pickup(s, 'partC1').ok, false);
  assert.equal(s.res.parts, 1);
  assert.equal(pickup(s, 'nope').ok, false);
  assert.equal(pickup(s, 'recC1').ok, true);
  assert.equal(s.records['rec.collapsed.1'], true);
  assert.equal(s.res.parts, 1);
  assert.equal(pickup(s, 'bp_lamp3').why, 'base.why.zoneClosed');
  s.zones.storage = 'open';
  assert.equal(pickup(s, 'bp_lamp3').line, 'ev.depot.blueprint');
  assert.equal(s.flags.bp_lamp3, true);
  roundTrip(s);
});

test('구역 조건 순서: 온실·무너진 통로·중앙 통로', () => {
  const s = newGame();
  assert.deepEqual(canOpen(s, 'greenhouse'), { ok: false, why: 'base.why.tut' });
  s.flags.tutDone = true;
  assert.equal(openZone(s, 'greenhouse').ok, true);
  assert.equal(s.zones.greenhouse, 'open');
  assert.equal(canOpen(s, 'corridor').ok, false);
  assert.equal(openZone(s, 'collapsed').ok, true);
  assert.equal(canOpen(s, 'collapsed').ok, false); // 이미 열림
  assert.equal(canOpen(s, 'corridor').why, 'base.why.debris');
  s.flags.debris1 = true;
  const r = openZone(s, 'corridor');
  assert.equal(r.ok, true);
  assert.equal(r.line, 'ev.col.clear');
  assert.equal(s.zones.corridor, 'open');
  roundTrip(s);
});

test('corridor는 무너진 통로가 열려야', () => {
  const s = newGame();
  s.flags.debris1 = true;
  assert.equal(canOpen(s, 'corridor').ok, false);
});

test('생명 유지실: openZone 거부, openLifeDoor로 안내', () => {
  const s = newGame();
  s.res.parts = 5;
  const before = serialize(s);
  const r = openZone(s, 'life');
  assert.equal(r.ok, false);
  assert.equal(r.why, 'base.why.lifeDoor');
  assert.equal(serialize(s), before);
  assert.equal(canOpen(s, 'life').ok, false);
});

test('정비고 창고: 손전등 2 + 부품 3 + 중앙 통로, 열면 부품 3 소비', () => {
  const s = newGame();
  s.zones.corridor = 'open';
  s.res.parts = 3;
  assert.equal(canOpen(s, 'storage').why, 'base.why.torch');
  s.up.torch = 2;
  s.res.parts = 2;
  assert.equal(canOpen(s, 'storage').why, 'warn.parts.short');
  s.res.parts = 3;
  assert.equal(canOpen(s, 'storage').ok, true);
  const r = openZone(s, 'storage');
  assert.equal(r.ok, true);
  assert.equal(r.line, 'ev.depot.open');
  assert.equal(s.res.parts, 0);
  assert.equal(s.zones.storage, 'open');
  assert.equal(openZone(s, 'storage').ok, false);
  assert.equal(s.res.parts, 0);
  roundTrip(s);
});

test('정비고 창고: 중앙 통로가 닫혀 있으면 거부', () => {
  const s = newGame();
  s.up.torch = 2; s.res.parts = 3;
  assert.equal(canOpen(s, 'storage').ok, false);
});

test('기밀문: 싹 + 창고 열림', () => {
  const s = newGame();
  assert.equal(canOpen(s, 'airlock').ok, false);
  s.flags.sprout = true;
  assert.equal(canOpen(s, 'airlock').why, 'base.why.depot');
  s.zones.storage = 'open';
  assert.equal(canOpen(s, 'airlock').ok, true);
  assert.equal(openZone(s, 'airlock').ok, true);
  assert.equal(s.zones.airlock, 'open');
});

test('알 수 없는 구역·작업실', () => {
  const s = newGame();
  assert.equal(canOpen(s, 'xx').ok, false);
  assert.equal(canOpen(s, 'workroom').ok, false);
});

// 업그레이드 — 필수 몫 보호를 피하려 필수 구역을 이미 연 상태에서 시작
const richGame = (parts = 20) => {
  const s = newGame();
  s.zones.life = 'open'; s.zones.storage = 'open'; s.zones.corridor = 'open';
  s.res.parts = parts;
  s.circ = bare();
  return s;
};

test('응축수 2·3단계: 단계·탱크 동시 갱신, 저장 통과', () => {
  const s = richGame();
  const r = upgrade(s, 'cond');
  assert.equal(r.ok, true);
  assert.equal(r.line, 'up.cond2');
  assert.equal(s.up.cond, 2);
  assert.equal(s.tank, 16);
  assert.equal(s.res.parts, 18);
  roundTrip(s);
  assert.equal(upgrade(s, 'cond').line, 'up.cond3');
  assert.equal(s.tank, 20);
  assert.equal(s.res.parts, 14);
  roundTrip(s);
  assert.equal(upgrade(s, 'cond').why, 'base.why.max');
});

test('부품 모자람', () => {
  const s = richGame(1);
  assert.deepEqual(canUpgrade(s, 'cond'), { ok: false, why: 'warn.parts.short' });
  assert.equal(upgrade(s, 'cond').ok, false);
  assert.equal(s.up.cond, 1);
});

test('설계도 없이 3단계 거부, 종류별 설계도', () => {
  const s = richGame();
  s.up.lamp = 2;
  assert.equal(canUpgrade(s, 'lamp').why, 'warn.blueprint');
  s.flags.bp_lamp3 = true;
  assert.equal(canUpgrade(s, 'lamp').ok, true);
  s.up.battery = 2;
  assert.equal(canUpgrade(s, 'battery').why, 'warn.blueprint');
  s.flags.bp_battery3 = true;
  assert.equal(canUpgrade(s, 'battery').ok, true);
});

test('축전지: 생명 유지실 열리기 전 거부, 이후 예산 상승', () => {
  const s = richGame();
  s.zones.life = 'locked';
  const r = canUpgrade(s, 'battery');
  assert.equal(r.ok, false);
  assert.equal(r.why, 'base.why.batteryLife');
  s.zones.life = 'open';
  const up = upgrade(s, 'battery');
  assert.equal(up.ok, true);
  assert.equal(up.line, 'up.bat2');
  assert.equal(budget(s), 120);
  assert.equal(s.res.parts, 17);
  roundTrip(s);
});

test('재배등: 증가분(+5 W)이 예산을 넘으면 거부, 상태 불변', () => {
  const s = richGame();
  s.circ = bare({ cap7: true, hall: false }); // 생명 28 + 고정 26 + 12 + 30 = 96
  assert.equal(loadOf(s), 96);
  const before = serialize(s);
  const r = upgrade(s, 'lamp');
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.over');
  assert.equal(serialize(s), before);
});

test('재배등: 여유가 있으면 통과, 2→3은 증가분 +5 W만 필요', () => {
  const s = richGame();
  s.circ = bare({ lamps: 15 });
  assert.equal(upgrade(s, 'lamp').ok, true);
  assert.equal(s.up.lamp, 2);
  assert.equal(s.res.parts, 18);

  // 2→3단계는 총량(10 W)이 아니라 증가분(+5 W)만 예산에 얹는다
  const t = richGame();
  t.up.lamp = 2;
  t.flags.bp_lamp3 = true;
  t.circ = bare({ cap7: true, hall: false, lamps: 15 }); // 26+28+12+15+5 = 86, 여유 14
  assert.equal(canUpgrade(t, 'lamp').ok, true);
  t.circ = bare({ cap7: true, hall: false, lamps: 30 }); // 26+28+12+30+5 = 101 → 이미 초과 상태
  assert.equal(canUpgrade(t, 'lamp').ok, false);
  // 정확히 예산에 맞는 경우: 증가분 5 W를 얹어 100
  t.circ = bare({ cap7: false, hall: true, lamps: 30 }); // 26+28+8+30+5 = 97, +5 = 102
  assert.equal(canUpgrade(t, 'lamp').why, 'power.why.over');
  t.circ = bare({ cap7: false, hall: false, lamps: 30 }); // 26+28+30+5 = 89, +5 = 94
  assert.equal(canUpgrade(t, 'lamp').ok, true);
});

test('재배등이 꺼져 있으면 증가분 0 W', () => {
  const s = richGame();
  s.circ = bare({ cap7: true, hall: true, lamps: 0 }); // 26+28+12+8 = 74
  s.up.battery = 1;
  assert.equal(upgrade(s, 'lamp').ok, true);
});

test('손전등 2단계: 설계도·전력 없이 부품 2', () => {
  const s = richGame();
  const r = upgrade(s, 'torch');
  assert.equal(r.ok, true);
  assert.equal(r.line, 'up.torch2');
  assert.equal(s.up.torch, 2);
  assert.equal(s.res.parts, 18);
  assert.equal(upgrade(s, 'torch').why, 'base.why.max');
  roundTrip(s);
});

test('알 수 없는 종류', () => {
  assert.equal(canUpgrade(newGame(), 'zz').ok, false);
  assert.equal(upgrade(newGame(), 'zz').ok, false);
});

test('필수 몫 보호: 닿는 부품만 센다', () => {
  const s = newGame();
  s.flags.c4 = true; // 축전지 회복 몫(첫 풋콩 전)은 따로 시험한다
  s.zones.collapsed = 'open'; // 무너진 통로 부품 5개만 닿는다(중앙 통로는 잔해 전)
  s.res.parts = 4;
  assert.equal(canUpgrade(s, 'cond').ok, true); // 4-2+5 = 7 >= 생명 2 + 손전등 2 + 창고 3
  s.res.parts = 3;
  assert.deepEqual(canUpgrade(s, 'cond'), { ok: false, why: 'base.reserve' }); // 6 < 7
  const before = serialize(s);
  assert.equal(upgrade(s, 'cond').ok, false);
  assert.equal(serialize(s), before);
  // 닫힌 창고의 부품 7개는 세지 않는다
  const t = newGame();
  t.flags.c4 = true;
  t.res.parts = 6;
  assert.equal(canUpgrade(t, 'cond').why, 'base.reserve');
});

test('필수 몫 보호: 생명 유지실·손전등을 마친 뒤에는 창고 3만 보호', () => {
  const s = newGame();
  s.zones.collapsed = 'open'; s.zones.corridor = 'open'; s.flags.debris1 = true;
  for (const p of PICKUPS) if (p.parts) s.flags[p.id] = true;
  s.zones.life = 'open';
  s.up.torch = 2;
  s.flags.c4 = true;
  s.circ = bare();
  s.res.parts = 5;
  assert.equal(canUpgrade(s, 'cond').ok, true);
  s.res.parts = 4;
  assert.equal(canUpgrade(s, 'cond').why, 'base.reserve');
  s.zones.storage = 'open';
  assert.equal(canUpgrade(s, 'cond').ok, true);
});

test('재배등 정확한 예산 경계: 부하 95 + 증가분 5 = 100 W 통과, 96이면 거부', () => {
  // 배선 값은 계산 경계를 맞추려 인위적으로 둔다(lamps 41 = 부하 54+41)
  const s = richGame();
  s.circ = bare({ lamps: 41 });
  assert.equal(loadOf(s), 95);
  assert.equal(canUpgrade(s, 'lamp').ok, true);
  s.circ = bare({ lamps: 42 });
  assert.equal(loadOf(s), 96);
  assert.equal(canUpgrade(s, 'lamp').why, 'power.why.over');
});

// 닿을 수 있는 부품 7개(무너진 통로 5 + 중앙 통로 2)를 모두 주운 상태
const reachSeven = () => {
  const s = newGame();
  s.zones.collapsed = 'open';
  s.flags.debris1 = true;
  s.zones.corridor = 'open';
  s.circ = bare();
  for (const p of PICKUPS) if (p.parts && (p.zone === 'collapsed' || p.zone === 'corridor')) pickup(s, p.id);
  return s;
};

test('필수 몫 보호(회귀): 부품 7개를 다 주운 뒤 응축수를 올리면 필수 수리가 막힌다 → 거부', () => {
  const s = reachSeven();
  s.flags.c4 = true;
  assert.equal(s.res.parts, 7);
  // 필수: 생명 2 + 손전등 2 + 창고 3 = 7, 창고 부품은 아직 닿지 않는다
  assert.deepEqual(canUpgrade(s, 'cond'), { ok: false, why: 'base.reserve' });
  s.res.parts = 9; // 9-2 = 7 허용, 그다음 3단계(부품 4)는 7-4 < 7 이라 거부
  assert.equal(upgrade(s, 'cond').ok, true);
  assert.equal(canUpgrade(s, 'cond').why, 'base.reserve');
});

test('탐욕 정책: 허용될 때마다 업그레이드해도 창고까지 열 수 있다', () => {
  for (const extra of [0, 2, 5, 9]) {
    const s = reachSeven();
    s.res.parts += extra;
    s.flags.bp_lamp3 = true; s.flags.bp_battery3 = true;
    for (let i = 0; i < 12; i++) {
      for (const k of ['lamp', 'cond', 'battery']) if (canUpgrade(s, k).ok) upgrade(s, k);
    }
    // 필수 경로: 손전등 2단계 → 생명 유지실 문 → 정비고 창고
    assert.equal(upgrade(s, 'torch').ok, true, 'torch extra=' + extra);
    s.zones.life = 'open'; s.res.parts -= 2; // 생명 유지실 문(전력 선택은 power.js 담당)
    assert.ok(s.res.parts >= 0, 'life extra=' + extra);
    assert.equal(openZone(s, 'storage').ok, true, 'storage extra=' + extra);
    assert.ok(s.res.parts >= 0);
  }
});

test('필수 경로 자체(손전등 2단계)는 보호 검사를 받지 않는다', () => {
  const s = reachSeven();
  assert.equal(canUpgrade(s, 'torch').ok, true);
});

test('필수 몫 보호: 첫 풋콩 전에는 축전지 2단계(3개) 몫도 지킨다, 본 뒤에는 풀린다', () => {
  // 생명 유지실을 열면 재배등이 꺼져 콩이 멈춘다 → 되살릴 축전지 몫이 없으면 막다른 길(자동 플레이로 발견)
  const s = richGame(5); // 생명·창고 연 상태: 필수 몫 0
  s.up.torch = 2;
  for (const p of PICKUPS) if (p.parts) s.flags[p.id] = true; // 남은 부품 없음
  assert.equal(canUpgrade(s, 'cond').ok, true); // 5-2 = 3 = 축전지 2단계 몫
  s.res.parts = 4;
  assert.equal(canUpgrade(s, 'cond').why, 'base.reserve');
  assert.equal(canUpgrade(s, 'battery').ok, true); // 축전지 자체는 막지 않는다
  s.flags.c4 = true;
  assert.equal(canUpgrade(s, 'cond').ok, true);
});
