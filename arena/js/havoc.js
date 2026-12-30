'use strict';
// Destruction: ground that breaks and grows back, things that blow up, traps that can be knocked out, elites and hordes.
// How much a block takes before it breaks. Everything that is not listed never breaks
const TOUGH = { [SOLID]: 46, [ICE]: 34, [RUBBER]: 70, [PLAT]: 24, [SPU]: 26, [SPD]: 26, [SPR]: 26, [SPL]: 26 };
const MAX_BROKEN = 170; // so there is always something left to stand on
const PROP = {
  crate: { hp: 14, s: 21, m: .9, w: 5 }, barrel: { hp: 10, s: 20, m: 1.1, w: 5 }, tnt: { hp: 10, s: 21, m: 1.2, w: 2 }, cryo: { hp: 10, s: 20, m: 1.1, w: 1.6 },
  drum: { hp: 10, s: 20, m: 1.1, w: 1.6 }, coil: { hp: 16, s: 21, m: 1.5, w: 1.6 }, gas: { hp: 8, s: 18, m: .8, w: 1.8 }, safe: { hp: 150, s: 24, m: 3.5, w: .5 },
};
const PKEYS = Object.keys(PROP);
// Elites: any ordinary enemy can turn up as one. Name, colour, what changes
const ELITES = [null,
  ['Giant', '#ffd166', e => { e.s *= 1.45; e.m *= 2.4; e.dmg *= 1.3; e.maxhp *= 2.6; }],
  ['Swift', '#ffe45e', e => { e.hasteT = 1e9; e.maxhp *= 1.4; }],
  ['Explosive', '#ff8a3d', e => { e.maxhp *= 1.6; }],
  ['Frozen', '#9fe8ff', e => { e.maxhp *= 2; }],
  ['Vampire', '#ff4d6d', e => { e.maxhp *= 1.8; }],
  ['Splitting', '#c8ff5e', e => { e.maxhp *= 1.5; }],
  ['Armoured', '#c9d4e8', e => { e.gd = 4; e.maxhp *= 1.3; }],
  ['Charged', '#c06bff', e => { e.maxhp *= 1.6; e.elT = 2; }],
];
// Hordes: name, from minute, who comes
const HORDES = [
  ['The walking dead', .6, { walker: 7, runner: 4, crawler: 5 }], ['Bat swarm', .8, { bat: 12 }], ['Slime rain', 1, { slime: 9 }], ['Spider nest', 1.5, { spider: 8, nest: 1 }],
  ['Demolition crew', 1.9, { fuse: 5, bomber: 3, hurler: 2 }], ['Mite cloud', 2, { mite: 18 }], ['Bone army', 2.3, { archer: 5, knight: 4, lancer: 3, slinger: 2 }],
  ['Machine uprising', 2.8, { drone: 5, sawbot: 4, breaker: 2, launcher: 2, warden: 1 }], ['Ghost hour', 3.4, { wraith: 4, ninja: 5 }], ['Ground breakers', 4, { worm: 3, golem: 2, hurler: 2, digger: 3 }],
];

Object.assign(World.prototype, {
  // ---- blocks ----
  put(i, t) { const was = this.tiles[i]; if (was === t) return; this.tiles[i] = t; this.chips.delete(i); if (TOUGH[was] || TOUGH[t]) this.dirty.add(i); },
  // Blocks that must stay: the outer walls, the edges of pools, whatever holds a pad or an icicle, starting places and the ground of race courses
  firm(x, y) {
    let f = this.firmMap;
    if (!f) {
      const m = this.map, W = this.w, H = this.h; f = this.firmMap = new Uint8Array(W * H); const set = (a, b) => { if (a >= 0 && b >= 0 && a < W && b < H) f[b * W + a] = 1; };
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { if (a < 2 || a >= W - 2 || b < 2 || !m.openBottom && b >= H - 2 || m.goal && b >= FY) set(a, b); if (isLiquid(m.tiles[b * W + a])) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) set(a + q, b + r); }
      const at = (px, py, q, r) => set(Math.floor(px / T) + q, Math.floor(py / T) + r);
      for (const p of m.pads) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) at(p.x, p.y, q, r);
      for (const p of m.fallers) at(p.x, p.y, 0, -1);
      for (const p of m.spawns.concat(m.checks)) for (let q = -1; q < 2; q++) for (let r = 0; r < 5; r++) at(p.x, p.y, q, r);
    }
    return f[y * this.w + x] === 1;
  },
  // Damages one block. Returns 1 if it broke
  wreck(x, y, dmg) {
    const t = this.get(x, y), i = y * this.w + x; if (this.remote || dmg <= 0) return 0;
    if (t === CRUMBLE) { if (dmg < 10) { this.crumble(x, y); return 0; } this.crumbs.set(i, { t: 5, st: 1 }); this.setT(x, y, E); return 1; }
    const h = TOUGH[t]; if (!h || this.firm(x, y) || this.broke.size >= MAX_BROKEN) return 0;
    const c = this.chips.get(i) || { d: 0, t: 0, l: 0 }; c.d += dmg / h; c.t = 9;
    if (c.d >= 1) { this.broke.set(i, { t, l: rand(17, 26) }); this.setT(x, y, E); return 1; }
    const l = c.d > .6 ? 2 : c.d > .18 ? 1 : 0; if (l !== c.l) { c.l = l; this.tileq.push([i, -1 - l]); } this.chips.set(i, c); return 0;
  },
  // Damages all blocks and traps around a point, most in the middle
  quake(x, y, r, dmg) {
    if (this.remote) return 0; let n = 0; const a = Math.max(0, Math.floor((x - r) / T)), b = Math.min(this.w - 1, Math.floor((x + r) / T)), c = Math.max(0, Math.floor((y - r) / T)), e = Math.min(this.h - 1, Math.floor((y + r) / T));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) { if (!this.tiles[j * this.w + i]) continue; const d = Math.max(0, hyp(i * T + 24 - x, j * T + 24 - y) - 22); if (d < r) n += this.wreck(i, j, dmg * (1 - .7 * d / r)); }
    if (n) this.fx('rubble', x, y, n, r);
    if (dmg >= 24) {
      this.sawp.forEach((s, i) => { if (!(this.sawOff[i] > 0) && hyp(s.x - x, s.y - y) < r + s.r) this.knockOut(this.sawOff, i, s.x, s.y); });
      this.map.lasers.forEach((l, i) => { if (!(this.lasOff[i] > 0)) for (const [p, q] of [[l.x, l.y], [l.x2, l.y2]]) if (hyp(p - x, q - y) < r + 14) { this.knockOut(this.lasOff, i, p, q); break; } });
    }
    return n;
  },
  knockOut(l, i, x, y) { l[i] = 25; this.fx('wrecked', x, y); },
  // Every broken block of the holes that players are in. They wait, otherwise a player deep inside would be walled in
  holes() {
    const s = new Set(), l = []; for (const p of this.players) if (!p.dead) for (let y = Math.floor((p.y - p.s - 30) / T); y <= Math.floor((p.y + p.s + 30) / T); y++) for (let x = Math.floor((p.x - p.s - 30) / T); x <= Math.floor((p.x + p.s + 30) / T); x++) l.push(y * this.w + x);
    while (l.length) { const i = l.pop(); if (s.has(i) || !this.broke.has(i)) continue; s.add(i); l.push(i - 1, i + 1, i - this.w, i + this.w); }
    return s;
  },
  // Broken blocks come back one by one, never on top of somebody
  regrow(d) {
    for (const [i, c] of this.chips) if ((c.t -= d) <= 0) { this.chips.delete(i); if (c.l) this.tileq.push([i, -4]); }
    if (!this.broke.size) return; let all = null, hold = null;
    for (const [i, b] of this.broke) {
      if ((b.l -= d) > 0) continue; hold = hold || this.holes(); if (hold.has(i)) { b.l = .6; continue; } const x = i % this.w, y = (i / this.w) | 0, px = x * T + 24, py = y * T + 24; all = all || this.players.concat(this.enemies, this.props);
      if (this.tiles[i] !== E || all.some(e => !e.dead && Math.abs(e.x - px) < e.s + 30 && Math.abs(e.y - py) < e.s + 30)) { b.l = this.tiles[i] === E ? .6 : 3; continue; }
      this.broke.delete(i); this.setT(x, y, b.t); this.fx('regrow', px, py);
    }
  },

  // ---- things that break and blow up ----
  // Everything a hit can land on: enemies and things
  foesP(team) { const c = this.foeC || (this.foeC = {}), k = 'p' + team; return c[k] || (c[k] = this.props.length ? this.foes(team).concat(this.props.filter(e => !e.dead)) : this.foes(team)); },
  addProp(k, x, y) {
    const D = PROP[k], e = { id: NID++, type: k, prop: 1, fam: 'p', boss: 0, team: -9, x, y, vx: 0, vy: 0, s: D.s, m: D.m, hp: D.hp, maxhp: D.hp, dmg: 0, st: { frz: 0, burn: 0, acid: 0, slow: 0, bub: 0, flo: 0, stun: 0, gold: 0 }, cd: 0, tele: 0, spawnT: 0, pile: 0, kbT: 0, flash: 0, dead: false, grounded: false, by: null, face: 1, lit: 0, a: 0 };
    this.props.push(e); this.foeC = null; this.fx('rise', x, y + D.s, 'p'); return e;
  },
  // Placed on free ground. a, b: where to look, otherwise anywhere on the map
  scatter(a, b, n = 12) {
    const f = this.map.floor; let sum = 0; for (const k of PKEYS) sum += PROP[k].w;
    while (n-- > 0 && f.length) {
      const q = pick(f); if (a !== undefined && (q[0] < a || q[0] > b) || !isSolid(this.at(q[0], q[1] + 10))) continue; const y = q[1] - 26;
      if (this.hits(q[0], y, 23) || this.players.some(p => hyp(p.x - q[0], p.y - y) < 170) || this.props.some(p => hyp(p.x - q[0], p.y - y) < 90) || this.map.pads.some(p => hyp(p.x - q[0], p.y - y) < 90)) continue;
      let x = rand(sum), k = 'crate'; for (const j of PKEYS) if ((x -= PROP[j].w) <= 0) { k = j; break; } if (k === 'safe' && (this.clock < 45 && this.mode !== 'rush' || this.props.some(p => p.type === 'safe'))) k = 'crate';
      this.addProp(k, q[0], q[1] - PROP[k].s - 1); return true;
    }
    return false;
  },
  stock(d) {
    if (!this.stocked) {
      this.stocked = 1; if (this.mode === 'rush') for (let x = 700; x < this.pw - 900 && this.props.length < 40; x += rand(330, 620)) this.scatter(x, x + 320, 90); else for (let i = 0; i < 12; i++) this.scatter(); this.stockT = 5; return;
    }
    if (this.mode === 'rush' || (this.stockT -= d) > 0) return; this.stockT = rand(3.5, 6); if (this.props.length < (this.mode === 'duel' ? 12 : 18)) this.scatter();
  },
  stepProp(e, d) {
    if (e.flash > 0) e.flash -= d; if (e.kbT > 0) e.kbT -= d; const liq = this.at(e.x, e.y), D = PROP[e.type];
    if (e.st.burn > 0) { e.st.burn -= d; this.hurt(e, 9 * d, e.by, { dot: 1 }); if (e.dead) return; }
    if ((e.cd -= d) <= 0) { e.cd = .3; const z = this.zones.find(z => z.k === 'fire' && hyp(z.x - e.x, z.y - e.y) < z.r + e.s); if (z) { e.by = z.src || e.by; e.st.burn = 1.5; } }
    if (e.tele > 0) {
      e.tele -= d;
      if (e.type === 'gas') { e.a += Math.sin(e.tele * 13 + e.id) * 7 * d; e.vx = damp(e.vx, Math.cos(e.a) * 1150, 5, d); e.vy = damp(e.vy, Math.sin(e.a) * 1150, 5, d); }
      if (e.tele <= 0) return this.burst(e, e.by);
    }
    if (!(e.tele > 0 && e.type === 'gas')) { e.vy += G * this.map.grav * d * (liq === WATER ? .2 : 1); if (liq === WATER) { e.vx *= Math.exp(-2 * d); e.vy *= Math.exp(-3 * d); if (e.vy > -60) e.vy -= 500 * d; } }
    for (const w of this.map.winds) if (e.x > w.x && e.x < w.x + w.w && e.y > w.y && e.y < w.y + w.h) { e.vx += w.fx * d * .3; e.vy += w.fy * d * .5; }
    const v = hyp(e.vx, e.vy); if (v > 2200) { e.vx *= 2200 / v; e.vy *= 2200 / v; } e.grounded = false; let slam = 0;
    this.move(e, d, () => { slam = Math.max(slam, Math.abs(e.vx)); e.vx *= -.45; if (e.lit) e.a = Math.PI - e.a; return false; }, (t, dir) => { const sp = Math.abs(e.vy); slam = Math.max(slam, sp); e.vy = sp > 260 ? -e.vy * .35 : 0; if (e.lit) e.a = -e.a; else if (dir > 0) e.grounded = true; return false; });
    if (slam > 760 && !e.lit) this.hurt(e, (slam - 500) / 22, e.by); if (e.dead) return;
    if (e.grounded) e.vx *= Math.exp(-5 * d);
    const tl = this.at(e.x, e.y + e.s * .6); if (tl === LAVA) return this.kill(e, e.by); if (tl === ACID) this.hurt(e, 14 * d, e.by, { dot: 1 }); if (e.y > this.ph + 80) { e.dead = true; return; }
    // A thing that flies into an enemy hits it
    if (v > 430 && e.by) for (const q of this.foes(e.by.team ?? 0)) if (!q.dead && !(q.ghostT > 0) && !(q.propH > this.t) && Math.abs(q.x - e.x) < q.s + e.s && Math.abs(q.y - e.y) < q.s + e.s) { q.propH = this.t + .4; this.hurt(q, v / 1000 * 22 * D.m, e.by, { nx: Math.sign(e.vx) || 1, ny: -.4 }); if (!q.isP) this.kb(q, ...norm(e.vx, e.vy), v * .7, e.by); this.fx('ram', e.x, e.y, 0, -1, v * .7); this.hurt(e, 20, e.by); if (e.dead) return; }
  },
  // Broken: by a player it only hurts enemies, otherwise it hurts everybody
  burst(e, src) {
    if (e.dead) return; const { x, y, type: k } = e, p = src && src.isP ? src : null;
    if ((k === 'tnt' || k === 'gas') && !e.lit) { e.lit = 1; e.hp = 1e6; e.by = p; e.tele = k === 'tnt' ? .9 : rand(1.1, 1.7); e.a = Math.atan2(-Math.abs(e.vy) - 200, e.vx || rand(-1, 1)); this.fx(k === 'tnt' ? 'fuse' : 'lunge', x, y, 0); return; }
    e.dead = true; e.hp = 0; this.fx('scrap', x, y, PKEYS.indexOf(k)); if (p) { p.score += 5; p.slings = Math.min(p.maxSlings, p.slings + 1); }
    const boom = (r, dmg, o = {}) => this.after(.07, () => p ? this.blast(x, y, r, dmg, p, o) : this.blast(x, y, r, dmg * .45, null, { team: -9, wreck: 2.2, ...o }));
    if (k === 'crate') { if (chance(.34)) this.dropPick(x, y - 6); }
    else if (k === 'barrel') { boom(205, 58, { burn: 2 }); this.after(.1, () => { for (const i of [-1, 1]) this.zone({ k: 'fire', x: x + i * 44, y: y - 4, r: 40, life: 2.4, src: p, team: p ? p.team : -9, dmg: 16, fall: 1 }); }); }
    else if (k === 'tnt') boom(335, 96, { c: '#ffd166' });
    else if (k === 'gas') boom(190, 52, { c: '#ff8a5e' });
    else if (k === 'cryo') { this.fx('frost', x, y, 260); boom(240, 14, { frz: 3, c: '#bff4ff', wreck: .3 }); }
    else if (k === 'drum') { boom(130, 16, { c: '#c8ff5e' }); this.after(.08, () => { this.zone({ k: 'acid', x, y, r: 120, life: 5, src: p, team: p ? p.team : -9, dmg: 16 }); for (let i = 0; i < 6; i++) this.shoot({ k: 'glob', x, y: y - 12, vx: (i - 2.5) * 210, vy: -rand(420, 780), g: 1500, r: 9, dmg: 9, src: p, team: p ? p.team : -1, life: 2, pool: 8 }); }); }
    else if (k === 'coil') { if (p) this.chain(x, y, p, 30, 9); else boom(210, 30, { c: '#9fe8ff', wreck: .3 }); this.fx('ring', x, y, 210, '#9fe8ff'); }
    else if (k === 'safe') { for (let i = -1; i < 2; i++) this.dropPick(x + i * 40, y - 10); if (p) { p.score += 60; this.cut += 10; } }
  },
  // A player flies through a thing
  bash(p, e, v) {
    if (e.ramT > this.t || v < 290) return; e.ramT = this.t + .3; const [a, b] = norm(p.vx, p.vy);
    this.fx('ram', e.x, e.y, a, b, v * .8); e.by = p; this.hurt(e, v / 640 * 25, p); if (e.dead) { p.vx *= .94; p.vy *= .94; } else this.kb(e, a, b - .25, v * 1.1, p);
  },

  // ---- elites ----
  promote(e, k = randi(1, ELITES.length - 1)) { if (e.boss || e.el || !ELITES[k] || ENEMY[e.type].hide) return e; const s = e.s; e.el = k; ELITES[k][2](e); e.hp = e.maxhp; e.y -= e.s - s; if (this.hits(e.x, e.y, e.s)) e.y -= 20; return e; },
  stepElite(e, d) {
    if (e.el === 5) e.hp = Math.min(e.maxhp, e.hp + e.maxhp * .035 * d);
    if (e.el === 8 && (e.elT -= d) <= 0 && !e.pile) { e.elT = 3.4; this.fx('ring', e.x, e.y, 80, '#c06bff'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + e.id; this.shoot({ k: 'orb', x: e.x, y: e.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 9, dmg: 8, team: e.team, own: e, life: 2 }); } }
  },
  eliteDies(e, src) {
    const { x, y } = e, p = src && src.isP ? src : null; this.fx('ring', x, y, 150, ELITES[e.el][1]); this.dropPick(x, y - 8); if (p) { this.cut += 5; p.score += 40; }
    if (e.el === 3) this.after(.05, () => p ? this.blast(x, y, 210, 46, p, { c: '#ff8a3d' }) : this.blast(x, y, 190, 24, null, { team: -9 }));
    else if (e.el === 4) { this.fx('frost', x, y, 240); for (const t of this.enemies) if (t !== e && !t.dead && hyp(t.x - x, t.y - y) < 240) this.status(t, 'frz', 2, p); }
    else if (e.el === 6) this.after(.02, () => { for (const q of [-1, 1]) { const t = this.addEnemy(e.type, x + q * 12, y - 4); this.shrink(t); t.vx = q * 320; t.vy = -420; t.kbT = .3; t.spawnT = .15; } });
  },

  // ---- hordes ----
  horde(d, m, live, coop, boss) {
    if (this.wave) {
      if ((this.waveT -= d) > 0) return; this.waveT = .2; const k = this.wave.pop(), p = pick(live); if (!this.wave.length) this.wave = null; if (this.enemies.length > 58) return;
      if (k === 'slime' && this.waveSky) { for (let i = 0; i < 12; i++) { const x = clamp(p.x + rand(-620, 620), 140, this.pw - 140), y = Math.max(140, p.y - rand(260, 520)); if (!this.hits(x, y, 30)) { this.addEnemy(k, x, y).spawnT = .2; return; } } return; }
      const f = this.floorNear(p.x, p.y, 330, 1000); if (f) this.addEnemy(k, f[0], f[1] - ENEMY[k].s - 2 - (ENEMY[k].fly ? 40 : 0)); return;
    }
    if ((this.hordeT -= d) > 0) return; if (boss) { this.hordeT = 6; return; }
    this.hordeT = Math.max(34, 56 - m * 2); const l = HORDES.filter(h => m >= h[1] && h !== this.lastWave); if (!l.length) return; const h = this.lastWave = pick(l.slice(-6)), k = (1 + m * .05) * Math.sqrt(coop) * [.7, 1, 1.25][this.diff];
    this.wave = Object.entries(h[2]).flatMap(([t, n]) => Array(Math.max(1, Math.round(n * (n > 1 ? k : 1)))).fill(t)).sort(() => rand() - .5); this.waveT = 1.4; this.waveSky = h[0] === 'Slime rain'; this.fx('horde', live[0].x, live[0].y, h[0]);
  },
});
