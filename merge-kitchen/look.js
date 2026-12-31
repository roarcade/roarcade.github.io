/* Merge Kitchen: placeholder shapes (inline SVG). Swap this file for real art later; the rules don't change. */
(function () {
  'use strict';
  var O = 'stroke="#2a0e3f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function r(x, y, w, h, q, f, e) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + q + '" fill="' + f + '" ' + (e || O) + '/>'; }
  function c(x, y, q, f, e) { return '<circle cx="' + x + '" cy="' + y + '" r="' + q + '" fill="' + f + '" ' + (e == null ? O : e) + '/>'; }
  function p(d, f, e) { return '<path d="' + d + '" fill="' + f + '" ' + (e == null ? O : e) + '/>'; }
  function line(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  var ITEMS = [
    [ // snacks
      p('M6 42 54 20 58 30V48H6Z', '#ffd84a') + c(22, 42, 4, '#e09a10', '') + c(42, 36, 5, '#e09a10', ''),
      r(14, 10, 8, 30, 2, '#ffe27a') + r(24, 5, 8, 34, 2, '#ffd84a') + r(34, 8, 8, 30, 2, '#ffe27a') + r(43, 13, 8, 26, 2, '#ffd84a') + p('M10 28Q32 40 54 28L49 58H15Z', '#ff3b4f'),
      r(3, 20, 58, 26, 13, '#e8a04c') + r(1, 25, 62, 14, 7, '#d8432f') + line('M10 32q5-7 10 0t10 0 10 0 10 0', '#ffe04a', 4),
      p('M8 40Q10 16 34 14 56 16 58 40Z', '#5fcf4a') + c(20, 22, 6, '#ff4a3d') + c(40, 18, 6, '#ff4a3d') + p('M4 50Q6 24 30 24 54 24 56 50Z', '#ffc64a'),
      p('M8 26Q10 7 32 7 54 7 56 26Z', '#e8963c') + r(5, 26, 54, 7, 3, '#5fcf4a') + r(7, 33, 50, 10, 4, '#7a3b1c') + r(8, 43, 48, 13, 6, '#e8963c') + line('M22 16h2M32 13h2M42 17h2', '#fff3cf', 3),
      p('M32 61 4 14Q32-2 60 14Z', '#ffd84a') + p('M4 14Q32-2 60 14L57 20Q32 6 7 20Z', '#c9742c') + c(24, 26, 6, '#e23a32') + c(42, 26, 6, '#e23a32') + c(33, 42, 6, '#e23a32')
    ],
    [ // drinks
      p('M12 22 32 12 52 22V44L32 55 12 44Z', '#c9f6ff') + line('M12 22 32 32 52 22M32 32V54', '#2a0e3f', 2.5) + line('M18 30v8', '#fff', 4),
      r(17, 6, 30, 52, 7, '#ff3b5c') + r(17, 24, 30, 16, 0, '#fff') + line('M22 11h20M22 53h20', '#ffc2cc', 3),
      p('M12 16H46L42 59H16Z', '#fff27a') + p('M12 16H46L45 26H13Z', '#fffbe0') + c(47, 16, 11, '#ffe11a') + line('M47 8v16M39 16h16', '#fff', 2.5) + line('M24 40V4', '#ff3dbb', 5),
      p('M17 26H47L42 60H22Z', '#ffa8da') + p('M13 27Q12 14 24 15 28 4 38 12 53 12 51 27Z', '#fff') + c(32, 7, 5, '#e2203f') + line('M26 36l2 17M38 36l-2 17', '#fff', 3),
      c(30, 40, 21, '#8a5028') + '<ellipse cx="30" cy="27" rx="17" ry="7" fill="#fff" ' + O + '/>' + line('M36 27 46 8', '#2a0e3f', 3) + p('M32 11Q42-4 60 11Z', '#2fd4ff') + line('M24 27 18 8', '#ff3dbb', 5),
      p('M4 26H60Q58 50 32 50 6 50 4 26Z', '#a24bff') + '<ellipse cx="32" cy="25" rx="28" ry="9" fill="#ff5fc8" ' + O + '/>' + r(22, 50, 20, 9, 3, '#a24bff') + c(20, 23, 5, '#ffe11a') + c(34, 27, 5, '#ff8a1a') + c(45, 22, 5, '#5fcf4a') + line('M13 36q3 6 8 8', '#e0c0ff', 3)
    ],
    [ // sweets
      p('M18 32 4 20V44ZM46 32 60 20V44Z', '#ff9be0') + c(32, 32, 16, '#ff3dbb') + line('M24 26q8-6 16 0M22 34q10-7 20 0', '#fff', 3),
      c(32, 32, 26, '#d99a55') + c(22, 22, 4.5, '#5a2d14', '') + c(40, 20, 4, '#5a2d14', '') + c(46, 36, 4.5, '#5a2d14', '') + c(30, 38, 4, '#5a2d14', '') + c(18, 38, 3.5, '#5a2d14', '') + c(36, 50, 3.5, '#5a2d14', ''),
      r(28, 42, 8, 20, 3, '#eac48a') + p('M16 46V20Q16 3 32 3 48 3 48 20V46Z', '#3fd6c0') + p('M16 30H48V46H16Z', '#ffe04a') + line('M25 14v26M39 14v26', 'rgba(255,255,255,.75)', 3.5),
      c(32, 32, 27, '#d99a55') + c(32, 31, 22, '#ff6fcb', '') + c(32, 32, 9, '#3a1566') + line('M18 24l4 3M30 13l3 4M46 22l-4 3M47 40l-4-2M34 49l-3-3M18 42l4-2', '#fff', 3.5),
      p('M14 36H50L45 60H19Z', '#2fb8ff') + line('M25 40l2 16M39 40l-2 16', '#c9f0ff', 3) + p('M10 37Q6 26 17 23 18 11 32 10 46 11 47 23 58 26 54 37Z', '#fff') + c(32, 8, 6, '#e2203f'),
      r(6, 36, 52, 23, 4, '#ff6fcb') + r(15, 18, 34, 18, 4, '#fff') + line('M8 42q6 8 12 0t12 0 12 0 12 0', '#fff', 4) + line('M23 17V9M32 17V7M41 17V9', '#2fd4ff', 4) + c(23, 5, 3, '#ffb21a', '') + c(32, 3, 3, '#ffb21a', '') + c(41, 5, 3, '#ffb21a', '')
    ]
  ];
  function svg(inner, box, cls) { return '<svg class="' + (cls || 'it') + '" viewBox="' + (box || '-2 -2 68 68') + '" aria-hidden="true">' + inner + '</svg>'; }
  function item(v) { return svg(ITEMS[Math.floor(v / 10)][v % 10 - 1]); }

  // guests: simple animal heads. mood 3 happy, 2 waiting, 1 grumpy
  var G = [
    ['#ff9a2e', p('M8 28 10 4 28 14ZM56 28 54 4 36 14Z', '#ff9a2e')],                                    // cat
    ['#a8703c', c(12, 14, 9, '#a8703c') + c(52, 14, 9, '#a8703c')],                                      // bear
    ['#5fcf4a', c(18, 12, 10, '#5fcf4a') + c(46, 12, 10, '#5fcf4a')],                                    // frog
    ['#f3eaff', r(14, -8, 12, 34, 6, '#f3eaff') + r(38, -8, 12, 34, 6, '#f3eaff')],                      // rabbit
    ['#8fa3c8', c(6, 30, 12, '#8fa3c8') + c(58, 30, 12, '#8fa3c8')],                                     // elephant ears
    ['#ff8fb8', p('M10 24 12 6 26 14ZM54 24 52 6 38 14Z', '#ff8fb8')],                                   // pig
    ['#ffc04a', c(32, 34, 33, '#d8641a') + p('M16 4 22 12 32 0 42 12 48 4V16H16Z', '#ffd84a')]          // King Leo
  ];
  function guest(f, m) {
    var g = G[f], eye = m === 1 ? line('M18 27l9 4M46 27l-9 4', '#2a0e3f', 3.5) : '';
    var mouth = m === 3 ? p('M22 42Q32 56 42 42Z', '#8f1436') : m === 2 ? line('M24 46h16', '#2a0e3f', 4) : line('M23 49q9-9 18 0', '#2a0e3f', 4);
    return svg(g[1] + c(32, 34, 24, g[0]) + c(23, 33, 4, '#2a0e3f', '') + c(41, 33, 4, '#2a0e3f', '') + eye + mouth, '-8 -10 80 72', 'face');
  }

  // the kitchen, 340 x 190. `on` = list of repaired parts; `now` = the part that has just been repaired
  function kitchen(on, now) {
    function part(id, good, bad) { var y = on.indexOf(id) >= 0; return '<g class="' + (y ? 'ok' : 'bad') + (id === now ? ' new' : '') + '">' + (y ? good : bad) + '</g>'; }
    var D = '#4d3a72', E = 'stroke="#2a0e3f" stroke-width="3" stroke-linejoin="round" stroke-dasharray="6 5"';
    var lit = on.indexOf('lights') >= 0, s = r(0, 0, 340, 190, 0, lit ? '#8f4be8' : '#4a2a80', '');
    for (var i = 0; i < 9; i++) s += r(i * 40 - 10, 0, 20, 140, 0, lit ? '#9d5cf0' : '#53318c', '');
    s += r(0, 140, 340, 50, 0, lit ? '#ff9a2e' : '#7a4a4a', '') + r(0, 136, 340, 8, 0, '#2a0e3f', '');
    s += part('lights', [50, 125, 215, 290].map(function (x) { return p('M' + (x - 22) + ' 70 ' + (x - 8) + ' 18h16L' + (x + 22) + ' 70Z', 'rgba(255,240,140,.25)', '') + line('M' + x + ' 0v8', '#2a0e3f', 3) + p('M' + (x - 12) + ' 20a12 12 0 0 1 24 0Z', '#ffd84a'); }).join(''),
      [50, 125, 215, 290].map(function (x) { return line('M' + x + ' 0v8', '#2a0e3f', 3) + p('M' + (x - 12) + ' 20a12 12 0 0 1 24 0Z', D, E); }).join(''));
    s += part('fridge', r(10, 52, 58, 104, 8, '#2fd4ff') + line('M10 88h58', '#2a0e3f', 3) + line('M58 64v14M58 98v24', '#fff', 5) + r(18, 60, 14, 12, 3, '#fff'),
      '<g transform="rotate(-5 40 150)">' + r(10, 52, 58, 104, 8, D, E) + line('M10 88h58M30 100l12 14-10 8 10 16', '#2a0e3f', 3) + '</g>');
    s += part('stove', r(84, 96, 66, 60, 6, '#ff4a6a') + r(94, 116, 46, 28, 5, '#ffb21a') + line('M96 106h4M110 106h4M124 106h4', '#fff', 5) + r(100, 78, 32, 18, 4, '#e8e0f5') + line('M132 84h14', '#2a0e3f', 5),
      r(84, 96, 66, 60, 6, D, E) + line('M96 118l40 22M136 118l-40 22', '#2a0e3f', 4));
    s += part('cakes', r(168, 78, 62, 78, 6, '#ff9be0') + r(174, 84, 50, 28, 3, '#fff3fb') + r(174, 120, 50, 28, 3, '#fff3fb') + c(188, 101, 8, '#ff3dbb') + p('M202 110v-10q8-12 16 0v10Z', '#d99a55') + r(182, 128, 34, 18, 4, '#ffd84a'),
      r(168, 78, 62, 78, 6, D, E) + line('M174 108l50 12M200 80l-6 74', '#2a0e3f', 3));
    s += part('window', r(250, 58, 80, 70, 6, '#2ff3ff') + p('M250 58h80v14q-8 9-16 0-8 9-16 0-8 9-16 0-8 9-16 0-8 9-16 0Z', '#fff') + r(244, 126, 92, 12, 4, '#ffd84a') + c(290, 100, 12, '#ffe11a'),
      r(250, 58, 80, 70, 6, D, E) + line('M244 72 336 96M244 116 336 88', '#8a6a4a', 11));
    s += part('disco', line('M170 0v18', '#2a0e3f', 3) + line('M170 40 128 78M170 40 214 78M170 40 92 50M170 40 250 50', 'rgba(255,255,255,.5)', 5) + c(170, 38, 20, '#f3eaff') + line('M151 32h38M151 44h38M163 20q-6 18 0 36M177 20q6 18 0 36', '#a06bff', 2.5) + c(163, 30, 4, '#fff', ''),
      line('M170 0v18', '#2a0e3f', 3) + c(170, 38, 20, D, E));
    return '<svg class="kit" viewBox="0 0 340 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + s + '</svg>';
  }
  window.MKLook = { item: item, guest: guest, kitchen: kitchen,
    fridge: svg(r(8, 2, 48, 60, 8, '#2fd4ff') + line('M9 24h46', '#2a0e3f', 3) + line('M47 9v8M47 31v14', '#fff', 5), null, 'it'),
    bin: svg(r(10, 14, 44, 8, 4, '#c9bfdc') + r(25, 6, 14, 8, 3, '#c9bfdc') + p('M14 24H50L46 60H18Z', '#a699be') + line('M26 32l1 20M38 32l-1 20', '#2a0e3f', 3), null, 'it') };
})();
