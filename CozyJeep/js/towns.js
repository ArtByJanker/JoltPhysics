// Orte: jedes Biom hat eigene Häuser, ein Wahrzeichen, eine Ladestation und eine tierische Bewohnerin oder einen Bewohner.
import { THREE, Builder, blob, mat, col } from './gfx.js';
import { rng } from './world.js';

const STYLE = [
  { wall: 0xfdf1da, wall2: 0xe6cfa6, roof: 0xd9604a, trim: 0x8a5f3e, kind: 'giebel' },
  { wall: 0xa9744c, wall2: 0x7d5236, roof: 0xffffff, trim: 0x5b3a28, kind: 'giebel', log: true },
  { wall: 0xe9b06c, wall2: 0xb87a45, roof: 0x7e4a35, trim: 0x57352a, kind: 'giebel', log: true },
  { wall: 0xf0c58e, wall2: 0xd08c5c, roof: 0xe0a470, trim: 0x2d8c8c, kind: 'flach' },
  { wall: 0xffffff, wall2: 0xcfeae6, roof: 0xe3bd74, trim: 0x2fa79c, kind: 'giebel', stilt: true },
  { wall: 0xefe4cf, wall2: 0xbfae90, roof: 0x9a62c4, trim: 0x5f4a6b, kind: 'pilz' },
  { wall: 0xf3e6cf, wall2: 0xcdb490, roof: 0x9d86c9, trim: 0x6d5a8f, kind: 'giebel' },
];
const FOLK = [
  { name: 'Frau Hase', body: 0xf2e6d8, ear: 'lang', scarf: 0xe2574c }, { name: 'Pinguin Piet', body: 0x3b4a63, belly: 0xffffff, ear: 'keine', beak: 0xf5a63a, scarf: 0x4aa8d8 },
  { name: 'Bär Bruno', body: 0x9a6540, ear: 'rund', scarf: 0xea8a2c }, { name: 'Fennek Fine', body: 0xf0c07c, ear: 'spitz', scarf: 0xc8553d },
  { name: 'Otter Ole', body: 0x8a6a50, belly: 0xe8d5b8, ear: 'rund', scarf: 0x1fa79a }, { name: 'Frosch Frieda', body: 0x86b84e, belly: 0xe3edb0, ear: 'augen', scarf: 0x7a5bb0 },
  { name: 'Schaf Lotte', body: 0xffffff, face: 0x5a4a48, ear: 'seit', scarf: 0xd667a8 },
];

export function critter({ body, belly, face, ear, scarf, beak }) {
  const g = new THREE.Group(), mt = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new Builder(), f = face ?? body, bl = belly ?? new THREE.Color(body).lerp(new THREE.Color(0xffffff), 0.45).getHex();
  b.add(new THREE.CapsuleGeometry(0.34, 0.42, 6, 14), body, mat(0, 0.56, 0)); b.ball(0.27, bl, 0, 0.52, 0.15, [0.95, 1.25, 0.8]); for (const s of [-1, 1]) b.ball(0.13, body, s * 0.17, 0.07, 0.1, [1, 0.6, 1.4]);
  b.add(new THREE.TorusGeometry(0.29, 0.085, 8, 18), scarf, mat(0, 0.92, 0, Math.PI / 2)); b.box(0.13, 0.34, 0.06, scarf, 0.16, 0.76, 0.31, -0.15, 0, 0.15);
  const head = new Builder(), H = 0; head.ball(0.36, f, 0, H, 0, [1.05, 0.95, 0.95]); for (const s of [-1, 1]) { const ey = ear === 'augen' ? 0.32 : 0.05, ez = ear === 'augen' ? 0.14 : 0.32; if (ear === 'augen') head.ball(0.12, f, s * 0.18, 0.3, 0.06); head.ball(0.045, 0x241c1c, s * 0.14, ey, ez + (ear === 'augen' ? 0.03 : 0)); head.ball(0.015, 0xffffff, s * 0.14 + 0.015, ey + 0.02, ez + 0.04); head.ball(0.05, 0xf4a0a0, s * 0.23, -0.07, 0.27, [1, 0.6, 0.4]); }
  if (beak) head.add(new THREE.ConeGeometry(0.08, 0.2, 8), beak, mat(0, -0.03, 0.42, 1.57)); else if (ear !== 'augen') { head.ball(0.13, face ? f : bl, 0, -0.08, 0.3, [1.1, 0.75, 0.8]); head.ball(0.04, 0x3a2a2a, 0, -0.02, 0.41); }
  for (const s of [-1, 1]) { if (ear === 'lang') { head.add(new THREE.CapsuleGeometry(0.08, 0.36, 4, 8), body, mat(s * 0.13, 0.5, -0.04, 0, 0, -s * 0.15)); head.add(new THREE.CapsuleGeometry(0.04, 0.3, 4, 8), 0xf4b8b8, mat(s * 0.13, 0.5, 0.02, 0, 0, -s * 0.15)); } if (ear === 'rund') head.ball(0.12, body, s * 0.25, 0.27, 0); if (ear === 'spitz') { head.add(new THREE.ConeGeometry(0.15, 0.42, 8), body, mat(s * 0.24, 0.38, -0.02, 0, 0, -s * 0.3)); head.add(new THREE.ConeGeometry(0.09, 0.3, 8), 0xf7d9c4, mat(s * 0.235, 0.36, 0.05, 0, 0, -s * 0.3)); } if (ear === 'seit') head.ball(0.1, f, s * 0.38, 0.05, 0, [1.4, 0.6, 0.7]); }
  if (ear === 'seit') head.add(blob(0.27, 2, 1, 0.7, 1, 0.1, 2), body, mat(0, 0.27, -0.03));
  const mb = new THREE.Mesh(b.build(), mt), mh = new THREE.Mesh(head.build(), mt); mh.position.y = 1.2; g.add(mb, mh); const arm = s => { const a = new Builder(); a.add(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8), body, mat(0, -0.2, 0)); const m = new THREE.Mesh(a.build(), mt); m.position.set(s * 0.34, 0.86, 0); m.rotation.z = s * 0.35; g.add(m); return m; };
  g.userData = { head: mh, l: arm(-1), r: arm(1) }; g.traverse(o => { o.castShadow = true; }); return g;
}

// Aufteilung ohne Grafik: wird auch für die Kollisionskörper gebraucht
export function planTowns(world) {
  const colliders = [], plans = world.hubs.map((h, i) => {
    const r = rng(100 + i), free = [], diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (let a = r() * 6.28, e = a + 6.28; a < e; a += 0.06) if (h.angles.every(q => diff(q, a) > 0.42) && free.every(q => diff(q, a) > 0.6)) free.push(a);
    const at = (a, d) => ({ x: h.x + Math.sin(a) * d, z: h.z + Math.cos(a) * d, yaw: a + Math.PI }), items = [];
    free.forEach((a, k) => { const t = k === 0 ? 'depot' : k === 1 ? 'wahrzeichen' : 'haus', p = at(a, t === 'depot' ? 15.5 : t === 'wahrzeichen' ? 26 : 19.5 + r() * 3.5), it = { t, a, ...p, s: 0.92 + r() * 0.22, v: r() }; items.push(it); const y = h.y; const half = t === 'haus' ? [2.7 * it.s, 2.5, 2.4 * it.s] : t === 'depot' ? [2.6, 1.6, 1.1] : [2.1, 4, 2.1]; colliders.push({ p: [p.x, y + half[1], p.z], half, yaw: p.yaw }); });
    const lamps = []; for (const a of h.angles) for (const s of [-1, 1]) lamps.push(at(a + s * 0.29, 14)); lamps.forEach(l => colliders.push({ p: [l.x, h.y + 1.5, l.z], half: [0.12, 1.5, 0.12], yaw: 0 }));
    return { hub: h, items, lamps, depot: items[0] };
  });
  return { plans, colliders };
}

function house(b, w, S, v) {
  const W = 4.6, D = 4.0, H = 2.7, y0 = S.stilt ? 0.7 : 0, win = (x, y, z, ry = 0) => { w.box(0.72, 0.8, 0.06, 0xffe2a0, x, y, z, 0, ry, 0); const o = 0.05, sx = Math.sin(ry) * o, sz = Math.cos(ry) * o; b.box(0.9, 0.1, 0.1, S.trim, x + sx, y + 0.45, z + sz, 0, ry, 0); b.box(1.0, 0.12, 0.24, S.trim, x + sx, y - 0.46, z + sz, 0, ry, 0); b.box(0.06, 0.8, 0.05, S.trim, x + sx, y, z + sz, 0, ry, 0); for (const s of [-1, 1]) b.box(0.24, 0.92, 0.07, S.roof === 0xffffff ? 0xc8453c : S.roof, x + Math.cos(ry) * s * 0.53 + sx * 0.6, y, z - Math.sin(ry) * s * 0.53 + sz * 0.6, 0, ry, 0); };
  if (S.kind === 'pilz') {
    b.cyl(1.55, 1.95, 3, S.wall, 0, 1.4, 0, 0, 0, 0, 16, { c2: S.wall2 }); const c = [0xa35fd0, 0xd9576a, 0x4f9bb0][v * 3 | 0]; b.add(new THREE.SphereGeometry(3.1, 22, 9, 0, 6.2832, 0, 1.5), c, mat(0, 2.6, 0, 0, 0, 0.04, [1, 0.8, 1]), { c2: new THREE.Color(c).multiplyScalar(0.6).getHex() }); b.cyl(3.05, 1.4, 0.4, 0xf6e6ea, 0, 2.62, 0, 0, 0, 0.04, 22);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.8 + (i % 3) * 0.75; b.ball(0.3, 0xfff4fb, Math.cos(a) * r, 2.6 + Math.sqrt(9.6 - r * r) * 0.8, Math.sin(a) * r, [1, 0.4, 1]); }
    b.box(0.95, 1.6, 0.2, S.trim, 0, 0.8, 1.86); b.ball(0.07, 0xffd35c, 0.3, 0.85, 2.0); win(1.35, 1.6, 1.15, 0.85); win(-1.35, 1.6, 1.15, -0.85); b.cyl(0.2, 0.24, 1.2, 0x8a7a6a, 1.2, 5, 0); return;
  }
  if (S.stilt) { for (const x of [-2, 2]) for (const z of [-1.7, 1.7]) b.cyl(0.13, 0.15, 1, 0x9a7a58, x, 0.35, z); b.box(W + 0.7, 0.16, D + 1.9, 0xcfa877, 0, 0.66, 0.6); for (let i = 0; i < 3; i++) b.box(1.2, 0.12, 0.35, 0xbf9565, 0, 0.5 - i * 0.2, 1.75 + D / 2 - 0.3 + i * 0.3); }
  b.push(mat(0, y0, 0)); w.push(mat(0, y0, 0));
  b.box(W, H, D, S.wall, 0, H / 2, 0, 0, 0, 0, { c2: S.wall2 }); if (!S.stilt) b.box(W + 0.14, 0.4, D + 0.14, 0xa09688, 0, 0.18, 0);
  if (S.log) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { b.cyl(0.21, 0.21, W + 0.4, i % 2 ? S.wall : S.wall2, 0, 0.4 + i * 0.43, s * D / 2, 0, 0, 1.5708, 8); b.cyl(0.21, 0.21, D + 0.4, i % 2 ? S.wall : S.wall2, s * W / 2, 0.4 + i * 0.43, 0, 1.5708, 0, 0, 8); }
  const zf = D / 2 + (S.log ? 0.2 : 0.02); b.box(1.0, 1.75, 0.12, S.trim, 0, 0.98, zf); b.box(1.2, 0.14, 0.2, S.trim, 0, 1.92, zf); b.ball(0.06, 0xffd35c, 0.32, 0.95, zf + 0.1); win(1.45, 1.45, zf); win(-1.45, 1.45, zf); win(W / 2 + (S.log ? 0.2 : 0.02), 1.45, 0, 1.5708); win(-W / 2 - (S.log ? 0.2 : 0.02), 1.45, 0, -1.5708);
  if (S.kind === 'flach') { b.box(W + 0.3, 0.45, D + 0.3, S.roof, 0, H + 0.1, 0); b.box(W * 0.5, 1.5, D * 0.6, S.wall, -W * 0.22, H + 0.9, -0.4, 0, 0, 0, { c2: S.wall2 }); b.box(W * 0.5 + 0.2, 0.25, D * 0.6 + 0.2, S.roof, -W * 0.22, H + 1.7, -0.4); for (let i = -2; i <= 2; i++) b.cyl(0.07, 0.07, 0.7, 0x8a5a3a, i * 0.85, H - 0.25, D / 2 + 0.2, 1.57); b.box(2.4, 0.05, 1.2, v > 0.5 ? 0x2d8c8c : 0xd8574a, 0, 2.25, D / 2 + 0.6, 0.25); }
  else {
    const rise = S.stilt ? 2.0 : 2.3, over = 0.55, L = Math.hypot(W / 2 + over, rise), an = Math.atan2(rise, W / 2 + over), sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, rise * W / (W + 2 * over))]);
    b.add(new THREE.ExtrudeGeometry(sh, { depth: D - 0.02, bevelEnabled: false }), S.wall, mat(0, H, -D / 2 + 0.01)); w.box(0.6, 0.6, 0.05, 0xffe2a0, 0, H + 0.75, D / 2 + 0.03); b.box(0.75, 0.09, 0.1, S.trim, 0, H + 0.42, D / 2 + 0.04);
    const under = new THREE.Color(S.roof === 0xffffff ? 0x7a3f34 : S.roof).multiplyScalar(0.72).getHex();
    for (const s of [-1, 1]) { const cx = s * (W / 2 + over) / 2, cy = H + rise / 2 - 0.02; b.box(L + 0.12, 0.2, D + 1.1, under, cx, cy, 0, 0, 0, -s * an); for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; b.box(L / 4 + 0.1, 0.12, D + 1.2, new THREE.Color(S.roof).offsetHSL(0, 0, S.roof === 0xffffff ? 0 : (i % 2) * 0.035).getHex(), s * (W / 2 + over) * t, H + rise * (1 - t) + 0.16, 0, 0, 0, -s * (an - 0.07)); } }
    b.box(0.35, 0.2, D + 1.25, S.roof === 0xffffff ? 0xf4faff : under, 0, H + rise + 0.2, 0); b.box(0.62, 1.7, 0.62, 0xb5826a, 1.2, H + rise * 0.75, -0.8); b.box(0.78, 0.2, 0.78, S.roof === 0xffffff ? 0xffffff : 0x8a6252, 1.2, H + rise * 0.75 + 0.9, -0.8);
  }
  for (const s of [-1, 1]) { b.box(1.1, 0.28, 0.34, 0x9a6c46, s * 1.45, 0.62, zf + 0.28); for (let i = 0; i < 5; i++) b.ball(0.12, [0xff7f8a, 0xffd35c, 0xffffff, 0xc58af0][(i + (v * 9 | 0)) % 4], s * 1.45 - 0.42 + i * 0.21, 0.84, zf + 0.3); }
  b.pop(); w.pop();
}

const LAND = [
  (b, w, x) => { b.cyl(1.35, 2.1, 7, 0xfdf3df, 0, 3.5, 0, 0, 0, 0, 12, { c2: 0xe0c79d }); b.add(new THREE.ConeGeometry(1.8, 1.9, 12), 0xd9604a, mat(0, 7.9, 0), { c2: 0xa8412f }); b.box(1, 1.9, 0.3, 0x8a5f3e, 0, 0.95, 2.02); w.box(0.7, 0.8, 0.12, 0xffe2a0, 0, 3.6, 1.72); w.box(0.6, 0.7, 0.12, 0xffe2a0, 0, 5.4, 1.52); const f = new Builder(); f.cyl(0.18, 0.18, 0.9, 0x6e4a2e, 0, 0, 0, 1.57); for (let i = 0; i < 4; i++) { f.push(mat(0, 0, 0.3, 0, 0, i * 1.5708)); f.box(0.14, 3.7, 0.1, 0x8a5f3e, 0, 1.9, 0); f.box(0.75, 2.7, 0.05, 0xfff6e4, 0.36, 2.3, 0); for (let k = 0; k < 5; k++) f.box(0.8, 0.05, 0.08, 0xb98a57, 0.36, 1.1 + k * 0.6, 0); f.pop(); } x.spin = { g: f, p: [0, 6.7, 1.75] }; },
  (b, w) => { b.ball(1.25, 0xffffff, 1.6, 0.95, 1.2); b.ball(0.92, 0xffffff, 1.6, 2.5, 1.2); b.ball(0.68, 0xffffff, 1.6, 3.75, 1.2); b.add(new THREE.ConeGeometry(0.13, 0.75, 8), 0xf08a3c, mat(1.6, 3.75, 2.1, 1.57)); for (const s of [-1, 1]) { b.ball(0.08, 0x2a2a33, 1.6 + s * 0.24, 3.93, 1.8); b.cyl(0.04, 0.05, 1.5, 0x6b4a34, 1.6 + s * 1.3, 2.8, 1.2, 0, 0, -s * 1.0, 5); } for (let i = 0; i < 3; i++) b.ball(0.09, 0x2a2a33, 1.6, 2.2 + i * 0.32, 2.1 - i * 0.02); b.cyl(0.8, 0.8, 0.1, 0x33405c, 1.6, 4.25, 1.2, 0, 0, 0, 16); b.cyl(0.5, 0.55, 0.75, 0x33405c, 1.6, 4.65, 1.2, 0, 0, 0, 16); b.cyl(0.57, 0.57, 0.14, 0xe2574c, 1.6, 4.42, 1.2, 0, 0, 0, 16); for (let i = 0; i < 6; i++) { b.add(new THREE.ConeGeometry(2.3 - i * 0.34, 2.0, 11), 0x3f8a6c, mat(-1.8, 1.9 + i * 1.15, -0.6, 0, i, 0), { c2: 0x1f5348 }); for (let k = 0; k < 7 - i; k++) { const a = k * 6.28 / (7 - i) + i, r = 2.1 - i * 0.33; w.ball(0.13, [0xffd35c, 0xff6a5a, 0x7ad0ff][(k + i) % 3], -1.8 + Math.cos(a) * r, 1.15 + i * 1.15, -0.6 + Math.sin(a) * r); } } w.add(new THREE.OctahedronGeometry(0.4), 0xffe27a, mat(-1.8, 9.0, -0.6)); },
  (b, w) => { b.cyl(0.7, 1.4, 6, 0x7a5238, 0, 2.8, 0, 0, 0, 0, 10, { c2: 0x55372a }); for (const [x, y, z, r, s] of [[0, 9, 0, 3.4, 1], [2.4, 7.4, 0.8, 2.3, 2], [-2.4, 7.7, -0.6, 2.5, 3], [0.4, 7.2, -2.4, 2.2, 4], [-0.4, 11.2, 0.3, 2.1, 5]]) b.add(blob(r, 3, 1, 0.82, 1, 0.09, s), 0xffb648, mat(x, y, z), { c2: 0xc64f2a }); b.push(mat(0.3, 4.2, 1.5, 0, 0, 0)); b.box(3.2, 0.18, 2.6, 0xb98a57, 0, 0, 0); b.box(2.1, 1.7, 1.6, 0xd9a468, 0, 0.95, -0.2); b.add(new THREE.ConeGeometry(1.9, 1.2, 4), 0xc8453c, mat(0, 2.4, -0.2, 0, 0.785)); w.box(0.5, 0.55, 0.05, 0xffe2a0, 0.5, 1.05, 0.63); b.box(0.6, 1.1, 0.06, 0x57352a, -0.45, 0.65, 0.63); for (let i = 0; i < 9; i++) b.box(0.07, 0.6, 0.07, 0x8a5f3e, -1.5 + i * 0.375, 0.35, 1.25); b.box(3.2, 0.07, 0.09, 0x8a5f3e, 0, 0.67, 1.25); b.pop(); for (let i = 0; i < 11; i++) b.box(0.55, 0.06, 0.1, 0x8a5f3e, 1.4, 0.3 + i * 0.37, 2.75); for (const [x, z, s] of [[-2.4, 2.4, 0.6], [-3.1, 1.5, 0.42], [2.9, 1.9, 0.5]]) { for (let i = 0; i < 6; i++) b.ball(s * 0.75, i % 2 ? 0xf08a2c : 0xe27a20, x + Math.cos(i * 1.05) * s * 0.4, s * 0.62, z + Math.sin(i * 1.05) * s * 0.4, [1, 0.95, 1]); b.cyl(0.05, 0.08, 0.3, 0x5f7a3a, x, s * 1.4, z); } },
  (b) => { const c = 0xd98256, d = { c2: 0xa94f38, flat: true }; b.add(blob(2.2, 1, 0.9, 2.2, 0.9, 0.12, 1), c, mat(-3.0, 3.2, 0), d); b.add(blob(2.0, 1, 0.85, 2.2, 0.95, 0.12, 4), c, mat(3.2, 3.0, 0), d); for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + i * 0.127); b.add(blob(1.55, 1, 1, 0.9, 1, 0.14, i), i % 2 ? 0xe59a68 : c, mat(-Math.cos(a) * 3.3, 5.6 + Math.sin(a) * 2.3, 0), d); } },
  (b, w, x) => { for (let i = 0; i < 6; i++) b.cyl(1.55 - i * 0.12, 1.67 - i * 0.12, 1.6, i % 2 ? 0xe2574c : 0xffffff, 0, 1.4 + i * 1.6, 0, 0, 0, 0, 16); b.cyl(2.3, 2.6, 0.9, 0x9c9488, 0, 0.4, 0, 0, 0, 0, 14); b.cyl(1.45, 1.2, 0.35, 0x33505c, 0, 10.3, 0, 0, 0, 0, 16); w.cyl(0.72, 0.72, 1.3, 0xffeaa0, 0, 11.1, 0, 0, 0, 0, 12); for (let i = 0; i < 8; i++) b.box(0.07, 1.3, 0.07, 0x33505c, Math.cos(i * 0.785) * 0.8, 11.1, Math.sin(i * 0.785) * 0.8); b.add(new THREE.ConeGeometry(1.2, 1.1, 16), 0xe2574c, mat(0, 12.3, 0)); b.box(0.9, 1.7, 0.3, 0x33505c, 0, 1.7, 1.6); x.beam = [0, 11.1, 0]; },
  (b, w) => { for (const [x, z, h, r, c, s] of [[0, 0, 7.5, 3.4, 0xa35fd0, 1], [2.8, 1.2, 4.2, 2.0, 0xd9576a, 2], [-2.6, 1.4, 5.0, 2.2, 0x4f9bb0, 3]]) { b.cyl(r * 0.18, r * 0.28, h, 0xf3e9d8, x, h / 2, z, 0, 0, 0.03 * (s - 2), 12, { c2: 0xb5a386 }); b.add(new THREE.SphereGeometry(r, 22, 9, 0, 6.2832, 0, 1.5), c, mat(x, h - 0.3, z, 0, 0, 0, [1, 0.72, 1]), { c2: new THREE.Color(c).multiplyScalar(0.62).getHex() }); w.cyl(r * 0.97, r * 0.35, 0.35, 0xffe9c4, x, h - 0.3, z, 0, 0, 0, 22); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * (0.25 + (i % 3) * 0.24); b.ball(r * 0.09, 0xfff4fb, x + Math.cos(a) * q, h - 0.3 + Math.sqrt(r * r - q * q) * 0.72, z + Math.sin(a) * q, [1, 0.4, 1]); } } },
  (b, w) => { b.box(5.4, 3, 4, 0xc8553d, 0, 1.5, 0, 0, 0, 0, { c2: 0x96402f }); for (const s of [-1, 1]) { b.box(2.2, 0.2, 4.7, 0x8c78b8, s * 2.35, 3.75, 0, 0, 0, -s * 0.95); b.box(2.0, 0.2, 4.7, 0x9d86c9, s * 0.85, 4.95, 0, 0, 0, -s * 0.42); b.box(0.14, 2.5, 0.08, 0xffffff, s * 1.1, 1.25, 2.04); b.box(0.1, 3.1, 0.08, 0xffffff, s * 0.5, 1.25, 2.04, 0, 0, s * 0.7); } const sh = new THREE.Shape([[-2.7, 0], [2.7, 0], [1.6, 1.6], [0, 2.2], [-1.6, 1.6]].map(p => new THREE.Vector2(...p))); b.add(new THREE.ExtrudeGeometry(sh, { depth: 3.9, bevelEnabled: false }), 0xc8553d, mat(0, 3, -1.95)); b.box(2.4, 0.12, 0.08, 0xffffff, 0, 2.5, 2.04); w.box(0.9, 0.9, 0.06, 0xffe2a0, 0, 3.8, 1.98); for (let i = 0; i < 4; i++) { b.cyl(0.55, 0.55, 0.9, 0xe8c566, 3.6, 0.55 + (i === 3 ? 1.05 : 0), -1.2 + (i % 3) * 1.15 + (i === 3 ? 1.1 : 0), 0, 0, 1.57, 14); } },
];

export function buildTowns(world, towns, scene) {
  const matB = new THREE.MeshLambertMaterial({ vertexColors: true }), matW = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8c4d0 }), out = [], hubs = [];
  for (const T of towns.plans) {
    const h = T.hub, S = STYLE[h.i], b = new Builder(), w = new Builder(), extra = {}, ac = col(h.accent).getHex();
    for (const it of T.items) {
      const m = mat(it.x, h.y, it.z, 0, it.yaw, 0, it.s); b.push(m); w.push(m); const x = {};
      if (it.t === 'haus') house(b, w, S, it.v);
      if (it.t === 'wahrzeichen') { LAND[h.i](b, w, x); if (x.spin) { const g = new THREE.Mesh(x.spin.g.build(), matB); g.castShadow = true; const p = new THREE.Vector3(...x.spin.p).applyMatrix4(m); g.position.copy(p); g.rotation.y = it.yaw; scene.add(g); extra.spin = g; } if (x.beam) extra.light = new THREE.Vector3(...x.beam).applyMatrix4(m); }
      if (it.t === 'depot') { // offene Ladestation mit Markise
        b.box(5.4, 0.22, 2.5, 0xb98a57, 0, 0.1, 0); for (const q of [-1, 1]) for (const z of [-1, 1]) b.box(0.16, 2.9, 0.16, 0x7a5333, q * 2.5, 1.5, z * 1.05); b.box(5.2, 2.4, 0.12, 0xd9b483, 0, 1.4, -1.05); b.box(2.6, 1.0, 0.6, 0xc79a66, -1.1, 0.7, 0.65); b.box(2.8, 0.1, 0.8, 0x8a5f3e, -1.1, 1.22, 0.65);
        for (let i = 0; i < 9; i++) b.box(0.62, 0.09, 3.2, i % 2 ? 0xffffff : ac, -2.5 + i * 0.625, 3.0, 0.25, 0.16); for (let i = 0; i < 9; i++) b.cyl(0.31, 0.31, 0.09, i % 2 ? 0xffffff : ac, -2.5 + i * 0.625, 2.72, 1.83, 1.57 + 0.16, 0, 0, 12);
        for (const [x1, y1, s1, c1] of [[1.2, 0.55, 0.75, 0xc99663], [1.95, 0.5, 0.62, 0xb98350], [1.45, 1.2, 0.55, 0xd8ab78]]) { b.box(s1, s1, s1, c1, x1, y1, -0.45, 0, x1, 0); b.box(s1 * 0.16, s1 * 1.01, s1 * 1.01, 0xead2a4, x1, y1, -0.45, 0, x1, 0); }
      }
      b.pop(); w.pop();
    }
    for (const l of T.lamps) { b.cyl(0.07, 0.11, 2.9, 0x4a4038, l.x, h.y + 1.45, l.z); b.cyl(0.3, 0.12, 0.16, 0x4a4038, l.x, h.y + 3.3, l.z, 0, 0, 0, 8); w.ball(0.2, 0xffdf90, l.x, h.y + 3.02, l.z); }
    // Zaunstücke und Blumenkübel
    const r = rng(300 + h.i); for (const it of T.items) for (const s of [-1, 1]) { const a = it.a + s * 0.27, d = it.t === 'depot' ? 16 : 17.5, x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d; if (h.angles.some(q => Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) < 0.36)) continue; b.push(mat(x, h.y, z, 0, a)); b.cyl(0.42, 0.32, 0.6, 0xb5694a, 0, 0.3, 0, 0, 0, 0, 10); b.add(blob(0.45, 2, 1, 0.8, 1, 0.12, r() * 9), h.i === 1 ? 0xe8f2f8 : 0x7fb850, mat(0, 0.8, 0)); for (let i = 0; i < 6; i++) b.ball(0.08, ac, Math.cos(i * 1.05) * 0.33, 0.95, Math.sin(i * 1.05) * 0.33); b.pop(); }
    const m = new THREE.Mesh(b.build(), matB); m.castShadow = m.receiveShadow = true; const mw = new THREE.Mesh(w.build(), matW); scene.add(m, mw);
    // Haltekreis
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.4, 5.9, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: h.accent, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); ring.position.set(h.x, h.y + 0.1, h.z); scene.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 90, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: col(h.accent) }, a: { value: 0 } }, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c,a*pow(1.-y,1.6));}' })); beam.position.set(h.x, h.y + 45, h.z); scene.add(beam);
    const folk = critter(FOLK[h.i]), dp = T.depot; folk.position.set(dp.x + Math.sin(dp.yaw) * 2.6 + Math.cos(dp.yaw) * 1.7, h.y + 0.02, dp.z + Math.cos(dp.yaw) * 2.6 - Math.sin(dp.yaw) * 1.7); folk.rotation.y = dp.yaw; folk.scale.setScalar(1.15); scene.add(folk);
    const drop = []; for (let i = 0; i < 24; i++) { const c = i % 6, l = i / 6 | 0; drop.push([dp.x + Math.sin(dp.yaw) * (2.4 + (l % 2) * 0.95) - Math.cos(dp.yaw) * (0.2 + c * 0.85), h.y + 0.05 + (l > 1 ? 0.5 : 0), dp.z + Math.cos(dp.yaw) * (2.4 + (l % 2) * 0.95) + Math.sin(dp.yaw) * (0.2 + c * 0.85)]); }
    hubs.push({ ...h, plan: T, folk, folkName: FOLK[h.i].name, ring, beam, drop, ...extra }); out.push(m, mw);
  }
  return { hubs, matW };
}
