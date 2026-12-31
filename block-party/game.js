/* Block Party: drawing, dragging, sound and cards. The rules live in rules.js (BPRules). */
(function () {
  'use strict';
  const B = window.BPRules, { W, H, N, SHAPES } = B, $ = id => document.getElementById(id);
  const NA = window.NA || {}, haptic = k => { try { NA.haptic && NA.haptic(k); } catch (e) {} };
  const setting = k => { try { return !NA.settings || NA.settings[k] !== false; } catch (e) { return true; } };
  const calm = () => { try { return (NA.settings && NA.settings.reducedMotion === true) || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const COL = ['#ff5ec4', '#36d9ee', '#ffd23f', '#ff9a2e', '#9be04a', '#b98bff', '#a59bbd'];   // the last one is a guest who came early
  const FLOORS = [['#4b2386', '#5a2c9c'], ['#22407f', '#2b4f98'], ['#7a2563', '#8d2f73'], ['#1c5a63', '#246b75'], ['#6d3220', '#813e29']]; // one floor colour per 4 levels
  const HOLD_MS = 90, SNAP_MS = 90, BACK_MS = 190, LIFT = 58;                                    // LIFT: gap between finger and shape, px

  /* ---------- saved progress ---------- */
  let prog = Object.assign({ level: 1, stars: {}, best: 0, tries: {} }, store.get('bp_prog', {}));
  const saveProg = () => store.set('bp_prog', prog);
  const runKey = m => m === 'endless' ? 'bp_run_e' : 'bp_run_l';
  const saveRun = () => { if (S && !S.over) store.set(runKey(S.mode), S); };
  function savedRun(m) { const s = store.get(runKey(m), null); return s && s.v === 1 && !s.over && s.placed > 0 && Array.isArray(s.g) && s.g.length === N && Array.isArray(s.tray) ? s : null; }

  /* ---------- state ---------- */
  let S = null, mode = 'menu', fx = [], floats = [], bits = [], drag = null, moving = [], trayIn = 0, bandPop = [], shake = 0, sayAt = 0, reported = true, demo = null;
  const cv = $('cv'), ctx = cv.getContext('2d');
  let dpr = 1, vw = 0, vh = 0, cell = 40, bx = 0, by = 0, stageH = 70, trayY = 0, trayH = 100, floorCv = null, sprites = {};
  const now = () => performance.now();

  function show(id) { document.querySelectorAll('.overlay').forEach(o => { if (!o.classList.contains('g-modal')) { o.classList.toggle('show', o.id === id); if (o.id !== id) delete o.dataset.dec; } }); }
  function begin(s) {
    S = s; mode = 'play'; fx = []; floats = []; bits = []; moving = []; drag = null; shake = 0; trayIn = now(); bandPop = []; reported = false; window.__naT0 = now();
    if (GUI.banner) GUI.banner.clear();
    demo = S.mode === 'level' && S.level === 1 && !S.placed ? { t0: now() } : null;
    show(null); resize(); hud(); saveRun();
    if (demo) GUI.announce({ title: 'Drag a shape', sub: 'Fill the row to make them dance', ms: 1900 });
    else if (S.mode === 'level' && !S.placed) GUI.announce({ kicker: 'Level ' + S.level, title: S.need + (S.need > 1 ? ' stars' : ' star'), sub: 'Clear the lines they sit on', ms: 1300 });
  }
  function startLevel(n) { store.del('bp_run_l'); const a = prog.tries[n] || 0; prog.tries[n] = a + 1; saveProg(); begin(B.newLevel(n, a)); }
  function startEndless() { store.del('bp_run_e'); begin(B.newEndless(Date.now() & 0x7fffffff)); }
  function again() { if (S.mode === 'endless') startEndless(); else startLevel(S.level); }
  function hud() {
    if (S.mode === 'level') {
      const left = S.need - S.got, p = B.par(S.level), p2 = Math.ceil(p * 1.5);
      $('ttl').textContent = 'LEVEL ' + S.level; $('goal').textContent = '★ ' + left + ' left';
      $('pace').textContent = S.placed <= p ? 'Shapes for 3 stars: ' + (p - S.placed) + ' left' : S.placed <= p2 ? 'Shapes for 2 stars: ' + (p2 - S.placed) + ' left' : 'Clear the stars to win';
    } else { $('ttl').textContent = 'ENDLESS'; $('goal').textContent = S.score.toLocaleString('en'); $('pace').textContent = 'Best: ' + Math.max(prog.best, S.score).toLocaleString('en'); }
  }

  /* ---------- layout ---------- */
  function resize() {
    const r = $('play').getBoundingClientRect(); vw = r.width; vh = r.height; if (!vw || !vh) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    stageH = Math.max(58, Math.min(96, vh * .125)); const trayMin = Math.max(100, vh * .19);
    cell = Math.floor(Math.min((vw - 30) / W, (vh - stageH - trayMin - 34) / H, 64));
    const bh = cell * H; bx = Math.round((vw - cell * W) / 2);
    const spare = vh - stageH - bh - 34 - trayMin; by = Math.round(stageH + 14 + Math.max(0, spare * .25));
    trayY = by + bh + 14; trayH = Math.min(vh - trayY - 4, cell * 3.2); 
    sprites = {}; floorCv = null;
  }
  addEventListener('resize', () => { if (drag) letGo(true); resize(); });
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const layer = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); f(x); return c; };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

  /* ---------- drawing: the floor ---------- */
  function floor() {
    const pal = FLOORS[S.mode === 'level' ? Math.floor((S.level - 1) / 4) % 5 : 0];
    return layer(cell * W + 24, cell * H + 24, c => {
      c.translate(12, 12); c.fillStyle = '#2a0e3f'; rr(c, -10, -10, cell * W + 20, cell * H + 22, 18); c.fill();
      c.fillStyle = '#c98a1a'; rr(c, -8, -8, cell * W + 16, cell * H + 16, 16); c.fill();
      c.fillStyle = '#1d0b33'; rr(c, -3, -3, cell * W + 6, cell * H + 6, 12); c.fill();
      for (let k = 0; k < N; k++) {
        const x = k % W * cell, y = (k / W | 0) * cell;
        if (S.blk[k]) { speaker(c, x, y); continue; }
        c.fillStyle = pal[(k % W + (k / W | 0)) % 2]; rr(c, x + 1.5, y + 1.5, cell - 3, cell - 3, cell * .2); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + cell / 2, y + cell / 2, cell * .3, 0, 7); c.stroke();
      }
    });
  }
  function speaker(c, x, y) {
    c.fillStyle = '#0f0620'; rr(c, x + 2, y + 2, cell - 4, cell - 4, cell * .14); c.fill();
    c.fillStyle = '#3d3352'; rr(c, x + 3, y + 3, cell - 6, cell - 9, cell * .12); c.fill();
    c.fillStyle = '#0f0620'; c.beginPath(); c.arc(x + cell / 2, y + cell * .6, cell * .24, 0, 7); c.arc(x + cell / 2, y + cell * .24, cell * .1, 0, 7); c.fill();
    c.fillStyle = '#7d6f99'; c.beginPath(); c.arc(x + cell / 2, y + cell * .6, cell * .09, 0, 7); c.fill();
  }
  function star(c, x, y, r, col, line) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = Math.max(2, r * .3); c.strokeStyle = line || '#2a0e3f'; c.stroke(); c.fillStyle = col; c.fill(); }

  /* ---------- drawing: guests ---------- */
  function body(col) { // round guest, cached per colour
    return sprites[col] || (sprites[col] = layer(cell, cell, c => {
      const m = cell / 2, r = cell * .41;
      c.fillStyle = '#2a0e3f'; c.beginPath(); c.arc(m, m, r + 1.5, 0, 7); c.fill();
      c.fillStyle = shade(COL[col], -.28); c.beginPath(); c.arc(m, m, r, 0, 7); c.fill();
      c.fillStyle = COL[col]; c.beginPath(); c.arc(m, m - cell * .035, r * .95, 0, 7); c.fill();
      c.fillStyle = shade(COL[col], .45); c.beginPath(); c.ellipse(m - r * .32, m - r * .55, r * .34, r * .17, -.5, 0, 7); c.fill();
    }));
  }
  function face(c, x, y, z, look, mood) { // z = cell size here
    const e = z * .13, ey = y - z * .03; c.fillStyle = c.strokeStyle = '#2a0e3f'; c.lineWidth = Math.max(1.3, z * .05); c.lineCap = 'round';
    if (mood === 'sleep') { c.beginPath(); c.moveTo(x - e * 1.6, ey); c.lineTo(x - e * .6, ey); c.moveTo(x + e * .6, ey); c.lineTo(x + e * 1.6, ey); c.stroke(); c.beginPath(); c.arc(x, y + z * .15, z * .045, 0, 7); c.fill(); return; }
    if (mood === 'dance') { c.beginPath(); c.arc(x - e, ey + e * .3, e * .6, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(x + e, ey + e * .3, e * .6, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(x, y + z * .08, z * .12, 0, Math.PI); c.closePath(); c.fill(); return; }
    const dx = look ? look[0] * z * .035 : 0, dy = look ? look[1] * z * .035 : 0;
    c.beginPath(); c.arc(x - e + dx, ey + dy, z * .055, 0, 7); c.arc(x + e + dx, ey + dy, z * .055, 0, 7); c.fill();
    c.beginPath(); c.arc(x, y + z * .09, z * .09, .25, Math.PI - .25); c.stroke();
  }
  function arm(c, x, y, x2, y2, z, col) { c.lineCap = 'butt'; c.strokeStyle = '#2a0e3f'; c.lineWidth = z * .34; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = shade(COL[col], -.12); c.lineWidth = z * .34 - 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); }
  // a whole shape holding hands; (x, y) = its top-left corner, z = cell size
  function group(sh, x, y, z, look, mood) {
    const at = {}; sh.cells.forEach(p => at[p] = 1);
    sh.cells.forEach(([a, b]) => { const cx = x + (a + .5) * z, cy = y + (b + .5) * z; if (at[[a + 1, b]]) arm(ctx, cx, cy, cx + z, cy, z, sh.c); if (at[[a, b + 1]]) arm(ctx, cx, cy, cx, cy + z, z, sh.c); });
    sh.cells.forEach(([a, b]) => { ctx.drawImage(body(sh.c), x + a * z, y + b * z, z, z); face(ctx, x + (a + .5) * z, y + (b + .5) * z, z, look, mood); });
  }

  /* ---------- drawing: the stage ---------- */
  const MEMBERS = [['#36d9ee', 'drum'], ['#9be04a', 'bass'], ['#ff5ec4', 'keys'], ['#b98bff', 'guitar'], ['#ffb02e', 'leo']];
  function stage(t, beat) {
    const w = Math.min(vw - 16, cell * W + 24), x0 = (vw - w) / 2, y1 = stageH, sing = fxOn('encore');
    ctx.fillStyle = '#2a0e3f'; rr(ctx, x0, 4, w, y1 - 2, 14); ctx.fill();
    ctx.fillStyle = sing ? '#8b2f86' : '#4c1d63'; rr(ctx, x0 + 3, 7, w - 6, y1 - 10, 11); ctx.fill();
    ctx.fillStyle = '#c98a1a'; ctx.fillRect(x0 + 3, y1 - 15, w - 6, 5); ctx.fillStyle = '#7a4a10'; ctx.fillRect(x0 + 3, y1 - 10, w - 6, 5);
    const n = sing ? 5 : S.band, r = Math.min((y1 - 26) * .36, w / 5 * .3);
    for (let i = 0; i < 5; i++) {
      const cx = x0 + w * (i + .5) / 5, cy = y1 - 17 - r, on = i < n;
      if (!on) { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); continue; }
      const [col, kind] = MEMBERS[i], tired = !sing && i === n - 1 && S.dry === B.REST - 1, pop = Math.min(1, (t - (bandPop[i] || 0)) / 260), k = pop < 1 ? .4 + .6 * pop + .25 * Math.sin(pop * Math.PI) : 1;
      const jump = calm() || tired ? 0 : Math.abs(Math.sin(beat * Math.PI + i * .6)) * r * (sing ? .55 : .22);
      ctx.fillStyle = 'rgba(255,255,220,.13)'; ctx.beginPath(); ctx.moveTo(cx - r * .4, 7); ctx.lineTo(cx + r * .4, 7); ctx.lineTo(cx + r * 1.3, y1 - 15); ctx.lineTo(cx - r * 1.3, y1 - 15); ctx.fill();
      ctx.save(); ctx.translate(cx, cy - jump); ctx.scale(k, k); ctx.globalAlpha = tired ? .65 : 1;
      if (kind === 'leo') { ctx.fillStyle = '#2a0e3f'; ctx.beginPath(); for (let a = 0; a < 9; a++) { const q = a / 9 * 6.283; ctx.moveTo(0, 0); ctx.arc(Math.cos(q) * r * .85, Math.sin(q) * r * .85, r * .5, 0, 7); } ctx.fill(); ctx.fillStyle = '#d9541e'; ctx.beginPath(); for (let a = 0; a < 9; a++) { const q = a / 9 * 6.283; ctx.moveTo(0, 0); ctx.arc(Math.cos(q) * r * .82, Math.sin(q) * r * .82, r * .4, 0, 7); } ctx.fill(); }
      ctx.fillStyle = '#2a0e3f'; ctx.beginPath(); ctx.arc(0, 0, r * (kind === 'leo' ? .8 : 1) + 2, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * (kind === 'leo' ? .8 : 1), 0, 7); ctx.fill();
      face(ctx, 0, -r * .15, r * 2, null, tired ? 'sleep' : 'dance'); prop(kind, r); ctx.restore(); ctx.globalAlpha = 1;
    }
    if (S.band === B.BAND - 1 && !sing) { ctx.fillStyle = '#ffd84a'; ctx.font = `400 ${Math.max(12, r * .62)}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; ctx.fillText('1 more!', x0 + w * .9, 7 + r * .75); }
  }
  function prop(kind, r) {
    ctx.strokeStyle = '#2a0e3f'; ctx.lineWidth = 2;
    const box = (x, y, w, h, c) => { ctx.fillStyle = c; rr(ctx, x, y, w, h, 3); ctx.fill(); ctx.stroke(); };
    if (kind === 'drum') { box(-r * .8, r * .4, r * 1.6, r * .7, '#ff5b6e'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, r * .42, r * .8, r * .2, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    if (kind === 'keys') { box(-r * 1.05, r * .45, r * 2.1, r * .5, '#fff'); ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(i * r * .36, r * .45); ctx.lineTo(i * r * .36, r * .75); } ctx.stroke(); }
    if (kind === 'bass' || kind === 'guitar') { ctx.save(); ctx.rotate(-.5); box(0, r * .5, r * 1.3, r * .16, '#7a4a10'); ctx.fillStyle = kind === 'bass' ? '#ff9a2e' : '#ff4a5e'; ctx.beginPath(); ctx.arc(-r * .1, r * .6, r * .38, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
    if (kind === 'leo') { box(-r * .07, r * .5, r * .14, r * .6, '#ddd'); ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(0, r * .48, r * .2, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  const fxOn = k => fx.some(f => f.kind === k);

  /* ---------- drawing: one frame ---------- */
  const ease = k => 1 - Math.pow(1 - k, 3);
  const handZ = sh => Math.min(cell * .72, (vw / 3 - 18) / Math.max(3, sh.w), (trayH - 6) / Math.max(3, sh.h)); // tile size while in the hand
  function slotPos(i, sh) { const tc = handZ(sh), cx = vw * (i + .5) / 3 + (1 - i) * vw * .012, cy = trayY + trayH / 2; return [cx - sh.w * tc / 2, cy - sh.h * tc / 2]; }
  function draw() {
    const t = now(), beat = t / 1000 * TEMPO / 60; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
    if (!S || !vw) return;
    stage(t, beat);
    ctx.save(); if (shake > t && !calm()) ctx.translate(Math.sin(t / 14) * 4 * (shake - t) / 260, 0);
    if (!floorCv) floorCv = floor(); ctx.drawImage(floorCv, bx - 12, by - 12, cell * W + 24, cell * H + 24);
    // lamps around the floor run faster with a fuller stage
    const lamps = 2 * (W + H); for (let i = 0; i < lamps; i++) { const on = !calm() && S.band && (i + Math.floor(beat * 2)) % (6 - S.band) === 0; const p = i < W ? [i + .5, 0, 0, -5.5] : i < W + H ? [W, i - W + .5, 5.5, 0] : i < 2 * W + H ? [2 * W + H - i - .5, H, 0, 5.5] : [0, lamps - i - .5, -5.5, 0]; ctx.fillStyle = on ? '#fff6c0' : '#8a5c10'; ctx.beginPath(); ctx.arc(bx + p[0] * cell + p[2], by + p[1] * cell + p[3], 2.2, 0, 7); ctx.fill(); }

    const aim = drag && drag.aim, sh0 = drag && SHAPES[drag.id], will = aim ? B.linesIf(S.g, S.blk, sh0, aim[0], aim[1]) : [], lit = {};
    will.forEach(l => B.LINES[l].forEach(k => lit[k] = 1));
    for (const k in lit) if (!S.blk[k]) { ctx.fillStyle = `rgba(255,236,140,${.38 + .16 * Math.sin(t / 90)})`; tile(+k); }
    for (let k = 0; k < N; k++) if (S.star[k] && !S.g[k]) starTile(k, t, false);
    if (aim) { // landing spot
      const at = {}; sh0.cells.forEach(p => at[p] = 1); ctx.lineCap = 'round';
      sh0.cells.forEach(([a, b]) => { const k = (aim[1] + b) * W + aim[0] + a; ctx.fillStyle = COL[sh0.c]; ctx.globalAlpha = .5; tile(k); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; rr(ctx, bx + (aim[0] + a) * cell + 3, by + (aim[1] + b) * cell + 3, cell - 6, cell - 6, cell * .18); ctx.stroke(); if (S.star[k]) starTile(k, t, true); });
    }
    // guests on the floor
    const landing = {}; moving.forEach(m => { if (m.cells) m.cells.forEach(k => landing[k] = 1); });
    const hop = calm() ? 0 : Math.min(3, S.band * .8), look = drag ? drag : null;
    for (let k = 0; k < N; k++) { const v = S.g[k]; if (!v || landing[k]) continue; const x = k % W, y = k / W | 0; [[1, 0], [0, 1]].forEach(([a, b]) => { const k2 = k + a + b * W; if (x + a < W && y + b < H && S.g[k2] === v && !landing[k2]) arm(ctx, bx + (x + .5) * cell, by + (y + .5) * cell - bob(x, y, hop, beat), bx + (x + a + .5) * cell, by + (y + b + .5) * cell - bob(x + a, y + b, hop, beat), cell, v % 8 - 1); }); }
    for (let k = 0; k < N; k++) if (S.g[k] && !landing[k]) guest(k, S.g[k], t, beat, hop, look, lit[k]);
    ctx.restore();

    // dancers leaving the floor: they jump, spin and fade where they stand
    fx = fx.filter(f => t < f.t0 + f.ms);
    for (const f of fx) if (f.kind === 'dance') {
      const p = (t - f.t0) / f.ms, x = bx + (f.k % W) * cell, y = by + (f.k / W | 0) * cell;
      if (p < 0) { ctx.drawImage(body(f.c), x, y, cell, cell); face(ctx, x + cell / 2, y + cell / 2, cell, null, 'dance'); continue; }
      ctx.globalAlpha = .75 * (1 - p); ctx.fillStyle = COL[f.c]; tile(f.k);
      ctx.globalAlpha = p > .7 ? (1 - p) / .3 : 1; ctx.save(); ctx.translate(x + cell / 2, y + cell / 2 - (calm() ? 0 : Math.abs(Math.sin(p * Math.PI * 2)) * cell * .28)); if (!calm()) ctx.rotate(Math.sin(p * Math.PI * 4) * .35);
      const z = cell * (p > .7 ? 1 + (p - .7) : 1); ctx.drawImage(body(f.c), -z / 2, -z / 2, z, z); face(ctx, 0, 0, z, null, 'dance'); ctx.restore(); ctx.globalAlpha = 1;
    }
    // hand
    for (let i = 0; i < 3; i++) { const id = S.tray[i]; if (id == null || (drag && drag.slot === i) || moving.some(m => m.slot === i)) continue; const sh = SHAPES[id], can = B.fitsAny(S.g, S.blk, sh), p = Math.max(0, Math.min(1, (t - trayIn - i * 60) / 220)); if (!p) continue; const [x, y] = slotPos(i, sh); ctx.globalAlpha = can ? p : .35 * p; group(sh, x, y + (1 - ease(p)) * 30, handZ(sh), null, can ? '' : 'sleep'); ctx.globalAlpha = 1; }
    moving = moving.filter(m => { const p = Math.min(1, (t - m.t0) / m.ms), e = ease(p), sh = SHAPES[m.id]; group(sh, m.x + (m.x2 - m.x) * e, m.y + (m.y2 - m.y) * e, m.z + (m.z2 - m.z) * e); return p < 1; });
    if (drag) { const q = dragBox(t); ctx.globalAlpha = .22; ctx.fillStyle = '#000'; sh0.cells.forEach(([a, b]) => { ctx.beginPath(); ctx.arc(q.x + (a + .5) * q.z + 4, q.y + (b + .5) * q.z + 9, q.z * .42, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; group(sh0, q.x, q.y, q.z, null, will.length ? 'dance' : ''); }
    if (demo && !drag && mode === 'play') hint(t);
    bits = bits.filter(b => { const p = (t - b.t0) / b.ms; if (p >= 1) return false; if (p < 0) return true; if (b.star) { const e = p * p * (3 - 2 * p); star(ctx, b.x + (vw / 2 - b.x) * e, b.y + (-12 - b.y) * e - Math.sin(p * Math.PI) * 40, cell * .34 * (1 + Math.sin(p * Math.PI) * .5), '#ffd84a'); } else { ctx.globalAlpha = 1 - p; ctx.fillStyle = b.c; ctx.fillRect(b.x + b.vx * p, b.y + b.vy * p + 90 * p * p, 6, 6); ctx.globalAlpha = 1; } return true; });
    floats = floats.filter(f => { const p = (t - f.t0) / f.ms; if (p >= 1) return false; if (p < 0) return true; ctx.globalAlpha = p > .7 ? (1 - p) / .3 : 1; const z = f.size * (p < .15 ? .6 + p / .15 * .4 : 1); ctx.font = `400 ${z}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; const half = ctx.measureText(f.s).width / 2 + 8, x = Math.max(half, Math.min(vw - half, f.x)); ctx.lineJoin = 'round'; ctx.lineWidth = z * .22; ctx.strokeStyle = '#2a0e3f'; ctx.strokeText(f.s, x, f.y - p * 26); ctx.fillStyle = f.c; ctx.fillText(f.s, x, f.y - p * 26); ctx.globalAlpha = 1; return true; });
  }
  const bob = (x, y, hop, beat) => hop ? Math.abs(Math.sin(beat * Math.PI + (x + y) % 2 * Math.PI / 2)) * hop : 0;
  function tile(k) { rr(ctx, bx + (k % W) * cell + 1.5, by + (k / W | 0) * cell + 1.5, cell - 3, cell - 3, cell * .2); ctx.fill(); }
  function starTile(k, t, small) {
    const x = bx + (k % W + .5) * cell, y = by + ((k / W | 0) + .5) * cell, z = cell * .29 * (1 + (calm() ? 0 : .06 * Math.sin(t / 260 + k)));
    if (S.star[k] > 1) star(ctx, x + z * .35, y - z * .35, z * .95, '#ff7ad0'); star(ctx, x - (S.star[k] > 1 ? z * .15 : 0), y + (S.star[k] > 1 ? z * .15 : 0), z, '#ffd84a');
  }
  function guest(k, v, t, beat, hop, look, lit) {
    const x = k % W, y = k / W | 0, c = v % 8 - 1, px = bx + x * cell, py = by + y * cell - bob(x, y, hop, beat); let l = null;
    ctx.drawImage(body(c), px, py, cell, cell);
    if (look) { const dx = look.px - px, dy = look.py - LIFT - py, d = Math.hypot(dx, dy) || 1; l = [dx / d, dy / d]; }
    face(ctx, px + cell / 2, py + cell / 2, cell, l, lit ? 'dance' : c === 6 && !S.band ? 'sleep' : '');
    if (S.star[k]) { const q = cell * .17; if (S.star[k] > 1) star(ctx, px + cell * .84, py + cell * .14, q, '#ff7ad0'); star(ctx, px + cell * .76, py + cell * .22, q, '#ffd84a'); } // a guest standing on a star wears it
  }
  const handImg = new Image(); handImg.src = 'ui/kit/hand.webp';
  function hint(t) { // first level: a paw shows the first move
    const sh = SHAPES[S.tray[0]]; if (S.tray[0] == null) return; const p = ((t - demo.t0) % 2200) / 2200, e = ease(Math.max(0, Math.min(1, (p - .15) / .5))), a = slotPos(0, sh), x2 = bx + 2 * cell, y2 = by + 5 * cell, tc = handZ(sh);
    const x = a[0] + (x2 - a[0]) * e, y = a[1] + (y2 - a[1]) * e, z = tc + (cell - tc) * e; ctx.globalAlpha = p > .85 ? (1 - p) / .15 * .6 : .6; group(sh, x, y, z); ctx.globalAlpha = 1;
    if (handImg.naturalWidth) ctx.drawImage(handImg, x + sh.w * z / 2 - 12, y + z * .7, 62, 62 * handImg.naturalHeight / handImg.naturalWidth);
  }

  /* ---------- dragging ---------- */
  // The shape grows to full size and floats above the finger. Its landing spot is the nearest legal one within reach,
  // and it only changes when another spot is clearly closer, so it never flickers between two tiles.
  function dragBox(t) {
    const sh = SHAPES[drag.id], tc = handZ(sh), p = ease(Math.min(1, (t - drag.t0) / HOLD_MS)), z = tc + (cell - tc) * p, fx1 = drag.px - sh.w * cell / 2, fy1 = drag.py - drag.lift - sh.h * cell;
    return { x: drag.x0 + (fx1 - drag.x0) * p, y: drag.y0 + (fy1 - drag.y0) * p, z, fx: fx1, fy: fy1 };
  }
  function findAim() {
    const sh = SHAPES[drag.id], q = dragBox(now()), gx = (q.fx - bx) / cell, gy = (q.fy - by) / cell; let best = null, bd = 1.05;
    for (let y = Math.floor(gy) - 1; y <= gy + 2; y++) for (let x = Math.floor(gx) - 1; x <= gx + 2; x++) {
      if (!B.fits(S.g, S.blk, sh, x, y)) continue; let d = Math.hypot(x - gx, y - gy); if (drag.aim && drag.aim[0] === x && drag.aim[1] === y) d -= .14; if (d < bd) { bd = d; best = [x, y]; }
    }
    const was = drag.aim; drag.aim = best;
    if (best && (!was || was[0] !== best[0] || was[1] !== best[1]) && B.linesIf(S.g, S.blk, sh, best[0], best[1]).length) { haptic('light'); tone(880, .05, 'sine', .05); }
  }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    wake(); if (mode !== 'play' || drag || (e.button && e.pointerType === 'mouse')) return; const [x, y] = at(e); if (y < trayY - 8) return;
    const slot = Math.max(0, Math.min(2, Math.floor(x / (vw / 3)))), id = S.tray[slot]; if (id == null) return; e.preventDefault();
    if (!B.fitsAny(S.g, S.blk, SHAPES[id])) { tone(170, .12, 'square', .05); const p = slotPos(slot, SHAPES[id]); say('No room yet', p[0] + SHAPES[id].w * handZ(SHAPES[id]) / 2, trayY + 14, 17, '#fff', 0, 800); return; }
    moving = moving.filter(m => m.slot !== slot); const p = slotPos(slot, SHAPES[id]);
    drag = { slot, id, pid: e.pointerId, px: x, py: y, t0: now(), x0: p[0], y0: p[1], lift: e.pointerType === 'mouse' ? 14 : LIFT, aim: null };
    try { cv.setPointerCapture(e.pointerId); } catch (er) {} haptic('light'); tone(420, .06, 'sine', .07);
  });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.pid) return; [drag.px, drag.py] = at(e); findAim(); });
  cv.addEventListener('pointerup', e => { wake(); if (drag && e.pointerId === drag.pid) { [drag.px, drag.py] = at(e); findAim(); letGo(false); } });
  ['pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, e => { if (drag && e.pointerId === drag.pid) letGo(true); }));
  ['touchstart', 'touchmove'].forEach(n => cv.addEventListener(n, e => e.preventDefault(), { passive: false }));
  document.addEventListener('contextmenu', e => e.preventDefault());

  function letGo(cancel) {
    const d = drag, q = dragBox(now()), sh = SHAPES[d.id], aim = d.aim; drag = null;
    if (cancel || !aim) { const p = slotPos(d.slot, sh); moving.push({ slot: d.slot, id: d.id, x: q.x, y: q.y, z: q.z, x2: p[0], y2: p[1], z2: handZ(sh), t0: now(), ms: BACK_MS }); if (!cancel && d.py < trayY - 20) tone(200, .1, 'triangle', .06); return; }
    drop(d, q, sh, aim);
  }
  function drop(d, q, sh, aim) {
    const band0 = S.band, ev = B.place(S, d.slot, aim[0], aim[1]), t = now(); demo = null;
    if (!ev.cleared.length) moving.push({ id: d.id, cells: ev.cells, x: q.x, y: q.y, z: q.z, x2: bx + aim[0] * cell, y2: by + aim[1] * cell, z2: cell, t0: t, ms: SNAP_MS });
    if (ev.dealt) trayIn = t + 120;
    tone(260, .07, 'triangle', .12); tone(130, .09, 'sine', .14); haptic(ev.lines.length ? 'medium' : 'light');
    const mx = bx + (aim[0] + sh.w / 2) * cell, my = by + (aim[1] + sh.h / 2) * cell;
    if (ev.lines.length) {
      ev.cleared.forEach(([k, v]) => { const far = Math.hypot(k % W + .5 - aim[0] - sh.w / 2, (k / W | 0) + .5 - aim[1] - sh.h / 2); dance(k, v, t + 40 + far * 45); });
      const n = ev.lines.length; for (let i = band0; i < Math.min(5, band0 + n); i++) bandPop[i] = t + 150 + i * 60;
      say(n > 1 ? ['', '', 'Double!', 'Triple!', 'Wow, four!'][Math.min(4, n)] : ['Dance!', 'Groovy!', 'Yes!', 'On the beat!'][S.placed % 4], mx, Math.max(by + 40, my - 20), 30 + n * 5, '#fff', 0, 950);
      say('+' + ev.gain + (ev.mult > 1 ? '  x' + ev.mult : ''), mx, Math.max(by + 40, my - 20) + 28, 21, '#ffd84a', 60, 950);
      chord(n, band0); if (n > 1) shake = t + 260;
    }
    if (ev.encore) {
      fx.push({ kind: 'encore', t0: t, ms: 1900 }); ev.encore.cleared.forEach(([k, v], i) => dance(k, v, t + 620 + i * 45));
      setTimeout(() => { if (S && mode !== 'menu') { GUI.announce({ kicker: 'Full band', title: 'Encore!', sub: ev.encore.cleared.length ? 'One more line dances off' : '', ms: 1200, now: true }); fanfare(); haptic('success'); } }, 420);
    }
    ev.stars.forEach(([k, late], i) => { const x = bx + (k % W + .5) * cell, y = by + ((k / W | 0) + .5) * cell; bits.push({ star: 1, x, y, t0: t + 180 + i * 110 + late * 620, ms: 620 }); setTimeout(() => { tone(990 + i * 110, .16, 'triangle', .12); GUI.bump($('goal')); }, 760 + i * 110 + late * 620); });
    if (ev.empty) say('Empty floor! +100', vw / 2, by + cell * 4, 32, '#ffd84a', 500, 1300);
    hud(); if (S.mode === 'endless' && S.score > prog.best) { prog.best = S.score; saveProg(); }
    if (S.over) end(ev); else saveRun();
  }
  function dance(k, v, t0) { const c = v % 8 - 1; fx.push({ kind: 'dance', k, c, t0, ms: 640 }); if (!calm()) for (let i = 0; i < 3; i++) bits.push({ x: bx + (k % W + .5) * cell, y: by + ((k / W | 0) + .5) * cell, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 50, c: COL[Math.random() * 6 | 0], t0: t0 + 250, ms: 600 }); }
  function say(s, x, y, size, c, wait, ms) { floats.push({ s, x, y, size, c, t0: now() + (wait || 0), ms }); if (floats.length > 6) floats.shift(); }

  /* ---------- the end of a run ---------- */
  function report(won, stars) { if (reported) return; reported = true; window.__naReport({ game: 'block-party', score: S.score, stars, level: S.mode === 'level' ? S.level : null, won, extra: { endless: S.mode === 'endless', drops: S.placed } }); }
  function end(ev) {
    mode = 'over'; store.del(runKey(S.mode)); const wait = ev.encore ? 2000 : ev.stars.length ? 1150 : 900, me = S;
    if (S.over === 'won') {
      const st = B.starsFor(S), n = S.level; prog.stars[n] = Math.max(prog.stars[n] || 0, st); prog.level = Math.max(prog.level, Math.min(B.LEVELS, n + 1)); prog.tries[n] = 0; saveProg();
      setTimeout(() => { if (S !== me) return; report(true, st); fanfare(); haptic('success'); $('winStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st); $('winTag').textContent = `Level ${n} done with ${S.placed} shapes` + (st < 3 ? `. Use ${B.par(n)} or fewer for 3 stars.` : '!'); $('nextBtn').textContent = n < B.LEVELS ? 'NEXT LEVEL' : 'PLAY ENDLESS'; show('winOv'); }, wait);
    } else setTimeout(() => {
      if (S !== me) return; tone(220, .25, 'triangle', .14); setTimeout(() => tone(165, .4, 'triangle', .14), 200); haptic('fail');
      if (S.mode === 'endless' && S.revived) return result();
      $('failTag').textContent = S.mode === 'endless' ? 'None of your shapes fit. Score: ' + S.score.toLocaleString('en') : 'None of your shapes fit. ' + (S.need - S.got === 1 ? '1 star was left.' : S.need - S.got + ' stars were left.');
      $('reviveBtn').style.display = S.revived ? 'none' : ''; $('reviveBtn').disabled = false; $('retryBtn').textContent = S.mode === 'endless' ? 'FINISH' : 'TRY AGAIN';
      if (S.revived) report(false, 0); show('failOv');
    }, wait + 250);
  }
  function result() {
    const best = S.score >= prog.best && S.score > 0; report(true, 0); if (best) fanfare();
    $('resHd').textContent = best ? 'NEW BEST!' : 'GREAT PARTY!'; $('resScore').textContent = S.score.toLocaleString('en'); $('resTag').textContent = `${S.lines} lines danced · Best ${prog.best.toLocaleString('en')}`; show('resultOv');
  }
  $('reviveBtn').onclick = async () => {
    $('reviveBtn').disabled = true; const me = S; let ok = false; try { ok = NA.rewarded ? await NA.rewarded('revive') : true; } catch (e) {}
    if (S !== me || mode !== 'over') return; if (!ok) { $('reviveBtn').disabled = false; return; }
    B.revive(S); mode = 'play'; trayIn = now(); show(null); hud(); saveRun();
  };
  $('failOv').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id !== 'reviveBtn' && b.id !== 'retryBtn') report(false, 0); }, true); // leaving from the card still counts the run
  addEventListener('pagehide', () => { if (S && mode === 'over' && S.over === 'stuck') report(S.mode === 'endless', 0); });

  /* ---------- buttons ---------- */
  function menu() {
    const r = savedRun('level'), e = savedRun('endless'), n = r ? r.level : prog.level;
    $('playBtn').textContent = (r ? 'CONTINUE LEVEL ' : 'PLAY LEVEL ') + n; $('endlessBtn').textContent = e ? 'CONTINUE ENDLESS' : 'ENDLESS';
  }
  $('playBtn').onclick = () => { wake(); const r = savedRun('level'); r ? begin(r) : startLevel(prog.level); };
  $('endlessBtn').onclick = () => { wake(); const r = savedRun('endless'); r ? begin(r) : startEndless(); };
  $('levelsBtn').onclick = () => {
    $('levels').innerHTML = ''; for (let n = 1; n <= B.LEVELS; n++) { const b = document.createElement('button'), st = prog.stars[n] || 0; b.type = 'button'; b.disabled = n > prog.level; b.className = n === prog.level ? 'now' : ''; b.setAttribute('aria-label', 'Level ' + n + ', ' + st + ' stars'); b.innerHTML = n + '<small>' + '<img src="ui/kit/star.webp" alt="">'.repeat(st) + '</small>'; b.onclick = () => { wake(); startLevel(n); }; $('levels').appendChild(b); }
    show('levelsOv');
  };
  $('levelsBack').onclick = () => show('startOv');
  $('nextBtn').onclick = () => S.level < B.LEVELS ? startLevel(S.level + 1) : startEndless();
  $('replayBtn').onclick = again; $('restartBtn').onclick = again; $('againBtn').onclick = startEndless;
  $('retryBtn').onclick = () => { if (S.mode === 'endless') result(); else { report(false, 0); again(); } };
  $('resetBtn').onclick = () => pause('Start again from the beginning?');
  function pause(msg) { if (mode !== 'play') return; if (drag) letGo(true); mode = 'paused'; $('pauseTag').textContent = typeof msg === 'string' ? msg : S.mode === 'level' ? `Level ${S.level} · ${S.need - S.got} stars to go` : 'Score ' + S.score.toLocaleString('en'); show('pauseOv'); }
  $('pauseBtn').onclick = pause; $('resumeBtn').onclick = () => { mode = 'play'; show(null); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (drag) letGo(true); if (AC) AC.suspend(); } else wake(); });

  /* ---------- sound: every band member who joins adds an instrument to the loop ---------- */
  const TEMPO = 112; let AC = null, out = null, music = null, noise = null, step = 0, nextAt = 0;
  function wake() {
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); out = AC.createDynamicsCompressor(); out.connect(AC.destination); music = AC.createGain(); music.gain.value = .55; music.connect(out); noise = AC.createBuffer(1, AC.sampleRate * .3, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nextAt = AC.currentTime + .1; }
      if (AC.state !== 'running') AC.resume();
    } catch (e) {}
  }
  function tone(f, dur, type, vol, when, to, bend) { if (!AC || AC.state !== 'running') return; const t = when || AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(to || out); o.start(t); o.stop(t + dur + .02); }
  function hiss(when, dur, vol, hz) { const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hz; g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(.001, when + dur); s.connect(f).connect(g).connect(music); s.start(when); s.stop(when + dur + .02); }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), ROOT = [45, 41, 48, 43], CH = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]], RIFF = [76, 0, 74, 72, 0, 69, 72, 0, 74, 0, 72, 69, 0, 67, 69, 0];
  setInterval(() => {
    if (!AC || AC.state !== 'running') return; const len = 60 / TEMPO / 4; if (nextAt < AC.currentTime) nextAt = AC.currentTime + .05;
    while (nextAt < AC.currentTime + .22) {
      const i = step % 16, bar = Math.floor(step / 16) % 4, t = nextAt, enc = fxOn('encore'), b = enc ? 5 : S ? S.band : 0;
      if (setting('music') && mode === 'play' || enc) {
        if (i % 8 === 0) tone(120, .16, 'sine', .3, t, music, 45);
        if (i % 4 === 2) hiss(t, .04, .05, 7000);
        if (b > 0) { if (i % 4 === 0) tone(130, .18, 'sine', .5, t, music, 42); if (i % 8 === 4) hiss(t, .14, .22, 1800); }
        if (b > 1 && [0, 3, 6, 8, 11, 14].includes(i)) tone(hz(ROOT[bar] - (i === 14 ? -12 : 0)), .2, 'triangle', .4, t, music);
        if (b > 2 && i % 8 === 2 || b > 2 && i === 13) CH[bar].forEach(n => tone(hz(n), .16, 'square', .045, t, music));
        if (b > 3 && RIFF[i] && bar % 2 === 1) tone(hz(RIFF[i]), .17, 'sawtooth', .06, t, music);
        if (b > 4 && RIFF[i]) tone(hz(RIFF[i] + 12), .2, 'triangle', .13, t, music);
      }
      step++; nextAt += len;
    }
  }, 60);
  function chord(n, band) { if (!AC) return; const t = AC.currentTime, base = 60 + band * 2; [0, 4, 7, 12, 16].slice(0, 3 + n).forEach((k, i) => tone(hz(base + k), .28, 'triangle', .13, t + .04 + i * .055)); }
  function fanfare() { if (!AC) return; const t = AC.currentTime; [60, 64, 67, 72, 76, 79].forEach((n, i) => tone(hz(n), .32, 'triangle', .13, t + i * .08)); }

  /* ---------- go ---------- */
  $('floorDemo').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const c = { 0: 5, 5: 5, 6: 0, 7: 0, 8: 0, 9: 3, 4: 3 }[i]; return c == null ? '<i></i>' : `<i class="g" style="--c:${COL[c]}"></i>`; }).join('');
  if (window.UI && UI.game) UI.game('#ff5ec4', '#a3127a');
  S = savedRun('level') || B.newLevel(prog.level, prog.tries[prog.level] || 0); resize(); hud(); menu(); show('startOv');
  (function loop() { draw(); requestAnimationFrame(loop); })();
  if (window.ResizeObserver) new ResizeObserver(() => { if (!drag) resize(); }).observe($('play'));
  window.__bp = { get state() { return S; }, get mode() { return mode; }, get drag() { return drag; }, geo: () => ({ bx, by, cell, trayY, trayH, vw, vh, lift: LIFT }), begin }; // for the browser test
})();
