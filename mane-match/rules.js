/* Mane Match rules. No drawing, no DOM: runs in the page, in node (sim.js) and later in a playable ad.
   Every action changes the board at once and returns a list of phases for the page to play back:
   swap | clear | convert | fall | crown | shuffle | roar. Each phase carries `left` (goal counts after it) and `charge`. */
(function (root) {
  'use strict';
  const ROW = 10, COL = 11, BOOM = 12, MANE = 13, CROWN = 20, BLANK = 99; // 0..5 are the six party pieces
  const ROAR_AT = 55;
  const isCol = k => k < 6, isPow = k => k >= ROW && k <= MANE;
  function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* map: # no tile, . plain, 1/2 glitter layers, x/X road case (1 or 2 hits), y/Y the same with glitter under it, C crown */
  class Game {
    constructor(L, seed) {
      this.L = L; this.w = L.map[0].length; this.h = L.map.length; this.R = rng(seed); this.uid = 1;
      const n = this.n = this.w * this.h;
      this.hole = new Uint8Array(n); this.glit = new Uint8Array(n); this.box = new Uint8Array(n); this.p = new Array(n).fill(null);
      const crowns = [];
      L.map.join('').split('').forEach((c, i) => {
        if (c === '#') this.hole[i] = 1;
        if (c === '1' || c === 'y' || c === 'Y') this.glit[i] = 1; if (c === '2') this.glit[i] = 2;
        if (c === 'x' || c === 'y') this.box[i] = 1; if (c === 'X' || c === 'Y') this.box[i] = 2;
        if (c === 'C') crowns.push(i);
      });
      this.top = []; this.end = [];
      for (let x = 0; x < this.w; x++) { let a = 0, b = this.h - 1; while (this.hole[a * this.w + x]) a++; while (this.hole[b * this.w + x]) b--; this.top.push(a * this.w + x); this.end.push(b * this.w + x); }
      this.goals = L.goals.map(g => ({ t: g[0], k: g[0] === 'c' ? g[1] : -1, n: g[0] === 'c' ? g[2] : g[0] === 'glit' ? this.sum(this.glit) : g[0] === 'box' ? this.sum(this.box) : g[1] }));
      const cg = this.goals.find(g => g.t === 'crown'); this.crownsToCome = cg ? cg.n - crowns.length : 0; this.crownDue = 0;
      this.left = this.goals.map(g => g.n); this.moves = L.moves; this.charge = 0; this.shuffles = 0;
      for (let i = 0; i < n; i++) if (!this.hole[i] && !this.box[i]) this.p[i] = this.make(crowns.includes(i) ? CROWN : this.R() * L.colors | 0);
      this.mix();
    }
    sum(a) { return a.reduce((s, v) => s + v, 0); }
    make(k) { return { id: this.uid++, k }; }
    clone() { // for the automatic player: new pieces come in blank, so it can't see the future
      const g = Object.create(Game.prototype); Object.assign(g, this);
      g.glit = this.glit.slice(); g.box = this.box.slice(); g.p = this.p.map(p => p && { id: p.id, k: p.k }); g.left = this.left.slice(); g.blind = true; g.R = rng(7); return g;
    }
    get won() { return this.left.every(v => v <= 0); }
    near(a, b) { const d = Math.abs(a - b); return d === this.w || (d === 1 && (a / this.w | 0) === (b / this.w | 0)); }
    around(i) { const x = i % this.w, o = []; if (x) o.push(i - 1); if (x < this.w - 1) o.push(i + 1); if (i >= this.w) o.push(i - this.w); if (i + this.w < this.n) o.push(i + this.w); return o; }

    /* ---- finding matches ---- */
    kind(i) { const p = this.p[i]; return p && isCol(p.k) ? p.k : -1; }
    lineAt(i) { // is cell i part of three in a row?
      const k = this.kind(i); if (k < 0) return false; const w = this.w, x = i % w;
      let a = 1; for (let j = x - 1, q = i - 1; j >= 0 && this.kind(q) === k; j--, q--) a++; for (let j = x + 1, q = i + 1; j < w && this.kind(q) === k; j++, q++) a++; if (a > 2) return true;
      a = 1; for (let q = i - w; q >= 0 && this.kind(q) === k; q -= w) a++; for (let q = i + w; q < this.n && this.kind(q) === k; q += w) a++; return a > 2;
    }
    groups() {
      const runs = [], w = this.w;
      const scan = (start, stepBy, len, v) => { let s = 0; for (let j = 1; j <= len; j++) { const a = this.kind(start + s * stepBy); if (j < len && a >= 0 && this.kind(start + j * stepBy) === a) continue; if (a >= 0 && j - s > 2) { const c = []; for (let q = s; q < j; q++) c.push(start + q * stepBy); runs.push({ c, v }); } s = j; } };
      for (let y = 0; y < this.h; y++) scan(y * w, 1, w, 0); for (let x = 0; x < w; x++) scan(x, w, this.h, 1);
      const out = [];
      for (const r of runs) {
        const hit = out.filter(g => r.c.some(i => g.cells.has(i))), g = { cells: new Set(r.c), runs: [r] };
        for (const o of hit) { o.cells.forEach(i => g.cells.add(i)); g.runs.push(...o.runs); out.splice(out.indexOf(o), 1); }
        out.push(g);
      }
      return out;
    }
    swapRaw(a, b) { const t = this.p[a]; this.p[a] = this.p[b]; this.p[b] = t; }
    canSwap(a, b) {
      const p = this.p[a], q = this.p[b]; if (!p || !q || !this.near(a, b)) return false;
      if (p.k === CROWN && q.k === CROWN) return false;
      if ((isPow(p.k) && q.k !== CROWN) || (isPow(q.k) && p.k !== CROWN)) return true;
      this.swapRaw(a, b); const ok = this.lineAt(a) || this.lineAt(b); this.swapRaw(a, b); return ok;
    }
    actions() { // everything the player could do now
      const o = [];
      for (let i = 0; i < this.n; i++) { if (!this.p[i]) continue; if (isPow(this.p[i].k)) o.push([i, i]); if ((i + 1) % this.w && this.canSwap(i, i + 1)) o.push([i, i + 1]); if (i + this.w < this.n && this.canSwap(i, i + this.w)) o.push([i, i + this.w]); }
      return o;
    }
    hasMove() { for (let i = 0; i < this.n; i++) { if (!this.p[i]) continue; if (isPow(this.p[i].k)) return true; if ((i + 1) % this.w && this.canSwap(i, i + 1)) return true; if (i + this.w < this.n && this.canSwap(i, i + this.w)) return true; } return false; }

    /* ---- never stuck: mix until there is a move and nothing matches by itself ---- */
    mix() {
      const at = []; for (let i = 0; i < this.n; i++) if (this.kind(i) >= 0) at.push(i);
      for (let t = 0; t < 400; t++) {
        for (let j = at.length - 1; j > 0; j--) { const r = this.R() * (j + 1) | 0; this.swapRaw(at[j], at[r]); }
        if (t > 60) for (const i of at) this.p[i].k = this.R() * this.L.colors | 0;                 // this mix can't work: new colours
        for (let pass = 0; pass < 6; pass++) for (const i of at) if (this.lineAt(i)) { if (t > 60 || pass > 2) this.p[i].k = this.R() * this.L.colors | 0; else this.swapRaw(i, at[this.R() * at.length | 0]); }
        if (!at.some(i => this.lineAt(i)) && this.hasMove()) return;
      }
      const f = at.filter(i => this.lineAt(i)); (f.length ? f : at.slice(0, 1)).forEach(i => { this.p[i].k = BOOM; }); // last resort: a power piece is always a move
    }

    /* ---- actions ---- */
    snap(ph) { ph.left = this.left.slice(); ph.charge = this.charge; this.log.push(ph); return ph; }
    act(a, b) { // swap two neighbours, or a === b to set off a power piece. null = not allowed
      if (a === b ? !(this.p[a] && isPow(this.p[a].k)) : !this.canSwap(a, b)) return null;
      this.log = []; this.moves--;
      if (a === b) { this.blast([{ i: a, k: this.p[a].k }]); return this.settle(); }
      const p = this.p[a], q = this.p[b]; this.swapRaw(a, b); this.snap({ t: 'swap', a, b, p, q });
      if (isPow(p.k) && isPow(q.k)) this.combo(b, p.k, a, q.k);
      else if (isPow(p.k)) this.blast([{ i: b, k: p.k, c: q.k }], [a, b]);
      else if (isPow(q.k)) this.blast([{ i: a, k: q.k, c: p.k }], [a, b]);
      else this.match([b, a]);
      return this.settle();
    }
    roar() { // Leo's roar: three pieces turn into power pieces, free of charge
      if (this.charge < ROAR_AT) return null;
      this.log = []; this.charge = 0; const cells = this.pick(3); this.convert(cells, j => [ROW, COL, BOOM][j % 3], 'roar'); return this.log;
    }
    encore(n) { this.log = []; const cells = this.pick(n); if (!cells.length) return []; this.convert(cells, () => this.R() < .5 ? ROW : COL, 'convert'); this.blast(cells.map(i => ({ i, k: this.p[i].k }))); this.fall(); return this.log; }
    pick(n) { const at = []; for (let i = 0; i < this.n; i++) if (this.kind(i) >= 0) at.push(i); const o = []; while (o.length < n && at.length) o.push(at.splice(this.R() * at.length | 0, 1)[0]); return o; }
    convert(cells, f, t) { cells.forEach((i, j) => { this.p[i] = this.make(f(j)); }); this.snap({ t, cells: cells.map(i => ({ i, p: this.p[i], k: this.p[i].k })) }); }
    commonest() { const c = new Array(6).fill(0); this.p.forEach(p => { if (p && isCol(p.k)) c[p.k]++; }); return c.indexOf(Math.max(...c)); }
    combo(at, k1, other, k2) {
      const used = [at, other].map(i => ({ i, p: this.p[i], wave: 0 })), s = [k1, k2].sort((a, b) => a - b), line = k => k === ROW || k === COL;
      if (s[1] === MANE && s[0] !== MANE) {
        const c = this.commonest(), cells = []; this.p.forEach((p, i) => { if (p && p.k === c) cells.push(i); });
        this.p[at] = this.p[other] = null; this.convert(cells, j => line(s[0]) ? (j % 2 ? ROW : COL) : BOOM, 'convert');
        return this.blast([{ i: at, k: 'spark' }, ...cells.map(i => ({ i, k: this.p[i].k }))], [at, other], used);
      }
      const k = s[0] === MANE ? 'all' : line(s[1]) ? 'cross' : line(s[0]) ? 'wide' : 'big';
      this.p[at] = this.p[other] = null; this.blast([{ i: at, k }], [at, other], used);
    }
    reach(f) {
      const w = this.w, h = this.h, x = f.i % w, y = f.i / w | 0, o = [], each = fn => { for (let i = 0; i < this.n; i++) if (!this.hole[i] && fn(i % w, i / w | 0, i)) o.push(i); };
      switch (f.k) {
        case ROW: each((a, b) => b === y); break; case COL: each(a => a === x); break;
        case BOOM: each((a, b) => Math.abs(a - x) + Math.abs(b - y) <= 2 ); break;
        case MANE: { const c = f.c != null && isCol(f.c) ? f.c : this.commonest(); f.c = c; each((a, b, i) => i === f.i || this.kind(i) === c); break; }
        case 'cross': each((a, b) => a === x || b === y); break;
        case 'wide': each((a, b) => Math.abs(a - x) < 2 || Math.abs(b - y) < 2); break;
        case 'big': each((a, b) => Math.abs(a - x) + Math.abs(b - y) <= 4); break;
        case 'all': each(() => true); break; default: o.push(f.i);
      }
      return o;
    }
    /* one clear: direct hits spread through any power piece they touch */
    clear(direct, side, fires, made, used) {
      const seen = new Set(), gone = used || [], glit = [], box = [], fx = [], q = fires.slice();
      const need = (t, k) => { this.goals.forEach((g, j) => { if (g.t === t && (t !== 'c' || g.k === k) && this.left[j] > 0) this.left[j]--; }); };
      const hit = (i, wave) => {
        if (seen.has(i)) return; seen.add(i);
        if (this.box[i]) { this.box[i]--; box.push({ i, hp: this.box[i], wave }); need('box'); return; }
        const p = this.p[i]; if (p && p.k === CROWN) return;
        if (this.glit[i]) { this.glit[i]--; glit.push({ i, n: this.glit[i], wave }); need('glit'); }
        if (!p) return;
        if (isPow(p.k) && !fires.some(f => f.i === i)) q.push({ i, k: p.k, wave: wave + 1 });
        this.p[i] = null; gone.push({ i, p, wave }); if (isCol(p.k)) { need('c', p.k); this.charge = Math.min(ROAR_AT, this.charge + 1); }
      };
      direct.forEach(i => hit(i, 0));
      side.forEach(i => { if (this.box[i]) hit(i, 0); });
      while (q.length) { const f = q.shift(); f.wave = f.wave || 0; f.cells = this.reach(f); fx.push(f); f.cells.forEach(i => hit(i, f.wave)); }
      const born = made.map(m => { const p = this.p[m.i] = this.make(m.k); return { i: m.i, p, k: m.k, from: m.from }; });
      this.snap({ t: 'clear', gone, glit, box, fx, born });
    }
    blast(fires, also, used) {
      let made = [], direct = (also || []).slice(), side = new Set();
      if (also) { const g = this.groups(); g.forEach(x => x.cells.forEach(i => { direct.push(i); this.around(i).forEach(j => side.add(j)); })); } // the other half of the swap may match too
      this.clear(fires.some(f => f.k === MANE) ? fires.map(f => f.i) : direct.filter(i => !also || !also.includes(i) || fires.some(f => f.i === i) || !this.p[i] || this.lineAt(i)), side, fires, made, used);
    }
    match(prefer) {
      const gs = this.groups(); if (!gs.length) return false;
      const direct = [], side = new Set(), made = [];
      for (const g of gs) {
        const cells = [...g.cells], len = Math.max(...g.runs.map(r => r.c.length)), both = g.runs.some(r => r.v) && g.runs.some(r => !r.v);
        const long = g.runs.find(r => r.c.length === len); let k = null;
        if (len >= 5) k = MANE; else if (both) k = BOOM; else if (len === 4) k = long.v ? ROW : COL;
        cells.forEach(i => { direct.push(i); this.around(i).forEach(j => side.add(j)); });
        if (k !== null) { let at = (prefer || []).find(i => g.cells.has(i)); if (at == null) at = both ? cells.find(i => g.runs.some(r => r.v && r.c.includes(i)) && g.runs.some(r => !r.v && r.c.includes(i))) : long.c[len >> 1]; made.push({ i: at, k, from: cells }); }
      }
      this.clear(direct, side, [], made); return true;
    }
    /* pieces drop one tile per tick; past a road case they slide in from the side */
    dry(i) { for (let q = i; ;) { if (q === this.top[q % this.w]) return false; q -= this.w; if (q < 0 || this.hole[q] || this.box[q]) return true; if (this.p[q]) return false; } }
    fall() {
      const w = this.w, path = new Map(); let tick = 0;
      const go = (p, from, to) => { let a = path.get(p.id); if (!a) path.set(p.id, a = { p, k: p.k, s: [[tick, from]] }); if (a.s[a.s.length - 1][0] !== tick) a.s.push([tick, a.s[a.s.length - 1][1]]); a.s.push([tick + 1, to]); };
      for (let moved = true; moved; ) {
        moved = false;
        for (let i = this.n - 1; i >= 0; i--) {
          if (this.p[i] || this.hole[i] || this.box[i]) continue;
          const x = i % w;
          if (i === this.top[x]) { const p = this.p[i] = this.spawn(); go(p, i - w, i); moved = true; continue; }
          const up = this.p[i - w]; if (up) { this.p[i] = up; this.p[i - w] = null; go(up, i - w, i); moved = true; continue; }
          if (!this.dry(i)) continue;
          for (const d of (i + tick) % 2 ? [-1, 1] : [1, -1]) {
            if (x + d < 0 || x + d >= w) continue; const j = i - w + d, u = this.p[j], below = i + d;
            if (u && (this.p[below] || this.hole[below] || this.box[below])) { this.p[i] = u; this.p[j] = null; go(u, j, i); moved = true; break; }
          }
        }
        if (moved) tick++;
      }
      if (tick) this.snap({ t: 'fall', ticks: tick, movers: [...path.values()] });
      return tick > 0;
    }
    spawn() { if (this.crownDue > 0) { this.crownDue--; return this.make(CROWN); } return this.make(this.blind ? BLANK : this.R() * this.L.colors | 0); }
    crowns() {
      const out = []; this.end.forEach(i => { if (this.p[i] && this.p[i].k === CROWN) { out.push({ i, p: this.p[i] }); this.p[i] = null; this.goals.forEach((g, j) => { if (g.t === 'crown') this.left[j]--; }); if (this.crownsToCome > 0) { this.crownsToCome--; this.crownDue++; } } });
      if (out.length) this.snap({ t: 'crown', out }); return out.length > 0;
    }
    settle() {
      for (let guard = 0; guard < 200; guard++) { this.fall(); if (this.crowns()) continue; if (!this.match()) break; }
      if (!this.blind && !this.won && !this.hasMove()) { this.shuffles++; this.mix(); this.snap({ t: 'shuffle', cells: this.p.map((p, i) => p && { i, p, k: p.k }).filter(Boolean) }); }
      return this.log;
    }
  }
  /* how good a board looks: goals first, then power pieces and crowns that are nearly down. Used by the hint and by sim.js */
  const PRICE = { c: 3, glit: 5, box: 5, crown: 30 }, POWER = { [ROW]: 5, [COL]: 5, [BOOM]: 7, [MANE]: 12 };
  function worth(g) { let v = g.won ? 500 : 0; g.left.forEach((n, j) => { v -= n * PRICE[g.goals[j].t]; }); g.p.forEach((p, i) => { if (!p) return; if (isPow(p.k)) v += POWER[p.k]; if (p.k === CROWN) v += 4 * (i / g.w | 0); }); return v; }
  const api = { worth, Game, ROW, COL, BOOM, MANE, CROWN, BLANK, ROAR_AT, isCol, isPow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MM = api;
})(this);
