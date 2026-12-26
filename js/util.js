'use strict';
// Shared maths helpers and constants. Plain scripts (no modules) so the game runs from a double-click.
const TAU = Math.PI * 2, T = 48;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = (x, y) => Math.sqrt(x * x + y * y); // several times faster than Math.hypot
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function norm(x, y, fx = 0, fy = -1) {
  const l = hyp(x, y);
  return l > 1e-4 ? [x / l, y / l] : [fx, fy];
}
// Distance from point to segment, for lasers and beams.
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
  return hyp(px - x1 - dx * t, py - y1 - dy * t);
}
function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
// Both are called hundreds of times a frame with the same few values, so answers are kept
const memo = f => { const m = new Map(); return (a, b, c) => { const k = a + b + '|' + (c === undefined ? '' : c); let v = m.get(k); if (v === undefined) { if (m.size > 3000) m.clear(); m.set(k, v = f(a, b, c)); } return v; }; };
const rgba = (h, a) => rgbaM(h, Math.round(a * 100) / 100), rgbaM = memo((h, a) => { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; });
const mix = memo((h1, h2, t) => {
  const a = hexRgb(h1), b = hexRgb(h2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
});
function fmtTime(s) {
  s = Math.max(0, s);
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}
// Safari before 16 has no roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
// Phones and tablets
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover:none) and (pointer:coarse)').matches;
const Store = {
  d: null,
  load() { try { this.d = JSON.parse(localStorage.getItem('slingspeed') || '{}'); } catch { this.d = {}; } return this.d; },
  save() { try { localStorage.setItem('slingspeed', JSON.stringify(this.d)); } catch { /* private mode: settings last for this visit only */ } },
};
