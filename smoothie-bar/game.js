/* Smoothie Bar: the look, sound and input. The rules live in rules.js, the levels in levels.js. Plain shapes only for now. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const NA = window.NA || { rewarded: () => Promise.resolve(true), reportRun() {}, haptic() {}, settings: {} };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const buzz = k => { try { NA.haptic(k); } catch (e) {} };
const calm = () => (NA.settings && NA.settings.reducedMotion) || matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

/* every colour also has its own mark, so nobody has to tell colours apart */
const FL = {
  a: { n: 'Strawberry', c: '#ee2f4d', m: 'heart' }, b: { n: 'Banana', c: '#ffdc3c', m: 'moon' }, c: { n: 'Blueberry', c: '#3a5cff', m: 'dot' },
  d: { n: 'Kiwi', c: '#3fc64a', m: 'tri' }, e: { n: 'Grape', c: '#9238e8', m: 'dia' }, f: { n: 'Orange', c: '#ff8418', m: 'square' },
  g: { n: 'Coconut', c: '#fff3dc', m: 'ring' }, h: { n: 'Mint', c: '#25d8cf', m: 'plus' }, i: { n: 'Bubblegum', c: '#ff93d4', m: 'star' } };
const DARK = 'bghi'; // light colours get a dark mark

/* ---------- state ---------- */
const prog = () => { const p = store.get('smb_prog', null); return p && p.level ? p : { level: 1, stars: {}, seen: {} }; };
let level = 1, L = null, gs = [], cov = [], hist = [], guests = [], sel = -1, state = 'menu', extra = false, hintsUsed = 0, hint = null, t0 = 0, endAt = 0, fresh = false;
let pours = [], flights = [], bits = [], slots = [], shake = {}, reveal = {}, lift = [], nag = 0, asking = false;

function load(n) {
  level = n; L = SB_LEVELS[n - 1]; gs = SB.open(L); cov = gs.map((g, i) => i < L.h ? g.length - SB.run(g) : 0);
  hist = []; sel = -1; extra = false; hintsUsed = 0; hint = null; pours = []; flights = []; bits = []; slots = []; shake = {}; reveal = {}; lift = []; endAt = 0; nag = 0;
  const cs = [...new Set(L.v + L.g.replace(/ /g, ''))]; // first guests stand first in the line
  guests = cs.map(c => ({ c, got: 0, hop: 0 }));
  $('lvl').textContent = 'LEVEL ' + n; layout(true); hud();
}
function start(n) {
  load(n); state = 'play'; t0 = performance.now(); fresh = !prog().stars[n];
  ['startOv', 'winOv', 'failOv', 'pauseOv'].forEach(o => $(o).classList.remove('show'));
  const p = prog(), news = L.h && !p.seen.h ? ['h', 'Covered layers', 'Some layers are hidden. Pour off the top to see what is under it.'] : L.v && !p.seen.v ? ['v', 'Crown guest', 'The guest with the crown must be served first. Other smoothies have to wait.'] : null;
  if (news && window.GUI) { p.seen[news[0]] = 1; store.set('smb_prog', p); GUI.card({ ribbon: 'New!', title: news[1], text: news[2], cta: 'Got it!' }); }
  coach();
}
const busy = i => pours.some(p => p.i === i || p.j === i);
const moving = () => pours.length || flights.length;

function hud() {
  $('pours').textContent = hist.length + (hist.length === 1 ? ' pour' : ' pours');
  $('undoBtn').disabled = !hist.length; $('glassBtn').disabled = extra; $('glassN').style.display = extra ? 'none' : '';
  $('hintN').textContent = hintsUsed ? 'AD' : '1'; $('hintN').classList.toggle('ad', !!hintsUsed);
}
function tip(t) { $('tip').textContent = t || ''; }
/* level 1 shows every move; later levels only say what is new */
function coach() {
  if (level === 1 && fresh) {
    const s = SB.solve(gs, L.v, { w: 1 }); hint = s.path && s.path[0] || null;
    tip(!hint ? '' : sel === hint[0] ? 'Now tap this one to pour' : 'Tap this glass');
  } else tip(level === 2 && !hist.length ? 'Pour onto the same colour or an empty glass' : '');
}

/* ---------- playing ---------- */
function tap(k) {
  if (state !== 'play') return;
  if (k < 0) { sel = -1; coach(); return; }
  if (gs[k] == null || busy(k)) return;
  if (sel < 0) { if (gs[k]) { sel = k; sfx('tick'); buzz('light'); } coach(); return; }
  if (sel === k) { sel = -1; sfx('tock'); coach(); return; }
  const r = SB.check(gs, L.v, sel, k);
  if (r.n) return pour(sel, k, r.n);
  if (r.why === 'vip') { nag = performance.now(); sfx('no'); buzz('fail'); tip(FL[r.vip].n + ' first, please!'); shake[k] = nag; sel = -1; return; }
  shake[k] = performance.now(); sfx('no'); buzz('light'); sel = gs[k] ? k : -1; coach();
}
function pour(i, j, n) {
  const a = slots[i], b = slots[j], c = gs[i].slice(-1), side = b.x < W / 2 ? 1 : -1; // the side with more room for the tipped glass
  const p = { i, j, n, c, side, from: gs[i], to: gs[j], x: a.x, y: a.y - (lift[i] || 0), t: 0, T1: 240, T2: 190 + 170 * n, T3: 210, snd: false };
  hist.push({ gs, cov: cov.slice() }); gs = SB.pour(gs, i, j, n); p.done = gs[j] == null;
  pours.push(p); sel = -1; hint = null; lift[i] = 0; tip(''); hud();
}
function landed(p) {
  const g = gs[p.i], c = g ? Math.min(cov[p.i], g.length - SB.run(g)) : 0;
  if (c < cov[p.i]) { reveal[p.i] = { t: performance.now(), n: cov[p.i] - c, at: c }; sfx('reveal'); }
  cov[p.i] = c;
  if (p.done) {
    cov[p.j] = 0; const s = slots[p.j]; flights.push({ c: p.c, k: p.j, x: s.x, y: s.y, t: 0, g: guests.find(q => q.c === p.c) });
    sfx('pop'); buzz('success'); burst(s.x, s.y + G.h * .3, p.c, 22);
  }
}
function settled() { // every glass is still again
  if (state !== 'play' || endAt) return;
  if (SB.won(gs)) { endAt = performance.now() + 750; return; }
  const s = SB.solve(gs, L.v, { w: 3, cap: 12 }); // stuck: no pour left, or only a few that go round in circles
  if (s.dead) { state = 'stuck'; sfx('sad'); buzz('fail'); $('failGlass').style.display = extra ? 'none' : ''; setTimeout(() => $('failOv').classList.add('show'), 350); return; }
  if (level === 1 && fresh) coach();
}
function undo() {
  if (!hist.length || moving() || endAt || (state !== 'play' && state !== 'stuck')) return;
  gs = hist.pop().gs; sel = -1; hint = null; state = 'play'; $('failOv').classList.remove('show');
  guests.forEach(g => { if (gs.some(x => x && x.includes(g.c))) g.got = 0; });
  sfx('tock'); hud(); coach();
}
async function ad(place) { if (asking) return false; asking = true; try { return await NA.rewarded(place); } catch (e) { return false; } finally { asking = false; } }
async function addGlass() {
  if (extra || moving() || endAt || !(await ad('refill')) || extra) return;
  extra = true; gs = gs.concat(''); cov.push(0); hist.forEach(h => { h.gs = h.gs.concat(''); }); hint = null;
  state = 'play'; $('failOv').classList.remove('show'); layout(); sfx('reveal'); hud(); coach();
}
async function showHint() {
  if (state !== 'play' || moving() || endAt || hint) return;
  const s = SB.solve(gs, L.v, { w: 3 });
  if (!s.path) { // find the last moment that could still be finished
    let lo = 0, hi = hist.length;
    while (lo < hi) { const m = (lo + hi + 1) >> 1, g = m === hist.length ? gs : hist[m].gs; if (SB.solve(g, L.v, { w: 3 }).path) lo = m; else hi = m - 1; }
    const back = hist.length - lo; sfx('no'); return tip(`Dead end. Undo ${back} pour${back === 1 ? '' : 's'}${extra ? '' : ' or add a glass'}`);
  }
  if (hintsUsed && !(await ad('hint'))) return;
  hintsUsed++; hint = s.path[0]; sel = -1; sfx('reveal'); hud(); tip(`Pour the ${FL[gs[hint[0]].slice(-1)].n.toLowerCase()} here`);
}
function report(won, st) { try { NA.reportRun({ game: 'smoothie-bar', score: won ? guests.length * 100 + st * 50 : 0, stars: st, level, won, durationMs: Math.round(performance.now() - t0), extra: { pours: hist.length, hints: hintsUsed, glass: extra } }); } catch (e) {} }
function win() {
  state = 'over'; const st = SB.stars(L, hist.length, extra), p = prog();
  p.stars[level] = Math.max(p.stars[level] || 0, st); p.level = Math.min(SB_LEVELS.length, Math.max(p.level, level + 1)); store.set('smb_prog', p);
  report(true, st);
  let lim = L.par; while (SB.stars(L, lim + 1, false) === 3) lim++;
  $('winStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st);
  $('winTag').textContent = `Level ${level} · ${hist.length} pours. ` + (st === 3 ? 'Perfect bar work!' : extra ? `3 stars: no extra glass, ${lim} pours or fewer` : `3 stars: ${lim} pours or fewer`);
  $('nextBtn').textContent = level < SB_LEVELS.length ? 'NEXT LEVEL' : 'PLAY FROM LEVEL 1';
  $('winOv').classList.add('show'); sfx('win'); buzz('success');
}
function menu() {
  const p = prog(); state = 'menu'; ['winOv', 'failOv', 'pauseOv'].forEach(o => $(o).classList.remove('show'));
  $('grid').innerHTML = SB_LEVELS.map((_, k) => `<button class="lvl${k + 1 === p.level ? ' cur' : ''}" data-n="${k + 1}" aria-label="Level ${k + 1}">${k + 1}<small>${[1, 2, 3].map(s => `<i class="${(p.stars[k + 1] || 0) >= s ? 'on' : ''}"></i>`).join('')}</small></button>`).join('');
  $('playBtn').textContent = 'PLAY LEVEL ' + p.level; load(p.level); tip(''); $('startOv').classList.add('show');
}

/* ---------- places ---------- */
const cv = $('cv'), X = cv.getContext('2d');
let W = 390, H = 600, gh = 120, G = { w: 48, h: 150 }, poly = [], area = [], tilts = [];
function layout(now) {
  const r = $('board').getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  X.setTransform(dpr, 0, 0, dpr, 0, 0);
  const N = gs.length, rows = N > 5 ? 2 : 1, per = Math.ceil(N / rows), wide = Math.min(W - 16, 460);
  gh = cl(H * .22, 96, 130);
  const pitch = Math.min(84, wide / per), rowH = (H - gh - 26) / rows, h = Math.min(rowH - 44, 190), w = Math.min(pitch * .76, h * .36, 58);
  G = { w, h: Math.min(h, w * 3.4), pitch, rowH };
  shape();
  for (let k = 0; k < N; k++) {
    const row = k / per | 0, inRow = Math.min(per, N - row * per), s = slots[k] || (slots[k] = {});
    s.tx = W / 2 + (k % per - (inRow - 1) / 2) * pitch; s.ty = gh + 26 + row * rowH + (rowH - G.h) * .62;
    if (now || s.x == null) { s.x = s.tx; s.y = s.ty; }
  }
}
/* the inside of a glass, and real liquid in it: every layer keeps its amount at any tilt */
function shape() {
  const t = G.w / 2, b = t * .74, h = G.h, r = b * .55; poly = [[-t, 0], [t, 0], [b, h - r]];
  for (let k = 1; k < 5; k++) poly.push([b - r + r * Math.cos(k * Math.PI / 8), h - r + r * Math.sin(k * Math.PI / 8)]);
  for (let k = 4; k < 8; k++) poly.push([-b + r + r * Math.cos(k * Math.PI / 8), h - r + r * Math.sin(k * Math.PI / 8)]);
  poly.push([-b, h - r]);
  G.unit = size(cut(poly, 0, 1, h * .12)) / 4;
  tilts = []; for (let k = 0; k <= 80; k++) { const v = Math.max(.02, k / 20) * G.unit; let lo = 0, hi = 2; for (let q = 0; q < 18; q++) { const m = (lo + hi) / 2, sx = Math.sin(m), sy = Math.cos(m); if (size(cut(poly, sx, sy, t * sx)) > v) lo = m; else hi = m; } tilts.push(lo); }
}
const tiltFor = v => { const k = cl(v * 20, 0, 80), a = k | 0; return lerp(tilts[a], tilts[Math.min(80, a + 1)], k - a); };
function cut(P, dx, dy, d) { // the part of P at depth d or more along (dx, dy)
  const o = [];
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], da = a[0] * dx + a[1] * dy - d, db = b[0] * dx + b[1] * dy - d;
    if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return o;
}
function size(P) { let s = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
function depth(v, dx, dy) { let lo = -G.h * 1.2, hi = G.h * 1.2; for (let k = 0; k < 17; k++) { const m = (lo + hi) / 2; if (size(cut(poly, dx, dy, m)) > v) lo = m; else hi = m; } return lo; }

/* ---------- drawing ---------- */
function path(P) { X.beginPath(); P.forEach((p, k) => k ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1])); X.closePath(); }
function mark(c, x, y, r, rot) {
  const m = FL[c].m; X.save(); X.translate(x, y); if (rot) X.rotate(rot); X.scale(r, r); X.beginPath();
  X.fillStyle = X.strokeStyle = DARK.includes(c) ? 'rgba(58,20,80,.78)' : 'rgba(255,255,255,.92)'; X.lineWidth = .38; X.lineJoin = X.lineCap = 'round';
  if (m === 'heart') { X.moveTo(0, .9); X.bezierCurveTo(-1.500, -.1, -.9, -1.200, 0, -.45); X.bezierCurveTo(.9, -1.200, 1.500, -.1, 0, .9); X.fill(); }
  else if (m === 'moon') { X.arc(0, 0, .95, .5, 5.2); X.quadraticCurveTo(-.55, -.1, .83, .45); X.fill(); }
  else if (m === 'dot') { X.arc(0, 0, .72, 0, 7); X.fill(); }
  else if (m === 'tri') { X.moveTo(0, -.9); X.lineTo(.95, .75); X.lineTo(-.95, .75); X.closePath(); X.fill(); }
  else if (m === 'dia') { X.moveTo(0, -1.050); X.lineTo(.75, 0); X.lineTo(0, 1.050); X.lineTo(-.75, 0); X.closePath(); X.fill(); }
  else if (m === 'square') { X.rect(-.75, -.75, 1.500, 1.500); X.fill(); }
  else if (m === 'ring') { X.arc(0, 0, .7, 0, 7); X.stroke(); }
  else if (m === 'plus') { X.lineWidth = .55; X.moveTo(-.75, 0); X.lineTo(.75, 0); X.moveTo(0, -.75); X.lineTo(0, .75); X.stroke(); }
  else { for (let k = 0; k < 10; k++) { const q = k % 2 ? .45 : 1.050, a = -Math.PI / 2 + k * Math.PI / 5; X.lineTo(q * Math.cos(a), q * Math.sin(a)); } X.closePath(); X.fill(); }
  X.restore();
}
/* layers: [{ c, a (0..1), hid, flash }] bottom to top */
function liquid(layers, th, wob) {
  const dx = Math.sin(th + (wob || 0)), dy = Math.cos(th + (wob || 0)); let sum = 0, low = 1e4, top = 1e4;
  for (const l of layers) {
    if (l.a <= .001) continue; sum += l.a; const d = depth(sum * G.unit, dx, dy), P = cut(cut(poly, dx, dy, d), -dx, -dy, -low - .6);
    top = d; low = d; if (P.length < 3) continue;
    path(P); X.fillStyle = l.hid ? '#3d2060' : FL[l.c].c; X.fill(); if (l.flash) { X.fillStyle = `rgba(255,255,255,${l.flash})`; X.fill(); }
    let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2; cy = (Math.min(...ys) + Math.max(...ys)) / 2; if (th > .5 || th < -.5) { cx = P.reduce((s, p) => s + p[0], 0) / P.length; cy = P.reduce((s, p) => s + p[1], 0) / P.length; }
    const r = G.w * .17 * Math.sqrt(l.a);
    if (l.hid) { X.fillStyle = '#b79be0'; X.font = `${r * 2.6}px "Lilita One",sans-serif`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText('?', cx, cy); } else mark(l.c, cx, cy, r);
  }
  if (sum > .02) { // a light line on the surface
    const P = cut(cut(poly, dx, dy, top), -dx, -dy, -top - 3.500); if (P.length > 2) { path(P); X.fillStyle = 'rgba(255,255,255,.42)'; X.fill(); }
  }
  return top;
}
function shell(glow) {
  path(poly); X.fillStyle = 'rgba(255,255,255,.07)'; X.fill();
  X.beginPath(); poly.slice(1).concat([poly[0]]).forEach((p, k) => k ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]));
  X.lineJoin = X.lineCap = 'round'; X.strokeStyle = '#1c0833'; X.lineWidth = 6.500; X.stroke(); X.strokeStyle = glow || '#e9ddff'; X.lineWidth = 2.8; X.stroke();
  X.beginPath(); X.moveTo(-G.w * .33, G.h * .16); X.lineTo(-G.w * .26, G.h * .74); X.strokeStyle = 'rgba(255,255,255,.4)'; X.lineWidth = G.w * .08; X.stroke();
}
function layers(g, k) { const f = reveal[k], q = f ? 1 - (performance.now() - f.t) / 420 : 0; return [...g].map((c, n) => ({ c, a: 1, hid: n < cov[k], flash: f && q > 0 && n >= f.at && n < f.at + f.n ? q : 0 })); }
function straw(c) {
  X.lineCap = 'round'; X.strokeStyle = '#1c0833'; X.lineWidth = 8; X.beginPath(); X.moveTo(0, G.h * .1); X.lineTo(G.w * .32, -G.h * .2); X.lineTo(G.w * .55, -G.h * .22); X.stroke(); X.strokeStyle = '#fff'; X.lineWidth = 4.500; X.stroke();
  X.beginPath(); X.arc(-G.w * .3, -2, G.w * .2, 0, 7); X.fillStyle = FL[c].c; X.fill(); X.strokeStyle = '#1c0833'; X.lineWidth = 2.500; X.stroke();
}
function burst(x, y, c, n) { if (calm()) return; for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 190; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: 2 + Math.random() * 4, c: k % 3 ? FL[c].c : '#fff', t: 0, T: .5 + Math.random() * .4 }); } }

const SKIN = ['#f3c69b', '#a9693f', '#e0a273', '#7c4a2d', '#f7d6b5'], SHIRT = ['#7d5cc9', '#5a4a9c', '#8f6bb0', '#6a55b8'];
const spot = k => { const n = guests.length, p = Math.min(62, (W - 14) / n); return { x: W / 2 + (k - (n - 1) / 2) * p, y: gh - 34, p }; };
function drawGuests(now) {
  const want = SB.nextVip(gs, L.v), vip = L.v && guests.find(g => L.v.includes(g.c) && !g.got) || null, bob = calm() ? 0 : 1;
  guests.forEach((g, k) => {
    const s = spot(k), r = Math.min(15, s.p * .33), first = g === vip, mad = first && now - nag < 700;
    let y = s.y + Math.sin(now / 420 + k) * 1.2 * bob, x = s.x; if (g.got) y -= Math.abs(Math.sin((now - g.got) / 230)) * 6 * bob; if (mad) x += Math.sin(now / 28) * 3;
    X.lineWidth = 2.500; X.strokeStyle = '#1c0833';
    X.beginPath(); X.ellipse(x, y + r * 2.1, r * 1.15, r * 1.3, 0, Math.PI, 0); X.closePath(); X.fillStyle = SHIRT[k % 4]; X.fill(); X.stroke();
    X.beginPath(); X.arc(x, y, r, 0, 7); X.fillStyle = SKIN[k % 5]; X.fill(); X.stroke();
    X.fillStyle = '#1c0833'; X.beginPath(); X.arc(x - r * .36, y - r * .1, 1.9, 0, 7); X.arc(x + r * .36, y - r * .1, 1.9, 0, 7); X.fill();
    X.beginPath(); X.lineWidth = 2; X.lineCap = 'round'; if (g.got) X.arc(x, y + r * .2, r * .42, .15, 3); else if (mad) X.arc(x, y + r * .75, r * .32, 3.5, 5.9); else { X.moveTo(x - r * .25, y + r * .45); X.lineTo(x + r * .25, y + r * .45); } X.stroke();
    if (first) { X.beginPath(); X.moveTo(x - r * .8, y - r * .75); X.lineTo(x - r * .9, y - r * 1.65); X.lineTo(x - r * .35, y - r * 1.2); X.lineTo(x, y - r * 1.8); X.lineTo(x + r * .35, y - r * 1.2); X.lineTo(x + r * .9, y - r * 1.65); X.lineTo(x + r * .8, y - r * .75); X.closePath(); X.fillStyle = '#ffd84a'; X.fill(); X.stroke(); }
    if (g.got) { X.save(); X.translate(x + r * .9, y + r * .5); X.scale(.17, .17); liquid([1, 1, 1, 1].map(() => ({ c: g.c, a: 1 })), 0); shell(); straw(g.c); X.restore(); return; }
    const R = Math.min(17, s.p * .4) * (first ? 1.08 + Math.sin(now / 200) * .06 * bob : 1), by = y - r * (first ? 1.9 : 1.35) - R - 3; // the order
    X.globalAlpha = want && !first ? .45 : 1;
    X.beginPath(); X.moveTo(x - 5, by + R - 3); X.lineTo(x, by + R + 6); X.lineTo(x + 5, by + R - 3); X.fillStyle = '#fff'; X.fill();
    X.beginPath(); X.arc(x, by, R, 0, 7); X.fillStyle = FL[g.c].c; X.fill(); X.lineWidth = 3; X.strokeStyle = first ? '#ffd84a' : '#fff'; X.stroke(); mark(g.c, x, by, R * .5); X.globalAlpha = 1;
  });
  plank(0, gh - 6, W, 14, '#ff9a2e', '#a34d0c');
}
function plank(x, y, w, h, a, b) { X.fillStyle = '#1c0833'; X.fillRect(x, y - 3, w, h + 6); X.fillStyle = a; X.fillRect(x, y, w, h * .5); X.fillStyle = b; X.fillRect(x, y + h * .5, w, h * .5); }

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(50, now - last); last = now; if (state === 'paused' || !L) return;
  const sp = (calm() ? 1.6 : 1) * (window.SMB.speed || 1); let ended = false;
  X.clearRect(0, 0, W, H); drawGuests(now);
  const rows = new Set(slots.slice(0, gs.length).map(s => Math.round(s.ty))); rows.forEach(y => plank(0, y + G.h + 4, W, 9, '#8a4bf0', '#4a1f96'));

  slots.forEach(s => { s.x += (s.tx - s.x) * Math.min(1, dt / 90); s.y += (s.ty - s.y) * Math.min(1, dt / 90); });
  const still = (k, g, wob) => {
    const s = slots[k], sh = now - (shake[k] || -1e4), up = sel === k ? G.h * .1 : 0; lift[k] = (lift[k] || 0) + (up - (lift[k] || 0)) * Math.min(1, dt / 45);
    X.save(); X.translate(s.x + (sh < 300 ? Math.sin(sh / 22) * 5 * (1 - sh / 300) : 0), s.y - lift[k]);
    const h = hint && (hint[0] === k || hint[1] === k); liquid(g, 0, wob); shell(sel === k ? '#ffd84a' : h ? '#7dffa8' : ''); X.restore();
  };
  gs.forEach((g, k) => { if (g == null || busy(k)) return; const d = now - (slots[k].wob || -1e4); still(k, layers(g, k), d < 900 ? Math.sin(d / 75) * .1 * (1 - d / 900) : sel === k && !calm() ? Math.sin(now / 160) * .035 : 0); });

  for (const p of pours) {
    p.t += dt * sp; const t2 = p.t - p.T1, q = cl(t2 / p.T2, 0, 1), left = p.n * (1 - q), v0 = p.from.length, th0 = tiltFor(v0), th1 = tiltFor(v0 - p.n * q), s = slots[p.j], a = slots[p.i];
    // the glass that fills
    const fill = p.n * cl((q - .06) / .94, 0, 1), dst = layers(p.to, p.j); for (let k = 0; k < p.n; k++) dst.push({ c: p.c, a: cl(fill - k, 0, 1) });
    const gone = p.hit && p.done; let top = 0; // a finished glass is drawn by its flight
    if (!gone) { X.save(); X.translate(s.x, s.y); top = liquid(dst, 0, q > 0 && q < 1 ? Math.sin(now / 60) * .045 : 0); X.restore(); }
    const surf = p.to.length + fill > .01 ? s.y + Math.min(G.h, top) : s.y + G.h - 3;
    // the glass that pours: its lip stays above the other glass
    const e1 = ease(cl(p.t / p.T1, 0, 1)), e3 = ease(cl((t2 - p.T2) / p.T3, 0, 1)), th = (t2 < 0 ? th0 * e1 : lerp(th1, 0, e3)) * -p.side, lipX = -p.side * G.w / 2;
    const px = s.x + p.side * 3 - lipX * Math.cos(th), py = s.y - 20 - lipX * Math.sin(th), gx = t2 < 0 ? lerp(p.x, px, e1) : lerp(px, a.x, e3), gy = t2 < 0 ? lerp(p.y, py, e1) - Math.sin(e1 * Math.PI) * 14 : lerp(py, a.y, e3);
    // the stream
    if (t2 > 0 && t2 < p.T2 + 90) {
      if (!p.snd) { p.snd = true; sfx('pour', p.T2 / sp / 1000, p.to.length); buzz('light'); }
      const lx = s.x + p.side * 3, ly = s.y - 20, head = lerp(ly, surf, cl(t2 / 70, 0, 1)), tail = lerp(ly, surf, cl((t2 - p.T2) / 90, 0, 1)), w = G.w * .17 * (.8 + .2 * Math.sin(now / 45));
      X.beginPath(); X.moveTo(lx + p.side * 2, tail); X.quadraticCurveTo(s.x, lerp(tail, head, .3), s.x + Math.sin(now / 50) * 1.2, head); X.lineCap = 'round'; X.strokeStyle = FL[p.c].c; X.lineWidth = w; X.stroke();
      X.strokeStyle = 'rgba(255,255,255,.45)'; X.lineWidth = w * .28; X.stroke();
      if (q < 1 && !calm() && Math.random() < .5) bits.push({ x: s.x, y: surf, vx: (Math.random() - .5) * 70, vy: -30 - Math.random() * 60, r: 1.5 + Math.random() * 2, c: FL[p.c].c, t: 0, T: .3 });
    }
    if (!gone) { X.save(); X.translate(s.x, s.y); shell(); X.restore(); }
    p.pose = () => {
      const src = layers(p.from, p.i); let out = p.n - left; for (let k = src.length - 1; k >= 0 && out > 0; k--) { const d = Math.min(1, out); src[k].a = 1 - d; out -= d; }
      X.save(); X.translate(gx, gy); X.rotate(th); liquid(src, th); shell(); X.restore();
    };
    if (p.t >= p.T1 + p.T2 && !p.hit) { p.hit = true; if (p.done) landed({ ...p, i: -1 }); slots[p.j].wob = now; }
    if (p.t >= p.T1 + p.T2 + p.T3) p.end = true;
  }
  pours.forEach(p => p.pose());
  pours.filter(p => p.end).forEach(p => { landed({ ...p, done: false }); slots[p.i].wob = now; ended = true; }); pours = pours.filter(p => !p.end);

  for (const f of flights) { // a finished smoothie: pop, then off to its guest
    f.t += dt * sp; const k = guests.indexOf(f.g), s = spot(k), a = cl(f.t / 420, 0, 1), b = ease(cl((f.t - 480) / 430, 0, 1)), z = (1 + Math.sin(a * Math.PI) * .22 + (a >= 1 ? .06 : 0)) * lerp(1, .17, b);
    X.save(); X.translate(lerp(f.x, s.x + 13, b), lerp(f.y, s.y + 6, b) - Math.sin(b * Math.PI) * 30 - Math.sin(a * Math.PI) * 14); X.translate(0, G.h / 2); X.scale(z, z); X.rotate(Math.sin(a * 9) * .07 * (1 - a) + b * .5 * (1 - b) * 4); X.translate(0, -G.h / 2);
    liquid([1, 1, 1, 1].map(() => ({ c: f.c, a: 1 })), 0); shell('#fff'); if (f.t > 110) straw(f.c); X.restore();
    if (f.t >= 910) { f.end = true; f.g.got = now; burst(s.x, s.y, f.c, 10); sfx('serve', guests.filter(g => g.got).length); buzz('light'); ended = true; }
  }
  flights = flights.filter(f => !f.end);
  bits = bits.filter(b => { b.t += dt / 1000; b.vy += dt * .42; b.x += b.vx * dt / 1000; b.y += b.vy * dt / 1000; X.globalAlpha = cl(2 - 2 * b.t / b.T, 0, 1); X.fillStyle = b.c; X.beginPath(); X.arc(b.x, b.y, b.r, 0, 7); X.fill(); return b.t < b.T; }); X.globalAlpha = 1;

  if (hint && !moving() && state === 'play') { // a pointer: first the glass to pick, then where to pour
    const k = sel === hint[0] ? hint[1] : hint[0], s = slots[k], y = s.y - 30 - Math.abs(Math.sin(now / 230)) * 9;
    X.beginPath(); X.moveTo(s.x, y + 18); X.lineTo(s.x - 14, y); X.lineTo(s.x - 5, y); X.lineTo(s.x - 5, y - 15); X.lineTo(s.x + 5, y - 15); X.lineTo(s.x + 5, y); X.lineTo(s.x + 14, y); X.closePath(); X.lineJoin = 'round'; X.strokeStyle = '#1c0833'; X.lineWidth = 6; X.stroke(); X.fillStyle = '#7dffa8'; X.fill();
  }
  if (ended && !moving()) settled();
  if (endAt && now > endAt) { endAt = 0; if (state === 'play') win(); }
}

/* ---------- sound, all made here ---------- */
let AC = null, noise = null;
function tone(f, dur, o) {
  o = o || {}; const t = AC.currentTime + (o.at || 0), s = AC.createOscillator(), g = AC.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || .14, t + .012); g.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(g).connect(AC.destination); s.start(t); s.stop(t + dur + .02);
}
function sfx(k, a, b) {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    if (k === 'tick') tone(520, .08, { to: 700 }); else if (k === 'tock') tone(480, .09, { to: 340 }); else if (k === 'no') { tone(190, .13, { type: 'triangle', to: 130 }); tone(170, .14, { type: 'triangle', to: 110, at: .1 }); }
    else if (k === 'reveal') { tone(700, .12, { to: 1200, v: .08 }); tone(1050, .16, { to: 1500, at: .07, v: .07 }); }
    else if (k === 'pop') { tone(300, .13, { to: 1100, v: .26 }); [784, 988, 1175].forEach((f, n) => tone(f, .22, { at: .08 + n * .06, v: .1, type: 'triangle' })); }
    else if (k === 'serve') tone(523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][(a || 1) - 1] / 12), .35, { type: 'triangle', v: .16 });
    else if (k === 'sad') [392, 330, 262].forEach((f, n) => tone(f, .3, { at: n * .16, type: 'triangle' }));
    else if (k === 'win') [523, 659, 784, 1047, 1319].forEach((f, n) => tone(f, .4, { at: n * .09, type: 'triangle', v: .15 }));
    else if (k === 'pour') { // running liquid: the pitch climbs as the glass fills
      if (!noise) { noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noise.getChannelData(0); for (let n = 0; n < d.length; n++) d[n] = Math.random() * 2 - 1; }
      const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 3.5; f.frequency.setValueAtTime(420 + b * 170, t); f.frequency.exponentialRampToValueAtTime(700 + b * 260 + a * 700, t + a);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .05); g.gain.setValueAtTime(.3, t + a * .85); g.gain.linearRampToValueAtTime(.0001, t + a + .06); s.connect(f).connect(g).connect(AC.destination); s.start(t); s.stop(t + a + .1);
      for (let n = 0; n < a * 14; n++) tone(300 + b * 120 + n * 28 + Math.random() * 120, .05, { at: n / 14 + Math.random() * .03, to: 700 + b * 150 + n * 40, v: .035 });
    }
  } catch (e) {}
}

/* ---------- input ---------- */
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let hit = -1;
  slots.slice(0, gs.length).forEach((s, k) => { if (Math.abs(x - s.tx) <= G.pitch / 2 && y > s.ty - 34 && y < s.ty + G.h + 18) hit = k; }); tap(hit);
});
$('undoBtn').onclick = undo; $('failUndo').onclick = undo; $('hintBtn').onclick = showHint; $('glassBtn').onclick = () => { if (state === 'play') addGlass(); }; $('failGlass').onclick = addGlass;
const again = () => { if (state === 'stuck') report(false, 0); start(level); };
['resetBtn', 'restartBtn', 'replayBtn', 'failRestart'].forEach(b => { $(b).onclick = again; });
$('nextBtn').onclick = () => start(level < SB_LEVELS.length ? level + 1 : 1); $('playBtn').onclick = () => start(prog().level);
$('grid').onclick = e => { const b = e.target.closest('button'); if (b) start(+b.dataset.n); };
document.querySelectorAll('.lvBtn').forEach(b => { b.addEventListener('click', menu); });
$('pauseBtn').onclick = () => { if (state !== 'play') return; state = 'paused'; $('pauseTag').textContent = `Level ${level} · ${guests.filter(g => !g.got).length} guests still waiting`; $('pauseOv').classList.add('show'); };
$('resumeBtn').onclick = () => { state = 'play'; $('pauseOv').classList.remove('show'); };
addEventListener('resize', () => layout(true));
menu(); requestAnimationFrame(frame);
window.SMB = { peek: () => ({ gs, state, level, pours: hist.length, sel, busy: !!moving(), cov: cov.slice(), vip: L.v }), at: k => { const r = cv.getBoundingClientRect(); return [r.left + slots[k].tx, r.top + slots[k].ty + G.h / 2]; } }; // for tests
})();
