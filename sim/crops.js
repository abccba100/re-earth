// 작물: 심기·물·성장·시듦·수확. DOM·three.js 없는 순수 모듈.
// 반환은 {ok, line?, why?} — line/why는 이야기 글 id(실제 한글은 다른 곳에서 찾는다).
import { CROPS, SLOT_KIND, SLOT_IDS, DAY_START, CARE } from './constants.js';

const DAY_MIN = 1440;
const WATER_USE = { tomato: 1, bean: 1, sunflower: 1, zelkova: 0.5 };
const SUN_LOOSEN = 2; // 해바라기 흙 풀기 물(L)
const FREEZER_SEEDS = 2;

const slotType = (slot) => slot.replace(/\d+$/, '');
const fail = (why) => ({ ok: false, why });

// 물 증감: 0~탱크 범위를 지키고 소수 오차를 눌러 저장 검증을 통과시킨다
function setWater(s, v) {
  const r = Math.round(v * 1e6) / 1e6;
  s.res.water = Math.min(s.tank, Math.max(0, r));
}

// 슬롯과 작물 목록을 항상 함께 바꾸는 도우미
function addCrop(s, crop) {
  s.crops.push(crop);
  s.slots[crop.slot] = crop.id;
}
function removeCrop(s, crop) {
  s.crops = s.crops.filter((c) => c.id !== crop.id);
  if (s.slots[crop.slot] === crop.id) s.slots[crop.slot] = null;
}

function nextId(s) {
  s.flags.cropSeq = (s.flags.cropSeq || 0) + 1;
  return 'c' + s.flags.cropSeq;
}

export function plant(s, slot, kind, now) {
  if (!SLOT_IDS.includes(slot)) return fail('crop.why.badSlot');
  if (!Object.hasOwn(CROPS, kind) || SLOT_KIND[slotType(slot)] !== kind) return fail('crop.why.badSlot');
  const cur = s.slots[slot];
  if (cur) {
    const old = s.crops.find((c) => c.id === cur);
    if (old && !old.wilted) return fail('crop.why.occupied');
  }
  if (s.seed[kind] < 1) return fail('crop.why.noSeed');
  if (kind === 'zelkova' && s.zones.life !== 'open') return fail('crop.why.needLife');
  const cost = kind === 'sunflower' ? SUN_LOOSEN : 0;
  if (s.res.water < cost) return fail('crop.why.noWater');

  if (cur) removeCrop(s, s.crops.find((c) => c.id === cur) || { id: cur, slot });
  s.seed[kind] -= 1;
  if (cost) setWater(s, s.res.water - cost);
  const crop = {
    id: nextId(s), kind, slot, planted: now, growth: 0,
    wateredDay: 0, dryDays: 0, dusty: false, wilted: false,
  };
  if (s.flags.nodule) crop.nodule = true; // 뿌리혹: 콩 수확 뒤 심은 작물 +10%
  addCrop(s, crop);
  return { ok: true, line: 'crop.plant.' + kind };
}

export function water(s, cropId, now) {
  const c = s.crops.find((x) => x.id === cropId);
  if (!c) return fail('crop.why.noCrop');
  if (c.wilted) return fail('crop.why.wilted');
  if (c.wateredDay === s.day) return fail('crop.why.alreadyWatered');
  const use = WATER_USE[c.kind];
  if (s.res.water < use) return fail('crop.why.noWater');
  setWater(s, s.res.water - use);
  c.wateredDay = s.day;
  c.wateredAt = now; // 물 준 시각(절대 분): 이 시각부터만 자란다
  return { ok: true, line: 'crop.water' };
}

// 재배등 배율: 온실 슬롯(수경·해바라기)만 단계 × 절전 영향을 받는다
function lampFactor(s, slot) {
  const t = slotType(slot);
  if (t !== 'hydro' && t !== 'sun') return 1;
  const stage = { 1: 1, 2: 1.3, 3: 1.6 }[s.up.lamp] || 1;
  const l = s.circ.lamps;
  const dim = l >= 30 ? 1 : l >= 15 ? 0.6 : 0;
  return stage * dim;
}

// 게임 하루는 06:00에 시작한다. 절대 분 → 날짜 번호
const dayOfAbs = (abs) => Math.floor((abs - DAY_START) / DAY_MIN) + 1;

// 분당 성장률(재배등·먼지·뿌리혹 반영)
const rateOf = (s, c) => (1 / (CROPS[c.kind].days * DAY_MIN))
  * lampFactor(s, c.slot) * (c.dusty ? 0.5 : 1) * (c.nodule ? 1.1 : 1);

export function growCrops(s, fromAbs, toAbs) {
  if (!(toAbs > fromAbs)) return;
  for (const c of s.crops) {
    if (c.wilted || c.growth >= 1) continue;
    const rate = rateOf(s, c);
    if (rate <= 0) continue;
    // 돌본 보람: 하루치 성장의 +25%를 다음 계산에서 한 번만
    if (c.careBonus) { c.growth = Math.min(1, c.growth + rate * DAY_MIN * CARE.bonus); delete c.careBonus; }
    let a = Math.max(fromAbs, c.planted);
    // 하루 경계로 쪼개 그날 물 받은 구간만 센다
    while (a < toAbs) {
      const d = dayOfAbs(a);
      const end = Math.min(toAbs, DAY_START + d * DAY_MIN);
      const from = Math.max(a, c.wateredAt ?? -Infinity);
      if (c.wateredDay === d && end > from) c.growth = Math.min(1, c.growth + (end - from) * rate);
      a = end;
    }
    if (c.growth > 1 - 1e-9) c.growth = 1;
  }
}

// 하루 정산: 잠들 때(날짜가 바뀌기 전) 호출
export function endOfDay(s) {
  for (const c of s.crops) {
    if (c.wilted) continue;
    if (c.wateredDay === s.day) {
      c.dryDays = 0;
      // 그날 돌보지 않았으면 90%만 자란다: 하루치 성장의 10%를 깎는다
      if (c.careDay !== s.day && c.growth > 0 && c.growth < 1) {
        c.growth = Math.max(0, c.growth - rateOf(s, c) * DAY_MIN * CARE.penalty);
      }
    } else {
      c.dryDays += 1;
      if (c.dryDays >= 2) c.wilted = true;
    }
  }
}

// 돌보기 종류: 지지대는 떡잎 뒤 한 포기에 한 번, 나머지는 닦기·곰팡이 확인을 번갈아
export function careKind(c) {
  if (!c.staked && c.growth >= CARE.stakeAt) return 'stake';
  return (c.careCount || 0) % 2 === 0 ? 'leaves' : 'mold';
}
// 오늘 돌볼 수 있나: 살아 있고, 아직 거둘 때가 아니고, 오늘 안 돌봤다
export const careable = (s, c) => !c.wilted && c.growth < 1 && c.careDay !== s.day;

export function care(s, cropId) {
  const c = s.crops.find((x) => x.id === cropId);
  if (!c || c.wilted) return fail('care.why.none');
  if (c.growth >= 1) return fail('care.why.ready');
  if (c.careDay === s.day) return fail('care.why.done');
  const kind = careKind(c);
  if (kind === 'stake') c.staked = true;
  else c.careCount = (c.careCount || 0) + 1;
  c.careDay = s.day;
  c.careBonus = true;
  return { ok: true, line: 'care.' + kind, kind };
}

export function harvest(s, cropId) {
  const c = s.crops.find((x) => x.id === cropId);
  if (!c) return fail('crop.why.noCrop');
  if (c.wilted) return fail('crop.why.wilted');
  if (c.kind === 'sunflower' || c.kind === 'zelkova') return fail('crop.why.notHarvestable');
  if (c.growth < 1) return fail('crop.why.notReady');
  const def = CROPS[c.kind];
  s.res.food += def.food;
  s.seed[c.kind] += def.seeds;
  let line = 'crop.harvest.' + c.kind;
  if (c.kind === 'bean') {
    s.flags.nodule = true;
    if (!s.flags.c4) { s.flags.c4 = true; line = 'crop.harvest.firstBean'; }
  }
  removeCrop(s, c);
  return { ok: true, line };
}

// 냉동고 예비 씨앗: 필수 줄마다 따로 판단해 막다른 길을 막는다. 지급 목록을 돌려준다
const living = (s, ...kinds) => s.crops.some((c) => !c.wilted && kinds.includes(c.kind));
export function reseedFromFreezer(s) {
  const grants = [];
  // (a) 식량: 토마토·콩 씨앗이 없고 살아 있는 토마토·콩도 없다
  if (s.seed.tomato + s.seed.bean === 0 && !living(s, 'tomato', 'bean')) {
    s.seed.tomato += FREEZER_SEEDS; grants.push('crop.freezerSpare');
  }
  // (b) C-4용 콩
  if (!s.flags.c4 && s.seed.bean === 0 && !living(s, 'bean')) {
    s.seed.bean += FREEZER_SEEDS; grants.push('crop.freezerSpare.bean');
  }
  // (c) 엔딩용 느티나무
  if (s.flags.c4 && !s.flags.sprout && s.seed.zelkova === 0 && !living(s, 'zelkova')) {
    s.seed.zelkova += 1; grants.push('crop.freezerSpare.zelkova');
  }
  if (!grants.length) return fail('crop.why.noSpareNeeded');
  return { ok: true, line: grants[0], grants };
}
