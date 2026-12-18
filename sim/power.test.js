import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, restore, serialize } from './state.js';
import { budget, loadOf, applyCircuits, openLifeDoor, forgotten, fits } from './power.js';

const wiring = (o = {}) => ({ cap7: true, lamps: 30, hall: true, memA: true, memB: true, memC: true, ...o });
const withParts = (n = 2) => { const s = newGame(); s.res.parts = n; return s; };
const open = (s, next) => openLifeDoor(s, next);

test('시작: 부하 100 W, 예산 100 W', () => {
  const s = newGame();
  assert.equal(budget(s), 100);
  assert.equal(loadOf(s), 100);
  assert.deepEqual(forgotten(s), []);
});

test('생명 유지실: 28 W 없이 열기 거부, 상태 불변', () => {
  const s = withParts();
  const before = serialize(s);
  const r = open(s, wiring());
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.over');
  assert.equal(serialize(s), before);
});

test('부품 2개 미만이면 거부', () => {
  const s = withParts(1);
  const r = open(s, wiring({ cap7: false, lamps: 0 }));
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.parts');
  assert.equal(s.zones.life, 'locked');
});

test('캡슐 끄기 + 재배등 0으로 열기 -> bed cot, 부품 2 소비', () => {
  const s = withParts(5);
  const r = open(s, wiring({ cap7: false, lamps: 0 }));
  assert.equal(r.ok, true);
  assert.equal(s.zones.life, 'open');
  assert.equal(s.bed, 'cot');
  assert.equal(s.flags.capDrained, true);
  assert.equal(s.res.parts, 3);
  assert.equal(loadOf(s), 18 + 8 + 8 + 24 + 28);
  assert.deepEqual(s.flags.lost ?? [], []);
  assert.equal(r.line, 'power.cap7');
  assert.equal(restore(serialize(s)).notice, '');
});

test('기억을 끄면 flags.lost에 쌓이고 저장이 유효하다', () => {
  const s = withParts();
  const r = open(s, wiring({ memB: false, lamps: 15, hall: false }));
  assert.equal(r.ok, true); // 100-8-15-8 = 69, +28 = 97
  assert.deepEqual(s.flags.lost, ['memB']);
  assert.deepEqual(forgotten(s), ['memB']);
  assert.equal(r.line, 'power.mem.memB');
  assert.equal(restore(serialize(s)).notice, '');
});

test('열린 뒤 재배등 30으로 올리기 거부(예산 초과), 축전지 2 뒤 허용', () => {
  const s = withParts();
  assert.ok(open(s, wiring({ memB: false, lamps: 15, hall: false })).ok); // 97 W
  const r = applyCircuits(s, { ...s.circ, lamps: 30 });
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.over');
  assert.equal(s.circ.lamps, 15);
  s.up.battery = 2;
  assert.equal(budget(s), 120);
  assert.equal(applyCircuits(s, { ...s.circ, lamps: 30 }).ok, true);
  assert.equal(s.circ.lamps, 30);
});

test('기억·캡슐 되살리기 거부', () => {
  const s = withParts();
  assert.ok(open(s, wiring({ cap7: false, memA: false, lamps: 0 })).ok);
  s.up.battery = 3;
  let r = applyCircuits(s, { ...s.circ, memA: true });
  assert.equal(r.ok, false); assert.equal(r.why, 'power.why.revive');
  r = applyCircuits(s, { ...s.circ, cap7: true });
  assert.equal(r.ok, false); assert.equal(r.why, 'power.why.revive');
  assert.equal(s.circ.memA, false);
  assert.equal(s.circ.cap7, false);
});

test('capDrained면 circ.cap7이 true로 들어와도 거부', () => {
  const s = withParts();
  s.flags.capDrained = true;
  const r = applyCircuits(s, wiring({ lamps: 0 }));
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.revive');
});

test('applyCircuits로 기억을 끄면 lost에 기록, 중복 없음', () => {
  const s = newGame();
  assert.ok(applyCircuits(s, wiring({ memC: false })).ok);
  assert.ok(applyCircuits(s, wiring({ memC: false, memA: false })).ok);
  assert.deepEqual(s.flags.lost.slice().sort(), ['memA', 'memC']);
  assert.equal(restore(serialize(s)).notice, '');
});

test('applyCircuits로 캡슐을 끄면 간이침대와 capDrained', () => {
  const s = newGame();
  assert.ok(applyCircuits(s, wiring({ cap7: false })).ok);
  assert.equal(s.bed, 'cot');
  assert.equal(s.flags.capDrained, true);
});

test('재배등 단계·통로등은 자유(예산 안에서)', () => {
  const s = newGame();
  assert.ok(applyCircuits(s, wiring({ lamps: 0, hall: false })).ok);
  assert.ok(applyCircuits(s, wiring({ lamps: 15, hall: true })).ok);
  assert.ok(applyCircuits(s, wiring({ lamps: 30, hall: true })).ok);
});

test('잘못된 배선 모양 거부', () => {
  const s = newGame();
  for (const bad of [null, {}, wiring({ lamps: 20 }), wiring({ hall: 1 }), { ...wiring(), extra: 1 }]) {
    assert.equal(applyCircuits(s, bad).ok, false);
  }
  assert.equal(openLifeDoor(s, null).ok, false);
});

test('이미 열린 생명 유지실은 다시 열 수 없다', () => {
  const s = withParts(6);
  assert.ok(open(s, wiring({ cap7: false, lamps: 0 })).ok);
  const r = open(s, s.circ);
  assert.equal(r.ok, false); assert.equal(r.why, 'power.why.opened');
  assert.equal(s.res.parts, 4);
});

test('재배등 업그레이드 W는 단계별 총량이고 lamps>0일 때만 든다', () => {
  const s = newGame();
  s.up.lamp = 3;
  assert.equal(loadOf(s), 110); // +10 (15 아님)
  s.circ.lamps = 0;
  assert.equal(loadOf(s), 70);
  s.up.lamp = 2; s.circ.lamps = 15;
  assert.equal(loadOf(s), 100 - 15 + 5);
});

test('fits: 업그레이드 추가 W 확인', () => {
  const s = newGame();
  assert.equal(fits(s, 0), true);
  assert.equal(fits(s, 5), false);
  applyCircuits(s, wiring({ lamps: 0 }));
  assert.equal(fits(s, 30), true);
  assert.equal(fits(s, 31), false);
});

test('재배등 업그레이드 뒤 배선: 업그레이드 W를 포함해 예산 검사', () => {
  const s = newGame();
  applyCircuits(s, wiring({ lamps: 0 }));
  s.up.lamp = 3;
  const r = applyCircuits(s, wiring({ lamps: 30 })); // 70+30+10 = 110 > 100
  assert.equal(r.ok, false);
  assert.equal(r.why, 'power.why.over');
});
