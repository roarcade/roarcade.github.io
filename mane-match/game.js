/* Mane Match page: drawing, touch, sound, cards. The rules live in rules.js; this file plays back the phases they return. */
(function () {
'use strict';
const { Game, ROW, COL, BOOM, MANE, CROWN, ROAR_AT, isCol, isPow } = MM, LV = MM_LEVELS;
const NA = window.NA || { rewarded: () => Promise.resolve(true), reportRun() {}, haptic() {}, settings: {} };
const $ = id => document.getElementById(id), cv = $('cv'), cx = cv.getContext('2d');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const prog = store.get('mm_prog', { level: 1, best: 0, stars: {} });
const buzz = k => { try { NA.haptic(k); } catch (e) {} };
const calm = () => (NA.settings && NA.settings.reducedMotion) || matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLOR = ['#2ff3ff', '#ff4fb8', '#ffd84a', '#3fd864', '#c9a2ff', '#ff8a2e'], PLUM = '#2a0e3f';

/* ---------- pieces: each one has its own outline, not only its own colour (100 x 100, centre 0,0) ---------- */
function path(c, pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
function ink(c, fill, lw) { c.lineJoin = c.lineCap = 'round'; c.strokeStyle = PLUM; c.lineWidth = lw || 8; c.stroke(); c.fillStyle = fill; c.fill(); }
function shade(c, a, b) { const g = c.createLinearGradient(-25, -40, 25, 42); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
const ART = {
  0(c) { c.beginPath(); c.arc(0, 0, 37, 0, 7); ink(c, shade(c, '#c8fdff', '#12a5d8')); c.save(); c.clip(); c.strokeStyle = 'rgba(10,80,130,.55)'; c.lineWidth = 3; for (const y of [-20, 0, 20]) { c.beginPath(); c.moveTo(-40, y); c.lineTo(40, y); c.stroke(); } for (const r of [14, 28]) { c.beginPath(); c.ellipse(0, 0, r, 38, 0, 0, 7); c.stroke(); } c.restore(); c.fillStyle = '#fff'; c.fillRect(-22, -18, 11, 15); },
  1(c) { path(c, [[0, -34], [35, 36], [-35, 36]]); ink(c, shade(c, '#ff9ad8', '#e01f92')); c.save(); c.clip(); c.strokeStyle = '#fff'; c.lineWidth = 7; for (const y of [-6, 14, 34]) { c.beginPath(); c.moveTo(-40, y + 10); c.lineTo(40, y - 10); c.stroke(); } c.restore(); c.beginPath(); c.arc(0, -36, 10, 0, 7); ink(c, '#fff', 6); },
  2(c) { path(c, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 20 : 43, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), 3 + r * Math.sin(a)]; })); ink(c, shade(c, '#fff3a0', '#f2a900')); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(-9, -7, 5, 9, .6, 0, 7); c.fill(); },
  3(c) { path(c, [[-42, -27], [0, -7], [42, -27], [42, 27], [0, 7], [-42, 27]]); ink(c, shade(c, '#a8ffb0', '#12a544')); c.beginPath(); c.roundRect(-12, -15, 24, 30, 7); ink(c, '#eafff0', 6); },
  4(c) { c.save(); c.rotate(.72); c.beginPath(); c.roundRect(-9, -4, 18, 48, 8); ink(c, shade(c, '#7b4be0', '#4a1fa8')); c.beginPath(); c.arc(0, -20, 23, 0, 7); ink(c, shade(c, '#f4eaff', '#a874f5')); c.strokeStyle = 'rgba(74,31,168,.5)'; c.lineWidth = 3; for (const o of [-9, 0, 9]) { c.beginPath(); c.moveTo(o - 9, -32); c.lineTo(o + 9, -8); c.stroke(); } c.restore(); },
  5(c) { c.beginPath(); c.roundRect(-36, -29, 72, 60, 9); ink(c, shade(c, '#ffb469', '#e0560c')); c.strokeStyle = '#fff2d8'; c.lineWidth = 5; c.beginPath(); [[-32, 14], [-16, -6], [0, 14], [16, -6], [32, 14]].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); c.beginPath(); c.roundRect(-39, -35, 78, 15, 6); ink(c, '#fff2d8', 6); c.beginPath(); c.roundRect(-39, 22, 78, 13, 6); ink(c, '#ffd84a', 6); },
  [ROW](c) { c.beginPath(); c.roundRect(-38, -20, 76, 40, 20); ink(c, shade(c, '#fff', '#ffb0e4')); c.fillStyle = '#d61f95'; path(c, [[-34, 0], [-16, -14], [-16, 14]]); c.fill(); path(c, [[34, 0], [16, -14], [16, 14]]); c.fill(); c.fillRect(-9, -20, 5, 40); c.fillRect(4, -20, 5, 40); },
  [COL](c) { c.save(); c.rotate(Math.PI / 2); ART[ROW](c); c.restore(); },
  [BOOM](c) { c.beginPath(); c.roundRect(-35, -38, 70, 76, 12); ink(c, shade(c, '#6d5a92', '#241338')); c.beginPath(); c.arc(0, 10, 22, 0, 7); ink(c, '#ff5a4a', 5); c.beginPath(); c.arc(0, 10, 9, 0, 7); c.fillStyle = '#ffd84a'; c.fill(); c.beginPath(); c.arc(0, -23, 8, 0, 7); c.fillStyle = '#ffd84a'; c.fill(); },
  [MANE](c) { path(c, Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 32 : 45, a = i * Math.PI / 12; return [r * Math.cos(a), r * Math.sin(a)]; })); ink(c, shade(c, '#ffe27a', '#ff7a12'), 7); COLOR.forEach((k, i) => { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 25, i * Math.PI / 3, (i + 1) * Math.PI / 3); c.fillStyle = k; c.fill(); }); c.beginPath(); c.arc(0, 0, 10, 0, 7); ink(c, '#fff', 5); },
  [CROWN](c) { path(c, [[-40, -24], [-19, -2], [0, -36], [19, -2], [40, -24], [32, 32], [-32, 32]]); ink(c, shade(c, '#fff6b0', '#f0a000')); c.fillStyle = '#e5173f'; for (const x of [-17, 0, 17]) { c.beginPath(); c.arc(x, 18, 6, 0, 7); c.fill(); } },
  glit(c) { c.beginPath(); c.roundRect(-40, -40, 80, 80, 14); ink(c, shade(c, '#ff9be0', '#b02fd6'), 6); sparkle(c, -14, -12, 15); sparkle(c, 17, 14, 11); },
  box(c) { box(c, 1); }, box2(c) { box(c, 2); }
};
function sparkle(c, x, y, r) { path(c, [[x, y - r], [x + r * .25, y - r * .25], [x + r, y], [x + r * .25, y + r * .25], [x, y + r], [x - r * .25, y + r * .25], [x - r, y], [x - r * .25, y - r * .25]]); c.fillStyle = '#fff'; c.fill(); }
function box(c, hp) { c.beginPath(); c.roundRect(-44, -42, 88, 84, 10); ink(c, hp > 1 ? shade(c, '#8d93a8', '#3c4056') : shade(c, '#c98a4c', '#7a4418'), 7); c.strokeStyle = hp > 1 ? '#dfe4f5' : '#ffdca8'; c.lineWidth = 6; c.strokeRect(-33, -31, 66, 62); c.beginPath(); c.moveTo(-33, 0); c.lineTo(33, 0); c.stroke(); c.beginPath(); c.roundRect(-11, -9, 22, 18, 4); ink(c, '#ffd84a', 5); }
let spr = {};
function sprite(k, px) { const c = document.createElement('canvas'); c.width = c.height = Math.ceil(px); const g = c.getContext('2d'); g.scale(px / 100, px / 100); g.translate(50, 50); ART[k](g); return c; }
const ICON = {}; const icon = g => { const k = g.t === 'c' ? g.k : g.t === 'crown' ? CROWN : g.t; return ICON[k] || (ICON[k] = sprite(k, 108).toDataURL()); };

/* ---------- state ---------- */
let G = null, level = 1, L, state = 'menu', V = new Map(), vg = [], vb = [], left = [], queue = [], ph = null, T = 0, t0 = 0, chain = 0;
let cell = 48, ox = 0, oy = 0, dpr = 1, floor = null, after = null, sel = -1, want = null, idle = 0, hint = null, extra = false, bits = [], rays = [], shake = 0, shout = null, roared = false;
const X = i => i % G.w, Y = i => i / G.w | 0;

function start(n) {
  level = n; L = LV[n - 1]; G = new Game(L, Math.random() * 1e9 | 0);
  V = new Map(); G.p.forEach((p, i) => { if (p) V.set(p.id, { k: p.k, x: X(i), y: Y(i), s: 1, land: -9, drop: Y(i) }); });
  vg = [...G.glit]; vb = [...G.box]; left = G.left.slice(); queue = []; ph = null; after = null; sel = -1; want = null; idle = 0; hint = null; extra = false; bits = []; rays = []; shout = null; shake = 0; chain = 0; t0 = performance.now();
  state = 'play'; document.querySelectorAll('.overlay').forEach(o => o.classList.remove('show'));
  $('lvl').textContent = 'LEVEL ' + n; $('lname').textContent = L.name; charge(0); hud(); tip(); size(); queue.push({ t: 'intro' });
}
const TIPS = { 1: 'Swipe a piece to swap it. Line up three.', 2: 'Four in a row makes a streamer. Tap it to clear a line.', 3: 'Match on top of the glitter to sweep it up.', 4: 'An L or T of five makes a speaker. It goes boom.', 5: 'Clear below the crowns to bring them down.', 6: 'Match next to a road case to open it.', 7: 'Swap two power pieces for a bigger blast.', 8: 'Five in a row makes a golden mane. Swap it with any piece.', 16: 'Silver cases need two hits.' };
function tip(t) { $('tip').textContent = t || TIPS[level] || ''; }
function hud() {
  const m = $('moves'); m.firstElementChild.textContent = G.moves; m.classList.toggle('low', G.moves <= 5);
  const h = $('goals'); if (h.children.length !== left.length || h.dataset.l !== level + '') { h.dataset.l = level; h.innerHTML = G.goals.map(g => `<div class="goal"><img alt="" src="${icon(g)}"><b></b></div>`).join(''); }
  left.forEach((n, i) => { const e = h.children[i], b = e.lastElementChild, v = Math.max(0, n) + ''; if (b.dataset.v === v) return; b.dataset.v = v; e.classList.toggle('ok', n <= 0); b.innerHTML = n > 0 ? v : '<svg viewBox="0 0 24 24" fill="none" stroke="#9cf58a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-label="done"><path d="M4 13l5 6L20 5"/></svg>'; if (window.GUI) GUI.bump(b); });
}
function charge(n) { const r = $('roar'), full = n >= ROAR_AT; r.style.setProperty('--p', Math.round(100 * n / ROAR_AT)); if (full && !r.classList.contains('ready')) { sfx('ready'); if (!roared) tip("Leo is ready. Tap him for three free power pieces."); } r.classList.toggle('ready', full); }

/* ---------- layout ---------- */
function size() {
  const r = $('board').getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2.5); cv.width = r.width * dpr; cv.height = r.height * dpr; if (!G) return;
  cell = Math.floor(Math.min((r.width - 20) / G.w, (r.height - 20) / G.h, 72)); ox = (r.width - cell * G.w) / 2; oy = (r.height - cell * G.h) / 2;
  spr = {}; for (const k in ART) spr[k] = sprite(k, cell * dpr);
  floor = document.createElement('canvas'); floor.width = cv.width; floor.height = cv.height; const c = floor.getContext('2d'); c.scale(dpr, dpr);
  const tiles = g => { c.beginPath(); for (let i = 0; i < G.n; i++) if (!G.hole[i]) c.roundRect(ox + X(i) * cell - g, oy + Y(i) * cell - g, cell + 2 * g, cell + 2 * g, g + 3);
    for (let i = 0; i < G.n; i++) if (!G.hole[i]) { if (X(i) < G.w - 1 && !G.hole[i + 1]) c.rect(ox + (X(i) + .5) * cell, oy + Y(i) * cell - g, cell, cell + 2 * g); if (i + G.w < G.n && !G.hole[i + G.w]) c.rect(ox + X(i) * cell - g, oy + (Y(i) + .5) * cell, cell + 2 * g, cell); } };
  tiles(8); c.fillStyle = PLUM; c.fill(); tiles(5.5); c.fillStyle = '#ffd84a'; c.fill(); tiles(2.5); c.fillStyle = PLUM; c.fill();
  for (let i = 0; i < G.n; i++) if (!G.hole[i]) { c.beginPath(); c.roundRect(ox + X(i) * cell + 1, oy + Y(i) * cell + 1, cell - 2, cell - 2, 7); c.fillStyle = (X(i) + Y(i)) % 2 ? '#4b2183' : '#421a77'; c.fill(); }
  if (G.goals.some(g => g.t === 'crown')) G.end.forEach(i => { const x = ox + (X(i) + .5) * cell, y = oy + (Y(i) + 1) * cell - 4; c.beginPath(); c.moveTo(x - 9, y - 7); c.lineTo(x + 9, y - 7); c.lineTo(x, y); c.closePath(); c.fillStyle = '#ffd84a'; c.fill(); });
}
addEventListener('resize', size);

/* ---------- touch: swipe, or tap one then its neighbour; tap a power piece to set it off ---------- */
let down = null;
const cellAt = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - ox) / cell), y = Math.floor((e.clientY - r.top - oy) / cell); return !G || x < 0 || y < 0 || x >= G.w || y >= G.h ? -1 : y * G.w + x; };
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; const i = cellAt(e); idle = 0; hint = null; down = i < 0 ? null : { i, x: e.clientX, y: e.clientY }; if (!busy() && i >= 0 && !(sel >= 0 && G.near(sel, i))) sel = G.p[i] ? i : -1; });
addEventListener('pointermove', e => {
  if (!down || state !== 'play') return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * .33) return;
  const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)], i = down.i; down = null; sel = -1;
  if (busy()) { want = { d, x: X(i), y: Y(i), at: T }; return; } push(i, d);
});
addEventListener('pointerup', () => {
  if (!down) return; const i = down.i; down = null; if (state !== 'play' || busy()) return;
  if (sel >= 0 && sel !== i && G.near(sel, i)) { const a = sel; sel = -1; return go(a, i); }
  if (G.p[i] && isPow(G.p[i].k)) { sel = -1; go(i, i); }
});
addEventListener('pointercancel', () => { down = null; });
function push(i, d) { const x = X(i) + d[0], y = Y(i) + d[1]; if (x >= 0 && y >= 0 && x < G.w && y < G.h) go(i, y * G.w + x); }
const busy = () => ph || queue.length;
function go(a, b) {
  if (G.moves <= 0 || !G.p[a] || !G.p[b]) return;
  const log = G.act(a, b); chain = 0;
  if (!log) { sfx('no'); buzz('light'); queue.push({ t: 'nope', a, b, p: G.p[a], q: G.p[b] }); return; }
  buzz('light'); hud(); run(log, ended);
}
function run(log, then) { queue.push(...log); after = then; }
function ended() {
  if (G.won) { state = 'encore'; const spare = G.moves; stars = extra ? 1 : spare >= Math.ceil(L.moves * .25) ? 3 : spare >= Math.ceil(L.moves * .1) ? 2 : 1; say(spare ? 'Encore!' : 'You did it!'); sfx('win'); if (!spare) { queue.push({ t: 'wait', d: .9 }); after = win; return; } run([{ t: 'wait', d: .7 }, ...G.encore(Math.min(spare, 8))], win); return; }
  if (G.moves <= 0) { state = 'over'; queue.push({ t: 'wait', d: .5 }); after = fail; return; }
  if (want && T - want.at < 1.2) { const w = want; want = null; push(w.y * G.w + w.x, w.d); } want = null;
}
$('roar').onclick = () => { if (state !== 'play' || busy()) return; const log = G.roar(); if (!log) { tip('Clear more pieces to wake Leo up.'); return; } roared = true; idle = 0; hint = null; sel = -1; tip(); run(log, null); };

/* ---------- playback ---------- */
const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), clamp = v => Math.max(0, Math.min(1, v));
const V0 = 6, ACC = 34, VMAX = 17, ramp = (VMAX - V0) / ACC;
const fallen = t => t < ramp ? V0 * t + ACC * t * t / 2 : V0 * ramp + ACC * ramp * ramp / 2 + VMAX * (t - ramp);
function begin(p) {
  p.time = 0;
  if (p.left) { p.done = () => { left = p.left; hud(); charge(p.charge); }; }
  switch (p.t) {
    case 'intro': p.d = .55; break; case 'wait': p.d = p.d || .4; break;
    case 'swap': p.d = .15; sfx('swap'); break; case 'nope': p.d = .26; break;
    case 'convert': p.d = .45; sfx('make'); p.cells.forEach(c => { const o = { k: c.k, x: X(c.i), y: Y(c.i), s: 1, land: -9, pop: T }; dropAt(c.i); V.set(c.p.id, o); burst(c.i, '#fff', 4); }); break;
    case 'roar': p.d = .7; sfx('roar'); buzz('heavy'); shake = 1; say('ROAR!'); rays.push({ k: 'ring', x: G.w / 2, y: G.h, r: G.h * 1.2, t: T, d: .6, c: '#ffd84a' }); p.cells.forEach(c => { dropAt(c.i); V.set(c.p.id, { k: c.k, x: X(c.i), y: Y(c.i), s: 1, land: -9, pop: T + .25 }); burst(c.i, '#ffd84a', 6); }); break;
    case 'clear': {
      chain++; const w = Math.max(0, ...p.gone.map(g => g.wave), ...p.fx.map(f => f.wave)); p.d = .24 + w * .13 + (p.fx.length ? .1 : 0);
      if (!p.fx.length) sfx('match', chain); else buzz(p.fx.length > 2 ? 'heavy' : 'medium');
      if (chain >= 3) say(['Groovy!', 'What a party!', 'Roarsome!', 'King of the floor!'][Math.min(3, chain - 3)]);
      p.gone.forEach(g => { const v = V.get(g.p.id); if (v) { v.out = T + g.wave * .13; const b = p.born.find(b => b.from.includes(g.i)); if (b) v.to = [X(b.i), Y(b.i)]; } g.at = T + g.wave * .13; });
      p.fx.forEach(f => { f.at = T + f.wave * .13; }); p.glit.forEach(f => { f.at = T + f.wave * .13; }); p.box.forEach(f => { f.at = T + f.wave * .13; });
      p.todo = [...p.gone.map(g => [g.at, () => burst(g.i, COLOR[g.p.k] || '#fff', 5)]), ...p.fx.map(f => [f.at, () => flash(f)]), ...p.glit.map(f => [f.at, () => { vg[f.i] = f.n; burst(f.i, '#ff9be0', 5); sfx('glit'); }]), ...p.box.map(f => [f.at, () => { vb[f.i] = f.hp; burst(f.i, '#c98a4c', 7); sfx('box'); }])].sort((a, b) => a[0] - b[0]);
      break;
    }
    case 'fall': { let t = 0; while (fallen(t) < p.ticks) t += .01; p.d = t; p.movers.forEach(m => { if (!V.has(m.p.id)) V.set(m.p.id, { k: m.k, x: X((m.s[0][1] + G.w) % G.w), y: Y(m.s[0][1] + G.w) - 1, s: 1, land: -9 }); }); break; }
    case 'crown': p.d = .55; sfx('crown'); buzz('success'); p.out.forEach(o => { burst(o.i, '#ffd84a', 14); }); break;
    case 'shuffle': p.d = .8; say('Shuffle!'); sfx('make'); break;
  }
}
function dropAt(i) { for (const [id, v] of V) if (Math.round(v.x) === X(i) && Math.round(v.y) === Y(i) && !v.out) { V.delete(id); return; } }
function step(dt) {
  T += dt;
  for (let guard = 0; guard < 30; guard++) {
    if (!ph) { if (!queue.length) { if (after) { const f = after; after = null; f(); continue; } break; } ph = queue.shift(); begin(ph); }
    const p = ph; p.time += dt; const u = clamp(p.time / p.d);
    if (p.t === 'swap' || p.t === 'nope') {
      const e = p.t === 'swap' ? ease(u) : Math.sin(u * Math.PI) * .45, a = V.get(p.p.id), b = V.get(p.q.id), dx = (X(p.b) - X(p.a)) * e, dy = (Y(p.b) - Y(p.a)) * e;
      a.x = X(p.a) + dx; a.y = Y(p.a) + dy; b.x = X(p.b) - dx; b.y = Y(p.b) - dy;
    } else if (p.t === 'clear') { while (p.todo.length && p.todo[0][0] <= T) p.todo.shift()[1](); }
    else if (p.t === 'fall') {
      const q = u >= 1 ? p.ticks : fallen(p.time);
      for (const m of p.movers) {
        const v = V.get(m.p.id), s = m.s; let j = 0; while (j < s.length - 2 && s[j + 1][0] <= q) j++;
        const a = s[j], b = s[j + 1], f = clamp((q - a[0]) / Math.max(1, b[0] - a[0])), w = G.w, ax = (a[1] + w) % w, ay = Math.floor(a[1] / w);
        v.x = ax + (X(b[1]) - ax) * f; v.y = ay + (Y(b[1]) - ay) * f;
        if (!m.hit && q >= s[s.length - 1][0]) { m.hit = 1; v.land = T; if (!p.snd || T - p.snd > .05) { p.snd = T; sfx('land'); } }
      }
    } else if (p.t === 'crown') p.out.forEach(o => { const v = V.get(o.p.id); if (v) { v.y = Y(o.i) - Math.sin(u * 3) * .5; v.s = 1 + .4 * Math.sin(u * 3.1); v.top = 1; } });
    else if (p.t === 'shuffle') { if (u > .5 && !p.mid) { p.mid = 1; p.cells.forEach(c => { const v = V.get(c.p.id); v.x = X(c.i); v.y = Y(c.i); v.k = c.k; }); } p.cells.forEach(c => { if (!(isPow(c.k) || c.k === CROWN)) V.get(c.p.id).s = Math.abs(1 - 2 * u); }); }
    if (u < 1) break;
    if (p.t === 'clear') { (p.todo || []).forEach(f => f[1]()); p.gone.forEach(g => V.delete(g.p.id)); p.born.forEach(b => { V.set(b.p.id, { k: b.k, x: X(b.i), y: Y(b.i), s: 1, land: -9, pop: T }); }); if (p.born.length) { sfx('make'); buzz('medium'); } }
    if (p.t === 'crown') p.out.forEach(o => V.delete(o.p.id));
    if (p.t === 'shuffle') p.cells.forEach(c => { V.get(c.p.id).s = 1; });
    if (p.done) p.done(); ph = null; dt = 0;
  }
  if (state === 'play' && !busy()) { idle += dt; if (!hint && idle > (level === 1 && G.moves === L.moves ? .8 : 6)) hint = best(); }
  bits = bits.filter(b => { b.t += dt || 1 / 60; b.x += b.vx * .016; b.y += b.vy * .016; b.vy += .35; return b.t < b.d; }); rays = rays.filter(r => T - r.t < r.d); shake = Math.max(0, shake - .04);
}
function best() { let o = null, bv = -1e9; for (const m of G.actions()) { const c = G.clone(); c.act(m[0], m[1]); const v = MM.worth(c); if (v > bv) { bv = v; o = m; } } return o; }

function burst(i, c, n) { if (calm()) n = Math.min(n, 2); if (bits.length > 220) return; for (; n--;) { const a = Math.random() * 6.3, v = 2 + Math.random() * 5; bits.push({ x: X(i) + .5, y: Y(i) + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, c, t: 0, d: .35 + Math.random() * .35, r: Math.random() * 6, z: .08 + Math.random() * .09 }); } }
function flash(f) {
  const x = X(f.i), y = Y(f.i), add = (k, o) => rays.push(Object.assign({ k, x: x + .5, y: y + .5, t: T, d: .34, c: '#fff' }, o));
  if (f.k === ROW || f.k === 'cross') add('h', { z: .8 }); if (f.k === COL || f.k === 'cross') add('v', { z: .8 });
  if (f.k === 'wide') { add('h', { z: 2.6 }); add('v', { z: 2.6 }); }
  if (f.k === BOOM) add('ring', { r: 2.6, c: '#ff9a2e' }); if (f.k === 'big' || f.k === 'all') add('ring', { r: f.k === 'all' ? 9 : 4.8, c: '#ffd84a', d: .5 });
  if (f.k === MANE) f.cells.forEach(i => add('line', { x2: X(i) + .5, y2: Y(i) + .5, c: COLOR[f.c] || '#fff' }));
  if (!calm()) shake = Math.max(shake, f.k === ROW || f.k === COL ? .35 : .8); sfx(f.k === ROW || f.k === COL ? 'line' : f.k === MANE ? 'mane' : 'boom');
}
function say(t) { shout = { t, at: T }; }

/* ---------- drawing ---------- */
function draw() {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); if (!G || !floor) return;
  if (shake && !calm()) cx.translate((Math.random() - .5) * 9 * shake * dpr, (Math.random() - .5) * 9 * shake * dpr);
  cx.drawImage(floor, 0, 0); cx.scale(dpr, dpr); cx.translate(ox, oy); cx.scale(cell, cell);
  const put = (k, x, y, sx, sy, r) => { cx.save(); cx.translate(x + .5, y + .5); if (r) cx.rotate(r); cx.scale(sx, sy); cx.drawImage(spr[k], -.5, -.5, 1, 1); cx.restore(); };
  for (let i = 0; i < G.n; i++) if (vg[i]) { cx.beginPath(); cx.roundRect(X(i) + .03, Y(i) + .03, .94, .94, .12); cx.fillStyle = vg[i] > 1 ? '#e23cc0' : '#8f3fd0'; cx.fill(); cx.fillStyle = vg[i] > 1 ? '#ffe9fb' : '#e6b8ff'; [[.13, .15], [.86, .2], [.15, .85], [.84, .86], [.5, .1], [.5, .9]].forEach(([a, b], j) => { const r = .045 + .02 * Math.sin(T * 3 + i + j * 2); cx.beginPath(); cx.arc(X(i) + a, Y(i) + b, r, 0, 7); cx.fill(); }); }
  cx.save(); cx.beginPath(); for (let i = 0; i < G.n; i++) if (!G.hole[i]) cx.rect(X(i), Y(i), 1, 1); if (!(ph && ph.t === 'crown')) cx.clip();
  const zoom = ph && ph.t === 'intro' ? clamp(ph.time / ph.d) : 1, tops = [];
  for (const v of V.values()) {
    let sx = .9 * v.s, sy = sx, y = v.y, x = v.x, r = 0;
    if (zoom < 1) y -= (1 - ease(clamp(zoom * 1.6 - v.y / G.h * .3))) * (G.h + 1);
    const l = (T - v.land) / .2; if (l >= 0 && l < 1) { const q = Math.sin(l * Math.PI) * .13; sx *= 1 + q; sy *= 1 - q; y += q / 2; }
    if (v.pop != null) { const q = (T - v.pop) / .28; if (q < 0) continue; if (q < 1) { const z = 1 + .45 * Math.sin(q * Math.PI); sx *= z; sy *= z; } }
    if (isPow(v.k)) { const z = 1 + .035 * Math.sin(T * 5); sx *= z; sy *= z; }
    if (v.out != null) { const q = clamp((T - v.out) / .2); if (v.to) { x += (v.to[0] - x) * ease(q); y += (v.to[1] - y) * ease(q); sx *= 1 - q * .4; sy = sx; if (q >= 1) continue; } else { const z = q < .3 ? 1 + q * .6 : (1 - q) * 1.7; if (z <= 0) continue; sx *= z; sy *= z; r = q * .5; } }
    if (!busy() && sel >= 0 && X(sel) === v.x && Y(sel) === v.y) { cx.fillStyle = 'rgba(255,255,255,.28)'; cx.beginPath(); cx.roundRect(x + .03, y + .03, .94, .94, .14); cx.fill(); sx *= 1.08; sy *= 1.08; }
    if (hint && !busy()) { const [a, b] = hint, me = Math.round(v.y) * G.w + Math.round(v.x); if (me === a || me === b) { const o = Math.max(0, Math.sin(T * 5)) * .14, s = me === a ? 1 : -1; if (a === b) { sx *= 1 + o; sy *= 1 + o; } else { x += (X(b) - X(a)) * o * s; y += (Y(b) - Y(a)) * o * s; } } }
    if (v.top) tops.push([v.k, x, y, sx, sy]); else put(v.k, x, y, sx, sy, r);
  }
  for (let i = 0; i < G.n; i++) if (vb[i]) put(vb[i] > 1 ? 'box2' : 'box', X(i), Y(i), .98, .98);
  tops.forEach(a => put(...a)); 
  for (const f of rays) {
    const u = (T - f.t) / f.d; cx.globalAlpha = 1 - u; cx.fillStyle = cx.strokeStyle = f.c;
    if (f.k === 'h') { const w = G.w * Math.min(1, u * 2.4), z = f.z * (1 - u * .7); cx.fillRect(f.x - w, f.y - z / 2, 2 * w, z); } else if (f.k === 'v') { const w = G.h * Math.min(1, u * 2.4), z = f.z * (1 - u * .7); cx.fillRect(f.x - z / 2, f.y - w, z, 2 * w); }
    else if (f.k === 'ring') { cx.lineWidth = .5 * (1 - u) + .05; cx.beginPath(); cx.arc(f.x, f.y, f.r * Math.sqrt(u), 0, 7); cx.stroke(); cx.globalAlpha *= .25; cx.fill(); } else { cx.lineWidth = .14 * (1 - u); cx.beginPath(); cx.moveTo(f.x, f.y); cx.lineTo(f.x2, f.y2); cx.stroke(); }
    cx.globalAlpha = 1;
  }
  cx.restore();
  for (const b of bits) { cx.save(); cx.globalAlpha = 1 - b.t / b.d; cx.translate(b.x, b.y); cx.rotate(b.r + b.t * 9); cx.fillStyle = b.c; cx.fillRect(-b.z, -b.z / 2, 2 * b.z, b.z); cx.restore(); }
  if (shout) {
    const u = (T - shout.at) / 1; if (u > 1) shout = null; else { const z = u < .15 ? .5 + u * 4 : 1.1; cx.save(); cx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; cx.translate(G.w / 2, G.h * .42); cx.font = "400 .8px 'Lilita One', Rubik, sans-serif"; const s = Math.min(1, (G.w - .5) / cx.measureText(shout.t).width / 1.1) * z; cx.scale(s, s); cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = .26; cx.strokeStyle = PLUM; cx.strokeText(shout.t, 0, 0); cx.fillStyle = '#ffd84a'; cx.fillText(shout.t, 0, 0); cx.restore(); }
  }
}
let last = 0;
function loop(t) { const dt = Math.min(.034, (t - last) / 1000 || 0); last = t; if (G && state !== 'paused' && state !== 'menu') step(dt); draw(); requestAnimationFrame(loop); }

/* ---------- sound ---------- */
let AC = null, noise = null; const NOTE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
addEventListener('pointerdown', () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }, true);
function tone(f, d, v, type, to, wait) { const t = AC.currentTime + (wait || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d); }
function hiss(d, v, f) { if (!noise) { noise = AC.createBuffer(1, AC.sampleRate / 2, AC.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = AC.createBufferSource(), g = AC.createGain(), q = AC.createBiquadFilter(), t = AC.currentTime; s.buffer = noise; q.type = 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(AC.destination); s.start(t); s.stop(t + d); }
const heard = {};
function sfx(k, n) {
  if (!AC || (window.GUI && GUI.muted && GUI.muted())) return; const now = AC.currentTime; if (now - (heard[k] || -1) < .045) return; heard[k] = now;
  try { switch (k) {
    case 'swap': tone(330, .09, .08, 'sine', 480); break; case 'no': tone(200, .14, .1, 'triangle', 130); break;
    case 'match': { const f = NOTE[Math.min(n - 1, 8)]; tone(f, .2, .12); tone(f * 1.5, .22, .07, 'sine', 0, .05); break; }
    case 'land': tone(150, .06, .05, 'sine', 90); break; case 'glit': tone(1500, .14, .04, 'sine', 2300); break; case 'box': hiss(.14, .3, 700); tone(170, .12, .1, 'square', 80); break;
    case 'make': [0, .06, .12].forEach((w, i) => tone(660 * (1 + i * .25), .16, .08, 'triangle', 0, w)); break; case 'line': hiss(.28, .35, 2400); tone(900, .25, .07, 'sawtooth', 200); break;
    case 'boom': hiss(.35, .6, 220); tone(130, .4, .28, 'sine', 40); break; case 'mane': NOTE.slice(0, 7).forEach((f, i) => tone(f, .2, .07, 'triangle', 0, i * .035)); break;
    case 'roar': hiss(.6, .5, 420); tone(120, .6, .2, 'sawtooth', 60); break; case 'ready': tone(784, .15, .09); tone(1175, .3, .09, 'triangle', 0, .12); break;
    case 'crown': [784, 988, 1319].forEach((f, i) => tone(f, .3, .1, 'triangle', 0, i * .09)); break; case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .35, .11, 'triangle', 0, i * .1)); break; case 'lose': [440, 370, 294].forEach((f, i) => tone(f, .35, .1, 'triangle', 0, i * .18)); break;
  } } catch (e) {}
}

/* ---------- cards ---------- */
let stars = 0, asking = false;
function report(won, st) { try { NA.reportRun({ game: 'mane-match', score: won ? 100 + G.moves * 10 : 0, stars: st, level, won, durationMs: Math.round(performance.now() - t0), extra: { movesLeft: G.moves, extraMoves: extra } }); } catch (e) {} }
function win() {
  state = 'over'; prog.stars[level] = Math.max(prog.stars[level] || 0, stars); prog.best = Math.max(prog.best || 0, level); prog.level = Math.max(prog.level, Math.min(LV.length, level + 1)); store.set('mm_prog', prog); report(true, stars); buzz('success');
  $('winStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars); $('winTag').textContent = level === LV.length ? 'That was the last level. The floor is yours!' : `${L.name} · ${G.moves} ${G.moves === 1 ? 'move' : 'moves'} left`; $('nextBtn').textContent = level === LV.length ? 'ALL LEVELS' : 'NEXT LEVEL'; $('winOv').classList.add('show');
}
function fail() { sfx('lose'); buzz('fail'); $('failTag').textContent = 'So close! ' + G.goals.map((g, i) => left[i] > 0 ? `${left[i]} ${g.t === 'c' ? ['mirror ball', 'party hat', 'star', 'bow tie', 'mic', 'drum'][g.k] + (left[i] > 1 ? 's' : '') : g.t === 'glit' ? 'glitter' : g.t === 'box' ? (left[i] > 1 ? 'case hits' : 'case hit') : left[i] > 1 ? 'crowns' : 'crown'}` : '').filter(Boolean).join(', ') + ' to go.'; $('moreBtn').style.display = extra ? 'none' : ''; $('failOv').classList.add('show'); }
$('moreBtn').onclick = async () => { if (asking) return; asking = true; let ok = false; try { ok = await NA.rewarded('revive'); } catch (e) {} asking = false; if (!ok || state !== 'over') return; extra = true; G.moves += 5; state = 'play'; $('failOv').classList.remove('show'); hud(); };
const lost = () => { if (state === 'over' && !G.won) report(false, 0); };
$('retryBtn').onclick = () => { lost(); start(level); }; $('restartBtn').onclick = $('replayBtn').onclick = () => start(level);
$('nextBtn').onclick = () => level === LV.length ? menu() : start(level + 1);
$('pauseBtn').onclick = () => { if (state !== 'play') return; state = 'paused'; down = null; $('pauseTag').textContent = `Level ${level} · ${G.moves} moves left`; $('pauseOv').classList.add('show'); };
$('resumeBtn').onclick = () => { state = 'play'; $('pauseOv').classList.remove('show'); };
document.querySelectorAll('.lvBtn').forEach(b => { b.onclick = () => { lost(); menu(); }; });
function menu() {
  state = 'menu'; document.querySelectorAll('.overlay').forEach(o => o.classList.toggle('show', o.id === 'startOv')); $('playBtn').textContent = 'PLAY LEVEL ' + prog.level;
  $('grid').innerHTML = LV.map((l, i) => `<button class="u-btn${i + 1 <= prog.level ? '' : ' off'}" data-n="${i + 1}" aria-label="Level ${i + 1}, ${prog.stars[i + 1] || 0} stars"${i + 1 <= prog.level ? '' : ' disabled style="opacity:.4"'}><span>${i + 1}<small>${[1, 2, 3].map(s => `<i class="${(prog.stars[i + 1] || 0) >= s ? 'on' : ''}"></i>`).join('')}</small></span></button>`).join('');
}
$('grid').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) start(+b.dataset.n); }; $('playBtn').onclick = () => start(prog.level);
window.__mm = { get G() { return G; }, get state() { return state; }, busy, start, best, pos: i => { const r = cv.getBoundingClientRect(); return [r.left + ox + (X(i) + .5) * cell, r.top + oy + (Y(i) + .5) * cell]; }, V: () => V };
menu(); requestAnimationFrame(loop);
})();
