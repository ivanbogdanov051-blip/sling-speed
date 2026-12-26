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

assert.strictEqual(UPS.length, 1000); assert.strictEqual(Object.keys(UP).length, 1000);
assert.strictEqual(new Set(UPS.map(u => u.n)).size, 1000, 'unique names');
assert.strictEqual(new Set(UPS.map(u => u.d)).size > 900, true);
for (const u of UPS) for (const r of u.req) assert(UP[r], u.id + ' needs missing ' + r);
// Every core upgrade and every special evolution must be read somewhere in the rules
for (const u of UPS.filter(u => u.kind === 'core')) assert(new RegExp(`(u|up)\\.${u.id}\\b|id === '${u.id}'`).test(src), 'core never used: ' + u.id);
for (const id in ABIL) for (const k in ABIL[id].ev) assert(src.includes(`m('${k}')`) && ABIL[id].cast.toString().includes(`m('${k}')`) || src.includes(`'a:${id}:${k}'`), `evolution never used: ${id}:${k}`);
console.log('1000 upgrades, all wired');

// Offers: dash only after third sling
{ const w = mk('rooftops', 'survival'), p = w.players[0]; for (let i = 0; i < 400; i++) { const o = makeOffers(p, w.map.feat, 5); assert.strictEqual(new Set(o).size, 5); assert(!o.includes('dash')); }
  giveUpgrade(w, p, 'third'); let seen = 0; for (let i = 0; i < 2000; i++) if (makeOffers(p, w.map.feat, 5).includes('dash')) seen++; assert(seen > 20); console.log('dash offered', seen, 'times in 2000 once Third Sling is owned'); }

// Core rules
{ const W = (mode = 'survival', n = 1) => { const w = mk('temple', mode, n, { spawnOff: true }); w.players.forEach(p => { p.ai = null; p.inv = 0; }); return w; }, go = (w, s) => { for (let i = 0; i < s / DT; i++) w.step(DT); };
  let w = W(), p = w.players[0]; go(w, .5); p.inv = 0; assert.strictEqual(p.slings, 2); assert(w.sling(p, 0, -1, .6, 0)); go(w, .05); assert(w.sling(p, 0, -1, .6, 0)); go(w, .05); assert(!w.sling(p, 0, -1, .6, 0), 'only two slings'); giveUpgrade(w, p, 'third'); go(w, 3); w.sling(p, 0, -1, .6, 0); go(w, .05); w.sling(p, 0, -1, .6, 0); go(w, .05); giveUpgrade(w, p, 'dash'); assert(w.sling(p, 1, 0, .6, 0) && p.dashT > 0, 'third sling is a dash');
  w = W(); p = w.players[0]; go(w, .5); p.inv = 0; assert(w.shield(p)); assert.strictEqual(p.shCd, 5); assert.strictEqual(w.hurtP(p, 50, null, { nx: 1, ny: 0 }), 'block'); assert(p.hp === 100 && p.vx > 1000, 'shield bounces'); go(w, 1.5); assert(!w.shield(p), 'on cooldown'); go(w, 3.7); assert(w.shield(p), 'ready after 5 s');
  w = W('survival', 2); p = w.players[0]; const q = w.players[1]; go(w, .5); p.inv = 0; w.hurtP(p, 999, null, {}); assert(p.down && !w.over); for (let i = 0; i < 250 && p.dead; i++) { q.x = p.x; q.y = p.y; q.vy = 0; w.step(DT); } assert(!p.dead, 'partner revives'); p.inv = q.inv = 0; w.hurtP(p, 999, null, {}); w.hurtP(q, 999, null, {}); assert(w.over, 'both down ends the run');
  w = W(); p = w.players[0]; const sk = w.addEnemy('archer', 700, 700); sk.spawnT = 0; w.hurt(sk, 21, p); assert(sk.pile && !sk.dead, 'skeleton collapses'); go(w, 4.2); assert(!sk.pile && !sk.dead, 'and rebuilds'); w.hurt(sk, 15, p); assert(sk.dead, 'second time is final');
  console.log('core rules ok'); }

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
COURSES.forEach((c, i) => { const w = mk('course' + i, 'rush'), p = w.players[0]; let t = 0; for (; t < 240 && !w.won; t += 1) run(w, 1); console.log(c[0].padEnd(16), w.won ? 'finished in ' + t + 's' : 'STUCK at tile ' + (p.x / T | 0) + ',' + (p.y / T | 0) + ' of ' + w.w, 'deaths', p.deaths); });
// Long survival with stacked upgrades: performance and stability
{ const w = mk('glacier', 'survival', 2, { solo: false, lv: 2 }); let worst = 0; const s = performance.now(); let next = 20;
  for (let i = 0; i < 300 * 90; i++) { const a = performance.now(); w.clock += DT; for (const p of w.players) { p.hp = Math.max(p.hp, 50); p.ai.think(w, DT); } w.step(DT); w.fxq.length = 0; w.tileq.length = 0; worst = Math.max(worst, performance.now() - a); if (w.clock > next) { next += 20; for (const p of w.players) giveUpgrade(w, p, pick(makeOffers(p, w.map.feat, 5))); } if (i % 90 === 0) check(w); }
  console.log('5 min co-op stress: avg', ((performance.now() - s) / 27000).toFixed(2), 'ms/step, worst', worst.toFixed(1), 'ms, enemies', w.enemies.length, 'kills', w.players.map(p => p.kills).join('+'), 'bosses', w.waveBoss); 
  const m = Net.pack(w, 5); console.log('snapshot bytes', JSON.stringify(m).length);
  const g = new World(getMap('glacier'), { mode: 'survival', remote: true }); for (let i = 0; i < 2; i++) g.addPlayer(makePlayer(i)); const game = { hist: [], lastAct: 0 }; Net.unpack(g, JSON.parse(JSON.stringify(m)), 1, game); g.step(DT); g.stepPlayer(g.players[1], DT, DT); Net.coast(g, DT, 1); assert.strictEqual(g.enemies.length, Math.min(48, w.enemies.length)); console.log('guest unpack ok'); }
