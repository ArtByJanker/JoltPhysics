// Staub, Spritzer und Reifenspuren.
import { THREE } from './gfx.js';

export function buildFx(scene, res) {
  const N = 420, P = new Float32Array(N * 3), C = new Float32Array(N * 3), A = new Float32Array(N * 2), pt = Array.from({ length: N }, () => ({ l: 0, m: 1, v: [0, 0, 0], g: 0, s: 1 })), g = new THREE.BufferGeometry(); let k = 0;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('c', new THREE.BufferAttribute(C, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 2));
  const light = { value: new THREE.Color(1, 1, 1) }, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { res, light }, vertexShader: 'attribute vec3 c;attribute vec2 a;uniform float res;varying vec4 v;uniform vec3 light;void main(){vec4 q=viewMatrix*vec4(position,1.);v=vec4(c*light,a.x);gl_Position=projectionMatrix*q;gl_PointSize=min(a.y*res/max(.5,-q.z),160.);}', fragmentShader: `varying vec4 v;void main(){float d=length(gl_PointCoord-.5);float a=v.a*smoothstep(.5,.28,d);if(a<.01)discard;gl_FragColor=vec4(v.rgb*(1.05-.25*gl_PointCoord.y),a);
  #include <colorspace_fragment>
  }` })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); const col = new THREE.Color();
  const spawn = (x, y, z, vx, vy, vz, color, size, life, grav = 0, alpha = 0.55) => { const i = k = (k + 1) % N, p = pt[i]; p.l = p.m = life; p.v = [vx, vy, vz]; p.g = grav; p.s = size; p.a = alpha; P.set([x, y, z], i * 3); col.set(color); C.set([col.r, col.g, col.b], i * 3); };
  // Spuren: Ringpuffer aus Vierecken für die Hinterräder
  const Q = 420, TP = new Float32Array(Q * 2 * 12), TA = new Float32Array(Q * 2 * 4), tg = new THREE.BufferGeometry(), ti = []; for (let i = 0; i < Q * 2; i++) ti.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  tg.setAttribute('position', new THREE.BufferAttribute(TP, 3)); tg.setAttribute('a', new THREE.BufferAttribute(TA, 1)); tg.setIndex(ti);
  const tm = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.16,.12,.12,v);}' })); tm.frustumCulled = false; tm.renderOrder = 1; scene.add(tm); const last = [null, null]; let head = [0, 0];
  return {
    spawn, light,
    track(w, p, side, on, alpha) { // side: Querrichtung des Rads
      const L = last[w]; if (!on) { last[w] = null; return; } const d = L ? Math.hypot(p[0] - L.p[0], p[2] - L.p[2]) : 0; if (L && d < 0.32) return; const a = [p[0] + side[0] * 0.13, p[1] + 0.03, p[2] + side[2] * 0.13], b = [p[0] - side[0] * 0.13, p[1] + 0.03, p[2] - side[2] * 0.13];
      if (L && d < 2) { const i = w * Q + head[w]; head[w] = (head[w] + 1) % Q; TP.set([...L.a, ...L.b, ...a, ...b], i * 12); TA.set([L.al, L.al, alpha, alpha], i * 4); for (let q = 1; q < 40; q++) { const j = (w * Q + (head[w] + q) % Q) * 4; for (let e = 0; e < 4; e++) TA[j + e] *= 0.93; } tg.attributes.position.needsUpdate = tg.attributes.a.needsUpdate = true; } last[w] = { p: p.slice(), a, b, al: alpha };
    },
    update(dt) { for (let i = 0; i < N; i++) { const p = pt[i]; if (p.l <= 0) { A[i * 2] = 0; continue; } p.l -= dt; const f = Math.max(0, p.l / p.m); p.v[1] -= p.g * dt; const dr = Math.exp(-dt * (p.g ? 0.4 : 1.8)); for (let q = 0; q < 3; q++) { p.v[q] *= dr; P[i * 3 + q] += p.v[q] * dt; } A[i * 2] = p.a * Math.min(1, f * 1.6); A[i * 2 + 1] = p.s * (p.g ? 1 : 1.9 - f); } for (const n of ['position', 'c', 'a']) g.attributes[n].needsUpdate = true; },
  };
}
