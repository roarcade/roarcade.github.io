/* Last Ember: the look. An inked storybook: soft painted shading, dark outlines, grain, wind and mist.
   This file holds the sculpting tools (tube, orb, lathe, rbox), the shared materials, the ground and the flame. */
import * as T from '../vendor/three-0.160.0.module.min.js';

const { sin, cos, PI, abs, min, max, floor, hypot } = Math;
export const INK = '#1d1518';

/* ---------- tileable noise: r broad shapes, g paint grain, b fine speckle ---------- */
function noiseTex(N = 256) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, data = new Uint8Array(N * N * 4);
  const layer = (periods) => {
    const out = new Float32Array(N * N); let amp = 1;
    for (const p of periods) {
      const g = Float32Array.from({ length: p * p }, rnd), st = (k) => k * k * (3 - 2 * k);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * p, v = y / N * p, a = floor(u), b = floor(v), c = st(u - a), d = st(v - b), A = (a + 1) % p, B = (b + 1) % p;
        out[y * N + x] += amp * ((g[b * p + a] * (1 - c) + g[b * p + A] * c) * (1 - d) + (g[B * p + a] * (1 - c) + g[B * p + A] * c) * d);
      }
      amp *= .5;
    }
    let lo = 9, hi = -9; for (const v of out) { lo = min(lo, v); hi = max(hi, v); } return out.map((v) => (v - lo) / (hi - lo));
  };
  const r = layer([5, 10, 20, 40]), g = layer([16, 32, 64]), b = layer([64, 128]);
  for (let i = 0; i < N * N; i++) { data[i * 4] = r[i] * 255; data[i * 4 + 1] = g[i] * 255; data[i * 4 + 2] = b[i] * 255; data[i * 4 + 3] = 255; }
  const t = new T.DataTexture(data, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* Values every material shares. Colours used after tone mapping are stored in screen space. */
export const U = {
  uTime: { value: 0 }, uNoise: { value: noiseTex() }, uEye: { value: new T.Vector3(0, 0, -999) }, uRing: { value: 9999 }, uCold: { value: new T.Vector2(0, 10) }, uMist: { value: new T.Color('#cfd6cc') },
  uHero: { value: new T.Vector2() }, uRim: { value: new T.Color('#000') },
  gA: { value: new T.Color('#6f8a45') }, gB: { value: new T.Color('#4d7342') }, gC: { value: new T.Color('#8f8a45') }, gD: { value: new T.Color('#a07c52') }, gE: { value: new T.Color('#86643f') },
};
const ramp = (() => { // light falls in soft painted steps
  const d = new Uint8Array(64), st = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let i = 0; i < 64; i++) { const v = i / 63; d[i] = 255 * (.16 * st(.2, .42, v) + .42 * st(.5, .56, v) + .42 * st(.74, .81, v)); }
  const t = new T.DataTexture(d, 64, 1, T.RedFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
})();

/* Trails that cross the forest through the camp. Same formula in the shader and in the rules. */
export const trail = (x, z) => min(abs(x - 7 * sin(z * .055)), abs(z - 6 * sin(x * .06)));
const GROUND = `
uniform vec3 gA, gB, gC, gD, gE;
float dirtAt(vec2 p) {
  float m = texture2D(uNoise, p * .047).r, f = texture2D(uNoise, p * .13).g;
  float t = min(abs(p.x - 7. * sin(p.y * .055)), abs(p.y - 6. * sin(p.x * .06)));
  return max(1. - smoothstep(5.4, 6.8, length(p) + (m - .5) * 5.), (1. - smoothstep(.7, 1.5, t + (f - .5) * 2.4)) * .85);
}
vec3 groundCol(vec2 p) {
  float n = texture2D(uNoise, p * .013).r, m = texture2D(uNoise, p * .041 + .3).r, f = texture2D(uNoise, p * .17).g, s = texture2D(uNoise, p * .37).b;
  vec3 c = mix(gA, gB, smoothstep(.44, .54, n * .6 + m * .4 + (f - .5) * .16));
  c = mix(c, gC, smoothstep(.58, .66, m * .75 + f * .25) * .6);
  c = mix(c, mix(gD, gE, smoothstep(.35, .7, f)), dirtAt(p));
  return c * (.84 + .16 * smoothstep(.3, .6, f) + .16 * s);
}
`;

/* Adds the storybook look to a three.js material. */
function dress(m, o = {}) {
  m.customProgramCacheKey = () => JSON.stringify(o);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    const head = 'uniform float uTime, uRing; uniform sampler2D uNoise; uniform vec3 uEye, uMist, uRim; uniform vec2 uHero, uCold; varying vec3 vW; varying float vH;\n';
    s.vertexShader = head + (o.grass ? 'attribute vec2 off;\n' + GROUND : '') + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = position.y;
        #ifdef USE_INSTANCING
          vec3 wo = instanceMatrix[3].xyz;
        #else
          vec3 wo = modelMatrix[3].xyz;
        #endif
        ${o.sway ? `float swy = max(0., position.y - ${o.sway}); transformed.x += sin(uTime * 1.5 + wo.x * .35 + wo.z * .2 + position.y * .6) * .03 * swy; transformed.z += cos(uTime * 1.1 + wo.x * .3 + position.y * .5) * .02 * swy;` : ''}
        ${o.outline ? `transformed += normal * ${o.outline}; if (dot(normal, normal) < .5) transformed = vec3(0., .3, 0.); // loose leaves carry short normals and get no outline` : ''}
        ${o.grass ? `vec2 mid = uHero + vec2(0., -7.), gp = mod(off - mid + vec2(24., 32.), vec2(48., 64.)) - vec2(24., 32.) + mid;
          float bare = dirtAt(gp), big = texture2D(uNoise, gp * .041 + .3).r; transformed *= bare > .3 ? 0. : .45 + big * 1.1;
          float gust = sin(uTime * 1.7 + gp.x * .3 + gp.y * .22) * .6 + sin(uTime * 3.1 + gp.x) * .2; transformed.x += gust * .22 * position.y; vec2 push = gp - uHero; float pd = length(push); transformed.xz += push / max(pd, .1) * max(0., 1. - pd / 1.3) * position.y; transformed.xz += gp;` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 w4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4;
        #endif
        vW = (modelMatrix * w4).xyz;`);
    s.fragmentShader = head + (o.ground || o.grass ? GROUND : '') + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${o.fade ? `if (uEye.z > -900.) { vec3 fv = -vViewPosition; if (fv.z - uEye.z > .9) { // open a soft window so a tree never hides the hero
          float q = length(fv.xy / -fv.z - uEye.xy / -uEye.z) * -uEye.z, ign = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
          if (smoothstep(1.3, 3.1, q) < ign * .92 + .04) discard; } }` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.ground ? 'diffuseColor.rgb = groundCol(vW.xz);' : o.grass ? 'diffuseColor.rgb = groundCol(vW.xz) * mix(.72, 1.5, clamp(vH * 1.7, 0., 1.));' : o.outline ? '' : `
          float gr = texture2D(uNoise, vW.xz * .19 + vW.y * vec2(.21, .13)).g; diffuseColor.rgb *= .8 + .36 * smoothstep(.25, .75, gr);`}`)
      .replace('#include <opaque_fragment>', `${o.outline || o.ground || o.grass ? '' : 'float fr = 1. - abs(dot(normalize(vViewPosition), normal)); outgoingLight += uRim * smoothstep(.55, .8, fr) * diffuseColor.rgb;'}
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        float cold = uCold.x * smoothstep(uCold.y * .85, uCold.y * 1.35 + 1., length(vW.xz)) * (.12 + .88 * smoothstep(1.6, 7., distance(vW.xz, uHero))); // away from the fire the night drains the colour
        gl_FragColor.rgb = mix(gl_FragColor.rgb, dot(gl_FragColor.rgb, vec3(.35, .5, .15)) * vec3(.50, .74, 1.12), cold * .82);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, smoothstep(uRing - .5, uRing + 7., length(vW.xz)) * .96);`);
    if (o.outline) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vViewPosition;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvViewPosition = -mvPosition.xyz;');
    if (o.outline) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vViewPosition;');
  };
  return m;
}
const toon = (o) => dress(new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), o);
export const MAT = toon({}), PROP = toon({ fade: 1 }), LEAF = toon({ fade: 1, sway: '1.' }), LOW = toon({ fade: 1, sway: .05 });
const ink = (o) => dress(new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), o);
export const OUT = ink({ outline: '.032' }), OUTP = ink({ outline: '.045', fade: 1 }), OUTL = ink({ outline: '.045', fade: 1, sway: '1.' });
export const GLOW = new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });

/* ---------- sculpting ---------- */
function surf(rings, n, point) { // closed rings of points with one vertex at each end, smooth all the way round
  const pos = [], idx = []; pos.push(...point(0, 0, 1)); for (let r = 1; r < rings; r++) for (let i = 0; i < n; i++) pos.push(...point(r / rings, i / n * 2 * PI, 0)); pos.push(...point(1, 0, 1));
  const id = (r, i) => 1 + (r - 1) * n + (i % n), end = pos.length / 3 - 1;
  for (let i = 0; i < n; i++) { idx.push(0, id(1, i), id(1, i + 1)); for (let r = 1; r < rings - 1; r++) idx.push(id(r, i), id(r + 1, i), id(r, i + 1), id(r, i + 1), id(r + 1, i), id(r + 1, i + 1)); idx.push(end, id(rings - 1, i + 1), id(rings - 1, i)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* a ball, top to bottom; lump(x,y,z) scales the radius */
export const orb = (rx, ry = rx, rz = rx, lump = null, n = 12, k = 8) => surf(k, n, (v, a) => { const p = v * PI, x = sin(p) * sin(a), y = cos(p), z = sin(p) * cos(a), m = lump ? lump(x, y, z) : 1; return [x * rx * m, y * ry * m, z * rz * m]; });
export const lumps = (amp, f, s = 0) => (x, y, z) => 1 + amp * (sin(x * f + s) * cos(z * f * 1.1 + s * 2) + sin(y * f * .9 + x * 2 + s) * .7);
/* a limb through points [x, y, z, radius] */
export function tube(pts, n = 8, seg = 3) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), K = (pts.length - 1) * seg, P = [], R = [], N = [], B = []; let nv = null;
  for (let i = 0; i <= K; i++) {
    const t = i / K; P.push(c.getPoint(t)); const u = t * (pts.length - 1), a = min(pts.length - 2, floor(u)), k = u - a; R.push(pts[a][3] * (1 - k) + pts[a + 1][3] * k);
    const tan = c.getTangent(t); if (!nv) nv = abs(tan.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0); nv = nv.clone().addScaledVector(tan, -nv.dot(tan)).normalize(); N.push(nv); B.push(new T.Vector3().crossVectors(tan, nv));
  }
  const v = new T.Vector3(), tEnd = c.getTangent(1), tS = c.getTangent(0);
  return surf(K + 2, n, (f, a, tip) => { const r = Math.round(f * (K + 2)); if (tip) { v.copy(r ? P[K] : P[0]).addScaledVector(r ? tEnd : tS, (r ? R[K] : -R[0]) * .6); return [v.x, v.y, v.z]; } const i = r - 1; v.copy(P[i]).addScaledVector(N[i], cos(a) * R[i]).addScaledVector(B[i], -sin(a) * R[i]); return [v.x, v.y, v.z]; });
}
/* a turned shape from a profile [radius, y], top to bottom; rag(angle, y, r) returns [scale, drop] */
export const lathe = (prof, n = 12, rag = null) => surf(prof.length + 1, n, (f, a, tip) => { const r = Math.round(f * (prof.length + 1)); if (tip) return [0, (r ? prof[prof.length - 1] : prof[0])[1], 0]; const [q, y] = prof[r - 1], [s, d] = rag ? rag(a, y, q) : [1, 0]; return [sin(a) * q * s, y - d, cos(a) * q * s]; });
/* a box with soft edges */
export function rbox(w = 1, h = 1, d = 1, r = .06) {
  const g = new T.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, q = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), H = [w / 2, h / 2, d / 2]; r = min(r, w / 2.01, h / 2.01, d / 2.01);
  const f = (t, s) => (abs(t) > .9 ? s : s - r) * Math.sign(t);
  for (let i = 0; i < p.count; i++) { v.set(f(p.getX(i), H[0]), f(p.getY(i), H[1]), f(p.getZ(i), H[2])); c.set(...[v.x, v.y, v.z].map((e, k) => max(r - H[k], min(H[k] - r, e)))); v.sub(c).normalize(); q.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); p.setXYZ(i, c.x, c.y, c.z); }
  return g;
}
/* loose leaves standing off a ball, for a feathery edge */
export function leaves(r, n, size, sq = 1, seed = 1) {
  const pos = [], nor = [], v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), up = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + .5) / n * 1.7, q = Math.sqrt(max(0, 1 - y * y)), t = i * 2.39996 + seed; v.set(cos(t) * q, y, sin(t) * q); up.set(sin(i * 7.1 + seed), cos(i * 3.3), sin(i * 5.7)); a.crossVectors(v, up).normalize(); b.crossVectors(a, v).addScaledVector(v, .75).normalize();
    const s = size * (.7 + .6 * abs(sin(i * 12.9))), P = (x, z) => { pos.push(v.x * r + a.x * x * s + b.x * z * s, v.y * r * sq + a.y * x * s + b.y * z * s, v.z * r + a.z * x * s + b.z * z * s); nor.push(v.x, v.y, v.z); };
    const w = new T.Vector3().crossVectors(a, b).dot(v) > 0 ? .38 : -.38; P(0, -.3); P(w, .3); P(0, 1.1); P(0, -.3); P(0, 1.1); P(-w, .3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.userData.leaf = 1; return g;
}

/* part = [geometry, colour or [low, high], x,y,z, rx,ry,rz, sx,sy,sz]; all parts become one painted mesh */
const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3(), CA = new T.Color(), CB = new T.Color();
export function merge(parts) {
  const pos = [], nor = [], col = [], idx = [];
  for (const [g0, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
    const g = g0.clone(), base = pos.length / 3; g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y, src = Float32Array.from(g.attributes.position.array);
    CA.set(Array.isArray(c) ? c[0] : c); CB.set(Array.isArray(c) ? c[1] : c); if (!Array.isArray(c)) CA.multiplyScalar(.74); // painted shade towards the bottom
    g.applyMatrix4(M4.compose(P3.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz))); const p = g.attributes.position.array, n = g.attributes.normal.array, q = g.userData.leaf ? .5 : 1;
    for (let i = 0; i < p.length; i += 3) { const k = hi > lo ? min(1, (src[i + 1] - lo) / (hi - lo) * 1.25) : 1; pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i] * q, n[i + 1] * q, n[i + 2] * q); col.push(CA.r + (CB.r - CA.r) * k, CA.g + (CB.g - CA.g) * k, CA.b + (CB.b - CA.b) * k); }
    if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < p.length / 3; i++) idx.push(base + i);
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(idx); o.computeBoundingSphere(); return o;
}

/* ---------- ground, grass, flame, soft sprites ---------- */
export function makeGround() { const g = new T.PlaneGeometry(420, 420); g.rotateX(-PI / 2); const m = new T.Mesh(g, dress(new T.MeshToonMaterial({ gradientMap: ramp }), { ground: 1 })); m.receiveShadow = true; return m; }
export function makeGrass(n = 1500) { // one mesh of tufts that wraps round the hero, so it costs a single draw
  const pos = [], nor = [], off = []; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const ox = rnd() * 48, oz = rnd() * 64; for (let b = 0; b < 5; b++) { const a = rnd() * 6.283, r = rnd() * .26, h = .32 + rnd() * .4, w = .045 + rnd() * .03, lx = cos(a) * .22, lz = sin(a) * .22, x = cos(a) * r, z = sin(a) * r; for (const [px, py, pz] of [[x - w, 0, z], [x + w, 0, z], [x + lx * h * 1.6, h, z + lz * h * 1.6]]) { pos.push(px, py, pz); nor.push(0, 1, 0); off.push(ox, oz); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('off', new T.Float32BufferAttribute(off, 2));
  const m = new T.Mesh(g, dress(new T.MeshToonMaterial({ gradientMap: ramp, side: T.DoubleSide }), { grass: 1 })); m.frustumCulled = false; m.receiveShadow = true; return m;
}
const BOARD = 'varying vec2 vU; void main() { vU = uv; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }';
export function makeFlame() {
  const g = new T.PlaneGeometry(3, 4); g.translate(0, 1.55, 0);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uTime: U.uTime, uNoise: U.uNoise }, transparent: true, depthWrite: false, vertexShader: BOARD, fragmentShader: `
    uniform float uTime; uniform sampler2D uNoise; varying vec2 vU;
    void main() {
      float y = vU.y, x = (vU.x - .5) * 2.; float a = texture2D(uNoise, vec2(vU.x * .22, y * .2 - uTime * .32)).r, b = texture2D(uNoise, vec2(vU.x * .3 + .5, y * .3 - uTime * .55)).g;
      x += (a - .5) * 1.1 * y + sin(uTime * 3. + y * 5.) * .06 * y; float w = .72 * pow(max(0., 1. - y), .62) * smoothstep(-.12, .2, y); float d = 1. - abs(x) / max(w, .001) + (b - .52) * 2.1 * y;
      if (d < 0.) discard; vec3 c = mix(vec3(.80, .17, .05), vec3(.97, .42, .10), smoothstep(.14, .2, d)); c = mix(c, vec3(1., .72, .24), smoothstep(.42, .48, d + (.3 - y) * .3)); c = mix(c, vec3(1., .95, .72), smoothstep(.72, .78, d + (.22 - y) * .8)); gl_FragColor = vec4(c, smoothstep(0., .05, d));
    }` })); m.renderOrder = 3; return m;
}
export const softTex = (() => { const N = 64, d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const x = (i % N) / 31.5 - 1, y = floor(i / N) / 31.5 - 1, k = max(0, 1 - hypot(x, y)); d.set([255, 255, 255, 255 * k * k * (3 - 2 * k)], i * 4); } const t = new T.DataTexture(d, N, N); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
export const makeHalo = (color, add = true) => { const s = new T.Sprite(new T.SpriteMaterial({ map: softTex, color, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); s.renderOrder = 4; return s; };
export { T };
