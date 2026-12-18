import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, absMin, restore, serialize } from './state.js';
import { TUTORIAL, tutGoal, EVENTS, checkEvents, RECORDS, readRecord, evoWarmth } from './story.js';
import { availableTasks } from './tasks.js';
import { act } from './act.js';
import { has } from './text.js';

const run = (s, key, extra) => act(s, key, absMin(s), extra);
function finishTut(s) {
  for (const [key] of TUTORIAL) assert.equal(run(s, key).ok, true, key);
  return s;
}

test('안내 구간: 순서대로 끝나면 tut===길이, 온실 열림', () => {
  const s = newGame();
  assert.equal(TUTORIAL.length, 8);
  assert.deepEqual(TUTORIAL.map((x) => x[0]), ['pod', 'pot1', 'pot1', 'tap', 'pot1', 'desk', 'panel', 'terminal']);
  for (let i = 0; i < TUTORIAL.length; i++) {
    const g = tutGoal(s);
    assert.equal(g.key, TUTORIAL[i][0]);
    assert.equal(g.textId, TUTORIAL[i][1]);
    assert.ok(g.text && !g.text.startsWith('['));
    const r = run(s, g.key);
    assert.equal(r.ok, true, g.key);
    assert.equal(s.tut, i + 1);
    assert.equal(s.flags[TUTORIAL[i][2]], true);
  }
  assert.equal(s.tut, TUTORIAL.length);
  assert.equal(tutGoal(s), null);
  assert.equal(s.flags.tutDone, true);
  assert.equal(s.zones.greenhouse, 'open');
  assert.equal(s.seed.tomato, 2);
  const tom = s.crops.find((c) => c.slot === 'pot1');
  assert.equal(tom.wateredDay, 1);
  assert.equal(s.records.j01, true);
  assert.equal(restore(serialize(s)).notice, '');
});

test('안내 중 다른 대상(해치·온실·다른 화분)은 거부, 안내는 꼬이지 않는다', () => {
  const s = newGame();
  run(s, 'pod');
  for (const k of ['hatch', 'hydro0', 'pot0', 'terminal', 'upgrade:torch', 'valve']) {
    const r = run(s, k);
    assert.equal(r.ok, false, k);
    assert.equal(r.why, 'tut.notYet');
    assert.equal(s.tut, 1);
  }
  assert.equal(s.zones.collapsed, 'locked');
  finishTutFrom(s);
  assert.equal(s.flags.tutDone, true);
  assert.equal(run(s, 'hatch').ok, true);
});
function finishTutFrom(s) {
  while (s.tut < TUTORIAL.length) assert.equal(run(s, TUTORIAL[s.tut][0]).ok, true);
}

test('안내를 끝내기 전엔 잠들 수 없다(18:00 뒤에도)', () => {
  const s = newGame();
  s.minute = 1200;
  for (const k of ['capsule', 'bed', 'sleep']) {
    const r = run(s, k);
    assert.equal(r.ok, false);
    assert.equal(r.why, 'tut.notYet');
  }
  assert.equal(s.day, 1);
  finishTutFrom(s);
  assert.equal(run(s, 'capsule').ok, true);
  assert.equal(s.day, 2);
});

test('사건: 조건이 맞으면 한 번만', () => {
  const s = finishTut(newGame());
  checkEvents(s);
  const fire = () => checkEvents(s).map((e) => e.id);
  assert.deepEqual(fire(), []);
  s.flags.visit_greenhouse = true;
  assert.deepEqual(fire(), ['gh.enter']);
  assert.deepEqual(fire(), []);
  s.flags.c4 = true;
  const c4 = checkEvents(s);
  assert.equal(c4[0].id, 'c4');
  assert.deepEqual(c4[0].lines, ['ev.c4.unlock']);
  assert.deepEqual(fire(), []);
  s.flags.visit_corridor = true;
  assert.deepEqual(fire(), ['cor.enter']);
  s.zones.life = 'open';
  s.seed.zelkova = 3;
  assert.deepEqual(fire(), ['life.open', 'life.zelkova']);
  // 느티나무 본잎 → flags.sprout
  s.crops.push({ id: 'z1', kind: 'zelkova', slot: 'nursery0', planted: 0, growth: 1, wateredDay: 1, dryDays: 0, dusty: false, wilted: false });
  s.slots.nursery0 = 'z1';
  const sp = checkEvents(s);
  assert.equal(sp[0].id, 'sprout');
  assert.deepEqual(sp[0].lines, ['ev.zelkova.sprout', 'strand.capsules']);
  assert.equal(s.flags.sprout, true);
  assert.equal(s.zones.airlock, 'locked');
  s.zones.storage = 'open';
  assert.deepEqual(fire(), ['airlock.call']);
  assert.equal(s.zones.airlock, 'open');
  assert.deepEqual(fire(), []);
  for (const id of ['gh.enter', 'c4', 'cor.enter', 'sprout', 'airlock.call']) assert.equal(s.flags.ev[id], true);
  assert.ok(EVENTS.every((e) => typeof e.when === 'function' && e.once === true));
});

test('사건: 기억 C를 껐으면 본잎 줄이 바뀐다', () => {
  const s = finishTut(newGame());
  s.circ.memC = false;
  s.crops.push({ id: 'z1', kind: 'zelkova', slot: 'nursery0', planted: 0, growth: 1, wateredDay: 1, dryDays: 0, dusty: false, wilted: false });
  s.slots.nursery0 = 'z1';
  const e = checkEvents(s).find((x) => x.id === 'sprout');
  assert.equal(e.lines[0], 'ev.zelkova.sprout.memC');
});

test('EVO 말투 온도: 글 문서 9절 기준', () => {
  const s = newGame();
  s.o2 = 75;
  assert.equal(evoWarmth(s), 1);
  s.o2 = 76;
  assert.equal(evoWarmth(s), 2);
  s.o2 = 70;
  s.zones.greenhouse = 'open';
  s.zones.collapsed = 'open';
  assert.equal(evoWarmth(s), 1);
  s.zones.depot = 'open';
  assert.equal(evoWarmth(s), 2);
  s.flags.sprout = true;
  assert.equal(evoWarmth(s), 3);
});

test('기록: 23개(글 문서 표 그대로 세면 23), 얻은 것만 읽힘, 읽으면 뒤 줄', () => {
  assert.equal(RECORDS.length, 23);
  assert.equal(new Set(RECORDS.map((r) => r.id)).size, 23);
  const s = newGame();
  assert.equal(readRecord(s, 'rec.collapsed.2').ok, false);
  assert.ok(has(readRecord(s, 'rec.collapsed.2').why));
  s.records['rec.collapsed.2'] = true;
  const r = readRecord(s, 'rec.collapsed.2');
  assert.equal(r.ok, true);
  assert.equal(r.body, 'rec.collapsed.2');
  assert.deepEqual(r.lines, ['ev.col.rec2.after']);
  assert.equal(s.records['rec.collapsed.2'], 'read');
  assert.deepEqual(readRecord(s, 'rec.collapsed.2').lines, []);
  const t2 = newGame();
  t2.circ.memB = false;
  t2.records['rec.depot.3'] = true;
  assert.deepEqual(readRecord(t2, 'rec.depot.3').lines, ['ev.depot.rec3.after.memB']);
  t2.circ.memB = true;
  t2.records['rec.depot.3'] = true;
  assert.deepEqual(readRecord(t2, 'rec.depot.3').lines, ['ev.depot.rec3.after.noOrder']);
  t2.records.plate03 = true;
  const p = readRecord(t2, 'plate03');
  assert.equal(p.title, 'rec.title.plate');
  assert.equal(p.vars.nn, '03');
});

test('할 수 있는 일: 안내 중엔 목표 하나, 뒤로는 1~6개, 글은 풀린 한글', () => {
  const s = newGame();
  const a = availableTasks(s);
  assert.equal(a.length, 1);
  assert.equal(a[0].target, 'pod');
  finishTut(s);
  const b = availableTasks(s);
  assert.ok(b.length >= 1 && b.length <= 6);
  for (const x of b) {
    assert.ok(has(x.textId), x.textId);
    assert.ok(!x.text.includes('{') && !x.text.startsWith('['), x.text);
    assert.equal(typeof x.target, 'string');
  }
  assert.ok(b.some((x) => x.textId === 'task.gh.enter'));
  assert.ok(b.some((x) => x.textId === 'task.hatch'));
});

test('할 수 있는 일: 폭풍이 맨 위, 시드는 작물이 물 주기보다 먼저', () => {
  const s = finishTut(newGame());
  s.day = 3;
  s.minute = 900;
  s.storm = { day: 3, state: 'active', left: 50 };
  s.flags.stormVents = [true, false, false];
  const crop = s.crops[0];
  crop.wateredDay = 2;
  crop.dryDays = 1;
  const a = availableTasks(s);
  assert.equal(a[0].textId, 'task.storm.vents');
  assert.match(a[0].text, /1\/3/);
  assert.equal(a[0].target, 'vent2');
  assert.equal(a[1].textId, 'task.wilting');
  assert.match(a[1].text, /^토마토가 /);
});
