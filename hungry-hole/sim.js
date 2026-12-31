/* Hungry Hole: the rules, with no drawing in them (no three.js, no DOM), so they run in the page, in node tests and in a playable ad.
   HH.KINDS   what can be eaten: size needed (tier), footprint radius r, height h, growth value v
   HH.SIZES   the hole's clear growth steps
   HH.STAGES  goals and extras per stage; HH.layout(stage) builds the party map
   HH.Run     one 90 second run: step(dt, inputX, inputZ), read .items / .hole, drain .events */
(function (root) {
  'use strict';
  const KINDS = {
    // tier 1
    cup:     { tier: 1, r: .17, h: .38, v: 1, n: 'Cups' },
    cupcake: { tier: 1, r: .19, h: .36, v: 1, n: 'Cupcakes' },
    bottle:  { tier: 1, r: .13, h: .56, v: 1, n: 'Bottles' },
    hat:     { tier: 1, r: .21, h: .5, v: 1, n: 'Party hats' },
    fizz:    { tier: 1, r: .24, h: .6, v: 0, n: 'Fizz', power: 'fizz' },
    clock:   { tier: 1, r: .26, h: .6, v: 0, n: 'Clock', power: 'clock' },
    // tier 2
    ball:    { tier: 2, r: .36, h: .72, v: 4, n: 'Beach balls' },
    gift:    { tier: 2, r: .4, h: .7, v: 4, n: 'Presents' },
    stool:   { tier: 2, r: .32, h: .75, v: 4, n: 'Stools' },
    pot:     { tier: 2, r: .32, h: .9, v: 4, n: 'Flower pots' },
    duck:    { tier: 2, r: .36, h: .75, v: 5, n: 'Wind-up ducks', runs: 1 },
    // tier 3
    chair:   { tier: 3, r: .5, h: 1.15, v: 11, n: 'Chairs' },
    cooler:  { tier: 3, r: .58, h: .75, v: 12, n: 'Cool boxes' },
    lamp:    { tier: 3, r: .34, h: 3, v: 12, n: 'Lamps' },
    speaker: { tier: 3, r: .55, h: 1.5, v: 13, n: 'Speakers' },
    cactus:  { tier: 3, r: .45, h: 1.3, v: 0, n: 'Cactus', bad: 1 },
    // tier 4
    table:   { tier: 4, r: 1, h: 1.15, v: 34, n: 'Tables' },
    grill:   { tier: 4, r: .8, h: 1.4, v: 32, n: 'Grills' },
    keg:     { tier: 4, r: .7, h: 1.3, v: 30, n: 'Barrels' },
    palm:    { tier: 4, r: .7, h: 4.6, v: 36, n: 'Palm trees' },
    // tier 5
    sofa:    { tier: 5, r: 1.4, h: 1.2, v: 95, n: 'Sofas' },
    popcorn: { tier: 5, r: 1.3, h: 2.9, v: 105, n: 'Popcorn carts' },
    booth:   { tier: 5, r: 1.3, h: 3, v: 105, n: 'Photo booths' },
    tower:   { tier: 5, r: 1.2, h: 3.8, v: 105, n: 'Speaker towers' },
    // tier 6, 7
    van:     { tier: 6, r: 2.4, h: 3, v: 300, n: 'Ice cream vans' },
    castle:  { tier: 6, r: 2.7, h: 3.8, v: 320, n: 'Bouncy castles' },
    dj:      { tier: 7, r: 3.6, h: 5, v: 900, n: 'DJ booth' }
  };
  // R = radius, at = growth points needed to reach the step
  const SIZES = [{ R: .5, at: 0 }, { R: .8, at: 20 }, { R: 1.15, at: 85 }, { R: 1.65, at: 270 }, { R: 2.3, at: 640 }, { R: 3.2, at: 1200 }, { R: 4.4, at: 1900 }];
  const MAP = { x: 20, z: 27 }, TIME = 90, G = 26;
  // tl = seconds left needed for 2 and 3 stars
  const STAGES = [
    { name: 'Snack Time', goals: { cup: 60, cupcake: 22, ball: 12 }, tl: [15, 35] },
    { name: 'Musical Chairs', goals: { chair: 35, table: 5, sofa: 4 }, tl: [12, 28] },
    { name: 'Present Panic', goals: { gift: 24, palm: 6, popcorn: 1 }, more: { gift: 16, cactus: 9 }, tl: [12, 28] },
    { name: 'Duck Hunt', goals: { duck: 9, sofa: 3, van: 1 }, more: { duck: 14, cactus: 8 }, tl: [8, 20] },
    { name: 'Stop the Music', goals: { tower: 2, castle: 1, van: 1, dj: 1 }, more: { cactus: 8, gift: 6 }, tl: [6, 16] }
  ];
  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- the party map ---------- */
  function layout(stage) {
    const S = STAGES[stage], R = rng(77 + stage * 131), out = [], rnd = (a, b) => a + R() * (b - a);
    function put(k, x, z, yaw) {
      const r = KINDS[k].r; if (Math.abs(x) > MAP.x - r || Math.abs(z) > MAP.z - r) return false;
      for (const o of out) { const q = KINDS[o.k].r + r + .05; if ((o.x - x) ** 2 + (o.z - z) ** 2 < q * q) return false; }
      out.push({ k, x, z, yaw: yaw === undefined ? rnd(0, 6.28) : yaw }); return true;
    }
    const scatter = (k, n, x0, z0, x1, z1) => { for (let i = 0, t = 0; i < n && t < n * 30; t++) if (put(k, rnd(x0, x1), rnd(z0, z1))) i++; };
    const ring = (k, n, cx, cz, rad, off) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (off || 0); put(k, cx + Math.sin(a) * rad, cz + Math.cos(a) * rad, a + Math.PI); } };
    const grid = (k, nx, nz, cx, cz, gx, gz, yaw) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(k, cx + (i - (nx - 1) / 2) * gx, cz + (j - (nz - 1) / 2) * gz, yaw); };
    // north: the stage, big things first
    put('dj', 0, -21.5, 0); put('tower', -6.3, -20.5, .25); put('tower', 6.3, -20.5, -.25);
    put('castle', -15, -18, .5); put('van', 14.8, -18.5, -.7); put('booth', -9, -12.5, .6); put('popcorn', 9.5, -12.5, -.5);
    grid('chair', 7, 2, 0, -12.6, 1.45, 1.6, Math.PI);
    // west: the lounge
    put('sofa', -16.8, -5, 1.57); put('sofa', -12.5, -9, 0); put('sofa', -16.8, 6.5, 1.57); put('sofa', -10.5, 9.3, 3.14);
    [[-18.2, -10], [-18.2, 1], [-18, 11.5], [18.2, 12], [-10, 2.2], [18.4, -9.5], [18, 23.5], [-18.2, 24]].forEach(p => put('palm', p[0], p[1]));
    ring('stool', 5, -13.6, 1, 1.6); ring('stool', 5, -13.6, -4.6, 1.5, .4); scatter('pot', 8, -19, -10, -8.5, 11);
    // east: the buffet
    [[11.5, -6], [16, -3], [11.4, 1.5], [16.2, 5], [11.6, 8.8]].forEach((p, i) => { put('table', p[0], p[1]); ring('chair', 5, p[0], p[1], 1.75, i); });
    put('grill', 18.4, .8, -1.57); put('grill', 14.2, 11.4, 3.1); grid('keg', 3, 1, 15.4, -8.7, 1.6, 1, 0); scatter('cooler', 5, 9, -9, 19, 12);
    // middle: the dance floor
    [[-7.6, -7.6], [7.6, -7.6], [-7.6, 7.6], [7.6, 7.6]].forEach(p => { put('speaker', p[0], p[1], Math.atan2(-p[0], -p[1])); put('lamp', p[0] * 1.13, p[1] * 1.0); });
    ring('cup', 14, 0, 0, 3); ring('hat', 9, 0, 0, 1.7); ring('ball', 6, 0, 0, 5.4, .3); ring('stool', 8, 0, 0, 6.9, .2); ring('bottle', 12, 0, 0, 4.2, .1);
    // south: the picnic, where every run starts
    [[-12, 19], [0, 19.6], [12, 18.6]].forEach((p, i) => { grid('cup', 4, 2, p[0] - .9, p[1], .8, .8); grid('cupcake', 2, 3, p[0] + 1.6, p[1], .65, .75); ring('bottle', 6, p[0], p[1], 2.9, i); });
    scatter('gift', 9, -7, 21.5, 7, 25.5); grid('gift', 3, 2, -6.2, -16.6, 1, 1); scatter('ball', 8, -18, 13, 18, 25);
    scatter('cupcake', 10, -8, 8.5, 8, 17); scatter('hat', 14, -17, 10, 17, 26); scatter('cup', 16, -8, 9, 8, 17);
    [[-5.4, 14], [5.4, 14], [-6.6, 25], [6.6, 25], [0, -9.6]].forEach(p => put('lamp', p[0], p[1]));
    scatter('cup', 16, 9, -10, 19, 12); scatter('cup', 12, -19, -10, -9, 12); scatter('cooler', 3, -16, 13, 16, 25); scatter('pot', 8, -18, 13, 18, 26);
    scatter('bottle', 10, -18, -15, 18, -9); scatter('hat', 8, -18, -16, 18, -8);
    // power-ups and stage extras
    [[-3.2, 11], [13.5, -11.4]].forEach(p => put('fizz', p[0], p[1]) || scatter('fizz', 1, p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2));
    [[-14.5, 15], [8.6, 4.6]].forEach(p => put('clock', p[0], p[1]) || scatter('clock', 1, p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2));
    const more = S.more || {}; for (const k in more) scatter(k, more[k], -19, k === 'cactus' ? -15 : -16, 19, k === 'cactus' ? 12 : 26);
    return out;
  }

  /* ---------- one run ---------- */
  class Run {
    constructor(stage) {
      this.stage = stage; this.def = STAGES[stage]; this.t = 0; this.left = TIME; this.over = null; this.events = [];
      this.hole = { x: 0, z: 15.2, vx: 0, vz: 0, R: SIZES[0].R, rv: 0 }; this.size = 1; this.xp = 0; this.score = 0; this.eaten = 0; this.combo = 0; this.comboT = 0; this.boost = 0; this.rand = rng(9 + stage);
      this.goals = Object.keys(this.def.goals).map(k => ({ k, need: this.def.goals[k], got: 0 }));
      this.items = layout(stage).map((o, i) => { const K = KINDS[o.k], hc = K.h * .45; return { i, k: o.k, K, x: o.x, z: o.z, yaw: o.yaw, st: 0, hc, cx: o.x, cy: hc, cz: o.z, nx: 0, nz: 1, th: 0, w: 0, vx: 0, vy: 0, vz: 0, live: false, dirty: true, hit: false, hop: 0 }; });
    }
    get speed() { return (4 + this.hole.R * 2.5) * (this.boost > 0 ? 1.55 : 1); }
    addTime(s) { this.left += s; this.over = null; }
    step(dt, ix, iz) {
      if (this.over) { ix = iz = 0; }
      const H = this.hole, m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      const k = 1 - Math.exp(-dt * 11), sp = this.speed;
      H.vx += (ix * sp - H.vx) * k; H.vz += (iz * sp - H.vz) * k;
      H.x = clamp(H.x + H.vx * dt, -MAP.x, MAP.x); H.z = clamp(H.z + H.vz * dt, -MAP.z, MAP.z);
      const Rt = SIZES[this.size - 1].R; H.rv += ((Rt - H.R) * 190 - H.rv * 15) * dt; H.R += H.rv * dt; // a springy step up
      this.t += dt; if (this.boost > 0) this.boost -= dt; if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
      for (const it of this.items) if (it.st < 3) this.stepItem(it, dt);
      if (!this.over) {
        this.left = Math.max(0, this.left - dt);
        if (this.goals.every(g => g.got >= g.need)) { this.over = 'win'; this.events.push({ e: 'win' }); }
        else if (this.left <= 0) { this.over = 'lose'; this.events.push({ e: 'lose' }); }
      }
    }
    stepItem(it, dt) {
      const H = this.hole, K = it.K, R = H.R, r = K.r;
      if (it.st === 2) return this.fall(it, dt);
      let dx = H.x - it.x, dz = H.z - it.z, d2 = dx * dx + dz * dz;
      if (K.runs) { // wind-up ducks waddle about and run from the hole
        const near = d2 < (R + 3.2) ** 2 && d2 > .01, dir = near ? Math.atan2(-dx, -dz) + Math.sin(this.t * 3 + it.i) * .5 : it.yaw + (this.rand() - .5) * dt * 7;
        let q = dir - it.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); it.yaw += q * Math.min(1, dt * 7);
        const v = near ? 3 : 1.1; let x = it.x + Math.sin(it.yaw) * v * dt, z = it.z + Math.cos(it.yaw) * v * dt;
        if (Math.abs(x) > MAP.x - 1 || Math.abs(z) > MAP.z - 1) { it.yaw += 2.4 * dt * 7; x = clamp(x, 1 - MAP.x, MAP.x - 1); z = clamp(z, 1 - MAP.z, MAP.z - 1); }
        it.x = x; it.z = z; it.dirty = true; if (!it.live) { it.cx = x; it.cz = z; } dx = H.x - x; dz = H.z - z; d2 = dx * dx + dz * dz;
      }
      const reach = R + r;
      if (it.hop > 0) { it.hop -= dt; it.live = true; }
      if (d2 > reach * reach && !it.live) return;
      const d = Math.sqrt(d2), nx = d > .001 ? dx / d : 0, nz = d > .001 ? dz / d : 1, fits = K.tier <= this.size, s = R - d;
      it.dirty = true; it.live = true;
      if (fits && (s > 0 || it.st === 1)) {
        if (s >= r * .85 && it.st === 0) { // the floor is gone under all of it: straight down with a little spin
          it.st = 2; it.nx = nx; it.nz = nz; it.w = 1 + this.rand() * 2.5 + Math.max(0, it.w); it.vx = nx * 1.2 + H.vx * .15; it.vz = nz * 1.2 + H.vz * .15; it.vy = 0; it.cx = it.x; it.cz = it.z; it.cy = it.hc; return;
        }
        // the edge is past its middle: it tips over the rim, turning about the edge point
        it.st = 1; it.nx = nx; it.nz = nz; it.hit = true; if (it.w < .25) it.w = .25; if (it.th < 0) it.th = 0;
        if (s < .02) { it.x = H.x - nx * (R - .02); it.z = H.z - nz * (R - .02); if (it.th < .18) { it.st = 0; return; } } // rolled away early: it rocks back
        const S = Math.max(.02, s), hc = it.hc, sn = Math.sin(it.th), cs = Math.cos(it.th);
        it.w = Math.min(9, it.w + G * (S * cs + hc * sn) / (hc * hc + r * r * .5 + S * S) * dt); it.th += it.w * dt;
        const slip = (R * .5 + 1) * it.th * dt; it.x += nx * slip; it.z += nz * slip;
        const ra = S * cs + hc * sn, up = -S * sn + hc * cs, px = H.x - nx * R, pz = H.z - nz * R;
        it.cx = px + nx * ra; it.cz = pz + nz * ra; it.cy = up;
        const rel = Math.min(1.05, Math.atan2(R * 1.2, K.h) + .12);
        if (it.th > rel || S > r * .95) { const rv = it.w * (-S * sn + hc * cs), vv = -it.w * ra; it.st = 2; it.vx = nx * rv * .7; it.vz = nz * rv * .7; it.vy = vv; it.w = Math.min(it.w, 5); }
        return;
      }
      // over the rim but it stays: lean and rattle. Too big = a clear wobble; right size = a teetering lean and a small slide inwards
      let target = 0; const over = clamp((R + r - d) / Math.min(r, R * 1.4), 0, 1);
      if (d2 < reach * reach) {
        const side = clamp(d / (r * .7), 0, 1);
        if (!it.hit && !fits && over > .35) { it.hit = true; this.events.push({ e: 'stuck', it }); }
        target = over * side * (fits ? .2 : .21) / (1 + K.h * .12);
        if (!fits) { const mv = Math.min(1, Math.hypot(H.vx, H.vz) / 4); target += Math.sin(this.t * 24 + it.i) * .075 * mv * over / (1 + K.h * .15); }
        else { const p = (1 - Math.min(1, -s / r)) * 1.6 * dt; it.x += nx * p; it.z += nz * p; }
        const q = Math.min(1, dt * 9); it.nx += (nx - it.nx) * q; it.nz += (nz - it.nz) * q; const l = Math.hypot(it.nx, it.nz) || 1; it.nx /= l; it.nz /= l;
      } else it.hit = false;
      it.w += ((target - it.th) * 150 - it.w * 7) * dt; it.th += it.w * dt;
      const hy = it.hop > 0 ? Math.max(0, Math.sin((1 - it.hop / .45) * Math.PI)) * .35 : 0, sn = Math.sin(it.th);
      it.cx = it.x + it.nx * sn * it.hc; it.cz = it.z + it.nz * sn * it.hc; it.cy = Math.cos(it.th) * it.hc + hy;
      if (!target && !hy && it.hop <= 0 && Math.abs(it.th) < .004 && Math.abs(it.w) < .03) { it.live = false; it.th = it.w = 0; it.cx = it.x; it.cz = it.z; it.cy = it.hc; }
    }
    fall(it, dt) {
      const H = this.hole, K = it.K, R = H.R, tall = K.h > R * 1.5, lim = Math.max(.04, R - K.r * .92);
      it.dirty = true; it.vy -= G * dt; it.cx += it.vx * dt; it.cy += it.vy * dt; it.cz += it.vz * dt; it.th += it.w * dt;
      const sn = Math.sin(it.th), cs = Math.cos(it.th); let bx = it.cx - it.nx * sn * it.hc, by = it.cy - cs * it.hc, bz = it.cz - it.nz * sn * it.hc;
      const topY = by + cs * K.h;
      if (tall && by < 0 && topY > 0 && cs > .15) {
        // a long thing slides in foot first: where it crosses the floor it must stay inside the rim, and so must its foot
        it.w *= Math.exp(-dt * 6); const t = -by / cs; let qx = bx + it.nx * sn * t - H.x, qz = bz + it.nz * sn * t - H.z; const q = Math.hypot(qx, qz);
        if (q > lim) { const f = lim / q - 1; bx += qx * f; bz += qz * f; qx *= 1 + f; qz *= 1 + f; }
        let fx = bx - H.x, fz = bz - H.z; const f = Math.hypot(fx, fz);
        if (f > lim) { fx *= lim / f; fz *= lim / f; bx = H.x + fx; bz = H.z + fz; const hx = qx - fx, hz = qz - fz, hl = Math.hypot(hx, hz); if (hl > .001) { it.nx = hx / hl; it.nz = hz / hl; } it.th = Math.atan2(hl, Math.max(.05, -by)) * .98; it.w = 0; }
        const s2 = Math.sin(it.th), c2 = Math.cos(it.th); it.cx = bx + it.nx * s2 * it.hc; it.cz = bz + it.nz * s2 * it.hc; it.cy = by + c2 * it.hc; it.vx *= .9; it.vz *= .9;
      } else if (it.cy < it.hc * .9) { // walls: whatever is inside travels with the hole
        const x = it.cx - H.x, z = it.cz - H.z, q = Math.hypot(x, z);
        if (q > lim) { const ux = x / q, uz = z / q; it.cx = H.x + ux * lim; it.cz = H.z + uz * lim; const vn = it.vx * ux + it.vz * uz; if (vn > 0) { it.vx -= ux * vn * 1.4; it.vz -= uz * vn * 1.4; it.w *= .75; } }
      }
      if (!it.done && it.cy < -it.hc * .5) { it.done = true; this.swallow(it); }
      if (it.cy < -(K.h + R * 2.6 + 1)) it.st = 3;
    }
    swallow(it) {
      const K = it.K; this.eaten++; this.combo++; this.comboT = 1.3;
      if (this.over) { this.events.push({ e: 'eat', it, pts: 0, combo: this.combo }); return; }
      if (K.bad) { this.left = Math.max(.05, this.left - 4); this.combo = 0; this.events.push({ e: 'bad', it }); return; }
      if (K.power === 'fizz') { this.boost = 6; this.events.push({ e: 'fizz', it }); return; }
      if (K.power === 'clock') { this.left += 6; this.events.push({ e: 'clock', it }); return; }
      const pts = K.v * 10 + Math.min(this.combo, 20) * 2; this.score += pts; this.xp += K.v;
      const g = this.goals.find(q => q.k === it.k); let goal = false; if (g && g.got < g.need) { g.got++; goal = true; }
      this.events.push({ e: 'eat', it, pts, combo: this.combo, goal, full: goal && g.got === g.need });
      while (this.size < SIZES.length && this.xp >= SIZES[this.size].at) { this.size++; this.events.push({ e: 'grow', size: this.size }); for (const o of this.items) if (o.st === 0 && o.K.tier === this.size && !o.K.bad) o.hop = .45; }
    }
    grown() { const a = SIZES[this.size - 1].at, b = SIZES[this.size]; return b ? (this.xp - a) / (b.at - a) : 1; }
    stars() { const t = this.def.tl; return this.left >= t[1] ? 3 : this.left >= t[0] ? 2 : 1; }
    // nearest thing that still counts for a goal and fits; else the nearest food of the biggest size that fits
    target() { let best = null, bd = 1e9; const need = {}; this.goals.forEach(g => { if (g.got < g.need) need[g.k] = 1; });
      for (const pass of [0, 1]) { for (const it of this.items) { if (it.st || it.K.tier > this.size || it.K.bad || (pass ? it.K.tier < this.size - 1 || !it.K.v : !need[it.k])) continue; const d = (it.x - this.hole.x) ** 2 + (it.z - this.hole.z) ** 2; if (d < bd) { bd = d; best = it; } } if (best) break; } return best; }
  }
  root.HH = { KINDS, SIZES, STAGES, MAP, TIME, layout, Run };
  if (typeof module !== 'undefined') module.exports = root.HH;
})(typeof window !== 'undefined' ? window : globalThis);
