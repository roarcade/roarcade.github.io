/* Party Cleanup rules: no drawing, no DOM. Works in the page (window.PCRules) and in Node (tests, playable ads).
   A pile item is { id, x, y, z, rot, type }. Item b covers item a when b.z > a.z and their centres are closer than COVER. */
(function (root) {
  'use strict';
  var W = 360, H = 430, SIZE = 66, COVER = 50, SLOTS = 7, TYPES = 12;

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mix(arr, R) { for (var i = arr.length - 1; i > 0; i--) { var j = R() * (i + 1) | 0, t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // n items (a multiple of 3), k kinds, layers, cap = how full the tray gets on the dealt winning order (6 is the tightest)
  var LEVELS = [
    [9, 3, 1, 3], [18, 4, 2, 3], [24, 5, 2, 4], [30, 6, 2, 4],
    [36, 6, 3, 4], [42, 7, 3, 4], [45, 7, 3, 5], [39, 9, 3, 5],
    [51, 8, 3, 5], [54, 8, 4, 5], [60, 9, 4, 5], [48, 10, 3, 5],
    [63, 9, 4, 5], [66, 10, 4, 5], [72, 10, 4, 6], [57, 11, 4, 6],
    [75, 10, 4, 6], [78, 11, 5, 6], [84, 11, 5, 6], [90, 12, 5, 6]
  ];
  function params(level) {
    var i = level <= LEVELS.length ? level - 1 : 12 + (level - 13) % 8, a = LEVELS[i];
    return { n: a[0], kinds: a[1], layers: a[2], cap: a[3] };
  }

  function covers(b, a) { var dx = a.x - b.x, dy = a.y - b.y; return b.z > a.z && dx * dx + dy * dy < COVER * COVER; }
  function isFree(a, pile) { for (var i = 0; i < pile.length; i++) if (covers(pile[i], a)) return false; return true; }

  /* a messy mound: wide at the bottom, narrower on top, items in one layer kept a little apart */
  function heap(p, R) {
    var out = [], left = p.n, grow = Math.min(1, Math.sqrt(p.n / (p.layers * 13)));
    for (var l = 0; l < p.layers; l++) {
      var cnt = l === p.layers - 1 ? left : Math.round(left / (p.layers - l) * 1.12); left -= cnt;
      var s = grow * (1 - .07 * l), hw = (W - SIZE) / 2 * Math.max(s, .8), hh = (H - SIZE) / 2 * s, layer = [];
      for (var i = 0; i < cnt; i++) {
        var best = null, bd = -1;
        for (var c = 0; c < 14; c++) {
          var x = W / 2 + (R() * 2 - 1) * hw, y = H / 2 + (R() * 2 - 1) * hh, d = 1e9;
          layer.forEach(function (o) { d = Math.min(d, (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y)); });
          if (d > bd) { bd = d; best = [x, y]; }
        }
        var it = { id: out.length, x: best[0], y: best[1], z: out.length, rot: (R() * 2 - 1) * .5, type: -1 };
        layer.push(it); out.push(it);
      }
    }
    return out;
  }

  /* Give every item in the pile a kind by playing the pile through once: take a free item, decide what it is, put it in
     the tray. The tray never overflows on that order, so the pile can always be won. counts[t] = how many of each kind to
     hand out; tray[t] = what already lies in the tray. Returns the winning order, or null when the tray is past saving. */
  function deal(pile, counts, tray, cap, R) {
    counts = counts.slice(); tray = tray.slice();
    var total = tray.reduce(function (a, b) { return a + b; }, 0), rest = pile.slice(), order = [];
    if (total >= cap - 1) cap = SLOTS - 1;
    while (rest.length) {
      var pair = tray.some(function (n, t) { return n === 2 && counts[t] > 0; }), fin = [], open = [];
      counts.forEach(function (n, t) {
        if (!n) return;
        if (tray[t] === 2) fin.push(t);
        else if (total + 1 < cap || (total + 1 === cap && (pair || tray[t] === 1))) open.push(t);
      });
      var from = open.length && (!fin.length || R() < .62) ? open : fin;
      if (!from.length) return null;
      var free = rest.filter(function (a) { return isFree(a, rest); });
      var t = from[R() * from.length | 0], it = free[R() * free.length | 0];
      it.type = t; counts[t]--; order.push(it.id); rest.splice(rest.indexOf(it), 1);
      if (++tray[t] === 3) { tray[t] = 0; total -= 2; } else total++;
    }
    return order;
  }

  function level(n, attempt) {
    var p = params(n), R = rng(n * 7919 + (attempt || 0) * 104729 + 31);
    var kinds = mix(Array.from({ length: TYPES }, function (_, i) { return i; }), R).slice(0, p.kinds), counts = Array(TYPES).fill(0);
    for (var g = 0; g < p.n / 3; g++) counts[kinds[g % p.kinds]] += 3;
    var pile = heap(p, R), order = deal(pile, counts, Array(TYPES).fill(0), p.cap, R);
    return { level: n, pile: pile, order: order, cap: p.cap };
  }

  /* new kinds for what is left, still winnable from the current tray; false = nothing changed (tray has six different items) */
  function shuffle(pile, trayTypes, cap, R) {
    var c = Array(TYPES).fill(0), t = Array(TYPES).fill(0);
    pile.forEach(function (i) { c[i.type]++; }); trayTypes.forEach(function (k) { t[k]++; });
    var old = pile.map(function (i) { return i.type; }), order = deal(pile, c, t, cap, R);
    if (!order) pile.forEach(function (i, k) { i.type = old[k]; });
    return order || false;
  }

  /* where a kind goes in the tray: right after its equals, else at the end */
  function slotFor(trayTypes, type) { var i = trayTypes.lastIndexOf(type); return i < 0 ? trayTypes.length : i + 1; }

  var api = { W: W, H: H, SIZE: SIZE, SLOTS: SLOTS, TYPES: TYPES, LEVELS: LEVELS.length, params: params, rng: rng, isFree: isFree, covers: covers, level: level, shuffle: shuffle, slotFor: slotFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PCRules = api;
})(typeof window !== 'undefined' ? window : this);
