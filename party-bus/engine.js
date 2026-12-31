/* Party Bus rules, with no drawing and no DOM, so the game page, the level builder and the solver share one copy.
   Level: { cols, rows, stops, buses: [[x, y, dir, len, colour], ...], queue: 'aabbc…' }  (x,y = top-left cell; dir 0 up, 1 right, 2 down, 3 left)
   A bus of 2 cells carries 4 guests, a bus of 3 cells carries 6.
   Game state: { lot: bitmask of parked buses, q: guests already boarded, w: [[busId, seated], ...] in arrival order }
   After each move every guest who can board has boarded, so "all stops taken" with guests left means the game is lost. */
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.PB = make(); })(this, function () {
  'use strict';
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const cap = len => len * 2;
  const cells = b => { const v = b[2] % 2 === 0, r = []; for (let i = 0; i < b[3]; i++) r.push(v ? [b[0], b[1] + i] : [b[0] + i, b[1]]); return r; };
  /* cells between the bus's nose and the edge of the lot */
  function ray(b, cols, rows) {
    const [dx, dy] = DIRS[b[2]], c = cells(b), h = b[2] === 1 || b[2] === 2 ? c[c.length - 1] : c[0], r = [];
    for (let x = h[0] + dx, y = h[1] + dy; x >= 0 && y >= 0 && x < cols && y < rows; x += dx, y += dy) r.push([x, y]);
    return r;
  }
  function prepare(L) {
    const own = {};
    L.buses.forEach((b, i) => cells(b).forEach(([x, y]) => { own[x + ',' + y] = i; }));
    const block = L.buses.map(b => ray(b, L.cols, L.rows).reduce((m, [x, y]) => { const o = own[x + ',' + y]; return o == null ? m : m | (1 << o); }, 0));
    return Object.assign({}, L, { block, q: [...L.queue].map(ch => ch.charCodeAt(0) - 97), caps: L.buses.map(b => cap(b[3])), cols: L.cols });
  }
  const start = P => ({ lot: 2 ** P.buses.length - 1, q: 0, w: [] });
  const isFree = (P, s, i) => !!(s.lot & (1 << i)) && !(s.lot & P.block[i]);
  const free = (P, s) => P.buses.map((_, i) => i).filter(i => isFree(P, s, i));
  /* send bus i to a stop and let the line board; log(guest, bus) reports each boarding */
  function move(P, s, i, log) {
    const w = s.w.map(e => e.slice()); w.push([i, 0]);
    let q = s.q;
    for (; q < P.q.length; q++) {
      const k = w.findIndex(e => P.buses[e[0]][4] === P.q[q]); if (k < 0) break;
      if (log) log(q, w[k][0]);
      if (++w[k][1] === P.caps[w[k][0]]) w.splice(k, 1);
    }
    return { lot: s.lot & ~(1 << i), q, w };
  }
  const won = (P, s) => s.q === P.q.length;
  const lost = (P, s, stops) => !won(P, s) && s.w.length >= stops;
  /* how soon the line asks for this bus's colour */
  function need(P, s, i) { const k = P.q.indexOf(P.buses[i][4], s.q); return k < 0 ? 999 : k; }
  /* Depth-first search with memory. Returns the list of buses to tap, null if there is no way, undefined if it gave up. */
  function solve(P, s0, stops, limit) {
    const dead = new Set(); let n = 0, gave = false;
    const go = s => {
      if (won(P, s)) return [];
      if (lost(P, s, stops)) return null;
      const key = s.lot + '|' + s.w.map(e => e.join(':')).join(); if (dead.has(key)) return null;
      if (++n > (limit || 60000)) { gave = true; return null; }
      for (const i of free(P, s).sort((a, b) => need(P, s, a) - need(P, s, b))) {
        const r = go(move(P, s, i)); if (r) return [i, ...r]; if (gave) return null;
      }
      dead.add(key); return null;
    };
    const r = go(s0); return r || (gave ? undefined : null);
  }
  return { DIRS, cap, cells, ray, prepare, start, isFree, free, move, won, lost, need, solve };
});
