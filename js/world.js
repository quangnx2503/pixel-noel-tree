// Sinh dữ liệu voxel: cây chính, cây nhỏ, đảo tuyết lơ lửng.
// Chỉ là dữ liệu thuần (không phụ thuộc Three.js), có seed để lần nào mở cũng ra cùng một hình.

export function mulberry32(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const cellKey = (x, y, z) => `${x},${y},${z}`;

export const MAIN_TOP = 22;

const MAIN_TIERS = [
  { y0: 4,  y1: 10, r0: 8.6, r1: 3.0 },
  { y0: 9,  y1: 14, r0: 6.9, r1: 2.2 },
  { y0: 13, y1: 18, r0: 5.1, r1: 1.4 },
  { y0: 17, y1: 21, r0: 3.3, r1: 0.5 },
];

const MINI_BIG = {
  trunkTop: 2,
  top: 9,
  tiers: [
    { y0: 3, y1: 6, r0: 2.6, r1: 0.8 },
    { y0: 6, y1: 8, r0: 1.7, r1: 0.3 },
  ],
};
const MINI_SMALL = {
  trunkTop: 1,
  top: 7,
  tiers: [
    { y0: 2, y1: 4, r0: 1.9, r1: 0.6 },
    { y0: 4, y1: 6, r0: 1.2, r1: 0.2 },
  ],
};

const MINI_TREES = [
  { x: -11, z: -6, kind: MINI_BIG },
  { x: 10,  z: -9, kind: MINI_SMALL },
  { x: 12,  z: 5,  kind: MINI_BIG },
  { x: -8,  z: 11, kind: MINI_SMALL },
];

function growTree(map, rng, { cx = 0, cz = 0, trunkTop, wide, tiers, top }) {
  for (let y = 1; y <= trunkTop; y++) {
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        if (!wide && (x || z)) continue;
        if (wide && x && z) continue; // thân hình chữ thập
        map.set(cellKey(cx + x, y, cz + z), { x: cx + x, y, z: cz + z, kind: 'trunk', tone: Math.floor(rng() * 3), j: 0 });
      }
    }
  }

  for (const t of tiers) {
    const span = t.y1 - t.y0;
    for (let y = t.y0; y <= t.y1; y++) {
      const k = (y - t.y0) / span;
      const r = t.r0 + (t.r1 - t.r0) * k;
      const R = Math.ceil(r) + 1;
      for (let x = -R; x <= R; x++) {
        for (let z = -R; z <= R; z++) {
          const d = Math.hypot(x, z);
          if (d > r + (rng() - 0.5) * 0.9) continue;
          const key = cellKey(cx + x, y, cz + z);
          if (map.has(key)) continue;
          // Ánh sáng chiếu từ phía trước bên trái (-x, +z) và từ trên xuống.
          const light = d > 0 ? (-x * 0.6 + z * 0.45) / d : 0;
          let s = k * 0.8 + light * 0.35 + (d / Math.max(r, 1)) * 0.15 + (rng() - 0.5) * 0.85;
          if (y === t.y0 && d > r - 1.5) s -= 0.7; // viền dưới mỗi tầng tối hơn
          const tone = s < 0.05 ? 0 : s < 0.42 ? 1 : s < 0.8 ? 2 : 3;
          map.set(key, { x: cx + x, y, z: cz + z, kind: 'leaf', tone, j: rng() * 2 - 1, cap: false });
        }
      }
    }
  }

  if (top) map.set(cellKey(cx, top, cz), { x: cx, y: top, z: cz, kind: 'leaf', tone: 3, j: 0, cap: false });
}

function markCaps(map, rng) {
  for (const c of map.values()) {
    if (c.kind === 'leaf' && !map.has(cellKey(c.x, c.y + 1, c.z))) c.cap = rng() < 0.22;
  }
}

const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// Bỏ các khối nằm hoàn toàn bên trong để giảm số instance.
function surface(map) {
  const out = [];
  for (const c of map.values()) {
    if (N6.some(([dx, dy, dz]) => !map.has(cellKey(c.x + dx, c.y + dy, c.z + dz)))) out.push(c);
  }
  return out;
}

const ISLAND_LAYERS = [
  { y: 0,  r: 15.5, kind: 'snow' },
  { y: -1, r: 15.0, kind: 'dirt' },
  { y: -2, r: 13.6, kind: 'dirt' },
  { y: -3, r: 11.5, kind: 'stone' },
  { y: -4, r: 8.8,  kind: 'stone' },
  { y: -5, r: 5.6,  kind: 'stone' },
  { y: -6, r: 2.6,  kind: 'stone' },
];

function buildTerrain(rng, blocked) {
  const map = new Map();
  for (const L of ISLAND_LAYERS) {
    const R = Math.ceil(L.r) + 1;
    for (let x = -R; x <= R; x++) {
      for (let z = -R; z <= R; z++) {
        const d = Math.hypot(x, z);
        if (d > L.r + (rng() - 0.5) * 1.4) continue;
        map.set(cellKey(x, L.y, z), { x, y: L.y, z, kind: L.kind, tone: Math.floor(rng() * 3), j: rng() * 2 - 1 });
      }
    }
  }
  // Vài ụ tuyết nhỏ ở rìa đảo.
  let placed = 0;
  for (let i = 0; i < 200 && placed < 16; i++) {
    const a = rng() * Math.PI * 2;
    const r = 10 + rng() * 4;
    const x = Math.round(Math.cos(a) * r);
    const z = Math.round(Math.sin(a) * r);
    if (!map.has(cellKey(x, 0, z))) continue;
    const k = cellKey(x, 1, z);
    if (map.has(k) || blocked.has(k)) continue;
    map.set(k, { x, y: 1, z, kind: 'snow', tone: Math.floor(rng() * 3), j: rng() * 2 - 1 });
    placed++;
  }
  return map;
}

export function buildWorld(seed = 2026) {
  const rng = mulberry32(seed);

  const mainMap = new Map();
  growTree(mainMap, rng, { trunkTop: 5, wide: true, tiers: MAIN_TIERS, top: MAIN_TOP });
  markCaps(mainMap, rng);

  const miniMap = new Map();
  for (const t of MINI_TREES) {
    growTree(miniMap, rng, { cx: t.x, cz: t.z, wide: false, ...t.kind });
  }
  markCaps(miniMap, rng);

  const blocked = new Set([...mainMap.keys(), ...miniMap.keys()]);
  const terrainMap = buildTerrain(rng, blocked);

  const solid = new Set([...blocked, ...terrainMap.keys()]);

  return {
    mainMap,
    miniMap,
    terrainMap,
    solid,
    mainCells: surface(mainMap),
    miniCells: surface(miniMap),
    terrainCells: surface(terrainMap),
    treeTop: MAIN_TOP,
  };
}
