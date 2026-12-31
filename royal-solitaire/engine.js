/* Royal Solitaire rules: no DOM, no look. Works in the browser (window.RS) and in Node (tools and checks).
   Ranks 1..13 (ace..king). A card can be played when it is one higher or lower than the open card; king and ace connect. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./levels.js')); else root.RS = make(root.RS_LEVELS); })(this, function (LEVELS) {
  'use strict';
  var GIFT = 5;              // every 5 streak points give a gift: a card, then a wild, then a card...
  var KING = 13;             // Leo: a king counts double in a streak
  var UNDOS = 3, FIVES = 2;  // per level
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function near(a, b) { var d = Math.abs(a - b); return d === 1 || d === 12; }

  /* layout rows [y, [x...]] in card units, in stacking order: a later card covers every earlier one it overlaps */
  function layout(n) {
    var c = [], L = LEVELS[n - 1];
    L.rows.forEach(function (r) { r[1].forEach(function (x) { c.push({ x: x, y: r[0] }); }); });
    c.forEach(function (a, i) { a.over = 0; for (var j = i + 1; j < c.length; j++) if (Math.abs(a.x - c[j].x) < .95 && Math.abs(a.y - c[j].y) < .95) a.over |= 1 << j; });
    return c;
  }
  function deal(n, seed, stock) {
    var R = rng(seed), d = [], i, j, t; for (i = 0; i < 52; i++) d.push({ r: i % 13 + 1, s: i / 13 | 0 });
    for (i = 51; i > 0; i--) { j = R() * (i + 1) | 0; t = d[i]; d[i] = d[j]; d[j] = t; }
    var pos = layout(n), k = pos.length;
    return { n: n, pos: pos, cards: d.slice(0, k), stock: d.slice(k + 1, k + 1 + stock), spare: d.slice(k + 1 + stock),
      open: d[k], left: Math.pow(2, k) - 1, streak: 0, best: 0, gifts: 0, wilds: 1, score: 0, undos: UNDOS, fives: 0, moves: 0, hist: [] };
  }
  function start(n, attempt) { var L = LEVELS[n - 1], d = L.deals[(attempt || 0) % L.deals.length]; return deal(n, d[0], d[1]); }

  function on(g, i) { return (g.left >>> i & 1) === 1; }
  function free(g, i) { return on(g, i) && !(g.pos[i].over & g.left); }
  function fits(g, i) { return free(g, i) && (g.open.r === 0 || near(g.cards[i].r, g.open.r)); }   // r 0 = wild on top
  function moves(g) { var m = []; for (var i = 0; i < g.cards.length; i++) if (fits(g, i)) m.push(i); return m; }
  function won(g) { return !g.left; }
  function stuck(g) { return !!g.left && !g.stock.length && !g.wilds && !moves(g).length; }

  var KEYS = ['open', 'left', 'streak', 'best', 'gifts', 'wilds', 'score', 'moves', 'fives'];
  function save(g) { var s = { stock: g.stock.slice(), spare: g.spare.slice() }; KEYS.forEach(function (k) { s[k] = g[k]; }); g.hist.push(s); }
  function undo(g) { if (!g.undos || !g.hist.length) return false; var s = g.hist.pop(); for (var k in s) g[k] = s[k]; g.undos--; return true; }

  function play(g, i) {
    if (!fits(g, i)) return null;
    save(g); var king = g.cards[i].r === KING, gift = null;
    g.open = g.cards[i]; g.left = (g.left & ~(1 << i)) >>> 0; g.moves++;
    g.streak += king ? 2 : 1; g.best = Math.max(g.best, g.streak);
    var pts = 100 + 50 * Math.min(g.streak - 1, 15); g.score += pts;
    if (Math.floor(g.streak / GIFT) > g.gifts && g.left) {
      g.gifts++; gift = g.gifts % 2 || !g.spare.length ? 'card' : 'wild';
      if (gift === 'wild') g.wilds++; else if (g.spare.length) g.stock.push(g.spare.pop()); else gift = null;
    }
    return { king: king, pts: pts, gift: gift };
  }
  function draw(g) { if (!g.stock.length) return false; save(g); g.open = g.stock.shift(); g.streak = 0; g.gifts = 0; g.moves++; return true; }
  function wild(g) { if (!g.wilds || g.open.r === 0) return false; save(g); g.wilds--; g.open = { r: 0, s: 0 }; g.moves++; return true; }

  /* full-knowledge search. True: this position can be cleared without wilds or gifts. null: gave up at the limit */
  function solve(g, limit) {
    var n = g.cards.length, st = g.stock, seen = new Set(), left = limit || 60000, over = g.pos.map(function (p) { return p.over; });
    function go(mask, k, o) {
      if (!mask) return true; if (--left < 0) return null;
      var key = mask * 1024 + k * 16 + o; if (seen.has(key)) return false; seen.add(key);
      var opts = [], i, j, r;
      for (i = 0; i < n; i++) if (mask >>> i & 1 && !(over[i] & mask) && (o === 0 || near(g.cards[i].r, o))) {
        var m2 = (mask & ~(1 << i)) >>> 0, v = 0; for (j = 0; j < i; j++) if (over[j] >>> i & 1 && !(over[j] & m2)) v++;
        opts.push([v, i, m2]);
      }
      opts.sort(function (a, b) { return b[0] - a[0]; });
      for (i = 0; i < opts.length; i++) { r = go(opts[i][2], k, g.cards[opts[i][1]].r); if (r !== false) return r; }
      return k < st.length ? go(mask, k + 1, st[k].r) : false;
    }
    return go(g.left, 0, g.open.r);
  }
  /* five more cards: tries random fives and keeps a set that can finish the level when one exists */
  function five(g, rnd) {
    if (g.fives >= FIVES) return false; rnd = rnd || Math.random;
    var pick = null, t, i, set;
    for (t = 0; t < 40; t++) {
      set = []; for (i = 0; i < 5; i++) set.push({ r: 1 + rnd() * 13 | 0, s: rnd() * 4 | 0 });
      if (!pick) pick = set; g.stock = set; if (solve(g, 4000) === true) { pick = set; break; }
    }
    g.stock = pick; g.fives++; g.hist = []; return true;
  }
  /* goals: clear the table; a streak of `goal`; finish with 2 or more cards still in the pile and no extra cards */
  function goals(g) { return [won(g), g.best >= LEVELS[g.n - 1].goal, won(g) && g.stock.length >= 2 && !g.fives]; }
  return { LEVELS: LEVELS, GIFT: GIFT, FIVES: FIVES, rng: rng, near: near, layout: layout, deal: deal, start: start, free: free, fits: fits, on: on, moves: moves, won: won, stuck: stuck,
    play: play, draw: draw, wild: wild, undo: undo, solve: solve, five: five, goals: goals };
});
