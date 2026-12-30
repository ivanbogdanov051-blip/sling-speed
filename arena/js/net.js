'use strict';
// Online play for 2 to 6. How players find and reach each other is in site.js or arena.js. The host runs the whole simulation and
// streams the same snapshot to every guest. A guest predicts its own square locally so slinging feels instant, then blends in corrections.
const MAXP = 6, NET_V = 6; // raise the number whenever the message format changes
const PF = ['x', 'y', 'vx', 'vy', 's', 'hp', 'maxhp', 'bar', 'slings', 'maxSlings', 'shT', 'shCd', 'shMax', 'shN', 'shCap', 'inv', 'dashT', 'giantT', 'ghostT', 'flyT', 'overT', 'freeT', 'focus', 'ch', 'ax', 'ay', 'pw', 'over', 'ground', 'dead', 'down', 'rev', 'respT', 'score', 'kos', 'kills', 'deaths', 'combo', 'comboT', 'souls', 'volt', 'phoenix', 'nextOver', 'megaT', 'slamT', 'liq', 'wallN', 'bestV', 'spinT', 'rockT', 'bumpT', 'bones', 'ropeT', 'rx', 'ry', 'rl', 'cannT', 'cvx', 'cvy', 'digT', 'smokeT', 'dblT'];
const BOOLS = new Set(['ch', 'ground', 'dead', 'down', 'nextOver']);
const PREDICTED = new Set(['x', 'y', 'vx', 'vy', 'ch', 'ax', 'ay', 'pw', 'over', 'focus', 'ground', 'liq']);
const AFTER_ACK = new Set(['slings', 'ropeT', 'cannT', 'spinT', 'rockT', 'bumpT', 'dashT', 'slamT', 'megaT', 'nextOver']);
const ETYPES = Object.keys(ENEMY), STK = ['frz', 'burn', 'acid', 'slow', 'bub', 'flo', 'stun', 'gold'];
const ZF = ['id', 'k', 'x', 'y', 'r', 'life', 'max', 'a', 'x2', 'y2', 'team', 'n', 'blue', 'vx', 'vy', 'follow', 'burn', 'age'];
const JF = ['id', 'k', 'x', 'y', 'vx', 'vy', 'r', 'team', 'age'];
const ROW = PF.length + STK.length;
const num = v => typeof v === 'number' ? r2(v) : v === true ? 1 : v === false || v == null ? 0 : v;

const Net = {
  // links: everyone this browser is connected to. A guest only ever talks to the host. sent, q: what the last snapshot said and its number
  peer: null, links: new Map(), host: null, role: null, on: null, run: null, sent: [], props: new Map(), q: 0,
  // to: one player, otherwise the host sends to all of its guests
  send(m, to = this.role === 'guest' ? this.host : undefined) {
    const l = to === undefined ? [...this.links.values()] : [this.links.get(to)]; if (this.cast && l.length > 1) this.cast(m); else for (const c of l) if (c && c.open) c.send(m);
  },
  // One slow connection must not hold up the others: it notices the gap and asks for a full copy
  busy() { const l = [...this.links.values()].filter(c => c.open); return l.length > 0 && l.every(c => Plat.busy(c)); },
  close() { const p = this.peer; this.run = null; this.links = new Map(); this.host = null; this.peer = null; this.role = null; this.on = null; if (p) p.destroy(); },

  // ---- host side ----
  // acks: the last input handled of each player. Of the players only what has changed since the last snapshot is sent
  pack(w, acks) {
    const row = (p, i) => { const v = PF.map(f => num(p[f])).concat(STK.map(k => r1(Math.max(0, p.st[k])))), was = this.sent[i], o = []; v.forEach((x, j) => { if (!was || was[j] !== x) o.push(j, x); }); this.sent[i] = v; return o; };
    // Crates, barrels and so on mostly stand still: only those that changed, and [id] for each one that is gone
    if (!this.sent.length) this.props = new Map(); const o = [], here = new Set();
    for (const e of w.props) { here.add(e.id); const a = [e.id, PKEYS.indexOf(e.type), Math.round(e.x), Math.round(e.y), Math.round(e.vx), Math.round(e.vy), e.type === 'safe' ? Math.round(e.hp) : 0, r1(e.tele), r1(e.a)], s = a.join(); if (this.props.get(e.id) !== s) { this.props.set(e.id, s); o.push(a); } }
    for (const id of this.props.keys()) if (!here.has(id)) { this.props.delete(id); o.push([id]); }
    const m = {
      o, b: w.sawOff.concat(w.lasOff).flatMap((t, i) => t > 0 ? [i] : []), full: this.sent.length ? 0 : 1, k: 's', ack: acks, q: ++this.q, t: r2(w.t), tt: r2(w.tt), c: r2(w.clock), st: r2(Math.max(0, w.stopT)),
      p: w.players.map((p, i) => [row(p, i), p.abil.map(a => [a.id, r1(a.cd), a.n]), r1(p.cx), r1(p.cy)]),
      e: w.enemies.slice(0, 60).map(e => [e.id, ETYPES.indexOf(e.type), Math.round(e.x), Math.round(e.y), Math.round(e.vx), Math.round(e.vy), Math.round(e.hp), Math.round(e.maxhp), e.face, r2(e.tele), r1(e.pile), r1(e.spawnT), STK.reduce((b, k, i) => b | (e.st[k] > 0 ? 1 << i : 0), 0), e.team, (e.flash > 0 ? 1 : 0) | (e.mark ? 2 : 0) | (e.pin ? 4 : 0) | (e.veil ? 8 : 0) | (e.arm ? 16 : 0) | (e.el | 0) << 5, Math.round(e.s)]),
      j: w.projs.slice(0, 70).map(j => JF.map(f => num(j[f]))),
      z: w.zones.filter(z => z.k !== 'gad' || z.r > 0 || z.burn > 0 || z.blue & GAD.TETHER).slice(0, 40).map(z => ZF.map(f => num(z[f])).concat(z.src ? z.src.i : -1)),
      k2: w.picks.map(k => [k.id, k.k, Math.round(k.x), Math.round(k.y), r1(k.life)]),
      f: w.fallers.map((f, i) => [i, f.st, Math.round(f.y)]).filter(f => f[1]),
      ch: w.map.checks.map(c => c.on ? 1 : 0),
    };
    return m;
  },
  // Everything that has changed on the map so far, for a guest that joins or comes back in the middle of a match
  allTiles(w, id) { const was = getMap(id).tiles, l = []; w.tiles.forEach((t, i) => { if (t !== was[i]) l.push([i, t]); }); w.crumbs.forEach((c, i) => { if (c.st === 0) l.push([i, -1]); }); w.chips.forEach((c, i) => { if (c.l) l.push([i, -1 - c.l]); }); return l; },
  // ---- guest side ----
  unpack(w, m, me, game) {
    w.t = m.t; w.clock = m.c; w.stopT = m.st;
    if (Math.abs(w.tt - m.tt) > .25) w.tt = m.tt; else w.tt = lerp(w.tt, m.tt, .1);
    m.p.forEach((a, i) => {
      const p = w.players[i]; if (!p) return; const now = p.net || (p.net = Array(ROW).fill(0)); for (let j = 0; j < a[0].length; j += 2) now[a[0][j]] = a[0][j + 1];
      const own = i === me, ack = m.ack[me] | 0, acked = ack >= game.lastAct, wasDead = p.dead, o = { x: p.x, y: p.y };
      const srv = {}; PF.forEach((f, j) => { srv[f] = BOOLS.has(f) ? !!now[j] : now[j]; });
      for (const f of PF) {
        if (own && !wasDead && !srv.dead && (PREDICTED.has(f) || (AFTER_ACK.has(f) && !acked))) continue;
        if (!own && (f === 'x' || f === 'y')) { p['t' + f] = srv[f]; if (hyp(srv.x - p.x, srv.y - p.y) > 260) p[f] = srv[f]; continue; }
        p[f] = srv[f];
      }
      STK.forEach((k, j) => { p.st[k] = now[PF.length + j]; });
      p.abil = a[1].filter(q => ABIL[q[0]]).map(q => ({ id: q[0], cd: q[1], n: q[2] }));
      if (!own) { p.cx = a[2]; p.cy = a[3]; return; }
      if (wasDead || srv.dead) { game.hist.length = 0; return; }
      // Reconcile: compare with where we predicted we would be at the acknowledged input
      const h = game.hist, k = h.findIndex(q => q.n === ack);
      // The host's answer is older than what we remember, on a very slow connection: take its word if we have drifted far apart
      if (k < 0) { if (h.length > 30 && ack < h[0].n && hyp(srv.x - p.x, srv.y - p.y) > 190) { p.x = srv.x; p.y = srv.y; p.vx = srv.vx; p.vy = srv.vy; h.length = 0; } return; }
      const ex = srv.x - h[k].x, ey = srv.y - h[k].y, evx = srv.vx - h[k].vx, evy = srv.vy - h[k].vy, far = hyp(ex, ey) > 190;
      let g = far ? 1 : hyp(ex, ey) < 3 ? 0 : .22; const gv = far || hyp(evx, evy) > 240 ? 1 : .12;
      // A wall in between, for example you are under a platform and really stand on it: after a few tries jump to the right place
      if (!far && w.hits(o.x + ex * g, o.y + ey * g, p.s - 2)) { if (hyp(ex, ey) > 24 && ++game.stuck > 8) { p.x = srv.x; p.y = srv.y; p.vx = srv.vx; p.vy = srv.vy; h.length = 0; game.stuck = 0; return; } g = 0; } else game.stuck = 0;
      p.x = o.x + ex * g; p.y = o.y + ey * g; p.vx += evx * gv; p.vy += evy * gv;
      for (let q = k; q < h.length; q++) { h[q].x += ex * g; h[q].y += ey * g; h[q].vx += evx * gv; h[q].vy += evy * gv; }
      h.splice(0, k);
    });
    const sync = (list, rows, make, set) => {
      const old = new Map(list.map(q => [q.id, q]));
      return rows.map(a => { let q = old.get(a[0]); const fresh = !q; if (fresh) q = make(a); set(q, a, fresh); return q; });
    };
    const pos = (q, x, y, fresh) => { q.tx = x; q.ty = y; if (fresh || hyp(q.x - x, q.y - y) > 240) { q.x = x; q.y = y; } };
    w.enemies = sync(w.enemies, m.e.filter(a => ETYPES[a[1]]), a => { const t = ETYPES[a[1]], D = ENEMY[t]; return { id: a[0], type: t, fam: D.fam, boss: D.boss || 0, s: D.s, m: D.m, st: {}, anim: 0 }; },
      (e, a, f) => { pos(e, a[2], a[3], f); e.vx = a[4]; e.vy = a[5]; e.hp = a[6]; e.maxhp = a[7]; e.face = a[8]; e.tele = a[9]; e.pile = a[10]; e.spawnT = a[11]; STK.forEach((k, i) => { e.st[k] = a[12] >> i & 1; }); e.team = a[13]; e.flash = a[14] & 1 ? .1 : 0; e.mark = a[14] >> 1 & 1; e.pin = a[14] >> 2 & 1; e.veil = a[14] >> 3 & 1; e.arm = a[14] >> 4 & 1; e.el = ELITES[a[14] >> 5] ? a[14] >> 5 : 0; e.s = a[15]; });
    w.projs = sync(w.projs, m.j, () => ({}), (q, a, f) => { JF.forEach((k, i) => { if (k !== 'x' && k !== 'y') q[k] = a[i]; }); pos(q, a[2], a[3], f); });
    w.zones = sync(w.zones, m.z, () => ({}), (q, a, f) => { ZF.forEach((k, i) => { if (k !== 'x' && k !== 'y') q[k] = a[i]; }); q.src = w.players[a[ZF.length]] || null; pos(q, a[2], a[3], f); });
    w.picks = sync(w.picks, m.k2, () => ({ age: 1 }), (q, a, f) => { q.id = a[0]; q.k = POWER[a[1]] ? a[1] : 'heart'; pos(q, a[2], a[3], f); q.life = a[4]; });
    if (m.full) w.props = []; for (const a of m.o) { let q = w.props.find(q => q.id === a[0]); if (a.length < 2) { w.props = w.props.filter(p => p !== q); continue; } const D = PROP[PKEYS[a[1]]]; if (!D) continue; const f = !q; if (f) w.props.push(q = { id: a[0], prop: 1, type: PKEYS[a[1]], s: D.s, maxhp: D.hp, hp: D.hp, st: {} }); pos(q, a[2], a[3], f); q.vx = a[4]; q.vy = a[5]; if (a[6]) q.hp = a[6]; q.tele = a[7]; q.a = a[8]; q.grounded = !a[5]; }
    const nS = w.sawOff.length; w.sawOff.fill(0); w.lasOff.fill(0); for (const i of m.b) if (i < nS) w.sawOff[i] = 1; else if (i - nS < w.lasOff.length) w.lasOff[i - nS] = 1;
    w.fallers.forEach(f => { f.st = 0; f.y = f.y0; }); m.f.forEach(a => { const f = w.fallers[a[0]]; if (f) { f.st = a[1]; f.y = a[2]; } });
    m.ch.forEach((v, i) => { if (w.map.checks[i]) w.map.checks[i].on = v; });
  },
  // Between snapshots: carry on moving and ease toward the last known position
  coast(w, d, me) {
    const go = q => { if (q.tx === undefined) return; q.tx += (q.vx || 0) * d; q.ty += (q.vy || 0) * d; q.x = damp(q.x + (q.vx || 0) * d, q.tx, 16, d); q.y = damp(q.y + (q.vy || 0) * d, q.ty, 16, d); };
    w.enemies.forEach(go); w.props.forEach(go); w.projs.forEach(q => { go(q); q.age += d; });
    w.zones.forEach(z => { if (z.follow === 1 && z.src) { z.x = z.src.x; z.y = z.src.y; z.a += ({ halo: 7, wheel: 2.8, spin: 16 }[z.k] || 0) * d; } else go(z); z.life -= d; z.age += d; });
    w.picks.forEach(q => { q.x = damp(q.x, q.tx, 14, d); q.y = damp(q.y, q.ty, 14, d); });
    w.players.forEach((p, i) => { if (i !== me) go(p); });
  },
  // Snapshots go out as JSON, whose channel limit is about 16 KB per message
  sendSnap(m, fx, tiles) {
    m.x = fx; m.l = tiles;
    let s = JSON.stringify(m);
    while (s.length > 15000 && (m.x.length || m.z.length > 8 || m.j.length > 12)) { m.x = m.x.slice(0, m.x.length >> 1); if (!m.x.length) { m.z = m.z.slice(0, 8); m.j = m.j.slice(0, m.j.length >> 1); } s = JSON.stringify(m); }
    this.send(m); return s.length;
  },
};
