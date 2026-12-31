// Gemeinsame Grafik-Bausteine: Materialien mit Wind, Geometrie-Baukasten mit Vertexfarben.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './world.js';

export const U = { uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 }, uJeep: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() } };
export const col = c => new THREE.Color(c);

export function windMaterial(amount = 1, opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip=instanceMatrix[3].xz; float k=max(position.y-.6,0.)*${(0.016 * amount).toFixed(4)}*uWind;
        transformed.x+=k*(sin(uTime*1.3+ip.x*.07+ip.y*.05)*1.6+sin(uTime*3.1+position.y*2.+ip.x)*.5+.6);
        transformed.z+=k*cos(uTime*1.1+ip.y*.08)*1.2;
      #endif`);
  };
  m.customProgramCacheKey = () => 'wind' + amount; return m;
}

// Unregelmäßige Kugel mit weichen Normalen, unten dunkler: Grundform für Laub, Büsche und Wolken
export function blob(r, detail = 1, sx = 1, sy = 1, sz = 1, jitter = 0.16, seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, h = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + seed * 4.1) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = r * (1 + (h(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9)) - 0.5) * 2 * jitter); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); n.setXYZ(i, x, y, z); }
  return g;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

export class Builder {
  constructor() { this.parts = []; this.stack = [new THREE.Matrix4()]; }
  push(m) { this.stack.push(this.stack.at(-1).clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  // c: Farbe, c2: Farbe unten (Verlauf), flat: kantige Schattierung
  add(g, c, m, { c2 = null, flat = false } = {}) {
    let q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    if (flat) q.computeVertexNormals();
    const a = col(c), b = c2 !== null ? col(c2) : a, p = q.attributes.position, cs = new Float32Array(p.count * 3); q.computeBoundingBox(); const y0 = q.boundingBox.min.y, yh = q.boundingBox.max.y - y0 || 1, t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { t.lerpColors(b, a, (p.getY(i) - y0) / yh); cs[i * 3] = t.r; cs[i * 3 + 1] = t.g; cs[i * 3 + 2] = t.b; }
    q.setAttribute('color', new THREE.BufferAttribute(cs, 3)); if (m) q.applyMatrix4(m); q.applyMatrix4(this.stack.at(-1)); this.parts.push(q); return this;
  }
  box(w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, mat(x, y, z, rx, ry, rz), o); }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8, o) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, mat(x, y, z, rx, ry, rz), o); }
  ball(r, c, x, y, z, s = 1, o) { const lo = this.low; return this.add(new THREE.SphereGeometry(r, lo ? (r < 0.1 ? 4 : 6) : r < 0.1 ? 8 : 14, lo ? (r < 0.1 ? 2 : 4) : r < 0.1 ? 6 : 10), c, mat(x, y, z, 0, 0, 0, s), o); }
  build() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
}
export { THREE, rng };
