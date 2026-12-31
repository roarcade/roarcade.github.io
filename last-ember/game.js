/* Last Ember: rules, world and rendering. update(dt) is the whole simulation; frame() only draws. */
import { T, G, CUBS, mesh, at, group, makeHero, makeCub, makeWolf, makeBear, makeRabbit, makeSoaker, makePilfer, makeMawl, makeHush, makeHog, makeGnarl, treePose, renderIcons } from './models.js';
import { U, MAT, PROP, LEAF, LOW, OUTP, OUTL, softTex, trail, makeGround, makeGrass, makeFlame, makeHalo } from './art.js';
import * as A from './audio.js';

const $ = (id) => document.getElementById(id), { min, max, hypot, sin, cos, atan2, random, PI, floor, ceil, round, abs, sign } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);

/* ---------- tuning ---------- */
const DAY = 62, NIGHT = 38, CYCLE = DAY + NIGHT, DUSK = 10, GOAL = 99, CAMP = 5.4;
const RING = [27, 41, 57, 75, 95, 115];           // how far the mist is pushed back, per fire level
const LIGHT = [11, 13, 15, 17, 19, 21];           // safe radius of a well-fed fire, per level
const FIRE_XP = [10, 28, 55, 95, 150];            // logs burned to reach the next level
const UPG = [
  { id: 'axe', name: 'Axe', icon: 'axe', fire: 1, cost: [[8, 2], [20, 8], [42, 20]], fx: ['Chop and hit 50% harder', 'Hits twice as hard', 'Hits three times as hard'] },
  { id: 'sack', name: 'Sack', icon: 'sack', fire: 1, cost: [[10, 1], [24, 6], [45, 14]], fx: ['Carry 16 things', 'Carry 24 things', 'Carry 36 things'] },
  { id: 'boots', name: 'Boots', icon: 'boot', fire: 1, cost: [[8, 4], [20, 10], [36, 22]], fx: ['Run 8% faster', 'Run 16% faster', 'Run 24% faster'] },
  { id: 'lantern', name: 'Lantern', icon: 'lantern', fire: 1, cost: [[8, 5], [18, 12], [30, 25]], fx: ['See further, flash every 11 s', 'Flash every 9 s', 'Flash every 7 s'] },
  { id: 'garden', name: 'Garden', icon: 'carrot', fire: 1, cost: [[14, 2], [28, 8], [45, 16]], fx: ['1 food every dawn', '2 food every dawn', '4 food every dawn'] },
  { id: 'coat', name: 'Warm coat', icon: 'coat', fire: 2, cost: [[12, 3], [26, 10], [40, 24]], fx: ['+25 health', '+50 health', '+75 health'] },
  { id: 'fence', name: 'Thorn fence', icon: 'spike', fire: 2, cost: [[20, 4], [40, 12], [60, 24]], fx: ['Slows and pricks raiders', 'Sharper thorns', 'Cruel thorns'] },
  { id: 'tower', name: 'Watchtower', icon: 'tower', fire: 2, cost: [[25, 8], [46, 18], [70, 34]], fx: ['Shoots at raiders', 'Shoots harder', 'Shoots a lot harder'] },
];
const PERKS = [
  { id: 'legs', name: 'Long legs', icon: 'boot', fx: 'Run 7% faster' },
  { id: 'arm', name: 'Strong arm', icon: 'axe', fx: 'Hit 25% harder' },
  { id: 'pockets', name: 'Deep pockets', icon: 'sack', fx: 'Carry 4 more things' },
  { id: 'fur', name: 'Thick fur', icon: 'heart', fx: '+20 health, fully healed' },
  { id: 'slow', name: 'Slow burn', icon: 'fire', fx: 'Fire eats 12% less wood' },
  { id: 'split', name: 'Clean split', icon: 'log', fx: '1 more log from every tree' },
  { id: 'magnet', name: 'Sticky paws', icon: 'gem', fx: 'Grab things from further away' },
  { id: 'flash', name: 'Bright spark', icon: 'lantern', fx: 'Flash recharges 20% faster' },
  { id: 'lean', name: 'Light eater', icon: 'meat', fx: 'Get hungry 15% slower' },
  { id: 'luck', name: 'Lucky tail', icon: 'gchest', fx: 'Chests hold more' },
  { id: 'gift', name: 'Supply drop', icon: 'crate', fx: '20 wood, 8 scrap, 3 food now' },
];
const HEROES = [
  { id: 'camper', name: 'Camper', cost: 0, fx: 'Starts with nothing but style' },
  { id: 'lumber', name: 'Lumberjack', cost: 25, fx: 'Starts with a better axe' },
  { id: 'runner', name: 'Runner', cost: 40, fx: 'Runs 12% faster' },
  { id: 'chef', name: 'Chef', cost: 40, fx: 'Meals fill twice as much' },
  { id: 'scout', name: 'Scout', cost: 60, fx: 'Better lantern, bigger sack' },
];

/* Every creature, with the one thing a player needs to know. They fill the Creatures book as they are met. */
const BOOK = [
  { id: 'gnarl', name: 'Gnarl', tip: 'By day he poses as a tree. At night he hunts. Flash him!' },
  { id: 'wolf', name: 'Wolf', tip: 'Guards the lost kits. Hates firelight' },
  { id: 'pilfer', name: 'Pilfer', tip: 'Steals from your sack. Chase it to get your loot back' },
  { id: 'hush', name: 'Hush', tip: 'Moves only while your back is turned. Face it' },
  { id: 'mawl', name: 'Mawl', tip: 'Tunnels under you. Step off the circle, then strike' },
  { id: 'soaker', name: 'Soaker', tip: 'Comes in packs to drown your fire' },
  { id: 'hog', name: 'Bramblehog', tip: 'Lure its charge into a tree, then hit it while it is dazed' },
  { id: 'bear', name: 'Bear', tip: 'Slow and very strong. Bring a good axe' },
];

/* ---------- storage ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const meta = Object.assign({ gems: 0, best: 0, heroes: ['camper'], hero: 'camper', sound: true, music: true, runs: 0, seen: {} }, load('ember.meta', {}));
const saveMeta = () => store('ember.meta', meta);

/* ---------- Roarcade ----------
   The road runs on embers: a sunrise is 1, a kit brought home is 3, and 3 embers make a step. meta.road only ever grows, and it is
   sent as the "highest floor" of a tower game, so NA pays the difference and can never pay the same night twice.
   S.banked is what this run has already added. It is saved with the run, so a continued run only adds new nights. */
const LIVE = !!window.NA, NA = window.NA || { reportRun: () => null, rewarded: async () => true, interstitial: async () => { }, haptic: () => { }, on() { }, setSetting() { } };
const GAME = 'last-ember', PER = 3, STEPS = 50, ZONES = ['Ember Camp', 'Mushroom Hollow', 'Bramble Thicket', 'Misty Pines', 'First Light'];
const embers = (r) => (r.cycle || 0) + r.cubs.filter((c) => c === 2).length * PER;
if (meta.road === undefined) { // a save from before the road: this run counts as it stands, and an older best gives a head start
  const r = load('ember.run', null), p = r ? embers(r) : 0; if (r) { r.banked = p; store('ember.run', r); } meta.road = max(p, round(min(meta.best, GOAL) / 3)); meta.told = 0; saveMeta();
}
try { const r = LIVE && NA.getState().roads[GAME]; if (r && r.pts > meta.road) { meta.road = meta.told = r.pts; saveMeta(); } } catch (e) { }
let playMs = meta.ms || 0, paid = null; // paid: this run's last reward, until it is doubled
function bank() { const p = embers(S), d = max(0, p - (S.banked || 0)); S.banked = p; save(); meta.road += d; meta.ms = playMs; saveMeta(); return d; }
/* tell the lobby. Runs at the end of a run and on every exit; an exit with no new sunrise reports nothing, a finished run counts once */
function report(done) {
  const gain = meta.road - (meta.told || 0); if (!LIVE || gain <= 0 && !(done && S && !S.rep)) return null; let res = null;
  try { res = NA.reportRun({ game: GAME, level: meta.road, score: 0, stars: min(3, gain), durationMs: playMs ? round(playMs) : null, won: gain > 0, extra: S ? { nights: S.nights, kits: homeCubs() } : {} }); } catch (e) { }
  if (!res || res.rejected) return null; meta.told = meta.road; meta.ms = playMs = 0; saveMeta(); paid = res;
  if (S) { S.rep = true; const r = load('ember.run', null); if (r) { r.rep = true; store('ember.run', r); } } return res;
}
const roadUI = () => { const step = min(STEPS, floor(meta.road / PER)), h = step >= STEPS ? '<span>Road complete</span>' : `<span>${ZONES[floor(step / 10)]}, step ${step + 1}</span>` + [0, 1, 2].map((i) => `<i${i < meta.road % PER ? ' class="f"' : ''}></i>`).join(''); document.querySelectorAll('[data-road]').forEach((e) => { e.innerHTML = h; }); };
let set = {}; const readSet = () => { set = LIVE ? NA.settings : { sound: meta.sound, music: meta.music, haptics: meta.haptics !== false }; };
const buzz = (ms) => { if (LIVE) NA.haptic(ms > 150 ? 'fail' : ms > 60 ? 'heavy' : ms > 25 ? 'medium' : 'light'); else if (set.haptics) try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
let adOn = false; async function ad(p) { if (adOn) return false; adOn = true; if (LIVE) A.pause(); let ok = false; try { ok = await NA.rewarded(p); } catch (e) { } adOn = false; A.start(); return ok; }
const lobby = async (ask) => { report(false); if (ask) try { await NA.interstitial('between_runs'); } catch (e) { } location.href = 'index.html'; };

/* ---------- renderer ---------- */
const renderer = new T.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' });
let pixelRatio = min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, 1, 170); scene.fog = new T.Fog('#9cc4c0', 30, 74); scene.background = new T.Color();
const hemi = new T.HemisphereLight('#fff', '#4a5a40', 1), sun = new T.DirectionalLight('#fff', 2);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 26, bottom: -22, near: 5, far: 90 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .04;
const fireL = new T.PointLight('#ff9440', 0, 40, 1.1), lampL = new T.PointLight('#ffd9a0', 0, 16, 1.2); fireL.position.set(0, 3.4, 0);
scene.add(hemi, sun, sun.target, fireL, lampL);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 56 : 42; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const grassM = makeGrass(); scene.add(makeGround(), grassM);

/* instanced props: every kind is refilled with whatever stands near the player */
const KINDS = ['pine', 'pine2', 'round', 'dead', 'stump', 'rock', 'tuft', 'flower', 'shroom', 'coalrock', 'bush', 'berries', 'crate', 'van'];
const SWAY = ['pine', 'pine2', 'round', 'bush', 'berries'], inst = {}, lines = [];
for (const k of KINDS) {
  const low = k === 'tuft' || k === 'flower', leaf = SWAY.includes(k), m = new T.InstancedMesh(G[k], low ? LOW : leaf ? LEAF : PROP, k === 'tuft' ? 420 : 220);
  for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, new T.Color('#fff')); m.count = 0; m.frustumCulled = false; m.castShadow = !low; scene.add(m); inst[k] = m; if (low) continue;
  const o = new T.InstancedMesh(G[k], leaf ? OUTL : OUTP, 1); o.instanceMatrix = m.instanceMatrix; o.count = 0; o.frustumCulled = false; scene.add(o); m.userData.line = o; lines.push(o); // the ink outline shares the same places
}
const inst2 = (g, n, mat = MAT) => { const m = new T.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
const ITEM = ['log', 'scrap', 'coal', 'meat', 'gem'], itemM = {}; for (const k of ITEM) { itemM[k] = inst2(G[k], 160); itemM[k].castShadow = true; }
const tm = new T.Matrix4(), tq = new T.Quaternion(), te = new T.Euler(), tp = new T.Vector3(), ts = new T.Vector3(), tc = new T.Color();
const setI = (m, i, x, y, z, rx, ry, rz, s, sy = s) => m.setMatrixAt(i, tm.compose(tp.set(x, y, z), tq.setFromEuler(te.set(rx, ry, rz)), ts.set(s, sy, s)));

const falling = []; // felled trees topple away from the axe before they burst into logs
/* particles */
const PN = 260, parts = [], partM = inst2(new T.SphereGeometry(.62, 7, 5), PN, new T.MeshBasicMaterial()); partM.count = PN; for (let i = 0; i < PN; i++) partM.setColorAt(i, tc.set('#fff'));
function puff(n, x, y, z, color, o = {}) {
  for (let i = 0; i < n; i++) { if (parts.length >= PN) parts.shift(); const a = random() * 6.283, v = (o.v || 3) * (.4 + random()); parts.push({ x, y, z, vx: cos(a) * v, vz: sin(a) * v, vy: (o.up ?? 4) * (.5 + random()), g: o.g ?? 12, t: 0, life: (o.life || .6) * (.6 + random() * .8), s: (o.s || .16) * (.6 + random() * .8), c: Array.isArray(color) ? color[random() * color.length | 0] : color }); }
}

/* the mist wall: the shader fades the forest out, these soft banks drift along the edge */
const MISTN = 120, mistMat = new T.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: .55 }), mist = inst2(new T.PlaneGeometry(2, 2), MISTN, mistMat); mist.count = MISTN; mist.renderOrder = 6;

/* camp */
const camp = new T.Group(); scene.add(camp); camp.add(mesh(G.firebase));
const flame = makeFlame(), halo = makeHalo('#ff8a3c'); flame.position.set(0, .1, .15); halo.position.set(0, 1.8, 0); camp.add(flame, halo);
const edge = new T.Mesh(new T.RingGeometry(.985, 1, 90), new T.MeshBasicMaterial({ color: '#ffb45a', transparent: true, opacity: 0, depthWrite: false })); edge.rotation.x = -PI / 2; edge.position.y = .07; scene.add(edge);
const tent = at(mesh(G.tent), -4.7, 0, -3.6); tent.rotation.y = .75; const bench = at(mesh(G.bench), 4.6, 0, -3); bench.rotation.y = -.55; camp.add(tent, bench);
const garden = at(group(mesh(G.plot)), -5.4, 0, 2.4), fence = new T.Group(), tower = at(mesh(G.tower), 5.6, 0, 2.9); garden.rotation.y = 1.3; camp.add(garden, fence, tower);
for (let i = 0; i < 6; i++) garden.add(at(mesh(G.carrot), -.8 + (i % 3) * .8, .1, i < 3 ? -.4 : .4));
for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI; if (i % 11 === 5) continue; const s = at(mesh(G.spike), sin(a) * 8.6, 0, cos(a) * 8.6); s.rotation.y = a; fence.add(s); }
const pile = { log: at(new T.Group(), 2.6, 0, 3.6), scrap: at(new T.Group(), -2.4, 0, 4) }; camp.add(pile.log, pile.scrap);
for (let i = 0; i < 15; i++) { const r = i < 6 ? 0 : i < 11 ? 1 : 2, c = i - [0, 6, 11][r]; pile.log.add(at(mesh(G.log), 0, r * .36, (c - [2.5, 2, 1.5][r]) * .42)); }
for (let i = 0; i < 9; i++) { const s = at(mesh(G.scrap), (i % 3 - 1) * .65, floor(i / 5) * .25, (floor(i / 3) - 1) * .6); s.rotation.y = i * 1.3; pile.scrap.add(s); }

/* actors */
let fox = makeHero(meta.hero); scene.add(fox); const wear = (id) => { const o = fox; fox = makeHero(id); fox.position.copy(o.position); fox.rotation.copy(o.rotation); scene.remove(o); scene.add(fox); }; const gn = makeGnarl(); scene.add(gn); gn.scale.setScalar(1.15);
const cubs = CUBS.map((c, i) => { const m = makeCub(i), cage = mesh(G.cage); scene.add(m, cage); return { i, m, cage, x: 0, z: 0, tx: 0, tz: 0, t: 0 }; });
const flashM = new T.Mesh(new T.RingGeometry(.86, 1, 48), new T.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, depthWrite: false })); flashM.rotation.x = -PI / 2; flashM.position.y = .3; scene.add(flashM);
const ringM = new T.Mesh(new T.RingGeometry(1, 1.22, 40, 1, 0, 6.28), new T.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .95, depthTest: false })); ringM.rotation.x = -PI / 2; ringM.renderOrder = 5; ringM.visible = false; scene.add(ringM);
const flies = inst2(new T.SphereGeometry(.05, 5, 4), 46, new T.MeshBasicMaterial({ color: '#ffe59a', fog: false })); flies.count = 46;
const rain = inst2(new T.BoxGeometry(.03, .9, .03), 220, new T.MeshBasicMaterial({ color: '#a9d2ff', transparent: true, opacity: .5 }));

/* ---------- run state ---------- */
let S = null, mode = 'title', nodes = [], grid = new Map(), items = [], foes = [], shots = [], chests = [], scan = 0, shake = 0, ringR = RING[0], flash = 0, dayK = 1, clock = 0;
let freeze = 0, bolt = 0, boltAt = 0;
let L = null; // The fox's live values, rebuilt on load
const gnarl = { x: 0, z: 0, st: 'tree', t: 0, dir: 1, pose: 1, ry: 0, walk: 0 };
const lvl = (id) => S.up[id] || 0, perk = (id) => S.perk[id] || 0, hero = (id) => S.hero === id;
const cap = () => [10, 16, 24, 36][lvl('sack')] + perk('pockets') * 4, maxHp = () => 100 + lvl('coat') * 25 + perk('fur') * 20;
const dmg = () => [10, 15, 20, 30][lvl('axe')] * (1 + perk('arm') * .25), speed = () => 7 * (1 + lvl('boots') * .08 + perk('legs') * .07 + (hero('runner') ? .12 : 0));
const flashCd = () => [14, 11, 9, 7][lvl('lantern')] * Math.pow(.8, perk('flash')), isNight = () => S.t >= DAY, load_ = () => S.sack.length;
const fireR = () => S.fuel <= 0 ? 0 : LIGHT[S.fire - 1] * (.45 + .55 * min(1, S.fuel / 60));
const storm = () => S.cycle % 5 === 4, raid = () => S.cycle >= 2 && S.cycle % 3 === 2, homeCubs = () => S.cubs.filter((c) => c === 2).length;

function newRun() {
  paid = null;  S = { v: 1, seed: (random() * 1e9) | 0, cycle: 0, nights: 0, t: 6, hp: 100, food: 85, fuel: 45, fire: 1, xp: 0, stock: { log: 0, scrap: 0, coal: 0, meat: 1 }, sack: [], up: {}, perk: {}, cubs: [0, 0, 0, 0], hero: meta.hero, revived: false, won: false, gems: 0, tut: 0, chopped: 0 };
  if (hero('lumber')) S.up.axe = 1; if (hero('scout')) { S.up.lantern = 1; S.up.sack = 1; }
  if (!meta.ftue) { S.ft = 1; S.xp = 5; S.t = 16; ftWalk = 0; ftTree = null; } meta.runs++; saveMeta(); begin();
}
const save = () => store('ember.run', S && { ...S, sack: [], cubs: S.cubs.map((c) => c === 1 ? 0 : c) });
function begin() {
  if (meta.ftue) delete S.ft; // the guide was finished after this morning was saved
  build(S.seed); items = []; foes = []; shots = []; parts.length = 0; falling.forEach((f) => scene.remove(f.h)); falling.length = 0; ringR = RING[S.fire - 1];
  wear(S.hero); L = { x: 0, z: 3.2, ry: 0, vx: 0, vz: 0, walk: 0, swing: 0, hitAt: 0, target: null, kx: 0, kz: 0, inv: 0, cd: 0, hold: 0, held: null, dep: 0, act: 0 };
  scatter(true); if (S.cycle === 0) for (const [x, z] of [[3.5, 7.5], [-4.5, 8.2], [1, 10.5]]) drop('log', 1, x, z, true);
  plantGnarl(); syncCamp(); mode = 'play'; show(null); $('ehud').classList.add('on'); A.start(); ftT = 0; S.ft || banner(S.cycle ? `Day ${S.nights + 1}` : 'Keep the fire alive', S.cycle ? '' : 'Something in this forest fears the light'); hud();
}

/* ---------- world ---------- */
let rnd = random; const mul = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const key = (x, z) => floor(x / 5) * 1000 + floor(z / 5), addNode = (n) => { nodes.push(n); const k = key(n.x, n.z); grid.has(k) ? grid.get(k).push(n) : grid.set(k, [n]); return n; };
const near = (x, z, f, r = 1) => { const a = floor(x / 5), b = floor(z / 5); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const c = grid.get((a + i) * 1000 + b + j); if (c) for (const n of c) f(n); } };
const HARD = { pine: .62, pine2: .62, round: .6, dead: .65, rock: .8, coalrock: .95, crate: .75, van: 1.6 };
function build(seed) {
  rnd = mul(seed); nodes = []; grid = new Map(); chests = []; const clear = [[1, -13, 4.5], [1, -20, 5]], polar = (r0, r1) => { const a = rnd() * 2 * PI, r = lerp(r0, r1, rnd()); return [sin(a) * r, cos(a) * r]; };
  cubs.forEach((c, i) => { const [x, z] = i ? polar(RING[i] + 5, RING[i + 1] - 6) : polar(30, 35); c.x = c.hx = x; c.z = c.hz = z; clear.push([x, z, 5.5]); });
  const spot = (r0, r1, r) => { for (let k = 0; k < 30; k++) { const [x, z] = polar(r0, r1); if (clear.every((c) => hypot(c[0] - x, c[1] - z) > c[2] + r)) { clear.push([x, z, r]); return [x, z]; } } return polar(r0, r1); };
  RING.forEach((R, i) => {
    const r0 = i ? RING[i - 1] : 12, put = (type, n, r, hp) => { for (let k = 0; k < n; k++) { const [x, z] = spot(r0 + 2, R - 3, r); addNode({ type, x, z, s: 1, ry: rnd() * 6.28, hp, full: hp, back: 0 }); } };
    for (let k = 0; k < 2 + i; k++) { const [x, z] = spot(r0 + 3, R - 4, 2.4), gold = i > 0 && k === 0; const m = mesh(gold ? G.gchest : G.chest), lid = at(mesh(gold ? G.glid : G.lid), 0, gold ? .7 : .62, -.4); m.add(lid); m.position.set(x, 0, z); m.rotation.y = rnd() * 6.28; chests.push({ x, z, gold, m, lid, open: 0, back: 0 }); }
    put('van', i ? 1 + (i >> 1) : 1, 3, 60); put('crate', 5 + i * 3, 1.4, 20); put('bush', 5 + i * 3, 1.4, 0); if (i) put('coalrock', 3 + i * 2, 1.6, 40);
  });
  for (let gx = -29; gx <= 29; gx++) for (let gz = -29; gz <= 29; gz++) {
    const x = (gx + rnd() * .75) * 4.1, z = (gz + rnd() * .75) * 4.1, r = hypot(x, z), q = rnd(), n = sin(x * .09 + seed) * cos(z * .08) + sin((x + z) * .05);
    if (r < 11 || r > 121 || trail(x, z) < 1.5 || clear.some((c) => hypot(c[0] - x, c[1] - z) < c[2])) continue;
    if (q > .68 + n * .16) { addNode({ type: q > .93 ? 'rock' : ['tuft', 'flower', 'tuft', 'shroom'][rnd() * 4 | 0], x, z, s: .8 + rnd() * .5, ry: rnd() * 6.28, hp: 0, full: 0 }); continue; }
    const type = q < .05 + r * .0007 ? 'dead' : n > .75 ? 'round' : rnd() > .5 ? 'pine' : 'pine2'; addNode({ type, x, z, s: type === 'dead' ? 1.15 : .85 + rnd() * .5, ry: rnd() * 6.28, hp: 30, full: 30, back: 0, shake: 0 });
    for (let k = 0; k < 2; k++) addNode({ type: 'tuft', x: x + rnd() * 4 - 2, z: z + rnd() * 4 - 2, s: .7 + rnd() * .7, ry: rnd() * 6, hp: 0, full: 0 });
  }
  old.forEach((m) => scene.remove(m)); old = chests.map((c) => (scene.add(c.m), c.m)); scan = 0;
}
let old = [];
const TREE = { pine: 1, pine2: 1, round: 1, dead: 1 };
function scatter(first) { // loose finds, topped up each dawn
  const R = RING[S.fire - 1]; for (let i = 0; i < (first ? 9 : 5) + S.fire * 2; i++) { const a = random() * 6.28, r = lerp(13, R - 3, random()); drop(random() < .62 ? 'scrap' : random() < .5 ? 'meat' : 'log', 1, sin(a) * r, cos(a) * r, true); }
  while (items.length > 150) items.shift();
}
function drop(kind, n, x, z, still) { for (let i = 0; i < n; i++) { const a = random() * 6.28, v = still ? 0 : 2 + random() * 2.5; items.push({ kind, x, z, y: still ? 0 : .8, vx: sin(a) * v, vz: cos(a) * v, vy: still ? 0 : 5 + random() * 2, ry: random() * 6, wait: still ? 0 : .45, fly: 0 }); } }
function plantGnarl() {
  for (let k = 0; k < 40; k++) { const a = random() * 6.28, r = lerp(15, RING[S.fire - 1] - 3, random()), x = sin(a) * r, z = cos(a) * r; if (hypot(x - L.x, z - L.z) < 13) continue; let ok = true; near(x, z, (n) => { if (HARD[n.type] && hypot(n.x - x, n.z - z) < 2.2) ok = false; }); if (ok || k === 39) { Object.assign(gnarl, { x, z, st: 'tree', t: 0, pose: 1, ry: random() * 6.28 }); break; } }
}
function syncCamp() { garden.visible = lvl('garden') > 0; garden.children.forEach((c, i) => { if (i) c.visible = i <= lvl('garden') * 2; }); fence.visible = lvl('fence') > 0; fence.scale.y = .7 + lvl('fence') * .25; tower.visible = lvl('tower') > 0; pile.log.children.forEach((c, i) => c.visible = i < ceil(S.stock.log / 3)); pile.scrap.children.forEach((c, i) => c.visible = i < ceil(S.stock.scrap / 3)); }

/* ---------- foes ---------- */
const FOE = { wolf: [makeWolf, 34, 8, 6.1, 1], bear: [makeBear, 120, 20, 5.1, 1.7], rabbit: [makeRabbit, 8, 0, 6.4, .5], soaker: [makeSoaker, 34, 6, 2.7, 1], pilfer: [makePilfer, 16, 0, 8.6, .7], mawl: [makeMawl, 52, 15, 4.7, 1.1], hush: [makeHush, 44, 22, 5.8, .7], hog: [makeHog, 230, 26, 3.7, 2] };
const LOOT = { rabbit: [['meat', 1, 1]], wolf: [['meat', 1, .5], ['scrap', 1, .35]], bear: [['meat', 2, 1], ['scrap', 3, 1], ['gem', 1, 1]], soaker: [['scrap', 2, 1], ['gem', 1, .2]], pilfer: [['scrap', 2, 1], ['gem', 1, .3]], mawl: [['coal', 2, 1], ['meat', 2, 1], ['gem', 1, .3]], hush: [['gem', 2, 1]], hog: [['meat', 3, 1], ['scrap', 8, 1], ['log', 5, 1], ['gem', 5, 1]] };
const sign_ = (g, c) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .6, depthWrite: false, fog: false })); m.rotation.x = -PI / 2; m.position.y = .09; m.renderOrder = 2; m.visible = false; return m; };
function spawn(type, x, z, o = {}) { const [make, hp, d, sp, r] = FOE[type], m = make(); scene.add(m); if (type === 'mawl') m.add(m.userData.sign = sign_(new T.RingGeometry(2.05, 2.4, 40), '#ff6a3c')); if (type === 'hog') { m.add(m.userData.sign = sign_(new T.PlaneGeometry(2.6, 16), '#e2492a')); m.userData.sign.position.z = 9; } const h = hp * (type === 'rabbit' ? 1 : 1 + S.cycle * .035); foes.push({ type, m, x, z, hx: x, hz: z, hp: h, full: h, d, sp, r, ry: random() * 6, t: random() * 2, cd: 0, stun: 0, walk: 0, hit: 0, ...o }); }
function kill(f) { f.dead = true; freeze = .045; A.sfx.poof(f.x - L.x, f.z - L.z); scene.remove(f.m); puff(12, f.x, .8, f.z, ['#fff1d6', '#c9b7a0'], { v: 4 }); for (const [k, n, p] of LOOT[f.type]) if (random() < p) drop(k, n, f.x, f.z); if (f.loot) for (const k of f.loot) drop(k, 1, f.x, f.z);
  if (f.type === 'hog') { shake = .6; buzz(120); A.sfx.level(); puff(40, f.x, 1.5, f.z, ['#c9b48a', '#5d7a3e', '#fff1d6'], { v: 7, up: 9, s: .24 }); banner('Bramblehog is down!', 'Grab the loot'); setTimeout(() => mode === 'play' && perkPick('Boss beaten', 'Pick a bonus'), 1900); } }
/* the first time a creature comes close, the game names it and says how to beat it */
function meet(id) { if (meta.seen[id] || S.ft && id !== 'gnarl') return; const b = BOOK.find((q) => q.id === id); if (!b) return; meta.seen[id] = 1; saveMeta(); if (!S.ft) { banner(b.name, b.tip, 4.6); freeze = .3; } }
function prowl() { // one new kind of trouble a day, so every night has something to learn
  const c = S.cycle, night = isNight(), fr = hypot(L.x, L.z), n = (t) => foes.filter((f) => f.type === t).length, R = RING[S.fire - 1] - 3;
  const put = (t, dist, lo) => { for (let k = 0; k < 12; k++) { const a = random() * 6.28, x = L.x + sin(a) * dist, z = L.z + cos(a) * dist, r = hypot(x, z); if (r > lo && r < R) { spawn(t, x, z); return foes[foes.length - 1]; } } };
  if (c >= 1 && !night && S.t > 8 && S.thief !== c && S.sack.length > 3 && fr > 12 && put('pilfer', 17, 12)) { S.thief = c; A.sfx.caw(); }
  if (c >= 2 && fr > 15 && n('mawl') < (c > 6 ? 2 : 1) && random() < .1) put('mawl', 14, 14);
  if (c >= 1 && night && S.t > DAY + 5 && S.t < CYCLE - 8 && n('hush') < 1 + floor(c / 5) && random() < .3) { const f = put('hush', 14, fireR() + 3); if (f) A.sfx.hush(f.x - L.x, f.z - L.z); }
  if (c >= 3 && c % 4 === 3 && night && S.t > DAY + 3 && S.hog !== c) { const f = put('hog', 19, fireR() + 2) || put('hog', 13, 10); if (f) { S.hog = c; A.sfx.charge(); meta.seen.hog ? banner('Bramblehog is here', 'Lure its charge into a tree') : meet('hog'); } }
}
function wake() { if (S.ft) return; // guards by dens and chests, rabbits near the player
  cubs.forEach((c, i) => { if (S.cubs[i] || c.guard || hypot(c.hx - L.x, c.hz - L.z) > 40) return; c.guard = true; const n = [1, 2, 3, 2][i]; for (let k = 0; k < n; k++) spawn(i > 2 && !k || i === 3 ? 'bear' : 'wolf', c.hx + sin(k * 2.4) * 3, c.hz + cos(k * 2.4) * 3, { guard: i }); });
  if (foes.filter((f) => f.type === 'rabbit').length < 2 && random() < .3) { const a = random() * 6.28, x = L.x + sin(a) * 20, z = L.z + cos(a) * 20, r = hypot(x, z); if (r > 12 && r < RING[S.fire - 1] - 2) spawn('rabbit', x, z); }
  if (S.fire > 1 && foes.filter((f) => f.type === 'wolf' || f.type === 'bear').length < 1 + S.fire && random() < .3) { const a = random() * 6.28, x = L.x + sin(a) * 24, z = L.z + cos(a) * 24, r = hypot(x, z); if (r > 25 && r < RING[S.fire - 1] - 3) spawn(r > 60 && random() < .3 ? 'bear' : 'wolf', x, z); }
  prowl(); for (const f of foes) if (f.guard === undefined && f.type !== 'soaker' && f.type !== 'hog' && hypot(f.x - L.x, f.z - L.z) > 46) { f.dead = true; scene.remove(f.m); }
}
const solve = (o, r) => near(o.x, o.z, (n) => { const h = HARD[n.type]; if (!h || n.hp <= 0 && n.full) return; const dx = o.x - n.x, dz = o.z - n.z, d = hypot(dx, dz), m = h * n.s + r; if (d < m && d > .001) { o.x = n.x + dx / d * m; o.z = n.z + dz / d * m; } });
const turn = (o, x, z, k) => { let d = atan2(x, z) - o.ry; d = atan2(sin(d), cos(d)); o.ry += d * min(1, k); };
function updFoe(f, dt) {
  f.cd -= dt; f.t -= dt; f.hit = max(0, f.hit - dt); let vx = 0, vz = 0; const dx = L.x - f.x, dz = L.z - f.z, d = hypot(dx, dz) || 1, r = hypot(f.x, f.z);
  if (d < 12 && !f.under) meet(f.type);
  if (f.stun > 0) { f.stun -= dt; }
  else if (BRAIN[f.type]) { [vx, vz] = BRAIN[f.type](f, dt, dx, dz, d, r); if (f.dead) return; }
  else if (f.type === 'rabbit') { if (d < 5.5) { f.t = .5; f.ang = atan2(-dx, -dz) + sin(clock * 3 + f.hx) * .5; f.go = 1; } else if (f.t < 0) { f.t = .6 + random() * 2; f.go = random() < .5 ? .4 : 0; f.ang = random() * 6.28; } vx = sin(f.ang || 0) * f.sp * (f.go || 0); vz = cos(f.ang || 0) * f.sp * (f.go || 0); if (r < 9) { vx = f.x / r * 5; vz = f.z / r * 5; } }
  else if (f.type === 'soaker') {
    let sp = f.sp; if (lvl('fence') && r < 9.6 && r > 7.4) { sp *= .35; hurtFoe(f, lvl('fence') * 7 * dt, true); }
    if (r > 6.2) { vx = -f.x / r * sp; vz = -f.z / r * sp; } else { turn(f, -f.x, -f.z, dt * 8); if (f.cd < 0) { f.cd = 2.6; shots.push({ x: f.x, y: 1.1, z: f.z, tx: 0, tz: 0, t: 0, dur: .7, kind: 'water' }); A.sfx.splash(f.x - L.x, f.z - L.z); } }
    if (d < 1.7 && f.cd < 0) { f.cd = 1.6; hurt(f.d, f); }
  } else {
    const lim = f.guard === undefined ? 24 : 15, lit = isNight() && r < fireR() + 1; f.ang_ = f.ang_ ? d < 15 : d < 9.5;
    if (f.ang_ && hypot(f.x - f.hx, f.z - f.hz) < lim && !lit && mode === 'play') { if (!f.told) { f.told = true; A.sfx.growl(dx * -1, dz * -1); } if (d > f.r + .9) { vx = dx / d * f.sp; vz = dz / d * f.sp; } else { turn(f, dx, dz, dt * 10); if (f.cd < 0) { f.cd = 1.25; f.lunge = .25; A.sfx.bite(); hurt(f.d, f); } } }
    else { f.told = false; const hx = f.hx - f.x, hz = f.hz - f.z, h = hypot(hx, hz); if (h > 2.5) { vx = hx / h * f.sp * .5; vz = hz / h * f.sp * .5; } if (lit) { vx = f.x / r * f.sp; vz = f.z / r * f.sp; } }
  }
  f.x += vx * dt; f.z += vz * dt; if (f.kx) { f.x += f.kx * dt; f.z += f.kz * dt; f.kx *= 1 - dt * 7; f.kz *= 1 - dt * 7; }
  if (f.type !== 'pilfer' && !f.under && f.st !== 'run') solve(f, f.r * .4); const R = RING[S.fire - 1] - 1, rr = hypot(f.x, f.z); if (rr > R && f.guard === undefined) { f.x *= R / rr; f.z *= R / rr; }
  const sp = hypot(vx, vz); if (sp > .1) { f.st === 'run' || turn(f, vx, vz, dt * 9); f.walk += dt * sp * 2.2; } f.lunge = max(0, (f.lunge || 0) - dt);
  f.m.position.set(f.x + sin(f.ry) * (f.lunge || 0) * 3, f.type === 'rabbit' || f.type === 'soaker' ? abs(sin(f.walk * .5)) * .45 : 0, f.z + cos(f.ry) * (f.lunge || 0) * 3); f.m.rotation.y = f.ry; f.m.rotation.z = f.stun > 0 ? sin(clock * 30) * .08 : 0; f.m.scale.setScalar(1 + f.hit * 1.2); f.m.userData.L.forEach((l, i) => l.rotation.x = sin(f.walk + (i % 3 ? PI : 0)) * (f.type === 'hog' ? .4 : .6)); POSE[f.type] && POSE[f.type](f, f.m.userData, dt);
}
/* How the special monsters think. Each returns the speed it wants to move at. */
const BRAIN = {
  pilfer(f, dt, dx, dz, d, r) { // dives at the sack, grabs a few things, runs for the trees
    if (!f.loot) { if (!S.sack.length || isNight()) { f.loot = []; f.t = 5; } else if (d < 1.3) { f.loot = S.sack.splice(-min(5, S.sack.length)); f.t = 13; A.sfx.caw(); A.sfx.no(); buzz(50); shake = .15; say(`Pilfer took ${f.loot.length} things. Chase it!`); puff(10, L.x, 1.4, L.z, PLUME, { v: 4 }); hud(); } return [dx / d * f.sp, dz / d * f.sp]; }
    if (f.t < 0) { f.dead = true; scene.remove(f.m); puff(10, f.x, 1.4, f.z, PLUME, { v: 3 }); return [0, 0]; }
    const wob = sin(clock * 2.2) * .9, a = atan2(-dx, -dz) + wob, R = RING[S.fire - 1] - 3; let vx = sin(a), vz = cos(a); if (r > R) { vx = -f.x / r + vz * .8; vz = -f.z / r - vx * .8; } const v = 5.7; return [vx * v, vz * v];
  },
  mawl(f, dt, dx, dz, d, r) { // a ridge of earth follows the hero, then the ground opens
    const safe = max(11, fireR() + 1); f.st = f.st || 'dig'; f.under = f.st === 'dig' || f.st === 'warn';
    if (f.st === 'dig') { if (r < safe) return [f.x / r * f.sp, f.z / r * f.sp]; if ((f.snd = (f.snd || 0) - dt) < 0) { f.snd = .55; A.sfx.dig(-dx, -dz); puff(3, f.x, .4, f.z, SOIL, { v: 1.6, up: 3 }); } if (d < 1.5 && f.cd < 0) { f.st = 'warn'; f.t = .8; meet('mawl'); A.sfx.growl(-dx, -dz); return [0, 0]; } if (hypot(L.x, L.z) < safe - 1) return [0, 0]; const v = d > 24 ? 0 : f.sp; return [dx / d * v, dz / d * v]; }
    if (f.st === 'warn') { if (random() < dt * 30) puff(1, f.x + random() * 3 - 1.5, .2, f.z + random() * 3 - 1.5, SOIL, { v: 1, up: 4 }); if (f.t < 0) { f.st = 'up'; f.t = 2.3; f.under = false; A.sfx.burst(-dx, -dz); shake = .3; puff(26, f.x, .4, f.z, SOIL, { v: 5, up: 9, s: .26 }); if (d < 2.4) hurt(f.d, f); } return [0, 0]; }
    if (f.st === 'up') { turn(f, dx, dz, dt * 5); if (f.t < 0) { f.st = 'dig'; f.cd = 2.4; puff(12, f.x, .3, f.z, SOIL, { v: 3 }); } } return [0, 0];
  },
  hush(f, dt, dx, dz, d, r) { // frozen while the hero looks at it
    const look = -(sin(L.ry) * dx + cos(L.ry) * dz) / d; f.seen = look > .45 && d < 20; if (f.seen) { f.still = (f.still || 0) + dt; return [0, 0]; } if (f.still > .4 || !f.still) { f.still = .01; A.sfx.hush(-dx, -dz); }
    if (d < 1.7 && mode === 'play' && L.inv <= 0) { hurt(f.d, f); A.sfx.hush(); puff(16, f.x, 1.6, f.z, ['#e9e4cf', '#a8a690'], { v: 3, g: -1 }); const a = random() * 6.28, q = min(RING[S.fire - 1] - 3, 20); f.x = L.x + sin(a) * 15; f.z = L.z + cos(a) * 15; const k = hypot(f.x, f.z); if (k > q) { f.x *= q / k; f.z *= q / k; } return [0, 0]; }
    const R = fireR() + 1.3, lr = hypot(L.x, L.z); if (r < R) return [f.x / r * 7, f.z / r * 7]; if (lr < R - 1 && r < R + 2.5) return [0, 0]; const v = min(7.4, f.sp + S.cycle * .06); return [dx / d * v, dz / d * v];
  },
  hog(f, dt, dx, dz, d, r) { // walk, aim, run in a straight line, crash
    f.st = f.st || 'stalk'; const R = RING[S.fire - 1] - 1.5, daze = (t) => { f.st = 'stalk'; f.stun = t; f.cd = 1.2; shake = .55; buzz(70); A.sfx.fall(-dx, -dz); float('Dazed!', f.x, 4, f.z, 'good'); };
    if (f.st === 'stalk') { if (d < 14 && f.cd < 0) { f.st = 'aim'; f.t = 1.05; A.sfx.charge(-dx, -dz); return [0, 0]; } if (d < 4) { turn(f, dx, dz, dt * 4); return [0, 0]; } return [dx / d * f.sp, dz / d * f.sp]; }
    if (f.st === 'aim') { if (f.t > .4) turn(f, dx, dz, dt * 7); if (random() < dt * 20) puff(1, f.x - sin(f.ry) * 1.5, .2, f.z - cos(f.ry) * 1.5, SOIL, { v: 2 }); if (f.t < 0) { f.st = 'run'; f.t = 1.15; } return [0, 0]; }
    let hit = null; near(f.x + sin(f.ry) * 1.6, f.z + cos(f.ry) * 1.6, (n) => { if (HARD[n.type] && n.type !== 'crate' && (!n.full || n.hp > 0) && hypot(n.x - f.x - sin(f.ry) * 1.6, n.z - f.z - cos(f.ry) * 1.6) < 1.35) hit = n; });
    if (hit) { if (TREE[hit.type]) fell(hit, f.ry); daze(3.4); return [0, 0]; } if (r > R) { daze(1.6); return [0, 0]; }
    if (r < 2.8 && S.fuel > 0) { S.fuel = max(0, S.fuel - 12); puff(40, 0, 1.4, 0, ['#ff9a2e', '#ffe27a', '#ff5a1f'], { v: 7, up: 8 }); A.sfx.sizzle(); hurtFoe(f, 20); if (!f.dead) { daze(2.6); f.x = f.x / (r || 1) * 3.4; f.z = f.z / (r || 1) * 3.4; } return [0, 0]; }
    if (d < 2.1) hurt(f.d, f); if (random() < dt * 40) puff(1, f.x, .3, f.z, SOIL, { v: 2, up: 3 }); if (f.t < 0) { f.st = 'stalk'; f.cd = 1.5; } return [sin(f.ry) * 15, cos(f.ry) * 15];
  },
};
const PLUME = ['#1b1a22', '#3f3b4a'], SOIL = ['#4d3527', '#7a5a3c', '#93704a'];
const POSE = {
  pilfer(f, u) { const w = sin(clock * (f.stun > 0 ? 4 : 17)) * .75; u.W[0].rotation.z = -w; u.W[1].rotation.z = w; f.m.position.y = f.stun > 0 ? 0 : 1 + sin(clock * 5) * .22; f.m.rotation.x = .25; u.loot.visible = !!(f.loot && f.loot.length); },
  mawl(f, u, dt) { const up = f.st === 'up' ? 0 : -3.4; u.up.position.y = lerp(u.up.position.y || (f.up0 ? 0 : -3.4), up, min(1, dt * (up ? 7 : 16))); f.up0 = 1; u.up.rotation.z = sin(clock * 5) * .1; u.up.rotation.x = sin(clock * 3.3) * .12; const k = f.st === 'warn' ? 1 + sin(clock * 50) * .07 : 1; u.mound.scale.set(k, f.st === 'up' ? .7 : k, k); u.sign.visible = f.st === 'warn'; u.sign.material.opacity = .5 + sin(clock * 26) * .35; },
  hush(f, u) { f.m.position.y = f.seen ? 0 : .12 + sin(clock * 3) * .08; u.head.rotation.z = f.seen ? .32 : sin(clock * 2) * .1; u.body.rotation.x = f.seen ? 0 : .16; },
  hog(f, u) { u.sign.visible = f.st === 'aim'; u.sign.material.opacity = .22 + .2 * abs(sin(clock * 9)); if (f.st === 'aim') f.m.rotation.x = -.05 + sin(clock * 22) * .025; else f.m.rotation.x = f.stun > 0 ? .08 : 0; },
};

function hurtFoe(f, d, quiet) { if (f.type === 'hog' && f.stun > 0) d *= 2; f.hp -= d; if (!quiet) { f.hit = .16; puff(5, f.x, .9, f.z, '#fff', { v: 3 }); float(round(d), f.x, 1.8, f.z); } if (f.hp <= 0 && !f.dead) kill(f); }
function hurt(d, from) {
  if (L.inv > 0 || mode !== 'play') return; S.hp -= d; L.inv = .5; shake = .35; A.sfx.hurt(); buzz(60); $('hurt').classList.remove('go'); void $('hurt').offsetWidth; $('hurt').classList.add('go'); puff(8, L.x, 1.2, L.z, '#ff6a5a'); float('-' + round(d), L.x, 2.6, L.z, 'bad');
  if (from) { const a = atan2(L.x - from.x, L.z - from.z); L.kx = sin(a) * 9; L.kz = cos(a) * 9; } if (S.hp <= 0) die();
}

/* Gnarl: a tree by day, a hunter by night. He can be scared off, never killed. */
function updGnarl(dt) {
  const g = gnarl, R = fireR(), dx = L.x - g.x, dz = L.z - g.z, d = hypot(dx, dz) || 1, lr = hypot(L.x, L.z), r = hypot(g.x, g.z) || 1, u = gn.userData; g.t -= dt; let sp = 0, vx = 0, vz = 0;
  const night = isNight(), fast = min(8.4, 5.2 + S.cycle * .11);
  if (g.st === 'tree') { if (night && S.t > DAY + 1.5) { g.st = 'rise'; g.t = 1.1; A.sfx.creak(-dx, -dz); if (d < 30) say('Gnarl is awake'); } else if (d < 2.6 && !night && !S.ft) { g.st = 'rise'; g.t = .55; g.day = 7; A.sfx.creak(); } }
  else if (g.st === 'rise') { g.pose = max(0, g.pose - dt * 2); g.t < 0 && (g.st = 'hunt', A.sfx.roar(-dx, -dz), shake = d < 14 ? .5 : .1, meet('gnarl'), g.day && float('That was not a tree!', g.x, 6, g.z, 'bad')); }
  else if (g.st === 'stun') { g.pose = 0; if (d < 16) { vx = -dx / d * 5.5; vz = -dz / d * 5.5; } if (g.t < 0) g.st = 'hunt'; }
  else if (g.st === 'rest') { if (g.t < 0) g.st = 'hunt'; }
  else if (g.st === 'sink') { g.pose = min(1, g.pose + dt * 2); if (g.t < 0) plantGnarl(); }
  else if (g.st === 'hunt') {
    g.pose = max(0, g.pose - dt * 3); if (g.day) { g.day -= dt; if (g.day <= 0) g.day = 0; }
    if (!night && !g.day) { g.st = 'sink'; g.t = .8; puff(16, g.x, .5, g.z, ['#6b4630', '#4a3a3d'], { v: 4 }); }
    else if (R > 0 && lr < R) { const a = atan2(g.x, g.z) + (S.ft ? 0 : g.dir * .5), tr = R + 2.2, tx = sin(a) * tr - g.x, tz = cos(a) * tr - g.z, m = hypot(tx, tz); if (random() < dt * .15) g.dir *= -1; if (night && S.cycle >= 6 && (g.thr = (g.thr ?? 5) - dt) < 0 && r < R + 5) { g.thr = max(4.5, 9 - S.cycle * .16); shots.push({ x: g.x, y: 4.5, z: g.z, tx: 0, tz: 0, t: 0, dur: 1, kind: 'earth' }); A.sfx.creak(-dx, -dz); if (!S.learned) { S.learned = true; banner('Gnarl is smothering the fire!', 'Go near him and flash your lantern'); } } vx = tx / m * min(fast * .6, m * 2); vz = tz / m * min(fast * .6, m * 2); }
    else { sp = g.day ? 6.1 : fast; vx = dx / d * sp; vz = dz / d * sp; if (R > 0 && r < R + 1.6 && (vx * g.x + vz * g.z) < 0) { let da = atan2(L.x, L.z) - atan2(g.x, g.z); da = atan2(sin(da), cos(da)); vx = cos(atan2(g.x, g.z)) * sign(da) * sp; vz = -sin(atan2(g.x, g.z)) * sign(da) * sp; } }
    if (d < 2.3 && (R <= 0 || lr > R - .5) && mode === 'play' && L.inv <= 0 && !S.ft) { A.sfx.roar(); hurt(34, g); g.st = 'rest'; g.t = 1.7; }
  }
  g.x += vx * dt; g.z += vz * dt; if (R > 0 && g.st !== 'tree' && g.st !== 'sink') { const q = hypot(g.x, g.z); if (q < R + 1) { g.x *= (R + 1) / q; g.z *= (R + 1) / q; } }
  const v = hypot(vx, vz); const g0 = floor(g.walk / PI); g.walk += dt * v * 1.1; if (floor(g.walk / PI) !== g0 && g.st !== 'tree') A.sfx.stomp(-dx, -dz); if (g.st !== 'tree') turn(g, g.st === 'stun' ? -dx : dx, g.st === 'stun' ? -dz : dz, dt * 6);
  treePose(gn, g.pose); gn.position.set(g.x, 0, g.z); gn.rotation.y = g.ry; u.L.rotation.x = sin(g.walk) * .55; u.R.rotation.x = -sin(g.walk) * .55; u.top.rotation.z = g.pose > .9 ? sin(clock * .9) * .018 : sin(g.walk) * .07; if (g.pose < .5) { u.arms[0].rotation.x += sin(g.walk) * .25 + (g.st === 'rest' ? .6 : 0); u.arms[1].rotation.x -= sin(g.walk) * .25; }
  g.d = d; g.danger = g.st === 'hunt' || g.st === 'rise' ? clamp(1 - (d - 4) / 20, 0, 1) : 0;
}
function flare() {
  if (mode !== 'play' || L.cd > 0) { A.sfx.no(); return; } L.cd = flashCd(); flash = 1; flashM.position.set(L.x, .3, L.z); A.sfx.flare(); buzz(30); const R = 10 + lvl('lantern');
  if (gnarl.d < R && gnarl.st !== 'tree' && gnarl.st !== 'sink') { gnarl.st = 'stun'; gnarl.t = 4.5; gnarl.day = gnarl.day ? .1 : 0; float('Hisss!', gnarl.x, 6, gnarl.z); A.sfx.creak(); }
  for (const f of foes) if (hypot(f.x - L.x, f.z - L.z) < R) { f.stun = f.type === 'hog' ? 1.2 : 2.6; if (f.type === 'mawl') { f.st = 'up'; f.t = 1; f.under = false; } if (f.type === 'hog') f.st = 'stalk'; } if (S.tut === 5) S.tut = 6;
}

/* ---------- player ---------- */
const stick = { on: false, id: null, x0: 0, y0: 0, x: 0, y: 0 }, keys = {};
function updFox(dt) {
  let ix = stick.x, iz = stick.y; if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1; if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1;
  const m = hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; } const mv = min(1, m), sp = speed(); L.mv = mv;
  L.vx = lerp(L.vx, ix * sp, min(1, dt * 12)); L.vz = lerp(L.vz, iz * sp, min(1, dt * 12)); L.x += (L.vx + L.kx) * dt; L.z += (L.vz + L.kz) * dt; L.kx *= 1 - min(1, dt * 7); L.kz *= 1 - min(1, dt * 7);
  solve(L, .38); const fr = hypot(L.x, L.z); if (fr < 1.9) { const k = 1.9 / (fr || 1); L.x = L.x * k || 1.9; L.z *= k; }
  const R = RING[S.fire - 1] - .6; if (fr > R) { L.x *= R / fr; L.z *= R / fr; if (clock > (L.told || 0)) { L.told = clock + 5; say('Grow the fire to push the mist back'); } }
  L.inv -= dt; const c0 = L.cd; L.cd -= dt; if (c0 > 0 && L.cd <= 0) A.sfx.ready(); L.hitAt -= dt; if (mv > .1) { turn(L, ix, iz, dt * 14); const s0 = floor(L.walk / PI); L.walk += dt * sp * mv * 1.7; if (floor(L.walk / PI) !== s0) A.sfx.step(fr < 7); }
  // what is in reach? foes first; trees and crates only when standing still
  let best = null, bd = 9; for (const f of foes) { if (f.under) continue; const d = hypot(f.x - L.x, f.z - L.z) - f.r * .5; if (d < 2.1 && d < bd) { bd = d; best = f; } }
  if (!best && mv < .2) near(L.x, L.z, (n) => { if (!(n.hp > 0)) return; const d = hypot(n.x - L.x, n.z - L.z) - HARD[n.type] * n.s; if (d < 1.25 && d < bd) { bd = d; best = n; } });
  L.target = best; if (best && L.hitAt <= 0) { L.hitAt = .42; L.swing = .3; L.struck = false; A.sfx.swing(); } if (best && mv < .2) turn(L, best.x - L.x, best.z - L.z, dt * 14);
  if (L.swing > 0) { L.swing -= dt; if (L.swing < .16 && !L.struck) { L.struck = true; if (best) strike(best); } }
  near(L.x, L.z, (n) => { if (n.type === 'bush' && !n.picked && hypot(n.x - L.x, n.z - L.z) < 1.8 && S.food < 96) { n.picked = 2; S.food = min(100, S.food + 9 * (hero('chef') ? 2 : 1)); A.sfx.eat(); float('+9 food', n.x, 1.6, n.z, 'good'); puff(6, n.x, 1, n.z, '#e8354f'); scan = 0; } });
  // hold still beside a chest or cage to open it
  let h = null; for (const c of chests) if (!c.open && hypot(c.x - L.x, c.z - L.z) < 2.1) h = c; cubs.forEach((c, i) => { if (!S.cubs[i] && hypot(c.hx - L.x, c.hz - L.z) < 2.7) h = c; });
  if (h !== L.held) { L.held = h; L.hold = 0; if (h && h.cage && foes.some((f) => f.guard === h.i)) say('Beat the guards first'); }
  if (h && !(h.cage && foes.some((f) => f.guard === h.i))) { L.hold += dt / (h.cage ? 2 : .8); if (L.hold >= 1) { L.held = null; L.hold = 0; h.cage ? free(h) : openChest(h); } }
  // body
  if (S.food > 50 && S.hp < maxHp()) S.hp = min(maxHp(), S.hp + dt * (fr < 7 && S.fuel > 0 ? 3.5 : .8)); S.food = max(0, S.food - (S.ft ? 0 : dt) * .45 * Math.pow(.85, perk('lean'))); if (S.food <= 0) { S.hp -= dt * 2.2; if (S.hp <= 0) die(); }
  const u = fox.userData, w = sin(L.walk) * .8 * mv, sw = L.swing > 0 ? sin((1 - L.swing / .3) * PI) : 0;
  fox.position.set(L.x, abs(sin(L.walk)) * .1 * mv, L.z); fox.rotation.y = L.ry; u.tail.rotation.set(-.1 - mv * .25, sin(L.walk) * .3 * mv + sin(clock * 1.7) * .12, 0); u.L.rotation.x = w; u.R.rotation.x = -w; u.A.rotation.x = -w; u.B.rotation.x = w * .7 - sw * 2.5 - .12; u.B.rotation.z = -.12; u.lamp.rotation.x = -u.A.rotation.x; u.body.rotation.x = mv * .1; u.head.rotation.z = sin(clock * 2) * .03; fox.visible = !(L.inv > 0 && sin(clock * 40) > .4);
  const k = .5 + .75 * load_() / cap(); u.sack.scale.setScalar(lerp(u.sack.scale.x, k, .15)); u.sack.position.z = -.4 - k * .28;
}
function strike(t) {
  const d = dmg(); if (t.m) { A.sfx.hit(); buzz(15); hurtFoe(t, d); const a = atan2(t.x - L.x, t.z - L.z), k = { bear: 3, hog: 0, mawl: 0, hush: 4 }[t.type] ?? 8; t.kx = sin(a) * k; t.kz = cos(a) * k; return; }
  t.hp -= d; t.shake = .3; buzz(10); const tree = TREE[t.type]; tree || t.type === 'crate' ? A.sfx.chop() : A.sfx.clang(); puff(6, lerp(L.x, t.x, .6), 1.2, lerp(L.z, t.z, .6), tree ? ['#e0b277', '#8a5a38'] : t.type === 'crate' ? '#b98448' : '#ffd98a');
  if (t.type === 'van') drop('scrap', 1, L.x + (L.x - t.x) * .2, L.z + (L.z - t.z) * .2); if (t.hp > 0) return;
  t.back = S.cycle + (tree ? 3 : 4); if (tree) { S.chopped++; freeze = .05; fell(t, atan2(t.x - L.x, t.z - L.z)); }
  if (t.type === 'crate') { drop(random() < .7 ? 'scrap' : 'meat', 1 + (random() < .5), t.x, t.z); if (random() < .12) drop('gem', 1, t.x, t.z); } if (t.type === 'coalrock') drop('coal', 3, t.x, t.z); if (t.type === 'van') { drop('scrap', 3, t.x, t.z); puff(20, t.x, 1.5, t.z, '#c4553f', { v: 6 }); } scan = 0;
}
function fell(t, a) { t.hp = 0; t.back = S.cycle + 3; A.sfx.timber(); scan = 0; const m = mesh(G[t.type], PROP), h = at(new T.Group(), t.x, .35, t.z); h.rotation.y = a; m.rotation.y = t.ry - a; m.scale.setScalar(t.s); h.add(m); scene.add(h); falling.push({ h, t: 0, a, x: t.x, z: t.z, c: t.type === 'round' ? '#d98a3a' : t.type === 'dead' ? '#4c3c40' : '#4d7352', s: t.s }); }
function updFalling(dt) {
  for (const f of falling) { f.t += dt / .62; f.h.rotation.order = 'YXZ'; f.h.rotation.x = min(1, f.t * f.t * f.t) * 1.5; if (f.t < 1) continue; f.gone = true; scene.remove(f.h); A.sfx.fall(f.x - L.x, f.z - L.z); shake = max(shake, .16); buzz(25);
    for (let k = 1; k < 5; k++) puff(7, f.x + sin(f.a) * k * 1.15 * f.s, .5, f.z + cos(f.a) * k * 1.15 * f.s, [f.c, '#c9b48a'], { v: 3.4, s: .26 }); for (let k = 0; k < 3 + perk('split'); k++) drop('log', 1, f.x + sin(f.a) * (.6 + k * .8), f.z + cos(f.a) * (.6 + k * .8)); }
  for (let i = falling.length; i--;) if (falling[i].gone) falling.splice(i, 1);
}
function openChest(c) {
  c.open = .01; c.back = S.cycle + 5; const k = 1 + perk('luck') * .35, n = (v) => round(v * k * (.7 + random() * .7)); A.sfx.chest(); buzz(40); puff(24, c.x, 1, c.z, ['#ffd84a', '#fff1b0', '#ff9a4a'], { v: 5, up: 8 });
  if (c.gold) { drop('gem', n(5), c.x, c.z); drop('scrap', n(6), c.x, c.z); drop('coal', 3, c.x, c.z); setTimeout(() => mode === 'play' && perkPick('Golden chest', 'Pick a bonus'), 900); }
  else { const q = random(); drop('scrap', n(q < .5 ? 4 : 2), c.x, c.z); if (q > .4) drop('meat', n(2), c.x, c.z); if (q > .7) drop('coal', n(2), c.x, c.z); if (q < .45) drop('gem', 1, c.x, c.z); }
}
function free(c) { S.cubs[c.i] = 1; c.x = c.hx; c.z = c.hz; A.sfx.cub(); A.sfx.chest(); buzz(50); puff(20, c.hx, 1.2, c.hz, ['#c9a36a', '#ffd84a'], { v: 5 }); banner(`${CUBS[c.i].name} is free!`, 'Lead the way home'); }
function updCub(c, dt) {
  const st = S.cubs[c.i], u = c.m.userData; c.cage.visible = !st; c.cage.position.set(c.hx, 0, c.hz); let tx = c.x, tz = c.z, sp = 0;
  if (!st) { c.x = c.hx; c.z = c.hz; c.m.rotation.y = atan2(L.x - c.x, L.z - c.z); }
  else if (st === 1) { tx = L.x - sin(L.ry) * 1.6; tz = L.z - cos(L.ry) * 1.6; sp = hypot(tx - c.x, tz - c.z) > 1 ? speed() * 1.03 : 0; if (hypot(c.x - L.x, c.z - L.z) > 25) { c.x = tx; c.z = tz; } if (hypot(c.x, c.z) < CAMP + 1) { S.cubs[c.i] = 2; const n = homeCubs(); A.sfx.level(); A.sfx.cub(); puff(40, c.x, 1.5, c.z, ['#ffd84a', '#ff9a4a', '#46d3e6', '#fff'], { v: 6, up: 9 }); banner(`${CUBS[c.i].name} is home!`, `${CUBS[c.i].job}. Every dawn now counts as ${n + 1} nights`); hud(); } }
  else { c.t -= dt; if (c.t < 0) { c.t = 2 + random() * 4; const a = isNight() ? c.i * 1.57 + .8 : random() * 6.28, r = isNight() ? 2.7 : 3 + random() * 2; c.tx = sin(a) * r; c.tz = cos(a) * r; } tx = c.tx; tz = c.tz; sp = hypot(tx - c.x, tz - c.z) > .3 ? 2 : 0; if (!sp && isNight()) turn(c.m.rotation, 0, 0, 0), c.m.rotation.y = atan2(-c.x, -c.z); }
  if (sp) { const d = hypot(tx - c.x, tz - c.z); c.x += (tx - c.x) / d * sp * dt; c.z += (tz - c.z) / d * sp * dt; c.m.rotation.y = atan2(tx - c.x, tz - c.z); c.w = (c.w || 0) + dt * sp * 2.6; } const w = sp ? sin(c.w) * .8 : 0;
  c.m.position.set(c.x, st ? abs(w) * .12 : .16 + abs(sin(clock * 4)) * .12, c.z); u.L.rotation.x = w; u.R.rotation.x = -w; u.A.rotation.x = st ? -w : -2.6 + sin(clock * 9) * .3; u.B.rotation.x = st ? w : -2.6 - sin(clock * 9) * .3;
}

/* ---------- items ---------- */
const FUELV = { log: 6, coal: 20 }, XPV = { log: 1, coal: 3 };
function updItems(dt) {
  const reach = 2.5 + perk('magnet') * 1.2; let full = false;
  for (const o of items) {
    if (o.fly) { o.fly += dt * 5; const k = min(1, o.fly), tx = o.to ? o.to[0] : L.x, tz = o.to ? o.to[1] : L.z; o.x = lerp(o.sx, tx, k); o.z = lerp(o.sz, tz, k); o.y = lerp(o.sy, o.to ? .4 : 1, k) + sin(k * PI) * 1.6; if (k >= 1) { o.gone = true; o.done && o.done(); } continue; }
    if (o.y > 0 || o.vy > 0) { o.vy -= 20 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y = max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = 0; }
    const R = RING[S.fire - 1] - 1.5, r = hypot(o.x, o.z); if (r > R && r < R + 4) { o.x *= R / r; o.z *= R / r; }
    o.wait -= dt; if (o.wait > 0 || hypot(o.x - L.x, o.z - L.z) > reach) continue;
    if (o.kind === 'gem') { go(o, null, () => { S.gems++; meta.gems++; saveMeta(); A.sfx.gem(); float('+1 gem', L.x, 2.8, L.z, 'gem'); hud(); }); continue; }
    if (load_() + flying >= cap()) { full = true; continue; } flying++; const k = o.kind; go(o, null, () => { flying--; S.sack.push(k); A.sfx.pick(); if (load_() >= cap()) { say('Sack is full. Take it home!'); buzz(20); } hud(); });
  }
  if (full && clock > (L.fullAt || 0)) { L.fullAt = clock + 3; float('Sack full', L.x, 2.8, L.z, 'bad'); } if (items.some((o) => o.gone)) items = items.filter((o) => !o.gone);
  // unload at camp, one satisfying item at a time
  L.dep -= dt; if (hypot(L.x, L.z) < CAMP && S.sack.length && L.dep <= 0) { L.dep = .07; const k = S.sack.pop(), o = { kind: k, x: L.x, z: L.z, y: 1, ry: random() * 6 }; items.push(o); go(o, k === 'log' ? [2.6, 3.6] : k === 'scrap' ? [-2.4, 4] : k === 'coal' ? [1.8, 2] : [4.4, -2.8], () => { S.stock[k]++; A.sfx.drop(); syncCamp(); hud(); }); }
  if (hypot(L.x, L.z) < CAMP + 1 && S.stock.meat > 0 && S.food < 70) { S.stock.meat--; S.food = min(100, S.food + 32 * (hero('chef') ? 2 : 1)); A.sfx.eat(); float('Yum!', L.x, 2.8, L.z, 'good'); hud(); }
}
let flying = 0; const go = (o, to, done) => { o.fly = .001; o.sx = o.x; o.sy = o.y; o.sz = o.z; o.to = to; o.done = done; };
function burn(k) {
  if (mode !== 'play' || !S.stock[k]) { A.sfx.no(); return false; } S.stock[k]--; const o = { kind: k, x: L.x, z: L.z, y: 1, ry: 0 }; items.push(o); go(o, [0, 0], () => { S.fuel = min(100, S.fuel + FUELV[k]); S.xp += XPV[k]; A.sfx.burn(); puff(10, 0, 1.4, 0, ['#ff9a2e', '#ffe27a', '#ff5a1f'], { v: 1.6, up: 6, g: 2, life: .8 }); if (S.fire < 6 && S.xp >= FIRE_XP[S.fire - 1]) grow(); hud(); }); syncCamp(); hud(); return true;
}
function grow() { S.xp -= FIRE_XP[S.fire - 1]; S.fire++; S.fuel = 100; A.sfx.level(); buzz(80); shake = .4; puff(90, 0, 1.5, 0, ['#ff9a2e', '#ffe27a', '#ff5a1f', '#fff1d6'], { v: 9, up: 11, life: 1.2, s: .24 }); banner(`Fire level ${S.fire}`, 'The mist rolls back. New forest to explore'); scatter(); }

/* ---------- day and night ---------- */
function updTime(dt) {
  const before = S.t; S.t += dt; const night = isNight(), drain = (night ? .85 : .32) * (1 + min(2, S.cycle * .055)) * (1 + (S.fire - 1) * .07) * Math.pow(.88, perk('slow')) * (night && storm() ? 1.6 : 1);
  const lit = S.fuel > 0; S.fuel = max(S.ft ? 45 : 0, S.fuel - drain * dt); if (lit && S.fuel <= 0) { banner('The fire is out!', 'Burn wood before Gnarl finds you'); A.sfx.dead(); }
  if (before < DAY - DUSK && S.t >= DAY - DUSK) { A.sfx.dusk(); banner('Night is coming', raid() ? 'Soakers are out to drown your fire' : storm() ? 'A storm will eat your fire faster' : S.cycle % 4 === 3 ? 'Something huge is moving in the trees' : 'Get back to the light'); }
  if (before < DAY && night) { A.sfx.howl(); for (let i = 0; i < 2; i++) { const a = random() * 6.28, r = min(RING[S.fire - 1] - 3, fireR() + 5 + random() * 6); drop('gem', 1, sin(a) * r, cos(a) * r, true); items[items.length - 1].glow = true; } if (S.cycle < 3 && !S.ft) setTimeout(() => S && isNight() && say('Gems glow in the dark. Dare to grab one?'), 4500); if (raid()) { const n = min(14, 2 + floor(S.cycle / 2.5)), a0 = random() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i % 3) * 2.1 + random() * .4, r = min(RING[S.fire - 1] - 2, fireR() + 7 + i); spawn('soaker', sin(a) * r, cos(a) * r); } } }
  if (S.t >= CYCLE) dawn();
}
function dawn() {
  const n = 1 + homeCubs(); S.t = 0; S.cycle++; items = items.filter((o) => !o.glow || o.fly); S.nights = min(S.won ? 9999 : GOAL, S.nights + n); meta.best = max(meta.best, S.nights); const got = 1 + floor(S.cycle / 5); S.gems += got; meta.gems += got; saveMeta(); A.sfx.dawn();
  for (const f of foes) if (['soaker', 'hush', 'hog'].includes(f.type)) { puff(14, f.x, 1.2, f.z, ['#fff1d6', '#cfd2c2'], { v: 2, g: -1 }); f.dead = true; scene.remove(f.m); } S.stock.log += S.cubs[0] === 2 ? 6 : 0; S.stock.meat += (S.cubs[1] === 2 ? 2 : 0) + [0, 1, 2, 4][lvl('garden')]; S.stock.scrap += S.cubs[3] === 2 ? 5 : 0; S.stock.meat = max(0, S.stock.meat - homeCubs());
  for (const o of nodes) { if (o.back && S.cycle >= o.back && o.hp <= 0 && hypot(o.x - L.x, o.z - L.z) > 6) { o.hp = o.full; o.back = 0; } if (o.picked) o.picked--; } for (const c of chests) if (c.open && S.cycle >= c.back) { c.open = 0; c.lid.rotation.x = 0; } scatter(); scan = 0; if (S.ft) { S.ft = 8; S.stock.log = max(S.stock.log, 14); S.stock.scrap = max(S.stock.scrap, 5); } syncCamp(); hud(); const got2 = bank(), more = `+${got2} ember${got2 > 1 ? 's' : ''} on your road`;
  if (S.nights >= GOAL && !S.won) { S.won = true; S.gems += 50; meta.gems += 50; saveMeta(); save(); return over(true); }
  if (S.ft) return perkPick('You survived your first night!', 'Every sunrise saves your run and moves your road. Pick a bonus', 1);
  perkPick(`Night ${S.nights} survived`, n > 1 ? `+${n} nights, thanks to your kits. ${more}` : more, 1);
}
function perkPick(title, sub, road) {
  $('pickR').hidden = !road; roadUI();  mode = 'pick'; stick.x = stick.y = 0; const pool = PERKS.slice(), pick = []; while (pick.length < 3) pick.push(pool.splice(random() * pool.length | 0, 1)[0]);
  $('pickT').textContent = title; $('pickS').textContent = sub; $('picks').innerHTML = pick.map((p) => `<button data-p="${p.id}"><img src="${IC[p.icon]}" alt=""><span><b>${p.name}</b>${p.fx}</span></button>`).join(''); show('pick');
  const at0 = performance.now(); $('picks').onclick = (e) => { const b = e.target.closest('button'); if (!b || performance.now() - at0 < 350) return; const id = b.dataset.p; S.perk[id] = perk(id) + 1; if (id === 'gift') { S.stock.log += 20; S.stock.scrap += 8; S.stock.meat += 3; syncCamp(); } if (id === 'fur') S.hp = maxHp(); A.sfx.build(); save(); show(null); mode = 'play'; hud(); };
}
function die() { if (mode !== 'play') return; S.hp = 0; mode = 'dead'; A.sfx.dead(); buzz(200); puff(30, L.x, 1.2, L.z, ['#ffd84a', '#e8741e']); setTimeout(() => over(false), 700); }
function over(win) {
  mode = 'over'; meta.best = max(meta.best, S.nights); saveMeta(); report(true); roadUI();
  $('overT').textContent = win ? 'YOU BEAT THE FOREST' : 'THE FOREST GOT YOU'; $('overN').textContent = S.nights; $('overK').textContent = `${homeCubs()}/4`;
  const last = win || S.revived; $('revive').hidden = last; $('dbl').hidden = !(last && paid && paid.coins); $('dbl').disabled = false; $('goOn').hidden = !win; $('again').classList.toggle('alt', win);
  $('overB').textContent = S.nights >= meta.best && S.nights ? 'Your best run so far!' : `Your best: ${meta.best} night${meta.best === 1 ? '' : 's'}`; if (!win && S.revived) store('ember.run', null); show('resultOv');
}
function revive() { S.revived = true; S.hp = maxHp() * .7; S.food = max(S.food, 60); S.fuel = max(S.fuel, 45); S.sack = []; S.cubs = S.cubs.map((c) => c === 1 ? 0 : c); L.x = 0; L.z = 3; L.inv = 3; L.kx = L.kz = 0; fox.visible = true; mode = 'play'; show(null); A.sfx.level(); banner('Second wind!', 'You only get one'); hud(); }
$('revS').hidden = !LIVE;

/* ---------- first run: learn by doing, one thing at a time, ending with a survived night ----------
   S.ft: 1 walk, 2 gather, 3 carry home, 4 burn, 5 dusk, 6 flash Gnarl, 7 wait for dawn, 8 build. Unset = normal play. */
const mark = new T.Mesh(new T.ConeGeometry(.5, .95, 4), new T.MeshBasicMaterial({ color: '#ffd36b', toneMapped: false, fog: false, depthTest: false, transparent: true })); mark.renderOrder = 9; mark.rotation.x = PI; mark.visible = false; scene.add(mark);
let ftT = 0, ftTree = null, ftGoal = null, ftWalk = 0;
const ftLogs = () => S.stock.log + S.sack.filter((k) => k === 'log').length;
function ftStep(n) { S.ft = n; ftT = 0; A.sfx.pick(); buzz(20); if (n > 2) A.sfx.gem(); hud(); }
function ftEnd() { delete S.ft; ftGoal = null; meta.ftue = 1; saveMeta(); sndT(); hud(); }
function ftText() {
  return ['', 'Drag anywhere to walk', S.chopped ? `Gather logs: ${min(5, ftLogs())} of 5` : 'Walk to the tree and let go to chop', 'Carry the wood to your fire', S.stock.log ? 'Hold “Burn wood” to grow the fire' : 'The fire needs more wood', 'Night is coming. Stay in the light!', gnarl.d > 9.5 ? 'Gnarl fears light. Walk towards him' : 'Tap Flash now!', 'He ran! Hold on until sunrise', 'Tap Build and make your first tool'][S.ft];
}
function updFt(dt) {
  ftT += dt; ftWalk += hypot(L.vx, L.vz) * dt; ftGoal = null; const f = S.ft;
  if (f === 1) { if (ftWalk > 3.5) ftStep(2); }
  else if (f === 2) {
    if (S.chopped && !falling.length && ftLogs() >= 5) return ftStep(3); const o = items.filter((q) => q.kind === 'log' && !q.fly).sort((a, b) => hypot(a.x - L.x, a.z - L.z) - hypot(b.x - L.x, b.z - L.z))[0];
    if (S.chopped && o) ftGoal = [o.x, 1.4, o.z]; else { if (!ftTree || ftTree.hp <= 0) { let bd = 1e9; near(L.x, L.z, (n) => { const d = hypot(n.x - L.x, n.z - L.z); if (TREE[n.type] && n.hp > 0 && d < bd && hypot(n.x, n.z) < RING[S.fire - 1] - 2) { bd = d; ftTree = n; } }, 4); } if (ftTree && !falling.length) ftGoal = [ftTree.x, 3.4, ftTree.z]; }
  } else if (f === 3) { ftGoal = [0, 4.2, 0]; if (S.stock.log >= 5) ftStep(4); }
  else if (f === 4) { if (hypot(L.x, L.z) > CAMP) ftGoal = [0, 4.2, 0]; else if (!S.stock.log && !S.sack.length) { S.stock.log += 2; hud(); } if (S.fire > 1 && ftT > .1) ftStep(5); }
  else if (f === 5) { if (ftT > 3 && S.t < DAY - 5) { S.t = DAY - 5; A.sfx.dusk(); Object.assign(gnarl, { x: 1, z: -21, st: 'tree', t: 0, pose: 1 }); banner('Night is coming', 'Gnarl hunts in the dark'); } if (isNight() && gnarl.st === 'hunt') ftStep(6); }
  else if (f === 6) { ftGoal = [gnarl.x, 7.4, gnarl.z]; if (gnarl.st === 'stun') { ftStep(7); S.t = CYCLE - 8; banner('Well done!', 'Light always scares him'); } }
  else if (f === 8) { if (hypot(L.x, L.z) > CAMP) ftGoal = [0, 4.2, 0]; if (Object.keys(S.up).length) { ftEnd(); banner('You are ready', 'Four fox kits are lost out there. Bring them home'); } }
}
/* the clock waits for the player while they learn */
const ftTime = () => !S.ft || S.ft === 8 || S.ft === 7 || (S.ft === 5 && S.t >= DAY - 5);

/* ---------- step ---------- */
let slow = 0;
function update(dt) {
  clock += dt; if (mode !== 'play') return; playMs += dt * 1000; updFox(dt); if (mode !== 'play') return; updGnarl(dt); for (const f of foes) f.dead || updFoe(f, dt); if (foes.some((f) => f.dead)) foes = foes.filter((f) => !f.dead); cubs.forEach((c) => updCub(c, dt)); updFalling(dt); updItems(dt);
  for (const s of shots) { s.t += dt / s.dur; if (s.t >= 1) { s.gone = true; if (s.kind === 'water') { S.fuel = max(0, S.fuel - 4); puff(12, 0, 1, 0, ['#8fd3ff', '#dff4ff'], { v: 3 }); A.sfx.sizzle(-L.x, -L.z); } else if (s.kind === 'earth') { S.fuel = max(0, S.fuel - 7); puff(18, 0, 1, 0, ['#6b4630', '#4a3a3d'], { v: 4 }); A.sfx.hit(); shake = max(shake, .2); float('Smothered!', 0, 3, 0, 'bad'); } else if (s.f && !s.f.dead) hurtFoe(s.f, lvl('tower') * 9); } } if (shots.some((s) => s.gone)) shots = shots.filter((s) => !s.gone);
  if (lvl('tower')) { tower.cd = (tower.cd || 0) - dt; if (tower.cd < 0) { let b = null, bd = 15; for (const f of foes) if (f.type !== 'rabbit') { const d = hypot(f.x - 5.6, f.z - 2.9); if (d < bd) { bd = d; b = f; } } if (b) { tower.cd = 1.1; shots.push({ x: 5.6, y: 4.2, z: 2.9, f: b, tx: b.x, tz: b.z, t: 0, dur: .3, kind: 'stone' }); A.sfx.shoot(5.6 - L.x, 2.9 - L.z); } } }
  slow -= dt; if (slow < 0) { slow = 1; wake(); } if (S.ft && mode === 'play') updFt(dt); if (mode === 'play' && ftTime()) updTime(dt); if (!S) return; flash = max(0, flash - dt * 1.6);
}

/* ---------- drawing ---------- */
const SKY = { day: ['#b9c4a8', '#f3ecd6', '#6d7350', 1.55, 2.7, '#ffe9bf'], dusk: ['#b5654a', '#f0a884', '#4d3a48', 1.05, 2.1, '#ff9355'], night: ['#080f1c', '#2f4f86', '#0d1222', .62, .55, '#6288d0'] }, c1 = new T.Color(), c2 = new T.Color(), camP = new T.Vector3(0, 20, 18), look = new T.Vector3();
const mixSky = (a, b, k, i, o) => o.set(SKY[a][i]).lerp(c2.set(SKY[b][i]), k);
function light(t) {
  let a = 'day', b = 'day', k = 0; if (t < 5) { a = 'dusk'; k = t / 5; } else if (t > DAY - DUSK && t < DAY) { b = 'dusk'; k = (t - DAY + DUSK) / DUSK; } else if (t >= DAY && t < DAY + 5) { a = 'dusk'; b = 'night'; k = (t - DAY) / 5; } else if (t >= DAY + 5) { a = b = 'night'; if (t > CYCLE - 4) { b = 'dusk'; k = (t - CYCLE + 4) / 4; } }
  k = ease(k); mixSky(a, b, k, 0, c1); scene.background.copy(c1); scene.fog.color.copy(c1); hemi.color.copy(mixSky(a, b, k, 1, c1)); hemi.groundColor.copy(mixSky(a, b, k, 2, c1)); hemi.intensity = lerp(SKY[a][3], SKY[b][3], k); sun.intensity = lerp(SKY[a][4], SKY[b][4], k); sun.color.copy(mixSky(a, b, k, 5, c1)); dayK = clamp((hemi.intensity - .62) / .93, 0, 1); c1.copy(scene.background); U.uMist.value.copy(c1).lerp(c2.set('#e6e8da'), .15 + dayK * .4).convertLinearToSRGB(); scene.background.copy(U.uMist.value).convertSRGBToLinear(); U.uRim.value.set('#5f86c8').multiplyScalar((1 - dayK) * .45).add(c2.set('#4a4232').multiplyScalar(dayK));
}
function draw(dt) {
  const px = L ? L.x : 0, pz = L ? L.z : 3, t = S ? S.t : DAY + 20, R = S ? fireR() : 13, n = 1 - dayK; light(t); U.uTime.value = clock; U.uHero.value.set(px, pz); U.uCold.value.set(1 - dayK, max(3, R));
  // camera: a little higher on tall phones, drifting on the title
  const tall = innerWidth < innerHeight; if (mode === 'title') { const a = clock * .06; camP.set(sin(a) * 15, 8.5, cos(a) * 15); look.set(0, tall ? .6 : 1.4, 0); } else { tp.set(px, tall ? 18.5 : 18, pz + (tall ? 13.5 : 15) - (S && S.ft === 6 ? 4.5 : 0)); camP.lerp(tp, min(1, dt * (S && S.ft > 5 ? 3 : 7))); look.set(camP.x, 0, camP.z - (tall ? 13.5 : 15) - .6); }
  cam.position.copy(camP); if (set.reducedMotion) shake = 0; if (shake > 0) { shake = max(0, shake - dt); cam.position.x += (random() - .5) * shake * 1.6; cam.position.y += (random() - .5) * shake * 1.6; } cam.lookAt(look); cam.updateMatrixWorld(); if (S) U.uEye.value.set(px, 1.1, pz).applyMatrix4(cam.matrixWorldInverse); else U.uEye.value.z = -999;
  sun.position.set(px - 14, 30, pz + 12); sun.target.position.set(px, 0, pz - 3);
  // fire
  const f = S ? S.fuel / 100 : .8, big = S ? .75 + S.fire * .13 : 1, fl = 1 + sin(clock * 13) * .05 + sin(clock * 29) * .04; const fh = f <= 0 ? .001 : (.42 + f * .72) * big; flame.scale.set(fh, fh * fl, 1); halo.scale.setScalar(fh * 9 * fl); halo.material.opacity = f > 0 ? .08 + n * .2 : 0;
  fireL.intensity = f <= 0 ? 0 : (12 + 66 * n) * fl * (R / 13); fireL.distance = max(4, R * 1.42); if (f > 0 && random() < dt * 9) puff(1, random() - .5, 1.5, random() - .5, '#ffb45a', { v: .7, up: 3, g: -1, life: 1.4, s: .09 });
  edge.scale.setScalar(max(.01, R)); edge.material.opacity = n * (.35 + .25 * sin(clock * 3)) * (R > 0 ? 1 : 0); if (S) lampL.position.set(px, 4.2, pz + 3); else lampL.position.set(camP.x * .55, 5, camP.z * .55); const ll = S ? lvl('lantern') : 0; lampL.intensity = (L ? n * (17 + ll * 7) : 14) + flash * 110; lampL.distance = 13 + ll * 2.5 + flash * 16;
  flashM.visible = flash > 0; flashM.scale.setScalar(1 + (1 - flash) * 11); flashM.material.opacity = flash * .8;
  // props around the player
  scan -= dt; if (scan < 0) { scan = .25; const c = {}; KINDS.forEach((k) => c[k] = 0); const put = (k, x, z, ry, s, rx = 0) => { const m = inst[k]; if (c[k] < m.instanceMatrix.count) { const h = sin(x * 12.9 + z * 78.2) * .5 + .5; m.setColorAt(c[k], tc.setRGB(.8 + h * .3, .84 + h * .2, .86 + (1 - h) * .16)); setI(m, c[k]++, x, 0, z, rx, ry, 0, s); } }; vis.length = 0; const wide = tall ? 19 : 30; near(px, pz - 5, (o) => { const dx = o.x - px, dz = o.z - pz; if (abs(dx) > wide || dz > 17 || dz < -37) return; if (o.type === 'bush') { put('bush', o.x, o.z, o.ry, o.s); if (!o.picked) put('berries', o.x, o.z, o.ry, o.s); return; } if (o.full && o.hp <= 0) { if (TREE[o.type]) put('stump', o.x, o.z, o.ry, o.s); return; } if (o.full) vis.push([o, c[o.type]]); put(o.type, o.x, o.z, o.ry, o.s); }, 9); for (const k of KINDS) { inst[k].count = c[k]; inst[k].instanceMatrix.needsUpdate = true; inst[k].instanceColor.needsUpdate = true; if (inst[k].userData.line) inst[k].userData.line.count = c[k]; } }
  for (const [o, i] of vis) if (o.shake > 0) { o.shake = max(0, o.shake - dt); const m = inst[o.type]; if (i < m.count) { setI(m, i, o.x, 0, o.z, sin(o.shake * 45) * o.shake * .28, o.ry, 0, o.s); m.instanceMatrix.needsUpdate = true; } }
  // mist
  if (S) ringR = lerp(ringR, RING[S.fire - 1], min(1, dt * 1.3)); U.uRing.value = mode === 'title' ? 40 : ringR; mist.visible = mode !== 'title'; mistMat.color.copy(U.uMist.value).convertSRGBToLinear();
  if (mist.visible) { const a0 = atan2(px, pz); for (let i = 0; i < MISTN; i++) { const a = a0 + (i / MISTN - .5) * min(6.283, 90 / ringR) + sin(clock * .06 + i) * .02, r = ringR + 2.5 + (i * 7 % 5) * 1.1, k = 2.6 + (i * 13 % 7) * .32; mist.setMatrixAt(i, tm.compose(tp.set(sin(a) * r, 1 + (i % 3) * .7 + sin(clock * .5 + i) * .3, cos(a) * r), cam.quaternion, ts.set(k * 1.5, k, 1))); } mist.instanceMatrix.needsUpdate = true; }
  // items, particles, shots
  const cnt = {}; ITEM.forEach((k) => cnt[k] = 0); for (const o of items) { const i = cnt[o.kind]; if (i >= 160 || abs(o.x - px) > 26 || abs(o.z - pz) > 36) continue; cnt[o.kind]++; const s = o.fly ? 1 - .45 * min(1, o.fly) : 1; if (o.glow && random() < dt * 14) puff(1, o.x, .4, o.z, '#8af0fa', { v: .6, up: 4, g: -1, life: 1.3, s: .15 }); setI(itemM[o.kind], i, o.x, o.y + (o.y || o.fly ? 0 : .08 + sin(clock * 3 + o.ry) * .08), o.z, 0, o.ry + clock * (o.kind === 'log' ? .25 : 1), 0, s * .95); } for (const k of ITEM) { itemM[k].count = cnt[k]; itemM[k].instanceMatrix.needsUpdate = true; }
  let i = 0; for (const p of parts) { p.t += dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = max(.05, p.y + p.vy * dt); p.z += p.vz * dt; } for (let k = parts.length; k--;) if (parts[k].t > parts[k].life) parts.splice(k, 1); for (const p of parts) { setI(partM, i, p.x, p.y, p.z, p.t * 5, p.t * 4, 0, p.s * (1 - p.t / p.life)); partM.setColorAt(i++, tc.set(p.c)); }
  for (const s of shots) { const k = s.t, tx = s.f && !s.f.dead ? s.f.x : s.tx, tz = s.f && !s.f.dead ? s.f.z : s.tz; if (i >= PN) break; setI(partM, i, lerp(s.x, tx, k), lerp(s.y, 1, k) + (s.kind === 'stone' ? 0 : sin(k * PI) * 2.4), lerp(s.z, tz, k), k * 6, k * 6, 0, s.kind === 'earth' ? .8 : .38); partM.setColorAt(i++, tc.set(s.kind === 'water' ? '#8fd3ff' : s.kind === 'earth' ? '#7a5236' : '#ff9a4a')); } partM.count = i; partM.instanceMatrix.needsUpdate = true; partM.instanceColor.needsUpdate = true;
  mark.visible = !!(S && S.ft && ftGoal && mode === 'play'); if (mark.visible) { mark.position.set(ftGoal[0], ftGoal[1] + abs(sin(clock * 4)) * .7, ftGoal[2]); mark.rotation.y = clock * 2; }
  // chests, progress ring, fireflies, rain
  for (const c of chests) { c.m.visible = hypot(c.x - px, c.z - pz) < 45; if (c.open) { c.open = min(1, c.open + dt * 4); c.lid.rotation.x = -c.open * 1.9; } else c.m.scale.setScalar(1 + max(0, sin(clock * 3 + c.x)) * .06); }
  ringM.visible = !!(L && L.held && L.hold > 0 && mode === 'play'); if (ringM.visible) { const h = L.held, s = h.cage ? 1.6 : 1.1; ringM.position.set(h.cage ? h.hx : h.x, .2, h.cage ? h.hz : h.z); ringM.scale.setScalar(s); ringM.geometry.setDrawRange(0, floor(L.hold * 40) * 6); }
  flies.visible = n > .3; if (flies.visible) { for (let k = 0; k < 46; k++) setI(flies, k, px + sin(k * 7.3 + clock * .13) * 17, 1 + sin(clock * .7 + k) * .7 + (k % 4) * .4, pz - 4 + cos(k * 3.1 + clock * .11) * 17, 0, 0, 0, max(.01, sin(clock * 1.7 + k * 2)) * 1.5); flies.instanceMatrix.needsUpdate = true; }
  rain.count = S && storm() && t > DAY ? 220 : 0; for (let k = 0; k < rain.count; k++) setI(rain, k, px + (k * 37 % 40) - 20, 14 - ((clock * 26 + k * 5.7) % 14), pz + (k * 53 % 44) - 28, 0, 0, .08, 1); if (rain.count) rain.instanceMatrix.needsUpdate = true;
  gn.visible = !!S; fox.visible = S ? fox.visible : true; tent.visible = bench.visible = true; pile.log.visible = pile.scrap.visible = !!S; $('vig').style.opacity = S && mode === 'play' ? max(gnarl.danger * .9, S.hp < maxHp() * .3 ? .55 + sin(clock * 6) * .25 : 0, 0) : 0;
  if (rain.count && mode === 'play' && clock > boltAt) { if (boltAt && boltAt > clock - 1) { bolt = 1; A.sfx.thunder(); } boltAt = clock + 5 + random() * 8; } bolt = max(0, bolt - dt * 2.2); if (bolt > 0) hemi.intensity += bolt * (.7 + .3 * sin(clock * 60)) * 3.5;
  A.mix({ night: !S || isNight() ? 1 : 0, fire: clamp(1.2 - hypot(px, pz) / 16, 0, 1) * min(1, f * 3), danger: S && mode === 'play' ? gnarl.danger : 0, raid: foes.some((q) => q.type === 'soaker') ? 1 : 0, level: S ? S.fire : 1, low: S && (mode === 'dead' || mode === 'over' || S.hp < maxHp() * .25), quiet: mode !== 'play' && mode !== 'title', rain: rain.count ? 1 : 0, title: !S }); renderer.render(scene, cam);
}
const vis = [];

/* ---------- interface ---------- */
let IC = {}; const show = (id) => { document.querySelectorAll('.ov').forEach((o) => o.classList.toggle('on', o.id === id)); document.querySelectorAll('.overlay').forEach((o) => o.classList.toggle('show', o.id === id)); };
const floats = Array.from({ length: 16 }, () => { const s = document.createElement('span'); $('floats').append(s); return { s, t: 9 }; }); let fi = 0;
function float(text, x, y, z, cls = '') { const f = floats[fi++ % 16]; f.x = x; f.y = y; f.z = z; f.t = 0; f.s.textContent = text; f.s.className = cls; }
const proj = (x, y, z) => { tp.set(x, y, z).project(cam); return [(tp.x + 1) / 2 * innerWidth, (1 - tp.y) / 2 * innerHeight, tp.z]; };
let banT; function banner(a, b = '', t = 2.9) { $('ban').style.animationDuration = t + 's'; $('banA').textContent = a; $('banB').textContent = b; const e = $('ban'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => e.classList.remove('on'), t * 1000); }
let sayT; function say(t) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2400); }
function goal() { // there is always one clear next thing to do
  if (S.ft) return ftText();
  const hog = foes.find((f) => f.type === 'hog'); if (hog) return hog.stun > 0 ? 'It is dazed. Hit it now!' : 'Stand in front of a tree, then dodge'; const w = S.stock.log + S.sack.filter((k) => k === 'log').length, atCamp = hypot(L.x, L.z) < CAMP + 1, away = !atCamp;
  if (S.cubs.includes(1)) return 'Bring the kit back to camp'; if (isNight() && away && hypot(L.x, L.z) > fireR()) return 'Get back to the light!'; if (S.fuel < 20) return S.stock.log ? 'Feed the fire now!' : 'Fire is dying. Find wood!';
  if (!S.chopped && S.cycle === 0) return 'Stand still next to a tree to chop it'; if (S.cycle === 0 && S.fire === 1 && S.xp === 0) return S.stock.log ? 'Burn wood to grow the fire' : w < 6 ? 'Collect 6 logs' : 'Carry the wood to the camp';
  if (S.fire >= 2 && !Object.keys(S.up).length) return 'Build your first tool at the camp'; const c = S.cubs.findIndex((v, i) => !v && RING[S.fire - 1] >= (i ? RING[i + 1] : RING[1])); if (c >= 0) return `Find ${CUBS[c].name}. Follow the green arrow`;
  if (S.fire < 6) return `Burn ${ceil(FIRE_XP[S.fire - 1] - S.xp)} more logs to reach fire level ${S.fire + 1}`; return `Survive to night ${GOAL}`;
}
const setTxt = (id, v) => { const e = $(id); v = String(v); if (e.textContent !== v) { e.textContent = v; if (e.dataset.pop !== undefined) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } } };
function hud() {
  if (!S || !L) return; setTxt('night', S.nights + 1); $('nx').textContent = homeCubs() ? `x${homeCubs() + 1}` : ''; const p = isNight() ? (S.t - DAY) / NIGHT : S.t / DAY; $('dial').style.setProperty('--p', p); $('dial').classList.toggle('n', isNight()); setTxt('dialT', isNight() ? 'Dawn in ' + ceil(CYCLE - S.t) : 'Night in ' + ceil(DAY - S.t));
  $('hp').style.width = S.hp / maxHp() * 100 + '%'; $('fd').style.width = S.food + '%'; $('fd').parentNode.classList.toggle('low', S.food < 25); $('fu').style.width = S.fuel + '%'; $('fu').parentNode.classList.toggle('low', S.fuel < 25); setTxt('flv', S.fire);
  for (const k of ['log', 'scrap', 'coal', 'meat']) setTxt('s_' + k, S.stock[k]); setTxt('sackN', `${load_()}/${cap()}`); $('sackN').classList.toggle('full', load_() >= cap()); setTxt('gems', meta.gems); setTxt('goal', goal()); $('ehud').dataset.ft = S.ft || 0; $('hand').classList.toggle('on', S.ft === 1 && mode === 'play' && !stick.on); $('bLog').classList.toggle('tip', S.ft === 4); $('bBuild').classList.toggle('tip', S.ft === 8); $('flare').classList.toggle('tip', S.ft === 6 && gnarl.d < 9.5);
  const at0 = hypot(L.x, L.z) < CAMP + .6; $('acts').classList.toggle('on', at0 && mode === 'play'); $('ehud').classList.toggle('home', hypot(L.x, L.z) < CAMP + 2.5); const hog = foes.find((f) => f.type === 'hog'); $('boss').hidden = !hog; if (hog) $('bossB').style.width = max(0, hog.hp / hog.full * 100) + '%'; $('bLog').disabled = !S.stock.log; $('bCoal').hidden = !S.stock.coal; $('bBuild').classList.toggle('hot', UPG.some(can)); $('xp').style.width = S.fire < 6 ? S.xp / FIRE_XP[S.fire - 1] * 100 + '%' : '100%';
  const c = max(0, L.cd); $('flare').style.setProperty('--c', c / flashCd()); $('flare').classList.toggle('rdy', c <= 0); $('flareT').textContent = c > 0 ? ceil(c) : 'Flash';
}
function arrows() {
  const list = []; if (S && mode === 'play') { if (hypot(L.x, L.z) > 12 && !(S.ft < 3)) list.push(['aHome', 0, 0]); if (S.ft === 2 && ftGoal) list.push(['aLog', ftGoal[0], ftGoal[2]]); if (S.ft === 6 && gnarl.d > 12) list.push(['aGn', gnarl.x, gnarl.z]); const c = cubs.find((q, i) => !S.cubs[i] && hypot(q.hx, q.hz) < RING[S.fire - 1]); if (c && !S.ft) list.push(['aCub', c.hx, c.hz]); if (S.cubs[2] === 2 && gnarl.d > 9) list.push(['aGn', gnarl.x, gnarl.z]); }
  for (const id of ['aHome', 'aCub', 'aGn', 'aLog']) { const a = list.find((q) => q[0] === id), e = $(id); if (!a) { e.hidden = true; continue; } const [x, y] = proj(a[1], 1, a[2]), dx = a[1] - L.x, dz = a[2] - L.z, w = innerWidth, h = innerHeight, on = x > 30 && x < w - 30 && y > 190 && y < h - 130 && dz > -40; e.hidden = on; if (on) continue; const an = atan2(dz, dx), k = min((w / 2 - 38) / (abs(cos(an)) || .001), (h / 2 - 205) / (abs(sin(an)) || .001)) * (id === 'aGn' ? .74 : 1); e.style.transform = `translate(${w / 2 + cos(an) * k}px,${h / 2 + 20 + sin(an) * k}px)`; e.firstElementChild.style.transform = `rotate(${an}rad)`; e.lastElementChild.textContent = round(hypot(dx, dz)) + ' m'; }
}
const can = (u) => { const l = lvl(u.id); return l < 3 && S.fire >= max(u.fire, l + 1) && S.stock.log >= u.cost[l][0] && S.stock.scrap >= u.cost[l][1]; };
function shop() {
  mode = 'shop'; stick.x = stick.y = 0; A.sfx.tap(); show('shop'); $('shopHave').innerHTML = `<img src="${IC.log}" alt="Wood">${S.stock.log}<img src="${IC.scrap}" alt="Scrap">${S.stock.scrap}`; $('crate').hidden = !LIVE || !!S.ft || S.crate === S.cycle;
  $('list').innerHTML = UPG.map((u) => { const l = lvl(u.id), mx = l >= 3, need = max(u.fire, l + 1), lock = !mx && S.fire < need, c = u.cost[l] || [0, 0]; return `<div class="row${lock ? ' lock' : ''}"><img src="${IC[u.icon]}" alt=""><div><b>${u.name}</b><i>${[0, 1, 2].map((i) => `<s class="${i < l ? 'f' : ''}"></s>`).join('')}</i><p>${mx ? 'Fully upgraded' : u.fx[l]}</p></div>${mx ? '<em>Max</em>' : lock ? `<em>Fire level ${need}</em>` : `<button data-u="${u.id}" ${can(u) ? '' : 'class="no"'}><span class="${S.stock.log < c[0] ? 'sh' : ''}"><img src="${IC.log}" alt="wood">${c[0]}</span><span class="${S.stock.scrap < c[1] ? 'sh' : ''}"><img src="${IC.scrap}" alt="scrap">${c[1]}</span></button>`}</div>`; }).join('');
}
$('list').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const u = UPG.find((q) => q.id === b.dataset.u); if (!can(u)) { A.sfx.no(); return; } const c = u.cost[lvl(u.id)]; S.stock.log -= c[0]; S.stock.scrap -= c[1]; S.up[u.id] = lvl(u.id) + 1; if (u.id === 'coat') S.hp += 25; A.sfx.build(); buzz(40); syncCamp(); puff(24, 4.6, 1.4, -3, ['#ffd84a', '#fff1d6'], { v: 4 }); const y = $('list').scrollTop; shop(); $('list').scrollTop = y; hud(); };
const back = () => { A.sfx.tap(); show(null); mode = 'play'; hud(); }; $('shopX').onclick = back; $('resumeBtn').onclick = back;
$('bBuild').onclick = shop; $('flare').onclick = flare; $('revive').onclick = async () => { if (await ad('revive') && mode === 'over') revive(); };
$('dbl').onclick = async () => { if (await ad('double_reward')) { paid = null; $('dbl').disabled = true; } };
$('crate').onclick = async () => { if (!await ad('refill') || mode !== 'shop') return; S.crate = S.cycle; S.stock.log += 20; S.stock.scrap += 8; S.stock.meat += 3; A.sfx.chest(); syncCamp(); shop(); hud(); };
 $('goOn').onclick = () => { S.revived = true; show(null); mode = 'play'; perkPick('Endless forest', 'How far can you go?'); };
$('pause').onclick = () => { if (mode === 'play') { mode = 'pause'; stick.x = stick.y = 0; show('pauseOv'); } }; $('quit').onclick = $('toTitle').onclick = () => { report(false); title(); };
$('homeLink').onclick = $('lobbyP').onclick = () => lobby(); $('lobbyR').onclick = () => lobby(true); addEventListener('pagehide', () => report(false));
const sndT = () => { readSet(); document.querySelectorAll('[data-set]').forEach((b) => { const k = b.dataset.set, v = set[k] !== false; b.classList.toggle('off', !v); b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', { sound: 'Sound', music: 'Music', haptics: 'Vibration' }[k]); }); A.setOn(set.sound !== false); A.setMusic(set.music !== false); document.body.classList.toggle('lh', !!set.leftHanded); $('guide').textContent = meta.ftue ? 'GUIDE OFF' : 'GUIDE ON'; };
NA.on('settings', sndT); addEventListener('pageshow', sndT);
$('guide').onclick = () => { meta.ftue = meta.ftue ? 0 : 1; saveMeta(); sndT(); A.sfx.tap(); }; $('skip').onclick = () => { if (S && S.ft) { ftEnd(); A.sfx.tap(); } };
document.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => { A.start(); const k = b.dataset.set, v = set[k] === false; NA.setSetting(k, v); meta[k] = v; saveMeta(); sndT(); A.sfx.tap(); if (k === 'haptics' && v) buzz(30); }; });
for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, () => adOn || A.start(), true); // phones only unlock sound on a finished tap
let holdB; for (const [id, k] of [['bLog', 'log'], ['bCoal', 'coal']]) { const stop = () => { clearInterval(holdB); }; $(id).onpointerdown = (e) => { e.preventDefault(); stop(); burn(k); let n = 0; holdB = setInterval(() => { if (++n > 2 && !burn(k)) stop(); }, 110); }; $(id).onpointerup = $(id).onpointerleave = $(id).onpointercancel = stop; }
function title() {
  mode = 'title'; S = null; L = null; foes.forEach((f) => scene.remove(f.m)); foes = []; items = []; shots = []; flying = 0; clearInterval(holdB); cubs.forEach((c) => { c.m.position.set(sin(c.i * 1.1 - 1.6) * 3, 0, cos(c.i * 1.1 - 1.6) * 3); c.m.rotation.y = atan2(-c.m.position.x, -c.m.position.z); c.cage.visible = false; c.guard = false; Object.values(c.m.userData).forEach((q) => q.rotation && q.rotation.set(0, 0, 0)); }); fox.position.set(2.6, 0, 1.6); fox.rotation.y = -2; fox.visible = true; browse = max(0, HEROES.findIndex((h) => h.id === meta.hero)); wear(meta.hero); fox.userData.sack.scale.setScalar(.45); build(7); gn.position.set(0, -50, 0); garden.visible = fence.visible = tower.visible = false; $('ehud').classList.remove('on'); $('ban').classList.remove('on');
  const r = load('ember.run', null); $('cont').hidden = !r; if (r) $('cont').textContent = `Continue, night ${r.nights + 1}`; $('play').textContent = r ? 'New run' : 'Play'; $('play').classList.toggle('green', !r); $('play').classList.toggle('purple', !!r); $('play').classList.toggle('xl', !r); roadUI(); $('best').textContent = meta.best ? `Best: ${meta.best} night${meta.best === 1 ? '' : 's'}` : 'Can you last 99 nights?'; heroes(); show('title');
}
let browse = 0; // flipping through heroes dresses the fox at the fire; a hero you own is picked straight away
function heroes() { const h = HEROES[browse], own = meta.heroes.includes(h.id); $('tg').textContent = meta.gems; $('hName').textContent = h.name; $('hFx').textContent = h.fx; $('get').hidden = own; $('play').hidden = !own; $('get').innerHTML = `Unlock for <img src="${IC.gem}" alt="gems"> ${h.cost}`; $('get').disabled = meta.gems < h.cost; }
const flip = (d) => { A.start(); A.sfx.tap(); browse = (browse + d + HEROES.length) % HEROES.length; const h = HEROES[browse]; wear(h.id); fox.userData.sack.scale.setScalar(.45); if (meta.heroes.includes(h.id)) { meta.hero = h.id; saveMeta(); } heroes(); };
$('hPrev').onclick = () => flip(-1); $('hNext').onclick = () => flip(1);
$('get').onclick = () => { const h = HEROES[browse]; A.start(); if (meta.gems < h.cost) return A.sfx.no(); meta.gems -= h.cost; meta.heroes.push(h.id); meta.hero = h.id; saveMeta(); A.sfx.chest(); heroes(); };
$('bookB').onclick = () => { A.start(); A.sfx.tap(); $('pages').innerHTML = BOOK.map((b) => { const k = meta.seen[b.id]; return `<div class="${k ? '' : 'un'}"><img src="${IC['m_' + b.id]}" alt=""><b>${k ? b.name : 'Not met yet'}</b><p>${k ? b.tip : ''}</p></div>`; }).join(''); show('book'); }; $('setB').onclick = () => { A.start(); A.sfx.tap(); show('setOv'); }; $('bookX').onclick = $('settX').onclick = () => { A.sfx.tap(); show('title'); };
let sure = 0; $('play').onclick = () => { if (!$('cont').hidden && !sure) { sure = 1; $('play').textContent = 'Tap again to start over'; setTimeout(() => { sure = 0; if (mode === 'title') $('play').textContent = 'New run'; }, 2500); return; } sure = 0; newRun(); };
$('cont').onclick = () => { S = load('ember.run', null); if (S) begin(); }; $('again').onclick = async () => { if (adOn) return; adOn = true; try { await NA.interstitial('between_runs'); } catch (e) { } adOn = false; A.start(); store('ember.run', null); title(); newRun(); };

/* touch: drag anywhere to walk, let go to work */
const zone = $('cv'); zone.onpointerdown = (e) => { A.start(); if (stick.on) return; stick.on = true; stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (_) { } const j = $('joy'); j.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; j.classList.add('on'); j.firstElementChild.style.transform = ''; };
zone.onpointermove = (e) => { if (!stick.on || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, d = hypot(dx, dy), m = 52; if (d > m) { stick.x0 += dx * (1 - m / d); stick.y0 += dy * (1 - m / d); dx *= m / d; dy *= m / d; $('joy').style.transform = `translate(${stick.x0}px,${stick.y0}px)`; } const k = d < 8 ? 0 : 1; stick.x = dx / m * k * 1.25; stick.y = dy / m * k * 1.25; $('joy').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; };
zone.onpointerup = zone.onpointercancel = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.x = stick.y = 0; $('joy').classList.remove('on'); };
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); keys[k] = true; A.start(); if (e.repeat && k !== 'e') return; if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if (mode === 'play') { if (k === ' ') flare(); const c = hypot(L.x, L.z) < CAMP + .6; if (k === 'e' && c) burn('log'); if (k === 'b' && c) shop(); if (k === 'escape') $('pause').click(); } else if ((k === 'b' || k === 'escape') && (mode === 'shop' || mode === 'pause')) back(); });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') $('pause').click(); A.pause(); } }); document.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- loop ---------- */
let last = 0, hudT = 0, slowF = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = min(.05, raw || 0); last = now; if (window.__hold) return;
  if (freeze > 0) freeze -= dt; else update(dt); draw(dt); if (S && L) { hudT -= dt; if (hudT < 0) { hudT = .12; hud(); } arrows(); }
  for (const f of floats) { f.t += dt; if (f.t > 1.1) { f.s.style.opacity = 0; continue; } const [x, y] = proj(f.x, f.y + f.t * 1.4, f.z); f.s.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; f.s.style.opacity = min(1, (1.1 - f.t) * 3); }
  if (raw < .3 && ++frames > 60) { slowF = slowF * .97 + raw * .03; if (frames > 200 && slowF > .027 && pixelRatio > 1) { pixelRatio = max(1, pixelRatio - .35); renderer.setPixelRatio(pixelRatio); resize(); frames = 60; slowF = 0; } else if (frames > 300 && slowF > .034 && grassM.visible) { grassM.visible = false; frames = 60; slowF = 0; } else if (frames > 300 && slowF > .034 && sun.castShadow) { sun.castShadow = false; frames = 60; slowF = 0; } else if (frames > 300 && slowF > .034) lines.forEach((o) => { o.visible = false; }); } // drop detail on slow phones
}
const foc = (g, ...f) => { g.userData.focus = f; return g; };
IC = renderIcons({ ...Object.fromEntries(['log', 'scrap', 'coal', 'meat', 'gem', 'axe', 'sack', 'boot', 'lantern', 'carrot', 'coat', 'spike', 'tower', 'heart', 'crate', 'gchest'].map((k) => [k, () => mesh(G[k])])), fire: () => { const f = makeFlame(); f.scale.setScalar(.95); f.position.z = .3; return group(mesh(G.firebase), f); }, cub: () => makeCub(0), gnarl: () => { const g = makeGnarl(); treePose(g, 0); return g; }, home: () => mesh(G.tent),
  _m_gnarl: () => { const g = makeGnarl(); treePose(g, 0); g.userData.focus = [0, 3.5, .2, 3.9]; return g; }, _m_wolf: () => foc(makeWolf(), 0, 1, .4, 2), _m_pilfer: () => foc(makePilfer(), 0, .85, 0, 2.1), _m_hush: () => foc(makeHush(), 0, 2.6, 0, 1.9), _m_mawl: () => foc(makeMawl(), 0, 1.2, .3, 3), _m_soaker: () => foc(makeSoaker(), 0, .75, 0, 1.75), _m_hog: () => foc(makeHog(), 0, 1.6, .5, 3.9), _m_bear: () => foc(makeBear(), 0, 1.3, .5, 3) });
document.querySelectorAll('[data-ic]').forEach((e) => { e.src = IC[e.dataset.ic]; }); sndT(); title(); report(false); $('load').remove(); requestAnimationFrame(frame);
