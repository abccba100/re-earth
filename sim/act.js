// 행동 창구: 3D 게임이 대상 key 하나로 부르는 단일 입구. 순수 모듈(DOM·three.js 없음).
// 성공 {ok:true, line, lines, vars, reward?, fx?, events, morning?}
// 실패 {ok:false, why, vars, events} — line·lines·why는 모두 글 id(sim/text.js t()로 풀어 쓴다).
// 미니게임(밸브·양액·배전반·기동 전류) 결과는 extra.proof로 받는다.
import { SLOT_KIND, ZONES, UPGRADES, SUIT_ZONES } from './constants.js';
import { absMin } from './state.js';
import { canSleep, sleep, condRate } from './clock.js';
import { plant, water, harvest, growCrops, endOfDay, reseedFromFreezer, care, careable } from './crops.js';
import { applyCircuits, openLifeDoor, loadOf, budget } from './power.js';
import { stormCheck, closeVent, wash } from './storm.js';
import { PICKUPS, pickup, openZone, upgrade } from './base.js';
import { TUTORIAL, inTutorial, checkEvents, evoWarmth, morningLine, stormNo, nextSignal } from './story.js';
import { availableTasks } from './tasks.js';
import { warm, hhmm, CROP_SUBJ } from './text.js';

const MIX_WATER = 4;      // 양액 배합 물(L)
const VAULT = { bean: 6, sunflower: 4 }; // 냉동고 B-2: 콩 여섯 알, 해바라기 네 알
const C4_ZELKOVA = 3;     // 스무 알 = 여섯 알씩 세 번 심을 몫
const SURGE_SPARE = 36;   // 기동 전류를 예비 전력으로 버티는 여유(W)
const LIFE_W = 28;

const okR = (lines, more = {}) => ({ ok: true, line: lines[0] ?? null, lines, vars: {}, ...more });
const no = (why, vars = {}) => ({ ok: false, why, vars });

// 3D 장면의 다른 이름 → 창구 key
const KEY_ALIAS = {
  bed: 'capsule', lifedoor: 'lifeDoor', generator: 'gen', locker: 'filter', lifeDesk: 'order',
  clipboard: 'log', console: 'radio', suits: 'airlock',
};

const spare = (s) => budget(s) - loadOf(s);
const partsVars = (s, need) => ({ have: s.res.parts, need, lack: Math.max(0, need - s.res.parts) });
const waterVars = (s, need) => ({ lack: Math.round((need - s.res.water) * 10) / 10, cond: condRate(s) });

// 실패 이유에 맞는 자리 값
function whyVars(s, why, ctx = {}) {
  if (why === 'warn.parts.short') return partsVars(s, ctx.need ?? 0);
  if (why === 'power.why.over') return { used: loadOf(s), budget: budget(s) };
  if (why === 'crop.why.noWater' || why === 'warn.water.short') return waterVars(s, ctx.water ?? 1);
  if (why === 'crop.why.noSeed') return { crop: CROP_SUBJ[ctx.kind] ?? '' };
  return {};
}
const fromSim = (s, r, ctx) => no(r.why, whyVars(s, r.why, ctx));

// 냉동고 예비 씨앗: 줄마다 막혔을 때만. 콩 줄은 B-2 칸(온실)을 연 뒤, 느티나무 줄은 C-4를 연 뒤.
// reseedFromFreezer가 조건 밖 줄까지 채우면 그 몫은 되돌린다. 지급한 글 id 목록을 돌려준다.
export function spareSeeds(s) {
  const live = (...k) => s.crops.some((c) => !c.wilted && k.includes(c.kind));
  const need = {
    tomato: s.seed.tomato + s.seed.bean === 0 && !live('tomato', 'bean'),
    bean: !!s.flags.vault && s.zones.greenhouse === 'open' && !s.flags.c4 && s.seed.bean === 0 && !live('bean'),
    zelkova: !!s.flags.c4Open && !s.flags.sprout && s.seed.zelkova === 0 && !live('zelkova'),
  };
  if (!need.tomato && !need.bean && !need.zelkova) return [];
  const before = { ...s.seed };
  const r = reseedFromFreezer(s);
  if (!r.ok) return [];
  const out = [];
  for (const g of r.grants) {
    const kind = g === 'crop.freezerSpare' ? 'tomato' : g.endsWith('.bean') ? 'bean' : 'zelkova';
    if (need[kind]) out.push(g);
    else s.seed[kind] = before[kind];
  }
  return out;
}

const growHooks = { grow: growCrops, endOfDay, stormCheck };

// ── 안내 구간 ─────────────────────────────────────────
function tutorialStep(s, now) {
  const flag = TUTORIAL[s.tut][2];
  let r;
  switch (flag) {
    case 'tutSeeds':
      s.records.j01 = true; // 종자 케이스 속 J-01(모달을 닫으면 readRecord)
      r = okR(['tut.seeds'], { reward: { record: 'j01' }, fx: 'record' });
      break;
    case 'tutSoil':
      r = okR(['tut.soil']);
      break;
    case 'tutPlant': {
      const p = plant(s, 'pot1', 'tomato', now);
      if (!p.ok) return fromSim(s, p, { kind: 'tomato' });
      r = okR(['tut.plant']);
      break;
    }
    case 'tutCan':
      // 물은 화분에 줄 때 탱크에서 빠진다. 여기선 받은 뒤 남을 양만 말한다
      r = okR(['tut.can'], { vars: { water: Math.max(0, s.res.water - 1) } });
      break;
    case 'tutWater': {
      const c = s.crops.find((x) => x.slot === 'pot1');
      const w = water(s, c.id, now);
      if (!w.ok) return fromSim(s, w, { water: 1 });
      s.flags.fuseOut = true;
      r = okR(['tut.water', 'tut.impact.1', 'tut.impact.2', 'tut.impact.3'], { fx: 'impact' });
      break;
    }
    case 'tutFuse':
      r = okR(['tut.fuse'], { reward: { item: 'fuse' } });
      break;
    case 'tutPower':
      delete s.flags.fuseOut;
      r = okR(['tut.power', 'tut.greenhouse', 'tut.handover.1', 'tut.handover.2'], {
        vars: { used: loadOf(s), spare: spare(s) }, reward: { achievement: 'fuse' },
      });
      break;
    case 'tutDone':
      r = okR(['tut.handover.sys', 'tut.handover.3'], { fx: 'tasks' });
      break;
    default:
      return no('act.why.nothing');
  }
  s.flags[flag] = true;
  s.tut += 1;
  return r;
}

// ── 작물 자리 ─────────────────────────────────────────
const slotZone = (slot) => ({ pot: 'workroom', hydro: 'greenhouse', sun: 'greenhouse', nursery: 'life' })[slot.replace(/\d+$/, '')];

function plantLine(s, kind) {
  if (kind === 'sunflower') return warm('crop.sunflower.plant', evoWarmth(s));
  if (kind === 'zelkova') return s.circ.memB === false ? 'crop.zelkova.plant.memB' : 'crop.zelkova.plant';
  return `crop.${kind}.plant`;
}

function slotAct(s, slot, now) {
  if (!Object.hasOwn(s.slots, slot)) return no('act.why.nothing');
  if (s.zones[slotZone(slot)] !== 'open') return no('act.why.far');
  const kind = SLOT_KIND[slot.replace(/\d+$/, '')];
  const cur = s.slots[slot] && s.crops.find((c) => c.id === s.slots[slot]);
  const extra = [];

  // 빈 자리·시든 자리: 심기(씨앗이 없으면 냉동고 예비부터)
  if (!cur || cur.wilted) {
    if (kind === 'bean' && !s.flags.ghMix) return no('crop.bean.nomix');
    if (s.seed[kind] < 1) extra.push(...spareSeeds(s));
    const p = plant(s, slot, kind, now);
    if (!p.ok) return fromSim(s, p, { kind, water: kind === 'sunflower' ? 2 : 1 });
    const vars = { n: Math.max(0, s.seed[kind]) * 6 + 2 };
    const head = cur ? `crop.${kind}.replant` : plantLine(s, kind);
    return okR([head, ...extra], { vars });
  }
  // 폭풍 뒤 먼지: 잎 씻기
  if (cur.dusty && s.storm.state !== 'active') {
    const w = wash(s, cur.id);
    if (!w.ok) return no('storm.wash.nowater');
    return okR(['storm.wash']);
  }
  // 다 자람: 수확
  if (cur.growth >= 1 && (kind === 'tomato' || kind === 'bean')) {
    const firstTomato = kind === 'tomato' && !s.flags.firstTomato;
    const h = harvest(s, cur.id);
    if (!h.ok) return fromSim(s, h, { kind });
    // 작물 모듈 글 id → 글 문서 id
    let line = { 'crop.harvest.firstBean': 'crop.bean.harvest.first', 'crop.harvest.bean': 'crop.bean.harvest', 'crop.harvest.tomato': 'crop.tomato.harvest' }[h.line] ?? h.line;
    const reward = { food: kind === 'tomato' ? 1 : 2 };
    if (firstTomato) { s.flags.firstTomato = true; line = 'crop.tomato.harvest.first'; reward.achievement = 'first_harvest'; }
    extra.push(...spareSeeds(s));
    return okR([line, ...extra], { vars: { food: s.res.food, n: 6 }, reward });
  }
  if (cur.growth >= 1 && kind === 'sunflower') return no('crop.sunflower.eat');
  // 물 주기
  const w = water(s, cur.id, now);
  if (!w.ok) {
    if (w.why === 'crop.why.alreadyWatered') return no(`crop.${kind}.water.done`);
    if (w.why === 'crop.why.noWater') return no('warn.water.short', waterVars(s, kind === 'zelkova' ? 0.5 : 1));
    return fromSim(s, w, { kind });
  }
  return okR([`crop.${kind}.water`], { vars: { cost: kind === 'zelkova' ? 0.5 : 1 } });
}

// ── 식물 돌보기 ───────────────────────────────────────
// care:<자리> 한 포기, care:lamp 온실 재배등 높이(온실의 자라는 작물을 한꺼번에, 하루 한 번)
function careAct(s, what) {
  if (what === 'lamp') {
    if (s.zones.greenhouse !== 'open') return no('act.why.far');
    if (s.flags.lampDay === s.day) return no('care.why.done');
    const list = s.crops.filter((c) => /^(hydro|sun)/.test(c.slot) && careable(s, c));
    if (!list.length) return no('care.why.none');
    for (const c of list) care(s, c.id);
    s.flags.lampDay = s.day;
    return okR(['care.lampHeight'], { vars: { n: list.length } });
  }
  if (!Object.hasOwn(s.slots, what)) return no('act.why.nothing');
  if (s.zones[slotZone(what)] !== 'open') return no('act.why.far');
  const r = care(s, s.slots[what]);
  return r.ok ? okR([r.line]) : no(r.why);
}

// ── 잠 ────────────────────────────────────────────────
function sleepAct(s, key, extra) {
  const forced = extra.forced;
  if (!forced) {
    if (inTutorial(s)) return no('tut.notYet');
    if (s.storm.state === 'active') return no('storm.why.sleep');
    if (key === 'capsule' && s.bed !== 'capsule') return no('sleep.why.capsule');
    if (key === 'cot' && s.bed !== 'cot') return no('sleep.why.cot');
  }
  if (!canSleep(s)) return no('evo.sleep.early', { time: hhmm(s.minute) });
  const cotFirst = s.bed === 'cot' && !s.flags.cotSlept;
  let line;
  if (s.bed === 'cot') {
    line = cotFirst ? 'evo.sleep.cot.first' : s.circ.memB === false ? 'evo.sleep.cot.memB' : 'evo.sleep.cot';
    s.flags.cotSlept = true;
  } else {
    line = s.flags.slept ? warm('evo.sleep.capsule.2', evoWarmth(s)) : 'evo.sleep.capsule';
  }
  s.flags.slept = true;
  const wiltBefore = new Set(s.crops.filter((c) => c.wilted).map((c) => c.id));
  const report = sleep(s, { hooks: growHooks });
  if (!report) return no('evo.sleep.early', { time: hhmm(s.minute) });
  const wilted = s.crops.filter((c) => c.wilted && !wiltBefore.has(c.id)).map((c) => c.kind);
  const morning = morningLine(s, { forced, wilted, cotFirst: s.bed === 'cot' && cotFirst });
  morning.extra.push(...spareSeeds(s));
  const reward = { report };
  if (cotFirst) reward.achievement = 'cot';
  return okR([line], { reward, fx: 'sleep', morning });
}

// ── 대상별 ────────────────────────────────────────────
function gainRecord(s, id, lines = []) {
  const fresh = !Object.hasOwn(s.records, id);
  if (fresh) s.records[id] = true;
  return okR(fresh ? [...lines, 'sys.record.new'] : lines, { reward: { record: id }, fx: 'record' });
}

function pickAct(s, id) {
  const p = PICKUPS.find((x) => x.id === id);
  if (s.zones[p.zone] !== 'open') return no('act.why.far');
  const r = pickup(s, id);
  if (!r.ok) return no(r.why === 'base.why.picked' ? 'act.why.done' : r.why);
  if (p.record) return okR(['sys.record.new'], { reward: { record: p.record }, fx: 'record' });
  if (p.blueprint) {
    const sys = p.blueprint === 'lamp' ? 'bp.lamp3' : 'bp.bat3';
    const firstBp = !(s.flags.bp_lamp3 && s.flags.bp_battery3);
    return okR(firstBp ? [sys, 'ev.depot.blueprint'] : [sys], { reward: { blueprint: p.blueprint } });
  }
  // 부품: 구역 안 순서 글, 마지막이면 다 주웠다는 줄
  let line = r.line;
  if (line === 'pick.col.5' && s.circ.memB === false) line = 'pick.col.5.memB';
  const rest = PICKUPS.filter((x) => x.zone === p.zone && x.parts && !s.flags[x.id]).length;
  if (p.zone === 'storage' && rest === 0) line = 'pick.depot.8'; // 창고 마지막 칸
  const lines = [line];
  if (rest === 0 && p.zone === 'collapsed') lines.push('ev.col.allparts');
  if (rest === 0 && p.zone === 'storage') lines.push('ev.depot.allparts');
  return okR(lines, { vars: { have: s.res.parts }, reward: { parts: 1 } });
}

function needZone(s, zone) {
  return s.zones[zone] === 'open' ? null : no('act.why.far');
}

const HANDLERS = {
  // 작업실
  pod: () => no('ex.pod.empty'),
  tap: (s) => okR(['ex.tap'], { vars: { water: s.res.water, tank: s.tank } }),
  desk: () => okR([], { fx: 'upgrade' }),
  terminal: () => okR(['tut.handover.sys'], { fx: 'tasks' }),
  panel: (s, now, extra) => {
    if (extra.proof === undefined) return okR([], { fx: 'panel' });
    const lampsBefore = s.circ.lamps;
    const r = applyCircuits(s, extra.proof);
    if (!r.ok) return fromSim(s, r);
    const lines = [...r.lines];
    if (s.up.battery > 1 && s.circ.lamps > lampsBefore) lines.unshift('pw.later.lamps');
    return okR(lines.length ? lines : ['power.ok'], { vars: { w: s.circ.lamps, used: loadOf(s), spare: spare(s) } });
  },
  hatch: (s) => {
    const r = openZone(s, 'collapsed');
    if (!r.ok) return no(r.why === 'base.why.opened' ? 'act.why.done' : r.why);
    return okR(['ev.hatch', 'ev.hatch.torch']);
  },
  // 무너진 통로
  debris1: (s) => {
    const z = needZone(s, 'collapsed'); if (z) return z;
    if (s.flags.debris1) return no('act.why.done');
    // 하루에 잔해 하나: 팔이 못 버틴다(잔해는 지금 하나뿐이라 막다른 길은 없다)
    if (s.flags.debrisDay === s.day) return no('act.why.tiredDebris');
    s.flags.debrisDay = s.day;
    s.flags.debris1 = true;
    const r = openZone(s, 'corridor');
    if (!r.ok) return fromSim(s, r);
    return okR([r.line]);
  },
  // 중앙 통로·동면실
  caplog: (s) => needZone(s, 'corridor') ?? gainRecord(s, 'caplog'),
  evo: (s) => {
    const z = needZone(s, 'corridor'); if (z) return z;
    if (s.flags.evoSeen) return no('act.why.done');
    s.flags.evoSeen = true;
    return okR(['ev.cor.evo', 'ev.cor.evo.2']);
  },
  lifeDoor: (s, now, extra) => {
    const z = needZone(s, 'corridor'); if (z) return z;
    if (s.zones.life === 'open') return no('act.why.done');
    if (extra.proof === undefined) {
      const lines = [];
      if (!s.flags.lifeTried) {
        s.flags.lifeTried = true;
        lines.push('ev.life.tried');
        if (s.res.parts < 2) lines.push('ev.life.tried.parts');
      }
      lines.push('pw.intro');
      return okR(lines, { vars: { spare: spare(s), have: s.res.parts }, fx: 'lifePanel' });
    }
    const r = openLifeDoor(s, extra.proof);
    if (!r.ok) return fromSim(s, r, { need: 2 });
    return okR([...r.lines.filter((x) => x !== 'power.ok'), 'pw.done']);
  },
  // 생명 유지실
  filter: (s) => {
    const z = needZone(s, 'life'); if (z) return z;
    if (s.flags.filter) return no('act.why.done');
    s.flags.filter = true;
    return okR(['ev.life.filter']);
  },
  gen: (s, now, extra) => {
    const z = needZone(s, 'life'); if (z) return z;
    if (!s.flags.filter) return no('life.why.filter');
    if (s.flags.gen) return no('act.why.done');
    if (spare(s) >= SURGE_SPARE) { s.flags.gen = true; return okR(['ev.life.gen', 'ev.life.surge.ok']); }
    // 기동 전류 미니게임: 결과 없이 부르면 시작, true면 성공, false면 과부하 차단
    if (extra.proof === undefined) return okR(['ev.life.surge'], { fx: 'surge' });
    if (!extra.proof) return no('ev.life.surge.fail');
    s.flags.gen = true;
    return okR(['ev.life.gen']);
  },
  battery: (s) => needZone(s, 'life') ?? okR(['ev.life.battery'], { vars: { budget: budget(s) }, fx: 'upgrade' }),
  order: (s) => needZone(s, 'life') ?? gainRecord(s, 'order'),
  // 정비고 창고
  storageDoor: (s) => {
    const r = openZone(s, 'storage');
    if (!r.ok) return r.why === 'base.why.opened' ? no('act.why.done') : fromSim(s, r, { need: 3 });
    return okR([r.line]);
  },
  // 기밀문
  airlock: (s) => {
    if (s.zones.airlock !== 'open') return no('ex.airlock.early');
    if (s.flags.end) return gainRecord(s, 'airlock');
    s.flags.end = true;
    s.records.airlock = true;
    return okR(['ev.airlock'], { reward: { record: 'airlock', achievement: 'demo_end' }, fx: 'end' });
  },
  // 온실
  log: (s) => needZone(s, 'greenhouse') ?? gainRecord(s, 'j02'),
  valve: (s, now, extra) => {
    const z = needZone(s, 'greenhouse'); if (z) return z;
    if (s.flags.valve) return no('act.why.done');
    if (extra.proof === undefined) return okR(s.flags.tankSeen ? [] : (s.flags.tankSeen = true, ['ev.gh.tank']), { fx: 'valve' });
    const p = extra.proof === true ? { ok: true } : extra.proof || {};
    if (!p.ok) return no('ev.gh.burst');
    s.flags.valve = true;
    return okR(['ev.gh.valve'], p.bursts === 0 ? { reward: { achievement: 'valve_clean' } } : {});
  },
  mixer: (s, now, extra) => {
    const z = needZone(s, 'greenhouse'); if (z) return z;
    if (!s.flags.valve) return no('crop.bean.nomix');
    if (s.flags.ghMix) return no('act.why.done');
    if (s.res.water < MIX_WATER) return no('warn.water.short', waterVars(s, MIX_WATER));
    if (extra.proof === undefined) return okR([], { fx: 'mixer' });
    const p = extra.proof === true ? { ok: true } : extra.proof || {};
    if (!p.ok) return no('act.why.retry');
    s.res.water = Math.round((s.res.water - MIX_WATER) * 1e6) / 1e6;
    s.flags.ghMix = true;
    return okR([warm('ev.gh.mix', evoWarmth(s))]);
  },
  freezer: (s) => {
    const z = needZone(s, 'greenhouse'); if (z) return z;
    if (!s.flags.vault) {
      s.flags.vault = true;
      s.seed.bean += VAULT.bean;
      s.seed.sunflower += VAULT.sunflower;
      return gainRecord(s, 'j03');
    }
    if (!s.flags.c4) return no('ex.freezer.c4.locked');
    if (s.flags.c4Open) return no('act.why.done');
    s.flags.c4Open = true;
    s.seed.zelkova += C4_ZELKOVA;
    s.records.j04 = 'read'; // 녹음은 그 자리에서 틀었다
    return okR(['ev.c4.open', 'ev.c4.tape.1', 'ev.c4.tape.2', 'ev.c4.tape.3', 'ev.c4.morse'], { reward: { record: 'j04' }, fx: 'tape' });
  },
  radio: (s) => {
    const z = needZone(s, 'greenhouse'); if (z) return z;
    if (!s.flags.c4Open) return no('ex.radio.quiet');
    if (!s.flags.signal) {
      s.flags.signal = true;
      return okR(['ev.radio', 'ev.radio.after'], { fx: 'signal' });
    }
    // 매일 아침 새 신호 조각 하나(기록 23개에 세지 않는다)
    const n = nextSignal(s);
    if (n === null) return no(s.flags.signalDay === s.day ? 'signal.why.today' : 'signal.why.none');
    (s.flags.signals ??= []).push('story.signal.' + n);
    s.flags.signalDay = s.day;
    return okR(['story.signal.' + n], { fx: 'signal' });
  },
};

function ventAct(s, n) {
  if (s.storm.state !== 'active') return no(s.storm.state === 'done' ? 'ex.vent.after' : 'act.why.nothing');
  const ev = closeVent(s, n);
  if (!ev.length) return no('act.why.done');
  const no2 = stormNo(s);
  if (ev[0].type === 'stormClear') return okR([`storm.${no2}.v3`], { reward: { achievement: 'storm_clear' } });
  const k = (s.flags.stormVents || []).filter(Boolean).length;
  return okR([`storm.${no2}.v${k}`]);
}

function upgradeAct(s, kind) {
  if (!Object.hasOwn(UPGRADES, kind)) return no('base.why.unknown');
  const def = UPGRADES[kind][s.up[kind] + 1];
  const r = upgrade(s, kind);
  if (!r.ok) return fromSim(s, r, { need: def?.parts ?? 0 });
  const lines = [...r.lines];
  return okR(lines, { reward: { upgrade: kind, level: s.up[kind], sys: `${r.line}.sys` } });
}

function enterAct(s, zone) {
  if (!ZONES.includes(zone) || s.zones[zone] !== 'open') return no('act.why.far');
  // 방호복 공기: 탐험 구역은 하루에 한 번만 나선다(안에 머무는 건 괜찮다)
  if (SUIT_ZONES.includes(zone)) {
    if (s.flags.suitDay === s.day) return no('act.why.suitAir');
    s.flags.suitDay = s.day;
  }
  s.flags['visit_' + zone] = true;
  return okR([]);
}

function dispatch(s, key, now, extra) {
  if (key.startsWith('enter:')) return enterAct(s, key.slice(6));
  // 안내 중: 지금 목표 대상만, 잠은 거부
  if (inTutorial(s)) {
    if (['capsule', 'cot', 'sleep'].includes(key) && !extra.forced) return no('tut.notYet');
    if (key === 'sleep') return sleepAct(s, key, extra);
    if (key !== TUTORIAL[s.tut][0]) return no('tut.notYet');
    return tutorialStep(s, now);
  }
  if (['capsule', 'cot', 'sleep'].includes(key)) return sleepAct(s, key, extra);
  if (key.startsWith('upgrade:')) return upgradeAct(s, key.slice(8));
  if (key.startsWith('care:')) return careAct(s, key.slice(5));
  if (Object.hasOwn(s.slots, key)) return slotAct(s, key, now);
  const vent = key.match(/^vent([1-3])$/);
  if (vent) return ventAct(s, Number(vent[1]));
  const plate = key.match(/^plate(\d\d)$/);
  if (plate) {
    if (plate[1] === '07' || !/^(0[1-9]|1[0-2])$/.test(plate[1])) return no('act.why.nothing');
    return needZone(s, 'corridor') ?? gainRecord(s, key);
  }
  if (PICKUPS.some((p) => p.id === key)) return pickAct(s, key);
  if (Object.hasOwn(HANDLERS, key)) return HANDLERS[key](s, now, extra);
  return no('act.why.nothing');
}

// 단일 입구. now = 절대 시각(분), 없으면 지금 상태의 시각
export function act(s, key, now, extra = {}) {
  const k = KEY_ALIAS[key] ?? String(key);
  const t = Number.isFinite(now) ? now : absMin(s);
  const r = dispatch(s, k, t, extra || {});
  // 허기인 날 첫 행동에 한 번 귀띔
  if (r.ok && s.hunger && s.flags.hungerDay !== s.day && !k.startsWith('enter:')) {
    s.flags.hungerDay = s.day;
    r.lines = [...r.lines, 'warn.hunger'];
    r.line = r.lines[0];
  }
  r.events = checkEvents(s);
  // 안내 끝: 「할 수 있는 일」 개수는 온실이 열린 뒤 센다
  if (r.ok && k === 'terminal' && r.lines.includes('tut.handover.3')) r.vars = { ...r.vars, n: availableTasks(s).length };
  return r;
}
