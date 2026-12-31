/* Block Party rules: board, shapes, dealing, levels, score. No drawing and no page access, so the same file runs
   in the game, in the Node test (block-party/test.js) and later in a playable-ad template.
   A state is plain JSON, so a run can be saved after every move. */
(function (root) {
  'use strict';
  var W = 7, H = 8, N = W * H, HAND = 3, BAND = 5, REST = 3; // REST = drops without a line before a band member takes a break

  /* ---------- shapes (fixed direction, like the player sees them) ---------- */
  // rows of x; c = guest colour 0..5; e = easy, m = medium, h = hard weight
  var SHAPES = [];
  function add(name, rows, c, tier, w) {
    var cells = []; rows.forEach(function (r, y) { r.split('').forEach(function (ch, x) { if (ch === 'x') cells.push([x, y]); }); });
    SHAPES.push({ name: name, cells: cells, w: rows[0].length, h: rows.length, c: c, tier: tier, p: w });
  }
  add('dot', ['x'], 2, 0, 2);
  add('duo-h', ['xx'], 1, 0, 4); add('duo-v', ['x', 'x'], 1, 0, 4);
  add('trio-h', ['xxx'], 1, 0, 5); add('trio-v', ['x', 'x', 'x'], 1, 0, 5);
  add('bend-1', ['xx', 'x.'], 3, 0, 3); add('bend-2', ['xx', '.x'], 3, 0, 3); add('bend-3', ['x.', 'xx'], 3, 0, 3); add('bend-4', ['.x', 'xx'], 3, 0, 3);
  add('conga-h', ['xxxx'], 0, 1, 4); add('conga-v', ['x', 'x', 'x', 'x'], 0, 1, 4);
  add('table', ['xx', 'xx'], 2, 1, 5);
  add('hook-1', ['x.', 'x.', 'xx'], 4, 1, 2); add('hook-2', ['.x', '.x', 'xx'], 4, 1, 2); add('hook-3', ['xxx', 'x..'], 4, 1, 2); add('hook-4', ['xxx', '..x'], 4, 1, 2);
  add('hook-5', ['x..', 'xxx'], 4, 1, 2); add('hook-6', ['..x', 'xxx'], 4, 1, 2);
  add('tee-1', ['xxx', '.x.'], 5, 1, 2); add('tee-2', ['.x.', 'xxx'], 5, 1, 2); add('tee-3', ['x.', 'xx', 'x.'], 5, 1, 2); add('tee-4', ['.x', 'xx', '.x'], 5, 1, 2);
  add('step-1', ['xx.', '.xx'], 3, 2, 2); add('step-2', ['.xx', 'xx.'], 3, 2, 2); add('step-3', ['x.', 'xx', '.x'], 3, 2, 2); add('step-4', ['.x', 'xx', 'x.'], 3, 2, 2);
  add('sofa-1', ['x.x', 'xxx'], 0, 2, 2); add('sofa-2', ['xxx', 'x.x'], 0, 2, 2);
  add('corner-1', ['x..', 'x..', 'xxx'], 4, 2, 1); add('corner-2', ['..x', '..x', 'xxx'], 4, 2, 1);
  add('star', ['.x.', 'xxx', '.x.'], 5, 2, 2);
  var DOT = 0, SMALL = [0, 1, 2]; // indexes used for the last-chance hand
  var byName = {}; SHAPES.forEach(function (s, i) { byName[s.name] = i; });

  /* ---------- random numbers that depend only on the state ---------- */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mix(a, b) { return Math.imul(a ^ (b + 0x9E3779B9 | 0), 0x85EBCA6B) ^ (b << 13); }

  /* ---------- lines ---------- */
  var LINES = []; // 0..H-1 rows, then W columns
  for (var y = 0; y < H; y++) { var r = []; for (var x = 0; x < W; x++) r.push(y * W + x); LINES.push(r); }
  for (x = 0; x < W; x++) { r = []; for (y = 0; y < H; y++) r.push(y * W + x); LINES.push(r); }
  // g: 0 = free, else a guest (group * 8 + colour + 1). blk: 1 = speaker (not part of the floor).
  function fits(g, blk, sh, px, py) {
    if (px < 0 || py < 0 || px + sh.w > W || py + sh.h > H) return false;
    for (var i = 0; i < sh.cells.length; i++) { var k = (py + sh.cells[i][1]) * W + px + sh.cells[i][0]; if (g[k] || blk[k]) return false; }
    return true;
  }
  function spots(g, blk, sh) { var o = []; for (var y = 0; y <= H - sh.h; y++) for (var x = 0; x <= W - sh.w; x++) if (fits(g, blk, sh, x, y)) o.push([x, y]); return o; }
  function fitsAny(g, blk, sh) { for (var y = 0; y <= H - sh.h; y++) for (var x = 0; x <= W - sh.w; x++) if (fits(g, blk, sh, x, y)) return true; return false; }
  function fullLines(g, blk) {
    var out = [];
    for (var l = 0; l < LINES.length; l++) { var c = LINES[l], ok = true; for (var i = 0; i < c.length; i++) if (!g[c[i]] && !blk[c[i]]) { ok = false; break; } if (ok) out.push(l); }
    return out;
  }
  function linesIf(g, blk, sh, px, py) { // which lines would clear if this shape landed here
    var t = g.slice(); sh.cells.forEach(function (c) { t[(py + c[1]) * W + px + c[0]] = 1; }); return fullLines(t, blk);
  }
  /* one drop on {g, band, dry}; changes them in place. Shared by the game, the dealer and the test bot. */
  function drop(s, blk, sh, px, py, val) {
    var ev = { cells: [], lines: [], cleared: [], encore: null }, i;
    sh.cells.forEach(function (c) { var k = (py + c[1]) * W + px + c[0]; s.g[k] = val; ev.cells.push(k); });
    ev.lines = fullLines(s.g, blk);
    if (ev.lines.length) {
      ev.lines.forEach(function (l) { LINES[l].forEach(function (k) { if (s.g[k]) { ev.cleared.push([k, s.g[k]]); s.g[k] = 0; } }); });
      s.band = Math.min(BAND, s.band + ev.lines.length); s.dry = 0;
      if (s.band === BAND) { // the whole band is on stage: they play, and the fullest line left dances off too
        var best = -1, bf = 0;
        for (var l = 0; l < LINES.length; l++) { var n = 0, o = 0; for (i = 0; i < LINES[l].length; i++) { var k = LINES[l][i]; if (!blk[k]) { o++; if (s.g[k]) n++; } } if (n && n / o > bf) { bf = n / o; best = l; } }
        ev.encore = { line: best, cleared: [] };
        if (best >= 0) LINES[best].forEach(function (k) { if (s.g[k]) { ev.encore.cleared.push([k, s.g[k]]); s.g[k] = 0; } });
        s.band = 0;
      }
    } else if (++s.dry >= REST) { s.dry = 0; if (s.band) s.band--; }
    return ev;
  }

  /* ---------- dealing: every shape fits now, and all three fit in some order ---------- */
  function canPlaceAll(s, blk, ids) {
    var budget = 6000;
    function go(st, left) {
      if (!left.length) return true;
      for (var a = 0; a < left.length; a++) {
        if (left.indexOf(left[a]) < a) continue;
        var sh = SHAPES[left[a]], sp = spots(st.g, blk, sh), rest = left.slice(0, a).concat(left.slice(a + 1));
        for (var i = 0; i < sp.length; i++) {
          if (--budget < 0) return false;
          var t = { g: st.g.slice(), band: st.band, dry: st.dry }; drop(t, blk, sh, sp[i][0], sp[i][1], 1);
          if (go(t, rest)) return true;
        }
      }
      return false;
    }
    return go({ g: s.g, band: s.band, dry: s.dry }, ids);
  }
  function deal(s) {
    var R = rng(mix(s.seed, s.deals * 7919 + 1)), ids, t, i;
    s.deals++;
    if (s.first && s.deals === 1) { ids = s.first.slice(); if (canPlaceAll(s, s.blk, ids)) { s.tray = ids; return; } }
    var hard = s.mode === 'endless' ? Math.min(1, s.placed / 90) : Math.min(1, (s.level - 1) / 19);
    var tw = [1.5 - .8 * hard, 1, hard * .9];
    function pick(ease) {
      var sum = 0, w = SHAPES.map(function (q) { var v = q.p * (q.tier === 0 ? tw[0] + ease : tw[q.tier] * (1 - ease * .9)); sum += v; return v; }), v = R() * sum;
      for (var i = 0; i < w.length; i++) if ((v -= w[i]) <= 0) return i; return DOT;
    }
    function helper() { // a shape that can finish a line right now, if there is one
      var o = []; SHAPES.forEach(function (sh, i) { if (sh.cells.length < 2) return; if (spots(s.g, s.blk, sh).some(function (p) { return linesIf(s.g, s.blk, sh, p[0], p[1]).length; })) o.push(i); });
      return o.length ? o[R() * o.length | 0] : -1;
    }
    for (t = 0; t < 40; t++) {
      var ease = Math.min(1, t / 25); ids = [];
      if (R() < .75 - .3 * hard) { var hp = helper(); if (hp >= 0) ids.push(hp); }
      while (ids.length < HAND) { var c = pick(ease); if (ids.indexOf(c) < 0 || R() < .15) ids.push(c); }
      for (i = ids.length - 1; i > 0; i--) { var j = R() * (i + 1) | 0, q = ids[i]; ids[i] = ids[j]; ids[j] = q; }
      if (ids.every(function (id) { return fitsAny(s.g, s.blk, SHAPES[id]); }) && canPlaceAll(s, s.blk, ids)) { s.tray = ids; return; }
    }
    s.tray = [DOT, DOT, DOT]; // always works: a full floor clears itself, so there is always a free tile
  }
  /* "revive": three small shapes that all fit */
  function revive(s) {
    var R = rng(mix(s.seed, s.placed + 555)), t, ids; s.revived = true; s.over = null;
    for (t = 0; t < 30; t++) { ids = [0, 1, 2].map(function () { return SMALL[R() * SMALL.length | 0]; }); if (ids.every(function (id) { return fitsAny(s.g, s.blk, SHAPES[id]); }) && canPlaceAll(s, s.blk, ids)) { s.tray = ids; return; } }
    s.tray = [DOT, DOT, DOT];
  }

  /* ---------- levels ---------- */
  var LEVELS = 20;
  // speakers cut the floor into other outlines
  var PATTERNS = [
    ['0,0', '6,0'], ['0,7', '6,7'], ['3,3', '3,4'], ['0,0', '6,0', '0,7', '6,7'],
    ['1,1', '5,1', '1,6', '5,6'], ['0,3', '0,4', '6,3', '6,4'], ['2,2', '4,5'], ['3,0', '3,7'], ['0,0', '1,0', '5,7', '6,7'], ['3,1', '1,4', '5,4']
  ];
  // drops for three stars (from block-party/test.js --par)
  var PAR = [6, 8, 14, 11, 10, 15, 18, 20, 16, 18, 23, 24, 23, 19, 26, 33, 25, 33, 30, 33];
  function zeros() { var a = []; for (var i = 0; i < N; i++) a.push(0); return a; }
  function blank(mode, level, seed) {
    return { v: 1, mode: mode, level: level, seed: seed | 0, g: zeros(), blk: zeros(), star: zeros(), tray: [null, null, null], first: null,
      band: 0, dry: 0, score: 0, placed: 0, lines: 0, deals: 0, gid: 1, revived: false, need: 0, got: 0, over: null };
  }
  function newLevel(n, attempt) {
    var s = blank('level', n, mix(n * 104729, (attempt || 0) % DEALS)), R = rng(n * 7919 + 77), i, k;
    if (n === 1) { // the first move of the game: one shape finishes a row
      [35, 36, 40, 41].forEach(function (k) { s.g[k] = s.gid++ * 8 + 7; });
      s.star[38] = 1; s.star[17] = 1; s.need = 2; s.first = [byName['trio-h'], byName['table'], byName['duo-v']];
    } else {
      if (n >= 5 && n % 5 !== 1) PATTERNS[(n * 3 + 1) % PATTERNS.length].forEach(function (p) { p = p.split(','); s.blk[p[1] * W + +p[0]] = 1; });
      var stars = Math.min(8, 2 + Math.floor(n / 3)), dbl = n < 7 ? 0 : Math.min(4, 1 + Math.floor((n - 7) / 4)), walls = n < 3 ? 0 : Math.min(14, 3 + Math.floor(n / 2));
      if (n % 5 === 0) walls += 3; // every fifth floor starts crowded
      for (i = 0; i < 400 && s.need < stars; i++) { k = R() * N | 0; if (s.blk[k] || s.star[k] || near(s.star, k)) continue; s.star[k] = 1; s.need++; }
      for (k = 0; k < N && dbl; k++) { var q = (k * 11 + n * 5) % N; if (s.star[q] === 1) { s.star[q] = 2; s.need++; dbl--; } }
      for (i = 0; i < 400 && walls; i++) { k = R() * N | 0; if (s.blk[k] || s.g[k]) continue; s.g[k] = s.gid++ * 8 + 7; if (fullLines(s.g, s.blk).length) { s.g[k] = 0; continue; } walls--; }
    }
    deal(s); return s;
  }
  function near(a, k) { var x = k % W, y = k / W | 0; return (x && a[k - 1]) || (x < W - 1 && a[k + 1]) || (y && a[k - W]) || (y < H - 1 && a[k + W]); }
  var DEALS = 10; // each level has this many different deals; a retry moves to the next. The test wins every one.
  function newEndless(seed) { var s = blank('endless', 0, seed); dropStar(s); dropStar(s); deal(s); return s; }
  function dropStar(s) { var R = rng(mix(s.seed, s.placed * 31 + s.got + 9)); for (var i = 0; i < 200; i++) { var k = R() * N | 0; if (!s.star[k] && !near(s.star, k)) { s.star[k] = 1; return k; } } }

  /* ---------- a move ---------- */
  function place(s, slot, px, py) {
    var id = s.tray[slot]; if (id == null || s.over) return null;
    var sh = SHAPES[id]; if (!fits(s.g, s.blk, sh, px, py)) return null;
    var mult = 1 + s.band, ev = drop(s, s.blk, sh, px, py, s.gid++ * 8 + sh.c + 1);
    s.tray[slot] = null; s.placed++; s.lines += ev.lines.length;
    ev.mult = mult; ev.gain = sh.cells.length + 10 * ev.lines.length * (ev.lines.length + 1) / 2 * mult;
    ev.stars = [];
    var all = ev.cleared.map(function (c) { return [c[0], 0]; }).concat(ev.encore ? ev.encore.cleared.map(function (c) { return [c[0], 1]; }) : []);
    all.forEach(function (c) { if (s.star[c[0]]) { s.star[c[0]]--; s.got++; ev.stars.push(c); } });
    if (ev.encore) ev.gain += 150;
    ev.empty = ev.lines.length > 0 && !s.g.some(Boolean); if (ev.empty) ev.gain += 100;
    if (s.mode === 'endless') { ev.gain += 50 * ev.stars.length; ev.stars.forEach(function () { dropStar(s); }); }
    s.score += ev.gain;
    if (s.mode === 'level' && s.got >= s.need) { s.over = 'won'; return ev; }
    if (s.tray.every(function (t) { return t == null; })) { deal(s); ev.dealt = true; }
    if (stuck(s)) s.over = 'stuck';
    return ev;
  }
  function stuck(s) { return !s.tray.some(function (id) { return id != null && fitsAny(s.g, s.blk, SHAPES[id]); }); }
  function par(n) { return PAR[n - 1] || 30; }
  function starsFor(s) { var p = par(s.level); return s.placed <= p ? 3 : s.placed <= Math.ceil(p * 1.5) ? 2 : 1; }

  var api = { W: W, H: H, N: N, BAND: BAND, REST: REST, LEVELS: LEVELS, DEALS: DEALS, SHAPES: SHAPES, LINES: LINES, byName: byName,
    fits: fits, spots: spots, fitsAny: fitsAny, linesIf: linesIf, drop: drop, canPlaceAll: canPlaceAll, newLevel: newLevel, newEndless: newEndless,
    place: place, revive: revive, stuck: stuck, par: par, starsFor: starsFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BPRules = api;
})(this);
