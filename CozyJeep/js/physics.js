// Jolt-Physik (WebAssembly-Version von JoltPhysics): Gelände, Jeep mit Radaufhängung, Ladung, lose Gegenstände.
import { N, S, HALF, SURF, SURF_INFO, PROPS, clamp, lerp } from './world.js';

export const DT = 1 / 120;
export const JEEP = { mass: 1650, half: [0.8, 0.28, 1.9], wheelR: 0.43, wheelW: 0.29, track: 0.76, front: 1.24, rear: -1.24 };
const STATIC = 0, MOVING = 1;

export function rot(q, v) { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }
export const conj = q => [-q[0], -q[1], -q[2], q[3]];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const yawQ = y => [0, Math.sin(y / 2), 0, Math.cos(y / 2)];

export class Physics {
  constructor(J, world, staticBoxes = []) {
    this.J = J; this.world = world;
    const st = new J.JoltSettings(), of = new J.ObjectLayerPairFilterTable(2); of.EnableCollision(STATIC, MOVING); of.EnableCollision(MOVING, MOVING);
    const bp = new J.BroadPhaseLayerInterfaceTable(2, 2), b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1); bp.MapObjectToBroadPhaseLayer(STATIC, b0); bp.MapObjectToBroadPhaseLayer(MOVING, b1);
    st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, of, 2);
    st.mMaxBodies = 10000; st.mMaxBodyPairs = 8192; st.mMaxContactConstraints = 4096; st.mMaxWorkerThreads = 0;
    this.jolt = new J.JoltInterface(st); J.destroy(st);
    this.sys = this.jolt.GetPhysicsSystem(); this.bi = this.sys.GetBodyInterface();
    this.v = new J.Vec3(0, 0, 0); this.v2 = new J.Vec3(0, 0, 0); this.r = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1); this.up = new J.Vec3(0, 1, 0);
    const ps = this.sys.GetPhysicsSettings(); ps.mNumVelocitySteps = 12; ps.mNumPositionSteps = 3; this.sys.SetPhysicsSettings(ps);
    this.bodies = new Set(); this.boxes = []; this.straps = []; this.time = 0; this.surf = [0, 0, 0, 0]; this.mu = [1, 1, 1, 1]; this.input = { fwd: 0, steer: 0, brake: 0, hand: 0 }; this.steer = 0; this.hold = false; this.rampT = -1; this.onImpact = null;
    this.terrain(); this.bridges(); for (const b of staticBoxes) this.staticBox(b.p, b.half, b.yaw || 0);
    this.trees(); this.sys.OptimizeBroadPhase(); this.buildJeep();
  }
  vec(x, y, z) { this.v.Set(x, y, z); return this.v; }
  pos(x, y, z) { this.r.Set(x, y, z); return this.r; }
  quat(q) { this.q.Set(q[0], q[1], q[2], q[3]); return this.q; }
  shape(settings) { const r = settings.Create(); if (r.HasError()) throw new Error('Jolt: ' + r.GetError().c_str()); return r.Get(); }
  addStatic(shape, p = [0, 0, 0], q = [0, 0, 0, 1], fr = 0.9) { const { J } = this, c = new J.BodyCreationSettings(shape, this.pos(...p), this.quat(q), J.EMotionType_Static, STATIC); c.mFriction = fr; const b = this.bi.CreateBody(c); J.destroy(c); this.bi.AddBody(b.GetID(), J.EActivation_DontActivate); return b; }

  terrain() {
    const { J, world } = this, h = new J.HeightFieldShapeSettings(); h.mOffset = this.vec(-HALF, 0, -HALF); h.mScale = this.vec(S, 1, S); h.mSampleCount = N; h.mBlockSize = 4; h.mBitsPerSample = 8;
    h.mHeightSamples.resize(N * N); new Float32Array(J.HEAPF32.buffer, J.getPointer(h.mHeightSamples.data()), N * N).set(world.h);
    this.ground = this.addStatic(this.shape(h)); this.groundPtr = J.getPointer(this.ground); J.destroy(h);
  }
  bridges() {
    const { J, world } = this, W = 2.7;
    for (const pts of world.bridges) {
      const tl = new J.TriangleList(), tri = (a, b, c) => { const A = new J.Vec3(...a), B = new J.Vec3(...b), C = new J.Vec3(...c), t = new J.Triangle(A, B, C); tl.push_back(t);[A, B, C, t].forEach(o => J.destroy(o)); };
      const edge = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l; return [[p.x + nx * W, p.y + 0.1, p.z + nz * W], [p.x - nx * W, p.y + 0.1, p.z - nz * W]]; });
      for (let i = 0; i + 1 < edge.length; i++) { const [l, r] = edge[i], [l2, r2] = edge[i + 1]; tri(l, r, l2); tri(r, r2, l2); for (const [a, b] of [[l, l2], [r, r2]]) { const A = [a[0], a[1] + 0.85, a[2]], B = [b[0], b[1] + 0.85, b[2]]; tri(a, b, A); tri(b, B, A); tri(a, A, b); tri(b, A, B); } }
      const m = new J.MeshShapeSettings(tl); const b = this.addStatic(this.shape(m)); (this.woodPtr ||= new Set()).add(J.getPointer(b)); J.destroy(m); J.destroy(tl);
    }
  }
  staticBox(p, half, yaw) { const { J } = this; this.addStatic(new J.BoxShape(this.vec(...half), 0.02), p, yawQ(yaw)); }
  trees() {
    const { J, world } = this, cache = {};
    for (const p of world.props) { const d = PROPS[p.type]; if (!d.r) continue; const s = Math.round(p.s * 5) / 5, key = p.type + s; const hh = d.h * s / 2, sh = cache[key] ||= new J.CylinderShape(hh, d.r * s, 0.03); this.addStatic(sh, [p.x, p.y + hh - (p.type === 'fels' ? 0.5 * s : 0.2), p.z], [0, 0, 0, 1], 0.4); }
  }

  buildJeep() {
    const { J } = this, c = new J.StaticCompoundShapeSettings(), I = [0, 0, 0, 1];
    const add = (half, p, cr = 0.03) => c.AddShape(this.vec(...p), this.quat(I), new J.BoxShapeSettings(new J.Vec3(...half), cr), 0);
    const [hx, hy, hz] = JEEP.half, R = { y: 1.19, z: -0.32, w: 1.5, l: 2.4 };
    add([hx, hy, hz], [0, 0.1, 0]); add([0.7, 0.36, 1.0], [0, 0.72, -0.35]);
    add([R.w / 2 + 0.05, 0.03, R.l / 2 + 0.05], [0, R.y - 0.03, R.z], 0.01);
    for (const s of [-1, 1]) { add([0.02, 0.07, R.l / 2 + 0.05], [s * (R.w / 2 + 0.03), R.y + 0.07, R.z], 0.01); add([R.w / 2 + 0.05, 0.07, 0.02], [0, R.y + 0.07, R.z + s * (R.l / 2 + 0.03)], 0.01); }
    const o = new J.OffsetCenterOfMassShapeSettings(this.vec(0, -0.52, 0.06), c), shape = this.shape(o);
    const b = new J.BodyCreationSettings(shape, this.pos(0, 100, 0), this.quat(I), J.EMotionType_Dynamic, MOVING); b.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; b.mMassPropertiesOverride.mMass = JEEP.mass; b.mFriction = 0.6; b.mAllowSleeping = false; b.mLinearDamping = 0.02; b.mAngularDamping = 0.12;
    this.car = this.bi.CreateBody(b); this.carID = this.car.GetID(); this.bi.AddBody(this.carID, J.EActivation_Activate);
    const vs = new J.VehicleConstraintSettings(); vs.mMaxPitchRollAngle = Math.PI; vs.mWheels.clear();
    for (const [x, z, st] of [[1, JEEP.front, 1], [-1, JEEP.front, 1], [1, JEEP.rear, 0], [-1, JEEP.rear, 0]]) {
      const w = new J.WheelSettingsWV(); w.mPosition = this.vec(x * JEEP.track, 0.12, z); w.mSuspensionDirection = this.vec(0, -1, 0); w.mSteeringAxis = this.vec(0, 1, 0); w.mWheelUp = this.vec(0, 1, 0); w.mWheelForward = this.vec(0, 0, 1);
      w.mRadius = JEEP.wheelR; w.mWidth = JEEP.wheelW; w.mSuspensionMinLength = 0.22; w.mSuspensionMaxLength = 0.68; w.mSuspensionPreloadLength = 0; w.mSuspensionSpring.mFrequency = 1.3; w.mSuspensionSpring.mDamping = 0.5;
      w.mMaxSteerAngle = st ? 0.6 : 0; w.mMaxHandBrakeTorque = st ? 0 : 5000; w.mMaxBrakeTorque = st ? 2300 : 1100; w.mInertia = 1.2; w.mAngularDamping = 0.3; vs.mWheels.push_back(w);
    }
    for (const [l, r] of [[0, 1], [2, 3]]) { const a = new J.VehicleAntiRollBar(); a.mLeftWheel = l; a.mRightWheel = r; a.mStiffness = 7500; vs.mAntiRollBars.push_back(a); J.destroy(a); }
    const ct = new J.WheeledVehicleControllerSettings(); ct.mEngine.mMaxTorque = 420; ct.mEngine.mMinRPM = 900; ct.mEngine.mMaxRPM = 5200; ct.mTransmission.mMode = J.ETransmissionMode_Auto; ct.mTransmission.mClutchStrength = 10; ct.mTransmission.mShiftUpRPM = 3900; ct.mTransmission.mShiftDownRPM = 1900; ct.mTransmission.mSwitchTime = 0.25; ct.mDifferentialLimitedSlipRatio = 1.4;
    ct.mTransmission.mGearRatios.clear(); for (const g of [3.6, 2.3, 1.55, 1.15]) ct.mTransmission.mGearRatios.push_back(g); ct.mTransmission.mReverseGearRatios.clear(); ct.mTransmission.mReverseGearRatios.push_back(-3.4);
    for (const [l, r] of [[0, 1], [2, 3]]) { const d = new J.VehicleDifferentialSettings(); d.mLeftWheel = l; d.mRightWheel = r; d.mDifferentialRatio = 3.9; d.mEngineTorqueRatio = 0.5; d.mLimitedSlipRatio = 1.4; ct.mDifferentials.push_back(d); J.destroy(d); }
    vs.mController = ct;
    this.con = new J.VehicleConstraint(this.car, vs); this.con.SetVehicleCollisionTester(new J.VehicleCollisionTesterCastCylinder(MOVING, 0.1));
    this.sys.AddConstraint(this.con); this.sys.AddStepListener(new J.VehicleConstraintStepListener(this.con));
    this.ctrl = J.castObject(this.con.GetController(), J.WheeledVehicleController); this.wheels = [0, 1, 2, 3].map(i => J.castObject(this.con.GetWheel(i), J.WheelWV));
    // Reifengriff hängt vom Untergrund unter dem jeweiligen Rad ab
    const cb = new J.VehicleConstraintCallbacksJS(); cb.GetCombinedFriction = (i, dir, tf) => tf * this.mu[i] * (dir === J.ETireFrictionDirection_Lateral ? 0.62 : 1); cb.OnPreStepCallback = cb.OnPostCollideCallback = cb.OnPostStepCallback = () => { }; cb.SetVehicleConstraint(this.con); this.cb = cb;
    this.jeep = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], com: [0, 0, 0], speed: 0, wheels: [0, 1, 2, 3].map(() => ({ y: 0, steer: 0, spin: 0, contact: false, slip: 0, p: [0, 0, 0], surf: 0 })), rpm: 0, gear: 0, throttle: 0, up: 1 };
  }

  read(body, o) {
    const p = body.GetPosition(); o.p[0] = p.GetX(); o.p[1] = p.GetY(); o.p[2] = p.GetZ(); const q = body.GetRotation(); o.q[0] = q.GetX(); o.q[1] = q.GetY(); o.q[2] = q.GetZ(); o.q[3] = q.GetW();
    const v = body.GetLinearVelocity(); o.v[0] = v.GetX(); o.v[1] = v.GetY(); o.v[2] = v.GetZ(); const w = body.GetAngularVelocity(); o.w[0] = w.GetX(); o.w[1] = w.GetY(); o.w[2] = w.GetZ();
  }
  force(body, f, p) { this.v2.Set(f[0], f[1], f[2]); this.r.Set(p[0], p[1], p[2]); body.AddForce(this.v2, this.r); }

  addBox(def, p, q, loaded) {
    const { J } = this, h = def.s.map(v => v / 2), sh = new J.BoxShape(this.vec(...h), Math.min(0.015, Math.min(...h) * 0.2)), c = new J.BodyCreationSettings(sh, this.pos(...p), this.quat(q), J.EMotionType_Dynamic, MOVING);
    c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = def.m; c.mFriction = 0.75; c.mRestitution = 0.05; c.mAllowSleeping = !loaded; c.mLinearDamping = 0.05; c.mAngularDamping = 0.15; c.mMotionQuality = J.EMotionQuality_LinearCast;
    if (loaded) { c.mLinearVelocity = this.vec(...this.jeep.v); }
    const body = this.bi.CreateBody(c); J.destroy(c); this.bi.AddBody(body.GetID(), J.EActivation_Activate);
    const o = { def, body, h, p: p.slice(), q: q.slice(), v: [0, 0, 0], w: [0, 0, 0], lastV: loaded ? this.jeep.v.slice() : [0, 0, 0], loaded, age: 0, m: def.m }; this.boxes.push(o); return o;
  }
  // kind: kugel | rolle | kiste
  addLoose(kind, size, m, p, q = [0, 0, 0, 1], fr = 0.6, rest = 0.2) {
    const { J } = this, sh = kind === 'kugel' ? new J.SphereShape(size[0]) : kind === 'rolle' ? new J.CylinderShape(size[1], size[0], 0.04) : new J.BoxShape(this.vec(...size), 0.03);
    const c = new J.BodyCreationSettings(sh, this.pos(...p), this.quat(q), J.EMotionType_Dynamic, MOVING); c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = m; c.mFriction = fr; c.mRestitution = rest; c.mAngularDamping = 0.3; c.mLinearDamping = 0.08;
    const body = this.bi.CreateBody(c); J.destroy(c); this.bi.AddBody(body.GetID(), J.EActivation_DontActivate); const o = { body, p: p.slice(), q: q.slice(), v: [0, 0, 0], w: [0, 0, 0], m }; (this.loose ||= []).push(o); return o;
  }
  removeBox(o) { const id = o.body.GetID(); this.bi.RemoveBody(id); this.bi.DestroyBody(id); this.boxes.splice(this.boxes.indexOf(o), 1); }

  placeJeep(x, z, yaw, y) {
    const { J } = this, g = y ?? this.world.hAt(x, z), n = this.world.normalAt(x, z); let q = yawQ(yaw);
    const ax = [n[2], 0, -n[0]], l = Math.hypot(ax[0], ax[2]); if (l > 1e-4 && y === undefined) { const a = Math.acos(clamp(n[1], -1, 1)) / 2, s = Math.sin(a) / l; q = qmul([ax[0] * s, 0, ax[2] * s, Math.cos(a)], q); }
    const p = [x, g + JEEP.wheelR + 0.42, z]; this.bi.SetPositionRotationAndVelocity(this.carID, this.pos(...p), this.quat(q), this.vec(0, 0, 0), (this.v2.Set(0, 0, 0), this.v2)); this.steer = 0;
    this.jeep.p = p; this.jeep.q = q; this.jeep.v = [0, 0, 0]; this.jeep.w = [0, 0, 0]; this.wheels.forEach(w => w.SetAngularVelocity(0)); this.prevJeep = null;
  }
  toWorld(l) { const r = rot(this.jeep.q, l), p = this.jeep.p; return [r[0] + p[0], r[1] + p[1], r[2] + p[2]]; }
  toLocal(w) { const p = this.jeep.p; return rot(conj(this.jeep.q), [w[0] - p[0], w[1] - p[1], w[2] - p[2]]); }

  // Gurte spannen: Kraft langsam hochfahren und nachziehen, bis sich der Stapel gesetzt hat
  strapUp(straps) { if (straps) this.straps = straps; this.rampT = straps ? 0 : 0.6; }
  strapForces() {
    const jp = this.jeep, L = this.boxes.filter(b => b.loaded), cj = conj(jp.q); if (!this.straps.length) return;
    const loc = L.map(b => { const q = qmul(cj, b.q); return { c: rot(cj, [b.p[0] - jp.p[0], b.p[1] - jp.p[1], b.p[2] - jp.p[2]]), ax: [rot(q, [b.h[0], 0, 0]), rot(q, [0, b.h[1], 0]), rot(q, [0, 0, b.h[2]])] }; });
    const vel = (o, c, P) => { const x = P[0] - c[0], y = P[1] - c[1], z = P[2] - c[2], w = o.w; return [o.v[0] + w[1] * z - w[2] * y, o.v[1] + w[2] * x - w[0] * z, o.v[2] + w[0] * y - w[1] * x]; };
    for (const s of this.straps) {
      const h = s.route(loc); if (this.rampT >= 0) { s.ramp = clamp(this.rampT / 0.6, 0, 1); s.tighten(); } const T = s.tension(DT); if (T < 1) continue;
      for (let i = 0; i < h.length; i++) {
        const P = h[i].p, prev = h[(i + h.length - 1) % h.length].p, next = h[(i + 1) % h.length].p, f = [0, 0, 0];
        const pull = Q => { const d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(...d) || 1; f[0] += d[0] / l * T; f[1] += d[1] / l * T; f[2] += d[2] / l * T; };
        if (i !== 0) pull(next); if (i !== 1) pull(prev); // Knoten 0 = Anker A, 1 = Anker B, dazwischen keine Verbindung
        const F = rot(jp.q, f), W = this.toWorld(P);
        if (h[i].box < 0) { this.force(this.car, F, W); continue; }
        const b = L[h[i].box], vb = vel(b, b.p, W), vj = vel(jp, jp.com, W), n = Math.hypot(...f), rel = [vb[0] - vj[0], vb[1] - vj[1], vb[2] - vj[2]], rl = Math.hypot(...rel);
        if (rl > 1e-4 && n > 1) { const fr = Math.min(rl * 160 * Math.min(1, b.m / 10), 0.45 * n) / rl, D = [-rel[0] * fr, -rel[1] * fr, -rel[2] * fr]; this.force(this.car, [-D[0], -D[1], -D[2]], W); F[0] += D[0]; F[1] += D[1]; F[2] += D[2]; }
        this.force(b.body, F, W);
      }
    }
  }

  step() {
    const { J, world } = this, jp = this.jeep, inp = this.input; this.time += DT;
    this.read(this.car, jp); const c = this.car.GetCenterOfMassPosition(); jp.com = [c.GetX(), c.GetY(), c.GetZ()];
    const fwd = rot(jp.q, [0, 0, 1]); jp.speed = jp.v[0] * fwd[0] + jp.v[1] * fwd[1] + jp.v[2] * fwd[2]; jp.up = rot(jp.q, [0, 1, 0])[1];
    // Lenkung: bei Tempo sanfter und mit kleinerem Einschlag
    const sp = Math.abs(jp.speed), lim = lerp(1, 0.16, Math.pow(clamp((sp - 3) / 17, 0, 1), 0.7)), tgt = inp.steer * lim, rate = (Math.abs(tgt) < Math.abs(this.steer) ? 5 : 2.6) * DT; this.steer += clamp(tgt - this.steer, -rate, rate);
    let f = inp.fwd, br = inp.brake, hand = inp.hand; if (f * jp.speed < 0 && sp > 1.2) { br = Math.max(br, Math.abs(f)); f = 0; }
    if (sp > 21) f *= clamp(1 - (sp - 21) / 3, 0, 1); if (jp.speed < -7 && f < 0) f = 0;
    if (!inp.fwd && sp < 0.7) { br = 1; hand = 1; } else if (!inp.fwd) br = Math.max(br, 0.045);
    if (this.hold) { f = 0; br = 1; hand = 1; }
    // Untergrund je Rad
    let drag = 0, contacts = 0;
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i], o = jp.wheels[i]; o.contact = w.HasContact();
      if (o.contact) { const cp = w.GetContactPosition(); o.p[0] = cp.GetX(); o.p[1] = cp.GetY(); o.p[2] = cp.GetZ(); contacts++; const id = J.getPointer(this.sys.GetBodyLockInterfaceNoLock().TryGetBody(w.GetContactBodyID())); o.surf = id === this.groundPtr ? world.surfAt(o.p[0], o.p[2]) : this.woodPtr.has(id) ? SURF.WOOD : SURF.ROCK; const si = SURF_INFO[o.surf]; this.mu[i] = si.mu; drag += si.drag + (o.p[1] < -0.05 ? 0.5 : 0); }
      o.y = 0.12 - w.GetSuspensionLength(); o.steer = w.GetSteerAngle(); o.spin = w.GetRotationAngle(); o.slip = Math.abs(w.mLongitudinalSlip); o.av = w.GetAngularVelocity();
    }
    // ABS und sanftes ESP
    if (br > 0.1 && sp > 2.5 && !this.hold) { let m = 1; for (const w of jp.wheels) if (w.contact) m = Math.min(m, Math.abs(w.av) * JEEP.wheelR / sp); if (m < 0.75) br *= 0.25; }
    if (contacts > 2 && sp > 4 && !hand) { const u = rot(jp.q, [0, 1, 0]), yr = jp.w[0] * u[0] + jp.w[1] * u[1] + jp.w[2] * u[2], want = clamp(jp.speed * Math.tan(this.steer * 0.6) / 2.48, -0.75 * 9.8 / sp, 0.75 * 9.8 / sp), t = clamp((want - yr) * 4200, -4500, 4500); this.v.Set(u[0] * t, u[1] * t, u[2] * t); this.car.AddTorque(this.v); }
    this.ctrl.SetDriverInput(f, -this.steer, br, hand); jp.throttle = Math.abs(f); jp.rpm = this.ctrl.GetEngine().GetCurrentRPM(); jp.gear = this.ctrl.GetTransmission().GetCurrentGear();
    if (drag > 0) { const k = -drag / 4 * JEEP.mass; this.force(this.car, [jp.v[0] * k, 0, jp.v[2] * k], jp.com); }
    if (this.hold) { this.v.Set(jp.v[0] * 0.8, Math.min(jp.v[1], 0.5), jp.v[2] * 0.8); this.car.SetLinearVelocity(this.v); }
    // Wasser trägt Kisten, bremst den Jeep
    this.v2.Set(0, -9.81, 0); const g = this.v2, W = (b, bu, ld) => { this.r.Set(0, 0, 0); this.v.Set(0, 0, 0); b.ApplyBuoyancyImpulse(this.r, this.up, bu, ld, 0.6, this.v, g, DT); };
    if (jp.p[1] < 1.4) W(this.car, 0.75, 1.2);
    for (const b of this.boxes) {
      this.read(b.body, b); b.age += DT; if (b.p[1] < 0.8) { this.v2.Set(0, -9.81, 0); if (b.body.IsActive()) W(b.body, 1.9, 0.7); }
      const dv = Math.hypot(b.v[0] - b.lastV[0], b.v[1] - b.lastV[1], b.v[2] - b.lastV[2]); if (b.age > 0.7 && dv > 1.5) this.onImpact?.(b, dv); b.lastV[0] = b.v[0]; b.lastV[1] = b.v[1]; b.lastV[2] = b.v[2];
    }
    for (const b of this.loose || []) if (b.body.IsActive()) { this.read(b.body, b); if (b.p[1] < 0.8) { this.v2.Set(0, -9.81, 0); W(b.body, 2.2, 0.6); } }
    this.strapForces(); if (this.rampT >= 0 && (this.rampT += DT) > 1.6) this.rampT = -1;
    // Sanfte Kipphilfe: dämpft das Wanken, solange noch Räder am Boden sind (hält das Fahren gemütlich)
    if (contacts > 0 && jp.up < 0.97 && jp.up > 0.3) { const z = rot(jp.q, [0, 0, 1]), side = rot(jp.q, [1, 0, 0])[1], wr = jp.w[0] * z[0] + jp.w[1] * z[1] + jp.w[2] * z[2], n = world.normalAt(jp.p[0], jp.p[2]), sn = rot(conj(jp.q), n)[0], t = clamp(-sn * 9000 - wr * 3500, -9000, 9000) * (Math.abs(side) > 0.1 ? 1 : 0.4); this.v.Set(z[0] * t, z[1] * t, z[2] * t); this.car.AddTorque(this.v); }
    this.jolt.Step(DT, 1);
  }
}
