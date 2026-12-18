// 행동 대상 key → 세계 좌표 (x, z) 근삿값(m). 자동 플레이의 이동 시간 계산에만 쓴다.
// 작업실·온실: main.js/props.js 배치 근사. 통로·동면실·생명 유지실·기밀문: chapter3-scene.js points3(원점 -40,0,0).
// 무너진 통로(원점 -40,0,12)·정비고 창고(원점 -40,0,-40): zone-collapsed.js / zone-storage.js 키 좌표.
export const WALK_SPEED = 1.6; // m/s

const at = (ox, oz, pts) => Object.fromEntries(Object.entries(pts).map(([k, [x, z]]) => [k, [ox + x, oz + z]]));

const WORKROOM = {
  pot0: [-2, -1], pot1: [-1, -1], pot2: [0, -1], tap: [2, -2], panel: [3, 1], terminal: [3, -1],
  desk: [1, 2], pod: [-3, 2], capsule: [-4, 0], cot: [-4, 0], hatch: [-5.9, 4.3], fuse: [3, 1],
};
const GREENHOUSE = at(22, 0, {
  hydro0: [-2, -2], hydro1: [-1, -2], hydro2: [0, -2], hydro3: [1, -2], sun0: [3, 2], sun1: [4, 2],
  valve: [-4, 0], mixer: [-3, 3], freezer: [4, -3], radio: [0, 4], log: [-4, 3],
  vent1: [-5, -1], vent2: [0, -4], vent3: [5, 0], 'zone:greenhouse': [-6, 0],
});
const COLLAPSED = at(-40, 12, {
  partC1: [.78, -1.32], partC2: [.16, -5.95], partC3: [-1.08, -4.25], partC4: [-.56, -6.45],
  partC5: [.6, -9.75], recC1: [-1.15, -1.1], recC2: [-.62, -9.25], debris1: [0, -7.2],
});
const CORRIDOR = at(-40, 0, {
  caplog: [-3.8, -11.2], lifeDoor: [-1.15, -16.5], evo: [1.9, -13.8], storageDoor: [0, -5],
  partM1: [-2, -6], partM2: [2, -8], 'zone:corridor': [0, -0.35],
});
const LIFE = at(-40, 0, { filter: [-6.7, -15.2], gen: [-5.4, -19], nursery0: [-4.2, -19.6], order: [-2.2, -20.3], battery: [-5, -17] });
const STORAGE = at(-40, -40, {
  partS1: [-1.2, -2.85], partS2: [.6, 2.95], partS3: [-.2, -.22], partS4: [1.75, 2.2], partS5: [-3.35, -.15],
  partS6: [3.32, -2.25], partS7: [-3, 2.95], bp_lamp3: [.55, -3.33], bp_battery3: [-3.7, -2.55],
  recS1: [-.55, -2.95], recS2: [1.9, -3], recS3: [0, 2], 'zone:storage': [0, 0],
});
const AIRLOCK = at(-40, 0, { airlock: [0, -23.6] });

// 통로 이름판: 캡슐 열(x≈-6.3 / -2.4), 안쪽(-z)으로
const PLATES = {};
['01', '02', '03', '04', '05', '06', '08', '09', '10', '11', '12'].forEach((n, i) => {
  PLATES['plate' + n] = [-40 + (i < 6 ? -6.3 : -2.4), -3.4 - (i % 6) * 1.4];
});

// 겹치는 키(panel·hatch)는 작업실 값이 이긴다
const TABLE = { ...GREENHOUSE, ...COLLAPSED, ...CORRIDOR, ...LIFE, ...STORAGE, ...AIRLOCK, ...PLATES, ...WORKROOM };

export function placeOf(key) {
  if (TABLE[key]) return TABLE[key];
  if (key.startsWith('upgrade:')) return TABLE.desk; // 개조는 작업실 책상
  return [0, 0];
}
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const travelSec = (a, b) => dist(a, b) / WALK_SPEED;
