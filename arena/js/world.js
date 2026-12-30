'use strict';
// The simulation. It never draws or plays sound: it emits events through fx(), which the renderer
// (and, in online games, the other player's renderer) turns into particles and audio.
const G = 2100, SONIC = 960, MAXV = 2500;
// Launch speed of a sling: pw = pull 0..1, over = overcharge stage
const slingV = (pw, over) => over >= 2 ? 1850 : over ? 1400 : 330 + 690 * pw;
const REGEN = .02; // share of full health regained per second
const POWER = {
  heart: { n: 'Heart', c: '#ff5d7a' }, over: { n: 'Overcharge', c: '#ffb52e' }, free: { n: 'Endless slings', c: '#6ff7ff' },
  aegis: { n: 'Aegis', c: '#8fb4ff' }, nova: { n: 'Nova', c: '#ff8a3d' }, freeze: { n: 'Deep freeze', c: '#a5f0ff' },
  giant: { n: 'Giant', c: '#ffd166' }, magnet: { n: 'Missile pack', c: '#c06bff' },
};
const ENEMY = {
  walker: { fam: 'z', hp: 42, s: 21, spd: 105, m: 1.15, dmg: 13, sc: 10 },
  runner: { fam: 'z', hp: 24, s: 16, spd: 255, m: .7, dmg: 9, sc: 12 },
  brute: { fam: 'z', hp: 170, s: 38, spd: 80, m: 3.4, dmg: 26, sc: 45 },
  bloater: { fam: 'z', hp: 60, s: 29, spd: 65, m: 1.8, dmg: 10, sc: 20 },
  frosty: { fam: 'z', hp: 60, s: 23, spd: 90, m: 1.5, dmg: 11, sc: 18 },
  archer: { fam: 's', hp: 20, s: 19, spd: 120, m: .75, dmg: 11, sc: 14 },
  bomber: { fam: 's', hp: 26, s: 20, spd: 105, m: .8, dmg: 16, sc: 18 },
  knight: { fam: 's', hp: 58, s: 23, spd: 95, m: 1.6, dmg: 20, sc: 30 },
  mage: { fam: 's', hp: 34, s: 20, spd: 70, m: .7, dmg: 13, sc: 32, fly: 1 },
  zking: { fam: 'z', hp: 950, s: 74, spd: 120, m: 14, dmg: 30, sc: 400, boss: 1, name: 'The Rotten King' },
  colossus: { fam: 's', hp: 850, s: 66, spd: 90, m: 12, dmg: 20, sc: 400, boss: 1, fly: 1, name: 'The Bone Colossus' },
  ...MORE_FOES,
};
let NID = 1;

function makePlayer(i, o = {}) {
  return {
    isP: true, i, id: 'p' + i, name: o.name || 'Player', skin: o.skin || 0, team: o.team ?? 0,
    x: 0, y: 0, vx: 0, vy: 0, s: 20, hp: 100, maxhp: 100, bar: 0, m: 1, dead: false, down: false, respT: 0, rev: 0,
    slings: 2, maxSlings: 2, ground: false, wallT: 0, inv: 1, iceG: false, liq: 0, porT: 0, padT: 0, dropT: 0,
    ch: false, ax: 0, ay: -1, pw: 0, chT: 0, over: 0, focus: 1, ts: 1, cx: 0, cy: 0,
    shT: 0, shCd: 0, shMax: 5, shN: 1, shAge: 0, dashT: 0, dvx: 0, dvy: 0, slamT: 0, giantT: 0, ghostT: 0, flyT: 0, overT: 0, freeT: 0, anvil: false,
    nextOver: false, wallN: 0, stompN: 0, lastWall: -9, volt: 0, souls: 0, phoenix: 0, relit: 0, slingN: 0, turnT: 0, angelT: 0, skimT: 0, cornT: 0,
    spinT: 0, rockT: 0, bumpT: 0, ropeT: 0, rx: 0, ry: 0, rl: 0, cannT: 0, cvx: 0, cvy: 0, digT: 0, smokeT: 0, dblT: 0, pwr: 1, pwrT: 0, jelT: 0, lockT: 0, lockE: null, reactT: 0, heldT: 0, safeT: 0, bones: 0, fizz: 0, same: 0, lastA: [0, 0], skew: null, picksN: 0,
    st: { frz: 0, burn: 0, acid: 0, slow: 0, bub: 0, flo: 0, stun: 0, gold: 0 }, up: {}, upList: [], upVer: 0, abil: [], react: {}, hist: [], histT: 0,
    score: 0, kos: 0, kills: 0, combo: 0, comboT: 0, deaths: 0, tick: 6, dealt: 0, bestV: 0, wasSonic: false, lastBy: null, lastT: 0, cpu: !!o.cpu,
  };
}

class World {
  constructor(map, o = {}) {
    Object.assign(this, {
      map, mode: o.mode || 'survival', remote: !!o.remote, solo: !!o.solo, diff: o.diff ?? 1, t: 0, tt: 0, clock: 0, ts: 1,
      players: [], enemies: [], projs: [], zones: [], picks: [], timers: [], fxq: [], tileq: [], crumbs: new Map(), temps: new Map(),
      stopT: 0, stopBy: null, spawnT: 2.5, pickT: 6, bossN: 0, waveBoss: 0, cut: 0, // cut = seconds that kills have taken off the next upgrade
      check: null, won: false, over: false, spawnOff: !!o.spawnOff, bonus: 0,
      props: [], broke: new Map(), chips: new Map(), dirty: new Set(), sawOff: map.saws.map(() => 0), lasOff: map.lasers.map(() => 0), hordeT: 48, wave: null, // see havoc.js
    });
    this.tiles = map.tiles.slice(); this.w = map.w; this.h = map.h; this.pw = map.w * T; this.ph = map.h * T;
    this.fallers = map.fallers.map(f => ({ x: f.x, y: f.y, y0: f.y, vy: 0, st: 0, t: 0 }));
    this.sawp = map.saws.map(s => ({ x: s.x, y: s.y, r: s.r }));
    this.las = map.lasers.map(() => 0);
    this.foeIdx = 0;
    this.pending = map.foes.slice(); this.lastH = null; this.guarding = false;
  }
  // Each event remembers which player caused it, so an online guest does not see its own predicted effects twice
  fx(...a) { if (this.fxq.length < 400) { const e = a.map(v => typeof v === 'number' ? r2(v) : v); e.o = this.actor; this.fxq.push(e); } }
  after(t, f) { this.timers.push({ t, f }); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? E : this.tiles[y * this.w + x]; }
  at(px, py) { return this.get(Math.floor(px / T), Math.floor(py / T)); }
  setT(x, y, t) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.put(y * this.w + x, t); this.tileq.push([y * this.w + x, t]); }
  solidPt(px, py) { return px < 0 || px > this.pw || isSolid(this.at(px, py)); }

  addPlayer(p) {
    const s = this.map.spawns[this.mode === 'duel' ? p.i % this.map.spawns.length : 0] || { x: 200, y: 200 }; // partners start side by side
    [p.x, p.y] = this.freeSpot(p, s); this.players.push(p); this.recalc(p); p.hp = p.maxhp;
    return p;
  }
  // The closest place next to s where nobody stands yet, with safe ground below
  freeSpot(p, s) {
    const open = ([x, y]) => x > 40 && x < this.pw - 40 && !this.hits(x, y, p.s) && !this.players.some(q => q !== p && !q.dead && hyp(q.x - x, q.y - y) < 44);
    const ground = ([x, y0]) => { for (let y = y0; y < y0 + 5 * T; y += T / 2) { const t = this.at(x, y); if (isLiquid(t) || isSpike(t)) return false; if (isSolid(t) || t === PLAT) return !this.map.saws.some(q => segDist(x, y0, q.x, q.y, q.x2, q.y2) < q.r + p.s + 10); } return false; };
    const at = [[0, 0]]; for (let k = 1; k <= 14; k++) at.push([k * 50, 0], [-k * 50, 0]); for (let k = 0; k <= 10; k++) for (const h of [-1, 1, -3, 3]) at.push([k * 50, h * T], [-k * 50, h * T]);
    const l = at.map(([x, y]) => [s.x + x, s.y + y]).filter(open); return l.find(ground) || l[0] || [s.x, s.y];
  }
  recalc(p) {
    const u = p.up;
    p.maxSlings = 2 + (u.third ? 1 : 0) + (u.fourth ? 1 : 0);
    p.maxhp = Math.round(100 * (u.glass ? .5 : 1) * (u.colossus ? 2 : 1));
    p.s = 20 * (u.tiny ? .7 : 1) * (u.colossus ? 1.25 : 1) * (p.giantT > 0 ? 2.3 : 1);
    p.grav = u.moon ? .56 : 1;
    p.shMax = u.quickguard ? 3.5 : 5;
    p.shCap = u.twinsh ? 2 : 1;
    p.hp = Math.min(p.hp, p.maxhp);
  }

  // ---- queries -------------------------------------------------------------------------
  foes(team) {
    const c = this.foeC || (this.foeC = {});
    return c[team] || (c[team] = this.enemies.filter(e => e.team !== team && !e.dead).concat(this.players.filter(p => p.team !== team && !p.dead)));
  }
  near(team, x, y, r) { return this.foes(team).filter(e => !e.dead && !(e.ghostT > 0) && hyp(e.x - x, e.y - y) < r + e.s); }
  nearest(team, x, y, r = 1e9, not) {
    let b = null, bd = r;
    for (const e of this.foes(team)) { if (e.dead || e === not || e.ghostT > 0) continue; const d = hyp(e.x - x, e.y - y) - (e.pile ? -200 : 0); if (d < bd) { bd = d; b = e; } }
    return b;
  }
  // Up to n enemies, the ones closest to the line of aim first
  aimed(p, ax, ay, r, n) { const v = e => { const l = hyp(e.x - p.x, e.y - p.y) || 1; return l * (1.7 - ((e.x - p.x) * ax + (e.y - p.y) * ay) / l); }; return this.near(p.team, p.x, p.y, r).sort((a, b) => v(a) - v(b)).slice(0, n); }
  // Longest safe distance a body can move along a direction, up to max
  clearRay(p, ax, ay, max) {
    let best = 0;
    for (let d = 0; d <= max; d += 12) if (!this.hits(p.x + ax * d, p.y + ay * d, p.s - 1) && p.x + ax * d > 100 && p.x + ax * d < this.pw - 100) best = d;
    return best;
  }
  hits(x, y, s) {
    const x0 = Math.floor((x - s) / T), x1 = Math.floor((x + s) / T), y0 = Math.floor((y - s) / T), y1 = Math.floor((y + s) / T);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (isSolid(this.get(i, j))) return true;
    return false;
  }
  ray(x, y, dx, dy, max = 2600) {
    let d = 0;
    while (d < max && !this.solidPt(x + dx * d, y + dy * d) && y + dy * d > -400 && y + dy * d < this.ph + 200) d += 12;
    return d;
  }

  // ---- damage --------------------------------------------------------------------------
  dmgMul(p) {
    const u = p.up; let m = p.pwrT > 0 ? p.pwr : 1;
    if (u.glass) m *= 2;
    if (u.berserk) m *= 1 + (1 - p.hp / p.maxhp);
    if (u.pinball) m *= 1 + Math.min(10, p.wallN) * .15;
    if (this.stopT > 0 && u['a:tstop:dmg']) m *= 2;
    if (u.crescendo) m *= 1 + Math.min(25, p.combo) * .04;
    return m;
  }
  hurt(e, amt, src, o = {}) {
    if (e.dead || amt <= 0) return 0;
    if (e.isP) return this.hurtP(e, amt * (src ? .65 : 1), src, o);
    let crit = false;
    if (src && !o.raw) {
      amt *= this.dmgMul(src); e.by = src;
      if (src.up.slayer && (e.boss || e.type === 'brute' || e.type === 'knight')) amt *= 2;
      if (e.mark) amt *= 1.5;
      if (e.vuT > this.t) amt *= e.vuX;
      if (e.slp > this.t && !o.dot) { amt *= 3; e.slp = 0; e.st.stun = 0; this.fx('pop', e.x, e.y); }
      if (e.st.gold > 0) amt *= 1.5;
      if (src.up.crit && !o.dot && chance(.2)) { amt *= 3; crit = true; if (src.up.jackpot && chance(.22) && this.picks.length < 10) this.dropPick(e.x, e.y); }
    }
    if (e.spawnT > 0) amt *= .5;
    if (e.gd > 0 && src && !o.dot && !o.kill && amt >= 3 && amt < 4000) { if (!(e.gdT > this.t)) { e.gd--; e.gdT = this.t + .12; this.fx('clang', e.x, e.y); } return 0; }
    if (e.guardT > this.t && !e.boss) amt *= .35;
    if (e.st.bub > 0 && !o.dot && amt > 6) {
      e.st.bub = 0; this.fx('pop', e.x, e.y);
      if (e.popx) { const px = e.popx; e.popx = 0; this.blast(e.x, e.y, 120, px, src); const n = this.nearest(e.team === -1 && src ? src.team : 0, e.x, e.y, 320, e); if (n) { this.status(n, 'bub', 1.6, src); n.popx = px; } }
    }
    const sure = amt > 4000; if (sure) amt = Math.max(1, e.hp); // instant kills count as what was left
    e.hp -= amt; e.flash = .12;
    if (e.pin && src && amt >= 3 && !(e.pinT > this.t)) { e.pinT = this.t + .14; for (let i = 0; i < 2; i++) this.shoot({ k: 'coin', x: e.x, y: e.y, vx: rand(-520, 520), vy: -rand(420, 820), g: 1100, r: 9, dmg: 12, prc: 1, src, life: 1.2, hit: [e.id] }); }
    if (src) src.dealt += Math.min(amt, Math.max(0, e.hp + amt)); // without overkill
    if (e.link && !o.lk) { if (e.link.until < this.t) e.link = null; else for (const q of e.link.l) if (q !== e && !q.dead) this.hurt(q, amt * .5, src, { lk: 1, raw: 1, dot: o.dot }); }
    if (!o.dot || chance(.12)) this.fx('hit', e.x, e.y - e.s, Math.max(1, Math.round(amt)), crit ? 1 : 0);
    if (e.pile) { if (amt >= 5) this.kill(e, src); return amt; }
    if (e.hp <= 0) {
      const heavy = sure || o.kill || amt > e.maxhp * 1.4 || o.boom || o.dot;
      if (e.fam === 's' && !e.boss && !heavy && !e.rose) this.collapse(e); else this.kill(e, src);
    }
    return amt;
  }
  // Skeletons fall apart and rebuild themselves unless the pile is smashed or pushed into a hazard
  collapse(e) { e.pile = 3.6; e.hp = 1; e.vx *= .4; e.vy = -220; e.tele = 0; this.fx('bones', e.x, e.y); }
  kill(e, src) {
    if (e.dead) return; if (e.prop) return this.burst(e, src || e.by);
    e.dead = true; e.hp = 0; src = src || e.by;
    this.fx('die', e.x, e.y, e.type, e.vx, e.vy);
    if (e.ond) { const f = e.ond; e.ond = null; f(this, e, src); }
    if (FOE_DIE[e.type]) FOE_DIE[e.type](this, e, src);
    if (e.type === 'bloater') { this.zone({ k: 'acid', x: e.x, y: e.y, r: 95, life: 4, team: -9, dmg: 14 }); this.blast(e.x, e.y, 130, 22, null, { team: -9, c: '#c8ff5e' }); }
    if (e.st.acid > 0 && e.vol) this.after(.05, () => { this.blast(e.x, e.y, 130, 20, src, { c: '#c8ff5e' }); this.zone({ k: 'acid', x: e.x, y: e.y, r: 80, life: 3, src, dmg: 14 }); });
    if (e.link) { const l = e.link; e.link = null; if (l.evo && l.until > this.t) for (const q of l.l) if (!q.dead) { this.fx('tie', e.x, e.y, q.x, q.y, '#ff5d9a'); this.hurt(q, l.evo, src, { lk: 1 }); } }
    if (e.pop) for (const q of this.enemies) if (!q.dead && !q.boss && q.team === e.team && hyp(q.x - e.x, q.y - e.y) < 260) this.shrink(q, src, 1);
    if (e.el && e.team === -1) this.eliteDies(e, src);
    if (e.team !== -1) { if (e.boom && e.src) this.blast(e.x, e.y, 170, 42, e.src); return; }
    if (e.boss) { this.bonus++; this.fx('boom', e.x, e.y, 330, '#ffd166'); for (let i = 0; i < 3; i++) this.dropPick(e.x + (i - 1) * 90, e.y - 40); }
    else if (chance(this.mode === 'duel' ? .22 : .07)) this.dropPick(e.x, e.y);
    if (!src || !src.isP) return;
    const u = src.up;
    src.kills++; src.combo++; src.comboT = 3.2; this.cut += src.dblT > 0 ? 10 : 5;
    if (e.pin) { this.dropPick(e.x, e.y); this.heal(src, 12); this.fx('pop', e.x, e.y); if (e.pinC) { this.blast(e.x, e.y, 170, 28, src, { c: '#ff8ad6' }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; this.shoot({ k: 'coin', x: e.x, y: e.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820 - 150, g: 900, r: 9, dmg: 15, prc: 3, src, life: .9 }); } } }
    const pts = Math.round(ENEMY[e.type].sc * (1 + Math.min(src.combo, 30) * .1));
    src.score += pts; this.fx('pts', e.x, e.y - e.s - 18, pts, src.combo);
    src.slings = Math.min(src.maxSlings, src.slings + 1); this.heal(src, 1.9);
    if (e.mark) { this.dropPick(e.x, e.y); if (u.bounty2) { for (const a of src.abil) { a.cd = 0; a.n = u[`a:${a.id}:twin`] ? 2 : 1; } this.heal(src, 25); this.fx('text', src.x, src.y - 60, 'Bounty', '#ffd166'); } }
    if (e.st.gold > 0) { if (chance(.45)) this.dropPick(e.x, e.y); if (e.midas) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; this.shoot({ k: 'coin', x: e.x, y: e.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820 - 150, g: 900, r: 9, dmg: e.midas, prc: 3, src, life: .8 }); } }
    if (u.finale && src.combo % 12 === 0) { this.blast(src.x, src.y, 520, 90, src, { c: '#ff5dcf' }); this.fx('text', src.x, src.y - 60, 'Grand finale', '#ff5dcf'); }
    if (u.bones && e.fam === 's') src.bones = Math.min(6, src.bones + 1);
    if (u.infect && e.fam === 'z' && !e.boss && chance(.25) && this.enemies.filter(q => q.team === src.team).length < 5) this.after(.5, () => { const q = this.addEnemy(e.type === 'bloater' ? 'walker' : e.type, e.x, e.y - 6); q.team = src.team; q.src = src; q.ttl = 16; });
    if (src.combo % 3 === 0) this.trig(src, 'combo', e.x, e.y, ...norm(src.vx, src.vy));
    if (u.perpetual) { src.slings = src.maxSlings; src.freeT = Math.max(src.freeT, 3); }
    if (u.souls && ++src.souls >= 10) { src.souls = 0; this.blast(src.x, src.y, 420, 75, src, { c: '#8dffef' }); }
    if (u.rebirth && !src.phoenix && ++src.relit >= 25) { src.relit = 0; src.phoenix = 1; this.fx('text', src.x, src.y - 60, 'Phoenix relit', '#ffb52e'); }
    if (u.frenzy) for (const a of src.abil) a.cd = Math.max(0, a.cd - .8);
    if (this.stopT > 0 && u['a:tstop:long']) this.stopT += .5;
    if (src.flyT > 0 && u['a:comet:long']) src.flyT += .7;
    for (const a of src.abil) if (u[`a:${a.id}:reap`]) a.cd *= .6;
    this.trig(src, 'kill', e.x, e.y, ...norm(src.vx, src.vy));
  }
  // Shrunken enemies are light, weak and slow
  shrink(e, src, pop) {
    if (e.tiny || e.boss || e.dead) return;
    const s = e.s; e.tiny = 1; e.pop = pop ? 1 : 0; e.s *= .55; e.y += s - e.s; e.m *= .35; e.dmg *= .45; e.maxhp *= .4; e.hp = Math.min(e.hp, e.maxhp); e.st.slow = 99; if (src) e.by = src;
    this.fx('pop', e.x, e.y);
  }
  heal(p, n, bar = 0) {
    if (p.dead) return;
    const room = p.maxhp - p.hp, over = Math.max(0, n - room);
    p.hp = Math.min(p.maxhp, p.hp + n);
    const cap = Math.max(bar, p.up.frenzy ? 60 : 0);
    if (over && cap) p.bar = Math.max(p.bar, Math.min(cap, p.bar + over));
    if (n >= 2) this.fx('heal', p.x, p.y, Math.round(n));
  }
  // Returns 'block' if the shield bounced the danger, 0 if ignored, else damage taken
  hurtP(p, amt, src, o = {}) {
    if (p.dead || this.remote) return 0;
    const nx = o.nx ?? 0, ny = o.ny ?? -1;
    if (p.shT > 0 && !o.dot) return this.block(p, nx, ny, o);
    if (p.inv > 0 || p.ghostT > 0 || p.flyT > 0 && !src || (p.dashT > 0 && p.up.dashphase)) return 0;
    // Abilities that change or take over the damage you receive
    if (!this.guarding) { this.guarding = true; for (const z of this.zones) if (z.gd && z.src === p && z.life > 0 && amt > 0) amt = z.gd(this, z, p, amt, src, o); this.guarding = false; if (p.dead) return 0; if (amt <= 0) { if (!o.dot) p.inv = Math.max(p.inv, .3); return 0; } }
    if (p.up.reactive && p.reactT <= 0 && !o.dot) { p.reactT = 12; p.inv = .6; this.fx('shield', p.x, p.y); this.fx('text', p.x, p.y - 50, 'Armour', '#cfe0ff'); return 0; }
    p.safeT = 0;
    if (p.giantT > 0) amt *= .4;
    if (o.trap && p.up.trapm2 && p.turnT <= 0) { p.turnT = 8; p.inv = .6; this.blast(p.x, p.y, 200, 45, p); return 0; }
    if (p.bar > 0) { const a = Math.min(p.bar, amt); p.bar -= a; amt -= a; }
    if (amt >= p.hp && !o.dot && p.up.autoaegis && p.angelT <= 0) { p.angelT = 25; p.shT = 1; p.shAge = 9; this.fx('shield', p.x, p.y); return this.block(p, nx, ny, o); }
    p.hp -= amt;
    if (src && src.isP) { p.lastBy = src; p.lastT = this.t; src.dealt += amt; }
    if (o.dot) { if (chance(.12)) this.fx('burnp', p.x, p.y); }
    else {
      p.inv = o.inv ?? .65; p.combo = 0;
      const v = (o.kb ?? 620) * .76; p.vx = nx * v + p.vx * .15; p.vy = ny * v + p.vy * .1; p.dashT = 0; p.slamT = 0;
      this.fx('hurt', p.x, p.y, Math.round(amt), p.i);
      if (p.up.adrenaline) p.freeT = Math.max(p.freeT, 2);
      if (p.hp > 0) this.trig(p, 'hurt', p.x, p.y, nx, ny);
    }
    if (p.hp <= 0) this.die(p);
    else if (p.hp < p.maxhp * .35 && p.hp + amt >= p.maxhp * .35) this.trig(p, 'low', p.x, p.y, 0, -1);
    return amt || .01;
  }
  block(p, nx, ny, o = {}) {
    if (p.blkT > 0) return 'block';
    const u = p.up, v = clamp(hyp(p.vx, p.vy) * 1.05, 820, 1500);
    p.blkT = .12; p.inv = Math.max(p.inv, .4); p.shT = Math.max(p.shT, .35);
    if (!o.soft) { p.vx = nx * v; p.vy = ny * v - 120; p.dashT = 0; p.slamT = 0; p.slings = p.maxSlings; }
    this.fx('block', p.x - nx * p.s, p.y - ny * p.s, nx, ny);
    if (u.absorb) this.heal(p, 10);
    if (u.parry && p.shAge < .25 && p.shCd > 0) { p.shCd = 0; p.shN = p.shCap; this.fx('text', p.x, p.y - 50, 'Perfect parry', '#8fb4ff'); if (u.goldparry) { this.dropPick(p.x, p.y - 60); EFFECTS.gold.f(this, p, p.x, p.y, 0, -1, 1.5, false); } }
    this.trig(p, 'block', p.x, p.y, nx, ny);
    return 'block';
  }
  die(p) {
    if (p.dead) return;
    if (p.phoenix > 0) {
      if (p.up.firebird) p.flyT = 5;
      p.phoenix = 0; p.hp = p.maxhp * .7; p.inv = 2.5; p.vy = -950; p.slings = p.maxSlings;
      this.blast(p.x, p.y, 380, 90, p, { c: '#ffb52e' }); this.fx('text', p.x, p.y - 60, 'Phoenix', '#ffb52e'); return;
    }
    p.hp = 0; p.dead = true; p.ch = false; p.deaths++; p.giantT = p.flyT = p.dashT = p.ghostT = p.spinT = p.rockT = p.bumpT = p.lockT = p.ropeT = p.cannT = p.digT = p.smokeT = p.dblT = p.pwrT = 0; p.skew = null; p.bones = 0; p.rev = 0; this.recalc(p); p.hp = 0;
    this.fx('pdie', p.x, p.y, p.i, p.skin);
    if (this.mode === 'duel') {
      p.respT = 2.2;
      // The point goes to whoever hit you last. With only two players it is always the other one
      const l = this.players.filter(q => q !== p && q.team !== p.team), k = l.length < 2 ? l[0] : l.includes(p.lastBy) && this.t - p.lastT < 6 ? p.lastBy : null; p.lastBy = null;
      if (k) { k.kos++; this.cut += 5; this.trig(k, 'kill', p.x, p.y, 0, -1); }
    } else if (this.mode === 'rush') p.respT = 1.3;
    else { p.down = true; p.respT = 20; if (this.players.every(q => q.dead)) this.over = true; }
  }
  respawn(p, x, y, hp = 1) {
    p.dead = p.down = false; p.hp = p.maxhp * hp; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.inv = 1.8; p.slings = p.maxSlings; p.shCd = 0; p.shN = p.shCap;
    for (const k in p.st) p.st[k] = 0;
    this.fx('tele', x, y, '#ffffff');
  }
  status(e, k, t, src) {
    if (e.dead || e.pile && k !== 'burn') return;
    if (e.isP) { if (p_safe(e)) return; t *= .45; if (k === 'gold') k = 'stun'; if (k === 'bub' || k === 'stun') t *= .7; }
    if (e.boss) t *= .3;
    if (k === 'burn' && e.st.frz > 0 && src && src.up.frostfire && !e.isP) { e.st.frz = 0; this.blast(e.x, e.y, 160, 36, src, { c: '#dffaff' }); if (e.dead) return; }
    e.st[k] = Math.max(e.st[k], t);
    if (src) e.by = src;
    if (k === 'frz') this.fx('ice', e.x, e.y, e.s);
  }
  // Knockback. Enemies lose control while flying and take damage when slammed.
  kb(e, nx, ny, v, src) {
    if (e.isP) { if (p_safe(e)) return; e.vx += nx * v * .7; e.vy += ny * v * .7; return; }
    if (e.st.frz > 0) v *= 1.3;
    e.vx += nx * v / e.m; e.vy += (ny * v - 120) / e.m; e.kbT = .7; if (src) e.by = src;
  }
  blast(x, y, r, dmg, src, o = {}) {
    this.fx('boom', x, y, r, o.c || (src ? '#ffb45e' : '#ff7a5e'));
    const team = o.team ?? (src ? src.team : -1);
    if (dmg >= 8) this.quake(x, y, r * .6, dmg * (o.wreck || 1));
    for (const e of (team === -9 ? this.enemies.concat(this.players, this.props) : this.foesP(team)).slice()) {
      const d = hyp(e.x - x, e.y - y) - e.s * .6;
      if (e.dead || d > r) continue;
      const f = 1 - .5 * clamp(d / r, 0, 1), [nx, ny] = norm(e.x - x, e.y - y - 24);
      this.hurt(e, dmg * f, src, { nx, ny, boom: 1, kb: 760 }); if (!e.isP) this.kb(e, nx, ny, 620 * f + dmg * 6, src);
      if (o.frz) this.status(e, 'frz', o.frz, src);
      if (o.burn) this.status(e, 'burn', o.burn, src);
    }
  }
  chain(x, y, p, dmg, n) {
    const hit = []; let cx = x, cy = y;
    for (let i = 0; i < n; i++) {
      let b = null, bd = 380;
      for (const e of this.foes(p.team)) { if (hit.includes(e) || e.dead) continue; const d = hyp(e.x - cx, e.y - cy); if (d < bd) { bd = d; b = e; } }
      if (!b) break;
      hit.push(b); this.fx('zap', cx, cy, b.x, b.y); this.hurt(b, dmg, p, { inv: .2, kb: 250 }); if (!b.isP) this.status(b, 'stun', .3, p); cx = b.x; cy = b.y;
    }
    if (!hit.length) this.fx('spark', x, y, '#9fe8ff', 8);
  }
  beam(x, y, dx, dy, dmg, p, o = {}) {
    const done = new Set();
    for (let b = 0; b <= (o.bnc || 0); b++) {
      const d = this.ray(x, y, dx, dy, 1700), x2 = x + dx * d, y2 = y + dy * d, w = o.w || 9;
      this.fx('beam', x, y, x2, y2, w);
      for (const e of this.foesP(p.team).slice()) if (!done.has(e) && !e.dead && segDist(e.x, e.y, x, y, x2, y2) < e.s + w) { done.add(e); this.hurt(e, dmg, p, { nx: dx, ny: dy }); if (!e.isP) this.kb(e, dx, dy, 480, p); if (o.burn) this.status(e, 'burn', o.burn, p); }
      const bx = x + dx * (d - 14), by = y + dy * (d - 14);
      if (this.solidPt(bx + Math.sign(dx) * 26, by)) dx = -dx; else dy = -dy;
      x = bx; y = by; done.clear();
    }
  }
  meteor(p, x, y, dmg) {
    const t = this.nearest(p.team, x, y, 900), tx = t ? t.x + (t.vx || 0) * .3 : x + rand(-80, 80), ty = t ? t.y : y;
    this.shoot({ k: 'meteor', x: tx - 260, y: ty - 900, vx: 620, vy: 2100, r: 22, dmg, ex: 125, src: p, life: 2, ghost: ty, burn: 2 });
  }
  shoot(o) {
    if (this.projs.length > 160) return null;
    const p = Object.assign({ id: NID++, r: 8, dmg: 5, life: 3, g: 0, bnc: 0, prc: 0, hom: 0, ex: 0, team: o.src ? o.src.team : -1, src: null, age: 0, hit: null }, o);
    this.projs.push(p); return p;
  }
  zone(o) {
    if (this.zones.length > 90) return null;
    const z = Object.assign({ id: NID++, r: 40, life: 3, vx: 0, vy: 0, team: o.src ? o.src.team : -1, src: null, age: 0, tk: 0, a: rand(TAU), n: 0, x2: 0, y2: 0 }, o);
    z.max = z.life; this.zones.push(z); return z;
  }
  dropPick(x, y, k) { if (this.picks.length < 14) this.picks.push({ id: NID++, k: k || pick(Object.keys(POWER)), x, y, vy: -300, life: 14, age: 0 }); }

  // ---- reactions -----------------------------------------------------------------------
  trig(p, name, x, y, dx = 0, dy = -1) {
    if (this.remote || p.dead) return;
    for (const z of this.zones) if (z.on && z.on[name] && z.src === p && z.life > 0) z.on[name](this, z, p, x, y);
    const l = p.react[name]; if (!l) return;
    const tr = TRIGGERS[name];
    for (const r of l) if (this.t >= r.next) { r.next = this.t + tr.cd; EFFECTS[r.ef].f(this, p, x, y, dx, dy, tr.k, r.evo); }
  }

  // ---- player commands -----------------------------------------------------------------
  aimDir(p) { return norm(p.cx - p.x, p.cy - p.y); }
  sling(p, ax, ay, pw, over) { const a = this.actor; this.actor = p.i; const r = this.doSling(p, ax, ay, pw, over); this.actor = a; return r; }
  doSling(p, ax, ay, pw, over) {
    const u = p.up;
    p.ch = false; p.pw = 0; p.chT = 0;
    if (p.dead || pw < .1 || p.digT > 0 || p.st.frz > 0 || p.st.bub > 0 || p.st.stun > 0) return false;
    if (p.nextOver || p.overT > 0) { over = Math.max(over, 1); pw = 1; p.nextOver = false; }
    const air = !p.ground && p.liq === 0, v0 = hyp(p.vx, p.vy), held = p.heldT, free = p.freeT > 0 || (u.feather && pw < .35) || (u.overflow && over > 0) || (u.wallkick && this.t - p.lastWall < .33);
    if (p.slings <= 0 && !free) { this.fx('empty', p.x, p.y); return false; }
    if (p.ropeT > 0) { p.ropeT = 0; if (u['a:swing:whip']) { over = Math.max(over, 1); pw = 1; } } p.cannT = 0;
    const isDash = u.dash && air && !free && p.slings <= (u.dash2 ? 2 : 1);
    if (u.lastcall && air && !free && !isDash && p.slings === 1) { over = Math.max(over, 1); pw = 1; }
    if (!free) p.slings--;
    let v = slingV(pw, over);
    if (u.tiny) v *= 1.12;
    if (u.anvil && ay > .6) { p.anvil = true; v *= 1.6; } else p.anvil = false;
    if (p.st.slow > 0) v *= .7;
    if (u.momentum) v += v0 * .33;
    if (u.momentum2) { p.same = p.lastA[0] * ax + p.lastA[1] * ay > .7 ? Math.min(4, p.same + 1) : 0; p.lastA = [ax, ay]; v *= 1 + p.same * .15; }
    v = Math.min(v, MAXV); p.braked = 0; p.heldT = 0;
    if (u.eagle) { const t = this.foes(p.team).filter(e => !e.dead && hyp(e.x - p.x, e.y - p.y) < 800).map(e => { const n = norm(e.x - p.x, e.y - p.y); return [n[0] * ax + n[1] * ay, n]; }).sort((a, b) => b[0] - a[0])[0]; if (t && t[0] > .955) [ax, ay] = norm(lerp(ax, t[1][0], .7), lerp(ay, t[1][1], .7)); }
    p.vx = ax * v; p.vy = ay * v; p.ground = false; p.slamT = 0; p.megaT = over ? .9 : 0; p.hypT = over >= 2 ? .5 : 0; p.dropT = ay > .45 ? .2 : 0;
    if (u.lockon && over && !isDash) { const t = this.foes(p.team).filter(e => !e.dead && !(e.ghostT > 0) && hyp(e.x - p.x, e.y - p.y) < 1100).map(e => { const n = norm(e.x - p.x, e.y - p.y); return [n[0] * ax + n[1] * ay, e]; }).sort((a, b) => b[0] - a[0])[0]; if (t && t[0] > .72) { p.lockE = t[1]; p.lockT = .8; } }
    if (isDash) { p.dashT = .2; p.dvx = ax * 1900; p.dvy = ay * 1900; p.dashHit = false; this.fx('dash', p.x, p.y, ax, ay); if (u.dashfire && !this.remote) for (let i = 1; i < 7; i++) this.after(i * .03, () => this.zone({ k: 'fire', x: p.x, y: p.y, r: 38, life: 1.8, src: p, dmg: 18 })); }
    this.fx('sling', p.x, p.y, ax, ay, over);
    if (this.remote) return true;
    if (over && u.slingguard) { p.shT = Math.max(p.shT, .4); p.shAge = 9; }
    if (u.pressure && held > .25) this.blast(p.x, p.y, 110 + 85 * Math.min(2.5, held), 12 + 17 * Math.min(2.5, held), p);
    if (p.rockT > 0) { this.blast(p.x - ax * 50, p.y - ay * 50, 135, 17, p, { c: '#ff9a3d' }); if (u['a:rocket:bomb']) for (const q of [-1, 1]) this.shoot({ k: 'missile', x: p.x, y: p.y, vx: -ax * 400 + q * 260, vy: -ay * 400 - 120, r: 9, dmg: 14, ex: 70, hom: 7, bnc: 2, src: p, life: 2.6 }); }
    if (p.bones > 0) { for (let i = 0; i < p.bones; i++) { const a = Math.atan2(ay, ax) + (i - (p.bones - 1) / 2) * .16; this.shoot({ k: 'bone', x: p.x, y: p.y, vx: Math.cos(a) * 1250, vy: Math.sin(a) * 1250, r: 12, dmg: 19, hom: 3, prc: 1, src: p, life: 1.3 }); } p.bones = 0; }
    if (p.fizz > 0) { for (let i = 0; i < p.fizz; i++) { const a = i / p.fizz * TAU; this.shoot({ k: 'bullet', x: p.x, y: p.y, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, r: 8, dmg: 20, hom: 9, src: p, life: 2 }); } p.fizz = 0; }
    if (u.split && over) for (const o of [-.4, .4]) { const c = Math.cos(o), q = Math.sin(o); this.zone({ k: 'clone', x: p.x, y: p.y, vx: (ax * c - ay * q) * v, vy: (ax * q + ay * c) * v, r: p.s, life: .8, src: p, dmg: 20 }); }
    if (u.recoil) { const all = u.boomstick && over, n = (u.recoil2 ? 12 : 6) * (all ? 2 : 1); for (let i = 0; i < n; i++) { const a = all ? i / n * TAU : Math.atan2(-ay, -ax) + rand(-.42, .42), s = rand(900, 1300); this.shoot({ k: 'pellet', x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 6, dmg: 7, src: p, life: .35, prc: u.recoil2 ? 3 : 0, burn: u.recoil2 ? 2 : 0 }); } }
    if (u.after) { const sx = p.x, sy = p.y, vx = p.vx, vy = p.vy; for (const t of u.exposure ? [.3, .6, .9] : [.5]) this.after(t, () => this.zone({ k: 'clone', x: sx, y: sy, vx, vy, r: 19, life: .8, src: p, dmg: 20, boom: u.after2 ? 34 : 0 })); }
    if (u.inhale2) for (const e of this.near(p.team, p.x, p.y, 300)) this.kb(e, -ax, -ay, 1500, p);
    for (const z of this.zones) if (z.k === 'clone' && z.mim && z.src === p) { z.vx = ax * v; z.vy = ay * v; }
    this.trig(p, 'sling', p.x, p.y, ax, ay);
    if (air) this.trig(p, 'air', p.x, p.y, ax, ay);
    if (over) this.trig(p, 'mega', p.x, p.y, ax, ay);
    if (++p.slingN % 3 === 0) this.trig(p, 'third', p.x, p.y, ax, ay);
    return true;
  }
  shield(p) {
    if (p.dead || this.remote || p.shN <= 0 || p.shT > 0 && p.shAge < .2) return false;
    p.shN--; if (p.shCd <= 0) p.shCd = p.shMax;
    p.shT = .95; p.shAge = 0; this.fx('shield', p.x, p.y);
    if (p.up.bash) {
      const [ax, ay] = this.aimDir(p); p.vx = ax * 1050; p.vy = ay * 1050; p.megaT = .3;
      if (p.up.bash2) for (const e of this.near(p.team, p.x + ax * 140, p.y + ay * 140, 190)) { this.hurt(e, 24, p, { nx: ax, ny: ay }); this.kb(e, ax, ay, 1300, p); }
      this.fx('ring', p.x + ax * 60, p.y + ay * 60, 170, '#8fb4ff');
    }
    if (p.up.slipshield) p.slings = p.maxSlings;
    if (p.up.faraday) this.chain(p.x, p.y, p, 34, 8);
    this.trig(p, 'raise', p.x, p.y, ...this.aimDir(p));
    return true;
  }
  ability(p, i) {
    const a = p.abil[i];
    if (!a || p.dead || this.remote || a.n <= 0 || p.st.frz > 0) return false;
    const d = ABIL[a.id], u = p.up, m = k => !!u[`a:${a.id}:${k}`], [ax, ay] = this.aimDir(p);
    const was = a.cd; a.n--; if (a.cd <= 0) a.cd = d.cd;
    if (d.cast(this, p, ax, ay, m) === false) { a.n++; a.cd = was; this.fx('empty', p.x, p.y); this.fx('text', p.x, p.y - 50, 'No target', '#d3cdf0'); return false; }
    this.fx('cast', p.x, p.y, a.id);
    if (m('echo')) this.after(.5, () => { if (!p.dead) d.cast(this, p, ...this.aimDir(p), m); });
    if (m('refuel')) p.slings = p.maxSlings;
    if (m('surge')) p.nextOver = true;
    if (m('guard')) { p.shT = Math.max(p.shT, .8); p.shAge = 9; }
    for (const k of d.mods) if (k.startsWith('fx:') && m(k)) EFFECTS[k.slice(3)].f(this, p, p.x, p.y, ax, ay, 1.2, false);
    if (u.overclock2) { p.slings = Math.min(p.maxSlings, p.slings + 1); this.chain(p.x, p.y, p, 14, 4); }
    if (u.reactor) for (const b of p.abil) if (b !== a) b.cd = Math.max(0, b.cd - 3);
    this.trig(p, 'cast', p.x, p.y, ax, ay);
    return true;
  }

  // ---- body movement -------------------------------------------------------------------
  // Moves b by velocity*d with tile collision. onX(tile,dir,speed) / onY(...) decide what happens.
  move(b, d, onX, onY, ghost) {
    const n = clamp(Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)) * d / 14), 1, 24), dt = d / n;
    for (let k = 0; k < n; k++) {
      const s = b.s;
      b.x += b.vx * dt;
      if (b.x < s) { b.x = s; b.vx = Math.abs(b.vx) * .5; } if (b.x > this.pw - s) { b.x = this.pw - s; b.vx = -Math.abs(b.vx) * .5; }
      if (!ghost && b.vx) {
        const dir = Math.sign(b.vx), tx = Math.floor((b.x + dir * s) / T), y0 = Math.floor((b.y - s + .5) / T), y1 = Math.floor((b.y + s - .5) / T);
        for (let ty = y0; ty <= y1; ty++) { const t = this.get(tx, ty); if (isSolid(t)) { const keep = onX(t, dir, tx, ty); if (keep) continue; b.x = dir > 0 ? tx * T - s - .01 : (tx + 1) * T + s + .01; break; } }
      }
      const pb = b.y + s;
      b.y += b.vy * dt;
      if (!ghost && b.vy) {
        const dir = Math.sign(b.vy), ty = Math.floor((b.y + dir * s) / T), x0 = Math.floor((b.x - s + .5) / T), x1 = Math.floor((b.x + s - .5) / T);
        // Prefer the tile under the centre so landing effects match what is seen
        const cxs = [Math.floor(b.x / T)]; for (let tx = x0; tx <= x1; tx++) if (tx !== cxs[0]) cxs.push(tx);
        for (const tx of cxs) {
          const t = this.get(tx, ty);
          if (isSolid(t) || (t === PLAT && dir > 0 && pb <= ty * T + 6 && !(b.dropT > 0))) { const keep = onY(t, dir, tx, ty); if (keep) continue; b.y = dir > 0 ? ty * T - s - .01 : (ty + 1) * T + s + .01; break; }
        }
      }
    }
  }
  crumble(tx, ty, fast) {
    const i = ty * this.w + tx;
    if (this.get(tx, ty) !== CRUMBLE || this.crumbs.has(i) || this.remote) return;
    this.crumbs.set(i, { t: fast ? .01 : .55, st: 0 }); this.tileq.push([i, -1]); this.fx('crack', tx * T + 24, ty * T + 24);
  }
  sawAt(i, t) { if (this.sawOff[i] > 0) return [-9e4, -9e4]; const s = this.map.saws[i], l = hyp(s.x2 - s.x, s.y2 - s.y) || 1, u = .5 - .5 * Math.cos(t * s.spd / l * Math.PI); return [lerp(s.x, s.x2, u), lerp(s.y, s.y2, u)]; }
  tempIce(tx, ty, life, p, shat, frz) {
    if (this.get(tx, ty) !== E) return;
    this.setT(tx, ty, TICE); this.temps.set(ty * this.w + tx, { t: life, p, shat, frz }); this.fx('ice', tx * T + 24, ty * T + 24, 24);
  }

  stepPlayer(p, d0, rdt) {
    const u = p.up, st = p.st;
    if (p.dead) {
      p.respT -= d0;
      if (this.remote) return;
      if (this.mode === 'duel' && p.respT <= 0) {
        const o = this.players.filter(q => q !== p), far = s => Math.min(...o.map(q => hyp(s.x - q.x, s.y - q.y))), s = this.map.spawns.slice().sort((a, b) => far(b) - far(a))[0]; this.respawn(p, ...this.freeSpot(p, s));
      } else if (this.mode === 'rush' && p.respT <= 0) { const c = this.check || this.map.spawns[0]; this.respawn(p, c.x, c.y - 30); }
      else if (p.down) {
        // A teammate standing close revives you; otherwise you come back by yourself after 20 s
        const h = this.players.find(q => q !== p && !q.dead && hyp(q.x - p.x, q.y - p.y) < 130);
        p.rev = clamp(p.rev + (h ? d0 / 1.8 : -d0 * .3), 0, 1); p.vy = Math.min(p.vy + G * d0, 900); p.vx *= .97;
        p.s = 18; this.move(p, d0, () => { p.vx = 0; }, () => { p.vy = 0; }); if (p.y > this.ph - 40) p.y = this.ph - 40;
        if (p.rev >= 1 || p.respT <= 0) { this.recalc(p); this.respawn(p, p.x, p.y - 20, p.rev >= 1 ? .6 : .4); }
      }
      return;
    }
    // Charging: time slows for you while focus lasts
    const stuck = st.frz > 0 || st.bub > 0 || st.stun > 0;
    if (p.ch && !stuck) {
      const was = p.over;
      if (u.airbrake && !p.wasCh && !p.ground && !p.braked && p.flyT <= 0) { p.vx *= .06; p.vy *= .06; p.braked = 1; this.fx('spark', p.x, p.y, '#ffffff', 8); }
      p.heldT += rdt;
      if (u.patience && p.ground && p.bar < 40) p.bar = Math.min(40, p.bar + 14 * rdt);
      p.chT += p.pw > .9 ? rdt * (u.quick ? 2 : 1) : 0; if (p.pw <= .9) p.chT = 0;
      p.over = p.chT > (u.hyper ? 1.25 : 9e9) ? 2 : p.chT > .5 ? 1 : 0;
      if (p.over > was) { this.fx('full', p.x, p.y, p.over); if (p.over === 1) { this.trig(p, 'full', p.x, p.y, p.ax, p.ay); if (u.absolute && !this.remote) EFFECTS.frost.f(this, p, p.x, p.y, 0, -1, 2, false); } }
      p.grip = u.gecko && (this.hits(p.x + 5, p.y, p.s - 2) || this.hits(p.x - 5, p.y, p.s - 2));
      if (!p.grip) p.focus = Math.max(0, p.focus - rdt / (u.bullet ? 3.4 : 1.7) * (p.ground ? .6 : 1));
      if (u.zen && p.focus > 0) this.heal(p, 7 * rdt);
      if (!this.remote) {
        if (u.coil) for (const q of this.projs) if (q.team !== p.team && hyp(q.x - p.x, q.y - p.y) < 130) { q.life = 0; p.focus = 1; if (u.ballet) p.fizz = Math.min(12, p.fizz + 1); this.fx('spark', q.x, q.y, '#9fe8ff', 8); }
        if (u.inhale) { for (const e of this.near(p.team, p.x, p.y, 330)) { const [a, b] = norm(p.x - e.x, p.y - e.y); e.vx += a * 2600 * d0 / e.m; e.vy += b * 2600 * d0 / e.m; } for (const k of this.picks) { const [a, b] = norm(p.x - k.x, p.y - k.y); k.x += a * 500 * d0; k.y += b * 500 * d0; } }
      }
    } else { p.ch = p.ch && !stuck; p.over = 0; p.chT = 0; p.grip = false; if (!p.ch) p.heldT = 0; if (!p.ch) p.focus = Math.min(1, p.focus + rdt * (p.ground ? 2.4 : .55)); }
    p.wasCh = p.ch;
    const slow = this.solo ? .5 : u.bullet ? .12 : .2;
    p.ts = damp(p.ts, p.ch && !stuck && p.focus > 0 ? slow : 1, p.ch ? 16 : 26, rdt);
    if (!p.ch) p.ts = Math.max(p.ts, .6);
    const d = d0 * p.ts;
    // Timers
    const guarded = p.shT > 0;
    for (const k of ['pwrT', 'ropeT', 'cannT', 'digT', 'smokeT', 'dblT', 'jelT', 'spinT', 'rockT', 'bumpT', 'lockT', 'reactT', 'inv', 'shT', 'dashT', 'slamT', 'ghostT', 'flyT', 'overT', 'freeT', 'porT', 'padT', 'dropT', 'blkT', 'megaT', 'hypT', 'turnT', 'angelT', 'skimT', 'cornT']) if (p[k] > 0) p[k] -= k === 'ghostT' || k === 'dblT' || k === 'overT' || k === 'freeT' ? d0 : d;
    p.shAge += d0; p.safeT += d0;
    if (guarded && p.shT <= 0 && u.lastgasp && !this.remote && !(p.burstT > this.t)) { p.burstT = this.t + 1; this.blast(p.x, p.y, 230, 30, p, { c: '#9fc2ff' }); }
    // Everyone heals slowly: a full bar takes about 50 seconds
    if (p.hp < p.maxhp && !this.remote) this.heal(p, (p.maxhp * REGEN + (u.secondwind && p.safeT > 5 ? 5 : 0)) * d0);
    if (u.bounty && !this.remote && (p.bountyT = (p.bountyT ?? 2) - d0) <= 0) { p.bountyT = 8; if (!this.enemies.some(e => e.mark && !e.dead)) { const e = this.nearest(p.team, p.x, p.y, 1000); if (e && !e.isP && !e.boss) { e.mark = 1; this.fx('ring', e.x, e.y, 90, '#ffd166'); } } }
    if (p.giantT > 0 && (p.giantT -= d0) <= 0) { this.recalc(p); this.fx('ring', p.x, p.y, 120, '#ffd166'); }
    if (p.shCd > 0 && (p.shCd -= d0) <= 0) { p.shN = Math.min(p.shCap, p.shN + 1); p.shCd = p.shN < p.shCap ? p.shMax : 0; this.fx('ready', p.x, p.y, p.i); }
    for (const a of p.abil) { const cap = u[`a:${a.id}:twin`] ? 2 : 1; if (a.n >= cap) a.cd = 0; else if ((a.cd -= d0 * (u.overclock ? 1.65 : 1)) <= 0) { a.n++; a.cd = a.n < cap ? ABIL[a.id].cd : 0; } }
    if (p.comboT > 0 && (p.comboT -= d0) <= 0) p.combo = 0;
    for (const k in st) if (st[k] > 0) st[k] -= d0;
    if (st.burn > 0) this.hurtP(p, 9 * d0, null, { dot: 1 });
    if (st.acid > 0 && !u.acidblood) this.hurtP(p, 7 * d0, null, { dot: 1 });
    if (p.dead) return;
    if ((p.histT -= d0) <= 0) { p.histT = .1; p.hist.push([p.x, p.y, p.hp]); if (p.hist.length > 30) p.hist.shift(); }
    if ((p.tick -= d0) <= 0) { p.tick = 6; this.trig(p, 'tick', p.x, p.y, ...norm(p.vx, p.vy)); }
    if (u.entangled && !this.remote && !this.zones.some(z => z.ent && z.src === p)) this.zone({ k: 'clone', x: p.x, y: p.y - 30, vx: 0, vy: -300, r: 18, life: 20, src: p, mim: 1, ent: 1, dmg: 20 });

    // Forces
    const pvy = p.vy, wasG = p.ground, spd0 = hyp(p.vx, p.vy);
    p.ground = false;
    const mt = this.at(p.x, p.y), ft = this.at(p.x, p.y + p.s * .7), liq = isLiquid(mt) ? mt : isLiquid(ft) ? ft : 0;
    if (liq && !p.liq) {
      if (u.skim && p.skimT <= 0 && p.vy > 0) {
        p.skimT = 2; p.vy = -Math.max(640, p.vy * .8); p.y -= 8; p.slings = p.maxSlings; this.fx('splash', p.x, p.y, liq, 900);
        if (u.skipshot && !this.remote) for (let i = 0; i < 2; i++) this.after(i * .2, () => this.meteor(p, p.x, p.y, 32));
        if (u.skim2) for (let i = 0; i < 9; i++) this.shoot({ k: 'glob', x: p.x, y: p.y - 14, vx: rand(-700, 700), vy: rand(-900, -300), g: 1500, r: 9, dmg: 13, src: p, life: 2 });
      } else this.fx('splash', p.x, p.y, liq, Math.min(1600, spd0));
      if (u.cannonball && !this.remote) this.blast(p.x, p.y - 24, 270, 24, p, { c: '#aef0ff' });
      this.trig(p, 'splash', p.x, p.y, ...norm(p.vx, p.vy));
    }
    if (!liq && p.liq === WATER) { this.fx('splash', p.x, p.y, WATER, Math.min(900, spd0 * .6)); if (u.hydro) { p.nextOver = true; p.slings = p.maxSlings; } }
    p.liq = p.skimT > 1.7 ? 0 : liq;
    if (p.digT > 0) p.vx = p.vy = 0;
    else if (p.cannT > 0) { p.vx = p.cvx; p.vy = p.cvy; if (p.cannT - d <= 0) this.cannonHit(p); }
    else if (p.flyT > 0) {
      const [ax, ay] = this.aimDir(p); p.vx = damp(p.vx, ax * 1150, 7, d); p.vy = damp(p.vy, ay * 1150, 7, d); p.slings = p.maxSlings;
      if (!this.remote) {
        if (u.icecomet) for (const e of this.near(p.team, p.x, p.y, 190)) if (!(e.st.frz > 0)) this.status(e, 'frz', 1.6, p);
        if (chance(d * 22)) this.zone({ k: 'fire', x: p.x, y: p.y, r: 34, life: .9, src: p, dmg: 22 });
        if (u['a:comet:rain'] && chance(d * 7)) this.shoot({ k: 'meteor', x: p.x, y: p.y, vx: rand(-200, 200), vy: 1100, r: 14, dmg: 18, ex: 85, src: p, life: 2, burn: 2 });
      }
    } else if (p.dashT > 0) { p.vx = p.dvx; p.vy = p.dvy; if (p.dashT - d <= 0) { p.vx *= .42; p.vy *= .42; } }
    else if (st.bub > 0) { p.vx *= .97; p.vy = damp(p.vy, -110, 5, d); }
    else if (p.grip && p.ch) { p.vx *= .8; p.vy *= .8; }
    else {
      if (p.slamT > 0) p.vy = Math.max(p.vy, 2100);
      p.vy += G * p.grav * this.map.grav * (st.flo > 0 ? -.8 : 1) * d * (liq ? .25 : 1) * (p.spinT > 0 ? .1 : p.rockT > 0 && u['a:rocket:hover'] ? .25 : 1);
      if (p.spinT > 0) p.vy *= Math.exp(-2.5 * d);
      if (liq === WATER) { const k = 1 - Math.exp(-2.1 * d); p.vx -= p.vx * k; p.vy -= (p.vy + 40) * k; if (p.slings < p.maxSlings && (p.wetT = (p.wetT || 0) + d) > .3) { p.wetT = 0; p.slings++; } }
    }
    for (const w of this.map.winds) if (p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h) { p.vx += w.fx * d; p.vy += w.fy * d; }
    if (st.slow > 0) p.vx *= 1 - .8 * d;
    if (p.ropeT > 0) {
      // Swing Line: a rope only pulls, and the swing never runs out of energy
      const dx = p.x - p.rx, dy = p.y - p.ry, l = hyp(dx, dy) || 1; p.slings = p.maxSlings;
      if (l > p.rl) { const o = (p.vx * dx + p.vy * dy) / l; if (o > 0) { p.vx -= dx / l * o; p.vy -= dy / l * o; } p.vx -= dx / l * (l - p.rl) * 55 * d; p.vy -= dy / l * (l - p.rl) * 55 * d; }
      if (hyp(p.vx, p.vy) < 980) { p.vx *= 1 + .55 * d; p.vy *= 1 + .55 * d; }
      if (u['a:swing:cut'] && !this.remote) for (const e of this.foes(p.team)) if (!e.dead && !(e.ropH > this.t) && segDist(e.x, e.y, p.x, p.y, p.rx, p.ry) < e.s + 8) { e.ropH = this.t + .3; this.hurt(e, 20, p, { nx: Math.sign(p.vx), ny: -.5 }); if (!e.isP) this.kb(e, Math.sign(p.vx), -.3, 420, p); this.fx('spark', e.x, e.y, '#ffe9b8', 8); }
    }
    let v = hyp(p.vx, p.vy);
    if (p.lockT > 0 && p.lockE && !p.lockE.dead && v > 270) { const [a, b] = norm(p.lockE.x - p.x, p.lockE.y - p.y), k = Math.min(1, 9 * d), [c, f] = norm(p.vx / v * (1 - k) + a * k, p.vy / v * (1 - k) + b * k); p.vx = c * v; p.vy = f * v; }
    if (v > MAXV) { p.vx *= MAXV / v; p.vy *= MAXV / v; }

    // Move and bounce
    const wall = (t, tx, ty, sp, nx, ny) => {
      const rb = Math.max(t === RUBBER ? 1.18 : u.rubber ? 1.06 : .8, p.bumpT > 0 ? 1.12 : 0);
      p.wallN++; p.lastWall = this.t;
      p.slings = Math.max(p.slings, Math.min(p.maxSlings, p.slings + 1));
      this.fx('bounce', p.x - nx * p.s, p.y - ny * p.s, nx, ny, sp);
      if (!this.remote) {
        this.crash(p, sp); if (sp > 780) this.quake(p.x - nx * (p.s + 20), p.y - ny * (p.s + 20), 34 + sp / 26, (sp - 600) / 15);
        if (p.bumpT > 0) {
          for (const e of this.near(p.team, p.x, p.y, 150)) { this.hurt(e, 11, p, { nx: -nx, ny: -ny }); this.kb(e, ...norm(e.x - p.x, e.y - p.y), 900, p); }
          if (u['a:bumper:zap']) this.chain(p.x, p.y, p, 13, 4);
          if (u['a:bumper:disc'] && !(p.tiltT > this.t)) { p.tiltT = this.t + .15; this.shoot({ k: 'disc', x: p.x, y: p.y, vx: nx * 1000 + rand(-300, 300), vy: ny * 1000 - 150, r: 13, dmg: 15, bnc: 5, prc: 9, src: p, life: 2.6 }); }
        }
        if (u.thunderwall) p.volt = 1;
        if (u.wallquake && sp > 560 && !(p.quakeT > this.t)) { p.quakeT = this.t + .5; this.fx('ring', p.x, p.y, 270, '#e6d2ff'); for (const e of this.near(p.team, p.x, p.y, 270)) { this.hurt(e, 11, p); this.status(e, 'stun', 1, p); } }
        if (u.wrecker && sp > 720 && !(p.shakeT > this.t)) { p.shakeT = this.t + .8; this.fx('ring', p.x, p.y, 700, '#ffd166'); for (const e of this.near(p.team, p.x, p.y, 900)) if (e.grounded && !e.boss) { this.hurt(e, 13, p); e.vy = -760; e.kbT = .8; e.by = p; } }
        if (u.wallmine) this.zone({ k: 'mine', x: p.x - nx * (p.s - 6), y: p.y - ny * (p.s - 6), r: 12, life: 9, src: p, dmg: 26, stuck: 1 });
        if (u.multiball && p.wallN % 5 === 0) for (let i = -1; i < 2; i++) this.shoot({ k: 'disc', x: p.x, y: p.y, vx: nx * 900 + i * 420 * Math.abs(ny), vy: ny * 900 + i * 420 * Math.abs(nx) - 100, r: 13, dmg: 16, bnc: 6, prc: 9, src: p, life: 3 });
        if (u.corner) { if (p.cornT > 0) { p.inv = Math.max(p.inv, 2); p.nextOver = true; p.cornT = 0; this.fx('text', p.x, p.y - 50, 'Corner pocket', '#ffb52e'); } else p.cornT = .5; }
        this.trig(p, 'wall', p.x, p.y, ...norm(p.vx, p.vy));
      }
      return rb;
    };
    const bank = () => { if (!u.bank) return; const e = this.nearest(p.team, p.x, p.y, 700); if (!e) return; const [a, b] = norm(e.x - p.x, e.y - p.y), s = hyp(p.vx, p.vy); if (a * p.vx + b * p.vy > 0) { const [c, f] = norm(p.vx / s + a * 1.3, p.vy / s + b * 1.3); p.vx = c * s; p.vy = f * s; } };
    const smash = (t, tx, ty, sp) => { if (t !== CRUMBLE) return false; if (u.demo && sp > 660 && !this.remote) { this.crumble(tx, ty, true); this.breakTile(tx, ty); for (let i = 0; i < 4; i++) this.shoot({ k: 'pellet', x: tx * T + 24, y: ty * T + 24, vx: p.vx * .5 + rand(-500, 500), vy: p.vy * .5 + rand(-500, 200), r: 7, dmg: 12, src: p, life: .5 }); return true; } this.crumble(tx, ty); return false; };
    const ghost = p.dashT > 0 && u.dashwall && p.x > 120 && p.x < this.pw - 120 && p.y > 120 && p.y < this.ph - 240;
    this.move(p, d, (t, dir, tx, ty) => {
      const sp = Math.abs(p.vx);
      if (p.cannT > 0) { this.cannonHit(p, -dir, 0); return false; }
      if (smash(t, tx, ty, hyp(p.vx, p.vy))) return true;
      if (sp > 170) { p.vx = -p.vx; p.vx *= wall(t, tx, ty, sp, -dir, 0); if (p.dashT > 0) p.dvx = -p.dvx; if (p.vy > -200 && p.vy < 500 && p.dashT <= 0) p.vy -= 260; bank(); } else p.vx = 0;
      return false;
    }, (t, dir, tx, ty) => {
      const sp = Math.abs(p.vy);
      if (p.cannT > 0) { this.cannonHit(p, 0, -dir); return false; }
      if (smash(t, tx, ty, hyp(p.vx, p.vy))) return true;
      if (dir < 0) { if (sp > 210) { p.vy = -p.vy; p.vy *= wall(t, tx, ty, sp, 0, 1) * .75; if (p.dashT > 0) p.dvy = -p.dvy; bank(); } else p.vy = 0; return false; }
      // Floor
      const hard = sp > 420;
      if (p.slamT > 0 || p.anvil && sp > 480) {
        const slam = p.slamT > 0; p.slamT = 0; p.anvil = false;
        if (!this.remote) {
          this.blast(p.x, p.y + p.s, 220, slam ? 40 : 30, p, { c: '#ffe0a3' });
          if (slam && u['a:slam:spike']) for (let i = 0; i < 12; i++) this.shoot({ k: 'ice', x: p.x + (i - 5.5) * 22, y: p.y, vx: (i - 5.5) * 70, vy: rand(-1300, -800), g: 1400, r: 10, dmg: 16, prc: 2, src: p, life: 1.6 });
          if (!slam && u.horizon) this.zone({ k: 'hole', x: p.x, y: p.y - 30, r: 270, life: 1.4, src: p, dmg: 13 });
          if (!slam && u.anvil2) for (const e of this.near(p.team, p.x, p.y, 520)) if (e.grounded) { e.vy = -1500; e.kbT = 1.2; e.by = p; e.crash = 22; }
        }
        p.vy = slam && u['a:slam:up'] ? -1500 : -380; p.slings = p.maxSlings;
      } else if (t === RUBBER && sp > 200) { p.vy = -Math.min(1500, sp * 1.12 + 120); p.slings = p.maxSlings; this.fx('bounce', p.x, p.y + p.s, 0, -1, sp); }
      else if (p.bumpT > 0 && !p.ch) { p.vy = -clamp(sp * 1.06, 600, 1400); wall(t, tx, ty, sp, 0, -1); }
      else if (u.castle && sp > 330 && !p.ch) { p.vy = -p.vy * .82; wall(t, tx, ty, sp, 0, -1); }
      else if (sp > 780 && !p.ch) { p.vy = -sp * .22; p.slings = p.maxSlings; }
      else { p.vy = 0; p.ground = true; }
      if (hard) {
        if (!this.remote) {
          this.crash(p, sp); if (sp > 1250) this.quake(p.x, p.y + p.s + 20, 60, (sp - 900) / 12);
          if (u.snowangel && !(p.angT > this.t)) { p.angT = this.t + 1; this.fx('frost', p.x, p.y + p.s, 200); for (const e of this.near(p.team, p.x, p.y, 200)) this.status(e, 'frz', 1.3, p); }
        }
        this.fx('land', p.x, p.y + p.s, sp); this.trig(p, 'land', p.x, p.y, Math.sign(p.vx) || 1, -.2);
        if (p.giantT > 0 && u['a:giant:quake'] && !this.remote) this.blast(p.x, p.y + p.s, 260, 28, p, { c: '#ffd166' });
      }
      p.iceG = t === ICE || t === TICE;
      if (!u.castle) p.wallN = 0; p.stompN = 0;
      return false;
    }, ghost);
    if (p.ground) {
      p.slings = p.maxSlings; p.air = 0; p.braked = 0;
      p.vx *= Math.exp(-(p.iceG ? .7 : p.ch ? 14 : u.slide && Math.abs(p.vx) > 300 ? .9 : 7.5) * d);
      if (Math.abs(p.vx) < 6) p.vx = 0;
    } else { const a = p.air || 0; p.air = a + d; if (Math.floor(p.air) > Math.floor(a)) this.trig(p, 'hang', p.x, p.y, ...norm(p.vx, p.vy)); }
    if (pvy < 0 && p.vy >= 0 && !wasG && p.air > .15) this.trig(p, 'apex', p.x, p.y, ...norm(p.vx, .3));

    // Speed effects
    v = hyp(p.vx, p.vy); p.bestV = Math.max(p.bestV, v);
    const mach = u.pocket ? 680 : SONIC, sonic = v > mach;
    if (sonic && !p.wasSonic) { this.fx('sonic', p.x, p.y, ...norm(p.vx, p.vy)); this.trig(p, 'sonic', p.x, p.y, ...norm(p.vx, p.vy)); if (u.sonic2 && !this.remote) this.blast(p.x, p.y, 230, 26, p, { c: '#d9f6ff' }); }
    p.wasSonic = v > mach * .8 && (sonic || p.wasSonic);
    if (!this.remote) {
      if (p.skew) {
        const e = p.skew, [a, b] = norm(p.vx, p.vy);
        if (e.dead || v < 310 || e.team === p.team) { p.skew = null; if (!e.dead) this.kb(e, a, b, 500, p); }
        else { const r = p.s + e.s * .5; if (!this.hits(p.x + a * r, p.y + b * r, e.s)) { e.x = p.x + a * r; e.y = p.y + b * r; } else { e.x = p.x; e.y = p.y; } e.vx = p.vx; e.vy = p.vy; e.kbT = .5; e.ramT = this.t + .3; }
      }
      if (p.react.near) {
        const dodge = () => this.after(.12, () => { if (!p.dead && p.safeT > .12 && p.shT <= 0) { this.fx('text', p.x, p.y - 46, 'Close one', '#ffffff'); this.trig(p, 'near', p.x, p.y, ...norm(p.vx, p.vy)); } });
        for (const q of this.projs) if (q.team !== p.team && !q.nm && q.age > .1 && hyp(q.x - p.x, q.y - p.y) < p.s + q.r + 46) { q.nm = 1; dodge(); }
        if (v > 330 && !(p.nearT > this.t)) for (const q of this.sawp) if (hyp(q.x - p.x, q.y - p.y) < q.r + p.s + 40) { p.nearT = this.t + 1; dodge(); break; }
      }
      if (u.volt) p.volt = Math.min(1, p.volt + v * d / 3400);
      if (sonic && u.sonic && (p.trT = (p.trT || 0) - d) <= 0) { p.trT = .035; this.zone({ k: 'slip', x: p.x, y: p.y, r: 30, life: .7, src: p, dmg: 40 }); }
      if (v > 580 && u.acid2 && (p.acT = (p.acT || 0) - d) <= 0) { p.acT = .12; this.shoot({ k: 'glob', x: p.x, y: p.y, vx: p.vx * .15, vy: 60, g: 1500, r: 7, dmg: 4, src: p, life: 2, pool: 9 }); }
      if (p.hypT > 0 && (p.hyT = (p.hyT || 0) - d) <= 0) { p.hyT = .07; this.blast(p.x, p.y, 100, 20, p); }
      if (u.souls2 && p.souls) for (const e of this.near(p.team, p.x, p.y, 95)) this.hurt(e, 7 * p.souls * d, p, { dot: 1 });
      if (p.giantT > 0 && u['a:giant:pull']) for (const e of this.near(p.team, p.x, p.y, 420)) if (!e.boss) e.vx += Math.sign(p.x - e.x) * 2400 * d;
    }
    // Pads and portals (also predicted by an online guest)
    if (p.padT <= 0) for (const q of this.map.pads) if (Math.abs(p.x - q.x) < p.s + 20 && Math.abs(p.y - q.y) < p.s + 22) { this.usePad(p, q, q.dir); break; }
    if (p.porT <= 0) for (const q of this.map.portals) { if (hyp(p.x - q.x, p.y - q.y) < p.s + 26) { this.warp(p, q.x2, q.y2, q.c); break; } if (hyp(p.x - q.x2, p.y - q.y2) < p.s + 26) { this.warp(p, q.x, q.y, q.c); break; } }
    if (this.remote) { if (p.y > this.ph + 60) { p.y = this.ph + 60; p.vy = Math.min(p.vy, 0); } return; } // the host throws you back up
    // Hazards
    if (p.y > this.ph + 60) { p.y = this.ph + 50; p.vx = p.vx * .3 + (p.x < this.pw / 2 ? 160 : -160); p.vy = -2050; p.slings = p.maxSlings; if (p.shT > 0) this.block(p, 0, -1.6); else { p.inv = 0; this.hurtP(p, 18, null, { nx: 0, ny: -3.2, trap: 1 }); } if (this.mode === 'rush' && !p.dead) { const c = this.check || this.map.spawns[0]; p.x = c.x; p.y = c.y - 30; p.vx = p.vy = 0; this.fx('tele', p.x, p.y, '#ffffff'); } }
    if (p.liq === LAVA) {
      if (u.lavaborn) { this.heal(p, 14 * d); p.nextOver = true; p.vy = Math.min(p.vy, -500); }
      else if (u.molten && (sonic || p.wasSonic)) { /* too fast to burn */ }
      else if (p.shT > 0) this.block(p, 0, -1);
      else if (p.inv <= 0) { this.hurtP(p, 13, null, { nx: 0, ny: -1, kb: 1250, trap: 1 }); p.slings = p.maxSlings; }
      else p.vy = Math.min(p.vy, -650);
    } else if (p.liq === ACID && !u.acidblood) {
      if (p.shT > 0) this.block(p, 0, -1); else { this.hurtP(p, 17 * d, null, { dot: 1, trap: 1 }); if (chance(d * 7)) this.fx('sizzle', p.x, p.y); if (p.slings < 1) p.slings = 1; }
    }
    const s = p.s * .72;
    for (const [ox, oy] of [[-s, s + 4], [s, s + 4], [0, s + 4], [-s, -s], [s, -s], [s + 4, 0], [-s - 4, 0]]) {
      const t = this.at(p.x + ox, p.y + oy);
      if (isSpike(t)) { const n = { [SPU]: [0, -1], [SPD]: [0, 1], [SPR]: [1, -.2], [SPL]: [-1, -.2] }[t];
        if (u.spikeproof) {
          if (n[0]) { p.vx = n[0] * Math.max(700, Math.abs(p.vx) * .9); p.vy = Math.min(p.vy, 0) - 220; } else p.vy = n[1] * Math.max(820, Math.abs(p.vy) * .9);
          p.slings = p.maxSlings; if (p.spikeT > this.t) break;
          p.spikeT = this.t + .3; this.fx('bounce', p.x + ox, p.y + oy, n[0], n[1], 900); this.trig(p, 'wall', p.x, p.y, ...norm(p.vx, p.vy));
          if (u.spikethief) for (let i = 0; i < 6; i++) this.shoot({ k: 'ice', x: p.x, y: p.y, vx: n[0] * 700 + rand(-520, 520), vy: n[1] * 700 + rand(-420, 420), r: 9, dmg: 15, hom: 4, prc: 1, src: p, life: 1.6 });
          break;
        }
        if (p.inv <= 0 || p.shT > 0) this.hurtP(p, 14, null, { nx: n[0], ny: n[1], kb: 900, trap: 1 }); break; }
    }
    this.sawp.forEach(w => { const dd = hyp(p.x - w.x, p.y - w.y); if (dd < w.r + p.s * .8) { const [a, b] = norm(p.x - w.x, p.y - w.y); this.hurtP(p, 15, null, { nx: a, ny: b, kb: 950, trap: 1 }); } });
    this.map.lasers.forEach((l, i) => { if (this.las[i] === 2 && segDist(p.x, p.y, l.x, l.y, l.x2, l.y2) < p.s * .8 + 5) { const hz = Math.abs(l.x2 - l.x) > Math.abs(l.y2 - l.y); this.hurtP(p, 13, null, { nx: hz ? 0 : Math.sign(p.x - l.x) || 1, ny: hz ? Math.sign(p.y - l.y) || -1 : -.3, kb: 850, trap: 1 }); } });
    // Contact with foes
    for (const e of this.foes(p.team).slice()) {
      if (e.dead || p.dead || !e.isP && e.ghostT > 0 || Math.abs(e.x - p.x) > e.s + p.s || Math.abs(e.y - p.y) > e.s + p.s) continue;
      if (p.ghostT > 0) { if (u.poltergeist && v > 290 && !((e.ramT || 0) > this.t)) { e.ramT = this.t + .35; this.hurt(e, v / 640 * 70, p, { nx: 0, ny: -1 }); if (!e.isP) this.kb(e, ...norm(p.vx, p.vy), v * .8, p); this.fx('ram', e.x, e.y, 0, -1, v); } if (u['a:ghost:haunt'] && !(e.hauT > this.t)) { e.hauT = this.t + .6; this.hurt(e, 26, p); this.status(e, 'slow', 3, p); } continue; }
      this.ram(p, e);
    }
    for (const e of this.props) if (!e.dead && !(p.ghostT > 0) && Math.abs(e.x - p.x) < e.s + p.s && Math.abs(e.y - p.y) < e.s + p.s) this.bash(p, e, v);
    for (const k of this.picks) if (k.age > .25 && !k.got && hyp(k.x - p.x, k.y - p.y) < p.s + 24) { k.got = 1; this.power(p, k.k); this.fx('pickup', k.x, k.y, k.k); if (u.alchemy) this.after(.25, () => this.power(p, pick(Object.keys(POWER)))); }
    if (u.magnet) for (const k of this.picks) { const dd = hyp(p.x - k.x, p.y - k.y); if (dd < 520) { k.x += (p.x - k.x) / dd * 640 * d; k.y += (p.y - k.y) / dd * 640 * d; k.vy = 0; } }
    if (this.map.goal && hyp(p.x - this.map.goal.x, p.y - this.map.goal.y) < 90) this.won = true;
    for (const c of this.map.checks) if (!c.on && Math.abs(p.x - c.x) < 60 && p.y < c.y + 60) { c.on = 1; this.check = c; this.heal(p, 40); this.fx('check', c.x, c.y); }
  }
  // Human Cannonball: explode, then stop or pick the next target
  cannonHit(p, nx = 0, ny = -1) {
    p.cannT = 0; p.vx = nx * 380 - (nx ? 0 : p.vx * .2); p.vy = ny > 0 ? 200 : -480; if (this.remote) return;
    const x = p.x, y = p.y; p.inv = Math.max(p.inv, .5); p.slings = p.maxSlings; this.blast(x, y, p.cannB ? 325 : 215, p.cannB ? 82 : 50, p, { c: '#ffd166' });
    if (p.cannN-- > 0) this.after(.06, () => { const t = !p.dead && this.nearest(p.team, p.x, p.y, 950); if (!t) return; const [a, b] = norm(t.x - p.x, t.y - p.y); p.cvx = p.vx = a * 1650; p.cvy = p.vy = b * 1650; p.cannT = .8; p.inv = Math.max(p.inv, .9); this.fx('sling', p.x, p.y, a, b, 1); });
  }
  usePad(p, q, dir, pow = q.pow || 1600) {
    const u = p.up, k = u.padm ? 1.35 : 1; p.padT = .25; p.dashT = 0; p.slamT = 0; p.anvil = false;
    if (dir === 'u') { p.vy = -pow * k; p.vx *= .8; } else { p.vx = (dir === 'r' ? 1 : -1) * pow * k; p.vy = -520; }
    p.slings = Math.max(p.slings, u.padm ? p.maxSlings : p.maxSlings - 1); p.ground = false;
    this.fx('pad', q.x, q.y, dir);
    if (this.remote) return;
    if (u.padm) this.chain(p.x, p.y, p, 20, 4);
    this.trig(p, 'pad', p.x, p.y, ...norm(p.vx, p.vy));
  }
  warp(e, x, y, c) {
    this.fx('portal', e.x, e.y, x, y, c); e.x = x; e.y = y; e.porT = .55;
    let v = hyp(e.vx, e.vy); if (v < 420) { const [a, b] = norm(e.vx, e.vy); e.vx = a * 420; e.vy = b * 420; v = 420; }
    if (!e.isP) return;
    e.slings = e.maxSlings;
    if (e.up.rift) { const [a, b] = norm(e.vx, e.vy); e.vx = a * 1400; e.vy = b * 1400; e.inv = Math.max(e.inv, 1); }
    this.trig(e, 'portal', e.x, e.y, ...norm(e.vx, e.vy));
  }
  power(p, k) {
    const m = p.up.magnet ? 2 : 1;
    this.fx('text', p.x, p.y - 54, POWER[k].n, POWER[k].c);
    if (k === 'heart') this.heal(p, 35);
    else if (k === 'over') p.overT = 7 * m;
    else if (k === 'free') p.freeT = 6 * m;
    else if (k === 'aegis') { p.shT = 4 * m; p.shAge = 9; }
    else if (k === 'nova') this.blast(p.x, p.y, 340, 55, p);
    else if (k === 'freeze') { this.fx('frost', p.x, p.y, 700); for (const e of this.near(p.team, p.x, p.y, 700)) this.status(e, 'frz', 2.6 * m, p); }
    else if (k === 'giant') { p.giantT = 5 * m; this.recalc(p); }
    else if (k === 'magnet') EFFECTS.missile.f(this, p, p.x, p.y, 0, -1, 2.5 * m, false);
    this.trig(p, 'pickup', p.x, p.y, ...norm(p.vx, p.vy));
  }

  // ---- ramming: the core attack ----------------------------------------------------------
  ram(p, e) {
    if (p.cannT > 0) return this.cannonHit(p);
    const u = p.up, rvx = p.vx - e.vx * .4, rvy = p.vy - e.vy * .4, sp = hyp(rvx, rvy), [nx, ny] = norm(e.x - p.x, e.y - p.y);
    if (p.shT > 0 && u.thorn && !(e.thT > this.t)) { e.thT = this.t + .5; this.hurt(e, 40, p, { nx, ny }); this.kb(e, nx, ny, 900, p); }
    if (p.giantT > 0 || u.colossus) { if (!e.isP && sp < 290 && !(e.shoT > this.t)) { e.shoT = this.t + .3; this.kb(e, nx, -.4, p.giantT > 0 ? 900 : 520, p); this.hurt(e, p.giantT > 0 ? 34 : 8, p); } }
    if (sp < 290 || p.vx * nx + p.vy * ny < 60 || (e.ramT || 0) > this.t) return;
    if (e.isP) {
      // Two players colliding: the faster one lands the hit
      const ev = hyp(e.vx, e.vy); if (ev > hyp(p.vx, p.vy) * 1.05 && e.vx * -nx + e.vy * -ny > 0) return;
      if (e.shT > 0) { e.ramT = this.t + .4; this.block(e, nx, ny); p.vx = -nx * 650; p.vy = -ny * 650 - 160; this.status(p, 'stun', .7); this.fx('clang', (p.x + e.x) / 2, (p.y + e.y) / 2); return; }
      if (e.inv > 0 || e.ghostT > 0) return;
    }
    e.ramT = this.t + .22; p.lockT = 0;
    if (e.type === 'knight' && !e.pile && !p.megaT && e.st.frz <= 0 && e.st.stun <= 0 && Math.sign(p.x - e.x) === e.face && p.y > e.y - e.s * 1.1) {
      this.fx('clang', (p.x + e.x) / 2, (p.y + e.y) / 2); p.vx = -p.vx * .8; p.vy = -420; p.slings = Math.min(p.maxSlings, p.slings + 1); this.kb(e, nx, -.1, 260, p); return;
    }
    if (e.arm && e.type === 'urchin' && !p.megaT && p.shT <= 0 && e.st.frz <= 0) { this.fx('clang', (p.x + e.x) / 2, (p.y + e.y) / 2); this.hurtP(p, 11, e, { nx: -nx, ny: -ny - .2, kb: 760 }); this.kb(e, nx, ny, sp * .7, p); return; }
    let dmg = Math.min(sp, 2100) / 640 * 25;
    if (p.megaT > 0) dmg *= 1.2;
    if (p.smokeT > 0) { dmg *= 3; this.fx('text', e.x, e.y - e.s - 30, 'Sneak attack', '#d9c9ff'); }
    if (u.ram) dmg *= 1 + clamp((sp - 380) / 1000, 0, 1);
    if (p.giantT > 0) dmg *= 1.8;
    if (u.pocket && sp > 680) dmg *= 1.4;
    if (u.juggler && !e.isP && !e.grounded) { dmg *= 2; p.slings = p.maxSlings; }
    const above = p.y < e.y - e.s * .5 && p.vy > 170, below = p.y > e.y + e.s * .5 && p.vy < -170;
    if (above && u.stomp) { p.stompN++; dmg *= 2 * (u.stomp2 ? Math.min(32, 2 ** (p.stompN - 1)) : 1); }
    if (e.st.frz > 0 && u.shatter) { dmg *= 3; this.fx('shatter', e.x, e.y); for (let i = 0; i < 7; i++) this.shoot({ k: 'ice', x: e.x, y: e.y, vx: rand(-900, 900), vy: rand(-900, 300), r: 9, dmg: 13, src: p, life: .5 }); }
    if (u.exec && !e.isP && !e.boss && e.hp < e.maxhp * .3) dmg = Math.max(dmg, e.hp * 2);
    const mv = hyp(p.vx, p.vy), skew = u.skewer && p.megaT > 0 && !p.skew && !e.isP && !e.boss, pierce = u.drill || u.wrecker || skew || p.dashT > 0 || p.flyT > 0 || p.giantT > 0;
    this.fx('ram', (p.x + e.x) / 2, (p.y + e.y) / 2, nx, ny, sp);
    this.hurt(e, dmg, p, { nx, ny, kb: 560 + sp * .35 });
    if (!e.dead && !e.isP) {
      const [a, b] = norm(p.vx, p.vy);
      if (below && u.upper) { e.vy = -1700 / Math.sqrt(e.m); e.kbT = 1.4; e.slamX = 3; e.by = p; } else this.kb(e, a * .9 + nx * .3, b * .7 - .25, sp * 1.02, p);
      if (u.molten && mv > SONIC) this.status(e, 'burn', 4, p);
      if (u.acidblood) { this.status(e, 'acid', 4, p); }
      if (u.chill && !(e.st.frz > 0)) this.status(e, 'frz', 1.1, p);
    }
    if (skew && !e.dead) p.skew = e;
    if (u.cleave) for (const q of this.near(p.team, e.x, e.y, 120)) if (q !== e) { this.hurt(q, dmg * .5, p, { nx, ny }); if (!q.isP) this.kb(q, ...norm(q.x - p.x, q.y - p.y), sp * .6, p); }
    if (u.hitrun && p.dashT > 0) { const ex = e.x, ey = e.y; this.after(.35, () => this.blast(e.dead ? ex : e.x, e.dead ? ey : e.y, 160, 36, p)); }
    if (u.bloodmoon && p.hp < p.maxhp * .5) this.heal(p, 3);
    if (e.dead && u.vamp) this.heal(p, 6);
    if (u.volt && p.volt > .3) { this.chain(e.x, e.y, p, 30 * p.volt, 5); if (u.volt2 && p.volt >= 1) this.zone({ k: 'cloud', x: e.x, y: e.y - 120, r: 230, life: 4, src: p, dmg: 11 }); p.volt = 0; }
    if (p.dashT > 0 && u.dashreset && !p.dashHit) { p.dashHit = true; p.slings = Math.min(p.maxSlings, p.slings + 1); }
    p.slings = Math.min(p.maxSlings, p.slings + 1);
    if (e.type === 'frosty' && !e.dead) this.status(p, 'slow', 1.6);
    if (!pierce && !(e.dead && !e.isP)) {
      if (above) { p.vy = -(u.stomp ? 850 : 500); p.vx *= .6; } else { p.vx *= -.32; p.vy = Math.min(p.vy * -.3, -370); }
    } else if (e.dead && !pierce) { p.vx *= .9; p.vy *= .9; }
    if (!e.isP) p.inv = Math.max(p.inv, .18);
    this.lastH = e; this.trig(p, 'hit', e.x, e.y, ...norm(p.vx, p.vy));
  }

  // A skewered enemy is crushed between you and whatever you hit
  crash(p, sp) {
    const e = p.skew; if (!e) return; p.skew = null; if (e.dead) return;
    this.fx('ram', e.x, e.y, 0, -1, 1600); this.hurt(e, 40 + sp / 640 * 30, p, { boom: 1 }); this.blast(e.x, e.y, 130, 16, p);
  }

  // ---- enemies --------------------------------------------------------------------------
  addEnemy(type, x, y) {
    const d = ENEMY[type], k = 1 + (this.mode === 'survival' ? this.clock / 60 * .14 : this.mode === 'rush' ? (this.map.course || 0) * .06 : .2);
    const e = { el: 0, gd: 0, arm: 0, veil: 0, id: NID++, type, fam: d.fam, boss: d.boss || 0, x, y, vx: 0, vy: 0, s: d.s, m: d.m, hp: d.hp * k, maxhp: d.hp * k, dmg: d.dmg * (this.diff === 0 ? .7 : this.diff === 2 ? 1.25 : 1), team: -1, face: d.hide ? 0 : 1, st: { frz: 0, burn: 0, acid: 0, slow: 0, bub: 0, flo: 0, stun: 0, gold: 0 }, cd: rand(.6, 1.6), tele: 0, spawnT: .8, pile: 0, kbT: 0, flash: 0, dead: false, grounded: false, far: 0, by: null, slamX: 1, crash: 0, n: 0 };
    if (d.boss) e.spawnT = 1.6;
    this.enemies.push(e); this.foeC = null; this.fx('rise', x, y + d.s, d.hide ? 'p' : d.fam); return e;
  }
  targetOf(e) {
    let b = null, bd = 1e9;
    for (const q of this.foes(e.team)) { if (q.dead || q.ghostT > 0 || q.smokeT > 0 || q.digT > 0 || q.pile) continue; const d = hyp(q.x - e.x, q.y - e.y); if (d < bd) { bd = d; b = q; } }
    if (e.team === -1) for (const z of this.zones) if (z.taunt) { const d = hyp(z.x - e.x, z.y - e.y) * .4; if (d < 500 && d < bd) { bd = d; b = z; } }
    return b;
  }
  stepEnemy(e, d) {
    const st = e.st, D = ENEMY[e.type];
    if (e.flash > 0) e.flash -= d; if (e.porT > 0) e.porT -= d; if (e.kbT > 0) e.kbT -= d; if (e.padT > 0) e.padT -= d; if (e.ghostT > 0) e.ghostT -= d;
    for (const k in st) if (st[k] > 0) { st[k] -= d; if (k === 'flo' && st.flo <= 0) { e.vy = 900; e.kbT = 1; } }
    if (st.burn > 0) this.hurt(e, 13 * d, e.by, { dot: 1 }); if (st.acid > 0) this.hurt(e, 11 * d, e.by, { dot: 1 });
    if (e.dead) return;
    if (e.ttl && (e.ttl -= d) <= 0) { this.kill(e, null); return; } if (e.el) this.stepElite(e, d);
    if (e.spawnT > 0) { e.spawnT -= d; }
    if (st.slow > 0) d *= .5;
    if (e.tz) { d *= .22; e.tz = 0; }
    const ctl = !(st.frz > 0 || st.bub > 0 || st.stun > 0 || st.gold > 0 || st.flo > 0 || e.kbT > .25 || e.spawnT > 0), liq = this.at(e.x, e.y);
    if (e.pile) {
      if ((e.pile -= d) <= 0) { e.pile = 0; e.rose = 1; e.hp = e.maxhp * .6; e.spawnT = .3; this.fx('reform', e.x, e.y); }
      e.vx *= Math.exp(-3 * d);
    } else if (ctl) { this.think(e, d, D); if (e.dead || e.dig > 0) return; }
    else if (e.dig > 0) { e.dig = 0; e.face = 1; for (let i = 0; i < 24 && this.hits(e.x, e.y, e.s); i++) e.y -= 10; } // caught while underground
    const fly = D.fly && ctl && !e.pile;
    if (st.bub > 0) { e.vx *= Math.exp(-3 * d); e.vy = damp(e.vy, -120, 5, d); }
    else if (st.flo > 0) e.vy = Math.max(-1200, e.vy - 3600 * d);
    else if (!fly) e.vy += G * this.map.grav * d * (liq === WATER ? .2 : 1);
    if (liq === WATER) { e.vx *= Math.exp(-1.6 * d); e.vy *= Math.exp(-2 * d); }
    for (const w of this.map.winds) if (e.x > w.x && e.x < w.x + w.w && e.y > w.y && e.y < w.y + w.h) { e.vx += w.fx * d * .5; e.vy += w.fy * d * .7; }
    const v = hyp(e.vx, e.vy); if (v > 2600) { e.vx *= 2600 / v; e.vy *= 2600 / v; }
    e.grounded = false; e.blocked = 0; const gh = D.ghost && (ctl || this.hits(e.x, e.y, e.s));
    const slam = sp => {
      if (e.tossT > 0 && e.tossB && sp > 300) { e.tossB = 0; this.blast(e.x, e.y, 180, 40, e.by); }
      if (sp > 650 && (e.kbT > 0 || e.crash || st.flo > 0) && !e.boss) {
        const x = e.slamX || 1, by = e.by; e.slamX = 1;
        this.fx('land', e.x, e.y + e.s, sp); this.hurt(e, (sp - 450) / 1000 * 17 * x, by);
        if (by && by.up.bowling2) this.blast(e.x, e.y, 120, 20, by);
        if (e.crash) { const c = e.crash; e.crash = 0; this.blast(e.x, e.y, 170, c, by); }
      }
    };
    this.move(e, d, (t, dir, tx, ty) => { const sp = Math.abs(e.vx); e.blocked = dir; if (t === CRUMBLE && sp > 700) this.crumble(tx, ty); if (e.kbT > 0 && sp > 850) this.quake(tx * T + 24, ty * T + 24, 40, (sp - 550) / 14 * Math.min(2, e.s / 20)); slam(sp); e.vx = e.kbT > 0 ? -e.vx * .4 : 0; return false; },
      (t, dir, tx, ty) => { const sp = Math.abs(e.vy); slam(sp); if (dir > 0) { e.grounded = true; e.vy = e.kbT > 0 && sp > 500 ? -sp * .3 : 0; if (t === CRUMBLE && e.s > 30) this.crumble(tx, ty); const c = this.temps.get(ty * this.w + tx); if (c && c.frz && c.p.team !== e.team && !(st.frz > 0)) this.status(e, 'frz', 1.2, c.p); } else e.vy = 0; return false; }, gh);
    if (e.dead) return;
    if (e.grounded && (e.kbT > 0 || !ctl)) e.vx *= Math.exp(-(st.frz > 0 ? .8 : 4) * d);
    // Hazards kill enemies too: pushing them in is the best move
    const mul = e.by && e.by.up.trapm ? 4 : 1, by = e.by, tl = gh ? E : this.at(e.x, e.y + e.s * .6);
    if (e.y > this.ph + 80) { this.kill(e, by); return; }
    if (tl === LAVA) { this.fx('splash', e.x, e.y, LAVA, 500); if (e.boss) { this.hurt(e, 40 * mul, by); e.vy = -1300; } else this.kill(e, by); return; }
    if (tl === ACID) this.hurt(e, 38 * d * mul, by, { dot: 1 });
    if (!gh && (e.hzT || 0) < this.t) {
      let hz = 0, nx = 0, ny = -1;
      for (const [ox, oy] of [[0, e.s + 3], [0, -e.s - 3], [e.s + 3, 0], [-e.s - 3, 0]]) { const t = this.at(e.x + ox, e.y + oy); if (isSpike(t)) { hz = 32; nx = -Math.sign(ox); ny = oy ? -Math.sign(oy) : -.4; } }
      this.sawp.forEach(w => { if (hyp(e.x - w.x, e.y - w.y) < w.r + e.s * .8) { hz = 40; [nx, ny] = norm(e.x - w.x, e.y - w.y - 10); } });
      this.map.lasers.forEach((l, i) => { if (this.las[i] === 2 && segDist(e.x, e.y, l.x, l.y, l.x2, l.y2) < e.s) { hz = 26; nx = Math.sign(e.x - l.x) || 1; ny = -.5; } });
      if (hz) { e.hzT = this.t + .5; this.hurt(e, hz * mul, by, { boom: 1 }); if (!e.dead) { this.kb(e, nx, ny, 560); } }
    }
    if (e.dead) return;
    if (!(e.padT > 0) && !fly) for (const q of this.map.pads) if (Math.abs(e.x - q.x) < e.s + 18 && Math.abs(e.y - q.y) < e.s + 20) { e.padT = .5; if (q.dir === 'u') e.vy = -1350; else e.vx = q.dir === 'r' ? 1100 : -1100; this.fx('pad', q.x, q.y, q.dir); }
    if (!(e.porT > 0) && !e.boss && v > 300) for (const q of this.map.portals) { if (hyp(e.x - q.x, e.y - q.y) < e.s + 20) { this.warp(e, q.x2, q.y2, q.c); break; } if (hyp(e.x - q.x2, e.y - q.y2) < e.s + 20) { this.warp(e, q.x, q.y, q.c); break; } }
    // Bowling: knocked enemies hit others
    if (e.kbT > 0 && by && by.up.bowling && v > 450) for (const q of this.enemies) if (q !== e && !q.dead && q.team === e.team && Math.abs(q.x - e.x) < q.s + e.s && Math.abs(q.y - e.y) < q.s + e.s && !(q.bowT > this.t)) { q.bowT = this.t + .4; e.bowT = this.t + .4; this.hurt(q, v / 1000 * 24, by); this.kb(q, ...norm(e.vx, e.vy), v * .7, by); if (by.up.bowling2) this.blast(q.x, q.y, 120, 20, by); }
    // Thrown enemies (Living Ammo) are projectiles
    if (e.tossT > 0) { e.tossT -= d; if (v > 350) for (const q of this.enemies) if (q !== e && !q.dead && q.team === e.team && Math.abs(q.x - e.x) < q.s + e.s + 6 && Math.abs(q.y - e.y) < q.s + e.s + 6 && !(q.tossH > this.t)) { q.tossH = this.t + .4; this.hurt(q, 38, by); this.kb(q, ...norm(e.vx, e.vy), 900, by); this.fx('ram', q.x, q.y, 0, -1, 1100); if (e.tossB) { e.tossB = 0; this.blast(e.x, e.y, 180, 40, by); } } }
    // Touch damage
    if (ctl && !e.pile && this.t > (e.biteT || 0)) for (const q of this.foes(e.team)) if (!q.dead && Math.abs(q.x - e.x) < q.s + e.s - 3 && Math.abs(q.y - e.y) < q.s + e.s - 3) {
      if (q.isP && hyp(q.vx, q.vy) > 410 && !e.lunge && !(e.chg > 0)) continue;
      if (e.fam === 's' && !e.boss && !(e.chg > 0) && e.type !== 'knight' && !(e.type === 'roller' && Math.abs(e.vx) > 200)) continue;
      e.biteT = this.t + .9; const [nx, ny] = norm(q.x - e.x, q.y - e.y - 20);
      if (this.hurt(q, e.dmg, e.src || null, { nx, ny }) === 'block') { this.kb(e, -nx, -.3, 900, q); this.hurt(e, q.up.thorn ? 40 : 6, q); }
      else if ((e.type === 'frosty' || e.type === 'wraith' || e.el === 4) && q.isP) this.status(q, 'slow', 3);
      if (e.el === 5) e.hp = Math.min(e.maxhp, e.hp + e.maxhp * .25);
      break;
    }
  }
  think(e, d, D) {
    const q = this.targetOf(e); if (!q) { e.vx *= Math.exp(-6 * d); return; }
    const dx = q.x - e.x, dy = q.y - e.y, dist = hyp(dx, dy), dir = Math.sign(dx) || 1, foeShot = o => { const s = this.shoot(Object.assign({ x: e.x, y: e.y, dmg: e.dmg, team: e.team, src: e.src || null, life: 4 }, o)); if (s) s.own = e; return s; };
    if (e.type !== 'knight' || e.tele <= 0) e.face = dir;
    if (e.fearT > this.t) { // run away from whatever scared it
      const f = Math.sign(e.x - e.fearX) || 1; e.face = f; e.tele = 0; e.lunge = 0; e.vx = damp(e.vx, f * D.spd * 1.7, 6, d); if (D.fly) e.vy = damp(e.vy, -60, 3, d); else if (e.blocked && e.grounded) { e.vy = -760; e.grounded = false; } return;
    }
    if (e.hasteT > this.t) { D = { ...D, spd: D.spd * 1.6 }; d *= 1.15; if (chance(d * 7)) this.fx('spark', e.x, e.y + e.s, '#ffe45e', 1); }
    e.cd -= d;
    // Too far away for long: dig in and come up near the target
    e.far = dist > 1250 && !e.boss ? e.far + d : Math.max(0, e.far - d);
    if (e.far > 5 && this.mode !== 'rush') { const f = this.floorNear(q.x, q.y, 320, 800); if (f) { this.fx('rise', e.x, e.y + e.s, e.fam); e.x = f[0]; e.y = f[1] - e.s - 2; e.vx = e.vy = 0; e.spawnT = .8; e.far = 0; this.fx('rise', e.x, e.y + e.s, e.fam); return; } e.far = 0; }
    if (e.type === 'mage') {
      const hx = q.x - dir * 380, hy = q.y - 190; e.vx = damp(e.vx, clamp(hx - e.x, -1, 1) * 150, 2, d); e.vy = damp(e.vy, clamp(hy - e.y, -1, 1) * 130, 2, d);
      if (e.tele > 0) { if ((e.tele -= d) <= 0) for (let i = -1; i < 2; i++) { const a = Math.atan2(dy, dx) + i * .5; foeShot({ k: 'skull', vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 13, hom: 1.7, spd: 340, life: 4.5 }); } }
      else if (e.cd <= 0 && dist < 900) { e.cd = 4.2; if (chance(.45)) { const nx = q.x + pick([-1, 1]) * rand(300, 460), ny = q.y - rand(80, 260); if (!this.hits(nx, ny, e.s)) { this.fx('tele', e.x, e.y, '#d79bff'); e.x = nx; e.y = ny; this.fx('tele', nx, ny, '#d79bff'); } } e.tele = .7; }
      return;
    }
    if (e.type === 'colossus') {
      const hx = q.x - dir * 330, hy = q.y - 260; e.vx = damp(e.vx, clamp((hx - e.x) / 100, -1, 1) * 260, 1.6, d); e.vy = damp(e.vy, clamp((hy - e.y) / 100, -1, 1) * 200, 1.6, d);
      const rage = e.hp < e.maxhp * .5;
      if (rage && !e.n2) { e.n2 = 1; for (let i = 0; i < 4; i++) this.addEnemy('knight', e.x + (i - 1.5) * 90, e.y); this.fx('boom', e.x, e.y, 260, '#ffffff'); }
      if (e.tele > 0) {
        e.tele -= d;
        if (e.atk === 0) { if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = rage ? .06 : .09; e.sa = (e.sa || 0) + .42; for (const o of [0, Math.PI]) foeShot({ k: 'bone', vx: Math.cos(e.sa + o) * 430, vy: Math.sin(e.sa + o) * 430, r: 12, life: 3.4 }); } }
        else if (e.tele <= 0) { if (e.atk === 1) for (let i = 0; i < 14; i++) foeShot({ k: 'bone', vx: (i - 6.5) * 95, vy: -rand(700, 1000), g: 1300, r: 12 }); else for (let i = -2; i < 3; i++) { const a = Math.atan2(dy, dx) + i * .22; foeShot({ k: 'skull', vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 15, hom: 1, spd: 480 }); } }
      } else if (e.cd <= 0) { e.atk = randi(0, 2); e.tele = e.atk === 0 ? 2 : .8; e.cd = rage ? 1.6 : 2.6; }
      return;
    }
    const ai = FOE_AI[e.type], o = { q, dx, dy, dist, dir, D, shot: foeShot, danger: false };
    if (ai && D.fly) return ai(this, e, d, o);
    // Ground movement shared by the rest
    const ahead = this.at(e.x + dir * (e.s + 26), e.y + e.s + 14), low = this.at(e.x + dir * (e.s + 26), e.y + e.s + 66), front = this.at(e.x + dir * (e.s + 26), e.y + e.s - 8);
    const danger = isLiquid(ahead) && ahead !== WATER || isLiquid(low) && low !== WATER && !isSolid(ahead) || isSpike(ahead) || isSpike(front) || (this.map.openBottom && !isSolid(ahead) && ahead !== PLAT && this.ray(e.x + dir * (e.s + 26), e.y + e.s, 0, 1, 700) >= 700);
    const run = (sp, k = 6) => { if (e.grounded) e.vx = damp(e.vx, sp, k, d); else if (!e.lunge) e.vx = damp(e.vx, sp, 1.4, d); };
    const jump = v => { if (e.grounded) { e.vy = -v; e.grounded = false; } };
    if (e.grounded && e.lunge) { e.lunge = 0; if (e.type === 'brute' || e.boss) { this.fx('land', e.x, e.y + e.s, 1500); this.quake(e.x, e.y + e.s + 20, e.boss ? 130 : 70, e.boss ? 60 : 26); for (const t of this.near(e.team, e.x, e.y + e.s, e.boss ? 250 : 170)) if (t.y > e.y - 30) this.hurt(t, e.dmg * .8, null, { nx: Math.sign(t.x - e.x) || 1, ny: -1 }); if (e.boss) for (const s of [-1, 1]) foeShot({ k: 'wave', x: e.x + s * 60, y: e.y + e.s - 24, vx: s * 620, vy: 0, r: 24, life: 1.3 }); } }
    if (e.lunge) return;
    if (ai) { o.danger = danger; o.run = run; o.jump = jump; return ai(this, e, d, o); }
    if (e.tele > 0) {
      e.vx *= Math.exp(-9 * d); if ((e.tele -= d) > 0) return;
      const [nx, ny] = norm(dx, dy);
      if (e.fam === 'z') { const p = { walker: [560, 430], runner: [820, 520], brute: [900, 900], bloater: [380, 480], frosty: [560, 450], zking: [clamp(Math.abs(dx) * .9, 300, 1000), 1250] }[e.type]; e.vx = dir * p[0]; e.vy = -p[1] - clamp(-dy, 0, 300); e.lunge = 1; e.grounded = false; this.fx('lunge', e.x, e.y, e.boss); }
      else if (e.type === 'archer') { const tt = dist / 1050, sx = dx + (q.vx || 0) * tt * .35, sy = dy + (q.vy || 0) * tt * .2 - .5 * 500 * tt * tt; const [a, b] = norm(sx, sy); foeShot({ k: 'arrow', vx: a * 1050, vy: b * 1050, g: 500, r: 7 }); this.fx('shoot', e.x, e.y); }
      else if (e.type === 'bomber') { const tt = clamp(dist / 620, .5, 1.3); foeShot({ k: 'bomb', vx: dx / tt, vy: dy / tt - .5 * 1500 * tt, g: 1500, r: 13, ex: 115, bnc: 1, life: 2.1, dmg: e.dmg }); this.fx('shoot', e.x, e.y); }
      else if (e.type === 'knight') { e.vx = e.face * 760; this.fx('swing', e.x + e.face * 40, e.y, e.face); for (const t of this.near(e.team, e.x + e.face * 46, e.y, 46)) this.hurt(t, e.dmg, null, { nx: e.face, ny: -.5 }); }
      return;
    }
    if (e.type === 'zking') {
      run(dir * D.spd * (e.hp < e.maxhp * .5 ? 1.6 : 1));
      if (e.cd <= 0) { if (chance(.4) && this.enemies.length < 26) { e.cd = 3; for (let i = 0; i < 3; i++) { const f = this.floorNear(e.x, e.y, 80, 520); if (f) this.addEnemy(pick(['walker', 'runner']), f[0], f[1] - 24); } this.fx('lunge', e.x, e.y, 1); } else { e.cd = 2.6; e.tele = .6; } }
      return;
    }
    if (e.type === 'archer' || e.type === 'bomber') {
      const want = dist < 300 ? -dir : dist > 620 ? dir : 0;
      if (want && !(want === dir && danger)) run(want * D.spd); else run(0);
      if (e.blocked && want) jump(720);
      if (e.cd <= 0 && dist < 850 && this.ray(e.x, e.y, dx / dist, dy / dist, dist) >= dist - 30) { e.cd = e.type === 'archer' ? rand(1.9, 2.6) : rand(2.6, 3.4); e.tele = .55; }
      return;
    }
    // Melee
    if (danger) { run(0); if (e.cd <= 0 && dist < 700) { jump(760); e.vx = dir * 520; e.cd = 1.8; } } else run(dir * D.spd);
    if (e.blocked && e.grounded) jump(e.type === 'brute' ? 760 : 860);
    else if (dy < -110 && Math.abs(dx) < 240 && e.cd <= 0 && e.grounded) { jump(clamp(Math.sqrt(2 * G * this.map.grav * (-dy + 40)), 600, 1150)); e.cd = 1.4; }
    const reach = e.type === 'brute' ? 330 : e.type === 'runner' ? 230 : e.type === 'knight' ? 130 : 165;
    if (e.cd <= 0 && dist < reach && Math.abs(dy) < 130 && e.grounded) { e.tele = e.type === 'runner' ? .28 : e.type === 'brute' ? .65 : .42; e.cd = rand(1.4, 2.2); }
  }
  floorNear(x, y, a, b) {
    const f = this.map.floor; if (!f.length) return null;
    for (let i = 0; i < 40; i++) { const c = pick(f), d = hyp(c[0] - x, c[1] - y); if (d > a && d < b && isSolid(this.at(c[0], c[1] + 10))) return c; }
    return null;
  }

  // ---- projectiles ----------------------------------------------------------------------
  stepProj(p, d) {
    p.age += d; p.life -= d; if (p.f) p.f(this, p, d);
    if (p.tz) { d *= .22; p.tz = 0; }
    p.vy += p.g * d;
    if (p.hom) {
      const t = this.nearest(p.team, p.x, p.y, 1100); let v = hyp(p.vx, p.vy); if (p.spd) v = damp(v, p.spd, 4, d); else v = Math.min(1100, v + 700 * d);
      const [cx, cy] = norm(p.vx, p.vy);
      if (t && p.age > .15) { const [a, b] = norm(t.x - p.x, t.y - p.y), [e, f] = norm(cx + (a - cx) * Math.min(1, p.hom * d * 1.6), cy + (b - cy) * Math.min(1, p.hom * d * 1.6)); p.vx = e * v; p.vy = f * v; } else { p.vx = cx * v; p.vy = cy * v; }
    }
    if (p.ret && p.age > p.ret && p.src) {
      if (!p.back) { p.back = 1; p.hit = null; }
      const [a, b] = norm(p.src.x - p.x, p.src.y - p.y); p.vx = damp(p.vx, a * 1500, 6, d); p.vy = damp(p.vy, b * 1500, 6, d);
      if (p.age > p.ret + .15 && hyp(p.src.x - p.x, p.src.y - p.y) < 40) { p.life = 0; if (p.ride && !p.src.dead) { p.src.slings = Math.min(p.src.maxSlings, p.src.slings + 1); const a = p.src.abil.find(q => q.id === 'boomer'); if (a) a.cd *= .5; this.fx('ready', p.src.x, p.src.y, p.src.i); } return; }
    }
    if (p.roll) p.r = Math.min(p.r + Math.abs(p.vx) * d * .022, p.dmg > 30 ? 74 : 34);
    const n = Math.ceil(hyp(p.vx, p.vy) * d / 16) || 1;
    for (let i = 0; i < n && p.life > 0; i++) {
      p.x += p.vx * d / n; p.y += p.vy * d / n;
      if (p.roll) {
        const f = p.y + p.r * .9, tl = this.at(p.x, f); if (p.vy > 0 && (isSolid(tl) || tl === PLAT && Math.abs(f % T) < 20)) { p.y = Math.floor(f / T) * T - p.r * .9; p.vy = p.vy > 300 ? -p.vy * .3 : 0; }
        const dir = Math.sign(p.vx) || 1; if (this.solidPt(p.x + dir * p.r * .8, p.y - 4)) { p.x -= p.vx * d / n; p.vx = -p.vx; p.hit = null; this.fx('ice', p.x + dir * p.r, p.y, 20); }
        if (tl === LAVA) p.life = 0;
      }
      const through = p.roll || p.ghost && (p.ghost === 1 || p.y < p.ghost - 30);
      if (!through && this.solidPt(p.x, p.y)) {
        const bx = p.x - p.vx * d / n, by = p.y - p.vy * d / n;
        if (p.hk) { this.fx('spark', p.x, p.y, '#dfe9ff', 10); const s = p.src; if (!s.dead) { const [a, b] = norm(p.x - s.x, p.y - s.y), v = p.chain ? 1900 : 1000; s.vx = a * v; s.vy = b * v - 120; s.slings = s.maxSlings; if (p.chain) s.megaT = .5; } p.life = 0; break; }
        if (p.bnc > 0) {
          p.bnc--; if (this.solidPt(p.x, by)) p.vx *= p.k === 'bomb' ? -.5 : -1; else p.vy *= p.k === 'bomb' ? -.5 : -1; p.x = bx; p.y = by; p.hit = null; this.fx('spark', p.x, p.y, '#ffffff', 3);
          if (p.spb > 0) { p.spb--; this.shoot({ ...p, id: NID++, hit: null, vx: p.vx * .6 - p.vy * .6, vy: p.vy * .6 + p.vx * .6 }); }
          if (p.hop && p.vy < 0) { const t = this.nearest(p.team, p.x, p.y, 700); p.vx = (t ? Math.sign(t.x - p.x) || 1 : Math.sign(p.vx) || 1) * rand(300, 680); p.vy = -rand(460, 880); }
        } else { this.popProj(p, null); break; }
      }
      for (const e of this.foesP(p.team)) {
        if (e.dead || e === p.own || !e.isP && e.ghostT > 0 || Math.abs(e.x - p.x) > e.s + p.r || Math.abs(e.y - p.y) > e.s + p.r || (p.hit && p.hit.includes(e.id))) continue;
        if (e.isP && (e.ghostT > 0 || (e.inv > 0 && e.shT <= 0))) continue;
        const [nx, ny] = norm(p.vx, p.vy);
        (p.hit = p.hit || []).push(e.id);
        if (p.team === -1 && e.isP && p.k === 'bomb' && hyp(e.vx, e.vy) > 450 && e.shT <= 0) { p.team = e.team; p.src = e; p.own = null; p.vx = e.vx * 1.1; p.vy = e.vy * 1.1 - 200; p.life = 1.4; p.dmg *= 2.2; this.fx('clang', p.x, p.y); break; }
        const res = this.hurt(e, p.dmg, p.src, { nx, ny, kb: p.team === -1 ? 420 : 380, inv: p.team === -1 ? .5 : .3 });
        if (res === 'block') {
          if (e.up.mirrorsh) { const v = hyp(p.vx, p.vy), t = p.own && !p.own.dead ? p.own : this.nearest(e.team, p.x, p.y, 1200), [a, b] = t ? norm(t.x - p.x, t.y - p.y) : [-nx, -ny]; for (let j = e.up.prism ? -2 : 0; j <= (e.up.prism ? 2 : 0); j++) { const c = Math.cos(j * .2), s = Math.sin(j * .2); this.shoot({ ...p, id: NID++, team: e.team, src: e, own: null, hit: null, g: 0, hom: 0, life: 2, dmg: p.dmg * 2, vx: (a * c - b * s) * v * 1.3, vy: (a * s + b * c) * v * 1.3 }); } }
          p.life = 0; break;
        }
        if (p.oh && !e.prop) p.oh(this, p, e);
        if (p.hk) { const s = p.src, [a, b] = norm(s.x - e.x, s.y - e.y); if (e.isP) { e.vx = a * 1100; e.vy = b * 1100 - 150; } else { e.vx = a * 1500 / Math.sqrt(e.m); e.vy = b * 1500 / Math.sqrt(e.m) - 200; e.kbT = .8; e.by = s; } if (p.slam) this.after(.22, () => this.blast(e.x, e.y, 140, 32, s)); p.life = 0; break; }
        if (p.burn) this.status(e, 'burn', p.burn, p.src);
        if (p.frz) this.status(e, 'frz', p.frz, p.src);
        if (p.roll && !e.isP && !e.dead) { this.kb(e, Math.sign(p.vx), -.4, 700, p.src); continue; }
        if (!e.isP && !e.dead) this.kb(e, nx, ny * .5, p.k === 'boomer' ? 380 : 170, p.src);
        if (e.dead && p.haunt && p.src) for (let j = 0; j < p.haunt; j++) this.shoot({ k: 'wisp', x: e.x, y: e.y, vx: rand(-300, 300), vy: -350, r: 12, dmg: p.dmg, hom: 5, spd: 560, prc: 4, src: p.src, life: 4, haunt: 2, ghost: 1 });
        if (p.prc-- <= 0) { this.popProj(p, e); break; }
      }
    }
    if (p.life <= 0 && !p.done && (p.k === 'bomb' || p.k === 'missile' && p.team === -1 || p.oe || p.ex && p.k.startsWith('h:'))) this.popProj(p, null);
    if (p.life <= 0 && !p.done && p.roll) { p.done = 1; this.fx('shatter', p.x, p.y); if (p.nova && p.src) EFFECTS.frost.f(this, p.src, p.x, p.y, 0, -1, 1.4, false); }
    if (p.y > this.ph + 300 || p.x < -300 || p.x > this.pw + 300) p.life = 0;
  }
  popProj(p, e) {
    if (p.done) return; p.done = 1; p.life = 0;
    if (p.oe) p.oe(this, p, e);
    if (p.ex) this.blast(p.x, p.y, p.ex, p.k === 'bomb' || p.k === 'meteor' ? p.dmg : p.dmg * .5, p.src, { team: p.team, burn: p.burn, c: p.k === 'meteor' ? '#ff8a3d' : null, wreck: p.wr || (p.team === -1 ? 1.6 : 1) });
    else this.fx('spark', p.x, p.y, { ice: '#bff4ff', star: '#ffe08a', glob: '#c8ff5e', arrow: '#e8e2d0', skull: '#d79bff', bone: '#ffffff', rock: '#c9b8a0', web: '#ffffff', flame: '#ff8a3d', orb: '#c06bff' }[p.k] || '#ffffff', 5);
    if (p.bees) { this.fx('pop', p.x, p.y); for (let i = 0; i < p.bees; i++) { const a = rand(TAU); this.shoot({ k: 'bee', x: p.x - Math.sign(p.vx) * 14, y: p.y - 14, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420 - 160, r: 8, dmg: 6, hom: 8, spd: 560, prc: 4, bnc: 9, src: p.src, life: p.queen ? 7 : 3.6 }); } if (p.honey) this.zone({ k: 'honey', x: p.x, y: p.y - 12, r: 105, life: 6, src: p.src, dmg: 5 }); }
    if (p.pool) this.zone({ k: 'acid', x: p.x, y: p.y - 6, r: 46, life: 3, src: p.src, dmg: p.pool, vol: p.vol, fall: 1 });
    if (p.spl) for (let i = 0; i < p.spl; i++) { const a = rand(TAU); this.shoot({ k: 'missile', x: p.x - Math.sign(p.vx) * 14, y: p.y - 20, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 6, dmg: p.dmg * .55, ex: 45, hom: 8, src: p.src, life: 1.6 }); }
  }

  // ---- zones: everything that lingers -----------------------------------------------------
  stepZone(z, d) {
    z.age += d; z.life -= d; z.tk -= d;
    const s = z.src, foes = () => this.near(z.team, z.x, z.y, z.r), hit = (e, m = 1) => this.hurt(e, z.dmg * m, s, { nx: Math.sign(e.x - z.x) || 1, ny: -.6, inv: .35, kb: 360 });
    if (z.follow === 1 && s) { z.x = s.x; z.y = s.y; if (s.dead) z.life = 0; }
    if (z.fall && !z.stuck) { z.vy += 1500 * d; const b = z.k === 'fire' || z.k === 'acid' ? 12 : z.k === 'pad' ? 14 : z.r; if (this.solidPt(z.x, z.y + b) || this.at(z.x, z.y + b) === PLAT && z.vy > 0) { z.vy = 0; z.y = Math.floor((z.y + b) / T) * T - b; } else { z.y += z.vy * d; if (z.y > this.ph + 100) z.life = 0; } }
    switch (z.k) {
      case 'gad': stepGad(this, z, d); break;
      case 'sight': if (z.own.dead || z.own.pile || z.own.tele <= 0 || z.own.st.stun > 0 || z.own.st.frz > 0) z.life = 0; break;
      case 'hole':
        z.x += z.vx * d; z.y += z.vy * d; z.vx *= Math.exp(-3 * d); z.vy *= Math.exp(-3 * d); if (this.solidPt(z.x + Math.sign(z.vx) * 30, z.y)) z.vx = 0; if (this.solidPt(z.x, z.y + Math.sign(z.vy) * 30)) z.vy = 0;
        if (z.seek) { const t = this.nearest(z.team, z.x, z.y, 900); if (t) { const [a, b] = norm(t.x - z.x, t.y - z.y); z.vx += a * 900 * d; z.vy += b * 900 * d; } }
        for (const e of foes()) { const [a, b] = norm(z.x - e.x, z.y - e.y), f = (e.isP ? 1500 : 5200 / Math.max(1, e.m)) * d; if (e.isP && p_safe(e)) continue; e.vx += a * f; e.vy += b * f; if (!e.isP) { e.kbT = Math.max(e.kbT, .3); e.by = s; e.vx *= Math.exp(-3 * d); e.vy *= Math.exp(-3 * d); } if (hyp(e.x - z.x, e.y - z.y) < 80) this.hurt(e, z.dmg * 3 * d, s, { dot: 1 }); }
        for (const p of this.projs) if (p.team !== z.team && hyp(p.x - z.x, p.y - z.y) < z.r) { const [a, b] = norm(z.x - p.x, z.y - p.y); p.vx += a * 5000 * d; p.vy += b * 5000 * d; if (hyp(p.x - z.x, p.y - z.y) < 40) p.life = 0; }
        if (z.life <= 0) { if (z.nova) this.blast(z.x, z.y, z.r * 1.1, z.nova, s, { c: '#c9a2ff' }); else this.fx('ring', z.x, z.y, 120, '#c9a2ff'); } break;
      case 'fire': if (z.tk <= 0) { z.tk = .25; for (const e of foes()) { this.hurt(e, z.dmg * .3, s, { dot: 1 }); this.status(e, 'burn', 1.4, s); } if (z.blue && s && hyp(s.x - z.x, s.y - z.y) < z.r + s.s) this.heal(s, 1); } break;
      case 'slip': if (z.tk <= 0) { z.tk = .3; for (const e of foes()) this.hurt(e, z.dmg * .3, s, { dot: 1 }); } break;
      case 'acid': if (z.tk <= 0) { z.tk = .25; for (const e of z.team === -9 ? this.enemies.concat(this.players).filter(e => !e.dead && hyp(e.x - z.x, e.y - z.y) < z.r + e.s) : foes()) { if (e.isP && e.up.acidblood) continue; this.hurt(e, z.dmg * .3, s, { dot: 1 }); this.status(e, 'acid', 1.2, s); if (z.vol) e.vol = 1; } } break;
      case 'halo': z.a += 7 * d; for (let i = 0; i < z.n; i++) { const a = z.a + i / z.n * TAU, x = z.x + Math.cos(a) * z.r, y = z.y + Math.sin(a) * z.r; for (const e of this.foes(z.team)) if (!e.dead && Math.abs(e.x - x) < e.s + 18 && Math.abs(e.y - y) < e.s + 18 && !(e.haT > this.t)) { e.haT = this.t + .3; hit(e); if (!e.isP) this.kb(e, ...norm(e.x - z.x, e.y - z.y), 420, s); } if (z.life <= 0 && z.rel) this.shoot({ k: 'disc', x, y, vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100, r: 15, dmg: z.dmg, bnc: 5, prc: 9, src: s, life: 2.5 }); } break;
      case 'cloud': if (z.tk <= 0) { z.tk = .55; const t = this.nearest(z.team, z.x, z.y, z.r + 120); if (t) { this.fx('zap', z.x, z.y, t.x, t.y); this.hurt(t, z.dmg, s, { inv: .2, kb: 150 }); } } break;
      case 'clone': {
        if (z.hunt && z.tk <= 0) { z.tk = .75; const t = this.nearest(z.team, z.x, z.y, 750); if (t) { const [a, b] = norm(t.x - z.x, t.y - z.y - 40); z.vx = a * 1300; z.vy = b * 1300; this.fx('sling', z.x, z.y, a, b, 0); } }
        if (z.ent && s) { if (s.dead) z.life = 0; if (hyp(z.x - s.x, z.y - s.y) > 1100) { z.x = s.x; z.y = s.y; } z.life = Math.max(z.life, 1); }
        z.vy += G * d; z.s = z.r; this.move(z, d, () => { z.vx *= -.8; }, (t, dir) => { z.vy *= dir > 0 ? -.2 : -.5; if (Math.abs(z.vy) < 60) z.vy = 0; z.vx *= .9; });
        const v = hyp(z.vx, z.vy);
        if (v > 420) for (const e of foes()) if (!((e.clT || 0) > this.t)) { e.clT = this.t + .25; this.hurt(e, z.dmg * clamp(v / 1200, .5, 1.6), s, { nx: Math.sign(z.vx) || 1, ny: -.4 }); if (!e.isP) this.kb(e, ...norm(z.vx, z.vy), v * .5, s); this.fx('ram', e.x, e.y, 0, -1, v * .6); }
        if (z.y > this.ph + 100) z.life = 0;
        if (z.life <= 0) { if (z.boom) this.blast(z.x, z.y, 160, z.boom, s); else this.fx('tele', z.x, z.y, '#bfe6ff'); } break;
      }
      case 'turret': {
        if (z.follow === 2 && s) { const a = z.age * 1.8 + (z.off || 0); z.x = damp(z.x, s.x + Math.cos(a) * 80, 7, d); z.y = damp(z.y, s.y - 40 + Math.sin(a) * 46, 7, d); }
        const t = this.nearest(z.team, z.x, z.y, 720); if (t) z.a = Math.atan2(t.y - z.y, t.x - z.x);
        if (t && z.tk <= 0) { z.tk = z.rate; this.shoot({ k: 'bullet', x: z.x, y: z.y, vx: Math.cos(z.a) * 1500, vy: Math.sin(z.a) * 1500, r: 6, dmg: z.dmg, prc: z.prc || 0, src: s, life: .8 }); this.fx('pew', z.x, z.y); }
        if (z.off !== undefined && s && s.up.minelayer && (z.mT = (z.mT ?? rand(.6, 1.6)) - d) <= 0) { z.mT = 2.4; this.zone({ k: 'mine', x: z.x, y: z.y, vx: rand(-60, 60), vy: 0, r: 12, life: 10, src: s, dmg: 24 }); }
        if (z.life <= 0 && z.kami) this.shoot({ k: 'missile', x: z.x, y: z.y, vx: Math.cos(z.a) * 700, vy: Math.sin(z.a) * 700, r: 11, dmg: 34, ex: 130, hom: 10, src: s, life: 2.5 }); break;
      }
      case 'time': for (const e of this.foes(z.team)) if (hyp(e.x - z.x, e.y - z.y) < z.r) { if (e.isP) this.status(e, 'slow', .3); else e.tz = 1; } for (const p of this.projs) if (p.team !== z.team && hyp(p.x - z.x, p.y - z.y) < z.r) { if (z.flip && s) { p.team = z.team; p.src = s; p.own = null; p.hit = null; p.vx *= -1.4; p.vy *= -1.4; p.life = 2; this.fx('spark', p.x, p.y, '#ffd166', 6); } else p.tz = 1; } break;
      case 'repel':
        for (const e of foes()) { const [a, b] = norm(e.x - z.x, e.y - z.y); e.vx += a * 5200 * d / (e.isP ? 2 : e.m); e.vy += b * 3400 * d / (e.isP ? 2 : e.m); if (!e.isP) { e.kbT = Math.max(e.kbT, .3); e.by = s; } }
        for (const p of this.projs) if (p.team !== z.team && hyp(p.x - z.x, p.y - z.y) < z.r) { const [a, b] = norm(p.x - z.x, p.y - z.y); if (z.flip && s) { const v = hyp(p.vx, p.vy) * 1.3; p.team = z.team; p.src = s; p.own = null; p.hit = null; p.vx = a * v; p.vy = b * v; p.life = 2; p.dmg *= 2; } else { p.vx += a * 9000 * d; p.vy += b * 9000 * d; } }
        if (z.life <= 0 && z.pull && s) { for (const e of this.near(z.team, z.x, z.y, 520)) { const [a, b] = norm(z.x - e.x, z.y - e.y); e.vx = a * 1500; e.vy = b * 1500; if (!e.isP) e.kbT = .6; } const zx = z.x, zy = z.y; this.after(.3, () => this.blast(zx, zy, 280, 55, s, { c: '#9fd0ff' })); } break;
      case 'gate':
        for (const e of this.enemies.concat(this.players)) {
          if (e.dead || e.porT > 0 || e.boss) continue;
          const a = hyp(e.x - z.x, e.y - z.y) < e.s + 24, b = hyp(e.x - z.x2, e.y - z.y2) < e.s + 24;
          if (z.suck && e.team !== z.team) for (const [x, y] of [[z.x, z.y], [z.x2, z.y2]]) if (hyp(e.x - x, e.y - y) < 260) { const [m, n] = norm(x - e.x, y - e.y); e.vx += m * 3200 * d; e.vy += n * 3200 * d; }
          if (a || b) { this.warp(e, a ? z.x2 : z.x, a ? z.y2 : z.y, '#ffd166'); if (z.fast) { e.vx *= 2; e.vy *= 2; } if (z.suck && e.team !== z.team) this.hurt(e, 30, s); }
        } break;
      case 'pad': for (const e of this.players) if (!e.dead && e.padT <= 0 && Math.abs(e.x - z.x) < e.s + 24 && Math.abs(e.y - z.y) < e.s + 18 && (e.team === z.team || e.vy > 0)) { this.usePad(e, z, 'u', 1850); if (z.burst) this.blast(z.x, z.y, 170, 30, s); } for (const e of this.enemies) if (!e.dead && !(e.padT > 0) && Math.abs(e.x - z.x) < e.s + 24 && Math.abs(e.y - z.y) < e.s + 18) { e.padT = .6; e.vy = -1700 / Math.sqrt(e.m); e.vx = rand(-400, 400); e.kbT = 1.3; e.by = s; e.slamX = 2; this.fx('pad', z.x, z.y, 'u'); if (z.burst) this.blast(z.x, z.y, 170, 30, s); } break;
      case 'mine':
        if (!z.stuck || z.home) {
          if (z.home) { const t = this.nearest(z.team, z.x, z.y, 620); if (t) z.vx = damp(z.vx, Math.sign(t.x - z.x) * 330, 5, d); }
          z.vy += 1500 * d; const nx = z.x + z.vx * d, ny = z.y + z.vy * d; if (this.solidPt(nx, z.y - 4)) { z.vx = 0; if (!z.home) { z.stuck = 1; } else z.vy = -300; } else z.x = nx; if (this.solidPt(z.x, ny + 10)) { z.vy = 0; if (!z.home) z.stuck = 1; } else z.y = ny;
        }
        if (z.age > .35 && this.near(z.team, z.x, z.y, 46).length) { z.life = 0; this.blast(z.x, z.y, 150, z.dmg, s, { frz: z.frost ? 2 : 0 }); } break;
      case 'ball': {
        // A heavy ball on a chain, swung by your own movement
        if (!s || s.dead) { z.life = 0; break; }
        const L = 125; z.vy += 900 * d; z.a += 5 * d; z.vx += Math.cos(z.a) * 2600 * d; z.vy += Math.sin(z.a) * 2600 * d; z.bx += z.vx * d; z.by += z.vy * d;
        let dx = z.bx - s.x, dy = z.by - s.y, l = hyp(dx, dy); if (l > L) { z.bx = s.x + dx / l * L; z.by = s.y + dy / l * L; const o = (z.vx * dx + z.vy * dy) / l; if (o > 0) { z.vx -= dx / l * o; z.vy -= dy / l * o; } }
        z.vx *= Math.exp(-.6 * d); z.vy *= Math.exp(-.6 * d); z.x = z.bx; z.y = z.by; z.x2 = s.x; z.y2 = s.y;
        for (const e of foes()) if (!(e.baT > this.t)) { e.baT = this.t + .35; hit(e); if (z.burn) this.status(e, 'burn', 3, s); if (!e.isP) this.kb(e, ...norm(e.x - s.x, e.y - s.y), 1050, s); this.fx('ram', e.x, e.y, 0, -1, 900); }
        if (z.life <= 0 && z.rel) { const t = this.nearest(z.team, z.x, z.y, 1100), [a, b] = t ? norm(t.x - z.x, t.y - z.y) : norm(z.vx, z.vy); this.shoot({ k: 'ball', x: z.x, y: z.y, vx: a * 1700, vy: b * 1700, r: 28, dmg: 40, ex: 170, src: s, life: 1.5 }); } break;
      }
      case 'spike':
        if (z.tk <= 0) { z.tk = z.n ? .7 : 9; this.fx('spark', z.x, z.y - 40, '#bff4ff', 8); for (const e of this.foes(z.team)) if (!e.dead && Math.abs(e.x - z.x) < z.r + e.s && e.y > z.y - 120 && e.y - e.s < z.y + 12) { hit(e); if (!e.isP) { this.kb(e, rand(-.3, .3), -1, 900, s); e.slamX = 2; } } } break;
      case 'wheel':
        z.a += 2.8 * d; if (z.tk <= 0) { z.tk = .1; for (const e of foes()) for (let i = 0; i < z.n; i++) { const a = z.a + i / z.n * TAU; if (segDist(e.x, e.y, z.x, z.y, z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r) < e.s + 12) { this.hurt(e, z.dmg, s, { dot: 1 }); if (z.burn) this.status(e, 'burn', 2, s); break; } } } break;
      case 'link': {
        const l = z.chain.l.filter(e => !e.dead && e.link === z.chain); if (l.length < 2) z.life = Math.min(z.life, .1);
        if (z.tk <= 0) { z.tk = .22; l.forEach((e, i) => { const q = l[(i + 1) % l.length]; if (q !== e) this.fx('tie', e.x, e.y, q.x, q.y, '#ff8ad6'); }); } break;
      }
      case 'laser': {
        const l = this.foes(z.team).filter(e => !e.dead && !(e.ghostT > 0)).sort((a, b) => Math.abs(a.x - z.x) - Math.abs(b.x - z.x)), t = l[Math.min(z.n, l.length - 1)];
        z.vx = damp(z.vx, t ? clamp((t.x - z.x) * 5, -560, 560) : 0, 5, d); z.x = clamp(z.x + z.vx * d, 60, this.pw - 60); if (s) z.y = s.y;
        if (z.age > .35) for (const e of l) if (Math.abs(e.x - z.x) < z.r + e.s * .7 && Math.abs(e.y - z.y) < 1000) { if (e.isP) hit(e, .2); else { this.hurt(e, z.dmg * d, s, { dot: 1 }); if (z.burn) this.status(e, 'burn', 2, s); if (e.pile) this.kill(e, s); } } break;
      }
      case 'crush': {
        for (const e of foes()) { const [a, b] = norm(z.x - e.x, z.y - e.y), q = Math.min(1500, hyp(z.x - e.x, z.y - e.y) * 6) / (e.boss ? 8 : 1); if (e.isP) { if (!p_safe(e)) { e.vx += a * 2600 * d; e.vy += b * 2600 * d; } continue; } e.vx = damp(e.vx, a * q, 9, d); e.vy = damp(e.vy, b * q, 9, d); e.kbT = .4; e.by = s; }
        if (z.eat) for (const p of this.projs) if (p.team !== z.team && hyp(p.x - z.x, p.y - z.y) < z.r) p.life = 0;
        if (z.life <= 0) { this.blast(z.x, z.y, 190, z.dmg, s, { c: '#c9a2ff' }); if (z.n > 0) { const { x, y, r, dmg, eat } = z; this.after(.45, () => this.zone({ k: 'crush', x, y, r, life: .7, src: s, dmg, n: 0, eat })); } } break;
      }
      case 'spin':
        z.a += 16 * d;
        for (const p of this.projs) if (p.team !== z.team && s && hyp(p.x - z.x, p.y - z.y) < z.r + 14) { const v = Math.max(700, hyp(p.vx, p.vy) * 1.2), [a, b] = norm(p.x - z.x, p.y - z.y); p.team = z.team; p.src = s; p.own = null; p.hit = null; p.vx = a * v; p.vy = b * v; p.dmg *= 2; p.life = 2; this.fx('clang', p.x, p.y); }
        if (z.pull) for (const e of this.near(z.team, z.x, z.y, 330)) if (!e.isP && !e.boss) { const [a, b] = norm(z.x - e.x, z.y - e.y); e.vx += a * 3600 * d; e.vy += b * 3600 * d; e.kbT = Math.max(e.kbT, .2); e.by = s; }
        if (z.tk <= 0) { z.tk = .16; for (const e of foes()) { hit(e); if (!e.isP && !z.pull) this.kb(e, ...norm(e.x - z.x, e.y - z.y), 520, s); } }
        if (z.life <= 0 && z.rel) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.shoot({ k: 'star', x: z.x, y: z.y, vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, r: 10, dmg: 15, prc: 2, src: s, life: .9 }); } break;
      case 'leech':
        if (z.tk <= 0 && s) { z.tk = .2; foes().sort((a, b) => hyp(a.x - z.x, a.y - z.y) - hyp(b.x - z.x, b.y - z.y)).slice(0, z.all ? 12 : 3).forEach(e => { this.fx('tie', z.x, z.y, e.x, e.y, '#ff4d6d'); this.hurt(e, z.dmg, s, { dot: 1 }); if (z.all) this.status(e, 'slow', .6, s); this.heal(s, .9, z.bar ? 60 : 0); }); } break;
      case 'saw': {
        z.vy += 1700 * d; const dir = Math.sign(z.vx) || 1, r = z.r; if (this.solidPt(z.x + dir * r, z.y - 6)) { z.vx = -z.vx; this.fx('spark', z.x + dir * r, z.y, '#ffe08a', 6); } else z.x += z.vx * d;
        const f = z.y + z.vy * d + r, tl = this.at(z.x, f); if (z.vy > 0 && (isSolid(tl) || tl === PLAT && z.y + r <= Math.floor(f / T) * T + 8)) { z.y = Math.floor(f / T) * T - r; z.vy = 0; } else if (z.vy < 0 && this.solidPt(z.x, z.y - r)) z.vy = 0; else z.y += z.vy * d;
        if (z.y > this.ph + 100) z.life = 0;
        for (const e of foes()) if (!(e.sawT > this.t)) { e.sawT = this.t + .35; hit(e); if (!e.isP) this.kb(e, dir, -.6, 520, s); if (z.grow && z.r < 62) { z.r *= 1.12; z.dmg *= 1.1; } } break;
      }
      case 'potato': {
        let t = z.tgt; if (t.dead || t.team === z.team) { t = this.nearest(z.team, z.x, z.y, 560); if (t && z.life > 0) { this.fx('tie', z.x, z.y, t.x, t.y, '#ff9a3d'); this.fx('pop', t.x, t.y); z.tgt = t; z.dmg *= 1.35; z.n++; z.life = Math.max(z.life, .9); } else z.life = 0; }
        if (t) { z.x = t.x; z.y = t.y - t.s - 16; }
        if (z.life <= 0) { this.blast(z.x, z.y + 20, 190, z.dmg, s, { c: '#ff9a3d' }); if (z.pass > 0) { const { x, y, dmg, tgt } = z, q = this.nearest(z.team, x, y, 600, tgt); if (q) { this.fx('tie', x, y, q.x, q.y, '#ff9a3d'); this.after(.05, () => this.zone({ k: 'potato', x: q.x, y: q.y, r: 15, life: 1.4, src: s, dmg, tgt: q, pass: 0 })); } } } break;
      }
      case 'yoyo': {
        if (!s || s.dead) { z.life = 0; break; } z.a += 24 * d; z.x2 = s.x; z.y2 = s.y; const home = z.life < .35, gx = home ? s.x : z.tx, gy = home ? s.y : z.ty; z.x = damp(z.x, gx, 13, d); z.y = damp(z.y, gy, 13, d);
        if (z.big) for (const e of this.near(z.team, z.x, z.y, 240)) if (!e.isP && !e.boss) { const [a, b] = norm(z.x - e.x, z.y - e.y); e.vx += a * 4200 * d; e.vy += b * 4200 * d; e.kbT = Math.max(e.kbT, .2); e.by = s; }
        if (z.tk <= 0) { z.tk = .12; for (const e of foes()) { hit(e); if (!e.isP) { e.vx *= .4; e.vy *= .4; e.kbT = Math.max(e.kbT, .15); this.fx('spark', e.x, e.y, '#ffe08a', 3); } } } break;
      }
      case 'shark': {
        if (!z.n) {
          const t = this.nearest(z.team, z.x, z.y, 1500); z.vy = 0; if (!t) { z.vx *= Math.exp(-4 * d); break; } const fy = t.y + this.ray(t.x, t.y, 0, 1, 1000);
          z.y = damp(z.y, fy, 9, d); z.vx = damp(z.vx, clamp((t.x - z.x) * 5, -680, 680), 7, d); z.x += z.vx * d; if (chance(d * 16)) this.fx('spark', z.x, z.y, '#d8c4b0', 2);
          if (z.tk <= 0 && Math.abs(t.x - z.x) < 48 && Math.abs(z.y - fy) < 50) { z.n = 1; z.y2 = fy; z.vy = -clamp(Math.sqrt(2 * G * (fy - t.y + 80)), 640, 1750); z.vx = (t.vx || 0) * .4; this.fx('break', z.x, z.y); }
        } else {
          z.vy += G * d; z.x += z.vx * d; z.y += z.vy * d; for (const e of foes()) if (!(e.shkT > this.t)) { e.shkT = this.t + .6; hit(e); if (!e.isP) this.kb(e, 0, -1, 520, s); if (z.eat) this.heal(s, 6); this.fx('ram', e.x, e.y, 0, -1, 800); }
          if (z.vy > 0 && z.y >= z.y2) { z.n = 0; z.tk = .4; z.y = z.y2; z.vy = 0; this.fx('break', z.x, z.y); }
        } break;
      }
      case 'piano': {
        z.vy = Math.min(1700, z.vy + 2400 * d); z.y += z.vy * d; if (z.tgt && !z.tgt.dead && z.y < z.tgt.y - 90) { z.x = damp(z.x, z.tgt.x, 9, d); z.y2 = z.tgt.y; }
        for (const e of this.foes(z.team)) if (!e.dead && !(e.piaT > this.t) && Math.abs(e.x - z.x) < 60 + e.s * .7 && Math.abs(e.y - z.y) < 44 + e.s) { e.piaT = this.t + 1; this.hurt(e, z.dmg, s, { nx: 0, ny: 1, boom: 1, kb: 700 }); if (!e.isP && !e.dead) { e.vy = 900; e.kbT = .8; e.by = s; } }
        if (z.y > z.y2 - 30 && this.solidPt(z.x, z.y + 46) || z.y > this.ph + 80) { z.life = 0; this.blast(z.x, z.y, 190, 26, s, { c: '#e8e4ff' }); this.fx('land', z.x, z.y + 40, 1700); if (z.notes) for (let i = 0; i < 8; i++) { const a = -Math.PI * (i + .5) / 8; this.shoot({ k: 'note', x: z.x, y: z.y - 20, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, r: 10, dmg: 13, hom: 8, bnc: 2, src: s, life: 2.6 }); } } break;
      }
      case 'honey': for (const e of foes()) { if (e.isP) { this.status(e, 'slow', .3); continue; } if (e.boss) continue; e.vx *= Math.exp(-11 * d); if (e.vy < 0) e.vy *= Math.exp(-11 * d); e.kbT = Math.max(e.kbT, .28); this.hurt(e, 5 * d, s, { dot: 1 }); } break;
      case 'smoke':
        for (const q of this.players) if (q.team === z.team && !q.dead && hyp(q.x - z.x, q.y - z.y) < z.r) q.smokeT = .12;
        if (z.gas && z.tk <= 0) { z.tk = .3; for (const e of foes()) { this.hurt(e, z.dmg, s, { dot: 1 }); this.status(e, 'acid', .6, s); } } break;
      case 'breath': {
        if (!s) break; const [ax, ay] = this.aimDir(s); z.a = Math.atan2(ay, ax); s.vx -= ax * 420 * d; s.vy -= ay * 420 * d;
        if (z.eat) for (const q of this.projs) if (q.team !== z.team) { const l = hyp(q.x - z.x, q.y - z.y); if (l < z.r && ((q.x - z.x) * ax + (q.y - z.y) * ay) / (l || 1) > .85) { q.life = 0; this.fx('spark', q.x, q.y, '#ffd166', 5); } }
        if (z.tk <= 0) { z.tk = .1; for (const e of foes()) { const l = hyp(e.x - z.x, e.y - z.y) || 1; if (((e.x - z.x) * ax + (e.y - z.y) * ay) / l < .86 && l > e.s + 40) continue; if (e.isP) { hit(e); continue; } this.hurt(e, z.dmg, s, { dot: 1 }); if (z.blue) { if ((e.chl = (e.chl || 0) + 1) > 4) { e.chl = 0; this.status(e, 'frz', 1.5, s); } } else this.status(e, 'burn', 2, s); e.vx += ax * 110 / e.m; e.by = s; } } break;
      }
      case 'jelly': {
        z.vy += 1500 * d; if (this.solidPt(z.x, z.y + z.r + z.vy * d)) { z.y = Math.floor((z.y + z.r + z.vy * d) / T) * T - z.r; z.vy = 0; } else z.y += z.vy * d; if (z.vx) { if (!this.solidPt(z.x + Math.sign(z.vx) * z.r + z.vx * d, z.y)) z.x += z.vx * d; z.vx *= Math.exp(-2 * d); } if (z.y > this.ph + 100) z.life = 0;
        for (const e of this.foes(z.team)) { if (e.dead || Math.abs(e.x - z.x) > z.r + e.s * .5 || Math.abs(e.y - z.y) > z.r + e.s * .5) continue; if (e.isP) { e.vx *= Math.exp(-4 * d); e.vy *= Math.exp(-4 * d); continue; } if (!e.boss) { e.vx *= Math.exp(-14 * d); e.vy *= Math.exp(-14 * d); e.kbT = Math.max(e.kbT, .3); } this.hurt(e, z.dmg * d, s, { dot: 1 }); }
        for (const q of this.players) { const dx = q.x - z.x, dy = q.y - z.y, R = z.r + q.s; if (q.dead || q.team !== z.team || q.jelT > 0 || Math.abs(dx) > R || Math.abs(dy) > R) continue; const v = clamp(hyp(q.vx, q.vy) * 1.15, 760, 1500); q.jelT = .2; q.slings = q.maxSlings; q.ground = false; q.slamT = 0; if (Math.abs(dy) > Math.abs(dx) * .8) { q.vy = Math.sign(dy) * v || -v; } else { q.vx = Math.sign(dx) * v; q.vy = Math.min(q.vy, -420); } z.blue = Math.floor(z.blue) + .5; this.fx('bounce', q.x, q.y, Math.sign(dx), Math.sign(dy), v); this.trig(q, 'wall', q.x, q.y, ...norm(q.vx, q.vy)); }
        if (z.life <= 0) { this.fx('splash', z.x, z.y, ACID, 500); if (z.split) for (const i of [-1, 0, 1]) this.zone({ k: 'jelly', x: z.x + i * 30, y: z.y, vx: i * 420, vy: -300, r: 34, life: 5, src: s, dmg: z.dmg, blue: Math.floor(z.blue) }); } break;
      }
      case 'polar': {
        const a = z.e1, b = z.e2; if (a.dead || b.dead) { z.life = 0; break; } const l = hyp(b.x - a.x, b.y - a.y), [x, y] = norm(b.x - a.x, b.y - a.y); z.x = (a.x + b.x) / 2; z.y = (a.y + b.y) / 2;
        for (const [e, k] of [[a, 1], [b, -1]]) { e.vx = damp(e.vx, x * k * 1050, 7, d); e.vy = damp(e.vy, y * k * 1050 - 120, 7, d); e.kbT = Math.max(e.kbT, .4); e.by = s; }
        if (z.tk <= 0) { z.tk = .1; this.fx('tie', a.x, a.y, b.x, b.y, z.age % .2 < .1 ? '#ff5d7a' : '#6fb7ff'); }
        if (l < a.s + b.s + 14 || z.life <= 0) { const met = z.life > 0; z.life = 0; for (const e of [a, b]) { this.hurt(e, met ? z.dmg : z.dmg * .4, s, { boom: 1 }); if (met && !e.dead && z.stick) { e.vx = e.vy = 0; this.status(e, 'stun', 3, s); } } if (met) { this.fx('ram', z.x, z.y, 0, -1, 1200); if (z.boom) this.blast(z.x, z.y, 165, 32, s, { c: '#c9a2ff' }); } } break;
      }
      case 'plant': {
        z.blue = Math.max(0, z.blue - d); if (z.tk <= 0) {
          const t = this.near(z.team, z.x, z.y - z.r, 135 + z.r * 1.7).sort((a, b) => hyp(a.x - z.x, a.y - z.y) - hyp(b.x - z.x, b.y - z.y))[0];
          if (t) { z.tk = .75; z.blue = .3; z.x2 = t.x; z.y2 = t.y; hit(t); this.fx('ram', t.x, t.y, 0, -1, 600); if (t.dead && !t.isP) { z.r = Math.min(58, z.r * 1.2); z.dmg *= 1.15; z.life += 1.5; this.fx('pop', z.x, z.y); } else if (!t.isP && !t.boss) this.kb(t, ...norm(z.x - t.x, z.y - t.y), 300, s); }
          else if (z.spit) { const q = this.nearest(z.team, z.x, z.y, 700); if (q) { z.tk = 1.1; const f = clamp(hyp(q.x - z.x, q.y - z.y) / 750, .3, 1); this.shoot({ k: 'glob', x: z.x, y: z.y - z.r * 2, vx: (q.x - z.x) / f, vy: (q.y - z.y + z.r * 2) / f - .5 * 1500 * f, g: 1500, r: 11, dmg: 16, src: s, life: 2, pool: 9 }); } }
        }
        if (z.life <= 0) { this.fx('pop', z.x, z.y); if (z.seed) for (const i of [-1, 0, 1]) this.zone({ k: 'plant', x: z.x + (this.solidPt(z.x + i * 64, z.y) ? 0 : i * 64), y: z.y - 20, r: 18, life: 6, src: s, dmg: 20, fall: 1 }); } break;
      }
      case 'ufo': {
        const t = this.nearest(z.team, z.x, z.y + 220, 1500); if (t) { z.vx = damp(z.vx, clamp((t.x - z.x) * 3, -520, 520), 5, d); z.vy = damp(z.vy, clamp((t.y - 250 - z.y) * 3, -420, 420), 5, d); } else { z.vx *= .97; z.vy *= .97; } z.x += z.vx * d; z.y = Math.max(70, z.y + z.vy * d);
        for (const e of this.foes(z.team)) {
          if (e.dead || e.boss || e.ufoT > this.t || Math.abs(e.x - z.x) > z.r || e.y < z.y || e.y > z.y + 460) continue; if (e.isP) { if (!p_safe(e)) e.vy -= 3000 * d; continue; }
          e.vy = damp(e.vy, -560, 8, d); e.vx = damp(e.vx, (z.x - e.x) * 4 + z.vx, 8, d); e.kbT = Math.max(e.kbT, .35); e.by = s; this.hurt(e, z.dmg * d, s, { dot: 1 });
          if (!e.dead && (e.y < z.y + 90 || Math.abs(e.vy) < 30 && z.age > 1 && (e.ufoS = (e.ufoS || 0) + d) > .5)) { e.ufoT = this.t + 1.6; e.ufoS = 0; e.vy = 1500; e.kbT = 1.4; e.slamX = 3; this.fx('pop', e.x, e.y); if (z.probe && chance(.35)) this.dropPick(e.x, e.y); }
        } break;
      }
      case 'disco':
        z.a += d; if (z.tk <= 0) { z.tk = .5; z.n++; this.fx('ring', z.x, z.y, 120 + z.n % 2 * 60, ['#ff5dcf', '#7df3ff', '#ffd166', '#7dffa8'][z.n % 4]); for (const e of foes()) { if (e.isP) { this.status(e, 'slow', .8); hit(e, .5); continue; } this.hurt(e, z.dmg, s, { dot: 1 }); if (e.dead) continue; this.status(e, 'stun', .62, s); e.face = -e.face; if (e.grounded && !e.boss) { e.vy = -300; e.vx = z.n % 2 ? 90 : -90; } } if (z.beam) for (const e of foes().sort((a, b) => hyp(a.x - z.x, a.y - z.y) - hyp(b.x - z.x, b.y - z.y)).slice(0, 3)) { this.fx('tie', z.x, z.y, e.x, e.y, '#7df3ff'); this.hurt(e, 13, s); } }
        if (z.life <= 0 && z.fin) this.blast(z.x, z.y, 390, 72, s, { c: '#ff5dcf' }); break;
      case 'sword': {
        const k = clamp(z.age / .32, 0, 1); z.a = z.a0 + z.dir * lerp(-2.1, 2.1, k * k * (3 - 2 * k)); const x = z.x + Math.cos(z.a) * z.r, y = z.y + Math.sin(z.a) * z.r;
        for (const e of foes()) if (!z.h.includes(e.id) && segDist(e.x, e.y, z.x, z.y, x, y) < e.s + 30) { z.h.push(e.id); hit(e); if (!e.isP) this.kb(e, ...norm(e.x - z.x, e.y - z.y), 860, s); this.fx('ram', e.x, e.y, 0, -1, 900); }
        for (const q of this.projs) if (q.team !== z.team && s && segDist(q.x, q.y, z.x, z.y, x, y) < q.r + 34) { const v = Math.max(800, hyp(q.vx, q.vy) * 1.3), [a, b] = norm(q.x - z.x, q.y - z.y); q.team = z.team; q.src = s; q.own = null; q.hit = null; q.vx = a * v; q.vy = b * v; q.dmg *= 2; q.life = 2; this.fx('clang', q.x, q.y); } break;
      }
      case 'tornado':
        z.x += z.vx * d; if (this.solidPt(z.x + Math.sign(z.vx) * 60, z.y)) z.vx = -z.vx;
        for (const e of this.foes(z.team)) if (!e.dead && Math.abs(e.x - z.x) < z.r && Math.abs(e.y - z.y) < 190) { if (e.isP && p_safe(e)) continue; e.vy = damp(e.vy, -700, 4, d); e.vx = damp(e.vx, z.vx + Math.cos(z.age * 9 + e.y * .02) * 520, 5, d); if (!e.isP) { e.kbT = .4; e.by = s; e.slamX = 2; } this.hurt(e, z.dmg * d, s, { dot: 1 }); if (z.burn) this.status(e, 'burn', 2, s); }
        if (z.ride && s && !s.dead && s.padT <= 0 && Math.abs(s.x - z.x) < 55 && Math.abs(s.y - z.y) < 150 && z.age > .7) this.usePad(s, z, 'u', 1500); break;
    }
  }
  breakTile(tx, ty) { this.setT(tx, ty, E); const c = this.crumbs.get(ty * this.w + tx); if (c) { c.st = 1; c.t = 5; } this.fx('break', tx * T + 24, ty * T + 24); }

  // ---- one tick -------------------------------------------------------------------------
  step(d) {
    const rdt = d / this.ts;
    this.t += d; this.foeC = null;
    const stop = this.stopT > 0; if (stop) this.stopT -= rdt; else this.tt += d;
    for (const l of [this.sawOff, this.lasOff]) for (let i = 0; i < l.length; i++) if (l[i] > 0 && !this.remote) l[i] = Math.max(0, l[i] - d);
    this.sawp.forEach((s, i) => { [s.x, s.y] = this.sawAt(i, this.tt); });
    this.map.lasers.forEach((l, i) => { const p = (this.tt + l.ph) % (l.on + l.off); this.las[i] = this.lasOff[i] > 0 ? 0 : p < l.on ? 2 : p > l.on + l.off - .5 ? 1 : 0; });
    if (this.remote) return;
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if ((t.t -= d) <= 0) { this.timers.splice(i, 1); t.f(); } }
    for (const p of this.players) { this.actor = p.i; this.stepPlayer(p, d, rdt); } this.actor = -1;
    this.foeC = null;
    for (const [i, c] of this.crumbs) {
      c.t -= d; const x = i % this.w, y = (i / this.w) | 0;
      if (c.st === 0 && c.t <= 0) this.breakTile(x, y);
      else if (c.st === 1 && c.t <= 0) { const px = x * T + 24, py = y * T + 24; if (this.players.concat(this.enemies).some(e => !e.dead && Math.abs(e.x - px) < e.s + 26 && Math.abs(e.y - py) < e.s + 26)) c.t = .3; else { this.crumbs.delete(i); this.setT(x, y, CRUMBLE); this.fx('regrow', px, py); } }
    }
    for (const [i, c] of this.temps) if ((c.t -= d) <= 0) { const x = i % this.w, y = (i / this.w) | 0; this.temps.delete(i); this.setT(x, y, E); this.fx('shatter', x * T + 24, y * T + 24); if (c.shat) for (let j = 0; j < 3; j++) this.shoot({ k: 'ice', x: x * T + 24, y: y * T + 24, vx: rand(-700, 700), vy: rand(-600, 500), r: 9, dmg: 13, src: c.p, life: .8 }); }
    this.regrow(d);
    if (!stop) for (const f of this.fallers) this.stepFaller(f, d);
    if (!stop) for (const e of this.enemies.slice()) if (!e.dead) { if (e.team === -1 || e.src) this.stepEnemy(e, d); }
    if (!stop) for (const e of this.props.slice()) if (!e.dead) this.stepProp(e, d);
    this.foeC = null;
    for (const p of this.projs.slice()) if (!stop || p.team !== -1) this.stepProj(p, d);
    for (const z of this.zones.slice()) this.stepZone(z, d);
    for (const k of this.picks) { k.age += d; k.life -= d; k.vy = Math.min(k.vy + 900 * d, 420); if (this.solidPt(k.x, k.y + 22) || this.at(k.x, k.y + 22) === PLAT) { if (k.vy > 0) k.vy = 0; } else if (k.age > 0 && !k.float) k.y += k.vy * d; if (k.y > this.ph + 60) k.life = 0; }
    this.enemies = this.enemies.filter(e => !e.dead); this.props = this.props.filter(e => !e.dead); this.projs = this.projs.filter(p => p.life > 0); this.zones = this.zones.filter(z => z.life > 0); this.picks = this.picks.filter(k => k.life > 0 && !k.got);
    this.foeC = null;
    if (!this.spawnOff) this.director(d);
  }
  stepFaller(f, d) {
    const S = 23;
    if (f.st === 0) { for (const p of this.players) if (!p.dead && Math.abs(p.x - f.x) < 62 && p.y > f.y && p.y < f.y + 760 && this.ray(f.x, f.y + 30, 0, 1, p.y - f.y) >= p.y - f.y - 90) { f.st = 1; f.t = .38; this.fx('crack', f.x, f.y); break; } }
    else if (f.st === 1) { if ((f.t -= d) <= 0) { f.st = 2; f.vy = 100; } }
    else if (f.st === 2) {
      f.vy += 2600 * d; f.y += f.vy * d;
      for (const p of this.players) if (!p.dead && Math.abs(p.x - f.x) < S + p.s && Math.abs(p.y - f.y) < S + p.s) { this.hurtP(p, 17, null, { nx: Math.sign(p.x - f.x) || 1, ny: .1, trap: 1 }); }
      for (const e of this.enemies) if (!e.dead && Math.abs(e.x - f.x) < S + e.s && Math.abs(e.y - f.y) < S + e.s && !((e.faT || 0) > this.t)) { e.faT = this.t + 1; this.hurt(e, 70, e.by, { boom: 1 }); }
      if (this.solidPt(f.x, f.y + S) || f.y > this.ph + 100 || isLiquid(this.at(f.x, f.y))) { f.st = 3; f.t = 5; this.fx('break', f.x, f.y); }
    } else if ((f.t -= d) <= 0) { f.st = 0; f.y = f.y0; f.vy = 0; }
  }
  // Decides what spawns and when
  director(d) {
    const live = this.players.filter(p => !p.dead), m = this.clock / 60, coop = this.mode === 'survival' ? [1, 1, 1.4, 1.7, 2, 2.25, 2.5][this.players.length] : 1; this.stock(d);
    if ((this.pickT -= d) <= 0) {
      this.pickT = this.mode === 'duel' ? 7 : 9;
      const s = this.map.pups.filter(q => !this.picks.some(k => hyp(k.x - q.x, k.y - q.y) < 60));
      if (s.length && this.picks.length < 9) { const q = pick(s); this.picks.push({ id: NID++, k: pick(Object.keys(POWER)), x: q.x, y: q.y, vy: 0, life: 26, age: 0, float: 1 }); this.fx('rise', q.x, q.y, 'p'); }
    }
    if (!live.length) return;
    if (this.mode === 'rush') {
      const px = Math.max(...live.map(p => p.x));
      this.pending = this.pending.filter(f => { if (f.x < px + 1150) { const l = RUSH_MIX.slice(0, 4 + Math.round((this.map.course || 0) * 1.5)); this.addEnemy(f.k !== 'knight' && chance(.45) ? pick(l) : f.k === 'walker' && this.map.course > 3 && chance(.25) ? 'brute' : f.k, f.x, f.y - 8); if (chance(.55)) { const k = pick(l), e = this.addEnemy(k, f.x + 58, f.y - 14); if (this.hits(e.x, e.y, e.s)) e.x = f.x; if (this.map.course > 1 && chance(.15)) this.promote(e); } return false; } return true; });
      return;
    }
    const foes = this.enemies.filter(e => e.team === -1), boss = foes.some(e => e.boss);
    if (this.mode === 'survival' && this.clock > 150 * (this.waveBoss + 1)) {
      const f = this.floorNear(live[0].x, live[0].y, 350, 950);
      if (f) { this.waveBoss++; const k = BOSSES[(this.waveBoss - 1) % BOSSES.length], b = this.addEnemy(k, f[0], f[1] - 200); while (this.hits(b.x, b.y, b.s) && b.y > 150) b.y -= 40; b.hp = b.maxhp *= coop * (1 + .5 * ((this.waveBoss - 1) >> 1)); this.fx('boss', b.x, b.y, ENEMY[k].name); }
    }
    if (this.mode === 'survival') this.horde(d, m, live, coop, boss);
    if ((this.spawnT -= d) > 0) return;
    const cap = this.mode === 'duel' ? 6 : Math.min(Math.min(9 + m * 3.8, 42) * coop * (boss ? .5 : 1) * [.7, 1, 1.25][this.diff], 56) * (this.calm || 1);
    this.spawnT = this.mode === 'duel' ? 4.5 : Math.max(.6, 2.7 - m * .24) / coop * [1.3, 1, .8][this.diff];
    if (foes.length >= cap) return;
    const cold = THEMES[this.map.theme].snow, t = this.mode === 'duel' ? 1.6 : m, w = SPAWN.filter(q => t >= q[1] && !(this.map.openBottom && (q[0] === 'worm' || q[0] === 'nest')) && !(q[3] && foes.filter(e => e.type === q[0]).length >= q[3]) && (q[0] !== 'thief' || this.picks.length)).map(q => [q[0], q[2]]);
    if (cold && t > .4) w.push(['frosty', 3]);
    if (this.map.theme === 'grave') w.push(['walker', 3], ['knight', 1], ['wraith', 1.5], ['bat', 1.5]);
    if (this.map.theme === 'factory') w.push(['sawbot', 2], ['drone', 2], ['breaker', 1]); if (this.map.theme === 'canyon') w.push(['golem', 1], ['hurler', 1.5]);
    const n = this.mode === 'duel' ? 1 : 1 + (chance(.4 + m * .06) ? 1 : 0) + (m > 3 && chance(.45) ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const p = pick(live), f = this.floorNear(p.x, p.y, 380, 1050); if (!f) continue;
      let x = rand(w.reduce((s, q) => s + q[1], 0)), k = 'walker'; for (const q of w) if ((x -= q[1]) <= 0) { k = q[0]; break; }
      const e = this.addEnemy(k, f[0], f[1] - ENEMY[k].s - 2); if (this.mode === 'survival' && m > 1.2 && chance(Math.min(.2, .03 + m * .014) * [.6, 1, 1.4][this.diff])) this.promote(e);
      if (this.mode !== 'duel') for (let j = PACK[k] || 0; j > 0; j--) this.addEnemy(k, f[0] + (j % 2 ? 1 : -1) * 30 * Math.ceil(j / 2), f[1] - (ENEMY[k].fly ? 60 : ENEMY[k].s + 2));
    }
  }
}
const p_safe = p => p.inv > 0 || p.shT > 0 || p.ghostT > 0;
