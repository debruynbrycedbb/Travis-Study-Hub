/* Travis Study Hub — the atlas: four continents (one per study year) drawn as dark
   terrain with glowing dotted contour lines. Loaded on demand by views-home.js. */
import * as THREE from 'three';

/* ---------- Seeded noise ---------- */
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry(20260401);
const perm = new Uint8Array(512);
(function () {
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
})();
const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y);
  const xf = x - X, yf = y - Y;
  const xi = X & 255, yi = Y & 255;
  const g = (h, dx, dy) => { const v = G[h & 7]; return v[0] * dx + v[1] * dy; };
  const aa = g(perm[xi + perm[yi]], xf, yf);
  const ba = g(perm[xi + 1 + perm[yi]], xf - 1, yf);
  const ab = g(perm[xi + perm[yi + 1]], xf, yf - 1);
  const bb = g(perm[xi + 1 + perm[yi + 1]], xf - 1, yf - 1);
  const u = fade(xf), v = fade(yf);
  return (aa + u * (ba - aa)) + v * ((ab + u * (bb - ab)) - (aa + u * (ba - aa)));
}
function fbm(x, y, oct) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < (oct || 4); i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- The world ---------- */
const WORLD_W = 210, WORLD_D = 150;
// One continent per year. Each year sits a little higher than the last.
const CONTINENTS = [
  { year: 1, x: -68, z: 22, r: 24, h: 7.5, seed: 3.1, lobes: [[0.75, -0.35, 0.62], [-0.45, 0.6, 0.55]] },
  { year: 2, x: -22, z: -28, r: 25, h: 9.5, seed: 11.7, lobes: [[-0.7, 0.45, 0.58], [0.6, 0.5, 0.5]] },
  { year: 3, x: 25, z: 25, r: 24, h: 11.5, seed: 23.3, lobes: [[0.7, 0.4, 0.6], [-0.55, -0.6, 0.52]] },
  { year: 4, x: 70, z: -24, r: 24, h: 13.5, seed: 37.9, lobes: [[-0.6, -0.55, 0.6], [0.55, 0.65, 0.5]] }
];

function sample(x, z) {
  let best = -9, cid = 0, mBest = 0;
  for (let k = 0; k < CONTINENTS.length; k++) {
    const c = CONTINENTS[k];
    const wx = x - c.x + 13 * fbm(x * 0.025 + c.seed, z * 0.025, 3);
    const wz = z - c.z + 13 * fbm(x * 0.025, z * 0.025 + c.seed + 5.3, 3);
    // Main body plus two lobes, so no continent is a plain disc.
    let d = Math.sqrt(wx * wx + wz * wz) / c.r;
    for (const [lx, lz, lr] of c.lobes) {
      const ex = wx - lx * c.r, ez = wz - lz * c.r;
      d = Math.min(d, Math.sqrt(ex * ex + ez * ez) / (c.r * lr));
    }
    d += 0.16 * fbm(x * 0.075 + c.seed * 3, z * 0.075 - c.seed, 3) + 0.05 * noise(x * 0.32 + c.seed, z * 0.32);
    const mask = smooth(1.0, 0.86, d);
    const apron = smooth(1.12, 0.96, d) * 0.9;
    const top = c.h + 4.6 * fbm(x * 0.045 + c.seed, z * 0.045 - c.seed, 4) + 1.2 * fbm(x * 0.13 - c.seed, z * 0.13, 2);
    const h = mask * top + apron * (1 - mask);
    if (h > best) { best = h; cid = mask > 0.35 ? k + 1 : 0; mBest = mask; }
  }
  const sea = -0.7 + 0.45 * fbm(x * 0.05 + 40, z * 0.05 + 40, 3);
  return { h: Math.max(best, sea), cid, mask: mBest };
}

/* ---------- Build height grid, mesh and dot clouds ---------- */
function build(step) {
  const cols = Math.round(WORLD_W / step) + 1, rows = Math.round(WORLD_D / step) + 1;
  const H = new Float32Array(cols * rows), C = new Uint8Array(cols * rows);
  const x0 = -WORLD_W / 2, z0 = -WORLD_D / 2;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const s = sample(x0 + i * step, z0 + j * step);
    H[j * cols + i] = s.h; C[j * cols + i] = s.cid;
  }
  // Real centre, size and top height of each continent (the noise moves them around).
  CONTINENTS.forEach((c, k) => {
    let sx = 0, sz = 0, sh = 0, n = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (C[j * cols + i] !== k + 1) continue;
      sx += x0 + i * step; sz += z0 + j * step; sh += H[j * cols + i]; n++;
    }
    c.cx = sx / n; c.cz = sz / n; c.top = sh / n;
    let maxR = 0;
    for (let j = 0; j < rows; j += 2) for (let i = 0; i < cols; i += 2) {
      if (C[j * cols + i] === k + 1) maxR = Math.max(maxR, Math.hypot(x0 + i * step - c.cx, z0 + j * step - c.cz));
    }
    c.reach = maxR;
  });
  const hAt = (x, z) => {
    const fi = clamp((x - x0) / step, 0, cols - 1.001), fj = clamp((z - z0) / step, 0, rows - 1.001);
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = H[j * cols + i], b = H[j * cols + i + 1], c = H[(j + 1) * cols + i], d = H[(j + 1) * cols + i + 1];
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  };
  const cAt = (x, z) => {
    const i = Math.round(clamp((x - x0) / step, 0, cols - 1)), j = Math.round(clamp((z - z0) / step, 0, rows - 1));
    return C[j * cols + i];
  };

  // Terrain mesh
  const geo = new THREE.PlaneGeometry(WORLD_W, WORLD_D, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cidAttr = new Float32Array(pos.count);
  for (let v = 0; v < pos.count; v++) {
    const i = v % cols, j = Math.floor(v / cols);
    pos.setY(v, H[j * cols + i]);
    cidAttr[v] = C[j * cols + i];
  }
  geo.setAttribute('aCid', new THREE.BufferAttribute(cidAttr, 1));
  geo.computeVertexNormals();

  // Dots: contour lines (marching squares, one dot per crossed cell) + cliff "drips"
  const P = [], COL = [], SZ = [], PH = [], CID = [];
  const yearCol = [new THREE.Color('#6b5a8c'), new THREE.Color('#8FF5DA'), new THREE.Color('#86DDF7'), new THREE.Color('#BBA4FF'), new THREE.Color('#E59BF4')];
  const violet = new THREE.Color('#9F72F5'), violet2 = new THREE.Color('#C29CFF');
  const tmp = new THREE.Color();
  const push = (x, y, z, col, size, cid) => { P.push(x, y, z); COL.push(col.r, col.g, col.b); SZ.push(size); PH.push(rand() * 6.283); CID.push(cid); };
  const grad = (x, z) => { const e = step; return [(hAt(x + e, z) - hAt(x - e, z)) / (2 * e), (hAt(x, z + e) - hAt(x, z - e)) / (2 * e)]; };

  const levels = [];
  for (let L = 0.9; L < 21; L += 0.5) levels.push(L);
  [-0.55, -0.35].forEach((L) => levels.push(L));
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = H[j * cols + i], b = H[j * cols + i + 1], c = H[(j + 1) * cols + i + 1], d = H[(j + 1) * cols + i];
    const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
    for (let li = 0; li < levels.length; li++) {
      const L = levels[li];
      if (L <= lo || L > hi) continue;
      // Points where the level crosses the cell's edges; the dot sits at their average.
      let sx = 0, sz = 0, n = 0;
      const edge = (h1, h2, x1, z1, x2, z2) => { if ((h1 < L) !== (h2 < L)) { const t = (L - h1) / (h2 - h1); sx += x1 + (x2 - x1) * t; sz += z1 + (z2 - z1) * t; n++; } };
      edge(a, b, i, j, i + 1, j); edge(b, c, i + 1, j, i + 1, j + 1); edge(c, d, i + 1, j + 1, i, j + 1); edge(d, a, i, j + 1, i, j);
      if (n < 2) continue;
      const x = x0 + (sx / n) * step, z = z0 + (sz / n) * step;
      const [gx, gz] = grad(x, z);
      const slope = Math.sqrt(gx * gx + gz * gz);
      const cid = cAt(x, z);
      if (L < 0) { if (rand() < 0.5) push(x, L + 0.05, z, tmp.set('#3c2f58'), 0.38, 0); continue; }
      if (slope > 1.25) continue; // cliffs get drips instead
      const top = yearCol[cid] || yearCol[0];
      tmp.copy(violet).lerp(top, smooth(0.95, 0.35, slope));
      push(x, L + 0.07, z, tmp, 0.5 + rand() * 0.1, cid);
    }
  }
  // Drips down the cliff faces
  const bucket = 1.35;
  for (let k = 0; k < CONTINENTS.length; k++) {
    const ct = CONTINENTS[k];
    const seen = new Set();
    for (let z = ct.z - ct.r * 1.6; z < ct.z + ct.r * 1.6; z += step) for (let x = ct.x - ct.r * 1.6; x < ct.x + ct.r * 1.6; x += step) {
      const h = hAt(x, z);
      if (h < ct.h * 0.55 || h > ct.h * 0.8) continue;
      const [gx, gz] = grad(x, z);
      if (Math.sqrt(gx * gx + gz * gz) < 1.4) continue;
      const key = Math.floor(x / bucket) + ':' + Math.floor(z / bucket);
      if (seen.has(key) || rand() < 0.35) continue;
      seen.add(key);
      // Walk up to the cliff top, then trace back down, dropping a dot every ~0.42 units of height.
      let px = x, pz = z;
      for (let s = 0; s < 60; s++) { const g = grad(px, pz), m = Math.hypot(g[0], g[1]) || 1; if (m < 0.6) break; px += g[0] / m * 0.12; pz += g[1] / m * 0.12; }
      let lastH = hAt(px, pz) + 1, wob = rand() * 10;
      for (let s = 0; s < 400; s++) {
        const hh = hAt(px, pz);
        if (hh < 0.25) break;
        if (lastH - hh >= 0.42) {
          tmp.copy(violet).lerp(violet2, rand() * 0.6);
          push(px, hh + 0.06, pz, tmp, 0.46 + rand() * 0.08, k + 1);
          lastH = hh;
        }
        const g = grad(px, pz), m = Math.hypot(g[0], g[1]) || 1;
        if (m < 0.15) break;
        const w = noise(wob + s * 0.05, k) * 0.35;
        px -= (g[0] / m + -g[1] / m * w) * 0.09; pz -= (g[1] / m + g[0] / m * w) * 0.09;
      }
    }
  }
  const dots = new THREE.BufferGeometry();
  dots.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  dots.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
  dots.setAttribute('aSize', new THREE.Float32BufferAttribute(SZ, 1));
  dots.setAttribute('aPhase', new THREE.Float32BufferAttribute(PH, 1));
  dots.setAttribute('aCid', new THREE.Float32BufferAttribute(CID, 1));
  return { geo, dots, hAt, cAt };
}

/* ---------- Shaders ---------- */
const terrainVS = /* glsl */`
  attribute float aCid;
  varying vec3 vPos; varying vec3 vN; varying float vCid; varying float vDist;
  void main() {
    vPos = position; vN = normal; vCid = aCid;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const terrainFS = /* glsl */`
  uniform float uFocus; uniform float uFocusAmt; uniform float uHover; uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar; uniform vec2 uWorld;
  varying vec3 vPos; varying vec3 vN; varying float vCid; varying float vDist;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 n = normalize(vN);
    float steep = 1.0 - n.y;
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
    float dif = 0.28 + 0.72 * max(dot(n, L), 0.0);
    // Fine grain: the furry, mossy surface of the reference.
    float g = hash(floor(vPos * 22.0)) * 0.55 + hash(floor(vPos * 7.0)) * 0.45;
    vec3 base = mix(vec3(0.085, 0.066, 0.10), vec3(0.13, 0.085, 0.17), smoothstep(0.15, 0.7, steep));
    vec3 col = base * dif * (0.62 + 0.7 * g);
    float land = smoothstep(-0.1, 0.6, vPos.y);
    col = mix(uBg * (0.75 + 0.35 * g), col, land);
    vec2 edge = smoothstep(vec2(0.0), vec2(26.0), uWorld * 0.5 - abs(vPos.xz));
    col = mix(uBg, col, edge.x * edge.y);
    float other = (uFocus > 0.5 && abs(vCid - uFocus) > 0.5) ? 1.0 : 0.0;
    col *= 1.0 - 0.55 * other * uFocusAmt;
    if (uHover > 0.5 && abs(vCid - uHover) < 0.5) col *= 1.35;
    float fog = smoothstep(uFogNear, uFogFar, vDist);
    gl_FragColor = vec4(mix(col, uBg, fog), 1.0);
  }`;
const dotsVS = /* glsl */`
  attribute float aSize; attribute float aPhase; attribute float aCid;
  uniform float uTime; uniform float uScale; uniform float uFocus; uniform float uFocusAmt; uniform float uHover; uniform float uFogNear; uniform float uFogFar;
  varying vec3 vCol; varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 0.72 + 0.28 * sin(uTime * 1.3 + aPhase);
    float other = (uFocus > 0.5 && abs(aCid - uFocus) > 0.5) ? 1.0 : 0.0;
    float hov = (uHover > 0.5 && abs(aCid - uHover) < 0.5) ? 1.0 : 0.0;
    vA = tw * (1.0 - 0.72 * other * uFocusAmt) * (1.0 + 0.45 * hov) * (1.0 - smoothstep(uFogNear, uFogFar, -mv.z));
    vCol = color;
    gl_PointSize = clamp(aSize * uScale / -mv.z, 1.5, 18.0);
    gl_Position = projectionMatrix * mv;
  }`;
const dotsFS = /* glsl */`
  varying vec3 vCol; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.2, 0.0, d);
    float halo = exp(-d * d * 16.0) * 0.7;
    float a = (core + halo) * vA;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vCol * (0.9 + core * 1.3), a);
  }`;

/* ---------- The map controller ---------- */
export function createMap(stage, opts) {
  opts = opts || {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const canvas = document.createElement('canvas');
  canvas.className = 'map-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { canvas.remove(); throw e; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  const BG = new THREE.Color('#060509');
  renderer.setClearColor(BG, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 900);
  const world = build(small ? 0.75 : 0.5);

  const uniforms = {
    uTime: { value: 0 }, uWorld: { value: new THREE.Vector2(WORLD_W, WORLD_D) }, uScale: { value: 400 }, uFocus: { value: 0 }, uFocusAmt: { value: 0 }, uHover: { value: 0 },
    uBg: { value: new THREE.Vector3(6 / 255, 5 / 255, 9 / 255) }, uFogNear: { value: 150 }, uFogFar: { value: 420 }
  };
  const terrain = new THREE.Mesh(world.geo, new THREE.ShaderMaterial({ vertexShader: terrainVS, fragmentShader: terrainFS, uniforms }));
  scene.add(terrain);
  const dots = new THREE.Points(world.dots, new THREE.ShaderMaterial({
    vertexShader: dotsVS, fragmentShader: dotsFS, uniforms, vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(dots);

  /* Class markers: a glowing ring and a thin beam per class, on its year's continent. */
  const markers = [];
  const markerGroup = new THREE.Group();
  scene.add(markerGroup);
  CONTINENTS.forEach((c, k) => {
    // Candidate spots well inland: land in every direction for 6 units.
    const cand = [];
    for (let z = c.cz - c.reach; z <= c.cz + c.reach; z += 2) for (let x = c.cx - c.reach; x <= c.cx + c.reach; x += 2) {
      if (world.cAt(x, z) !== k + 1) continue;
      let inland = true;
      for (let a = 0; a < 8 && inland; a++) if (world.cAt(x + Math.cos(a * 0.785) * 6, z + Math.sin(a * 0.785) * 6) !== k + 1) inland = false;
      if (inland) cand.push([x, z]);
    }
    // Spread six pins out: start near the middle, then always take the spot farthest from the pins so far.
    const picked = [];
    cand.sort((a, b) => Math.hypot(a[0] - c.cx, a[1] - c.cz) - Math.hypot(b[0] - c.cx, b[1] - c.cz));
    if (cand.length) picked.push(cand[0]);
    while (picked.length < 6 && cand.length) {
      let best = null, bd = -1;
      for (const p of cand) { const d = Math.min.apply(null, picked.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (d > bd) { bd = d; best = p; } }
      picked.push(best);
    }
    while (picked.length < 6) picked.push([c.cx + picked.length, c.cz]);
    // Order them around the continent so Class 1–6 read clockwise.
    picked.sort((a, b) => Math.atan2(a[1] - c.cz, a[0] - c.cx) - Math.atan2(b[1] - c.cz, b[0] - c.cx));
    picked.forEach(([x, z], i) => markers.push({ year: c.year, index: i, x, y: world.hAt(x, z), z }));
  });
  const beamMat = new THREE.LineBasicMaterial({ color: '#E9FFF8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(0.9, 1.15, 48); ringGeo.rotateX(-Math.PI / 2);
  markers.forEach((m) => {
    const bg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(m.x, m.y + 0.2, m.z), new THREE.Vector3(m.x, m.y + 7, m.z)]);
    m.beam = new THREE.Line(bg, beamMat.clone());
    m.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#E9FFF8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.ring.position.set(m.x, m.y + 0.25, m.z);
    markerGroup.add(m.beam, m.ring);
  });

  /* Camera rig with eased transitions */
  const rig = { tx: 0, ty: 0, tz: 0, dist: 200, polar: 0.92, az: 0, inset: 0 };
  // Room on the left for the page's own panel (px). The map centres itself in what's left.
  const insetFor = (year) => (phone() || W / Hh < 0.85 ? 0 : year ? Math.min(420, W * 0.33) : Math.min(400, W * 0.31));
  let from = null, to = null, t0 = 0, dur = 1500;
  let focusYear = 0, focusAmt = 0;
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  // Phone layout (matches the CSS breakpoint): panels sit at the top and bottom instead of the left.
  const phone = () => innerWidth <= 720;
  const tanH = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // Overview: the continents recede diagonally, Year 1 nearest and Year 4 farthest.
  function overviewRig() {
    const inset = insetFor(0);
    const aspect = (W - inset) / Hh;
    const narrow = phone();
    const dist = 262 * Math.max(1, Math.pow(0.95 / aspect, 0.8)) * (narrow ? 0.9 : 1);
    return { tx: narrow ? 8 : 4, ty: narrow ? 25 : 0, tz: narrow ? -2 : 6, dist, polar: narrow ? 0.86 : 0.96, az: -1.0, inset };
  }
  function yearRig(y) {
    const c = CONTINENTS[y - 1];
    const inset = insetFor(y);
    const aspect = (W - inset) / Hh;
    const narrow = phone();
    // On phones the class list covers the bottom half, so aim the camera lower.
    const fit2 = (c.reach * 2.05) / 2 / (tanH() * Math.min(aspect, 1.5));
    return { tx: c.cx, ty: c.top, tz: c.cz + (narrow ? c.reach * 0.75 : 2), dist: Math.max(fit2, 62), polar: narrow ? 0.72 : 0.92, az: (y % 2 ? -0.2 : 0.2), inset };
  }
  function go(target, instant) {
    if (instant || reduced) { Object.assign(rig, target); from = to = null; return; }
    from = Object.assign({}, rig); to = target; t0 = performance.now();
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function applyRig() {
    const fullW = W + rig.inset;
    if (Math.abs(camera.aspect - fullW / Hh) > 1e-4 || !camera.view || camera.view.fullWidth !== fullW) {
      camera.aspect = fullW / Hh;
      camera.setViewOffset(fullW, Hh, 0, 0, W, Hh);
    }
    const az = rig.az + parX * 0.06, polar = rig.polar + parY * 0.03;
    camera.position.set(
      rig.tx + Math.sin(az) * Math.sin(polar) * rig.dist,
      rig.ty + Math.cos(polar) * rig.dist,
      rig.tz + Math.cos(az) * Math.sin(polar) * rig.dist
    );
    camera.lookAt(rig.tx, rig.ty, rig.tz);
  }

  /* HTML labels projected from 3D */
  let labelLayer = opts.labels || null;
  const v3 = new THREE.Vector3();
  function project(x, y, z) {
    v3.set(x, y, z).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * Hh, behind: v3.z > 1 };
  }
  function placeLabels() {
    if (!labelLayer) return;
    labelLayer.querySelectorAll('[data-anchor-year]').forEach((el) => {
      const c = CONTINENTS[+el.dataset.anchorYear - 1];
      const p = project(c.cx, c.top + 6, c.cz);
      el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    });
    labelLayer.querySelectorAll('[data-anchor-class]').forEach((el) => {
      const [y, i] = el.dataset.anchorClass.split('-').map(Number);
      const m = markers.find((q) => q.year === y && q.index === i);
      const p = project(m.x, m.y + 7.2, m.z);
      el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    });
  }

  /* Sizing */
  let W = 1, Hh = 1;
  function resize() {
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); Hh = Math.max(1, r.height);
    renderer.setSize(W, Hh, false);
    camera.aspect = (W + rig.inset) / Hh;
    camera.setViewOffset(W + rig.inset, Hh, 0, 0, W, Hh);
    uniforms.uScale.value = (Hh * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (!to) Object.assign(rig, focusYear ? yearRig(focusYear) : overviewRig());
    kick();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  /* Picking */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickYear(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(terrain, false)[0];
    if (!hit) return 0;
    return world.cAt(hit.point.x, hit.point.z);
  }
  let hover = 0, down = null;
  canvas.addEventListener('pointermove', (ev) => {
    const r = canvas.getBoundingClientRect();
    parTX = ((ev.clientX - r.left) / r.width - 0.5) * 2; parTY = ((ev.clientY - r.top) / r.height - 0.5) * 2;
    if (ev.pointerType === 'mouse') {
      const y = pickYear(ev);
      if (y !== hover) { hover = y; canvas.style.cursor = y && y !== focusYear ? 'pointer' : ''; opts.onHover && opts.onHover(y); }
    }
    kick();
  });
  canvas.addEventListener('pointerleave', () => { parTX = parTY = 0; if (hover) { hover = 0; opts.onHover && opts.onHover(0); } kick(); });
  canvas.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; });
  canvas.addEventListener('pointerup', (ev) => {
    if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 8) return;
    const y = pickYear(ev);
    if (y && y !== focusYear) opts.onPick && opts.onPick(y);
    else if (!y && focusYear) opts.onPick && opts.onPick(0);
  });

  /* Loop: runs while visible; slows to a stop when nothing moves and shimmer is paused. */
  let raf = 0, visible = true, shimmer = !reduced && opts.shimmer !== false, lastT = performance.now(), idleFrames = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    let moving = false;
    if (to) {
      const t = Math.min(1, (now - t0) / dur), e = ease(t);
      for (const k in to) rig[k] = from[k] + (to[k] - from[k]) * e;
      if (t >= 1) { from = to = null; }
      moving = true;
    }
    const fTarget = focusYear ? 1 : 0;
    if (Math.abs(focusAmt - fTarget) > 0.002) { focusAmt += (fTarget - focusAmt) * (reduced ? 1 : Math.min(1, dt * 4)); moving = true; } else focusAmt = fTarget;
    if (!reduced) {
      parX += (parTX - parX) * Math.min(1, dt * 2.5); parY += (parTY - parY) * Math.min(1, dt * 2.5);
      if (Math.abs(parTX - parX) + Math.abs(parTY - parY) > 0.002) moving = true;
    }
    uniforms.uFocus.value = focusYear;
    uniforms.uFocusAmt.value = focusAmt;
    uniforms.uHover.value = hover && hover !== focusYear ? hover : 0;
    if (shimmer) uniforms.uTime.value += dt;
    markers.forEach((m) => {
      const on = m.year === focusYear ? focusAmt : 0;
      m.beam.material.opacity = on * 0.55;
      m.ring.material.opacity = on * (0.55 + (shimmer ? 0.25 * Math.sin(uniforms.uTime.value * 2 + m.index) : 0));
      m.beam.visible = m.ring.visible = on > 0.01;
    });
    applyRig();
    uniforms.uFogNear.value = rig.dist * 0.85;
    uniforms.uFogFar.value = rig.dist * 2.6;
    renderer.render(scene, camera);
    placeLabels();
    idleFrames = moving ? 0 : idleFrames + 1;
    if (visible && (moving || shimmer || idleFrames < 2)) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }

  resize();
  return {
    years: CONTINENTS.map((c) => c.year),
    focus(year, instant) {
      focusYear = year || 0;
      go(focusYear ? yearRig(focusYear) : overviewRig(), instant);
      canvas.style.cursor = '';
      kick();
    },
    setVisible(v) { visible = v; if (v) { resize(); kick(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    setShimmer(on) { shimmer = on; kick(); },
    get shimmer() { return shimmer; },
    hoverYear(y) { hover = y; kick(); },
    setLabels(el) { labelLayer = el; placeLabels(); kick(); },
    relayout() { placeLabels(); }
  };
}
