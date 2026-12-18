import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, absMin, serialize, restore } from './state.js';
import { plant, water, growCrops, endOfDay, harvest, reseedFromFreezer, care } from './crops.js';

const DAY = 1440;
// 하루 지나기: 06:00 → 다음 06:00 성장 후 정산, 날짜·시각 갱신
function passDay(s, doWater = true) {
  if (doWater) for (const c of s.crops) water(s, c.id, absMin(s));
  const from = absMin(s);
  growCrops(s, from, from + DAY);
  endOfDay(s);
  s.day += 1; s.minute = 360;
  s.res.water = s.tank; // 시험 편의: 매일 물 충분
}
const first = (s) => s.crops[0];

test('토마토: 물만 주고 돌보지 않으면 하루 90%씩 자라 3일에 0.9 · 매일 돌보면 3일 안에 다 자란다', () => {
  const s = newGame();
  assert.equal(plant(s, 'pot0', 'tomato', absMin(s)).ok, true);
  assert.equal(s.seed.tomato, 2);
  for (let i = 0; i < 3; i++) passDay(s);
  assert.ok(Math.abs(first(s).growth - 0.9) < 1e-6, String(first(s).growth));
  assert.equal(first(s).wilted, false);

  const t = newGame();
  plant(t, 'pot0', 'tomato', absMin(t));
  for (let i = 0; i < 3; i++) { care(t, t.crops[0].id); passDay(t); }
  assert.equal(t.crops[0].growth, 1); // 하루 25%씩 보태져 3일 안에 끝
});

test('돌보기: 하루 한 번, 지지대는 포기마다 한 번, 다 자라면 안 됨', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', absMin(s));
  const id = first(s).id;
  assert.equal(care(s, id).line, 'care.leaves');
  assert.equal(care(s, id).why, 'care.why.done');
  passDay(s);
  assert.equal(care(s, id).line, 'care.stake'); // 성장 0.2 이상
  passDay(s);
  assert.equal(care(s, id).line, 'care.mold');
  assert.equal(care(s, 'nope').why, 'care.why.none');
  first(s).growth = 1; first(s).careDay = 0;
  assert.equal(care(s, id).why, 'care.why.ready');
});

test('물 안 준 날은 성장 0, 이틀 연속이면 시듦', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', absMin(s));
  passDay(s, false);
  assert.equal(first(s).growth, 0);
  assert.equal(first(s).dryDays, 1);
  assert.equal(first(s).wilted, false);
  passDay(s, false);
  assert.equal(first(s).wilted, true);
  growCrops(s, absMin(s), absMin(s) + DAY);
  assert.equal(first(s).growth, 0);
});

test('물을 주면 연속 가뭄이 끊긴다', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', absMin(s));
  passDay(s, false);
  passDay(s, true);
  passDay(s, false);
  assert.equal(first(s).wilted, false);
});

test('같은 날 물은 한 번만, 물 부족이면 거부', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', absMin(s));
  const id = first(s).id;
  assert.equal(water(s, id, absMin(s)).ok, true);
  assert.equal(s.res.water, 3);
  assert.equal(water(s, id, absMin(s)).ok, false);
  assert.equal(s.res.water, 3);
  const t = newGame();
  plant(t, 'pot0', 'tomato', 0);
  t.res.water = 0;
  assert.equal(water(t, t.crops[0].id, 0).ok, false);
});

test('재배등 0이면 온실 작물 정지, 작업실 토마토는 자란다', () => {
  const s = newGame();
  s.seed.bean = 1;
  plant(s, 'pot0', 'tomato', absMin(s));
  plant(s, 'hydro0', 'bean', absMin(s));
  s.circ.lamps = 0;
  passDay(s);
  const tom = s.crops.find((c) => c.kind === 'tomato');
  const bean = s.crops.find((c) => c.kind === 'bean');
  assert.ok(tom.growth > 0.3);
  assert.equal(bean.growth, 0);
});

test('재배등 단계·절전 배율, 작업실 화분은 영향 없음', () => {
  const mk = (lamp, lamps) => {
    const s = newGame();
    s.seed.bean = 1;
    plant(s, 'hydro0', 'bean', absMin(s));
    s.up.lamp = lamp; s.circ.lamps = lamps;
    water(s, first(s).id, 0);
    growCrops(s, 360, 360 + DAY);
    return first(s).growth;
  };
  const base = mk(1, 30);
  assert.ok(Math.abs(base - 1 / 3) < 1e-9);
  assert.ok(Math.abs(mk(2, 30) / base - 1.3) < 1e-9);
  assert.ok(Math.abs(mk(3, 30) / base - 1.6) < 1e-9);
  assert.ok(Math.abs(mk(1, 15) / base - 0.6) < 1e-9);
  const t = newGame();
  plant(t, 'pot0', 'tomato', 0);
  t.up.lamp = 3; t.circ.lamps = 0;
  water(t, first(t).id, 0);
  growCrops(t, 360, 360 + DAY);
  assert.ok(Math.abs(first(t).growth - 1 / 3) < 1e-9);
});

test('먼지가 묻으면 절반', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', 0);
  first(s).dusty = true;
  water(s, first(s).id, 0);
  growCrops(s, 360, 360 + DAY);
  assert.ok(Math.abs(first(s).growth - 1 / 6) < 1e-9);
});

test('나눠 부른 구간의 합은 한 번에 부른 것과 같다', () => {
  const a = newGame(); const b = newGame();
  for (const s of [a, b]) { plant(s, 'pot0', 'tomato', 0); water(s, s.crops[0].id, 0); }
  growCrops(a, 360, 360 + DAY);
  for (let m = 360; m < 360 + DAY; m += 100) growCrops(b, m, Math.min(m + 100, 360 + DAY));
  assert.ok(Math.abs(a.crops[0].growth - b.crops[0].growth) < 1e-9);
});

test('성장은 1을 넘지 않는다(저장 검증 통과)', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', 0);
  water(s, first(s).id, 0);
  first(s).growth = 0.99;
  growCrops(s, 360, 360 + DAY);
  assert.equal(first(s).growth, 1);
  assert.equal(restore(serialize(s)).notice, '');
});

test('물은 0 아래·탱크 위로 가지 않는다(소수 물 포함)', () => {
  const s = newGame();
  s.seed.zelkova = 1; s.zones.life = 'open';
  s.res.water = 0.5;
  plant(s, 'nursery0', 'zelkova', 0);
  assert.equal(water(s, first(s).id, 0).ok, true);
  assert.equal(s.res.water, 0);
  assert.equal(restore(serialize(s)).notice, '');
});

test('콩 첫 수확: 식량 +2, c4 플래그, 뿌리혹이 다음 작물에 +10%', () => {
  const s = newGame();
  s.seed.bean = 2;
  plant(s, 'hydro0', 'bean', 0);
  assert.equal(harvest(s, first(s).id).ok, false);
  first(s).growth = 1;
  const id = first(s).id;
  const food = s.res.food;
  assert.equal(harvest(s, id).ok, true);
  assert.equal(s.res.food, food + 2);
  assert.equal(s.flags.c4, true);
  assert.equal(s.crops.length, 0);
  assert.equal(s.slots.hydro0, null);
  plant(s, 'hydro1', 'bean', 0);
  water(s, first(s).id, 0);
  growCrops(s, 360, 360 + DAY);
  assert.ok(Math.abs(first(s).growth - (1 / 3) * 1.1) < 1e-9);
});

test('토마토 수확: 식량 +1, 씨앗 +2', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', 0);
  first(s).growth = 1;
  harvest(s, first(s).id);
  assert.equal(s.res.food, 3);
  assert.equal(s.seed.tomato, 4);
  assert.equal(s.flags.c4, undefined);
});

test('심기 규칙: 슬롯·종류·씨앗·점유', () => {
  const s = newGame();
  assert.equal(plant(s, 'hydro0', 'tomato', 0).ok, false);
  assert.equal(plant(s, 'nope', 'tomato', 0).ok, false);
  assert.equal(plant(s, 'hydro0', 'bean', 0).why, 'crop.why.noSeed');
  assert.equal(plant(s, 'pot0', 'tomato', 0).ok, true);
  assert.equal(plant(s, 'pot0', 'tomato', 0).ok, false);
  assert.equal(s.seed.tomato, 2);
});

test('시든 작물 칸에는 다시 심을 수 있다', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', 0);
  first(s).wilted = true;
  assert.equal(plant(s, 'pot0', 'tomato', 0).ok, true);
  assert.equal(s.crops.length, 1);
  assert.equal(restore(serialize(s)).notice, '');
});

test('해바라기: 흙 풀기 물 2 L, 물 부족이면 씨앗 안 씀', () => {
  const s = newGame();
  s.seed.sunflower = 1; s.res.water = 1;
  assert.equal(plant(s, 'sun0', 'sunflower', 0).ok, false);
  assert.equal(s.seed.sunflower, 1);
  s.res.water = 4;
  assert.equal(plant(s, 'sun0', 'sunflower', 0).ok, true);
  assert.equal(s.res.water, 2);
  assert.equal(harvest(s, first(s).id).ok, false);
});

test('느티나무: 생명 유지실이 열려야 하고 물 0.5 L', () => {
  const s = newGame();
  s.seed.zelkova = 1;
  assert.equal(plant(s, 'nursery0', 'zelkova', 0).ok, false);
  s.zones.life = 'open';
  assert.equal(plant(s, 'nursery0', 'zelkova', 0).ok, true);
  const w = s.res.water;
  assert.equal(water(s, first(s).id, 0).ok, true);
  assert.equal(s.res.water, w - 0.5);
  s.up.lamp = 3; s.circ.lamps = 0; // 육묘 상자는 재배등 영향 없음
  growCrops(s, 360, 360 + DAY);
  assert.ok(Math.abs(first(s).growth - 1 / 3) < 1e-9);
});

test('냉동고(a): 식량 줄이 막히면 토마토 2, 해바라기 씨앗·작물은 막지 않는다', () => {
  const s = newGame();
  s.flags.c4 = true; s.flags.sprout = true; // (b)(c) 배제
  assert.equal(reseedFromFreezer(s).ok, false); // 토마토 씨앗 있음
  s.seed.tomato = 1;
  plant(s, 'pot0', 'tomato', 0);
  assert.equal(reseedFromFreezer(s).ok, false); // 살아 있는 토마토
  first(s).wilted = true;
  s.seed.sunflower = 5; // 관계없는 씨앗·작물
  s.crops.push({ id: 'x', kind: 'sunflower', slot: 'sun0', planted: 0, growth: 0, wateredDay: 0, dryDays: 0, dusty: false, wilted: false });
  s.slots.sun0 = 'x';
  const r = reseedFromFreezer(s);
  assert.deepEqual(r.grants, ['crop.freezerSpare']);
  assert.equal(r.line, 'crop.freezerSpare');
  assert.equal(s.seed.tomato, 2);
  assert.equal(reseedFromFreezer(s).ok, false);
});

test('냉동고(b): 첫 풋콩 전 콩 씨앗·작물이 없으면 콩 2', () => {
  const s = newGame();
  const r = reseedFromFreezer(s);
  assert.deepEqual(r.grants, ['crop.freezerSpare.bean']);
  assert.equal(s.seed.bean, 2);
  assert.equal(s.seed.tomato, 3);
  plant(s, 'hydro0', 'bean', 0);
  s.seed.bean = 0;
  assert.equal(reseedFromFreezer(s).ok, false); // 살아 있는 콩
  s.flags.c4 = true; s.flags.sprout = true; first(s).wilted = true;
  assert.equal(reseedFromFreezer(s).ok, false); // c4 이후엔 콩 지급 없음
});

test('냉동고(c): C-4 이후 느티나무 줄이 막히면 느티나무 1', () => {
  const s = newGame();
  s.flags.c4 = true;
  const r = reseedFromFreezer(s);
  assert.deepEqual(r.grants, ['crop.freezerSpare.zelkova']);
  assert.equal(s.seed.zelkova, 1);
  assert.equal(reseedFromFreezer(s).ok, false);
  s.seed.zelkova = 0; s.flags.sprout = true;
  assert.equal(reseedFromFreezer(s).ok, false); // 이미 본잎
  s.flags.sprout = false;
  s.zones.life = 'open'; s.seed.zelkova = 1;
  plant(s, 'nursery0', 'zelkova', 0);
  assert.equal(reseedFromFreezer(s).ok, false); // 살아 있는 느티나무
});

test('여러 줄이 한꺼번에 막히면 지급이 합쳐진다', () => {
  const s = newGame();
  s.seed.tomato = 0;
  const r = reseedFromFreezer(s);
  assert.deepEqual(r.grants, ['crop.freezerSpare', 'crop.freezerSpare.bean']);
  assert.equal(restore(serialize(s)).notice, '');
});

test('14:00에 물을 주면 14:00부터만 자란다', () => {
  const s = newGame();
  plant(s, 'pot0', 'tomato', 360);
  s.minute = 840;
  water(s, first(s).id, absMin(s));
  growCrops(s, 360, 840);
  assert.equal(first(s).growth, 0);
  growCrops(s, 840, 1440 + 360);
  assert.ok(Math.abs(first(s).growth - (1440 + 360 - 840) / (3 * 1440)) < 1e-9);
});

test('작물 상태는 심기·수확 뒤 저장·복원을 통과한다', () => {
  const s = newGame();
  s.seed.bean = 1;
  plant(s, 'pot0', 'tomato', absMin(s));
  plant(s, 'hydro0', 'bean', absMin(s));
  passDay(s);
  assert.equal(restore(serialize(s)).notice, '');
  first(s).growth = 1; harvest(s, first(s).id);
  plant(s, 'pot1', 'tomato', absMin(s));
  const r = restore(serialize(s));
  assert.equal(r.notice, '');
  assert.deepEqual(r.state, JSON.parse(serialize(s)));
});
