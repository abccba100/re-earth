import * as THREE from "three";

// Procedural stylized-realistic tomato plant.
// createPlant() -> { group, update(growth 0..1, time seconds, picked, viewer?), poke(time, strength), water(time) }
// poke/viewer는 모양 위에 더해지는 흔들림·기울기라서 같은 growth면 기본 모양은 같다.
// group origin = soil surface, +Y up, best viewed from +Z.

const TAU = Math.PI * 2;
const MAX_HEIGHT = 0.81;
const MAX_RADIUS = 0.325;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const span = (g, a, b) => smooth((g - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (x) => {
  x = clamp01(x);
  return 1 - (1 - x) * (1 - x) * (1 - x);
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- geometry

// Single blade (leaflet / petal / sepal / cotyledon) along +Z, facing +Y.
function bladeGeometry(o) {
  const {
    len = 1, wid = 0.4, teeth = 0, serr = 0, cup = 0.3, arch = 0.05,
    curl = -0.08, wave = 0, nu = 24, nv = 4, seed = 0,
    base, vein, edge, tip,
  } = o;
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const shape = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.68))), 0.85);
    let tooth = 1;
    if (teeth > 0) {
      const s = (u * teeth + 0.35) % 1;
      tooth = s < 0.72 ? s / 0.72 : (1 - s) / 0.28;
    }
    const serrAmt = serr * smooth(u / 0.18) * (1 - smooth((u - 0.82) / 0.18));
    const w = wid * len * shape * (1 - serrAmt * (1 - tooth));
    for (let j = 0; j <= nv; j++) {
      const v = -1 + (2 * j) / nv;
      const av = Math.abs(v);
      const x = v * w;
      const z = u * len + av * av * serrAmt * tooth * 0.03 * len;
      const y =
        cup * av * av * w +
        arch * Math.sin(Math.PI * u) * len +
        curl * u * u * u * len +
        wave * Math.sin(u * 11 + seed + v * 2) * av * len;
      pos.push(x, y, z);
      c.copy(base)
        .lerp(edge, av * av * 0.6)
        .lerp(tip, u * u * 0.3)
        .lerp(vein, Math.exp((-v * v) / 0.03) * 0.55 * (1 - u * 0.6));
      col.push(c.r, c.g, c.b);
    }
  }
  const row = nv + 1;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * row + j;
      const b = a + 1;
      const cc = a + row;
      const d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// Merge indexed geometries (with optional matrix / flat color) into one.
function mergeParts(parts, deform) {
  let nV = 0;
  let nI = 0;
  for (const p of parts) {
    nV += p.geo.attributes.position.count;
    nI += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
  }
  const P = new Float32Array(nV * 3);
  const C = new Float32Array(nV * 3);
  const I = new Uint32Array(nI);
  const v = new THREE.Vector3();
  let vo = 0;
  let io = 0;
  for (const p of parts) {
    const pa = p.geo.attributes.position;
    const ca = p.geo.attributes.color;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      if (p.m) v.applyMatrix4(p.m);
      const k = (vo + i) * 3;
      P[k] = v.x;
      P[k + 1] = v.y;
      P[k + 2] = v.z;
      if (ca) {
        C[k] = ca.getX(i);
        C[k + 1] = ca.getY(i);
        C[k + 2] = ca.getZ(i);
      } else {
        const c = p.color || { r: 1, g: 1, b: 1 };
        C[k] = c.r;
        C[k + 1] = c.g;
        C[k + 2] = c.b;
      }
    }
    if (p.geo.index) {
      const ia = p.geo.index;
      for (let i = 0; i < ia.count; i++) I[io + i] = ia.getX(i) + vo;
      io += ia.count;
    } else {
      for (let i = 0; i < pa.count; i++) I[io + i] = i + vo;
      io += pa.count;
    }
    vo += pa.count;
    p.geo.dispose();
  }
  if (deform) {
    for (let i = 0; i < nV; i++) {
      v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      deform(v);
      P[i * 3] = v.x;
      P[i * 3 + 1] = v.y;
      P[i * 3 + 2] = v.z;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(C, 3));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const M = () => new THREE.Matrix4();

// Compound tomato leaf, unit rachis along +Z, total length ~1.3.
function compoundLeafGeometry(rand, pairs, side) {
  const parts = [];
  const rachisColor = new THREE.Color(0x5b8a35);
  const rachis = new THREE.CylinderGeometry(0.006, 0.013, 1, 5, 12, true);
  rachis.rotateX(Math.PI / 2);
  rachis.translate(0, 0, 0.5);
  parts.push({ geo: rachis, color: rachisColor });

  const tint = 0.92 + rand() * 0.14;
  const base = new THREE.Color(0x3a7526).multiplyScalar(tint);
  const vein = new THREE.Color(0x86b356);
  const edge = new THREE.Color(0x2a5a1c);
  const tip = new THREE.Color(0x4f8c30);

  const blade = (len, wid, teeth, seed) =>
    bladeGeometry({
      len, wid, teeth, serr: teeth ? 0.32 : 0, cup: 0.28, arch: 0.06,
      curl: -0.12, wave: 0.012, seed, base, vein, edge, tip,
    });

  const place = (geo, pz, ang, roll, lift) => {
    const m = M()
      .makeTranslation(0, 0, pz)
      .multiply(M().makeRotationY(ang))
      .multiply(M().makeRotationZ(roll))
      .multiply(M().makeRotationX(-lift))
      .multiply(M().makeTranslation(0, 0, 0.012));
    parts.push({ geo, m });
  };

  for (let k = 0; k < pairs; k++) {
    const f = k / (pairs - 1);
    const pz = lerp(0.24, 0.8, f);
    const ang = lerp(1.15, 0.78, f);
    for (const s of [-1, 1]) {
      const len = lerp(0.26, 0.34, f) * (0.9 + rand() * 0.18);
      place(blade(len, 0.42, 7, rand() * 10), pz + (rand() - 0.5) * 0.03,
        s * (ang + (rand() - 0.5) * 0.18), -s * 0.22, 0.08 + rand() * 0.1);
    }
    if (k < pairs - 1) {
      const mz = pz + (0.56 / (pairs - 1)) * 0.5;
      for (const s of [-1, 1]) {
        place(blade(0.08 + rand() * 0.03, 0.4, 3, rand() * 10), mz, s * 1.35, -s * 0.2, 0.15);
      }
    }
  }
  place(blade(0.34 * (0.92 + rand() * 0.16), 0.44, 8, rand() * 10), 0.97, (rand() - 0.5) * 0.15, 0, 0.12);

  return mergeParts(parts, (v) => {
    const z = v.z;
    v.y -= 0.22 * z * z;
    v.x += side * 0.05 * z * z;
  });
}

function cotyledonGeometry() {
  return mergeParts([{
    geo: bladeGeometry({
      len: 1, wid: 0.2, teeth: 0, cup: 0.25, arch: 0.05, curl: -0.1,
      base: new THREE.Color(0x5c9a37), vein: new THREE.Color(0x9cc56a),
      edge: new THREE.Color(0x467e2a), tip: new THREE.Color(0x6aa53f),
    }),
  }]);
}

function petalGeometry() {
  return mergeParts([{
    geo: bladeGeometry({
      len: 1, wid: 0.3, teeth: 0, cup: -0.15, arch: 0.03, curl: 0.15, nu: 12, nv: 4,
      base: new THREE.Color(0xf6cf2c), vein: new THREE.Color(0xffe27a),
      edge: new THREE.Color(0xeeb81a), tip: new THREE.Color(0xf8dc55),
    }),
  }]);
}

function sepalGeometry() {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const geo = bladeGeometry({
      len: 1, wid: 0.16, teeth: 0, cup: 0.2, arch: 0.02, curl: 0.25, nu: 10, nv: 2,
      base: new THREE.Color(0x4a8a2c), vein: new THREE.Color(0x7fb450),
      edge: new THREE.Color(0x3b7323), tip: new THREE.Color(0x5e9a35),
    });
    const m = M().makeRotationY((k * TAU) / 5 + 0.63).multiply(M().makeRotationX(0.18));
    parts.push({ geo, m });
  }
  return mergeParts(parts);
}

function fruitGeometry() {
  const geo = new THREE.SphereGeometry(1, 28, 20);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const shoulderTint = new THREE.Color(0.86, 0.95, 0.7);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lat = v.y;
    const phi = Math.atan2(v.z, v.x);
    const rib = 1 + 0.045 * Math.cos(phi * 5) * (1 - lat * lat) * (0.4 + 0.6 * smooth((lat + 0.2) / 1.0));
    v.x *= rib;
    v.z *= rib;
    v.y *= 0.82;
    const rr = v.x * v.x + v.z * v.z;
    if (v.y > 0) v.y -= 0.16 * Math.exp(-rr / 0.08);
    v.y -= 0.66;
    p.setXYZ(i, v.x, v.y, v.z);
    const sh = smooth((lat - 0.35) / 0.65) * 0.7;
    c.setRGB(1, 1, 1).lerp(shoulderTint, sh);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute("uv");
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------- plant

export function createPlant() {
  const rand = rng(20261217);
  const group = new THREE.Group();
  group.name = "TomatoPlant";
  const root = new THREE.Group();
  group.add(root);

  // materials
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5a8a36, roughness: 0.72, metalness: 0 });
  const leafMat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0,
    emissive: 0x0a1a05, emissiveIntensity: 0.6,
  });
  const sepalMat = leafMat.clone();
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xe0ac1a, roughness: 0.6 });
  const petalMat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, emissive: 0x2a1c00, emissiveIntensity: 0.4,
  });
  const fruitBaseMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22,
  });

  // geometries
  const stemGeo = new THREE.CylinderGeometry(0.92, 1, 1, 8, 2, true);
  stemGeo.translate(0, 0.5, 0);
  const jointGeo = new THREE.SphereGeometry(1, 8, 6);
  const leafGeos = [
    compoundLeafGeometry(rand, 3, 1),
    compoundLeafGeometry(rand, 4, -1),
    compoundLeafGeometry(rand, 3, -1),
    compoundLeafGeometry(rand, 4, 1),
  ];
  const cotyGeo = cotyledonGeometry();
  const petalGeo = petalGeometry();
  const sepalGeo = sepalGeometry();
  const coneGeo = new THREE.ConeGeometry(1, 1, 10, 1, false);
  coneGeo.rotateX(Math.PI);
  coneGeo.translate(0, -0.5, 0);
  const fruitGeo = fruitGeometry();

  const segments = [];
  const leaves = [];
  const branches = [];
  const trusses = [];
  const flowers = [];

  function makeSegment(parent, len, r, joint) {
    const pivot = new THREE.Object3D();
    pivot.rotation.order = "YXZ";
    parent.add(pivot);
    const mesh = new THREE.Mesh(stemGeo, stemMat);
    mesh.castShadow = mesh.receiveShadow = true;
    pivot.add(mesh);
    let jm = null;
    if (joint) {
      jm = new THREE.Mesh(jointGeo, stemMat);
      jm.castShadow = true;
      pivot.add(jm);
    }
    const tip = new THREE.Object3D();
    pivot.add(tip);
    const seg = { pivot, mesh, joint: jm, tip, len, r, curLen: 0 };
    segments.push(seg);
    return seg;
  }

  function setSegment(seg, grow, thick) {
    const vis = grow > 0.001;
    seg.mesh.visible = vis;
    if (seg.joint) seg.joint.visible = vis;
    const L = Math.max(1e-5, seg.len * grow);
    const r = Math.max(1e-5, seg.r * thick);
    seg.curLen = L;
    seg.mesh.scale.set(r, L, r);
    if (seg.joint) seg.joint.scale.setScalar(r * 1.06);
    seg.tip.position.y = L;
  }

  function addLeaf(parent, geo, o) {
    const pivot = new THREE.Object3D();
    pivot.rotation.order = "YXZ";
    parent.add(pivot);
    const mat = (o.mat || leafMat).clone();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    pivot.add(mesh);
    const leaf = {
      pivot, mesh, mat, size: o.size, az: o.az, start: o.start,
      eYoung: o.eYoung ?? 0.55, eOld: o.eOld ?? 0.1, roll: o.roll ?? 0,
      sen: o.sen || null, phase: rand() * TAU,
    };
    leaves.push(leaf);
    return leaf;
  }

  // ---- main stem
  const N = 11;
  const main = [];
  let parent = root;
  for (let i = 0; i < N; i++) {
    const len = i === 0 ? 0.055 : lerp(0.072, 0.056, (i - 1) / (N - 2));
    const r = lerp(0.0095, 0.0042, i / (N - 1));
    const seg = makeSegment(parent, len, r, true);
    seg.start = i === 0 ? 0.03 : 0.085 + (i - 1) * 0.048;
    seg.dur = i === 0 ? 0.08 : 0.13;
    seg.bendZ = (i % 2 ? 1 : -1) * 0.07 + (rand() - 0.5) * 0.03;
    seg.bendX = (rand() - 0.5) * 0.06;
    main.push(seg);
    parent = seg.tip;
  }

  // cotyledons
  for (const s of [-1, 1]) {
    addLeaf(main[0].tip, cotyGeo, {
      size: 0.05, az: (s * Math.PI) / 2, start: 0.045, eYoung: 0.15, eOld: 0.0,
      sen: [0.5, 0.72],
    });
  }

  // true leaves (alternate spiral, golden angle)
  const leafAz = (i) => 0.6 + i * 2.4;
  for (let i = 1; i < N; i++) {
    addLeaf(main[i].tip, leafGeos[i % leafGeos.length], {
      size: lerp(0.2, 0.12, (i - 1) / (N - 2)) * (0.94 + rand() * 0.1),
      az: leafAz(i), start: main[i].start + 0.03,
      eYoung: 0.6, eOld: lerp(0.0, 0.35, (i - 1) / (N - 2)), roll: (rand() - 0.5) * 0.3,
    });
  }

  // ---- axillary branches
  for (const node of [2, 3, 5, 7]) {
    const b = { segs: [], start: main[node].start + 0.15, tilt: 0.9 + rand() * 0.15, az: leafAz(node) + 0.35 };
    let p = main[node].tip;
    const lens = [0.055, 0.05, 0.042];
    for (let j = 0; j < 3; j++) {
      const seg = makeSegment(p, lens[j], lerp(0.0058, 0.0036, j / 2), true);
      seg.start = b.start + j * 0.05;
      seg.dur = 0.12;
      b.segs.push(seg);
      addLeaf(seg.tip, leafGeos[(node + j) % leafGeos.length], {
        size: lerp(0.14, 0.1, j / 2) * (0.92 + rand() * 0.12),
        az: (j % 2 ? 1 : -1) * (Math.PI / 2) + (rand() - 0.5) * 0.4,
        start: seg.start + 0.03, eYoung: 0.5, eOld: 0.2, roll: (rand() - 0.5) * 0.3,
      });
      p = seg.tip;
    }
    b.node = node;
    branches.push(b);
  }

  // ---- trusses (flower clusters -> tomatoes)
  const PETALS = 5;
  const trussSpecs = [
    { parent: main[4].tip, az: 0.2, ta: 0.38, n: 4, tilt: 1.0 },
    { parent: branches[1].segs[1].tip, az: Math.PI / 2, ta: 0.43, n: 3, tilt: 0.8 },
    { parent: main[6].tip, az: -0.5, ta: 0.45, n: 4, tilt: 1.0 },
    { parent: branches[2].segs[1].tip, az: -Math.PI / 2, ta: 0.5, n: 3, tilt: 0.8 },
    { parent: main[8].tip, az: -0.95, ta: 0.53, n: 3, tilt: 0.95 },
  ];
  let flowerCount = 0;
  for (const s of trussSpecs) flowerCount += s.n;

  const petals = new THREE.InstancedMesh(petalGeo, petalMat, flowerCount * PETALS);
  petals.frustumCulled = false;
  petals.castShadow = true;
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(petals);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < flowerCount * PETALS; i++) {
    petals.setMatrixAt(i, zeroM);
    petals.setColorAt(i, white);
  }

  for (const s of trussSpecs) {
    const tr = { ...s, flowers: [], phase: rand() * TAU };
    tr.segA = makeSegment(s.parent, 0.035, 0.0028, false);
    tr.segB = makeSegment(tr.segA.tip, 0.06, 0.0024, false);
    for (let j = 0; j < s.n; j++) {
      const side = j % 2 ? 1 : -1;
      const ped = makeSegment(tr.segB.pivot, 0.02, 0.0016, false);
      const holder = new THREE.Object3D();
      ped.tip.add(holder);
      const sep = new THREE.Mesh(sepalGeo, sepalMat);
      sep.castShadow = true;
      const cone = new THREE.Mesh(coneGeo, coneMat);
      const fmat = fruitBaseMat.clone();
      const fruit = new THREE.Mesh(fruitGeo, fmat);
      fruit.castShadow = fruit.receiveShadow = true;
      fruit.rotation.y = rand() * TAU;
      fruit.position.y = -0.0015;
      holder.add(sep, cone, fruit);
      const f = {
        ped, holder, sep, cone, fruit, fmat, side,
        frac: s.n > 1 ? 0.25 + (0.75 * j) / (s.n - 1) : 1,
        t0: s.ta + j * 0.018 + rand() * 0.006,
        r: (0.028 - j * 0.0018) * (0.92 + rand() * 0.14),
        rot: rand() * TAU,
        index: flowers.length,
      };
      flowers.push(f);
      tr.flowers.push(f);
    }
    trusses.push(tr);
  }

  // ---------------------------------------------------------- update
  const cYoung = new THREE.Color(1.18, 1.25, 0.82);
  const cMature = new THREE.Color(1, 1, 1);
  const cSen = new THREE.Color(1.15, 0.95, 0.4);
  const fruitStops = [
    [0, new THREE.Color(0x4c8a2c)],
    [0.35, new THREE.Color(0xa6b848)],
    [0.62, new THREE.Color(0xe5822a)],
    [1, new THREE.Color(0xc8261c)],
  ];
  const petalBud = new THREE.Color(0.75, 0.88, 0.4);
  const petalDead = new THREE.Color(0.55, 0.42, 0.16);
  const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

  const tmpC = new THREE.Color();
  const invRoot = new THREE.Matrix4();
  const relM = new THREE.Matrix4();
  const pm = new THREE.Matrix4();
  const tp = new THREE.Vector3();
  const tq = new THREE.Quaternion();
  const ts = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const pe = new THREE.Euler(0, 0, 0, "YXZ");
  const pPos = new THREE.Vector3(0, -0.0015, 0);
  const pScale = new THREE.Vector3();

  function fruitColor(t, out) {
    for (let i = 1; i < fruitStops.length; i++) {
      const [b, cb] = fruitStops[i];
      const [a, ca] = fruitStops[i - 1];
      if (t <= b) return out.copy(ca).lerp(cb, smooth((t - a) / (b - a)));
    }
    return out.copy(fruitStops[fruitStops.length - 1][1]);
  }

  // ---- 반응: 감쇠 스프링 흔들림 + 가까운 플레이어 쪽으로 기울기
  let pokeAt = -1e9;
  let pokeAmp = 0;
  let pokeDir = 0.4;
  let lastT = null;
  let leanX = 0;
  let leanZ = 0;
  const view = new THREE.Vector3();
  const sway = (t, lag = 0, k = 3) => {
    const d = t - pokeAt - lag;
    return d < 0 || d > 3 ? 0 : pokeAmp * Math.exp(-k * d) * Math.sin(13 * d);
  };
  function poke(time, strength = 1) {
    const t = Number.isFinite(time) ? time : 0;
    const rest = pokeAmp * Math.exp(-3 * Math.max(0, t - pokeAt));
    pokeAmp = Math.min(1.6, rest + strength);
    pokeAt = t;
    // 플레이어 반대쪽으로 밀리고, 없으면 매번 방향을 바꾼다
    pokeDir = leanX || leanZ ? Math.atan2(-leanX, -leanZ) : pokeDir + 2.1;
  }
  const water = (time) => poke(time, 0.55);

  function updateLeaf(L, g, t, wind, kick = 0) {
    const k = span(g, L.start, L.start + 0.16);
    if (k <= 0.001) {
      L.mesh.visible = false;
      return;
    }
    L.mesh.visible = true;
    const unf = span(g, L.start + 0.02, L.start + 0.18);
    const age = span(g, L.start + 0.18, L.start + 0.6);
    const sen = L.sen ? span(g, L.sen[0], L.sen[1]) : 0;
    const s = L.size * (0.1 + 0.9 * easeOut(k)) * (1 - 0.3 * sen);
    L.mesh.scale.set(s * (0.3 + 0.7 * unf), s, s);
    let e = lerp(1.4, L.eYoung, unf);
    e = lerp(e, L.eOld, age) - 0.5 * sen;
    const fl = Math.sin(t * 2.3 + L.phase) * 0.035 + wind * 0.03 + kick;
    L.pivot.rotation.set(
      -e + fl,
      L.az + Math.sin(t * 1.7 + L.phase) * 0.03,
      L.roll + Math.sin(t * 2.9 + L.phase * 1.3) * 0.04,
    );
    tmpC.copy(cYoung).lerp(cMature, clamp01(unf * 0.4 + age * 0.6)).lerp(cSen, sen);
    L.mat.color.copy(tmpC);
  }

  function update(growth, time = 0, picked = false, viewer = null) {
    const g = clamp01(Number.isFinite(growth) ? growth : 0);
    const t = Number.isFinite(time) ? time : 0;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    // 1.2m 안으로 다가오면 줄기가 살짝 플레이어 쪽으로 기운다
    let tx = 0;
    let tz = 0;
    if (viewer && Number.isFinite(viewer.x)) {
      group.updateWorldMatrix(true, false);
      view.set(viewer.x, viewer.y, viewer.z);
      group.worldToLocal(view);
      const d = Math.hypot(view.x, view.z);
      const k = 0.07 * (1 - smooth((d - 0.5) / 0.7));
      if (d > 1e-3 && k > 0) {
        tx = (view.x / d) * k;
        tz = (view.z / d) * k;
      }
    }
    const a = 1 - Math.exp(-3 * dt);
    leanX += (tx - leanX) * a;
    leanZ += (tz - leanZ) * a;
    if (Math.abs(leanX) < 1e-5 && !tx) leanX = 0;
    if (Math.abs(leanZ) < 1e-5 && !tz) leanZ = 0;
    root.rotation.set(leanZ, 0, -leanX);
    root.visible = g > 0.03;
    if (!root.visible) return;
    const w = sway(t);
    const wx = Math.cos(pokeDir) * w;
    const wz = Math.sin(pokeDir) * w;

    const wind = Math.sin(t * 0.73) * 0.6 + Math.sin(t * 1.61 + 1.3) * 0.3 + Math.sin(t * 3.1 + 0.4) * 0.1;
    const wind2 = Math.sin(t * 0.53 + 2.1) * 0.7 + Math.sin(t * 1.37) * 0.3;

    // main stem
    for (let i = 0; i < N; i++) {
      const s = main[i];
      const gr = span(g, s.start, s.start + s.dur);
      setSegment(s, gr, 0.3 + 0.7 * span(g, s.start, s.start + 0.5));
      const h = (i + 1) / N;
      s.pivot.rotation.set(s.bendX * gr + wind2 * 0.006 * h + wx * 0.03, 0, s.bendZ * gr + wind * 0.01 * h + wz * 0.03);
    }
    // seedling hook straightens as it emerges
    main[0].pivot.rotation.x += 1.2 * (1 - span(g, 0.04, 0.1));

    // branches
    for (const b of branches) {
      for (let j = 0; j < b.segs.length; j++) {
        const s = b.segs[j];
        const gr = span(g, s.start, s.start + s.dur);
        setSegment(s, gr, 0.35 + 0.65 * span(g, s.start, s.start + 0.4));
        const sw = Math.sin(t * 1.9 + b.node + j) * 0.012 + sway(t, 0.05 + j * 0.03) * 0.05;
        if (j === 0) s.pivot.rotation.set(b.tilt + wind * 0.015 + sw, b.az, wind2 * 0.01);
        else s.pivot.rotation.set(-0.22 * gr + wind * 0.01 + sw, 0, 0);
      }
    }

    // leaves
    for (const L of leaves) updateLeaf(L, g, t, wind, (pokeAmp ? sway(t, 0.06 + (L.phase % 1) * 0.08, 2.4) * 0.22 : 0) - 0.8 * Math.hypot(leanX, leanZ));

    // trusses: skeleton first
    for (const tr of trusses) {
      let mass = 0;
      for (const f of tr.flowers) mass += span(g, f.t0 + 0.13, f.t0 + 0.32);
      mass /= tr.flowers.length;
      const grow = span(g, tr.ta - 0.05, tr.ta + 0.03);
      const sw = Math.sin(t * 2.1 + tr.phase) * 0.03 + wind * 0.02 + sway(t, 0.1, 2.2) * 0.12;
      setSegment(tr.segA, grow, 0.5 + 0.5 * mass);
      setSegment(tr.segB, span(g, tr.ta - 0.03, tr.ta + 0.05), 0.5 + 0.5 * mass);
      tr.segA.pivot.rotation.set(tr.tilt + 0.5 * mass + sw, tr.az, sw * 0.5);
      tr.segB.pivot.rotation.set(0.45 + 0.35 * mass, 0, sw * 0.3);
      for (const f of tr.flowers) {
        setSegment(f.ped, span(g, f.t0 - 0.03, f.t0 + 0.02), 1);
        f.ped.pivot.position.y = f.frac * tr.segB.curLen;
        f.ped.pivot.rotation.set(0.2, 0, f.side * 0.85);
      }
    }

    root.updateMatrixWorld(true);
    invRoot.copy(root.matrixWorld).invert();

    // flowers & fruit: hang under gravity, petals instanced
    for (const f of flowers) {
      const bud = span(g, f.t0, f.t0 + 0.05);
      const open = span(g, f.t0 + 0.05, f.t0 + 0.1);
      const wither = span(g, f.t0 + 0.14, f.t0 + 0.2);
      const fg = span(g, f.t0 + 0.13, f.t0 + 0.32);
      const ripe = span(g, f.t0 + 0.26, f.t0 + 0.4);
      const base = f.index * PETALS;

      if (bud <= 0.001) {
        f.holder.visible = false;
        for (let k = 0; k < PETALS; k++) petals.setMatrixAt(base + k, zeroM);
        continue;
      }
      f.holder.visible = true;

      relM.multiplyMatrices(invRoot, f.ped.tip.matrixWorld);
      relM.decompose(tp, tq, ts);
      tq.invert();
      f.holder.quaternion.copy(FLIP).slerp(tq, lerp(0.55, 0.9, fg));
      f.holder.updateMatrixWorld(true);

      f.sep.scale.setScalar(lerp(0.009, 0.014, fg) * bud);
      const coneS = open * (1 - fg * 0.95);
      f.cone.visible = coneS > 0.01;
      f.cone.scale.set(0.0026 * coneS, 0.0075 * coneS, 0.0026 * coneS);

      f.fruit.visible = !picked && fg > 0.001;
      if (f.fruit.visible) {
        const fr = f.r * (0.12 + 0.88 * easeOut(fg));
        f.fruit.scale.set(fr, fr * (0.96 + 0.04 * fg), fr);
        fruitColor(ripe, f.fmat.color);
      }

      const ps = 0.013 * bud * (0.55 + 0.45 * open) * (1 - wither);
      if (ps <= 1e-5) {
        for (let k = 0; k < PETALS; k++) petals.setMatrixAt(base + k, zeroM);
        continue;
      }
      relM.multiplyMatrices(invRoot, f.holder.matrixWorld);
      const tilt = lerp(1.35, -0.25, open) + wither * 0.9;
      tmpC.copy(petalBud).lerp(white, open).lerp(petalDead, wither);
      pScale.set(ps * (0.7 + 0.3 * open), ps, ps);
      for (let k = 0; k < PETALS; k++) {
        pe.set(tilt + Math.sin(t * 3 + k + f.rot) * 0.03, (k * TAU) / PETALS + f.rot, 0);
        pq.setFromEuler(pe);
        pm.compose(pPos, pq, pScale).premultiply(relM);
        petals.setMatrixAt(base + k, pm);
        petals.setColorAt(base + k, tmpC);
      }
    }
    petals.instanceMatrix.needsUpdate = true;
    if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  }

  // ---- auto-fit full-grown plant to the size envelope
  function measure() {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    let maxY = 0;
    let maxR = 0;
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
      let p = o;
      while (p && p !== root) {
        if (!p.visible) return;
        p = p.parent;
      }
      m.multiplyMatrices(inv, o.matrixWorld);
      const pa = o.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m);
        if (v.y > maxY) maxY = v.y;
        const r = Math.max(Math.abs(v.x), Math.abs(v.z));
        if (r > maxR) maxR = r;
      }
    });
    return { maxY, maxR };
  }

  update(1, 0);
  const { maxY, maxR } = measure();
  const fit = Math.min(MAX_HEIGHT / Math.max(maxY, 1e-3), MAX_RADIUS / Math.max(maxR, 1e-3));
  root.scale.setScalar(fit);
  update(0, 0);

  return { group, update, poke, water };
}
