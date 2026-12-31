/* Smoothie Bar rules: no drawing, no page. Used by the game, the level maker and the check (and later a playable ad).
   A glass is a string, bottom to top, one letter per layer: 'abca'. A full glass of one colour is served and becomes null.
   `vip` is the list of colours that must be served first, in that order. */
(function (root) {
  'use strict';
  const CAP = 4;
  const run = g => { let n = 0; while (n < g.length && g[g.length - 1 - n] === g[g.length - 1]) n++; return n; };
  const same = g => run(g) === g.length;
  const has = (gs, c) => gs.some(g => g && g.includes(c));
  const nextVip = (gs, vip) => { for (const c of vip || '') if (has(gs, c)) return c; return null; };

  /* how many layers move from glass i to glass j; 0 = not allowed. why() explains a 0. */
  function amount(gs, vip, i, j) { return check(gs, vip, i, j).n; }
  function check(gs, vip, i, j) {
    const a = gs[i], b = gs[j];
    if (i === j || a == null || b == null || !a) return { n: 0, why: 'none' };
    if (b.length >= CAP) return { n: 0, why: 'full' };
    const c = a[a.length - 1];
    if (b && b[b.length - 1] !== c) return { n: 0, why: 'colour' };
    const n = Math.min(run(a), CAP - b.length);
    if (b.length + n === CAP && same(b)) { const v = nextVip(gs, vip); if (v && v !== c) return { n: 0, why: 'vip', vip: v }; }
    return { n, why: '' };
  }
  function pour(gs, i, j, n) {
    const r = gs.slice(), a = gs[i];
    r[i] = a.slice(0, a.length - n); r[j] = gs[j] + a.slice(a.length - n);
    if (r[j].length === CAP && same(r[j])) r[j] = null;
    return r;
  }
  const won = gs => gs.every(g => !g);

  /* pours worth trying: skips moving a one-colour glass into an empty one, and equal empty glasses */
  function moves(gs, vip) {
    const out = [];
    for (let i = 0; i < gs.length; i++) {
      if (!gs[i]) continue;
      let empty = false;
      for (let j = 0; j < gs.length; j++) {
        if (gs[j] === '') { if (empty || same(gs[i])) continue; empty = true; }
        const n = amount(gs, vip, i, j); if (n) out.push([i, j, n]);
      }
    }
    return out;
  }

  /* Search for a full solution. w = 1 finds the shortest one; a bigger w is faster.
     Returns { path } when solved, { path: null, dead: true } when nothing can work, { path: null } when it gave up. */
  function solve(gs, vip, opt) {
    const w = (opt && opt.w) || 2, cap = (opt && opt.cap) || 30000;
    const key = s => s.map(g => g == null ? '-' : g).sort().join('.');
    // each pour joins at most one pair of runs, so runs minus colours is a safe lower bound
    const h = s => { let r = 0, cs = ''; for (const g of s) if (g) for (let i = 0; i < g.length; i++) { if (!i || g[i] !== g[i - 1]) r++; if (!cs.includes(g[i])) cs += g[i]; } return r - cs.length; };
    const buckets = [], best = new Map(); let nodes = 0;
    const push = (f, n) => (buckets[f] || (buckets[f] = [])).push(n);
    push(w * h(gs), { s: gs, g: 0, up: null, m: null }); best.set(key(gs), 0);
    for (let f = 0; f < buckets.length; f++) {
      const b = buckets[f];
      while (b && b.length) {
        const n = b.pop();
        if (won(n.s)) { const path = []; for (let k = n; k.up; k = k.up) path.unshift(k.m); return { path, nodes }; }
        if (n.g > best.get(n.k || key(n.s))) continue;
        if (++nodes > cap) return { path: null, nodes };
        for (const m of moves(n.s, vip)) {
          const s = pour(n.s, m[0], m[1], m[2]), k = key(s), g = n.g + 1;
          if (best.has(k) && best.get(k) <= g) continue;
          best.set(k, g); push(Math.max(f, g + w * h(s)), { s, g, up: n, m, k });
        }
      }
    }
    return { path: null, dead: true, nodes };
  }

  /* level data -> starting glasses */
  const open = L => L.g.split(' ').concat(Array(L.e).fill(''));
  const stars = (L, moves, extra) => moves <= L.par + Math.max(2, Math.ceil(L.par * .2)) && !extra ? 3 : moves <= L.par * 1.7 + 2 ? 2 : 1;

  const api = { CAP, run, same, nextVip, amount, check, pour, moves, won, solve, open, stars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SB = api;
})(this);
