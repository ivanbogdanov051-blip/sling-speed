'use strict';
// Online play over PeerJS (WebRTC). The host runs the whole simulation and streams snapshots.
// The guest predicts its own square locally so slinging feels instant, then blends in corrections.
const NET_PREFIX = 'slingspeed-4-'; // raise the number whenever the message format changes
const PF = ['x', 'y', 'vx', 'vy', 's', 'hp', 'maxhp', 'bar', 'slings', 'maxSlings', 'shT', 'shCd', 'shMax', 'shN', 'shCap', 'inv', 'dashT', 'giantT', 'ghostT', 'flyT', 'overT', 'freeT', 'focus', 'ch', 'ax', 'ay', 'pw', 'over', 'ground', 'dead', 'down', 'rev', 'respT', 'score', 'kos', 'kills', 'deaths', 'combo', 'comboT', 'souls', 'volt', 'phoenix', 'nextOver', 'megaT', 'slamT', 'liq', 'wallN', 'bestV', 'spinT', 'rockT', 'bumpT', 'bones', 'ropeT', 'rx', 'ry', 'rl', 'cannT', 'cvx', 'cvy', 'digT', 'smokeT', 'dblT'];
const BOOLS = new Set(['ch', 'ground', 'dead', 'down', 'nextOver']);
const PREDICTED = new Set(['x', 'y', 'vx', 'vy', 'ch', 'ax', 'ay', 'pw', 'over', 'focus', 'ground', 'liq']);
const AFTER_ACK = new Set(['slings', 'ropeT', 'cannT', 'spinT', 'rockT', 'bumpT', 'dashT', 'slamT', 'megaT', 'nextOver']);
const ETYPES = Object.keys(ENEMY), STK = ['frz', 'burn', 'acid', 'slow', 'bub', 'flo', 'stun', 'gold'];
const ZF = ['id', 'k', 'x', 'y', 'r', 'life', 'max', 'a', 'x2', 'y2', 'team', 'n', 'blue', 'vx', 'vy', 'follow', 'burn', 'age'];
const JF = ['id', 'k', 'x', 'y', 'vx', 'vy', 'r', 'team', 'age'];
const num = v => typeof v === 'number' ? r2(v) : v === true ? 1 : v === false || v == null ? 0 : v;

const Net = {
  peer: null, conn: null, role: null, on: null, run: null,
  // ---- finding someone to play with: no codes, no list, no account ----
  // Everyone looking for the same game tries to claim the same well-known address. The first one gets it
  // and waits there as host. For the next one the address is taken, so they connect to it instead.
  // Once two players are connected the host gives the address up, and the next pair can use it.
  // room: the mode for a public match, or the secret part of an invite link for a private one.
  // cb: {wait(), join(role), data(msg), close(), error(text)}
  find(room, cb) {
    this.close(); this.on = cb;
    if (typeof Peer === 'undefined') return cb.error('The online library did not load.');
    const run = this.run = {}, live = () => this.run === run && !this.conn, spots = 5; let spot = 0, fails = 0, timer = 0;
    const address = () => NET_PREFIX + room + '-' + spot;
    const go = (to, ms, f = claim) => { clearTimeout(timer); if (!live()) return; const p = this.peer; this.peer = null; if (p) p.destroy(); spot = to % spots; timer = setTimeout(() => { if (live()) f(); }, ms); };
    const trouble = e => {
      if (!live()) return;
      if (e.type === 'browser-incompatible') return cb.error('This browser does not support direct connections.');
      if (++fails > 5) return cb.error(e.type === 'network' ? 'Could not reach the matchmaking server. Check your connection.' : 'The matchmaking server is not answering. Try again in a minute.');
      go(spot, 700 * fails);
    };
    const claim = () => {
      const peer = this.peer = new Peer(address()), mine = () => this.peer === peer && live();
      peer.on('open', () => {
        if (!mine()) return; fails = 0; cb.wait();
        // Waiting anywhere but the first spot: look again now and then, or two players could miss each other
        if (spot) timer = setTimeout(() => { if (mine()) go(0, 0); }, 7000 + rand(5000));
      });
      peer.on('connection', c => {
        if (!mine()) { c.on('open', () => { c.send({ k: 'full' }); setTimeout(() => c.close(), 400); }); return; }
        clearTimeout(timer); this.wire(c, 'host', () => go(0, 200));
        c.on('open', () => setTimeout(() => { if (this.peer === peer && this.conn === c) peer.disconnect(); }, 1500));
      });
      peer.on('error', e => { if (!mine()) return; if (e.type === 'unavailable-id') go(spot, 0, knock); else trouble(e); });
      peer.on('disconnected', () => { if (mine() && !peer.destroyed) go(spot, 600); });
    };
    const knock = () => {
      const peer = this.peer = new Peer(), mine = () => this.peer === peer && this.run === run; let hello = false;
      peer.on('open', () => {
        if (!mine()) return; const c = peer.connect(address(), { reliable: true, serialization: 'json' });
        // Nobody answers: the player there has just vanished, so try the next spot
        timer = setTimeout(() => { if (mine() && !hello) { this.conn = null; go(spot + 1, 0); } }, 7000);
        c.on('data', m => { if (hello || !mine() || !m) return; hello = true; clearTimeout(timer); if (m.k === 'full') { this.conn = null; go(spot, 700 + rand(900)); } });
        this.wire(c, 'guest', () => { if (mine() && !hello) go(spot, 500 + rand(500)); });
      });
      peer.on('error', e => { if (!mine() || hello) return; this.conn = null; if (e.type === 'peer-unavailable') go(spot, rand(100, 700)); else trouble(e); });
    };
    claim();
  },
  // lost(): the connection ended before the game began
  wire(c, role, lost) {
    this.conn = c; let up = false; const cb = this.on;
    c.on('open', () => { if (this.conn !== c) return; up = true; this.role = role; cb.join(role); });
    c.on('data', m => { if (this.conn === c && m && typeof m === 'object' && m.k !== 'full') cb.data(m); });
    const wait = role === 'host' && setTimeout(() => { if (!up && this.conn === c) { this.conn = null; c.close(); lost(); } }, 9000);
    c.on('close', () => { clearTimeout(wait); if (this.conn !== c) return; this.conn = null; if (up) cb.close(); else lost(); });
    c.on('error', () => { /* 'close' follows and is what the game reacts to */ });
  },
  send(m) { if (this.conn && this.conn.open) this.conn.send(m); },
  busy() { const d = this.conn && this.conn.dataChannel; return d && d.bufferedAmount > 60000; },
  close() { const p = this.peer; this.run = null; this.conn = null; this.peer = null; this.role = null; this.on = null; if (p) p.destroy(); },

  // ---- host side ----
  pack(w, ack) {
    const m = {
      k: 's', ack, t: r2(w.t), tt: r2(w.tt), c: r2(w.clock), st: r2(Math.max(0, w.stopT)),
      p: w.players.map(p => [PF.map(f => num(p[f])), STK.map(k => r1(Math.max(0, p.st[k]))), p.abil.map(a => [a.id, r1(a.cd), a.n]), r1(p.cx), r1(p.cy)]),
      e: w.enemies.slice(0, 48).map(e => [e.id, ETYPES.indexOf(e.type), Math.round(e.x), Math.round(e.y), Math.round(e.vx), Math.round(e.vy), Math.round(e.hp), Math.round(e.maxhp), e.face, r2(e.tele), r1(e.pile), r1(e.spawnT), STK.reduce((b, k, i) => b | (e.st[k] > 0 ? 1 << i : 0), 0), e.team, (e.flash > 0 ? 1 : 0) | (e.mark ? 2 : 0) | (e.pin ? 4 : 0), Math.round(e.s)]),
      j: w.projs.slice(0, 70).map(j => JF.map(f => num(j[f]))),
      z: w.zones.filter(z => z.k !== 'gad' || z.r > 0 || z.burn > 0 || z.blue & GAD.TETHER).slice(0, 40).map(z => ZF.map(f => num(z[f])).concat(z.src ? z.src.i : -1)),
      k2: w.picks.map(k => [k.id, k.k, Math.round(k.x), Math.round(k.y), r1(k.life)]),
      f: w.fallers.map((f, i) => [i, f.st, Math.round(f.y)]).filter(f => f[1]),
      ch: w.map.checks.map(c => c.on ? 1 : 0),
    };
    return m;
  },
  // ---- guest side ----
  unpack(w, m, me, game) {
    w.t = m.t; w.clock = m.c; w.stopT = m.st;
    if (Math.abs(w.tt - m.tt) > .25) w.tt = m.tt; else w.tt = lerp(w.tt, m.tt, .1);
    m.p.forEach((a, i) => {
      const p = w.players[i]; if (!p) return;
      const own = i === me, acked = m.ack >= game.lastAct, wasDead = p.dead, o = { x: p.x, y: p.y };
      const srv = {}; PF.forEach((f, j) => { srv[f] = BOOLS.has(f) ? !!a[0][j] : a[0][j]; });
      for (const f of PF) {
        if (own && !wasDead && !srv.dead && (PREDICTED.has(f) || (AFTER_ACK.has(f) && !acked))) continue;
        if (!own && (f === 'x' || f === 'y')) { p['t' + f] = srv[f]; if (hyp(srv.x - p.x, srv.y - p.y) > 260) p[f] = srv[f]; continue; }
        p[f] = srv[f];
      }
      STK.forEach((k, j) => { p.st[k] = a[1][j]; });
      p.abil = a[2].filter(q => ABIL[q[0]]).map(q => ({ id: q[0], cd: q[1], n: q[2] }));
      if (!own) { p.cx = a[3]; p.cy = a[4]; return; }
      if (wasDead || srv.dead) { game.hist.length = 0; return; }
      // Reconcile: compare with where we predicted we would be at the acknowledged input
      const h = game.hist, k = h.findIndex(q => q.n === m.ack); if (k < 0) return;
      const ex = srv.x - h[k].x, ey = srv.y - h[k].y, evx = srv.vx - h[k].vx, evy = srv.vy - h[k].vy, far = hyp(ex, ey) > 190;
      const g = far ? 1 : hyp(ex, ey) < 3 ? 0 : .22, gv = far || hyp(evx, evy) > 240 ? 1 : .12;
      p.x = o.x + ex * g; p.y = o.y + ey * g; p.vx += evx * gv; p.vy += evy * gv;
      for (let q = k; q < h.length; q++) { h[q].x += ex * g; h[q].y += ey * g; h[q].vx += evx * gv; h[q].vy += evy * gv; }
      h.splice(0, k);
      if (!far && w.hits(p.x, p.y, p.s - 2)) { p.x = o.x; p.y = o.y; }
    });
    const sync = (list, rows, make, set) => {
      const old = new Map(list.map(q => [q.id, q]));
      return rows.map(a => { let q = old.get(a[0]); const fresh = !q; if (fresh) q = make(a); set(q, a, fresh); return q; });
    };
    const pos = (q, x, y, fresh) => { q.tx = x; q.ty = y; if (fresh || hyp(q.x - x, q.y - y) > 240) { q.x = x; q.y = y; } };
    w.enemies = sync(w.enemies, m.e.filter(a => ETYPES[a[1]]), a => { const t = ETYPES[a[1]], D = ENEMY[t]; return { id: a[0], type: t, fam: D.fam, boss: D.boss || 0, s: D.s, m: D.m, st: {}, anim: 0 }; },
      (e, a, f) => { pos(e, a[2], a[3], f); e.vx = a[4]; e.vy = a[5]; e.hp = a[6]; e.maxhp = a[7]; e.face = a[8]; e.tele = a[9]; e.pile = a[10]; e.spawnT = a[11]; STK.forEach((k, i) => { e.st[k] = a[12] >> i & 1; }); e.team = a[13]; e.flash = a[14] & 1 ? .1 : 0; e.mark = a[14] >> 1 & 1; e.pin = a[14] >> 2 & 1; e.s = a[15]; });
    w.projs = sync(w.projs, m.j, () => ({}), (q, a, f) => { JF.forEach((k, i) => { if (k !== 'x' && k !== 'y') q[k] = a[i]; }); pos(q, a[2], a[3], f); });
    w.zones = sync(w.zones, m.z, () => ({}), (q, a, f) => { ZF.forEach((k, i) => { if (k !== 'x' && k !== 'y') q[k] = a[i]; }); q.src = w.players[a[ZF.length]] || null; pos(q, a[2], a[3], f); });
    w.picks = sync(w.picks, m.k2, () => ({ age: 1 }), (q, a, f) => { q.id = a[0]; q.k = POWER[a[1]] ? a[1] : 'heart'; pos(q, a[2], a[3], f); q.life = a[4]; });
    w.fallers.forEach(f => { f.st = 0; f.y = f.y0; }); m.f.forEach(a => { const f = w.fallers[a[0]]; if (f) { f.st = a[1]; f.y = a[2]; } });
    m.ch.forEach((v, i) => { if (w.map.checks[i]) w.map.checks[i].on = v; });
  },
  // Between snapshots: carry on moving and ease toward the last known position
  coast(w, d, me) {
    const go = q => { if (q.tx === undefined) return; q.tx += (q.vx || 0) * d; q.ty += (q.vy || 0) * d; q.x = damp(q.x + (q.vx || 0) * d, q.tx, 16, d); q.y = damp(q.y + (q.vy || 0) * d, q.ty, 16, d); };
    w.enemies.forEach(go); w.projs.forEach(q => { go(q); q.age += d; });
    w.zones.forEach(z => { if (z.follow === 1 && z.src) { z.x = z.src.x; z.y = z.src.y; z.a += ({ halo: 7, wheel: 2.8, spin: 16 }[z.k] || 0) * d; } else go(z); z.life -= d; z.age += d; });
    w.picks.forEach(q => { q.x = damp(q.x, q.tx, 14, d); q.y = damp(q.y, q.ty, 14, d); });
    w.players.forEach((p, i) => { if (i !== me) go(p); });
  },
  // Snapshots go out as JSON, whose channel limit is about 16 KB per message
  sendSnap(m, fx, tiles) {
    m.x = fx; m.l = tiles;
    let s = JSON.stringify(m);
    while (s.length > 15000 && (m.x.length || m.z.length > 8 || m.j.length > 12)) { m.x = m.x.slice(0, m.x.length >> 1); if (!m.x.length) { m.z = m.z.slice(0, 8); m.j = m.j.slice(0, m.j.length >> 1); } s = JSON.stringify(m); }
    this.send(m);
  },
};
