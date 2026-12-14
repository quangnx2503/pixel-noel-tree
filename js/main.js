import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  TREE_THEMES, TRUNK_COLORS, SNOW_COLORS, DIRT_COLORS, STONE_COLORS,
  LIGHT_PALETTES, PIXEL_MODES, DECO_COLORS, ITEMS, TOPPERS, DEFAULT_SETTINGS,
} from './config.js';
import { buildWorld, cellKey, mulberry32 } from './world.js';
import { Sfx } from './sfx.js';
import { Music } from './music.js';
import { initUI } from './ui.js';

const STORE_KEY = 'pixel-pine:v1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// =====================================================================
// Trạng thái
// =====================================================================
const saved = loadState();
const settings = { ...DEFAULT_SETTINGS, ...(saved?.settings ?? {}), tool: 'view' };
if (!saved && reducedMotion) {
  settings.autoRotate = false;
  settings.lightMode = 'steady';
}

const sfx = new Sfx();
sfx.enabled = settings.sound;
const music = new Music();

// Trình duyệt chỉ cho phát âm thanh sau thao tác đầu tiên của người dùng.
const startMusicOnGesture = () => {
  if (settings.music) music.start();
  window.removeEventListener('pointerdown', startMusicOnGesture);
  window.removeEventListener('keydown', startMusicOnGesture);
};
window.addEventListener('pointerdown', startMusicOnGesture);
window.addEventListener('keydown', startMusicOnGesture);
document.addEventListener('visibilitychange', () => (document.hidden ? music.suspend() : music.resume()));

// =====================================================================
// Renderer, camera, post-processing
// =====================================================================
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#141634', 70, 190);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1200);
{
  const aspect = window.innerWidth / window.innerHeight;
  const k = aspect < 1 ? Math.pow(1 / aspect, 0.75) : 1;
  camera.position.set(33 * k, 17 + 4 * k, 41 * k);
}

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 9, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.minDistance = 16;
controls.maxDistance = 95;
controls.maxPolarAngle = Math.PI * 0.53;
controls.autoRotateSpeed = 0.7;
controls.autoRotate = settings.autoRotate;
controls.update();

const renderTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), settings.glow, 0.42, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

// =====================================================================
// Ánh sáng & bầu trời
// =====================================================================
scene.add(new THREE.HemisphereLight('#9fb6ff', '#3a2f4a', 2.2));

const moonLight = new THREE.DirectionalLight('#d4ddff', 3.0);
moonLight.position.set(-22, 38, 26);
moonLight.target.position.set(0, 8, 0);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
Object.assign(moonLight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
moonLight.shadow.bias = -0.0004;
moonLight.shadow.normalBias = 0.02;
scene.add(moonLight, moonLight.target);

buildSky();

function buildSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#05071a') },
        mid: { value: new THREE.Color('#2b2257') },
        bottom: { value: new THREE.Color('#090a1c') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top; uniform vec3 mid; uniform vec3 bottom;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.55)) : mix(mid, bottom, pow(-h, 0.45));
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
  );
  scene.add(sky);

  // Sao trên trời
  const N = 700;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const r = mulberry32(5);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const th = r() * Math.PI * 2;
    const ph = Math.acos(0.08 + r() * 0.92);
    pos.set([Math.sin(ph) * Math.cos(th) * 420, Math.cos(ph) * 420, Math.sin(ph) * Math.sin(th) * 420], i * 3);
    c.set(['#ffffff', '#cfe0ff', '#fff2c9', '#ffd6f0'][Math.floor(r() * 4)]).multiplyScalar(r() < 0.12 ? 1.6 : 0.6 + r() * 0.4);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false })));

  // Mặt trăng pixel
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x - 15.5, y - 15.5);
      if (d > 14) continue;
      const crater = Math.hypot(x - 11, y - 12) < 3 || Math.hypot(x - 20, y - 19) < 2.4 || Math.hypot(x - 19, y - 9) < 1.6;
      const shade = d > 12.5 ? 205 : crater ? 215 : 248;
      ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 22})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const moonMat = new THREE.SpriteMaterial({ map: tex, fog: false, transparent: true });
  moonMat.color.setRGB(1.7, 1.65, 1.5);
  const moon = new THREE.Sprite(moonMat);
  moon.scale.setScalar(30);
  moon.position.set(-150, 120, -230);
  scene.add(moon);
}

// =====================================================================
// Voxel: texture, mesh
// =====================================================================
function voxelTexture(seed, lo, hi, darkChance = 0) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const ctx = cv.getContext('2d');
  const r = mulberry32(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      let v = lo + r() * (hi - lo);
      if (r() < darkChance) v *= 0.78;
      if (x === 0 || y === 0) v *= 0.92;
      const c = Math.round(v * 255);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function barkTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const ctx = cv.getContext('2d');
  const r = mulberry32(77);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const v = (x % 4 === 0 ? 0.68 : 0.86) + r() * 0.14;
      const c = Math.round(Math.min(1, v) * 255);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const world = buildWorld();
const voxelGeo = new THREE.BoxGeometry(1, 1, 1);
const leafMat = new THREE.MeshStandardMaterial({ map: voxelTexture(11, 0.8, 1, 0.2), roughness: 0.85 });
const trunkMat = new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 0.95 });
const terrainMat = new THREE.MeshStandardMaterial({ map: voxelTexture(12, 0.86, 1, 0.08), roughness: 0.95 });

function instanced(cells, material, kind, host) {
  const mesh = new THREE.InstancedMesh(voxelGeo, material, cells.length);
  const m = new THREE.Matrix4();
  cells.forEach((c, i) => {
    m.makeTranslation(c.x, c.y, c.z);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData = { kind, host, cells };
  return mesh;
}

const tmpColor = new THREE.Color();
function paintCells(mesh, colorOf) {
  mesh.userData.cells.forEach((c, i) => mesh.setColorAt(i, colorOf(c, tmpColor)));
  mesh.instanceColor.needsUpdate = true;
}

const treeGroup = new THREE.Group();     // cây chính: có thể rung lắc
const staticGroup = new THREE.Group();   // đảo + cây nhỏ
scene.add(treeGroup, staticGroup);

const mainLeaves = instanced(world.mainCells.filter((c) => c.kind === 'leaf'), leafMat, 'leaf', 'main');
const mainTrunk = instanced(world.mainCells.filter((c) => c.kind === 'trunk'), trunkMat, 'trunk', 'main');
const miniLeaves = instanced(world.miniCells.filter((c) => c.kind === 'leaf'), leafMat, 'leaf', 'static');
const miniTrunk = instanced(world.miniCells.filter((c) => c.kind === 'trunk'), trunkMat, 'trunk', 'static');
const terrain = instanced(world.terrainCells, terrainMat, 'ground', 'static');
treeGroup.add(mainLeaves, mainTrunk);
staticGroup.add(miniLeaves, miniTrunk, terrain);

const trunkColor = (c, out) => out.set(TRUNK_COLORS[c.tone]);
paintCells(mainTrunk, trunkColor);
paintCells(miniTrunk, trunkColor);
paintCells(terrain, (c, out) => {
  const pal = c.kind === 'snow' ? SNOW_COLORS : c.kind === 'dirt' ? DIRT_COLORS : STONE_COLORS;
  return out.set(pal[c.tone]).offsetHSL(0, 0, c.j * 0.015);
});

function paintLeaves() {
  const pal = TREE_THEMES[settings.theme].leaves;
  const fn = (c, out) => {
    if (settings.snowCaps && c.cap) return out.set(SNOW_COLORS[c.j > 0 ? 0 : 1]);
    return out.set(pal[c.tone]).offsetHSL(0, 0, c.j * 0.025);
  };
  paintCells(mainLeaves, fn);
  paintCells(miniLeaves, fn);
}

// =====================================================================
// Đỉnh cây
// =====================================================================
const topperGroup = new THREE.Group();
topperGroup.position.set(0, world.treeTop + 2.4, 0);
treeGroup.add(topperGroup);
const topperMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3, emissiveIntensity: 1.25 });
const topperLight = new THREE.PointLight('#ffd23f', 60, 16, 2);
topperLight.position.y = -1;
topperGroup.add(topperLight);
let topperMesh = null;
let topperSpin = 0;
let topperHover = false;
let nameHover = false;
let namePulse = 0;

function buildTopper() {
  if (topperMesh) {
    topperGroup.remove(topperMesh);
    topperMesh.geometry.dispose();
  }
  const def = TOPPERS[settings.topper] ?? TOPPERS.star;
  const S = 0.42;
  const cubes = [];
  def.pattern.forEach((row, ri) => [...row].forEach((ch, ci) => {
    if (ch !== '.') cubes.push([(ci - 4) * S, (4 - ri) * S]);
  }));
  topperMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(S, S, S * 1.7), topperMat, cubes.length);
  const m = new THREE.Matrix4();
  cubes.forEach(([x, y], i) => topperMesh.setMatrixAt(i, m.makeTranslation(x, y, 0)));
  topperMesh.frustumCulled = false;
  topperMesh.castShadow = true;
  topperMesh.userData.kind = 'topper';
  topperMat.color.set(def.color);
  topperMat.emissive.set(def.color);
  topperLight.color.set(def.color);
  topperGroup.add(topperMesh);
}

// =====================================================================
// Bảng tên "Lig" treo trước cây
// =====================================================================
const NAME_TEXT = 'Lig';
const NAME_FONT = {
  L: ['#..', '#..', '#..', '#..', '###'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  G: ['.###', '#...', '#.##', '#..#', '.###'],
};
const nameBlockers = []; // vùng không cho đặt đồ trang trí đè lên bảng

const nameTag = (() => {
  const group = new THREE.Group();
  const PX = 0.22;
  const glyphs = [...NAME_TEXT.toUpperCase()].map((ch) => NAME_FONT[ch]).filter(Boolean);
  const cols = glyphs.reduce((s, g) => s + g[0].length, 0) + glyphs.length - 1;
  const textW = cols * PX;
  const boardW = textW + 0.9;
  const boardH = 5 * PX + 0.7;

  // Ván gỗ + viền tối
  const wood = new THREE.MeshStandardMaterial({ map: barkTexture(), color: '#a0683a', roughness: 0.9 });
  const frame = new THREE.MeshStandardMaterial({ color: '#4a2c14', roughness: 0.9 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, 0.2), wood);
  const back = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.24, boardH + 0.24, 0.14), frame);
  back.position.z = -0.06;
  group.add(back, board);

  // Dây treo
  for (const sx of [-1, 1]) {
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), frame);
    rope.position.set(sx * (boardW / 2 - 0.35), boardH / 2 + 0.35, -0.05);
    group.add(rope);
  }

  // Chữ phát sáng
  const letterMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb627', emissiveIntensity: 1.6, roughness: 0.4 });
  const cubes = [];
  let cx = 0;
  for (const g of glyphs) {
    g.forEach((row, ri) => [...row].forEach((ch, ci) => {
      if (ch === '#') cubes.push([(cx + ci) * PX - textW / 2 + PX / 2, (2 - ri) * PX]);
    }));
    cx += g[0].length + 1;
  }
  const letters = new THREE.InstancedMesh(new THREE.BoxGeometry(PX, PX, 0.12), letterMat, cubes.length);
  const m = new THREE.Matrix4();
  cubes.forEach(([x, y], i) => letters.setMatrixAt(i, m.makeTranslation(x, y, 0.13)));
  letters.frustumCulled = false;
  group.add(letters);

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.userData.kind = 'nametag';
    }
  });

  // Đặt bảng sát mặt trước (+z) của tầng tán dưới cùng
  const y = 7;
  let front = 0;
  for (let x = -2; x <= 2; x++) {
    for (let yy = y - 1; yy <= y + 1; yy++) {
      for (let z = 12; z >= 0; z--) {
        if (world.mainMap.has(cellKey(x, yy, z))) { front = Math.max(front, z); break; }
      }
    }
  }
  group.position.set(0, y, front + 0.62);
  treeGroup.add(group);

  nameBlockers.push(new THREE.Box3(
    new THREE.Vector3(-boardW / 2 - 0.6, y - boardH / 2 - 0.6, front),
    new THREE.Vector3(boardW / 2 + 0.6, y + boardH / 2 + 1.0, front + 2.2),
  ));
  return { group, letterMat };
})();

// =====================================================================
// Đồ trang trí
// =====================================================================
const mainDecoGroup = new THREE.Group();
const staticDecoGroup = new THREE.Group();
treeGroup.add(mainDecoGroup);
staticGroup.add(staticDecoGroup);

const HALF = { ornament: 0.36, light: 0.21, cane: 0.1, bow: 0.07 };
const GHOST_SIZE = { ornament: [0.72, 0.72, 0.72], light: [0.34, 0.42, 0.34], cane: [0.5, 1.2, 0.5], bow: [0.9, 0.8, 0.9], gift: [1.3, 1.1, 1.3] };

const G = {
  ornament: new THREE.BoxGeometry(0.72, 0.72, 0.72),
  cap: new THREE.BoxGeometry(0.3, 0.16, 0.3),
  shine: new THREE.BoxGeometry(0.14, 0.14, 0.14),
  bulb: new THREE.BoxGeometry(0.34, 0.42, 0.34),
  socket: new THREE.BoxGeometry(0.26, 0.14, 0.26),
  canePix: new THREE.BoxGeometry(0.2, 0.2, 0.2),
  bowPix: new THREE.BoxGeometry(0.18, 0.18, 0.14),
  bowTop: new THREE.BoxGeometry(0.26, 0.26, 0.26),
};

const M = {
  gold: new THREE.MeshStandardMaterial({ color: '#e8b730', metalness: 0.85, roughness: 0.3, envMap, envMapIntensity: 1 }),
  shine: new THREE.MeshBasicMaterial(),
  socket: new THREE.MeshStandardMaterial({ color: '#1d3b22', roughness: 0.6 }),
};
M.shine.color.setRGB(1.6, 1.6, 1.6);

const matCache = new Map();
function cachedMat(kind, hex) {
  const k = `${kind}|${hex}`;
  if (!matCache.has(k)) {
    let mat;
    if (kind === 'ornament') {
      mat = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.3, roughness: 0.25, envMap, envMapIntensity: 0.55, emissive: hex, emissiveIntensity: 0.18 });
    } else {
      mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, envMap, envMapIntensity: 0.4 });
    }
    matCache.set(k, mat);
  }
  return matCache.get(k);
}

function faceQuat(n) {
  const z = n.clone();
  const up = Math.abs(z.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const x = new THREE.Vector3().crossVectors(up, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function basePos(d, out = new THREE.Vector3()) {
  if (d.type === 'gift') return out.set(d.cell[0], d.cell[1] + 0.5, d.cell[2]);
  const h = 0.5 + HALF[d.type];
  return out.set(d.cell[0] + d.n[0] * h, d.cell[1] + d.n[1] * h, d.cell[2] + d.n[2] * h);
}

function lighter(hex, amt) {
  return '#' + new THREE.Color(hex).offsetHSL(0, 0, amt).getHexString();
}

function buildPixels(group, pixels, geo, size) {
  for (const [u, v, hex] of pixels) {
    const m = new THREE.Mesh(geo, cachedMat('flat', hex));
    m.position.set(u * size, v * size, 0);
    group.add(m);
  }
}

function makeDecoObject(d) {
  const g = new THREE.Group();
  const n = new THREE.Vector3(...d.n);
  const ud = { deco: d, base: basePos(d), anim: { scale: 0, target: 1, delay: 0, wob: 0, hop: 0, spin: 0, hover: false } };

  switch (d.type) {
    case 'ornament': {
      const body = new THREE.Mesh(G.ornament, cachedMat('ornament', d.color));
      const cap = new THREE.Mesh(G.cap, M.gold);
      cap.position.y = 0.44;
      const front = Math.abs(n.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : n.clone();
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), front).normalize();
      const shine = new THREE.Mesh(G.shine, M.shine);
      shine.position.copy(front).multiplyScalar(0.37).addScaledVector(side, -0.15).add(new THREE.Vector3(0, 0.15, 0));
      g.add(body, cap, shine);
      ud.body = body;
      break;
    }
    case 'light': {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.3 });
      const bulb = new THREE.Mesh(G.bulb, mat);
      const socket = new THREE.Mesh(G.socket, M.socket);
      socket.position.y = 0.27;
      g.add(bulb, socket);
      ud.bulbMat = mat;
      break;
    }
    case 'cane': {
      const body = new THREE.Group();
      const red = d.color;
      const pix = [[0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [1, 3], [2, 3], [3, 2]];
      buildPixels(body, pix.map(([u, v], i) => [u - 1, v, i % 2 ? '#f4f4f4' : red]), G.canePix, 0.2);
      body.quaternion.copy(faceQuat(n));
      g.add(body);
      ud.body = body;
      break;
    }
    case 'bow': {
      const body = new THREE.Group();
      const c = d.color;
      const knot = lighter(c, 0.12);
      const pix = [
        [-2, 1, c], [-2, 0, c], [-2, -1, c], [-1, 0, c], [1, 0, c], [2, 1, c], [2, 0, c], [2, -1, c],
        [0, 0, knot], [-1, -1, c], [-1, -2, c], [1, -1, c], [1, -2, c],
      ];
      buildPixels(body, pix, G.bowPix, 0.18);
      body.quaternion.copy(faceQuat(n));
      g.add(body);
      ud.body = body;
      break;
    }
    case 'gift': {
      const [w, h, dd] = d.size;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), cachedMat('flat', d.color));
      body.position.y = h / 2;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.2, dd + 0.12), cachedMat('flat', lighter(d.color, -0.05)));
      lid.position.y = h - 0.05;
      const rm = cachedMat('flat', d.ribbon);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.06, dd + 0.16), rm);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.06, 0.24), rm);
      r1.position.y = r2.position.y = (h + 0.06) / 2;
      const b1 = new THREE.Mesh(G.bowTop, rm);
      const b2 = new THREE.Mesh(G.bowTop, rm);
      b1.position.set(-0.2, h + 0.17, 0);
      b2.position.set(0.2, h + 0.17, 0);
      b1.rotation.z = Math.PI / 4;
      b2.rotation.z = Math.PI / 4;
      g.add(body, lid, r1, r2, b1, b2);
      g.rotation.y = (d.rot ?? 0) * (Math.PI / 2);
      ud.ownsGeometry = true;
      break;
    }
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  g.position.copy(ud.base);
  g.scale.setScalar(0.0001);
  g.userData = ud;
  return g;
}

const decos = [];     // Group đang hiển thị
const dying = [];     // Group đang thu nhỏ để xoá
const occ = new Map();// ô trống cạnh lá -> Group
const lights = [];    // { g, mat, phase, speed, flicker, h }
let nextId = 1;

const slotOf = (d) => cellKey(d.cell[0] + d.n[0], d.cell[1] + d.n[1], d.cell[2] + d.n[2]);

function checkSlot(d) {
  const k = slotOf(d);
  if (world.solid.has(k)) return { ...d, valid: false, reason: 'Vị trí bị che khuất' };
  if (occ.has(k)) return { ...d, valid: false, reason: 'Ở đây đã có đồ' };
  if (d.type === 'gift') {
    if (Math.hypot(d.cell[0], d.cell[2]) < 2.2) return { ...d, valid: false, reason: 'Quá sát thân cây' };
    for (const g of decos) {
      const o = g.userData.deco;
      if (o.type === 'gift' && Math.hypot(o.cell[0] - d.cell[0], o.cell[2] - d.cell[2]) < 1.8) {
        return { ...d, valid: false, reason: 'Quá sát hộp quà khác' };
      }
    }
  }
  if (d.host === 'main') {
    const at = basePos(d);
    if (nameBlockers.some((b) => b.containsPoint(at))) return { ...d, valid: false, reason: 'Chỗ này dành cho bảng tên' };
  }
  return { ...d, valid: true };
}

function addDecoration(d, { delay = 0 } = {}) {
  if (!checkSlot(d).valid) return null;
  d.id = d.id ?? nextId++;
  nextId = Math.max(nextId, d.id + 1);
  const g = makeDecoObject(d);
  g.userData.anim.delay = delay;
  (d.host === 'main' ? mainDecoGroup : staticDecoGroup).add(g);
  decos.push(g);
  occ.set(slotOf(d), g);
  if (d.type === 'light') registerLight(g);
  return g;
}

function removeDecoration(g, { instant = false } = {}) {
  const d = g.userData.deco;
  const i = decos.indexOf(g);
  if (i >= 0) decos.splice(i, 1);
  occ.delete(slotOf(d));
  const li = lights.findIndex((L) => L.g === g);
  if (li >= 0) lights.splice(li, 1);
  g.userData.removing = true;
  g.userData.anim.target = 0;
  g.userData.anim.delay = 0;
  if (instant) disposeDeco(g);
  else dying.push(g);
}

function disposeDeco(g) {
  g.parent?.remove(g);
  if (g.userData.bulbMat) g.userData.bulbMat.dispose();
  if (g.userData.ownsGeometry) g.traverse((o) => o.isMesh && o.geometry !== G.bowTop && o.geometry.dispose());
}

function registerLight(g) {
  const d = g.userData.deco;
  const r = mulberry32(d.id * 7919 + 13);
  const L = {
    g,
    mat: g.userData.bulbMat,
    phase: r() * Math.PI * 2,
    speed: 1.4 + r() * 2.8,
    flicker: r() < 0.12,
    h: THREE.MathUtils.clamp((g.userData.base.y - 4) / 19, 0, 1),
  };
  lights.push(L);
  paintLight(L);
}

function paintLight(L) {
  const pal = LIGHT_PALETTES[settings.lightPalette].colors;
  const c = pal[L.g.userData.deco.ci % pal.length];
  L.mat.emissive.set(c);
  L.mat.color.set(c).multiplyScalar(0.35);
}

// ---------- Bố trí mặc định
function surfaceAt(map, y, theta) {
  const cx = Math.cos(theta);
  const sz = Math.sin(theta);
  for (let r = 11; r >= 0; r -= 0.35) {
    const x = Math.round(r * cx);
    const z = Math.round(r * sz);
    const c = map.get(cellKey(x, y, z));
    if (!c || c.kind !== 'leaf') continue;
    const sx = Math.sign(cx) || 1;
    const szz = Math.sign(sz) || 1;
    const cands = Math.abs(cx) > Math.abs(sz) ? [[sx, 0, 0], [0, 0, szz]] : [[0, 0, szz], [sx, 0, 0]];
    for (const n of cands) {
      if (!map.has(cellKey(x + n[0], y, z + n[2]))) return { cell: [x, y, z], n };
    }
    return null;
  }
  return null;
}

function giftRibbon(color, r) {
  const options = ['#ffd23f', '#f4f4f4', '#e63946', '#3bd16f'].filter((c) => c !== color.toLowerCase());
  return options[Math.floor(r() * options.length)];
}

function giftSize(r) {
  const q = (v) => Math.round(v * 5) / 5; // bội số 0.2 cho đúng chất pixel
  return [q(1 + r() * 0.7), q(0.8 + r() * 0.7), q(1 + r() * 0.7)];
}

function defaultDecorations() {
  const r = mulberry32(99);
  const list = [];
  const map = world.mainMap;

  // Dây đèn xoắn ốc
  const N = 54;
  const turns = 3.6;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const s = surfaceAt(map, Math.round(5 + t * 15.5), t * turns * Math.PI * 2 + 0.3);
    if (s) list.push({ type: 'light', host: 'main', ...s, ci: i });
  }

  const scatter = (type, count, extra) => {
    let made = 0;
    for (let tries = 0; tries < count * 8 && made < count; tries++) {
      const s = surfaceAt(map, 5 + Math.floor(r() * 15), r() * Math.PI * 2);
      if (!s) continue;
      list.push({ type, host: 'main', ...s, ...extra() });
      made++;
    }
  };
  scatter('ornament', 30, () => ({ color: DECO_COLORS[Math.floor(r() * DECO_COLORS.length)] }));
  scatter('cane', 7, () => ({ color: '#e63946' }));
  scatter('bow', 6, () => ({ color: ['#e63946', '#f4c430', '#ff70a6'][Math.floor(r() * 3)] }));

  // Hộp quà quanh gốc
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.4;
    const rad = 3.6 + r() * 3.2;
    const x = Math.round(Math.cos(a) * rad);
    const z = Math.round(Math.sin(a) * rad);
    if (!world.terrainMap.has(cellKey(x, 0, z))) continue;
    const color = ['#e63946', '#3a86ff', '#06d6a0', '#9b5de5', '#f4c430', '#ff70a6', '#d9dde6'][i];
    list.push({ type: 'gift', host: 'static', cell: [x, 0, z], n: [0, 1, 0], color, ribbon: giftRibbon(color, r), size: giftSize(r), rot: Math.floor(r() * 4) });
  }
  return list;
}

function populate(list) {
  list.forEach((d, i) => addDecoration({ ...d }, { delay: 0.15 + i * 0.006 }));
}

function clearDecorations() {
  [...decos].forEach((g) => removeDecoration(g, { instant: true }));
  dying.splice(0).forEach(disposeDeco);
}

// =====================================================================
// Hạt: pháo sáng, confetti, bụi tuyết
// =====================================================================
const MAX_P = 600;
const particles = {
  mesh: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX_P),
  p: new Float32Array(MAX_P * 3),
  v: new Float32Array(MAX_P * 3),
  life: new Float32Array(MAX_P),
  max: new Float32Array(MAX_P),
  size: new Float32Array(MAX_P),
  grav: new Float32Array(MAX_P),
  cursor: 0,
};
particles.mesh.material.color.setRGB(1.7, 1.7, 1.7);
particles.mesh.frustumCulled = false;
{
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_P; i++) {
    particles.mesh.setMatrixAt(i, m);
    particles.mesh.setColorAt(i, tmpColor.set('#ffffff'));
  }
}
scene.add(particles.mesh);

function burst(origin, { count = 30, colors = ['#ffffff'], speed = 4, up = 2, gravity = 9, life = 1.1, size = 0.16 } = {}) {
  const P = particles;
  for (let n = 0; n < count; n++) {
    const i = P.cursor;
    P.cursor = (P.cursor + 1) % MAX_P;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 2 - 1);
    const s = speed * (0.4 + Math.random() * 0.6);
    P.p.set([origin.x, origin.y, origin.z], i * 3);
    P.v.set([Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s * 0.6 + up, Math.sin(ph) * Math.sin(th) * s], i * 3);
    P.life[i] = P.max[i] = life * (0.7 + Math.random() * 0.6);
    P.size[i] = size * (0.6 + Math.random() * 0.8);
    P.grav[i] = gravity;
    P.mesh.setColorAt(i, tmpColor.set(colors[Math.floor(Math.random() * colors.length)]));
  }
  P.mesh.instanceColor.needsUpdate = true;
}

const tmpMat = new THREE.Matrix4();
function updateParticles(dt) {
  const P = particles;
  for (let i = 0; i < MAX_P; i++) {
    if (P.life[i] <= 0) continue;
    P.life[i] -= dt;
    const o = i * 3;
    P.v[o + 1] -= P.grav[i] * dt;
    P.p[o] += P.v[o] * dt;
    P.p[o + 1] += P.v[o + 1] * dt;
    P.p[o + 2] += P.v[o + 2] * dt;
    if (P.p[o + 1] < 0.6 && Math.hypot(P.p[o], P.p[o + 2]) < 15) {
      P.p[o + 1] = 0.6;
      P.v[o + 1] *= -0.25;
      P.v[o] *= 0.6;
      P.v[o + 2] *= 0.6;
    }
    const s = P.life[i] > 0 ? P.size[i] * Math.min(1, (P.life[i] / P.max[i]) * 2.5) : 0;
    tmpMat.makeScale(s, s, s).setPosition(P.p[o], P.p[o + 1], P.p[o + 2]);
    P.mesh.setMatrixAt(i, tmpMat);
  }
  P.mesh.instanceMatrix.needsUpdate = true;
}

// =====================================================================
// Tuyết rơi (hạt vuông như pixel)
// =====================================================================
const SNOW_N = 1600;
const snow = (() => {
  const pos = new Float32Array(SNOW_N * 3);
  const speed = new Float32Array(SNOW_N);
  const phase = new Float32Array(SNOW_N);
  for (let i = 0; i < SNOW_N; i++) {
    pos.set([(Math.random() - 0.5) * 80, -8 + Math.random() * 64, (Math.random() - 0.5) * 80], i * 3);
    speed[i] = 1.2 + Math.random() * 1.8;
    phase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.17, transparent: true, opacity: 0.9, depthWrite: false }));
  points.frustumCulled = false;
  scene.add(points);
  return { points, pos, speed, phase };
})();

function updateSnow(dt, t) {
  if (!snow.points.visible) return;
  const { pos, speed, phase } = snow;
  const k = reducedMotion ? 0.35 : 1;
  for (let i = 0; i < SNOW_N; i++) {
    const o = i * 3;
    pos[o + 1] -= speed[i] * dt * k;
    pos[o] += Math.sin(t * 0.7 + phase[i]) * 0.3 * dt * k;
    if (pos[o + 1] < -8) {
      pos[o + 1] = 56;
      pos[o] = (Math.random() - 0.5) * 80;
      pos[o + 2] = (Math.random() - 0.5) * 80;
    }
  }
  snow.points.geometry.attributes.position.needsUpdate = true;
}

// =====================================================================
// Hiệu ứng đèn
// =====================================================================
let waveStart = -10;
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function updateLights(t) {
  const B = settings.brightness;
  const mode = settings.lightMode;
  let sum = 0;
  for (let i = 0; i < lights.length; i++) {
    const L = lights[i];
    let lv;
    if (mode === 'twinkle') {
      const s = 0.5 + 0.5 * Math.sin(t * L.speed + L.phase);
      // lượng tử hoá thành 4 mức -> nhấp nháy kiểu 8-bit
      lv = s > 0.72 ? 1 : s > 0.45 ? 0.6 : s > 0.2 ? 0.3 : 0.08;
      if (L.flicker && ((t * 0.31 + L.phase) % 3) < 0.45) lv = hash(Math.floor(t * 18) + i) > 0.5 ? 1 : 0.04;
    } else if (mode === 'chase') {
      const p = (((i * 0.16 - t * 1.4) % 1) + 1) % 1;
      lv = p < 0.22 ? 1 : p < 0.34 ? 0.45 : 0.1;
    } else if (mode === 'steady') {
      lv = 0.85;
    } else {
      lv = 0;
    }
    const w = t - waveStart - (1 - L.h) * 1.1;
    if (w > 0 && w < 0.32) lv = 1.4;
    L.mat.emissiveIntensity = lv * 5.5 * B;
    sum += lv;
  }
  const avg = lights.length ? sum / lights.length : 0;
  topperLight.intensity = 25 + 20 * avg * B;
}

// =====================================================================
// Animation đồ trang trí, đỉnh cây, rung cây
// =====================================================================
const shake = { amp: 0, dir: 0 };
const tmpV = new THREE.Vector3();

function animateDeco(g, dt, t) {
  const a = g.userData.anim;
  const d = g.userData.deco;
  if (a.delay > 0) {
    a.delay -= dt;
    return;
  }
  const target = a.target * (a.hover ? 1.15 : 1);
  a.scale += (target - a.scale) * Math.min(1, dt * (a.scale < 0.5 && a.target > 0 ? 9 : 14));
  // nảy nhẹ khi vừa xuất hiện
  const pop = a.target > 0 && a.scale < 0.98 ? Math.sin(a.scale * Math.PI) * 0.18 : 0;
  g.scale.setScalar(Math.max(0.0001, a.scale + pop));

  a.wob *= Math.pow(0.03, dt);
  let rotZ = Math.sin(t * 22) * a.wob;
  if (d.type === 'ornament') rotZ += Math.sin(t * 1.3 + d.id) * 0.05;

  let y = 0;
  if (a.hop > 0) {
    a.hop = Math.max(0, a.hop - dt * 1.5);
    y = Math.sin((1 - a.hop) * Math.PI) * 1.4;
    g.rotation.y = ((d.rot ?? 0) + (1 - a.hop)) * (Math.PI / 2);
  }
  if (d.type === 'gift') g.rotation.z = rotZ * 0.3;
  else g.rotation.z = rotZ;

  if (a.spin > 0 && g.userData.body) {
    a.spin = Math.max(0, a.spin - dt * 1.4);
    const e = 1 - Math.pow(a.spin, 3);
    g.userData.body.quaternion.copy(faceQuat(tmpV.set(...d.n))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), e * Math.PI * 2));
  }

  g.position.copy(g.userData.base);
  g.position.y += y;
}

function updateDecos(dt, t) {
  for (const g of decos) animateDeco(g, dt, t);
  for (let i = dying.length - 1; i >= 0; i--) {
    const g = dying[i];
    animateDeco(g, dt, t);
    if (g.userData.anim.scale < 0.02) {
      disposeDeco(g);
      dying.splice(i, 1);
    }
  }

  topperSpin *= Math.pow(0.15, dt);
  topperGroup.rotation.y += dt * (reducedMotion ? 0.2 : 0.6 + topperSpin);
  topperMat.emissiveIntensity = 1.25 * (topperHover ? 1.5 : 1) * (0.9 + 0.1 * Math.sin(t * 3));
  namePulse = Math.max(0, namePulse - dt * 0.8);
  nameTag.letterMat.emissiveIntensity = (1.6 + 0.35 * Math.sin(t * 2.2)) * (nameHover ? 1.4 : 1) + namePulse * 3;

  shake.amp *= Math.pow(0.02, dt);
  treeGroup.rotation.x = Math.sin(t * 16) * shake.amp * Math.cos(shake.dir);
  treeGroup.rotation.z = Math.sin(t * 16) * shake.amp * Math.sin(shake.dir);
}

// =====================================================================
// Tương tác chuột
// =====================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pointerPx = { x: 0, y: 0 };
let pointerInside = false;
let pointerDown = null;
let dragging = false;
let hovered = null;

const pickables = [mainDecoGroup, staticDecoGroup, topperGroup, nameTag.group, mainLeaves, miniLeaves, mainTrunk, miniTrunk, terrain];

function pick() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickables, true);
  for (const h of hits) {
    let o = h.object;
    let root = null;
    while (o) {
      if (o.userData?.deco) { root = o; break; }
      o = o.parent;
    }
    if (root) {
      if (root.userData.removing) continue;
      return { kind: 'deco', root, hit: h };
    }
    const kind = h.object.userData?.kind;
    if (kind) return { kind, hit: h, mesh: h.object };
  }
  return null;
}

const roundN = (n) => [Math.round(n.x), Math.round(n.y), Math.round(n.z)];

function placementFor(p) {
  if (!p) return null;
  const item = settings.item;
  if (p.kind === 'deco') return { valid: false, reason: 'Ở đây đã có đồ' };
  if (p.kind === 'leaf') {
    if (item === 'gift') return { valid: false, reason: 'Hộp quà đặt trên mặt tuyết' };
    const c = p.mesh.userData.cells[p.hit.instanceId];
    return checkSlot({ type: item, host: p.mesh.userData.host, cell: [c.x, c.y, c.z], n: roundN(p.hit.face.normal) });
  }
  if (p.kind === 'ground') {
    if (item !== 'gift') return { valid: false, reason: 'Hãy treo lên cành cây' };
    const c = p.mesh.userData.cells[p.hit.instanceId];
    if (Math.round(p.hit.face.normal.y) !== 1) return { valid: false, reason: 'Đặt lên mặt trên của tuyết' };
    return checkSlot({ type: 'gift', host: 'static', cell: [c.x, c.y, c.z], n: [0, 1, 0] });
  }
  return { valid: false, reason: 'Không đặt được ở đây' };
}

// Bóng xem trước khi đặt đồ
const ghostMat = new THREE.MeshBasicMaterial({ color: '#7cffb2', transparent: true, opacity: 0.35, depthWrite: false });
const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMat);
const ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#7cffb2' }));
ghost.add(ghostEdges);
ghost.visible = false;
scene.add(ghost);

function showGhost(pl) {
  if (!pl?.cell) { ghost.visible = false; return; }
  const parent = pl.host === 'main' ? mainDecoGroup : staticDecoGroup;
  const pos = parent.localToWorld(basePos(pl, new THREE.Vector3()));
  const s = GHOST_SIZE[pl.type];
  if (pl.type === 'gift') pos.y += s[1] / 2;
  ghost.position.copy(pos);
  ghost.scale.set(...s);
  const c = pl.valid ? '#7cffb2' : '#ff5b6e';
  ghostMat.color.set(c);
  ghostEdges.material.color.set(c);
  ghost.visible = true;
}

function setHovered(g) {
  if (hovered === g) return;
  if (hovered) hovered.userData.anim.hover = false;
  hovered = g;
  if (g) g.userData.anim.hover = true;
}

function updateHover() {
  if (!pointerInside || dragging) {
    ui.tooltip(null);
    ghost.visible = false;
    setHovered(null);
    topperHover = false;
    return;
  }
  const p = pick();
  let tip = null;
  let tone = '';
  let cursor = 'grab';
  let hov = null;
  topperHover = false;
  nameHover = false;
  ghost.visible = false;

  if (settings.tool === 'view') {
    if (p?.kind === 'deco') {
      hov = p.root;
      const it = ITEMS[p.root.userData.deco.type];
      tip = `${it.name} · ${it.hint}`;
      cursor = 'pointer';
    } else if (p?.kind === 'topper') {
      topperHover = true;
      tip = `${TOPPERS[settings.topper].name} · click để bắn pháo sáng`;
      cursor = 'pointer';
    } else if (p?.kind === 'leaf') {
      tip = p.mesh.userData.host === 'main' ? 'Cành thông · click để rung cây' : 'Cây nhỏ · click để rũ tuyết';
      cursor = 'pointer';
    } else if (p?.kind === 'nametag') {
      tip = "Noel tree's Lig ✦";
      cursor = 'pointer';
      nameHover = true;
    }
  } else if (settings.tool === 'place') {
    const pl = placementFor(p);
    if (pl) {
      showGhost(pl);
      tip = pl.valid ? `Đặt ${ITEMS[settings.item].name.toLowerCase()}` : pl.reason;
      tone = pl.valid ? 'ok' : 'bad';
      cursor = pl.valid ? 'crosshair' : 'not-allowed';
    }
  } else if (settings.tool === 'erase') {
    if (p?.kind === 'deco') {
      hov = p.root;
      tip = `Gỡ ${ITEMS[p.root.userData.deco.type].name.toLowerCase()}`;
      tone = 'bad';
      cursor = 'pointer';
    }
  }
  setHovered(hov);
  canvas.style.cursor = cursor;
  ui.tooltip(tip, pointerPx.x, pointerPx.y, tone);
}

function worldPosOf(g) {
  return g.getWorldPosition(new THREE.Vector3());
}

function interact(p) {
  if (!p) return;
  if (p.kind === 'deco') {
    const g = p.root;
    const d = g.userData.deco;
    const a = g.userData.anim;
    const at = worldPosOf(g);
    switch (d.type) {
      case 'ornament': {
        const i = DECO_COLORS.indexOf(d.color.toLowerCase());
        d.color = DECO_COLORS[(i + 1) % DECO_COLORS.length];
        g.userData.body.material = cachedMat('ornament', d.color);
        a.wob = 0.4;
        burst(at, { count: 14, colors: [d.color, '#ffffff'], speed: 2.5, up: 1.5, size: 0.12, life: 0.7 });
        sfx.blip();
        break;
      }
      case 'light': {
        d.ci = (d.ci ?? 0) + 1;
        const L = lights.find((x) => x.g === g);
        if (L) paintLight(L);
        a.wob = 0.35;
        burst(at, { count: 12, colors: [L ? `#${L.mat.emissive.getHexString()}` : '#ffffff'], speed: 2, up: 1, size: 0.1, life: 0.6 });
        sfx.blip();
        break;
      }
      case 'cane':
        a.spin = 1;
        sfx.spin();
        break;
      case 'bow':
        a.wob = 0.6;
        sfx.spin();
        break;
      case 'gift':
        a.hop = 1;
        burst(at.add(new THREE.Vector3(0, d.size[1] + 0.3, 0)), {
          count: 70, colors: [d.color, d.ribbon, '#ffd23f', '#ffffff', '#ff70a6', '#3bc6ff'], speed: 5, up: 6, gravity: 12, life: 1.6, size: 0.17,
        });
        sfx.chime();
        break;
    }
    save();
  } else if (p.kind === 'nametag') {
    const at = nameTag.group.getWorldPosition(new THREE.Vector3());
    at.z += 0.4;
    burst(at, { count: 80, colors: ['#ffd23f', '#ffb627', '#ffffff', '#ff4d6d'], speed: 6, up: 3, gravity: 7, life: 1.5, size: 0.17 });
    namePulse = 1;
    sfx.sparkle();
  } else if (p.kind === 'topper') {
    waveStart = clock.elapsedTime;
    topperSpin = 9;
    const at = topperGroup.getWorldPosition(new THREE.Vector3());
    burst(at, { count: 110, colors: [TOPPERS[settings.topper].color, '#ffffff', ...LIGHT_PALETTES[settings.lightPalette].colors], speed: 9, up: 3, gravity: 6, life: 1.8, size: 0.2 });
    sfx.sparkle();
  } else if (p.kind === 'leaf') {
    if (p.mesh.userData.host === 'main') {
      shake.amp = 0.045;
      shake.dir = Math.random() * Math.PI * 2;
    }
    burst(p.hit.point, { count: 34, colors: ['#ffffff', '#dfe9f8'], speed: 2.5, up: 1.5, gravity: 5, life: 1.4, size: 0.14 });
    sfx.shake();
  } else if (p.kind === 'ground') {
    burst(p.hit.point, { count: 16, colors: ['#ffffff', '#cad9ee'], speed: 1.8, up: 2.5, gravity: 9, life: 0.8, size: 0.12 });
    sfx.click();
  }
}

function handleClick() {
  const p = pick();
  if (settings.tool === 'view') {
    interact(p);
  } else if (settings.tool === 'place') {
    const pl = placementFor(p);
    if (!pl?.valid) { sfx.deny(); return; }
    const d = { type: settings.item, host: pl.host, cell: pl.cell, n: pl.n, color: settings.color };
    if (d.type === 'light') d.ci = Math.floor(Math.random() * 12);
    if (d.type === 'gift') {
      const r = mulberry32(Date.now() & 0xffff);
      d.size = giftSize(r);
      d.ribbon = giftRibbon(d.color, r);
      d.rot = Math.floor(r() * 4);
    }
    const g = addDecoration(d);
    if (g) {
      burst(g.parent.localToWorld(g.userData.base.clone()), { count: 12, colors: ['#7cffb2', '#ffffff'], speed: 2, up: 1.5, size: 0.1, life: 0.6 });
      sfx.place();
      afterChange();
    }
  } else if (settings.tool === 'erase') {
    if (p?.kind !== 'deco') { sfx.deny(); return; }
    const g = p.root;
    burst(worldPosOf(g), { count: 18, colors: ['#8a90a8', '#ffffff', g.userData.deco.color ?? '#ffd23f'], speed: 3, up: 2, size: 0.12, life: 0.8 });
    removeDecoration(g);
    sfx.erase();
    afterChange();
  }
  updateHover();
}

canvas.addEventListener('pointermove', (e) => {
  pointerInside = true;
  pointerPx.x = e.clientX;
  pointerPx.y = e.clientY;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (pointerDown && Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) {
    dragging = true;
    canvas.style.cursor = 'grabbing';
  }
});
canvas.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
  dragging = false;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
canvas.addEventListener('pointerup', (e) => {
  if (pointerDown && !dragging && e.button === 0) {
    pointerInside = true;
    const warm = () => { for (let i = 0; i < 80; i++) updateDecos(0.05, i * 0.05); treeGroup.updateMatrixWorld(true); scene.updateMatrixWorld(true); };
    warm();
    handleClick();
  }
  pointerDown = null;
  dragging = false;
});
canvas.addEventListener('pointerleave', () => {
  pointerInside = false;
  ui.tooltip(null);
});

// Tạm dừng tự xoay khi người dùng đang kéo, rồi tiếp tục sau 3 giây.
let resumeAt = 0;
let userOrbiting = false;
controls.addEventListener('start', () => {
  userOrbiting = true;
  controls.autoRotate = false;
});
controls.addEventListener('end', () => {
  userOrbiting = false;
  resumeAt = clock.elapsedTime + 3;
});

// =====================================================================
// Cài đặt, lưu trữ, UI
// =====================================================================
function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY));
  } catch {
    return null;
  }
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const { tool, ...s } = settings;
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, settings: s, decorations: decos.map((g) => g.userData.deco) }));
    } catch {
      /* bộ nhớ đầy hoặc bị chặn: bỏ qua */
    }
  }, 300);
}

function afterChange() {
  const counts = {};
  for (const g of decos) counts[g.userData.deco.type] = (counts[g.userData.deco.type] || 0) + 1;
  ui.setStats(counts);
  save();
}

function applyPixel() {
  const ratio = PIXEL_MODES[settings.pixel]?.ratio ?? Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  canvas.classList.toggle('pixelated', settings.pixel !== 'sharp');
  resize();
}

function applySetting(key) {
  switch (key) {
    case 'theme':
    case 'snowCaps':
      paintLeaves();
      break;
    case 'lightPalette':
      lights.forEach(paintLight);
      break;
    case 'topper':
      buildTopper();
      break;
    case 'snow':
      snow.points.visible = settings.snow;
      break;
    case 'autoRotate':
      controls.autoRotate = settings.autoRotate;
      break;
    case 'music':
      if (settings.music) music.start();
      else music.stop();
      break;
    case 'sound':
      sfx.enabled = settings.sound;
      break;
    case 'pixel':
      applyPixel();
      break;
    case 'glow':
      bloom.strength = settings.glow;
      break;
    case 'tool':
      ghost.visible = false;
      break;
  }
}

function setSetting(key, value) {
  if (settings[key] === value && key !== 'tool') return;
  settings[key] = value;
  applySetting(key);
  ui.sync();
  updateHover();
  if (key !== 'tool' && key !== 'brightness' && key !== 'glow') sfx.click();
  save();
}

function screenshot() {
  ghost.visible = false;
  ui.tooltip(null);
  composer.render();
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `pixel-pine-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
  ui.toast('Đã lưu ảnh chụp');
  sfx.blip();
}

function reset() {
  try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
  Object.assign(settings, DEFAULT_SETTINGS);
  clearDecorations();
  nextId = 1;
  populate(defaultDecorations());
  ['theme', 'lightPalette', 'topper', 'snow', 'autoRotate', 'sound', 'music', 'pixel', 'glow', 'tool'].forEach(applySetting);
  ui.sync();
  afterChange();
  ui.toast('Đã khôi phục cây mặc định');
}

const ui = initUI(settings, setSetting, { screenshot, reset });

window.addEventListener('keydown', (e) => {
  if ((e.target instanceof Element && e.target.closest('input, textarea, select')) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === '1') setSetting('tool', 'view');
  else if (k === '2') setSetting('tool', 'place');
  else if (k === '3') setSetting('tool', 'erase');
  else if (k === 'escape') setSetting('tool', 'view');
  else if (k === 'r') setSetting('autoRotate', !settings.autoRotate);
  else if (k === 's') setSetting('snow', !settings.snow);
  else if (k === 'm') setSetting('music', !settings.music);
  else if (k === 'p') screenshot();
  else return;
  e.preventDefault();
});

// =====================================================================
// Khởi động & vòng lặp
// =====================================================================
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
}
window.addEventListener('resize', resize);

paintLeaves();
buildTopper();
snow.points.visible = settings.snow;
applyPixel();

const savedDecos = Array.isArray(saved?.decorations) ? saved.decorations.filter((d) => d && ITEMS[d.type] && Array.isArray(d.cell) && Array.isArray(d.n)) : null;
populate(savedDecos?.length ? savedDecos : defaultDecorations());
if (settings.music) setTimeout(() => ui.toast('♪ Click vào trang để phát nhạc nền'), 1500);
afterChange();

const clock = new THREE.Clock();
let first = true;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (settings.autoRotate && !userOrbiting && !controls.autoRotate && t > resumeAt) controls.autoRotate = true;
  controls.update();

  updateSnow(dt, t);
  updateLights(t);
  updateDecos(dt, t);
  updateParticles(dt);
  if (pointerInside) updateHover();

  composer.render();

  if (first) {
    first = false;
    ui.hideLoader();
  }
});
