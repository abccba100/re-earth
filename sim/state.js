// 세계 상태 하나와 저장 v4. 순수 모듈.
import { DAY_START, FORCE_SLEEP, CROPS, SLOT_KIND, SLOT_IDS, ZONES, START, TANK, MEMORIES, STORM_STATES } from './constants.js';

export const VERSION = 4;

export function newGame() {
  const slots = {};
  for (const id of SLOT_IDS) slots[id] = null;
  const zones = {};
  for (const z of ZONES) zones[z] = z === 'workroom' ? 'open' : 'locked';
  return {
    version: VERSION,
    day: 1,
    minute: DAY_START,
    res: { ...START },
    tank: TANK[1],
    o2: 72,
    crops: [],
    slots,
    zones,
    up: { lamp: 1, cond: 1, battery: 1, torch: 1 },
    circ: { cap7: true, lamps: 30, hall: true, memA: true, memB: true, memC: true },
    flags: {},
    records: {},
    tut: 0,
    storm: { day: 0, state: 'none', left: 90 },
    hunger: false,
    bed: 'capsule',
    playTime: 0,
    seed: { tomato: 3, bean: 0, sunflower: 0, zelkova: 0 },
  };
}

// 절대 시각(분)
export const absMin = (s) => (s.day - 1) * 1440 + s.minute;

export function serialize(s) {
  return JSON.stringify(s);
}

// 검증 도우미: 어긋나면 던진다
const bad = (m) => { throw new Error(m); };
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, name) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) bad(name);
};
const int = (v, lo, hi, name) => { num(v, lo, hi, name); if (!Number.isInteger(v)) bad(name); };
const bool = (v, name) => { if (typeof v !== 'boolean') bad(name); };
const sameKeys = (o, keys, name) => {
  if (!isObj(o)) bad(name);
  const k = Object.keys(o);
  if (k.length !== keys.length || !keys.every((x) => k.includes(x))) bad(name);
};

function validate(s) {
  if (!isObj(s)) bad('root');
  int(s.day, 1, 999, 'day');
  num(s.minute, 0, FORCE_SLEEP, 'minute');
  sameKeys(s.res, ['water', 'food', 'parts'], 'res');
  int(s.res.food, 0, 999, 'food');
  int(s.res.parts, 0, 999, 'parts');
  sameKeys(s.up, ['lamp', 'cond', 'battery', 'torch'], 'up');
  int(s.up.lamp, 1, 3, 'lamp'); int(s.up.cond, 1, 3, 'cond');
  int(s.up.battery, 1, 3, 'battery'); int(s.up.torch, 1, 2, 'torch');
  // 탱크는 응축수 단계와 일치해야 하고, 물은 탱크를 넘지 못한다
  if (s.tank !== TANK[s.up.cond]) bad('tank');
  num(s.res.water, 0, s.tank, 'water');
  num(s.o2, 0, 100, 'o2');

  if (!Array.isArray(s.crops)) bad('crops');
  sameKeys(s.slots, SLOT_IDS, 'slots');
  const ids = new Set();
  for (const c of s.crops) {
    if (!isObj(c)) bad('crop');
    if (typeof c.id !== 'string' || ids.has(c.id)) bad('crop.id');
    ids.add(c.id);
    if (!Object.hasOwn(CROPS, c.kind)) bad('crop.kind');
    if (!SLOT_IDS.includes(c.slot)) bad('crop.slot');
    if (SLOT_KIND[c.slot.replace(/\d+$/, '')] !== c.kind) bad('crop.slotKind');
    if (s.slots[c.slot] !== c.id) bad('crop.slotRef');
    num(c.planted, 0, 1e7, 'planted');
    num(c.growth, 0, 1, 'growth');
    int(c.wateredDay, 0, 999, 'wateredDay');
    int(c.dryDays, 0, 999, 'dryDays');
    bool(c.dusty, 'dusty'); bool(c.wilted, 'wilted');
  }
  for (const id of SLOT_IDS) {
    const v = s.slots[id];
    if (v !== null && !ids.has(v)) bad('slot.ref');
  }

  sameKeys(s.zones, ZONES, 'zones');
  for (const z of ZONES) if (s.zones[z] !== 'locked' && s.zones[z] !== 'open') bad('zone.value');

  sameKeys(s.circ, ['cap7', 'lamps', 'hall', 'memA', 'memB', 'memC'], 'circ');
  bool(s.circ.cap7, 'cap7'); bool(s.circ.hall, 'hall');
  for (const m of MEMORIES) bool(s.circ[m], m);
  num(s.circ.lamps, 0, 100, 'lamps');

  if (!isObj(s.flags)) bad('flags');
  if (s.flags.lost !== undefined) {
    // 잃은 기억 목록: 알려진 기억만, circ와 모순 금지
    if (!Array.isArray(s.flags.lost)) bad('lost');
    for (const m of s.flags.lost) {
      if (!MEMORIES.includes(m)) bad('lost.name');
      if (s.circ[m] !== false) bad('lost.circ');
    }
  }
  // 7번 캡슐은 비운 뒤 다시 켤 수 없다
  if (s.flags.capDrained === true && s.circ.cap7 !== false) bad('capDrained');
  if (!isObj(s.records)) bad('records');
  int(s.tut, 0, 999, 'tut');

  sameKeys(s.storm, ['day', 'state', 'left'], 'storm');
  int(s.storm.day, 0, 999, 'storm.day');
  if (!STORM_STATES.includes(s.storm.state)) bad('storm.state');
  num(s.storm.left, 0, 90, 'storm.left');

  bool(s.hunger, 'hunger');
  if (s.bed !== 'capsule' && s.bed !== 'cot') bad('bed');
  num(s.playTime, 0, 1e9, 'playTime');
  sameKeys(s.seed, Object.keys(CROPS), 'seed');
  for (const k of Object.keys(CROPS)) int(s.seed[k], 0, 999, 'seed.' + k);
}

// 저장 문자열 → {state, notice}. notice: ''(정상) | 'old'(옛 버전) | 'broken'(깨짐)
export function restore(str) {
  let obj;
  try {
    obj = JSON.parse(str);
  } catch {
    return { state: newGame(), notice: 'broken' };
  }
  if (!isObj(obj)) return { state: newGame(), notice: 'broken' };
  if ([1, 2, 3].includes(obj.version)) return { state: newGame(), notice: 'old' };
  if (obj.version !== VERSION) return { state: newGame(), notice: 'broken' };
  try {
    validate(obj);
  } catch {
    return { state: newGame(), notice: 'broken' };
  }
  return { state: obj, notice: '' };
}
