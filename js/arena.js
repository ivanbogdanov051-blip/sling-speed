'use strict';
// The game inside IU Arena: rooms, progress and playing time go through globalThis.IUArena. js/site.js is the same
// thing for the author's site. tools/build-arena.js puts this file into arena/ in place of site.js and PeerJS.
// In Arena's preview IUArena is missing: everything but online play works, progress lasts until the page closes.
const Plat = {
  // Other players see your name, so in Arena it is picked from a list instead of typed
  names: ['Square', 'Boxy', 'Cubit', 'Quad', 'Pixel', 'Comet', 'Rocket', 'Sparky', 'Bouncer', 'Zippy', 'Flash', 'Turbo', 'Cosmo', 'Nova', 'Blaze', 'Frosty', 'Pepper', 'Domino', 'Waffle', 'Biscuit', 'Pickle', 'Noodle', 'Marble', 'Bubble'],
  // IU rooms are meant for about 20 messages a second. patience: how long to wait for a player who has lost the connection
  rate: 1 / 18, inRate: 1 / 17, patience: 25, holdAfter: 5, catchUp: 1, tick: null,
  KEY: 'progress.v1', mem: new Map(), rev: null, raw: null, wrote: 0, timer: 0, locked: false,
  get iu() { return globalThis.IUArena; },

  // ---- progress: one JSON text under progress.v1 ----
  read(k) { return this.iu ? this.iu.storage.getItem(k) : this.mem.get(k); },
  write(k, v) { return this.iu ? this.iu.storage.setItem(k, v) : this.mem.set(k, v); },
  ready(f) {
    if (this.iu) this.iu.on('saved', m => { this.rev = m && m.rev; });
    addEventListener('pagehide', () => this.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    const v = this.read(this.KEY); if (v && typeof v.then === 'function') v.then(s => { this.raw = s; }, () => { this.locked = true; }).then(f); else { this.raw = v; f(); }
  },
  parse(s) { let d; try { d = JSON.parse(s); } catch { return null; } return d && typeof d === 'object' && !Array.isArray(d) ? d : null; },
  // Takes over only what has the right type and range
  clean(d) {
    const o = {}, one = (v, l, or) => l.includes(v) ? v : or, num = (v, a, b, or) => typeof v === 'number' && v >= a && v <= b ? v : or, c = d.cfg, s = d.set;
    if (c && typeof c === 'object') o.cfg = { mode: one(c.mode, Object.keys(MODES), 'survival'), who: one(c.who, ['solo', 'bot'], 'solo'), bots: one(c.bots, [1, 2, 3, 4, 5], 1), diff: one(c.diff, [0, 1, 2], 1), arena: one(c.arena, ARENAS.map(a => a[0]), 'rooftops'), course: one(c.course, COURSES.map((_, i) => i), 0) };
    if (s && typeof s === 'object') o.set = { mus: num(s.mus, 0, 1, .45), sfx: num(s.sfx, 0, 1, .7), shake: num(s.shake, 0, 1, 1), aim: one(s.aim, ['pull', 'push'], 'pull'), q: one(s.q, ['auto', 'high', 'low'], 'auto'), side: one(s.side, ['right', 'left'], 'right'), vib: one(s.vib, [0, 1], 1) };
    o.best = {}; for (const m in MODES) for (const id of m === 'rush' ? COURSES.map((_, i) => 'course' + i) : ARENAS.map(a => a[0])) { const v = num(d.best && d.best[m + ':' + id], .1, 1e6); if (v) o.best[m + ':' + id] = v; }
    o.seen = {}; for (const id in d.seen || {}) if (UP[id]) o.seen[id] = 1;
    o.name = this.name(d.name); o.skin = one(d.skin, SKINS.map((_, i) => i), 0); o.maps = 2; if (d.taught) o.taught = 1; return o;
  },
  load() {
    const s = this.raw; if (s == null || s === '') return {}; const d = this.parse(s);
    if (!d) { this.write(this.KEY + '.damaged', String(s).slice(0, 60000)); return {}; }
    if (d.v > 1) this.locked = true; // written by a newer version of the game: use what we understand, never overwrite it
    return this.clean(d);
  },
  save(d) { this.d = d; const wait = 400 - (performance.now() - this.wrote); if (wait <= 0 || !this.wrote) this.flush(); else if (!this.timer) this.timer = setTimeout(() => this.flush(), wait); },
  // Records and discoveries only ever grow, so a tab left open since yesterday cannot take away newer ones
  flush() {
    clearTimeout(this.timer); this.timer = 0; const d = this.d; if (!d || this.locked) return; this.wrote = performance.now();
    const put = s => {
      const was = this.parse(s); if (was && was.v > 1) { this.locked = true; return; }
      if (was) { const o = this.clean(was); Object.assign(d.seen, o.seen); for (const k in o.best) d.best[k] = !d.best[k] ? o.best[k] : k.startsWith('rush:') ? Math.min(d.best[k], o.best[k]) : Math.max(d.best[k], o.best[k]); }
      const t = JSON.stringify({ v: 1, ...d }); if (t !== s) this.write(this.KEY, t);
    };
    const s = this.read(this.KEY); if (s && typeof s.then === 'function') s.then(put, () => {}); else put(s);
  },
  digest() { const d = Store.d, c = d.cfg, b = Object.values(d.best); return [c ? [c.mode, c.who, c.diff, c.arena, c.course].join('/') : 'new', d.name, d.skin, b.length, r1(b.reduce((s, v) => s + v, 0)), Object.keys(d.seen).length, d.taught ? 1 : 0].join('|'); },

  name(n) { return this.names.includes(n) ? n : 'Square'; },
  // Two players with the same name are told apart by a number
  shown(n) { return this.names.includes(n.replace(/ [2-6]$/, '')) ? n : 'Square'; },
  playing(on) { document.documentElement.dataset.iuPlaying = String(on); },
  busy(c) { return c.busy(); },
  // No worker here: a hidden tab is kept going by a timer and by every message from the other players
  clock(f) { this.tick = f; setInterval(f, 250); },
  invited: () => null,

  // ---- finding each other ----
  waitText: 'Waiting for your friends to type in the code…',
  friendTip: 'To play with friends, press Invite friends and tell them the code. They press Play online, then I have a code.',
  screenTip: '',
  finding(cfg, room) {
    const copy = () => { const r = document.createRange(), s = getSelection(); r.selectNodeContents($('roomCode')); s.removeAllRanges(); s.addRange(r); let ok = false; try { ok = document.execCommand('copy'); } catch { /* shown below */ } UI.toast(ok ? 'Code copied. Send it to your friends.' : 'Copying is blocked here. Read the code out to your friends.'); };
    if (room) return { text: 'Up to 5 friends can type in this code. The game starts with the first one, the others join while you play. Show it only to them.', nodes: [el('p', { id: 'roomCode', cls: 'code', text: room.match(/.{1,4}/g).join(' ') })], btns: [UI.btn('Copy the code', copy, true)] };
    return { text: '', nodes: [], btns: this.iu ? [UI.btn('Invite friends', () => game.online(cfg, this.iu.roomCode()), true), UI.btn('I have a code', () => this.enter(cfg))] : [] };
  },
  enter(cfg) {
    game.role = null; Net.close(); const inp = el('input', { type: 'text', id: 'codeIn', cls: 'code', maxlength: 20, placeholder: '0000 0000 0000', 'aria-label': 'Code from your friend', autocomplete: 'off', spellcheck: 'false' }), note = el('p', { cls: 'wait', text: 'Your friend sees the code after pressing Invite friends.' });
    const go = () => { const c = inp.value.toUpperCase().replace(/[^0-9A-F]/g, ''); if (c.length !== 12) { note.textContent = 'A code has 12 characters: digits and the letters A to F.'; return; } game.online(cfg, c); };
    inp.onkeydown = e => { if (e.key === 'Enter') go(); }; UI.dialog('Play with friends', [inp, note, el('div', { cls: 'row' }, UI.btn('Join', go, true), UI.btn('Back', () => game.online(cfg)))]); inp.focus();
  },
};

// Rooms of up to six. IU decides who gets in and names a host. That player starts the match and runs it to the end exactly as on the
// author's site, even if IU names another host later. Whoever enters the room during a match is told by its host to join in.
// Messages carry a sender id and a number, so nothing is ever processed twice.
Object.assign(Net, {
  listening: false,
  find(mode, code, cb) {
    this.close(); this.on = cb; const iu = Plat.iu;
    if (!iu) return cb.error('Online play works once the game is opened in IU Arena.');
    const s = this.run = { mode: (code ? 'friend' : mode) + '-v' + NET_V, self: null, id: Math.random().toString(36).slice(2, 10), n: 0, off: false, hi: 0, room: null, here: null };
    this.id = s.id; this.peer = { destroy() { clearInterval(s.hi); iu.leave(); } };
    if (!this.listening) { this.listening = true; iu.on('room', r => this.onRoom(r)); iu.on('message', m => this.onMessage(m)); iu.on('offline', () => this.onOffline()); iu.on('roomError', e => this.onRoomError(e)); }
    try { iu.join({ mode: s.mode, limit: MAXP, ...(code ? { code } : {}) }); } catch (e) { console.warn(e); this.onRoomError({}); }
  },
  // from: the player's page, new after a reload. seen: its last message. ack: our last message it has seen. parts: a long message on its way
  link(id) {
    const s = this.run, l = { from: null, seen: 0, ack: s.n, stall: 0, away: false, parts: null, get open() { return !this.away; } };
    l.busy = () => { if (s.n - l.ack < 30 || l.stall > 30) { l.stall = 0; return false; } l.stall++; return true; };
    l.send = d => { if (s.off) return; try { Plat.iu.sendTo(id, { i: s.id, n: ++s.n, a: l.seen, d }); } catch (e) { console.warn(e); } };
    this.links.set(id, l); return l;
  },
  // One message for everybody in the room. IU allows 8192 characters there, so longer ones go in numbered parts
  cast(d) {
    const s = this.run; if (s.off) return; const out = d => { try { Plat.iu.send({ i: s.id, n: ++s.n, d }); } catch (e) { console.warn(e); } }, t = JSON.stringify(d); if (t.length < 7600) return out(d);
    const l = []; for (let i = 0; i < t.length;) { let n = 7400; while (JSON.stringify(t.slice(i, i + n)).length > 7500) n -= 200; l.push(t.slice(i, i + n)); i += n; } l.forEach((x, i) => out({ k: 'part', p: i, of: l.length, x }));
  },
  drop(id) { this.links.delete(id); },
  onRoom(r) {
    const s = this.run, cb = this.on; if (!s || !r || !Array.isArray(r.players) || (r.mode && r.mode !== s.mode)) return;
    s.self = r.self; s.room = r; const others = r.players.map(p => p.id).filter(i => i !== r.self), back = s.off, menu = game.phase === 'menu'; s.off = false;
    for (const i of others) if (!this.links.has(i)) this.link(i);
    if (!menu) { // a match is on
      if (this.role === 'host') this.callIn(); if (back) cb.back();
      for (const [i, l] of this.links) { const gone = !others.includes(i); if (gone !== l.away) { l.away = gone; if (gone) cb.away('Waiting for the other player to come back…', i); else cb.back(i); } } return;
    }
    clearInterval(s.hi); for (const i of [...this.links.keys()]) if (!others.includes(i)) this.links.delete(i); if (!others.includes(s.here)) s.here = null;
    if (!others.length) { this.host = this.role = null; cb.wait(); return; }
    if (!s.here && r.host === r.self) { this.host = null; this.role = 'host'; cb.join('host'); } else this.follow(s.here || r.host);
  },
  // The host may not know about us yet: keep saying hello until it answers
  follow(id) {
    const s = this.run, cb = this.on; clearInterval(s.hi); if (!this.links.has(id)) this.link(id); this.host = id; this.role = 'guest'; cb.join('guest', id);
    s.hi = setInterval(() => { if (this.run !== s || game.phase !== 'menu') clearInterval(s.hi); else if (this.role === 'guest') cb.join('guest', this.host); }, 900);
  },
  // The host of a running match tells everyone in the room who is not playing yet
  callIn() { for (const [i, l] of this.links) if (l.open && !game.friendOf(i)) l.send({ k: 'here' }); },
  onMessage(m) {
    const s = this.run, p = m && m.data; if (!s || !p || typeof p !== 'object' || typeof p.i !== 'string' || !Number.isInteger(p.n) || !p.d || typeof p.d !== 'object') return;
    const l = this.links.get(m.from) || (s.room && s.room.players.some(q => q.id === m.from) && m.from !== s.self && this.link(m.from)); if (!l) return; let d = p.d;
    if (p.i !== l.from) { if (l.from && !['hi', 'start', 'here'].includes(d.k)) return; l.from = p.i; l.seen = 0; l.parts = null; } // that player has reloaded the game
    if (p.n <= l.seen) return; l.seen = p.n; if (Number.isInteger(p.a) && p.a <= s.n) l.ack = Math.max(l.ack, p.a); s.off = false;
    if (d.k === 'part') { if (d.p === 0) l.parts = []; if (!l.parts || l.parts.length !== d.p || typeof d.x !== 'string') { l.parts = null; return; } l.parts.push(d.x); if (d.p + 1 < d.of) return; try { d = JSON.parse(l.parts.join('')); } catch { return; } finally { l.parts = null; } }
    if (d.k === 'here') { if (game.phase === 'menu' && s.here !== m.from) { s.here = m.from; this.follow(m.from); } return; }
    if (this.role === 'guest' && m.from !== this.host) return;
    this.on.data(d, m.from); if (document.hidden && Plat.tick) Plat.tick();
  },
  onOffline() { const s = this.run; if (!s) return; s.off = true; if (game.phase === 'menu') { clearInterval(s.hi); this.links.clear(); s.here = null; this.host = this.role = null; } this.on.away('Connection lost. Reconnecting…'); },
  onRoomError(e) { const s = this.run; if (!s || game.phase !== 'menu') return; this.on.error(e && e.reason === 'full' ? 'This room is already full.' : 'Could not enter the room. Try again.'); },
});

// What Arena's automatic check may call. All of it goes through the same functions as the buttons.
const wait = ms => new Promise(r => setTimeout(r, ms));
globalThis.IUArenaTest = {
  state: () => (game.phase === 'menu' ? 'menu' : game.paused ? 'paused' : game.phase === 'count' ? 'play' : game.phase) + ':' + game.slings,
  save() { Store.save(); Plat.flush(); return Plat.digest(); },
  progress: () => Plat.digest(),
  async join() { if (isOnline() || Net.run) return true; if (game.phase !== 'menu') game.toMenu(); game.online({ mode: 'survival', diff: 1, map: 'rooftops' }, null, 'test'); for (let i = 0; i < 100 && !(Net.run && Net.run.room); i++) await wait(100); return !!(Net.run && Net.run.room); },
  async send() { const ok = () => isOnline() && game.phase === 'play' && !game.hold && !game.w.players[game.me].dead && game.w.players[game.me].slings > 0; for (let i = 0; i < 200 && !ok(); i++) await wait(100); if (!ok()) return false; const n = game.slings; game.release(.5, -.86, .6); return game.slings > n; },
  received: () => game.got,
};
