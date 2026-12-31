/* Party Cleanup placeholder look: 12 plain items (100x100) and 5 plain rooms (390x620, floor from y=300).
   Stop 2 swaps these for painted art; the rules don't change. */
(function () {
  'use strict';
  var K = '#2a0e3f', S = ' stroke="' + K + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, f, x) { return '<path d="' + d + '" fill="' + f + '"' + S + (x || '') + '/>'; }
  function c(x, y, r, f, s) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (s === 0 ? '' : S) + '/>'; }
  function l(d, w, col) { return '<path d="' + d + '" fill="none" stroke="' + (col || K) + '" stroke-width="' + (w || 5) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  var ITEMS = [
    ['cup', p('M22 16H78L68 88H32Z', '#f0283c') + p('M18 10H82V24H18Z', '#fff') + l('M29 46H71M31 60H69', 4, '#a80f24')],
    ['balloon', p('M50 6C78 6 84 34 74 54C67 68 58 74 50 76C42 74 33 68 26 54C16 34 22 6 50 6Z', '#ff5cc4') + p('M50 74L59 86H41Z', '#ff5cc4') + l('M50 86Q44 91 52 97', 4) + l('M34 34Q35 20 46 17', 7, '#fff')],
    ['pizza', p('M10 24L90 24L50 94Z', '#ffc23a') + p('M8 24Q8 8 24 10H76Q92 8 92 24Q50 34 8 24Z', '#c9702a') + c(38, 44, 7, '#d8232f', 0) + c(61, 45, 7, '#d8232f', 0) + c(50, 67, 7, '#d8232f', 0)],
    ['bottle', p('M40 6H60V28Q74 38 74 54V94H26V54Q26 38 40 28Z', '#22b455') + p('M26 56H74V78H26Z', '#fff') + p('M38 4H62V16H38Z', '#0c6b30') + l('M38 67H62', 5, '#22b455')],
    ['gift', p('M14 40H86V92H14Z', '#8a4bf0') + p('M8 26H92V44H8Z', '#a874ff') + p('M42 26H58V92H42Z', '#ffd84a') + p('M50 26Q24 22 28 8Q44 4 50 26Q56 4 72 8Q76 22 50 26Z', '#ffd84a')],
    ['donut', '<path fill-rule="evenodd" d="M50 8A42 42 0 1 1 49.9 8ZM50 35A15 15 0 1 0 50.1 35Z" fill="#7a3d1c"' + S + '/>' + l('M27 30L33 36M50 16V24M73 30L67 35M80 52H72M22 56L30 54M35 76L39 69M64 78L61 70', 5, '#ffe9c9')],
    ['star', p('M50 5L63 36L96 39L71 61L79 94L50 76L21 94L29 61L4 39L37 36Z', '#ffe81f')],
    ['sock', p('M36 6H70V50Q70 62 60 70L44 88Q32 98 20 88Q10 76 22 66L36 52Z', '#2f8cff') + p('M33 5H73V20H33Z', '#fff') + l('M39 32H67M39 45H67', 6, '#fff')],
    ['shades', l('M6 34Q28 26 50 38Q72 26 94 34', 9) + p('M6 36Q26 28 45 38Q47 68 27 70Q8 68 6 36Z', '#191227') + p('M94 36Q74 28 55 38Q53 68 73 70Q92 68 94 36Z', '#191227') + l('M16 44L25 54M64 44L73 54', 6, '#8fe9ff')],
    ['candy', p('M30 50L6 30L10 50L6 70ZM70 50L94 30L90 50L94 70Z', '#fff') + c(50, 50, 26, '#17d3c4') + l('M40 32Q54 48 40 68M58 28Q72 50 58 72', 6, '#fff')],
    ['discoball', l('M50 2V14') + c(50, 54, 40, '#cfd6e6') + l('M14 40H86M10 58H90M20 76H80M50 14V94M50 14Q18 54 50 94M50 14Q82 54 50 94', 3, '#6d7791') + c(36, 34, 7, '#fff', 0)],
    ['note', p('M34 14L84 6V68A15 12 0 1 1 72 57V30L46 34V78A15 12 0 1 1 34 67Z', '#ff8a1f')]
  ];
  function svg(body, w, h, x) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"' + (x || '') + '>' + body + '</svg>'); }

  function r(x, y, w, h, f, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + f + '"' + S + '/>'; }
  function flat(x, y, w, h, f) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>'; }
  function base(wall, floor, trim) { return flat(0, 0, 390, 300, wall) + flat(0, 300, 390, 320, floor) + flat(0, 290, 390, 14, trim); }
  function boards(col) { return l('M0 370H390M0 450H390M0 540H390M90 304V370M260 304V370M40 370V450M190 370V450M330 370V450M110 450V540M280 450V540', 3, col); }
  function tiles(a) { var o = ''; for (var y = 0; y < 5; y++) for (var x = 0; x < 6; x++) if ((x + y) % 2) o += flat(x * 65, 304 + y * 65, 65, 65, a); return o; }
  function rug(f, g) { return '<ellipse cx="195" cy="460" rx="165" ry="105" fill="' + f + '"' + S + '/><ellipse cx="195" cy="460" rx="120" ry="72" fill="' + g + '"/>'; }
  var ROOMS = [
    ['Living Room', base('#f7b48a', '#b5713f', '#fff1dc') + boards('#955629') + r(40, 50, 110, 110, '#9fe0ff', 6) + l('M95 50V160M40 105H150') + r(220, 60, 60, 74, '#ffe08a', 4) + c(250, 95, 16, '#ff6f91') + rug('#3f7fd6', '#79b1f5') +
      r(110, 190, 200, 70, '#d84a6a', 22) + r(90, 225, 240, 66, '#ef6a86', 20) + l('M210 232V286') + l('M352 300V150') + p('M326 152L340 104H364L378 152Z', '#ffe08a')],
    ['Kitchen', base('#9fdcc4', '#f4ead6', '#ffffff') + tiles('#e58f6e') + r(20, 40, 120, 70, '#fff7e6', 6) + r(250, 40, 120, 70, '#fff7e6', 6) + l('M80 40V110M310 40V110') + r(158, 40, 76, 84, '#9fe0ff', 6) + r(16, 200, 250, 112, '#4f9d86', 6) + r(10, 184, 262, 22, '#fff1dc', 6) + l('M100 210V308M184 210V308') + r(284, 120, 92, 194, '#f05a5a', 14) + l('M284 188H376M296 144V172M296 206V244', 6)],
    ['Garage', base('#8fa3c7', '#8d8aa0', '#5d6a8c') + l('M40 350L160 470L120 600M300 330L250 420', 3, '#75728a') + r(110, 60, 170, 230, '#d8dfee', 4) + l('M110 106H280M110 152H280M110 198H280M110 244H280') + r(14, 90, 78, 14, '#a5642f') + r(24, 54, 24, 36, '#ff8a1f', 4) + r(56, 62, 26, 28, '#22b455', 4) + c(334, 256, 42, '#2b2440') + c(334, 256, 18, '#b9c2d8') + r(306, 60, 62, 86, '#ffe08a', 4) + l('M320 82H354M320 102H354M320 122H342') + '<ellipse cx="200" cy="470" rx="120" ry="48" fill="#6d6a80"/>'],
    ['Rooftop', flat(0, 0, 390, 300, '#ff9a5c') + flat(0, 0, 390, 110, '#c65fb8') + c(290, 170, 44, '#ffe88a', 0) + p('M-5 300V170H50V130H100V210H150V150H205V220H262V180H320V230H395V300Z', '#6b3a8f') + flat(0, 300, 390, 320, '#c98a55') + boards('#a86c3b') + r(-6, 262, 402, 44, '#e9c7a0') + l('M0 44Q100 100 195 52Q290 100 390 44', 4) + [40, 95, 150, 240, 295, 345].map(function (x, i) { return c(x, i % 3 === 1 ? 82 : 70, 10, ['#ffe81f', '#ff5cc4', '#17d3c4'][i % 3]); }).join('') + r(26, 232, 60, 66, '#c9572f', 8) + p('M56 232Q10 200 30 160Q50 180 56 200Q64 170 90 166Q100 206 56 232Z', '#22b455')],
    ['Disco Hall', base('#5a2bb0', '#3b1a78', '#ffd84a') + tiles('#d13fae') + p('M150 60L40 300H130ZM240 60L350 300H260Z', '#ffffff22') + l('M195 0V40') + c(195, 78, 38, '#cfd6e6') + l('M160 66H230M157 84H233M195 40V116M195 40Q165 78 195 116M195 40Q225 78 195 116', 3, '#6d7791') + r(20, 170, 66, 124, '#1f1238', 8) + c(53, 206, 18, '#ff5cc4') + c(53, 254, 24, '#17d3c4') + r(304, 170, 66, 124, '#1f1238', 8) + c(337, 206, 18, '#ff5cc4') + c(337, 254, 24, '#17d3c4') + r(116, 210, 158, 84, '#ffd84a', 8) + c(158, 246, 22, '#1f1238') + c(232, 246, 22, '#1f1238')]
  ];
  window.PCLook = {
    items: ITEMS.map(function (i) { return { name: i[0], src: svg(i[1], 100, 100) }; }),
    rooms: ROOMS.map(function (o) { return { name: o[0], src: svg(o[1], 390, 620, ' preserveAspectRatio="xMidYMid slice"') }; })
  };
})();
