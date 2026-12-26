'use strict';
// The game on the author's own site (GitHub Pages) and on a double-click. js/arena.js is the same thing for IU Arena.
// Only packaging differs between the two: how players connect, where progress is kept, how a friend is invited.
const Plat = {
  names: null, rate: 1 / 30, inRate: 1 / 60, patience: 8, holdAfter: Infinity, catchUp: .05,
  load() { return JSON.parse(localStorage.getItem('slingspeed') || '{}'); },
  save(d) { localStorage.setItem('slingspeed', JSON.stringify(d)); },
  name: n => n, playing() { /* only IU Arena counts playing time */ },
  busy(c) { const d = c.dataChannel; return d && d.bufferedAmount > 60000; },
  // Browsers pause hidden tabs. In online games a worker keeps the match running.
  clock(f) { try { new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))).onmessage = f; } catch { /* no worker: only affects hidden tabs */ } },
  // An invite link goes straight to your friend's game
  invited() {
    const q = new URLSearchParams(location.search), room = (q.get('with') || '').replace(/[^a-z0-9]/g, '').slice(0, 16); if (room.length < 6) return null;
    history.replaceState(null, '', location.pathname); const mode = MODES[q.get('m')] ? q.get('m') : 'survival', map = String(q.get('map') || ''), rush = mode === 'rush';
    return [{ mode, diff: 1, map: rush ? (COURSES[+map.slice(6)] ? map : 'course0') : ARENAS.some(a => a[0] === map) ? map : 'rooftops' }, room];
  },
  waitText: 'Waiting for your friend to open the link…',
  friendTip: 'To play with a friend, press Invite a friend and send them the link.',
  screenTip: 'On an iPhone, open the Share menu in Safari and choose Add to Home Screen. ',
  finding(cfg, room) {
    const url = r => location.origin + location.pathname + '?with=' + r + '&m=' + cfg.mode + '&map=' + cfg.map, copy = l => navigator.clipboard?.writeText(l).then(() => UI.toast('Link copied. Send it to your friend.'), () => UI.toast('Could not copy the link.'));
    const share = l => navigator.share ? navigator.share({ title: 'Sling Speed', text: 'Play Sling Speed with me', url: l }).catch(() => {}) : copy(l);
    const invite = () => { const r = room || Array.from({ length: 10 }, () => pick('abcdefghijkmnpqrstuvwxyz23456789'.split(''))).join(''); if (!room) game.online(cfg, r); share(url(r)); };
    return { text: 'As soon as your friend opens the link, the game starts by itself.', nodes: [], btns: location.protocol.startsWith('http') ? [UI.btn(room ? 'Send the link again' : 'Invite a friend', invite, true)] : [] };
  },
};

const NET_PREFIX = 'slingspeed-' + NET_V + '-';
Object.assign(Net, {
  // ---- finding someone to play with: no codes, no list, no account ----
  // Everyone looking for the same game tries to claim the same well-known address. The first one gets it
  // and waits there as host. For the next one the address is taken, so they connect to it instead.
  // Once two players are connected the host gives the address up, and the next pair can use it.
  // code: the secret part of an invite link, only for a private match.
  // cb: {wait(), join(role), data(msg), close(), error(text)}
  find(mode, code, cb) {
    this.close(); this.on = cb; const room = code ? 'with-' + code : mode;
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
});
