/* Royal Solitaire: drawing, touch, sound and menus. The rules are in engine.js. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NA = window.NA || { reportRun: function () {}, rewarded: function () { return Promise.resolve(true); }, interstitial: function () { return Promise.resolve(); }, haptic: function () {} };
  var app = $('app'), COUNT = RS.LEVELS.length, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var prog = { level: 1, best: 0, stars: {}, tries: {} };
  try { var sv = JSON.parse(localStorage.getItem('rs_prog')); if (sv && sv.level) Object.assign(prog, sv); } catch (e) {}
  function keep() { try { localStorage.setItem('rs_prog', JSON.stringify(prog)); } catch (e) {} }
  function show(id) { ['startOv', 'pauseOv', 'winOv', 'failOv'].forEach(function (o) { $(o).classList.toggle('show', o === id); }); }

  var G = null, state = 'menu', els = new Map(), seq = 0, W = 60, H = 84, slot = {}, t0 = 0, idle = 0, run = 0, picked = prog.level;

  /* ---------- cards ---------- */
  var NAMES = ['WILD', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SIGN = [['#c25200', 'M12 1l3.3 7 7.7.9-5.700 5.200 1.600 7.600L12 17.900 5.100 21.700l1.600-7.600L1 8.900 8.700 8z'], ['#d3166b', 'M12 21.500C4 15 1 11 1 7a5.800 5.800 0 0 1 11-2.600A5.800 5.800 0 0 1 23 7c0 4-3 8-11 14.500z'],
    ['#6422cf', 'M8 3l13-2v15.500a4 3.500 0 1 1-3-3.300V7L11 8.200V19a4 3.500 0 1 1-3-3.300z'], ['#0872a8', 'M14 1L3 14h7l-2 9 12-14h-7z']];
  function make(c) {
    var el = document.createElement('button'); el.className = 'pc'; el.type = 'button';
    var cls = c.r === 0 ? ' wild' : c.r === 13 ? ' king' : c.r === 10 ? ' ten' : '';
    var pic = c.r === 0 ? '' : c.r === 13 ? '<img src="brand/leo-head.webp" alt="">' : '<svg viewBox="0 0 24 24"><path fill="currentColor" d="' + SIGN[c.s][1] + '"/></svg>';
    el.innerHTML = '<span class="in"><span class="f' + cls + '" style="--c:' + SIGN[c.s][0] + '"><b>' + NAMES[c.r] + '</b>' + pic + '</span><span class="b"></span></span>';
    el.setAttribute('aria-label', NAMES[c.r]); el._c = c; app.appendChild(el); els.set(c, el); return el;
  }
  function put(c, x, y, z, up, s) {
    var el = els.get(c) || make(c); el.classList.remove('gone');
    el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (s || 1) + ')'; el.style.zIndex = z; el.classList.toggle('up', up); return el;
  }
  function size() {
    var A = app.getBoundingClientRect(), T = $('streak').getBoundingClientRect().bottom - A.top + 8;
    var safe = Math.max(0, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-b')) || 0), w = Math.min(A.width, 520);
    var ys = G.pos.map(function (p) { return p.y; }), tall = Math.max.apply(0, ys) + 1;
    W = Math.min((w - 20) / 5.12, (A.height - T - 40 - safe) / (tall + 1.25) / 1.32, 88); H = W * 1.32;
    app.style.setProperty('--w', W + 'px'); app.style.setProperty('--h', H + 'px');
    var by = A.height - H - 24 - safe, mid = A.width / 2, room = by - T - 18;
    slot = { mid: mid, y: by, open: mid + W * .12, pile: mid - W * 1.15, wild: mid + W * 1.5, undo: Math.max(10, mid - w / 2 + 10), top: T + Math.max(0, (room - tall * H) * .42), tall: tall, gap: W * 1.024 };
    $('undoBtn').style.transform = ''; $('undoBtn').style.left = slot.undo + 'px'; $('undoBtn').style.top = by + H / 2 - 26 + 'px';
    $('wildBtn').style.left = slot.wild + 'px'; $('wildBtn').style.top = by + 'px';
    $('coach').style.top = Math.min(slot.top + tall * H + 22, by - 78) + 'px';
  }
  function draw() {
    var live = new Set(), i, c, n = G.stock.length, SHOW = 7, step = Math.min(6, W * .08), wide = Math.min(Math.max(n - 1, 0), SHOW) * step;
    G.cards.forEach(function (c, i) { if (!RS.on(G, i)) return; live.add(c); var p = G.pos[i];
      put(c, slot.mid + p.x * slot.gap - W / 2, slot.top + p.y * H, 10 + i, RS.free(G, i)); });
    for (i = 0; i < n; i++) { c = G.stock[i]; live.add(c); put(c, slot.pile - Math.min(i, SHOW) * step, slot.y, 100 - i, false); }
    if (!els.has(G.open)) make(G.open);
    var o = els.get(G.open); if (!o._z) o._z = ++seq;
    els.forEach(function (el, c) {
      if (live.has(c)) { el._z = 0; return; }
      if (G.spare.indexOf(c) >= 0 || el._z > o._z || !el._z) { el.classList.add('gone'); el._z = 0; if (c.r === 0 && c !== G.open) { el.remove(); els.delete(c); } return; }
      put(c, slot.open, slot.y - 5, 150 + el._z, true, 1.1); if (el._z < o._z - 1) setTimeout(function () { if (el._z && el._z < o._z - 1) el.classList.add('gone'); }, 280);
    });
    var pb = $('pileBtn'); pb.style.width = W + wide + 'px'; pb.style.left = slot.pile - wide + 'px'; pb.style.top = slot.y + 'px';
    pb.classList.toggle('empty', !n); pb.classList.toggle('low', n < 4); $('pileN').textContent = n;
    $('wildN').textContent = G.wilds; $('wildBtn').classList.toggle('off', !G.wilds);
    $('undoN').textContent = G.undos; $('undoBtn').disabled = !G.undos || !G.hist.length;
    var left = 0; for (i = 0; i < G.cards.length; i++) if (RS.on(G, i)) left++;
    $('left').textContent = left + (left === 1 ? ' card left' : ' cards left'); $('score').textContent = G.score; $('score').style.fontSize = G.score > 9999 ? '25px' : '';
    var k = G.streak % RS.GIFT;
    $('stN').textContent = G.streak > 1 ? 'STREAK ' + G.streak : 'STREAK';
    $('pips').innerHTML = [0, 1, 2, 3, 4].map(function (i) { return '<i' + (i < k ? ' class="on"' : '') + '></i>'; }).join('');
    $('gift').textContent = G.gifts % 2 ? '+1 WILD' : '+1 CARD';
    tips(false); clearTimeout(idle); idle = setTimeout(function () { if (state === 'play') tips(true); }, 7000);
  }
  function tips(on) {
    var m = RS.moves(G), teach = G.n === 1 && !prog.best, force = teach || on, need = !m.length && !G.stock.length && G.wilds > 0;
    els.forEach(function (el) { el.classList.remove('tip'); });
    if (state === 'play' && force) m.forEach(function (i) { els.get(G.cards[i]).classList.add('tip'); });
    $('pileBtn').classList.toggle('tip', state === 'play' && force && !m.length && G.stock.length > 0);
    $('wildBtn').classList.toggle('tip', state === 'play' && need);
    var t = '';
    if (state === 'play' && need) t = 'Use your wild card. Anything fits on it!';
    else if (state === 'play' && teach) {
      var r = G.open.r, lo = NAMES[r === 1 ? 13 : r - 1], hi = NAMES[r === 13 ? 1 : r + 1];
      t = G.left === 0 ? '' : m.length ? (r === 0 ? 'Anything fits on a wild card!' : 'Tap ' + (/^[A8]/.test(lo) ? 'an ' : 'a ') + lo + ' or ' + (/^[A8]/.test(hi) ? 'an ' : 'a ') + hi + (r === 1 || r === 13 ? '. Kings and aces connect!' : '. One lower or one higher!')) : 'Nothing fits? Tap the pile for a new card.';
    }
    $('coach').hidden = !t; $('coach').textContent = t;
  }
  function float(txt, x, y, big) {
    var e = document.createElement('div'); e.className = 'fl' + (big ? ' big' : ''); e.textContent = txt; app.appendChild(e);
    x = Math.max(8, Math.min(x - e.offsetWidth / 2, app.clientWidth - e.offsetWidth - 8));
    e.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(.5)', opacity: 0 }, { transform: 'translate(' + x + 'px,' + (y - 24) + 'px) scale(1.1)', opacity: 1, offset: .25 }, { transform: 'translate(' + x + 'px,' + (y - 60) + 'px)', opacity: 0 }], { duration: big ? 1300 : 800, easing: 'ease-out' }).onfinish = function () { e.remove(); };
  }
  function sparks(x, y, n) {
    if (calm) return;
    for (var i = 0; i < n; i++) { var s = document.createElement('i'), a = Math.random() * 6.28, d = 40 + Math.random() * 60; app.appendChild(s);
      s.style.cssText = 'position:absolute;z-index:490;left:' + x + 'px;top:' + y + 'px;width:10px;height:10px;border-radius:50%;pointer-events:none;background:' + ['#ffd84a', '#ff5fc4', '#7dffb0', '#5fd0ff'][i % 4];
      s.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px) scale(.2)', opacity: 0 }], { duration: 550, easing: 'ease-out' }).onfinish = function () { this.effect.target.remove(); }; }
  }

  /* ---------- sound ---------- */
  var AC = null, SCALE = [0, 2, 4, 7, 9];
  function note(f, at, len, vol, type) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
      if (window.GUI && GUI.muted()) return;
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + (at || 0); o.type = type || 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .16, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + len + .02);
    } catch (e) {}
  }
  function step(n) { n = Math.min(n, 17); return 330 * Math.pow(2, (SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12); }
  var snd = {
    play: function (k) { var f = step(k - 1); note(f, 0, .28, .18); note(f * 2, 0, .16, .06, 'sine'); if (k > 4) note(f * 1.5, .03, .22, .05); },
    king: function (k) { [0, 1, 2].forEach(function (i) { note(step(k - 1 + i), i * .06, .3, .15); }); },
    draw: function () { note(210, 0, .09, .12); note(160, .04, .1, .1); }, no: function () { note(120, 0, .14, .12, 'square'); },
    gift: function () { [0, 4, 7, 12].forEach(function (s, i) { note(660 * Math.pow(2, s / 12), .1 + i * .07, .25, .12, 'sine'); }); },
    wild: function () { [0, 3, 7, 10, 14].forEach(function (s, i) { note(392 * Math.pow(2, s / 12), i * .045, .25, .1); }); },
    win: function () { [0, 4, 7, 12, 7, 12, 16].forEach(function (s, i) { note(523 * Math.pow(2, s / 12), i * .1, .35, .15); }); },
    lose: function () { [7, 4, 0].forEach(function (s, i) { note(262 * Math.pow(2, s / 12), i * .16, .3, .13); }); }
  };
  function buzz(k) { try { NA.haptic(k); } catch (e) {} }

  /* ---------- playing ---------- */
  function start(n) {
    run++; els.forEach(function (e) { e.remove(); }); els.clear(); seq = 0;
    G = RS.start(n, prog.tries[n] || 0); state = 'play'; t0 = performance.now(); picked = n;
    $('lvl').textContent = 'LEVEL ' + n; show(null); size(); draw();
  }
  function tap(c) {
    var i = G.cards.indexOf(c); if (i < 0 || !RS.on(G, i)) return;
    var r = RS.play(G, i), el = els.get(c);
    if (!r) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); snd.no(); buzz('light'); return; }
    var k = G.streak, x = slot.mid + G.pos[i].x * slot.gap, y = slot.top + G.pos[i].y * H;
    el._z = ++seq; r.king ? snd.king(k) : snd.play(k); buzz(k > 4 ? 'medium' : 'light');
    draw(); float('+' + r.pts, x, y); if (r.king || k > 4) sparks(x, y + H / 2, r.king ? 12 : 6);
    if (window.GUI) GUI.bump($('stN'));
    if (r.gift) { float(r.gift === 'wild' ? '+1 WILD!' : '+1 CARD!', slot.mid, slot.y - 40, true); snd.gift(); sparks(slot.mid, slot.y - 20, 14); }
    check();
  }
  function drawCard() { if (state !== 'play') return; if (!RS.draw(G)) { snd.no(); return; } els.get(G.open)._z = ++seq; snd.draw(); buzz('light'); draw(); check(); }
  function useWild() { if (state !== 'play') return; if (!RS.wild(G)) { snd.no(); return; } var e = make(G.open); e._z = ++seq; e.style.transition = 'none'; put(G.open, slot.wild, slot.y, 999, true); void e.offsetWidth; e.style.transition = ''; snd.wild(); buzz('medium'); draw(); }
  function undo() { if (!RS.undo(G)) return; state = 'play'; show(null); snd.draw(); draw(); }
  function check() {
    var id = run;
    if (RS.won(G)) { state = 'over'; tips(false); clearTimeout(idle); setTimeout(function () { if (id === run) finish(id); }, 380); }
    else if (RS.stuck(G)) { state = 'over'; clearTimeout(idle); setTimeout(function () { if (id === run) lose(); }, 750); }
  }
  function goalRows(ul, g) {
    var L = RS.LEVELS[G.n - 1], T = ['Clear every card', 'Reach a streak of ' + L.goal, 'Keep 2 cards in the pile, no extra cards'];
    $(ul).innerHTML = T.map(function (t, i) { return '<li' + (g[i] ? '' : ' class="no"') + '>' + (g[i] ? '★' : '☆') + '<span>' + t + '</span></li>'; }).join('');
  }
  function finish(id) {
    var g = RS.goals(G), st = g.filter(Boolean).length, extra = G.stock.slice(); snd.win(); buzz('success'); sparks(slot.mid, slot.top + slot.tall * H / 2, 28);
    extra.forEach(function (c, i) { setTimeout(function () { if (id !== run) return; G.stock.shift(); G.score += 200; draw(); clearTimeout(idle); els.get(c).classList.add('gone'); float('+200', slot.pile + W / 2, slot.y); note(step(i + 5), 0, .2, .13); }, 600 + i * 150); });
    setTimeout(function () {
      if (id !== run) return;
      prog.stars[G.n] = Math.max(prog.stars[G.n] || 0, st); prog.best = Math.max(prog.best, G.n); prog.level = Math.min(COUNT, Math.max(prog.level, G.n + 1)); keep();
      report(true, st);
      $('winStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st); $('winScore').textContent = G.score; goalRows('winGoals', g);
      $('nextBtn').textContent = G.n < COUNT ? 'NEXT LEVEL' : 'ALL LEVELS'; show('winOv');
    }, 900 + extra.length * 150);
  }
  function report(won, st) { try { NA.reportRun({ game: 'royal-solitaire', score: G.score, stars: st, level: G.n, won: won, durationMs: Math.round(performance.now() - t0), extra: { streak: G.best, fives: G.fives } }); } catch (e) {} }
  function lose() {
    var n = 0; G.cards.forEach(function (c, i) { if (RS.on(G, i)) n++; }); snd.lose(); buzz('fail');
    document.querySelector('#failOv .hd').textContent = n <= 5 ? 'SO CLOSE!' : 'OUT OF CARDS';
    $('failBig').textContent = n + (n === 1 ? ' card left' : ' cards left');
    var more = G.fives < RS.FIVES, u = G.undos > 0 && G.hist.length > 0;
    $('failTxt').textContent = more ? 'The pile is empty. Keep going with five more?' : 'The pile is empty. Try a new deal!';
    $('fiveBtn').hidden = !more; $('fiveBtn').disabled = false; $('failUndo').hidden = !u; $('failUndo').textContent = 'UNDO (' + G.undos + ')'; show('failOv');
  }
  function again() { if (G.left) report(false, 0); prog.tries[G.n] = (prog.tries[G.n] || 0) + 1; keep(); start(G.n); }
  $('fiveBtn').onclick = function () {
    var id = run; $('fiveBtn').disabled = true;
    Promise.resolve(NA.rewarded('refill')).then(function (ok) {
      if (id !== run) return; $('fiveBtn').disabled = false;
      if (!ok) { $('failTxt').textContent = 'No extra cards right now. Try a new deal!'; $('fiveBtn').hidden = true; return; }
      RS.five(G); state = 'play'; show(null); draw(); snd.gift(); float('+5 CARDS!', slot.mid, slot.y - 40, true);
    });
  };
  app.addEventListener('pointerdown', function (e) { var c = e.target.closest('.pc'); if (c && state === 'play') tap(c._c); });
  $('pileBtn').addEventListener('pointerdown', drawCard); $('wildBtn').addEventListener('pointerdown', useWild); $('undoBtn').onclick = function () { if (state === 'play') undo(); };
  app.addEventListener('click', function (e) { if (e.detail || state !== 'play') return; var c = e.target.closest('.pc'); if (c) tap(c._c); else if (e.target.closest('#pileBtn')) drawCard(); else if (e.target.closest('#wildBtn')) useWild(); }); // keyboard

  /* ---------- menus ---------- */
  function menu() {
    state = 'menu'; clearTimeout(idle);
    $('levels').innerHTML = RS.LEVELS.map(function (l, i) { var n = i + 1, s = prog.stars[n] || 0; return '<button type="button" data-n="' + n + '"' + (n > prog.level && !window.RS_ALL ? ' disabled' : '') + (n === picked ? ' class="sel"' : '') + ' aria-label="Level ' + n + '">' + n + '<small>' + '★'.repeat(s) + '</small></button>'; }).join('');
    $('playBtn').textContent = 'PLAY LEVEL ' + picked; show('startOv');
  }
  $('levels').onclick = function (e) { var b = e.target.closest('button'); if (b && !b.disabled) { picked = +b.dataset.n; menu(); } };
  $('playBtn').onclick = function () { start(picked); };
  $('nextBtn').onclick = function () { var n = G.n; Promise.resolve(NA.interstitial('between_runs')).then(function () { if (n < COUNT) start(n + 1); else menu(); }); };
  $('replayBtn').onclick = again; $('againBtn').onclick = again; $('restartBtn').onclick = function () { start(G.n); };
  $('failUndo').onclick = undo;
  $('pauseBtn').onclick = function () { if (state !== 'play') return; state = 'paused'; clearTimeout(idle); goalRows('pauseGoals', [false, RS.goals(G)[1], false]); show('pauseOv'); };
  $('resumeBtn').onclick = function () { state = 'play'; show(null); draw(); };
  $('mapBtn').onclick = function () { run++; menu(); };
  $('failOv').addEventListener('click', function (e) { if (e.target.closest('.lobby-btn')) report(false, 0); }, true);
  addEventListener('resize', function () { if (G) { size(); draw(); } });
  if (window.GUI) GUI.sound($('sndBtn'));
  G = RS.start(picked, prog.tries[picked] || 0); $('lvl').textContent = 'LEVEL ' + picked; size(); draw(); menu();
  window.__rs = { get g() { return G; }, get state() { return state; }, start: start };   // for tests
})();
