// Himmel, Tageszeit, Wolken und schwebende Teilchen je Biom.
import { THREE, U, blob, Builder, mat, col } from './gfx.js';

// Stunde, Himmel oben, Horizont, Sonnenfarbe, Sonnenstärke, Umgebungslicht oben/unten, Stärke
const K = [
  [0, 0x16244f, 0x34508a, 0x9fb8ff, 0.75, 0x6f8ad0, 0x46547a, 1.7], [4.8, 0x1f3063, 0x5a6a9e, 0x9fb8ff, 0.6, 0x7a8fcc, 0x505a80, 1.6],
  [6.2, 0x5b8ec9, 0xffc39a, 0xffa867, 2.0, 0xc4c4e4, 0x9a806e, 1.45], [8.5, 0x4f9fdc, 0xd9ecee, 0xffe2b4, 3.0, 0xc6e2f6, 0xa59c78, 1.7],
  [13, 0x3f95dc, 0xcfeaf4, 0xfff1d6, 3.3, 0xcbe8fb, 0xb0a67e, 1.75], [17, 0x4f98d4, 0xf6e3c0, 0xffd798, 3.1, 0xd2dff0, 0xb39a74, 1.65],
  [19.2, 0x6a78bd, 0xffa878, 0xff9152, 2.3, 0xcdb3d6, 0x9a7068, 1.45], [20.6, 0x36407f, 0xc47a90, 0xd08aa0, 0.8, 0x8a86c4, 0x5a4a6a, 1.25], [22, 0x182652, 0x3a5590, 0x9fb8ff, 0.7, 0x6f8ad0, 0x46547a, 1.7], [24, 0x16244f, 0x34508a, 0x9fb8ff, 0.75, 0x6f8ad0, 0x46547a, 1.7],
].map(k => k.map((v, i) => [1, 2, 3, 5, 6].includes(i) ? col(v) : v));
const HAZE = [0xffffff, 0xeaf6ff, 0xffe0b0, 0xffe2b8, 0xe6fbf6, 0xc6d4b8, 0xf0e4ff].map(col);
// Farbe, Anzahl 0..1, Fallgeschwindigkeit, Drift, Größe, Leuchten bei Nacht
const AIR = [[0xfff6c8, 0.35, -0.12, 0.5, 0.05, 0], [0xffffff, 1, 1.5, 0.9, 0.085, 0], [0xf0923c, 0.42, 0.9, 1.2, 0.16, 0], [0xf6d9a0, 0.6, 0.02, 4.5, 0.045, 0], [0xffffff, 0.2, -0.05, 1.2, 0.05, 0], [0xd8ff8a, 0.45, -0.05, 0.35, 0.085, 1], [0xd9b4ff, 0.45, 0.25, 0.8, 0.07, 0]];

export function buildSky(scene, sizeK) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, night: U.uNight, uTime: U.uTime },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sun;uniform float night,uTime;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    void main(){vec3 n=normalize(d);float e=max(n.y,0.);vec3 c=mix(hor,top,pow(smoothstep(-.02,.62,e),.62));float s=max(dot(n,sun),0.);
      c+=sunC*(smoothstep(.9988,.9993,s)*mix(2.2,1.1,night)+pow(s,60.)*.22+pow(s,8.)*.10)*step(-.06,sun.y);
      vec3 g=floor(n*170.);float st=step(.9972,h(g))*smoothstep(.05,.3,n.y)*night;c+=st*(.5+.5*sin(uTime*2.+h(g+3.)*40.));gl_FragColor=vec4(c*1.3,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -52; sc.right = sc.top = 52; sc.near = 1; sc.far = 260; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5); scene.add(hemi); scene.fog = new THREE.Fog(0xffffff, 90, 620);
  const cb = new Builder(); for (const [x, y, z, r, s] of [[0, 0, 0, 13, 1], [14, -2, 3, 10, 2], [-14, -2, -2, 11, 3], [5, 6, -3, 9, 4], [-25, -4, 2, 7, 5], [25, -4, 0, 6.5, 6]]) cb.add(blob(r, 2, 1.15, 0.62, 1, 0.06, s), 0xffffff, mat(x, y, z), { c2: 0xdfe8f4 });
  const cm = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.93, emissive: 0xffffff, emissiveIntensity: 0.55 }), clouds = new THREE.InstancedMesh(cb.build(), cm, 26), cd = Array.from({ length: 26 }, (_, i) => ({ x: (Math.random() - 0.5) * 2200, z: (Math.random() - 0.5) * 2200, y: 150 + Math.random() * 90, s: 0.8 + Math.random() * 1.5, r: Math.random() * 6 })); clouds.frustumCulled = false; scene.add(clouds);
  const NP = 900, p = new Float32Array(NP * 3), rn = new Float32Array(NP); for (let i = 0; i < NP; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); rn[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3)); pg.setAttribute('r', new THREE.BufferAttribute(rn, 1));
  const pu = { ...U, c: { value: new THREE.Color() }, amt: { value: 0 }, fall: { value: 0 }, off: { value: new THREE.Vector3() }, sz: { value: 0.1 }, glow: { value: 0 }, res: sizeK, lit: { value: 1 } };
  const air = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pu, vertexShader: `attribute float r;uniform vec3 uCam,off;uniform float uTime,amt,sz,res;varying float a;varying float q;void main(){vec3 B=vec3(46.,26.,46.);vec3 w=position*B+off+vec3(sin(uTime*.9+r*40.),sin(uTime*.7+r*20.)*.4,cos(uTime*.8+r*60.))*.7;w=uCam+mod(w-uCam+B*.5,B)-B*.5;vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(sz*res*(.6+.8*r)/max(.4,-m.z),40.);a=step(r,amt)*smoothstep(23.,15.,-m.z)*smoothstep(.6,2.,-m.z);q=.6+.4*sin(uTime*3.+r*80.);if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: `uniform vec3 c;uniform float glow,lit;varying float a;varying float q;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,.3,d);gl_FragColor=vec4(c*mix(lit,2.6*q,glow),k*a*.9);
    #include <colorspace_fragment>
    }` })); air.frustumCulled = false; air.renderOrder = 3; scene.add(air);
  const o = { top: new THREE.Color(), hor: new THREE.Color(), sc: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color() }, dir = new THREE.Vector3(), haze = new THREE.Color(1, 1, 1), M = new THREE.Matrix4(), QQ = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), st = { sun, hemi, sky, night: 0, dir };
  st.update = (hour, dt, cam, focus, biome, water, mw) => {
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= hour) i++; const A = K[i], B = K[i + 1], t = (hour - A[0]) / (B[0] - A[0]), L = (o, j) => o.copy(A[j]).lerp(B[j], t), num = j => A[j] + (B[j] - A[j]) * t;
    L(o.top, 1); L(o.hor, 2); L(o.sc, 3); L(o.a, 5); L(o.b, 6); haze.lerp(HAZE[biome], 1 - Math.exp(-dt * 0.8)); o.hor.multiply(haze);
    const day = hour > 5.4 && hour < 20.4, ph = day ? (hour - 5.4) / 15 : ((hour + 24 - 20.4) % 24) / 9, an = Math.PI * ph; dir.set(Math.cos(an) * 0.85, Math.max(0.13, Math.sin(an) * (day ? 0.95 : 0.7)), 0.42).normalize();
    const fade = day ? Math.min(1, ph * 14, (1 - ph) * 14) : Math.min(1, ph * 10, (1 - ph) * 10), night = st.night = THREE.MathUtils.clamp(hour < 12 ? (6.1 - hour) / 1.1 : (hour - 19.5) / 1.2, 0, 1); U.uNight.value = night;
    sun.color.copy(o.sc); sun.intensity = num(4) * fade * 0.88; hemi.color.copy(o.a); hemi.groundColor.copy(o.b); hemi.intensity = num(7) * 1.6; const sn = 104 / 2048 * 4; const fx = Math.round(focus.x / sn) * sn, fz = Math.round(focus.z / sn) * sn; sun.target.position.set(fx, focus.y, fz); sun.position.copy(dir).multiplyScalar(130).add(sun.target.position);
    sky.position.copy(cam); const u = sky.material.uniforms; u.top.value.copy(o.top); u.hor.value.copy(o.hor); u.sunC.value.copy(o.sc); u.sun.value.copy(dir); scene.fog.color.copy(o.hor).multiplyScalar(1.3); const f = biome === 5 ? 380 : biome === 1 ? 520 : 640; scene.fog.far += (f - scene.fog.far) * Math.min(1, dt * 0.6); scene.fog.near = scene.fog.far * 0.12;
    const w = water.material.uniforms; w.sunDir.value.copy(dir); w.sunCol.value.copy(o.sc).multiplyScalar(day ? 1 : 0.5); w.skyCol.value.copy(o.hor).lerp(o.top, 0.45); w.fogCol.value.copy(scene.fog.color); w.fogN.value = scene.fog.near; w.fogF.value = scene.fog.far; w.amb.value.copy(o.a).multiplyScalar(0.42 * num(7)).add(new THREE.Color().copy(o.sc).multiplyScalar(0.16 * num(4)));
    cd.forEach((c, i) => { c.x += dt * 2.2; if (c.x - cam.x > 1150) c.x -= 2300; M.compose(new THREE.Vector3(c.x, c.y, c.z), QQ.setFromAxisAngle(Y, c.r), new THREE.Vector3(c.s, c.s, c.s)); clouds.setMatrixAt(i, M); }); clouds.instanceMatrix.needsUpdate = true; cm.emissive.copy(o.hor); cm.opacity = 0.93 - night * 0.45; mw.color.setHex(0xaab6c4).lerp(new THREE.Color(2.3, 1.75, 0.95), night);
    const a = AIR[biome], e = 1 - Math.exp(-dt * 1.2); pu.c.value.lerp(col(a[0]), e); pu.amt.value += (a[1] * (a[5] ? 0.25 + night * 0.75 : 1) - pu.amt.value) * e; pu.sz.value += (a[4] - pu.sz.value) * e; pu.off.value.y -= a[2] * dt; pu.off.value.x += a[3] * dt; pu.off.value.z += a[3] * 0.4 * dt; pu.glow.value += (Math.max(a[5] * 0.5, 0) * (0.4 + night) - pu.glow.value) * e; pu.lit.value = 1 - night * 0.55;
  };
  return st;
}
