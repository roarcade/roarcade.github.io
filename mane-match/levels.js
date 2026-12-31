/* Mane Match levels. map: # no tile, . plain, 1/2 glitter layers, x/X road case (1 or 2 hits), y/Y case with glitter under it, C crown.
   goals: ['c', piece, count] | ['glit'] | ['box'] | ['crown', count]. Pieces: 0 mirror ball, 1 party hat, 2 star, 3 bow tie, 4 mic, 5 drum.
   moves come from `node neon-arcade/mane-match/sim.js --tune`; want = the share of casual-player runs that should win. */
(function (root) {
  const M = s => s.trim().split(/\s+/);
  const L = [
    { name: 'Doors Open', colors: 4, want: .99, goals: [['c', 0, 40]], map: M('....... ....... ....... ....... ....... ....... ....... .......') },
    { name: 'Hats On', colors: 5, want: .98, goals: [['c', 1, 24], ['c', 2, 24]], map: M('##...## #.....# ....... ....... ....... ....... ....... .......') },
    { name: 'Glitter Floor', colors: 5, want: .97, goals: [['glit']], map: M('....... ....... .11111. .11111. .11111. .11111. ....... .......') },
    { name: 'Bow Tie Ball', colors: 5, want: .95, goals: [['c', 3, 34], ['c', 0, 34]], map: M('....... ....... ....... ....... ....... ....... #.....# ##...##') },
    { name: 'The Crown Drops', colors: 5, want: .95, goals: [['crown', 2]], map: M('..C.C.. ....... ....... ....... ....... ....... ....... .......') },
    { name: 'Load-In', colors: 5, want: .92, goals: [['box']], map: M('....... ....... ....... ....... xx...xx x.....x x.....x xx...xx') },
    { name: 'Dance Lanes', colors: 5, want: .88, goals: [['glit']], map: M('....... 1.1.1.1 1.1.1.1 1.1.1.1 1.1.1.1 1.1.1.1 1.1.1.1 .......') },
    { name: 'Mic Check', colors: 5, want: .85, goals: [['c', 4, 32], ['c', 2, 32]], map: M('#.....# ....... ...x... ..xxx.. ...x... ....... ....... #.....#') },
    { name: 'Royal Entrance', colors: 5, want: .82, goals: [['crown', 3]], map: M('C..C..C ....... ....... ....... ..x.x.. ....... ....... ....... .......') },
    { name: 'Sound Wall', colors: 6, want: .85, goals: [['box'], ['c', 0, 34]], map: M('....... ....... ....... ....... xxxxxxx ....... ....... .......') },
    { name: 'Double Glitter', colors: 6, want: .78, goals: [['glit']], map: M('....... ....... .21112. .1...1. .1...1. .21112. ....... .......') },
    { name: 'Drum Circle', colors: 6, want: .75, goals: [['c', 1, 32], ['c', 3, 32], ['c', 4, 32]], map: M('##...## #.....# ....... ....... ....... ....... #.....# ##...##') },
    { name: 'Backstage Pass', colors: 6, want: .72, goals: [['crown', 2], ['box']], map: M('.C...C. ....... ....... ....... xx...xx .x...x. .x...x. .xx.xx.') },
    { name: 'Hidden Sparkle', colors: 6, want: .70, goals: [['glit']], map: M('....... ....... ....... .yy.yy. .yy.yy. ...1... .yy.yy. .......') },
    { name: 'Full House', colors: 6, want: .78, goals: [['c', 0, 40], ['c', 5, 40]], map: M('....... ....... ....... ....... ....... ....... ....... ....... .......') },
    { name: 'Heavy Gear', colors: 6, want: .65, goals: [['box']], map: M('....... ....... ....... .X.X.X. ....... .X.X.X. ....... XX...XX') },
    { name: 'Crown Relay', colors: 5, want: .62, goals: [['crown', 4]], map: M('C.....C ....... ....... .x...x. ....... ...x... ....... x.....x') },
    { name: 'Glitter Storm', colors: 6, want: .58, goals: [['glit'], ['c', 2, 30]], map: M('#.....# ....... 1.222.1 1.2x2.1 1.222.1 ....... 11...11 #11.11#') },
    { name: 'Last Encore', colors: 6, want: .55, goals: [['crown', 2], ['glit']], map: M('.C...C. ....... ....... 1x...x1 1x...x1 11...11 .1...1. ..111..') },
    { name: 'Mane Event', colors: 6, want: .50, goals: [['box'], ['glit'], ['crown', 1]], map: M('...C... ....... ....... .Y.x.Y. ..xXx.. .1.x.1. 11...11 yy...yy') },
  ];
  const MOVES = [20, 21, 16, 26, 21, 23, 22, 22, 28, 34, 18, 32, 24, 19, 34, 28, 28, 25, 22, 23];
  L.forEach((l, i) => { l.moves = MOVES[i] || 25; });
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.MM_LEVELS = L;
})(this);
