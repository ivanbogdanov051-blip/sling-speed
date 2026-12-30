'use strict';
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) { if (k === 'cls') e.className = props[k]; else if (k === 'style') e.style.cssText = props[k]; else if (k.startsWith('on')) e[k] = props[k]; else if (k === 'text') e.textContent = props[k]; else e.setAttribute(k, props[k]); } e.append(...kids); return e; }

// One small line icon per effect, ability and core category (24x24)
const ICONS = {
  blast: 'M12 3l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z', frost: 'M12 2v20M4 6.5l16 11M20 6.5l-16 11M12 6l-2.5-2M12 6l2.5-2M12 18l-2.5 2M12 18l2.5 2', chain: 'M13 2L5 13h6l-2 9 9-12h-6l3-8z',
  missile: 'M20 4c-7 0-11 4-13 9l4 4c5-2 9-6 9-13zM7 13l-4 1 3-5M11 17l-1 4 5-3M4 20l3-3', hole: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M3 12c0-6 6-9 11-7M21 12c0 6-6 9-11 7M6 6c4-4 13-3 14 4M18 18c-4 4-13 3-14-4', fire: 'M12 2c1 5 6 7 6 13a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 2-6 1-10z',
  halo: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2l2 3-2 2-2-2zM4 18l1-4 3 1-1 3zM20 18l-4 0 1-3 3-1z', disc: 'M12 12m-5 0a5 5 0 1010 0 5 5 0 10-10 0M12 7V3M17 12h4M12 17v4M7 12H3M12 12h.01', meteor: 'M9 15m-5 0a5 5 0 1010 0 5 5 0 10-10 0M13 10l8-8M14 14l6-6M9 9l6-6', beam: 'M2 12h13M19 12h3M15 7l5 5-5 5M2 8h7M2 16h7',
  decoy: 'M4 8h11v11H4zM8 8V4h12v12h-5M7.5 13h.01M11.5 13h.01', shock: 'M12 12h.01M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14', turret: 'M5 20h14M8 20l2-6h4l2 6M7 7h8v7H7zM15 10h7', heal: 'M12 21C5 16 3 12 3 8.5A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.5C21 12 19 16 12 21zM12 10v6M9 13h6',
  time: 'M12 12m-9 0a9 9 0 1018 0 9 9 0 10-18 0M12 6v6l4 3', acid: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8', flip: 'M8 21V7M4 11l4-4 4 4M16 3v14M12 13l4 4 4-4', wisp: 'M5 20V10a7 7 0 0114 0v10l-3-2-2 2-2-2-2 2-2-2zM9.5 11h.01M14.5 11h.01', bubble: 'M10 13m-7 0a7 7 0 1014 0 7 7 0 10-14 0M18 6m-3 0a3 3 0 106 0 3 3 0 10-6 0M7 11a4 4 0 012-2', star: 'M12 2l3 7 7 .5-5.5 4.5 2 7L12 17l-6.5 4 2-7L2 9.5 9 9z',
  hook: 'M20 4L9 15M14 4h6v6M12 18a4.5 4.5 0 11-6-6', blink: 'M3 8h6v6H3zM15 8h6v6h-6zM11 11h2M4 18h4M16 18h4', tstop: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', slam: 'M12 2v12M7 9l5 5 5-5M3 20h18M6 17l-2-2M18 17l2-2', giant: 'M4 4h16v16H4zM8 9h.01M16 9h.01M8 15h8M1 1l2 2M23 1l-2 2', ghost: 'M5 21V10a7 7 0 0114 0v11l-3.5-3L12 21l-3.5-3zM9 10h.01M15 10h.01',
  ball: 'M15 15m-6 0a6 6 0 1012 0 6 6 0 10-12 0M11 11L3 3M6 3H3v3', rail: 'M2 10h12v5H2zM14 12h8M6 15v4M18 8l3-3M18 16l3 3', bridge: 'M2 14h20v4H2zM6 14V8M12 14V6M18 14V8M2 10c5 0 7-4 10-4s5 4 10 4', necro: 'M6 13a6 6 0 1112 0v3H6zM9 16v4M12 16v4M15 16v4M9.5 11h.01M14.5 11h.01', boomer: 'M4 20C4 9 9 4 20 4l-2 5c-6 0-9 3-9 9z', drones: 'M9 10h6v5H9zM4 6h5M15 6h5M6.5 6v4H9M17.5 6v4H15M12 15v4',
  storm: 'M6 14a4 4 0 010-8 6 6 0 0111-1 4.5 4.5 0 011 9M13 11l-3 5h4l-3 6', gate: 'M8 12m-5 0a5 8 0 1010 0 5 8 0 10-10 0M16 5c3 1 5 4 5 7s-2 6-5 7M10 12h9M16 9l3 3-3 3', mirror: 'M3 6h6v6H3zM15 6h6v6h-6zM9 14h6v6H9zM12 2v8', sing: 'M12 12m-4 0a4 4 0 108 0 4 4 0 10-8 0M2 12h6M16 12h6M12 2v6M12 16v6', repulse: 'M12 12h.01M9 9L4 4M4 8V4h4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4M15 15l5 5M16 20h4v-4', spring: 'M5 20h14M7 16h10M7 16l10-4M17 12H7M12 9V2M9 5l3-3 3 3',
  mines: 'M12 13m-5 0a5 5 0 1010 0 5 5 0 10-10 0M12 8V4M7 13H3M17 13h4M8 9L6 7M16 9l2-2M12 13h.01', rewind: 'M4 5v5h5M4 10a8 8 0 112 7M12 8v4l3 2', comet: 'M16 8m-5 0a5 5 0 1010 0 5 5 0 10-10 0M11 10L3 18M13 13l-5 8M8 7L3 10', tornado: 'M3 4h18M5 8h13M8 12h9M9 16h5M11 20h2',
  spike: 'M2 20h20M4 20l3-9 3 9M9 20l4-16 4 16M16 20l2-7 2 7', wheel: 'M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M12 10V2M13.7 13l7 4M10.3 13l-7 4M20 8a9 9 0 00-4-4M4 8a9 9 0 014-4', gold: 'M4 9l4-5h8l4 5-8 11zM4 9h16M9 9l3 11 3-11', swarm: 'M3 13h6v6H3zM14 14h7v7h-7zM10 4h6v6h-6zM5 16h.01M17 17h.01M13 7h.01', link: 'M9 7H6a4 4 0 000 8h3M15 7h3a4 4 0 010 8h-3M8 11h8M12 18v3M12 1v3',
  laser: 'M8 2l2 14M16 2l-2 14M12 2v14M5 21c2-4 12-4 14 0M3 17l2 1M21 17l-2 1', crush: 'M12 12h.01M3 3l6 6M9 5v4H5M21 3l-6 6M15 5v4h4M3 21l6-6M5 15h4v4M21 21l-6-6M19 15h-4v4', toss: 'M3 14h7v7H3zM12 12l8-8M14 4h6v6M5.5 17h.01M8 17h.01', spin: 'M9 9h6v6H9zM12 2a10 10 0 019 6M22 12a10 10 0 01-6 9M12 22a10 10 0 01-9-6M2 12a10 10 0 016-9', snow: 'M15 14m-6 0a6 6 0 1012 0 6 6 0 10-12 0M13 12a3 3 0 013-1M2 20h7M3 15h4M4 10h4', rocket: 'M7 3h6v8l6 3v4H7zM8 21v1M12 21v2M16 21v1M7 14h5', bumper: 'M12 12m-4 0a4 4 0 108 0 4 4 0 10-8 0M12 12m-9 0a9 9 0 1018 0 9 9 0 10-18 0M12 1v2M23 12h-2M12 23v-2M1 12h2', leech: 'M12 3c3 4 5 6 5 9a5 5 0 01-10 0c0-3 2-5 5-9zM4 21l4-4M20 21l-4-4M12 21v-4', shrink: 'M3 3h11v11H3zM16 16h5v5h-5zM14 14l2 2M21 3l-4 4M17 3v4h4', saw: 'M12 11m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2l2 3 4-1 0 4 3 2-2 3 1 4-4 0-4 2-3-2-4 0 0-4-2-3 3-2 0-4 4 1zM2 22h20',
  mind: 'M8 20v-4a7 7 0 118 0v4M9 9a3 3 0 013-3M12 6v4M15 9l-3 1M12 13h.01', potato: 'M11 14m-7 0a7 7 0 1014 0 7 7 0 10-14 0M16 9l3-3M19 6c0-2 1-3 3-3M11 11v3l2 2', swing: 'M5 3h14M12 3l-5 11M3 14h7v7H3zM14 19c3-1 5-3 6-7M20 12l-2 2M20 12l2 2', yoyo: 'M15 15m-6 0a6 6 0 1012 0 6 6 0 10-12 0M15 15h.01M11 11L4 4M4 4c-2 2 0 3 1 2', shark: 'M2 18h20M6 18c1-7 5-12 12-14-3 5-2 10 0 14M10 14h.01M4 21h4M12 21h6', piano: 'M4 8h16v10H4zM8 8v6M12 8v6M16 8v6M6 18v3M18 18v3M9 2l3 3 3-3', bees: 'M9 13m-5 0a5 4 0 1010 0 5 4 0 10-10 0M7 9.5v7M10.500 9.500v7M14 12l4-2M9 9c-2-5 3-6 3-1M12 8c3-4 6-1 2 2M19 18h.01M21 5h.01', smoke: 'M6 17a4 4 0 010-8 5 5 0 019-2 5 5 0 014 9 3 3 0 01-4 1 4 4 0 01-5 1 3 3 0 01-4-1M10 12h.01M15 12h.01', breath: 'M3 8h7v7H3zM10 11c4-5 8-4 11-7-1 3-1 5 0 7M10 13c4 3 8 2 11 6-2-3-2-5-1-8M6 11h.01', jelly: 'M4 7c5-3 11-3 16 0l1 13c-6 1-12 1-18 0zM9 12h.01M15 12h.01M9 16c2 1 4 1 6 0', slots: 'M2 6h20v12H2zM8.700 6v12M15.300 6v12M5.300 12h.01M12 12h.01M18.700 12h.01', cannon: 'M3 17l11-9 4 5-11 8zM7 19m-3 0a3 3 0 106 0 3 3 0 10-6 0M18 7l3-3M20 10l2-1M15 5l1-2', polar: 'M4 4v7a5 5 0 0010 0V4h-3v7a2 2 0 01-4 0V4zM18 14l-2 4h4l-2 4M20 6h2M20 10h2', plant: 'M12 22v-9M12 13C6 13 5 5 9 3l3 4 3-4c4 2 3 10-3 10zM12 19c-3 0-5-1-6-3M12 20c3 0 5-1 6-3', ufo: 'M2 9c0 3 20 3 20 0s-20-3-20 0zM8 7a4 4 0 018 0M8 12l-3 9M16 12l3 9M10 17h4v4h-4z', disco: 'M12 13m-7 0a7 7 0 1014 0 7 7 0 10-14 0M12 6V2M5 13h14M12 6c-4 4-4 10 0 14M12 6c4 4 4 10 0 14M2 5l2 2M22 5l-2 2', pinata: 'M5 11h9l3-5 3 2v5h-3l-2 8h-3l-1-4H8l-1 4H4zM18 6V3M8 11v6M12 11v6M18 9h.01', overtime: 'M12 13m-8 0a8 8 0 1016 0 8 8 0 10-16 0M12 9v4l3 2M10 2h4M1 9h3M1 13h2M1 17h3', sword: 'M20 3l-1 5L9 18l-3-3L16 5zM4 13l7 7M7 17l-4 4', mole: 'M2 20h5M17 20h5M7 20c0-8 1-12 5-12s5 4 5 12M10 13h.01M14 13h.01M12 15.500h.01M5 16l-2-3M19 16l2-3M12 4V2',
  fusion: 'M8 12m-5 0a5 5 0 1010 0 5 5 0 10-10 0M16 12m-5 0a5 5 0 1010 0 5 5 0 10-10 0M12 2v3M12 19v3', sling: 'M4 4v7c0 4 4 6 8 6s8-2 8-6V4M12 17v5M12 11h.01M4 6l8 5 8-5', wall: 'M4 3v18M4 12l9-7M4 12l9 7M20 4v4M20 11v3M20 17v3', charge: 'M4 13a8 8 0 0116 0M12 13l4-5M7 18h10M12 13h.01', impact: 'M3 9h7v7H3zM13 12h8M17 8l4 4-4 4M12 4l1 3M12 20l1-3', element: 'M12 2c4 5 7 8 7 12a7 7 0 01-14 0c0-4 3-7 7-12zM9 15a3 3 0 003 3', shield: 'M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z', heart: 'M12 21C5 16 3 12 3 8.5A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.5C21 12 19 16 12 21z', gear: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
};
function icon(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[n] || ARSENAL[n]?.ic || ICONS.gear); s.append(p); return s; }

const MODES = {
  survival: ['Survival', 'Zombies, skeletons and beasts never stop. Machines tear up the map. Every kill speeds up your next upgrade.'],
  rush: ['Rush', 'Race a trap course to the golden portal.'],
  duel: ['Duel', 'First to 5 knockouts wins.'],
};
const UI = {
  cfg: { mode: 'survival', who: 'solo', bots: 1, diff: 1, arena: 'rooftops', course: 0 }, thumbs: {}, slotEls: [],
  radio(box, items, val, set) {
    box.replaceChildren(...items.map(([v, ...kids]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === val), onclick: () => { Snd.init(); Snd.play('ui'); set(v); } }, ...kids)));
  },
  init() {
    const d = Store.d, c = this.cfg; Object.assign(c, d.cfg || {}); d.set = Object.assign({ mus: .45, sfx: .7, shake: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1, aim: 'pull', q: 'auto', side: 'right', vib: 1 }, d.set); document.body.classList.toggle('touch', TOUCH); d.best = d.best || {}; if (d.maps !== 2) { d.maps = 2; for (const k in d.best) if (k.startsWith('rush:')) delete d.best[k]; } /* the courses are longer now, so old times no longer compare */ d.seen = d.seen || {}; d.name = d.name || 'Square'; d.skin = SKINS[d.skin] ? d.skin : 0;
    if (Plat.names) $('name').replaceWith(el('select', { id: 'name', 'aria-label': 'Your name' }, ...Plat.names.map(n => el('option', { text: n }))));
    $('name').value = d.name; $('name').oninput = e => { d.name = e.target.value.trim() || 'Square'; Store.save(); };
    $('play').onclick = () => { Snd.init(); this.save(); game.launch(); };
    $('online').onclick = () => { Snd.init(); this.save(); game.online(game.setup()); }; if (c.who === 'host') c.who = c.mode === 'duel' ? 'bot' : 'solo';
    document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { Snd.init(); Snd.play('ui'); this[b.dataset.open](); }; });
    $('pauseBtn').onclick = () => game.pause();
    const fs = $('fsBtn'), root = document.documentElement; fs.hidden = !TOUCH || !document.fullscreenEnabled || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches; fs.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen({ navigationUI: 'hide' }).catch(() => this.toast('This browser does not allow full screen.')); };
    this.menu(); this.skins();
  },
  save() { Store.d.cfg = this.cfg; Store.save(); },
  menu() {
    const c = this.cfg, upd = k => v => { c[k] = v; if (k === 'mode' && v === 'duel' && c.who === 'solo') c.who = 'bot'; this.save(); this.menu(); };
    this.radio($('modes'), Object.entries(MODES).map(([k, [n, t]]) => [k, el('b', { text: n }), el('span', { text: t })]), c.mode, upd('mode'));
    this.radio($('who'), (c.mode === 'duel' ? [] : [['solo', 'Solo']]).concat([['bot', c.mode === 'duel' ? 'Against bots' : 'Co-op with bots']]), c.who, upd('who'));
    $('bots').hidden = c.who !== 'bot'; this.radio($('bots'), [1, 2, 3, 4, 5].map(n => [n, n === 1 ? '1 bot' : String(n)]), c.bots, upd('bots')); [...$('bots').children].forEach((b, i) => b.setAttribute('aria-label', i ? i + 1 + ' bots' : '1 bot'));
    this.radio($('diff'), [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], c.diff, upd('diff'));
    const rush = c.mode === 'rush', list = rush ? COURSES.map((q, i) => ['course' + i, q[0], i]) : ARENAS.map(a => [a[0], a[1], a[0]]), b = Store.d.best;
    const sc = $('maps').scrollLeft, same = this.lastRush === rush; this.lastRush = rush;
    this.radio($('maps'), list.map(([id, n, v]) => { const kids = [this.thumb(id), el('span', { text: n })], best = b[c.mode + ':' + id]; if (best) kids.push(el('em', { text: c.mode === 'duel' ? best + (best === 1 ? ' win' : ' wins') : fmtTime(best) })); return [v, ...kids]; }), rush ? c.course : c.arena, upd(rush ? 'course' : 'arena'));
    if (same) $('maps').scrollLeft = sc; else { const s = $('maps').querySelector('[aria-checked=true]'); if (s) $('maps').scrollLeft = s.offsetLeft - 80; }
  },
  thumb(id) { let t = this.thumbs[id]; if (!t) { t = this.thumbs[id] = el('canvas', { width: 344, height: 192 }); drawThumb(t, id); } return t; },
  skins() { this.radio($('skins'), SKINS.map((s, i) => [i]), Store.d.skin, v => { Store.d.skin = v; Store.save(); this.skins(); }); [...$('skins').children].forEach((b, i) => { b.style.background = `linear-gradient(135deg,${SKINS[i].a},${SKINS[i].b})`; b.setAttribute('aria-label', SKINS[i].n); }); },
  hero(t) { const c = $('hero').getContext('2d'); c.clearRect(0, 0, 260, 260); c.save(); const j = Math.abs(Math.sin(t * 2.6)), sq = j < .14 ? (.14 - j) * 1.3 : 0; c.fillStyle = `rgba(10,2,30,${.45 - j * .22})`; c.beginPath(); c.ellipse(130, 228, 62 - j * 18, 9, 0, 0, TAU); c.fill(); c.translate(130, 168 - j * 48); drawHero(c, 54, Store.d.skin, { rot: Math.sin(t * 1.3) * .1, sq, lx: Math.sin(t * .9), ly: Math.cos(t * .7) * .5, blink: t % 3.4 < .12, mood: j > .8 ? 'fast' : '' }); c.restore(); },
  toast(s, ms = 3400) { const t = $('toast'); t.textContent = s; t.hidden = true; void t.offsetWidth; t.hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => { t.hidden = true; }, ms); },
  banner(s, ms = 1500) { const t = $('banner'); t.textContent = s; t.hidden = true; void t.offsetWidth; t.hidden = false; clearTimeout(this.bt); this.bt = setTimeout(() => { t.hidden = true; }, ms); },
  dialog(title, body, wide) { const p = $('panel'); p.className = 'panel' + (wide ? ' wide' : ''); p.replaceChildren(el('h2', { text: title }), ...body); $('dlg').hidden = false; $('dlg').scrollTop = 0; const b = p.querySelector('.big,.btn'); if (b) b.focus({ preventScroll: true }); },
  closeDialog() { $('dlg').hidden = true; $('panel').replaceChildren(); },
  btn(t, f, big) { return el('button', { cls: big ? 'big' : 'btn', text: t, onclick: () => { Snd.play('ui'); f(); } }); },
  back() { return this.btn(game.phase === 'menu' ? 'Back' : 'Back to pause', () => { this.closeDialog(); if (game.phase !== 'menu') game.showPause(); }); },

  help() {
    const K = s => el('kbd', { cls: 'k', text: s }), tip = (t, ...k) => el('div', {}, el('b', { text: t }), el('span', {}, ...k));
    this.dialog('How to play', [el('div', { cls: 'tips' },
      tip('Sling', ...(TOUCH ? ['Drag back anywhere on the screen, then let go. Time slows while you aim.'] : ['Drag back anywhere, then let go. Time slows while you aim. On a keyboard, hold ', K('WASD'), ' or the arrow keys and release.'])),
      tip('Overcharge', 'Hold a full pull for half a second. When it flashes gold, letting go sends you much further.'),
      tip('Double sling', 'You have two slings in the air. Walls, hits, kills and landings give slings back, so keep bouncing.'),
      tip('Shield', ...(TOUCH ? ['Tap the shield button.'] : ['Press ', K('Space'), ' or right-click.']), ' Danger bounces you away instead of hurting you. It recharges in 5 seconds.'),
      tip('Abilities', ...(TOUCH ? ['Up to three buttons. Tap to aim at the nearest enemy, or drag from the button to aim yourself.'] : ['Up to three, on ', K('Q'), ' ', K('E'), ' ', K('R'), '. They aim at your cursor.'])),
      tip('Zombies', 'Heavy and stubborn. Ram them hard, or knock them into lava, spikes, saws and off ledges.'),
      tip('Skeletons', 'They fall into a pile and rebuild themselves. Smash the pile before it gets up. Hit knights from behind, from above, or overcharged.'),
      tip('Beasts and spirits', 'Slimes split in two, bats dive, wraiths pass through walls, balloons drop bombs. A power-up with teeth is a mimic.'),
      tip('Watch out for', 'Snipers: when the red line stops moving, move. Thieves run off with power-ups until you catch them. Priests put skeletons back together, so go for them first.'),
      tip('Machines', 'Some drive or shoot straight through walls. A blue diamond protects everyone near it, so destroy that one first. A red ring on the ground is where a shell will land.'),
      tip('Elites', 'Enemies with a name and a ring around them are tougher and have one extra trick. They always drop a power-up and count for 10 seconds.'),
      tip('Break things', 'Overcharged slings and explosions smash walls, floors and even saws and lasers. The map repairs itself after a while. Fling yourself at crates, barrels, gas tanks and TNT: what you blow up only hurts enemies. Crates and safes can hold power-ups.'),
      tip('Upgrades', 'You choose 1 of 5 after a minute at the latest. Every enemy you destroy takes 5 seconds off the wait. Many upgrades unlock their own upgrades: Third Sling can lead to Dash Protocol, and that to Phantom Dash. Owning two matching upgrades can unlock a Fusion.'),
      tip('Health', 'You slowly heal all the time.'),
      tip('Online', 'Press Play online and you are matched with others in the same mode. Up to 6 can play together. The game starts as soon as there are two of you, the rest join while you play. ' + Plat.friendTip),
      tip('Co-op', 'If a teammate goes down, stay next to them to revive them.'), tip('Duel', 'With more than two players it is everyone for themselves. A knockout counts for whoever hit last.'), ...(TOUCH ? [tip('Full screen', ($('fsBtn').hidden ? Plat.screenTip : 'Use the Full screen button in the menu. ') + 'Turning the phone sideways shows more of the map.')] : [])), el('div', { cls: 'row' }, this.back())]);
  },
  settings() {
    const s = Store.d.set, rng = (id, k, f) => { const i = el('input', { type: 'range', min: 0, max: 1, step: .05, id }); i.value = s[k]; i.oninput = () => { s[k] = +i.value; Store.save(); Snd.vol = s.sfx; Snd.mvol = s.mus; Snd.setVol(); if (f) f(); }; return i; };
    const seg = (k, opts) => { const b = el('div', { cls: 'seg', role: 'radiogroup' }), draw = () => this.radio(b, opts, s[k], v => { s[k] = v; Store.save(); draw(); game.applySettings(); }); draw(); return b; };
    this.dialog('Settings', [el('div', { cls: 'set' }, el('label', { for: 'sMus', text: 'Music' }), rng('sMus', 'mus'), el('label', { for: 'sSfx', text: 'Sound effects' }), rng('sSfx', 'sfx', () => Snd.play('bounce')), el('span', { text: 'Aiming' }), seg('aim', [['pull', 'Pull back'], ['push', 'Point where to go']]), el('span', { text: 'Screen shake' }), seg('shake', [[1, 'Full'], [.4, 'Less'], [0, 'Off']]), el('span', { text: 'Graphics' }), seg('q', [['auto', 'Auto'], ['high', 'High'], ['low', 'Fast']]), ...(TOUCH ? [el('span', { text: 'Buttons (sideways)' }), seg('side', [['right', 'Right'], ['left', 'Left']])] : []), ...(TOUCH && navigator.vibrate ? [el('span', { text: 'Vibration' }), seg('vib', [[1, 'On'], [0, 'Off']])] : [])), el('div', { cls: 'row' }, this.back())]);
  },
  item(u, seen) { return el('div', { cls: 'li', style: '--c:' + RAR[u.r].c }, icon(u.icon), el('div', {}, el('b', { text: u.n }), el('span', { text: u.d }), el('small', { text: RAR[u.r].n + ' · ' + u.tag + (u.kind === 'core' && u.req.length ? ' · needs ' + u.req.map(r => UP[r].n).join(' and ') : '') + (seen ? ' · picked before' : '') }))); },
  codex() {
    const st = { q: '', r: -1, n: 60 }, list = el('div', { cls: 'list' }), count = el('small', {}), bar = el('div', { cls: 'filters' }), inp = el('input', { type: 'text', placeholder: 'Search, for example "wall" or "dash"', 'aria-label': 'Search upgrades' });
    const match = () => UPS.filter(u => (st.r < 0 || u.r === st.r) && (!st.q || (u.n + ' ' + u.d + ' ' + u.tag).toLowerCase().includes(st.q)));
    const draw = () => { const m = match(); count.textContent = `${m.length} of ${UPS.length} upgrades. You have picked ${Object.keys(Store.d.seen).length} different ones so far.`; list.replaceChildren(...m.slice(0, st.n).map(u => this.item(u, Store.d.seen[u.id]))); };
    list.onscroll = () => { if (list.scrollTop + list.clientHeight > list.scrollHeight - 300 && st.n < match().length) { const m = match(); list.append(...m.slice(st.n, st.n + 60).map(u => this.item(u, Store.d.seen[u.id]))); st.n += 60; } };
    inp.oninput = () => { st.q = inp.value.toLowerCase().trim(); st.n = 60; list.scrollTop = 0; draw(); };
    const btns = RAR.map((r, i) => el('button', { text: r.n, style: '--c:' + r.c, 'aria-pressed': 'false', onclick: e => { st.r = st.r === i ? -1 : i; st.n = 60; btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === st.r))); list.scrollTop = 0; draw(); } }));
    bar.append(inp, ...btns); this.dialog(`All ${UPS.length.toLocaleString('en')} upgrades`, [bar, count, list, el('div', { cls: 'row' }, this.back())], true); draw();
  },
  // Shown while the game looks for another player. room = private game with a friend
  finding(cfg, room) {
    const f = Plat.finding(cfg, room);
    this.dialog(room ? 'Playing with friends' : 'Looking for players', [el('p', { text: room ? f.text : `You are matched with whoever presses Play online in ${MODES[cfg.mode][0]}. The game starts with two and up to 6 can play. No code needed.` }), ...f.nodes, el('p', { id: 'findNote', cls: 'wait', text: 'Connecting…' }),
      el('div', { cls: 'row' }, ...f.btns, this.btn('Play a bot instead', () => game.launch({ ...cfg, who: 'bot' })), this.btn('Cancel', () => game.toMenu()))]);
  },
  findFail(s, cfg, room, queue) { this.dialog('No connection', [el('p', { text: s }), el('div', { cls: 'row' }, this.btn('Try again', () => game.online(cfg, room, queue), true), this.btn('Play a bot instead', () => game.launch({ ...cfg, who: 'bot' })), this.btn('Main menu', () => game.toMenu()))]); },
  findNote(s) { const n = $('findNote'); if (n) n.textContent = s; },

  // ---- upgrade cards ----
  pick(ids, title, note, cb, again) {
    const re = $('pickRe'); re.hidden = !again; re.onclick = () => { re.hidden = true; Snd.play('ui'); again(); };
    const box = $('cards'); $('pickTitle').textContent = title; $('pickNote').textContent = note; $('pick').hidden = false; $('pick').scrollTop = 0; let done = false;
    this.pickCb = i => { if (done || !ids[i]) return; done = true; re.hidden = true; Snd.play('pick'); [...box.children].forEach((c, j) => { c.classList.add(j === i ? 'sel' : 'no'); c.disabled = true; }); cb(ids[i]); };
    box.replaceChildren(...ids.map((id, i) => { const u = UP[id], r = RAR[u.r]; return el('button', { cls: 'card ' + r.n.toLowerCase(), style: `--c:${r.c};animation-delay:${i * .06}s`, onclick: () => this.pickCb(i) }, el('div', { cls: 'pic' }, icon(u.icon)), el('div', { cls: 'r' }, el('span', { text: r.n }), el('kbd', { text: String(i + 1) })), el('b', { text: u.n }), el('p', { text: u.d }), el('small', { text: u.tag })); }));
    Snd.play('full');
  },
  pickNote(s) { $('pickNote').textContent = s; },
  pickHide() { $('pick').hidden = true; this.pickCb = null; },

  // ---- HUD ----
  buildSlots(p) {
    const mk = (ic, key, f, cls) => { const b = el('button', { cls: 'slot ' + cls, tabindex: -1 }, icon(ic), el('i'), el('em'), el('kbd', { text: key }), el('u')); b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); f(e); }; return b; };
    const l = [mk('shield', 'Space', e => Input.press('s', 0, e), 'shield')]; for (let i = 0; i < 3; i++) { const a = p.abil[i]; const b = mk(a ? a.id : 'gear', 'QER'[i], e => Input.press('a', i, e), a ? '' : 'empty'); if (a) b.title = ABIL[a.id].n; l.push(b); } $('slots').replaceChildren(...l); this.slotEls = l; this.slotKey = p.abil.map(a => a.id).join();
  },
  set(e, k, v) { if (e['_' + k] !== v) { e['_' + k] = v; if (k === 'text') e.textContent = v; else if (k === 'sx') e.style.transform = `scaleX(${v})`; else if (k === 'sy') e.style.transform = `scaleY(${v})`; else if (k === 'hidden') e.hidden = v; else e.classList.toggle(k, v); } },
  hud(g) {
    const w = g.w, p = w.players[g.me], S = this.set; if (!p) return;
    const h = r2(clamp(p.hp / p.maxhp, 0, 1)); S($('hpFill'), 'sx', h); S($('hpGhost'), 'sx', h); S($('hpBar'), 'sx', r2(clamp(p.bar / 60, 0, 1))); S($('hpNum'), 'text', Math.max(0, Math.ceil(p.hp)) + ' / ' + p.maxhp);
    const many = w.players.length > 2, o = many ? w.players.filter(q => q !== p).sort((a, b) => b.kos - a.kos)[0] : w.players[1 - g.me]; this.party(w, p, many); S($('mainInfo'), 'text', w.mode === 'duel' && o ? `${p.kos} : ${o.kos}` : fmtTime(w.clock)); S($('upFill'), 'sx', r2(clamp(1 - (g.nextUp - w.clock) / 60, 0, 1)));
    // Show what a kill just took off the wait
    const nu = Math.round(g.nextUp), off = (this.nu ?? nu) - nu; if (off > 0 && off < 60 && this.nuW === w) { const c = $('upCut'); c.textContent = '−' + off + 's'; c.hidden = true; void c.offsetWidth; c.hidden = false; clearTimeout(this.nt); this.nt = setTimeout(() => { c.hidden = true; }, 850); } this.nu = nu; this.nuW = w;
    S($('subInfo'), 'text', w.mode === 'duel' && o && !many ? `You vs ${o.name}. Upgrade in ${Math.max(0, Math.ceil(g.nextUp - w.clock))}s` : `Upgrade in ${Math.max(0, Math.ceil(g.nextUp - w.clock))}s`); S($('score'), 'text', w.mode === 'duel' ? '' : w.mode === 'rush' ? Math.round(clamp(p.x / w.map.goal.x, 0, 1) * 100) + '%' : w.players.reduce((s, q) => s + q.score, 0).toLocaleString('en'));
    const b = w.enemies.find(e => e.boss); S($('boss'), 'hidden', !b); if (b) { S($('bossName'), 'text', ENEMY[b.type].name); S($('bossFill'), 'sx', r2(clamp(b.hp / b.maxhp, 0, 1))); }
    const bf = []; if (p.combo > 1) bf.push(p.combo + ' combo'); if (p.overT > 0) bf.push('Overcharge ' + Math.ceil(p.overT)); if (p.freeT > 0) bf.push('Endless slings ' + Math.ceil(p.freeT)); if (p.giantT > 0) bf.push('Giant ' + Math.ceil(p.giantT)); if (p.ghostT > 0) bf.push('Ghost ' + Math.ceil(p.ghostT)); if (p.rockT > 0) bf.push('Rocket Boots ' + Math.ceil(p.rockT)); if (p.bumpT > 0) bf.push('Bumper Mode ' + Math.ceil(p.bumpT)); if (p.dblT > 0) bf.push('Double time ' + Math.ceil(p.dblT)); if (p.smokeT > 0) bf.push('Hidden'); if (p.phoenix > 0) bf.push('Phoenix ready'); if (p.nextOver) bf.push('Next sling overcharged'); if (p.up.pinball && p.wallN > 1) bf.push('Pinball +' + Math.min(10, p.wallN) * 15 + '%'); if (p.st.slow > 0) bf.push('Chilled'); const key = bf.join('|'); if (this.bk !== key) { this.bk = key; $('buffs').replaceChildren(...bf.map(t => el('span', { text: t }))); }
    if (this.slotKey !== p.abil.map(a => a.id).join() || !this.slotEls.length) this.buildSlots(p);
    const slot = (e, cd, max, n, cap, on) => { const [, sh, tx, , ct] = e.children, wait = n <= 0; S(sh, 'sy', cd > 0 ? r2(clamp(cd / max, 0, 1)) * (wait ? 1 : .5) : 0); S(tx, 'text', wait && cd > 0 ? String(Math.ceil(cd)) : ''); S(ct, 'text', cap > 1 ? String(n) : ''); S(e, 'on', on); };
    slot(this.slotEls[0], p.shCd, p.shMax, p.shN, p.shCap, p.shT > 0); p.abil.forEach((a, i) => { if (this.slotEls[i + 1]) slot(this.slotEls[i + 1], a.cd, ABIL[a.id].cd, a.n, p.up[`a:${a.id}:twin`] ? 2 : 1, false); });
  },
  // With more than two players: everyone else, with health or knockouts
  party(w, me, many) {
    const box = $('party'), l = many ? w.players.filter(p => p !== me) : [], key = l.map(p => p.name + p.skin).join('|'), duel = w.mode === 'duel'; this.set(box, 'hidden', !many);
    if (box._key !== key) { box._key = key; box.replaceChildren(...l.map(p => { const s = SKINS[p.skin]; return el('div', {}, el('i', { style: `background:linear-gradient(135deg,${s.a},${s.b})` }), el('span', { text: p.name }), el('b'), el('u', {}, el('s'))); })); }
    l.forEach((p, i) => { const r = box.children[i]; this.set(r, 'out', p.dead); this.set(r.children[2], 'text', duel ? String(p.kos) : p.down ? 'Help!' : ''); this.set(r.children[3].firstChild, 'sx', r2(clamp(p.hp / p.maxhp, 0, 1))); });
  },
  ups(p) { return el('div', { cls: 'list', style: 'height:auto;max-height:38vh' }, ...p.upList.map(id => this.item(UP[id]))); },
};
