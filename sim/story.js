// 안내 구간·이야기 사건·기록·말투 온도·아침 줄. 순수 모듈(DOM·three.js 없음).
// 글은 모두 글 id로 다룬다(sim/text.js의 t()로 풀어 쓴다).
import { openZone } from './base.js';
import { condRate } from './clock.js';
import { t, CROP_SUBJ } from './text.js';
import { SIGNAL_FIRST, SIGNAL_LAST } from './constants.js';

// 1일차 안내: [대상 key, 목표 글 id, 끝나면 켜지는 flag]
export const TUTORIAL = [
  ['pod', 'tut.goal.seeds', 'tutSeeds'],
  ['pot1', 'tut.goal.soil', 'tutSoil'],
  ['pot1', 'tut.goal.plant', 'tutPlant'],
  ['tap', 'tut.goal.can', 'tutCan'],
  ['pot1', 'tut.goal.water', 'tutWater'],
  ['desk', 'tut.goal.fuse', 'tutFuse'],
  ['panel', 'tut.goal.power', 'tutPower'],
  ['terminal', 'tut.goal.tasks', 'tutDone'],
];

export const inTutorial = (s) => s.tut < TUTORIAL.length;

// 지금 안내 목표. 안내가 끝났으면 null
// 오늘 읽을 수 있는 신호 조각 번호(2~7). 하루 하나, 없으면 null
export function nextSignal(s) {
  if (s.flags.signalDay === s.day) return null;
  const n = (s.flags.signals || []).length;
  const id = SIGNAL_FIRST + n;
  return id <= SIGNAL_LAST && s.day >= id ? id : null;
}

export function tutGoal(s) {
  if (!inTutorial(s)) return null;
  const [key, textId, flag] = TUTORIAL[s.tut];
  return { key, textId, flag, text: t(textId) };
}

// 열린 구역 수
export const openCount = (s) => Object.values(s.zones).filter((z) => z === 'open').length;

// EVO 말투 온도(글 문서 9절): 3 = 본잎 뒤, 2 = 열린 구역 4개 이상 또는 산소 76% 이상, 1 = 처음
export function evoWarmth(s) {
  if (s.flags.sprout) return 3;
  if (openCount(s) >= 4 || s.o2 >= 76) return 2;
  return 1;
}

const PLATES = ['01', '02', '03', '04', '05', '06', '08', '09', '10', '11', '12'];
export const plateCount = (s) => PLATES.filter((n) => Object.hasOwn(s.records, 'plate' + n)).length;
const zelkova = (s) => s.crops.find((c) => c.kind === 'zelkova' && !c.wilted);
const memOff = (s, m) => s.circ[m] === false;

// 이야기 사건: 조건이 맞으면 한 번. lines는 글 id 배열이거나 상태를 받아 배열을 돌려주는 함수
export const EVENTS = [
  { id: 'wake', once: true, when: (s) => s.day === 1 && s.tut === 0, lines: ['tut.wake.1', 'tut.wake.2'] },
  {
    id: 'sprout.tomato', once: true,
    when: (s) => s.crops.some((c) => c.kind === 'tomato' && !c.wilted && c.growth >= 0.12),
    lines: ['tut.sprout'], reward: { achievement: 'first_sprout' },
  },
  // 온실 개방 = 안내 끝
  {
    id: 'gh.open', once: true, when: (s) => !!s.flags.tutDone, lines: ['strand.wake'],
    effect: (s) => { s.zones.greenhouse = 'open'; },
  },
  { id: 'gh.enter', once: true, when: (s) => !!s.flags.visit_greenhouse, lines: ['ev.gh.enter'] },
  { id: 'c4', once: true, when: (s) => !!s.flags.c4, lines: ['ev.c4.unlock'] },
  {
    id: 'strand.water', once: true, when: (s) => !!s.flags.signal, lines: ['strand.water'],
    reward: { achievement: 'strand_water' },
  },
  { id: 'cor.enter', once: true, when: (s) => !!s.flags.visit_corridor, lines: ['ev.cor.enter'] },
  {
    id: 'plates.all', once: true, when: (s) => plateCount(s) === PLATES.length, lines: ['ev.cor.plates.all'],
    reward: { achievement: 'all_plates' },
  },
  // 생명 유지실 선택 뒤
  { id: 'life.open', once: true, when: (s) => s.zones.life === 'open', lines: ['ev.life.open'] },
  {
    id: 'life.zelkova', once: true,
    when: (s) => s.zones.life === 'open' && s.seed.zelkova > 0 && !zelkova(s),
    lines: ['ev.life.zelkova.brief'],
  },
  // 느티나무 본잎 → flags.sprout, 말투 온도 3
  {
    id: 'sprout', once: true, when: (s) => (zelkova(s)?.growth ?? 0) >= 1,
    lines: (s) => [memOff(s, 'memC') ? 'ev.zelkova.sprout.memC' : 'ev.zelkova.sprout', 'strand.capsules'],
    effect: (s) => { s.flags.sprout = true; },
    reward: { achievement: 'strand_capsules' },
  },
  // 기밀문 조건(본잎 + 정비고 창고): 문이 열리고 EVO가 부른다. 데모 끝(flags.end)은 기밀문 앞 행동에서
  {
    id: 'airlock.call', once: true, when: (s) => !!s.flags.sprout && s.zones.storage === 'open',
    lines: ['ev.airlock.call'],
    effect: (s) => { openZone(s, 'airlock'); },
  },
];

// 새로 일어난 사건 목록. 한 번 일어난 사건은 s.flags.ev에 남는다
export function checkEvents(s) {
  const fired = (s.flags.ev ??= {});
  const out = [];
  for (const e of EVENTS) {
    if (fired[e.id] || !e.when(s)) continue;
    fired[e.id] = true;
    const lines = typeof e.lines === 'function' ? e.lines(s) : [...e.lines];
    e.effect?.(s);
    out.push(e.reward ? { id: e.id, lines, reward: { ...e.reward } } : { id: e.id, lines });
  }
  return out;
}

// 기록 23개(글 문서 11절). id는 s.records의 키, title은 글 id, body는 원문 글 id(다른 모듈에 원문이 있으면 null)
const rec = (id, no, after = null, body = null) => ({ id, title: 'rec.title.' + no, body, after });
export const RECORDS = [
  rec('j01', 'j01', 'tut.seeds.after'),
  rec('j02', 'j02', 'ev.gh.log'),
  rec('j03', 'j03', 'ev.gh.vault'),
  rec('j04', 'j04'),
  rec('rec.collapsed.1', 'j05', 'ev.col.rec1.after', 'rec.collapsed.1'),
  rec('rec.collapsed.2', 'j06', (s) => (memOff(s, 'memB') ? 'ev.col.rec2.after.memB' : 'ev.col.rec2.after'), 'rec.collapsed.2'),
  rec('rec.depot.1', 'j07', 'ev.depot.rec1.after', 'rec.depot.1'),
  rec('rec.depot.2', 'j08', 'ev.depot.rec2.after', 'rec.depot.2'),
  rec('rec.depot.3', 'j09', (s) => {
    if (memOff(s, 'memB')) return 'ev.depot.rec3.after.memB';
    return Object.hasOwn(s.records, 'order') ? 'ev.depot.rec3.after' : 'ev.depot.rec3.after.noOrder';
  }, 'rec.depot.3'),
  rec('caplog', 'caplog', 'ev.cor.caplog'),
  rec('order', 'order', (s) => [memOff(s, 'memB') ? 'ev.life.order.memB' : 'ev.life.order', 'ev.life.order.after']),
  ...PLATES.map((n) => ({ ...rec('plate' + n, 'plate'), vars: { nn: n } })),
  rec('airlock', 'airlock', (s) => [memOff(s, 'memB') ? 'ev.airlock.suit.memB' : 'ev.airlock.suit', 'ev.airlock.suit.l3']),
];
const RECORD_IDS = new Set(RECORDS.map((r) => r.id));

// 얻었지만 아직 읽지 않은 기록 수(얻으면 true, 읽으면 'read')
export const unreadCount = (s) => Object.entries(s.records).filter(([k, v]) => RECORD_IDS.has(k) && v === true).length;

// 기록 읽기(모달을 닫을 때). 처음 읽을 때만 뒤 줄을 돌려준다
export function readRecord(s, id) {
  const def = RECORDS.find((r) => r.id === id);
  if (!def) return { ok: false, why: 'rec.why.unknown' };
  if (!Object.hasOwn(s.records, id)) return { ok: false, why: 'rec.why.none' };
  const first = s.records[id] !== 'read';
  s.records[id] = 'read';
  let lines = [];
  if (first && def.after) {
    const a = typeof def.after === 'function' ? def.after(s) : def.after;
    lines = Array.isArray(a) ? a : [a];
  }
  return { ok: true, id, title: def.title, vars: { ...(def.vars || {}) }, body: def.body, lines };
}

// 몇 번째 폭풍인가(3일차 1, 5일차 2)
export const stormNo = (s) => (s.storm.day >= 5 ? 2 : 1);

// storm.js 사건 → 글 문서 폭풍 줄
export function stormLines(s, ev) {
  const n = stormNo(s);
  switch (ev?.id) {
    case 'storm_start': return [`storm.${n}.warn`, `storm.${n}.warn.b`];
    case 'storm_fail': return [`storm.${n}.fail`];
    case 'storm_clear': return [`storm.${n}.v3`];
    case 'vent_closed': {
      const k = (s.flags.stormVents || []).filter(Boolean).length;
      return [`storm.${n}.v${Math.min(2, Math.max(1, k))}`];
    }
    default: return [];
  }
}

// 흙 수분(%) 꾸밈 수치: 오늘 받음 38, 어제 못 받음 3, 그 밖 14
export const soilOf = (s, c) => (c.wateredDay === s.day ? 38 : c.dryDays > 0 ? 3 : 14);

// 아침 06:00 첫 줄(글 문서 2.2 순서). ctx: {forced:'o2'|'late'|undefined, wilted:[kind], cotFirst}
export function morningLine(s, ctx = {}) {
  const vars = {
    day: String(s.day).padStart(2, '0'), cond: condRate(s), water: s.res.water, o2: s.o2,
    o2gain: `${s.o2 - 72}%`, food: s.res.food, parts: s.res.parts,
  };
  const tom = s.crops.find((c) => c.kind === 'tomato' && !c.wilted);
  vars.soil = tom ? soilOf(s, tom) : 14;
  let id;
  if (ctx.forced === 'o2') id = 'evo.morning.o2forced';
  else if (ctx.forced === 'late') id = 'evo.morning.floor';
  else if (s.hunger) id = 'evo.morning.hungry';
  else if ((s.day === 3 || s.day === 5) && s.zones.greenhouse === 'open') id = `evo.morning.storm.${s.day}`;
  else if (s.o2 < 70) id = 'evo.morning.o2low';
  else if (ctx.wilted?.length) { id = 'evo.morning.wilted'; vars.crop = CROP_SUBJ[ctx.wilted[0]]; }
  else if (s.day === 4 && s.o2 <= 72) id = 'evo.dayN.morning';
  else if (s.day >= 2 && s.day <= 7) id = `evo.day${s.day}.morning`;
  else id = 'evo.dayN.morning';
  const extra = ctx.cotFirst ? ['evo.morning.cot'] : [];
  return { id, vars, extra };
}
