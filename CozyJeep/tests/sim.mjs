// Headless-Test: ein Autopilot fährt alle Straßen mit voller Dachladung ab.
// Aufruf: node tests/sim.mjs [Straßen, z. B. 0,3,7] (braucht "jolt-physics" aus npm)
import init from 'jolt-physics/wasm-compat';
import { buildWorld, SURF_INFO } from '../js/world.js';
import { Physics, DT, yawQ, qmul } from '../js/physics.js';
import { pack, planStraps, makeOrder } from '../js/cargo.js';
import { rng, clamp } from '../js/world.js';
import { planTowns } from '../js/towns.js';
const J = await init(), world = buildWorld(), ph = new Physics(J, world, planTowns(world).colliders); let failed = 0;
const ids = process.argv[2] ? process.argv[2].split(',').map(Number) : world.roads.map((_, i) => i), speed = +(process.argv[3] || 14), noStraps = process.argv.includes('--ohne-gurte');
for (const ri of ids) {
  const road = world.roads[ri], P = road.pts, s = 16; while (ph.boxes.length) ph.removeBox(ph.boxes[0]); ph.straps = [];
  ph.placeJeep(P[s].x, P[s].z, Math.atan2(P[s + 2].x - P[s].x, P[s + 2].z - P[s].z)); ph.hold = true; for (let i = 0; i < 120; i++) ph.step();
  const order = makeOrder(rng(ri * 7 + 3), 0, 7, 14), { placed } = pack(order, ri);
  for (const b of placed) ph.addBox(b.box, ph.toWorld(b.p), qmul(ph.jeep.q, yawQ(b.yaw)), true);
  if (!noStraps) ph.strapUp(planStraps(placed)); for (let i = 0; i < 200; i++) ph.step();
  ph.hold = false; const home = ph.boxes.map(b => ph.toLocal(b.p)); let idx = s, t = 0, vmax = 0, tilt = 1, minT = 1e9, stuck = 0, imp = 0, ms = performance.now(), n = 0; ph.onImpact = () => imp++;
  while (idx < P.length - 16 && t < 70) {
    const j = ph.jeep; while (idx < P.length - 1 && Math.hypot(P[idx].x - j.p[0], P[idx].z - j.p[2]) < 7 + Math.abs(j.speed) * 0.35) idx++;
    const l = ph.toLocal([P[idx].x, j.p[1], P[idx].z]), a = Math.atan2(l[0], l[2]); ph.input.steer = clamp(a * 2.2, -1, 1); const v = speed * (1 - 0.55 * Math.min(1, Math.abs(a) * 1.6)); ph.input.fwd = j.speed < v ? 1 : 0; ph.input.brake = j.speed > v + 2 ? 0.4 : 0;
    ph.step(); n++; t += DT; vmax = Math.max(vmax, j.speed); tilt = Math.min(tilt, j.up); if (j.speed < 0.3 && t > 5) stuck += DT;
    if (ph.straps.length) minT = Math.min(minT, ...ph.straps.map(k => k.T));
  }
  ms = (performance.now() - ms) / n; const off = ph.boxes.map((b, i) => { const q = ph.toLocal(b.p); return Math.hypot(q[0] - home[i][0], q[1] - home[i][1], q[2] - home[i][2]); }), lost = off.filter(d => d > 1.2).length, ok = idx >= P.length - 16 && ph.jeep.up > 0.5 && (noStraps || lost <= 1); if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} Straße ${ri} ${world.hubs[road.a].town}->${world.hubs[road.b].town} ${t.toFixed(0)}s vmax ${(vmax * 3.6).toFixed(0)}km/h up>${tilt.toFixed(2)} Kisten ${placed.length}/${order.length} verloren ${lost} Versatz max ${Math.max(...off).toFixed(2)} Gurte ${ph.straps.map(k => k.T.toFixed(0)).join('/')} Stöße ${imp} hängt ${stuck.toFixed(1)}s ${ms.toFixed(2)}ms/Schritt ${SURF_INFO[ph.jeep.wheels[0].surf].name} idx ${idx}/${P.length} pos ${ph.jeep.p.map(v => v.toFixed(0))}`);
}
process.exit(failed ? 1 : 0);
