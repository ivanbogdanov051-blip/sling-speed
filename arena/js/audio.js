'use strict';
// All sound is synthesised live, so there are no audio files to load.
const Snd = {
  ac: null, sfx: null, mus: null, last: {}, vol: .7, mvol: .45, theme: 'neon', playing: false, step: 0, next: 0, heat: 0, slow: 1,
  init() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; } // iOS also has an 'interrupted' state after a call or screen lock
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = this.ac = new A(), comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.connect(ac.destination);
    this.sfx = ac.createGain(); this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus = ac.createGain();
    this.sfx.connect(comp); this.mus.connect(this.lp); this.lp.connect(comp); this.setVol();
    const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n;
    setInterval(() => this.sched(), 60);
  },
  setVol() { if (this.ac) { this.sfx.gain.value = this.vol; this.mus.gain.value = this.mvol * .5; } },
  tone(type, f0, f1, dur, v, del = 0, out = this.sfx) {
    const t = this.ac.currentTime + del, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, type, f0, f1, v, q = 1, del = 0, out = this.sfx) {
    const t = this.ac.currentTime + del, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  },
  play(n, v = 1, p = 1) {
    if (!this.ac || this.ac.state !== 'running' || v < .04) return;
    const t = this.ac.currentTime; if (t - (this.last[n] || 0) < .035) return; this.last[n] = t;
    const f = this.lib[n]; if (f) f(this, Math.min(1, v), p * rand(.95, 1.05));
  },
  lib: {
    sling: (s, v, p) => { s.noise(.28, 'bandpass', 500 * p, 2600 * p, .4 * v, 1.2); s.tone('triangle', 190 * p, 620 * p, .16, .3 * v); },
    mega: (s, v) => { s.noise(.6, 'bandpass', 300, 4200, .6 * v, .8); s.tone('sawtooth', 90, 760, .3, .28 * v); s.tone('sine', 130, 38, .5, .6 * v); },
    full: (s, v, p) => { s.tone('sine', 660 * p, 1320 * p, .16, .22 * v); s.tone('sine', 990 * p, 1980 * p, .22, .14 * v, .06); },
    bounce: (s, v, p) => { s.tone('sine', 420 * p, 150 * p, .11, .4 * v); s.noise(.05, 'highpass', 1500, 900, .16 * v); },
    land: (s, v) => { s.tone('sine', 130, 42, .18, .6 * v); s.noise(.14, 'lowpass', 700, 120, .4 * v); },
    ram: (s, v, p) => { s.tone('square', 210 * p, 58, .13, .28 * v); s.noise(.13, 'lowpass', 2800, 250, .6 * v); },
    boom: (s, v, p) => { s.noise(.6, 'lowpass', 1500 * p, 60, .85 * v); s.tone('sine', 120 * p, 28, .5, .7 * v); },
    hurt: (s, v) => { s.tone('sawtooth', 330, 85, .24, .34 * v); s.noise(.12, 'bandpass', 900, 300, .3 * v); },
    shield: (s, v) => { s.tone('sine', 380, 860, .26, .26 * v); s.tone('triangle', 570, 1290, .3, .15 * v); },
    block: (s, v) => { s.tone('triangle', 1250, 640, .32, .36 * v); s.tone('sine', 1880, 940, .4, .2 * v); s.noise(.1, 'highpass', 3200, 1600, .28 * v); },
    pad: (s, v) => { s.tone('sine', 190, 980, .24, .38 * v); s.tone('triangle', 285, 1400, .2, .15 * v, .03); },
    portal: (s, v) => { s.tone('sine', 880, 220, .32, .28 * v); s.tone('sine', 230, 930, .32, .2 * v, .09); },
    pickup: (s, v) => { [523, 659, 784, 1047].forEach((f, i) => s.tone('triangle', f, f * 1.01, .14, .23 * v, i * .05)); },
    splash: (s, v) => s.noise(.4, 'bandpass', 1300, 260, .5 * v, .7),
    lava: (s, v) => { s.noise(.45, 'lowpass', 900, 120, .6 * v); s.noise(.3, 'highpass', 3200, 5600, .15 * v); },
    ice: (s, v, p) => { [1900, 2500, 3200].forEach((f, i) => s.tone('sine', f * p, f * p * .9, .15, .1 * v, i * .025)); },
    shatter: (s, v) => { s.noise(.28, 'highpass', 4200, 2000, .36 * v); [2100, 2800, 3500, 2400].forEach((f, i) => s.tone('triangle', f, f * .7, .11, .1 * v, i * .03)); },
    zap: (s, v, p) => { s.tone('sawtooth', 1500 * p, 110, .15, .2 * v); s.noise(.16, 'highpass', 2600, 5000, .28 * v); },
    beam: (s, v) => { s.tone('sawtooth', 960, 110, .34, .28 * v); s.tone('square', 480, 60, .28, .18 * v); s.noise(.2, 'highpass', 2000, 800, .22 * v); },
    die: (s, v, p) => { s.tone('sawtooth', 240 * p, 48, .28, .24 * v); s.noise(.24, 'lowpass', 1300, 160, .4 * v); },
    bones: (s, v) => { for (let i = 0; i < 6; i++) s.tone('square', rand(700, 1500), rand(300, 600), .035, .12 * v, i * .035 + rand(.015)); },
    reform: (s, v) => { for (let i = 0; i < 6; i++) s.tone('square', 400 + i * 160, 600 + i * 160, .035, .1 * v, i * .04); },
    shoot: (s, v, p) => { s.tone('triangle', 720 * p, 280, .1, .24 * v); s.noise(.07, 'highpass', 2200, 1200, .15 * v); },
    pew: (s, v, p) => s.tone('square', 1080 * p, 380, .07, .09 * v),
    smash: (s, v, p) => { s.noise(.34, 'lowpass', 1900 * p, 140, .75 * v); s.tone('sine', 105 * p, 34, .3, .5 * v); for (let i = 0; i < 4; i++) s.noise(.06, 'bandpass', rand(500, 1500), 300, .26 * v, 2, .08 + i * .06 + rand(.03)); },
    crate: (s, v, p) => { s.noise(.12, 'bandpass', 1300 * p, 420, .6 * v, 1.4); s.tone('square', 300 * p, 90, .09, .18 * v); for (let i = 0; i < 3; i++) s.tone('triangle', rand(500, 900) * p, 260, .04, .14 * v, .05 + i * .04); },
    crack: (s, v) => s.noise(.12, 'bandpass', 1900, 600, .3 * v, 2),
    clang: (s, v) => { [840, 1270, 2140].forEach(f => s.tone('square', f, f * .97, .24, .1 * v)); },
    tele: (s, v) => { s.tone('sine', 1500, 270, .22, .24 * v); s.noise(.2, 'bandpass', 3200, 700, .2 * v); },
    sonic: (s, v) => { s.noise(.5, 'lowpass', 2800, 90, .7 * v); s.tone('sine', 85, 32, .42, .6 * v); },
    rise: (s, v, p) => { s.noise(.5, 'lowpass', 280, 520, .3 * v); s.tone('sawtooth', 58 * p, 92 * p, .45, .12 * v); },
    boss: (s, v) => { [0, .24, .48].forEach((d, i) => { s.tone('sawtooth', 98 - i * 14, 49, .6, .36 * v, d); s.noise(.35, 'lowpass', 500, 80, .4 * v, 1, d); }); },
    tstop: (s, v) => { s.tone('sine', 1250, 58, .85, .44 * v); s.noise(.8, 'bandpass', 4200, 180, .3 * v); },
    ready: (s, v) => { s.tone('sine', 880, 885, .1, .14 * v); s.tone('sine', 1320, 1325, .14, .14 * v, .07); },
    ui: (s, v, p) => s.tone('triangle', 520 * p, 700 * p, .06, .16 * v),
    pick: (s, v) => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => s.tone('triangle', f, f, .3, .17 * v, i * .06)); s.noise(.5, 'highpass', 5000, 9000, .07 * v); },
    empty: (s, v) => s.tone('square', 175, 118, .09, .14 * v),
    win: (s, v) => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => s.tone('triangle', f, f, .32, .22 * v, i * .1)); },
    lose: (s, v) => { [392, 349, 311, 233].forEach((f, i) => s.tone('triangle', f, f * .98, .45, .24 * v, i * .17)); },
    count: (s, v, p) => s.tone('square', 440 * p, 440 * p, .14, .16 * v),
    pop: (s, v) => s.tone('sine', 420, 1300, .07, .3 * v),
  },
  // ---- Music: bass, arpeggio and drums that get busier as danger rises ----
  songs: {
    neon: [45, [0, 3, 7, 10, 12, 15], [0, 0, -4, -2], 124], peak: [50, [0, 2, 7, 9, 14, 16], [0, -5, -3, 2], 108], magma: [40, [0, 1, 5, 7, 12, 13], [0, 0, 1, -2], 132], toxic: [43, [0, 3, 6, 10, 12, 15], [0, 3, 0, -2], 120],
    temple: [48, [0, 4, 7, 11, 14, 16], [0, -3, 5, -5], 104], glacier: [47, [0, 3, 7, 10, 14, 15], [0, -4, 3, -2], 106], grave: [41, [0, 3, 7, 8, 12, 15], [0, -4, 1, 0], 112], sky: [50, [0, 4, 7, 9, 12, 16], [0, 5, -3, -5], 118],
    aurora: [45, [0, 4, 7, 11, 12, 19], [0, -4, 3, -2], 110], rift: [42, [0, 2, 7, 8, 12, 14], [0, -2, 3, 1], 116], canyon: [44, [0, 1, 4, 7, 12, 13], [0, 1, 0, -2], 122], factory: [43, [0, 3, 5, 7, 12, 15], [0, 0, 3, -2], 126],
  },
  music(on, theme) { this.playing = on; if (theme) this.theme = theme; if (this.ac) this.next = this.ac.currentTime + .08; this.step = 0; },
  sched() {
    if (!this.ac || !this.playing || this.ac.state !== 'running' || this.mvol <= 0) return;
    this.lp.frequency.setTargetAtTime(this.slow < .7 ? 650 : 16000, this.ac.currentTime, .08);
    if (this.next < this.ac.currentTime - .5) this.next = this.ac.currentTime + .05;
    const [root, sc, ch, bpm] = this.songs[this.theme] || this.songs.neon, sp = 60 / bpm / 4, hz = n => 440 * 2 ** ((n - 69) / 12);
    while (this.next < this.ac.currentTime + .18) {
      const d = this.next - this.ac.currentTime, i = this.step % 16, bar = (this.step >> 4) % 8, c = ch[(bar >> 1) % 4], h = this.heat, m = this.mus;
      if ([0, 3, 6, 10, 12].includes(i)) this.tone('sawtooth', hz(root + c - 12), hz(root + c - 12), sp * 1.7, .2, d, m);
      if (i % 2 === 0 || h > .5) { const n = sc[(i * 5 + bar * 3 + (i >> 2)) % sc.length]; this.tone('triangle', hz(root + c + n + 24), hz(root + c + n + 24), sp * 2.2, i % 4 ? .1 : .15, d, m); }
      if (i === 0) for (const n of [0, 2, 3]) this.tone('sine', hz(root + c + sc[n] + 12), hz(root + c + sc[n] + 12), sp * 15, .07, d, m);
      if (i % 4 === 0 && (h > .12 || bar > 3)) this.tone('sine', 145, 42, .16, .5, d, m);
      if (i % 8 === 4 && h > .25) this.noise(.13, 'bandpass', 1900, 1100, .26, .8, d, m);
      if (i % 2 === (h > .6 ? i % 2 : 1) && h > .2) this.noise(.03, 'highpass', 8000, 7000, .1, 1, d, m);
      this.next += sp; this.step++;
    }
  },
};
