import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, has, resolveId, warm, hhmm, dateOf } from './text.js';
import { TEXT } from './text-data.js';
import { ALIAS } from './text-alias.js';
import { buildText, render, MD_PATH, OUT_PATH } from '../scripts/build-text.mjs';
import { TUTORIAL, EVENTS, RECORDS } from './story.js';
import { STORM_LINES } from './storm.js';

test('t: 자리 채우기, 없는 id는 [id], 별칭 따라가기', () => {
  assert.equal(t('tut.can', { water: 3 }), '물 1 L. 탱크에 3 L 남았고, 하루에 모이는 건 4 L가 전부예요.');
  assert.equal(t('없는.글'), '[없는.글]');
  assert.match(t('tut.power', { used: 64 }), /사용 64 W, 여유 \{spare\} W/);
  assert.equal(resolveId('power.mem.memA'), 'pw.mem.memA');
  assert.equal(t('crop.harvest.firstBean'), TEXT['crop.bean.harvest.first']);
});

test('warm: 온도 1이면 .l1 대체 줄', () => {
  assert.equal(warm('ev.gh.mix', 1), 'ev.gh.mix.l1');
  assert.equal(warm('ev.gh.mix', 2), 'ev.gh.mix');
  assert.equal(warm('tut.can', 1), 'tut.can');
});

test('시각·날짜 글자', () => {
  assert.equal(hhmm(360), '06:00');
  assert.equal(hhmm(1095.7), '18:15');
  assert.equal(dateOf(1), '2314.04.17');
  assert.equal(dateOf(14), '2314.04.30');
  assert.equal(dateOf(15), '2314.05.01');
});

test('text-data.js는 문서에서 새로 만든 것과 같다(npm run text)', () => {
  const { text, dup } = buildText(readFileSync(MD_PATH, 'utf8'));
  assert.deepEqual(dup, [], '같은 id에 다른 글');
  assert.equal(readFileSync(OUT_PATH, 'utf8'), render(text));
});

test('별칭 대상은 모두 실제 글이고, 별칭 이름은 글과 겹치지 않는다', () => {
  for (const [k, v] of Object.entries(ALIAS)) {
    assert.ok(resolveId(v), `${k} → ${v}`);
    assert.ok(!Object.hasOwn(TEXT, k), `${k}는 이미 글이 있음`);
  }
});

test('글에는 감탄 부호가 없다', () => {
  for (const [k, v] of Object.entries(TEXT)) assert.ok(!v.includes('!'), k);
});

// sim/*.js에서 글 id로 쓰이는 문자열을 모은다(테스트·생성 파일 제외).
// 글을 내보내는 모듈은 모든 접두어, story·tasks는 사건·할 일 id와 섞이지 않게 글 접두어만 본다
const PREFIX = /^(crop|power|base|pick|ev|rec|up|warn|tut|task|evo|ex|storm|pw|strand|hint|chat|settle|sys|act|sleep|end|grow|bp|skip|life)\./;
const STORY_PREFIX = /^(tut|ev|rec\.title|strand|evo|storm\.\d|task|hint|skip|crop|warn|ex)\./;
const EMITTERS = ['crops.js', 'power.js', 'base.js', 'storm.js', 'clock.js', 'act.js'];
const NOT_TEXT = new Set(['pick.col', 'pick.hall', 'pick.depot']); // base.js 줍기 목록 접두어
function literalIds() {
  const dir = new URL('.', import.meta.url);
  const ids = new Set();
  for (const f of [...EMITTERS, 'story.js', 'tasks.js']) {
    const re = EMITTERS.includes(f) ? PREFIX : STORY_PREFIX;
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/'([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+)'/g)) {
      if (re.test(m[1]) && !NOT_TEXT.has(m[1])) ids.add(m[1]);
    }
  }
  return ids;
}

// 글자 이어 붙이기로 만드는 id
const GENERATED = [
  ...['tomato', 'bean', 'sunflower', 'zelkova'].flatMap((k) => [
    `crop.plant.${k}`, `crop.${k}.plant`, `crop.${k}.water`, `crop.${k}.water.done`, `crop.${k}.replant`,
    `task.water.${k}`,
  ]),
  'crop.harvest.tomato', 'crop.harvest.bean', 'task.harvest.tomato', 'task.harvest.bean',
  ...[1, 2, 3, 4, 5].map((n) => `pick.col.${n}`), 'pick.col.5.memB',
  ...[1, 2].map((n) => `pick.hall.${n}`),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `pick.depot.${n}`),
  ...['memA', 'memB', 'memC'].map((m) => `power.mem.${m}`),
  ...[1, 2].flatMap((n) => ['warn', 'warn.b', 'v1', 'v2', 'v3', 'fail', 'over'].map((x) => `storm.${n}.${x}`)),
  ...['lamp2', 'lamp3', 'cond2', 'cond3', 'bat2', 'bat3', 'torch2'].flatMap((x) => [`up.${x}`, `task.up.${x}`]),
  ...['storm_start', 'storm_fail', 'storm_clear', 'vent_closed', 'wash', 'nocrop', 'clean', 'water'].map((x) => 'storm.js:' + x),
  'evo.day2.morning', 'evo.day3.morning', 'evo.day4.morning', 'evo.day5.morning', 'evo.day6.morning', 'evo.day7.morning',
  'evo.morning.storm.3', 'evo.morning.storm.5',
  ...['j01', 'j02', 'j03', 'j04', 'j05', 'j06', 'j07', 'j08', 'j09', 'caplog', 'order', 'airlock', 'plate'].map((x) => `rec.title.${x}`),
];

test('규칙 모듈이 내보내는 글 id는 모두 글이 있다', () => {
  const missing = [];
  for (const id of literalIds()) if (!has(id)) missing.push(id);
  for (const g of GENERATED) {
    const id = g.startsWith('storm.js:') ? g.slice(9) : g;
    if (!has(id)) missing.push(id);
  }
  for (const [key, id] of TUTORIAL) if (!has(id)) missing.push(`${key}:${id}`);
  for (const e of EVENTS) for (const id of Array.isArray(e.lines) ? e.lines : []) if (!has(id)) missing.push(id);
  for (const r of RECORDS) if (!has(r.title)) missing.push(r.title);
  assert.deepEqual(missing, []);
  // 폭풍 모듈의 id는 이미 한글 줄도 들고 있지만, 글 문서 쪽 id로도 이어진다
  for (const k of Object.keys(STORM_LINES)) assert.ok(has(k), k);
});
