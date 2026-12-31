/* Last Ember: every model, sculpted in code with the tools in art.js. */
import { T, U, MAT, PROP, LEAF, OUT, OUTP, OUTL, GLOW, INK, orb, tube, lathe, rbox, leaves, lumps, merge } from './art.js';

const { sin, cos, PI, abs, max } = Math;
const cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);
const mesh = (g, m = MAT, line = true) => { const o = new T.Mesh(g, m); o.castShadow = true; if (line) o.add(new T.Mesh(g, m === PROP ? OUTP : m === LEAF ? OUTL : OUT)); return o; };
const group = (...c) => { const g = new T.Group(); c.forEach((x) => g.add(x)); return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * PI, i));

/* ---------- palette ---------- */
const BARK = ['#3b2a26', '#6e4e3a'], GN = ['#241c22', '#4c3c40'], WOOD = ['#5d3f29', '#96683e'], WOOD2 = ['#46301f', '#74502f'], IRON = ['#3d4648', '#7d8a88'], BONE = '#e9dcc0', EMBER = '#ee6a2c', GOLD = '#e0a63a', STONE = ['#4b5350', '#8b938a'];

/* ---------- trees ---------- */
const pine = (lo, hi, k) => {
  const p = [[tube([[0, 0, 0, .42], [.03, .5, 0, .24], [0, 1.8, 0, .2]], 8), BARK], ...ring(4, (a) => [tube([[sin(a) * .2, .3, cos(a) * .2, .13], [sin(a) * .62, 0, cos(a) * .62, .05]], 5, 2), BARK])];
  [[1.72, 1.15, 1.9], [1.42, 2.15, 1.75], [1.08, 3.1, 1.6], [.7, 4, 1.45]].forEach(([r, y, h], i) => p.push([lathe([[.05, h], [r * .4, h * .55], [r * .78, h * .2], [r, -.02], [r * .55, .1]], 18, (a, yy, q) => { const w = q / r, l = cos(a * 6 + i * 1.9 + k), m = cos(a * 11 + i); return [1 + w * w * (l * .13 + m * .05), w * w * (l * .2 + .1)]; }), [lo, hi], .04 * sin(i * 2 + k), y, .04 * cos(i * 2), 0, i * .7 + k]));
  return merge(p);
};
const broad = (lo, hi, lite, deep, k) => merge([[tube([[0, 0, 0, .44], [.05, .6, 0, .25], [-.05, 1.5, 0, .2], [.05, 2.6, 0, .14]], 8), BARK], [tube([[0, 1.4, 0, .13], [.7, 2.3, .2, .07]], 6), BARK], [tube([[0, 1.5, 0, .12], [-.6, 2.4, -.2, .07]], 6), BARK],
  ...[[0, 3.6, 0, 1.05], [.95, 3, .3, .82], [-.95, 3.1, .15, .85], [.25, 2.95, -.95, .8], [-.2, 2.75, .95, .78], [.7, 2.6, .85, .55], [-.75, 2.55, -.65, .6]].flatMap(([x, y, z, r], i) => [[orb(r, r * .8, r, lumps(.08, 5, i + k), 12, 8), [lo, hi], x, y, z], [leaves(r, 34, .3, .8, i + k), [lo, lite], x, y, z], [leaves(r * 1.01, 22, .24, .8, i * 3 + k), [lo, deep], x, y + .02, z]])]);
const ARM = [[-.36, 2.6, .7], [.36, 2.45, -.75]]; // x, y, tree-pose tilt
const gnarlTrunk = [[tube([[0, 0, 0, .74], [.06, .7, .02, .46], [-.1, 1.7, 0, .42], [.06, 2.7, .02, .46], [-.06, 3.5, 0, .3], [.14, 4.4, 0, .16], [-.05, 5.2, .05, .04]], 10), GN], [tube([[.1, 3.3, 0, .2], [.6, 3.9, .1, .12], [.7, 4.6, .1, .06], [1.1, 5, 0, .02]], 6), GN], [tube([[-.1, 3.2, 0, .18], [-.6, 3.7, -.1, .11], [-.75, 4.4, -.1, .05], [-.6, 4.9, 0, .02]], 6), GN], [tube([[.7, 4.3, .1, .06], [.4, 4.9, .2, .02]], 5), GN],
  ...ring(5, (a) => [tube([[sin(a) * .3, .6, cos(a) * .3, .2], [sin(a) * .75, .16, cos(a) * .75, .13], [sin(a + .3) * 1.25, -.02, cos(a + .3) * 1.25, .03]], 6), GN]), [orb(.17, .22, .12), GN, .3, 1.5, .3], [orb(.13, .16, .1), GN, -.34, 2.1, .2]];
const branch = [[tube([[0, 0, 0, .19], [.08, .7, 0, .14], [-.04, 1.4, 0, .11], [.05, 1.9, 0, .06]], 7), GN], ...[[.42, 2.7, .12], [.12, 2.95, -.06], [-.26, 2.75, .1], [-.45, 2.2, 0]].map(([x, y, z]) => [tube([[0, 1.75, 0, .07], [x * .7, (y + 1.9) / 2 + .1, z, .05], [x, y, z * 2, .012]], 5), GN])];
const placed = (parts, x, y, rz) => { const c = cos(rz), s = sin(rz); return parts.map(([g, k]) => [g, k, x, y, 0, 0, 0, rz]); };
const rockG = (r, k) => orb(r, r * .72, r * .9, (x, y, z) => 1 + .16 * sin(x * 3.1 + k) * cos(z * 2.7 + k) + .1 * sin(y * 4 + k), 9, 6);
const berry = [[.12, .98, .55], [-.45, .72, .55], [.62, .82, .5], [.35, .5, .72], [-.1, .52, .74], [.95, .52, .42], [-.65, .45, .35]];
const grass = (c) => ring(7, (a, i) => [tube([[sin(a) * .06, 0, cos(a) * .06, .05], [sin(a) * .14, .34, cos(a) * .14, .035], [sin(a) * .36, .5 + (i % 3) * .12, cos(a) * .36, .006]], 4, 2), c]);

export const G = {
  pine: pine('#1c3b38', '#3d7058', 0), pine2: pine('#26422f', '#5c8250', 1.3), round: broad('#6b2c1e', '#c4702f', '#eeae52', '#a04c26', 0),
  dead: merge([...gnarlTrunk, ...placed(branch, ...ARM[0]), ...placed(branch, ...ARM[1])]),
  stump: merge([[tube([[0, 0, 0, .5], [0, .2, 0, .34], [0, .42, 0, .32]], 10), BARK], [cyl(.28, .28, .05, 12), ['#a77a48', '#d9ae72'], 0, .6], [cyl(.12, .12, .06, 10), '#8d6238', 0, .605]]),
  rock: merge([[rockG(.88, 1), STONE, 0, .34], [rockG(.46, 3), STONE, .82, .2, .3], [orb(.5, .1, .42), ['#4d6a3c', '#7d9150'], -.1, .92, -.05]]),
  tuft: merge(grass(['#3f5f38', '#93a656'])),
  flower: merge([...grass(['#3f5f38', '#7d9150']), ...[[0, .62, 0, '#e7d9f2'], [.24, .46, .08, '#c9a3d8'], [-.2, .5, -.1, '#e7d9f2']].flatMap(([x, y, z, c]) => [[tube([[x * .3, 0, z * .3, .02], [x, y, z, .015]], 4, 1), '#5b7a43'], ...ring(5, (a) => [orb(.075, .03, .05, null, 6, 4), c, x + sin(a) * .08, y, z + cos(a) * .08]), [orb(.045, .04, .045, null, 6, 4), GOLD, x, y + .02, z]])]),
  shroom: merge([[0, 0, 0, 1], [.3, 0, .12, .62], [-.2, 0, .2, .45]].flatMap(([x, y, z, s]) => [[tube([[0, 0, 0, .1], [.02, .3, 0, .07]], 7, 2), ['#b9a88a', BONE], x, 0, z, 0, 0, 0, s], [lathe([[.06, .22], [.2, .15], [.29, 0], [.12, .03]], 12), ['#8c2f26', '#c9503a'], x, .3 * s, z, 0, 0, 0, s], ...ring(4, (a) => [orb(.035, .02, .035, null, 5, 4), BONE, x + sin(a) * .15 * s, .47 * s, z + cos(a) * .15 * s, 0, 0, 0, s])])),
  coalrock: merge([[rockG(.95, 2), STONE, 0, .42], ...[[.45, .8, .4, .34], [-.4, .78, .45, .28], [.05, 1.02, .05, .3], [-.6, .4, .5, .22], [.75, .4, .3, .2]].map(([x, y, z, r], i) => [rockG(r, i * 2), ['#121014', '#383338'], x, y, z])]),
  bush: merge([[0, .5, 0, .8], [.62, .42, .2, .55], [-.6, .38, .12, .5]].flatMap(([x, y, z, r], i) => [[orb(r, r * .8, r, lumps(.07, 5, i), 12, 8), ['#23402f', '#5a7f48'], x, y, z], [leaves(r, 34, .24, .8, i), ['#2c4a34', '#86a85c'], x, y, z]])),
  berries: merge(berry.flatMap(([x, y, z]) => [[orb(.12, .12, .12, null, 8, 6), ['#8e1f2f', '#e0483f'], x, y, z]])),
  crate: merge([[rbox(.92, .92, .92, .03), WOOD2, 0, .5], ...[-.31, 0, .31].flatMap((x) => [[rbox(.27, .84, .06, .02), WOOD, x, .5, .47], [rbox(.27, .84, .06, .02), WOOD, x, .5, -.47], [rbox(.06, .84, .27, .02), WOOD, .47, .5, x], [rbox(.06, .84, .27, .02), WOOD, -.47, .5, x], [rbox(.28, .06, 1, .02), WOOD, x * 1.05, .99, 0]]), ...[.1, .9].flatMap((y) => [[rbox(1.08, .13, .08, .02), IRON, 0, y, .5], [rbox(1.08, .13, .08, .02), IRON, 0, y, -.5], [rbox(.08, .13, 1.08, .02), IRON, .5, y, 0], [rbox(.08, .13, 1.08, .02), IRON, -.5, y, 0]])]),
  van: merge([[rbox(1.7, .95, 3.3, .16), ['#4c2a22', '#9a4a34'], 0, .95], [rbox(1.74, .24, 3.1, .08), ['#a89878', '#cfc09a'], 0, 1.12], [rbox(1.56, .85, 2.2, .24), ['#6d3527', '#a8553a'], 0, 1.75, -.35, .02, 0, .04], [rbox(1.6, .42, .8, .06), '#1d2426', 0, 1.82, -.75, .02, 0, .04], [rbox(1.6, .42, .7, .06), '#1d2426', 0, 1.82, .15, .02, 0, .04], [rbox(1.24, .44, .1, .04), '#2a3538', 0, 1.8, .74, -.1], ...[[-.82, 1.05, 0], [.82, 1.05, .2], [-.82, -1.05, 0], [.82, -1.05, 0]].map(([x, z, t]) => [new T.TorusGeometry(.3, .13, 7, 14), '#1b181a', x, .38, z, 0, PI / 2 + t]), [orb(.5, .16, .4, lumps(.2, 4)), ['#4d6a3c', '#7d9150'], -.3, 2.2, -.5], [orb(.4, .12, .3, lumps(.2, 4)), ['#4d6a3c', '#7d9150'], .4, 1.45, 1.2], ...[-.5, .5].map((x) => [cyl(.17, .17, .1, 10), x < 0 ? BONE : '#3a3532', x, .98, 1.66, PI / 2]), [rbox(1.75, .16, .14, .05), IRON, 0, .55, 1.68, 0, 0, .07], [tube([[.7, .2, 1.3, .06], [.95, 1.1, 1, .05], [.6, 1.9, .5, .035], [.2, 2.3, 0, .01]], 5), ['#33512f', '#5d7d40']]]),
  log: merge([[cyl(.2, .21, .92, 10), BARK, 0, .21, 0, 0, 0, PI / 2], [cyl(.165, .165, .96, 10), '#d3a467', 0, .21, 0, 0, 0, PI / 2], [cyl(.08, .08, .98, 8), '#a06f3f', 0, .21, 0, 0, 0, PI / 2], [tube([[.1, .3, .1, .06], [.16, .48, .18, .03]], 5, 1), BARK]]),
  scrap: merge([[new T.TorusGeometry(.26, .09, 7, 14), IRON, 0, .28, 0, .35], ...ring(8, (a) => [rbox(.15, .15, .15, .03), IRON, sin(a) * .38, .28 + cos(a) * .36, cos(a) * .13, .35, 0, -a]), [rbox(.6, .08, .1, .03), ['#6d3b24', '#a9603a'], .2, .06, .25, 0, .5]]),
  coal: merge([[rockG(.3, 1), ['#121014', '#3d373c'], 0, .24], [rockG(.2, 4), ['#121014', '#3d373c'], .28, .16, .1], [rockG(.16, 2), ['#121014', '#3d373c'], -.2, .14, .2], [orb(.09, .06, .09), EMBER, .02, .45, .05]]),
  meat: merge([[orb(.36, .27, .27, lumps(.05, 3)), ['#5f2a1e', '#b3603a'], .12, .32], [tube([[-.12, .32, 0, .09], [-.45, .32, 0, .05], [-.58, .32, 0, .06]], 7), BONE], [orb(.09), BONE, -.64, .39], [orb(.09), BONE, -.64, .25]]),
  gem: merge([[new T.OctahedronGeometry(.34), ['#1d7f8c', '#8fe6e0'], 0, .42, 0, 0, .4, 0, .85, 1.25, .85]]),
  cage: merge([[lathe([[1.08, .16], [1.12, .08], [1.08, 0]], 14), WOOD2], [new T.TorusGeometry(1, .07, 6, 18), WOOD2, 0, 2, 0, PI / 2], ...ring(9, (a, i) => [tube([[sin(a), .1, cos(a), .075], [sin(a + .05) * 1.05, 1, cos(a + .05) * 1.05, .06], [sin(a) * .98, 2, cos(a) * .98, .065], [sin(a) * .5, 2.5, cos(a) * .5, .05], [0, 2.75, 0, .04]], 5, 2), WOOD]), [orb(.16), ['#6e6148', '#a8956c'], 0, 2.75]]),
  firebase: merge([...ring(10, (a, i) => [rockG(.34, i), STONE, sin(a) * 1.35, .16, cos(a) * 1.35, 0, i]), ...ring(5, (a) => [tube([[sin(a) * .95, .12, cos(a) * .95, .19], [sin(a) * .1, .85, cos(a) * .1, .12]], 7, 1), ['#1c1314', '#4d3325']]), [cyl(1.15, 1.2, .1, 14), ['#1c1314', '#30201d'], 0, .05], ...ring(7, (a, i) => [orb(.12, .08, .12), i % 2 ? EMBER : '#f7a33c', sin(a * 1.3) * .6, .13, cos(a * 1.3) * .6])]),
  tent: merge([[tentSide(-1), ['#6e2f22', '#c0573a']], [tentSide(1), ['#7d3a26', '#d2693f']], [orb(.95, .75, .2), '#1f1418', 0, .5, -.6], ...[-1.55, 1.55].flatMap((z) => [[tube([[-1.35, -.05, z, .06], [.12, 2.35, z, .05]], 6, 1), WOOD], [tube([[1.35, -.05, z, .06], [-.12, 2.35, z, .05]], 6, 1), WOOD]]), [tube([[0, 2.12, -1.8, .06], [0, 2.05, 0, .06], [0, 2.12, 1.8, .06]], 6), WOOD], [rbox(1.5, .16, 2.4, .07), ['#5e4d6b', '#8d7898'], 0, .06], [orb(.34, .16, .3), BONE, 0, .22, .85], [rbox(.42, .4, .05, .02), GOLD, .72, .95, .3, 0, PI / 2, .56]]),
  bench: merge([[rbox(2.2, .15, .5, .03), WOOD, 0, .95, -.27], [rbox(2.15, .15, .48, .03), WOOD, .02, .95, .26], ...[[-.85, -.35], [.85, -.35], [-.85, .35], [.85, .35]].map(([x, z]) => [tube([[x * 1.12, 0, z * 1.2, .08], [x, .92, z, .07]], 6, 1), WOOD2]), [rbox(.42, .22, .26, .05), IRON, .55, 1.14], [tube([[-.9, 1.06, .1, .035], [-.35, 1.1, -.15, .035]], 6, 1), WOOD2], [rbox(.15, .2, .36, .03), IRON, -.38, 1.13, -.14, 0, .4], [rbox(.7, .015, .45, .005), BONE, 0, 1.035, .1, 0, .2], [cyl(.09, .1, .2, 8), ['#c9b894', BONE], .95, 1.12, .3]]),
  plot: merge([[orb(1.25, .22, .85, lumps(.06, 6)), ['#2e1f19', '#5d402e'], 0, .03], ...[[0, .9, 2.6, 0], [0, -.9, 2.6, 0], [1.3, 0, 1.8, 1], [-1.3, 0, 1.8, 1]].map(([x, z, l, r]) => [tube([[-l / 2, 0, 0, .11], [0, .02, 0, .1], [l / 2, 0, 0, .11]], 7, 1), WOOD, x, .13, z, 0, r * PI / 2])]),
  carrot: merge([[lathe([[.13, .16], [.14, .06], [.06, -.22], [.02, -.34]], 9), ['#a8481f', '#e07a34'], 0, .2], ...ring(5, (a, i) => [tube([[0, .32, 0, .03], [sin(a) * .1, .6, cos(a) * .1, .05], [sin(a) * .26, .72 + (i % 2) * .12, cos(a) * .26, .01]], 5, 2), ['#3d6438', '#84a24e']])]),
  spike: merge([[tube([[-.5, 0, 0, .13], [-.1, .8, .1, .1], [.2, 1.6, 0, .01]], 6), WOOD], [tube([[.5, 0, .1, .12], [.2, .7, 0, .1], [-.3, 1.45, .1, .01]], 6), WOOD2], [tube([[-.8, .35, 0, .07], [0, .55, .14, .07], [.8, .4, 0, .06]], 6), WOOD2], ...[-.5, -.2, .15, .5].map((x, i) => [tube([[x, .5, .12, .04], [x + .05, .62 + (i % 2) * .12, .42, .005]], 5, 1), BONE])]),
  tower: merge([...[[-.75, -.75], [.75, -.75], [-.75, .75], [.75, .75]].map(([x, z]) => [tube([[x * 1.15, 0, z * 1.15, .12], [x, 3.4, z, .09], [x * .95, 4.9, z * .95, .07]], 6, 2), WOOD2]), ...[-.7, -.23, .23, .7].map((x) => [rbox(.42, .13, 2.1, .03), WOOD, x * 1.1, 3.4]), ...[[0, .98, 0], [0, -.98, 0], [.98, 0, 1], [-.98, 0, 1]].map(([x, z, r]) => [tube([[-1, 0, 0, .05], [1, 0, 0, .05]], 5, 1), WOOD, x, 4.1, z, 0, r * PI / 2]), [lathe([[.04, 1.25], [.6, .6], [1.25, .08], [1.6, -.12], [1.2, 0]], 16, (a, y, q) => [1 + (q > 1 ? .05 * cos(a * 8) : 0), q > 1 ? .06 * cos(a * 8) : 0]), ['#5b2c22', '#a34f35'], 0, 4.9], ...[1, 2, 3].map((i) => [tube([[-.8, 0, 0, .05], [.8, 0, 0, .05]], 5, 1), WOOD, 0, i * .85, .92]), [orb(.13, .17, .13), '#ffc85a', 0, 4.4, 0]]),
  puff: orb(1, 1, 1, null, 7, 5),
  axe: merge([[tube([[0, -.35, 0, .065], [.03, .3, 0, .055], [0, 1, 0, .06]], 7), WOOD], [axeHead(), IRON, .08, .74], [axeEdge(), BONE, .08, .74], [rbox(.17, .28, .15, .03), IRON, 0, .74]]),
  boot: merge([[tube([[0, .16, -.02, .25], [0, .55, -.05, .22], [0, .95, -.05, .25]], 10), ['#4f2f20', '#9a6038']], [orb(.24, .2, .42), ['#4f2f20', '#9a6038'], 0, .2, .18], [rbox(.44, .1, .88, .05), '#241a19', 0, .05, .13], [new T.TorusGeometry(.24, .09, 7, 14), BONE, 0, 1, -.05, PI / 2], ...[.45, .6, .75].map((y) => [tube([[-.1, y, .17, .02], [.1, y + .05, .17, .02]], 4, 1), BONE])]),
  coat: merge([[lathe([[.24, 1.2], [.36, 1.05], [.42, .6], [.55, .02], [.4, .06]], 14, (a, y, q) => [1 + (y < .3 ? .06 * cos(a * 7) : 0), 0]), ['#263c4c', '#557a86']], ...[-1, 1].map((s) => [tube([[s * .3, 1.02, 0, .15], [s * .62, .7, .05, .15], [s * .72, .35, .12, .14]], 8), ['#263c4c', '#557a86']]), [new T.TorusGeometry(.27, .13, 8, 14), BONE, 0, 1.18, 0, PI / 2], ...[.9, .65, .4].map((y, i) => [orb(.045), GOLD, 0, y, .43 + i * .035])]),
  lantern: lantern(1),
  heart: merge([[orb(.36, .36, .26), ['#8e1f2f', '#e0483f'], -.22, .66], [orb(.36, .36, .26), ['#8e1f2f', '#e0483f'], .22, .66], [orb(.42, .5, .25, (x, y) => (y < 0 ? 1 + y * abs(x) * .7 : 1)), ['#8e1f2f', '#e0483f'], 0, .42], [orb(.09, .06, .05), '#f7b8a0', -.3, .8, .22, 0, 0, .6]]),
  sack: merge([[orb(.6, .54, .52, (x, y) => 1 + (y < -.2 ? .1 : 0) - max(0, y - .5) * .35, 14, 10), ['#6b4a2c', '#b98a52'], 0, .5], [lathe([[.26, .28], [.2, .14], [.13, .05], [.24, -.08]], 12, (a) => [1 + .1 * cos(a * 6), 0]), ['#8a6238', '#c99a5e'], 0, .98], [new T.TorusGeometry(.15, .045, 6, 12), '#a3382a', 0, 1.02, 0, PI / 2], [rbox(.26, .24, .04, .02), ['#5a6a4a', '#7d8f5c'], .14, .45, .52, -.1, .2, .15]]),
};
function lantern(s) { return merge([[lathe([[.2, .16], [.32, .08], [.34, 0], [.3, -.02]], 12), IRON, 0, .02, 0, 0, 0, 0, s], [orb(.23, .27, .23), ['#ffb13d', '#ffe9a0'], 0, .44 * s, 0, 0, 0, 0, s], ...ring(4, (a) => [tube([[sin(a) * .28, .1, cos(a) * .28, .025], [sin(a) * .32, .42, cos(a) * .32, .025], [sin(a) * .24, .74, cos(a) * .24, .025]], 5, 2), IRON, 0, 0, 0, 0, 0, 0, s]), [lathe([[.05, .26], [.16, .16], [.33, 0], [.26, -.03]], 12), IRON, 0, .74 * s, 0, 0, 0, 0, s], [new T.TorusGeometry(.17, .03, 6, 14), IRON, 0, 1.12 * s, 0, 0, 0, 0, s]]); }
function axeHead() { const h = new T.Shape(); h.moveTo(0, -.12); h.quadraticCurveTo(.25, -.14, .42, -.36); h.quadraticCurveTo(.56, 0, .42, .32); h.quadraticCurveTo(.25, .13, 0, .13); const g = new T.ExtrudeGeometry(h, { depth: .07, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, -.035); return g; }
function axeEdge() { const h = new T.Shape(); h.moveTo(.4, -.34); h.quadraticCurveTo(.6, 0, .4, .31); h.quadraticCurveTo(.47, 0, .4, -.34); const g = new T.ExtrudeGeometry(h, { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, -.025); return g; }
function tentSide(s) { // canvas that sags between ridge and ground
  const g = new T.BoxGeometry(1, 1, 1, 7, 1, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getZ(i), t = p.getY(i) * .07, sag = sin(u * PI) * .13 * (1 - v * v); p.setXYZ(i, s * (u * 1.5 - sag * .8), 2.1 - u * 2.02 - sag + t, v * (3.1 + u * .3)); } if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; } g.computeVertexNormals(); return g;
}
G.chest = merge([[rbox(1.2, .62, .82, .05), WOOD2, 0, .32], ...[-.2, 0, .2].map((y) => [rbox(1.16, .17, .86, .03), WOOD, 0, .32 + y]), ...[-.44, .44].map((x) => [rbox(.13, .67, .9, .03), IRON, x, .33]), [rbox(1.26, .09, .88, .03), IRON, 0, .6]]);
const lid = (a, b) => [[halfDrum(1.2, .42), a, 0, 0, .41], ...[-.44, .44].map((x) => [halfDrum(.13, .46), b, x, 0, .41]), [rbox(.24, .3, .1, .04), GOLD, 0, .02, .86], [orb(.045, .06, .03), INK, 0, .02, .92]];
function halfDrum(w, r) { const g = new T.CylinderGeometry(r, r, w, 12, 1, false, 0, PI); g.rotateZ(PI / 2); g.rotateX(0); const p = g.attributes.position; g.computeBoundingBox(); if (g.boundingBox.max.y < r * .9) { g.rotateX(g.boundingBox.min.y < -r * .9 ? PI : g.boundingBox.max.z > r * .9 ? -PI / 2 : PI / 2); } return g; }
G.lid = merge(lid(WOOD, IRON));
G.gchest = merge([[rbox(1.3, .68, .92, .07), ['#7d5418', '#c98f2e'], 0, .35], ...[-.48, .48].map((x) => [rbox(.15, .73, 1, .04), ['#a87a24', '#f3cf72'], x, .36]), [rbox(1.36, .11, .98, .04), ['#a87a24', '#f3cf72'], 0, .66], [new T.OctahedronGeometry(.13), ['#1d7f8c', '#8fe6e0'], 0, .36, .48]]);
G.glid = merge([[halfDrum(1.3, .47), ['#9a6a20', '#dba23a'], 0, 0, .46], ...[-.48, .48].map((x) => [halfDrum(.15, .52), ['#a87a24', '#f3cf72'], x, 0, .46]), [rbox(.28, .34, .12, .05), BONE, 0, .02, .96], [orb(.05, .07, .04), INK, 0, .02, 1.03]]);

/* ---------- foxes ---------- */
const FUR = ['#a8441d', '#e27a35'], CREAM = ['#c9ae88', '#f3e4c6'], DARK = '#2a1b1e';
function glow(...p) { const m = new T.Mesh(merge(p.map(([g, c, ...r]) => [g, [c, c], ...r])), GLOW); return m; }
function fox(k) { // k: { kit, coat, scarf }
  const legG = merge([[tube([[0, 0, 0, .15], [0, -.32, .02, .11], [0, -.52, 0, .1]], 8), DARK], [orb(.13, .1, .2), DARK, 0, -.57, .07]]);
  const armG = merge([[tube([[0, .04, 0, .15], [0, -.28, .03, .13], [0, -.46, .05, .14]], 8), k.coat], [orb(.12, .13, .13), DARK, 0, -.58, .06]]);
  const L = at(mesh(legG), -.18, .66, 0), R = at(mesh(legG), .18, .66, 0), A = at(mesh(armG), -.4, 1.28, .02), B = at(mesh(armG), .4, 1.28, .02);
  const body = mesh(merge([[lathe([[.2, 1.48], [.32, 1.36], [.38, 1.1], [.46, .78], [.56, .5], [.44, .55]], 16, (a, y) => [1 + (y < .7 ? .05 * cos(a * 6) : 0), y < .6 ? .05 * cos(a * 6 + 1) : 0]), k.coat], [orb(.2, .3, .1), CREAM, 0, 1.12, .33], [new T.TorusGeometry(.29, .125, 8, 16), k.scarf, 0, 1.42, .02, PI / 2 + .1], [tube([[.2, 1.38, .3, .09], [.27, 1.12, .43, .1], [.22, .86, .5, .07]], 6), k.scarf], [orb(.05), GOLD, 0, 1.3, .42]]));
  const tail = at(mesh(merge([[tube([[0, 0, 0, .1], [0, -.02, -.3, .2], [0, .16, -.66, .27], [0, .5, -.84, .2]], 10), FUR], [tube([[0, .44, -.83, .215], [0, .68, -.84, .15], [0, .92, -.72, .02]], 10), CREAM]])), 0, .72, -.34);
  const head = at(mesh(merge([[orb(.47, .4, .42, (x, y, z) => 1 + .1 * abs(x) * (y < 0 ? 1 : .3), 16, 11), FUR, 0, .38], ...[-1, 1].flatMap((s) => [[orb(.24, .2, .22), CREAM, s * .22, .24, .22], [tube([[s * .34, .3, .08, .15], [s * .52, .2, .04, .09], [s * .66, .12, 0, .01]], 6), CREAM],
    [tube([[s * .24, .62, 0, .19], [s * .33, .9, -.01, .13], [s * .38, 1.16, -.02, .015]], 7), FUR, 0, 0, 0, 0, 0, 0, 1, 1, .7], [tube([[s * .36, 1.03, -.02, .085], [s * .39, 1.2, -.02, .012]], 6, 1), DARK, 0, 0, 0, 0, 0, 0, 1, 1, .8], [orb(.09, .17, .04), '#5d2a26', s * .3, .8, .1, -.1, 0, s * -.22],
    [orb(.07, .1, .05), DARK, s * .19, .44, .38, 0, s * .4], [orb(.024, .03, .02), '#ffffff', s * .19 + .025, .485, .425], [tube([[s * .1, .6, .37, .02], [s * .26, .6, .33, .012]], 4, 1), DARK]]),
    [tube([[0, .3, .28, .2], [0, .28, .52, .13], [0, .27, .68, .07]], 9), CREAM], [tube([[0, .42, .28, .15], [0, .36, .5, .1], [0, .33, .66, .055]], 8), FUR], [orb(.08, .065, .06), DARK, 0, .345, .71], [tube([[-.08, .72, .12, .09], [0, .86, .14, .05], [.1, .93, .1, .01]], 5), FUR]])), 0, 1.44, 0);
  head.scale.setScalar(k.kit ? 1.22 : 1.06);
  const g = group(L, R, A, B, body, tail, head); Object.assign(g.userData, { L, R, A, B, body, tail, head }); return g;
}
export const COATS = { camper: [['#24443f', '#4c7f70'], ['#a8781f', '#eab54a']], lumber: [['#5e2420', '#a8443a'], ['#c9b894', BONE]], runner: [['#2b3a5c', '#5b74a3'], ['#b0481f', EMBER]], chef: [['#a89878', BONE], ['#8e2a24', '#d0503c']], scout: [['#3d4426', '#7b8447'], ['#4a2f5e', '#8d6bab']] };
export function makeHero(id = 'camper') {
  const [coat, scarf] = COATS[id], g = fox({ coat, scarf }), u = g.userData;
  u.axe = at(mesh(G.axe), 0, -.58, .12); u.axe.rotation.x = PI / 2; u.B.add(u.axe); u.sack = at(mesh(G.sack), 0, .9, -.5); u.sack.scale.setScalar(.6); g.add(u.sack);
  u.lamp = at(mesh(G.lantern), 0, -1.02, .1); u.lamp.scale.setScalar(.4); u.A.add(u.lamp); return g;
}
export const CUBS = [
  { name: 'Pip', coat: ['#38552f', '#7a9a4e'], scarf: ['#a8781f', '#eab54a'], job: 'Chops 6 wood every dawn' },
  { name: 'Mo', coat: ['#6e2620', '#c0503c'], scarf: ['#c9b894', BONE], job: 'Cooks 2 food every dawn' },
  { name: 'Zuri', coat: ['#25445e', '#5488a3'], scarf: ['#b0481f', EMBER], job: 'Spots Gnarl, day and night' },
  { name: 'Bo', coat: ['#46305c', '#8d6bab'], scarf: ['#1d6b70', '#58b5ac'], job: 'Finds 5 scrap every dawn' },
];
export function makeCub(i) { const g = fox({ kit: 1, ...CUBS[i] }); g.scale.setScalar(.64); return g; }

/* ---------- animals and monsters ---------- */
function beast(o) { // four legs, a body and glowing eyes
  const legG = merge([[tube([[0, .1, 0, o.leg * .75], [0, -o.h * .5, .03, o.leg * .5], [0, -o.h + .06, 0, o.leg * .45]], 7), o.dark], [orb(o.leg * .55, o.leg * .35, o.leg * .75), o.dark, 0, -o.h + .07, .06]]), L = [], g = new T.Group();
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = at(mesh(legG), x * o.w * .36, o.h, z * o.l * .36); L.push(l); g.add(l); }
  g.add(mesh(merge(o.body))); if (o.eyes) g.add(glow(...o.eyes)); g.userData.L = L; return g;
}
const spikes = (n, f, c) => Array.from({ length: n }, (_, i) => { const [x, y, z, dx, dy, dz, r] = f(i, n); return [tube([[x, y, z, r], [x + dx * .5, y + dy * .55, z + dz * .4, r * .6], [x + dx, y + dy, z + dz, .008]], 5, 2), c]; });
const WF = ['#23262f', '#566070'];
export const makeWolf = () => beast({ w: .7, l: 1.5, h: .62, leg: .2, dark: '#23262f', body: [[tube([[0, .95, -.75, .2], [0, .92, -.4, .3], [0, .95, .1, .34], [0, 1.08, .5, .34], [0, 1.24, .82, .24]], 10), WF], [orb(.27, .25, .3), WF, 0, 1.34, .98], [tube([[0, 1.28, 1.12, .17], [0, 1.2, 1.42, .11], [0, 1.18, 1.56, .07]], 8), ['#566070', '#8b93a0']], [orb(.06, .05, .05), INK, 0, 1.24, 1.6], ...[-1, 1].flatMap((s) => [[tube([[s * .15, 1.5, .9, .11], [s * .22, 1.86, .84, .01]], 6, 2), WF], [tube([[s * .05, 1.13, 1.44, .025], [s * .05, 1.02, 1.47, .004]], 4, 1), BONE]]), ...spikes(11, (i) => { const a = (i - 5) * .36; return [sin(a) * .24, 1.1 + cos(a) * .2, .55 - (i % 2) * .3, sin(a) * .22, cos(a) * .2 + .04, -.35, .12]; }, WF), [tube([[0, .98, -.75, .1], [0, .85, -1.15, .17], [0, .62, -1.5, .02]], 8), WF]], eyes: [-1, 1].map((s) => [orb(.045, .035, .03), '#ffd34f', s * .13, 1.4, 1.2]) });
const BF = ['#33211d', '#6e4836'];
export const makeBear = () => beast({ w: 1.3, l: 2, h: .7, leg: .46, dark: '#33211d', body: [[orb(.92, .8, 1.3, lumps(.04, 4), 16, 11), BF, 0, 1.3, -.1], [orb(.72, .62, .7, lumps(.05, 4)), BF, 0, 1.72, .55], [orb(.52, .48, .5), BF, 0, 1.68, 1.25], [orb(.27, .23, .34), ['#6e4836', '#b08a62'], 0, 1.52, 1.68], [orb(.1, .08, .07), INK, 0, 1.6, 2], ...[-1, 1].flatMap((s) => [[orb(.17, .18, .09), BF, s * .38, 2.13, 1.12], [tube([[s * .1, 1.42, 1.92, .035], [s * .1, 1.28, 1.94, .005]], 4, 1), BONE]]), [tube([[-.3, 1.95, 1.62, .025], [.1, 1.7, 1.78, .02]], 4, 1), '#a3685a'], ...spikes(9, (i) => [(i % 3 - 1) * .4, 2 + (i % 2) * .08, .5 - i * .16, (i % 3 - 1) * .14, .2, -.26, .13], BF)], eyes: [-1, 1].map((s) => [orb(.055, .045, .03), '#ff7a42', s * .2, 1.8, 1.7]) });
export const makeRabbit = () => beast({ w: .4, l: .5, h: .18, leg: .13, dark: '#a8937a', body: [[orb(.27, .28, .38), ['#8d7a64', '#d8c6a8'], 0, .42, -.08], [orb(.2, .19, .22), ['#a8937a', '#e3d3b6'], 0, .66, .3], ...[-1, 1].flatMap((s) => [[tube([[s * .07, .78, .26, .055], [s * .1, 1.02, .18, .06], [s * .13, 1.2, .08, .01]], 6), ['#a8937a', '#e3d3b6']], [orb(.035, .045, .03), INK, s * .14, .7, .44]]), [orb(.11), BONE, 0, .46, -.46], [orb(.03), '#b06a5a', 0, .65, .52]] });
const SK = ['#1c4a48', '#4f918a'];
export const makeSoaker = () => beast({ w: 1, l: .9, h: .3, leg: .28, dark: '#1c4a48', body: [[orb(.66, .52, .6, lumps(.03, 6), 16, 10), SK, 0, .68], [orb(.5, .36, .3), ['#7da08a', '#c4d6b0'], 0, .56, .36], ...[-1, 1].flatMap((s) => [[orb(.2, .2, .18), SK, s * .3, 1.12, .24], [orb(.035, .11, .03), INK, s * .31, 1.17, .43]]), [tube([[-.4, .74, .42, .03], [0, .62, .62, .03], [.4, .74, .42, .03]], 5), '#0f2c2b'], ...[[-.4, .98, -.1], [.45, .92, -.05], [.1, 1.2, 0], [-.15, 1.14, .1], [.5, .7, .2]].map(([x, y, z], i) => [orb(.07 + i % 2 * .03), ['#4f918a', '#86bd9c'], x, y, z]), [lathe([[.31, .3], [.3, .1], [.23, -.25], [.1, -.27]], 12), WOOD, 0, 1.2, -.46, -.25], [new T.TorusGeometry(.29, .03, 5, 14), IRON, 0, 1.3, -.49, PI / 2 - .25], [orb(.27, .05, .27), ['#4a90a8', '#a9dbe0'], 0, 1.44, -.52]], eyes: [-1, 1].map((s) => [orb(.12, .14, .06), '#ffe28a', s * .31, 1.17, .37]) });

/* Pilfer: a ragged crow that steals from the sack */
const PF = ['#141318', '#3f3b4a'];
export function makePilfer() {
  const g = beast({ w: .4, l: .1, h: .34, leg: .07, dark: '#8a6a2c', body: [[orb(.36, .42, .4, lumps(.05, 6)), PF, 0, .72, -.02], [orb(.28, .27, .28), PF, 0, 1.2, .14], [tube([[0, 1.2, .34, .12], [0, 1.16, .62, .08], [0, 1.02, .8, .01]], 7), ['#7d5a1e', '#c9973a']], ...spikes(9, (i, n) => { const a = i / n * 6.28; return [sin(a) * .24, 1, cos(a) * .24, sin(a) * .22, -.16, cos(a) * .22, .1]; }, ['#6e2a22', '#b0503a']), ...spikes(5, (i) => [(i - 2) * .06, 1.38, .06, (i - 2) * .1, .24, -.16, .05], PF), ...spikes(5, (i) => [(i - 2) * .09, .62, -.32, (i - 2) * .12, -.12, -.5, .09], PF)], eyes: [-1, 1].map((s) => [orb(.06, .065, .04), '#f4e9c8', s * .15, 1.26, .36]) });
  const wing = (s) => merge([[tube([[0, 0, 0, .12], [s * .4, .1, -.06, .1], [s * .78, 0, -.16, .05]], 7), PF], ...[0, 1, 2, 3].map((i) => [tube([[s * (.22 + i * .17), .06, -.08, .1], [s * (.3 + i * .24), -.08, -.42, .07], [s * (.34 + i * .28), -.12, -.68 + i * .07, .01]], 5), PF])]);
  g.userData.W = [at(mesh(wing(-1)), -.24, .92, 0), at(mesh(wing(1)), .24, .92, 0)]; g.userData.loot = at(mesh(G.sack), 0, .1, .1); g.userData.loot.scale.setScalar(.45); g.userData.loot.visible = false; g.add(...g.userData.W, g.userData.loot); return g;
}
/* Mawl: a mole-worm that hunts from below. Only a moving ridge of earth shows until it bites. */
export function makeMawl() {
  const skin = ['#4d2a2e', '#a8665c'], up = new T.Group();
  up.add(mesh(merge([[tube([[0, -.9, -.1, .62], [0, .1, -.1, .6], [0, .9, 0, .54], [0, 1.6, .22, .5], [0, 2, .44, .5]], 12), skin], ...[.1, .6, 1.1, 1.55].map((y, i) => [new T.TorusGeometry(.55 - i * .015, .1, 6, 16), ['#3b2024', '#8a5148'], 0, y, -.08 + max(0, y - .8) * .32, PI / 2 + max(0, y - .6) * .35]), [orb(.44, .16, .44), '#1a0b10', 0, 2.24, .6, .75], ...ring(9, (a, i) => [tube([[sin(a) * .45, 0, cos(a) * .45, .09], [sin(a) * .42, .22, cos(a) * .42, .06], [sin(a) * .2, .42 + (i % 2) * .08, cos(a) * .2, .006]], 5, 2), BONE, 0, 2.18, .56, .75]),
    ...[-1, 1].flatMap((s) => [[tube([[s * .45, .7, .2, .17], [s * .85, .8, .5, .13], [s * .95, .4, .8, .16]], 7), skin], ...[-1, 0, 1].map((k) => [tube([[s * .95 + k * .1, .4, .82, .06], [s * .95 + k * .16, .12, 1.12, .008]], 5, 1), BONE])])])), at(glow(...[-1, 1].flatMap((s) => [[orb(.06, .05, .05), '#ff9a4a', s * .4, 1.95, .7], [orb(.04, .035, .035), '#ff9a4a', s * .46, 1.75, .62]])), 0, 0, 0));
  const mound = mesh(merge([[orb(.95, .42, .95, lumps(.12, 5), 14, 7), ['#3b2a20', '#7a5a3c']], ...ring(8, (a, i) => [orb(.17, .14, .17, lumps(.2, 3, i), 7, 5), ['#3b2a20', '#8d6a46'], sin(a) * .8, .12, cos(a) * .8])]));
  const g = group(up, mound); Object.assign(g.userData, { L: [], up, mound }); return g;
}
/* Hush: tall, pale and silent. It moves only while your back is turned. */
export function makeHush() {
  const RO = ['#6f7672', '#cfd2c2'], g = new T.Group();
  const body = mesh(merge([[lathe([[.1, 2.75], [.24, 2.62], [.3, 2.1], [.34, 1.3], [.5, .5], [.66, .02], [.4, .1]], 18, (a, y, q) => [1 + (y < 1.5 ? .1 * cos(a * 7) * (1.5 - y) : 0), y < .5 ? .14 * cos(a * 5 + 1) : 0]), RO], ...[-1, 1].flatMap((s) => [[tube([[s * .24, 2.35, 0, .12], [s * .5, 1.7, .1, .08], [s * .46, 1, .22, .06]], 7), RO], ...[-1, 0, 1].map((k) => [tube([[s * .46 + k * .05, 1, .22, .035], [s * .48 + k * .08, .72, .28, .025], [s * .46 + k * .09, .42, .34, .006]], 5), '#2a2528'])])]));
  const head = at(mesh(merge([[orb(.3, .42, .27, (x, y) => 1 - (y < -.3 ? .12 : 0), 14, 11), ['#a8a690', '#efe9d2'], 0, .3], ...[-1, 1].flatMap((s) => [[orb(.085, .14, .06), '#120c12', s * .12, .36, .22], [tube([[s * .12, .26, .26, .02], [s * .13, .06, .25, .008]], 4, 1), '#120c12']]), [tube([[0, .12, -.12, .36], [0, .55, -.1, .33], [.05, .95, -.16, .19], [.28, 1.22, -.3, .09], [.46, 1.1, -.42, .015]], 12), RO], [orb(.05, .09, .04), '#120c12', 0, .07, .23]])), 0, 2.7, .02);
  const eyes = glow(...[-1, 1].map((s) => [orb(.03, .035, .03), '#ffffff', s * .12, .36, .28])); head.add(eyes); g.add(body, head); Object.assign(g.userData, { L: [], head, eyes, body }); return g;
}
/* Bramblehog: a boar grown over with thorns. It charges in a straight line and cannot turn. */
export const makeHog = () => { const HG = ['#2b211d', '#5e4636'], VN = ['#2c3d28', '#5d7a3e'];
  const g = beast({ w: 1.5, l: 2.4, h: .75, leg: .42, dark: '#211916', body: [[orb(.98, .98, 1.5, lumps(.05, 4), 16, 11), HG, 0, 1.55, -.15], [orb(.86, .86, .8, lumps(.05, 4)), HG, 0, 1.7, .75], [tube([[0, 1.5, 1.2, .56], [0, 1.25, 1.8, .36], [0, 1.15, 2.2, .27]], 11), HG], [orb(.28, .24, .1), ['#8a5148', '#b87a68'], 0, 1.15, 2.42], ...[-.1, .1].map((x) => [orb(.05, .07, .04), INK, x, 1.16, 2.52]), ...[-1, 1].flatMap((s) => [[tube([[s * .26, 1.02, 1.95, .12], [s * .62, 1.05, 2.3, .1], [s * .7, 1.55, 2.5, .01]], 7), BONE], [tube([[s * .5, 2.2, 1.1, .17], [s * .85, 2.45, .9, .02]], 6, 2), HG], [tube([[s * .5, 1, -1.2, .09], [s * 1.02, 1.5, -.3, .1], [s * .85, 2.1, .5, .08], [s * .2, 2.6, .9, .04]], 6), VN], [tube([[s * .2, 2.4, -1.2, .08], [s * .8, 2.1, -.6, .09], [s * 1, 1.3, .5, .05]], 6), VN]]),
    ...spikes(22, (i) => { const a = (i % 5 - 2) * .5, z = -1.3 + floor5(i) * .52; return [sin(a) * .85, 1.6 + cos(a) * .85, z, sin(a) * .5, cos(a) * .62, -.3, .13]; }, ['#3a2a20', '#c9b48a']), ...[[.4, 2.55, 0], [-.6, 2.3, -.4], [.7, 2, .6]].flatMap(([x, y, z]) => [[orb(.13, .1, .13), ['#8e1f2f', '#e0483f'], x, y, z]])], eyes: [-1, 1].map((s) => [orb(.09, .06, .05), '#ff5a2e', s * .36, 1.72, 1.62]) }); return g; };
const floor5 = (i) => Math.floor(i / 5) + (i % 2) * .3;

export function makeGnarl() {
  const root = merge([[tube([[0, .05, 0, .3], [.06, -.6, .08, .19], [0, -1.15, 0, .17]], 7), GN], ...[-1, 0, 1].map((k) => [tube([[0, -1.1, 0, .13], [k * .2, -1.2, .26, .1], [k * .34, -1.28, .52, .01]], 5), GN])]);
  const L = at(mesh(root), -.35, 1.3, 0), R = at(mesh(root), .35, 1.3, 0), body = mesh(merge(gnarlTrunk)), arms = ARM.map(([x, y]) => at(mesh(merge(branch)), x, y, 0));
  const flat = (g, c) => new T.Mesh(g, c), hot = new T.MeshBasicMaterial({ color: '#ffc04a', fog: false, toneMapped: false }), dark = new T.MeshBasicMaterial({ color: '#0d0709', fog: false });
  const mouth = [[-.3, 2.14], [-.16, 1.98], [0, 1.92], [.16, 1.98], [.3, 2.14]];
  const face = group(...[-1, 1].flatMap((s) => { const o = at(flat(orb(.16, .2, .1), dark), s * .2, 2.72, .4), e = at(flat(orb(.085, .1, .06), hot), s * .19, 2.7, .48); o.rotation.z = s * -.4; return [o, e]; }), at(flat(orb(.36, .25, .12), dark), 0, 2.08, .37), at(flat(orb(.2, .11, .05), new T.MeshBasicMaterial({ color: '#b83a14', fog: false })), 0, 2.02, .46),
    mesh(merge(mouth.flatMap(([x, y], i) => [[tube([[x, y - .06, .44, .045], [x * .9, y + .14, .52, .004]], 5, 1), ['#6b5a50', '#cbb795']], [tube([[x * .9, 2.32, .43, .045], [x * .8, 2.14 - (i % 2) * .05, .51, .004]], 5, 1), ['#6b5a50', '#cbb795']]])), MAT, false), mesh(merge([-1, 1].map((s) => [tube([[s * .08, 2.86, .47, .06], [s * .3, 3.04, .4, .05]], 5, 1), GN])), MAT));
  const top = group(body, ...arms, face), g = group(L, R, top); Object.assign(g.userData, { L, R, top, arms, face, glow: hot }); return g;
}
export const treePose = (g, k) => { // k = 1 standing as a tree, 0 hunting
  const u = g.userData; u.top.position.y = (1 - k) * .95; u.L.visible = u.R.visible = k < .95; u.face.visible = k < .8;
  u.arms.forEach((a, i) => { a.rotation.set((1 - k) * 1.35, 0, ARM[i][2] * k + (1 - k) * (i ? -.35 : .35)); });
};

/* Item icons and monster portraits are photographs of the real models. */
export function renderIcons(list) {
  const out = {}, r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), keep = [U.uRim.value.clone(), U.uTime.value]; U.uRim.value.set('#6a5a48'); U.uTime.value = 2;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60), sun = new T.DirectionalLight('#fff0d8', 3.1); sun.position.set(-3, 6, 5); s.add(sun, new T.HemisphereLight('#e8ecf0', '#7a5f50', 2.1));
  const b = new T.Box3(), c = new T.Vector3(), z = new T.Vector3();
  for (const [name, make] of Object.entries(list)) {
    const big = name[0] === '_', o = make(); r.setSize(big ? 288 : 144, big ? 288 : 144, false); s.add(o); o.updateMatrixWorld(true); b.setFromObject(o); b.getCenter(c); b.getSize(z); const f = o.userData.focus; if (f) { c.set(f[0], f[1], f[2]); z.set(f[3], f[3], f[3]); }
    const d = max(z.x, z.y, z.z) * 2.25; cam.position.set(c.x + d * .42, c.y + d * (big ? .16 : .42), c.z + d * .82); cam.lookAt(c); r.render(s, cam); out[name.replace('_', '')] = r.domElement.toDataURL(); s.remove(o);
  }
  r.dispose(); r.forceContextLoss(); U.uRim.value.copy(keep[0]); U.uTime.value = keep[1]; return out;
}
export { T, mesh, at, group };
