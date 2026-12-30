'use strict';
// Particles and the table that turns simulation events into visuals, camera shake and sound.
const SKINS = [
  { n: 'Ember', a: '#ffd166', b: '#ff4d6d', t: '#ff8a5e' }, { n: 'Glacier', a: '#b8fff4', b: '#2f86ff', t: '#6fd3ff' }, { n: 'Slime', a: '#e6ff7a', b: '#19c37d', t: '#8df08a' },
  { n: 'Orchid', a: '#ffc2f0', b: '#9b3dff', t: '#d58bff' }, { n: 'Midnight', a: '#7f8cff', b: '#1c1f5e', t: '#7f8cff' }, { n: 'Peach', a: '#fff0c9', b: '#ff9a62', t: '#ffc79a' },
  { n: 'Cherry', a: '#ff9aa8', b: '#c9184a', t: '#ff6f86' }, { n: 'Pearl', a: '#ffffff', b: '#a9b8d6', t: '#e4ecff' },
];
const glowCache = new Map();
function glow(c) {
  let g = glowCache.get(c);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, rgba(c, 1)); r.addColorStop(.25, rgba(c, .55)); r.addColorStop(.6, rgba(c, .14)); r.addColorStop(1, rgba(c, 0)); x.fillStyle = r; x.fillRect(0, 0, 64, 64); glowCache.set(c, g);
  }
  return g;
}
const Fx = {
  ps: [], shake: 0, hit: 0, flash: 0, flashC: '#ffffff', kick: [0, 0], max: 1400, amount: 1, lite: false, cam: { x: 0, y: 0 }, me: null, splashes: [],
  clear() { this.ps.length = 0; this.shake = this.hit = this.flash = 0; this.splashes.length = 0; },
  add(k, x, y, vx, vy, life, size, c, o) {
    if (this.ps.length > this.max) return null;
    const p = { k, x, y, vx, vy, life, max: life, size, c, g: 0, dr: 1.5, rot: rand(TAU), vr: rand(-8, 8), add: k === 'glow' || k === 'line' || k === 'ring' || k === 'bolt' || k === 'beam' };
    if (o) Object.assign(p, o); this.ps.push(p); return p;
  },
  burst(x, y, n, c, sp, o = {}) {
    n = Math.ceil(n * this.amount);
    for (let i = 0; i < n; i++) { const a = o.a !== undefined ? o.a + rand(-1, 1) * (o.sp ?? .5) : rand(TAU), v = sp * rand(.25, 1); this.add(o.k || 'sq', x, y, Math.cos(a) * v, Math.sin(a) * v, rand(.3, .8) * (o.l || 1), rand(3, 9) * (o.s || 1), Array.isArray(c) ? pick(c) : c, o.p); }
  },
  ring(x, y, r, c, life = .45, w = 10) { this.add('ring', x, y, 0, 0, life, r, c, { w }); },
  light(x, y, r, c, life = .25) { this.add('glow', x, y, 0, 0, life, r, c, { dr: 0 }); },
  text(x, y, s, c, size = 22) { if (this.lite && size < 20 && this.ps.length > 160) return; this.add('text', x, y, rand(-20, 20), -120, 1, size, c, { s, dr: 2.4, add: false }); },
  bump(v, x, y) { const d = x === undefined ? 0 : hyp(x - this.cam.x, y - this.cam.y); this.shake = Math.min(1, this.shake + v * clamp(1.25 - d / 1300, 0, 1)); },
  buzz(ms) { if (!this.silent && this.vib && navigator.vibrate) navigator.vibrate(ms); },
  snd(n, x, y, v = 1, p = 1) { if (this.silent) return; const d = hyp(x - this.cam.x, y - this.cam.y); Snd.play(n, v * clamp(1.2 - d / 1250, 0, 1), p); },
  update(d) {
    const a = this.ps;
    for (let i = a.length - 1; i >= 0; i--) {
      const p = a[i]; p.life -= d;
      if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; }
      const k = Math.exp(-p.dr * d); p.vx *= k; p.vy = p.vy * k + p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.rot += p.vr * d;
    }
    this.shake = Math.max(0, this.shake - d * 1.9); this.flash = Math.max(0, this.flash - d * 3.4);
  },
  draw(c, add, v) {
    c.globalCompositeOperation = add ? 'lighter' : 'source-over';
    for (const p of this.ps) {
      if (p.add !== add) continue;
      const t = p.life / p.max, s = p.size;
      if (p.k !== 'beam' && p.k !== 'bolt' && (p.x < v.x - 300 || p.x > v.x + v.w + 300 || p.y < v.y - 300 || p.y > v.y + v.h + 300)) continue;
      switch (p.k) {
        case 'sq': { const q = s * Math.min(1, t * 1.8); c.globalAlpha = Math.min(1, t * 2); c.fillStyle = p.c; if (this.lite) { c.fillRect(p.x - q / 2, p.y - q / 2, q, q); break; } c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-q / 2, -q / 2, q, q); c.restore(); break; }
        case 'glow': c.globalAlpha = t; c.drawImage(glow(p.c), p.x - s, p.y - s, s * 2, s * 2); break;
        case 'smoke': c.globalAlpha = t * .3; c.drawImage(glow(p.c), p.x - s * (1.7 - t), p.y - s * (1.7 - t), s * 2 * (1.7 - t), s * 2 * (1.7 - t)); break;
        case 'line': { const l = hyp(p.vx, p.vy) || 1, q = Math.min(70, l * .045) * t + 2; c.globalAlpha = t; c.strokeStyle = p.c; c.lineWidth = s * .35 * t + .6; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx / l * q, p.y - p.vy / l * q); c.stroke(); break; }
        case 'ring': { const e = 1 - (t * t), r = Math.max(1, s * (.15 + .85 * e)); c.globalAlpha = t; c.strokeStyle = p.c; c.lineWidth = p.w * t + .5; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); break; }
        case 'bolt': c.globalAlpha = t; for (const [w, col] of [[11, p.c], [3, '#ffffff']]) { c.strokeStyle = col; c.lineWidth = w * t; c.beginPath(); p.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (w > 5) c.globalAlpha = t * .35; else c.globalAlpha = t; c.stroke(); } break;
        case 'beam': for (const [w, a, col] of [[3.4, .25, p.c], [1.6, .55, p.c], [.6, 1, '#ffffff']]) { c.globalAlpha = a * t; c.strokeStyle = col; c.lineWidth = s * w * t + 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x2, p.y2); c.stroke(); } break;
        case 'text': { const q = Math.round(s * (t > .85 ? 1 + (t - .85) * 4 : 1)); c.globalAlpha = Math.min(1, t * 2.4); c.font = `${q}px "Rubik Mono One", sans-serif`; c.textAlign = 'center'; if (q > 26) { c.lineWidth = q * .22; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,6,28,.75)'; c.strokeText(p.s, p.x, p.y); } else { c.fillStyle = '#120a28'; c.fillText(p.s, p.x + 1.5, p.y + 2); c.fillText(p.s, p.x - 1, p.y + 1); } c.fillStyle = p.c; c.fillText(p.s, p.x, p.y); break; }
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  },
};
const ZC = { z: ['#8ed15a', '#4f8a3c', '#b8324a'], s: ['#ffffff', '#d9d2bd', '#9d95b8'], b: ['#ffc2ec', '#ff6fcf', '#b03d9e'] };
const LIQ = { [WATER]: ['#aef0ff', '#4fc3f7'], [LAVA]: ['#ffd166', '#ff6a2b'], [ACID]: ['#e6ff7a', '#7bd83a'] };
// Event handlers: (x, y, a, b, c)
const FXH = {
  sling(x, y, ax, ay, ov) {
    const a = Math.atan2(-ay, -ax), c = ov >= 2 ? '#ff5dcf' : ov ? '#ffd166' : '#ffffff';
    Fx.burst(x, y, 12 + ov * 14, c, 620 + ov * 450, { k: 'line', a, sp: .55, l: .7 }); Fx.burst(x, y, 6 + ov * 5, c, 260, { a, sp: .8, k: 'smoke', s: 5 });
    Fx.ring(x, y, 70 + ov * 70, c, .32, 7); if (ov) { Fx.light(x, y, 170 + ov * 70, c); Fx.bump(.3 + ov * .16, x, y); } Fx.snd(ov ? 'mega' : 'sling', x, y, .85);
  },
  dash(x, y, ax, ay) { for (let i = 0; i < 3; i++) Fx.ring(x + ax * i * 34, y + ay * i * 34, 60 - i * 12, '#8fe9ff', .3 + i * .05, 6); Fx.snd('tele', x, y, .6, 1.4); },
  full(x, y, l) { Fx.ring(x, y, 78, l > 1 ? '#ff5dcf' : '#ffd166', .3, 8); Fx.burst(x, y, 10, l > 1 ? '#ff5dcf' : '#ffd166', 260, { k: 'line' }); Fx.snd('full', x, y, .8, l > 1 ? 1.35 : 1); },
  empty(x, y) { Fx.snd('empty', x, y, .6); Fx.burst(x, y, 4, '#8a90b8', 120); },
  bounce(x, y, nx, ny, sp) { const a = Math.atan2(ny, nx), k = clamp(sp / 980, .25, 1.4); Fx.burst(x, y, 10 * k, ['#ffffff', '#ffe9b8'], 460 * k, { a, sp: 1.1, k: 'line' }); Fx.burst(x, y, 5 * k, '#e6e9ff', 240, { a, sp: 1.2, s: .7, p: { g: 700 } }); Fx.ring(x, y, 40 * k + 12, '#ffffff', .22, 5); Fx.bump(.09 * k, x, y); Fx.snd('bounce', x, y, .5 * k + .2, .8 + k * .3); },
  land(x, y, sp) { const k = clamp(sp / 1050, .3, 1.5); for (const s of [0, Math.PI]) Fx.burst(x, y, 6 * k, '#e8e4f5', 330 * k, { a: s, sp: .35, k: 'smoke', s: 4 }); Fx.burst(x, y, 5 * k, '#ffffff', 300 * k, { a: -Math.PI / 2, sp: 1, s: .6, p: { g: 1200 } }); Fx.bump(.12 * k, x, y); Fx.snd('land', x, y, .55 * k); },
  ram(x, y, nx, ny, sp) { const k = clamp(sp / 900, .4, 2); Fx.burst(x, y, 14 * k, ['#ffffff', '#ffe08a'], 800 * k, { k: 'line', a: Math.atan2(ny, nx), sp: 1.2 }); Fx.light(x, y, 90 * k, '#fff1c9', .16); Fx.ring(x, y, 74 * k, '#ffffff', .24, 9); Fx.bump(.24 * k, x, y); if (sp > 450) Fx.hit = Math.max(Fx.hit, .024 * k); Fx.snd('ram', x, y, .55 + .3 * k, 1.2 - k * .2); },
  hit(x, y, n, crit) { Fx.text(x + rand(-14, 14), y - 8, n + (crit ? '!' : ''), crit ? '#ffd166' : '#ffffff', clamp(13 + n * .16, 13, 32) * (crit ? 1.35 : 1)); },
  pts(x, y, n, combo) { if (combo > 1) Fx.text(x, y - 22, combo + ' combo', combo > 9 ? '#ff5dcf' : '#ffb52e', 13 + Math.min(12, combo * .7)); },
  text(x, y, s, c) { Fx.text(x, y, String(s).slice(0, 40), c, 19); },
  heal(x, y, n) { if (n >= 4) Fx.text(x, y - 34, '+' + n, '#7dffa8', 17); for (let i = 0; i < Math.min(8, 2 + n / 3); i++) Fx.add('glow', x + rand(-22, 22), y + rand(-10, 20), 0, rand(-120, -50), .7, rand(8, 16), '#7dffa8'); },
  die(x, y, t, vx, vy) {
    const D = ENEMY[t] || ENEMY.walker, c = t === 'frosty' ? ['#d6fbff', '#7fd4f5', '#3d84c0'] : t === 'mage' ? ['#d79bff', '#ffffff', '#6a3bb0'] : FOEC[t] || ZC[D.fam], big = D.s / 20;
    for (let i = 0; i < 18 * big * Fx.amount; i++) Fx.add('sq', x + rand(-D.s, D.s), y + rand(-D.s, D.s), vx * .35 + rand(-420, 420), vy * .3 + rand(-560, 140), rand(.6, 1.3), rand(5, 13) * Math.sqrt(big), pick(c), { g: 1500, dr: .7 });
    Fx.light(x, y, 90 * big, c[0], .3); Fx.ring(x, y, 80 * big, c[0], .34, 8); Fx.bump(.13 * big, x, y); Fx.hit = Math.max(Fx.hit, D.boss ? .2 : .02); Fx.snd('die', x, y, .75, D.s < 20 ? 1.4 : 21 / D.s + .2);
  },
  bones(x, y) { Fx.burst(x, y, 8, ZC.s, 340, { p: { g: 1400 } }); Fx.snd('bones', x, y, .8); },
  reform(x, y) { Fx.ring(x, y, 60, '#ffffff', .4, 5); Fx.burst(x, y, 8, '#d79bff', 200, { k: 'line' }); Fx.snd('reform', x, y, .7); },
  rise(x, y, f) { if (f === 'p') { Fx.ring(x, y, 60, '#fff1a8', .5, 5); return; } Fx.burst(x, y, 12, f === 'z' ? ['#5b4a3a', '#7a6a4a', '#8ed15a'] : f === 'b' ? ['#ff9adf', '#b9a2ff', '#ffffff'] : f === 'm' ? ['#ffb52e', '#c9d4e8', '#5f6f92'] : ['#9d95b8', '#ffffff', '#5b4a6a'], 340, { a: -Math.PI / 2, sp: .7, p: { g: 1300 } }); Fx.snd('rise', x, y, .4); },
  boom(x, y, r, c) {
    Fx.light(x, y, r * 1.5, c, .32); Fx.light(x, y, r * .8, '#ffffff', .14); Fx.ring(x, y, r, '#ffffff', .3, 14); Fx.ring(x, y, r * 1.2, c, .45, 9);
    Fx.burst(x, y, 10 + r * .07, [c, '#ffffff', '#ffe9b8'], r * 5.5, { k: 'line', l: .8 }); Fx.burst(x, y, 6 + r * .04, c, r * 3, { p: { g: 900 } }); Fx.burst(x, y, 6, '#564a6a', r * 1.3, { k: 'smoke', s: r * .09, l: 1.5 });
    Fx.bump(r / 520, x, y); Fx.snd('boom', x, y, clamp(r / 260, .35, 1), clamp(190 / r, .6, 1.6)); if (r > 300) Fx.flash = Math.max(Fx.flash, .35);
  },
  ring(x, y, r, c) { Fx.ring(x, y, r, c, .45, 14); Fx.ring(x, y, r * .7, c, .35, 7); Fx.light(x, y, r * .8, c, .22); Fx.snd('land', x, y, .7); },
  frost(x, y, r) { Fx.ring(x, y, r, '#c9f6ff', .5, 16); Fx.light(x, y, r, '#7fd4f5', .4); for (let i = 0; i < 26 * Fx.amount; i++) { const a = rand(TAU), q = rand(r); Fx.add('sq', x + Math.cos(a) * q * .3, y + Math.sin(a) * q * .3, Math.cos(a) * r * 2.4, Math.sin(a) * r * 2.4, rand(.4, .9), rand(4, 9), pick(['#ffffff', '#c9f6ff', '#8fdcff']), { dr: 3.4 }); } Fx.snd('ice', x, y, 1); },
  ice(x, y, s) { Fx.burst(x, y, 6, ['#ffffff', '#bfefff'], 200, { s: .8 }); Fx.snd('ice', x, y, .45); },
  shatter(x, y) { Fx.burst(x, y, 12, ['#ffffff', '#bfefff', '#7fd4f5'], 480, { p: { g: 1200 } }); Fx.light(x, y, 70, '#bfefff', .2); Fx.snd('shatter', x, y, .6); },
  zap(x, y, x2, y2) {
    const n = Math.max(3, Math.round(hyp(x2 - x, y2 - y) / 40)), pts = [], [ux, uy] = norm(x2 - x, y2 - y);
    for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? rand(-20, 20) : 0; pts.push([lerp(x, x2, t) - uy * j, lerp(y, y2, t) + ux * j]); }
    Fx.add('bolt', x, y, 0, 0, .2, 1, '#7fd8ff', { pts, dr: 0 }); Fx.light(x2, y2, 85, '#9fe8ff', .2); Fx.burst(x2, y2, 6, '#dff6ff', 420, { k: 'line' }); Fx.snd('zap', x2, y2, .6);
  },
  beam(x, y, x2, y2, w) { Fx.add('beam', x, y, 0, 0, .3, w * 1.5, '#ff8ad6', { x2, y2, dr: 0 }); Fx.light(x, y, 90, '#ffb3e6', .2); Fx.light(x2, y2, 110, '#ffb3e6', .3); Fx.burst(x2, y2, 10, '#ffd6f2', 500, { k: 'line' }); Fx.bump(.02 * w, x, y); Fx.snd('beam', x, y, .5 + w * .025); },
  tie(x, y, x2, y2, c) { Fx.add('beam', x, y, 0, 0, .24, 3, c || '#ff8ad6', { x2, y2, dr: 0 }); Fx.add('glow', x2, y2, 0, 0, .3, 26, c || '#ff8ad6'); },
  hurt(x, y, n, i) { Fx.burst(x, y, 18, ['#ff4d6d', '#ffffff'], 560, { p: { g: 900 } }); Fx.ring(x, y, 80, '#ff4d6d', .3, 9); Fx.text(x, y - 34, '-' + n, '#ff6f86', 22); Fx.bump(.36, x, y); if (i === Fx.me) { Fx.hit = Math.max(Fx.hit, .06); Fx.red = 1; Fx.buzz(35); } Fx.snd('hurt', x, y, .9); },
  burnp(x, y) { Fx.add('glow', x + rand(-15, 15), y, 0, -130, .5, 16, '#ff8a3d'); },
  sizzle(x, y) { Fx.add('smoke', x + rand(-15, 15), y - 10, 0, -90, .8, 20, '#c8ff5e'); },
  pdie(x, y, i, s) { const c = SKINS[s] || SKINS[0]; Fx.burst(x, y, 44, [c.a, c.b, '#ffffff'], 900, { s: 1.4, l: 1.5, p: { g: 900 } }); Fx.ring(x, y, 200, c.a, .6, 16); Fx.light(x, y, 260, c.a, .4); Fx.bump(.8, x, y); Fx.hit = Math.max(Fx.hit, .14); Fx.snd('boom', x, y, .9, .7); Fx.snd('hurt', x, y, 1, .6); },
  shield(x, y) { Fx.ring(x, y, 62, '#9fc2ff', .35, 9); Fx.burst(x, y, 12, '#cfe0ff', 280, { k: 'line' }); Fx.snd('shield', x, y, .8); },
  block(x, y, nx, ny) { const a = Math.atan2(ny, nx); Fx.burst(x, y, 24, ['#ffffff', '#9fc2ff'], 900, { k: 'line', a, sp: 1.2 }); Fx.ring(x, y, 120, '#9fc2ff', .4, 14); Fx.light(x, y, 150, '#bcd4ff', .25); Fx.text(x, y - 38, 'Blocked', '#bcd4ff', 17); Fx.bump(.34, x, y); Fx.hit = Math.max(Fx.hit, .05); Fx.snd('block', x, y, 1); },
  ready(x, y, i) { if (i === Fx.me) { Fx.ring(x, y, 46, '#9fc2ff', .3, 4); Fx.snd('ready', x, y, .5); } },
  cast(x, y) { Fx.ring(x, y, 90, '#ffffff', .3, 6); Fx.snd('ui', x, y, .6); },
  pad(x, y, d) { const a = d === 'u' ? -Math.PI / 2 : d === 'r' ? 0 : Math.PI; Fx.burst(x, y, 16, ['#fff1a8', '#ffd166'], 800, { k: 'line', a, sp: .4 }); Fx.ring(x, y, 70, '#ffe08a', .3, 8); Fx.snd('pad', x, y, .8); },
  portal(x, y, x2, y2, c) { for (const [a, b] of [[x, y], [x2, y2]]) { Fx.ring(a, b, 100, c, .42, 11); Fx.burst(a, b, 16, [c, '#ffffff'], 500, { k: 'line' }); Fx.light(a, b, 130, c, .3); } Fx.snd('portal', x2, y2, .85); },
  pickup(x, y, k) { const c = (POWER[k] || POWER.heart).c; Fx.burst(x, y, 22, [c, '#ffffff'], 460, { k: 'line' }); Fx.ring(x, y, 90, c, .4, 9); Fx.light(x, y, 130, c, .3); Fx.snd('pickup', x, y, .9); },
  splash(x, y, t, v) { const c = LIQ[t] || LIQ[WATER], k = clamp(v / 1000, .3, 1.5); Fx.burst(x, y, 18 * k, c, 640 * k, { a: -Math.PI / 2, sp: .75, p: { g: 1500, dr: .8 } }); if (t !== WATER) Fx.light(x, y, 90 * k, c[1], .3); Fx.splashes.push([x, y, v]); Fx.snd(t === LAVA ? 'lava' : 'splash', x, y, .6 * k); },
  crack(x, y) { Fx.burst(x, y, 5, '#d8c4b0', 150, { s: .6, p: { g: 900 } }); Fx.snd('crack', x, y, .5); },
  break(x, y) { Fx.burst(x, y, 12, ['#d8c4b0', '#a08a84', '#ffffff'], 330, { s: 1.3, p: { g: 1500 } }); Fx.burst(x, y, 3, '#8a7f90', 90, { k: 'smoke', s: 6 }); Fx.snd('land', x, y, .5); },
  // A piece of the map: chunks in the colours of the place
  rubble(x, y, n, r) {
    const th = Fx.th, c = th ? [th.tile[0], mix(th.tile[0], '#ffffff', .35), th.tile[1], th.rim] : ['#a08a84', '#ffffff'], k = Math.min(n, 12);
    for (let i = 0; i < (6 + k * 5) * Fx.amount; i++) { const a = rand(TAU), q = rand(r * .7); Fx.add('sq', x + Math.cos(a) * q, y + Math.sin(a) * q, Math.cos(a) * rand(80, 420), Math.sin(a) * rand(80, 420) - rand(60, 420), rand(.7, 1.5), rand(6, 19), pick(c), { g: 1700, dr: .5 }); }
    Fx.burst(x, y, 3 + k * .6, '#8a7f90', r * 1.6, { k: 'smoke', s: 7 + k * .5, l: 1.7 }); Fx.bump(.1 + k * .025, x, y); Fx.snd('smash', x, y, .5 + k * .045, 1.25 - k * .04);
  },
  scrap(x, y, k) { const c = [['#e8b070', '#9a5e2a', '#6a3a18'], ['#ff5d4a', '#8a1a22', '#ffffff'], ['#ff7a6a', '#c9223a', '#ffe9c2'], ['#6fd3ff', '#ffffff', '#1f5a9a'], ['#a5e63d', '#3f7a22', '#e6ff7a'], ['#ffb06a', '#8fa3c9', '#ffffff'], ['#ffffff', '#8a96b8', '#ffb52e'], ['#ffd166', '#d9a52e', '#8a96b8']][k] || ['#ffffff']; Fx.burst(x, y, 20, c, 560, { s: 1.5, l: 1.5, p: { g: 1500 } }); Fx.ring(x, y, 62, c[0], .25, 7); Fx.bump(.12, x, y); Fx.snd('crate', x, y, .8, k === 7 ? .6 : 1); },
  fuse(x, y) { Fx.ring(x, y, 90, '#ff4d4d', .5, 6); Fx.burst(x, y, 12, ['#ffd166', '#ffffff'], 380, { k: 'line' }); Fx.snd('full', x, y, .8, .7); },
  wrecked(x, y) { Fx.burst(x, y, 22, ['#ffffff', '#8c96b8', '#ffd98a'], 620, { s: 1.2, l: 1.3, p: { g: 1400 } }); Fx.light(x, y, 110, '#ffd98a', .3); Fx.text(x, y - 30, 'Knocked out', '#ffd98a', 17); Fx.snd('clang', x, y, 1, .7); },
  horde(x, y, n) { Fx.bump(.5); Fx.snd('boss', Fx.cam.x, Fx.cam.y, .6, 1.4); if (Fx.onBoss) Fx.onBoss(String(n).slice(0, 40)); },
  regrow(x, y) { Fx.ring(x, y, 34, '#ffffff', .3, 3); },
  spark(x, y, c, n) { Fx.burst(x, y, n || 5, c, 320, { k: 'line', l: .6 }); },
  pop(x, y) { Fx.ring(x, y, 60, '#bfe6ff', .22, 5); Fx.burst(x, y, 9, '#e3f6ff', 320, { k: 'line' }); Fx.snd('pop', x, y, .8); },
  tele(x, y, c) { Fx.ring(x, y, 66, c, .35, 8); Fx.burst(x, y, 14, [c, '#ffffff'], 380, { k: 'line' }); Fx.light(x, y, 100, c, .25); Fx.snd('tele', x, y, .6); },
  tstop(x, y) { Fx.ring(x, y, 1400, '#ffffff', .7, 26); Fx.ring(x, y, 1000, '#9fc2ff', .6, 14); Fx.flash = .5; Fx.snd('tstop', x, y, 1); },
  sonic(x, y, ax, ay) { Fx.ring(x, y, 110, '#ffffff', .35, 10); Fx.burst(x, y, 12, '#dff6ff', 700, { k: 'line', a: Math.atan2(-ay, -ax), sp: .9 }); Fx.bump(.15, x, y); Fx.snd('sonic', x, y, .5); },
  clang(x, y) { Fx.burst(x, y, 16, ['#ffffff', '#ffe08a'], 700, { k: 'line' }); Fx.ring(x, y, 60, '#ffffff', .2, 7); Fx.bump(.2, x, y); Fx.snd('clang', x, y, .8); },
  shoot(x, y) { Fx.snd('shoot', x, y, .5); }, pew(x, y) { Fx.snd('pew', x, y, .4); },
  lunge(x, y, b) { Fx.snd('rise', x, y, b ? 1 : .5, b ? .6 : 1.5); }, swing(x, y, f) { Fx.burst(x, y, 9, '#ffffff', 500, { k: 'line', a: f > 0 ? 0 : Math.PI, sp: .9 }); Fx.snd('shoot', x, y, .6, .7); },
  boss(x, y, n) { Fx.bump(.8); Fx.ring(x, y, 420, '#ff4d6d', .9, 20); Fx.snd('boss', Fx.cam.x, Fx.cam.y, 1); if (Fx.onBoss) Fx.onBoss(n); },
  check(x, y) { Fx.text(x, y - 90, 'Checkpoint', '#7dffa8', 20); Fx.burst(x, y - 40, 26, ['#7dffa8', '#ffffff'], 500, { p: { g: 700 } }); Fx.snd('pickup', x, y, .9); },
};
function runFx(q) { for (const [n, x, y, a, b, c] of q) if (Object.hasOwn(FXH, n)) FXH[n](x, y, a, b, c); }
