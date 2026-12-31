/* Hungry Hole: the look. Plain-shape models as merged, vertex-coloured geometry (one draw call per kind through instancing).
   HHLook(THREE) -> { models: {kind: BufferGeometry}, ground(MAP), part helpers }. Stop 2 swaps the models here; the rules stay in sim.js. */
window.HHLook = function (THREE) {
  'use strict';
  const C = { pink: '#ff3dbb', cyan: '#2fdcff', gold: '#ffc93a', orange: '#ff8a2e', purple: '#7b3ae8', plum: '#3b1660', white: '#fff6ee', red: '#ff4a5e', green: '#3fc46b', leaf: '#2aa35a', wood: '#c07a42', dark: '#2b2140', grey: '#8f8aa8', blue: '#3f7dff', cream: '#ffe6bd', mint: '#8ff0c8' };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const cache = {};
  const base = {
    box: () => new THREE.BoxGeometry(1, 1, 1), cyl: () => new THREE.CylinderGeometry(.5, .5, 1, 12), cup: () => new THREE.CylinderGeometry(.5, .36, 1, 9), cone: () => new THREE.ConeGeometry(.5, 1, 10),
    ball: () => new THREE.SphereGeometry(.5, 12, 8), low: () => new THREE.SphereGeometry(.5, 7, 5), rod: () => new THREE.CylinderGeometry(.5, .5, 1, 6), ring: () => new THREE.TorusGeometry(.5, .13, 6, 14), tri: () => new THREE.CylinderGeometry(.5, .5, 1, 3)
  };
  // merge parts: [shape, colour, sx, sy, sz, x, y, z, rx, ry, rz]
  function merge(parts) {
    const P = [], N = [], K = [], col = new THREE.Color();
    for (const [s, c, sx, sy, sz, x, y, z, rx, ry, rz] of parts) {
      const g = (cache[s] || (cache[s] = base[s]().toNonIndexed())).clone();
      Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)); g.applyMatrix4(M.compose(new THREE.Vector3(x || 0, y || 0, z || 0), Q, new THREE.Vector3(sx, sy, sz)));
      col.set(C[c] || c); const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } for (let i = 0; i < p.length / 3; i++) K.push(col.r, col.g, col.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
  }
  const legs = (c, w, d, h, t) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(s => ['rod', c, t, h, t, s[0] * w, h / 2, s[1] * d]);
  const round = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 6.283, i));
  const D = {
    cup: [['cup', 'red', .32, .3, .32, 0, .15, 0], ['cyl', 'white', .33, .03, .33, 0, .3, 0], ['cyl', 'gold', .27, .02, .27, 0, .315, 0], ['rod', 'white', .035, .26, .035, .05, .32, 0, 0, 0, -.35]],
    cupcake: [['cup', 'gold', .3, .17, .3, 0, .085, 0], ['low', 'pink', .37, .24, .37, 0, .2, 0], ['low', 'white', .2, .14, .2, 0, .3, 0], ['low', 'red', .1, .1, .1, 0, .38, 0]],
    bottle: [['cyl', 'green', .24, .34, .24, 0, .17, 0], ['cyl', 'cream', .25, .14, .25, 0, .17, 0], ['cup', 'green', .1, .2, .1, 0, .42, 0, 3.14], ['cyl', 'gold', .12, .06, .12, 0, .53, 0]],
    hat: [['cone', 'purple', .4, .46, .4, 0, .23, 0], ['cyl', 'gold', .42, .05, .42, 0, .025, 0], ['cyl', 'cyan', .27, .05, .27, 0, .19, 0], ['low', 'gold', .13, .13, .13, 0, .47, 0]],
    fizz: [['cyl', 'cyan', .42, .5, .42, 0, .27, 0], ['cyl', 'white', .43, .16, .43, 0, .28, 0], ['cyl', 'grey', .36, .05, .36, 0, .54, 0], ['box', 'gold', .1, .2, .03, .02, .3, .215, 0, 0, -.5]],
    clock: [['cyl', 'gold', .52, .16, .52, 0, .3, 0, 1.57], ['cyl', 'white', .42, .17, .42, 0, .3, 0.01, 1.57], ['box', 'dark', .04, .16, .03, 0, .36, .1], ['box', 'dark', .12, .04, .03, .05, .29, .1], ['low', 'red', .16, .12, .16, -.17, .56, 0], ['low', 'red', .16, .12, .16, .17, .56, 0]],
    ball: [['ball', 'white', .7, .7, .7, 0, .35, 0], ['ball', 'pink', .71, .71, .28, 0, .35, 0], ['ball', 'cyan', .28, .71, .71, 0, .35, 0], ['low', 'gold', .2, .06, .2, 0, .69, 0]],
    gift: [['box', 'purple', .62, .5, .62, 0, .25, 0], ['box', 'pink', .68, .13, .68, 0, .53, 0], ['box', 'gold', .14, .61, .7, 0, .305, 0], ['box', 'gold', .7, .61, .14, 0, .305, 0], ['low', 'gold', .26, .14, .14, -.12, .67, 0, 0, 0, .4], ['low', 'gold', .26, .14, .14, .12, .67, 0, 0, 0, -.4]],
    stool: [...legs('gold', .18, .18, .64, .06), ['cyl', 'pink', .6, .13, .6, 0, .68, 0], ['cyl', 'white', .62, .04, .62, 0, .62, 0]],
    pot: [['cup', 'orange', .52, .4, .52, 0, .2, 0], ['cyl', 'orange', .58, .09, .58, 0, .4, 0], ['low', 'leaf', .5, .34, .5, 0, .55, 0], ['low', 'pink', .24, .22, .24, .12, .76, .06], ['low', 'gold', .22, .2, .22, -.14, .73, -.04], ['low', 'white', .2, .18, .2, .02, .7, -.17]],
    duck: [['ball', 'gold', .56, .44, .72, 0, .26, 0], ['ball', 'gold', .38, .38, .38, 0, .56, .2], ['cone', 'orange', .16, .2, .1, 0, .54, .44, 1.57], ['low', 'dark', .07, .08, .05, -.1, .62, .36], ['low', 'dark', .07, .08, .05, .1, .62, .36], ['cone', 'gold', .2, .24, .12, 0, .42, -.36, -.8], ['rod', 'grey', .05, .2, .05, .3, .3, -.05, 0, 0, 1.57], ['box', 'grey', .05, .22, .14, .4, .3, -.05]],
    chair: [...legs('white', .3, .3, .5, .08), ['box', 'cyan', .76, .12, .74, 0, .54, 0], ['box', 'cyan', .74, .42, .1, 0, .92, -.33, -.1], ['rod', 'white', .08, .62, .08, -.33, .8, -.33, -.1], ['rod', 'white', .08, .62, .08, .33, .8, -.33, -.1]],
    cooler: [['box', 'blue', 1, .5, .62, 0, .25, 0], ['box', 'white', 1.05, .16, .67, 0, .58, 0], ['box', 'white', .3, .1, .05, 0, .38, .33], ['rod', 'grey', .06, .8, .06, 0, .72, 0, 0, 0, 1.57]],
    lamp: [['cyl', 'plum', .62, .12, .62, 0, .06, 0], ['rod', 'plum', .11, 2.5, .11, 0, 1.3, 0], ['ball', '#fff2a8', .56, .56, .56, 0, 2.7, 0], ['cyl', 'gold', .3, .1, .3, 0, 2.42, 0], ['cone', 'gold', .3, .16, .3, 0, 3, 0]],
    speaker: [['box', 'dark', .84, 1.42, .72, 0, .71, 0], ['cyl', 'grey', .62, .06, .62, 0, .46, .36, 1.57], ['cyl', 'pink', .36, .08, .36, 0, .46, .37, 1.57], ['cyl', 'grey', .38, .06, .38, 0, 1.06, .36, 1.57], ['cyl', 'cyan', .2, .08, .2, 0, 1.06, .37, 1.57], ['box', 'gold', .86, .06, .74, 0, 1.43, 0]],
    cactus: [['cup', 'red', .6, .36, .6, 0, .18, 0], ['cyl', 'white', .64, .07, .64, 0, .36, 0], ['cyl', 'green', .34, .8, .34, 0, .74, 0], ['ball', 'green', .34, .3, .34, 0, 1.14, 0], ['rod', 'green', .16, .3, .16, .27, .72, 0, 0, 0, 1.57], ['rod', 'green', .16, .36, .16, .4, .88, 0], ['rod', 'green', .16, .26, .16, -.25, .86, 0, 0, 0, 1.57], ['rod', 'green', .16, .3, .16, -.36, 1, 0], ['low', 'pink', .22, .16, .22, 0, 1.32, 0], ...round(8, (a, i) => ['cone', 'white', .05, .16, .05, Math.sin(a) * .2, .55 + (i % 4) * .15, Math.cos(a) * .2, 1.57 * Math.cos(a), 0, -1.57 * Math.sin(a)])],
    table: [['cyl', 'plum', .9, .08, .9, 0, .04, 0], ['cyl', 'plum', .2, .8, .2, 0, .42, 0], ['cup', 'white', 2, .34, 2, 0, .74, 0, 3.14], ['cyl', 'white', 1.96, .1, 1.96, 0, .88, 0], ['cyl', 'pink', 1.1, .03, 1.1, 0, .945, 0], ['cyl', 'gold', .55, .2, .55, 0, 1.05, 0], ['cyl', 'red', .4, .14, .4, 0, 1.2, 0], ['low', 'red', .28, .2, .28, .62, 1, .2], ['low', 'green', .3, .2, .3, -.6, 1, -.2], ['low', 'orange', .26, .2, .26, -.1, 1, .7]],
    grill: [...legs('grey', .45, .32, .7, .08), ['ball', 'red', 1.5, .8, 1.1, 0, .82, 0], ['cyl', 'dark', 1.44, .08, 1.06, 0, .94, 0], ['rod', 'orange', .1, .5, .1, -.3, 1, 0, 1.57], ['rod', 'orange', .1, .5, .1, -.05, 1, 0, 1.57], ['rod', 'orange', .1, .5, .1, .2, 1, 0, 1.57], ['box', 'wood', .5, .06, .7, .92, .9, 0], ['ball', 'red', 1.44, .8, .3, 0, 1.2, -.5]],
    keg: [['cyl', 'wood', 1.2, 1.3, 1.2, 0, .65, 0], ['cyl', 'wood', 1.34, .6, 1.34, 0, .65, 0], ['cyl', 'gold', 1.32, .1, 1.32, 0, .3, 0], ['cyl', 'gold', 1.32, .1, 1.32, 0, 1, 0], ['cyl', 'cream', 1.05, .04, 1.05, 0, 1.3, 0], ['rod', 'grey', .12, .3, .12, 0, .42, .75, 1.57]],
    palm: [['cyl', 'wood', .5, 1.6, .5, 0, .8, 0], ['cyl', '#d08a50', .4, 1.5, .4, .06, 2.2, 0, 0, 0, -.06], ['cyl', 'wood', .32, 1.3, .32, .14, 3.4, 0, 0, 0, -.08], ...round(7, a => ['low', 'leaf', .5, .16, 1.7, .18 + Math.sin(a) * .78, 4.05, Math.cos(a) * .78, .42, a, 0]), ['low', 'green', .7, .5, .7, .18, 4.2, 0], ['low', '#8a4a20', .28, .28, .28, .36, 3.86, .2], ['low', '#8a4a20', .28, .28, .28, 0, 3.86, .16]],
    sofa: [['box', 'purple', 2.6, .5, 1.1, 0, .42, .05], ['box', 'purple', 2.6, .75, .34, 0, .85, -.45], ['box', 'pink', .34, .5, 1.2, -1.24, .72, .05], ['box', 'pink', .34, .5, 1.2, 1.24, .72, .05], ['box', '#9a62ff', 1.02, .16, .84, -.54, .74, .14], ['box', '#9a62ff', 1.02, .16, .84, .54, .74, .14], ['box', 'gold', .46, .44, .16, -.72, 1, -.16, -.3, .2, .2], ['box', 'cyan', .46, .44, .16, .74, 1, -.16, -.3, -.2, -.2], ...legs('gold', 1.1, .4, .18, .14)],
    popcorn: [['box', 'red', 1.7, .9, 1.3, 0, .85, 0], ...[-.6, 0, .6].map(x => ['box', 'white', .28, .92, 1.32, x, .85, 0]), ['box', '#fff0a8', 1.5, .7, 1.1, 0, 1.6, 0], ...legs('gold', .74, .54, 2.05, .1).map(p => { p[6] = 1.3; p[3] = 1.4; return p; }), ['cone', 'red', 2.4, .6, 2.2, 0, 2.35, 0], ['low', 'gold', .3, .3, .3, 0, 2.7, 0], ['cyl', 'plum', .8, .12, .8, -.86, .4, .2, 0, 0, 1.57], ['cyl', 'plum', .8, .12, .8, .86, .4, .2, 0, 0, 1.57]],
    booth: [['box', 'cyan', 1.9, 2.5, 1.5, 0, 1.25, 0], ['box', 'dark', .8, 1.9, .1, -.4, 1, .74], ['box', 'pink', .5, 1.9, .14, -.55, 1, .78], ['box', 'white', .6, .5, .1, .52, 1.6, .75], ['box', 'gold', .6, .3, .1, .52, .95, .75], ['box', 'pink', 2, .5, 1.6, 0, 2.7, 0], ...[-.75, -.38, 0, .38, .75].map(x => ['low', '#fff2a8', .2, .2, .2, x, 2.7, .82])],
    tower: [['box', 'dark', 1.7, 1.2, 1.3, 0, .6, 0], ['box', 'plum', 1.6, 1.2, 1.2, 0, 1.82, 0], ['box', 'dark', 1.5, 1.1, 1.1, 0, 3, 0], ['cyl', 'pink', .95, .08, .95, 0, .6, .66, 1.57], ['cyl', 'white', .4, .12, .4, 0, .6, .68, 1.57], ['cyl', 'cyan', .95, .08, .95, 0, 1.82, .61, 1.57], ['cyl', 'white', .4, .12, .4, 0, 1.82, .63, 1.57], ['cyl', 'gold', .85, .08, .85, 0, 3, .56, 1.57], ['cyl', 'white', .36, .12, .36, 0, 3, .58, 1.57], ['box', 'gold', 1.56, .1, 1.16, 0, 3.6, 0]],
    van: [['box', 'mint', 4.2, 1.7, 1.9, 0, 1.3, 0], ['box', 'white', 4.24, .4, 1.94, 0, .7, 0], ['box', '#bff2ff', .12, .7, 1.5, 2.1, 1.6, 0], ['box', 'white', 1.8, .7, .1, -.4, 1.6, .94], ['box', 'pink', 2.2, .12, .8, -.4, 2.12, 1.2, .3], ['box', 'pink', 4.3, .14, 2, 0, 2.2, 0], ['cone', 'gold', .7, 1, .7, -.9, 2.75, 0, 3.14], ['ball', 'pink', .85, .75, .85, -.9, 3.3, 0], ['low', 'red', .22, .22, .22, -.9, 3.72, 0], ...[[-1.4, 1], [1.4, 1], [-1.4, -1], [1.4, -1]].flatMap(w => [['cyl', 'dark', .84, .3, .84, w[0], .42, w[1] * .88, 1.57], ['cyl', 'gold', .4, .32, .4, w[0], .42, w[1] * .88, 1.57]])],
    castle: [['box', 'orange', 4, .8, 4, 0, .4, 0], ['box', 'pink', 3.7, 1.5, .5, 0, 1.4, -1.7], ['box', 'pink', .5, 1.2, 3.4, -1.7, 1.2, 0], ['box', 'pink', .5, 1.2, 3.4, 1.7, 1.2, 0], ['box', 'gold', 1.6, .3, 1, 0, .3, 2.3, .25], ...[[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].flatMap((p, i) => [['cyl', i % 2 ? 'cyan' : 'purple', 1.1, 2.6, 1.1, p[0], 1.3, p[1]], ['cone', 'gold', 1.4, 1.1, 1.4, p[0], 3.1, p[1]], ['low', 'red', .24, .24, .24, p[0], 3.7, p[1]]])],
    dj: [['cyl', 'plum', 7, .5, 5.6, 0, .25, 0], ['cyl', 'pink', 6.7, .1, 5.3, 0, .54, 0], ['box', 'purple', 3.6, 1.2, 1.1, 0, 1.15, .5], ['box', 'gold', 3.8, .16, 1.3, 0, 1.8, .5], ['cyl', 'dark', .95, .1, .95, -1.1, 1.92, .5], ['cyl', 'pink', .35, .12, .35, -1.1, 1.93, .5], ['cyl', 'dark', .95, .1, .95, 1.1, 1.92, .5], ['cyl', 'cyan', .35, .12, .35, 1.1, 1.93, .5], ['box', 'grey', .7, .14, .8, 0, 1.94, .5], ...[-1.2, -.6, 0, .6, 1.2].map((x, i) => ['box', ['cyan', 'gold', 'pink', 'gold', 'cyan'][i], .34, .3 + (i % 3) * .24, .06, x, 1.1, 1.08]), ['cyl', 'gold', .24, 4.4, .24, -2.7, 2.7, -.8], ['cyl', 'gold', .24, 4.4, .24, 2.7, 2.7, -.8], ['box', 'gold', 5.7, .26, .26, 0, 4.85, -.8], ['ball', '#e9e2ff', 1.3, 1.3, 1.3, 0, 3.9, -.8], ['cyl', 'cyan', 1.32, .08, 1.32, 0, 3.9, -.8], ['cyl', 'pink', 1.08, .08, 1.08, 0, 4.25, -.8], ['cyl', 'pink', 1.08, .08, 1.08, 0, 3.55, -.8]]
  };
  const models = {}; for (const k in D) models[k] = merge(D[k]);

  /* the floor: flat coloured shapes in one mesh, painted back to front (no depth fighting, no blurry texture) */
  function ground(MAP) {
    const P = [], K = [], F = [], col = new THREE.Color(); let layer = 0;
    const v = (x, z) => { P.push(x, layer * .0025 - .03, z); K.push(col.r, col.g, col.b); };
    const quad = (c, x0, z0, x1, z1, f) => { col.set(C[c] || c); v(x0, z0); v(x0, z1); v(x1, z1); v(x0, z0); v(x1, z1); v(x1, z0); for (let i = 0; i < 6; i++) F.push(f || 0); };
    const disc = (c, x, z, r, n) => { col.set(C[c] || c); n = n || 28; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; v(x, z); v(x + Math.sin(a) * r, z + Math.cos(a) * r); v(x + Math.sin(b) * r, z + Math.cos(b) * r); F.push(0, 0, 0); } };
    const X = MAP.x + 1.2, Z = MAP.z + 1.2;
    quad('#1f7f66', -90, -90, 90, 90); layer++; quad('#fff0d0', -X - .5, -Z - .5, X + .5, Z + .5); layer++; quad('#52c47c', -X, -Z, X, Z); layer++;
    for (let i = 0; i < 14; i++) quad('#5dd089', -X, -Z + i * 4.03, X, -Z + i * 4.03 + 2);          // mown stripes: they show how fast you move
    layer++; quad('#f7dcae', -1.7, 7, 1.7, Z); quad('#f7dcae', -X, -11.3, X, -8.9); quad('#f7dcae', 7.9, -9, 9.5, 12.6); quad('#f7dcae', -9.5, -9, -7.9, 12.6); quad('#f7dcae', -9.5, 11, 9.5, 12.8);
    layer++; quad('#ffe9c6', 9.8, -10, X - .3, 12.4); quad('#c9a4ff', -X + .3, -8.9, -9.8, 11); disc('#8a5cf0', 0, -20.4, 8.4, 40); disc('#ffb36b', -15, -17.6, 4.4); disc('#9fe8ff', 14.8, -18, 4.2);
    layer++; quad('#3b1660', -8, -8, 8, 8); disc('#a77bff', 0, -20.4, 7.6, 40); [[-12, 19], [0, 19.6], [12, 18.6]].forEach((p, i) => quad(['#ff7ad0', '#4fc3ff', '#ffb347'][i], p[0] - 3.4, p[1] - 2.4, p[0] + 3.4, p[1] + 2.4)); disc('#e9d4ff', -13.6, 1, 2.6); disc('#e9d4ff', -13.6, -4.6, 2.4);
    layer++; const tile = ['#ff5fc8', '#5a7dff', '#2fdcff', '#ffd45a', '#9a62ff'];                       // light-up dance floor
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) quad(tile[(i * 2 + j * 3) % 5], -7.7 + i * 1.54 + .06, -7.7 + j * 1.54 + .06, -7.7 + (i + 1) * 1.54 - .06, -7.7 + (j + 1) * 1.54 - .06, 1 + ((i * 7 + j * 5) % 9));
    [[-12, 19], [0, 19.6], [12, 18.6]].forEach(p => { for (let i = 0; i < 5; i++) quad('#ffffff', p[0] - 3 + i * 1.4, p[1] - 2.4, p[0] - 2.6 + i * 1.4, p[1] + 2.4); });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 15; j += 1) if ((i + j) % 2) quad('#ffd9a0', 9.9 + i * 1.2, -9.9 + j * 1.45, 11.1 + i * 1.2, -8.45 + j * 1.45);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('flash', new THREE.Float32BufferAttribute(F, 1)); return g;
  }
  // the hedge and bunting posts round the garden: never eaten, so one static mesh
  function fence(MAP) {
    const p = [], X = MAP.x + 2.1, Z = MAP.z + 2.1, cs = ['pink', 'gold', 'cyan', 'purple'];
    for (let x = -X; x <= X + .1; x += 2.1) for (const s of [-1, 1]) p.push(['low', 'leaf', 2.6, 1.9, 1.7, x, .6, s * Z], ['low', cs[Math.abs(Math.round(x)) % 4], .3, .3, .3, x + .4, 1.5, s * (Z - .5)]);
    for (let z = -Z + 2; z <= Z - 1; z += 2.1) for (const s of [-1, 1]) p.push(['low', 'leaf', 1.7, 1.9, 2.6, s * X, .6, z], ['low', cs[Math.abs(Math.round(z)) % 4], .3, .3, .3, s * (X - .5), 1.5, z + .4]);
    return merge(p);
  }
  return { models, ground, fence, merge, C };
};
