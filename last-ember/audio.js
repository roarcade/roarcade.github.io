/* Last Ember: an adaptive soundtrack and every sound effect, all synthesised (no licences, no downloads).
   The music has a day song and a night song. Instruments join as the fire grows; drums follow danger. */
let ac, out, music, song, sfxB, amb, verb, noise, plucks = {}, offset = 0, live = false;
let on = true, musicOn = true, timer = 0;
const st = { night: 1, fire: 0, danger: 0, raid: 0, level: 1, low: 0, quiet: 0, rain: 0, title: 1 };
const G = {}; // named gains that follow the game
const now = () => ac.currentTime + offset, hz = (m) => 440 * Math.pow(2, (m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };

export function start(ctx) {
  if (ac && !ctx) { if (ac.state !== 'running') ac.resume().catch(() => { }); return; }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ac = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } // 'playback': iPhones play it with the silent switch on
  live = !ctx; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .16; lim.connect(ac.destination);
  out = gain(.95, lim); music = gain(musicOn ? .8 : 0, out); song = ac.createBiquadFilter(); song.type = 'lowpass'; song.frequency.value = 16000; song.connect(music); sfxB = gain(on ? 1 : 0, out); amb = gain(on ? 1 : 0, out);
  const sr = ac.sampleRate; noise = ac.createBuffer(1, sr * 2, sr); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a forest-clearing echo
  const ir = ac.createBuffer(2, sr * 2.4, sr); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (.55 * Math.exp(-t * 1.2) + .06); x[i] = lp * Math.exp(-t * 2.9) * (t < .012 ? t / .012 : 1); } }
  verb = ac.createConvolver(); verb.buffer = ir; const vm = gain(.9, song), vs = gain(.8, sfxB); G.vm = gain(1, verb); verb.connect(vm); const v2 = ac.createConvolver(); v2.buffer = ir; v2.connect(vs); G.vs = gain(1, v2);
  for (const n of ['guitar', 'bass', 'flute', 'perc', 'night', 'dread', 'war']) { G[n] = gain(0, song); G[n].connect(G.vm); }
  // plucked strings: one physical model per half octave, resampled in between
  for (let m = 38; m <= 86; m += 6) { const f = hz(m), N = Math.round(sr / f), len = Math.floor(sr * (m < 55 ? 2.2 : 1.5)), b = ac.createBuffer(1, len, sr), x = b.getChannelData(0), k = m < 55 ? .996 : .993; let p = 0; for (let i = 0; i < N; i++) { p += ((Math.random() * 2 - 1) - p) * .55; x[i] = p; } for (let i = N; i < len; i++) x[i] = k * .5 * (x[i - N] + x[Math.max(0, i - N - 1)]); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < len; i++) x[i] *= Math.min(1, (len - i) / 3000) / pk; plucks[m] = [b, sr / (N + .5)]; }
  const loop = (type, f, q, to) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = gain(0, to); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(0, Math.random()); return [b, g]; };
  [G.windF, G.wind] = loop('bandpass', 420, 1.4, amb); G.hearth = loop('lowpass', 650, .4, amb)[1]; G.rain = loop('highpass', 1800, .3, amb)[1];
  if (live) { bar = 0; next = now() + .12; timer = setInterval(tick, 45); }
}
const fade = (g, v, t = .06) => g && g.gain.setTargetAtTime(v, ac.currentTime, t);
export const setOn = (v) => { on = v; if (ac) { fade(sfxB, v ? 1 : 0); fade(amb, v ? 1 : 0); } };
export const setMusic = (v) => { musicOn = v; if (ac) fade(music, v ? .8 : 0, .2); };
export const pause = () => ac && ac.suspend();

/* ---------- voices ---------- */
let P = 0, V = 1; // pan and distance of the effect being played
function send(node, bus, wet) { let n = node; if (P && ac.createStereoPanner) { n = ac.createStereoPanner(); n.pan.value = P; node.connect(n); } n.connect(bus); if (wet) { const w = gain(wet, bus === sfxB ? G.vs : G.vm); n.connect(w); } }
function tone(f, f2, t, v, type = 'sine', d = 0, wet = .12, bus = sfxB) {
  if (!ac || (bus === sfxB && !on)) return; const o = ac.createOscillator(), g = ac.createGain(), n = now() + d; v *= V; if (v < .002) return;
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + t);
  g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(v, n + Math.min(.008, t / 4)); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g); send(g, bus, wet); o.start(n); o.stop(n + t + .03);
}
function hiss(f, t, v, type = 'bandpass', d = 0, f2 = f, q = 1, wet = .1, bus = sfxB, a = .002) {
  if (!ac || (bus === sfxB && !on)) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = now() + d; v *= V; if (v < .002) return;
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(f2, n + t);
  g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b); b.connect(g); send(g, bus, wet); s.start(n, Math.random()); s.stop(n + t + .02);
}
function growl(f, f2, t, v, rate, d = 0) { // an animal throat: rough saw through two moving formants
  if (!ac || !on) return; const n = now() + d, o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(); v *= V; if (v < .002) return; o.type = 'sawtooth'; m.type = 'square'; m.frequency.value = rate; mg.gain.value = f * .35; m.connect(mg); mg.connect(o.frequency);
  o.frequency.setValueAtTime(f, n); o.frequency.linearRampToValueAtTime(f * 1.35, n + t * .25); o.frequency.exponentialRampToValueAtTime(f2, n + t); g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(v, n + t * .12); g.gain.setValueAtTime(v, n + t * .45); g.gain.exponentialRampToValueAtTime(.0001, n + t);
  for (const [a, b, q] of [[420, 260, 3], [1150, 620, 4]]) { const x = ac.createBiquadFilter(); x.type = 'bandpass'; x.Q.value = q; x.frequency.setValueAtTime(a, n); x.frequency.linearRampToValueAtTime(b, n + t); o.connect(x); x.connect(g); } send(g, sfxB, .5); o.start(n); m.start(n); o.stop(n + t + .05); m.stop(n + t + .05);
}
function pluck(m, t, v, bus, wet = 0) { let k = 38; while (k < 86 && Math.abs(k + 6 - m) < Math.abs(k - m)) k += 6; const [b, f] = plucks[k], s = ac.createBufferSource(), g = gain(v, bus); s.buffer = b; s.playbackRate.value = hz(m) / f; s.connect(g); if (wet) g.connect(gain(wet, G.vm)); s.start(t); }
function note(m, t, len, v, bus, o = {}) { // sustained voice: flute, pad, bass, music box
  const g = ac.createGain(), at = o.a || .03, f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut || 3000; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + at); if (o.ring) g.gain.exponentialRampToValueAtTime(.0001, t + len); else { g.gain.setValueAtTime(v, t + Math.max(at, len - .08)); g.gain.linearRampToValueAtTime(.0001, t + len + (o.r || .12)); } g.connect(f); f.connect(bus);
  const end = t + len + (o.r || .12) + .05; (o.parts || [['triangle', 1, 1]]).forEach(([type, mul, amp, det = 0]) => { const x = ac.createOscillator(), a = gain(amp, g); x.type = type; x.frequency.value = hz(m) * mul; x.detune.value = det; x.connect(a); if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + Math.min(len, .45)); l.connect(lg); lg.connect(x.detune); l.start(t); l.stop(end); } x.start(t); x.stop(end); });
}
function drum(t, f, v, bus, len = .22) { const o = ac.createOscillator(), g = gain(0, bus); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); o.start(t); o.stop(t + len + .02); shake(t, 900, v * .35, bus, .03); }
function shake(t, f, v, bus, len) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = gain(0, bus); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(g); s.start(t, Math.random()); s.stop(t + len + .02); }

/* ---------- the score ---------- */
const CH = { F: [41, 53, 57, 60, 65], C: [36, 52, 55, 60, 64], Dm: [38, 53, 57, 62, 65], Bb: [46, 53, 58, 62, 65], Gm: [43, 55, 58, 62, 67], A: [45, 52, 57, 61, 64] };
const _ = 0, DAY = { // eight steps a bar, 0 holds the note before
  a: [['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'], [69, _, _, 72, 77, _, 76, _, 72, _, _, 67, 72, _, _, _, 74, _, _, 72, 69, _, 65, _, 70, _, 69, _, 67, _, _, _, 69, _, _, 72, 77, _, 79, _, 76, _, _, 72, 79, _, _, _, 81, _, 79, _, 77, _, 74, _, 76, _, _, 72, 72, _, _, _]],
  b: [['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'C'], [74, _, 77, _, 81, _, _, 79, 77, _, 74, _, 70, _, _, _, 72, _, 77, _, 81, _, _, 82, 79, _, _, _, 76, _, _, _, 74, _, 77, _, 81, _, _, 84, 82, _, 81, _, 77, _, _, _, 79, _, _, 77, 76, _, 74, _, 76, _, _, _, 72, _, _, _]],
};
const FORM = ['i', 'a', 'a2', 'b', 'a', 'r'], NIGHT = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Gm', 'Bb', 'A'];
const BOX = [74, _, _, 77, 81, _, _, _, 82, _, 81, _, 77, _, _, _, 79, _, _, 77, 74, _, _, _, 73, _, _, _, 69, _, _, _];
const FLUTE = { a: .06, vib: 14, cut: 2600, parts: [['triangle', 1, 1], ['sine', 2, .22], ['sine', 3, .06]] }, PAD = { a: 1.1, r: 1.4, cut: 700, parts: [['sawtooth', 1, .5, -7], ['sawtooth', 1, .5, 8], ['triangle', .5, .8]] }, MBOX = { a: .004, ring: 1, cut: 6000, parts: [['sine', 1, 1], ['sine', 3.01, .28], ['sine', 5.4, .1]] };
let bar = 0, next = 0, mode = '';
function dayBar(t, b) {
  const s = 60 / 100 / 2, part = FORM[(b >> 3) % FORM.length], i = b & 7, [chords, mel] = DAY[part === 'b' ? 'b' : 'a'], c = CH[chords[i]], roll = i % 2 ? [1, 2, 3, 4, 3, 2, 3, 2] : [1, 3, 2, 4, 3, 2, 4, 3];
  for (let k = 0; k < 8; k++) pluck(c[roll[k]], t + k * s + rnd(0, .012), (k % 4 ? .13 : .19) * rnd(.85, 1.1), G.guitar); pluck(c[0] + (c[0] < 40 ? 12 : 0), t, .26, G.guitar);
  note(c[0], t, s * 2.6, .2, G.bass, { cut: 900, parts: [['triangle', 1, 1], ['sine', 2, .5]] }); note(c[0] + (i % 2 ? 7 : 0), t + s * 4, s * 2.4, .16, G.bass, { cut: 900, parts: [['triangle', 1, 1], ['sine', 2, .5]] });
  if (part !== 'i' && part !== 'r') for (let k = 0; k < 8; k++) { const m = mel[i * 8 + k]; if (!m) continue; let n = 1; while (k + n < 8 && !mel[i * 8 + k + n]) n++; if (part === 'a2') pluck(m, t + k * s, .3, G.guitar, .3); else note(m, t + k * s, s * n * .94, .115, G.flute, FLUTE); }
  for (let k = 0; k < 8; k++) shake(t + k * s, 6200, k % 2 ? .1 : .045, G.perc, .05); if (st.level > 2) { drum(t, 92, .3, G.perc); drum(t + s * 3, 92, .16, G.perc); drum(t + s * 4, 130, .22, G.perc, .15); if (st.level > 4) { drum(t + s * 6, 92, .2, G.perc); shake(t + s * 2, 2100, .16, G.perc, .05); shake(t + s * 6, 2100, .16, G.perc, .05); } } return s * 8;
}
function nightBar(t, b) {
  const s = 60 / 76 / 2, i = b & 7, c = CH[NIGHT[i]]; for (const m of [c[1], c[2], c[3]]) note(m, t, s * 8, .05, G.night, PAD); note(c[0], t, s * 7, .12, G.night, { a: .4, r: .6, cut: 420, parts: [['sawtooth', 1, .7], ['triangle', 2, .5]] });
  if (b % 8 < 4 || st.title) for (let k = 0; k < 8; k++) { const m = BOX[(i & 3) * 8 + k]; if (m) note(m + 0, t + k * s + rnd(0, .02), 1.8, .1, G.night, MBOX); } else { pluck(c[1] + 12, t + s * 2, .15, G.night, .4); pluck(c[3], t + s * 5, .13, G.night, .4); }
  for (let k = 0; k < 16; k++) { note(k % 2 ? c[1] : c[1] + 1, t + k * s / 2, s / 2 * .8, .13, G.dread, { a: .012, r: .03, cut: 1500, parts: [['sawtooth', 1, .7], ['sawtooth', 2, .3, 9]] }); if (k % 4 === 0 || k % 8 === 3) drum(t + k * s / 2, 84, .5, G.dread, .28); }
  for (const [k, f, v] of [[0, 78, .7], [3, 78, .45], [4, 118, .4], [6, 78, .6], [7, 118, .3], [8, 78, .7], [10, 118, .4], [11, 78, .45], [12, 78, .6], [13, 118, .3], [14, 150, .4], [15, 150, .45]]) drum(t + k * s / 2, f, v, G.war, .25); return s * 8;
}
function schedule(until) { while (next < until) { const m = st.night > .5 ? 'n' : 'd'; if (m !== mode) { mode = m; bar = 0; } next += m === 'n' ? nightBar(next, bar) : dayBar(next, bar); bar++; } }
function tick() { if (ac.state !== 'running') return; const n = ac.currentTime; if (next < n) next = n + .05; if (musicOn) schedule(n + .25); else next = n + .1; }

/* ---------- the mix follows the game, called every frame ---------- */
let beatAt = 0, lifeAt = 0, thunderAt = 0;
export function mix(o) {
  Object.assign(st, o); if (!ac) return; const t = .5, d = st.night > .5 ? 0 : 1, q = st.quiet ? .55 : 1, L = st.level;
  fade(G.guitar, d * .95 * q, t); fade(G.bass, d * (L > 1 ? .9 : .45) * q, t); fade(G.flute, d * .95 * q, t); fade(G.perc, d * (L > 1 ? .8 : 0) * q, t);
  fade(G.night, (1 - d) * 1.35 * (1 - st.danger * .45) * q, t); fade(G.dread, (1 - d) * Math.max(0, st.danger * 1.2 - .25) * 2 * q, .25); fade(G.war, (1 - d) * st.raid * .95 * q, .6);
  song.frequency.setTargetAtTime(st.low ? 750 : 16000, ac.currentTime, .25);
  const n = now(); fade(G.wind, .02 + st.night * .1, .5); G.windF.frequency.setTargetAtTime(420 + Math.sin(n * .5) * 140, ac.currentTime, .3); fade(G.hearth, st.fire * .09, .2); fade(G.rain, st.rain * .12, .8);
  if (Math.random() < st.fire * .13) hiss(rnd(1400, 4200), .03, .2 * st.fire, 'bandpass', 0, 1200, 2);
  if (st.danger > 0 && n > beatAt) { beatAt = n + 1.05 - st.danger * .6; const v = .3 + st.danger * .45; tone(120, 58, .15, v, 'triangle'); hiss(260, .07, v * .5, 'lowpass'); tone(105, 52, .15, v * .8, 'triangle', .17); }
  if (n > lifeAt) life(n);
}
function life(n) { // birds by day, crickets and owls by night
  lifeAt = n + rnd(.6, 2.2); P = rnd(-.8, .8); V = 1;
  if (st.night < .4) { if (!st.title) { const f = rnd(2300, 3900), k = 1 + (Math.random() * 4 | 0); for (let i = 0; i < k; i++) tone(f * rnd(.9, 1.15), f * rnd(.95, 1.4), .07, .035, 'sine', i * .11, .5); } }
  else if (Math.random() < .16) { tone(392, 370, .22, .07, 'sine', 0, .7); tone(330, 318, .16, .05, 'sine', .32, .7); tone(330, 300, .5, .07, 'sine', .55, .7); }
  else { const f = rnd(4100, 4700); for (let i = 0; i < 5; i++) tone(f, f, .028, .02, 'triangle', i * .05, .1); } P = 0;
}

/* ---------- effects: sfx.name() on the player, sfx.name(dx, dz) somewhere in the world ---------- */
const seq = (a, step, t, v, type, wet = .3) => a.forEach((f, i) => tone(f, f, t, v, type, i * step, wet)), bell = (m, d, v = .16) => { tone(hz(m), hz(m), .9, v, 'sine', d, .5); tone(hz(m) * 3, hz(m) * 3, .3, v * .25, 'sine', d, .3); };
let pick = 0, pickT = 0, foot = 0; const PENTA = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];
const FX = {
  step(camp) { foot ^= 1; const k = rnd(.8, 1.2); hiss(camp ? 420 : 1500 * k, .07, camp ? .26 : .2, 'bandpass', 0, camp ? 260 : 700, .8, 0); tone(foot ? 190 : 165, 90, .05, .09, 'sine', 0, 0); },
  swing() { hiss(700, .13, .24, 'bandpass', 0, 2200, 1.4, 0, sfxB, .05); },
  chop() { const k = rnd(.9, 1.12); hiss(1900 * k, .05, .55, 'bandpass', 0, 800); tone(330 * k, 150, .08, .4, 'triangle'); tone(140 * k, 70, .13, .4, 'triangle'); hiss(480, .1, .3, 'lowpass'); },
  clang() { const k = rnd(.92, 1.1); for (const [f, v] of [[740, .13], [1190, .1], [2130, .06]]) tone(f * k, f * k * .99, .32, v, 'triangle', 0, .3); hiss(3200, .05, .35); },
  timber() { for (let i = 0; i < 6; i++) hiss(rnd(500, 1300), .05, .28, 'bandpass', i * .07 + rnd(0, .04), 400, 3); tone(190, 95, .5, .12, 'sawtooth'); hiss(1500, .7, .22, 'bandpass', .15, 3200, .7, .2, sfxB, .5); },
  fall() { tone(125, 42, .4, .75, 'triangle'); hiss(420, .4, .75, 'lowpass', 0, 120); hiss(2600, .55, .28, 'bandpass', .02, 1200, .6, .3); },
  pick() { const n = performance.now(); pick = n - pickT < 900 ? Math.min(pick + 1, 10) : 0; pickT = n; const f = hz(PENTA[pick]); tone(f, f, .16, .17, 'triangle'); tone(f * 2, f * 2, .1, .06); hiss(2500, .03, .1); },
  drop() { const k = rnd(.85, 1.2); tone(270 * k, 160 * k, .07, .28, 'triangle'); hiss(1100 * k, .04, .22); },
  burn() { hiss(380, .5, .42, 'bandpass', 0, 1500, .7, .2, sfxB, .07); hiss(3000, .06, .15, 'highpass', .05); tone(130, 210, .22, .16, 'triangle'); },
  level() { [53, 57, 60, 65, 69, 72, 77].forEach((m, i) => { tone(hz(m), hz(m), 1.1 - i * .07, .15, 'triangle', i * .075, .5); }); [65, 69, 72, 77].forEach((m) => bell(m + 12, .6, .09)); hiss(260, 1.7, .6, 'bandpass', 0, 2400, .6, .4, sfxB, .5); tone(90, 45, .7, .6, 'triangle', .52); },
  build() { [0, .15, .3].forEach((d, i) => { tone(420 + i * 40, 190, .06, .32, 'triangle', d); hiss(1900, .04, .4, 'bandpass', d); }); bell(72, .46); bell(77, .56); bell(81, .66); },
  hit() { hiss(1300, .08, .6, 'bandpass', 0, 300); tone(210, 75, .13, .55, 'triangle'); tone(95, 50, .14, .4, 'triangle'); },
  poof() { hiss(500, .25, .35, 'bandpass', 0, 1800, .7, .3, sfxB, .03); tone(420, 880, .13, .13, 'triangle', .03); },
  hurt() { tone(520, 190, .2, .28, 'sawtooth'); hiss(700, .16, .6, 'lowpass', 0, 200); tone(130, 55, .2, .6, 'triangle'); },
  roar() { growl(118, 52, 1.5, .95, 31); growl(176, 70, 1.2, .55, 23, .04); hiss(700, 1.3, .55, 'bandpass', 0, 220, .8, .6, sfxB, .15); tone(80, 40, .8, .5, 'triangle'); },
  creak() { growl(96, 150, .5, .5, 13); growl(150, 82, .6, .45, 17, .42); hiss(900, .05, .3, 'bandpass', .2, 500, 4); hiss(1100, .05, .3, 'bandpass', .75, 500, 4); },
  stomp() { tone(290, 130, .11, .34, 'triangle', 0, .3); hiss(800, .1, .4, 'bandpass', 0, 350, 1.5, .3); tone(120, 44, .24, .6, 'triangle', 0, .3); hiss(320, .16, .45, 'lowpass', 0, 120); hiss(1100, .06, .13, 'bandpass', .04, 700, 3); },
  growl() { growl(130, 95, .55, .55, 27); },
  bite() { hiss(1700, .05, .5); tone(300, 110, .1, .35, 'sawtooth'); },
  flare() { hiss(900, .55, .5, 'bandpass', 0, 7000, .8, .4, sfxB, .02); [77, 81, 84, 89].forEach((m, i) => tone(hz(m), hz(m) * 1.01, .7, .12, 'triangle', i * .025, .6)); tone(220, 1300, .22, .18, 'sawtooth'); },
  ready() { bell(84, 0, .07); },
  splash() { hiss(900, .3, .5, 'bandpass', 0, 2600, .8, .2); tone(500, 1100, .09, .12, 'sine', .02); tone(700, 1500, .07, .09, 'sine', .1); },
  sizzle() { hiss(5200, .7, .3, 'highpass', 0, 2500, .7, .2); },
  howl() { for (const [f, d, v] of [[330, 0, .16], [262, .7, .1]]) { tone(f, f * 1.62, .55, v, 'triangle', d, .9); tone(f * 1.62, f * 1.12, 1.3, v, 'triangle', d + .5, .9); } },
  dusk() { [74, 70, 65, 62].forEach((m, i) => { bell(m, i * .3, .16); tone(hz(m - 24), hz(m - 24), .8, .14, 'triangle', i * .3, .5); }); },
  dawn() { [65, 69, 72, 77, 81].forEach((m, i) => { bell(m, i * .13, .15); }); [53, 60, 65, 69].forEach((m) => tone(hz(m), hz(m), 2, .09, 'triangle', .55, .6)); },
  chest() { tone(210, 330, .2, .1, 'sawtooth'); hiss(1300, .06, .3); [72, 77, 81, 84, 89].forEach((m, i) => bell(m, .16 + i * .06, .11)); },
  gem() { bell(89, 0, .15); bell(96, .07, .12); },
  cub() { tone(720, 1080, .12, .17, 'triangle', 0, .3); tone(950, 1250, .1, .15, 'triangle', .15, .3); tone(1150, 820, .18, .15, 'triangle', .27, .3); },
  eat() { for (let i = 0; i < 3; i++) hiss(rnd(1300, 2100), .05, .3, 'bandpass', i * .11, 700, 2); tone(330, 500, .14, .16, 'triangle', .36); },
  no() { tone(196, 185, .1, .2, 'triangle'); tone(165, 150, .15, .2, 'triangle', .1); },
  tap() { tone(620, 480, .05, .18, 'triangle'); hiss(2500, .02, .12); },
  dead() { [69, 65, 62, 57, 50].forEach((m, i) => { tone(hz(m), hz(m) * .985, .9, .2, 'triangle', i * .24, .7); }); tone(75, 36, 1.4, .5, 'triangle', .96, .6); },
  shoot() { tone(900, 240, .09, .16, 'triangle'); hiss(2200, .09, .25, 'bandpass', 0, 900); },
  caw() { growl(620, 420, .22, .4, 60); growl(700, 400, .26, .4, 55, .26); },
  dig() { hiss(210, .3, .5, 'lowpass', 0, 90); hiss(900, .12, .12, 'bandpass', .05, 500, 2); tone(70, 48, .22, .4, 'triangle'); },
  burst() { hiss(500, .5, .8, 'lowpass', 0, 110); tone(110, 38, .45, .7, 'triangle'); growl(210, 90, .7, .7, 38, .05); },
  hush() { hiss(2400, 1.1, .3, 'bandpass', 0, 900, 6, .8, sfxB, .5); tone(622, 587, 1.2, .07, 'sine', 0, .9); tone(659, 622, 1.2, .05, 'sine', .1, .9); },
  charge() { growl(84, 150, .8, .95, 22); hiss(300, .7, .5, 'bandpass', 0, 900, 1, .3, sfxB, .3); },
  thunder() { hiss(1600, .18, .5, 'lowpass', 0, 300); hiss(300, 2.6, .85, 'lowpass', .08, 70, .7, .6, sfxB, .12); tone(70, 34, 1.7, .5, 'triangle', .1, .5); },
};
export const sfx = Object.fromEntries(Object.keys(FX).map((k) => [k, (dx, dz) => { if (!ac || !on) return; if (dz !== undefined) { const d = Math.hypot(dx, dz); P = Math.max(-.85, Math.min(.85, dx / 13)); V = Math.max(0, Math.min(1, 1.25 - d / 26)); } try { if (V > .02) FX[k](dz === undefined ? dx : undefined); } finally { P = 0; V = 1; } }]));
export const _test = { schedule: (u) => schedule(u), at: (t) => { offset = t; }, names: Object.keys(FX), reset() { ac = null; plucks = {}; bar = 0; next = 0; mode = ''; offset = 0; beatAt = lifeAt = 0; } };
