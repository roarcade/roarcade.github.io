/* Party Bus: drawing, input, sound and saves. The rules are in engine.js.
   The rules run ahead of the picture: a tap is judged at once, then the buses and guests act it out. */
(() => {
'use strict';
const $ = id => document.getElementById(id), KEY = 'pb_prog';
const COL = [ // main, dark lip, light deck
  ['#f23d55', '#8f1230', '#ffb3bd'], ['#2f86ff', '#123f9c', '#b5d6ff'], ['#ffd02e', '#a86a00', '#fff0ac'], ['#35c95a', '#0f6e30', '#b9f5c4'],
  ['#ff7ad0', '#a32a7c', '#ffd6f0'], ['#ff8a1f', '#96420a', '#ffd3a8'], ['#f2ecff', '#7d6ba6', '#cfc2ea']];
const NAME = ['red', 'blue', 'yellow', 'green', 'pink', 'orange', 'white'], PLUM = '#2a0e3f';
const SKIN = ['#ffd9b8', '#e8b088', '#b97b52', '#7d4d31'];
const TIPS = { 1: () => `The first guest wants the ${NAME[P.q[S.q]] || ''} bus. Tap it!`, 2: () => 'A bus drives off the way it faces. Clear its way first.',
  3: () => 'The bar on top shows the whole line. Plan ahead!', 4: () => 'Never fill the star stop and you keep 3 stars.' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- saves ---------- */
const prog = () => { try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && p.level) return p; } catch (e) {} return { level: 1, best: 0, stars: {} }; };
const save = p => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} };
const LAST = PB_LEVELS.length, nextUp = () => Math.min(prog().level, LAST);

/* ---------- state ---------- */
let P, S, level = 1, state = 'menu', stops = 5, spare = false, revived = 0, wantAdd = 0;
let buses = [], seatOf = [], guests = [], seen = 0, boardT = 0, queue = [], slots = [], hintBus = -1, over = '', bits = [], shake = 0;
const cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, G = {}, dirty = true;

function start(n) {
  level = n; P = PB.prepare(PB_LEVELS[n - 1]); S = PB.start(P); stops = P.stops; spare = false; revived = 0; seen = 0; boardT = 0;
  seatOf = []; queue = []; slots = Array(stops).fill(null); hintBus = -1; over = ''; bits = []; state = 'play';
  buses = P.buses.map((b, id) => ({ id, d: b[2], len: b[3], c: b[4], cap: P.caps[id], at: 'lot', seated: [], coming: 0, bump: 0, hit: 0, back: 0 }));
  guests = P.q.map((c, i) => ({ c, skin: SKIN[(i * 7 + c * 3) % 4], x: null, y: 0 }));
  document.querySelectorAll('.overlay').forEach(o => o.classList.remove('show'));
  window.__naT0 = performance.now(); layout(); hud();
}
function hud() {
  $('lvl').textContent = 'LEVEL ' + level;
  $('togo').textContent = guests.length - seen + ' to go';
  $('tip').textContent = state === 'play' && TIPS[level] && !over ? TIPS[level]() : ''; dirty = true;
}

/* ---------- layout: line on top, stops, then the lot with a road around it ---------- */
function layout() {
  const r = $('board').getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr; if (!P) return;
  const tall = H > 640, rows = 3, gh = tall ? 38 : 33, per = Math.floor((W - 24) / (tall ? 27 : 25));
  const lineY = 34, lineH = rows * gh + 8, stopY = lineY + lineH + 8, stopH = tall ? 104 : 88, road = tall ? 38 : 31, foot = TIPS[level] ? 46 : 8;
  const top = stopY + stopH + road, cell = Math.min((W - road * 2 - 8) / P.cols, (H - top - road - foot) / P.rows, 60);
  const lw = cell * P.cols, lh = cell * P.rows, lx = (W - lw) / 2, ly = top;
  G = { per, gh, gw: (W - 24) / per, rows, lineY, lineH, stopY, stopH, road, cell, lx, ly, lw, lh, roadY: ly - road / 2 };
  placeSlots(); guests.forEach((g, i) => { if (i >= seen) { const p = linePos(i - seen); g.x = p[0]; g.y = p[1]; } });
  buses.forEach(b => { if (b.at === 'lot') home(b); else if (b.at === 'stop') { const p = slotPos(b.slot); b.x = p[0]; b.y = p[1]; b.u = G.su; } });
  dirty = true;
}
function placeSlots() { G.sw = Math.min((W - 16) / stops, 84); G.sx = (W - G.sw * stops) / 2; G.su = Math.min((G.stopH - 8) / 3, G.sw * .98); }
const slotPos = i => [G.sx + G.sw * (i + .5), G.stopY + G.stopH / 2];
function linePos(k) { // a snake: the front of the line stands bottom left, next to the stops
  const row = Math.min(k / G.per | 0, G.rows), c = row === G.rows ? 0 : k % G.per, x = row % 2 ? G.per - 1 - c : c;
  return [12 + G.gw * (x + .5), G.lineY + 4 + G.gh * (G.rows - 1 - row + .5)];
}
const ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
function home(b) { const L = P.buses[b.id], v = b.d % 2 === 0; b.x = G.lx + G.cell * (L[0] + (v ? .5 : b.len / 2)); b.y = G.ly + G.cell * (L[1] + (v ? b.len / 2 : .5)); b.a = ANG[b.d]; b.u = G.cell; }
addEventListener('resize', layout);

/* ---------- moves ---------- */
cv.addEventListener('pointerdown', e => {
  if (state !== 'play' || over) return;
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 16;
  for (const b of buses) {
    if (b.at !== 'lot') continue;
    const v = b.d % 2 === 0, hw = G.cell * (v ? 1 : b.len) / 2, hh = G.cell * (v ? b.len : 1) / 2;
    const d = Math.hypot(Math.max(0, Math.abs(x - b.x) - hw), Math.max(0, Math.abs(y - b.y) - hh)); if (d < bd) { bd = d; best = b; }
  }
  if (best) tap(best);
});
function tap(b) {
  dirty = true;
  if (!PB.isFree(P, S, b.id)) { // drive up to the bus in the way, then roll back
    if (b.bump) return;
    const own = {}; buses.forEach(o => { if (S.lot & (1 << o.id)) PB.cells(P.buses[o.id]).forEach(c => own[c] = o); });
    const ray = PB.ray(P.buses[b.id], P.cols, P.rows), k = ray.findIndex(c => own[c]);
    b.bump = .001; b.far = k * G.cell + G.cell * .12; b.into = own[ray[k]]; sfx(150, .12, 'square'); haptic('medium'); return;
  }
  if (b.id === hintBus) hintBus = -1;
  if (S.w.length === stops - 1) { if (!spare) sfx(330, .2, 'square'); spare = true; b.star = true; }
  S = PB.move(P, S, b.id, (g, id) => { seatOf[g] = id; });
  b.at = 'out'; queue.push(b); over = PB.won(P, S) ? 'won' : PB.lost(P, S, stops) ? 'lost' : '';
  sfx(300, .16); haptic('light'); hud();
}
/* the next bus in the queue pulls out once a stop is free for it */
function launch() {
  const b = queue[0]; if (!b) return;
  let i = slots.findIndex((s, k) => !s && k < stops - 1); if (i < 0 && b.star && !slots[stops - 1]) i = stops - 1; if (i < 0) return;
  queue.shift(); slots[i] = b; b.slot = i; b.at = 'go';
  const [sx, sy] = slotPos(i), rd = G.road / 2, L = G.lx - rd, R = G.lx + G.lw + rd, T = G.roadY, B = G.ly + G.lh + rd;
  const pts = [[b.x, b.y]];
  if (b.d === 0) pts.push([b.x, T]); else if (b.d === 1) pts.push([R, b.y], [R, T]); else if (b.d === 3) pts.push([L, b.y], [L, T]);
  else { const s = b.x < W / 2 ? L : R; pts.push([b.x, B], [s, B], [s, T]); }
  pts.push([sx, T], [sx, sy]); drive(b, pts, 'stop');
}
function drive(b, pts, then) { b.path = pts; b.k = 0; b.then = then; }
function follow(b, dt) {
  let left = (calm ? 3000 : 820) * dt;
  while (left > 0 && b.k < b.path.length - 1) {
    const p = b.path[b.k + 1], dx = p[0] - b.x, dy = p[1] - b.y, d = Math.hypot(dx, dy);
    if (d > .5) { const want = Math.atan2(dx, -dy) + (b.back && b.k === 0 ? Math.PI : 0); let t = want - b.a; t = Math.atan2(Math.sin(t), Math.cos(t)); b.a += t * Math.min(1, dt * 16); }
    if (d <= left) { b.x = p[0]; b.y = p[1]; b.k++; left -= d; } else { b.x += dx / d * left; b.y += dy / d * left; left = 0; }
  }
  if (b.then === 'stop') b.u += (G.su - b.u) * Math.min(1, dt * 7);
  if (b.k >= b.path.length - 1) { if (b.then === 'stop') { b.at = 'stop'; b.u = G.su; b.a = 0; sfx(220, .06); } else b.at = 'gone'; }
}

/* ---------- each frame: true while something moves ---------- */
let walkers = [];
function step(dt) {
  let live = false; launch(); if (queue.length) live = true;
  for (const b of buses) {
    if (b.bump) { live = true; b.bump += dt / .32; if (b.bump >= .5 && b.into) { b.into.hit = 1; b.into = null; } if (b.bump >= 1) b.bump = 0; }
    if (b.hit) { live = true; b.hit = Math.max(0, b.hit - dt * 3); }
    if (b.at === 'go') { live = true; follow(b, dt); }
    if (b.at === 'stop' && b.a) { b.a *= .7; if (Math.abs(b.a) < .02) b.a = 0; live = true; }
    if (b.at === 'stop' && b.seated.length === b.cap) { // full: back out and drive off to the party
      live = true; b.at = 'go'; b.back = 1; slots[b.slot] = null; drive(b, [[b.x, b.y], [b.x, G.roadY], [W + 90, G.roadY]], 'gone'); cheer(b);
    }
  }
  boardT -= dt;
  while (boardT <= 0 && seen < guests.length && seatOf[seen] != null && buses[seatOf[seen]].at === 'stop') {
    const b = buses[seatOf[seen]], g = guests[seen]; walkers.push({ g, b, t: 0, x: g.x, y: g.y, seat: b.coming++ }); seen++; boardT = Math.max(boardT, 0) + .06; hud();
  }
  if (seen < guests.length && seatOf[seen] != null) live = true;
  walkers = walkers.filter(w => { live = true; w.t += dt / .2; if (w.t < 1) return true; w.b.seated.push(w.g); sfx(420 + w.b.seated.length * 60, .05); return false; });
  for (let i = seen; i < guests.length && i < seen + G.per * G.rows + 1; i++) {
    const g = guests[i], p = linePos(i - seen), dx = p[0] - g.x, dy = p[1] - g.y; if (Math.abs(dx) + Math.abs(dy) < .4) { g.x = p[0]; g.y = p[1]; continue; }
    live = true; const k = Math.min(1, dt * 14); g.x += dx * k; g.y += dy * k;
  }
  bits = bits.filter(p => { live = true; p.t += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < .9; });
  if (!live && over && state === 'play') { state = 'over'; over === 'won' ? win() : lose(); }
  return live;
}
function cheer(b) {
  [523, 659, 784].forEach((f, i) => setTimeout(() => sfx(f, .1), i * 60)); haptic('success');
  if (!calm) for (let i = 0; i < 16; i++) bits.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 260, vy: -80 - Math.random() * 220, t: 0, c: COL[i % 7][0] });
}
function win() {
  const st = revived ? 1 : spare ? 2 : 3, p = prog();
  p.stars[level] = Math.max(p.stars[level] || 0, st); p.level = Math.max(p.level, level + 1); p.best = Math.max(p.best || 0, level); save(p);
  window.__naReport({ game: 'party-bus', score: st, stars: st, level, won: true });
  $('winStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st);
  $('winTag').textContent = st === 3 ? guests.length + ' guests on their way to the party' : st === 2 ? 'Keep the star stop empty for 3 stars' : 'Win without the extra stop for more stars';
  $('nextBtn').textContent = level < LAST ? 'NEXT LEVEL' : 'ALL LEVELS';
  [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => sfx(f, .14), i * 90)); setTimeout(() => $('winOv').classList.add('show'), 250);
}
function lose() {
  const c = P.q[S.q]; $('failTag').textContent = `The next guest wanted a ${NAME[c]} bus, but every stop is taken.`;
  wantAdd = 0; if (revived < 2) for (const k of [1, 2]) if (!wantAdd && stops + k <= 7 && PB.solve(P, S, stops + k, 20000)) wantAdd = k; // only offer it when it can still be won
  $('reviveBtn').style.display = wantAdd ? '' : 'none'; $('reviveBtn').textContent = wantAdd === 2 ? 'ADD 2 STOPS (AD)' : 'ADD A STOP (AD)';
  sfx(140, .45, 'sawtooth'); haptic('fail'); setTimeout(() => $('failOv').classList.add('show'), 500);
}
const ad = kind => Promise.resolve(window.NA && NA.rewarded ? NA.rewarded(kind) : true).catch(() => false);
let asking = false;
async function revive() {
  if (asking || state !== 'over' || !wantAdd) return; asking = true; const ok = await ad('revive'); asking = false; if (!ok || state !== 'over') return;
  stops += wantAdd; while (slots.length < stops) slots.push(null);
  revived++; over = ''; state = 'play'; $('failOv').classList.remove('show'); layout(); hud();
}
async function hint() {
  if (asking || state !== 'play' || over) return;
  if (hintBus >= 0) return;
  const r = PB.solve(P, S, stops - 1, 20000) || PB.solve(P, S, stops, 40000);
  if (!r) { GUI.banner(r === null ? { title: 'No way out from here', sub: 'Restart, or keep going for an extra stop' } : { title: 'Leo is not sure either', sub: 'Try a bus the line wants soon' }); return; }
  const was = S; asking = true; const ok = await ad('hint'); asking = false;
  if (ok && was === S && state === 'play') { hintBus = r[0]; dirty = true; }
}

/* ---------- drawing ---------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
/* every colour also has its own shape, for players who can't tell the colours apart */
function mark(c, k, x, y, r) {
  const poly = (n, a, inner) => { c.beginPath(); const m = inner ? n * 2 : n; for (let i = 0; i < m; i++) { const q = a + i * 2 * Math.PI / m, s = inner && i % 2 ? r * inner : r; c.lineTo(x + Math.cos(q) * s, y + Math.sin(q) * s); } c.closePath(); c.fill(); };
  const U = -Math.PI / 2;
  if (k === 0) { c.beginPath(); c.arc(x, y, r * .85, 0, 7); c.fill(); } else if (k === 1) c.fillRect(x - r * .78, y - r * .78, r * 1.56, r * 1.56); else if (k === 2) poly(5, U, .45);
  else if (k === 3) poly(3, U); else if (k === 4) { c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .7, y - r * 1.5, x, y - r * .45); c.bezierCurveTo(x + r * .7, y - r * 1.5, x + r * 1.9, y - r * .3, x, y + r); c.fill(); }
  else if (k === 5) poly(4, U); else { c.fillRect(x - r * .3, y - r * .9, r * .6, r * 1.8); c.fillRect(x - r * .9, y - r * .3, r * 1.8, r * .6); }
}
/* an open-top party bus seen from above; it faces up before turning by its angle */
function drawBus(c, b, x, y, u, a) {
  const [m, dk, lt] = COL[b.c], w = u * .84, h = b.len * u - u * .14;
  c.save(); c.translate(x, y + u * .09); c.rotate(a); c.fillStyle = PLUM; rr(c, -w / 2 - 2, -h / 2 - 2, w + 4, h + 4, u * .27); c.fill(); c.fillStyle = dk; rr(c, -w / 2, -h / 2, w, h, u * .25); c.fill(); c.restore();
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = PLUM; rr(c, -w / 2 - 2, -h / 2 - 2, w + 4, h + 4, u * .27); c.fill();
  c.fillStyle = b.hit ? '#fff' : m; rr(c, -w / 2, -h / 2, w, h, [u * .25, u * .25, u * .14, u * .14]); c.fill();
  c.fillStyle = '#fff6c4'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * w * .33, -h / 2 + u * .08, u * .06, 0, 7); c.fill(); }
  // bonnet arrow: which way it drives
  const ay = -h / 2 + u * .3, r = u * .2; c.beginPath(); c.moveTo(0, ay - r * .95); c.lineTo(r * 1.25, ay + r * .7); c.lineTo(0, ay + r * .25); c.lineTo(-r * 1.25, ay + r * .7); c.closePath();
  c.lineJoin = 'round'; c.strokeStyle = PLUM; c.lineWidth = u * .1; c.stroke(); c.fillStyle = '#fff'; c.fill();
  // deck with seats
  const dy = -h / 2 + u * .56, dh = h - u * .65, dw = w - u * .16, n = b.cap / 2, sh = dh / n; c.fillStyle = 'rgba(42,14,63,.34)'; rr(c, -dw / 2, dy, dw, dh, u * .1); c.fill();
  for (let i = 0; i < b.cap; i++) {
    const sx = (i % 2 ? 1 : -1) * dw * .25, sy = dy + sh * ((i / 2 | 0) + .5), q = Math.min(dw * .21, sh * .4), g = b.seated[i];
    c.save(); c.translate(sx, sy); c.rotate(-a);
    if (g) { c.fillStyle = m; c.beginPath(); c.arc(0, q * .25, q, 0, 7); c.fill(); c.fillStyle = g.skin; c.beginPath(); c.arc(0, -q * .15, q * .72, 0, 7); c.fill(); }
    else { c.fillStyle = lt; mark(c, b.c, 0, 0, q * .85); }
    c.restore();
  }
  // party bulbs down the sides
  for (let i = 0; i < b.len * 3; i++) for (const s of [-1, 1]) { c.fillStyle = i % 2 ? '#fff' : '#ffd84a'; c.beginPath(); c.arc(s * (w / 2 - u * .035), -h / 2 + h * (i + 1.6) / (b.len * 3 + 1.4), u * .026, 0, 7); c.fill(); }
  c.restore();
}
function drawGuest(c, g, x, y, s) {
  const [m, dk] = COL[g.c]; c.lineWidth = 2; c.strokeStyle = PLUM;
  c.fillStyle = m; rr(c, x - s * .36, y - s * .08, s * .72, s * .56, s * .2); c.fill(); c.stroke();
  c.fillStyle = g.skin; c.beginPath(); c.arc(x, y - s * .24, s * .24, 0, 7); c.fill(); c.stroke();
  c.fillStyle = g.c === 6 || g.c === 2 ? PLUM : '#fff'; mark(c, g.c, x, y + s * .22, s * .15);
}
function draw() {
  const c = ctx, { lineY, lineH, stopY, stopH, road, cell, lx, ly, lw, lh } = G; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (!P) return;
  // whole line as a colour bar, next guests on the left
  const left = guests.length - seen, bw = W - 24, one = bw / Math.max(left, 1);
  c.fillStyle = PLUM; rr(c, 9, 7, bw + 6, 22, 11); c.fill(); c.save(); rr(c, 12, 10, bw, 16, 8); c.clip(); c.fillStyle = '#2c0f5c'; c.fillRect(12, 10, bw, 16);
  for (let i = seen; i < guests.length;) { let j = i; while (j < guests.length && guests[j].c === guests[i].c) j++; c.fillStyle = COL[guests[i].c][0]; c.fillRect(12 + (i - seen) * one, 10, (j - i) * one + .5, 16);
    c.fillStyle = PLUM; c.fillRect(12 + (j - seen) * one - .75, 10, 1.5, 16); i = j; }
  c.restore();
  // red carpet for the line
  c.fillStyle = PLUM; rr(c, 5, lineY - 3, W - 10, lineH + 6, 16); c.fill(); c.fillStyle = '#6f45b8'; rr(c, 8, lineY, W - 16, lineH, 13); c.fill();
  c.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 3; i += 2) c.fillRect(8, lineY + 4 + G.gh * i, W - 16, G.gh);
  if (left) { c.strokeStyle = '#ffd84a'; c.lineWidth = 3; const p = linePos(0); rr(c, p[0] - G.gw / 2 + 1, p[1] - G.gh / 2 + 1, G.gw - 2, G.gh - 2, 8); c.stroke(); }
  // road ring and lot
  c.fillStyle = PLUM; rr(c, lx - road - 3, ly - road - 3, lw + road * 2 + 6, lh + road * 2 + 6, 22); c.fill(); c.fillRect(0, G.roadY - road / 2 - 3, W, road + 3);
  c.fillStyle = '#43336b'; rr(c, lx - road, ly - road, lw + road * 2, lh + road * 2, 19); c.fill(); c.fillRect(0, G.roadY - road / 2, W, road);
  c.setLineDash([10, 9]); c.strokeStyle = 'rgba(255,240,180,.45)'; c.lineWidth = 2; rr(c, lx - road / 2, ly - road / 2, lw + road, lh + road, 12); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#7d63b3'; rr(c, lx - 2, ly - 2, lw + 4, lh + 4, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.09)';
  for (let y = 0; y < P.rows; y++) for (let x = y % 2; x < P.cols; x += 2) c.fillRect(lx + x * cell, ly + y * cell, cell, cell);
  // stops
  for (let i = 0; i < stops; i++) {
    const [x, y] = slotPos(i), w = G.sw - 7, star = i === stops - 1 && !revived; c.fillStyle = PLUM; rr(c, x - w / 2 - 2, y - stopH / 2 + 1, w + 4, stopH - 2, 12); c.fill();
    c.fillStyle = star && !spare ? '#a87414' : '#563a92'; rr(c, x - w / 2, y - stopH / 2 + 3, w, stopH - 6, 10); c.fill();
    if (star) { c.fillStyle = spare ? 'rgba(255,255,255,.18)' : '#ffd84a'; mark(c, 2, x, y, G.sw * .27); }
  }
  // guests: far ones first
  for (let i = Math.min(guests.length, seen + G.per * G.rows) - 1; i >= seen; i--) drawGuest(c, guests[i], guests[i].x, guests[i].y, G.gh * .86);
  // buses: parked, then moving
  for (const b of buses) if (b.at === 'lot' || b.at === 'out') {
    let x = b.x, y = b.y; if (b.bump) { const k = b.far * (1 - Math.abs(b.bump * 2 - 1)); x += PB.DIRS[b.d][0] * k; y += PB.DIRS[b.d][1] * k; }
    drawBus(c, b, x, y, b.u, b.a);
    if (b.id === hintBus) { const v = b.d % 2 === 0, w = cell * (v ? 1 : b.len), h = cell * (v ? b.len : 1), p = calm ? 0 : Math.sin(performance.now() / 150) * 2; c.strokeStyle = '#fff'; c.lineWidth = 5; rr(c, x - w / 2 - p, y - h / 2 - p, w + p * 2, h + p * 2, cell * .28); c.stroke(); }
  }
  for (const b of buses) if (b.at === 'stop' || b.at === 'go') drawBus(c, b, b.x, b.y, b.u, b.a);
  for (const w of walkers) { const t = w.t; drawGuest(c, w.g, w.x + (w.b.x - w.x) * t, w.y + (w.b.y - w.y) * t - Math.sin(t * Math.PI) * 16, G.gh * .86); }
  for (const p of bits) { c.fillStyle = p.c; c.globalAlpha = 1 - p.t / .9; c.fillRect(p.x - 3, p.y - 4, 6, 8); } c.globalAlpha = 1;
}
let last = 0;
function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; let live = false; if (P && (state === 'play' || state === 'over')) live = step(dt); if (live || dirty || hintBus >= 0) { dirty = false; draw(); } requestAnimationFrame(loop); }

/* ---------- sound and touch ---------- */
let AC = null;
function sfx(f, dur, type = 'triangle') {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (type === 'triangle' ? 1.35 : .6), t + dur);
    g.gain.setValueAtTime(type === 'triangle' ? .12 : .06, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(AC.destination); o.start(); o.stop(t + dur);
  } catch (e) {}
}
function haptic(k) { try { if (window.NA && NA.haptic) NA.haptic(k); } catch (e) {} }

/* ---------- menus ---------- */
function levels() {
  const p = prog(), top = nextUp(); $('grid').innerHTML = '';
  for (let n = 1; n <= LAST; n++) {
    const b = document.createElement('button'), s = p.stars[n] || 0; b.type = 'button'; b.className = n === top ? 'now' : ''; b.disabled = n > p.level && !window.PB_OPEN; b.setAttribute('aria-label', `Level ${n}, ${s} stars`);
    b.innerHTML = n + '<span>' + (s ? '<img src="ui/kit/star.webp" alt="">'.repeat(s) : '') + '</span>'; b.onclick = () => start(n); $('grid').appendChild(b);
  }
  $('levelsOv').classList.add('show');
}
const pause = () => { if (state !== 'play') return; state = 'paused'; $('pauseTag').textContent = `Level ${level} · ${guests.length - seen} guests to go`; $('pauseOv').classList.add('show'); };
$('playBtn').textContent = 'PLAY LEVEL ' + nextUp();
$('playBtn').onclick = () => start(nextUp());
$('levelsBtn').onclick = $('levelsBtn2').onclick = levels; $('levelsX').onclick = () => $('levelsOv').classList.remove('show');
$('nextBtn').onclick = () => level < LAST ? start(level + 1) : levels();
$('replayBtn').onclick = $('retryBtn').onclick = $('restartBtn').onclick = () => start(level);
$('resetBtn').onclick = () => { if (state === 'play' && !asking) start(level); };
$('reviveBtn').onclick = revive; $('hintBtn').onclick = hint; $('pauseBtn').onclick = pause;
$('resumeBtn').onclick = () => { $('pauseOv').classList.remove('show'); state = 'play'; dirty = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* the next level behind the start card, and a small picture on it */
start(nextUp()); state = 'menu'; $('tip').textContent = ''; $('startOv').classList.add('show');
{ const h = $('hero').getContext('2d'), bus = (c, len, seats) => ({ c, len, cap: len * 2, seated: SKIN.concat(SKIN).slice(0, seats).map(skin => ({ skin })) });
  h.fillStyle = '#43336b'; h.fillRect(0, 0, 480, 300); h.fillStyle = '#7d63b3'; h.fillRect(0, 0, 480, 84); [0, 0, 1, 2, 2, 1, 0].forEach((c, i) => drawGuest(h, { c, skin: SKIN[i % 4] }, 48 + i * 64, 44, 66));
  drawBus(h, bus(2, 3, 2), 130, 142, 66, Math.PI / 2); drawBus(h, bus(1, 2, 1), 88, 236, 66, -Math.PI / 2); drawBus(h, bus(0, 3, 6), 330, 196, 86, Math.PI / 2 - .12); }
if (/[?&]dev\b/.test(location.search)) window.__PB = { start, get s() { return { S, P, state, over, stops, spare, G, buses }; }, solve: () => PB.solve(P, S, stops - 1) || PB.solve(P, S, stops) };
requestAnimationFrame(loop);
})();
