// 규칙 모듈(crops·power·base·storm)이 쓰는 글 id → 글 문서 id.
// 규칙 모듈은 고치지 않고 여기서 잇는다. 대상이 문서에 없던 글은 문서 13절에 새로 썼다.
export const ALIAS = {
  // 작물(crops.js)
  'crop.plant.tomato': 'crop.tomato.plant',
  'crop.plant.bean': 'crop.bean.plant',
  'crop.plant.sunflower': 'crop.sunflower.plant',
  'crop.plant.zelkova': 'crop.zelkova.plant',
  'crop.water': 'crop.tomato.water',
  'crop.harvest.tomato': 'crop.tomato.harvest',
  'crop.harvest.bean': 'crop.bean.harvest',
  'crop.harvest.firstBean': 'crop.bean.harvest.first',
  'crop.why.alreadyWatered': 'crop.sunflower.water.done',
  'crop.why.noWater': 'warn.water.short',
  'crop.why.needLife': 'hint.life',
  'crop.why.noSpareNeeded': 'act.why.nothing',

  // 전력(power.js)
  'power.mem.memA': 'pw.mem.memA',
  'power.mem.memB': 'pw.mem.memB',
  'power.mem.memC': 'pw.mem.memC',
  'power.cap7': 'pw.cap7',
  'power.lamps.off': 'pw.lamps0',
  'power.lamps.half': 'pw.lamps15',
  'power.dark': 'pw.hall',
  'power.why.over': 'warn.power.over',
  'power.why.parts': 'warn.parts.short',
  'power.why.revive': 'up.bat.memnote',
  'power.why.opened': 'act.why.done',

  // 구역·개조(base.js)
  'base.why.unknown': 'act.why.nothing',
  'base.why.picked': 'act.why.done',
  'base.why.opened': 'act.why.done',
  'base.why.tut': 'tut.notYet',
  'base.why.collapsed': 'hint.corridor',
  'base.why.debris': 'ex.col.debris',
  'base.why.torch': 'warn.torch.need2',
  'base.why.sprout': 'ex.airlock.early',
  'base.why.depot': 'ex.airlock.early',
  'base.why.batteryLife': 'warn.battery.locked',

  // 폭풍(storm.js): 사건 id와 거부 이유. 몇 번째 폭풍인지 고르는 건 story.js stormLines
  storm_start: 'storm.1.warn',
  storm_fail: 'storm.1.fail',
  storm_clear: 'storm.1.v3',
  vent_closed: 'storm.1.v1',
  wash: 'storm.wash',
  nocrop: 'act.why.nothing',
  clean: 'storm.clean',
  water: 'storm.wash.nowater',
};
