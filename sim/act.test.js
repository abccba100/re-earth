import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, absMin, restore, serialize } from './state.js';
import { TUTORIAL } from './story.js';
import { availableTasks } from './tasks.js';
import { act, spareSeeds } from './act.js';
import { has, t } from './text.js';

const wiring = (o = {}) => ({ cap7: true, lamps: 30, hall: true, memA: true, memB: true, memC: true, ...o });

// 행동 하나: 돌려준 글 id가 모두 글이 있고, 데모 끝 전엔 할 수 있는 일이 늘 1개 이상
function step(s, key, extra) {
  const r = act(s, key, absMin(s), extra);
  if (r.ok) {
    for (const id of r.lines) assert.ok(has(id), `${key}: ${id}`);
    for (const e of r.events) for (const id of e.lines) assert.ok(has(id), `${key} 사건: ${id}`);
  } else {
    assert.ok(has(r.why), `${key} 거부 why: ${r.why}`);
  }
  const tasks = availableTasks(s);
  if (!s.flags.end) assert.ok(tasks.length >= 1 && tasks.length <= 6, `${key} 뒤 할 일 수 ${tasks.length}`);
  for (const x of tasks) {
    for (const txt of [x.text, x.hint]) assert.ok(!/[{[]/.test(txt), `${key} 뒤 할 일 글이 덜 풀림: ${txt}`);
  }
  assert.equal(restore(serialize(s)).notice, '', `${key} 뒤 저장 검증`);
  return r;
}
const ok = (s, key, extra) => {
  const r = step(s, key, extra);
  assert.equal(r.ok, true, `${key}: ${r.why}`);
  return r;
};
const no = (s, key, why, extra) => {
  const r = step(s, key, extra);
  assert.equal(r.ok, false, key);
  if (why) assert.equal(r.why, why);
  return r;
};
const tut = (s) => { for (const [k] of TUTORIAL) ok(s, k); return s; };
const sleepNow = (s) => { s.minute = 1080; return ok(s, s.bed === 'cot' ? 'cot' : 'capsule'); };

test('모르는 대상·빈 동작은 글 id로 거부', () => {
  const s = tut(newGame());
  no(s, 'nothing.here');
  no(s, 'upgrade:rocket');
  no(s, 'partC1'); // 무너진 통로가 아직 닫힘
  no(s, 'lifeDoor');
  no(s, 'airlock', 'ex.airlock.early');
  no(s, 'pod', 'ex.pod.empty');
});

test('잠: 18:00 전 거부, 폭풍 중 거부, 강제 잠은 통과', () => {
  const s = tut(newGame());
  s.minute = 1000;
  const r = no(s, 'capsule', 'evo.sleep.early');
  assert.equal(r.vars.time, '16:40');
  s.minute = 1100;
  s.storm = { day: 1, state: 'active', left: 40 };
  no(s, 'bed', 'storm.why.sleep');
  s.storm.state = 'done';
  const z = ok(s, 'bed');
  assert.equal(s.day, 2);
  assert.equal(z.line, 'evo.sleep.capsule');
  assert.equal(z.fx, 'sleep');
  assert.equal(z.reward.report.day, 2);
  assert.ok(has(z.morning.id));
  assert.equal(z.morning.id, 'evo.day2.morning');
  // 24:00 강제 잠
  s.minute = 1440;
  const f = ok(s, 'sleep', { forced: 'late' });
  assert.equal(s.day, 3);
  assert.equal(f.morning.id, 'evo.morning.floor');
  // 간이침대는 캡슐을 끈 뒤에만
  no(s, 'cot', 'sleep.why.cot');
});

test('냉동고 예비: 안내 중(온실 닫힘)엔 콩 줄을 열지 않는다', () => {
  const s = newGame();
  s.seed.tomato = 0;
  const g = spareSeeds(s);
  assert.deepEqual(g, ['crop.freezerSpare']);
  assert.equal(s.seed.tomato, 2);
  assert.equal(s.seed.bean, 0);
  // B-2 칸을 연 뒤 콩이 다 떨어지면 콩 줄
  const u = tut(newGame());
  u.flags.vault = true;
  u.seed.bean = 0;
  assert.deepEqual(spareSeeds(u), ['crop.freezerSpare.bean']);
  assert.equal(u.seed.bean, 2);
  assert.deepEqual(spareSeeds(u), []);
});

test('시든 화분: 씨앗이 없으면 냉동고 예비로 다시 심는다', () => {
  const s = tut(newGame());
  s.seed.tomato = 0;
  const c = s.crops[0];
  c.wilted = true;
  const r = ok(s, 'pot1');
  assert.equal(r.line, 'crop.tomato.replant');
  assert.ok(r.lines.includes('crop.freezerSpare'));
  assert.equal(s.crops.length, 1);
  assert.equal(s.crops[0].wilted, false);
});

test('물 주기: 오늘 이미 줬으면 작물별 글, 물 모자라면 모자란 양', () => {
  const s = tut(newGame());
  no(s, 'pot1', 'crop.tomato.water.done');
  sleepNow(s);
  s.res.water = 0;
  const r = no(s, 'pot1', 'warn.water.short');
  assert.equal(r.vars.lack, 1);
  assert.equal(t(r.why, r.vars), '물이 1 L 모자랍니다. 밤사이 4 L가 다시 모여요.');
});

test('처음부터 기밀문까지: 행동 창구만으로 데모 끝', () => {
  const s = tut(newGame());
  assert.equal(s.zones.greenhouse, 'open');
  // 온실
  ok(s, 'enter:greenhouse');
  assert.ok(s.flags.ev['gh.enter']);
  const log = ok(s, 'log');
  assert.equal(log.reward.record, 'j02');
  assert.equal(ok(s, 'valve').fx, 'valve');
  no(s, 'valve', 'ev.gh.burst', { proof: { ok: false } });
  const v = ok(s, 'valve', { proof: { ok: true, bursts: 0 } });
  assert.equal(v.line, 'ev.gh.valve');
  assert.equal(v.reward.achievement, 'valve_clean');
  no(s, 'mixer', 'warn.water.short'); // 물 3 L < 4 L
  no(s, 'hydro0', 'crop.bean.nomix');
  sleepNow(s);
  ok(s, 'pot1');
  assert.equal(ok(s, 'mixer').fx, 'mixer');
  const mix = ok(s, 'mixer', { proof: true });
  assert.ok(mix.line.startsWith('ev.gh.mix'));
  assert.equal(s.flags.ghMix, true);
  ok(s, 'freezer');
  assert.equal(s.seed.bean, 6);
  assert.equal(s.seed.sunflower, 4);
  no(s, 'freezer', 'ex.freezer.c4.locked');
  assert.equal(ok(s, 'hydro0').line, 'crop.bean.plant');
  ok(s, 'hydro0'); // 물
  // 무너진 통로
  assert.equal(ok(s, 'hatch').line, 'ev.hatch');
  no(s, 'caplog');
  for (let i = 1; i <= 5; i++) ok(s, 'partC' + i);
  assert.equal(s.res.parts, 5);
  const rc = ok(s, 'recC1');
  assert.equal(rc.reward.record, 'rec.collapsed.1');
  ok(s, 'recC2');
  assert.equal(ok(s, 'debris1').line, 'ev.col.clear');
  assert.equal(s.zones.corridor, 'open');
  // 통로·동면실
  ok(s, 'enter:corridor');
  ok(s, 'caplog');
  const evo = ok(s, 'evo');
  assert.deepEqual(evo.lines, ['ev.cor.evo', 'ev.cor.evo.2']);
  for (const n of ['01', '02', '03', '04', '05', '06', '08', '09', '10', '11', '12']) ok(s, 'plate' + n);
  no(s, 'plate07');
  assert.ok(s.flags.ev['plates.all']);
  ok(s, 'partM1');
  ok(s, 'partM2');
  assert.equal(s.res.parts, 7);
  // 첫 풋콩 → C-4
  s.crops.find((c) => c.slot === 'hydro0').growth = 1;
  const h = ok(s, 'hydro0');
  assert.equal(h.line, 'crop.bean.harvest.first');
  assert.equal(s.flags.c4, true);
  assert.ok(h.events.some((e) => e.id === 'c4'));
  assert.equal(availableTasks(s)[0].textId, 'task.gh.c4');
  const c4 = ok(s, 'freezer');
  assert.equal(c4.lines[0], 'ev.c4.open');
  assert.equal(s.seed.zelkova, 3);
  const radio = ok(s, 'radio');
  assert.ok(radio.events.some((e) => e.id === 'strand.water'));
  // 생명 유지실: 처음 누르면 안내, 배선 결과를 받으면 열림
  const tried = ok(s, 'lifeDoor');
  assert.equal(tried.fx, 'lifePanel');
  assert.equal(tried.lines[0], 'ev.life.tried');
  no(s, 'lifeDoor', 'power.why.over', { proof: wiring() });
  const door = ok(s, 'lifeDoor', { proof: wiring({ lamps: 0 }) });
  assert.ok(door.lines.includes('pw.done'));
  assert.equal(s.zones.life, 'open');
  assert.equal(s.res.parts, 5);
  no(s, 'gen', 'life.why.filter');
  ok(s, 'filter');
  const surge = ok(s, 'gen');
  assert.equal(surge.fx, 'surge');
  ok(s, 'gen', { proof: true });
  assert.equal(s.flags.gen, true);
  const z = ok(s, 'nursery0');
  assert.equal(z.line, 'crop.zelkova.plant');
  ok(s, 'nursery0');
  ok(s, 'order');
  // 정비고 창고
  no(s, 'storageDoor', 'base.why.torch');
  ok(s, 'upgrade:torch');
  ok(s, 'storageDoor');
  assert.equal(s.zones.storage, 'open');
  for (let i = 1; i <= 7; i++) ok(s, 'partS' + i);
  ok(s, 'bp_lamp3');
  // 본잎 → 기밀문 부름 → 데모 끝
  s.crops.find((c) => c.kind === 'zelkova').growth = 1;
  const call = ok(s, 'enter:storage');
  assert.ok(call.events.some((e) => e.id === 'sprout'));
  assert.ok(call.events.some((e) => e.id === 'airlock.call'));
  const end = ok(s, 'airlock');
  assert.equal(end.fx, 'end');
  assert.equal(s.flags.end, true);
  assert.equal(end.reward.achievement, 'demo_end');
});

test('폭풍: 환기창은 몇 번째 폭풍인지에 맞는 줄', () => {
  const s = tut(newGame());
  s.day = 5;
  s.storm = { day: 5, state: 'active', left: 60 };
  s.flags.stormVents = [false, false, false];
  assert.equal(ok(s, 'vent1').line, 'storm.2.v1');
  assert.equal(ok(s, 'vent3').line, 'storm.2.v2');
  const r = ok(s, 'vent2');
  assert.equal(r.line, 'storm.2.v3');
  assert.equal(r.reward.achievement, 'storm_clear');
  no(s, 'vent2', 'ex.vent.after');
});

test('업그레이드 거부는 모자란 수를 채운 글', () => {
  const s = tut(newGame());
  const r = no(s, 'upgrade:lamp', 'warn.parts.short');
  assert.deepEqual(r.vars, { have: 0, need: 2, lack: 2 });
  no(s, 'upgrade:battery', 'base.why.batteryLife');
});

test('방호복 공기: 탐험 구역은 하루 한 번, 다음 날엔 다시', () => {
  const s = tut(newGame());
  s.zones.collapsed = 'open'; s.zones.storage = 'open';
  ok(s, 'enter:collapsed');
  no(s, 'enter:collapsed', 'act.why.suitAir');
  no(s, 'enter:storage', 'act.why.suitAir');
  ok(s, 'enter:workroom');
  s.day += 1;
  ok(s, 'enter:storage');
});

test('잔해는 하루에 하나: 같은 날 다시 치우려 하면 팔이 못 올라감', () => {
  const s = tut(newGame());
  s.zones.collapsed = 'open';
  s.flags.debrisDay = s.day;
  no(s, 'debris1', 'act.why.tiredDebris');
  s.flags.debrisDay = s.day - 1;
  ok(s, 'debris1');
  assert.equal(s.flags.debrisDay, s.day);
});

test('식물 돌보기: 하루 한 자리 한 번, 온실은 재배등 높이로 한꺼번에, 할 일은 한 줄로 묶임', () => {
  const s = tut(newGame());
  s.zones.greenhouse = 'open';
  s.seed.bean = 2; s.flags.ghMix = true;
  ok(s, 'hydro0'); ok(s, 'hydro1');
  const task = availableTasks(s).find((x) => x.id === 'care');
  assert.ok(task && task.text.includes('3곳'), task?.text);
  assert.equal(ok(s, 'care:pot1').line, 'care.leaves');
  no(s, 'care:pot1', 'care.why.done');
  const lamp = ok(s, 'care:lamp');
  assert.equal(lamp.line, 'care.lampHeight');
  assert.equal(lamp.vars.n, 2);
  no(s, 'care:lamp', 'care.why.done');
  no(s, 'care:pot0', 'care.why.none');
  assert.ok(!availableTasks(s).some((x) => x.id === 'care'));
});

test('신호 조각: C-4 뒤 2일차부터 하루 하나, 여섯 개, 기록 수에 안 셈', () => {
  const s = tut(newGame());
  s.zones.greenhouse = 'open'; s.flags.c4Open = true;
  ok(s, 'radio');
  assert.ok(!availableTasks(s).some((x) => x.id === 'gh.signal'));
  no(s, 'radio', 'signal.why.none');
  const recs = Object.keys(s.records).length;
  for (let d = 2; d <= 7; d++) {
    s.day = d;
    assert.ok(availableTasks(s).some((x) => x.id === 'gh.signal'));
    assert.equal(ok(s, 'radio').line, `story.signal.${d}`);
    no(s, 'radio', 'signal.why.today');
  }
  s.day = 8;
  no(s, 'radio', 'signal.why.none');
  assert.deepEqual(s.flags.signals, [2, 3, 4, 5, 6, 7].map((n) => 'story.signal.' + n));
  assert.equal(Object.keys(s.records).length, recs);
});
