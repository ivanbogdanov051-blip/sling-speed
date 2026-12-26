'use strict';
const PRED_FX = new Set(['sling', 'dash', 'full', 'empty', 'bounce', 'land', 'sonic', 'pad', 'portal', 'splash']);
const KOS = 5, UP_EVERY = 60, UP_GAP = 8, PICK_TIME = 25; // UP_GAP: shortest time between two choices, however fast you kill
const isOnline = () => game.role === 'host' || game.role === 'guest';

const game = {
  w: null, me: 0, role: null, phase: 'menu', cfg: null, nextUp: UP_EVERY, lastUp: 0, r: null, bots: [], hist: [], seq: 0, lastAct: 0, evq: [], ack: 0, snapT: 0, inT: 0, paused: false, pend: null, slings: 0, fpsT: 0, fps: 16, hold: '', got: 0, acts: 0, round: 0, last: null, stuck: 0,

  boot() {
    Store.load(); this.r = new Renderer($('cv')); UI.init(); this.applySettings(); Fx.onBoss = n => UI.banner(n, 2300);
    addEventListener('resize', () => this.r.resize()); if (window.ResizeObserver) new ResizeObserver(() => this.r.resize()).observe($('cv')); Input.init();
    // On phones, swiping back pauses the game instead of leaving the page
    addEventListener('popstate', () => { if (this.phase === 'menu') return; nav(() => history.pushState({ g: 1 }, '')); if (this.phase === 'play' && $('dlg').hidden) this.pause(); }); this.attract();
    // Phones deliver frames a little unevenly: small wobbles are evened out so movement stays smooth
    let last = performance.now(), ev = 1 / 60; const loop = now => { requestAnimationFrame(loop); let d = clamp((now - last) / 1000, 0, .05); last = now; if (Math.abs(d - ev) < .006) { ev += (d - ev) * .15; d = ev; } else ev = lerp(ev, d, .15); this.tick(d, true); }; requestAnimationFrame(loop);
    // Browsers pause hidden tabs. Online games go on without drawing.
    let lt = performance.now(); Plat.clock(() => { const n = performance.now(); let d = Math.min(Plat.catchUp, (n - lt) / 1000); lt = n; if (document.hidden && isOnline()) for (; d > 1e-4; d -= .05) this.tick(Math.min(.05, d), false); });
    document.addEventListener('visibilitychange', () => { if (Snd.ac && !isOnline()) { if (document.hidden) Snd.ac.suspend(); else Snd.ac.resume().catch(() => {}); } if (document.hidden && this.phase === 'play' && !isOnline()) this.pause(); });
    const inv = Plat.invited(); if (inv) this.online(...inv);
  },
  applySettings() { const s = Store.d.set; Fx.vib = s.vib; document.body.classList.toggle('lefty', s.side === 'left'); Snd.vol = s.sfx; Snd.mvol = s.mus; Snd.setVol(); this.r.q = s.q === 'low' ? (TOUCH ? 1.25 : .8) : s.q === 'high' ? (TOUCH ? 3 : 2) : TOUCH ? 2 : 1.5; this.tune = null; Fx.lite = s.q === 'low'; Fx.amount = s.q === 'low' ? .5 : TOUCH && s.q === 'auto' ? .75 : 1; Fx.max = Fx.lite ? 420 : TOUCH ? 800 : 1400; this.r.resize(); },
  // Two bots play behind the menu
  attract() {
    Fx.silent = true; const id = pick(['aurora', 'rooftops', 'peak', 'glacier', 'temple']), w = new World(getMap(id), { mode: 'duel', solo: false }); const sk = randi(0, 7);
    for (let i = 0; i < 2; i++) { const p = makePlayer(i, { name: '', skin: (sk + i * 3) % 8, team: i }); p.ai = new Bot(p, 1); w.addPlayer(p); for (const u of [['r:wall:star', 'dashfire', 'r:sling:disc'], ['a:storm', 'recoil', 'r:kill:frost']][i]) giveUpgrade(w, p, u); }
    this.w = w; this.me = 0; Fx.me = -1; Fx.clear(); this.phase = 'menu'; this.r.setWorld(w); this.r.cam.x = w.pw / 2; this.r.cam.y = w.ph / 2; Snd.music(true, w.map.theme); Snd.heat = .15;
  },

  // ---- starting games ----
  setup() { const c = UI.cfg; return { mode: c.mode, diff: c.diff, map: c.mode === 'rush' ? 'course' + c.course : c.arena, who: c.who }; },
  launch(cfg = this.setup()) {
    this.role = null; Net.close(); this.begin(cfg, [{ name: Store.d.name, skin: Store.d.skin }].concat(cfg.who === 'bot' ? [{ name: pick(BOT_NAMES), skin: (Store.d.skin + randi(1, 7)) % 8, bot: true }] : []), 0);
  },
  begin(cfg, who, me) {
    if (TOUCH) nav(() => { if (!history.state?.g) history.pushState({ g: 1 }, ''); }); this.setHold(''); this.got = this.acts = this.stuck = 0; UI.closeDialog(); UI.pickHide(); $('menu').hidden = true; $('hud').hidden = false; $('hint').hidden = true; this.cfg = cfg; this.me = Fx.me = me; Fx.clear(); Fx.silent = false; Fx.red = 0;
    const guest = this.role === 'guest', w = this.w = new World(getMap(cfg.map), { mode: cfg.mode, diff: cfg.diff, solo: !isOnline() && who.length === 1, remote: guest });
    who.forEach((o, i) => { const p = makePlayer(i, { name: String(o.name || 'Friend').slice(0, 14), skin: SKINS[o.skin] ? o.skin : 1, team: cfg.mode === 'duel' ? i : 0 }); if (o.bot && !guest) p.ai = new Bot(p, cfg.mode === 'duel' ? cfg.diff : 2); w.addPlayer(p); });
    this.nextUp = UP_EVERY; this.lastUp = 0; this.hist = []; this.seq = this.ack = this.lastAct = 0; this.evq = []; this.paused = false; this.pend = null; this.slings = 0; UI.slotEls = []; Input.reset(); this.r.setWorld(w); Snd.music(true, w.map.theme);
    this.phase = 'count'; this.count = cfg.mode === 'duel' || isOnline() ? 3 : 1; this.shown = 99; $('cv').focus?.();
  },
  toMenu(msg) { this.setHold(''); if (isOnline() && Net.conn) { Net.send({ k: 'bye' }); const run = Net.run; setTimeout(() => { if (Net.run === run && this.phase === 'menu') Net.close(); }, 150); } else Net.close(); this.role = null; UI.closeDialog(); UI.pickHide(); $('hud').hidden = true; $('hint').hidden = true; $('banner').hidden = true; $('menu').hidden = false; this.paused = false; UI.menu(); this.attract(); nav(() => { if (history.state?.g) history.back(); }); if (msg) UI.toast(msg, 5000); },

  // ---- online ----
  // room: only set for a private game with a friend. queue: which players to be matched with, normally those in the same mode
  online(cfg, room, queue = cfg.mode) {
    this.role = null; this.friend = null; UI.finding(cfg, room);
    Net.find(queue, room, {
      wait: () => { this.role = null; UI.findNote(room ? Plat.waitText : 'You are in line. Waiting for another player…'); },
      join: role => { this.role = role; UI.findNote('Found someone. Starting…'); if (role === 'guest') Net.send({ k: 'hi', id: Net.id, name: Store.d.name, skin: Store.d.skin }); },
      away: s => { if (this.phase === 'menu') { this.role = null; UI.findNote(s); } else this.setHold(s); },
      back: () => { if (this.hold) { this.setHold(''); this.catchUp(); } },
      data: m => { if (this.role === 'host') this.onHost(m, cfg); else try { this.onGuest(m); } catch (e) { console.error('Bad message from host', e); } },
      close: () => { if (this.phase === 'menu') this.online(cfg, room, queue); else if (this.role === 'guest') this.toMenu('The other player left.'); else this.friendLeft(); },
      error: t => { this.role = null; Net.close(); UI.findFail(t, cfg, room, queue); },
    });
  },
  // Freezes an online match while somebody's connection is down
  setHold(s) { if (this.hold === s) return; this.hold = s; const h = $('hint'); h.hidden = !s; if (s) { h.textContent = s; Input.reset(); } },
  // After a gap messages may be missing: the guest asks for everything, the host sends everything
  catchUp() { this.quiet = 0; if (this.phase === 'menu') return; if (this.role === 'guest') Net.send({ k: 'sync' }); else if (this.role === 'host') this.resync(); },
  heard() { this.quiet = 0; if (this.hold) { this.setHold(''); this.catchUp(); } },
  resync() {
    const w = this.w, q = this.pend; Net.send({ ...this.first, back: 1 }); w.players.forEach((p, i) => Net.send({ k: 'up', i, l: p.upList })); this.netT = Net.allTiles(w, this.cfg.map); this.snapT = 0;
    if (this.phase === 'pick') { if (q && !q.done[1]) this.sendPick(); } else if (this.phase === 'over') Net.send(this.last); else Net.send({ k: 'go' });
  },
  onHost(m, cfg) {
    this.heard(); if (m.k === 'ping') return;
    const w = this.w, p = w && w.players[1];
    if (m.k === 'hi') {
      if (this.phase !== 'menu') { if (m.id && this.friend && m.id !== this.friend.id) { this.friend.id = m.id; this.resync(); } return; } // came back after reloading the page
      this.friend = { id: m.id, name: Plat.name(String(m.name || 'Friend').slice(0, 14)), skin: SKINS[m.skin] ? m.skin : 1 }; this.startOnline(cfg); return;
    }
    if (m.k === 'sync' && this.phase !== 'menu') return this.resync();
    if (this.phase === 'menu' || !p) return;
    if (m.k === 'i') {
      const n = v => Number.isFinite(v) ? v : 0; this.ack = n(m.n); if (this.phase !== 'play') return; p.cx = n(m.cx); p.cy = n(m.cy); p.ch = !!m.ch && !p.dead; [p.ax, p.ay] = norm(n(m.ax), n(m.ay)); p.pw = clamp(n(m.pw), 0, 1);
      if (Array.isArray(m.ev)) for (const e of m.ev.slice(0, 8)) { this.got++; if (e[0] === 'r') { const [x, y] = norm(n(e[1]), n(e[2])); w.sling(p, x, y, clamp(n(e[3]), 0, 1), clamp(n(e[4]) | 0, 0, p.up.hyper ? 2 : 1)); } else if (e[0] === 's') w.shield(p); else if (e[0] === 'a') w.ability(p, n(e[1]) | 0); }
    } else if (m.k === 'picked') this.choose(1, m.id); else if (m.k === 'reroll') this.reroll(1); else if (m.k === 'bye') this.friendLeft();
  },
  startOnline(cfg) { const who = [{ name: Store.d.name, skin: Store.d.skin }, { name: this.friend.name, skin: this.friend.skin }]; if (who[0].skin === who[1].skin) who[1] = { ...who[1], skin: (who[1].skin + 1) % 8 }; this.first = { k: 'start', r: ++this.round, cfg: { mode: cfg.mode, diff: cfg.diff, map: cfg.map, who: 'host' }, who }; Net.send(this.first); this.begin(cfg, who, 0); },
  friendLeft() {
    if (this.role === 'guest') return this.toMenu('The other player left.');
    if (this.role !== 'host' || this.phase === 'menu') return; const p = this.w.players[1]; this.setHold('');
    this.role = null; Net.close(); if (this.phase === 'over') return UI.toast('The other player left.'); if (p) { p.ai = new Bot(p, 1); p.ch = false; p.name += ' (bot)'; UI.toast(p.name.replace(' (bot)', '') + ' left. A bot takes over.', 4500); if (this.pend && !this.pend.done[1]) this.choose(1, pick(this.pend.ids[1])); }
  },
  onGuest(m) {
    this.heard(); if (m.k === 'ping') return;
    const w = this.w;
    if (m.k === 'start') { if (!MODES[m.cfg.mode] || (m.back && m.r === this.round && this.phase !== 'menu')) return; this.round = m.r; return this.begin(m.cfg, m.who.slice(0, 2).map(o => ({ ...o, name: Plat.name(o.name) })), 1); }
    if (m.k === 'bye' || m.k === 'hi') return this.friendLeft(); if (this.phase === 'menu') return; // 'hi': the host has reloaded the page, the match is gone
    if (m.k === 's') { Net.unpack(w, m, this.me, this); this.nextUp = m.nu; this.got = m.ac | 0; for (const [i, t] of m.l) { if (t === -1) w.crumbs.set(i, { t: 1, st: 0 }); else { w.tiles[i] = t; w.crumbs.delete(i); } } runFx(m.x); if (this.phase === 'count' && this.count <= 0) this.phase = 'play'; }
    else if (m.k === 'up') { const p = w.players[m.i]; if (p) { p.upList = m.l.filter(id => UP[id]); p.up = {}; p.upList.forEach(id => { p.up[id] = 1; }); w.recalc(p); } }
    else if (m.k === 'pick') { this.phase = 'pick'; Input.reset(); UI.pick(m.ids.filter(i => UP[i]).slice(0, 7), m.title, 'The game waits for both of you.', id => { this.seen(id); Net.send({ k: 'picked', id }); UI.pickNote('Waiting for the other player…'); }, m.rr ? () => Net.send({ k: 'reroll' }) : null); }
    else if (m.k === 'go') { UI.pickHide(); this.phase = 'play'; this.hist.length = 0; }
    else if (m.k === 'over') { this.phase = 'over'; this.results(m); }
  },

  // ---- upgrades ----
  startPick(title) {
    const w = this.w; this.phase = 'pick'; Input.reset(); w.players.forEach(p => { p.ch = false; });
    const ids = w.players.map(p => makeOffers(p, w.map.feat, w.clock / 60)); this.pend = { ids, done: ids.map(() => false), t: PICK_TIME, title, rr: w.players.map(p => !!p.up.reroll) };
    if (this.role === 'host') this.sendPick();
    this.showPick();
    w.players.forEach((p, i) => { if (p.ai) { const s = ids[i].slice().sort((a, b) => UP[b].r - UP[a].r); this.choose(i, chance(.6) ? s[0] : pick(s)); } });
  },
  sendPick() { const q = this.pend; Net.send({ k: 'pick', ids: q.ids[1], title: q.title, rr: q.rr[1] }); },
  showPick() { const q = this.pend, l = q.ids[0]; UI.pick(l, q.title, isOnline() ? 'The game waits for both of you.' : TOUCH || Input.touch ? 'Tap a card.' : 'Press 1 to ' + l.length + ', or click a card.', id => { this.seen(id); this.choose(0, id); }, q.rr[0] ? () => this.reroll(0) : null); },
  // Loaded Dice: one fresh set of cards per choice
  reroll(i) { const q = this.pend; if (!q || q.done[i] || !q.rr[i]) return; q.rr[i] = false; q.ids[i] = makeOffers(this.w.players[i], this.w.map.feat, this.w.clock / 60); if (i === 0) this.showPick(); else this.sendPick(); },
  seen(id) { Store.d.seen[id] = 1; Store.save(); },
  choose(i, id) {
    const q = this.pend; if (!q || q.done[i] || !q.ids[i].includes(id)) return; q.done[i] = true; const p = this.w.players[i]; giveUpgrade(this.w, p, id); let extra = '';
    if (p.up.twofer && id !== 'twofer' && ++p.picksN % 2 === 0) { const rest = q.ids[i].filter(x => x !== id && canTake(p, UP[x], this.w.map.feat)); if (rest.length) { extra = pick(rest); giveUpgrade(this.w, p, extra); if (i === this.me) UI.toast('Two for One: you also get ' + UP[extra].n, 3200); } }
    if (this.role === 'host') Net.send({ k: 'up', i, l: p.upList });
    if (i !== this.me && this.w.players.length > 1) { const s = p.name + ' took ' + UP[id].n + (extra ? ' and ' + UP[extra].n : ''); if (q.done[this.me]) UI.toast(s, 2600); else UI.pickNote(s + '.'); } if (q.done.every(Boolean)) { this.pend = null; setTimeout(() => { if (this.phase !== 'pick') return; UI.pickHide(); this.phase = 'play'; if (this.role === 'host') Net.send({ k: 'go' }); }, 420); } else if (i === this.me) UI.pickNote('Waiting for the other player…');
  },

  // ---- pause and results ----
  pause() { if (this.phase !== 'play' && this.phase !== 'count') return; if (!isOnline()) this.paused = true; Input.reset(); this.showPause(); },
  showPause() { const p = this.w.players[this.me]; UI.dialog(isOnline() ? 'Menu' : 'Paused', [el('p', { text: isOnline() ? 'The match keeps running while this is open.' : THEMES[this.w.map.theme] ? this.w.map.name : '' }), ...(p.upList.length ? [el('b', { text: 'Your upgrades' }), UI.ups(p)] : [el('p', { text: `Your first upgrade arrives in ${Math.max(0, Math.ceil(this.nextUp - this.w.clock))} seconds.` })]), el('div', { cls: 'row' }, UI.btn('Resume', () => this.resume(), true), UI.btn('How to play', () => UI.help()), UI.btn('Settings', () => UI.settings()), UI.btn('Quit to menu', () => this.toMenu()))]); },
  resume() { UI.closeDialog(); this.paused = false; },
  finish(m) { if (this.phase === 'over') return; this.phase = 'over'; const w = this.w; m = { k: 'over', ...m, c: r1(w.clock), p: w.players.map(p => ({ s: p.score, kl: p.kills, ko: p.kos, d: p.deaths, v: Math.round(p.bestV) })) }; this.last = m; if (this.role === 'host') Net.send(m); this.results(m); },
  results(m) {
    const w = this.w, me = m.p[this.me] || m.p[0], key = this.cfg.mode + ':' + this.cfg.map, b = Store.d.best, mode = this.cfg.mode, st = (n, v) => el('div', {}, el('b', { text: String(v) }), n); let title, body = [], note = ''; Input.reset(); Snd.music(false);
    if (mode === 'survival') { title = 'You lasted ' + fmtTime(m.c); if (m.c > (b[key] || 0)) { note = b[key] ? `New best. Your old record was ${fmtTime(b[key])}.` : 'First time on the board for this map.'; b[key] = m.c; } else note = `Your best here is ${fmtTime(b[key])}.`; body = [st('Score', m.p.reduce((s, q) => s + q.s, 0).toLocaleString('en')), st('Destroyed', m.p.reduce((s, q) => s + q.kl, 0)), st('Top speed', Math.round(me.v / T) + ' m/s')]; Snd.play('lose'); }
    else if (mode === 'rush') { title = 'Finished in ' + fmtTime(m.c); if (!b[key] || m.c < b[key]) { note = b[key] ? `New best. Your old record was ${fmtTime(b[key])}.` : 'Your first time on this course.'; b[key] = m.c; } else note = `Your best here is ${fmtTime(b[key])}.`; body = [st('Falls and knockouts', me.d), st('Destroyed', me.kl), st('Top speed', Math.round(me.v / T) + ' m/s')]; Snd.play('win'); }
    else { const win = m.win === this.me; title = win ? 'You win the duel' : `${w.players[1 - this.me].name} wins`; if (win) b[key] = (b[key] || 0) + 1; body = [st('Knockouts', `${me.ko} : ${m.p[1 - this.me].ko}`), st('Match time', fmtTime(m.c)), st('Top speed', Math.round(me.v / T) + ' m/s')]; Snd.play(win ? 'win' : 'lose'); }
    Store.save(); const btns = [], guest = this.role === 'guest', again = cfg => this.role === 'host' ? this.startOnline(cfg) : (UI.cfg.course = cfg.mode === 'rush' ? +cfg.map.slice(6) : UI.cfg.course, this.begin(cfg, w.players.map((p, i) => ({ name: p.name, skin: p.skin, bot: i !== this.me })), 0)); const n = mode === 'rush' ? +this.cfg.map.slice(6) + 1 : 99;
    if (!guest) { if (n < COURSES.length) btns.push(UI.btn('Next: ' + COURSES[n][0], () => again({ ...this.cfg, map: 'course' + n }), true), UI.btn('Run it again', () => again(this.cfg))); else btns.push(UI.btn(mode === 'duel' ? 'Rematch' : 'Play again', () => again(this.cfg), true)); } btns.push(UI.btn('Main menu', () => this.toMenu()));
    setTimeout(() => { if (this.phase !== 'over' || this.w !== w) return; const p = w.players[this.me]; UI.dialog(title, [el('p', { text: note }), el('div', { cls: 'stats' }, ...body), ...(guest ? [el('p', { text: w.players[0].name + ' can start the next round.' })] : []), ...(p.upList.length ? [el('b', { text: 'Your build' }), UI.ups(p)] : []), el('div', { cls: 'row' }, ...btns)]); }, 900);
  },

  // ---- input actions ----
  // dir: aim chosen by dragging an ability button on a touch screen
  act(k, i, dir) { if (this.phase !== 'play' || this.paused || this.hold || this.w.players[this.me].dead) return; if (dir) { const p = this.w.players[this.me]; Input.held = { dir, t: .2 }; p.cx = p.x + dir[0] * 340; p.cy = p.y + dir[1] * 340; } if (this.role === 'guest') { this.evq.push(k === 's' ? ['s'] : ['a', i]); return; } const p = this.w.players[this.me]; this.acts++; if (k === 's') this.w.shield(p); else this.w.ability(p, i); },
  release(ax, ay, pw) {
    const w = this.w, p = w.players[this.me]; if (this.phase !== 'play' || this.paused || this.hold || p.dead) { p.ch = false; return; } const ov = p.over; if (pw < .1) { p.ch = false; p.pw = 0; return; }
    if (this.role === 'guest') { this.evq.push(['r', r2(ax), r2(ay), r2(pw), ov]); this.lastAct = this.seq + 1; }
    w.actor = this.me; if (w.sling(p, ax, ay, pw, ov)) { this.slings++; this.acts++; } w.actor = -1;
  },

  // ---- main loop ----
  tick(d, draw) {
    const w = this.w; if (!w) return; let sd = d; this.beat(d); if (this.w !== w) return;
    const on = !this.paused && !this.hold && /count|play|pick/.test(this.phase); if (on !== this.on) { this.on = on; Plat.playing(on); }
    if (this.hold) sd = 0;
    else if (this.phase === 'menu') { this.sim(d * .8, d); if (w.players.some(p => p.kos >= 9) || w.t > 90) this.attract(); }
    else if (this.phase === 'count') { if (!this.paused) this.count -= d; const n = Math.ceil(this.count); if (n !== this.shown && !this.paused) { this.shown = n; if (n > 0 && this.cfg.mode === 'duel' || n > 0 && isOnline()) { UI.banner(String(n), 900); Snd.play('count'); } else if (n <= 0) { UI.banner(this.cfg.mode === 'duel' ? 'Sling!' : w.map.name, 1300); Snd.play('count', 1, 2); if (this.role !== 'guest') this.phase = 'play'; } } if (this.role === 'host') this.sendSnap(d); }
    else if (this.phase === 'play' && !this.paused) sd = this.play(d);
    else if (this.phase === 'pick') { sd = 0; if (this.pend && isOnline()) { this.pend.t -= d; if (this.pend.t < 10) UI.pickNote(`Choosing for you in ${Math.max(0, Math.ceil(this.pend.t))}…`); if (this.pend.t <= 0) this.pend.ids.forEach((l, i) => this.choose(i, pick(l))); } }
    else if (this.phase === 'over') { sd = d * .35; if (this.role !== 'guest') this.sim(sd, d); else Net.coast(w, sd, -1); }
    if (this.paused) sd = 0;
    if (!draw) { Fx.update(d); return; }
    // Drop resolution if this machine cannot keep up
    this.fps = lerp(this.fps, Math.min(36, d * 1000), .015); /* capped, so a single hiccup does not count as a slow phone */ this.fpsT += d; if (Store.d.set.q === 'auto' && this.fpsT > 2.5 && this.phase === 'play') { this.fpsT = 0; this.adapt(); }
    Fx.update(this.paused || this.hold || this.phase === 'pick' ? 0 : Math.min(d, sd + d * .35)); const menu = this.phase === 'menu', mate = w.players.find((p, i) => i !== this.me && !p.dead);
    this.r.frame(this.paused || this.hold || this.phase === 'pick' ? 0 : d, menu ? 0 : this.me, { menu, zoom: menu ? .8 : 1, shake: menu ? 0 : Store.d.set.shake, spect: mate, aim: Input.abDir() });
    if (menu) UI.hero(performance.now() / 1000); else UI.hud(this); Snd.slow = w.ts;
  },
  // One step down at a time. If a step does not help (a phone saving battery at 30 frames), it is taken back.
  adapt() {
    const r = this.r, t = this.tune || (this.tune = { was: 0, undo: null, rest: 0 }), low = TOUCH ? 1.4 : .9; if (t.rest-- > 0) return;
    if (t.undo && this.fps > t.was * .93) { t.undo(); t.undo = null; t.rest = 20; return; } t.undo = null; if (this.fps < 20.5) return; t.was = this.fps;
    if (r.q > low) { const q = r.q; r.q = Math.max(low, Math.min(r.q, r.dpr) - .3); r.resize(); t.undo = () => { r.q = q; r.resize(); }; }
    else if (!Fx.lite) { const a = [Fx.amount, Fx.max]; Fx.lite = true; Fx.amount = .5; Fx.max = 420; t.undo = () => { Fx.lite = false; [Fx.amount, Fx.max] = a; }; }
  },
  // Heartbeat: notice within seconds when the other browser is gone
  beat(d) {
    if (!isOnline() || !Net.conn || !Net.conn.open || this.phase === 'menu') { this.quiet = 0; return; }
    this.quiet += d; if ((this.pingT = (this.pingT || 0) - d) <= 0) { this.pingT = 1; Net.send({ k: 'ping' }); }
    if (this.quiet > Plat.holdAfter && !this.hold) this.setHold('Waiting for the other player…');
    if (this.quiet > Plat.patience) { this.quiet = 0; if (this.role === 'guest') this.toMenu('Lost the connection to the other player.'); else this.friendLeft(); }
  },
  sim(d, rdt) {
    const w = this.w, n = Math.max(1, Math.ceil(d / (this.fps > 22 ? .0172 : .0105))); for (let i = 0; i < n; i++) { for (const p of w.players) if (p.ai) p.ai.think(w, d / n); w.step(d / n); }
    const q = w.fxq; w.fxq = []; runFx(q); if (this.role === 'host') { this.netFx = (this.netFx || []).concat(q.filter(f => !(f.o === 1 && PRED_FX.has(f[0])))).slice(-260); this.netT = (this.netT || []).concat(w.tileq); } w.tileq = [];
  },
  play(d) {
    const w = this.w, p = w.players[this.me]; Input.poll(d); let k = 1; if (p.over > (this.wasOver || 0)) Fx.buzz(14); this.wasOver = p.over;
    if (!isOnline()) {
      const slow = w.solo && p.ch && p.focus > 0 && !p.dead; w.ts = damp(w.ts, slow ? (p.up.bullet ? .22 : .38) : 1, slow ? 18 : 24, d); k = w.ts; if (Fx.hit > 0) { Fx.hit -= d; k *= .07; }
    } else { w.ts = 1; Fx.hit = 0; }
    if (this.role === 'guest') this.guestStep(d); else { w.clock += d; this.sim(d * k, d); if (this.role === 'host') this.sendSnap(d); this.rules(); }
    const foes = w.enemies.length; Snd.heat = damp(Snd.heat, clamp(foes / 14 + p.combo * .03 + (w.mode === 'survival' ? w.clock / 600 : .3) + (w.enemies.some(e => e.boss) ? .5 : 0), .1, 1), .8, d);
    // First-time hint
    const h = $('hint'), first = !Store.d.taught; if (first && this.slings < 3) { h.hidden = false; const s = Store.d.set.aim === 'pull' ? 'Drag back anywhere, then let go to sling' : 'Drag toward where you want to go, then let go'; if (h.textContent !== s) h.textContent = s; } else if (first && this.slings < 7) { h.textContent = 'Hold a full pull until it flashes gold for a huge sling'; } else if (!h.hidden) { h.hidden = true; if (first) { Store.d.taught = 1; Store.save(); } }
    return d * k;
  },
  rules() {
    const w = this.w; if (this.phase !== 'play') return;
    if (w.mode === 'duel') { const i = w.players.findIndex(p => p.kos >= KOS); if (i >= 0) return this.finish({ win: i }); }
    if (w.mode === 'rush' && w.won) return this.finish({ win: 0 }); if (w.over) return this.finish({ win: -1 });
    // Every kill brings the next upgrade closer
    if (w.cut) { this.nextUp = Math.max(this.nextUp - w.cut, this.lastUp + UP_GAP); w.cut = 0; }
    if (w.clock >= this.nextUp) { this.lastUp = w.clock; this.nextUp = w.clock + UP_EVERY; return this.startPick('Choose an upgrade'); }
    if (w.bonus > 0) { w.bonus--; this.startPick('Boss reward'); }
  },
  sendSnap(d) { this.snapT -= d; if (this.snapT > 0 || Net.busy()) return; const m = Net.pack(this.w, this.ack); m.nu = this.nextUp; m.ac = this.acts; this.snapT = Math.max(Plat.rate, Net.sendSnap(m, this.netFx || [], this.netT || []) / 8e4 * (Plat.rate > .04)); /* where the rate is limited, big scenes are sent less often */ this.netFx = []; this.netT = []; },
  guestStep(d) {
    const w = this.w, p = w.players[this.me]; this.seq++; w.actor = this.me; const n = Math.max(1, Math.ceil(d / .0105)); for (let i = 0; i < n; i++) { w.step(d / n); if (!p.dead) w.stepPlayer(p, d / n, d / n); } w.clock += d;
    const q = w.fxq; w.fxq = []; runFx(q.filter(f => PRED_FX.has(f[0]))); w.tileq = []; Net.coast(w, d, this.me); this.hist.push({ n: this.seq, x: p.x, y: p.y, vx: p.vx, vy: p.vy }); if (this.hist.length > 240) this.hist.shift();
    this.inT -= d; if (this.inT <= 0 || this.evq.length) { this.inT = Plat.inRate; Net.send({ k: 'i', n: this.seq, ch: p.ch ? 1 : 0, ax: r2(p.ax), ay: r2(p.ay), pw: r2(p.pw), cx: Math.round(p.cx), cy: Math.round(p.cy), ev: this.evq }); this.evq = []; }
  },
};

const nav = f => { try { f(); } catch { /* embedded pages may not touch the browser history */ } };

// ---- Mouse, touch and keyboard ----
const Input = {
  id: null, sx: 0, sy: 0, x: 0, y: 0, mx: 0, my: 0, touch: TOUCH, ab: null, held: null, steer: false, keys: new Set(), kT: 0, kd: null, kg: 0,
  reset() { this.id = null; this.ab = null; this.held = null; this.steer = false; this.keys.clear(); this.kd = null; this.kT = 0; const p = game.w && game.w.players[game.me]; if (p && !p.ai) { p.ch = false; p.pw = 0; } },
  // Ability buttons: a tap casts at the nearest enemy, a drag aims first
  press(k, i, e) {
    this.touch = e.pointerType === 'touch'; const p = game.w.players[game.me], a = k === 'a' && p.abil[i];
    if (!this.touch || !a || ABIL[a.id].cast.length < 4) return game.act(k, i);
    this.ab = { id: e.pointerId, i, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
  },
  abDir() { const a = this.ab; if (!a) return null; const x = a.x - a.sx, y = a.y - a.sy; return hyp(x, y) > 18 ? norm(x, y) : null; },
  init() {
    const cv = $('cv');
    // Phones only allow sound after a finger lifts
    for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, () => { if (Snd.ac || game.phase !== 'menu') Snd.init(); }, { passive: true });
    for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
    addEventListener('pointermove', e => { const a = this.ab; if (a && e.pointerId === a.id) { a.x = e.clientX; a.y = e.clientY; } });
    addEventListener('pointerup', e => { const a = this.ab; if (!a || e.pointerId !== a.id) return; const dir = this.abDir(); this.ab = null; game.act('a', a.i, dir); });
    addEventListener('pointercancel', e => { if (this.ab && e.pointerId === this.ab.id) this.ab = null; });
    cv.addEventListener('pointerdown', e => { Snd.init(); this.touch = e.pointerType === 'touch'; this.mx = e.clientX; this.my = e.clientY; if (e.button === 2) { game.act('s'); return; } if (e.button !== 0 || this.id !== null || game.phase !== 'play') return; this.id = e.pointerId; this.sx = this.x = e.clientX; this.sy = this.y = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { this.mx = e.clientX; this.my = e.clientY; } if (e.pointerId === this.id) { this.x = e.clientX; this.y = e.clientY; } });
    const up = e => { if (e.pointerId !== this.id || (e.type === 'pointerup' && e.pointerType === 'mouse' && e.button !== 0)) return; const v = this.vec(); this.id = null; const p = game.w.players[game.me]; if (this.steer) { this.steer = false; p.ch = false; return; } if (e.type === 'pointercancel') { p.ch = false; return; } game.release(v[0], v[1], v[2]); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => {
      if (e.target.matches('input:not([type=range])')) return; const k = e.code;
      if (k === 'Escape' || k === 'KeyP') { if (game.phase === 'menu') { if (game.role || Net.run) game.toMenu(); else UI.closeDialog(); } else if (game.phase === 'over' || game.phase === 'pick') return; else if ($('dlg').hidden) game.pause(); else game.resume(); return; }
      if (game.phase === 'pick' && k === 'KeyR' && !$('pickRe').hidden) { $('pickRe').click(); return; }
      if (game.phase === 'pick' && UI.pickCb && /^(Digit|Numpad)[1-7]$/.test(k)) { UI.pickCb(+k.slice(-1) - 1); return; }
      if (game.phase !== 'play' || !$('dlg').hidden) return; if (/^(Arrow|Space|Tab)/.test(k)) e.preventDefault(); if (e.repeat) return; Snd.init();
      if (k === 'Space' || k.startsWith('Shift')) game.act('s'); else if (k === 'KeyQ' || k === 'Digit1') game.act('a', 0); else if (k === 'KeyE' || k === 'Digit2') game.act('a', 1); else if (k === 'KeyR' || k === 'Digit3') game.act('a', 2); else if (this.dir(k)) this.keys.add(k);
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.reset());
  },
  dir(k) { return { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }[k]; },
  vec() { const f = Store.d.set.aim === 'pull' ? -1 : 1, dx = (this.x - this.sx) * f, dy = (this.y - this.sy) * f, l = hyp(dx, dy), max = clamp(Math.min(innerWidth, innerHeight) * .24, 90, 190); if (l < 6) return [0, -1, 0]; return [dx / l, dy / l, clamp(l / max, 0, 1)]; },
  poll(d) {
    const p = game.w.players[game.me], r = game.r; if (p.dead) { p.ch = false; return; } let on = false;
    if (this.id !== null && this.touch && p.flyT > 0) { const x = this.x - this.sx, y = this.y - this.sy; this.steer = true; p.ch = false; if (hyp(x, y) > 12) { const [a, b] = norm(x, y); p.cx = p.x + a * 340; p.cy = p.y + b * 340; } return; } // a comet flies where the finger points
    if (this.id !== null && !this.steer) { const v = this.vec(); if (v[2] > .06) { [p.ax, p.ay, p.pw] = v; on = true; } else p.pw = 0; }
    else {
      let x = 0, y = 0; for (const k of this.keys) { const q = this.dir(k); x += q[0]; y += q[1]; }
      if (x || y) { const n = norm(x, y); if (this.kd && x && !y && this.kd[1] && this.kg < .07 || this.kd && y && !x && this.kd[0] && this.kg < .07) this.kg += d; else { this.kd = n; this.kg = 0; } this.kT += d; p.ax = this.kd[0]; p.ay = this.kd[1]; p.pw = Math.min(1, .3 + this.kT * 1.9); on = true; }
      else if (this.kd) { const q = this.kd; this.kd = null; this.kT = 0; this.kg = 0; game.release(q[0], q[1], p.pw); }
    }
    p.ch = on; const ab = this.abDir(), h = this.held; if (h && (h.t -= d) <= 0) this.held = null;
    if (ab || h) { const q = ab || h.dir; p.cx = p.x + q[0] * 340; p.cy = p.y + q[1] * 340; }
    else if (on) { p.cx = p.x + p.ax * 340; p.cy = p.y + p.ay * 340; }
    else if (this.touch) { const e = game.w.nearest(p.team, p.x, p.y, 900); if (e) { p.cx = e.x; p.cy = e.y; } else { const [a, b] = norm(p.vx, p.vy); p.cx = p.x + a * 300; p.cy = p.y + b * 300; } }
    else if (r.view) { p.cx = r.view.x + this.mx / r.cam.z; p.cy = r.view.y + this.my / r.cam.z; }
  },
};
if (Plat.ready) Plat.ready(() => game.boot()); else game.boot();
