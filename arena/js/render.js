'use strict';
const CH = 768; // terrain chunk size in world px
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function linG(c, x0, y0, x1, y1, ...s) { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((q, i) => g.addColorStop(s.length > 1 ? i / (s.length - 1) : 0, q)); return g; }
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// ---- Characters. Drawn around 0,0 -------------------------------------------------------
function drawFace(c, s, lx, ly, mood, blink) {
  const ex = s * .36, ey = -s * .12 + ly * s * .16, ew = s * .2, eh = s * (mood === 'charge' ? .2 : mood === 'hurt' ? .12 : .3) * (blink ? .12 : 1);
  c.fillStyle = '#ffffff';
  for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * ex + lx * s * .16, ey, ew, eh, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#170f2e';
  if (!blink) for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * ex + lx * s * .24, ey + ly * s * .08, ew * .58, Math.min(eh * .72, ew * .75), 0, 0, TAU); c.fill(); }
  c.strokeStyle = '#170f2e'; c.lineWidth = s * .1; c.lineCap = 'round'; c.beginPath();
  if (mood === 'fast') { c.fillStyle = '#170f2e'; c.ellipse(lx * s * .14, s * .42, s * .17, s * .2, 0, 0, TAU); c.fill(); }
  else if (mood === 'hurt') { c.moveTo(-s * .22, s * .48); c.quadraticCurveTo(0, s * .3, s * .22, s * .48); c.stroke(); }
  else { c.moveTo(-s * .2 + lx * s * .12, s * .38); c.quadraticCurveTo(lx * s * .12, s * (mood === 'charge' ? .38 : .56), s * .2 + lx * s * .12, s * .38); c.stroke(); }
}
function drawHero(c, s, skin, o = {}) {
  const k = SKINS[skin] || SKINS[0], r = s * .32;
  c.save(); if (o.st) { c.rotate(o.sa); c.scale(1 + o.st, 1 - o.st * .75); c.rotate(-o.sa); } if (o.sq) { c.translate(0, s * o.sq); c.scale(1 + o.sq, 1 - o.sq); }
  c.save(); c.rotate(o.rot || 0);
  c.fillStyle = linG(c, -s, -s, s, s, k.a, k.b); c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, r); c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(20,8,50,.2)'; c.beginPath(); c.moveTo(-s, s); c.lineTo(s, s); c.lineTo(s, -s); c.quadraticCurveTo(s * .62, s * .62, -s, s * .72); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.roundRect(-s * .8, -s * .84, s * 1.15, s * .26, s * .13); c.fill(); c.restore();
  c.strokeStyle = rgba('#ffffff', .55); c.lineWidth = s * .07; c.beginPath(); c.roundRect(-s * .96, -s * .96, s * 1.92, s * 1.92, r * .9); c.stroke(); c.restore();
  drawFace(c, s, o.lx || 0, o.ly || 0, o.mood, o.blink); c.restore();
}
function drawZombie(c, e, t) {
  const s = e.s, f = e.face || 1, P = { walker: ['#a6d96a', '#3f7a45', '#6b4a7a'], runner: ['#d9e36a', '#7f8f2f', '#a33d4a'], brute: ['#7fb56a', '#264f3d', '#4a3a5a'], bloater: ['#d3ef7a', '#5f9a2f', '#7a5a3a'], frosty: ['#d9fbff', '#4a93cc', '#2f5a8c'], zking: ['#9adf6a', '#1f5a3f', '#7a2348'], ...ZPAL }[e.type] || ['#a6d96a', '#3f7a45', '#6b4a7a'];
  if (e.type === 'digger' && !e.face) return drawMound(c, s, t);
  const w = Math.sin(t * (e.type === 'runner' || e.type === 'thief' || e.type === 'fuse' ? 15 : 7) + e.id), tele = e.tele > 0 ? Math.min(1, e.tele * 3) : 0;
  c.rotate(w * .07 + f * (e.type === 'runner' ? .2 : .05) - f * tele * .3); if (e.type === 'bloater') { const b = 1 + Math.sin(t * 4 + e.id) * .05; c.scale(b, 2 - b); }
  // back arm
  const arm = (y, k, col) => { c.save(); c.translate(f * s * .55, y); c.rotate(f * (-.12 + w * .2 * k - tele * .9)); c.fillStyle = col; c.beginPath(); c.roundRect(f > 0 ? 0 : -s * 1.05, -s * .16, s * 1.05, s * .32, s * .1); c.fill(); c.fillStyle = P[0]; c.fillRect(f > 0 ? s * .84 : -s * 1.05, -s * .2, s * .21, s * .4); c.restore(); };
  arm(s * .02, -1, mix(P[1], '#000000', .25));
  c.fillStyle = linG(c, -s, -s, s * .6, s, P[0], P[1]); c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, e.type === 'bloater' ? s * .7 : s * .16); c.fill();
  c.save(); c.clip();
  // torn shirt
  c.fillStyle = linG(c, 0, s * .2, 0, s, P[2], mix(P[2], '#000000', .4)); c.beginPath(); c.moveTo(-s, s); c.lineTo(-s, s * .36); for (let i = 0; i <= 6; i++) c.lineTo(-s + i * s / 3, s * (i % 2 ? .52 : .34)); c.lineTo(s, s); c.fill();
  c.fillStyle = 'rgba(8,20,30,.2)'; c.fillRect(f > 0 ? -s : s * .45, -s, s * .55, s * 2);
  if (e.type === 'bloater') for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(235,255,150,.65)'; c.beginPath(); c.arc(Math.cos(i * 2.3) * s * .6, Math.sin(i * 1.7) * s * .6, s * (.12 + .05 * Math.sin(t * 5 + i)), 0, TAU); c.fill(); }
  c.restore();
  if (e.type === 'frosty') { c.fillStyle = '#ffffff'; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * s * .4 - s * .18, -s * .92); c.lineTo(i * s * .4 + s * .18, -s * .92); c.lineTo(i * s * .4, -s * (1.4 - Math.abs(i) * .12)); c.fill(); } }
  // mismatched eyes, crooked mouth
  const ey = -s * .32, col = tele ? '#ff3b3b' : e.type === 'frosty' ? '#0d3b66' : '#fff7c2';
  c.fillStyle = '#13201f'; c.beginPath(); c.arc(f * s * .02, ey, s * .27, 0, TAU); c.arc(f * s * .62, ey - s * .05, s * .2, 0, TAU); c.fill();
  c.fillStyle = e.type === 'frosty' && !tele ? '#ffffff' : col; c.beginPath(); c.arc(f * s * .06, ey, s * .15, 0, TAU); c.fill(); c.beginPath(); c.arc(f * s * .65, ey - s * .05, s * .1, 0, TAU); c.fill();
  c.fillStyle = '#2a1020'; const mh = s * (.16 + tele * .22); c.fillRect(f > 0 ? -s * .1 : -s * .75, s * .06, s * .85, mh); c.fillStyle = '#f2ecc8'; for (let i = 0; i < 3; i++) c.fillRect((f > 0 ? -s * .02 : -s * .68) + i * s * .27, s * .06, s * .13, mh * .5);
  c.strokeStyle = 'rgba(20,30,20,.6)'; c.lineWidth = s * .05; c.beginPath(); c.moveTo(-f * s * .8, -s * .75); c.lineTo(-f * s * .4, -s * .55); for (let i = 0; i < 3; i++) { c.moveTo(-f * s * (.75 - i * .13), -s * (.83 - i * .07)); c.lineTo(-f * s * (.68 - i * .13), -s * (.6 - i * .07)); } c.stroke();
  if (e.type === 'zking') { c.fillStyle = linG(c, 0, -s * 1.55, 0, -s * .9, '#fff1a8', '#e08a1e'); c.beginPath(); c.moveTo(-s * .85, -s * .92); c.lineTo(-s * .95, -s * 1.5); c.lineTo(-s * .45, -s * 1.18); c.lineTo(0, -s * 1.62); c.lineTo(s * .45, -s * 1.18); c.lineTo(s * .95, -s * 1.5); c.lineTo(s * .85, -s * .92); c.fill(); c.fillStyle = '#ff4d6d'; for (const x of [-.45, 0, .45]) { c.beginPath(); c.arc(x * s, -s * 1.05, s * .08, 0, TAU); c.fill(); } }
  zombieGear(c, e, s, f, t, tele); arm(s * .2, 1, linG(c, 0, -s * .2, 0, s * .2, P[0], P[1]));
}
function drawSkeleton(c, e, t) {
  const s = e.s, f = e.face || 1, tele = e.tele > 0, eye = e.type === 'mage' ? '#d79bff' : e.type === 'knight' ? '#ff5d5d' : tele ? '#ff5d5d' : '#7fe9ff', bone = ['#ffffff', '#cfc8b4'];
  if (e.pile) {
    const k = e.pile < .8 ? Math.sin(t * 50) * 2 : 0; c.translate(k, 0);
    c.strokeStyle = '#e8e2d0'; c.lineWidth = s * .2; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const a = hash(e.id, i) * 1 - .5, x = (i - 2) * s * .4; c.beginPath(); c.moveTo(x - Math.cos(a) * s * .35, s * .78 + Math.sin(a) * s * .3); c.lineTo(x + Math.cos(a) * s * .35, s * .78 - Math.sin(a) * s * .3); c.stroke(); }
    c.rotate(.4); c.fillStyle = linG(c, 0, 0, 0, s, ...bone); c.beginPath(); c.roundRect(-s * .5, -s * .05, s, s * .75, s * .15); c.fill(); c.fillStyle = '#1b1430'; c.fillRect(-s * .3, s * .15, s * .22, s * .24); c.fillRect(s * .08, s * .15, s * .22, s * .24); c.fillStyle = eye; c.globalAlpha *= .5 + .5 * Math.sin(t * 8); c.fillRect(-s * .23, s * .22, s * .1, s * .1); c.fillRect(s * .14, s * .22, s * .1, s * .1); return;
  }
  if (e.type === 'roller') return drawRoller(c, e, t);
  const bob = Math.sin(t * 6 + e.id) * s * .04, fly = e.type === 'mage' || e.type === 'colossus'; if (fly) c.translate(0, Math.sin(t * 2.4 + e.id) * 6);
  // Hollow ribcage frame: skeletons are squares you can see through
  if (e.type === 'mage') { c.fillStyle = linG(c, 0, -s, 0, s * 1.5, '#7a4fd0', '#2a1658'); c.beginPath(); c.moveTo(-s, -s * .2); c.quadraticCurveTo(-s * 1.05, -s * 1.35, 0, -s * 1.4); c.quadraticCurveTo(s * 1.05, -s * 1.35, s, -s * .2); c.lineTo(s * .9, s); for (let i = 0; i <= 6; i++) c.lineTo(s * .9 - i * s * .3, s * (i % 2 ? .86 : 1.25) + Math.sin(t * 5 + i) * 3); c.fill(); }
  else {
    c.strokeStyle = linG(c, 0, 0, 0, s, '#f4efe0', '#a79fb0'); c.lineWidth = s * .15; c.lineCap = 'round'; c.strokeRect(-s * .74, s * .12, s * 1.48, s * .8); c.beginPath(); c.moveTo(0, s * .1); c.lineTo(0, s * .9); for (let i = 0; i < 2; i++) { c.moveTo(-s * .7, s * (.38 + i * .27)); c.lineTo(s * .7, s * (.38 + i * .27)); } c.stroke();
    if (e.type === 'colossus') { c.globalCompositeOperation = 'lighter'; const g = s * (.7 + .12 * Math.sin(t * 6)); c.drawImage(glow(tele ? '#ff5d5d' : '#7fe9ff'), -g, s * .5 - g, g * 2, g * 2); c.globalCompositeOperation = 'source-over'; for (const k of [-1, 1]) { c.save(); c.translate(k * s * 1.55, s * .2 + Math.sin(t * 3 + k) * 14); c.rotate(k * .2 + (tele ? k * -.6 : 0)); c.fillStyle = linG(c, 0, -s * .3, 0, s * .5, ...bone); for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-s * .34 + i * s * .18, -s * .1, s * .13, s * .6, s * .05); c.fill(); } c.beginPath(); c.roundRect(-s * .36, -s * .34, s * .72, s * .4, s * .1); c.fill(); c.restore(); } }
  }
  // Skull
  c.save(); c.translate(0, bob - s * .38); c.fillStyle = linG(c, 0, -s * .65, 0, s * .5, ...bone); c.beginPath(); c.roundRect(-s * .82, -s * .64, s * 1.64, s * 1.0, s * .2); c.fill(); c.beginPath(); c.roundRect(-s * .52, s * .2, s * 1.04, s * .32, s * .06); c.fill();
  c.fillStyle = 'rgba(80,60,110,.18)'; c.fillRect(f > 0 ? -s * .82 : s * .4, -s * .5, s * .42, s * .8);
  c.fillStyle = '#1b1430'; for (const k of [-.38, .4]) { c.beginPath(); c.roundRect((k + f * .08) * s - s * .22, -s * .3, s * .44, s * .42, s * .1); c.fill(); } c.beginPath(); c.moveTo(f * s * .1, s * .1); c.lineTo(f * s * .1 - s * .07, s * .2); c.lineTo(f * s * .1 + s * .07, s * .2); c.fill();
  c.fillStyle = eye; for (const k of [-.38, .4]) { const q = s * (tele ? .16 : .1); c.fillRect((k + f * .16) * s - q / 2 * 1.3, -s * .13 - q / 2, q * 1.3, q * 1.3); }
  c.strokeStyle = '#8d86a0'; c.lineWidth = s * .05; c.beginPath(); for (let i = -1; i < 3; i++) { c.moveTo((i - .5) * s * .24, s * .26); c.lineTo((i - .5) * s * .24, s * .48); } c.moveTo(-f * s * .5, -s * .62); c.lineTo(-f * s * .4, -s * .4); c.lineTo(-f * s * .56, -s * .3); c.stroke();
  if (e.type === 'knight') { c.fillStyle = linG(c, 0, -s, 0, 0, '#dfe7f5', '#66749a'); c.beginPath(); c.moveTo(-s * .92, -s * .28); c.lineTo(-s * .92, -s * .6); c.quadraticCurveTo(0, -s * 1.15, s * .92, -s * .6); c.lineTo(s * .92, -s * .28); c.fill(); c.fillStyle = '#e0364f'; c.beginPath(); c.moveTo(0, -s * .85); c.quadraticCurveTo(-f * s * .5, -s * 1.7, -f * s * 1.1, -s * 1.1); c.quadraticCurveTo(-f * s * .5, -s * 1.15, 0, -s * .78); c.fill(); }
  if (e.type === 'bomber') { c.fillStyle = linG(c, 0, -s, 0, -s * .3, '#e0533f', '#7a1f2f'); c.beginPath(); c.roundRect(-s * .9, -s * .74, s * 1.8, s * .34, s * .1); c.fill(); c.beginPath(); c.moveTo(-f * s * .8, -s * .6); c.lineTo(-f * s * 1.35, -s * (.6 + .1 * Math.sin(t * 9))); c.lineTo(-f * s * 1.2, -s * .3); c.fill(); }
  if (e.type === 'archer') { c.fillStyle = '#4f8a5a'; c.beginPath(); c.moveTo(-s * .9, -s * .4); c.quadraticCurveTo(0, -s * 1.05, s * .9, -s * .4); c.lineTo(-f * s * 1.25, -s * .85); c.fill(); }
  if (e.type === 'colossus') { c.fillStyle = linG(c, 0, -s * 1.4, 0, -s * .5, '#ffffff', '#b5abc6'); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * s * .5, -s * .55); c.quadraticCurveTo(k * s * 1.25, -s * .7, k * s * 1.1, -s * 1.4); c.quadraticCurveTo(k * s * .75, -s * .95, k * s * .2, -s * .6); c.fill(); } }
  c.restore();
  skeletonGear(c, e, s, f, t, tele);
  if (e.type === 'archer') { c.save(); c.translate(f * s * .95, s * .1); c.strokeStyle = '#b8783f'; c.lineWidth = s * .14; c.beginPath(); c.arc(-f * s * .3, 0, s * .75, f > 0 ? -1.1 : Math.PI - 1.1, f > 0 ? 1.1 : Math.PI + 1.1); c.stroke(); const pull = tele ? -f * s * .5 : 0; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -s * .66); c.lineTo(pull, 0); c.lineTo(0, s * .66); c.stroke(); if (tele) { c.strokeStyle = '#ffe9b8'; c.lineWidth = s * .1; c.beginPath(); c.moveTo(pull, 0); c.lineTo(pull + f * s * 1.2, 0); c.stroke(); } c.restore(); }
  if (e.type === 'bomber') { c.save(); c.translate(f * s * .85, s * .25 - (tele ? s * .7 : 0)); drawBomb(c, s * .42, t); c.restore(); }
  if (e.type === 'knight') { c.save(); c.translate(f * s * 1.02, s * .1); c.rotate(tele ? -f * 1 : 0); c.fillStyle = linG(c, 0, -s, 0, s, '#8fb4ff', '#2b3f8c'); c.beginPath(); c.moveTo(-s * .22, -s * .85); c.lineTo(s * .22, -s * .85); c.lineTo(s * .22, s * .4); c.lineTo(0, s * .95); c.lineTo(-s * .22, s * .4); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = s * .08; c.stroke(); c.restore(); c.save(); c.translate(-f * s * .7, s * .1); c.rotate(-f * (tele ? 1.6 : .5)); c.fillStyle = linG(c, 0, -s * 1.6, 0, 0, '#ffffff', '#93a0c0'); c.fillRect(-s * .09, -s * 1.5, s * .18, s * 1.4); c.fillStyle = '#c98a3a'; c.fillRect(-s * .28, -s * .18, s * .56, s * .13); c.restore(); }
  if (e.type === 'mage') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = t * 2.6 + i / 3 * TAU, q = s * (tele ? .75 : .42); c.drawImage(glow('#c06bff'), Math.cos(a) * s * 1.5 - q, Math.sin(a) * s * .5 - q, q * 2, q * 2); } c.globalCompositeOperation = 'source-over'; }
}
function drawBomb(c, r, t) { c.fillStyle = linG(c, -r, -r, r, r, '#6b6f94', '#14142b'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = '#c9a06a'; c.lineWidth = r * .2; c.beginPath(); c.moveTo(r * .5, -r * .8); c.quadraticCurveTo(r * .9, -r * 1.4, r * 1.3, -r * 1.2); c.stroke(); c.globalCompositeOperation = 'lighter'; const g = r * (.8 + .3 * Math.sin(t * 40)); c.drawImage(glow('#ffb52e'), r * 1.3 - g, -r * 1.2 - g, g * 2, g * 2); c.globalCompositeOperation = 'source-over'; }

class Renderer {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.q = 1.5; this.cam = { x: 0, y: 0, z: 1 }; this.vis = new Map(); this.t = 0; this.resize(); this.vw = 1600; this.vh = 900; }
  resize() {
    const d = Math.min(window.devicePixelRatio || 1, this.q); this.W = this.cv.clientWidth || innerWidth; this.H = this.cv.clientHeight || innerHeight;
    this.dpr = d; this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d); const small = Math.min(this.W, this.H) < 560; this.small = small; // phones: never let the square get too tiny to follow
    this.base = Math.max(Math.sqrt(this.W * this.H / (1640 * 922)) * (small && this.W > this.H ? 1.1 : 1), small ? .45 : 0); this.vig = null; this.bk = null;
  }
  setWorld(w) { this.w = w; w.dirty.clear(); this.th = Fx.th = THEMES[w.map.theme]; this.chunks = new Map(); this.vis.clear(); this.layers = this.makeLayers(this.th, w.map.theme); this.bk = null; this.sprites = new Map(); this.lead = [0, 0]; this.job = null; this.pools = w.map.pools.map(p => { const n = Math.max(2, Math.ceil(p.w / 14) + 1); return { ...p, n, sh: new Float32Array(n), sv: new Float32Array(n) }; }); this.snow = []; for (let i = 0; i < 130; i++) this.snow.push([rand(), rand(), rand(.3, 1), rand(TAU)]); const f = w.players[Fx.me || 0] || w.players[0]; if (f) { this.cam.x = f.x; this.cam.y = f.y; } }

  // ---- backdrop ----
  makeLayers(th, seedName) {
    const r = rng(seedName.length * 977 + seedName.charCodeAt(0) * 31), W = 1800, H = 760, out = [];
    [[th.far, .08, .62], [mix(th.far, th.near, .5), .18, .8], [th.near, .32, 1]].forEach(([col, par, k], li) => {
      const cv = mkCanvas(W, H), c = cv.getContext('2d'), haze = th.sky[Math.min(3, 2 + (li === 0 ? 1 : 0))], top = mix(col, th.sky[1], .12);
      const fill = (y0) => linG(c, 0, y0, 0, H, top, mix(col, haze, .3 - li * .1));
      const wrap = (x, w, f) => { f(x); if (x + w > W) f(x - W); if (x < 0) f(x + W); };
      const sil = th.sil;
      if (sil === 'mountain' || sil === 'mesa') {
        const n = 7 - li, hs = Array.from({ length: n }, () => (.35 + r() * .6) * H * .72 * k);
        for (let i = 0; i < n; i++) { const w = W / n * (1.5 + r() * .5), x = i * W / n - w * .2, h = hs[i], y = H - h; wrap(x, w, X => {
          c.fillStyle = fill(y); c.beginPath(); c.moveTo(X, H);
          if (sil === 'mesa') { c.lineTo(X + w * .16, y + h * .3); c.lineTo(X + w * .22, y); c.lineTo(X + w * .74, y + 6); c.lineTo(X + w * .82, y + h * .34); } else { c.quadraticCurveTo(X + w * .3, y + h * .45, X + w * .46, y); c.quadraticCurveTo(X + w * .66, y + h * .4, X + w, H); }
          c.lineTo(X + w, H); c.fill();
          if (sil === 'mountain') { c.fillStyle = rgba(mix(col, '#0a0a22', .5), .28); c.beginPath(); c.moveTo(X + w * .46, y); c.quadraticCurveTo(X + w * .66, y + h * .4, X + w, H); c.lineTo(X + w * .5, H); c.quadraticCurveTo(X + w * .58, y + h * .5, X + w * .46, y); c.fill(); if (th.snow) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(X + w * .46, y); c.lineTo(X + w * .375, y + h * .2); c.lineTo(X + w * .42, y + h * .16); c.lineTo(X + w * .455, y + h * .25); c.lineTo(X + w * .5, y + h * .15); c.lineTo(X + w * .545, y + h * .2); c.fill(); } }
          else { c.fillStyle = rgba(mix(col, '#200018', .5), .22); for (let j = 0; j < 4; j++) c.fillRect(X + w * .2, y + h * (.12 + j * .14), w * .57, h * .035); }
        }); }
      } else if (sil === 'city' || sil === 'factory' || sil === 'castle' || sil === 'graves' || sil === 'pillars') {
        let x = 0; while (x < W) {
          const w = (sil === 'graves' ? 46 : 90) + r() * (sil === 'castle' ? 150 : 90), h = (sil === 'graves' ? .1 + r() * .2 : .25 + r() * .55) * H * k, y = H - h, kind = r(), lit = r();
          wrap(x, w, X => {
            c.fillStyle = fill(y);
            if (sil === 'pillars') { c.fillRect(X, y, w * .5, h); c.fillRect(X - 14, y, w * .5 + 28, 26); if (kind > .45) { c.beginPath(); c.moveTo(X + w * .25, y); c.quadraticCurveTo(X + w * .8, y - 90, X + w * 1.4, y); c.lineTo(X + w * 1.4, y + 34); c.quadraticCurveTo(X + w * .8, y - 44, X + w * .25, y + 34); c.fill(); } c.fillStyle = 'rgba(255,255,255,.06)'; for (let j = 0; j < 3; j++) c.fillRect(X + 8 + j * w * .15, y + 30, 6, h); }
            else if (sil === 'graves') { if (kind < .4) { c.beginPath(); c.roundRect(X, y, w * .62, h, [w * .3, w * .3, 0, 0]); c.fill(); } else if (kind < .65) { c.fillRect(X + w * .24, y, w * .14, h); c.fillRect(X, y + h * .22, w * .62, w * .14); } else { c.strokeStyle = c.fillStyle; c.lineWidth = 12 * k; c.beginPath(); c.moveTo(X + w * .3, H); const hh = h * 2.4; c.quadraticCurveTo(X + w * .2, H - hh * .6, X + w * .4, H - hh); c.moveTo(X + w * .27, H - hh * .5); c.quadraticCurveTo(X + w * .8, H - hh * .7, X + w * .95, H - hh * .95); c.moveTo(X + w * .3, H - hh * .65); c.quadraticCurveTo(X - w * .2, H - hh * .75, X - w * .3, H - hh); c.stroke(); } }
            else {
              c.fillRect(X, y, w * .94, h);
              if (sil === 'castle') { for (let j = 0; j < 5; j++) c.fillRect(X + j * w * .2, y - 20, w * .12, 22); if (kind > .5) { c.beginPath(); c.moveTo(X + w * .2, y - 18); c.lineTo(X + w * .47, y - 170 * k); c.lineTo(X + w * .74, y - 18); c.fill(); if (th.snow) { c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(X + w * .47, y - 170 * k); c.lineTo(X + w * .38, y - 118 * k); c.lineTo(X + w * .56, y - 118 * k); c.fill(); } } }
              if (sil === 'factory') { if (kind > .4) { c.beginPath(); c.moveTo(X + w * .2, y); c.lineTo(X + w * .27, y - 130 * k); c.lineTo(X + w * .5, y - 130 * k); c.lineTo(X + w * .57, y); c.fill(); } else { c.beginPath(); for (let j = 0; j < 3; j++) { c.moveTo(X + j * w * .31, y); c.lineTo(X + j * w * .31, y - 36); c.lineTo(X + (j + 1) * w * .31, y); } c.fill(); } }
              if (sil === 'city' && kind > .55) { c.fillRect(X + w * .44, y - 70 * k, 5, 72 * k); c.fillRect(X + w * .2, y - 24, w * .5, 26); }
              c.fillStyle = rgba(sil === 'city' ? ['#ffd98a', '#7df3ff', '#ff9ad8'][Math.floor(lit * 3)] : '#ffe2a0', .16 + li * .12); const st = sil === 'castle' ? 46 : 24; for (let wy = y + 20; wy < H - 30; wy += st) for (let wx = X + 12; wx < X + w - 24; wx += st * .85) if (hash(Math.floor(wx - X) + li, Math.floor(wy)) > (sil === 'city' ? .56 : .84)) c.fillRect(wx, wy, sil === 'castle' ? 9 : 10, sil === 'castle' ? 20 : 12);
            }
          }); x += w * (sil === 'pillars' ? 1.9 : sil === 'graves' ? 1.5 : 1);
        }
      } else if (sil === 'crystal') {
        for (let i = 0; i < 22; i++) { const w = 50 + r() * 120, x = r() * W, h = (.2 + r() * .7) * H * k * .85, l = (r() - .5) * 130; for (const up of [0, 1]) { if (up && (li === 2 || r() < .5)) continue; const Y = up ? 0 : H, d = up ? 1 : -1, hh = up ? h * .5 : h; wrap(x, w, X => { c.fillStyle = up ? linG(c, 0, 0, 0, hh, rgba(col, 0), rgba(mix(col, haze, .1), .9), rgba(col, .6)) : fill(H - hh); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + w * .12 + l * .8, Y + d * hh * .82); c.lineTo(X + w * .5 + l, Y + d * hh); c.lineTo(X + w * .85 + l * .8, Y + d * hh * .78); c.lineTo(X + w, Y); c.fill(); c.fillStyle = up ? linG(c, 0, 0, 0, hh, 'rgba(255,255,255,0)', 'rgba(255,255,255,.1)') : 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + w * .12 + l * .8, Y + d * hh * .82); c.lineTo(X + w * .5 + l, Y + d * hh); c.lineTo(X + w * .4, Y); c.fill(); }); } }
      } else for (let i = 0; i < 11; i++) { const x = r() * W, y = H * (.25 + r() * .6), w = 130 + r() * 190 * k; wrap(x, w * 2, X => { c.fillStyle = linG(c, 0, y - w * .5, 0, y + w * .3, li < 2 ? '#ffffff' : '#f2faff', rgba(col, .35)); c.beginPath(); for (const [a, b, q] of [[0, 0, .38], [.42, -.17, .48], [.9, -.06, .4], [1.22, .05, .27]]) { c.moveTo(X + a * w + q * w, y + b * w); c.arc(X + a * w, y + b * w, q * w * .8, 0, TAU); } c.fill(); }); }
      out.push({ cv, par });
    });
    return out;
  }
  // A small picture drawn once and stretched over the screen: far cheaper than a new full-screen gradient each frame
  veil(name, col, r0, r1) {
    const L = this.veils || (this.veils = {}), W = this.W, H = this.H, k = W + 'x' + H; let v = L[name]; if (!v || v.k !== k) { v = L[name] = mkCanvas(Math.ceil(W / 6), Math.ceil(H / 6)); v.k = k; const c = v.getContext('2d'); c.scale(1 / 6, 1 / 6); const g = c.createRadialGradient(W / 2, H / 2, r0, W / 2, H / 2, r1); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 1)); c.fillStyle = g; c.fillRect(0, 0, W + 6, H + 6); } return v;
  }
  sprite(k, w, h, f) { let s = this.sprites.get(k); if (!s) { s = mkCanvas(w * 2, h * 2); const c = s.getContext('2d'); c.scale(2, 2); f(c); this.sprites.set(k, s); } return s; }
  // Phones: the distant scenery is painted at one pixel per point, then laid down in a single step
  backdrop(c, d) {
    if (!TOUCH) return this.drawBack(c, this.W, this.H, d); let b = this.bk; const W = Math.ceil(this.W), H = Math.ceil(this.H);
    if (!b) { b = this.bk = mkCanvas(W, H); b.c = b.getContext('2d', { alpha: false }); this.layers.forEach(l => { const k = H / 880 * 1.05, s = mkCanvas(Math.ceil(l.cv.width * k), Math.ceil(l.cv.height * k)), x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(l.cv, 0, 0, s.width, s.height); l.sm = s; }); }
    this.drawBack(b.c, W, H, d); b.c.globalAlpha = .5; b.c.drawImage(this.veil('dark', '#08031c', Math.min(W, H) * .45, hyp(W, H) * .56), 0, 0, W, H); b.c.globalAlpha = 1; c.drawImage(b, 0, 0, this.W, this.H);
  }
  drawBack(c, W, H, d) {
    const th = this.th, cam = this.cam, w = this.w, fy = clamp(cam.y / w.ph, 0, 1);
    const g = c.createLinearGradient(0, -H * .25 * fy, 0, H * (1.3 - .25 * fy)); th.sky.forEach((s, i) => g.addColorStop([0, .34, .7, 1][i], s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const sx = W * .72 - cam.x * .02, sy = H * .3 - (cam.y - w.ph / 2) * .05; c.globalCompositeOperation = 'lighter';
    const R = H * .62; c.globalAlpha = .42; c.drawImage(glow(th.sky[3]), sx - R, sy - R, R * 2, R * 2); c.globalAlpha = 1;
    if (th.aurora || w.map.theme === 'glacier') {
      // Painted small and scaled up, so the curtains blend smoothly
      const A = this.aur || (this.aur = mkCanvas(72, 64)), a2 = A.getContext('2d'), due = !(this.t - this.aurT < .07 && this.t >= this.aurT); if (due) { this.aurT = this.t; a2.globalCompositeOperation = 'source-over'; a2.clearRect(0, 0, 72, 64); a2.globalCompositeOperation = 'lighter'; } // it drifts slowly, so 14 repaints a second are plenty
      if (due) for (let b = 0; b < 3; b++) for (let x = 0; x < 72; x++) { const i = x * .36, y = 8 + b * 6 + Math.sin(i * .32 + this.t * .35 + b * 2) * 5 + Math.sin(i * .11 - this.t * .2) * 5, h = 22 + 9 * Math.sin(i * .5 + this.t * .7 + b), a = (.24 + .15 * Math.sin(i * .9 + this.t * 1.1 + b * 3)) * (th.aurora ? 1.3 : .6), q = a2.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, rgba(['#5dffc0', '#6fb7ff', '#d77bff'][b], 0)); q.addColorStop(.7, rgba(['#5dffc0', '#6fb7ff', '#d77bff'][b], a)); q.addColorStop(1, rgba('#5dffc0', 0)); a2.fillStyle = q; a2.fillRect(x, y, 1, h); }
      c.drawImage(A, 0, 0, W, H);
    }
    if (['stars', 'fog'].includes(th.weather) || th.aurora || w.map.theme === 'peak' || w.map.theme === 'glacier') { c.fillStyle = '#ffffff'; const L = this.stars || (this.stars = Array.from({ length: 90 }, (_, i) => [1, 2, 3, 4, 5].map(k => hash(i, k)))); for (let i = 0, n = Fx.lite ? 45 : 90; i < n; i++) { const h = L[i], x = (h[0] * W * 1.2 - cam.x * .015 * (1 + h[3])) % W, y = h[1] * H * .75; c.globalAlpha = .25 + .5 * Math.abs(Math.sin(this.t * (.4 + h[2]) + i)); const s = h[4] * 2 + 1; c.fillRect((x + W) % W, y, s, s); } c.globalAlpha = 1; }
    c.globalCompositeOperation = 'source-over';
    const mr = H * .085; if (th.sil !== 'crystal') { c.fillStyle = linG(c, sx - mr, sy - mr, sx + mr, sy + mr, '#ffffff', mix(th.sky[3], '#ffffff', .35)); c.beginPath(); c.arc(sx, sy, mr, 0, TAU); c.fill(); if (th.moon || th.aurora) { c.fillStyle = 'rgba(90,80,140,.22)'; for (const [a, b, q] of [[-.3, -.2, .24], [.25, .3, .3], [.35, -.35, .15]]) { c.beginPath(); c.arc(sx + a * mr, sy + b * mr, q * mr, 0, TAU); c.fill(); } } }
    this.layers.forEach((l, i) => { const k = H / 880 * 1.05, lw = l.cv.width * k, lh = l.cv.height * k, y = H - lh + (w.ph - cam.y - H * .5) * l.par * .32 + H * (.1 - i * .015); let x = -((cam.x * l.par * k) % lw); if (x > 0) x -= lw; for (; x < W; x += lw) c.drawImage(TOUCH && l.sm || l.cv, x, y, lw + 1, lh); });
  }

  // ---- terrain ----
  chunk(cx, cy) {
    const key = cx + ',' + cy; let k = this.chunks.get(key);
    if (k) { this.chunks.delete(key); this.chunks.set(key, k); return k; }
    const j = this.job && this.job.key === key ? this.job.it : this.paint(cx, cy); if (this.job && this.job.key === key) this.job = null; while (!j.next().done); return this.chunks.get(key);
  }
  // Paint terrain that is about to scroll into view a little at a time, so it never costs a visible hitch
  pre(v, ms) {
    const w = this.w, end = performance.now() + ms, X = Math.ceil(w.pw / CH), Y = Math.ceil(w.ph / CH);
    do {
      if (!this.job) { const mx = (v.x + v.w / 2) / CH - .5, my = (v.y + v.h / 2) / CH - .5; let b = 2.9 + v.w / CH / 2, at = null; for (let y = Math.max(0, Math.floor(my - 3)); y <= Math.min(Y - 1, my + 3); y++) for (let x = Math.max(0, Math.floor(mx - 4)); x <= Math.min(X - 1, mx + 4); x++) { const q = Math.max(Math.abs(x - mx), Math.abs(y - my)); if (q < b && !this.chunks.has(x + ',' + y)) { b = q; at = [x, y]; } } if (!at) return; this.job = { key: at.join(','), it: this.paint(...at) }; }
      if (this.job.it.next().done) this.job = null;
    } while (performance.now() < end);
  }
  * paint(cx, cy) {
    const key = cx + ',' + cy; if (this.chunks.size > 40) this.chunks.delete(this.chunks.keys().next().value);
    const n = CH / T, k = mkCanvas(CH, CH), c = k.getContext('2d'); k.any = false; c.translate(-cx * CH, -cy * CH);
    yield* this.blocks(c, k, cx * n - 1, cy * n - 1, cx * n + n, cy * n + n);
    if (!k.any) k.width = k.height = 1; // empty sky: nothing to keep or draw
    this.chunks.set(key, k);
  }
  // Paints the blocks from x0,y0 to x1,y1 as they are now, including what has been destroyed
  * blocks(c, k, x0, y0, x1, y1) {
    const w = this.w, m = w.map, th = this.th;
    const S = (x, y) => { if (y < 0 || x < 0 || x >= m.w) return true; if (y >= m.h) return !m.openBottom; const t = w.get(x, y); return t === SOLID || t === ICE || t === RUBBER; };
    const bg = linG(c, 0, 0, 0, m.h * T, th.tile[0], th.tile[1]), ice = linG(c, 0, 0, 0, m.h * T, '#c9f4ff', '#5fb4e6');
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (x === x0 || x === x0 + 9) yield;
      const t = w.get(x, y), X = x * T, Y = y * T; if (!t || isLiquid(t) || t === CRUMBLE || t === TICE) continue; k.any = true;
      if (t === SOLID || t === ICE || t === RUBBER) {
        const u = !S(x, y - 1), dn = !S(x, y + 1), l = !S(x - 1, y), r = !S(x + 1, y), R = 11;
        c.beginPath(); c.roundRect(X, Y, T, T, [u && l ? R : 0, u && r ? R : 0, dn && r ? R : 0, dn && l ? R : 0]); c.fillStyle = t === ICE ? ice : t === RUBBER ? linG(c, X, Y, X + T, Y + T, '#ff9ad8', '#b02a8f') : bg; c.fill(); const cl = t !== SOLID || (u || dn) && (l || r); if (cl) { c.save(); c.clip(); } // only rounded corners need clipping
        let dep = 5; for (let q = 1; q < 5 && dep === 5; q++) for (const [a, b] of [[0, -q], [0, q], [-q, 0], [q, 0], [q, q], [-q, -q], [q, -q], [-q, q]]) if (!S(x + a, y + b)) { dep = q; break; }
        if (t === SOLID) {
          c.fillStyle = `rgba(6,3,20,${[0, 0, .14, .26, .36, .44][dep]})`; c.fillRect(X, Y, T, T);
          const h = hash(x, y); if (h > .66) { const q = 9 + h * 14, ox = hash(y, x) * (T - q), oy = hash(x + 3, y) * (T - q); c.fillStyle = h > .85 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.13)'; c.beginPath(); c.roundRect(X + ox, Y + oy, q, q, 3); c.fill(); }
        } else if (t === ICE) { c.fillStyle = 'rgba(255,255,255,.38)'; const o = hash(x, y) * 28; c.beginPath(); c.moveTo(X + o, Y); c.lineTo(X + o + 9, Y); c.lineTo(X + o - 13, Y + T); c.lineTo(X + o - 22, Y + T); c.fill(); c.fillStyle = 'rgba(20,70,130,.14)'; c.fillRect(X, Y + T * .6, T, T * .4); }
        else { c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(X, Y + T); c.lineTo(X + T, Y); c.lineTo(X + T, Y + 15); c.lineTo(X + 15, Y + T); c.fill(); }
        const rim = t === RUBBER ? '#ffe0f5' : t === ICE ? '#ffffff' : th.rim;
        if (u) { c.fillStyle = linG(c, 0, Y, 0, Y + 22, rgba(rim, .55), rgba(rim, 0)); c.fillRect(X, Y, T, 22); c.fillStyle = rim; c.fillRect(X, Y, T, 3.5); }
        if (l) { c.fillStyle = linG(c, X, 0, X + 13, 0, rgba(rim, .32), rgba(rim, 0)); c.fillRect(X, Y, 13, T); } if (r) { c.fillStyle = linG(c, X + T - 13, 0, X + T, 0, 'rgba(0,0,0,0)', 'rgba(5,2,20,.32)'); c.fillRect(X + T - 13, Y, 13, T); }
        if (dn) { c.fillStyle = linG(c, 0, Y + T - 16, 0, Y + T, 'rgba(0,0,0,0)', 'rgba(5,2,20,.42)'); c.fillRect(X, Y + T - 16, T, 16); }
        if (cl) c.restore();
      } else if (t === PLAT) {
        const l = w.get(x - 1, y) !== PLAT, r = w.get(x + 1, y) !== PLAT; c.fillStyle = linG(c, 0, Y, 0, Y + 15, mix(th.rim, th.tile[0], .35), th.tile[1]); c.beginPath(); c.roundRect(X, Y, T, 13, [l ? 6 : 0, r ? 6 : 0, r ? 6 : 0, l ? 6 : 0]); c.fill(); c.fillStyle = th.rim; c.fillRect(X + (l ? 4 : 0), Y, T - (l ? 4 : 0) - (r ? 4 : 0), 3); c.fillStyle = rgba(th.tile[1], .8); c.fillRect(X + 20, Y + 13, 7, 7);
      } else if (isSpike(t)) {
        c.save(); c.translate(X + T / 2, Y + T / 2); c.rotate({ [SPU]: 0, [SPD]: Math.PI, [SPR]: Math.PI / 2, [SPL]: -Math.PI / 2 }[t]);
        for (let i = 0; i < 3; i++) { const q = -T / 2 + i * 16; c.fillStyle = linG(c, q, 0, q + 16, 0, '#ffffff', '#6f7796'); c.beginPath(); c.moveTo(q, T / 2 + 1); c.lineTo(q + 8, -T * (.12 + .1 * (i % 2))); c.lineTo(q + 16, T / 2 + 1); c.fill(); c.fillStyle = 'rgba(25,12,50,.35)'; c.beginPath(); c.moveTo(q + 8, T / 2 + 1); c.lineTo(q + 8, -T * (.12 + .1 * (i % 2))); c.lineTo(q + 16, T / 2 + 1); c.fill(); c.fillStyle = '#ff5d7a'; c.beginPath(); c.moveTo(q + 6, -T * .02); c.lineTo(q + 8, -T * (.12 + .1 * (i % 2))); c.lineTo(q + 10, -T * .02); c.fill(); }
        c.restore();
      }
    }
    // Snow caps, icicles and grass
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (x === x0) yield;
      if (!S(x, y) || x < 0 || y < 0 || x >= m.w || w.get(x, y) === RUBBER) continue; const X = x * T, Y = y * T, up = w.get(x, y - 1), dnT = w.get(x, y + 1);
      if (!S(x, y - 1) && !isLiquid(up) && !isSpike(up)) {
        if (th.snow) { const l = !S(x - 1, y) || S(x - 1, y - 1), r = !S(x + 1, y) || S(x + 1, y - 1); c.fillStyle = linG(c, 0, Y - 8, 0, Y + 16, '#ffffff', '#cfe6fb'); c.beginPath(); c.moveTo(X - (l ? 4 : 0), Y + 3); c.quadraticCurveTo(X - (l ? 3 : 0), Y - 7, X + (l ? 8 : 0), Y - 7); c.lineTo(X + T - (r ? 8 : 0), Y - 7); c.quadraticCurveTo(X + T + (r ? 3 : 0), Y - 7, X + T + (r ? 4 : 0), Y + 3); for (let i = 3; i >= 0; i--) { const a = X + i * 12, q = 5 + hash(x * 4 + i, y) * 11; c.quadraticCurveTo(a + 12, Y + q, a + 6, Y + q); c.quadraticCurveTo(a, Y + q, a, Y + 4); } c.fill(); }
        else if (th.grass) { c.fillStyle = linG(c, 0, Y - 9, 0, Y + 12, mix(th.grass, '#ffffff', .35), mix(th.grass, '#0a2030', .3)); c.fillRect(X, Y - 2, T, 7); for (let i = 0; i < 7; i++) { const a = X + i * 7, q = 5 + hash(x * 7 + i, y) * 10; c.beginPath(); c.moveTo(a, Y); c.lineTo(a + 4 + hash(i, x) * 4, Y - q); c.lineTo(a + 7, Y); c.fill(); c.beginPath(); c.moveTo(a, Y + 4); c.lineTo(a + 3.5, Y + 5 + q * .7); c.lineTo(a + 7, Y + 4); c.fill(); } }
      }
      if (th.snow && !S(x, y + 1) && !dnT && hash(x, y + 9) > .45) for (let i = 0; i < 3; i++) { const q = 6 + hash(x * 3 + i, y) * 20, a = X + 5 + i * 15; c.fillStyle = linG(c, 0, Y + T, 0, Y + T + q, '#e9fbff', 'rgba(160,220,255,.35)'); c.beginPath(); c.moveTo(a, Y + T); c.lineTo(a + 4, Y + T + q); c.lineTo(a + 9, Y + T); c.fill(); }
    }
  }
  drawPools(c, v, d) {
    for (const s of Fx.splashes) for (const p of this.pools) if (p.top && s[0] > p.x - 20 && s[0] < p.x + p.w + 20 && Math.abs(s[1] - p.y) < 90) { const i = clamp(Math.round((s[0] - p.x) / p.w * (p.n - 1)), 0, p.n - 1); for (let q = -2; q < 3; q++) if (p.sv[i + q] !== undefined) p.sv[i + q] += s[2] * .34 * (1 - Math.abs(q) * .3); }
    for (const p of this.pools) {
      if (p.x > v.x + v.w || p.x + p.w < v.x || p.y > v.y + v.h || p.y + p.h < v.y - 60) continue;
      const lava = p.t === LAVA, acid = p.t === ACID, n = p.n, amp = lava ? 2.5 : 3.5, sp = lava ? 1.1 : 2;
      if (p.top) { for (let i = 0; i < n; i++) { const l = p.sh[Math.max(0, i - 1)], r = p.sh[Math.min(n - 1, i + 1)]; p.sv[i] += ((l + r - 2 * p.sh[i]) * 420 - p.sh[i] * 38) * d; p.sv[i] *= Math.exp(-(lava ? 4 : 2) * d); } for (let i = 0; i < n; i++) p.sh[i] = clamp(p.sh[i] + p.sv[i] * d, -34, 46); }
      const Y = i => p.top ? p.y + 7 + p.sh[i] + Math.sin(this.t * sp + i * .5 + p.x) * amp + Math.sin(this.t * sp * 1.7 - i * .23) * amp * .6 : p.y;
      c.beginPath(); c.moveTo(p.x, p.y + p.h); for (let i = 0; i < n; i++) c.lineTo(p.x + i / (n - 1) * p.w, Y(i)); c.lineTo(p.x + p.w, p.y + p.h); c.closePath();
      c.fillStyle = lava ? linG(c, 0, p.gy, 0, p.gb, '#ffd98a', '#ff7a2b', '#b81f1a') : acid ? linG(c, 0, p.gy, 0, p.gb, 'rgba(230,255,122,.94)', 'rgba(110,205,50,.9)', 'rgba(30,95,40,.95)') : linG(c, 0, p.gy, 0, p.gb, 'rgba(125,225,250,.55)', 'rgba(40,130,215,.62)', 'rgba(16,50,130,.78)'); c.fill();
      if (!p.top) continue;
      c.lineWidth = 4; c.strokeStyle = lava ? '#fff3c4' : acid ? '#fbffd0' : 'rgba(235,252,255,.9)'; c.beginPath(); for (let i = 0; i < n; i++) { const x = p.x + i / (n - 1) * p.w; i ? c.lineTo(x, Y(i)) : c.moveTo(x, Y(i)); } c.stroke();
      if (lava || acid) { c.globalCompositeOperation = 'lighter'; const g = linG(c, 0, p.y - 95, 0, p.y + 14, rgba(lava ? '#ff7a2b' : '#a6ff3d', 0), rgba(lava ? '#ff7a2b' : '#a6ff3d', lava ? .34 : .2)); c.fillStyle = g; c.fillRect(p.x, p.y - 95, p.w, 109); c.globalCompositeOperation = 'source-over'; if (chance(d * p.w / 170)) Fx.add('glow', rand(p.x, p.x + p.w), p.y + 6, rand(-20, 20), rand(-150, -50), rand(.6, 1.5), rand(5, 13), lava ? '#ffb45e' : '#d8ff7a', { dr: .5 }); }
      else { c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < p.w / 130; i++) { const x = p.x + (hash(i, p.x) * p.w + this.t * 14 * (i % 2 ? 1 : -1)) % p.w; if (x > p.x + 20 && x < p.x + p.w - 60) { c.beginPath(); c.moveTo(x, p.y + 14); c.lineTo(x + 26, p.y + 14); c.lineTo(x + 26 - p.h * .3, p.y + p.h); c.lineTo(x - p.h * .3, p.y + p.h); c.fill(); } } if (chance(d * p.w / 400)) Fx.add('ring', rand(p.x, p.x + p.w), p.y + p.h - 10, 0, -70, 1.6, rand(3, 7), '#dff8ff', { w: 2, dr: .2 }); }
    }
    Fx.splashes.length = 0;
  }
  drawTraps(c, v, d) {
    const w = this.w, m = w.map, th = this.th, t = this.t, see = (x, y, r = 120) => x > v.x - r && x < v.x + v.w + r && y > v.y - r && y < v.y + v.h + r;
    for (const q of m.winds) { const n = Math.ceil(q.w * q.h / 60000 * d * 60 * .25); for (let i = 0; i < n; i++) { const x = rand(q.x, q.x + q.w), y = rand(q.y, q.y + q.h); if (see(x, y) && chance(.35)) Fx.add('line', x, y, clamp(q.fx * 2, -800, 800), clamp(q.fy * .35, -900, 900), rand(.3, .7), 4, rgba('#ffffff', .5), { dr: 0 }); } }
    for (const s of m.saws) if (see(s.x, s.y, 900)) { c.strokeStyle = 'rgba(10,5,30,.4)'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x2, s.y2); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.stroke(); }
    for (const q of m.portals) { if (see(q.x, q.y)) this.portal(c, q.x, q.y, q.c); if (see(q.x2, q.y2)) this.portal(c, q.x2, q.y2, q.c); }
    for (const q of m.pads) if (see(q.x, q.y)) this.pad(c, q.x, q.y, q.dir);
    // Crumbling blocks and temporary ice
    const x0 = Math.max(0, Math.floor(v.x / T)), x1 = Math.min(w.w - 1, Math.ceil((v.x + v.w) / T)), y0 = Math.max(0, Math.floor(v.y / T)), y1 = Math.min(w.h - 1, Math.ceil((v.y + v.h) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = w.tiles[y * w.w + x]; if (k !== CRUMBLE && k !== TICE) continue; let X = x * T, Y = y * T;
      if (k === TICE) { c.drawImage(this.sprite('ti', T, T, c => { const X = 0, Y = 0; c.fillStyle = linG(c, X, Y, X + T, Y + T, 'rgba(235,253,255,.95)', 'rgba(110,190,240,.85)'); c.beginPath(); c.roundRect(X + 1, Y + 1, T - 2, T - 2, 8); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(X + 10, Y + 6); c.lineTo(X + 20, Y + 6); c.lineTo(X + 8, Y + 30); c.lineTo(X + 5, Y + 22); c.fill(); }), X, Y, T, T); continue; }
      const cr = w.crumbs.get(y * w.w + x), sh = cr && cr.st === 0; if (sh) { X += rand(-3, 3); Y += rand(-2, 3); }
      const vr = Math.floor(hash(x, y) * 5); c.drawImage(this.sprite('cr' + vr + (sh ? 1 : 0), T, T, c => { const X = 0, Y = 0;
      const a = mix(th.tile[0], '#e8b98a', .5), b = mix(th.tile[1], '#8a5a4a', .45); c.fillStyle = linG(c, 0, Y, 0, Y + T, a, b); c.beginPath(); c.roundRect(X + 1.5, Y + 1.5, T - 3, T - 3, 7); c.fill(); c.fillStyle = rgba('#fff4dc', .5); c.fillRect(X + 6, Y + 2, T - 12, 3);
      c.strokeStyle = 'rgba(30,12,40,.55)'; c.lineWidth = 2.5; c.lineJoin = 'round'; const h = vr * 2; c.beginPath(); c.moveTo(X + 10 + h, Y + 3); c.lineTo(X + 18, Y + 17 + h * .5); c.lineTo(X + 8 + h, Y + 30); c.moveTo(X + 18, Y + 17 + h * .5); c.lineTo(X + 35, Y + 24); c.lineTo(X + 31 + h * .5, Y + 44); if (sh) { c.moveTo(X + 35, Y + 24); c.lineTo(X + 45, Y + 10); c.moveTo(X + 8 + h, Y + 30); c.lineTo(X + 16, Y + 45); } c.stroke(); }), X, Y, T, T);
    }
    for (const f of w.fallers) if (f.st < 3 && see(f.x, f.y)) {
      c.save(); c.translate(f.x + (f.st === 1 ? rand(-3, 3) : 0), f.y);
      if (th.snow) { c.fillStyle = linG(c, -18, 0, 20, 0, '#ffffff', '#6fb9ea'); c.beginPath(); c.moveTo(-23, -25); c.lineTo(23, -25); c.quadraticCurveTo(12, 6, 1, 32); c.quadraticCurveTo(-13, 4, -23, -25); c.fill(); c.fillStyle = 'rgba(40,110,190,.25)'; c.beginPath(); c.moveTo(3, -25); c.lineTo(23, -25); c.quadraticCurveTo(12, 6, 1, 32); c.fill(); }
      else { c.fillStyle = linG(c, 0, -24, 0, 24, mix(th.tile[0], '#ffffff', .25), th.tile[1]); c.beginPath(); c.roundRect(-23, -24, 46, 38, 5); c.fill(); c.fillStyle = linG(c, 0, 10, 0, 30, '#ffffff', '#8088a8'); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-23 + i * 15.3, 13); c.lineTo(-15.3 + i * 15.3, 31); c.lineTo(-7.6 + i * 15.3, 13); c.fill(); } c.fillStyle = '#ff5d5d'; c.fillRect(-13, -10, 9, 7); c.fillRect(5, -10, 9, 7); }
      c.restore();
    }
    for (const s of w.sawp) if (see(s.x, s.y)) {
      c.save(); c.translate(s.x, s.y); c.rotate(w.tt * 11); const r = s.r + 5; c.drawImage(this.sprite('saw' + r, r * 2 + 4, r * 2 + 4, c => { c.translate(r + 2, r + 2); c.fillStyle = linG(c, -r, -r, r, r, '#ffffff', '#8c96b8', '#4a5072'); c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + .36) * r * .77, Math.sin(a + .36) * r * .77); } c.fill(); c.fillStyle = 'rgba(30,20,60,.35)'; c.beginPath(); c.arc(0, 0, r * .52, 0, TAU); c.fill(); c.fillStyle = '#ff4d6d'; c.beginPath(); c.arc(0, 0, r * .24, 0, TAU); c.fill(); }), -r - 2, -r - 2, r * 2 + 4, r * 2 + 4); c.restore();
      if (chance(d * 7)) Fx.add('line', s.x + rand(-8, 8), s.y + s.r, rand(-300, 300), rand(-260, -60), .3, 4, '#ffd98a', { g: 900 });
    }
    m.lasers.forEach((l, i) => {
      if (!see(l.x, l.y, 900)) return; const st = w.las[i];
      if (st) { c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt'; const on = st === 2; for (const [q, a, col] of on ? [[26, .2, '#ff2d55'], [12, .6, '#ff4d6d'], [4, 1, '#ffffff']] : [[2.5, .35 + .35 * Math.sin(t * 45), '#ff8a9a']]) { c.globalAlpha = Math.max(0, a); c.strokeStyle = col; c.lineWidth = q * (on ? 1 + .14 * Math.sin(t * 60 + i) : 1); c.beginPath(); c.moveTo(l.x, l.y); c.lineTo(l.x2, l.y2); c.stroke(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (on && chance(d * 18)) Fx.burst(l.x2, l.y2, 1, '#ff9aa8', 260, { k: 'line' }); }
      for (const [x, y] of [[l.x, l.y], [l.x2, l.y2]]) { c.fillStyle = linG(c, x - 13, y - 13, x + 13, y + 13, '#8088ac', '#23243f'); c.beginPath(); c.roundRect(x - 13, y - 13, 26, 26, 6); c.fill(); c.fillStyle = st ? '#ff4d6d' : '#5c2f45'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); }
    });
    for (const q of m.checks) { c.fillStyle = linG(c, q.x - 4, 0, q.x + 4, 0, '#ffffff', '#8890b0'); c.fillRect(q.x - 3, q.y - 82, 6, 106); c.fillStyle = q.on ? linG(c, q.x, 0, q.x + 54, 0, '#7dffa8', '#1fae6e') : linG(c, q.x, 0, q.x + 54, 0, '#9aa2c4', '#555c80'); const a = Math.sin(t * 5) * 5; c.beginPath(); c.moveTo(q.x + 3, q.y - 80); c.quadraticCurveTo(q.x + 28, q.y - 88 + a, q.x + 54, q.y - 76 - a); c.lineTo(q.x + 54, q.y - 46 - a); c.quadraticCurveTo(q.x + 28, q.y - 58 + a, q.x + 3, q.y - 48); c.fill(); }
    if (m.goal && see(m.goal.x, m.goal.y, 260)) { this.portal(c, m.goal.x, m.goal.y, '#ffd166', 2.4); if (chance(d * 20)) Fx.add('glow', m.goal.x + rand(-60, 60), m.goal.y + rand(-50, 70), 0, -90, 1, 11, '#ffe9a8'); }
  }
  portal(c, x, y, col, k = 1) {
    const t = this.t; c.save(); c.translate(x, y); c.scale(k, k); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .75; c.drawImage(glow(col), -62, -62, 124, 124); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 32); g.addColorStop(0, '#0a0620'); g.addColorStop(.55, mix(col, '#0a0620', .7)); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 31, 0, TAU); c.fill();
    c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = i ? rgba(col, .8) : '#ffffff'; c.lineWidth = 4 - i; c.beginPath(); c.arc(0, 0, 30 - i * 8, t * (3 - i * 5) + i, t * (3 - i * 5) + i + 3.4 - i * .5); c.stroke(); } c.restore();
  }
  pad(c, x, y, dir) {
    c.save(); c.translate(x, y); c.rotate({ u: 0, r: Math.PI / 2, l: -Math.PI / 2 }[dir] || 0); const b = Math.max(0, Math.sin(this.t * 6)) * 3;
    c.globalCompositeOperation = 'lighter'; c.drawImage(this.sprite('padL', 68, 74, c => { c.translate(34, 60); c.fillStyle = linG(c, 0, -60, 0, 14, 'rgba(255,209,102,0)', 'rgba(255,209,102,.4)'); c.beginPath(); c.moveTo(-34, -60); c.lineTo(34, -60); c.lineTo(22, 14); c.lineTo(-22, 14); c.fill(); }), -34, -60, 68, 74); c.globalCompositeOperation = 'source-over';
    c.drawImage(this.sprite('padB', 50, 14, c => { c.translate(25, -11); c.fillStyle = linG(c, 0, 8, 0, 24, '#5a4a86', '#1f1740'); c.beginPath(); c.roundRect(-24, 13, 48, 11, 4); c.fill(); }), -25, 11, 50, 14); c.drawImage(this.sprite('padT', 44, 12, c => { c.translate(22, -4); c.fillStyle = linG(c, 0, 4, 0, 16, '#fff1a8', '#ff9a2e'); c.beginPath(); c.roundRect(-21, 6, 42, 9, 4.5); c.fill(); }), -22, 4 - b, 44, 12);
    c.strokeStyle = '#fff1a8'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < 2; i++) { const k = (this.t * 1.7 + i * .5) % 1; c.globalAlpha = Math.sin(k * Math.PI); c.beginPath(); c.moveTo(-9, -k * 34 + 2); c.lineTo(0, -k * 34 - 7); c.lineTo(9, -k * 34 + 2); c.stroke(); } c.restore();
  }

  // ---- things that move ----
  drawZones(c, d) {
    const t = this.t;
    for (const z of this.w.zones) {
      const f = Math.min(1, z.life * 3, z.age * 6 + .2); c.save(); c.translate(z.x, z.y); c.globalAlpha = Math.max(0, f);
      switch (z.k) {
        case 'gad': drawGad(this, c, z, Math.max(0, f), t, d); break;
        case 'mark': { const k = 1 - clamp(z.life / (z.max || 1), 0, 1), r = z.r; c.globalAlpha = .9; c.fillStyle = 'rgba(255,60,74,.16)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = '#ff4d5e'; c.lineWidth = 3.5; c.setLineDash([18, 12]); c.lineDashOffset = -t * 50; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.setLineDash([]); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r * (1.02 - k), 0, TAU); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; c.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); c.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12); } c.stroke(); break; }
        case 'sight': c.globalAlpha = z.blue ? 1 : .55; c.strokeStyle = '#ff3b4a'; c.lineWidth = z.blue ? 4 : 1.6; if (!z.blue) c.setLineDash([16, 9]); c.beginPath(); c.moveTo(0, 0); c.lineTo(z.x2 - z.x, z.y2 - z.y); c.stroke(); c.setLineDash([]); c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#ff3b4a'), z.x2 - z.x - 16, z.y2 - z.y - 16, 32, 32); break;
        case 'hole': { const r = z.r * (.94 + .06 * Math.sin(t * 9)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * .55; c.drawImage(glow('#8a4dff'), -r, -r, r * 2, r * 2); c.globalAlpha = f; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { c.strokeStyle = rgba(i % 2 ? '#d79bff' : '#7fd8ff', .5); c.lineWidth = 5 - i * .5; const q = r * (.9 - i * .115), a = -t * (3 + i) + i * 1.3; c.beginPath(); c.ellipse(0, 0, q, q * .9, a * .2, a, a + 2.1); c.stroke(); } c.globalCompositeOperation = 'source-over'; const g = c.createRadialGradient(0, 0, 8, 0, 0, 52); g.addColorStop(0, '#000000'); g.addColorStop(.78, '#0a0320'); g.addColorStop(1, 'rgba(180,120,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 52, 0, TAU); c.fill(); if (chance(d * 45)) { const a = rand(TAU); Fx.add('line', z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, -Math.cos(a) * r * 2.4, -Math.sin(a) * r * 2.4, .4, 6, '#d9b8ff', { dr: 0 }); } break; }
        case 'fire': c.globalCompositeOperation = 'lighter'; c.drawImage(glow(z.blue ? '#3d8bff' : '#ff6a2b'), -z.r * 1.25, -z.r * 1.05, z.r * 2.5, z.r * 1.7); if (chance(d * 26)) Fx.add('glow', z.x + rand(-z.r, z.r) * .8, z.y + 4, rand(-20, 20), rand(-230, -90), rand(.3, .6), rand(9, 20), z.blue ? pick(['#6fb7ff', '#c9e6ff']) : pick(['#ff8a3d', '#ffd166'])); break;
        case 'slip': c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * .4; c.drawImage(glow('#bfeaff'), -z.r, -z.r, z.r * 2, z.r * 2); break;
        case 'acid': c.fillStyle = linG(c, 0, -8, 0, 14, '#e6ff7a', '#58b52b'); c.beginPath(); c.ellipse(0, 6, z.r, 11, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * .4; c.drawImage(glow('#a6ff3d'), -z.r, -z.r * .7, z.r * 2, z.r * 1.4); if (chance(d * 9)) Fx.add('glow', z.x + rand(-z.r, z.r) * .8, z.y, 0, rand(-110, -40), .7, rand(5, 10), '#d8ff7a'); break;
        case 'halo': for (let i = 0; i < z.n; i++) { const a = z.a + i / z.n * TAU; c.save(); c.translate(Math.cos(a) * z.r, Math.sin(a) * z.r); this.blade(c, 20, t * 16); c.restore(); } c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, z.r, 0, TAU); c.stroke(); break;
        case 'cloud': for (const [a, b, r] of [[-46, 6, 34], [0, -10, 46], [46, 4, 36], [16, 14, 38], [-20, 14, 36]]) { c.fillStyle = linG(c, 0, b - r, 0, b + r, '#8f97c9', '#363a66'); c.beginPath(); c.arc(a + Math.sin(t * 2 + a) * 3, b, r, 0, TAU); c.fill(); } break;
        case 'clone': { c.globalAlpha = f * .6; const p = z.src, v = hyp(z.vx, z.vy); drawHero(c, z.r, p ? p.skin : 0, { st: clamp(v / 5000, 0, .3), sa: Math.atan2(z.vy, z.vx), lx: Math.sign(z.vx) * .6, mood: v > 600 ? 'fast' : '' }); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.setLineDash([7, 6]); c.lineDashOffset = -t * 30; c.strokeRect(-z.r - 4, -z.r - 4, z.r * 2 + 8, z.r * 2 + 8); c.setLineDash([]); if (v > 500) Fx.add('glow', z.x, z.y, 0, 0, .25, 26, p ? SKINS[p.skin].t : '#ffffff'); break; }
        case 'turret': c.save(); c.rotate(z.a); c.fillStyle = linG(c, 0, -5, 0, 5, '#ffffff', '#7a86b0'); c.fillRect(4, -4, z.r * 1.7, 8); c.restore(); c.fillStyle = linG(c, -z.r, -z.r, z.r, z.r, '#cfe0ff', '#3f56a8'); c.beginPath(); c.roundRect(-z.r * .8, -z.r * .8, z.r * 1.6, z.r * 1.6, 5); c.fill(); c.fillStyle = '#7df3ff'; c.beginPath(); c.arc(Math.cos(z.a) * 3, Math.sin(z.a) * 3, z.r * .3, 0, TAU); c.fill(); break;
        case 'time': { const g = c.createRadialGradient(0, 0, z.r * .3, 0, 0, z.r); g.addColorStop(0, 'rgba(140,170,255,.06)'); g.addColorStop(1, 'rgba(140,190,255,.36)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, z.r, 0, TAU); c.fill(); c.strokeStyle = '#dbe8ff'; c.lineWidth = 3; c.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * z.r * .88, Math.sin(a) * z.r * .88); c.lineTo(Math.cos(a) * z.r * .96, Math.sin(a) * z.r * .96); c.stroke(); } c.beginPath(); c.moveTo(Math.cos(t) * z.r * .7, Math.sin(t) * z.r * .7); c.lineTo(0, 0); c.lineTo(Math.cos(t * .2) * z.r * .45, Math.sin(t * .2) * z.r * .45); c.stroke(); break; }
        case 'repel': c.lineWidth = 5; for (let i = 0; i < 3; i++) { const k = (t * 1.3 + i / 3) % 1; c.globalAlpha = f * (1 - k) * .8; c.strokeStyle = '#9fd0ff'; c.beginPath(); c.arc(0, 0, z.r * k, 0, TAU); c.stroke(); } break;
        case 'gate': c.restore(); c.save(); this.portal(c, z.x, z.y, '#ffd166', 1.1); this.portal(c, z.x2, z.y2, '#ff8a5e', 1.1); break;
        case 'pad': this.pad(c, 0, -10, 'u'); break;
        case 'mine': c.fillStyle = linG(c, -z.r, -z.r, z.r, z.r, '#9aa2c4', '#23243f'); c.beginPath(); for (let i = 0; i < 16; i++) { const r = z.r * (i % 2 ? .8 : 1.25), a = i / 16 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = 'lighter'; { const q = Math.sin(t * 14) > 0 ? 15 : 7; c.drawImage(glow('#ff4d6d'), -q, -q, q * 2, q * 2); } break;
        case 'ball': c.strokeStyle = '#c9d0e6'; c.lineWidth = 6; c.setLineDash([9, 5]); c.beginPath(); c.moveTo(0, 0); c.lineTo(z.x2 - z.x, z.y2 - z.y); c.stroke(); c.setLineDash([]); this.ball(c, z.r, z.burn); break;
        case 'spike': { const h = 86 * Math.min(1, z.age * 14) * Math.min(1, z.life * 6); c.shadowBlur = 0; for (const [x, k, l] of [[-22, .62, -.22], [20, .72, .2], [0, 1, 0]]) { c.fillStyle = linG(c, 0, 0, 0, -h * k, '#5b8fe0', '#c9f3ff', '#ffffff'); c.beginPath(); c.moveTo(x - 13 * k, 2); c.lineTo(x + h * l, -h * k); c.lineTo(x + 13 * k, 2); c.fill(); } c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * .5; c.drawImage(glow('#8fdcff'), -58, -78, 116, 116); break; }
        case 'wheel': c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < z.n; i++) { const a = z.a + i / z.n * TAU, x = Math.cos(a) * z.r, y = Math.sin(a) * z.r, col = ['#ff5d9a', '#ffd166', '#5dffc0', '#6fb7ff', '#c06bff', '#ff8a3d'][i % 6]; for (const [w, al] of [[17, .3], [7, .8]]) { c.strokeStyle = rgba(col, al * f); c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.stroke(); c.drawImage(glow(col), x - 26, y - 26, 52, 52); } break;
        case 'laser': { const on = z.age > .35 ? 1 : .18, w = z.r * on * (.92 + .08 * Math.sin(t * 40)), A = z.burn ? '#ffb52e' : '#7df3ff'; c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(-w * 1.7, 0, w * 1.7, 0); g.addColorStop(0, rgba(A, 0)); g.addColorStop(.3, rgba(A, .45 * f)); g.addColorStop(.5, rgba('#ffffff', .95 * f)); g.addColorStop(.7, rgba(A, .45 * f)); g.addColorStop(1, rgba(A, 0)); c.fillStyle = g; c.fillRect(-w * 1.7, -1100, w * 3.4, 2200); if (chance(d * 60)) Fx.add('line', z.x + rand(-w, w), z.y + rand(-500, 500), 0, -rand(500, 1200), .4, 7, A); break; }
        case 'crush': { c.globalCompositeOperation = 'lighter'; const k = clamp(z.life / (z.max || .8), 0, 1); for (let i = 0; i < 4; i++) { const q = (k + i / 4) % 1; c.globalAlpha = (1 - q) * .8; c.strokeStyle = i % 2 ? '#c9a2ff' : '#8fd6ff'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, z.r * q + 8, 0, TAU); c.stroke(); } c.globalAlpha = .8; c.drawImage(glow('#a55cff'), -90, -90, 180, 180); break; }
        case 'spin': c.globalAlpha = f * .8; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { c.strokeStyle = i % 2 ? '#ffffff' : '#ff8ad6'; c.lineWidth = 9 - i; const a = z.a * (i % 2 ? .8 : 1) + i * 1.25; c.beginPath(); c.arc(0, 0, z.r * (1 - i * .13), a, a + 1.7); c.stroke(); } break;
        case 'leech': c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * .35; c.strokeStyle = '#ff4d6d'; c.lineWidth = 4; c.setLineDash([16, 14]); c.lineDashOffset = t * 60; c.beginPath(); c.arc(0, 0, z.r, 0, TAU); c.stroke(); c.setLineDash([]); break;
        case 'saw': this.blade(c, z.r * 1.15, t * 20 * (Math.sign(z.vx) || 1)); if (chance(d * 40)) Fx.add('line', z.x, z.y + z.r, -z.vx * rand(.3, .9), rand(-420, -80), .3, 6, '#ffe08a', { g: 900 }); break;
        case 'potato': { const hot = z.life < 1 ? Math.sin(t * 40) > 0 : Math.sin(t * 12) > .3, q = 1 + z.n * .12 + (hot ? .12 : 0); c.scale(q, q); c.globalCompositeOperation = 'lighter'; c.drawImage(glow(hot ? '#ff5d3d' : '#ffb52e'), -40, -40, 80, 80); c.globalCompositeOperation = 'source-over'; c.fillStyle = linG(c, -14, -14, 14, 14, hot ? '#ffb08a' : '#e8b070', hot ? '#d8301e' : '#7a4a22'); c.beginPath(); c.ellipse(0, 0, 17, 13, .3, 0, TAU); c.fill(); c.fillStyle = 'rgba(60,25,10,.55)'; for (const [x, y] of [[-6, -3], [4, 4], [7, -4]]) { c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill(); } c.fillStyle = '#ffffff'; c.font = '14px "Rubik Mono One", sans-serif'; c.textAlign = 'center'; c.fillText(String(Math.ceil(Math.max(0, z.life))), 0, -19); break; }
        case 'yoyo': c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(z.x2 - z.x, z.y2 - z.y); c.stroke(); c.rotate(t * 24); c.fillStyle = linG(c, -z.r, -z.r, z.r, z.r, '#7df3ff', '#ff4d8d'); c.beginPath(); c.arc(0, 0, z.r * .9, 0, TAU); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = z.r * .12; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, z.r * .62, i * TAU / 3, i * TAU / 3 + 1.2); c.stroke(); } c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, 0, z.r * .28, 0, TAU); c.fill(); break;
        case 'shark': {
          const f = Math.sign(z.vx) || 1; if (z.n < .5) { c.scale(f, 1); c.fillStyle = linG(c, 0, -34, 0, 4, '#a9c6e6', '#4b6c98'); c.beginPath(); c.moveTo(-20, 3); c.quadraticCurveTo(-8, -10, 4, -36); c.quadraticCurveTo(8, -12, 20, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(0, 3, 34, 5, 0, 0, TAU); c.fill(); break; }
          c.scale(f, 1); c.rotate(clamp(z.vy / 1300, -1.1, 1)); const r = z.r; c.fillStyle = linG(c, 0, -r, 0, r, '#8fb2da', '#44648f'); c.beginPath(); c.moveTo(-r * .8, 0); c.lineTo(-r * 1.55, -r * .7); c.lineTo(-r * 1.4, r * .6); c.fill(); c.beginPath(); c.moveTo(-r * .4, -r * .8); c.lineTo(-r * .3, -r * 1.5); c.lineTo(r * .35, -r * .8); c.fill(); c.beginPath(); c.roundRect(-r, -r * .85, r * 2.1, r * 1.7, r * .4); c.fill(); c.fillStyle = '#eef6ff'; c.beginPath(); c.roundRect(-r * .8, r * .25, r * 1.8, r * .55, r * .2); c.fill();
          c.fillStyle = '#5a1030'; c.beginPath(); c.moveTo(r * .15, r * .02); c.lineTo(r * 1.12, -r * .2); c.lineTo(r * 1.12, r * .55); c.closePath(); c.fill(); c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { const x = r * (.35 + i * .2); c.beginPath(); c.moveTo(x, -r * .03 - i * r * .045); c.lineTo(x + r * .16, -r * .07 - i * r * .045); c.lineTo(x + r * .1, r * .16); c.fill(); } c.beginPath(); c.arc(r * .45, -r * .42, r * .2, 0, TAU); c.fill(); c.fillStyle = '#14102a'; c.beginPath(); c.arc(r * .5, -r * .4, r * .1, 0, TAU); c.fill(); break;
        }
        case 'piano': c.globalAlpha = f * .35; c.fillStyle = '#0a0320'; c.beginPath(); c.ellipse(0, Math.max(0, z.y2 - z.y) + 20, 60, 10, 0, 0, TAU); c.fill(); c.globalAlpha = f; c.rotate(Math.sin(z.age * 9) * .07); c.fillStyle = linG(c, 0, -46, 0, 46, '#4b3a6e', '#120a26'); c.beginPath(); c.moveTo(-60, -30); c.quadraticCurveTo(0, -78, 60, -34); c.lineTo(60, 26); c.lineTo(-60, 26); c.fill(); c.fillStyle = '#ffffff'; c.fillRect(-54, -2, 108, 20); c.fillStyle = '#1a1030'; for (let i = 0; i < 9; i++) { c.fillRect(-46 + i * 12, -2, 2, 20); if (i % 3 !== 2) c.fillRect(-49 + i * 12, -2, 7, 12); } c.fillStyle = '#2a1c46'; c.fillRect(-54, 26, 10, 20); c.fillRect(44, 26, 10, 20); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(-50, -30); c.quadraticCurveTo(-10, -62, 26, -52); c.quadraticCurveTo(-12, -50, -50, -20); c.fill(); if (chance(d * 40)) Fx.add('line', z.x + rand(-60, 60), z.y - 40, 0, -900, .3, 5, '#ffffff'); break;
        case 'honey': c.fillStyle = linG(c, 0, -8, 0, 16, '#ffe07a', '#e08a1e'); c.beginPath(); c.ellipse(0, 8, z.r, 12, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-z.r * .6 + i * z.r * .4, 5 + Math.sin(t * 2 + i) * 2, 13, 2.5, 0, 0, TAU); c.fill(); } break;
        case 'smoke': for (let i = 0; i < 11; i++) { const a = i * 2.4 + t * .25, q = z.r * (.15 + .62 * hash(i, 3)), r = z.r * (.42 + .16 * Math.sin(t * .9 + i)); c.globalAlpha = f * .85; c.drawImage(glow(z.blue ? (i % 2 ? '#c8e06a' : '#7f9a4a') : (i % 2 ? '#cfc8e8' : '#7d74a8')), Math.cos(a) * q - r, Math.sin(a) * q * .8 - r, r * 2, r * 2); } break;
        case 'breath': { c.rotate(z.a); c.globalCompositeOperation = 'lighter'; const A = z.blue ? '#7fd8ff' : '#ff7a2b', B = z.blue ? '#ffffff' : '#ffe08a'; c.globalAlpha = f * .5; c.fillStyle = linG(c, 0, 0, z.r, 0, rgba(B, .9), rgba(A, .5), rgba(A, 0)); c.beginPath(); c.moveTo(14, 0); c.lineTo(z.r, -z.r * .5); c.quadraticCurveTo(z.r * 1.12, 0, z.r, z.r * .5); c.fill(); for (let i = 0; i < 2; i++) if (chance(d * 70)) { const a = z.a + rand(-.45, .45), v = z.r * rand(1.6, 2.6); Fx.add(z.blue && chance(.4) ? 'sq' : 'glow', z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 26, Math.cos(a) * v, Math.sin(a) * v, rand(.3, .5), z.blue ? rand(8, 20) : rand(14, 30), pick([A, B]), { dr: 1 }); } break; }
        case 'jelly': {
          const w = Math.sin(t * 6) * .03 + Math.sin(t * 25) * (z.blue % 1 ? .02 : .01), r = z.r, A = z.blue >= 1 ? '#d8ff5e' : '#ff8ad6', B = z.blue >= 1 ? '#3fae3a' : '#a82fc0'; c.translate(0, r); c.scale(1 + w, 1 - w); c.translate(0, -r); c.globalAlpha = f * .78; c.fillStyle = linG(c, -r, -r, r, r, A, B); c.beginPath(); c.roundRect(-r, -r, r * 2, r * 2, r * .34); c.fill(); c.globalAlpha = f; c.strokeStyle = rgba('#ffffff', .8); c.lineWidth = 4; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.roundRect(-r * .72, -r * .8, r * .9, r * .18, r * .09); c.fill(); c.beginPath(); c.arc(-r * .66, -r * .4, r * .09, 0, TAU); c.fill(); for (let i = 0; i < 4; i++) { const y = r * .7 - ((t * 26 + i * r * .5) % (r * 1.3)); c.beginPath(); c.arc(Math.sin(i * 4) * r * .55, y, r * .06, 0, TAU); c.fill(); } break;
        }
        case 'slots': {
          const n = Math.round(z.r), W = n * 40 + 14, C = ['#ff8a3d', '#c06bff', '#ffd166', '#8fe9ff', '#7dffa8', '#ff5d5d']; c.translate(0, -88); c.fillStyle = linG(c, 0, -30, 0, 30, '#ffd166', '#c9184a'); c.beginPath(); c.roundRect(-W / 2, -29, W, 58, 13); c.fill();
          for (let i = 0; i < n; i++) { const x = -W / 2 + 27 + i * 40, spin = z.age < .3 + i * .15, v = spin ? Math.floor(t * 22 + i * 2) % 6 : Math.floor(z.n / 6 ** (n - 1 - i)) % 6; c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x - 17, -21, 34, 42, 6); c.fill(); c.fillStyle = C[v]; c.strokeStyle = C[v]; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); const oy = spin ? rand(-6, 6) : 0;
            if (v === 0) { for (let q = 0; q < 16; q++) { const r = q % 2 ? 6 : 13; c.lineTo(x + Math.cos(q / 16 * TAU) * r, oy + Math.sin(q / 16 * TAU) * r); } c.fill(); } else if (v === 1) { c.moveTo(x + 11, oy - 11); c.lineTo(x - 11, oy + 3); c.lineTo(x - 3, oy + 11); c.fill(); } else if (v === 2) { c.arc(x, oy, 11, 0, TAU); c.fill(); } else if (v === 3) { for (let q = 0; q < 3; q++) { const a = q / 3 * Math.PI; c.moveTo(x + Math.cos(a) * 12, oy + Math.sin(a) * 12); c.lineTo(x - Math.cos(a) * 12, oy - Math.sin(a) * 12); } c.stroke(); } else if (v === 4) { c.moveTo(x, oy + 12); c.bezierCurveTo(x - 20, oy - 4, x - 8, oy - 15, x, oy - 5); c.bezierCurveTo(x + 8, oy - 15, x + 20, oy - 4, x, oy + 12); c.fill(); } else { c.arc(x - 3, oy + 4, 8, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x + 3, oy - 2); c.lineTo(x + 11, oy - 11); c.stroke(); } } break;
        }
        case 'plant': {
          const bite = z.blue > 0, r = z.r, tx = bite ? z.x2 - z.x : Math.sin(t * 2 + z.id) * r * .5, ty = bite ? z.y2 - z.y : -r * 2.4 + Math.sin(t * 3 + z.id) * 5; c.strokeStyle = linG(c, 0, r, 0, -r * 2, '#1f7a3a', '#7ddf5a'); c.lineWidth = r * .3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, r); c.quadraticCurveTo(-r * .9, ty * .4, tx, ty); c.stroke(); c.fillStyle = '#3fae3a'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0, r); c.quadraticCurveTo(k * r * 1.1, r * .1, k * r * 1.6, r * .85); c.quadraticCurveTo(k * r * .8, r * .8, 0, r); c.fill(); }
          c.translate(tx, ty); c.rotate(bite ? Math.atan2(ty, tx) : -.5 + Math.sin(t * 2) * .2); const o = bite ? .15 + .5 * Math.abs(Math.sin(t * 22)) : .45 + .15 * Math.sin(t * 4); for (const k of [-1, 1]) { c.save(); c.rotate(k * o); c.fillStyle = linG(c, 0, 0, 0, k * r, '#ff5d9a', '#a3195e'); c.beginPath(); c.moveTo(-r * .5, 0); c.quadraticCurveTo(-r * .3, k * r * 1.1, r * .7, k * r * .75); c.quadraticCurveTo(r * 1.25, k * r * .5, r * 1.3, 0); c.fill(); c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(r * (.1 + i * .3), 0); c.lineTo(r * (.35 + i * .3), 0); c.lineTo(r * (.22 + i * .3), -k * r * .24); c.fill(); } c.restore(); } break;
        }
        case 'ufo': {
          c.globalCompositeOperation = 'lighter'; c.fillStyle = linG(c, 0, 0, 0, 470, `rgba(140,255,200,${.6 * f})`, 'rgba(140,255,200,0)'); c.beginPath(); c.moveTo(-z.r * .5, 10); c.lineTo(z.r * .5, 10); c.lineTo(z.r * 1.12, 470); c.lineTo(-z.r * 1.12, 470); c.fill(); for (let i = 0; i < 5; i++) { const y = 460 - (t * 210 + i * 92) % 450, w = z.r * (.5 + y / 470 * .6); c.strokeStyle = `rgba(220,255,240,${.5 * f})`; c.lineWidth = 3; c.beginPath(); c.ellipse(0, y, w, 9, 0, 0, TAU); c.stroke(); } c.globalCompositeOperation = 'source-over';
          const q = z.r * .95 + 14; c.rotate(clamp(z.vx / 2200, -.25, .25)); c.fillStyle = linG(c, 0, -46, 0, 0, 'rgba(220,250,255,.95)', 'rgba(90,190,230,.7)'); c.beginPath(); c.arc(0, -8, q * .46, Math.PI, 0); c.fill(); c.fillStyle = linG(c, 0, -20, 0, 22, '#e8ecff', '#6f6ab0', '#2b2458'); c.beginPath(); c.ellipse(0, 0, q, q * .27, 0, 0, TAU); c.fill(); for (let i = 0; i < 6; i++) { c.fillStyle = Math.floor(t * 8 + i) % 3 ? '#ffd166' : '#ff5dcf'; c.beginPath(); c.arc((i - 2.5) * q * .3, 5 - Math.abs(i - 2.5) * 1.5, 4.5, 0, TAU); c.fill(); } break;
        }
        case 'disco': {
          const C = ['#ff5dcf', '#7df3ff', '#ffd166', '#7dffa8'], r = 36; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) { const a = t * .9 + i / 8 * TAU; c.globalAlpha = f * .26; c.fillStyle = C[(i + Math.floor(z.n)) % 4]; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * z.r, Math.sin(a) * z.r); c.lineTo(Math.cos(a + .3) * z.r, Math.sin(a + .3) * z.r); c.fill(); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = f; c.strokeStyle = '#cfd6ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -r); c.lineTo(0, -r - 60); c.stroke();
          c.fillStyle = linG(c, -r, -r, r, r, '#ffffff', '#8c96c8', '#3a3568'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.save(); c.clip(); for (let y = -3; y < 4; y++) for (let x = -4; x < 4; x++) { const q = (x * 11 + t * 22 + 200) % 88 - 44; if (hash(x + Math.floor(t * 5), y) > .62) { c.fillStyle = C[(x + y + 40) % 4]; c.fillRect(q, y * 11 - 4, 9, 9); } } c.strokeStyle = 'rgba(30,20,70,.35)'; c.lineWidth = 1.5; for (let y = -3; y < 4; y++) { c.beginPath(); c.moveTo(-r, y * 11); c.lineTo(r, y * 11); c.stroke(); } c.restore(); break;
        }
        case 'sword': {
          c.rotate(z.a); const L = z.r; c.fillStyle = linG(c, 0, -20, 0, 20, '#ffffff', '#cfe0ff', '#7f95d8'); c.beginPath(); c.moveTo(46, -17); c.lineTo(L - 34, -17); c.lineTo(L + 8, 0); c.lineTo(L - 34, 17); c.lineTo(46, 17); c.fill(); c.fillStyle = 'rgba(80,100,190,.45)'; c.fillRect(46, 0, L - 74, 5); c.fillStyle = linG(c, 0, -34, 0, 34, '#ffe08a', '#c9781e'); c.beginPath(); c.roundRect(36, -36, 14, 72, 6); c.fill(); c.fillStyle = '#6a2b4d'; c.fillRect(12, -7, 26, 14); for (let i = 0; i < 2; i++) { const q = rand(.4, 1) * L; Fx.add('glow', z.x + Math.cos(z.a) * q, z.y + Math.sin(z.a) * q, 0, 0, .2, 34, '#bcd0ff'); } break;
        }
        case 'tornado': c.lineCap = 'round'; for (let i = 0; i < 11; i++) { const y = 150 - i * 30, r = z.r * (.25 + i * .075); c.strokeStyle = rgba(z.burn ? (i % 2 ? '#ff8a3d' : '#ffd166') : (i % 2 ? '#e6eeff' : '#a9bbe0'), .55); c.lineWidth = 13; c.beginPath(); c.ellipse(Math.sin(t * 5 + i * .6) * 14, y, r, r * .2, 0, t * 11 + i, t * 11 + i + 4.4); c.stroke(); } break;
      }
      c.restore();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  blade(c, r, a) { c.rotate(a); c.fillStyle = linG(c, -r, -r, r, r, '#ffffff', '#ff8ad6'); c.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); c.lineTo(Math.cos(q + .5) * r * .62, Math.sin(q + .5) * r * .62); } c.fill(); c.fillStyle = '#3a1450'; c.beginPath(); c.arc(0, 0, r * .25, 0, TAU); c.fill(); }
  ball(c, r, hot) { c.fillStyle = hot ? linG(c, -r, -r, r, r, '#ffe08a', '#d8301e') : linG(c, -r, -r, r, r, '#aab4d6', '#1e2140'); c.beginPath(); for (let i = 0; i < 20; i++) { const q = r * (i % 2 ? .86 : 1.2), a = i / 20 * TAU; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(-r * .35, -r * .35, r * .2, 0, TAU); c.fill(); }
  drawProjs(c, d) {
    const t = this.t;
    for (const p of this.w.projs) {
      const a = Math.atan2(p.vy, p.vx), foe = p.team === -1; c.save(); c.translate(p.x, p.y);
      const G = (col, r) => { c.globalCompositeOperation = 'lighter'; c.drawImage(glow(col), -r, -r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; };
      const trail = (col, s, l = .3) => { if (chance(d * 75)) Fx.add('glow', p.x, p.y, rand(-20, 20), rand(-20, 20), l, s, col, { dr: 0 }); };
      switch (p.k) {
        case 'arrow': G(foe ? '#ff6a5e' : '#7df3ff', 18); c.rotate(a); c.strokeStyle = '#d9a86a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-24, 0); c.lineTo(12, 0); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(20, 0); c.lineTo(8, -7); c.lineTo(8, 7); c.fill(); c.fillStyle = '#ff5d5d'; c.fillRect(-26, -5, 9, 10); break;
        case 'bomb': c.rotate(t * 6); drawBomb(c, p.r + 1, t); break;
        case 'skull': G('#c06bff', 34); trail('#b45dff', 14); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-10, -11, 20, 18, 5); c.fill(); c.fillRect(-6, 5, 12, 6); c.fillStyle = '#4a1a7a'; c.fillRect(-7, -5, 5, 6); c.fillRect(2, -5, 5, 6); break;
        case 'bone': G('#ff9a8a', 24); c.rotate(t * 12); c.fillStyle = '#ffffff'; c.fillRect(-11, -3, 22, 6); for (const x of [-11, 11]) for (const y of [-4, 4]) { c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); } break;
        case 'rock': c.rotate(t * 5 * (Math.sign(p.vx) || 1)); if (foe) G('#ff8a5e', p.r * 2); rock(c, p.r, p.id); if (chance(d * 30)) Fx.add('sq', p.x, p.y, rand(-40, 40), rand(-40, 40), .5, rand(3, 6), '#b8a890', { g: 700 }); break;
        case 'shell': trail('#8a90a8', 10, .4); G('#ff5d5d', 28); c.rotate(a); c.fillStyle = linG(c, 0, -p.r, 0, p.r, '#dfe7f5', '#3a4566'); c.beginPath(); c.roundRect(-p.r * 1.2, -p.r * .8, p.r * 2.2, p.r * 1.6, [3, p.r * .8, p.r * .8, 3]); c.fill(); c.fillStyle = '#ff4d4d'; c.fillRect(-p.r * .5, -p.r * .8, p.r * .5, p.r * 1.6); break;
        case 'web': c.rotate(t * 4); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(q) * p.r * 1.4, Math.sin(q) * p.r * 1.4); } for (const k of [.6, 1.15]) for (let i = 0; i <= 6; i++) { const q = i / 6 * TAU, x = Math.cos(q) * p.r * k, y = Math.sin(q) * p.r * k; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); break;
        case 'flame': { const k = clamp(p.age / .5, 0, 1), r = p.r * (1 + k * 1.7); c.globalAlpha = 1 - k * .7; G(k < .35 ? '#fff1a8' : '#ff6a2b', r * 1.9); break; }
        case 'orb': G('#c06bff', p.r * 2.8); disc2(c, 0, 0, p.r * .75, '#ffffff'); break;
        case 'spine': c.rotate(a); c.fillStyle = linG(c, -14, 0, 14, 0, '#7a3fd0', '#ffffff'); c.beginPath(); c.moveTo(16, 0); c.lineTo(-12, -4.5); c.lineTo(-12, 4.5); c.fill(); break;
        case 'wave': G('#ffb45e', 60); c.fillStyle = linG(c, 0, -30, 0, 24, '#ffe0a3', '#c96a2b'); c.beginPath(); c.moveTo(-28, 24); c.quadraticCurveTo(0, -56, 28, 24); c.fill(); if (chance(d * 40)) Fx.burst(p.x, p.y + 20, 1, '#d8b48a', 260, { a: -Math.PI / 2, sp: .8, p: { g: 1200 } }); break;
        case 'missile': trail('#ff9a5e', p.r * 1.7, .35); G('#ffb45e', p.r * 2.6); c.rotate(a); c.fillStyle = linG(c, 0, -p.r, 0, p.r, '#ffffff', '#a55cff'); c.beginPath(); c.moveTo(p.r * 1.8, 0); c.quadraticCurveTo(p.r * .6, -p.r, -p.r, -p.r * .7); c.lineTo(-p.r, p.r * .7); c.quadraticCurveTo(p.r * .6, p.r, p.r * 1.8, 0); c.fill(); break;
        case 'disc': case 'boomer': trail('#ff8ad6', p.r * 1.2, .22); this.blade(c, p.r * 1.25, t * 22); break;
        case 'meteor': trail('#ff7a2b', p.r * 2.1, .5); G('#ff8a3d', p.r * 3.4); c.rotate(t * 7); c.fillStyle = linG(c, -p.r, -p.r, p.r, p.r, '#ffe08a', '#7a1f1a'); c.beginPath(); for (let i = 0; i < 8; i++) { const q = p.r * (.85 + hash(i, p.id) * .4); c.lineTo(Math.cos(i / 8 * TAU) * q, Math.sin(i / 8 * TAU) * q); } c.fill(); break;
        case 'glob': G('#a6ff3d', p.r * 2.6); c.rotate(a); c.fillStyle = linG(c, 0, -p.r, 0, p.r, '#f0ffb0', '#5fbf2b'); c.beginPath(); c.ellipse(0, 0, p.r * 1.35, p.r * .85, 0, 0, TAU); c.fill(); break;
        case 'wisp': trail('#9dfff0', 13, .4); G('#7dffef', 34); c.fillStyle = 'rgba(235,255,253,.95)'; c.beginPath(); c.roundRect(-10, -10, 20, 20, 6); c.fill(); c.fillStyle = '#14504a'; c.fillRect(-6, -4, 4, 6); c.fillRect(2, -4, 4, 6); break;
        case 'star': G('#ffd166', p.r * 2.6); c.rotate(t * 12); c.fillStyle = '#fff6d0'; c.beginPath(); for (let i = 0; i < 8; i++) { const q = p.r * (i % 2 ? .5 : 1.35); c.lineTo(Math.cos(i / 8 * TAU) * q, Math.sin(i / 8 * TAU) * q); } c.fill(); break;
        case 'ice': G('#9fe8ff', p.r * 2.4); c.rotate(a); c.fillStyle = linG(c, -p.r, 0, p.r * 1.6, 0, '#7fc9f2', '#ffffff'); c.beginPath(); c.moveTo(p.r * 1.8, 0); c.lineTo(0, -p.r * .6); c.lineTo(-p.r, 0); c.lineTo(0, p.r * .6); c.fill(); break;
        case 'hook': { const s = p.team >= 0 && this.w.players.find(q => q.team === p.team && (p.src ? q === p.src : true)); if (s) { c.strokeStyle = '#e6ecff'; c.lineWidth = 4; c.setLineDash([8, 5]); c.beginPath(); c.moveTo(0, 0); c.lineTo(s.x - p.x, s.y - p.y); c.stroke(); c.setLineDash([]); } c.rotate(a); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(14, 0); c.moveTo(3, -12); c.quadraticCurveTo(18, -12, 14, 0); c.quadraticCurveTo(18, 12, 3, 12); c.stroke(); break; }
        case 'mini': { const sk = SKINS[(p.src && p.src.skin) || 0] || SKINS[0]; trail(sk.t, 11, .2); c.rotate(p.vx * .0012); drawHero(c, p.r + 1, p.src ? p.src.skin : 0, { mood: 'fast', lx: Math.sign(p.vx) * .7 }); break; }
        case 'coin': G('#ffd166', p.r * 2.4); c.scale(Math.cos(t * 13 + p.id) || .1, 1); c.fillStyle = linG(c, -p.r, -p.r, p.r, p.r, '#fff3b8', '#e08a1e'); c.beginPath(); c.arc(0, 0, p.r, 0, TAU); c.fill(); break;
        case 'snow': c.rotate(p.age * (Math.sign(p.vx) || 1) * 7); c.fillStyle = linG(c, -p.r, -p.r, p.r, p.r, '#ffffff', '#9fd0f2'); c.beginPath(); c.arc(0, 0, p.r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(120,170,220,.6)'; c.lineWidth = p.r * .1; c.beginPath(); c.arc(0, 0, p.r * .6, 0, 2.4); c.moveTo(-p.r * .3, 0); c.arc(0, 0, p.r * .3, 3.1, 5.2); c.stroke(); if (chance(d * 50)) Fx.add('sq', p.x + rand(-p.r, p.r), p.y + p.r * .6, rand(-80, 80), rand(-220, -40), .5, rand(4, 8), '#ffffff', { g: 700 }); break;
        case 'hive': c.rotate(t * 9); c.fillStyle = linG(c, -p.r, -p.r, p.r, p.r, '#ffe08a', '#b86a1a'); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i / 6 * TAU) * p.r * 1.3, Math.sin(i / 6 * TAU) * p.r * 1.3); c.fill(); c.strokeStyle = '#7a3f10'; c.lineWidth = 2.5; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(-p.r, i * 8); c.lineTo(p.r, i * 8); c.stroke(); } break;
        case 'bee': { const w = Math.sin(t * 60 + p.id) * 5; c.translate(Math.sin(t * 17 + p.id) * 4, Math.cos(t * 21 + p.id) * 4); c.scale(Math.sign(p.vx) || 1, 1); c.fillStyle = 'rgba(230,248,255,.8)'; c.beginPath(); c.ellipse(-2, -9, 5, 6 + w * .5, -.4, 0, TAU); c.ellipse(4, -9, 4, 5 - w * .5, .4, 0, TAU); c.fill(); c.fillStyle = '#ffc93d'; c.beginPath(); c.roundRect(-10, -7, 20, 14, 5); c.fill(); c.fillStyle = '#2a1408'; c.fillRect(-5, -7, 4, 14); c.fillRect(2, -7, 4, 14); c.beginPath(); c.moveTo(-10, -2); c.lineTo(-16, 0); c.lineTo(-10, 2); c.fill(); break; }
        case 'note': G('#c9a2ff', 30); c.rotate(Math.sin(t * 9 + p.id) * .3); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-3, 7, 7, 5, -.4, 0, TAU); c.fill(); c.fillRect(2, -13, 3.5, 20); c.beginPath(); c.moveTo(3, -13); c.quadraticCurveTo(15, -9, 12, 1); c.quadraticCurveTo(10, -5, 3, -6); c.fill(); break;
        case 'crescent': G('#bcd0ff', p.r * 2); c.rotate(a); c.fillStyle = linG(c, -p.r, 0, p.r, 0, 'rgba(160,190,255,.2)', '#ffffff'); c.beginPath(); c.arc(-p.r * .4, 0, p.r * 1.3, -1.25, 1.25); c.quadraticCurveTo(p.r * .45, 0, Math.cos(1.25) * p.r * 1.3 - p.r * .4, -Math.sin(1.25) * p.r * 1.3); c.fill(); break;
        case 'ball': trail('#ff9a5e', 26); this.ball(c, p.r, 1); break;
        case 'slug': trail('#ff5d5d', 10, .3); G('#ff5d5d', 26); c.rotate(a); c.fillStyle = linG(c, -90, 0, 12, 0, 'rgba(255,90,90,0)', '#ffffff'); c.fillRect(-90, -3, 102, 6); break;
        default: if (p.k[1] === ':') { drawGadShot(this, c, p, a, t, foe); break; } { const col = foe ? '#ff6a5e' : '#8fe9ff'; G(col, p.r * 3); c.rotate(a); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-p.r * 1.8, -p.r * .5, p.r * 3, p.r, p.r * .5); c.fill(); }
      }
      c.restore();
    }
  }
  drawEnemies(c, v, d) {
    const t = this.t, w = this.w;
    for (const e of w.enemies) {
      if (e.x < v.x - 200 || e.x > v.x + v.w + 200 || e.y < v.y - 200 || e.y > v.y + v.h + 200) continue;
      if (e.type === 'mimic' && !e.face) { const k = Object.keys(POWER)[e.id % 8]; this.pickup(c, { id: e.id, k, x: e.x, y: e.y, life: 9 }); if (Math.sin(t * 1.7 + e.id) > .96) { c.save(); c.translate(e.x, e.y); eyes(c, 20, 0, '#ff3b5d', -.1, .14, .3); c.restore(); } continue; }
      const st = e.st, up = e.spawnT > 0 ? clamp(e.spawnT / .8, 0, 1) : 0, tt = st.frz > 0 || (w.stopT > 0) ? e.id : t;
      c.save(); c.translate(e.x, e.y + up * e.s * 2);
      if (up && !ENEMY[e.type].fly) { c.beginPath(); c.rect(-200, -400, 400, 400 + e.s - up * e.s * 2 + 2); c.clip(); } else if (up) c.globalAlpha = 1 - up;
      if (e.el) { const q = ELITES[e.el], r = e.s * (2.3 + .25 * Math.sin(t * 5 + e.id)); shine(c, q[1], 0, 0, r, .8); c.save(); c.rotate(t * .9); c.strokeStyle = q[1]; c.lineWidth = 2.5; c.setLineDash([e.s * .5, e.s * .32]); c.beginPath(); c.arc(0, 0, e.s * 1.62, 0, TAU); c.stroke(); c.setLineDash([]); c.restore(); this.label(c, 0, -e.s - 30, q[0], q[1]); }
      if (e.team !== -1) { c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#5dffa0'), -e.s * 2.2, -e.s * 2.2, e.s * 4.4, e.s * 4.4); c.globalCompositeOperation = 'source-over'; }
      if (e.tele > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .7; c.drawImage(glow('#ff3b3b'), -e.s * 2, -e.s * 2, e.s * 4, e.s * 4); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.save(); if (e.lunge || hyp(e.vx, e.vy) > 700 && !(st.frz > 0)) c.rotate(clamp(e.vx / 2600, -.5, .5)); if (e.veil) c.globalAlpha *= .16; (DRAW2[e.type] || (e.fam === 's' ? drawSkeleton : e.fam === 'b' ? drawBeast : drawZombie))(c, e, tt, e.tele > 0 ? Math.min(1, e.tele * 3) : 0); c.restore();
      c.globalCompositeOperation = 'source-over';
      if (e.flash > 0) { c.globalAlpha = Math.min(1, e.flash * 7); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-e.s, -e.s, e.s * 2, e.s * 2, e.s * .2); c.fill(); c.globalAlpha = 1; }
      const S = e.s;
      if (st.frz > 0) { c.fillStyle = linG(c, -S, -S, S, S, 'rgba(235,253,255,.8)', 'rgba(110,190,240,.55)'); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.roundRect(-S - 6, -S - 6, S * 2 + 12, S * 2 + 12, 7); c.fill(); c.stroke(); }
      if (st.gold > 0) { c.fillStyle = linG(c, -S, -S, S, S, 'rgba(255,248,200,.95)', 'rgba(255,190,50,.88)', 'rgba(200,110,20,.9)'); c.beginPath(); c.roundRect(-S - 2, -S - 2, S * 2 + 4, S * 2 + 4, S * .25); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(-S * .7, -S * .75, S * .5, S * .16); c.fillStyle = '#8a4a10'; c.fillRect(-S * .5, -S * .2, S * .26, S * .3); c.fillRect(S * .24, -S * .2, S * .26, S * .3); if (chance(d * 8)) Fx.add('glow', e.x + rand(-S, S), e.y + rand(-S, S), 0, -30, .5, 12, '#ffd166'); }
      if (e.pin) { const C = ['#ff5dcf', '#ffd166', '#7df3ff', '#7dffa8']; c.save(); c.beginPath(); c.roundRect(-S - 2, -S - 2, S * 2 + 4, S * 2 + 4, S * .25); c.clip(); for (let i = 0; i < 8; i++) { c.fillStyle = C[i % 4]; c.fillRect(-S - 2, -S - 2 + i * (S * 2 + 4) / 8, S * 2 + 4, (S * 2 + 4) / 8 + 1); } c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 8; i++) for (let q = 0; q < 6; q++) c.fillRect(-S + q * S * .36 + (i % 2) * 4, -S + i * S * .25, S * .1, S * .2); c.restore(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -S - 2); c.lineTo(Math.sin(t * 3) * 6, -S - 60); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-S * .35, -S * .2, S * .2, 0, TAU); c.arc(S * .35, -S * .2, S * .2, 0, TAU); c.fill(); c.fillStyle = '#170f2e'; c.fillRect(-S * .4, -S * .25, S * .12, S * .12); c.fillRect(S * .3, -S * .25, S * .12, S * .12); }
      if (e.mark) { const q = S + 16 + Math.sin(t * 6) * 4; c.save(); c.rotate(t * 1.4); c.strokeStyle = '#ffd166'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, q, i * TAU / 4 + .3, i * TAU / 4 + 1.2); c.stroke(); } c.restore(); }
      if (st.bub > 0) { c.fillStyle = 'rgba(190,230,255,.2)'; c.strokeStyle = 'rgba(240,250,255,.95)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, S * 1.6, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(-S * .6, -S * .7, S * .28, 0, TAU); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); }
      if (st.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; c.fillStyle = '#ffe08a'; c.fillRect(Math.cos(a) * S - 4, -S * 1.35 + Math.sin(a) * 6 - 4, 8, 8); }
      if (!e.boss && e.hp < e.maxhp && !e.pile) { const W = S * 2, h = clamp(e.hp / e.maxhp, 0, 1); c.fillStyle = 'rgba(12,6,30,.65)'; c.beginPath(); c.roundRect(-W / 2 - 2, -S - 20, W + 4, 8, 4); c.fill(); c.fillStyle = linG(c, -W / 2, 0, W / 2, 0, '#ff4d6d', '#ffb52e'); c.beginPath(); c.roundRect(-W / 2, -S - 18, W * h, 4, 2); c.fill(); }
      c.restore();
      if (st.burn > 0 && chance(d * 26)) Fx.add('glow', e.x + rand(-S, S), e.y + rand(-S, S), 0, -170, .45, rand(10, 19), pick(['#ff8a3d', '#ffd166'])); if (st.acid > 0 && chance(d * 12)) Fx.add('sq', e.x + rand(-S, S), e.y, 0, 40, .6, 6, '#c8ff5e', { g: 700 });
    }
  }
  drawPlayer(c, p, d) {
    const t = this.t; let q = this.vis.get(p.i); if (!q) this.vis.set(p.i, q = { rot: 0, sq: 0, sv: 0, tr: [], bl: rand(3), lx: 0, ly: 0, vy: 0, hp: p.hp });
    const sk = SKINS[p.skin] || SKINS[0], v = hyp(p.vx, p.vy);
    if (p.down) { c.save(); c.translate(p.x, p.y); c.globalAlpha = .75; drawHero(c, 18, p.skin, { mood: 'hurt', blink: true, rot: .5 }); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 44, 0, TAU); c.stroke(); c.strokeStyle = '#7dffa8'; c.beginPath(); c.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + TAU * p.rev); c.stroke(); c.restore(); this.label(c, p.x, p.y - 64, 'Revive', '#7dffa8'); return; }
    if (p.dead) { q.tr.length = 0; return; }
    if (p.digT > 0) { q.tr.length = 0; if (chance(d * 60)) Fx.burst(p.x + rand(-24, 24), p.y + p.s, 2, ['#8a6a4a', '#d8b48a'], 300, { a: -Math.PI / 2, sp: .8, p: { g: 1300 } }); return; }
    if (p.ropeT > 0) { const cut = p.up['a:swing:cut']; c.strokeStyle = cut ? '#ffb3c6' : '#ffe9b8'; c.lineWidth = cut ? 5 : 4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.rx, p.ry); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(p.rx, p.ry, 8, 0, TAU); c.fill(); }
    // Ribbon trail
    const last = q.tr[q.tr.length - 1]; if (!last || hyp(last[0] - p.x, last[1] - p.y) > 7) { if (last && hyp(last[0] - p.x, last[1] - p.y) > 220) q.tr.length = 0; q.tr.push([p.x, p.y, .32]); } for (const o of q.tr) o[2] -= d * (p.ch ? .5 : 1); while (q.tr.length && q.tr[0][2] <= 0) q.tr.shift();
    const tc = p.flyT > 0 || p.cannT > 0 ? '#ff8a3d' : p.dashT > 0 ? '#8fe9ff' : p.overT > 0 || p.megaT > 0 ? '#ffd166' : sk.t;
    if (q.tr.length > 2) {
      const l = q.tr, n = l.length; c.globalCompositeOperation = 'lighter';
      for (const [wd, al] of [[.95, .5], [.45, .45]]) {
        const L = [], R = []; for (let i = 0; i < n; i++) { const a = l[Math.max(0, i - 1)], b = l[Math.min(n - 1, i + 1)], [nx, ny] = norm(b[1] - a[1], a[0] - b[0], 0, 0), h = p.s * wd * Math.pow(i / (n - 1), .8); L.push([l[i][0] + nx * h, l[i][1] + ny * h]); R.push([l[i][0] - nx * h, l[i][1] - ny * h]); }
        const g = c.createLinearGradient(l[0][0], l[0][1], p.x + .01, p.y + .01); g.addColorStop(0, rgba(tc, 0)); g.addColorStop(1, rgba(wd > .5 ? tc : '#ffffff', al)); c.fillStyle = g; c.beginPath(); L.concat(R.reverse()).forEach(o => c.lineTo(o[0], o[1])); c.fill();
      } c.globalCompositeOperation = 'source-over';
    }
    if (v > SONIC && chance(d * 70)) Fx.add('line', p.x + rand(-p.s, p.s), p.y + rand(-p.s, p.s), -p.vx * .25, -p.vy * .25, .3, 6, tc); if (p.flyT > 0 && chance(d * 80)) Fx.add('glow', p.x, p.y, rand(-90, 90), rand(-90, 90), .5, 26, pick(['#ff8a3d', '#ffd166']));
    // Squash spring reacts to velocity changes
    const dv = clamp((q.vy - p.vy) / 1100, -1, 1); q.vy = p.vy; q.sv += (-q.sq * 420 - q.sv * 17) * d + (dv < -.12 ? 0 : 0) + (dv > .22 ? dv * 6 : 0); q.sq = clamp(q.sq + q.sv * d, -.28, .38);
    if (p.ground || p.grip) { const a = Math.round(q.rot / (Math.PI / 2)) * Math.PI / 2; q.rot = damp(q.rot, a, 18, d); } else q.rot += (p.vx * .0052 + (p.dashT > 0 ? 14 : 0) + (p.spinT > 0 ? 26 : 0)) * d * (p.ch ? .35 : 1);
    q.bl -= d; if (q.bl < -.12) q.bl = rand(1.5, 4.5); const [ax, ay] = p.ch ? [p.ax, p.ay] : v > 90 ? norm(p.vx, p.vy) : [Math.sign(p.cx - p.x) * .6, 0]; q.lx = damp(q.lx, ax, 14, d); q.ly = damp(q.ly, ay, 14, d);
    c.save(); c.translate(p.x, p.y);
    c.globalCompositeOperation = 'lighter'; const gr = p.s * (2.6 + (p.over ? 1 + .4 * Math.sin(t * 30) : 0)); c.globalAlpha = .5; c.drawImage(glow(p.over > 1 ? '#ff5dcf' : p.over || p.nextOver || p.overT > 0 ? '#ffd166' : sk.t), -gr, -gr, gr * 2, gr * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (p.ch) c.translate(rand(-1, 1) * p.pw * (1 + p.over * 1.5), rand(-1, 1) * p.pw * (1 + p.over * 1.5));
    c.globalAlpha = p.ghostT > 0 || p.smokeT > 0 ? .4 + .15 * Math.sin(t * 9) : p.inv > .2 && p.shT <= 0 ? .55 + .45 * Math.sin(t * 38) : 1;
    drawHero(c, p.s, p.skin, { rot: q.rot, st: p.ch ? -.16 * p.pw : clamp((v - 200) / 4200, 0, .34), sa: p.ch ? Math.atan2(p.ay, p.ax) : Math.atan2(p.vy, p.vx), sq: q.sq, lx: q.lx, ly: q.ly, mood: p.ch ? 'charge' : p.hp < p.maxhp * .3 ? 'hurt' : v > 600 ? 'fast' : '', blink: q.bl < 0 }); c.globalAlpha = 1;
    if (p.st.frz > 0) { c.fillStyle = 'rgba(190,240,255,.6)'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(-p.s - 6, -p.s - 6, p.s * 2 + 12, p.s * 2 + 12, 7); c.fill(); c.stroke(); }
    if (p.st.bub > 0) { c.fillStyle = 'rgba(190,230,255,.22)'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, p.s * 1.7, 0, TAU); c.fill(); c.stroke(); }
    if (p.shT > 0) { const R = p.s * 1.85 + Math.sin(t * 24) * 2, a = Math.min(1, p.shT * 4), g = c.createRadialGradient(0, 0, R * .45, 0, 0, R); g.addColorStop(0, `rgba(140,180,255,0)`); g.addColorStop(1, `rgba(150,190,255,${.6 * a})`); c.fillStyle = g; c.strokeStyle = `rgba(235,244,255,${a})`; c.lineWidth = 4; c.save(); c.rotate(t * 2.4); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i / 6 * TAU) * R, Math.sin(i / 6 * TAU) * R); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    if (p.bar > 0) { c.strokeStyle = rgba('#7dffa8', clamp(p.bar / 60, .2, .9)); c.lineWidth = 3; c.beginPath(); c.roundRect(-p.s - 7, -p.s - 7, p.s * 2 + 14, p.s * 2 + 14, 12); c.stroke(); }
    if (p.up.souls || p.souls) for (let i = 0; i < p.souls; i++) { const a = t * 2 + i / Math.max(1, p.souls) * TAU; c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#8dffef'), Math.cos(a) * 52 - 9, Math.sin(a) * 52 - 9, 18, 18); c.globalCompositeOperation = 'source-over'; }
    for (let i = 0; i < (p.bones || 0); i++) { const a = -t * 2.6 + i / p.bones * TAU; c.save(); c.translate(Math.cos(a) * 46, Math.sin(a) * 46); c.rotate(a + 1.6); c.fillStyle = '#ffffff'; c.fillRect(-9, -2.5, 18, 5); for (const x of [-9, 9]) for (const y of [-3, 3]) c.fillRect(x - 3, y - 3, 6, 6); c.restore(); }
    if (p.rockT > 0 && chance(d * 60)) Fx.add('glow', p.x + rand(-10, 10), p.y + p.s, rand(-60, 60), rand(160, 420), .35, rand(12, 22), pick(['#ff8a3d', '#ffd166']));
    if (p.bumpT > 0) { c.strokeStyle = rgba('#ff8ad6', .7 + .3 * Math.sin(t * 14)); c.lineWidth = 4; c.beginPath(); c.arc(0, 0, p.s * 1.55, 0, TAU); c.stroke(); }
    if (p.volt > .3 && chance(p.volt * .3)) Fx.add('line', p.x + rand(-20, 20), p.y + rand(-20, 20), rand(-260, 260), rand(-260, 260), .2, 5, '#9fe8ff');
    // Sling pips and focus ring
    const mine = p.i === Fx.me, n = p.maxSlings; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 15, on = i < p.slings || p.freeT > 0, y = p.s + 20; c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.globalAlpha = mine ? 1 : .5; c.fillStyle = 'rgba(12,6,30,.6)'; c.fillRect(-6, -6, 12, 12); c.fillStyle = on ? (p.freeT > 0 ? '#6ff7ff' : '#ffffff') : 'rgba(255,255,255,.18)'; c.fillRect(-4, -4, 8, 8); c.restore(); }
    if (mine && p.ch) { c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, p.s * 2.3, 0, TAU); c.stroke(); c.strokeStyle = p.focus > .3 ? '#cfe6ff' : '#ff8a9a'; c.beginPath(); c.arc(0, 0, p.s * 2.3, -Math.PI / 2, -Math.PI / 2 + TAU * p.focus); c.stroke(); }
    c.restore();
    if (this.w.players.length > 1 && !mine) { this.label(c, p.x, p.y - p.s - 26, p.name, p.team === (this.w.players[Fx.me] || p).team ? '#bfffd6' : '#ffb3bf'); const W = 56; c.fillStyle = 'rgba(12,6,30,.65)'; c.fillRect(p.x - W / 2 - 2, p.y - p.s - 21, W + 4, 8); c.fillStyle = sk.t; c.fillRect(p.x - W / 2, p.y - p.s - 19, W * clamp(p.hp / p.maxhp, 0, 1), 4); }
  }
  label(c, x, y, s, col) { c.font = '600 16px Rubik, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,6,28,.7)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  drawAim(c, p) {
    if (!p.ch || p.pw < .08 || p.dead) return; const w = this.w, col = p.over > 1 ? '#ff5dcf' : p.over ? '#ffd166' : mix('#ffffff', '#ffb52e', p.pw * .8), v = slingV(p.pw, p.over > 1 ? 2 : p.over || p.nextOver || p.overT > 0 ? 1 : 0);
    // Rubber band
    const L = 26 + p.pw * 92 + p.over * 14, bx = p.x - p.ax * L, by = p.y - p.ay * L, nx = -p.ay * p.s * .85, ny = p.ax * p.s * .85; c.lineCap = 'round'; c.strokeStyle = rgba(col, .9); c.lineWidth = 7 - p.pw * 3; c.beginPath(); c.moveTo(p.x + nx, p.y + ny); c.lineTo(bx, by); c.lineTo(p.x - nx, p.y - ny); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(bx, by, 8 + p.over * 2, 0, TAU); c.fill();
    const none = p.slings <= 0 && !(p.freeT > 0), dash = p.up.dash && !p.ground && p.slings <= (p.up.dash2 ? 2 : 1) && !(p.freeT > 0); let x = p.x, y = p.y, vx = p.ax * v, vy = p.ay * v, b = 0; const eagle = p.up.eagle, N = eagle ? 88 : 30; c.fillStyle = none ? '#ff6f86' : '#ffffff';
    for (let i = 1; i < N; i++) { for (let k = 0; k < 2; k++) { if (!dash) vy += G * p.grav * w.map.grav / 110; const X = x + vx / 110, Y = y + vy / 110; if (w.hits(X, y, p.s - 3)) { if (!eagle || ++b > 4) { i = N; break; } vx *= -.8; } else x = X; if (w.hits(x, Y, p.s - 3)) { if (!eagle || ++b > 4 || vy > 0) { i = N; break; } vy *= -.6; } else y = Y; } if (dash && i > 14) break; if (i % 2 === 0 && i < N) { c.globalAlpha = 1 - i / N; const s = 5.5 * (1 - i / N * .6); c.save(); c.translate(x, y); c.rotate(i * .3 + this.t * 3); c.fillRect(-s, -s, s * 2, s * 2); c.restore(); } } c.globalAlpha = 1;
  }

  // Aim line while an ability button is dragged on a touch screen
  drawAbAim(c, p, [ax, ay]) { if (p.dead) return; c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(ay, ax)); c.lineCap = 'round'; c.strokeStyle = 'rgba(125,243,255,.9)'; c.lineWidth = 6; c.setLineDash([4, 18]); c.lineDashOffset = -this.t * 90; c.beginPath(); c.moveTo(p.s + 16, 0); c.lineTo(330, 0); c.stroke(); c.setLineDash([]); c.fillStyle = '#7df3ff'; c.beginPath(); c.moveTo(362, 0); c.lineTo(332, -16); c.lineTo(340, 0); c.lineTo(332, 16); c.fill(); c.restore(); }

  // ---- frame ----
  frame(d, me, o = {}) {
    const c = this.c, w = this.w, cam = this.cam; if (!w) return; this.t += d; const f = w.players[me] && !(w.players[me].dead && !w.players[me].down) ? w.players[me] : o.spect || w.players[me];
    if (!o.freeze && f) {
      const v = hyp(f.vx, f.vy), z = this.base * (1.04 - clamp(v / 6500, 0, .2) + (f.ch ? .05 * f.pw : 0)) * (o.zoom || 1); cam.z = damp(cam.z, z, f.ch ? 6 : 3, d); // The look-ahead is eased on its own, so bouncing off a wall does not yank the picture around
      const ld = this.lead, mx = Math.min(300, this.W / cam.z * .17), my = Math.min(180, this.H / cam.z * .16); ld[0] = damp(ld[0], clamp(f.vx * .27, -mx, mx), 3.2, d); ld[1] = damp(ld[1], clamp(f.vy * .18, -my, my), 3.2, d); let tx = f.x + ld[0], ty = f.y + ld[1] - 30; if (w.map.goal) ty -= 90; if (f.ch) { tx += f.ax * f.pw * 130; ty += f.ay * f.pw * 90; }
      cam.x = damp(cam.x, tx, 8, d); cam.y = damp(cam.y, ty, 8, d);
    }
    const vw = this.W / cam.z, vh = this.H / cam.z; const lim = (v, half, max, pad) => max + pad * 2 < half * 2 ? max / 2 : clamp(v, half - pad, max - half + pad); cam.x = lim(cam.x, vw / 2, w.pw, 40); cam.y = lim(cam.y, vh / 2, w.ph, w.map.openBottom ? 0 : 20); // Phones held upright: keep the floor above the buttons
    if (this.small && !o.menu && !w.map.openBottom && this.H > this.W && f && w.ph > vh) cam.y = Math.max(cam.y, Math.min(f.y + 40, w.ph - vh / 2 + 120 / cam.z));
    Fx.cam.x = cam.x; Fx.cam.y = cam.y;
    const sh = Fx.shake * Fx.shake * 26 * (o.shake ?? 1), sx = Math.sin(this.t * 71) * sh, sy = Math.cos(this.t * 83) * sh, v = { x: cam.x - vw / 2, y: cam.y - vh / 2, w: vw, h: vh }; this.view = v;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.backdrop(c, d);
    const S = this.dpr * cam.z; c.setTransform(S, 0, 0, S, (-v.x + sx) * S, (-v.y + sy) * S);
    const back = () => { for (let y = Math.floor(v.y / CH); y <= Math.floor((v.y + vh) / CH); y++) for (let x = Math.floor(v.x / CH); x <= Math.floor((v.x + vw) / CH); x++) if (x >= 0 && y >= 0 && x * CH < w.pw && y * CH < w.ph) { const k = this.chunk(x, y); if (k.any) c.drawImage(k, x * CH, y * CH, CH + .6, CH + .6); } };
    // Darken outside the map edges
    c.fillStyle = this.th.tile[1]; if (v.x < 0) c.fillRect(v.x - 60, v.y - 60, -v.x + 60, vh + 120); if (v.x + vw > w.pw) c.fillRect(w.pw, v.y - 60, vw, vh + 120); if (v.y < 0) c.fillRect(v.x - 60, v.y - 60, vw + 120, -v.y + 60); if (v.y + vh > w.ph && !w.map.openBottom) c.fillRect(v.x - 60, w.ph, vw + 120, vh);
    this.mend(v); back(); this.drawChips(c, v); this.drawTraps(c, v, d); this.drawProps(c, v, d); this.drawZones(c, d); Fx.draw(c, false, v); for (const k of w.picks) this.pickup(c, k); this.drawEnemies(c, v, d); for (const p of w.players) this.drawPlayer(c, p, d); this.drawProjs(c, d); this.drawPools(c, v, d); if (w.players[me] && !o.menu) { this.drawAim(c, w.players[me]); if (o.aim) this.drawAbAim(c, w.players[me], o.aim); } Fx.draw(c, true, v);
    if (w.map.openBottom) { c.fillStyle = linG(c, 0, w.ph - 190, 0, w.ph + 60, rgba(this.th.sky[3], 0), rgba(this.th.sky[3], .9)); c.fillRect(v.x - 60, w.ph - 190, vw + 120, 420); }
    // Screen space
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.weather(c, d); const W = this.W, H = this.H;
    if (f && !o.menu) { const sp = hyp(f.vx, f.vy); if (sp > 1050 && !f.dead) { const k = clamp((sp - 1050) / 1000, 0, 1), a = Math.atan2(f.vy, f.vx); c.save(); c.globalCompositeOperation = 'lighter'; c.translate(W / 2, H / 2); c.rotate(a); c.strokeStyle = `rgba(255,255,255,${.09 + .16 * k})`; c.lineWidth = 2; c.beginPath(); const R = hyp(W, H) / 2; for (let i = 0; i < 26; i++) { const y = (hash(i, Math.floor(this.t * 24)) - .5) * R * 2, x = (hash(i + 40, Math.floor(this.t * 24)) - .5) * R * 2; if (Math.abs(y) < H * .16) continue; c.moveTo(x, y); c.lineTo(x + 120 + 200 * k, y); } c.stroke(); c.restore(); } }
    if (w.stopT > 0) { c.globalCompositeOperation = 'saturation'; c.fillStyle = `rgba(128,128,128,${Math.min(.85, w.stopT * 2)})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(120,150,255,.1)'; c.fillRect(0, 0, W, H); }
    const veil = (v, a) => { c.globalAlpha = a; c.drawImage(v, 0, 0, W, H); c.globalAlpha = 1; };
    if (!TOUCH) { if (!this.vig) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, hyp(W, H) * .56); g.addColorStop(0, 'rgba(8,3,28,0)'); g.addColorStop(1, 'rgba(8,3,28,.5)'); this.vig = g; } c.fillStyle = this.vig; c.fillRect(0, 0, W, H); }
    this.foc = damp(this.foc || 0, f && f.ch && f.focus > 0 ? 1 : 0, 12, d); if (this.foc > .02) veil(this.veil('focus', '#1a1e6e', H * .28, H * .95), .5 * this.foc);
    Fx.red = Math.max(0, (Fx.red || 0) - d * 2); const low = f && !f.dead && f.hp < f.maxhp * .3 ? .28 + .14 * Math.sin(this.t * 6) : 0, rd = Math.max(low, Fx.red * .6); if (rd > .01 && !o.menu) veil(this.veil('red', '#ff1e46', H * .35, hyp(W, H) * .55), Math.min(1, rd));
    if (Fx.flash > 0) { c.fillStyle = `rgba(255,255,255,${Fx.flash * .55 * (o.shake === 0 ? .3 : 1)})`; c.fillRect(0, 0, W, H); }
    if (!o.menu) this.pointers(c, me); if (!o.freeze) this.pre(v, TOUCH ? 1.5 : 2.5);
  }
  pickup(c, k) {
    const P = POWER[k.k], t = this.t, y = k.y + Math.sin(t * 3 + k.id) * 5, bl = k.life < 3 && Math.sin(t * 16) < 0; if (bl) return; c.save(); c.translate(k.x, y); c.globalCompositeOperation = 'lighter'; c.drawImage(glow(P.c), -52, -52, 104, 104); c.globalCompositeOperation = 'source-over'; c.save(); c.rotate(Math.PI / 4 + Math.sin(t * 2 + k.id) * .12); c.fillStyle = linG(c, -17, -17, 17, 17, '#ffffff', P.c); c.beginPath(); c.roundRect(-16, -16, 32, 32, 7); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke(); c.restore();
    c.fillStyle = mix(P.c, '#1a0a30', .72); c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    switch (k.k) { case 'heart': c.moveTo(0, 9); c.bezierCurveTo(-16, -2, -7, -12, 0, -4); c.bezierCurveTo(7, -12, 16, -2, 0, 9); c.fill(); break; case 'over': c.moveTo(3, -10); c.lineTo(-7, 2); c.lineTo(-1, 2); c.lineTo(-3, 10); c.lineTo(7, -2); c.lineTo(1, -2); c.fill(); break; case 'free': c.ellipse(-5, 0, 5, 5, 0, 0, TAU); c.moveTo(10, 0); c.ellipse(5, 0, 5, 5, 0, 0, TAU); c.stroke(); break; case 'aegis': c.moveTo(0, -10); c.lineTo(8, -6); c.quadraticCurveTo(8, 5, 0, 10); c.quadraticCurveTo(-8, 5, -8, -6); c.fill(); break; case 'nova': for (let i = 0; i < 16; i++) c.lineTo(Math.cos(i / 16 * TAU) * (i % 2 ? 5 : 11), Math.sin(i / 16 * TAU) * (i % 2 ? 5 : 11)); c.fill(); break; case 'freeze': for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(-Math.cos(a) * 10, -Math.sin(a) * 10); } c.stroke(); break; case 'giant': c.moveTo(0, -10); c.lineTo(8, 0); c.lineTo(3, 0); c.lineTo(3, 9); c.lineTo(-3, 9); c.lineTo(-3, 0); c.lineTo(-8, 0); c.fill(); break; default: c.moveTo(9, -9); c.quadraticCurveTo(-2, -8, -5, 0); c.lineTo(0, 5); c.quadraticCurveTo(8, 2, 9, -9); c.moveTo(-6, 3); c.lineTo(-10, 10); c.lineTo(-3, 6); c.fill(); }
    c.restore();
  }
  weather(c, d) {
    const th = this.th, W = this.W, H = this.H, k = th.weather, cam = this.cam; if (k === 'stars') return; const n = (k === 'blizzard' ? 130 : k === 'snow' ? 110 : 40) * (Fx.lite ? .5 : 1), blow = k === 'blizzard' ? 620 : k === 'snow' ? 60 : 16, fall = k === 'snow' ? 75 : k === 'blizzard' ? 170 : k === 'ember' ? -70 : 10; c.fillStyle = th.dust;
    for (let i = 0; i < n; i++) { const s = this.snow[i]; s[0] += blow * s[2] * d / W; s[1] += fall * s[2] * d / H; const x = (((s[0] * W + Math.sin(this.t * .8 + s[3]) * 22 - cam.x * s[2] * .5) % W) + W) % W, y = (((s[1] * H - cam.y * s[2] * .5) % H) + H) % H; c.globalAlpha = (k === 'snow' || k === 'blizzard' ? .8 : .34 + .2 * Math.sin(this.t * 2 + s[3])) * s[2]; const r = (k === 'snow' || k === 'blizzard' ? 4.6 : 3.2) * s[2]; if (k === 'blizzard') c.fillRect(x, y, r * 5, r * .8); else if (k === 'snow') { const q = r * .8; c.drawImage(this.sprite('flake', 8, 8, c => { c.fillStyle = th.dust; c.beginPath(); c.arc(4, 4, 3.6, 0, TAU); c.fill(); }), x - q, y - q, q * 2, q * 2); } else c.fillRect(x, y, r, r); }
    if (k === 'fog') { c.globalAlpha = .13; for (let i = 0; i < 5; i++) { const x = ((i * W * .33 + this.t * 24 - cam.x * .3) % (W * 1.6) + W * 1.6) % (W * 1.6) - W * .3; c.drawImage(glow('#cfd6ff'), x - W * .3, H * .6, W * .6, H * .55); } } c.globalAlpha = 1;
  }
  // Arrows at the screen edge for the other player and bosses
  pointers(c, me) {
    const w = this.w, v = this.view, z = this.cam.z, W = this.W, H = this.H, l = []; w.players.forEach((p, i) => { if (i !== me && (!p.dead || p.down)) l.push([p.x, p.y, (SKINS[p.skin] || SKINS[0]).t]); }); for (const e of w.enemies) if (e.boss) l.push([e.x, e.y, '#ff4d6d']); if (w.map.goal) l.push([w.map.goal.x, w.map.goal.y, '#ffd166']);
    for (const [x, y, col] of l) { const X = (x - v.x) * z, Y = (y - v.y) * z; if (X > -10 && X < W + 10 && Y > -10 && Y < H + 10) continue; const px = clamp(X, 34, W - 34), py = clamp(Y, 90, H - 110), a = Math.atan2(Y - py, X - px); c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = 'rgba(12,6,30,.6)'; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(13, 0); c.lineTo(-7, -9); c.lineTo(-3, 0); c.lineTo(-7, 9); c.fill(); c.restore(); }
  }
}
// Map thumbnail for the menus
function drawThumb(cv, id) {
  const m = getMap(id), th = THEMES[m.theme], c = cv.getContext('2d'), W = cv.width, H = cv.height, full = !m.goal, vw = full ? m.w : 92, k = Math.min(W / vw, H / m.h) * (full ? 1 : 1.12), sc = Math.max(k, W / vw), ox = 0, oy = H - m.h * sc;
  const g = c.createLinearGradient(0, 0, 0, H); th.sky.forEach((s, i) => g.addColorStop([0, .34, .7, 1][i], s)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5; c.drawImage(glow(th.sky[3]), W * .45, -H * .2, H * 1.1, H * 1.1); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const col = { [ICE]: '#d9f6ff', [CRUMBLE]: mix(th.tile[0], '#e8b98a', .6), [PLAT]: th.rim, [WATER]: '#4fb6f0', [LAVA]: '#ff7a2b', [ACID]: '#a5e63d', [RUBBER]: '#ff8ad6' };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < vw; x++) { const t = m.get(x, y); if (!t) continue; const X = ox + x * sc, Y = oy + y * sc; if (isSpike(t)) { c.fillStyle = '#ffffff'; c.fillRect(X + sc * .3, Y + sc * .4, sc * .4, sc * .6); continue; } c.fillStyle = t === SOLID ? mix(th.tile[0], th.tile[1], y / m.h) : col[t]; c.fillRect(X, Y, sc + .6, t === PLAT ? sc * .35 : sc + .6); if ((t === SOLID || t === ICE) && !m.get(x, y - 1)) { c.fillStyle = th.rim; c.fillRect(X, Y, sc + .6, sc * .25); } }
  for (const p of m.portals) for (const [x, y] of [[p.x, p.y], [p.x2, p.y2]]) { c.fillStyle = p.c; c.beginPath(); c.arc(ox + x / T * sc, oy + y / T * sc, sc * .8, 0, TAU); c.fill(); } for (const s of m.saws) { c.fillStyle = '#eef1ff'; c.beginPath(); c.arc(ox + s.x / T * sc, oy + s.y / T * sc, sc * .75, 0, TAU); c.fill(); }
}
