/* Merge Kitchen: the rules only (no drawing, no DOM), so the same game can wear another look.
   An item is a number: chain * 10 + step (step 1..6). The whole game is one plain JSON object `s`. */
(function (root) {
  'use strict';
  var COLS = 6, ROWS = 6, N = COLS * ROWS, TOP = 6, GLOW = 8;
  var CHAINS = [
    { id: 'snack', names: ['Cheese', 'Fries', 'Hot dog', 'Taco', 'Burger', 'Pizza'] },
    { id: 'drink', names: ['Ice cube', 'Soda can', 'Lemonade', 'Milkshake', 'Coconut', 'Party punch'] },
    { id: 'sweet', names: ['Candy', 'Cookie', 'Ice pop', 'Donut', 'Cupcake', 'Party cake'] }
  ];
  // one shift = its guests' orders, how many chains are open, and the kitchen part it repairs
  var SHIFTS = [
    { chains: 2, part: 'lights', name: 'Ceiling lights', orders: [[2], [4, 12], [15, 3]] },
    { chains: 2, part: 'cakes', name: 'Cake shelf', perk: 'New: sweets come out of the fridge', orders: [[4, 13], [15, 2], [5, 14]] },
    { chains: 3, part: 'stove', name: 'Stove', orders: [[23, 4], [24, 14], [5, 24]] },
    { chains: 3, part: 'fridge', name: 'Fridge', perk: 'The fridge gives bigger snacks more often', orders: [[25, 3], [15, 4], [5, 14, 23]] },
    { chains: 3, part: 'window', name: 'Serving window', orders: [[25, 4], [15, 23], [5, 13], [24, 14, 4]] },
    { chains: 3, part: 'disco', name: 'Disco ball', orders: [[15, 5], [25, 14], [5, 24], [6, 14, 23]] }
  ];
  var GUESTS = 6; // faces; number 6 is King Leo, who closes the last shift
  function chain(v) { return Math.floor(v / 10); }
  function step(v) { return v % 10; }
  function worth(v) { return Math.pow(2, step(v) - 1); }
  function rnd(s) { s.seed = (s.seed + 0x6D2B79F5) | 0; var t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  // after the 6 kitchen shifts the game goes on with made-up orders of the same size
  function shiftInfo(n) {
    if (n <= SHIFTS.length) return SHIFTS[n - 1];
    var r = { seed: n * 7919 }, orders = [];
    for (var g = 0; g < 4; g++) {
      var a = Math.floor(rnd(r) * 3), b = (a + 1 + Math.floor(rnd(r) * 2)) % 3;
      orders.push([a * 10 + (g % 2 ? 5 : 4 + (rnd(r) < .5 ? 1 : 0)), b * 10 + 3 + Math.floor(rnd(r) * 2)]);
    }
    return { chains: 3, part: null, name: null, orders: orders };
  }
  function newGame(seed) {
    var s = { v: 1, seed: seed | 0, board: [], shift: 0, open: [], next: 0, served: 0, moods: [], tips: 0, time: 0, glow: 0, binned: null, on: false, stars: {} };
    for (var i = 0; i < N; i++) s.board.push(0);
    [[14, 1], [15, 1], [20, 11], [21, 11]].forEach(function (p) { s.board[p[0]] = p[1]; });
    return s;
  }
  function startShift(s) {
    s.shift++; s.open = []; s.next = 0; s.served = 0; s.moods = []; s.tips = 0; s.time = 0; s.on = true; seat(s);
  }
  function seat(s) { // two guests at the counter at a time
    var o = shiftInfo(s.shift).orders;
    while (s.open.length < 2 && s.next < o.length) {
      var k = s.next++, want = o[k].map(function (v) { return { v: v, ok: false }; });
      var need = o[k].reduce(function (t, v) { return t + worth(v); }, 0);
      s.open.push({ id: s.shift * 10 + k, face: s.shift === 6 && k === o.length - 1 ? 6 : (s.shift * 2 + k) % GUESTS, want: want, need: need, wait: 0, calm: 25 + need * 3.2 });
    }
  }
  function mood(g) { return g.wait <= g.calm ? 3 : g.wait <= g.calm * 2 ? 2 : 1; }
  function tick(s, dt) { if (!s.on) return; s.time += dt; s.open.forEach(function (g) { g.wait += dt; }); }
  function wanted(s) { var w = []; s.open.forEach(function (g) { g.want.forEach(function (x) { if (!x.ok) w.push(x.v); }); }); return w; }
  function free(s) { return s.board.indexOf(0) < 0 ? -1 : s.board.reduce(function (n, v, i) { // the free cell nearest the fridge (bottom middle)
    if (v) return n; var d = (ROWS - 1 - Math.floor(i / COLS)) * 1.2 + Math.abs(i % COLS - 2.5); return n < 0 || d < s._d ? (s._d = d, i) : n; }, -1); }

  /* actions: each returns what happened, or null if not allowed */
  function pull(s) {
    var at = free(s); delete s._d; if (at < 0) return null;
    var n = shiftInfo(s.shift || 1).chains, w = [], tot = 0, c, big = s.glow >= GLOW, needs = wanted(s);
    for (c = 0; c < n; c++) { var hit = needs.some(function (v) { return chain(v) === c; }); w.push(hit ? 4 : big ? 0 : 1); tot += w[c]; }
    if (!tot) { w[0] = tot = 1; }
    var r = rnd(s) * tot; for (c = 0; c < n - 1 && r >= w[c]; c++) r -= w[c];
    var st = big ? 3 : rnd(s) < (s.shift > 4 ? .35 : .15) ? 2 : 1;
    if (big) s.glow = 0;
    s.board[at] = c * 10 + st;
    return { at: at, v: s.board[at], big: big };
  }
  function canMerge(a, b) { return !!a && a === b && step(a) < TOP; }
  function move(s, from, to) {
    var a = s.board[from], b = s.board[to];
    if (from === to || !a) return null;
    if (canMerge(a, b)) { s.board[from] = 0; s.board[to] = a + 1; s.glow = Math.min(GLOW, s.glow + 1); return { kind: 'merge', v: a + 1 }; }
    s.board[from] = b; s.board[to] = a; return { kind: b ? 'swap' : 'move', v: a };
  }
  function bin(s, i) { if (!s.board[i]) return null; s.binned = s.board[i]; s.board[i] = 0; return s.binned; }
  function unbin(s) { var at = free(s); delete s._d; if (!s.binned || at < 0) return null; s.board[at] = s.binned; s.binned = null; return { at: at, v: s.board[at] }; }
  // hand one board item to a guest
  function give(s, id, i) {
    var g = s.open.filter(function (x) { return x.id === id; })[0], v = s.board[i]; if (!g || !v) return null;
    var w = g.want.filter(function (x) { return !x.ok && x.v === v; })[0]; if (!w) return null;
    w.ok = true; s.board[i] = 0;
    var res = { v: v, done: false, tip: 0, mood: 0, end: false };
    if (g.want.every(function (x) { return x.ok; })) {
      var m = mood(g); res.done = true; res.mood = m; res.tip = g.need * m; s.tips += res.tip; s.moods.push(m); s.served++;
      s.open.splice(s.open.indexOf(g), 1); seat(s);
      if (!s.open.length) { s.on = false; res.end = true; res.stars = stars(s); s.stars[s.shift] = res.stars; }
    }
    return res;
  }
  function stars(s) { return Math.max(1, Math.round(s.moods.reduce(function (a, b) { return a + b; }, 0) / s.moods.length)); }
  function fixed(s) { return SHIFTS.slice(0, s.on ? s.shift - 1 : s.shift).map(function (x) { return x.part; }); }
  function valid(s) { return !!s && s.v === 1 && Array.isArray(s.board) && s.board.length === N && Array.isArray(s.open) && s.shift >= 0; }

  root.MK = { COLS: COLS, ROWS: ROWS, N: N, TOP: TOP, GLOW: GLOW, CHAINS: CHAINS, SHIFTS: SHIFTS, shiftInfo: shiftInfo, newGame: newGame, startShift: startShift,
    tick: tick, mood: mood, wanted: wanted, pull: pull, canMerge: canMerge, move: move, bin: bin, unbin: unbin, give: give, fixed: fixed, valid: valid, chain: chain, step: step };
})(typeof module !== 'undefined' ? module.exports : window);
