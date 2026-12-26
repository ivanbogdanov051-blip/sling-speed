const DT = 1 / 90;
function mk(mapId, mode, n = 1, o = {}) {
  const w = new World(getMap(mapId), { mode, solo: n === 1, ...o });
  for (let i = 0; i < n; i++) { const p = makePlayer(i, { team: mode === 'duel' ? i : 0 }); p.ai = new Bot(p, o.lv ?? 1); w.addPlayer(p); }
  return w;
}
function run(w, secs, each) { for (let t = 0; t < secs; t += DT) { w.clock += DT; for (const p of w.players) if (p.ai) p.ai.think(w, DT); w.step(DT); w.fxq.length = 0; w.tileq.length = 0; if (each) each(t); check(w); } }
function check(w) {
  for (const l of [w.players, w.enemies, w.projs, w.zones, w.picks]) for (const e of l) if (!Number.isFinite(e.x + e.y + (e.hp || 0) + (e.vx || 0) + (e.vy || 0))) throw new Error('NaN in ' + (e.type || e.k || e.name) + ' ' + JSON.stringify({ ...e, src: 0, by: 0, own: 0, ai: 0 }).slice(0, 400));
}
function withReqs(w, p, id) { for (const r of UP[id].req) withReqs(w, p, r); giveUpgrade(w, p, id); }

const TOTAL = 1600; assert.strictEqual(UPS.length, TOTAL); assert.strictEqual(Object.keys(UP).length, TOTAL);
assert.strictEqual(new Set(UPS.map(u => u.n)).size, TOTAL, 'unique names');
assert.strictEqual(new Set(UPS.map(u => u.d)).size > 1430, true);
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

let t0 = performance.now(), dealt = {}, bad = [];
for (const u of UPS) {
  const w = mk('temple', 'survival', 1, { spawnOff: true }), p = w.players[0];
  p.ai = null; p.x = 600; p.y = 600; w.recalc(p);
  withReqs(w, p, u.id);
  for (let i = 0; i < 5; i++) { const e = w.addEnemy(['walker', 'archer', 'brute', 'knight', 'mage'][i], 700 + i * 50, 700); e.spawnT = 0; }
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
  const m = Net.pack(w, 5); console.log('snapshot bytes', JSON.stringify(m).length);
  const g = new World(getMap('glacier'), { mode: 'survival', remote: true }); for (let i = 0; i < 2; i++) g.addPlayer(makePlayer(i)); const game = { hist: [], lastAct: 0 }; Net.unpack(g, JSON.parse(JSON.stringify(m)), 1, game); g.step(DT); g.stepPlayer(g.players[1], DT, DT); Net.coast(g, DT, 1); assert.strictEqual(g.enemies.length, Math.min(48, w.enemies.length)); console.log('guest unpack ok'); }
