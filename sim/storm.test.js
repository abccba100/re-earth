import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, serialize, restore } from './state.js';
import { stormCheck, closeVent, stormTick, wash } from './storm.js';

const open = (day, minute = 840) => {
  const s = newGame(); s.zones.greenhouse = 'open'; s.day = day; s.minute = minute; return s;
};
const crop = (s, id, kind, slot, dusty = false) => {
  s.crops.push({ id, kind, slot, planted: 0, growth: 0.5, wateredDay: 0, dryDays: 0, dusty, wilted: false });
  s.slots[slot] = id;
};

test('3일차 14:00 시작, 하루 한 번, 5일차 다시', () => {
  const s = open(3);
  assert.equal(stormCheck(s)[0].type, 'storm');
  assert.equal(s.storm.state, 'active'); assert.equal(s.storm.left, 90);
  assert.deepEqual(stormCheck(s), []);
  s.storm.state = 'done'; s.minute = 900;
  assert.deepEqual(stormCheck(s), []); // 같은 날 다시 없음
  s.day = 5; s.minute = 840;
  assert.equal(stormCheck(s).length, 1);
  assert.equal(s.storm.day, 5);
});

test('조건 밖: 시각 전, 다른 날, 온실 닫힘', () => {
  assert.deepEqual(stormCheck(open(3, 839)), []);
  assert.deepEqual(stormCheck(open(4)), []);
  const s = open(3); s.zones.greenhouse = 'locked';
  assert.deepEqual(stormCheck(s), []);
  assert.equal(s.storm.state, 'none');
});

test('환기창 셋을 닫으면 성공, 먼지 없음', () => {
  const s = open(3); crop(s, 'h', 'bean', 'hydro0');
  stormCheck(s);
  closeVent(s, 1); closeVent(s, 2);
  assert.equal(s.storm.state, 'active');
  assert.deepEqual(closeVent(s, 2), []); // 같은 창 중복
  assert.equal(closeVent(s, 3)[0].type, 'stormClear');
  assert.equal(s.storm.state, 'done');
  assert.deepEqual(stormTick(s, 100), []);
  assert.equal(s.crops[0].dusty, false);
});

test('범위 밖 환기창, 폭풍 아닐 때 무시', () => {
  const s = open(3);
  assert.deepEqual(closeVent(s, 1), []);
  stormCheck(s);
  assert.deepEqual(closeVent(s, 0), []); assert.deepEqual(closeVent(s, 4), []);
});

test('90초 넘기면 온실 작물만 먼지', () => {
  const s = open(3);
  crop(s, 'h', 'bean', 'hydro0'); crop(s, 'u', 'sunflower', 'sun0');
  crop(s, 'p', 'tomato', 'pot0'); crop(s, 'z', 'zelkova', 'nursery0');
  stormCheck(s);
  assert.deepEqual(stormTick(s, 60), []);
  assert.equal(s.storm.left, 30);
  assert.equal(stormTick(s, 31)[0].type, 'stormFail');
  assert.equal(s.storm.left, 0); assert.equal(s.storm.state, 'done');
  const d = Object.fromEntries(s.crops.map((c) => [c.id, c.dusty]));
  assert.deepEqual(d, { h: true, u: true, p: false, z: false });
});

test('잎 씻기: 물 2 L, 먼지 제거, 물 부족과 깨끗함은 거부', () => {
  const s = open(3); crop(s, 'h', 'bean', 'hydro0', true);
  s.res.water = 1;
  assert.deepEqual(wash(s, 'h'), { ok: false, why: 'water' });
  s.res.water = 5;
  const r = wash(s, 'h');
  assert.equal(r.ok, true); assert.ok(r.line.includes('물 2리터'));
  assert.equal(s.res.water, 3); assert.equal(s.crops[0].dusty, false);
  assert.deepEqual(wash(s, 'h'), { ok: false, why: 'clean' });
  assert.deepEqual(wash(s, 'nope'), { ok: false, why: 'nocrop' });
});

test('폭풍 중 저장 후 복구: 남은 시간과 닫은 환기창 유지', () => {
  const s = open(3);
  stormCheck(s); closeVent(s, 2); stormTick(s, 40);
  const r = restore(serialize(s));
  assert.equal(r.notice, '');
  assert.equal(r.state.storm.state, 'active');
  assert.equal(r.state.storm.left, 50);
  assert.deepEqual(r.state.flags.stormVents, [false, true, false]);
  closeVent(r.state, 1);
  assert.equal(closeVent(r.state, 3)[0].type, 'stormClear');
});
