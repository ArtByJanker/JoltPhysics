// Jeep-Modell, Kisten und sichtbare Gurte.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, Builder, mat, col } from './gfx.js';
import { critter } from './towns.js';
import { JEEP } from './physics.js';
import { RACK } from './cargo.js';

export const PAINTS = [['Tomatenrot', 0xd9503f, 0], ['Himmelblau', 0x5fa9cf, 0], ['Senfgelb', 0xeab03c, 0], ['Moosgrün', 0x6f9355, 120], ['Sahne', 0xf3e6cc, 200], ['Flieder', 0xa98bd0, 300], ['Lachsrosa', 0xf29a8b, 400], ['Petrol', 0x2b7a80, 550], ['Nachtblau', 0x2f4270, 750]];

export function buildJeepModel() {
  const g = new THREE.Group(), body = new Builder(), dark = new Builder(), rb = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 3, r), paint = new THREE.MeshStandardMaterial({ color: PAINTS[0][1], roughness: 0.42, metalness: 0.02 }), trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  // Karosserie (einfarbig, umlackierbar)
  body.add(rb(1.56, 0.5, 3.62, 0.12), 0xffffff, mat(0, 0.14, 0)); body.add(rb(1.34, 0.28, 1.25, 0.1), 0xffffff, mat(0, 0.46, 1.12)); body.add(rb(1.5, 0.34, 2.1, 0.08), 0xffffff, mat(0, 0.5, -0.52));
  body.add(rb(1.46, 0.09, 2.04, 0.04), 0xffffff, mat(0, 1.09, -0.5)); for (const s of [-1, 1]) { for (const z of [0.46, -0.42, -1.44]) body.add(rb(0.09, 0.56, 0.11, 0.03), 0xffffff, mat(s * 0.67, 0.84, z, z > 0.4 ? -0.12 : 0)); for (const z of [JEEP.front, JEEP.rear]) { body.add(rb(0.34, 0.12, 1.08, 0.05), 0xffffff, mat(s * 0.82, 0.3, z)); body.add(rb(0.34, 0.12, 0.34, 0.05), 0xffffff, mat(s * 0.82, 0.16, z + 0.58, 0.95)); body.add(rb(0.34, 0.12, 0.34, 0.05), 0xffffff, mat(s * 0.82, 0.16, z - 0.58, -0.95)); } }
  const mb = new THREE.Mesh(body.build(), paint); g.add(mb);
  // Anbauteile
  const D = 0x33302e, C = 0xf4ead6, W = 0xb98452;
  dark.add(rb(1.3, 0.3, 3.3, 0.05), D, mat(0, -0.12, 0)); dark.add(rb(1.74, 0.17, 0.2, 0.06), D, mat(0, 0.02, 1.95)); dark.add(rb(1.74, 0.17, 0.18, 0.06), D, mat(0, 0.02, -1.92));
  dark.add(rb(1.16, 0.32, 0.06, 0.03), C, mat(0, 0.32, 1.81)); for (let i = 0; i < 6; i++) dark.box(0.055, 0.22, 0.03, D, -0.25 + i * 0.1, 0.32, 1.845);
  for (const s of [-1, 1]) { dark.cyl(0.165, 0.165, 0.09, D, s * 0.44, 0.34, 1.82, 1.57, 0, 0, 20); dark.cyl(0.06, 0.06, 0.05, 0xf59a2c, s * 0.68, 0.34, 1.8, 1.57, 0, 0, 12); dark.add(new THREE.TorusGeometry(0.045, 0.015, 6, 12), 0xe25a48, mat(s * 0.42, 0.02, 2.07)); dark.add(rb(0.16, 0.13, 0.05, 0.02), D, mat(s * 0.88, 0.76, 0.5)); dark.box(0.14, 0.03, 0.03, D, s * 0.78, 0.7, 0.5); dark.add(rb(0.12, 0.06, 1.35, 0.03), D, mat(s * 0.86, -0.14, 0)); dark.box(0.015, 0.4, 0.02, D, s * 0.785, 0.35, 0.02); dark.box(0.02, 0.035, 0.15, C, s * 0.79, 0.45, -0.22); dark.box(0.012, 0.09, 2.2, C, s * 0.785, 0.24, 0); }
  dark.box(0.52, 0.14, 0.02, 0xffffff, 0, 0.03, -2.02); dark.box(0.04, 0.14, 0.021, 0x3a68b8, -0.24, 0.03, -2.022); dark.cyl(0.03, 0.03, 0.5, D, 0.77, 0.75, 0.62); dark.cyl(0.06, 0.05, 0.14, D, 0.77, 1.02, 0.62); dark.cyl(0.04, 0.04, 0.3, 0x6a6460, -0.5, -0.16, -1.95, 1.57);
  // Innenraum
  dark.add(rb(0.5, 0.5, 0.14, 0.05), 0xa8714a, mat(0.33, 0.62, -0.42, -0.15)); dark.add(rb(0.5, 0.5, 0.14, 0.05), 0xa8714a, mat(-0.33, 0.62, -0.42, -0.15)); dark.add(new THREE.TorusGeometry(0.15, 0.02, 6, 16), D, mat(0.33, 0.78, 0.18, -0.4)); dark.box(1.3, 0.1, 0.24, D, 0, 0.62, 0.36);
  // Dachträger
  const R = RACK, hx = R.w / 2 + 0.03, hz = R.l / 2 + 0.03; for (const s of [-1, 1]) { dark.cyl(0.026, 0.026, R.l + 0.08, D, s * hx, R.y + 0.12, R.z, 1.57); dark.cyl(0.026, 0.026, R.w + 0.08, D, 0, R.y + 0.12, R.z + s * hz, 0, 0, 1.57); dark.box(0.05, 0.05, R.l + 0.1, D, s * hx, R.y - 0.03, R.z); dark.box(R.w + 0.1, 0.05, 0.05, D, 0, R.y - 0.03, R.z + s * hz); for (let i = 0; i < 5; i++) dark.cyl(0.018, 0.018, 0.14, D, s * hx, R.y + 0.05, R.z - hz + i * hz / 2); for (const z of [-1, 0, 1]) dark.cyl(0.03, 0.03, 0.12, D, s * 0.62, R.y - 0.08, R.z - 0.18 + z * 0.8); }
  for (let i = 0; i < 9; i++) dark.box(R.w, 0.025, 0.16, i % 2 ? W : 0xc9955f, 0, R.y - 0.015, R.z - R.l / 2 + 0.13 + i * 0.268);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) { dark.cyl(0.085, 0.07, 0.09, D, x, R.y + 0.12, R.z + hz + 0.07, 1.57, 0, 0, 14); }
  // Ersatzrad
  dark.add(new THREE.TorusGeometry(0.29, 0.125, 10, 22), 0x2c2a2a, mat(0, 0.52, -1.75)); dark.cyl(0.19, 0.19, 0.12, C, 0, 0.52, -1.77, 1.57, 0, 0, 16);
  const mt = new THREE.Mesh(dark.build(), trim); g.add(mt);
  const glass = new Builder(); glass.box(1.24, 0.46, 0.03, 0xffffff, 0, 0.86, 0.47, -0.12); glass.box(1.22, 0.4, 0.03, 0xffffff, 0, 0.86, -1.48); for (const s of [-1, 1]) { glass.box(0.02, 0.4, 0.76, 0xffffff, s * 0.68, 0.86, 0.02); glass.box(0.02, 0.4, 0.92, 0xffffff, s * 0.68, 0.86, -0.93); }
  g.add(new THREE.Mesh(glass.build(), new THREE.MeshStandardMaterial({ color: 0xbfe4ee, transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false })));
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe3a0, emissiveIntensity: 0.25 }), lb = new Builder(); for (const s of [-1, 1]) lb.cyl(0.13, 0.13, 0.05, 0xffffff, s * 0.44, 0.34, 1.86, 1.57, 0, 0, 20); for (const x of [-0.45, -0.15, 0.15, 0.45]) lb.cyl(0.068, 0.068, 0.03, 0xffffff, x, R.y + 0.12, R.z + hz + 0.12, 1.57, 0, 0, 14); g.add(new THREE.Mesh(lb.build(), lampM));
  const brakeM = new THREE.MeshStandardMaterial({ color: 0xc02820, emissive: 0xff2a18, emissiveIntensity: 0.2 }), bb = new Builder(); for (const s of [-1, 1]) bb.add(rb(0.13, 0.2, 0.05, 0.02), 0xffffff, mat(s * 0.66, 0.24, -1.83)); g.add(new THREE.Mesh(bb.build(), brakeM));
  // Fahrerin: ein Fuchs mit Schal
  const driver = critter({ body: 0xe8823c, belly: 0xfff0dc, ear: 'spitz', scarf: 0x2aa7a0 }); driver.scale.setScalar(0.56); driver.position.set(0.33, 0.05, -0.14); g.add(driver);
  // Wimpel
  const ant = new THREE.Group(); ant.position.set(-0.68, 1.1, -1.42); const ab = new Builder(); ab.cyl(0.008, 0.012, 1.2, D, 0, 0.6, 0); ant.add(new THREE.Mesh(ab.build(), trim)); const fl = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0.24, 0, 0, 0.12, -0.4], 3)), new THREE.MeshBasicMaterial({ color: 0xffd35c, side: THREE.DoubleSide })); fl.position.y = 0.94; ant.add(fl); g.add(ant);
  // Räder
  const wb = new Builder(), Rr = JEEP.wheelR, ww = JEEP.wheelW; wb.add(new THREE.LatheGeometry([[0.24, -ww / 2], [Rr - 0.05, -ww / 2], [Rr - 0.015, -ww / 2 + 0.05], [Rr - 0.015, ww / 2 - 0.05], [Rr - 0.05, ww / 2], [0.24, ww / 2]].map(p => new THREE.Vector2(...p)), 26), 0x302d2d, mat(0, 0, 0, 0, 0, 1.5708));
  for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; for (const s of [-1, 1]) wb.box(ww * 0.44, 0.05, 0.075, 0x262424, s * ww * 0.25, Math.cos(a + s * 0.09) * (Rr - 0.012), Math.sin(a + s * 0.09) * (Rr - 0.012), a + s * 0.09, 0, 0); }
  for (const s of [-1, 1]) { wb.cyl(0.25, 0.25, 0.04, C, s * (ww / 2 - 0.035), 0, 0, 0, 0, 1.5708, 20); wb.cyl(0.08, 0.1, 0.05, 0x8a8078, s * (ww / 2 - 0.005), 0, 0, 0, 0, -s * 1.5708, 12); for (let i = 0; i < 6; i++) wb.cyl(0.035, 0.035, 0.03, 0x6b625a, s * (ww / 2 - 0.01), Math.cos(i * 1.047) * 0.165, Math.sin(i * 1.047) * 0.165, 0, 0, 1.5708, 8); }
  const wg = wb.build(), wheels = [0, 1, 2, 3].map(i => { const o = new THREE.Group(), s = new THREE.Mesh(wg, trim); o.add(s); o.position.set((i % 2 ? -1 : 1) * JEEP.track, -0.4, i < 2 ? JEEP.front : JEEP.rear); g.add(o); s.castShadow = true; return { pivot: o, spin: s }; });
  g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, wheels, paint, lampM, brakeM, driver, ant };
}

// --- Kisten ---
const texCache = {}, geoCache = {};
export function boxTexture(skin, accent, initial, hue) {
  const k = skin + accent + (skin === 'koffer' || skin === 'geschenk' ? hue * 4 | 0 : ''); if (texCache[k]) return texCache[k];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); }, speck = (n, col) => { x.fillStyle = col; for (let i = 0; i < n; i++) x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 9, 1.5); };
  if (skin === 'karton') { R('#cf9f6a', 0, 0, S, S); speck(130, 'rgba(120,75,35,.14)'); R('rgba(120,75,35,.25)', 0, 0, S, 5); R('rgba(120,75,35,.25)', 0, S - 5, S, 5); R('rgba(120,75,35,.25)', 0, 0, 5, S); R('rgba(120,75,35,.25)', S - 5, 0, 5, S); R('#ecd9ae', 0, 108, S, 40); R('rgba(160,120,60,.35)', 0, 127, S, 2); x.fillStyle = 'rgba(90,55,30,.75)'; for (const q of [22, 52]) { x.beginPath(); x.moveTo(q, 62); x.lineTo(q + 11, 44); x.lineTo(q + 22, 62); x.fill(); x.fillRect(q + 7, 62, 8, 22); } }
  if (skin === 'holz') { for (let i = 0; i < 5; i++) { R(['#c8935a', '#bb844c', '#d09f68'][i % 3], 0, i * 51.2, S, 49); R('#7b5230', 0, i * 51.2 + 48, S, 4); } speck(120, 'rgba(90,55,25,.25)'); x.strokeStyle = '#8f6238'; x.lineWidth = 30; x.strokeRect(15, 15, S - 30, S - 30); x.strokeStyle = '#6c4726'; x.lineWidth = 3; x.strokeRect(31, 31, S - 62, S - 62); x.fillStyle = '#4c3a2c'; for (const a of [15, S - 15]) for (const b of [15, 128, S - 15]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } }
  if (skin === 'koffer') { R(['#a0523d', '#3f7c85', '#c08a3c', '#6d5a8f'][hue * 4 | 0], 0, 0, S, S); speck(80, 'rgba(255,255,255,.08)'); for (const a of [46, 186]) { R('#5e3a26', a, 0, 24, S); R('#e8c46a', a + 2, 112, 20, 28); } x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 10; x.strokeRect(5, 5, S - 10, S - 10); }
  if (skin === 'geschenk') { const p = [['#f7d6de', '#d8485e'], ['#cfe9f2', '#2e7fa8'], ['#fbe7b0', '#d9604a'], ['#d9ecc6', '#4c8a4a']][hue * 4 | 0]; R(p[0], 0, 0, S, S); x.fillStyle = '#ffffff'; for (let i = 0; i < 36; i++) { x.beginPath(); x.arc((i % 6) * 44 + 20, (i / 6 | 0) * 44 + 20 + (i % 2) * 14, 8, 0, 7); x.fill(); } R(p[1], 108, 0, 40, S); R(p[1], 0, 108, S, 40); }
  if (skin === 'kuehl') { R('#f4f7f6', 0, 0, S, S); R('#3f9ac0', 0, 78, S, S); R('#2c7a9c', 0, 78, S, 8); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 12; x.strokeRect(6, 6, S - 12, S - 12); }
  if (skin === 'papier') { R('#b98d5e', 0, 0, S, S); speck(160, 'rgba(255,230,190,.16)'); R('#f3ead8', 122, 0, 9, S); R('#f3ead8', 0, 122, S, 9); }
  if (skin !== 'geschenk') { R('#fffaf0', 146, 164, 86, 68); R(accent, 150, 168, 78, 60); x.fillStyle = '#fff'; x.font = '700 46px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initial, 189, 200); } else { x.fillStyle = accent; x.beginPath(); x.arc(196, 196, 36, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 40px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initial, 196, 199); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return texCache[k] = t;
}
const boxMats = {};
export function makeBoxMesh(def, hub) {
  const k = def.s.join(), t = boxTexture(def.skin, hub.accent, hub.town[0], def.hue), g = geoCache[k] ||= new RoundedBoxGeometry(...def.s, 2, def.skin === 'kuehl' ? 0.05 : 0.02);
  const m = new THREE.Mesh(g, boxMats[t.uuid] ||= new THREE.MeshLambertMaterial({ map: t })); m.castShadow = m.receiveShadow = true;
  if (def.skin === 'geschenk') { const b = new Builder(), c = 0xd8485e; for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.06, 0.02, 6, 12), c, mat(s * 0.06, 0, 0, 0, 0.4, 0)); const q = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); q.position.y = def.s[1] / 2 + 0.04; m.add(q); }
  if (def.skin === 'koffer') { const b = new Builder(); b.add(new THREE.TorusGeometry(0.08, 0.016, 6, 12, Math.PI), 0x5e3a26, mat(0, 0, 0)); const q = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); q.position.set(0, 0, def.s[2] / 2); q.rotation.x = Math.PI / 2; m.add(q); }
  return m;
}

// --- Gurte: Flachband bzw. Gummiseil entlang der physikalischen Linie ---
const stripe = {};
function strapTexture(kind, color) { const k = kind + color; if (stripe[k]) return stripe[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), h = '#' + color.toString(16).padStart(6, '0'); x.fillStyle = h; x.fillRect(0, 0, 64, 64); if (kind === 'gurt') { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 8, 64, 5); x.fillRect(0, 51, 64, 5); x.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 64); } else { x.strokeStyle = '#fff2c8'; x.lineWidth = 9; for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return stripe[k] = t; }
const NS = 44;
export class StrapMesh {
  constructor(strap, parent) {
    this.s = strap; this.belt = strap.kind === 'gurt'; const sides = this.belt ? 4 : 7; this.sides = sides; const g = this.geo = new THREE.BufferGeometry(), n = NS * (sides + 1); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.UV = new Float32Array(n * 2); const ix = [];
    for (let i = 0; i + 1 < NS; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + 1, c = a + sides + 1; ix.push(a, b, c, b, c + 1, c); }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.UV, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: strapTexture(strap.kind, strap.color), side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; parent.add(this.mesh); this.parent = parent; this.grow = 0; this.vib = 0;
    const b = new Builder(); if (this.belt) { b.box(0.085, 0.045, 0.16, 0xaab2b8, 0, 0.03, 0); b.cyl(0.024, 0.024, 0.11, 0x6d757c, 0, 0.05, 0.05, 0, 0, 1.57); b.box(0.06, 0.024, 0.15, 0x3a3f44, 0, 0.068, -0.05, 0.25); } else b.add(new THREE.TorusGeometry(0.035, 0.011, 6, 12, 4.6), 0xc9d0d6);
    const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }), bg = b.build(); this.hw = [new THREE.Mesh(bg, mt)]; if (!this.belt) this.hw.push(new THREE.Mesh(bg, mt)); this.hw.forEach(h => { h.castShadow = true; parent.add(h); });
  }
  update(t, dt) {
    const s = this.s, h = s.nodes; if (h.length < 2) return; const u = s.u, a = s.a, n = s.n, path = [h[0], ...h.slice(2).reverse(), h[1]].map(p => [p.s, p.t]);
    // Ecken leicht runden
    const q = [path[0]]; for (let i = 1; i + 1 < path.length; i++) { const p = path[i]; for (const o of [path[i - 1], path[i + 1]]) { const l = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1, k = Math.min(0.025, l * 0.4) / l; q.push([p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k]); } } q.push(path.at(-1));
    const len = [0]; for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const L = len.at(-1), r = this.belt ? 0.034 : 0.019, loose = Math.max(0, 1 - s.T / (s.pre * 0.35)), G = this.grow = Math.min(1, this.grow + dt * 1.6);
    this.vib += (Math.min(1, Math.abs(s.T - (this.lt ?? s.T)) / 260) - this.vib) * Math.min(1, dt * 9); this.lt = s.T; let k = 0;
    const pts = []; for (let i = 0; i < NS; i++) { const d = L * G * i / (NS - 1); while (k < q.length - 2 && len[k + 1] < d) k++; const f = (d - len[k]) / (len[k + 1] - len[k] || 1), A = q[k], B = q[k + 1], dl = len[k + 1] - len[k], sag = 4 * f * (1 - f) * Math.min(1, dl); let x = A[0] + (B[0] - A[0]) * f, y = A[1] + (B[1] - A[1]) * f; const w = sag * (loose * 0.05 * (0.6 + 0.4 * Math.sin(t * 9 + i)) + this.vib * 0.018 * Math.sin(t * 95)); const tx = (B[0] - A[0]) / (dl || 1), ty = (B[1] - A[1]) / (dl || 1); pts.push([x - ty * (0.008 + w), y + tx * (0.008 + w), tx, ty]); }
    const { P, N, UV, sides } = this; let o = 0, v = 0; for (let i = 0; i < NS; i++) { const [x, y] = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(NS - 1, i + 1)]; let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; const ox = -ty * u[0], oy = tx, oz = -ty * u[2]; for (let j = 0; j <= sides; j++) { let ca, cb; if (this.belt) { ca = [1, -1, -1, 1, 1][j] * r; cb = [1, 1, -1, -1, 1][j] * 0.005 + 0.004; } else { const an = j / sides * 6.2832; ca = Math.cos(an) * r; cb = Math.sin(an) * r + r * 0.7; } P[o] = a[0] + u[0] * x + n[0] * ca + ox * cb; P[o + 1] = a[1] + y + oy * cb; P[o + 2] = a[2] + u[2] * x + n[2] * ca + oz * cb; const nx = this.belt ? 0 : ca / r, ny = this.belt ? 1 : (cb - r * 0.7) / r; N[o] = n[0] * nx + ox * ny; N[o + 1] = oy * ny; N[o + 2] = n[2] * nx + oz * ny; UV[v] = L * G * i / (NS - 1) * (this.belt ? 9 : 7); UV[v + 1] = this.belt ? [0, 1, 1, 0, 0][j] : j / sides; o += 3; v += 2; } }
    for (const k of ['position', 'normal', 'uv']) this.geo.attributes[k].needsUpdate = true;
    const place = (m, i, flip) => { const [x, y, tx, ty] = pts[i], X = new THREE.Vector3(n[0], 0, n[2]), Z = new THREE.Vector3(u[0] * tx, ty, u[2] * tx).multiplyScalar(flip), Y = new THREE.Vector3().crossVectors(Z, X); m.matrixAutoUpdate = false; m.matrix.makeBasis(X, Y, Z).setPosition(a[0] + u[0] * x, a[1] + y, a[2] + u[2] * x); if (Y.x * (-ty * u[0]) + Y.y * tx + Y.z * (-ty * u[2]) < 0) { X.negate(); Y.negate(); m.matrix.makeBasis(X, Y, Z).setPosition(a[0] + u[0] * x, a[1] + y, a[2] + u[2] * x); } };
    if (this.belt) place(this.hw[0], Math.round(NS * 0.16), 1); else { place(this.hw[0], 0, 1); place(this.hw[1], NS - 1, -1); }
  }
  dispose() { this.parent.remove(this.mesh, ...this.hw); this.geo.dispose(); }
}
