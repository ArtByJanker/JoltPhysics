// Ladung: Kistentypen, Packen auf dem Dachträger und die Physik der Spanngurte und Expander.
import { rng, clamp } from './world.js';

export const RACK = { x: 0, y: 1.19, z: -0.32, w: 1.5, l: 2.4 }; // Ladefläche im Jeep-Koordinatensystem
export const BOX_TYPES = [
  { key: 'karton-s', name: 'Kleiner Karton', skin: 'karton', s: [0.42, 0.3, 0.34], m: 5 },
  { key: 'karton-m', name: 'Karton', skin: 'karton', s: [0.6, 0.42, 0.46], m: 11 },
  { key: 'karton-l', name: 'Großer Karton', skin: 'karton', s: [0.86, 0.46, 0.66], m: 19 },
  { key: 'kiste-m', name: 'Holzkiste', skin: 'holz', s: [0.62, 0.44, 0.62], m: 26 },
  { key: 'kiste-l', name: 'Lange Holzkiste', skin: 'holz', s: [1.3, 0.32, 0.4], m: 30 },
  { key: 'koffer', name: 'Reisekoffer', skin: 'koffer', s: [0.74, 0.25, 0.5], m: 13 },
  { key: 'geschenk', name: 'Geschenk', skin: 'geschenk', s: [0.38, 0.36, 0.38], m: 5 },
  { key: 'kuehl', name: 'Kühlbox', skin: 'kuehl', s: [0.62, 0.38, 0.4], m: 17 },
  { key: 'paket', name: 'Flaches Paket', skin: 'karton', s: [0.94, 0.17, 0.62], m: 9 },
  { key: 'paeckchen', name: 'Päckchen', skin: 'papier', s: [0.3, 0.2, 0.24], m: 3 },
];

// Greedy-Packer auf einem Höhenraster: große Kisten zuerst, jeweils tiefste gut abgestützte Stelle.
export function pack(boxes, seed = 1) {
  const g = 0.05, W = Math.round(RACK.w / g), L = Math.round(RACK.l / g), H = new Float32Array(W * L), r = rng(seed), out = [], left = [];
  const order = boxes.slice().sort((a, b) => b.s[0] * b.s[2] * (1 + b.m / 60) - a.s[0] * a.s[2] * (1 + a.m / 60));
  for (const b of order) {
    let best = null;
    for (const rot of [0, 1]) {
      const bw = rot ? b.s[2] : b.s[0], bl = rot ? b.s[0] : b.s[2], cw = Math.ceil((bw + 0.012) / g - 1e-6), cl = Math.ceil((bl + 0.012) / g - 1e-6);
      for (let j = 0; j + cl <= L; j++) for (let i = 0; i + cw <= W; i++) {
        let top = 0; for (let q = 0; q < cl; q++) for (let p = 0; p < cw; p++) top = Math.max(top, H[(j + q) * W + i + p]);
        if (top + b.s[1] > 1.02) continue;
        let sup = 0; for (let q = 0; q < cl; q++) for (let p = 0; p < cw; p++) if (H[(j + q) * W + i + p] > top - 0.025) sup++;
        sup /= cw * cl; if (top > 0 && sup < 0.72) continue;
        const x = (i + cw / 2) * g - RACK.w / 2, z = (j + cl / 2) * g - RACK.l / 2;
        const score = (top + b.s[1]) * 3 + (top > 0 ? (1 - sup) * 2 : 0) + (top > 0 ? 0.5 : -0.25) * (Math.abs(x) + Math.abs(z) * 0.6) + r() * 0.03;
        if (!best || score < best.score) best = { score, i, j, cw, cl, top, rot, x, z };
      }
    }
    if (!best) { left.push(b); continue; }
    for (let q = 0; q < best.cl; q++) for (let p = 0; p < best.cw; p++) H[(best.j + q) * W + best.i + p] = best.top + b.s[1] + 0.004;
    out.push({ box: b, p: [RACK.x + best.x, RACK.y + best.top + b.s[1] / 2 + 0.004, RACK.z + best.z], yaw: best.rot ? Math.PI / 2 : 0 });
  }
  return { placed: out, left };
}

const EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// Ein Gurt liegt in der Ebene (Anker A, Anker B, Hochachse). Sein Weg ist die obere konvexe Hülle der Schnittpunkte
// mit allen Kisten: genau die Form eines straffen Seils. Die Zugkraft folgt aus der Dehnung.
export class Strap {
  constructor(kind, a, b, color) {
    this.kind = kind; this.color = color; this.a = a; this.b = b;
    const elastic = kind === 'expander';
    this.k = elastic ? 1300 : 6500; this.c = elastic ? 25 : 130; this.pre = elastic ? 280 : 850; this.max = elastic ? 900 : 2600;
    this.L0 = 0; this.L = 0; this.T = 0; this.prev = -1; this.ramp = 0; this.nodes = [];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); this.span = l; this.u = [dx / l, 0, dz / l]; this.n = [-dz / l, 0, dx / l];
  }
  // boxes: [{c:[x,y,z], ax:[[..],[..],[..]] (Halbachsen)}] im Jeep-System
  route(boxes) {
    const { a, u, n } = this, pts = [{ s: this.span, t: 0, p: this.b, box: -1, g: 0 }], d = [], V = [];
    for (let bi = 0; bi < boxes.length; bi++) {
      const o = boxes[bi], rx = o.c[0] - a[0], rz = o.c[2] - a[2], cd = rx * n[0] + rz * n[2], X = o.ax;
      const ext = Math.abs(X[0][0] * n[0] + X[0][2] * n[2]) + Math.abs(X[1][0] * n[0] + X[1][2] * n[2]) + Math.abs(X[2][0] * n[0] + X[2][2] * n[2]);
      if (Math.abs(cd) >= ext) continue;
      for (let i = 0; i < 8; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1; const v = V[i] || (V[i] = [0, 0, 0]); for (let q = 0; q < 3; q++) v[q] = o.c[q] + sx * X[0][q] + sy * X[1][q] + sz * X[2][q]; d[i] = (v[0] - a[0]) * n[0] + (v[2] - a[2]) * n[2]; }
      for (const [i, j] of EDGE) if (d[i] * d[j] < 0) {
        const f = d[i] / (d[i] - d[j]), A = V[i], B = V[j], p = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f];
        const s = (p[0] - a[0]) * u[0] + (p[2] - a[2]) * u[2], t = p[1] - a[1]; if (t > 0.03) pts.push({ s, t, p, box: bi, g: Math.atan2(t, s) });
      }
    }
    pts.sort((p, q) => p.g - q.g || p.s - q.s);
    const h = [{ s: 0, t: 0, p: a, box: -1 }];
    for (const p of pts) { while (h.length > 1) { const x = h[h.length - 2], y = h[h.length - 1]; if ((y.s - x.s) * (p.t - x.t) - (y.t - x.t) * (p.s - x.s) <= 1e-7) h.pop(); else break; } h.push(p); }
    let L = 0; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length]; if (i) L += Math.hypot(q.s - p.s, q.t - p.t); }
    this.nodes = h; this.L = L; return h;
  }
  tension(dt) {
    if (this.prev < 0) this.prev = this.L;
    const v = clamp((this.L - this.prev) / dt, -3, 3); this.prev = this.L;
    let T = this.k * (this.L - this.L0) + (this.L > this.L0 ? this.c * v : 0);
    if (T > this.max) { if (this.kind !== 'expander') this.L0 += (T - this.max) / this.k * 0.25; T = this.max; } // Ratsche rutscht unter Überlast
    if (this.kind !== 'expander') this.L0 += clamp(Math.abs(v) - 0.12, 0, 1) * dt * 0.0012;       // Gurt setzt sich durch Gerüttel
    return this.T = Math.max(0, T) * this.ramp;
  }
  tighten(f = 1) { this.L0 = this.L - this.pre * f / this.k; this.prev = this.L; }
  get health() { return clamp(this.T / this.pre, 0, 1.4); }
}

// Gurtplan: drei Quergurte an Stellen, die möglichst viele Kisten treffen, ein Längsgurt, zwei gekreuzte Expander.
export function planStraps(placed) {
  const Y = RACK.y - 0.05, hx = RACK.w / 2 + 0.09, hz = RACK.l / 2 + 0.07, z0 = RACK.z;
  const spans = placed.map(p => ({ z0: p.p[2] - (p.yaw ? p.box.s[0] : p.box.s[2]) / 2, z1: p.p[2] + (p.yaw ? p.box.s[0] : p.box.s[2]) / 2, x0: p.p[0] - (p.yaw ? p.box.s[2] : p.box.s[0]) / 2, x1: p.p[0] + (p.yaw ? p.box.s[2] : p.box.s[0]) / 2, top: p.p[1] + p.box.s[1] / 2 }));
  const hit = new Set(), pick = (lo, hi, gap, used, key) => { let bv = -1, bp = (lo + hi) / 2; for (let v = lo; v <= hi + 1e-6; v += 0.05) { if (used.some(q => Math.abs(q - v) < gap)) continue; let sc = 0; spans.forEach((s, i) => { const m = Math.min(v - s[key + '0'], s[key + '1'] - v); if (m > 0.09) sc += (hit.has(i) ? 0.25 : 1) * s.top * Math.min(1, m / 0.12); }); if (sc > bv) { bv = sc; bp = v; } } used.push(bp); spans.forEach((s, i) => { if (bp > s[key + '0'] + 0.09 && bp < s[key + '1'] - 0.09) hit.add(i); }); return bp; };
  const uz = [], ux = [], out = [], col = [0xf08a24, 0x2f7fc4, 0xe2574c];
  for (let i = 0; i < 3; i++) { const z = pick(z0 - hz + 0.22, z0 + hz - 0.22, 0.42, uz, 'z'); out.push(new Strap('gurt', [-hx, Y, z], [hx, Y, z], col[i])); }
  const x = pick(-hx + 0.28, hx - 0.28, 0.4, ux, 'x'); out.push(new Strap('gurt', [x, Y, z0 - hz], [x, Y, z0 + hz], 0x3a9d6e));
  out.push(new Strap('expander', [-hx, Y, z0 - hz + 0.2], [hx, Y, z0 + hz - 0.2], 0xd8344f), new Strap('expander', [hx, Y, z0 - hz + 0.3], [-hx, Y, z0 + hz - 0.3], 0x2aa7a0));
  return out;
}

let uid = 1;
export function makeOrder(r, from, hubCount, count) {
  // Paletten aus sehr unterschiedlich großen Stücken; Ziele bevorzugt in zwei bis drei Orten.
  const dests = []; while (dests.length < Math.min(3, hubCount - 1)) { const d = r() * hubCount | 0; if (d !== from && !dests.includes(d)) dests.push(d); }
  const must = [2, 4, 5, 3, 1, 7, 0, 6, 9], out = [];
  for (let i = 0; i < count; i++) { const t = BOX_TYPES[i < must.length && r() < 0.75 ? must[i] : r() * BOX_TYPES.length | 0], f = 0.92 + r() * 0.16; out.push({ id: uid++, type: t.key, name: t.name, skin: t.skin, s: t.s.map(v => +(v * f).toFixed(3)), m: +(t.m * (0.8 + r() * 0.5)).toFixed(1), dest: dests[Math.min(dests.length - 1, r() * dests.length | 0)], cond: 1, hue: r() }); }
  return out;
}
