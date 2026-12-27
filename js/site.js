'use strict';
// The game on the author's own site (GitHub Pages) and on a double-click. js/arena.js is the same thing for IU Arena.
// Only packaging differs between the two: how players connect, where progress is kept, how a friend is invited.
const Plat = {
  names: null, rate: 1 / 30, inRate: 1 / 60, patience: 8, holdAfter: Infinity, catchUp: .05,
  load() { return JSON.parse(localStorage.getItem('slingspeed') || '{}'); },
  save(d) { localStorage.setItem('slingspeed', JSON.stringify(d)); },
  name: n => n, shown: n => n, playing() { /* only IU Arena counts playing time */ },
  busy(c) { const d = c.dataChannel; return d && d.bufferedAmount > 60000; },
  // Browsers pause hidden tabs. In online games a worker keeps the match running.
  clock(f) { try { new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))).onmessage = f; } catch { /* no worker: only affects hidden tabs */ } },
  // An invite link goes straight to the friend's game
  invited() {
    const q = new URLSearchParams(location.search), room = (q.get('with') || '').replace(/[^a-z0-9]/g, '').slice(0, 16); if (room.length < 6) return null;
    history.replaceState(null, '', location.pathname); const mode = MODES[q.get('m')] ? q.get('m') : 'survival', map = String(q.get('map') || ''), rush = mode === 'rush';
    return [{ mode, diff: 1, map: rush ? (COURSES[+map.slice(6)] ? map : 'course0') : ARENAS.some(a => a[0] === map) ? map : 'rooftops' }, room];
  },
  waitText: 'Waiting for your friends to open the link…',
  friendTip: 'To play with friends, press Invite friends and send them the link.',
  screenTip: 'On an iPhone, open the Share menu in Safari and choose Add to Home Screen. ',
  finding(cfg, room) {
    const url = r => location.origin + location.pathname + '?with=' + r + '&m=' + cfg.mode + '&map=' + cfg.map, copy = l => navigator.clipboard?.writeText(l).then(() => UI.toast('Link copied. Send it to your friends.'), () => UI.toast('Could not copy the link.'));
    const share = l => navigator.share ? navigator.share({ title: 'Sling Speed', text: 'Play Sling Speed with me', url: l }).catch(() => {}) : copy(l);
    const invite = () => { const r = room || Array.from({ length: 10 }, () => pick('abcdefghijkmnpqrstuvwxyz23456789'.split(''))).join(''); if (!room) game.online(cfg, r); share(url(r)); };
    return { text: 'Up to 5 friends can open the same link. The game starts with the first one, the others join while you play.', nodes: [], btns: location.protocol.startsWith('http') ? [UI.btn(room ? 'Send the link again' : 'Invite friends', invite, true)] : [] };
  },
};

const NET_PREFIX = 'slingspeed-' + NET_V + '-';
Object.assign(Net, {
  // ---- finding someone to play with: no codes, no list, no account ----
  // Everyone looking for the same game tries to claim the same well-known address. The first one gets it and is the host.
  // For the next ones the address is taken, so they connect to it instead, also in the middle of a match.
  // Once a game is full the host gives the address up, and the next group can use it.
  // code: the secret part of an invite link, only for a private match.
  // cb: {wait(), join(role, from), data(msg, from), close(from), error(text)}. from: which player it is about
  find(mode, code, cb) {
    this.close(); this.on = cb; const room = code ? 'with-' + code : mode;
    if (typeof Peer === 'undefined') return cb.error('The online library did not load.');
    const run = this.run = {}, spots = 5; let spot = 0, fails = 0, timer = 0;
    // idle: still looking, nobody connected yet
    const idle = () => this.run === run && !this.links.size, full = () => this.links.size >= MAXP - 1;
    const address = () => NET_PREFIX + room + '-' + spot;
    const go = (to, ms, f = claim) => { clearTimeout(timer); if (!idle()) return; const p = this.peer; this.peer = null; if (p) p.destroy(); spot = to % spots; timer = setTimeout(() => { if (idle()) f(); }, ms); };
    const trouble = e => {
      if (!idle()) return;
      if (e.type === 'browser-incompatible') return cb.error('This browser does not support direct connections.');
      if (++fails > 5) return cb.error(e.type === 'network' ? 'Could not reach the matchmaking server. Check your connection.' : 'The matchmaking server is not answering. Try again in a minute.');
      go(spot, 700 * fails);
    };
    const claim = () => {
      const peer = this.peer = new Peer(address()), mine = () => this.peer === peer && this.run === run; let coming = 0, again = 0;
      // Waiting anywhere but the first spot: look again now and then, or two players could miss each other
      const look = () => { timer = setTimeout(() => { if (!mine() || !idle()) return; if (coming) look(); else go(0, 0); }, 7000 + rand(5000)); };
      // A full public game hides its address for the next group; a private one keeps it, so that nobody else can take the link over
      const hide = () => { if (mine() && full() && !code) peer.disconnect(); };
      // While there is room, stay reachable for more players
      const show = ms => { clearTimeout(again); again = setTimeout(() => { if (mine() && !idle() && !full() && peer.disconnected && !peer.destroyed) peer.reconnect(); }, ms); };
      peer.on('open', () => { if (!mine() || !idle()) return; fails = 0; cb.wait(); if (spot) look(); });
      peer.on('connection', c => {
        const refuse = () => { c.send({ k: 'full' }); setTimeout(() => c.close(), 400); }; if (!mine() || full()) { c.on('open', refuse); return; }
        const id = c.connectionId; let up = false; coming++; const settled = () => { if (!up) coming--; up = true; }; const late = setTimeout(() => { if (!up) { settled(); c.close(); } }, 9000);
        c.on('open', () => { clearTimeout(late); if (up) return; settled(); if (!mine() || full()) return refuse(); clearTimeout(timer); this.links.set(id, c); this.role = 'host'; cb.join('host', id); setTimeout(hide, 1500); });
        c.on('data', m => { if (this.links.get(id) === c && m && typeof m === 'object') cb.data(m, id); });
        c.on('close', () => { clearTimeout(late); settled(); show(2000); if (this.links.get(id) !== c) return; this.links.delete(id); if (!this.links.size && peer.disconnected && game.phase === 'menu') go(0, 200); cb.close(id); });
        c.on('error', () => { /* 'close' follows and is what the game reacts to */ });
      });
      peer.on('error', e => { if (!mine() || !idle()) return; if (e.type === 'unavailable-id') go(spot, 0, knock); else trouble(e); });
      peer.on('disconnected', () => { if (!mine() || peer.destroyed) return; if (idle()) go(spot, 600); else show(15000); });
    };
    const knock = () => {
      const peer = this.peer = new Peer(), mine = () => this.peer === peer && this.run === run; let hello = false, c = null;
      const lost = (to, ms) => { this.links.clear(); this.host = this.role = null; go(to, ms); };
      peer.on('open', () => {
        if (!mine() || c) return; c = peer.connect(address(), { reliable: true, serialization: 'json' }); let up = false;
        // Nobody answers: the player there has just vanished, so try the next spot
        timer = setTimeout(() => { if (mine() && !hello) lost(spot + 1, 0); }, 7000);
        c.on('open', () => { if (!mine()) return; up = true; this.links.set('host', c); this.host = 'host'; this.role = 'guest'; cb.join('guest', 'host'); });
        c.on('data', m => {
          if (!mine() || !m || typeof m !== 'object') return; if (!hello) { hello = true; clearTimeout(timer); }
          if (m.k !== 'full') return this.links.get('host') === c ? cb.data(m, 'host') : undefined;
          if (code) { this.links.clear(); cb.error('This game is already full.'); } else lost(spot, 700 + rand(900));
        });
        c.on('close', () => { if (!mine()) return; if (up && hello) { if (this.links.get('host') === c) { this.links.clear(); cb.close('host'); } } else if (!hello) lost(spot, 500 + rand(500)); });
        c.on('error', () => { /* 'close' follows */ });
      });
      peer.on('error', e => { if (!mine() || hello) return; if (e.type === 'peer-unavailable') lost(spot, rand(100, 700)); else { this.links.clear(); trouble(e); } });
    };
    claim();
  },
  // The host lets go of one player
  drop(id) { const c = this.links.get(id); this.links.delete(id); if (c) c.close(); },
});
