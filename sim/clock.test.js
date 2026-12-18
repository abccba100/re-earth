import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, canSleep, sleep, o2Of, condRate, tankOf } from './clock.js';
import { newGame } from './state.js';

const run = (s, sec, opt) => {
  const ev = [];
  for (let t = 0; t < sec; t += 0.1) ev.push(...advance(s, 0.1, opt));
  return ev;
};
const crop = (id, kind, slot, growth) => ({ id, kind, slot, planted: 0, growth, wateredDay: 0, dryDays: 0, dusty: false, wilted: false });

test('실제 600초 = 06:00에서 약 22:00', () => {
  const s = newGame();
  run(s, 600);
  assert.ok(Math.abs(s.minute - 1320) < 1, String(s.minute));
});

test('큰 dt는 0.12초로 잘린다', () => {
  const s = newGame();
  advance(s, 5);
  assert.ok(Math.abs(s.minute - (360 + 0.12 / 0.625)) < 1e-9);
});

test('scale 배율, 0 이하 dt는 무시', () => {
  const s = newGame();
  advance(s, 0.1, { scale: 3 });
  assert.ok(Math.abs(s.minute - (360 + 0.48)) < 1e-9);
  const m = s.minute;
  advance(s, 0); advance(s, -1);
  assert.equal(s.minute, m);
});

test('22:00 nudge는 하루 한 번, 24:00 forceSleep late 한 번', () => {
  const s = newGame();
  const ev = run(s, 1000);
  assert.equal(ev.filter((e) => e.type === 'nudge').length, 1);
  assert.equal(ev.filter((e) => e.type === 'forceSleep' && e.why === 'late').length, 1);
  assert.equal(s.minute, 1440);
  assert.deepEqual(advance(s, 0.1), []);
});

test('canSleep: 18:00 전 불가(sleep은 null), 이후 가능', () => {
  const s = newGame();
  assert.equal(canSleep(s), false);
  assert.equal(sleep(s), null);
  s.minute = 1080;
  assert.equal(canSleep(s), true);
});

test('o2 70 아래로 처음 내려가면 o2low', () => {
  const s = newGame();
  s.flags.o2Pen = 10; // 73 -> 63
  const ev = advance(s, 0.1);
  assert.ok(ev.some((e) => e.type === 'o2low'));
  assert.ok(!advance(s, 0.1).some((e) => e.type === 'o2low'));
});

test('o2 60 미만이면 forceSleep o2 (하루 한 번)이고 일찍도 잘 수 있다', () => {
  const s = newGame();
  s.flags.o2Pen = 20; // 53
  const ev = advance(s, 0.1);
  assert.equal(ev.filter((e) => e.type === 'forceSleep' && e.why === 'o2').length, 1);
  assert.equal(advance(s, 0.1).filter((e) => e.why === 'o2').length, 0);
  assert.equal(canSleep(s), true); // 06:00대인데도 가능
  assert.ok(sleep(s));
  assert.equal(s.day, 2);
});

test('o2Of 공식', () => {
  const s = newGame();
  assert.equal(o2Of(s), 73); // 72 - (1-2)
  s.flags.gen = true;
  assert.equal(o2Of(s), 79);
  s.crops.push(crop('a', 'sunflower', 'sun0', 1));
  s.crops.push(crop('b', 'bean', 'hydro0', 0.5));
  assert.equal(o2Of(s), 82); // 79 + 2 + 0.5 = 81.5 -> 82
  s.zones.corridor = 'open';
  assert.equal(o2Of(s), 81); // 열린 구역 +1 -> -1
});

test('sleep: 다음 날 06:00, 응축 보충은 탱크를 넘지 않음', () => {
  const s = newGame();
  s.minute = 1100;
  s.res.water = 4;
  const r = sleep(s);
  assert.equal(s.day, 2);
  assert.equal(s.minute, 360);
  assert.equal(s.res.water, 8);
  assert.equal(r.day, 2);
  s.minute = 1100;
  s.res.water = 10;
  sleep(s);
  assert.equal(s.res.water, tankOf(s)); // 12
  assert.equal(condRate(s), 4);
});

test('업그레이드 단계에 따른 탱크·응축', () => {
  const s = newGame();
  s.up.cond = 3; s.tank = 20;
  assert.equal(tankOf(s), 20);
  assert.equal(condRate(s), 8);
  s.minute = 1100; s.res.water = 15;
  sleep(s);
  assert.equal(s.res.water, 20);
});

test('식량: 있으면 -1, 없으면 hunger, 다음 정산에 회복', () => {
  const s = newGame();
  s.res.food = 1; s.minute = 1100;
  sleep(s);
  assert.equal(s.res.food, 0);
  assert.equal(s.hunger, false);
  s.minute = 1100;
  sleep(s);
  assert.equal(s.hunger, true);
  s.res.food = 2; s.minute = 1100;
  sleep(s);
  assert.equal(s.hunger, false);
  assert.equal(s.res.food, 1);
});

test('아침 산소 하한 62 (o2 50, 식량 0)와 일시 감소 해제', () => {
  const s = newGame();
  s.o2 = 50; s.flags.o2Pen = 30; s.res.food = 0; s.minute = 1440;
  const r = sleep(s);
  assert.ok(s.o2 >= 62);
  assert.ok(r.o2 >= 62);
  assert.equal(s.hunger, true);
  assert.equal(s.flags.o2Pen, undefined);
  // 아침에 곧바로 forceSleep o2가 다시 나오지 않는다
  assert.ok(!advance(s, 0.1).some((e) => e.type === 'forceSleep'));
});

test('아침 하한: stormCheck 훅이 o2Pen을 올려도 sleep 직후 o2 62', () => {
  const s = newGame();
  s.minute = 1100;
  const r = sleep(s, { hooks: { stormCheck: (x) => { x.flags.o2Pen = 30; } } });
  assert.equal(s.o2, 62);
  assert.equal(r.o2, 62);
});

test('아침 오전에는 o2Pen이 늦게 붙어도 forceSleep o2가 다시 나오지 않는다', () => {
  const s = newGame();
  s.minute = 1100;
  sleep(s);
  s.flags.o2Pen = 30;
  const ev = run(s, 5);
  assert.ok(!ev.some((e) => e.type === 'forceSleep'));
  assert.ok(s.o2 >= 62);
  s.minute = 720; // 정오부터는 하한 해제
  assert.ok(advance(s, 0.1).some((e) => e.type === 'forceSleep' && e.why === 'o2'));
});

test('o2Pen 음수는 0으로 본다', () => {
  const s = newGame();
  s.flags.o2Pen = -20;
  assert.equal(o2Of(s), 73);
});

test('훅: grow·endOfDay·storm·stormCheck 호출 순서', () => {
  const s = newGame();
  const calls = [];
  const hooks = {
    grow: (_s, a, b) => calls.push(['grow', a, b]),
    endOfDay: () => calls.push(['eod']),
    storm: (_s, dt) => { calls.push(['storm', dt]); return [{ type: 'x' }]; },
    stormCheck: () => calls.push(['check']),
  };
  const ev = advance(s, 0.1, { hooks });
  assert.deepEqual(ev, [{ type: 'x' }]);
  assert.ok(calls[0][2] > calls[0][1]);
  s.minute = 1100;
  calls.length = 0;
  sleep(s, { hooks });
  assert.deepEqual(calls.map((c) => c[0]), ['grow', 'eod', 'check']);
  assert.equal(calls[0][2], 1440 + 360);
});
