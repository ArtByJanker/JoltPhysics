// Gelände in Kacheln mit Detailstufen, Wasser mit Ufersaum, Gras direkt auf der Grafikkarte, Brücken.
import { THREE, U, Builder, mat } from './gfx.js';
import { N, S, HALF } from './world.js';

const tex = (data, fmt = THREE.RGBAFormat, type = THREE.UnsignedByteType, f = THREE.LinearFilter) => { const t = new THREE.DataTexture(data, N, N, fmt, type); t.minFilter = t.magFilter = f; t.needsUpdate = true; return t; };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

export function buildTerrain(world, scene) {
  const { h } = world, T = { col: { value: tex(world.colTex) }, tip: { value: tex(world.tipTex) }, rock: { value: tex(world.rockTex) }, road: { value: tex(world.roadTex) }, hgt: { value: tex(world.h, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter) } };
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tCol: T.col, tTip: T.tip, tRock: T.rock, tRoad: T.road });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNw=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec3 vNw;uniform sampler2D tCol,tTip,tRock,tRoad;${NOISE}`)
      .replace('#include <color_fragment>', `
      vec2 uv=(vW.xz+${HALF}.)/${(S * N).toFixed(1)}+${(0.5 / N).toFixed(6)};
      vec4 a=texture2D(tCol,uv),b=texture2D(tTip,uv),r=texture2D(tRock,uv);float rd=b.a*16.;
      float n1=vn(vW.xz*1.7),n2=vn(vW.xz*.45+7.),n3=vn(vW.xz*5.);
      vec3 g=a.rgb*(.93+.09*step(.52,n1*.6+n2*.4)+.05*n3);
      float road=1.-smoothstep(2.65,2.95,rd+(n1-.5)*.9+(n3-.5)*.3);
      vec3 rc=texture2D(tRoad,uv).rgb*(.95+.1*n2)*(1.-.13*smoothstep(.34,.2,abs(rd-.82+(n1-.5)*.12)));
      rc=mix(rc,mix(rc,g,.55),smoothstep(.42,.25,rd+(n3-.5)*.35));
      rc*=1.-.12*step(.86,vn(vW.xz*7.));
      float ny=normalize(vNw).y+(n2-.5)*.09+(n1-.5)*.04,rk=smoothstep(.80,.765,ny)*r.a;
      vec3 rs=r.rgb*(.86+.2*step(.5,vn(vec2(vW.y*1.1+n2*1.4,3.)))+.08*n1);
      g=mix(g,rs,rk);g=mix(g*(1.-.16*smoothstep(3.7,2.9,rd)),rc,road*(1.-rk*.6));
      g+=(1.-r.a)*vec3(.09)*step(.8,vn(vec2(vW.x+vW.z,vW.x-vW.z)*vec2(.12,1.6)));
      diffuseColor.rgb=pow(g,vec3(2.2));`);
  };
  const CH = 64, LOD = [1, 2, 4, 8], idx = LOD.map(st => {
    const o = [], V = (i, j) => j * (CH + 1) + i, base = (CH + 1) ** 2;
    for (let j = 0; j < CH; j += st) for (let i = 0; i < CH; i += st) { const a = V(i, j), b = V(i + st, j), c = V(i, j + st), d = V(i + st, j + st); o.push(a, c, d, a, d, b); }
    for (let e = 0; e < 4; e++) for (let i = 0; i < CH; i += st) { const E = q => e === 0 ? V(q, 0) : e === 1 ? V(q, CH) : e === 2 ? V(0, q) : V(CH, q), a = E(i), b = E(i + st), c = base + e * (CH + 1) + i, d = c + st; if (e === 0 || e === 3) o.push(a, b, c, b, d, c); else o.push(a, c, b, b, c, d); }
    return new THREE.BufferAttribute(new Uint16Array(o), 1);
  });
  const chunks = [], g = new THREE.Group(), at = (i, j) => h[Math.min(N - 1, j) * N + Math.min(N - 1, i)];
  for (let cj = 0; cj < N / CH; cj++) for (let ci = 0; ci < N / CH; ci++) {
    const cnt = (CH + 1) ** 2 + 4 * (CH + 1), P = new Float32Array(cnt * 3), Nn = new Float32Array(cnt * 3); let k = 0, mx = -99;
    const put = (i, j, dy) => { const x = Math.min(N - 1, ci * CH + i), z = Math.min(N - 1, cj * CH + j), y = at(x, z), dx = at(x + 1, z) - at(Math.max(0, x - 1), z), dz = at(x, z + 1) - at(x, Math.max(0, z - 1)), l = Math.hypot(dx, 2 * S, dz); mx = Math.max(mx, y); P[k] = x * S - HALF; P[k + 1] = y - dy; P[k + 2] = z * S - HALF; Nn[k] = -dx / l; Nn[k + 1] = 2 * S / l; Nn[k + 2] = -dz / l; k += 3; };
    for (let j = 0; j <= CH; j++) for (let i = 0; i <= CH; i++) put(i, j, 0);
    for (let e = 0; e < 4; e++) for (let i = 0; i <= CH; i++) e === 0 ? put(i, 0, 4) : e === 1 ? put(i, CH, 4) : e === 2 ? put(0, i, 4) : put(CH, i, 4);
    if (mx < -9) continue;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); geo.setIndex(idx[2]); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = { x: (ci + 0.5) * CH * S - HALF, z: (cj + 0.5) * CH * S - HALF }; g.add(m); chunks.push(m);
  }
  scene.add(g);

  // Wasser
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, tH: { value: tex(Float32Array.from(world.h), THREE.RedFormat, THREE.FloatType, THREE.NearestFilter) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, skyCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogN: { value: 100 }, fogF: { value: 600 } },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW;uniform sampler2D tH;uniform float uTime,fogN,fogF;uniform vec3 sunDir,sunCol,skyCol,fogCol,amb,uCam;${NOISE}
    float H(vec2 p){vec2 g=(p+${HALF}.)/${S};if(g.x<1.||g.y<1.||g.x>${N - 2}.||g.y>${N - 2}.)return -13.;ivec2 i=ivec2(g);vec2 f=fract(g);
      return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y);}
    void main(){float d=-H(vW.xz),dist=distance(vW,uCam);
      float w1=vn(vW.xz*.55+vec2(uTime*.5,uTime*.22)),w2=vn(vW.xz*1.3-vec2(uTime*.35,-uTime*.4));
      vec3 n=normalize(vec3((w1-.5)*.35+(w2-.5)*.2,1.,(w2-.5)*.35));vec3 v=normalize(uCam-vW);
      vec3 c=mix(vec3(.36,.80,.74),vec3(.08,.46,.62),smoothstep(.1,2.6,d));c=mix(c,vec3(.04,.27,.45),smoothstep(2.5,11.,d));c=pow(c,vec3(1.7));
      c*=amb;float fr=pow(1.-max(dot(n,v),0.),3.);c=mix(c,skyCol,fr*.55);
      c+=sunCol*pow(max(dot(reflect(-sunDir,n),v),0.),140.)*1.6;
      float band=sin(d*7.-uTime*1.5+w1*3.);float foam=smoothstep(.32,.18,d+(w2-.5)*.18)+smoothstep(.75,.95,band)*smoothstep(1.1,.25,d)*.6;
      foam+=step(.86,w1*.6+w2*.5)*.16*smoothstep(200.,30.,dist);c=mix(c,amb*1.05,clamp(foam,0.,.92));
      float al=mix(.62,.97,smoothstep(.0,2.2,d))+foam*.3;c=mix(c,fogCol,smoothstep(fogN,fogF,dist));
      gl_FragColor=vec4(c,clamp(al,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  water.position.y = 0; water.renderOrder = 2; scene.add(water);

  // Gras: Büschel, die im Raster um die Kamera mitwandern; Höhe, Farbe und Dichte kommen aus den Welttexturen
  const R = 92, clump = () => { const p = [], n = [], u = []; for (let b = 0; b < 5; b++) { const a = b * 1.257 + 0.3, ox = Math.cos(a) * 0.13, oz = Math.sin(a) * 0.13, w = 0.052, dx = -Math.sin(a) * w, dz = Math.cos(a) * w, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16, H = 0.42 + 0.14 * ((b * 7) % 3), y1 = H * 0.55; const A = [ox - dx, 0, oz - dz], B = [ox + dx, 0, oz + dz], C = [ox - dx * 0.8 + lx * 0.35, y1, oz - dz * 0.8 + lz * 0.35], D = [ox + dx * 0.8 + lx * 0.35, y1, oz + dz * 0.8 + lz * 0.35], E = [ox + lx, H, oz + lz]; for (const t of [A, B, D, A, D, C, C, D, E]) { p.push(...t); n.push(0, 1, 0); u.push(t[1] / 0.6); } } return { p, n, u }; };
  const cl = clump(), makeGrass = count => {
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(cl.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(cl.n, 3)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(cl.u, 1));
    const o = new Float32Array(count * 4), side = Math.ceil(Math.sqrt(count)); for (let i = 0; i < count; i++) { o[i * 4] = ((i % side) + Math.random()) / side; o[i * 4 + 1] = ((i / side | 0) + Math.random()) / side; o[i * 4 + 2] = Math.random(); o[i * 4 + 3] = Math.random(); } geo.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); geo.instanceCount = count; return geo;
  };
  const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { tCol: T.col, tTip: T.tip, tH: T.hgt });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aO;attribute float aT;uniform sampler2D tCol,tTip,tH;uniform float uTime,uWind;uniform vec3 uCam,uJeep;varying vec3 vG;
      float hh(ivec2 i){return texelFetch(tH,i,0).r;}`)
      .replace('#include <begin_vertex>', `
      vec2 cell=aO.xy*${R}.,wp=cell+floor((uCam.xz-cell)/${R}.+.5)*${R}.;vec2 g=(wp+${HALF}.)/${S};ivec2 gi=ivec2(clamp(g,vec2(0.),vec2(${N - 2}.)));vec2 f=fract(g);
      float h0=hh(gi),h3=hh(gi+ivec2(1,1)),y=f.x>f.y?h0+(hh(gi+ivec2(1,0))-h0)*f.x+(h3-hh(gi+ivec2(1,0)))*f.y:h0+(hh(gi+ivec2(0,1))-h0)*f.y+(h3-hh(gi+ivec2(0,1)))*f.x;
      vec2 uv=(g+.5)/${N}.;vec4 a=textureLod(tCol,uv,0.),b=textureLod(tTip,uv,0.);float ds=distance(wp,uCam.xz);
      float sc=step(aO.z,a.a*.96)*(1.-smoothstep(${R}.*.34,${R}.*.49,ds+aO.w*7.))*(.75+aO.w*.7);
      float an=aO.w*40.;vec3 q=position;q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz;q.xz*=1.2;
      float fl=step(.945,fract(aO.z*91.7+aO.w*13.))*step(.5,a.a);
      float wv=sin(uTime*1.8+wp.x*.22+wp.y*.13)*.5+sin(uTime*4.3+wp.x*.9)*.16+.25;q.xz+=vec2(.20,.12)*wv*uWind*aT*aT;
      vec2 jd=wp-uJeep.xz;float jl=length(jd);float bend=smoothstep(2.1,.7,jl)*step(abs(y-uJeep.y),2.2);q.xz+=normalize(jd+.001)*bend*aT*.35;q.y*=1.-bend*.72;q.y*=1.+fl*.35;
      vec3 transformed=q*sc;transformed.xz+=wp;transformed.y+=y-.03;
      vec3 tp=b.rgb;float hue=fract(aO.w*7.3);vec3 fc=hue<.3?vec3(1.,.97,.9):hue<.55?vec3(1.,.82,.25):hue<.8?vec3(.98,.45,.5):vec3(.72,.55,.95);
      vG=pow(mix(a.rgb*.86,mix(tp,fc,fl*step(.8,aT)),aT*aT*.85+.05),vec3(2.2));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const grass = new THREE.Mesh(makeGrass(42000), gm); grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

  // Brücken: Planken, Geländer, Pfeiler
  const b = new Builder();
  for (const pts of world.bridges) for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], yaw = Math.atan2(c.x - a.x, c.z - a.z), pit = -Math.atan2(c.y - a.y, Math.hypot(c.x - a.x, c.z - a.z));
    b.push(mat(p.x, p.y + 0.1, p.z, 0, yaw).multiply(mat(0, 0, 0, pit)));
    for (let q = 0; q < 3; q++) b.box(5.5, 0.12, 0.44, [0xb98a57, 0xa97a4a, 0xc49a66][(i * 3 + q * 7) % 3], 0, -0.06, (q - 1) * 0.5);
    for (const s of [-1, 1]) { b.box(0.12, 0.1, 1.6, 0x8a5f3a, s * 2.72, 0.85, 0); b.box(0.09, 0.07, 1.6, 0x8a5f3a, s * 2.72, 0.45, 0); b.box(0.2, 0.3, 1.6, 0x7a5333, s * 2.4, -0.27, 0); if (i % 2 === 0) b.box(0.15, 1.1, 0.15, 0x7a5333, s * 2.72, 0.42, 0); }
    b.pop();
    if (i % 6 === 3) { const gy = world.hAt(p.x, p.z), H = p.y - gy; if (H > 1) { b.push(mat(p.x, 0, p.z, 0, yaw)); for (const s of [-1, 1]) b.cyl(0.17, 0.24, H + 1, 0x6e4a2e, s * 2.1, gy + H / 2 - 0.4, 0, 0, 0, s * 0.03, 7); for (let y = p.y - 1.5; y > gy + 1; y -= 5) { b.box(4.6, 0.18, 0.16, 0x7a5333, 0, y, 0); b.box(5.6, 0.14, 0.12, 0x7a5333, 0, y - 2, 0, 0, 0, 0.75); } b.pop(); } }
  }
  const br = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); br.castShadow = br.receiveShadow = true; scene.add(br);

  return {
    water, grass, setGrass(n) { grass.geometry.dispose(); grass.geometry = makeGrass(Math.max(1, n)); grass.visible = n > 0; },
    update(cam) { for (const m of chunks) { const d = Math.hypot(m.userData.x - cam.x, m.userData.z - cam.z), l = d < 105 ? 0 : d < 210 ? 1 : d < 420 ? 2 : 3; if (m.userData.l !== l) { m.userData.l = l; m.geometry.setIndex(idx[l]); } m.visible = d < 820; } },
  };
}
