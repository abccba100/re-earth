// 자동 플레이어: 「할 수 있는 일」 중 하나를 골라 행동 창구로 끝까지 간다. 순수 모듈.
// 시간은 실제 초로 흘린다(이동 거리 / 1.6 m/s + 행동마다 4초). 미니게임은 proof로 통과시킨다.
import { act } from './act.js';
import { absMin } from './state.js';
import { advance, canSleep } from './clock.js';
import { SLEEP_FROM, FORCE_SLEEP, REAL_PER_MIN } from './constants.js';
import { growCrops, endOfDay } from './crops.js';
import { stormCheck, stormTick } from './storm.js';
import { availableTasks } from './tasks.js';
import { applyCircuits } from './power.js';
import { placeOf, travelSec } from './places.js';
import { PICKUPS } from './base.js';
import { SUIT_ZONES } from './constants.js';

export const ACTION_SEC = 4;   // 조준 + 길게 누르기
const CHUNK = 0.12;            // advance가 받는 최대 dt
const WAIT_MIN = 30;           // 기다릴 때 한 번에 흘리는 게임 분
const SKIP = new Set(['records', 'timeskip', 'empty']); // 행동이 아닌 항목

// 실제 게임이 시계에 연결하는 훅과 같은 것
export const HOOKS = {
  grow: growCrops,
  endOfDay,
  storm: (s, dt) => [...stormCheck(s), ...stormTick(s, dt)],
  stormCheck,
};

// 시드 난수(mulberry32)
export function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 생명 유지실 문 배선: 28 W가 들어갈 때까지 재배등부터 줄이고, 그래도 모자라면 통로등
function lifeWiring(s) {
  for (const hall of [true, false]) {
    for (const lamps of [30, 15, 0]) {
      const next = { ...s.circ, lamps: Math.min(lamps, s.circ.lamps), hall: hall && s.circ.hall };
      const probe = structuredClone(s);
      probe.zones.life = 'locked';
      probe.res.parts = Math.max(probe.res.parts, 2);
      // 문을 열었을 때 예산 안인지 확인하려고 열린 상태 부하를 직접 시험
      probe.zones.life = 'open';
      if (applyCircuits(probe, next).ok) return next;
    }
  }
  return { ...s.circ, lamps: 0, hall: false };
}

// 되돌릴 수 있는 배전(재배등 단계·통로 비상등)을 다시 켠다
function panelProof(s, task) {
  if (task.id === 'power.hall') return { ...s.circ, hall: true };
  for (const lamps of [30, 15]) {
    if (lamps <= s.circ.lamps) continue;
    const next = { ...s.circ, lamps };
    const probe = structuredClone(s);
    if (applyCircuits(probe, next).ok) return next;
  }
  return null;
}

// 할 일 하나 → 창구 호출 {key, extra}
export function toCall(s, task) {
  const target = task.target;
  if (task.id === 'sleep') return { key: s.bed };
  if (target.startsWith('zone:')) return { key: 'enter:' + target.slice(5) };
  // 식물 돌보기: 온실은 재배등 높이 한 번(오늘 이미 썼으면 포기마다), 나머지는 자리마다
  if (task.id === 'care') {
    const gh = /^(hydro|sun)/.test(target);
    return { key: 'care:' + (gh && s.flags.lampDay !== s.day ? 'lamp' : target) };
  }
  if (task.id.startsWith('power.')) {
    const proof = panelProof(s, task);
    return proof ? { key: 'panel', extra: { proof } } : null;
  }
  switch (target) {
    case 'valve': return { key: target, extra: { proof: { ok: true, bursts: 0 } } };
    case 'mixer': return { key: target, extra: { proof: true } };
    case 'gen': return { key: target, extra: { proof: true } };
    case 'lifeDoor': return { key: target, extra: { proof: lifeWiring(s) } };
    default: return { key: target };
  }
}

// 정책이 하나 고른다. 'first' | 'random(seed)' | 'greedyUpgrade' | 'noCare'(first인데 식물 돌보기를 안 함)
export function bot(s, policy = 'first', ctx = {}) {
  const skip = ctx.skip || new Set();
  const all = availableTasks(s);
  // 「할 수 있는 일」은 재배등 30 W가 통째로 들어갈 때만 배전을 권한다. 15 W만 들어가는 여유(예: 축전지 2단계)는 배전반으로 직접 올린다
  if (s.circ.lamps < 30 && !all.some((x) => x.id === 'power.lamps') && panelProof(s, { id: 'power.lamps' })) {
    all.push({ id: 'power.lamps', textId: 'task.power.lamps', target: 'panel' });
  }
  const list = all.filter((x) => !SKIP.has(x.id) && !skip.has(x.id) && !(policy === 'noCare' && x.id === 'care'));
  if (!list.length) return null;
  let task;
  const m = /^random\((\d+)\)$/.exec(policy);
  if (m) {
    ctx.rng ||= rngOf(Number(m[1]));
    task = list[Math.floor(ctx.rng() * list.length)];
  } else {
    // 사람다운 기본 취향: 데모에 필요 없는 해바라기는 건드리지 않고, 물은 느티나무·콩·토마토 순
    const live = (k) => s.crops.filter((c) => !c.wilted && c.kind === k).length;
    const sane = list.filter((x) => {
      if (x.id === 'gh.sun' || /^sun\d/.test(x.target)) return false;
      // 물이 하루 4 L뿐이라 자리를 다 채우지 않는다: 콩 둘, 토마토 하나
      if ((x.id === 'gh.beans' || (x.id === 'replant' && /^hydro/.test(x.target))) && live('bean') >= 2) return false;
      if ((x.id === 'plant.tomato' || (x.id === 'replant' && /^pot/.test(x.target))) && live('tomato') >= 1) return false;
      // 생명 유지실을 열면 재배등을 꺼야 해 콩이 멈춘다: 첫 풋콩(C-4)을 본 뒤에 연다
      if (x.target === 'lifeDoor' && !s.flags.c4Open) return false;
      return true;
    });
    const pool = sane;
    if (!pool.length) return null;
    const rank = (x) => (/^gh\.mix|^water\.zelkova|^wilting\.nursery/.test(x.id) ? 0 : /^water\.bean|^wilting\.hydro/.test(x.id) ? 1 : 2);
    const byRank = [...pool].sort((a, b) => rank(a) - rank(b));
    if (policy === 'greedyUpgrade') {
      task = byRank.find((x) => x.id.startsWith('up.')) || byRank.find((x) => x.id !== 'sleep') || byRank[0];
    } else {
      // 'first': 잠은 맨 마지막
      task = byRank.find((x) => x.id !== 'sleep') || byRank[0];
    }
  }
  const call = toCall(s, task);
  return call ? { task, ...call } : null;
}

// ── 한 판을 끝까지 ─────────────────────────────────────
// 돌려주는 값: {end, days, realMin, o2: {min, max}, log(마지막 행동들), dayLog(날마다 {day, realMin, ...})}
export function runGame(s, policy = 'first', { maxDays = 40, stuckDays = 3 } = {}) {
  const ctx = { skip: new Set() };
  const log = [];
  const dayLog = [];
  const o2 = { min: s.o2, max: s.o2 };
  let pos = placeOf('capsule');
  let progressSig = '';
  let progressDay = s.day;
  let lastDay = s.day;
  let failure = null;

  const sig = () => JSON.stringify([
    Object.keys(s.flags).length, Object.keys(s.records).length,
    Object.values(s.zones).filter((z) => z === 'open').length,
    Object.values(s.up).reduce((a, b) => a + b, 0), s.res.parts, s.tut,
    Math.round(s.crops.reduce((a, c) => a + (c.wilted ? 0 : c.growth), 0) * 4),
  ]);
  const note = (s2) => { o2.min = Math.min(o2.min, s2.o2); o2.max = Math.max(o2.max, s2.o2); };
  const record = (what, r) => {
    log.push({ day: s.day, min: Math.round(s.minute), what, ok: r?.ok, why: r?.why });
    if (log.length > 10) log.shift();
  };

  const sleepNow = (forced) => {
    const key = s.bed;
    const dayBefore = s.day;
    const r = act(s, key, absMin(s), forced ? { forced: true } : {});
    record('sleep' + (forced ? '(강제)' : ''), r);
    if (r.ok && s.day !== dayBefore) { ctx.skip.clear(); ctx.inside = null; }
    return r;
  };

  // 실제 초를 흘린다. 24:00·산소 강제 잠이면 그 자리에서 잔다.
  const spend = (realSec) => {
    let left = realSec;
    while (left > 1e-9) {
      const dt = Math.min(CHUNK, left);
      left -= dt;
      const dayBefore = s.day;
      const ev = advance(s, dt, { hooks: HOOKS });
      note(s);
      if (ev.some((e) => e.type === 'forceSleep')) {
        const r = sleepNow(true);
        if (!r.ok) { sleepNow(true); }
        pos = placeOf(s.bed);
        if (s.day !== dayBefore) return;
      }
      if (s.minute >= FORCE_SLEEP) { sleepNow(true); return; }
    }
  };

  const wait = () => {
    ctx.skip.clear();
    ctx.inside = null;
    if (canSleep(s)) { sleepNow(false); return; }
    const toSleep = Math.max(1, SLEEP_FROM - s.minute);
    spend(Math.min(toSleep, WAIT_MIN) * REAL_PER_MIN);
  };

  let guard = 0;
  while (!s.flags.end) {
    if (++guard > 200000) { failure = '반복 한도'; break; }
    if (s.day > maxDays) { failure = `${maxDays}일 안에 끝나지 않음`; break; }
    if (s.day !== lastDay) {
      lastDay = s.day;
      dayLog.push({ day: s.day, realMin: s.playTime / 60, o2: s.o2, water: s.res.water, food: s.res.food, parts: s.res.parts });
    }
    const sg = sig();
    if (sg !== progressSig) { progressSig = sg; progressDay = s.day; }
    else if (s.day - progressDay >= stuckDays) { failure = `${stuckDays}일 동안 진척 없음`; break; }

    const a = bot(s, policy, ctx);
    if (!a) { wait(); continue; }
    const to = placeOf(a.key === 'capsule' || a.key === 'cot' ? a.key : (a.task.target.startsWith('zone:') || a.key.startsWith('care:') ? a.task.target : a.key));
    spend(travelSec(pos, to) + ACTION_SEC);
    pos = to;
    // 시간을 쓰는 동안 잠들어 날이 바뀌었으면 이 행동은 버린다
    if (s.flags.end) break;
    // 방호복 공기: 탐험 구역(무너진 통로·창고)에 들어갈 때 enter를 부르고, 다른 곳으로 나갔다가 같은 날 다시 못 들어간다
    const zone = a.key === 'debris1' ? 'collapsed' : PICKUPS.find((p) => p.id === a.key)?.zone;
    if (SUIT_ZONES.includes(zone)) {
      if (ctx.inside !== zone) {
        const e = act(s, 'enter:' + zone, absMin(s));
        record('enter:' + zone, e);
        if (!e.ok) { ctx.skip.add(a.task.id); continue; }
        ctx.inside = zone;
      }
    } else ctx.inside = null;
    const r = act(s, a.key, absMin(s), a.extra || {});
    note(s);
    record(`${a.task.id}→${a.key}`, r);
    if (!r.ok) ctx.skip.add(a.task.id);
  }
  const ok = !!s.flags.end && !failure;
  return {
    end: ok, failure, days: s.day, realMin: s.playTime / 60, o2, log, dayLog,
    dump: ok ? null : JSON.stringify({ day: s.day, minute: s.minute, res: s.res, seed: s.seed, crops: s.crops, zones: s.zones, up: s.up, flags: s.flags, tut: s.tut, storm: s.storm, last: log }, null, 1),
  };
}
