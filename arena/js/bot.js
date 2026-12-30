'use strict';
// The bot plays with the same controls you have. It picks slings by simulating candidate flights.
class Bot {
  constructor(p, level = 1) {
    this.p = p; this.lv = level; this.cd = .6; this.plan = null; this.hold = 0; this.seen = new Set(); this.visit = new Map(); this.abT = 3;
    this.err = [.2, .08, .02][level]; this.wait = [.75, .34, .12][level]; this.react = [.35, .72, .94][level];
  }
  goal(w) {
    const p = this.p, out = this.wayOut(w); if (out) return out;
    if (w.mode === 'rush') return { x: w.map.goal.x, y: w.map.goal.y, rush: 1 };
    const down = w.players.find(q => q.down && q.team === p.team && q !== p);
    if (down) return { x: down.x, y: down.y, vx: 0, vy: 0, soft: 1 };
    if (p.hp < p.maxhp * .4) { const h = w.picks.find(k => k.k === 'heart' && hyp(k.x - p.x, k.y - p.y) < 900); if (h) return { x: h.x, y: h.y, vx: 0, vy: 0, soft: 1 }; }
    let e = w.nearest(p.team, p.x, p.y, 1500);
    if (w.mode === 'duel') { let o = null, od = 1e9; for (const q of w.players) { const d = hyp(q.x - p.x, q.y - p.y); if (q.team !== p.team && !q.dead && d < od) { o = q; od = d; } } if (o && (!e || hyp(e.x - p.x, e.y - p.y) > 210)) e = o; }
    if (e) return e;
    const k = w.picks[0]; if (k) return { x: k.x, y: k.y, vx: 0, vy: 0, soft: 1 };
    const f = w.players.find(q => q !== p && !q.dead);
    return f ? { x: f.x, y: f.y - 60, vx: 0, vy: 0, soft: 1 } : { x: w.pw / 2, y: w.ph / 2, vx: 0, vy: 0, soft: 1 };
  }
  // Inside a hole that somebody broke into the ground: the next corner on the way to open air
  wayOut(w) {
    const at = (x, y) => y * w.w + x, a = at(Math.floor(this.p.x / T), Math.floor(this.p.y / T)); if (!w.broke.has(a) || !isSolid(w.map.tiles[a])) return null;
    const from = new Map([[a, -1]]), l = [a];
    for (let n = 0; n < l.length; n++) {
      const i = l[n]; if (!isSolid(w.map.tiles[i])) { const way = []; for (let q = i; q !== -1; q = from.get(q)) way.push(q); const q = way[Math.max(0, way.length - 4)]; return { x: (q % w.w + .5) * T, y: (((q / w.w) | 0) + .5) * T, vx: 0, vy: 0, soft: 1 }; }
      for (const q of [i - w.w, i - 1, i + 1, i + w.w]) if (!from.has(q) && q >= 0 && q < w.tiles.length && !isSolid(w.tiles[q])) { from.set(q, i); l.push(q); }
    }
    return null;
  }
  score(w, ax, ay, v, g) {
    const p = this.p, dt = 1 / 45, s = p.s - 2;
    let x = p.x, y = p.y, vx = ax * v, vy = ay * v, best = 1e9, sc = 0, por = p.porT, landed = false;
    for (let i = 0; i < 50; i++) {
      const t = i * dt;
      vy += G * p.grav * w.map.grav * dt; por -= dt;
      let nx = x + vx * dt, ny = y + vy * dt;
      if (w.hits(nx, y, s)) { vx *= -.8; nx = x; }
      if (w.hits(x, ny, s) || (vy > 0 && w.at(x, ny + s) === PLAT && w.at(x, y + s) !== PLAT)) { if (vy > 0) landed = true; vy *= -.3; ny = y; vx *= .7; }
      x = nx; y = ny;
      const a = w.at(x, y + s * .8), b = w.at(x, y - s * .8);
      if (a === LAVA || a === ACID || isSpike(a) || isSpike(b) || y > w.ph) { sc -= 900 - i * 9; break; }
      if (i % 2) for (let k = 0; k < w.sawp.length; k++) { const q = w.sawAt(k, w.tt + t); if (hyp(q[0] - x, q[1] - y) < w.sawp[k].r + s + 10) { sc -= 520 - i * 7; k = 99; } }
      for (let l = 0; l < w.map.lasers.length; l++) if (w.las[l] && i < 22) { const q = w.map.lasers[l]; if (segDist(x, y, q.x, q.y, q.x2, q.y2) < s + 8) { sc -= 320; break; } }
      if (por <= 0) for (const q of w.map.portals) { if (hyp(q.x - x, q.y - y) < s + 24) { x = q.x2; y = q.y2; por = .5; break; } if (hyp(q.x2 - x, q.y2 - y) < s + 24) { x = q.x; y = q.y; por = .5; break; } }
      if (!g.rush) {
        const d = hyp(g.x + (g.vx || 0) * t * .6 - x, g.y + (g.vy || 0) * t * .25 - y);
        if (d < best) best = d;
        if (d < (g.s || 20) + s + 6) { sc += g.soft ? 420 : 520 + Math.min(300, hyp(vx, vy) * .3); break; }
      }
      for (const k of w.picks) if (hyp(k.x - x, k.y - y) < 46) { sc += 5; break; }
      if (landed) break;
    }
    if (g.rush) { sc += (x - p.x) * 1.1; sc -= (this.visit.get(Math.floor(x / 150) + ',' + Math.floor(y / 150)) || 0) * 70; } else sc -= (best - hyp(g.x - p.x, g.y - p.y)) * .8; // progress, so far-away targets still count
    if (landed) sc += this.unsafe(w, x, y) ? -260 : 50;
    return sc;
  }
  // True if standing here means a saw, laser or icicle will come by
  unsafe(w, x, y) {
    const s = this.p.s + 10;
    return w.map.saws.some(q => segDist(x, y, q.x, q.y, q.x2, q.y2) < q.r + s) || w.map.lasers.some(q => segDist(x, y, q.x, q.y, q.x2, q.y2) < s) || w.fallers.some(f => f.st < 3 && Math.abs(f.x - x) < 66 && y > f.y && y < f.y + 700);
  }
  think(w, d) {
    const p = this.p;
    if (p.dead) { p.ch = false; this.plan = null; return; }
    this.cd -= d; this.abT -= d;
    const g = this.goal(w), hum = w.players.find(q => q !== p && !q.ai) || w.players.find(q => q !== p);
    p.cx = g.x; p.cy = g.y;
    // In a co-op race the bot never gets left behind
    if (w.mode === 'rush' && hum && !hum.dead && Math.abs(hum.x - p.x) > 1500) { w.fx('tele', p.x, p.y, '#ffffff'); p.x = hum.x; p.y = hum.y; p.vx = hum.vx * .5; p.vy = -500; p.inv = 1; w.fx('tele', p.x, p.y, '#ffffff'); this.plan = null; p.ch = false; }
    // Shield: react once to each incoming threat
    if (p.shN > 0 && p.shT <= 0 && p.inv <= 0) {
      let th = null;
      for (const q of w.projs) if (q.team !== p.team && hyp(q.x - p.x, q.y - p.y) < 110 && (p.x - q.x) * q.vx + (p.y - q.y) * q.vy > 0) { th = 'j' + q.id; break; }
      if (!th) for (const e of w.foes(p.team)) if (!e.dead && !e.pile && hyp(e.x - p.x, e.y - p.y) < e.s + 95 && (e.isP ? hyp(e.vx, e.vy) > 520 && hyp(e.vx, e.vy) > hyp(p.vx, p.vy) * 1.1 : e.lunge || e.tele > 0 && e.tele < .1)) { th = 'e' + (e.isP ? 'p' + Math.floor(w.t * 2) : e.id + Math.floor(w.t)); break; }
      if (!th) { const t = w.at(p.x + p.vx * .13, p.y + p.vy * .13 + p.s); if (t === LAVA || t === ACID || isSpike(t)) th = 'h' + Math.floor(w.t * 1.5); }
      if (th && !this.seen.has(th)) { this.seen.add(th); if (this.seen.size > 60) this.seen.clear(); if (chance(this.react)) w.shield(p); }
    }
    if (this.abT <= 0 && !g.rush && !g.soft && p.abil.length && hyp(g.x - p.x, g.y - p.y) < 620) { const i = randi(0, p.abil.length - 1); if (p.abil[i].n > 0) w.ability(p, i); this.abT = [5, 2.6, 1.2][this.lv]; }
    if (p.ch) {
      this.hold -= d;
      if (this.hold <= 0) {
        const q = this.plan, e = rand(-this.err, this.err), c = Math.cos(e), s = Math.sin(e), ax = q.ax * c - q.ay * s, ay = q.ax * s + q.ay * c;
        w.sling(p, ax, ay, q.pw, p.over); this.plan = null; this.cd = this.wait * rand(.7, 1.4);
      }
      return;
    }
    const flee = p.ground && this.lv && this.unsafe(w, p.x, p.y);
    if ((this.cd > 0 && !(flee && this.cd < this.wait * .8)) || p.slings <= 0 && !(p.freeT > 0)) return;
    if (!p.ground && p.vy < -170 && hyp(p.vx, p.vy) > 400 && this.lv < 2) return;
    if (g.rush) { const k = Math.floor(p.x / 150) + ',' + Math.floor(p.y / 150); this.visit.set(k, (this.visit.get(k) || 0) + 1); }
    let b = null, bs = -1e9;
    const n = 18, base = Math.atan2(g.y - p.y - 90, g.x - p.x), opts = [];
    for (let i = 0; i < n; i++) opts.push([i / n * TAU + rand(.2), 1], [i / n * TAU + rand(.2), .55]);
    for (const o of [-.35, -.18, 0, .18]) opts.push([base + o, 1], [base + o, 2]);
    for (const [a, pw] of opts) {
      const ax = Math.cos(a), ay = Math.sin(a); if (p.ground && ay > .3) continue;
      const s = this.score(w, ax, ay, slingV(pw, pw === 2 ? 1 : 0), g) + rand(30);
      if (s > bs) { bs = s; b = { ax, ay, pw: Math.min(1, pw), ov: pw === 2 }; }
    }
    if (!b || (bs < -420 && p.ground && !flee)) { this.cd = .25; return; }
    this.plan = b; this.hold = b.ov ? .62 : [.38, .2, .1][this.lv];
    p.ch = true; p.ax = b.ax; p.ay = b.ay; p.pw = b.pw;
  }
}
const BOT_NAMES = ['Boxby', 'Cornelius', 'Quadra', 'Cubert', 'Tetra', 'Blocky Balboa'];
