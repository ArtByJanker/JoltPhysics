// Huckepack: Spielschleife, Ladelogik, Kamera, Eingabe und Oberfläche.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { THREE, U, Builder, blob, mat } from './gfx.js';
import { buildWorld, BIOMES, SURF, SURF_INFO, rng, clamp, lerp, N, S, HALF } from './world.js';
import { Physics, DT, rot, qmul, yawQ, conj } from './physics.js';
import { pack, planStraps, makeOrder, RACK } from './cargo.js';
import { buildTerrain } from './terrain.js';
import { buildFlora } from './flora.js';
import { planTowns, buildTowns } from './towns.js';
import { buildJeepModel, makeBoxMesh, StrapMesh, PAINTS } from './jeep.js';
import { buildSky } from './sky.js';
import { buildFx } from './fx.js';
import { Sound } from './audio.js';

const $ = s => document.querySelector(s), wait = () => new Promise(r => setTimeout(r, 16)), prog = (p, t) => { $('#bar i').style.width = p + '%'; if (t) $('#go').textContent = t; };
const store = { load() { try { return JSON.parse(localStorage.getItem('huckepack') || '{}'); } catch { return {}; } }, save(o) { try { localStorage.setItem('huckepack', JSON.stringify(o)); } catch { } } };
const save = Object.assign({ coins: 0, done: 0, visited: [0], paint: 0, owned: [], music: true, fx: true, q: 'auto', time: 'auto', hour: 8.6 }, store.load());

async function loadJolt() {
  try { return await (await import('jolt-physics/wasm-compat')).default(); }
  catch (e) { console.warn('WebAssembly nicht verfügbar, nutze die reine JavaScript-Fassung von Jolt', e); return await (await import('jolt-physics/asm')).default(); }
}

async function main() {
  prog(6); await wait(); const jp = loadJolt(); await wait();
  const world = buildWorld(), towns = planTowns(world); prog(38); await wait(); const J = await jp; prog(58); await wait();
  const ph = new Physics(J, world, towns.colliders); prog(70); await wait();

  // --- Szene ---
  const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.8;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, 0.15, 3200), res = { value: 600 };
  const terrain = buildTerrain(world, scene); prog(80); await wait(); const flora = buildFlora(world, scene); prog(88); await wait();
  const { hubs, matW } = buildTowns(world, towns, scene), sky = buildSky(scene, res), fx = buildFx(scene, res), jeep = buildJeepModel(); scene.add(jeep.group); const snd = new Sound(); snd.on = { music: save.music, fx: save.fx };
  const head = new THREE.SpotLight(0xffe6b0, 0, 70, 0.62, 0.7, 1.1); head.position.set(0, 0.9, 1.9); head.target.position.set(0, -1.2, 14); jeep.group.add(head, head.target); const lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffc46a, 0, 26, 1.4); scene.add(l); return l; });

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.6, 0.92); comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.03);c*=mix(vec3(1.),vec3(1.03,1.,.95),l);vec2 q=v-.5;c*=1.-dot(q,q)*.42;gl_FragColor=vec4(c,1.);}' }); comp.addPass(grade);
  let quality = -1; const setQ = q => { if (q === quality) return; quality = q; const pr = Math.min(devicePixelRatio, [1, 1.5, 2][q]); renderer.setPixelRatio(pr); comp.setPixelRatio(pr); bloom.enabled = q > 0; terrain.setGrass([9000, 26000, 44000][q]); const ms = [1024, 2048, 2048][q]; if (sky.sun.shadow.mapSize.x !== ms) { sky.sun.shadow.mapSize.set(ms, ms); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; } resize(); };
  const resize = () => { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); comp.setSize(w, h); res.value = h * renderer.getPixelRatio() / 1.1; }; addEventListener('resize', resize);
  setQ(save.q === 'auto' ? (matchMedia('(pointer:coarse)').matches ? 0 : 2) : +save.q);

  // --- Lose Dinge zum Umfahren: Heuballen, Bälle, Schneekugeln, Kürbisse, Fässer ---
  const LOOSE = [['rolle', [0.7, 0.55], 45, b => { b.cyl(0.7, 0.7, 1.1, 0xe5c25e, 0, 0, 0, 0, 0, 0, 18); for (const y of [-0.3, 0.3]) b.cyl(0.71, 0.71, 0.05, 0xb98f3c, 0, y, 0, 0, 0, 0, 18); b.cyl(0.42, 0.42, 1.12, 0xd3ab48, 0, 0, 0, 0, 0, 0, 16); }], ['kugel', [0.62], 30, b => b.add(blob(0.62, 3, 1, 1, 1, 0.02, 1), 0xffffff, mat(), { c2: 0xd8e8f4 })], ['kugel', [0.4], 9, b => { for (let i = 0; i < 6; i++) b.ball(0.29, i % 2 ? 0xf08a2c : 0xdf741e, Math.cos(i * 1.05) * 0.13, 0, Math.sin(i * 1.05) * 0.13, [1, 1.2, 1]); b.cyl(0.04, 0.06, 0.2, 0x5f7a3a, 0, 0.42, 0); }], ['rolle', [0.36, 0.5], 24, b => { b.cyl(0.36, 0.36, 1, 0xb5693f, 0, 0, 0, 0, 0, 0, 16); for (const y of [-0.42, 0, 0.42]) b.cyl(0.375, 0.375, 0.08, 0x5a5048, 0, y, 0, 0, 0, 0, 16); }], ['kugel', [0.45], 3, b => { for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(0.45, 5, 16, i * 1.0472, 1.0472), [0xe2574c, 0xffffff, 0x3f9ac0, 0xffffff, 0xffd35c, 0xffffff][i]); }], ['rolle', [0.36, 0.5], 24, null], ['rolle', [0.7, 0.55], 45, null]];
  LOOSE[5][3] = LOOSE[3][3]; LOOSE[6][3] = LOOSE[0][3]; const lm = new THREE.MeshLambertMaterial({ vertexColors: true }), lg = LOOSE.map(l => { const b = new Builder(); l[3](b); return b.build(); }), loose = [], rl = rng(42);
  for (let i = 0; i < 64; i++) { const r = world.roads[rl() * world.roads.length | 0], p = r.pts[30 + (rl() * (r.pts.length - 60) | 0)], a = rl() * 6.28, d = 5 + rl() * 4, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (p.br || world.hAt(x, z) < 0.6 || world.normalAt(x, z)[1] < 0.96 || world.nearestRoad(x, z).d < 4) continue; const t = world.biomeAt(x, z), L = LOOSE[t], h = L[0] === 'kugel' ? L[1][0] : L[1][1], o = ph.addLoose(L[0], L[1], L[2], [x, world.hAt(x, z) + h + 0.05, z], yawQ(a), 0.6, t === 4 ? 0.7 : 0.15), m = new THREE.Mesh(lg[t], lm); m.castShadow = m.receiveShadow = true; m.position.set(...o.p); m.quaternion.set(...o.q); scene.add(m); o.mesh = m; o.pp = o.p.slice(); o.pq = o.q.slice(); loose.push(o); }

  // --- Zustand ---
  const G = { mode: 'title', hour: save.hour, biome: 0, yaw: 0, look: { y: 0, p: 0, t: 9 }, camMode: 0, dist: 8.2, lights: null, strapM: [], job: null, settle: 0, hintT: 0, seed: (Math.random() * 1e9) | 0, hub: -1, brake: 0, shake: 0, t: 0, lastSafe: null };
  const R = rng(G.seed), keys = new Set(), stick = { x: 0, y: 0 };
  const toast = (t, ms = 3600) => { const d = document.createElement('div'); d.textContent = t; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); };
  const coins = () => { $('#coins').textContent = save.coins + ' Taler'; }; coins();
  const persist = () => { const n = world.nearestRoad(ph.jeep.p[0], ph.jeep.p[2]); save.hour = +G.hour.toFixed(2); if (G.mode === 'play') { save.pos = [n.x, n.z, n.yaw]; if (!G.job) save.load = ph.boxes.filter(b => b.loaded).map(b => b.def); } store.save(save); };
  const setPaint = i => { save.paint = i; jeep.paint.color.set(PAINTS[i][1]); }; setPaint(save.paint);

  // --- Ladung: Kisten fliegen auf ihren Platz, werden zu Körpern und dann verzurrt ---
  const clearStraps = () => { G.strapM.forEach(s => s.dispose()); G.strapM = []; ph.straps = []; ph.rampT = -1; };
  const meshOf = d => { const m = makeBoxMesh(d, hubs[d.dest]); scene.add(m); return m; };
  function bestPack(keep, add) { for (let a = add.slice(); ; a.pop()) { for (let s = 0; s < 5; s++) { const r = pack([...keep, ...a], s + 1); if (!r.left.some(b => keep.includes(b))) return r; } if (!a.length) return pack(keep, 1); } }
  function loadUp({ keepBoxes, deliver = [], add = [], hub = null, instant = false }) {
    clearStraps(); ph.hold = true; const items = [], src = new Map(); let k = 0;
    deliver.forEach((b, i) => { const slot = hub.drop[(hub.used = (hub.used || 0) + 1) % hub.drop.length]; items.push({ d: b.def, mesh: b.mesh, from: b.p.slice(), fq: b.q.slice(), w: [slot[0], slot[1] + b.def.s[1] / 2, slot[2]], wq: yawQ(R() * 0.5 + hub.plan.depot.yaw), t0: k++ * 0.16, out: true }); ph.removeBox(b); });
    for (const b of keepBoxes) { src.set(b.def, { p: b.p.slice(), q: b.q.slice(), mesh: b.mesh }); ph.removeBox(b); }
    const { placed, left } = bestPack(keepBoxes.map(b => b.def), add); placed.sort((a, b) => a.p[1] - b.p[1]); if (deliver.length) k += 2;
    for (const p of placed) { const s = src.get(p.box), slot = hub?.drop[(k * 5) % 12]; items.push({ d: p.box, mesh: s?.mesh || meshOf(p.box), from: s?.p || [slot ? slot[0] : 0, (slot ? slot[1] : 0) + 0.3, slot ? slot[2] : 0], fq: s?.q || yawQ(R() * 6), l: p.p, lq: yawQ(p.yaw), t0: k * 0.13, fresh: !s }); k++; }
    for (const d of left) { const s = src.get(d); if (s) { const o = ph.addBox(d, s.p, s.q, false); o.mesh = s.mesh; o.pp = o.p.slice(); o.pq = o.q.slice(); } }
    G.job = { items, t: instant ? 99 : 0, n: 0 }; items.forEach(i => { i.mesh.visible = !i.fresh || instant; });
  }
  function jobStep(dt) {
    const j = G.job; if (!j) return; j.t += dt; let busy = false; const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    for (const it of j.items) {
      const f = clamp((j.t - it.t0) / 0.62, 0, 1); if (f < 1) busy = true; if (f <= 0) continue; if (!it.snd) { it.snd = 1; it.mesh.visible = true; if (j.t < 90) snd.pop(j.n++); }
      const to = it.out ? it.w : ph.toWorld(it.l), tq = it.out ? it.wq : qmul(ph.jeep.q, it.lq), e = f * f * (3 - 2 * f), arc = Math.sin(Math.PI * e) * (it.out ? 1.4 : 1.1 + Math.max(0, to[1] - it.from[1]) * 0.45);
      it.mesh.position.set(lerp(it.from[0], to[0], e), lerp(it.from[1], to[1], e) + arc, lerp(it.from[2], to[2], e)); it.mesh.quaternion.copy(qa.set(...it.fq)).slerp(qb.set(...tq), e); it.mesh.scale.setScalar(it.fresh ? Math.min(1, 0.3 + f * 1.4) : 1);
      if (f >= 1 && it.out && !it.paid) { it.paid = 1; pay(it.d); setTimeout(() => { scene.remove(it.mesh); }, 26000); }
    }
    if (busy) return; const pl = [];
    for (const it of j.items) if (!it.out) { const o = ph.addBox(it.d, ph.toWorld(it.l), qmul(ph.jeep.q, it.lq), true); o.mesh = it.mesh; it.mesh.scale.setScalar(1); o.pp = o.p.slice(); o.pq = o.q.slice(); pl.push({ box: it.d, p: it.l, yaw: 2 * Math.atan2(it.lq[1], it.lq[3]) }); }
    G.job = null; G.settle = 1.7; if (pl.length) { ph.strapUp(planStraps(pl)); G.strapM = ph.straps.map(s => new StrapMesh(s, jeep.group)); snd.ratchet(12); } const ui = $('#straps'); ui.replaceChildren(...ph.straps.map(s => { const i = document.createElement('i'); i.style.setProperty('--c', '#' + s.color.toString(16).padStart(6, '0')); return i; })); orders(); persist();
  }
  let paid = 0, paidN = 0, payT;
  const pay = d => { const v = Math.round((8 + d.m * 0.7 + d.s[0] * d.s[1] * d.s[2] * 50) * (0.4 + 0.6 * d.cond)); save.coins += v; save.done++; paid += v; paidN++; coins(); const c = $('#coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); snd.coin(); clearTimeout(payT); payT = setTimeout(() => { toast(`${paidN === 1 ? 'Eine Kiste' : paidN + ' Kisten'} abgeliefert, ${paid} Taler verdient.`); paid = paidN = 0; }, 900); };
  const speed = () => Math.abs(ph.jeep.speed), inRing = () => hubs.find(h => Math.hypot(h.x - ph.jeep.p[0], h.z - ph.jeep.p[2]) < 8), near = () => ph.boxes.filter(b => !b.loaded && Math.hypot(b.p[0] - ph.jeep.p[0], b.p[2] - ph.jeep.p[2]) < 15);
  function action() {
    if (G.mode !== 'play' || G.job || speed() > 1.5) return; const h = inRing(), lost = near();
    if (h) { const all = ph.boxes.filter(b => b.loaded || lost.includes(b)), del = all.filter(b => b.def.dest === h.i), keep = all.filter(b => b.def.dest !== h.i), n = Math.max(0, 14 - keep.length); if (!del.length && !lost.length && n < 3) return; if (!save.visited.includes(h.i)) { save.visited.push(h.i); if (save.visited.length === 7) setTimeout(() => toast('Du hast alle sieben Orte besucht. Die ganze Insel kennt jetzt deinen Jeep.', 7000), 3000); } loadUp({ keepBoxes: keep, deliver: del, add: makeOrder(R, h.i, 7, n), hub: h }); h.wave = 6; if (del.length) toast(`${h.folkName}: „${['Wie schön, dass du da bist!', 'Darauf hab ich schon gewartet.', 'Alles heil geblieben? Wunderbar!', 'Magst du gleich wieder was mitnehmen?'][R() * 4 | 0]}“`, 4500); }
    else if (lost.length) { loadUp({ keepBoxes: [...ph.boxes.filter(b => b.loaded), ...lost] }); toast(lost.length === 1 ? 'Kiste wieder an Bord.' : `${lost.length} Kisten wieder an Bord.`); }
  }
  function tighten() { if (G.job || !ph.straps.length || G.mode !== 'play') return; if (speed() > 2) { toast('Zum Nachziehen kurz anhalten.'); return; } ph.strapUp(); snd.ratchet(9); }
  function rescue(msg) {
    if (G.job || G.busy) return; G.busy = true; $('#fade').classList.add('on'); setTimeout(() => { const n = world.nearestRoad(ph.jeep.p[0], ph.jeep.p[2]), kp = ph.boxes.filter(b => b.loaded); clearStraps(); ph.placeJeep(n.x, n.z, n.yaw, n.br ? n.y + 0.1 : undefined); G.yaw = n.yaw; G.snap = true; loadUp({ keepBoxes: kp, instant: true }); $('#fade').classList.remove('on'); G.busy = false; if (msg) toast(msg); }, 320);
  }

  // --- Oberfläche ---
  function orders() {
    const l = new Map(); let lost = 0; for (const b of ph.boxes) { if (!b.loaded) lost++; else (l.get(b.def.dest) || l.set(b.def.dest, []).get(b.def.dest)).push(b); }
    const rows = [...l].map(([d, bs]) => ({ h: hubs[d], n: bs.length, cond: bs.reduce((s, b) => s + b.def.cond, 0) / bs.length })); G.rows = rows; const ul = $('#orders'); ul.replaceChildren();
    for (const r of rows) { const li = document.createElement('li'), n = document.createElement('span'), t = document.createElement('span'), d = document.createElement('span'); n.className = 'n'; n.style.background = r.h.accent; n.textContent = r.n; t.textContent = r.h.town; d.className = 'd'; li.append(n, t, d); li.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 20"><path d="M10 1l7 17-7-4-7 4z"/></svg>'); ul.append(li); r.li = li; r.d = d; r.arr = li.lastChild; }
    if (lost) { const li = document.createElement('li'), s = document.createElement('span'); s.className = 'lost'; s.textContent = `${lost} ${lost === 1 ? 'Kiste liegt' : 'Kisten liegen'} noch draußen`; li.append(s); ul.append(li); } if (!rows.length && !lost) { const li = document.createElement('li'), s = document.createElement('span'); s.style.gridColumn = '1/-1'; s.textContent = 'Dach ist leer. Fahr in einen Ort.'; li.append(s); ul.append(li); }
  }
  const mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = N; { const x = mapImg.getContext('2d'), im = x.createImageData(N, N), d = im.data; for (let k = 0; k < N * N; k++) { const o = k * 4, sl = clamp(1 - ((world.h[k + 1] ?? 0) - world.h[k]) * 0.35, 0.6, 1.3); let s = world.colTex, q = sl; if (world.surf[k] === SURF.ROCK) s = world.rockTex; if (world.roadD[k] < 3.4) { s = world.roadTex; q = 1.12; } if (world.h[k] < 0 && world.roadD[k] > 3.4) { const w = clamp(-world.h[k] / 9, 0, 1); d[o] = lerp(112, 58, w); d[o + 1] = lerp(196, 134, w); d[o + 2] = lerp(200, 168, w); } else for (let c = 0; c < 3; c++) d[o + c] = s[o + c] * q; d[o + 3] = 255; } x.putImageData(im, 0, 0); }
  const m2 = (x, o, s) => (x - o) * s;
  function drawMap(cv, cx, cz, span, big) {
    const x = cv.getContext('2d'), W = cv.width, s = W / span, px = v => (v - cx) * s + W / 2, pz = v => (v - cz) * s + W / 2; x.fillStyle = '#3a86a8'; x.fillRect(0, 0, W, W); x.imageSmoothingEnabled = true; x.drawImage(mapImg, px(-HALF), pz(-HALF), N * S * s, N * S * s);
    const want = new Set((G.rows || []).map(r => r.h.i)); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const h of hubs) { let a = px(h.x), b = pz(h.z); if (!big) { const dx = a - W / 2, dz = b - W / 2, l = Math.hypot(dx, dz), m = W / 2 - 34; if (l > m) { if (!want.has(h.i)) continue; a = W / 2 + dx / l * m; b = W / 2 + dz / l * m; } } const r = want.has(h.i) ? (big ? 24 : 21) : (big ? 14 : 11); x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = h.accent; x.fill(); x.lineWidth = big ? 5 : 4; x.strokeStyle = '#fff6e3'; x.stroke(); if (want.has(h.i)) { x.fillStyle = '#fff'; x.font = '700 24px Fredoka,sans-serif'; x.fillText(G.rows.find(r => r.h.i === h.i).n, a, b + 1); } if (big) { x.font = '600 30px Fredoka,sans-serif'; x.lineWidth = 7; x.strokeStyle = 'rgba(255,246,227,.92)'; x.lineJoin = 'round'; x.strokeText(h.town, a, b + 46); x.fillStyle = '#43302a'; x.fillText(h.town, a, b + 46); } }
    for (const b of ph.boxes) if (!b.loaded) { x.fillStyle = '#d9503f'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.rect(px(b.p[0]) - 7, pz(b.p[2]) - 7, 14, 14); x.fill(); x.stroke(); }
    x.save(); x.translate(px(ph.jeep.p[0]), pz(ph.jeep.p[2])); x.rotate(Math.PI - G.hd); const q = big ? 1.5 : 1.25; x.scale(q, q); x.beginPath(); x.moveTo(0, -17); x.lineTo(12, 13); x.lineTo(0, 6); x.lineTo(-12, 13); x.closePath(); x.fillStyle = '#fff'; x.strokeStyle = '#43302a'; x.lineWidth = 4; x.stroke(); x.fill(); x.restore();
  }
  const mapDlg = $('#map'), menu = $('#menu'), toggleMap = () => { if (mapDlg.open) return mapDlg.close(); if (G.mode !== 'play' || menu.open) return; drawMap(mapDlg.querySelector('canvas'), 0, 0, 1400, true); mapDlg.showModal(); };
  const paints = () => $('#paints').replaceChildren(...PAINTS.map(([n, c, cost], i) => { const b = document.createElement('button'), own = !cost || save.owned.includes(i); b.style.setProperty('--p', '#' + c.toString(16).padStart(6, '0')); b.textContent = n; const s = document.createElement('small'); s.textContent = save.paint === i ? 'gewählt' : own ? 'gehört dir' : cost + ' Taler'; b.append(s); b.className = save.paint === i ? 'sel' : ''; b.onclick = () => { if (!own) { if (save.coins < cost) { s.textContent = `${cost - save.coins} Taler fehlen`; return; } save.coins -= cost; save.owned.push(i); coins(); } setPaint(i); snd.pop(3); persist(); paints(); }; return b; }));
  const openMenu = () => { if (menu.open) return menu.close(); if (mapDlg.open) mapDlg.close(); if (G.mode !== 'play') return; paints(); keys.clear(); menu.showModal(); persist(); }; $('#menuBtn').onclick = openMenu; $('#mini').onclick = toggleMap; document.querySelectorAll('dialog .close').forEach(b => b.onclick = () => b.closest('dialog').close());
  const bind = (id, k, f) => { const e = $(id); if (e.type === 'checkbox') e.checked = save[k]; else e.value = String(save[k]); e.onchange = () => { save[k] = e.type === 'checkbox' ? e.checked : e.value; f(save[k]); persist(); }; };
  bind('#optMusic', 'music', v => snd.set('music', v)); bind('#optFx', 'fx', v => snd.set('fx', v)); bind('#optTime', 'time', v => { if (v !== 'auto') G.hour = +v; }); bind('#optQ', 'q', v => { G.slow = 0; setQ(v === 'auto' ? 2 : +v); }); if (save.time !== 'auto') { if (Number.isFinite(+save.time)) G.hour = +save.time; else save.time = 'auto'; } if (!Number.isFinite(G.hour)) G.hour = 8.6;

  // --- Eingabe ---
  const press = k => { if (k === 'm') toggleMap(); else if (k === 'p' || k === 'escape') openMenu(); else if (k === 'e' || k === 'f' || k === 'enter') action(); else if (k === 'r') tighten(); else if (k === 'c') { G.camMode = (G.camMode + 1) % 4; toast(['Verfolgerkamera', 'Weitblick', 'Motorhaube', 'Blick auf die Ladung'][G.camMode], 1300); } else if (k === 't') rescue('Zurück auf der Straße.'); else if (k === 'h') { snd.horn(); hubs.forEach(h => { if (Math.hypot(h.x - ph.jeep.p[0], h.z - ph.jeep.p[2]) < 60) h.wave = 4; }); } else if (k === 'l') G.lights = !(G.lights ?? sky.night > 0.25); };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (menu.open || mapDlg.open) { if (k === 'm' || k === 'p') { e.preventDefault(); menu.close(); mapDlg.close(); } return; } if (G.mode === 'title') { if (k === 'enter' && document.activeElement !== $('#go')) $('#go').click(); return; } if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.target.tagName === 'BUTTON' && (k === 'enter' || k === ' ')) e.preventDefault(); keys.add(k); if (!e.repeat) press(k); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); }); canvas.addEventListener('pointermove', e => { if (!drag) return; G.look.y -= (e.clientX - drag[0]) * 0.006; G.look.p = clamp(G.look.p + (e.clientY - drag[1]) * 0.004, -0.35, 1.0); drag = [e.clientX, e.clientY]; G.look.t = 0; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; }); addEventListener('wheel', e => { if (!menu.open) G.dist = clamp(G.dist * (1 + Math.sign(e.deltaY) * 0.09), 4.6, 22); }, { passive: true });
  { const s = $('#stick'), i = s.firstElementChild, mv = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = -y / l; i.style.transform = `translate(${stick.x * 42}px,${-stick.y * 42}px)`; }; s.onpointerdown = e => { s.setPointerCapture(e.pointerId); stick.on = 1; mv(e); }; s.onpointermove = e => { if (stick.on) mv(e); }; s.onpointerup = s.onpointercancel = () => { stick.on = stick.x = stick.y = 0; i.style.transform = ''; }; document.querySelectorAll('#tb button').forEach(b => b.onclick = () => press(b.dataset.k)); $('#prompt').onclick = action; }
  let padB = []; function input() {
    const k = (...a) => a.some(q => keys.has(q)) ? 1 : 0; let f = k('w', 'arrowup') - k('s', 'arrowdown'), s = k('a', 'arrowleft') - k('d', 'arrowright'), h = k(' '); const dz = v => Math.abs(v) < 0.16 ? 0 : v; if (stick.on) { f = Math.abs(stick.y) > 0.2 ? clamp(stick.y * 1.5, -1, 1) : 0; s = -dz(stick.x); }
    const p = navigator.getGamepads?.()[0]; if (p) { const t = p.buttons[7]?.value - p.buttons[6]?.value; if (Math.abs(t) > 0.05) f = t; if (dz(p.axes[0])) s = -dz(p.axes[0]); if (p.buttons[1]?.pressed) h = 1; if (dz(p.axes[2]) || dz(p.axes[3])) { G.look.y -= dz(p.axes[2]) * 0.04; G.look.p = clamp(G.look.p + dz(p.axes[3]) * 0.025, -0.35, 1); G.look.t = 0; } p.buttons.forEach((b, i) => { if (b.pressed && !padB[i]) press({ 0: 'e', 2: 'r', 3: 'c', 5: 'h', 8: 'm', 9: 'p', 12: 't' }[i]); padB[i] = b.pressed; }); }
    if (G.auto) { f = G.auto.f; s = G.auto.s; } const I = ph.input; I.fwd = f; I.steer = s; I.hand = h; I.brake = 0; G.brake = h || f * ph.jeep.speed < -0.5 ? 1 : 0;
  }

  // --- Ereignisse aus der Physik ---
  ph.onImpact = (b, dv) => { if (G.settle > 0) return; snd.thud(dv); if (dv > 2.6) { b.def.cond = Math.max(0.2, b.def.cond - (dv - 2.4) * 0.012); if (dv > 4) { const c = b.p; for (let i = 0; i < 5; i++) fx.spawn(c[0], c[1], c[2], (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, 0xd8bb8c, 0.35, 0.7); } } };
  function watch() {
    let ch = false; for (const b of ph.boxes) { if (b.loaded && G.settle <= 0) { const l = ph.toLocal(b.p); if (l[1] < 0.75 || Math.abs(l[0]) > 1.6 || Math.abs(l[2] - RACK.z) > 2.4) { b.loaded = false; b.body.SetAllowSleeping(true); ch = true; toast(`${b.def.name} für ${hubs[b.def.dest].town} ist heruntergefallen. Halte daneben an und drück E.`, 5200); } } if (!b.loaded && Math.hypot(b.p[0] - ph.jeep.p[0], b.p[2] - ph.jeep.p[2]) > 260) { toast(`Die Möwenpost bringt ${b.def.name} zurück zum Absender.`); scene.remove(b.mesh); ph.removeBox(b); ch = true; } } if (ch) orders();
    const p = ph.jeep.p; if (p[1] < -0.9 && !G.busy) { G.wet = (G.wet || 0) + 0.25; if (G.wet > 1.5) { G.wet = 0; rescue('Glück gehabt. Der Jeep ist wieder trocken.'); } } else G.wet = 0; if (ph.jeep.up < 0.25 && speed() < 1.5 && !G.busy) { G.flip = (G.flip || 0) + 0.25; if (G.flip > 2) { G.flip = 0; rescue('Hoppla. Wieder auf allen vier Rädern.'); } } else G.flip = 0;
  }

  // --- Darstellung ---
  const V = () => new THREE.Vector3(), jq = new THREE.Quaternion(), qt = new THREE.Quaternion(), jpv = V(), camP = V(), camT = V(), tmp = V(), look = V(); let acc = 0, wT = 0, uiT = 0;
  const snapPrev = () => { const j = ph.jeep; j.pp = j.p.slice(); j.pq = j.q.slice(); for (const b of ph.boxes) { b.pp = b.p.slice(); b.pq = b.q.slice(); } for (const o of loose) if (o.body.IsActive()) { o.pp = o.p.slice(); o.pq = o.q.slice(); o.act = 3; } };
  const ip = (m, o, a) => { m.position.set(lerp(o.pp[0], o.p[0], a), lerp(o.pp[1], o.p[1], a), lerp(o.pp[2], o.p[2], a)); m.quaternion.set(...o.pq).slerp(qt.set(...o.q), a); };
  function frame(dt) {
    G.t += dt; U.uTime.value = G.t; const paused = menu.open || mapDlg.open; if (!paused) {
      input(); if (G.mode === 'title') ph.hold = true; else if (!G.job) { if (G.settle > 0) { G.settle -= dt; ph.hold = true; } else ph.hold = false; }
      acc = Math.min(acc + dt, 0.07); while (acc >= DT) { snapPrev(); ph.step(); acc -= DT; } jobStep(dt); if (save.time === 'auto') G.hour = (G.hour + dt / 48) % 24; if ((wT += dt) > 0.25) { wT = 0; if (G.mode === 'play') watch(); }
    }
    const a = acc / DT, j = ph.jeep; ip(jeep.group, j, a); jpv.copy(jeep.group.position); jq.copy(jeep.group.quaternion); for (const b of ph.boxes) ip(b.mesh, b, a); for (const o of loose) if (o.act) { ip(o.mesh, o, a); o.act--; }
    j.wheels.forEach((w, i) => { const m = jeep.wheels[i]; m.pivot.position.y += (w.y - m.pivot.position.y) * Math.min(1, dt * 40); m.pivot.rotation.y = w.steer; m.spin.rotation.x = w.spin; }); G.strapM.forEach(s => s.update(G.t, dt));
    const f = rot(j.q, [0, 0, 1]); G.hd = Math.atan2(f[0], f[2]); const sp = j.speed, dv = jeep.driver.userData; dv.head.rotation.y += (ph.steer * 0.7 - dv.head.rotation.y) * Math.min(1, dt * 6); dv.head.rotation.z = -ph.steer * 0.12; dv.l.rotation.x = dv.r.rotation.x = -1.2; dv.l.position.y = 0.86 + ph.steer * 0.06; dv.r.position.y = 0.86 - ph.steer * 0.06; jeep.ant.rotation.x = -clamp(sp * 0.018, -0.25, 0.4) + Math.sin(G.t * 11) * 0.02 * Math.min(1, Math.abs(sp) / 6); jeep.ant.children[1].rotation.y = Math.sin(G.t * 7) * 0.35;
    // Licht
    const on = G.lights ?? sky.night > 0.25; head.intensity += ((on ? 85 : 0) - head.intensity) * Math.min(1, dt * 6); jeep.lampM.emissiveIntensity = on ? 3.2 : 0.25; jeep.brakeM.emissiveIntensity = G.brake ? 2.6 : on ? 0.7 : 0.2;
    // Kamera
    G.look.t += dt; if (G.look.t > 2.2 && Math.abs(sp) > 2.5) { const k = Math.exp(-dt * 1.6); G.look.y *= k; G.look.p *= k; } const back = sp < -2.5 ? 0.6 : 0; let dy = G.hd - G.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); G.yaw += dy * (1 - Math.exp(-dt * (2.4 + Math.min(3, Math.abs(sp) * 0.12)))) * (back ? 0.3 : 1);
    let fov = 55 + clamp(sp, 0, 22) * 0.45; if (G.mode === 'title') { const an = G.t * 0.07 + 0.55; look.copy(jpv).add(tmp.set(0, 0.9, 0)); const wide = innerWidth > innerHeight, rx = Math.cos(an), rz = -Math.sin(an); camP.set(jpv.x + Math.sin(an) * 8.6, jpv.y + 2.7, jpv.z + Math.cos(an) * 8.6); if (wide) look.add(tmp.set(-rx * 2.6, 0.2, -rz * 2.6)); else look.y -= 1.4; cam.position.copy(camP); camT.copy(look); fov = 46; }
    else if (G.camMode === 2) { cam.position.copy(tmp.set(0, 1.02, 0.62).applyQuaternion(jq).add(jpv)); camT.copy(tmp.set(-Math.sin(-G.look.y) * 10, 0.6 - G.look.p * 6, 10 * Math.cos(G.look.y)).applyQuaternion(jq).add(jpv)); fov = 68; }
    else {
      const cargo = G.camMode === 3, yw = G.yaw + G.look.y + (cargo ? 2.5 : 0), D = cargo ? 5.2 : G.camMode === 1 ? G.dist * 2.1 : G.dist, pt = clamp((cargo ? 0.42 : G.camMode === 1 ? 0.42 : 0.27) + G.look.p, -0.12, 1.35); look.copy(jpv); look.y += cargo ? 1.35 : 1.45; tmp.set(look.x - Math.sin(yw) * Math.cos(pt) * D, look.y + Math.sin(pt) * D, look.z - Math.cos(yw) * Math.cos(pt) * D); let lift = 0; for (let q = 0.35; q <= 1; q += 0.13) { const gx = lerp(look.x, tmp.x, q), gz = lerp(look.z, tmp.z, q), gy = Math.max(0, world.hAt(gx, gz)) + 0.75, ly = lerp(look.y, tmp.y, q); lift = Math.max(lift, (gy - ly) / q); } tmp.y += lift;
      if (G.snap) { camP.copy(tmp); camT.copy(look); G.snap = false; } const k = 1 - Math.exp(-dt * (G.look.t < 0.4 ? 22 : 9)); camP.lerp(tmp, k); camP.y = Math.max(camP.y, Math.max(0, world.hAt(camP.x, camP.z)) + 0.5); camT.lerp(look, 1 - Math.exp(-dt * 16)); cam.position.copy(camP);
    }
    cam.lookAt(camT); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); } U.uCam.value.copy(cam.position); U.uJeep.value.copy(jpv); U.uWind.value = 0.8 + 0.35 * Math.sin(G.t * 0.3);
    // Effekte
    const cont = j.wheels.some(w => w.contact), as = Math.abs(sp), wet = j.wheels.some(w => w.contact && w.p[1] < -0.02); const sidev = rot(j.q, [1, 0, 0]);
    if (!paused) for (let i = 0; i < 4; i++) { const w = j.wheels[i], si = SURF_INFO[w.surf], soft = [SURF.SAND, SURF.SNOW, SURF.MUD].includes(w.surf); if (w.contact) { const wt = w.p[1] < -0.02, rate = wt ? as * 2.4 : (as > 3 ? as * (w.surf === SURF.WOOD || w.surf === SURF.ICE ? 0.1 : soft ? 0.8 : w.surf === SURF.GRASS ? 0.3 : 0.6) : 0) + Math.min(24, w.slip * (as < 4 ? 14 : 4)) * (j.throttle > 0.1 ? 1 : 0); if (Math.random() < rate * dt) { const r = () => Math.random() - 0.5; if (wt) fx.spawn(w.p[0], 0.05, w.p[2], r() * 3 + j.v[0] * 0.35, 1.4 + Math.random() * 2.2, r() * 3 + j.v[2] * 0.35, 0xe2f6fa, 0.28, 0.8, 7, 0.8); else fx.spawn(w.p[0] + r() * 0.3, w.p[1] + 0.1, w.p[2] + r() * 0.3, r() * 1.2 + j.v[0] * 0.12, 0.5 + Math.random() * 1.1, r() * 1.2 + j.v[2] * 0.12, si.dust, w.surf === SURF.MUD ? 0.3 : 0.75, w.surf === SURF.MUD ? 0.7 : 1.3, w.surf === SURF.MUD ? 8 : 0, soft ? 0.5 : 0.34); } } if (i > 1) fx.track(i - 2, w.p, sidev, w.contact && w.p[1] > 0 && w.surf !== SURF.WOOD, soft ? 0.34 : w.surf === SURF.ROAD ? 0.13 : 0.18); }
    fx.light.value.copy(sky.hemi.color).multiplyScalar(0.55 + 0.35 * (1 - sky.night)); fx.update(dt); if (wet && !G.wasWet && as > 3) snd.splash(); G.wasWet = wet; snd.drive(j.rpm, j.throttle, sp, cont, j.wheels[2].surf !== SURF.ROAD && j.wheels[2].surf !== SURF.WOOD, wet);
    // Orte
    const bi = world.biomeAt(jpv.x, jpv.z); let nh = hubs[0], nd = 1e9; const want = new Set((G.rows || []).map(r => r.h.i)); for (const h of hubs) { const d = Math.hypot(h.x - jpv.x, h.z - jpv.z); if (d < nd) { nd = d; nh = h; } const w = want.has(h.i) && G.mode === 'play'; h.beam.material.uniforms.a.value += ((w ? 0.2 * clamp((d - 18) / 50, 0, 1) : 0) - h.beam.material.uniforms.a.value) * Math.min(1, dt * 2); h.ring.material.opacity = (0.62 + 0.25 * Math.sin(G.t * 2.4)) * (1 - sky.night * 0.6); h.ring.scale.setScalar(1 + 0.02 * Math.sin(G.t * 2.4)); if (h.spin) h.spin.rotation.z = G.t * 0.5; if (d < 90) { const u = h.folk.userData, wv = h.wave > 0 || d < 24; h.wave = Math.max(0, (h.wave || 0) - dt); u.r.rotation.z += ((wv ? 2.5 + Math.sin(G.t * 9) * 0.35 : 0.35) - u.r.rotation.z) * Math.min(1, dt * 8); h.folk.position.y = h.y + 0.02 + (wv ? Math.abs(Math.sin(G.t * 5)) * 0.09 : 0); u.head.rotation.z = Math.sin(G.t * 1.7) * 0.06; const ta = Math.atan2(jpv.x - h.folk.position.x, jpv.z - h.folk.position.z); let da = ta - h.folk.rotation.y; h.folk.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 2.5); } }
    lamps.forEach((l, i) => { const p = nh.plan.lamps[i * 3 % nh.plan.lamps.length]; l.position.set(p.x, nh.y + 2.8, p.z); l.intensity = sky.night * (nd < 160 ? 42 : 0); });
    sky.update(G.hour, dt, cam.position, jpv, bi, terrain.water, matW); terrain.update(cam.position); flora.update(cam.position, quality === 0 ? 0.6 : 1);
    if ((uiT += dt) > 0.12) { uiT = 0; ui(bi, nh, nd); }
    if (!G.noRender) comp.render(dt);
  }
  function ui(bi, nh, nd) {
    if (G.mode !== 'play') return; const kmh = Math.round(speed() * 3.6); $('#speed b').textContent = kmh; const w = ph.jeep.wheels.find(w => w.contact); $('#speed small').textContent = w ? (w.p[1] < -0.05 ? 'Furt' : SURF_INFO[w.surf].name) : 'In der Luft'; const at = nd < 45 ? 'o' + nh.i : 'b' + bi;
    if (at !== G.at) { G.cand = G.cand === at ? at : (G.candT = 0, at); if ((G.candT += 0.12) > 0.8) { G.at = at; const p = $('#place'); p.children[0].textContent = nd < 45 ? nh.town : BIOMES[bi].name; p.children[1].textContent = nd < 45 ? `${nh.folkName} winkt dir zu` : ''; p.classList.add('on'); clearTimeout(G.pt); G.pt = setTimeout(() => p.classList.remove('on'), 3600); } }
    let best = null; for (const r of G.rows || []) { r.dist = Math.hypot(r.h.x - ph.jeep.p[0], r.h.z - ph.jeep.p[2]); if (!best || r.dist < best.dist) best = r; } for (const r of G.rows || []) { r.d.textContent = r.dist < 995 ? Math.round(r.dist / 10) * 10 + ' m' : (r.dist / 1000).toFixed(1).replace('.', ',') + ' km'; r.arr.style.transform = `rotate(${G.yaw + G.look.y - Math.atan2(r.h.x - ph.jeep.p[0], r.h.z - ph.jeep.p[2])}rad)`; r.li.className = r === best ? 'near' : ''; }
    const bars = $('#straps').children; let sum = 0; ph.straps.forEach((s, i) => { const v = s.sm = lerp(s.sm ?? s.health, s.health, 0.2); sum += Math.min(1, v); bars[i]?.style.setProperty('--v', Math.min(1, v).toFixed(2)); }); const avg = ph.straps.length ? sum / ph.straps.length : 0, lo = ph.straps.length && avg < 0.4 && !G.job && G.settle <= 0; $('#cargo').classList.toggle('loose', !!lo); $('#strapText').textContent = G.job ? 'Wird beladen' : !ph.straps.length ? 'Keine Gurte gespannt' : lo ? 'Gurte locker: anhalten, R drücken' : avg < 0.65 ? 'Gurte halten noch' : 'Gurte fest';
    let pr = ''; if (!G.job && G.settle <= 0) { const h = inRing(), lost = near(); if (h) { const d = ph.boxes.some(b => b.loaded && b.def.dest === h.i), n = 14 - ph.boxes.filter(b => b.loaded && b.def.dest !== h.i).length; if (d || lost.length || n >= 3) pr = speed() > 1.5 ? '!Im Kreis anhalten' : d ? 'Ausladen und neu beladen' : 'Kisten aufladen'; } else if (lost.length) pr = speed() > 1.5 ? '!Neben der Kiste anhalten' : lost.length === 1 ? 'Kiste aufladen' : lost.length + ' Kisten aufladen'; }
    const P = $('#prompt'); if (P.dataset.t !== pr) { P.dataset.t = pr; P.classList.toggle('on', !!pr); P.replaceChildren(); if (pr[0] === '!') P.textContent = pr.slice(1); else if (pr) { const k = document.createElement('kbd'); k.textContent = 'E'; P.append(k, pr); } } drawMap($('#mini canvas'), ph.jeep.p[0], ph.jeep.p[2], 330, false);
  }

  // --- Start ---
  const s0 = save.pos && world.nearestRoad(save.pos[0], save.pos[1]); if (s0) ph.placeJeep(s0.x, s0.z, save.pos[2], world.roads.some(r => r.pts.some(p => p.br && Math.hypot(p.x - s0.x, p.z - s0.z) < 0.5)) ? s0.y + 0.1 : undefined); else ph.placeJeep(0, 0, hubs[0].angles[3] ?? 0); G.yaw = Math.atan2(rot(ph.jeep.q, [0, 0, 1])[0], rot(ph.jeep.q, [0, 0, 1])[2]); ph.hold = true; for (let i = 0; i < 150; i++) { snapPrev(); ph.step(); }
  const first = (save.load || []).filter(d => d && d.s && hubs[d.dest]); loadUp({ keepBoxes: [], add: first.length ? first : makeOrder(R, 0, 7, 14), hub: hubs[0], instant: true });
  $('#go').onclick = () => { if (G.mode === 'play') return; snd.start(); G.mode = 'play'; G.snap = true; document.body.classList.remove('title'); canvas.focus(); orders(); if (!save.done) { toast('Deine Ladung ist verzurrt. Folge einem farbigen Lichtstrahl zum ersten Ort.', 7000); setTimeout(() => toast('Halte im Kreis auf dem Dorfplatz an und drück E.', 6500), 8000); } };
  Object.assign(window, { huckepack: { G, ph, world, hubs, cam, renderer, scene, frame, action, setQ, save, orders, sky } });
  let last = performance.now(), slow = 0; const loop = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!G.manual) frame(dt); if (save.q === 'auto' && G.t > 4 && !document.hidden) { slow = slow * 0.985 + (dt > 0.027 ? 1 : 0) * 0.015; if (slow > 0.6 && quality > 0) { slow = 0; setQ(quality - 1); } } requestAnimationFrame(loop); };
  prog(96); await wait(); frame(0.016); prog(100, 'Losfahren'); $('#go').disabled = false; $('#bar').style.visibility = 'hidden'; $('#go').focus(); requestAnimationFrame(loop); setInterval(persist, 8000); addEventListener('pagehide', persist);
}
main().catch(e => { console.error(e); $('#go').textContent = 'Start nicht möglich'; const p = document.createElement('p'); p.textContent = 'Der Browser konnte 3D-Grafik oder Physik nicht starten: ' + e.message; $('#start').append(p); });
