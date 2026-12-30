'use strict';
// Even more enemies, many of which break the map. New family: m = machines (no tricks when they fall, but hard to stop).
// Extra fields: chg = seconds left of a charge, arm = spikes out, veil = nearly invisible. The last two are sent to online guests.
Object.assign(MORE_FOES, {
  crawler: { fam: 'z', hp: 15, s: 13, spd: 235, m: .5, dmg: 7, sc: 8 },
  hopper: { fam: 'z', hp: 46, s: 22, spd: 60, m: 1.2, dmg: 15, sc: 20 },
  pyro: { fam: 'z', hp: 52, s: 21, spd: 100, m: 1.2, dmg: 9, sc: 26 },
  hurler: { fam: 'z', hp: 95, s: 30, spd: 70, m: 2.6, dmg: 22, sc: 34 },
  gravedig: { fam: 'z', hp: 60, s: 22, spd: 70, m: 1.2, dmg: 9, sc: 34 },
  ninja: { fam: 'z', hp: 34, s: 18, spd: 190, m: .8, dmg: 15, sc: 32 },
  lancer: { fam: 's', hp: 44, s: 23, spd: 150, m: 1.8, dmg: 18, sc: 28 },
  slinger: { fam: 's', hp: 34, s: 19, spd: 60, m: .8, dmg: 14, sc: 30 },
  spider: { fam: 'b', hp: 28, s: 17, spd: 190, m: .7, dmg: 9, sc: 16 },
  worm: { fam: 'b', hp: 90, s: 24, spd: 390, m: 3, dmg: 16, sc: 36, fly: 1, ghost: 1 },
  urchin: { fam: 'b', hp: 40, s: 20, spd: 115, m: 1, dmg: 12, sc: 22 },
  nest: { fam: 'b', hp: 130, s: 30, spd: 0, m: 20, dmg: 0, sc: 50 },
  golem: { fam: 'b', hp: 210, s: 36, spd: 62, m: 5, dmg: 24, sc: 60 },
  drone: { fam: 'm', hp: 20, s: 16, spd: 190, m: .6, dmg: 7, sc: 14, fly: 1 },
  mite: { fam: 'm', hp: 5, s: 10, spd: 320, m: .3, dmg: 13, sc: 4, fly: 1 },
  sawbot: { fam: 'm', hp: 26, s: 17, spd: 320, m: .8, dmg: 13, sc: 16 },
  mortar: { fam: 'm', hp: 60, s: 23, spd: 0, m: 3, dmg: 22, sc: 28 },
  launcher: { fam: 'm', hp: 64, s: 24, spd: 60, m: 2, dmg: 14, sc: 34 },
  zapper: { fam: 'm', hp: 48, s: 20, spd: 125, m: 1.2, dmg: 16, sc: 26 },
  tractor: { fam: 'm', hp: 58, s: 22, spd: 75, m: 1.8, dmg: 13, sc: 30 },
  warden: { fam: 'm', hp: 46, s: 20, spd: 130, m: 1, dmg: 8, sc: 36, fly: 1 },
  breaker: { fam: 'm', hp: 120, s: 29, spd: 75, m: 4, dmg: 24, sc: 42 },
  mech: { fam: 'm', hp: 1100, s: 66, spd: 110, m: 16, dmg: 26, sc: 450, boss: 1, name: 'The Wrecking Machine' },
  spiderq: { fam: 'b', hp: 950, s: 58, spd: 160, m: 12, dmg: 22, sc: 450, boss: 1, name: 'The Spider Queen' },
  mountain: { fam: 'b', hp: 1350, s: 80, spd: 70, m: 30, dmg: 30, sc: 500, boss: 1, name: 'The Mountain' },
  wyrm: { fam: 'b', hp: 1000, s: 46, spd: 560, m: 12, dmg: 24, sc: 500, boss: 1, fly: 1, ghost: 1, name: 'The World Eater' },
});
BOSSES.splice(0, BOSSES.length, 'zking', 'gblob', 'mech', 'colossus', 'spiderq', 'reaper', 'mountain', 'wyrm');
SPAWN.push(['crawler', .3, 2.4], ['spider', .6, 2, 6], ['drone', .9, 1.8, 5], ['sawbot', 1.1, 1.6, 5], ['hopper', 1.2, 1.6, 4], ['urchin', 1.4, 1.5, 4], ['lancer', 1.6, 1.4, 3], ['mite', 1.7, 1.2, 12], ['mortar', 1.9, 1.1, 2], ['zapper', 2, 1.4, 3],
  ['pyro', 2.2, 1.4, 3], ['hurler', 2.3, 1.2, 3], ['slinger', 2.4, 1.4, 3], ['breaker', 2.6, 1.2, 2], ['nest', 2.7, .8, 1], ['launcher', 2.9, 1.1, 2], ['ninja', 3, 1.2, 3], ['tractor', 3.1, 1, 2], ['worm', 3.2, 1.1, 2], ['gravedig', 3.3, .9, 2], ['warden', 3.4, .9, 1], ['golem', 3.8, 1, 2]);
RUSH_MIX.splice(0, RUSH_MIX.length, 'slime', 'bat', 'spider', 'crawler', 'spitter', 'drone', 'roller', 'sawbot', 'floater', 'hopper', 'digger', 'urchin', 'wraith', 'fuse', 'lancer', 'zapper', 'angler', 'pyro', 'sniper', 'launcher');
// These come in groups: how many extra
const PACK = { bat: 2, mite: 5, crawler: 2, spider: 1 };

const foeSpin = (w, e, o, sp, turn, d) => { const [a, b] = norm(o.dx, o.dy), v = hyp(e.vx, e.vy) || 1, k = Math.min(1, turn * d), [x, y] = norm(e.vx / v * (1 - k) + a * k, e.vy / v * (1 - k) + b * k); e.vx = x * sp; e.vy = y * sp; };
// A jump that lands on the target after t seconds
const foeLeap = (w, e, o, t, top = 1000) => { e.vx = clamp(o.dx / t + (o.q.vx || 0) * .25, -top, top); e.vy = clamp((o.dy - .5 * G * w.map.grav * t * t) / t, -1500, -420); e.lunge = 1; e.grounded = false; w.fx('lunge', e.x, e.y, e.boss); };
const foeStomp = (w, e, o, r, waves) => { const y = e.y + e.s; w.fx('land', e.x, y, 1600); w.quake(e.x, y + 20, r, r * .5); for (const t of w.near(e.team, e.x, y, r)) w.hurt(t, e.dmg * .8, e.src || null, { nx: Math.sign(t.x - e.x) || 1, ny: -1 }); if (waves) for (const s of [-1, 1]) o.shot({ k: 'wave', x: e.x + s * (e.s + 10), y: y - 24, vx: s * 560, vy: 0, r: 22, dmg: e.dmg * .7, life: .9 }); };
const foeRock = (w, e, o, t, r = 19) => o.shot({ k: 'rock', y: e.y - e.s, vx: (o.dx + (o.q.vx || 0) * t * .3) / t, vy: (o.dy + e.s) / t - .5 * 1500 * t, g: 1500, r, ex: r * 6, wr: 2.6, life: 3 });
// Straight charge along the ground that breaks what is in the way
const foeCharge = (w, e, d, o, sp) => {
  if (!(e.chg > 0)) return false; e.vx = damp(e.vx, e.cdir * sp, 9, d); e.face = e.cdir; if (chance(d * 20)) w.fx('spark', e.x - e.cdir * e.s, e.y + e.s, '#ffd98a', 2);
  if (e.blocked) { const n = w.quake(e.x + e.blocked * (e.s + 22), e.y, e.s + 34, 95); if (n) e.vx = e.cdir * sp * .6; else { e.chg = 0; e.vx = -e.cdir * 260; e.vy = -260; if (!e.boss) e.st.stun = 1.5; w.fx('land', e.x, e.y, 1500); return true; } }
  if ((e.chg -= d) <= 0) e.vx *= .4; return true;
};
const foeWind = (e, d) => { e.vx *= Math.exp(-9 * d); return (e.tele -= d) <= 0; };

Object.assign(FOE_AI, {
  crawler(w, e, d, o) { foeWalk(w, e, o); if (e.cd <= 0 && e.grounded && o.dist < 180) { e.cd = rand(1, 1.7); e.vx = o.dir * 560; e.vy = -430 - clamp(-o.dy, 0, 260); e.lunge = 1; e.grounded = false; } },
  // Sits still, then lands on your head
  hopper(w, e, d, o) {
    if (e.hop && e.grounded) { e.hop = 0; foeStomp(w, e, o, 105, 1); }
    if (e.tele > 0) { if (foeWind(e, d)) { e.hop = 1; foeLeap(w, e, o, clamp(o.dist / 700, .75, 1.15)); } return; }
    e.vx *= Math.exp(-8 * d); if (e.cd <= 0 && e.grounded && o.dist < 900) { e.tele = .5; e.cd = rand(1.6, 2.6); } else if (e.cd > .3 && o.dist > 500 && e.grounded) o.run(o.dir * o.D.spd * 2);
  },
  // A flamethrower with a short reach
  pyro(w, e, d, o) {
    if (e.fl > 0) { e.fl -= d; e.vx *= Math.exp(-7 * d); if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = .07; const a = Math.atan2(o.dy, o.dx) + rand(-.16, .16), v = rand(430, 560); o.shot({ k: 'flame', x: e.x + e.face * e.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: -200, r: 13, dmg: 6, burn: 1.4, life: .5 }); } return; }
    if (e.tele > 0) { if (foeWind(e, d)) e.fl = 1.1; return; }
    foeWalk(w, e, o); if (e.cd <= 0 && o.dist < 230) { e.tele = .38; e.cd = rand(2.6, 3.4); }
  },
  // Rips a block out of the ground and throws it
  hurler(w, e, d, o) {
    if (e.tele > 0) { if (foeWind(e, d)) { foeRock(w, e, o, clamp(o.dist / 620, .6, 1.25)); w.fx('shoot', e.x, e.y); } return; }
    foeKeep(e, o, 230, 560); if (e.cd <= 0 && o.dist < 820 && e.grounded) { e.tele = .75; e.cd = rand(2.7, 3.6); const x = Math.floor((e.x + e.face * (e.s + 16)) / T), y = Math.floor((e.y + e.s + 12) / T); if (w.wreck(x, y, 99)) w.fx('rubble', x * T + 24, y * T + 10, 1, 40); }
  },
  // Calls crawlers out of the ground until you stop it
  gravedig(w, e, d, o) {
    if (e.tele > 0) { if (foeWind(e, d) && w.enemies.length < 46) for (const q of [-1, 1]) { const x = e.x + q * 52; if (!w.hits(x, e.y, 13)) foeAdd(w, e, 'crawler', x, e.y + 6); } return; }
    foeKeep(e, o, 300, 620); if (e.cd <= 0 && o.dist < 900 && e.grounded) { e.tele = .8; e.cd = rand(4.6, 6); }
  },
  // Fades away, then stands behind you
  ninja(w, e, d, o) {
    e.veil = o.dist > 170 && e.tele <= 0 && !e.lunge && !(e.st.burn > 0) ? 1 : 0;
    if (e.tele > 0) { if (foeWind(e, d)) { const [a, b] = norm(o.dx, o.dy); e.vx = a * 900; e.vy = b * 700 - 160; e.lunge = 1; e.grounded = false; w.fx('swing', e.x + a * 30, e.y, e.face); } return; }
    foeWalk(w, e, o); if (e.cd > 0) return;
    if (o.dist < 150) { e.tele = .24; e.cd = rand(1.8, 2.6); } else if (o.dist < 950) { const f = Math.sign(o.q.vx) || o.dir; for (const k of [-f, f]) { const x = o.q.x + k * 92, y = o.q.y - 12; if (w.hits(x, y, e.s)) continue; w.fx('tele', e.x, e.y, '#8a7fb8'); e.x = x; e.y = y; e.vx = e.vy = 0; e.face = -k; e.tele = .42; w.fx('tele', x, y, '#8a7fb8'); break; } e.cd = rand(3, 4.4); }
  },
  lancer(w, e, d, o) {
    if (foeCharge(w, e, d, o, 860)) return; if (e.tele > 0) { if (foeWind(e, d)) { e.chg = .95; e.cdir = o.dir; w.fx('lunge', e.x, e.y, 0); } return; }
    foeWalk(w, e, o); if (e.cd <= 0 && e.grounded && o.dist < 640 && Math.abs(o.dy) < 110) { e.tele = .55; e.cd = rand(2.4, 3.4); }
  },
  // Moves the way you do: pulls back, lets go and bounces off walls
  slinger(w, e, d, o) {
    e.chg = !e.grounded && hyp(e.vx, e.vy) > 330 ? .1 : 0; if (e.blocked && !e.grounded && e.fly2 > 0) { e.fly2--; e.vx = -e.blocked * rand(520, 700); e.vy = Math.min(e.vy, 0) - 260; w.fx('bounce', e.x + e.blocked * e.s, e.y, -e.blocked, 0, 700); return; }
    if (e.tele > 0) { if (e.grounded) e.vx *= Math.exp(-9 * d); if ((e.tele -= d) <= 0) { const t = clamp(o.dist / 900, .35, .9); e.vx = clamp(o.dx / t, -1050, 1050); e.vy = clamp((o.dy - .5 * G * w.map.grav * t * t) / t, -1100, 700); e.grounded = false; e.fly2 = 3; const [a, b] = norm(e.vx, e.vy); w.fx('sling', e.x, e.y, a, b, 0); } return; }
    if (e.grounded) { e.vx *= Math.exp(-7 * d); if (e.cd <= 0 && o.dist < 950) { e.tele = .42; e.cd = rand(.9, 1.6); } else if (o.dist >= 950) foeWalk(w, e, o); } else if (e.cd <= 0 && e.fly2 > 0 && chance(d * 2)) { e.fly2 = 0; e.tele = .2; e.cd = 1; }
  },
  // Quick jumps, and webs that stick to you
  spider(w, e, d, o) {
    if (e.tele > 0) { if (foeWind(e, d)) { const [a, b] = norm(o.dx + (o.q.vx || 0) * .2, o.dy + (o.q.vy || 0) * .12 - 30); o.shot({ k: 'web', vx: a * 720, vy: b * 720, g: 260, r: 13, dmg: 3, life: 1.6, oh: (w, p, q) => { if (q.isP) { q.vx *= .25; q.vy *= .25; } w.status(q, 'slow', 4); w.fx('ring', q.x, q.y, 60, '#ffffff'); } }); w.fx('shoot', e.x, e.y); } return; }
    if (!e.grounded && e.blocked) { e.vy = Math.min(e.vy, -260); e.vx = o.dir * 60; } // climbs walls
    foeWalk(w, e, o); if (e.cd > 0 || !e.grounded) return;
    if (o.dist < 240) { e.vx = o.dir * 620; e.vy = -470 - clamp(-o.dy, 0, 380); e.lunge = 1; e.grounded = false; e.cd = rand(1, 1.8); } else if (o.dist < 620 && foeClear(w, e, o)) { e.tele = .4; e.cd = rand(2.2, 3.2); }
  },
  // Swims through the ground and leaves holes where it comes out
  worm(w, e, d, o) {
    const inside = w.hits(e.x, e.y, 10) || e.y > w.ph - 90, was = e.inG; e.inG = inside; const sp = o.D.spd;
    if (inside) { foeSpin(w, e, o, sp, 2.6, d); e.vx += Math.cos(w.t * 5 + e.id) * 260 * d; e.vy += Math.sin(w.t * 5 + e.id) * 260 * d; if (e.y > w.ph - 60) e.vy = -Math.abs(e.vy) - 120; }
    else { e.vy += 760 * d; e.vx = damp(e.vx, o.dir * sp * .8, .8, d); if (e.y > w.ph - 120) e.vy = -900; }
    if (e.x < 110) e.vx = Math.abs(e.vx); if (e.x > w.pw - 110) e.vx = -Math.abs(e.vx); if (e.y < 90) e.vy = Math.abs(e.vy);
    e.chg = .1; if (was !== undefined && was !== inside) { w.quake(e.x, e.y, e.boss ? 120 : 66, e.boss ? 90 : 60); w.fx('rise', e.x, e.y, 'z'); if (!inside) { const [a, b] = norm(e.vx, e.vy); e.vx = a * sp * 1.35; e.vy = Math.min(b * sp * 1.35, -420); } }
  },
  // Do not touch it while the spikes are out
  urchin(w, e, d, o) {
    if ((e.sp = (e.sp ?? rand(1, 2)) - d) <= 0) { e.arm = e.arm ? 0 : 1; e.sp = e.arm ? 1.7 : 1.9; w.fx('spark', e.x, e.y, e.arm ? '#ff8ad6' : '#ffffff', 6); }
    foeWalk(w, e, o); if (e.arm && e.cd <= 0 && o.dist < 330) { e.cd = 3; for (let i = 0; i < 6; i++) { const a = -Math.PI * (i + .5) / 6; o.shot({ k: 'spine', vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, g: 500, r: 7, dmg: 8, life: 1.4 }); } }
  },
  // Does nothing but hatch bats
  nest(w, e, d) { e.vx *= Math.exp(-9 * d); if (e.tele > 0) { if ((e.tele -= d) <= 0 && w.enemies.length < 46 && w.enemies.filter(t => t.type === 'bat').length < 9) { for (const q of [-1, 1]) { const t = foeAdd(w, e, 'bat', e.x + q * 18, e.y - 34); t.vx = q * 200; t.vy = -300; t.spawnT = .2; } w.fx('pop', e.x, e.y - 20); } return; } if (e.cd <= 0) { e.tele = .6; e.cd = 4.4; } },
  golem(w, e, d, o) {
    if (e.tele > 0) { if (foeWind(e, d)) { if (e.atk) foeRock(w, e, o, clamp(o.dist / 640, .6, 1.2), 23); else foeStomp(w, e, o, 150, 1); } return; }
    foeWalk(w, e, o); if (e.cd > 0 || !e.grounded) return; if (o.dist < 200) { e.atk = 0; e.tele = .6; e.cd = 2.2; } else if (o.dist < 760) { e.atk = 1; e.tele = .75; e.cd = 3; }
  },

  // ---- machines ----
  drone(w, e, d, o) {
    foeHover(e, o.q.x - o.dir * 270 + Math.sin(w.t * 1.3 + e.id) * 70, o.q.y - 150 + Math.cos(w.t * 1.7 + e.id) * 50, o.D.spd, 2.6, d);
    if (e.tele > 0) { if ((e.tele -= d) <= 0) e.left = 3; return; }
    if (e.left > 0) { if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = .13; e.left--; const [a, b] = norm(o.dx, o.dy); o.shot({ k: 'bolt', vx: a * 760, vy: b * 760, r: 6, life: 1.4 }); w.fx('pew', e.x, e.y); } return; }
    if (e.cd <= 0 && o.dist < 640 && foeClear(w, e, o)) { e.cd = rand(2.2, 3.2); e.tele = .4; }
  },
  // Tiny, many, and they blow up
  mite(w, e, d, o) {
    const a = w.t * 4 + e.id * 2.4, [x, y] = norm(o.dx + Math.cos(a) * 90, o.dy + Math.sin(a * 1.3) * 90); e.vx = damp(e.vx, x * o.D.spd, 3.2, d); e.vy = damp(e.vy, y * o.D.spd, 3.2, d);
    if (e.tele > 0) { if ((e.tele -= d) <= 0) { const { x, y } = e; w.kill(e, null); w.after(.01, () => w.blast(x, y, 78, e.dmg, e.src || null, { team: e.team, c: '#ffb52e', wreck: 1.6 })); } } else if (o.dist < 58) e.tele = .22;
  },
  sawbot(w, e, d, o) { if (e.blocked && e.grounded) o.jump(900); foeWalk(w, e, o); if (e.cd <= 0 && e.grounded && o.dist < 210) { e.cd = rand(1.4, 2.2); e.vx = o.dir * 720; e.vy = -360 - clamp(-o.dy, 0, 340); e.lunge = 1; e.grounded = false; } if (chance(d * 8)) w.fx('spark', e.x, e.y + e.s, '#ffd98a', 1); },
  // Shells from far away. The ring shows where they land
  mortar(w, e, d, o) {
    e.vx *= Math.exp(-9 * d); if (e.tele > 0) { if ((e.tele -= d) > 0) return; const t = 1.35, z = e.sight; if (!z) return; o.shot({ k: 'shell', y: e.y - e.s, vx: (z.x - e.x) / t, vy: (z.y - e.y + e.s) / t - .5 * 1500 * t, g: 1500, r: 13, ex: 135, wr: 2.4, life: 3, ghost: z.y }); z.life = t; w.fx('shoot', e.x, e.y); e.sight = null; return; }
    if (e.cd <= 0 && o.dist < 1400 && o.dist > 170) { e.tele = .6; e.cd = rand(3, 4); const x = o.q.x + (o.q.vx || 0) * .4, y = o.q.y + Math.min(400, w.ray(o.q.x, o.q.y, 0, 1, 400)); e.sight = w.zone({ k: 'mark', x: clamp(x, 60, w.pw - 60), y, r: 118, life: 2.2, team: e.team }); }
  },
  launcher(w, e, d, o) {
    if (e.tele > 0) { if (foeWind(e, d)) for (const q of [-1, 1]) o.shot({ k: 'missile', x: e.x + q * 10, y: e.y - e.s - 6, vx: q * 170, vy: -460, r: 9, ex: 80, hom: 2.3, spd: 430, life: 3 }); return; }
    foeKeep(e, o, 260, 640); if (e.cd <= 0 && o.dist < 950) { e.tele = .65; e.cd = rand(3.2, 4.2); w.fx('ready', e.x, e.y, -1); }
  },
  zapper(w, e, d, o) {
    if (e.tele > 0) { if (chance(d * 14)) w.fx('spark', e.x, e.y, '#9fe8ff', 3); if (foeWind(e, d)) { w.fx('ring', e.x, e.y, 205, '#9fe8ff'); for (const t of w.near(e.team, e.x, e.y, 200)) { w.fx('zap', e.x, e.y, t.x, t.y); if (w.hurt(t, e.dmg, e.src || null, { nx: Math.sign(t.x - e.x) || 1, ny: -.6 }) !== 'block') w.status(t, 'stun', .5); } } return; }
    foeWalk(w, e, o); if (e.cd <= 0 && o.dist < 190) { e.tele = .65; e.cd = rand(2.2, 3); }
  },
  // Pulls you in
  tractor(w, e, d, o) {
    if (e.pullT > 0) {
      e.pullT -= d; e.vx *= Math.exp(-7 * d); const q = o.q; if (o.dist < 620 && !(q.isP && p_safe(q))) { const [a, b] = norm(-o.dx, -o.dy); if (q.isP) { q.vx += a * 1500 * d; q.vy += b * 1500 * d; } else { q.vx += a * 900 * d; q.vy += b * 900 * d; } if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = .1; w.fx('tie', e.x, e.y, q.x, q.y, '#ff6fa8'); } } else e.pullT = 0; return;
    }
    if (e.tele > 0) { if (foeWind(e, d)) e.pullT = 1.7; return; }
    foeWalk(w, e, o); if (e.cd <= 0 && o.dist < 560 && o.dist > 90 && foeClear(w, e, o)) { e.tele = .4; e.cd = rand(3.4, 4.4); }
  },
  // Everyone near it takes far less damage. Goes down first, or nothing does
  warden(w, e, d, o) {
    const l = foeMates(w, e, 270); let x = e.x, y = e.y; if (l.length) { x = l.reduce((s, t) => s + t.x, 0) / l.length; y = l.reduce((s, t) => s + t.y, 0) / l.length - 90; } else { const t = foeMates(w, e, 1400)[0]; if (t) { x = t.x; y = t.y - 90; } }
    foeHover(e, x - o.dir * 60, Math.min(y, e.y + 60), o.D.spd, 2, d); for (const t of l) if (t.type !== 'warden') t.guardT = w.t + .25; if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = .5; for (const t of l.slice(0, 5)) if (t.type !== 'warden') w.fx('tie', e.x, e.y, t.x, t.y, '#7df3ff'); }
  },
  // Drives through walls
  breaker(w, e, d, o) {
    if (foeCharge(w, e, d, o, 720)) return; if (e.tele > 0) { if (foeWind(e, d)) { e.chg = 1.5; e.cdir = o.dir; w.fx('lunge', e.x, e.y, 1); } return; }
    foeWalk(w, e, o); if (e.cd <= 0 && e.grounded && o.dist < 900 && Math.abs(o.dy) < 150) { e.tele = .7; e.cd = rand(3.2, 4.4); }
  },

  // ---- bosses ----
  mech(w, e, d, o) {
    const rage = e.hp < e.maxhp * .5; if (foeCharge(w, e, d, o, rage ? 980 : 800)) return;
    if (e.tele > 0) {
      if (!foeWind(e, d)) return;
      if (e.atk === 0) { e.chg = 1.6; e.cdir = o.dir; w.fx('lunge', e.x, e.y, 1); }
      else if (e.atk === 1) for (let i = 0; i < (rage ? 8 : 5); i++) w.after(i * .1, () => { if (!e.dead) o.shot({ k: 'missile', x: e.x, y: e.y - e.s, vx: rand(-420, 420), vy: -rand(420, 700), r: 10, dmg: 14, ex: 90, hom: 2.4, spd: 460, life: 3.4 }); });
      else if (e.atk === 2) foeLeap(w, e, o, 1.05);
      else for (let i = 0; i < (rage ? 7 : 5) && w.enemies.length < 50; i++) { const t = foeAdd(w, e, 'mite', e.x + (i - 2) * 26, e.y - e.s - 10); t.vy = -300; t.spawnT = .3; }
      return;
    }
    o.run(o.dir * o.D.spd); if (e.blocked) o.jump(800); if (e.cd <= 0 && e.grounded) { e.atk = Math.abs(o.dy) < 170 ? randi(0, 3) : randi(1, 3); e.tele = e.atk ? .6 : .75; e.cd = rage ? 1.5 : 2.4; }
  },
  spiderq(w, e, d, o) {
    const rage = e.hp < e.maxhp * .5;
    if (e.tele > 0) {
      if (!foeWind(e, d)) return;
      if (e.atk === 0) foeLeap(w, e, o, .85);
      else if (e.atk === 1) for (let i = -2; i < 3; i++) { const a = Math.atan2(o.dy, o.dx) + i * .2; o.shot({ k: 'web', vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, r: 16, dmg: 9, life: 1.7, oh: (w, p, q) => { if (q.isP) { q.vx *= .2; q.vy *= .2; } w.status(q, 'slow', 5); } }); }
      else for (let i = 0; i < (rage ? 4 : 3) && w.enemies.length < 48; i++) { const t = foeAdd(w, e, 'spider', e.x + (i - 1) * 34, e.y); t.vx = (i - 1) * 260; t.vy = -520; t.spawnT = .25; }
      return;
    }
    o.run(o.dir * o.D.spd * (rage ? 1.5 : 1)); if (e.blocked) { o.jump(900); if (!e.grounded) e.vy = Math.min(e.vy, -300); } if (e.cd <= 0 && e.grounded) { e.atk = o.dist < 520 && chance(.5) ? 0 : randi(0, 2); e.tele = .5; e.cd = rage ? 1.1 : 1.9; }
  },
  mountain(w, e, d, o) {
    const rage = e.hp < e.maxhp * .5;
    if (e.tele > 0) {
      if (!foeWind(e, d)) return;
      if (e.atk === 0) { foeStomp(w, e, o, 260, 1); w.fx('ring', e.x, e.y + e.s, 420, '#e8c9a0'); }
      else if (e.atk === 1) for (let i = 0; i < (rage ? 9 : 6); i++) w.after(i * .16, () => { if (e.dead) return; const q = o.q, x = clamp(q.x + rand(-330, 330), 120, w.pw - 120), y = q.y; w.zone({ k: 'mark', x, y: y + Math.min(300, w.ray(q.x, q.y, 0, 1, 300)), r: 80, life: .9, team: e.team }); w.shoot({ k: 'rock', x, y: y - 780, vx: 0, vy: 520, g: 700, r: 22, dmg: 18, ex: 105, wr: 3, team: e.team, own: e, ghost: y - 120, life: 3 }); });
      else for (const i of [-1, 0, 1]) foeRock(w, e, { ...o, dx: o.dx + i * 150 }, clamp(o.dist / 640, .7, 1.2), 24);
      return;
    }
    o.run(o.dir * o.D.spd); if (e.blocked) w.quake(e.x + e.blocked * (e.s + 20), e.y, 110, 60); if (e.cd <= 0 && e.grounded) { e.atk = o.dist < 340 ? pick([0, 0, 1]) : pick([1, 2, 2]); e.tele = .8; e.cd = rage ? 1.7 : 2.6; }
  },
  wyrm(w, e, d, o) {
    const was = e.inG; FOE_AI.worm(w, e, d, o); if ((e.sh = (e.sh || 0) - d) <= 0) { e.sh = .1; if (e.inG) w.quake(e.x, e.y, 84, 40); }
    if (was && !e.inG && e.cd <= 0) { e.cd = 1.6; for (let i = 0; i < 9; i++) o.shot({ k: 'rock', vx: (i - 4) * 130 + e.vx * .3, vy: -rand(420, 900), g: 1300, r: 14, dmg: 12, ex: 70, life: 3 }); w.fx('boom', e.x, e.y, 200, '#e8c9a0'); }
  },
});
Object.assign(FOE_DIE, {
  pyro(w, e, src) { const { x, y } = e, p = src && src.isP ? src : null; w.after(.05, () => { w.blast(x, y, 140, p ? 34 : 16, p, p ? { burn: 2 } : { team: -9 }); w.zone({ k: 'fire', x, y, r: 60, life: 2.5, src: p, team: p ? p.team : -9, dmg: 16, fall: 1 }); }); },
  golem(w, e, src) { const { x, y } = e, p = src && src.isP ? src : null; w.quake(x, y + e.s, 110, 40); for (let i = 0; i < 7; i++) w.shoot({ k: 'rock', x, y: y - 10, vx: (i - 3) * 170, vy: -rand(420, 820), g: 1500, r: 12, dmg: 16, ex: 60, src: p, team: p ? p.team : -1, life: 2 }); },
  mountain(w, e) { const { x, y } = e; w.quake(x, y, 200, 90); w.after(.05, () => { for (const q of [-1, 1]) { const t = w.addEnemy('golem', x + q * 40, y); t.vx = q * 320; t.vy = -520; t.spawnT = .3; t.hp = t.maxhp *= .6; } }); },
  spiderq(w, e) { const { x, y } = e; w.after(.05, () => { for (let i = 0; i < 5; i++) { const t = w.addEnemy('spider', x + (i - 2) * 24, y); t.vx = (i - 2) * 230; t.vy = -rand(400, 700); t.spawnT = .2; } }); },
  mech(w, e) { const { x, y } = e; for (let i = 0; i < 5; i++) w.after(i * .13, () => w.blast(x + rand(-70, 70), y + rand(-60, 60), 170, 30, null, { team: -1 === e.team ? -9 : e.team, wreck: 2 })); },
  nest(w, e) { w.fx('splash', e.x, e.y, ACID, 700); w.dropPick(e.x, e.y - 10); },
});
