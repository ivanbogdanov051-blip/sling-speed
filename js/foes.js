'use strict';
// More enemies. Three families: z = zombies (stubborn), s = skeletons (rebuild themselves), b = beasts and spirits (each has its own trick).
// face 0 means hidden: a mimic posing as a power-up, or a digger under the ground.
const MORE_FOES = {
  spitter: { fam: 'z', hp: 36, s: 20, spd: 85, m: 1, dmg: 10, sc: 16 },
  digger: { fam: 'z', hp: 48, s: 21, spd: 125, m: 1.2, dmg: 15, sc: 22 },
  fuse: { fam: 'z', hp: 28, s: 18, spd: 215, m: .8, dmg: 10, sc: 20 },
  thief: { fam: 'z', hp: 30, s: 17, spd: 280, m: .7, dmg: 6, sc: 30 },
  screamer: { fam: 'z', hp: 34, s: 19, spd: 80, m: .9, dmg: 7, sc: 28 },
  angler: { fam: 'z', hp: 70, s: 24, spd: 75, m: 1.7, dmg: 13, sc: 26 },
  sniper: { fam: 's', hp: 22, s: 19, spd: 90, m: .75, dmg: 20, sc: 28 },
  priest: { fam: 's', hp: 40, s: 20, spd: 80, m: .9, dmg: 9, sc: 36 },
  roller: { fam: 's', hp: 44, s: 22, spd: 430, m: 1.4, dmg: 14, sc: 24 },
  slime: { fam: 'b', hp: 50, s: 26, spd: 170, m: 1.3, dmg: 11, sc: 16 },
  slimelet: { fam: 'b', hp: 13, s: 14, spd: 200, m: .5, dmg: 5, sc: 6 },
  bat: { fam: 'b', hp: 14, s: 14, spd: 300, m: .45, dmg: 8, sc: 10, fly: 1 },
  floater: { fam: 'b', hp: 26, s: 23, spd: 120, m: .5, dmg: 15, sc: 22, fly: 1 },
  wraith: { fam: 'b', hp: 44, s: 22, spd: 135, m: .8, dmg: 13, sc: 30, fly: 1, ghost: 1 },
  mimic: { fam: 'b', hp: 62, s: 20, spd: 200, m: 1.2, dmg: 17, sc: 40, hide: 1 },
  gblob: { fam: 'b', hp: 1000, s: 78, spd: 200, m: 13, dmg: 24, sc: 400, boss: 1, name: 'The Great Blob' },
  reaper: { fam: 'b', hp: 820, s: 52, spd: 260, m: 10, dmg: 24, sc: 400, boss: 1, fly: 1, ghost: 1, name: 'The Reaper' },
};
const BOSSES = ['zking', 'gblob', 'colossus', 'reaper'];
// Who shows up when: type, from minute, weight, most alive at once (duels are fixed at minute 1.6)
const SPAWN = [
  ['walker', 0, 5], ['archer', 0, 3], ['slime', .35, 2.2], ['bat', .55, 1.7], ['runner', .7, 2.4], ['spitter', .9, 1.6], ['bomber', 1.1, 1.7], ['roller', 1.2, 1.3, 3],
  ['thief', 1.3, .9, 1], ['digger', 1.4, 1.4, 3], ['bloater', 1.5, 1.4], ['mimic', 1.6, .7, 1], ['floater', 1.8, 1.2, 3], ['knight', 2, 1.7], ['fuse', 2.1, 1.4, 4], ['wraith', 2.4, 1.3, 3],
  ['mage', 2.6, 1.3], ['angler', 2.8, 1.1, 2], ['sniper', 3, 1, 2], ['priest', 3.1, .9, 2], ['brute', 3.2, 1.2], ['screamer', 3.4, .8, 2],
];
// Later courses mix these in, in this order
const RUSH_MIX = ['slime', 'bat', 'spitter', 'roller', 'floater', 'digger', 'wraith', 'fuse', 'angler', 'sniper'];

const foeClear = (w, e, o) => o.dist < 60 || w.ray(e.x, e.y, o.dx / o.dist, o.dy / o.dist, o.dist) >= o.dist - 30;
const foeKeep = (e, o, a, b) => { const k = o.dist < a ? -o.dir : o.dist > b ? o.dir : 0; if (k && !(k === o.dir && o.danger)) o.run(k * o.D.spd); else o.run(0); if (e.blocked && k) o.jump(740); };
const foeWalk = (w, e, o) => {
  if (o.danger) { o.run(0); if (e.cd <= 0 && o.dist < 700) { o.jump(760); e.vx = o.dir * 520; e.cd = 1.8; } } else o.run(o.dir * o.D.spd);
  if (e.blocked && e.grounded) o.jump(840); else if (o.dy < -110 && Math.abs(o.dx) < 240 && !(e.hopT > w.t)) { e.hopT = w.t + 1.4; o.jump(clamp(Math.sqrt(2 * G * w.map.grav * (40 - o.dy)), 600, 1100)); }
};
const foeHover = (e, x, y, sp, k, d) => { e.vx = damp(e.vx, clamp((x - e.x) / 90, -1, 1) * sp, k, d); e.vy = damp(e.vy, clamp((y - e.y) / 90, -1, 1) * sp * .85, k, d); };
// Fly straight for a moment. Returns true while the dash lasts.
const foeDash = (e, d) => { if (!e.lunge) return false; if ((e.lz -= d) <= 0) { e.lunge = 0; e.vx *= .3; e.vy *= .3; } return true; };
const foeRush = (w, e, o, v, t) => { const [a, b] = norm(o.dx, o.dy); e.vx = a * v; e.vy = b * v; e.lunge = 1; e.lz = t; w.fx('lunge', e.x, e.y, e.boss); };
const foeMates = (w, e, r) => w.enemies.filter(t => t !== e && !t.dead && t.team === e.team && hyp(t.x - e.x, t.y - e.y) < r);
const foeAdd = (w, e, k, x, y) => { const q = w.addEnemy(k, x, y); if (e.team !== -1) { q.team = e.team; q.src = e.src; q.ttl = 10; w.foeC = null; } return q; };

// One function per type: (world, enemy, time step, o) with o = target q, dx, dy, dist, dir, danger ahead, run(speed), jump(speed), shot({...}), D = stats
const FOE_AI = {
  spitter(w, e, d, o) {
    if (e.tele > 0) { e.vx *= Math.exp(-9 * d); if ((e.tele -= d) <= 0) { const f = clamp(o.dist / 560, .45, 1.2); o.shot({ k: 'glob', y: e.y - e.s * .3, vx: (o.dx + (o.q.vx || 0) * f * .3) / f, vy: o.dy / f - 650 * f, g: 1300, r: 12, pool: 9, life: 3 }); w.fx('shoot', e.x, e.y); } return; }
    foeKeep(e, o, 240, 480); if (e.cd <= 0 && o.dist < 640) { e.cd = rand(2.2, 3); e.tele = .5; }
  },
  // Burrows, follows you underground and bursts out below your feet
  digger(w, e, d, o) {
    if (e.dig > 0) {
      e.ghostT = .1; e.face = 0; e.vx = e.vy = 0; const f = w.ray(o.q.x, o.q.y, 0, 1, 700);
      if (e.dig > .3 && f < 700) { e.x = damp(e.x, o.q.x, 3.4, d); e.y = damp(e.y, o.q.y + f - e.s - 6, 12, d); }
      if (chance(d * 16)) w.fx('spark', e.x, e.y + e.s, '#a08060', 2);
      if ((e.dig -= d) > 0) return;
      for (let i = 0; i < 24 && w.hits(e.x, e.y, e.s); i++) e.y -= 10;
      e.dig = 0; e.ghostT = 0; e.face = o.dir; e.vy = -980; e.lunge = 1; e.grounded = false; w.fx('break', e.x, e.y + e.s); w.fx('rise', e.x, e.y + e.s, 'z');
      for (const t of w.near(e.team, e.x, e.y - 20, 46)) w.hurt(t, e.dmg, e.src || null, { nx: 0, ny: -1.2 }); return;
    }
    if (e.tele > 0) { e.vx *= Math.exp(-9 * d); if ((e.tele -= d) <= 0) { e.dig = 1.25; w.fx('rise', e.x, e.y + e.s, 'z'); } return; }
    foeWalk(w, e, o); if (e.cd <= 0 && e.grounded && o.dist < 800) { e.tele = .35; e.cd = rand(3, 4.4); }
  },
  // Runs at you with a lit fuse
  fuse(w, e, d, o) {
    if (e.tele > 0) { o.run(o.dir * o.D.spd * .55); if ((e.tele -= d) <= 0) { e.by = null; w.kill(e, null); } return; }
    foeWalk(w, e, o); if (o.dist < 100) { e.tele = .65; w.fx('ready', e.x, e.y, -1); }
  },
  // Grabs power-ups and runs. Destroy it to get them back.
  thief(w, e, d, o) {
    if (e.loot || e.biteT > w.t) {
      const f = -o.dir; e.face = f; if (!(o.danger && f === o.dir)) o.run(f * o.D.spd); if (e.blocked && e.grounded) { o.jump(900); } e.esc = (e.esc || 0) + (e.loot ? d : 0);
      if (e.esc > 7 && o.dist > 380) { w.fx('rise', e.x, e.y + e.s, 'z'); w.fx('text', e.x, e.y - 40, 'Got away', '#ffb0b0'); e.dead = true; } return;
    }
    const k = e.team === -1 && w.picks.filter(k => !k.got && hyp(k.x - e.x, k.y - e.y) < 1300).sort((a, b) => hyp(a.x - e.x, a.y - e.y) - hyp(b.x - e.x, b.y - e.y))[0];
    if (!k) return foeWalk(w, e, o);
    const dx = k.x - e.x, dy = k.y - e.y, f = Math.sign(dx) || 1; e.face = f; if (Math.abs(dx) > 12) o.run(f * o.D.spd); else o.run(0);
    if (e.grounded && (e.blocked || dy < -60 && Math.abs(dx) < 150)) o.jump(clamp(Math.sqrt(2 * G * (50 - Math.min(0, dy))), 620, 1150));
    if (hyp(dx, dy) < e.s + 26) { e.loot = k.k; k.got = 1; w.fx('pickup', k.x, k.y, k.k); w.fx('text', e.x, e.y - 40, 'Stolen', '#ffb0b0'); }
  },
  // Its scream makes everyone else faster and calls for help
  screamer(w, e, d, o) {
    if (e.tele > 0) {
      e.vx *= Math.exp(-9 * d); if ((e.tele -= d) > 0) return;
      w.fx('ring', e.x, e.y, 470, '#ffe45e'); w.fx('lunge', e.x, e.y, 1); for (const t of foeMates(w, e, 520)) { t.hasteT = w.t + 5; w.fx('spark', t.x, t.y, '#ffe45e', 6); }
      for (const t of w.near(e.team, e.x, e.y, 250)) if (t.isP) { w.kb(t, ...norm(t.x - e.x, t.y - e.y), 900); w.status(t, 'slow', 2); }
      if (w.enemies.length < 24) { const f = w.floorNear(e.x, e.y, 80, 420); if (f) foeAdd(w, e, pick(['walker', 'runner']), f[0], f[1] - 24); } return;
    }
    foeKeep(e, o, 270, 430); if (e.cd <= 0 && o.dist < 750) { e.tele = .7; e.cd = rand(6, 8); }
  },
  // Throws a hook and reels you in
  angler(w, e, d, o) {
    if (e.tele > 0) {
      e.vx *= Math.exp(-9 * d); if ((e.tele -= d) > 0) return; const [a, b] = norm(o.dx + (o.q.vx || 0) * .12, o.dy + (o.q.vy || 0) * .08);
      o.shot({ k: 'h:' + ARSENAL.harpoon.ix, vx: a * 1150, vy: b * 1150, r: 13, dmg: e.dmg * .6, life: .7, f: (w, p, d) => { if ((p.rt = (p.rt || 0) - d) <= 0 && !e.dead) { p.rt = .05; w.fx('tie', e.x, e.y, p.x, p.y, '#c9d4e8'); } }, oh: (w, p, q) => { const [a, b] = norm(e.x - q.x, e.y - q.y); q.vx = a * 1150; q.vy = b * 1150 - 200; w.fx('tie', e.x, e.y, q.x, q.y, '#ffffff'); if (!q.isP) q.kbT = .6; e.cd = Math.min(e.cd, 1); } }); w.fx('shoot', e.x, e.y); return;
    }
    if (o.dist < 170) { foeWalk(w, e, o); if (e.cd <= 0 && e.grounded) { e.vx = o.dir * 620; e.vy = -420; e.lunge = 1; e.grounded = false; e.cd = 1.6; } return; }
    foeKeep(e, o, 0, 400); if (e.cd <= 0 && o.dist < 720 && foeClear(w, e, o)) { e.tele = .6; e.cd = rand(2.8, 3.8); }
  },
  // The red line follows you, then stops: that is where the shot goes
  sniper(w, e, d, o) {
    if (e.tele > 0) {
      e.vx *= Math.exp(-9 * d); if (e.tele > .32) e.aim = norm(o.dx, o.dy); const [a, b] = e.aim || norm(o.dx, o.dy), l = w.ray(e.x, e.y, a, b, 1500), z = e.sight;
      if (z) { z.x = e.x; z.y = e.y - e.s * .2; z.x2 = e.x + a * l; z.y2 = e.y + b * l; z.blue = e.tele > .32 ? 0 : 1; }
      if ((e.tele -= d) <= 0) { if (z) z.life = 0; e.sight = null; o.shot({ k: 'slug', y: e.y - e.s * .2, vx: a * 2500, vy: b * 2500, r: 7, life: .8 }); w.fx('beam', e.x, e.y, e.x + a * 60, e.y + b * 60, 7); } return;
    }
    foeKeep(e, o, 460, 880); if (e.cd <= 0 && o.dist < 1050 && foeClear(w, e, o)) { e.tele = 1.25; e.cd = rand(3.4, 4.6); e.sight = w.zone({ k: 'sight', own: e, x: e.x, y: e.y, x2: e.x, y2: e.y, r: 4, life: 1.6, team: e.team }); }
  },
  // Puts collapsed skeletons back together and heals everyone else
  priest(w, e, d, o) {
    if (!(e.rzT > w.t)) { const t = foeMates(w, e, 640).find(t => t.pile > .3); if (t) { e.rzT = w.t + .7; t.pile = .05; w.fx('tie', e.x, e.y, t.x, t.y, '#ffe9a8'); } }
    if (e.tele > 0) {
      e.vx *= Math.exp(-9 * d); if ((e.tele -= d) > 0) return; const l = foeMates(w, e, 500).filter(t => t.hp < t.maxhp && !t.pile && !t.boss);
      if (l.length) { w.fx('ring', e.x, e.y, 200, '#ffe9a8'); for (const t of l) { t.hp = Math.min(t.maxhp, t.hp + 32); w.fx('heal', t.x, t.y, 32); } } else { const [a, b] = norm(o.dx, o.dy); for (const q of [-.16, .16]) { const c = Math.cos(q), s = Math.sin(q); o.shot({ k: 'skull', vx: (a * c - b * s) * 360, vy: (a * s + b * c) * 360, r: 12, hom: 1.2, spd: 360, life: 3.5 }); } } return;
    }
    foeKeep(e, o, 340, 600); if (e.cd <= 0 && o.dist < 850) { e.tele = .6; e.cd = rand(3.2, 4.4); }
  },
  // A wheel of bones: slow to turn, painful to stand in front of
  roller(w, e, d, o) {
    if (e.blocked) { e.vx = -e.blocked * 280; o.jump(o.dy < -80 ? 900 : 420); return; }
    if (o.danger && e.vx * o.dir > 0) e.vx = damp(e.vx, 0, 9, d); else e.vx = damp(e.vx, o.dir * o.D.spd, e.grounded ? 1.5 : .6, d);
    if (o.dy < -120 && Math.abs(o.dx) < 200 && e.grounded && e.cd <= 0) { o.jump(880); e.cd = 1.6; }
  },
  slime(w, e, d, o) {
    if (!e.grounded) { if (e.blocked && e.vy < 0) e.vx = o.dir * 120; return; }
    e.vx *= Math.exp(-9 * d); if (e.cd > 0) return;
    e.cd = rand(.5, .95); o.jump(o.dy < -90 ? rand(850, 1050) : rand(480, 760)); e.vx = o.danger && o.dist > 420 ? 0 : o.dir * o.D.spd * rand(1.3, 1.9);
  },
  slimelet(w, e, d, o) { FOE_AI.slime(w, e, d, o); },
  bat(w, e, d, o) {
    if (foeDash(e, d)) return;
    if (e.tele > 0) { e.vx *= Math.exp(-6 * d); e.vy = damp(e.vy, -80, 6, d); if ((e.tele -= d) <= 0) foeRush(w, e, o, 780, .55); return; }
    const a = w.t * 2 + e.id * 1.7; foeHover(e, o.q.x + Math.cos(a) * 200, o.q.y - 150 + Math.sin(a * 1.7) * 60, o.D.spd, 3, d);
    if (e.cd <= 0 && o.dist < 430) { e.tele = .32; e.cd = rand(1.8, 3); }
  },
  // Stays above you and drops bombs
  floater(w, e, d, o) {
    foeHover(e, o.q.x + (o.q.vx || 0) * .3, o.q.y - 240 + Math.sin(w.t * 2 + e.id) * 30, o.D.spd, 2.2, d);
    if (e.cd <= 0 && Math.abs(o.dx) < 90 && o.dy > 60) { e.cd = rand(1.7, 2.5); o.shot({ k: 'bomb', y: e.y + e.s + 14, vx: e.vx * .3, vy: 80, g: 1200, r: 12, ex: 110, life: 2.4 }); w.fx('shoot', e.x, e.y); }
  },
  // Walls do not stop it
  wraith(w, e, d, o) {
    if (foeDash(e, d)) return;
    if (e.tele > 0) { e.vx *= Math.exp(-7 * d); e.vy *= Math.exp(-7 * d); if ((e.tele -= d) <= 0) foeRush(w, e, o, 660, .6); return; }
    const [a, b] = norm(o.dx, o.dy); e.vx = damp(e.vx, a * o.D.spd, 2.5, d); e.vy = damp(e.vy, b * o.D.spd + Math.sin(w.t * 3 + e.id) * 40, 2.5, d);
    if (e.cd <= 0 && o.dist < 380) { e.tele = .55; e.cd = rand(2.4, 3.4); }
  },
  // Looks like a power-up until you come close
  mimic(w, e, d, o) {
    if (!e.n) { e.face = 0; e.vx *= Math.exp(-9 * d); if (o.dist > 105 && e.hp >= e.maxhp) return; e.n = 1; e.face = o.dir; e.cd = .2; w.fx('pop', e.x, e.y); w.fx('lunge', e.x, e.y, 1); w.fx('text', e.x, e.y - 44, 'Mimic', '#ffb0b0'); return; }
    if (e.tele > 0) { e.vx *= Math.exp(-9 * d); if ((e.tele -= d) <= 0) { e.vx = o.dir * 760; e.vy = -430 - clamp(-o.dy, 0, 320); e.lunge = 1; e.grounded = false; w.fx('lunge', e.x, e.y); } return; }
    foeWalk(w, e, o); if (e.cd <= 0 && o.dist < 260 && e.grounded) { e.tele = .24; e.cd = rand(.9, 1.5); }
  },
  gblob(w, e, d, o) {
    if (e.grounded) e.vx *= Math.exp(-8 * d);
    if (e.hp < e.maxhp * (.8 - .25 * e.n) && e.n < 3) { e.n++; const s = e.s; e.s = s * .87; e.y += s - e.s; w.fx('boom', e.x, e.y, 240, '#ff8ade'); for (const q of [-1, 1]) { const t = foeAdd(w, e, 'slime', e.x + q * 50, e.y); t.vx = q * 420; t.vy = -520; t.spawnT = .2; } }
    if (e.tele > 0) {
      if ((e.tele -= d) > 0) return;
      if (e.atk) { for (let i = 0; i < 11; i++) o.shot({ k: 'glob', y: e.y - e.s, vx: (i - 5) * 105, vy: -rand(700, 1050), g: 1300, r: 12, dmg: 11, pool: i % 3 ? 0 : 9, life: 3 }); w.fx('splash', e.x, e.y - e.s, ACID, 900); } else { e.vx = clamp(o.dx * .95, -950, 950); e.vy = -1250; e.lunge = 1; e.grounded = false; w.fx('lunge', e.x, e.y, 1); } return;
    }
    if (e.cd <= 0 && e.grounded) { e.atk = chance(.35) ? 1 : 0; e.tele = .55; e.cd = e.hp < e.maxhp * .5 ? 1.2 : 1.9; }
  },
  reaper(w, e, d, o) {
    const rage = e.hp < e.maxhp * .5; if (foeDash(e, d)) return;
    if (e.tele > 0) {
      e.vx *= Math.exp(-7 * d); e.vy *= Math.exp(-7 * d); if ((e.tele -= d) > 0) return;
      if (e.atk === 0) { foeRush(w, e, o, 1180, .5); if (--e.left > 0) e.again = 1; }
      else if (e.atk === 1) for (let i = -1; i < 2; i++) { const a = Math.atan2(o.dy, o.dx) + i * .38, x = Math.cos(a) * 900, y = Math.sin(a) * 900; o.shot({ k: 'g:' + ARSENAL.scythe.ix, vx: x, vy: y, r: 22, dmg: 16, ghost: 1, prc: 9, life: 2.1, f: (w, p, d) => { p.vx -= x * 1.05 * d; p.vy -= y * 1.05 * d; if (!p.b && p.age > 1) { p.b = 1; p.hit = null; } } }); }
      else { for (let i = 0; i < (rage ? 3 : 2) && w.enemies.length < 28; i++) foeAdd(w, e, i ? 'bat' : 'wraith', e.x + (i - 1) * 60, e.y - 30); w.fx('ring', e.x, e.y, 200, '#b9a2ff'); }
      return;
    }
    if (e.again) { e.again = 0; e.tele = .3; return; }
    foeHover(e, o.q.x - o.dir * 320, o.q.y - 180, o.D.spd * (rage ? 1.4 : 1), 2, d);
    if (e.cd <= 0) { e.atk = randi(0, 2); e.left = rage ? 4 : 2; e.tele = .6; e.cd = rage ? 1.9 : 2.8; }
  },
};
// What a type does when it is destroyed. src is the player who did it, if any.
const FOE_DIE = {
  fuse(w, e, src) { const { x, y } = e; w.after(.04, () => w.blast(x, y, 160, src && src.isP ? 36 : 26, src && src.isP ? src : null, src && src.isP ? {} : { team: -9 })); },
  floater(w, e, src) { w.fx('pop', e.x, e.y); if (src && src.isP) w.shoot({ k: 'bomb', x: e.x, y: e.y, vx: 0, vy: 0, g: 1200, r: 12, dmg: 26, ex: 120, src, life: 2 }); },
  thief(w, e) { if (e.loot) w.dropPick(e.x, e.y - 10, e.loot); else if (chance(.4)) w.dropPick(e.x, e.y - 10); },
  mimic(w, e) { w.dropPick(e.x, e.y - 10); },
  slime(w, e) { if (e.tiny || e.ttl) return; const { x, y } = e; w.after(.02, () => { for (const q of [-1, 1]) { const t = foeAdd(w, e, 'slimelet', x + q * 8, y); t.vx = q * 330; t.vy = -430; t.spawnT = .15; t.kbT = .3; } }); },
  gblob(w, e) { const { x, y } = e; w.after(.05, () => { for (let i = 0; i < 6; i++) { const t = w.addEnemy('slimelet', x + (i - 2.5) * 22, y); t.vx = (i - 2.5) * 220; t.vy = -rand(400, 800); t.spawnT = .15; t.kbT = .3; } }); },
};
