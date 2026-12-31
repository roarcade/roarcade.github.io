/* Backstage Exit: the rules, with no drawing or page code. Used by the game page and by _src/gen.js (node).
   Level: { w, h, t, cases: [[shape, colour, x, y, axis?]], doors: [[side, at, len, colour]], fixed: [[x, y]] }
     side: t b l r; axis: 'h' or 'v' = a case on rails that rolls one way only.
   A case leaves when it is flush with a door of its colour, fits inside the opening, and nothing sits in its way. */
(function (root) {
  'use strict';
  var SHAPES = {
    a: ['#'], b: ['##'], c: ['#', '#'], d: ['###'], e: ['#', '#', '#'], o: ['##', '##'],
    f: ['##', '#.'], g: ['##', '.#'], i: ['#.', '##'], j: ['.#', '##'],
    k: ['###', '#..'], l: ['###', '..#'], m: ['#..', '###'], n: ['..#', '###'],
    p: ['##', '#.', '#.'], q: ['##', '.#', '.#'], r: ['#.', '#.', '##'], s: ['.#', '.#', '##'],
    t: ['###', '.#.'], u: ['.#.', '###'], v: ['#.', '##', '#.'], w: ['.#', '##', '.#'],
    x: ['##.', '.##'], y: ['.##', '##.']
  };
  var INFO = {};
  Object.keys(SHAPES).forEach(function (k) {
    var s = SHAPES[k], cells = [];
    s.forEach(function (row, y) { for (var x = 0; x < row.length; x++) if (row[x] === '#') cells.push([x, y]); });
    INFO[k] = { w: s[0].length, h: s.length, cells: cells };
  });

  /* ---------- one board being played ---------- */
  var E = 1e-4, STEP = .1;
  function Board(L) {
    this.L = L; this.w = L.w; this.h = L.h;
    this.cases = L.cases.map(function (c, i) { return { id: i, s: INFO[c[0]], c: c[1], x: c[2], y: c[3], axis: c[4] || '', out: false }; });
    this.doors = L.doors.map(function (d, i) { return { id: i, side: d[0], at: d[1], len: d[2], c: d[3] }; });
    this.grid = new Int8Array(L.w * L.h);
    this.sync();
  }
  Board.prototype.sync = function (skip) {   // grid: 0 empty, -1 fixed, id + 1 = case
    var g = this.grid, w = this.w; g.fill(0);
    (this.L.fixed || []).forEach(function (f) { g[f[1] * w + f[0]] = -1; });
    this.cases.forEach(function (c) { if (!c.out && c !== skip) c.s.cells.forEach(function (p) { g[(Math.round(c.y) + p[1]) * w + Math.round(c.x) + p[0]] = c.id + 1; }); });
  };
  Board.prototype.left = function () { return this.cases.filter(function (c) { return !c.out; }).length; };
  // free at a fractional position? (the grid must be synced without this case)
  Board.prototype.free = function (c, x, y) {
    for (var i = 0; i < c.s.cells.length; i++) {
      var p = c.s.cells[i], x0 = Math.floor(x + p[0] + E), x1 = Math.floor(x + p[0] + 1 - E), y0 = Math.floor(y + p[1] + E), y1 = Math.floor(y + p[1] + 1 - E);
      if (x0 < 0 || y0 < 0 || x1 >= this.w || y1 >= this.h) return false;
      for (var a = y0; a <= y1; a++) for (var b = x0; b <= x1; b++) if (this.grid[a * this.w + b]) return false;
    }
    return true;
  };
  /* Move a held case towards (tx, ty) in tiny steps, sliding along whatever it touches. It can never pass through anything.
     When it brushes a corner and the finger points into the gap, it lines itself up with the gap. Returns true if it is pressed against something. */
  Board.prototype.drag = function (c, tx, ty) {
    if (c.axis === 'h') ty = c.y; if (c.axis === 'v') tx = c.x;
    var stuckX = false, stuckY = false;
    for (var n = 0; n < 400; n++) {
      var x0 = c.x, y0 = c.y, order = Math.abs(tx - c.x) >= Math.abs(ty - c.y) ? 'xy' : 'yx';
      for (var k = 0; k < 2; k++) if (order[k] === 'x') stuckX = this._axis(c, 'x', 'y', tx, ty); else stuckY = this._axis(c, 'y', 'x', ty, tx);
      if (Math.abs(c.x - x0) + Math.abs(c.y - y0) < 1e-6) break;
    }
    return stuckX || stuckY;
  };
  Board.prototype._axis = function (c, a, b, ta, tb) {
    var d = ta - c[a]; if (Math.abs(d) < 1e-6) return false;
    var na = c[a] + Math.max(-STEP, Math.min(STEP, d)), self = this;
    function ok(va, vb) { return a === 'x' ? self.free(c, va, vb) : self.free(c, vb, va); }
    if (ok(na, c[b])) { c[a] = na; return false; }
    var line = Math.round(tb);
    if (!c.axis && Math.abs(c[b] - line) < .5 && c[b] !== line && ok(na, line)) { c[b] = line; c[a] = na; return false; }
    var edge = Math.round(c[a]);                       // touch exactly, no hairline gap
    if ((edge - c[a]) * d > 0 && Math.abs(edge - c[a]) <= STEP && ok(edge, c[b])) c[a] = edge;
    return true;
  };
  // the door this case can leave through from grid position (x, y), or null
  Board.prototype.exit = function (c, x, y) {
    x = Math.round(x); y = Math.round(y);
    for (var i = 0; i < this.doors.length; i++) {
      var d = this.doors[i]; if (d.c !== c.c) continue;
      var tb = d.side === 't' || d.side === 'b';
      if (c.axis === (tb ? 'h' : 'v')) continue;
      if (d.side === 't' ? y !== 0 : d.side === 'b' ? y + c.s.h !== this.h : d.side === 'l' ? x !== 0 : x + c.s.w !== this.w) continue;
      var p = tb ? x : y, q = tb ? c.s.w : c.s.h;
      if (p < d.at || p + q > d.at + d.len) continue;
      if (this._sweep(c, x, y, d.side)) return d;
    }
    return null;
  };
  Board.prototype._sweep = function (c, x, y, side) {
    var dx = side === 'l' ? -1 : side === 'r' ? 1 : 0, dy = side === 't' ? -1 : side === 'b' ? 1 : 0;
    for (var i = 0; i < c.s.cells.length; i++) {
      var a = x + c.s.cells[i][0], b = y + c.s.cells[i][1];
      for (; a >= 0 && b >= 0 && a < this.w && b < this.h; a += dx, b += dy) { var g = this.grid[b * this.w + a]; if (g && g !== c.id + 1) return false; }
    }
    return true;
  };

  /* ---------- solver ----------
     A move is one drag of one case to any cell it can reach. Letting a case out never hurts (it only frees room), so every
     case that can leave does so at once; the search is over the extra "make room" drags in between.
     Returns { ok, extra, first, nodes, path }: extra = fewest make-room drags, first = cases that can leave straight away. */
  function solve(L, cap) {
    var B = new Board(L), W = L.w, H = L.h, n = B.cases.length, N = W * H, fix0 = 0, fix1 = 0;
    function bit(m, k) { if (k < 28) m[0] |= 1 << k; else m[1] |= 1 << (k - 28); }
    var f = [0, 0]; (L.fixed || []).forEach(function (p) { bit(f, p[1] * W + p[0]); }); fix0 = f[0]; fix1 = f[1];
    var P = B.cases.map(function (c) {
      var m0 = new Int32Array(N), m1 = new Int32Array(N), okp = new Uint8Array(N), ex = [];
      B.grid.fill(0);
      for (var y = 0; y + c.s.h <= H; y++) for (var x = 0; x + c.s.w <= W; x++) {
        var m = [0, 0], k = y * W + x; c.s.cells.forEach(function (p) { bit(m, (y + p[1]) * W + x + p[0]); });
        m0[k] = m[0]; m1[k] = m[1]; okp[k] = !((m[0] & fix0) | (m[1] & fix1));
        ex[k] = [];
        B.doors.forEach(function (d) {
          var keep = B.doors; B.doors = [d]; var can = B.exit(c, x, y); B.doors = keep; if (!can) return;
          var s = [0, 0], dx = d.side === 'l' ? -1 : d.side === 'r' ? 1 : 0, dy = d.side === 't' ? -1 : d.side === 'b' ? 1 : 0;
          c.s.cells.forEach(function (p) { for (var a = x + p[0], b = y + p[1]; a >= 0 && b >= 0 && a < W && b < H; a += dx, b += dy) bit(s, b * W + a); });
          if (!((s[0] & fix0) | (s[1] & fix1))) ex[k].push(s);
        });
      }
      return { m0: m0, m1: m1, ok: okp, ex: ex, dirs: c.axis === 'h' ? [1, -1] : c.axis === 'v' ? [W, -W] : [1, -1, W, -W] };
    });
    var OUT = 63, seenF = new Int32Array(N), stamp = 0, q = new Int32Array(N);
    function occ(st, skip) { var a = fix0, b = fix1; for (var i = 0; i < n; i++) if (i !== skip && st[i] !== OUT) { a |= P[i].m0[st[i]]; b |= P[i].m1[st[i]]; } return [a, b]; }
    function flood(st, i) {      // returns count in q, or -1 when an exit is reachable
      var o = occ(st, i), p = P[i], head = 0, tail = 0; stamp++; q[tail++] = st[i]; seenF[st[i]] = stamp;
      while (head < tail) {
        var k = q[head++], e = p.ex[k];
        for (var z = 0; e && z < e.length; z++) if (!((e[z][0] & o[0]) | (e[z][1] & o[1]))) return -1;
        for (var d = 0; d < p.dirs.length; d++) {
          var dd = p.dirs[d], t = k + dd; if (t < 0 || t >= N || seenF[t] === stamp) continue;
          if ((dd === 1 && k % W === W - 1) || (dd === -1 && k % W === 0)) continue;
          if (!p.m0[t] && !p.m1[t]) continue;
          if (!p.ok[t] || (p.m0[t] & o[0]) || (p.m1[t] & o[1])) continue;
          seenF[t] = stamp; q[tail++] = t;
        }
      }
      return tail;
    }
    function release(st, log) { var any = true; while (any) { any = false; for (var i = 0; i < n; i++) if (st[i] !== OUT && flood(st, i) < 0) { st[i] = OUT; any = true; if (log) log.push([i, -1]); } } }
    function done(st) { for (var i = 0; i < n; i++) if (st[i] !== OUT) return false; return true; }
    function key(st) { return String.fromCharCode.apply(null, st); }
    var s0 = B.cases.map(function (c) { return c.y * W + c.x; }), first = 0;
    for (var i = 0; i < n; i++) if (flood(s0, i) < 0) first++;
    var log0 = []; release(s0, log0);
    var list = [{ st: s0, up: -1, mv: log0, d: 0 }], seen = new Set([key(s0)]);
    function result(idx) { var path = []; for (var k = idx; k >= 0; k = list[k].up) path = list[k].mv.concat(path); return { ok: true, extra: list[idx].d, first: first, nodes: list.length, path: path }; }
    if (done(s0)) return result(0);
    for (var h = 0; h < list.length; h++) {
      if (list.length > cap) return { ok: false, capped: true, first: first, nodes: list.length };
      var cur = list[h];
      for (i = 0; i < n; i++) {
        if (cur.st[i] === OUT) continue;
        var cnt = flood(cur.st, i), to = Array.prototype.slice.call(q, 1, cnt);
        for (var j = 0; j < to.length; j++) {
          var st = cur.st.slice(); st[i] = to[j]; var kk = key(st); if (seen.has(kk)) continue; seen.add(kk);
          var log = [[i, to[j]]]; release(st, log); var k2 = key(st); if (k2 !== kk) { if (seen.has(k2)) continue; seen.add(k2); }
          list.push({ st: st, up: h, mv: log, d: cur.d + 1 });
          if (done(st)) return result(list.length - 1);
        }
      }
    }
    return { ok: false, first: first, nodes: list.length };
  }

  var api = { SHAPES: SHAPES, INFO: INFO, Board: Board, solve: solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BXRules = api;
})(this);
