import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, serialize, restore } from './state.js';
import { DAY_START, DAY_END, SLEEP_FROM, FORCE_SLEEP, REAL_PER_MIN, CROPS, UPGRADES, ZONES, START } from './constants.js';

test('상수 값', () => {
  assert.equal(DAY_START, 360); assert.equal(DAY_END, 1320);
  assert.equal(SLEEP_FROM, 1080); assert.equal(FORCE_SLEEP, 1440);
  assert.equal(REAL_PER_MIN, 0.625);
  assert.deepEqual(CROPS.tomato, { days: 3, food: 1, seeds: 2, slots: 'workroom' });
  assert.equal(CROPS.bean.food, 2);
  assert.equal(CROPS.zelkova.slots, 'nursery');
  assert.deepEqual(ZONES, ['workroom', 'greenhouse', 'collapsed', 'corridor', 'life', 'storage', 'airlock']);
  assert.deepEqual(START, { water: 4, food: 2, parts: 0 });
  assert.equal(UPGRADES.lamp[3].parts, 4);
  assert.equal(UPGRADES.battery[2].budget, 120);
});

test('newGame 모양과 시작값', () => {
  const s = newGame();
  assert.equal(s.version, 4); assert.equal(s.day, 1); assert.equal(s.minute, 360);
  assert.deepEqual(s.res, { water: 4, food: 2, parts: 0 });
  assert.equal(s.tank, 12); assert.equal(s.o2, 72);
  assert.deepEqual(s.crops, []);
  assert.deepEqual(Object.keys(s.slots).sort(),
    ['hydro0', 'hydro1', 'hydro2', 'hydro3', 'nursery0', 'pot0', 'pot1', 'pot2', 'sun0', 'sun1']);
  assert.ok(Object.values(s.slots).every(v => v === null));
  assert.deepEqual(Object.keys(s.zones), ['workroom', 'greenhouse', 'collapsed', 'corridor', 'life', 'storage', 'airlock']);
  assert.equal(s.zones.workroom, 'open');
  assert.equal(s.zones.greenhouse, 'locked');
  assert.deepEqual(s.up, { lamp: 1, cond: 1, battery: 1, torch: 1 });
  assert.deepEqual(s.circ, { cap7: true, lamps: 30, hall: true, memA: true, memB: true, memC: true });
  assert.deepEqual(s.storm, { day: 0, state: 'none', left: 90 });
  assert.equal(s.hunger, false); assert.equal(s.bed, 'capsule');
  assert.equal(s.tut, 0); assert.equal(s.playTime, 0);
  assert.deepEqual(s.seed, { tomato: 3, bean: 0, sunflower: 0, zelkova: 0 });
});

test('newGame은 호출마다 독립 객체', () => {
  const a = newGame(); a.res.water = 9; a.slots.pot0 = 'x';
  assert.equal(newGame().res.water, 4);
  assert.equal(newGame().slots.pot0, null);
});

test('직렬화 왕복', () => {
  const s = newGame();
  s.day = 3; s.minute = 700; s.res.parts = 2; s.flags.lost = ['memB']; s.circ.memB = false;
  s.crops.push({ id: 'c1', kind: 'tomato', slot: 'pot0', planted: 400, growth: 0.5, wateredDay: 2, dryDays: 0, dusty: false, wilted: false });
  s.slots.pot0 = 'c1';
  const r = restore(serialize(s));
  assert.equal(r.notice, '');
  assert.deepEqual(r.state, s);
});

test('옛 저장 1~3은 old', () => {
  for (const v of [1, 2, 3]) {
    const r = restore(JSON.stringify({ version: v, foo: 1 }));
    assert.equal(r.notice, 'old');
    assert.deepEqual(r.state, newGame());
  }
});

test('깨진 저장은 broken', () => {
  for (const bad of ['x', '', 'null', '[]', '{"version":4}', '{"version":9}']) {
    const r = restore(bad);
    assert.equal(r.notice, 'broken', bad);
    assert.deepEqual(r.state, newGame());
  }
  assert.equal(restore(undefined).notice, 'broken');
});

function noticeOf(mut) {
  const s = newGame(); mut(s);
  return restore(JSON.stringify(s)).notice;
}
const crop = (o = {}) => ({ id: 'a', kind: 'tomato', slot: 'pot0', planted: 0, growth: 0, wateredDay: 0, dryDays: 0, dusty: false, wilted: false, ...o });

test('범위를 벗어난 값은 broken', () => {
  assert.equal(noticeOf(s => { s.res.water = -1; }), 'broken');
  assert.equal(noticeOf(s => { s.day = 0; }), 'broken');
  assert.equal(noticeOf(s => { s.minute = 1500; }), 'broken');
  assert.equal(noticeOf(s => { s.o2 = 101; }), 'broken');
  assert.equal(noticeOf(s => { s.res.water = 13; }), 'broken'); // 탱크 초과
  assert.equal(noticeOf(s => { s.zones.mars = 'open'; }), 'broken');
  assert.equal(noticeOf(s => { delete s.zones.life; }), 'broken');
  assert.equal(noticeOf(s => { s.zones.life = 'half'; }), 'broken');
  assert.equal(noticeOf(s => { s.up.lamp = 4; }), 'broken');
  assert.equal(noticeOf(s => { s.slots.pot9 = null; }), 'broken');
  assert.equal(noticeOf(s => { s.storm.state = 'boom'; }), 'broken');
  assert.equal(noticeOf(s => { s.bed = 'floor'; }), 'broken');
  assert.equal(noticeOf(s => { s.seed.tomato = -1; }), 'broken');
  assert.equal(noticeOf(s => { s.crops = [crop({ kind: 'rose' })]; s.slots.pot0 = 'a'; }), 'broken');
  assert.equal(noticeOf(s => { s.crops = [crop({ growth: 1.5 })]; s.slots.pot0 = 'a'; }), 'broken');
  assert.equal(noticeOf(s => { s.slots.pot0 = 'ghost'; }), 'broken'); // 없는 작물 참조
});

test('flags.lost와 circ 모순은 broken', () => {
  assert.equal(noticeOf(s => { s.flags.lost = ['memB']; }), 'broken'); // circ.memB가 true
  assert.equal(noticeOf(s => { s.flags.lost = ['memX']; }), 'broken');
  assert.equal(noticeOf(s => { s.flags.lost = 'memB'; }), 'broken');
  assert.equal(noticeOf(s => { s.flags.lost = ['memA']; s.circ.memA = false; }), '');
  assert.equal(noticeOf(s => { s.flags.lost = []; }), '');
});

test('7번 캡슐을 비운 뒤 cap7=true는 broken', () => {
  assert.equal(noticeOf(s => { s.flags.capDrained = true; }), 'broken');
  assert.equal(noticeOf(s => { s.flags.capDrained = true; s.circ.cap7 = false; s.bed = 'cot'; }), '');
});
