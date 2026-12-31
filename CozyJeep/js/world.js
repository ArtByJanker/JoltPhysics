// Weltgenerator: reine Daten (Höhen, Biome, Straßen, Fluss, Bewuchs). Ohne DOM und ohne Grafik,
// damit derselbe Code auch im Node-Test läuft.
export const N = 1024, S = 1.5, HALF = 768;
export const SURF = { GRASS: 0, ROAD: 1, SAND: 2, SNOW: 3, ICE: 4, MUD: 5, ROCK: 6, WOOD: 7 };
export const SURF_INFO = [
  { name: 'Wiese', mu: 0.9, drag: 0.05, dust: 0x9fae5a },
  { name: 'Feldweg', mu: 1.05, drag: 0.0, dust: 0xcdb088 },
  { name: 'Sand', mu: 0.72, drag: 0.16, dust: 0xe9c88c },
  { name: 'Schnee', mu: 0.6, drag: 0.12, dust: 0xffffff },
  { name: 'Eis', mu: 0.22, drag: 0.0, dust: 0xe8f7ff },
  { name: 'Matsch', mu: 0.62, drag: 0.26, dust: 0x5b4a34 },
  { name: 'Fels', mu: 1.0, drag: 0.02, dust: 0xb5a897 },
  { name: 'Holzbrücke', mu: 0.95, drag: 0.0, dust: 0xb08a5a },
];
export const BIOMES = [
  { key: 'wiese', name: 'Blumenwiese', town: 'Wiesental', x: 0, z: 0, accent: '#e2574c',
    c1: 0x8fc04e, c2: 0x6fa843, tip: 0xc4dc6a, rock: 0x9c9484, road: 0xd2b283, dens: 1 },
  { key: 'schnee', name: 'Schneeberge', town: 'Flockenspitz', x: 10, z: -430, accent: '#4aa8d8',
    c1: 0xf4f8fc, c2: 0xdce9f4, tip: 0xffffff, rock: 0x7f8a9c, road: 0xc3cdd8, dens: 0 },
  { key: 'herbst', name: 'Herbstwald', town: 'Ahornhain', x: 400, z: -215, accent: '#ea8a2c',
    c1: 0xc79a45, c2: 0xa87a38, tip: 0xe6b552, rock: 0x8a7a6a, road: 0xb08a62, dens: 0.75 },
  { key: 'wueste', name: 'Dünenwüste', town: 'Kaktusrast', x: 405, z: 225, accent: '#c8553d',
    c1: 0xefc988, c2: 0xe3ae6c, tip: 0xe8cf86, rock: 0xc56f48, road: 0xd69a68, dens: 0.03 },
  { key: 'strand', name: 'Palmenküste', town: 'Muschelbucht', x: -10, z: 440, accent: '#1fa79a',
    c1: 0xf4e0ad, c2: 0x9fcb62, tip: 0xc3e070, rock: 0xb7a78c, road: 0xe3c795, dens: 0.6 },
  { key: 'moor', name: 'Pilzmoor', town: 'Moosmoor', x: -405, z: 235, accent: '#7a5bb0',
    c1: 0x5f7a45, c2: 0x47623f, tip: 0x93a85a, rock: 0x5f6659, road: 0x8a6f50, dens: 0.8 },
  { key: 'lavendel', name: 'Lavendelhügel', town: 'Fliederhof', x: -405, z: -205, accent: '#d667a8',
    c1: 0x9db865, c2: 0x87a558, tip: 0xa884dc, rock: 0xb0a596, road: 0xdcbf95, dens: 1 },
];
const RIVER = [[230, -420], [205, -330], [232, -240], [196, -150], [214, -60], [190, 40], [222, 130], [196, 230], [222, 330], [205, 430], [235, 540], [250, 760]];
const LINKS = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]];

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const perm = new Uint8Array(512); { const r = rng(77), p = [...Array(256).keys()]; for (let i = 255; i; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const GX = new Float32Array(256), GY = new Float32Array(256); for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i * 0.0245437 * 7); GY[i] = Math.sin(i * 0.0245437 * 7); }
export function noise(x, y) { // Gradientenrauschen, ungefähr -1..1
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = perm[X + perm[Y]], b = perm[X + 1 + perm[Y]], c = perm[X + perm[Y + 1]], d = perm[X + 1 + perm[Y + 1]];
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return (n0 + u * (n1 - n0) + v * (n2 - n0 + u * (n0 - n1 - n2 + n3))) * 1.5;
}
const ridge = (x, y) => 1 - Math.abs(noise(x, y));

const HEIGHT = [
  (x, z) => 9 + 6 * noise(x / 95, z / 95) + 1.6 * noise(x / 30 + 9, z / 30),
  (x, z) => 29 + 34 * Math.pow(ridge(x / 150 + 3, z / 150), 3) + 7 * noise(x / 50, z / 50 + 5) + 1.2 * noise(x / 14, z / 14),
  (x, z) => 15 + 11 * noise(x / 105 + 20, z / 105) + 3 * noise(x / 34, z / 34) + 0.5 * noise(x / 9, z / 9),
  (x, z) => {
    const dune = 5 * Math.pow(ridge((x + 0.4 * z) / 62 + 0.4 * noise(x / 90, z / 90), z / 170), 3);
    const m = noise(x / 88 + 41, z / 88 + 13), t = smooth(0.30, 0.36, m) * 11 + smooth(0.48, 0.53, m) * 9;
    return 9 + dune + 3 * noise(x / 120, z / 120) + t;
  },
  (x, z) => 2.9 + 3.2 * noise(x / 80, z / 80 + 31) + 0.7 * noise(x / 22, z / 22),
  (x, z) => 0.95 + 2.6 * noise(x / 46 + 7, z / 46) + 0.8 * noise(x / 15, z / 15),
  (x, z) => 13 + 9 * noise(x / 130, z / 130 + 60) + 1.4 * noise(x / 40, z / 40),
];

const carve = d => -2 + 0.42 * Math.pow(Math.max(0, d - 7), 1.32); // Uferprofil des Flusses
const segDist = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };

export function buildWorld() {
  const T = N * N, h = new Float32Array(T), roadD = new Float32Array(T).fill(99), roadH = new Float32Array(T);
  const surf = new Uint8Array(T), dom = new Uint8Array(T), riverD = new Float32Array(T).fill(999);
  const colTex = new Uint8Array(T * 4), tipTex = new Uint8Array(T * 4), rockTex = new Uint8Array(T * 4), roadTex = new Uint8Array(T * 4);
  const wx = i => i * S - HALF, nb = BIOMES.length, wH = new Float64Array(nb), wC = new Float32Array(T * nb), ds = new Float64Array(nb);
  const hAt = (x, z) => {
    const fx = clamp((x + HALF) / S, 0, N - 1.001), fz = clamp((z + HALF) / S, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
    // gleiche Dreiecksteilung wie Jolts HeightFieldShape (Diagonale 0,0 -> 1,1)
    return u > v ? h[k] + (h[k + 1] - h[k]) * u + (h[k + N + 1] - h[k + 1]) * v : h[k] + (h[k + N] - h[k]) * v + (h[k + N + 1] - h[k + N]) * u;
  };
  const cell = (x, z) => clamp(Math.round((z + HALF) / S), 0, N - 1) * N + clamp(Math.round((x + HALF) / S), 0, N - 1);

  // 1) Grundgelände: weich überblendete Biomhöhen, Inselrand
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = wx(i), z = wx(j), qx = x + 38 * noise(x / 120, z / 120) + 7 * noise(x / 24, z / 24), qz = z + 38 * noise(x / 120 + 50, z / 120);
    let dm = 1e9, sH = 0, sC = 0, best = 0;
    for (let b = 0; b < nb; b++) { ds[b] = Math.hypot(qx - BIOMES[b].x, qz - BIOMES[b].z); if (ds[b] < dm) { dm = ds[b]; best = b; } }
    for (let b = 0; b < nb; b++) { sH += wH[b] = Math.exp((dm - ds[b]) / 70); sC += wC[k * nb + b] = Math.exp((dm - ds[b]) / 11); }
    let y = 0; for (let b = 0; b < nb; b++) { if (wH[b] > 0.004) y += HEIGHT[b](x, z) * wH[b] / sH; wC[k * nb + b] /= sC; }
    const r = Math.hypot(x, z + 20) + 45 * noise(x / 160 + 80, z / 160);
    h[k] = lerp(-13, y, 1 - smooth(545, 700, r)); dom[k] = best;
  }

  // 2) Ortsplätze einebnen, zugefrorener See im Schnee
  const flat = (cx, cz, y, r0, r1) => { for (let j = Math.max(0, (cz - r1 + HALF) / S | 0); j <= (cz + r1 + HALF) / S; j++) for (let i = Math.max(0, (cx - r1 + HALF) / S | 0); i <= (cx + r1 + HALF) / S; i++) { const d = Math.hypot(wx(i) - cx, wx(j) - cz), k = j * N + i; if (d < r1) h[k] = lerp(y, h[k], smooth(r0, r1, d)); } };
  const hubs = BIOMES.map((b, i) => { let s = 0; for (let a = 0; a < 12; a++) s += hAt(b.x + 18 * Math.cos(a / 2), b.z + 18 * Math.sin(a / 2)); const y = Math.max(s / 12, 3); flat(b.x, b.z, y, 34, 72); return { ...b, i, y, angles: [] }; });
  const lake = { x: -80, z: -358, r: 30 }; lake.y = hAt(lake.x, lake.z); flat(lake.x, lake.z, lake.y, lake.r + 3, lake.r + 40);

  // 3) Straßen als geschwungene Kurven mit geglättetem Höhenprofil
  const rd = rng(5), riverAt = (x, z) => { let d = 1e9; for (let i = 0; i + 1 < RIVER.length; i++) d = Math.min(d, segDist(x, z, RIVER[i], RIVER[i + 1])); return d + 3 * noise(x / 25, z / 25); };
  const roads = LINKS.map(([a, b]) => {
    const A = hubs[a], B = hubs[b], L = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, n = Math.round(L / 1.5), ph = rd() * 6, am = 20 + rd() * 14, bow = (a === 0 ? 0 : 40), sgn = Math.sign(A.x * dz * -1 + A.z * dx) || 1;
    const p = [];
    for (let i = 0; i <= n; i++) { const t = i / n, e = Math.sin(Math.PI * t), en = smooth(0, 0.16, t) * smooth(1, 0.84, t); const off = en * (am * Math.sin(ph + t * 9) + 9 * Math.sin(ph * 2 + t * 21)) + sgn * bow * e * en; p.push({ x: A.x + dx * L * t - dz * off, z: A.z + dz * L * t + dx * off }); }
    p.forEach(q => { q.y = Math.max(1.3, hAt(q.x, q.z)); q.rv = riverAt(q.x, q.z); if (q.rv < 22) q.y = Math.max(q.y, 3.6); });
    for (let it = 0; it < 260; it++) { let l = p[0].y; for (let i = 1; i < n; i++) { const c = p[i].y; p[i].y = (l + c * 2 + p[i + 1].y) / 4; l = c; } }
    const g = 0.145 * 1.5; for (let pass = 0; pass < 3; pass++) { for (let i = 1; i <= n; i++) p[i].y = clamp(p[i].y, p[i - 1].y - g, p[i - 1].y + g); p[n].y = B.y; for (let i = n - 1; i >= 0; i--) p[i].y = clamp(p[i].y, p[i + 1].y - g, p[i + 1].y + g); p[0].y = A.y; }
    p.forEach(q => q.y = Math.max(q.y, 1.25));
    const c = p[Math.round(24 / 1.5)], d = p[n - Math.round(24 / 1.5)]; A.angles.push(Math.atan2(c.x - A.x, c.z - A.z)); B.angles.push(Math.atan2(d.x - B.x, d.z - B.z));
    return { a, b, pts: p, len: L };
  });
  // Brücken: gerader Fahrbahnverlauf über dem Fluss
  const bridges = [];
  for (const r of roads) { let s = -1; const p = r.pts; for (let i = 0; i < p.length; i++) { const w = i > 14 && i < p.length - 14 && carve(p[i].rv - 5) < p[i].y + 0.2; if (w && s < 0) s = i; if (!w && s >= 0) { const e = i; for (let q = s; q <= e; q++) { p[q].y = lerp(p[s].y, p[e].y, (q - s) / (e - s)); p[q].br = true; } bridges.push(p.slice(s, e + 1)); s = -1; } } }

  for (const r of roads) for (let n = 0; n + 1 < r.pts.length; n++) {
    const p = r.pts[n], q = r.pts[n + 1], ex = q.x - p.x, ez = q.z - p.z, el = ex * ex + ez * ez, R = 17, i0 = Math.max(0, Math.ceil((p.x - R + HALF) / S)), i1 = Math.min(N - 1, (p.x + R + HALF) / S | 0), j0 = Math.max(0, Math.ceil((p.z - R + HALF) / S)), j1 = Math.min(N - 1, (p.z + R + HALF) / S | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const ax = wx(i) - p.x, az = wx(j) - p.z, t = clamp((ax * ex + az * ez) / el, 0, 1), d = Math.hypot(ax - ex * t, az - ez * t), k = j * N + i; if (d < roadD[k]) { roadD[k] = d; roadH[k] = p.y + (q.y - p.y) * t; } }
  }
  // Fluss: Abstand nur im relevanten Streifen
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = wx(i); if (x > 110 && x < 340 && wx(j) > -470) riverD[j * N + i] = riverAt(x, wx(j)); }

  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = wx(i), z = wx(j), d = roadD[k], w = 1 - smooth(3.4, 16, d);
    if (w > 0) h[k] = lerp(h[k], roadH[k] + (d < 4 ? 0.03 * noise(x / 4.1, z / 4.1) : 0), w);
    if (riverD[k] < 80) h[k] = Math.min(h[k], carve(riverD[k]));
  }
  // kleine Unebenheiten abseits der Wege
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const x = wx(i), z = wx(j), hb = hubs[dom[k]], off = smooth(4, 9, roadD[k]) * smooth(26, 40, Math.hypot(x - hb.x, z - hb.z)) * smooth(lake.r, lake.r + 5, Math.hypot(x - lake.x, z - lake.z)); h[k] += off * 0.22 * noise(x / 4.3, z / 4.3); }

  // 4) Farben, Untergrund, Grasdichte
  const C = c => [c >> 16 & 255, c >> 8 & 255, c & 255], P = BIOMES.map(b => ({ c1: C(b.c1), c2: C(b.c2), tip: C(b.tip), rock: C(b.rock), road: C(b.road), dens: b.dens }));
  const sand = C(0xf1dba6), mud = C(0x4f4632), snowC = C(0xf6fafd), iceC = C(0xa9dcf0);
  const nrmY = k => { const i = k % N, j = k / N | 0, a = h[k + (i < N - 1 ? 1 : 0)] - h[k - (i ? 1 : 0)], b = h[k + (j < N - 1 ? N : 0)] - h[k - (j ? N : 0)]; return 1 / Math.sqrt(1 + (a * a + b * b) / (9)); };
  const c = [0, 0, 0], t = [0, 0, 0], r = [0, 0, 0], ro = [0, 0, 0];
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = wx(i), z = wx(j), y = h[k], n1 = smooth(-0.35, 0.35, noise(x / 26, z / 26) + 0.4 * noise(x / 7, z / 7)); let dens = 0;
    c[0] = c[1] = c[2] = t[0] = t[1] = t[2] = r[0] = r[1] = r[2] = ro[0] = ro[1] = ro[2] = 0;
    for (let b = 0; b < nb; b++) { const w = wC[k * nb + b]; if (w < 0.004) continue; const p = P[b]; let m = n1; if (b === 4) m = smooth(3.2, 4.6, y + 1.6 * noise(x / 12, z / 12)); for (let q = 0; q < 3; q++) { c[q] += w * lerp(p.c1[q], p.c2[q], m); t[q] += w * p.tip[q]; r[q] += w * p.rock[q]; ro[q] += w * p.road[q]; } dens += w * p.dens * (b === 4 ? m : 1); }
    const D = dom[k], ny = nrmY(k); let sf = D === 1 ? SURF.SNOW : D === 3 ? SURF.SAND : D === 4 && y < 3.9 ? SURF.SAND : SURF.GRASS;
    if (D === 6 && dens > 0.5) { const s = Math.sin(x * 0.9 + z * 0.35), f = smooth(-0.1, 0.35, noise(x / 60 + 5, z / 60)); if (f > 0.5) { if (s > 0) { c[0] = 128; c[1] = 104; c[2] = 160; } else { c[0] = 168; c[1] = 150; c[2] = 104; dens *= 0.15; } } else { t[0] = 190; t[1] = 214; t[2] = 110; } }
    const mix = (to, w) => { for (let q = 0; q < 3; q++) c[q] = lerp(c[q], to[q], w); };
    const shore = 1 - smooth(0.5, 1.5, y + 0.4 * noise(x / 6, z / 6));
    if (shore > 0) { mix(D === 5 ? mud : D === 1 ? r : sand, shore); dens *= 1 - shore; if (shore > 0.5) sf = D === 5 ? SURF.MUD : SURF.SAND; }
    if (D === 5 && sf !== SURF.MUD) { const m = smooth(0.1, 0.3, noise(x / 17 + 3, z / 17)); mix(mud, m * 0.8); dens *= 1 - m; if (m > 0.5) sf = SURF.MUD; }
    const sn = smooth(26, 32, y + 3 * noise(x / 15, z / 15)); if (sn > 0) { mix(snowC, sn); dens *= 1 - sn; if (sn > 0.5) sf = SURF.SNOW; }
    let ice = 0; const ld = Math.hypot(x - lake.x, z - lake.z) + 3 * noise(x / 9, z / 9); if (ld < lake.r) { ice = 1; mix(iceC, 1); sf = SURF.ICE; dens = 0; }
    if (ny < 0.76) { sf = SURF.ROCK; dens = 0; }
    if (roadD[k] < 3.2) sf = SURF.ROAD;
    dens *= smooth(3.4, 5.5, roadD[k]); const hb = hubs[D]; dens *= smooth(16, 20, Math.hypot(x - hb.x, z - hb.z));
    surf[k] = sf; const o = k * 4;
    for (let q = 0; q < 3; q++) { colTex[o + q] = c[q]; tipTex[o + q] = t[q]; rockTex[o + q] = r[q]; roadTex[o + q] = ro[q]; }
    colTex[o + 3] = clamp(dens, 0, 1) * 255; tipTex[o + 3] = clamp(roadD[k] / 16, 0, 1) * 255; rockTex[o + 3] = 255 * (1 - ice); roadTex[o + 3] = 255;
  }

  const world = { N, S, HALF, h, surf, dom, roadD, colTex, tipTex, rockTex, roadTex, hubs, roads, bridges, lake, hAt, cell };
  world.surfAt = (x, z) => surf[cell(x, z)];
  world.biomeAt = (x, z) => dom[cell(x, z)];
  world.normalAt = (x, z) => { const e = 1.2, a = hAt(x + e, z) - hAt(x - e, z), b = hAt(x, z + e) - hAt(x, z - e), l = Math.hypot(a, 2 * e, b); return [-a / l, 2 * e / l, -b / l]; };
  world.nearestRoad = (x, z) => { let bd = 1e9, bp, br, bi = 0; for (const r of roads) for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bp = p; br = r; bi = i; } } const q = br.pts[Math.min(bi + 1, br.pts.length - 1)], o = br.pts[Math.max(bi - 1, 0)]; return { x: bp.x, y: bp.y, z: bp.z, d: Math.sqrt(bd), yaw: Math.atan2(q.x - o.x, q.z - o.z), road: br, i: bi }; };
  world.props = scatter(world);
  return world;
}

// Bewuchs und Steine. coll: Radius/Höhe eines statischen Zylinders (0 = keine Kollision)
export const PROPS = {
  baum: { r: 0.32, h: 4 }, birke: { r: 0.22, h: 5 }, busch: { r: 0 }, ahorn: { r: 0.34, h: 4 }, tanne: { r: 0.3, h: 5 }, schneetanne: { r: 0.3, h: 5 },
  kaktus: { r: 0.36, h: 3 }, palme: { r: 0.24, h: 6 }, totholz: { r: 0.3, h: 4 }, pilz: { r: 0.42, h: 3 }, pilzklein: { r: 0 }, schilf: { r: 0 }, zypresse: { r: 0.25, h: 5 },
  fels: { r: 1.0, h: 1.5 }, stein: { r: 0 }, blume: { r: 0 }, farn: { r: 0 }, trockenbusch: { r: 0 }, kuerbis: { r: 0 }, stumpf: { r: 0.4, h: 0.6 },
};
const MIX = [
  [['baum', 0.10], ['birke', 0.05], ['busch', 0.08], ['blume', 0.3], ['fels', 0.012], ['stein', 0.03]],
  [['schneetanne', 0.26], ['fels', 0.035], ['stein', 0.05]],
  [['ahorn', 0.34], ['tanne', 0.08], ['farn', 0.2], ['stumpf', 0.03], ['fels', 0.02], ['pilzklein', 0.05]],
  [['kaktus', 0.06], ['trockenbusch', 0.09], ['fels', 0.04], ['stein', 0.08]],
  [['palme', 0.15], ['busch', 0.08], ['fels', 0.015], ['stein', 0.04], ['blume', 0.05]],
  [['pilz', 0.08], ['totholz', 0.12], ['pilzklein', 0.12], ['schilf', 0.22], ['farn', 0.12], ['stumpf', 0.02]],
  [['zypresse', 0.05], ['baum', 0.025], ['busch', 0.05], ['stein', 0.03], ['fels', 0.01]],
];
function scatter(w) {
  const r = rng(1234), out = [], G = 6.2;
  for (let z = -640; z < 640; z += G) for (let x = -640; x < 640; x += G) {
    const px = x + r() * G, pz = z + r() * G, u = r(), a = r(), s = r(), y = w.hAt(px, pz), k = w.cell(px, pz), b = w.dom[k];
    if (y < 0.25 || w.roadD[k] < 5.2) continue;
    const hub = w.hubs[b]; if (Math.hypot(px - hub.x, pz - hub.z) < 33) continue;
    if (Math.hypot(px - w.lake.x, pz - w.lake.z) < w.lake.r + 3) continue;
    const ny = w.normalAt(px, pz)[1], grove = clamp(1 + 1.5 * noise(px / 70 + 11, pz / 70), 0.12, 2); let acc = 0, type = null;
    for (const [t, p] of MIX[b]) { acc += p * (PROPS[t].h > 2 ? grove : 1); if (u < acc) { type = t; break; } }
    if (!type) continue;
    if (type === 'schilf' ? y > 1.4 : y < 0.9) continue;
    if (type !== 'fels' && type !== 'stein' && ny < 0.8) continue;
    if (y > 28 && (type === 'tanne' || type === 'baum' || type === 'ahorn')) type = 'schneetanne';
    out.push({ type, x: px, y, z: pz, rot: a * 6.283, s: 0.75 + s * 0.6, b, t: r() });
  }
  return out;
}
