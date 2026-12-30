const DT = 1 / 90;
function mk(mapId, mode, n = 1, o = {}) {
  const w = new World(getMap(mapId), { mode, solo: n === 1, ...o });
  for (let i = 0; i < n; i++) { const p = makePlayer(i, { team: mode === 'duel' ? i : 0 }); p.ai = new Bot(p, o.lv ?? 1); w.addPlayer(p); }
  return w;
}
function run(w, secs, each) { for (let t = 0; t < secs; t += DT) { w.clock += DT; for (const p of w.players) if (p.ai) p.ai.think(w, DT); w.step(DT); w.fxq.length = 0; w.tileq.length = 0; if (each) each(t); check(w); } }
function check(w) {
  for (const l of [w.players, w.enemies, w.props, w.projs, w.zones, w.picks]) for (const e of l) if (!Number.isFinite(e.x + e.y + (e.hp || 0) + (e.vx || 0) + (e.vy || 0))) throw new Error('NaN in ' + (e.type || e.k || e.name) + ' ' + JSON.stringify({ ...e, src: 0, by: 0, own: 0, ai: 0 }).slice(0, 400));
}
function withReqs(w, p, id) { for (const r of UP[id].req) withReqs(w, p, r); giveUpgrade(w, p, id); }

const TOTAL = 2000; assert.strictEqual(UPS.length, TOTAL); assert.strictEqual(Object.keys(UP).length, TOTAL);
assert.strictEqual(new Set(UPS.map(u => u.n)).size, TOTAL, 'unique names');
assert.strictEqual(new Set(UPS.map(u => u.d)).size > 1830, true);
for (const u of UPS) for (const r of u.req) assert(UP[r], u.id + ' needs missing ' + r);
// Every core upgrade and every special evolution must be read somewhere in the rules
for (const u of UPS.filter(u => u.kind === 'core')) assert(new RegExp(`(u|up)\\.${u.id}\\b|id === '${u.id}'`).test(src), 'core never used: ' + u.id);
for (const id in ABIL) for (const k in ABIL[id].ev) assert(src.includes(`m('${k}')`) && ABIL[id].cast.toString().includes(`m('${k}')`) || src.includes(`'a:${id}:${k}'`), `evolution never used: ${id}:${k}`);
console.log(TOTAL + ' upgrades, all wired');

// Offers: dash only after third sling
{ const w = mk('rooftops', 'survival'), p = w.players[0]; for (let i = 0; i < 400; i++) { const o = makeOffers(p, w.map.feat, 5); assert.strictEqual(new Set(o).size, 5); assert(!o.includes('dash')); }
  giveUpgrade(w, p, 'third'); let seen = 0; for (let i = 0; i < 2000; i++) if (makeOffers(p, w.map.feat, 5).includes('dash')) seen++; assert(seen > 20); console.log('dash offered', seen, 'times in 2000 once Third Sling is owned'); }

// Core rules
{ const W = (mode = 'survival', n = 1) => { const w = mk('temple', mode, n, { spawnOff: true }); w.players.forEach(p => { p.ai = null; p.inv = 0; }); return w; }, go = (w, s) => { for (let i = 0; i < s / DT; i++) w.step(DT); };
  let w = W(), p = w.players[0]; go(w, .5); p.inv = 0; assert.strictEqual(p.slings, 2); assert(w.sling(p, 0, -1, .6, 0)); go(w, .05); assert(w.sling(p, 0, -1, .6, 0)); go(w, .05); assert(!w.sling(p, 0, -1, .6, 0), 'only two slings'); giveUpgrade(w, p, 'third'); go(w, 3); w.sling(p, 0, -1, .6, 0); go(w, .05); w.sling(p, 0, -1, .6, 0); go(w, .05); giveUpgrade(w, p, 'dash'); assert(w.sling(p, 1, 0, .6, 0) && p.dashT > 0, 'third sling is a dash');
  w = W(); p = w.players[0]; go(w, .5); p.inv = 0; assert(w.shield(p)); assert.strictEqual(p.shCd, 5); assert.strictEqual(w.hurtP(p, 50, null, { nx: 1, ny: 0 }), 'block'); assert(p.hp === 100 && p.vx > 700, 'shield bounces'); go(w, 1.5); assert(!w.shield(p), 'on cooldown'); go(w, 3.7); assert(w.shield(p), 'ready after 5 s');
  w = W('survival', 2); p = w.players[0]; const q = w.players[1]; go(w, .5); p.inv = 0; w.hurtP(p, 999, null, {}); assert(p.down && !w.over); for (let i = 0; i < 250 && p.dead; i++) { q.x = p.x; q.y = p.y; q.vy = 0; w.step(DT); } assert(!p.dead, 'partner revives'); p.inv = q.inv = 0; w.hurtP(p, 999, null, {}); w.hurtP(q, 999, null, {}); assert(w.over, 'both down ends the run');
  w = W(); p = w.players[0]; const sk = w.addEnemy('archer', 700, 700); sk.spawnT = 0; w.hurt(sk, 21, p); assert(sk.pile && !sk.dead, 'skeleton collapses'); go(w, 4.2); assert(!sk.pile && !sk.dead, 'and rebuilds'); w.hurt(sk, 15, p); assert(sk.dead, 'second time is final');
  console.log('core rules ok'); }

// New upgrades do what their card says
{ const W = (...ups) => { const w = mk('temple', 'survival', 1, { spawnOff: true }), p = w.players[0]; p.ai = null; w.enemies = []; for (let i = 0; i < 90; i++) w.step(DT); const fx = p.x / T | 0, fy = Math.round((p.y + p.s) / T); for (let x = fx - 5; x < fx + 14; x++) { w.setT(x, fy, SOLID); for (let y = fy - 6; y < fy; y++) w.setT(x, y, E); } for (const u of ups) withReqs(w, p, u); p.inv = 0; p.hp = p.maxhp; p.slings = p.maxSlings; return [w, p]; };
  const go = (w, s, f) => { for (let i = 0; i < s / DT; i++) { w.step(DT); w.fxq.length = 0; if (f) f(); } }, foe = (w, p, k = 'brute', dx = 120, dy = 0) => { const e = w.addEnemy(k, p.x + dx, p.y + dy); e.spawnT = 0; e.st.stun = 1; return e; }, ok = (c, n) => { if (!c) throw new Error('does not do what it says: ' + n); };
  // every new ability affects an enemy in front of you
  for (const id of ['laser', 'crush', 'toss', 'spin', 'snow', 'leech', 'shrink', 'saw', 'potato', 'yoyo', 'shark', 'piano', 'bees', 'breath', 'cannon', 'polar', 'plant', 'ufo', 'disco', 'sword', 'mole']) for (const ev of [[], Object.keys(ABIL[id].ev).map(k => 'a:' + id + ':' + k)]) {
    let hits = 0; for (let n = 0; n < 6; n++) { const [w, p] = W('a:' + id, ...ev), l = [foe(w, p, 'walker', 90), foe(w, p, 'walker', 150), foe(w, p, 'walker', 210)], h = l.reduce((s, e) => s + e.hp, 0); p.inv = 99; p.cx = p.x + 300; p.cy = p.y; ok(w.ability(p, 0), id + ' casts'); go(w, 4); if (l.reduce((s, e) => s + (e.dead ? 0 : e.hp), 0) < h - 5) hits++; } ok(hits >= 5, id + ' ' + ev + ' ' + hits + '/6'); }
  { const [w, p] = W('lastcall'); w.sling(p, 0, -1, .5, 0); go(w, .05); w.sling(p, 0, -1, .3, 0); ok(p.megaT > 0, 'lastcall'); }
  { const [w, p] = W('momentum'); w.sling(p, 1, 0, .5, 0); const a = p.vx; go(w, .03); w.sling(p, 1, 0, .5, 0); ok(p.vx > a * 1.2, 'momentum'); }
  { const [w, p] = W('airbrake'); w.sling(p, 1, -1, 1, 0); go(w, .1); p.ch = true; p.pw = 1; go(w, .03); ok(hyp(p.vx, p.vy) < 300, 'airbrake'); }
  { const [w, p] = W('reactive'); p.reactT = 0; w.hurtP(p, 30, null, {}); ok(p.hp === 100, 'reactive'); p.inv = 0; w.hurtP(p, 30, null, {}); ok(p.hp === 70, 'reactive only once'); go(w, 6); p.inv = 0; const h = p.hp; w.hurtP(p, 5, null, {}); ok(p.hp < h, 'reactive cooldown'); }
  { const [w, p] = W('secondwind'); p.hp = 50; p.safeT = 0; go(w, 4); ok(p.hp < 59, 'secondwind waits'); const h = p.hp; go(w, 3); ok(p.hp > h + 13, 'secondwind heals'); }
  { const [w, p] = W('slipshield', 'lastgasp'); const e = foe(w, p); p.slings = 0; const h = e.hp; w.shield(p); ok(p.slings === p.maxSlings, 'slipshield'); go(w, 1.6, () => { e.x = p.x + 100; e.y = p.y; e.cd = 9; }); ok(e.hp < h - 10, 'lastgasp'); }
  { const [w, p] = W('bounty', 'bounty2', 'a:storm'); const e = foe(w, p, 'walker'); go(w, 3, () => { p.inv = 1; }); ok(e.mark || e.dead, 'bounty marks'); if (!e.dead) { p.abil[0].n = 0; p.abil[0].cd = 14; w.picks = []; w.hurt(e, 999, p, { kill: 1 }); ok(w.picks.length && p.abil[0].n === 1, 'bounty pays'); } }
  { const [w, p] = W('bones'); w.hurt(foe(w, p, 'archer'), 999, p, { kill: 1 }); ok(p.bones === 1, 'bones'); w.sling(p, 1, 0, 1, 0); ok(p.bones === 0 && w.projs.some(q => q.k === 'bone' && q.team === 0), 'bones thrown'); }
  { const [w, p] = W('infect'); let n = 0; for (let i = 0; i < 60; i++) { const e = foe(w, p, 'walker', 300); w.hurt(e, 999, p, { kill: 1 }); go(w, .6, () => { p.inv = 1; }); n = Math.max(n, w.enemies.filter(e => e.team === 0).length); } ok(n > 0 && n <= 5, 'infect ' + n); }
  { const [w, p] = W('skewer'); const e = foe(w, p, 'brute', 70); w.sling(p, 1, -.1, 1, 1); let held = 0; go(w, 1.5, () => { if (p.skew) held = 1; }); ok(held && (e.dead || e.hp < e.maxhp * .5), 'skewer'); }
  { const [w, p] = W('spikeproof'); w.sawp = []; w.fallers = []; let hurt = 0; const m = w.map; for (let y = 1; y < w.h - 1 && !hurt; y++) for (let x = 3; x < w.w - 3; x++) if (w.get(x, y) === SPU) { p.x = x * T + 24; p.y = (y - 1) * T; p.vx = 0; p.vy = 300; p.inv = 0; const h = p.hp; go(w, .4); if (p.hp < h) hurt = 1; } ok(!hurt, 'spikeproof'); }
  { const [w, p] = W('frostfire'); const e = foe(w, p); w.status(e, 'frz', 2, p); const h = e.hp; w.status(e, 'burn', 2, p); ok(e.hp < h - 15 && e.st.frz <= 0, 'frostfire'); }
  { const [w, p] = W('faraday'); const e = foe(w, p); const h = e.hp; w.shield(p); ok(e.hp < h - 20, 'faraday'); }
  { const [w, p] = W('reactor', 'a:storm', 'a:hook'); w.ability(p, 0); const c = p.abil[0].cd; w.ability(p, 1); ok(p.abil[0].cd <= c - 3, 'reactor'); }
  { const [w, p] = W('firebird'); w.hurtP(p, 999, null, {}); ok(!p.dead && p.flyT > 0, 'firebird'); }
  { const [w, p] = W('a:rewind', 'a:rewind:cd', 'a:hook'); go(w, 1); w.ability(p, 1); ok(p.abil[1].n === 0, 'hook used'); w.ability(p, 0); go(w, .05); ok(p.abil[1].n === 1, 'Do-Over readies the others'); }
  // Slow healing, 5 seconds off per kill, and the abilities that do not simply deal damage
  { const [w, p] = W(); p.hp = 50; go(w, 5); ok(p.hp > 58 && p.hp < 62, 'regeneration'); p.hp = 99.9; go(w, 1); ok(p.hp === 100, 'stops at full'); }
  { const [w, p] = W('a:overtime'); w.cut = 0; w.hurt(foe(w, p, 'walker'), 999, p, { kill: 1 }); ok(w.cut === 5, 'a kill is 5 s'); w.ability(p, 0); w.hurt(foe(w, p, 'walker'), 999, p, { kill: 1 }); ok(w.cut === 15, 'double time'); }
  { const [w, p] = W('a:mind'); ok(!w.ability(p, 0) && p.abil[0].n === 1 && p.abil[0].cd === 0, 'no target costs nothing'); const e = foe(w, p, 'walker'); w.ability(p, 0); ok(e.team === p.team, 'mind control'); go(w, 15, () => { p.inv = 1; }); ok(e.dead && w.cut === 0, 'puppets drop dead, without credit'); }
  { const [w, p] = W('a:smoke'), e = foe(w, p, 'brute'); w.ability(p, 0); go(w, .1); ok(w.targetOf(e) === null, 'hidden in smoke'); go(w, 5.2, () => { p.inv = 1; }); ok(w.targetOf(e) === p, 'visible again'); }
  { const [w, p] = W('a:swing'); p.cx = p.x + 200; p.cy = p.y - 300; w.ability(p, 0); ok(p.ropeT > 0, 'rope'); let far = 0; go(w, 3, () => { p.inv = 1; far = Math.max(far, hyp(p.x - p.rx, p.y - p.ry) - p.rl); }); ok(far < 60, 'rope holds, stretch ' + far); w.sling(p, 1, -1, 1, 0); ok(p.ropeT === 0, 'sling lets go'); }
  { const [w, p] = W('a:jelly'); p.cx = p.x + 150; p.cy = p.y; w.ability(p, 0); go(w, 1); const z = w.zones.find(z => z.k === 'jelly'); p.x = z.x; p.y = z.y - z.r - 60; p.vy = 500; p.vx = 0; p.slings = 0; go(w, .2); ok(p.vy < -400 && p.slings === p.maxSlings, 'jelly bounces you'); }
  { const [w, p] = W('a:pinata'), e = foe(w, p, 'brute'); p.cx = e.x; p.cy = e.y; w.ability(p, 0); w.hurt(e, 10, p); ok(e.pin && w.projs.some(q => q.k === 'coin'), 'piñata pays'); w.picks = []; w.hurt(e, 999, p, { kill: 1 }); ok(w.picks.length, 'piñata breaks'); }
  { let f = 0; for (let i = 0; i < 12; i++) { const [w, p] = W('a:slots', 'a:slots:house'), e = foe(w, p, 'brute'); p.hp = 40; const h = e.hp; w.ability(p, 0); go(w, 3); if (e.hp < h || p.hp > 60 || e.dead) f++; } ok(f > 9, 'slots do something ' + f); }
  { const [w, p] = W('r:tick:link'); const a = foe(w, p, 'brute', 150), b = foe(w, p, 'brute', -200); EFFECTS.link.f(w, p, p.x, p.y, 1, 0, 1, false); const h = b.hp; w.hurt(a, 40, p); ok(b.hp < h - 15, 'link shares damage'); }
  { const [w, p] = W(); let f = 0; for (let i = 0; i < 300; i++) f += makeOffers(p, w.map.feat, 3).some(id => UP[id].need === 'ability' || UP[id].icon === 'fusion') ? 1 : 0; ok(!f, 'gated upgrades stay hidden'); for (const u of ['rubber', 'volt']) giveUpgrade(w, p, u); for (let i = 0; i < 200; i++) f += makeOffers(p, w.map.feat, 3).includes('thunderwall') ? 1 : 0; ok(f > 40, 'fusion offered ' + f + ' of 200'); console.log('new upgrades behave; fusion offered', f, 'of 200 once both parents are owned'); }
}

// The 200 abilities of arsenal.js and the enemies of foes.js
{ const W = (...ups) => { // a closed room, 30 tiles wide
    const w = mk('temple', 'survival', 1, { spawnOff: true }), p = w.players[0]; p.ai = null; w.enemies = []; w.fallers = []; w.sawp = []; w.map = { ...w.map, saws: [], lasers: [], portals: [], pads: [], winds: [], pools: [] };
    w.firm = () => true; // this room stays whole, breaking walls is tested further down
    for (let x = 4; x < 36; x++) for (let y = 6; y < 20; y++) w.setT(x, y, x === 4 || x === 35 || y === 6 || y === 19 ? SOLID : E);
    p.x = 14 * T; p.y = 19 * T - p.s - 1; p.vx = p.vy = 0; for (const u of ups) withReqs(w, p, u); p.inv = 0; p.cx = p.x + 260; p.cy = p.y - 10; w.step(DT); return [w, p]; };
  const go = (w, s, f) => { for (let i = 0; i < s / DT; i++) { w.step(DT); check(w); w.fxq.length = 0; if (f) f(i * DT); } }, ok = (c, n) => { if (!c) throw new Error('does not do what it says: ' + n); };
  const foe = (w, p, k = 'walker', dx = 120, still = 1) => { const e = w.addEnemy(k, p.x + dx, 19 * T - ENEMY[k].s - 1); e.spawnT = 0; if (still) e.st.stun = 9; return e; }, ab = (w, p) => w.ability(p, 0), X = id => ['a:' + id, 'a:' + id + ':x'];
  assert.strictEqual(ARS.length, 200); for (const id of ARS) { const a = ABIL[id]; ok(a.ic && a.c && a.d && Object.keys(a.ev).length === 1 && a.cd >= 4, id + ' is complete'); }
  // Evolutions that hit harder than the plain ability
  for (const id of ['glove', 'racket', 'puck', 'tilt', 'crackers', 'popcorn', 'bowl', 'car', 'whale', 'dozer', 'kraken', 'airstrike', 'dodgeball', 'jellyfish', 'gumball', 'gnomes', 'spinb', 'wstrike', 'pmoon', 'volcano', 'toaster', 'egg', 'rook', 'blocks', 'camera', 'frog', 'highnote']) {
    const dmg = ups => { let s = 0; for (let n = 0; n < 8; n++) { const [w, p] = W(...ups); for (const dx of [90, 150, 220, -130, 330]) { const e = foe(w, p, 'brute', dx); e.hp = e.maxhp = 2000; e.s = 24; e.m = 1.5; } p.inv = 99; ok(ab(w, p), id + ' casts'); go(w, id === 'volcano' ? 10 : 7, () => { p.cx = p.x + 260; p.cy = p.y - 10; }); s += p.dealt; } return s / 8; }, a = dmg(['a:' + id]), b = dmg(X(id)); ok(a > 14 && b > a * 1.08, id + ' evolves: ' + a.toFixed(0) + ' -> ' + b.toFixed(0)); }
  // Damage you receive
  const taken = (id, o = {}, f) => { const [w, p] = W(...[].concat(id)); ab(w, p); go(w, .1); if (f) f(w, p); p.inv = 0; p.hp = p.maxhp; w.hurtP(p, 40, o.src ? foe(w, p) : null, o); return [p.maxhp - p.hp, w, p]; };
  ok(taken('a:umbrella', { ny: 1 })[0] === 0 && taken('a:umbrella', { ny: -1 })[0] === 40, 'umbrella'); ok(taken('a:turtle')[0] === 0 && taken('a:metal')[0] === 0, 'turtle, metal'); ok(taken('a:piggy')[0] === 16, 'piggy bank'); ok(taken(X('karma'))[0] === 20, 'instant karma');
  { const [w, p] = W('a:opposite'); ab(w, p); p.hp = 50; w.hurtP(p, 30, null, {}); ok(p.hp === 80, 'opposite day'); }
  { const [w, p] = W('a:karma'), e = foe(w, p, 'brute'), h = e.hp; ab(w, p); w.hurtP(p, 20, e, {}); ok(e.hp <= h - 79, 'karma'); }
  { const [d, w, p] = taken('a:iou'); ok(d === 0, 'iou'); go(w, 6.2, () => { p.inv = 1; }); ok(p.hp < p.maxhp - 5, 'iou is paid'); }
  { const [w, p] = W('a:savept'); const x = p.x; ab(w, p); go(w, .1); p.x += 300; p.inv = 0; w.hurtP(p, 999, null, {}); ok(!p.dead && Math.abs(p.x - x) < 2, 'save point'); p.inv = 0; w.hurtP(p, 999, null, {}); ok(p.dead, 'only once'); }
  { const [w, p] = W(...X('ninjalog')), e = foe(w, p, 'brute', 200), h = e.hp; ab(w, p); w.hurtP(p, 40, e, {}); ok(p.hp === p.maxhp && p.x > e.x - 90 && e.hp < h, 'log trick'); go(w, 1); }
  { const [w, p] = W('a:mitt'), e = foe(w, p, 'brute', 200), h = e.hp; ab(w, p); for (let i = 0; i < 4; i++) w.shoot({ k: 'bone', x: p.x - 200, y: p.y - 20 * i, vx: 600, vy: 0, r: 8, dmg: 10, life: 3 }); go(w, 5); ok(p.hp === p.maxhp && e.hp < h - 60, 'mitt throws back'); }
  // Moving around
  { const [w, p] = W('a:switch'), e = foe(w, p, 'walker', 250), a = p.x, b = e.x; ab(w, p); ok(Math.abs(p.x - b) < 5 && Math.abs(e.x - a) < 5, 'swap places'); }
  { const [w, p] = W('a:burrow'); ok(!ab(w, p), 'needs a wall'); for (let y = 12; y < 19; y++) w.setT(18, y, SOLID); const e = foe(w, p, 'brute', 5 * T); p.cx = p.x + 300; p.cy = p.y; const h = e.hp; ok(ab(w, p) && p.x > 19 * T && !w.hits(p.x, p.y, p.s) && e.hp < h, 'tunnel drill'); }
  { const [w, p] = W('a:leash'), x = p.x; ab(w, p); const e = foe(w, p, 'brute', 110), h = e.hp; p.x += 400; go(w, 2.7); ok(Math.abs(p.x - x) < 200 && e.hp < h - 20, 'rubber leash'); }
  { const [w, p] = W('a:bigsling'); ab(w, p); go(w, .6); ok(hyp(p.vx, p.vy) > 700, 'giant slingshot'); }
  { const [w, p] = W('a:carpet'); p.y -= 250; ab(w, p); go(w, 1); ok(p.y < 19 * T - 180, 'magic carpet'); }
  { const [w, p] = W('a:cycle'), e = foe(w, p, 'brute', 0); e.y = p.y - 150; const cx = e.x, cy = e.y, h = e.hp; ab(w, p); go(w, 1.6, t => { p.x = cx + Math.cos(t * 5) * 120; p.y = cy + Math.sin(t * 5) * 100; p.vx = p.vy = 0; p.inv = 1; e.x = cx; e.y = cy; e.vy = 0; }); ok(e.dead || e.hp < h - 80, 'closed loop'); }
  { const [w, p] = W('a:dots'), e = foe(w, p, 'brute', 300), h = e.hp; p.y -= 250; ab(w, p); const l = w.zones.filter(z => z.k === 'gad'); ok(l.length === 5, 'five stars'); go(w, .4); for (const z of l) { p.x = z.x; p.y = z.y; p.vx = p.vy = 0; go(w, .05); } ok(e.hp < h - 60, 'all five'); }
  // Credit, copies and cooldowns
  { const [w, p] = W('a:headhunt'); const e = foe(w, p); ab(w, p); w.cut = 0; w.picks = []; w.hurt(e, 999, p, { kill: 1 }); ok(w.cut === 10 && w.picks.length, 'headhunter'); }
  { const [w, p] = W('a:vanishact'), a = foe(w, p, 'walker', 100), b = foe(w, p, 'brute', 300), h = b.hp; p.cx = a.x; p.cy = a.y; ab(w, p); ok(!w.enemies.includes(a), 'gone'); go(w, 3); ok(b.hp < h, 'and back'); }
  { const [w, p] = W('a:merge'), a = foe(w, p, 'walker', 100), b = foe(w, p, 'brute', 160); ab(w, p); ok(a.dead !== b.dead && Math.max(a.hp, b.hp) <= 42 * 1.01, 'two become one'); }
  { const [w, p] = W('a:counterfeit'); foe(w, p, 'brute', 200); ab(w, p); const c = w.enemies.find(e => e.team === 0); ok(c && c.type === 'brute', 'counterfeit'); go(w, 16, () => { p.inv = 1; }); ok(c.dead, 'does not last'); }
  { const [w, p] = W('a:battery', 'a:storm'); w.ability(p, 1); ok(p.abil[1].n === 0, 'used'); ab(w, p); ok(p.abil[1].n === 1, 'battery'); }
  { const [w, p] = W('a:ffwd', 'a:storm'); foe(w, p); w.ability(p, 1); const c = p.abil[1].cd; ab(w, p); go(w, 1); ok(p.abil[1].cd < c - 4, 'fast forward'); }
  { const [w, p] = W('a:encore'); ok(!ab(w, p), 'nothing to repeat'); const [v, q] = W('a:encore', 'a:storm'), e = foe(v, q, 'brute'), h = e.hp; ab(v, q); go(v, 1); ok(e.hp < h && q.abil[1].n === 1, 'do it again'); }
  { const [w, p] = W('a:lullaby'), e = foe(w, p, 'brute', 120, 0), h = e.hp; ab(w, p); go(w, .2); w.hurt(e, 10, p); ok(h - e.hp > 29, 'sleeper'); }
  { const [w, p] = W('a:pact'), e = foe(w, p, 'brute'), h = e.hp; ab(w, p); go(w, .05); w.hurt(e, 10, p); ok(h - e.hp > 19 && p.hp < 82, 'blood pact'); }
  { const [w, p] = W('a:stink'), e = foe(w, p, 'walker', 60, 0); e.st.stun = 0; w.zone({ k: 'gad', n: ARSENAL.stink.ix, src: p, x: p.x, y: p.y, r: 20, blue: 0, burn: 0, hs: {} }); e.fearT = w.t + 2; e.fearX = p.x; const x = e.x; go(w, 1.5); ok(e.x > x + 120, 'runs away'); }
  let casts = 0; for (let i = 0; i < 300; i++) { const [w, p] = W('a:copycat'); for (const dx of [90, 160, 240, -120]) foe(w, p, 'walker', dx); if (ab(w, p)) casts++; go(w, 1); } ok(casts > 290, 'copycat ' + casts);

  // ---- enemies: each one attacks in its own way, can be destroyed and never breaks anything
  const hurtBy = (k, dx, s = 12, f) => { let n = 0; for (let i = 0; i < 6; i++) { const [w, p] = W(); const e = foe(w, p, k, dx, 0); if (ENEMY[k].fly) e.y -= 200; let h = 0; go(w, s, () => { if (p.hp < p.maxhp - 3) h = 1; p.hp = p.maxhp; if (f) f(w, p, e); }); n += h; } return n; };
  for (const k of ['spitter', 'digger', 'fuse', 'angler', 'sniper', 'roller', 'slime', 'slimelet', 'bat', 'floater', 'wraith', 'mimic', 'gblob', 'reaper']) { const n = hurtBy(k, k === 'mimic' ? 90 : 340); ok(n >= 5, k + ' attacks, ' + n + '/6'); }
  for (const k in MORE_FOES) { const [w, p] = W(), e = foe(w, p, k, 200, 0); go(w, .5, () => { p.inv = 1; }); w.hurt(e, 99999, p, { kill: 1 }); ok(e.dead && p.kills === 1, k + ' can be destroyed'); go(w, 1, () => { p.inv = 1; }); }
  { const [w, p] = W(), e = foe(w, p, 'slime', 200); w.hurt(e, 999, p); go(w, .1); ok(w.enemies.filter(q => q.type === 'slimelet').length === 2, 'slime splits'); }
  { const [w, p] = W(), e = foe(w, p, 'thief', 300, 0); w.dropPick(e.x + 60, e.y, 'heart'); go(w, 2, () => { p.inv = 1; }); ok(e.loot === 'heart' && !w.picks.length, 'thief steals'); w.hurt(e, 999, p); ok(w.picks.some(q => q.k === 'heart'), 'and drops it'); }
  { const [w, p] = W(), a = foe(w, p, 'priest', 300, 0), b = foe(w, p, 'archer', 380); a.cd = 9; w.hurt(b, 21, p); ok(b.pile > 3, 'pile'); go(w, 1, () => { p.inv = 1; }); ok(!b.pile, 'priest rebuilds'); }
  { const [w, p] = W(), a = foe(w, p, 'screamer', 330, 0), b = foe(w, p, 'walker', 420, 0); a.cd = 0; go(w, 1.2, () => { p.inv = 1; }); ok(b.hasteT > w.t, 'screamer'); }
  { const [w, p] = W(), e = foe(w, p, 'mimic', 400, 0); go(w, 1.5); ok(e.face === 0 && Math.abs(e.x - p.x - 400) < 5, 'mimic waits'); p.x = e.x - 80; go(w, .1); ok(e.n === 1 && e.face, 'mimic wakes'); }
  { const [w, p] = W(), e = foe(w, p, 'digger', 300, 0); e.cd = 0; let hid = 0; go(w, 1.3, () => { p.inv = 1; if (e.dig > 0 && !w.near(0, e.x, e.y, 60).length) hid++; }); ok(hid > 20, 'digger is out of reach underground'); }
  { const [w, p] = W(), e = foe(w, p, 'wraith', 500, 0); for (let y = 7; y < 19; y++) w.setT(20, y, SOLID); let m = e.x; go(w, 7, () => { p.inv = 1; m = Math.min(m, e.x); }); ok(m < 20 * T, 'wraith goes through walls'); }
  { const [w, p] = W(), l = {}; w.spawnOff = false; w.clock = 400; for (let i = 0; i < 4000; i++) { w.spawnT = 0; w.waveBoss = 9; w.enemies = []; w.foeC = null; w.picks = [{ id: 1, k: 'heart', x: 0, y: 0, life: 9 }]; w.director(DT); for (const e of w.enemies) l[e.type] = 1; w.fxq.length = 0; } for (const q of SPAWN) ok(l[q[0]], q[0] + ' shows up'); }
  console.log('200 new abilities and', Object.keys(MORE_FOES).length, 'new enemies behave'); }

let t0 = performance.now(), dealt = {}, bad = [];
for (const u of UPS) {
  const w = mk('temple', 'survival', 1, { spawnOff: true }), p = w.players[0];
  p.ai = null; p.x = 600; p.y = 600; w.recalc(p);
  withReqs(w, p, u.id);
  for (let i = 0; i < 5; i++) { const e = w.addEnemy((u.i % 2 ? ['walker', 'archer', 'brute', 'knight', 'mage'] : ['slime', 'priest', 'digger', 'wraith', 'mimic'])[i], 700 + i * 50, 700); e.spawnT = 0; }
  try {
    for (let s = 0; s < 260; s++) {
      p.hp = Math.max(p.hp, 60); p.cx = p.x + 200; p.cy = p.y - 40;
      if (s % 45 === 20) { p.ch = true; p.ax = .8; p.ay = -.6; p.pw = 1; } if (s % 45 === 40) { p.slings = Math.max(1, p.slings); w.sling(p, .8, s % 2 ? .6 : -.6, 1, s % 3); }
      if (s === 10) for (let i = 0; i < p.abil.length; i++) w.ability(p, i);
      if (s === 60) w.shield(p);
      if (s === 150) w.power(p, 'heart');
      if (u.tr && s === 15) { const l = p.react[u.tr].find(r => r.ef === u.ef); assert(l && l.evo === (u.kind === 'evo')); l.next = 0; const before = w.zones.length + w.projs.length + w.fxq.length + w.timers.length; w.trig(p, u.tr, p.x, p.y, 1, 0); assert(w.zones.length + w.projs.length + w.fxq.length + w.timers.length > before || u.ef === 'heal', 'no effect ' + u.id); }
      w.step(DT); check(w); w.fxq.length = 0;
    }
    if (u.tr) dealt[u.ef + (u.kind === 'evo' ? '+' : '')] = (dealt[u.ef + (u.kind === 'evo' ? '+' : '')] || 0) + p.dealt / 20;
  } catch (e) { bad.push(u.id + ': ' + e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log('ran every upgrade in', Math.round(performance.now() - t0), 'ms, failures:', bad.length); bad.slice(0, 8).forEach(b => console.log(b));
console.log('avg damage by effect', Object.entries(dealt).map(([k, v]) => k + ':' + Math.round(v)).join(' '));
assert.strictEqual(bad.length, 0);

for (const a of ARENAS) {
  const w = mk(a[0], 'survival'), p = w.players[0]; assert(w.map.floor.length > 20, a[0]); assert(!w.hits(p.x, p.y, p.s), a[0] + ' spawn blocked'); for (const s of w.map.spawns) if (p.ai.unsafe(w, s.x, s.y)) console.log('  trap crosses spawn in', a[0], s.x / T | 0, s.y / T | 0);
  for (const q of w.map.pads) assert(!w.solidPt(q.x, q.y), a[0] + ' pad in wall ' + q.x / T + ',' + q.y / T);
  for (const q of w.map.portals) assert(!w.hits(q.x, q.y, 20) && !w.hits(q.x2, q.y2, 20), a[0] + ' portal in wall ' + [q.x, q.y, q.x2, q.y2].map(v => v / T | 0));
  for (const q of w.map.pups) assert(!w.solidPt(q.x, q.y), a[0] + ' pickup in wall ' + (q.x / T | 0) + ',' + (q.y / T | 0));
  let life = 0; run(w, 90, () => { if (!p.dead) life += DT; });
  const d = mk(a[0], 'duel', 2); run(d, 60, t => { if (t > 20 && !d.gave) { d.gave = 1; for (const q of d.players) for (let i = 0; i < 4; i++) giveUpgrade(d, q, pick(makeOffers(q, d.map.feat, 3))); } });
  assert(d.players.every(q => q.slingN > 25), a[0] + ' duel bot is idle'); assert(p.slingN > 10, a[0] + ' survival bot is idle');
  console.log(a[0].padEnd(10), 'survival bot lived', life.toFixed(0) + 's kills', p.kills, '| duel', d.players.map(q => q.kos).join('-'), 'deaths', d.players.map(q => q.deaths).join('-'));
}
COURSES.forEach((c, i) => { const w = mk('course' + i, 'rush'), p = w.players[0]; let t = 0; for (; t < 420 && !w.won; t += 1) run(w, 1); console.log(c[0].padEnd(16), w.won ? 'finished in ' + t + 's' : 'STUCK at tile ' + (p.x / T | 0) + ',' + (p.y / T | 0) + ' of ' + w.w, 'deaths', p.deaths); });
// Long survival with stacked upgrades: performance and stability
{ const w = mk('glacier', 'survival', 2, { solo: false, lv: 2 }); let worst = 0; const s = performance.now(); let next = 20;
  for (let i = 0; i < 300 * 90; i++) { const a = performance.now(); w.clock += DT; for (const p of w.players) { p.hp = Math.max(p.hp, 50); p.ai.think(w, DT); } w.step(DT); w.fxq.length = 0; w.tileq.length = 0; worst = Math.max(worst, performance.now() - a); if (w.clock > next) { next += 20; for (const p of w.players) giveUpgrade(w, p, pick(makeOffers(p, w.map.feat, 5))); } if (i % 90 === 0) check(w); }
  console.log('5 min co-op stress: avg', ((performance.now() - s) / 27000).toFixed(2), 'ms/step, worst', worst.toFixed(1), 'ms, enemies', w.enemies.length, 'kills', w.players.map(p => p.kills).join('+'), 'bosses', w.waveBoss); 
  Net.sent = []; const m = Net.pack(w, [0, 5]); console.log('snapshot bytes', JSON.stringify(m).length);
  const g = new World(getMap('glacier'), { mode: 'survival', remote: true }); for (let i = 0; i < 2; i++) g.addPlayer(makePlayer(i)); const game = { hist: [], lastAct: 0 }; Net.unpack(g, JSON.parse(JSON.stringify(m)), 1, game); g.step(DT); g.stepPlayer(g.players[1], DT, DT); Net.coast(g, DT, 1); assert.strictEqual(g.enemies.length, Math.min(60, w.enemies.length)); console.log('guest unpack ok'); }
// A guest that thinks it is under a platform while it really stands on it must end up on top
{ Net.sent = []; /* a new match, as in game.begin */ const mkw = o => { const w = new World(getMap('temple'), { mode: 'survival', ...o }); for (let i = 0; i < 2; i++) w.addPlayer(makePlayer(i)); for (let x = 5; x < 25; x++) for (let y = 5; y < 20; y++) w.setT(x, y, y === 12 || y === 19 ? SOLID : E); return w; };
  const w = mkw({}), g = mkw({ remote: true }), a = w.players[1], b = g.players[1], game = { hist: [], lastAct: 0, stuck: 0 }; a.x = b.x = 14 * T; a.y = 12 * T - a.s - .01; a.ground = true; b.y = 13 * T + b.s + 2; let i = 0;
  for (; i < 200 && hyp(a.x - b.x, a.y - b.y) > 6; i++) { game.hist.push({ n: i, x: b.x, y: b.y, vx: b.vx, vy: b.vy }); Net.unpack(g, JSON.parse(JSON.stringify(Net.pack(w, [0, i]))), 1, game); g.stepPlayer(b, DT, DT); if (b.y > 13 * T + 60) { b.y = 13 * T + b.s + 2; b.vy = 0; } }
  assert(i < 60, 'guest stays under the platform'); console.log('guest is put back on the platform after', i, 'snapshots'); }

// A guest whose connection is so slow that every answer is older than its memory must not drift away, or fall out of the world for ever
{ Net.sent = []; const mkw = o => { const w = new World(getMap('temple'), { mode: 'survival', ...o }); for (let i = 0; i < 2; i++) w.addPlayer(makePlayer(i)); return w; }, w = mkw({}), g = mkw({ remote: true }), a = w.players[1], b = g.players[1], game = { hist: [], lastAct: 0, stuck: 0 }; let seq = 1000, far = 0, low = 0;
  b.x = a.x + 900; b.y = g.ph + 40; b.vy = 900; for (let i = 0; i < 300; i++) { g.stepPlayer(b, DT, DT); low = Math.max(low, b.y); game.hist.push({ n: ++seq, x: b.x, y: b.y, vx: b.vx, vy: b.vy }); if (i % 6 === 0) Net.unpack(g, JSON.parse(JSON.stringify(Net.pack(w, [0, 5]))), 1, game); if (i > 60) far = Math.max(far, hyp(a.x - b.x, a.y - b.y)); }
  assert(far < 200, 'a guest on a slow connection drifted ' + far); assert(low <= g.ph + 61, 'a guest falls out of the world'); console.log('a guest on a very slow connection stays with the host'); }

// ---- up to six players ----
assert.strictEqual(MAXP, 6);
for (const [mode, ids] of [['survival', ARENAS.map(a => a[0])], ['duel', ARENAS.map(a => a[0])], ['rush', COURSES.map((_, i) => 'course' + i)]]) for (const id of ids) {
  const w = mk(id, mode, 6), at = `${id} ${mode}`; w.players.forEach((p, i) => { assert(!w.hits(p.x, p.y, p.s), at + ': player ' + i + ' starts in a wall'); for (const q of w.players) assert(p === q || hyp(p.x - q.x, p.y - q.y) > 40, at + ': two players start in one place'); });
  w.spawnOff = true; w.pending = []; for (const p of w.players) p.ai = null; run(w, 2.5); w.players.forEach((p, i) => { if (p.dead || p.hp < 60) console.log('  hard start for player', i, 'on', at, Math.round(p.hp)); });
}
// A knockout counts for the last one who hit; with two players always for the other one
{ const w = mk('peak', 'duel', 4), [a, b, c, d] = w.players; for (const p of w.players) p.inv = 0; w.hurtP(a, 20, b, {}); a.inv = 0; w.hurtP(a, 20, c, {}); a.inv = 0; w.hurtP(a, 999, null, {}); assert.deepStrictEqual([...w.players.map(p => p.kos)], [0, 0, 1, 0]); w.hurtP(d, 999, null, {}); assert.deepStrictEqual([...w.players.map(p => p.kos)], [0, 0, 1, 0]);
  const v = mk('peak', 'duel', 2); v.players[0].inv = 0; v.hurtP(v.players[0], 999, null, {}); assert.strictEqual(v.players[1].kos, 1); }
// Everybody hears the same snapshots, sees the same match; somebody who joins late catches up with one full snapshot
for (const mode of ['survival', 'duel']) {
  const w = mk('glacier', mode, 5, { lv: 2 }), room = () => new World(getMap('glacier'), { mode, remote: true }), mate = (g, i) => g.addPlayer(makePlayer(i, { team: mode === 'duel' ? i : 0 })), guest = (me, n) => { const g = room(); for (let i = 0; i < n; i++) mate(g, i); return { g, me, game: { hist: [], lastAct: 0, stuck: 0 } }; };
  const l = [guest(1, 5), guest(4, 5)]; let most = 0, sum = 0, n = 0, next = 6; Net.sent = []; const s = performance.now();
  run(w, 100, t => {
    for (const p of w.players) p.hp = Math.max(p.hp, 30); if (t > next) { next += 6; for (const p of w.players) giveUpgrade(w, p, pick(makeOffers(p, w.map.feat, 5))); }
    if (w.players.length === 5 && t > 50) { const p = makePlayer(5, { team: mode === 'duel' ? 5 : 0 }); p.ai = new Bot(p, 2); w.addPlayer(p); for (const q of l) mate(q.g, 5); l.push(guest(5, 6)); Net.sent = []; }
    if (++n % 5) return; const m = JSON.stringify(Net.pack(w, w.players.map(() => 0))); most = Math.max(most, m.length); sum += m.length;
    for (const q of l) { Net.unpack(q.g, JSON.parse(m), q.me, q.game); for (const k of ['hp', 'maxhp', 'kos', 'score', 'dead', 'shN', 'kills']) w.players.forEach((p, i) => { if (Math.abs(num(p[k]) - num(q.g.players[i][k])) > .01) throw Error(mode + ' player ' + i + ' ' + k + ' ' + p[k] + ' ' + q.g.players[i][k]); }); }
  });
  console.log(`six players, ${mode}: ${((performance.now() - s) / 9000).toFixed(2)} ms a step with bots and two to three guests, snapshots ${Math.round(sum / (n / 5))} characters on average, ${most} at most, enemies ${w.enemies.length}, knockouts ${w.players.map(p => p.kos).join('-')}`);
}

// ---- destruction ----
{ const ok = assert, W = (map = 'temple', mode = 'survival') => { const w = mk(map, mode, 1, { spawnOff: true }), p = w.players[0]; p.ai = null; w.enemies = []; w.props = []; w.foeC = null; return [w, p]; }, go = (w, s) => { for (let i = 0; i < s / DT; i++) w.step(DT); };
  const free = w => { for (let y = 5; y < w.h - 5; y++) for (let x = 5; x < w.w - 5; x++) if (w.get(x, y) === SOLID && !w.firm(x, y)) return [x, y]; };
  // Blocks crack, break and come back, wherever a map has some to break
  for (const a of ARENAS) { const [w, p] = W(a[0]), q = free(w); ok(q, a[0] + ' has blocks that break'); const [x, y] = q, i = y * w.w + x; p.x = (x > w.w / 2 ? 4 : w.w - 4) * T;
    w.wreck(x, y, 20); ok(w.get(x, y) === SOLID && w.chips.get(i).l > 0 && w.tileq.some(t => t[0] === i && t[1] < -1), 'cracks first'); ok.strictEqual(w.wreck(x, y, 60), 1); ok(!w.get(x, y) && w.dirty.has(i) && !w.chips.has(i), 'then breaks');
    for (const e of [...Array(9)].map((_, k) => 5 + k)) w.quake(e * 200, 900, 300, 500); ok(w.broke.size <= MAX_BROKEN); w.clock = 0; p.inv = 1e9; go(w, 32); ok(!w.broke.size, a[0] + ' repairs itself'); w.map.tiles.forEach((t, k) => ok(t === CRUMBLE || t === TICE || w.tiles[k] === t, a[0] + ' looks as before')); }
  // What must never break
  for (const a of ARENAS.concat(COURSES.map((c, i) => ['course' + i]))) { const [w] = W(a[0], a[0].startsWith('course') ? 'rush' : 'survival'), m = w.map; for (let y = 0; y < w.h; y++) for (const x of [0, 1, w.w - 2, w.w - 1]) ok.strictEqual(w.wreck(x, y, 1e5), 0); for (const s of m.spawns.concat(m.checks)) for (let r = 0; r < 5; r++) ok.strictEqual(w.wreck(Math.floor(s.x / T), Math.floor(s.y / T) + r, 1e5), 0, a[0] + ' keeps its starting places'); }
  // Nobody is walled in: a block waits while somebody stands there
  { const [w, p] = W(), [x, y] = free(w), i = y * w.w + x; w.wreck(x, y, 1e3); w.stepPlayer = () => {}; p.x = x * T + 24; p.y = y * T + 24; p.inv = 1e9; go(w, 30); ok(!w.get(x, y) && w.broke.has(i), 'waits'); p.x += 900; p.y = 200; go(w, 2); ok(w.get(x, y) === SOLID, 'comes back'); }
  { const [w, p] = W('course5', 'rush'), c = [[460, 28], [460, 29], [460, 30], [461, 30], [462, 30], [463, 30]]; for (const [x, y] of c) ok.strictEqual(w.wreck(x, y, 1e3), 1); w.stepPlayer = () => {}; p.inv = 1e9; p.x = 463 * T + 24; p.y = 30 * T + 24; go(w, 30); for (const [x, y] of c) ok(!w.get(x, y), 'the way out of a hole stays open'); p.x = 440 * T; p.y = 20 * T; go(w, 4); for (const [x, y] of c) ok(w.get(x, y), 'and closes afterwards'); }
  // Bots find the way out of a hole
  for (let r = 0; r < 4; r++) { const w = mk('course5', 'rush', 1, { spawnOff: true }), p = w.players[0]; for (const [x, y] of [[462, 28], [463, 28], [460, 29], [460, 30], [461, 30], [462, 30], [463, 30], [462, 29], [463, 29], [461, 29]]) w.wreck(x, y, 1e3); p.x = 462 * T + 24; p.y = 30 * T + 20; p.maxhp = p.hp = 1e6; let t = 0; for (; t < 40 && p.x < 470 * T; t++) run(w, 1); ok(t < 40, 'the bot leaves the hole'); }
  // Things
  const floor = (w, far) => w.map.floor.find(f => Math.abs(f[0] - far) < 900 && !w.hits(f[0], f[1] - 40, 38) && w.map.spawns.every(s => hyp(s.x - f[0], s.y - f[1]) > 300));
  for (const k of PKEYS) { const [w, p] = W(), f = floor(w, w.pw / 2), e = w.addProp(k, f[0], f[1] - 40); p.x = 200; p.y = 200; p.hp = p.maxhp = 1e6; w.foeC = null; const z = w.addEnemy('walker', f[0] + 60, f[1] - 30); z.spawnT = 0; z.maxhp = z.hp = 5000; go(w, .4); ok(!e.dead, k + ' stands'); w.hurt(e, 1e3, p); go(w, 3); ok(e.dead && !w.props.includes(e), k + ' breaks'); if (['barrel', 'tnt'].includes(k)) ok(z.hp < 5000, k + ' hurts enemies'); }
  { const [w, p] = W(), f = floor(w, w.pw / 2), e = w.addProp('barrel', f[0], f[1] - 21); w.step = World.prototype.step; p.x = f[0] + 90; p.y = f[1] - 30; p.inv = 0; p.maxhp = p.hp = 1e4; w.hurt(e, 1e3, p); const h = p.hp; for (let i = 0; i < 40; i++) { w.step(DT); } const z = p.hp; ok(z >= h - 1, 'your own barrel does not hurt you'); }
  { const [w, p] = W(), f = floor(w, w.pw / 2), a = w.addProp('tnt', f[0], f[1] - 22), b = w.addProp('barrel', f[0] + 110, f[1] - 22); p.x = p.y = 200; p.inv = 1e9; w.hurt(a, 1e3, p); go(w, 2.5); ok(a.dead && b.dead, 'one explosion sets off the next'); }
  // Saws and lasers stop for a while
  { const [w, p] = W('factory'); p.inv = 1e9; go(w, .1); const s = w.sawp[0]; w.quake(s.x, s.y, 90, 60); ok(w.sawOff[0] > 0); w.step(DT); ok(w.sawp[0].x < -1e4, 'the saw is gone'); go(w, 26); ok(w.sawp[0].x > 0 && !(w.sawOff[0] > 0), 'the saw is back'); }
  // Elites and hordes
  for (let k = 1; k < ELITES.length; k++) for (const t of ['walker', 'archer', 'bat', 'golem']) { const [w, p] = W(), f = floor(w, w.pw / 2), e = w.promote(w.addEnemy(t, f[0], f[1] - 60), k), h = ENEMY[t].hp; p.x = f[0] - 300; p.y = f[1] - 100; p.hp = p.maxhp = 1e6; ok(e.el === k && e.maxhp > h, ELITES[k][0]); go(w, 2); e.gd = 0; w.hurt(e, 1e6, p, { kill: 1 }); ok(e.dead, ELITES[k][0] + ' dies'); go(w, 1); check(w); }
  for (const h of HORDES) { const w = mk('grave', 'survival', 1), p = w.players[0]; p.ai = null; w.spawnT = 1e9; w.enemies = []; w.clock = h[1] * 60 + 1; w.waveBoss = 99; let n = 0, tries = 0; while (w.lastWave !== h && tries++ < 400) { w.wave = null; w.hordeT = 0; w.lastWave = null; w.horde(DT, h[1] + .01, w.players, 1, false); } ok(w.lastWave === h, h[0] + ' comes'); const add = w.addEnemy; w.addEnemy = function (...a) { n++; return add.apply(this, a); }; for (let i = 0; i < 90 * 9; i++) { p.inv = 1; p.hp = p.maxhp; w.step(DT); } ok(n >= 5, h[0] + ' ' + n); check(w); }
  // Every guest sees the same ground, things, elites and broken traps
  { const w = mk('factory', 'survival', 2), g = new World(getMap('factory'), { mode: 'survival', remote: true }), game = { hist: [], lastAct: 0 }; for (let i = 0; i < 2; i++) g.addPlayer(makePlayer(i)); Net.sent = []; for (const p of w.players) p.maxhp = p.hp = 1e6; w.clock = 200; let n = 0, boom = 0; const J = o => JSON.parse(JSON.stringify(o)), same = () => { for (const e of w.props) { const q = g.props.find(q => q.id === e.id); ok(q && q.type === e.type && hyp(q.tx - e.x, q.ty - e.y) < 2, 'the guest has the same things in the same places'); } ok.strictEqual(g.props.length, w.props.length); w.sawOff.forEach((t, i) => ok.strictEqual(g.sawOff[i] > 0, t > 0)); w.enemies.slice(0, 60).forEach(e => ok.strictEqual(g.enemies.find(q => q.id === e.id).el | 0, e.el | 0)); };
    for (let i = 0; i < 90 * 60; i++) { w.clock += DT; for (const p of w.players) p.ai.think(w, DT); if (i % 200 === 0) { const p = w.players[0]; w.blast(p.x + rand(-300, 300), p.y + rand(-200, 200), 200, 80, p); boom++; } w.step(DT); w.fxq.length = 0;
      for (const [k, t] of w.tileq) { if (t === -1) g.crumbs.set(k, { t: 1, st: 0 }); else if (t === -4) g.chips.delete(k); else if (t < 0) g.chips.set(k, { l: -1 - t }); else { g.put(k, t); g.crumbs.delete(k); } } w.tileq.length = 0;
      if (i % 5 === 0) { Net.unpack(g, J(Net.pack(w, [0, 0])), 1, game); if (i % 450 === 0) { same(); w.tiles.forEach((t, k) => { if (t !== g.tiles[k]) throw Error('ground differs at ' + k + ': ' + t + ' ' + g.tiles[k]); }); n++; } } }
    // Somebody who joins now gets everything at once
    const l = new World(getMap('factory'), { mode: 'survival', remote: true }); for (let i = 0; i < 2; i++) l.addPlayer(makePlayer(i)); Net.sent = []; Net.unpack(l, J(Net.pack(w, [0, 0])), 1, { hist: [], lastAct: 0 }); ok.strictEqual(l.props.length, w.props.length); const at = Net.allTiles(w, 'factory'); w.chips.forEach((c, k) => { if (c.l) ok(at.some(t => t[0] === k && t[1] === -1 - c.l)); }); console.log(`destruction: guest matched the host ${n} times, ${w.broke.size} blocks broken, ${w.props.length} things`); }
  console.log('blocks, things, traps, elites and hordes behave');
}
