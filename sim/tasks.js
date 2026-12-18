// 「할 수 있는 일」 목록. 순수 모듈.
// 고르는 순서(글 문서 4절): 폭풍 → 시드는 중 → 오늘 물 → 수확 → 이야기 다음 걸음 → 개조 → 기록 → 기다리기 → 잠.
import { SLEEP_FROM, UPGRADES } from './constants.js';
import { careable } from './crops.js';
import { nextSignal } from './story.js';
import { PICKUPS, canUpgrade } from './base.js';
import { loadOf, budget, fits } from './power.js';
import { tutGoal, plateCount, unreadCount, soilOf } from './story.js';
import { t, hhmm, CROP_SUBJ } from './text.js';

const MAX = 6;
const LIFE_W = 28;
const UP_NAME = { lamp: '재배등을', cond: '응축수 장치를', battery: '축전지를', torch: '손전등을' };
const UP_ID = { lamp: 'lamp', cond: 'cond', battery: 'bat', torch: 'torch' };
const EMPTY_OK = (s, slot) => {
  const id = s.slots[slot];
  return !id || s.crops.find((c) => c.id === id)?.wilted === true;
};
const slotsOf = (s, prefix) => Object.keys(s.slots).filter((k) => k.startsWith(prefix));

// 구역의 줍기 대상 중 남은 것
const left = (s, zone, kind) => PICKUPS.filter((p) => p.zone === zone && p[kind] && !s.flags[p.id]);
const total = (zone, kind) => PICKUPS.filter((p) => p.zone === zone && p[kind]).length;

export function availableTasks(s) {
  // 안내 중엔 목표 하나만
  const g = tutGoal(s);
  if (g) return [{ id: 'tut', textId: g.textId, text: g.text, target: g.key, hintId: 'tut.hold', hint: t('tut.hold') }];

  const out = [];
  const add = (id, textId, target, vars = {}, hintId = 'hint.tab') => {
    if (out.some((x) => x.id === id)) return;
    out.push({ id, textId, target, vars, hintId });
  };
  const living = s.crops.filter((c) => !c.wilted);
  const bed = s.bed === 'cot' ? '간이침대' : '7번 캡슐';

  // 폭풍
  if (s.storm.state === 'active') {
    const v = s.flags.stormVents || [false, false, false];
    const closed = v.filter(Boolean).length;
    add('storm', 'task.storm.vents', 'vent' + (v.indexOf(false) + 1), { closed, left: `${Math.ceil(s.storm.left)}초` }, 'skip.stop.storm');
  }
  // C-4가 열리면 맨 위로(글 문서 8.1)
  if (s.flags.c4 && !s.flags.c4Open) add('c4', 'task.gh.c4', 'freezer', {}, 'hint.c4');
  const dusty = living.find((c) => c.dusty);
  if (dusty && s.storm.state !== 'active') add('wash', 'task.storm.wash', dusty.slot, {}, 'storm.wash.nowater');

  // 시드는 중(어제 물 못 받음)
  for (const c of living) {
    if (c.dryDays >= 1 && c.wateredDay !== s.day && c.growth < 1) {
      add('wilting.' + c.slot, 'task.wilting', c.slot, { crop: CROP_SUBJ[c.kind], soil: soilOf(s, c) }, 'hint.water');
    }
  }
  // 오늘 물: 작물 종류마다 하나
  for (const c of living) {
    if (c.wateredDay === s.day || c.growth >= 1 || c.dryDays >= 1) continue;
    add('water.' + c.kind, 'task.water.' + c.kind, c.slot, { crop: CROP_SUBJ[c.kind], soil: soilOf(s, c) }, 'hint.water');
  }
  // 수확
  for (const c of living) {
    if (c.growth >= 1 && (c.kind === 'tomato' || c.kind === 'bean')) {
      add('harvest.' + c.kind, 'task.harvest.' + c.kind, c.slot, { crop: CROP_SUBJ[c.kind], food: s.res.food }, 'hint.harvest');
    }
  }
  // 시든 작물 다시 심기
  const wilted = s.crops.find((c) => c.wilted);
  if (wilted) add('replant', 'task.replant', wilted.slot, { crop: CROP_SUBJ[wilted.kind] }, 'hint.water');

  story(s, add);

  // 식물 돌보기: 오늘 안 돌본 자라는 작물이 있는 자리 수
  const careSlots = living.filter((c) => careable(s, c) && s.zones[({ pot: 'workroom', hydro: 'greenhouse', sun: 'greenhouse', nursery: 'life' })[c.slot.replace(/\d+$/, '')]] === 'open').map((c) => c.slot);
  if (careSlots.length) add('care', 'task.care', careSlots[0], { n: careSlots.length }, 'hint.care');

  // 개조
  for (const kind of Object.keys(UPGRADES)) {
    const to = s.up[kind] + 1;
    if (!UPGRADES[kind][to] || !canUpgrade(s, kind).ok) continue;
    add('up.' + kind, `task.up.${UP_ID[kind]}${to}`, 'upgrade:' + kind, { have: s.res.parts, upgrade: UP_NAME[kind] }, 'hint.upgrade');
  }
  // 배전: 줄여 둔 것을 다시 켤 여유
  if (s.circ.lamps < 30 && fits(s, 30 - s.circ.lamps)) add('power.lamps', 'task.power.lamps', 'panel');
  if (!s.circ.hall && fits(s, 8)) add('power.hall', 'task.power.hall', 'panel');
  // 기록
  const n = unreadCount(s);
  if (n > 0) add('records', 'task.records', 'journal', { n }, 'hint.records');
  // 기다리기
  const growing = living.find((c) => c.wateredDay === s.day && c.growth < 1);
  if (growing) add('timeskip', 'task.timeskip', growing.slot, { crop: CROP_SUBJ[growing.kind] }, 'hint.timeskip');
  // 잠
  if (s.minute >= SLEEP_FROM) add('sleep', 'task.sleep', s.bed, { time: hhmm(s.minute), bed }, 'hint.sleep');
  if (!out.length) add('empty', 'task.empty', s.bed, {}, 'hint.timeskip');

  const list = out.slice(0, MAX);
  const count = list.length;
  return list.map((x) => {
    const vars = { ...x.vars, n: x.vars.n ?? count, time: x.vars.time ?? hhmm(s.minute), have: x.vars.have ?? s.res.parts, food: x.vars.food ?? s.res.food };
    return { id: x.id, textId: x.textId, text: t(x.textId, vars), target: x.target, hintId: x.hintId, hint: t(x.hintId, vars) };
  });
}

// 이야기 다음 걸음: 구역마다 지금 할 수 있는 것
function story(s, add) {
  const z = s.zones;
  if (z.airlock === 'open' && !s.flags.end) add('airlock', 'task.airlock', 'airlock');

  // 온실: 첫 단계들은 앞의 둘만
  if (z.greenhouse === 'open') {
    const gh = [];
    if (!s.flags.visit_greenhouse) gh.push(['gh.enter', 'task.gh.enter', 'zone:greenhouse']);
    if (!Object.hasOwn(s.records, 'j02')) gh.push(['gh.log', 'task.gh.log', 'log']);
    if (!s.flags.valve) gh.push(['gh.tank', 'task.gh.tank', 'valve']);
    else if (!s.flags.ghMix) gh.push(['gh.mix', 'task.gh.mix', 'mixer']);
    if (!s.flags.vault) gh.push(['gh.freezer', 'task.gh.freezer', 'freezer']);
    const hydro = slotsOf(s, 'hydro').find((k) => EMPTY_OK(s, k));
    if (s.flags.ghMix && s.seed.bean > 0 && hydro) gh.push(['gh.beans', 'task.gh.beans', hydro]);
    const sun = slotsOf(s, 'sun').find((k) => EMPTY_OK(s, k));
    if (s.seed.sunflower > 0 && sun) gh.push(['gh.sun', 'task.gh.sun', sun]);
    for (const [id, tid, target] of gh.slice(0, 2)) add(id, tid, target, {}, 'hint.gh');
  }
  if (s.flags.c4Open && !s.flags.signal) add('gh.radio', 'task.gh.radio', 'radio');
  if (s.flags.signal && nextSignal(s) !== null) add('gh.signal', 'task.signal', 'radio', {}, 'hint.signal');
  const pot = slotsOf(s, 'pot').filter((k) => EMPTY_OK(s, k));
  if (s.seed.tomato > 0 && pot.length) add('plant.tomato', 'task.plant.tomato', pot[0], { n: pot.length });

  // 무너진 통로
  if (z.collapsed !== 'open') add('hatch', 'task.hatch', 'hatch', {}, 'hint.corridor');
  else {
    const p = left(s, 'collapsed', 'parts');
    const r = left(s, 'collapsed', 'record');
    if (p.length || r.length) {
      add('col.parts', 'task.col.parts', (p[0] || r[0]).id, { found: total('collapsed', 'parts') - p.length, total: total('collapsed', 'parts') }, 'hint.parts');
    }
    if (!s.flags.debris1) add('col.debris', 'task.col.debris', 'debris1', {}, 'hint.corridor');
  }
  // 중앙 통로·동면실
  if (z.corridor === 'open') {
    if (!Object.hasOwn(s.records, 'caplog')) add('cor.caplog', 'task.cor.caplog', 'caplog');
    if (!s.flags.evoSeen) add('cor.evo', 'task.cor.evo', 'evo');
    const pc = plateCount(s);
    if (pc < 11) {
      const next = ['01', '02', '03', '04', '05', '06', '08', '09', '10', '11', '12'].find((n) => !Object.hasOwn(s.records, 'plate' + n));
      add('cor.plates', 'task.cor.plates', 'plate' + next, { read: pc });
    }
    const m = left(s, 'corridor', 'parts');
    if (m.length) add('cor.parts', 'task.cor.parts', m[0].id, { found: 2 - m.length, total: 2 }, 'hint.parts');
    if (z.life !== 'open') {
      const short = loadOf(s) + LIFE_W > budget(s);
      if (short || s.res.parts >= 2) add('life.power', 'task.life.power', 'lifeDoor', {}, 'hint.life');
      else add('life.parts', 'task.life.parts', 'lifeDoor', { have: s.res.parts }, 'hint.parts');
    }
    if (z.storage !== 'open') add('depot.door', 'task.depot.door', 'storageDoor', { have: s.res.parts }, 'hint.depot');
  }
  // 생명 유지실
  if (z.life === 'open') {
    if (!s.flags.filter) add('life.filter', 'task.life.filter', 'filter', {}, 'hint.life');
    else if (!s.flags.gen) add('life.gen', 'task.life.gen', 'gen', {}, 'hint.life');
    if (s.seed.zelkova > 0 && EMPTY_OK(s, 'nursery0')) add('life.plant', 'task.life.plant', 'nursery0', {}, 'hint.life');
    if (!Object.hasOwn(s.records, 'order')) add('life.desk', 'task.life.desk', 'order');
  }
  // 정비고 창고
  if (z.storage === 'open') {
    const p = left(s, 'storage', 'parts');
    if (p.length) add('depot.parts', 'task.depot.parts', p[0].id, { found: total('storage', 'parts') - p.length, total: total('storage', 'parts') });
    const r = left(s, 'storage', 'record');
    if (r.length) add('depot.records', 'task.depot.records', r[0].id, { read: 3 - r.length });
    const bp = left(s, 'storage', 'blueprint');
    if (bp.length) add('depot.blueprint', 'task.depot.blueprint', bp[0].id);
  }
}
