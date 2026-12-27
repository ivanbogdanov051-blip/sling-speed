'use strict';
// 2000 upgrades =
//   120 core upgrades       (rewrite how slinging, walls, shields, hits work; many need a parent)
//   20 fusions              (only offered once you own both parents)
//   52 abilities + 208 evolutions of them
//   200 abilities from arsenal.js + 1 evolution each
//   600 reactions           (24 triggers x 25 effects, e.g. "wall bounce" -> "black hole")
//   600 reaction evolutions (only offered once you own that exact reaction)
const RAR = [
  { n: 'Common', c: '#b9c4d6', w: 34 }, { n: 'Uncommon', c: '#5fe08a', w: 28 }, { n: 'Rare', c: '#4aa8ff', w: 20 },
  { n: 'Epic', c: '#c06bff', w: 11 }, { n: 'Legendary', c: '#ffb52e', w: 5 }, { n: 'Mythic', c: '#ff4d6d', w: 2 },
];

// ---- Triggers: k = power multiplier (rarer moment, bigger payoff), cd = internal cooldown
const TRIGGERS = {
  sling: { n: "Slinger's", d: 'Every time you sling', k: .75, cd: 1.2, r: 1 },
  air: { n: 'Skyborn', d: 'Every time you sling in mid-air', k: .9, cd: 1, r: 1 },
  mega: { n: 'Overdrive', d: 'Every overcharged sling', k: 1.4, cd: .5, r: 1 },
  wall: { n: 'Ricochet', d: 'Every time you bounce off a wall', k: .85, cd: .7, r: 1 },
  land: { n: 'Impact', d: 'Every hard landing', k: 1, cd: .8, r: 0 },
  hit: { n: 'Brutal', d: 'Every time you ram an enemy', k: .85, cd: .5, r: 1 },
  kill: { n: "Reaper's", d: 'Every time you destroy an enemy', k: 1.05, cd: .35, r: 2 },
  hurt: { n: 'Vengeful', d: 'Every time you take damage', k: 1.9, cd: 1.5, r: 0 },
  raise: { n: 'Aegis', d: 'Every time you raise your shield', k: 1.6, cd: 0, r: 1 },
  block: { n: 'Parry', d: 'Every time your shield bounces you off danger', k: 2.2, cd: .5, r: 1 },
  pad: { n: 'Springloaded', d: 'Every time a jump pad launches you', k: 1.4, cd: .8, r: 0, need: 'pad' },
  portal: { n: 'Riftborne', d: 'Every time you leave a portal', k: 1.6, cd: 1, r: 0, need: 'portal' },
  pickup: { n: 'Greedy', d: 'Every time you grab a power-up', k: 2, cd: .5, r: 0 },
  tick: { n: 'Clockwork', d: 'Every 6 seconds', k: 1.3, cd: 0, r: 1 },
  apex: { n: 'Zenith', d: 'At the very top of every flight', k: .9, cd: 1, r: 1 },
  full: { n: 'Coiled', d: 'The moment your sling is fully overcharged', k: 1, cd: 1.2, r: 1 },
  sonic: { n: 'Supersonic', d: 'Every time you break the sound barrier', k: 1.1, cd: 1.2, r: 2 },
  low: { n: 'Last-Stand', d: 'When you drop below 35% health', k: 3.2, cd: 12, r: 2 },
  splash: { n: 'Tidal', d: 'Every time you plunge into liquid', k: 1.3, cd: 1, r: 0, need: 'liquid' },
  third: { n: 'Triplet', d: 'Every third sling', k: 1.5, cd: 0, r: 2 },
  combo: { n: 'Unbroken', d: 'Every third kill of a combo', k: 1.9, cd: .3, r: 1 },
  cast: { n: "Caster's", d: 'Every time you use an ability', k: 1.7, cd: .6, r: 1, need: 'ability' },
  hang: { n: 'Weightless', d: 'For every second you stay airborne', k: .9, cd: .5, r: 1 },
  near: { n: "Daredevil's", d: 'Every time you narrowly dodge a shot or a saw', k: 1.8, cd: .8, r: 2 },
};

// ---- Effects. f(world, player, x, y, dirx, diry, power, evolved)
const EFFECTS = {
  blast: {
    n: 'Blast', r: 0, d: 'set off an explosion that hurls enemies away', en: 'Cluster Bomb', ed: 'the explosion scatters five more blasts around it',
    f(w, p, x, y, dx, dy, k, e) {
      w.blast(x, y, 110 + 40 * k, 24 * k, p);
      if (e) for (let i = 0; i < 5; i++) w.after(.14 + i * .09, () => w.blast(x + rand(-150, 150), y + rand(-120, 70), 85, 15 * k, p));
    },
  },
  frost: {
    n: 'Frost Nova', r: 1, d: 'flash-freeze every enemy around you', en: 'Shatterstorm', ed: 'each frozen enemy also bursts into razor ice shards',
    f(w, p, x, y, dx, dy, k, e) {
      const r = 130 + 45 * k;
      w.fx('frost', x, y, r);
      for (const t of w.near(p.team, x, y, r)) {
        w.status(t, 'frz', .9 + .6 * k, p); w.hurt(t, 7 * k, p);
        if (e) for (let i = 0; i < 6; i++) w.shoot({ k: 'ice', x: t.x, y: t.y, vx: Math.cos(i / 6 * TAU) * 900, vy: Math.sin(i / 6 * TAU) * 900, r: 9, dmg: 10 * k, src: p, life: .6 });
      }
    },
  },
  chain: {
    n: 'Chain Lightning', r: 1, d: 'arc lightning through the closest enemies', en: 'Thunderhead', ed: 'a storm cloud stays behind and keeps striking for 4 seconds',
    f(w, p, x, y, dx, dy, k, e) { w.chain(x, y, p, 13 * k, 3 + Math.round(k)); if (e) w.zone({ k: 'cloud', x, y: y - 120, r: 230, life: 4, src: p, dmg: 9 * k }); },
  },
  missile: {
    n: 'Missiles', r: 1, d: 'launch homing missiles', en: 'Hydra Missiles', ed: 'every missile splits into three more when it hits',
    f(w, p, x, y, dx, dy, k, e) {
      const n = Math.max(1, Math.round(2 * k));
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rand(-1.1, 1.1); w.shoot({ k: 'missile', x, y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 9, dmg: 14, ex: 60, hom: 7, bnc: 2, src: p, life: 3, spl: e ? 3 : 0 }); }
    },
  },
  hole: {
    n: 'Black Hole', r: 3, d: 'tear open a black hole that drags enemies in', en: 'Supernova', ed: 'the black hole collapses in a massive explosion',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'hole', x, y, r: 200 + 50 * k, life: 1.1 + .7 * k, src: p, dmg: 9 * k, nova: e ? 46 * k : 0 }); },
  },
  fire: {
    n: 'Wildfire', r: 0, d: 'spill burning ground that sets enemies alight', en: 'Blue Flame', ed: 'the fire burns blue, hits twice as hard and heals you while you stand in it',
    f(w, p, x, y, dx, dy, k, e) { for (let i = -1; i < 2; i++) w.zone({ k: 'fire', x: x + i * 62, y, r: 46, life: 2.4 + k, src: p, dmg: (e ? 26 : 13) * k, blue: e ? 1 : 0, fall: 1 }); },
  },
  halo: {
    n: 'Saw Halo', r: 2, d: 'summon saw blades that orbit you for 4 seconds', en: 'Unleashed Halo', ed: 'the blades fly off and ricochet around the map when time runs out',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'halo', x, y, r: 92, life: 3.4 + k, src: p, dmg: 13 * k, n: 3, rel: e ? 1 : 0, follow: 1 }); },
  },
  disc: {
    n: 'Ricochet Disc', r: 0, d: 'throw a disc that bounces off walls and cuts through enemies', en: 'Splitting Disc', ed: 'the disc splits in two on its first three bounces',
    f(w, p, x, y, dx, dy, k, e) { w.shoot({ k: 'disc', x, y, vx: dx * 1100, vy: dy * 1100, r: 13, dmg: 15 * k, bnc: 6, prc: 9, src: p, life: 3.2, spb: e ? 3 : 0 }); },
  },
  meteor: {
    n: 'Meteor', r: 2, d: 'call a meteor down on the nearest enemy', en: 'Meteor Shower', ed: 'four more meteors follow it down',
    f(w, p, x, y, dx, dy, k, e) { for (let i = 0; i < (e ? 5 : 1); i++) w.after(i * .16, () => w.meteor(p, x + (i ? rand(-260, 260) : 0), y, 30 * k)); },
  },
  beam: {
    n: 'Railbeam', r: 1, d: 'fire a piercing beam the way you are moving', en: 'Cross Beam', ed: 'beams fire in all four directions and ignite whatever they touch',
    f(w, p, x, y, dx, dy, k, e) { for (let i = 0; i < (e ? 4 : 1); i++) { const c = [1, 0, -1, 0][i], s = [0, 1, 0, -1][i]; w.beam(x, y, dx * c - dy * s, dx * s + dy * c, 21 * k, p, { burn: e ? 3 : 0 }); } },
  },
  decoy: {
    n: 'Decoy', r: 1, d: 'leave a decoy that enemies chase before it blows up', en: 'Trained Decoy', ed: 'the decoy slings itself at enemies by itself',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'clone', x, y, r: 20, vx: 0, vy: 0, life: 2.4 + k, src: p, taunt: 1, boom: 24 * k, hunt: e ? 1 : 0, dmg: 14 * k }); },
  },
  shock: {
    n: 'Shockwave', r: 0, d: 'release a shockwave that throws enemies into walls and traps', en: 'Wallbreaker Wave', ed: 'enemies thrown into a wall take triple slam damage',
    f(w, p, x, y, dx, dy, k, e) {
      const r = 190 + 50 * k;
      w.fx('ring', x, y, r, '#fff1c9');
      for (const t of w.near(p.team, x, y, r)) { const [a, b] = norm(t.x - x, t.y - y - 30); w.hurt(t, 5 * k, p); w.kb(t, a, b, 900 + 250 * k, p); if (e) t.slamX = 3; }
    },
  },
  turret: {
    n: 'Turret', r: 2, d: 'drop a turret that fires for 6 seconds', en: 'Escort Gunship', ed: 'the turret takes off, follows you and fires twice as fast',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'turret', x, y, r: 18, life: 6, src: p, dmg: 7 * k, follow: e ? 2 : 0, rate: e ? .17 : .34, fall: e ? 0 : 1 }); },
  },
  heal: {
    n: 'Mend', r: 2, d: 'heal yourself and nearby teammates', en: 'Overgrowth', ed: 'extra healing becomes a barrier that soaks up damage',
    f(w, p, x, y, dx, dy, k, e) { for (const q of w.players) if (q.team === p.team && !q.dead && (q === p || hyp(q.x - x, q.y - y) < 260)) w.heal(q, 4 * k, e ? 60 : 0); },
  },
  time: {
    n: 'Time Bubble', r: 2, d: 'drop a bubble where enemies and shots crawl', en: 'Frozen Second', ed: 'enemy shots inside the bubble turn around and become yours',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'time', x, y, r: 165 + 30 * k, life: 2.2 + k, src: p, flip: e ? 1 : 0 }); },
  },
  acid: {
    n: 'Acid Flask', r: 0, d: 'splash acid that melts anything standing in it', en: 'Volatile Acid', ed: 'enemies that die while melting explode into more acid',
    f(w, p, x, y, dx, dy, k, e) { for (let i = 0; i < 3; i++) w.shoot({ k: 'glob', x, y, vx: rand(-420, 420), vy: rand(-620, -260), g: 1500, r: 10, dmg: 6 * k, src: p, life: 3, pool: 8 * k, vol: e ? 1 : 0 }); },
  },
  flip: {
    n: 'Gravity Flip', r: 2, d: 'fling nearby enemies at the ceiling, then drop them', en: 'Crashdown', ed: 'they slam down with a quake that hits everything near them',
    f(w, p, x, y, dx, dy, k, e) { const r = 210 + 40 * k; w.fx('ring', x, y, r, '#c9a2ff'); for (const t of w.near(p.team, x, y, r)) { w.status(t, 'flo', .5 + .15 * k, p); w.hurt(t, 5 * k, p); if (e) t.crash = 24 * k; } },
  },
  wisp: {
    n: 'Wisp', r: 1, d: 'release a ghost square that hunts enemies', en: 'Haunting', ed: 'whenever a wisp kills, two more rise',
    f(w, p, x, y, dx, dy, k, e) { w.shoot({ k: 'wisp', x, y, vx: rand(-200, 200), vy: -300, r: 12, dmg: 12 * k, hom: 5, spd: 560, prc: 4, src: p, life: 5, haunt: e ? 2 : 0, ghost: 1 }); },
  },
  bubble: {
    n: 'Bubble Trap', r: 1, d: 'trap the closest enemies in floating bubbles', en: 'Chain Pop', ed: 'popping a bubble bursts for heavy damage and traps the next enemy',
    f(w, p, x, y, dx, dy, k, e) { w.near(p.team, x, y, 330).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y)).slice(0, 1 + Math.round(k)).forEach(t => { w.status(t, 'bub', 1.3 + .6 * k, p); w.hurt(t, 3 * k, p); if (e) t.popx = 22 * k; }); },
  },
  star: {
    n: 'Star Shards', r: 0, d: 'burst eight star shards in every direction', en: 'Homeward Stars', ed: 'the shards fly back to you and hit everything a second time',
    f(w, p, x, y, dx, dy, k, e) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; w.shoot({ k: 'star', x, y, vx: Math.cos(a) * 880, vy: Math.sin(a) * 880, r: 9, dmg: 9 * k, prc: e ? 5 : 1, src: p, life: e ? 1.5 : .7, ret: e ? .45 : 0, ghost: e ? 1 : 0 }); } },
  },
  spike: {
    n: 'Crystal Spikes', r: 1, d: 'shoot crystal spikes out of the ground under nearby enemies', en: 'Crystal Forest', ed: 'the spikes stay for 4 seconds and impale whatever walks into them',
    f(w, p, x, y, dx, dy, k, e) {
      const at = (tx, ty, s) => { const d = w.ray(tx, ty, 0, 1, 300); w.zone({ k: 'spike', x: tx, y: d >= 300 ? ty + s : Math.floor((ty + d) / T) * T, r: 36, life: e ? 4 : .8, src: p, dmg: 17 * k, n: e ? 1 : 0 }); };
      const l = w.near(p.team, x, y, 440).slice(0, 2 + Math.round(k));
      if (!l.length) at(x + (dx < 0 ? -90 : 90), y, 20);
      for (const t of l) at(t.x, t.y, t.s);
    },
  },
  wheel: {
    n: 'Prism Wheel', r: 2, d: 'spin three laser arms around you for 2 seconds', en: 'Disco Inferno', ed: 'the wheel has six arms and they set enemies on fire',
    f(w, p, x, y, dx, dy, k, e) { w.zone({ k: 'wheel', x, y, r: 190 + 40 * k, life: 1.4 + .6 * k, src: p, dmg: 7 * k, n: e ? 6 : 3, burn: e ? 1 : 0, follow: 1 }); },
  },
  gold: {
    n: 'Golden Touch', r: 2, d: 'turn the closest enemies to gold: they freeze, take extra damage and often drop a power-up', en: 'Midas Curse', ed: 'golden enemies burst into coins that cut through everything near them',
    f(w, p, x, y, dx, dy, k, e) { w.fx('ring', x, y, 260, '#ffd166'); w.near(p.team, x, y, 330).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y)).slice(0, 1 + Math.round(k)).forEach(t => { w.status(t, 'gold', 1.4 + .6 * k, p); t.midas = e ? 13 * k : 0; w.hurt(t, 4 * k, p); }); },
  },
  swarm: {
    n: 'Mini Squares', r: 1, d: 'spill out mini squares that hop after enemies and ram them', en: 'Nesting Squares', ed: 'each mini square splits in two when it bounces',
    f(w, p, x, y, dx, dy, k, e) { for (let i = 0; i < 2 + Math.round(2 * k); i++) w.shoot({ k: 'mini', x, y, vx: rand(-520, 520), vy: rand(-900, -450), g: 1700, r: 9, dmg: 8 * k, bnc: 9, prc: 3, src: p, life: 3.4, hop: 1, spb: e ? 1 : 0 }); },
  },
  link: {
    n: 'Fate Chain', r: 2, d: 'chain nearby enemies together so that hurting one hurts them all', en: 'Voodoo Chain', ed: 'when one chained enemy dies, the others take heavy damage',
    f(w, p, x, y, dx, dy, k, e) {
      const l = w.near(p.team, x, y, 420).filter(t => !t.isP).slice(0, 3 + Math.round(k)), c = { l, until: w.t + 4 + k, evo: e ? 24 * k : 0 };
      for (const t of l) { t.link = c; w.hurt(t, 5 * k, p, { lk: 1 }); }
      if (l.length) w.zone({ k: 'link', x, y, life: 4 + k, src: p, chain: c });
    },
  },
};

// ---- Shared ability evolutions
const MODS = {
  echo: ['Echo', 'Casts itself a second time, free, half a second later.', 2],
  twin: ['Twin Charge', 'Holds two charges.', 2],
  reap: ['Reaping', 'Every kill cuts its cooldown by 40%.', 2],
  refuel: ['Refuel', 'Casting it refills all your slings.', 1],
  guard: ['Guarded', 'Casting it wraps you in a shield for a moment. Your real shield is untouched.', 2],
  surge: ['Surge', 'Your next sling after casting is instantly overcharged.', 1],
};

// ---- Abilities. cast(world, player, aimx, aimy, m) where m(flag) tells if an evolution is owned.
// A cast that returns false found no target and costs nothing.
const ABIL = {
  hook: {
    n: 'Grapple Hook', r: 1, cd: 4, d: 'Fire a hook. It pulls you to walls and yanks enemies to you.', mods: ['refuel', 'twin'],
    ev: { slam: ['Yank and Bang', 2, 'Hooked enemies explode when they reach you.'], chain: ['Slingline', 2, 'Hooking a wall launches you at double speed.'] },
    cast(w, p, ax, ay, m) { w.shoot({ k: 'hook', x: p.x, y: p.y, vx: ax * 2300, vy: ay * 2300, r: 14, dmg: 10, src: p, life: .42, hk: 1, slam: m('slam'), chain: m('chain') }); },
  },
  blink: {
    n: 'Blink', r: 2, cd: 5, d: 'Teleport a short way toward your cursor.', mods: ['twin', 'reap'],
    ev: { bomb: ['Volatile Blink', 2, 'Both ends of the blink explode.'], swap: ['Switcheroo', 3, 'Swap places with the enemy nearest your landing spot and stun it.'] },
    cast(w, p, ax, ay, m) {
      const ox = p.x, oy = p.y;
      w.fx('tele', ox, oy, '#8fd6ff');
      const d = w.clearRay(p, ax, ay, 340); p.x += ax * d; p.y += ay * d;
      if (m('swap')) { const t = w.nearest(p.team, p.x, p.y, 200); if (t && !t.boss) { const tx = t.x, ty = t.y; t.x = ox; t.y = oy; p.x = tx; p.y = ty; w.status(t, 'stun', 1.5, p); } }
      p.vx = ax * 500; p.vy = ay * 500; p.inv = Math.max(p.inv, .25);
      if (m('bomb')) { w.blast(ox, oy, 150, 30, p); w.blast(p.x, p.y, 150, 30, p); }
      w.fx('tele', p.x, p.y, '#8fd6ff');
    },
  },
  tstop: {
    n: 'Time Stop', r: 4, cd: 18, d: 'Freeze every enemy, trap and projectile. You keep moving.', mods: ['refuel', 'surge'],
    ev: { dmg: ['Stolen Time', 3, 'Frozen time doubles all the damage you deal.'], long: ['Borrowed Seconds', 3, 'Each kill during the stop adds half a second.'] },
    cast(w, p) { w.stopT = 2.2; w.stopBy = p; w.fx('tstop', p.x, p.y); for (const q of w.players) if (q.team !== p.team) w.status(q, 'frz', 1.1, p); },
  },
  slam: {
    n: 'Ground Slam', r: 1, cd: 6, d: 'Dive straight down and crack the ground on impact.', mods: ['guard', 'fx:frost'],
    ev: { spike: ['Crystal Fountain', 2, 'The impact fires a fountain of crystal shards upward.'], up: ['Trampoline Slam', 2, 'You rebound sky-high with every sling refilled.'] },
    cast(w, p) { p.slamT = 1.5; p.vx *= .15; p.vy = 2100; p.dashT = 0; p.inv = Math.max(p.inv, .3); w.fx('sling', p.x, p.y, 0, 1, 1); },
  },
  giant: {
    n: 'Colossus Form', r: 3, cd: 16, d: 'Grow huge for 5 seconds and crush enemies by touching them.', mods: ['guard', 'fx:shock'],
    ev: { quake: ['Earthshaker', 3, 'Every landing as a giant causes a quake.'], pull: ['Own Gravity', 3, 'You are so heavy that enemies get dragged under you.'] },
    cast(w, p) { p.giantT = 5; w.recalc(p); w.fx('ring', p.x, p.y, 220, '#ffd166'); },
  },
  ghost: {
    n: 'Ghost Form', r: 2, cd: 12, d: 'Nothing can touch you for 2.5 seconds.', mods: ['surge', 'reap'],
    ev: { haunt: ['Haunt', 2, 'Enemies you pass through are cursed: hurt and slowed.'], long: ['Long Goodbye', 3, 'Lasts twice as long and heals you while it does.'] },
    cast(w, p, ax, ay, m) { p.ghostT = m('long') ? 5 : 2.5; w.fx('tele', p.x, p.y, '#d9c9ff'); },
  },
  ball: {
    n: 'Wrecking Ball', r: 3, cd: 14, d: 'Swing a chained iron ball around you for 6 seconds.', mods: ['echo', 'guard'],
    ev: { fire: ['Burning Ball', 2, 'The ball is white-hot and ignites enemies.'], rel: ['Let It Go', 3, 'When the chain snaps, the ball flies at the nearest enemy and explodes.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'ball', x: p.x, y: p.y, bx: p.x, by: p.y + 60, vx: 0, vy: 0, r: 30, life: 6, src: p, dmg: 32, burn: m('fire'), rel: m('rel') }); },
  },
  rail: {
    n: 'Railgun', r: 2, cd: 7, d: 'Fire a beam through everything. The recoil launches you backwards.', mods: ['twin', 'fx:chain'],
    ev: { bnc: ['Trick Shot', 3, 'The beam ricochets off three walls.'], back: ['Backblast', 2, 'An explosion goes off behind you and doubles the recoil.'] },
    cast(w, p, ax, ay, m) {
      w.beam(p.x, p.y, ax, ay, 48, p, { bnc: m('bnc') ? 3 : 0, w: 16 });
      const b = m('back') ? 1250 : 620; p.vx = -ax * b; p.vy = -ay * b;
      if (m('back')) w.blast(p.x - ax * 60, p.y - ay * 60, 150, 26, p);
    },
  },
  bridge: {
    n: 'Ice Bridge', r: 1, cd: 5, d: 'Freeze a bridge into the air ahead of you for 5 seconds.', mods: ['refuel', 'twin'],
    ev: { shat: ['Shatterbridge', 2, 'The bridge bursts into ice shards when it breaks.'], long: ['Glacier Road', 2, 'The bridge is twice as long and enemies touching it freeze.'] },
    cast(w, p, ax, ay, m) {
      const dir = ax < 0 ? -1 : 1, n = m('long') ? 12 : 6, tx = Math.floor(p.x / T), ty = Math.floor((p.y + p.s) / T) + 1, sl = clamp(ay * 1.2, -.7, .7);
      for (let i = 0; i < n; i++) w.after(i * .03, () => w.tempIce(tx + dir * i, ty + Math.round(sl * i), 5 + i * .05, p, m('shat'), m('long')));
    },
  },
  necro: {
    n: 'Necromancy', r: 4, cd: 20, d: 'Raise two undead that fight for you.', mods: ['reap', 'fx:heal'],
    ev: { king: ['Royal Guard', 3, 'You raise a hulking brute as well.'], boom: ['Corpse Bomb', 2, 'Your undead explode when they fall.'] },
    cast(w, p, ax, ay, m) { ['walker', 'archer'].concat(m('king') ? ['brute'] : []).forEach((k, i) => { const e = w.addEnemy(k, p.x + (i - .5) * 70, p.y - 20); e.team = p.team; e.src = p; e.ttl = 18; e.boom = m('boom'); e.spawnT = .5; }); w.fx('ring', p.x, p.y, 160, '#8dff9c'); },
  },
  boomer: {
    n: 'Boomerang Blade', r: 1, cd: 4, d: 'Throw a blade that cuts on the way out and on the way back.', mods: ['echo', 'reap'],
    ev: { twin: ['Triple Throw', 2, 'Throw three blades in a fan.'], ride: ['Perfect Catch', 3, 'Catching the blade refills a sling and halves the cooldown.'] },
    cast(w, p, ax, ay, m) { for (const o of m('twin') ? [-.35, 0, .35] : [0]) { const c = Math.cos(o), s = Math.sin(o); w.shoot({ k: 'boomer', x: p.x, y: p.y, vx: (ax * c - ay * s) * 1300, vy: (ax * s + ay * c) * 1300, r: 19, dmg: 21, prc: 99, src: p, life: 2.4, ret: .42, ghost: 1, ride: m('ride') }); } },
  },
  drones: {
    n: 'Drone Squad', r: 2, cd: 15, d: 'Three drones escort you and shoot for 8 seconds.', mods: ['reap', 'guard'],
    ev: { laser: ['Laser Refit', 3, 'Their shots pierce through every enemy in line.'], kami: ['Final Orders', 2, 'When their time is up they dive into enemies and explode.'] },
    cast(w, p, ax, ay, m) { for (let i = 0; i < 3; i++) w.zone({ k: 'turret', x: p.x, y: p.y, r: 13, life: 8, src: p, dmg: 8, follow: 2, off: i / 3 * TAU, rate: .45, prc: m('laser') ? 9 : 0, kami: m('kami') }); },
  },
  storm: {
    n: 'Call the Storm', r: 3, cd: 14, d: 'Lightning strikes every enemy on screen.', mods: ['echo', 'surge'],
    ev: { stay: ['Lingering Front', 3, 'Storm clouds stay over the three nearest enemies.'], stun: ['Grounded', 2, 'Struck enemies are stunned for 1.5 seconds.'] },
    cast(w, p, ax, ay, m) {
      w.near(p.team, p.x, p.y, 1000).slice(0, 14).forEach((t, i) => w.after(i * .05, () => {
        if (t.dead) return;
        w.fx('zap', t.x, t.y - 700, t.x, t.y); w.hurt(t, 27, p); if (m('stun')) w.status(t, 'stun', 1.5, p);
        if (m('stay') && i < 3) w.zone({ k: 'cloud', x: t.x, y: t.y - 130, r: 200, life: 4, src: p, dmg: 9 });
      }));
    },
  },
  gate: {
    n: 'Pocket Portal', r: 2, cd: 12, d: 'Open a pair of portals: one on you, one at your cursor.', mods: ['refuel', 'guard'],
    ev: { fast: ['Hyperlane', 2, 'Everything comes out at double speed.'], suck: ['Hungry Gate', 3, 'The portals drag in enemies and hurt them on the way through.'] },
    cast(w, p, ax, ay, m) {
      const d = w.clearRay(p, ax, ay, clamp(hyp(p.cx - p.x, p.cy - p.y), 200, 900));
      w.zone({ k: 'gate', x: p.x, y: p.y, x2: p.x + ax * d, y2: p.y + ay * d, r: 38, life: 9, src: p, fast: m('fast'), suck: m('suck') }); p.porT = .2;
    },
  },
  mirror: {
    n: 'Mirror Army', r: 3, cd: 16, d: 'Three copies of you repeat every sling for 6 seconds.', mods: ['surge', 'reap'],
    ev: { boom: ['Glass Soldiers', 2, 'The copies explode when they vanish.'], more: ['Hall of Mirrors', 4, 'Summon six copies.'] },
    cast(w, p, ax, ay, m) { const n = m('more') ? 6 : 3; for (let i = 0; i < n; i++) w.zone({ k: 'clone', x: p.x + (i - (n - 1) / 2) * 34, y: p.y - 6, vx: p.vx, vy: p.vy - 200, r: 18, life: 6, src: p, mim: 1, dmg: 17, boom: m('boom') ? 26 : 0 }); },
  },
  sing: {
    n: 'Singularity', r: 3, cd: 12, d: 'Throw a black hole.', mods: ['reap', 'fx:bubble'],
    ev: { nova: ['Heat Death', 3, 'It ends in a supernova.'], seek: ['Wandering Void', 3, 'It drifts after enemies and lasts longer.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'hole', x: p.x + ax * 60, y: p.y + ay * 60, vx: ax * 620, vy: ay * 620, r: 280, life: m('seek') ? 3.6 : 2.3, src: p, dmg: 13, nova: m('nova') ? 62 : 0, seek: m('seek') }); },
  },
  repulse: {
    n: 'Repulsor Field', r: 2, cd: 10, d: 'Push enemies and shots away from you for 4 seconds.', mods: ['guard', 'refuel'],
    ev: { flip: ['Return to Sender', 3, 'Pushed-away shots become yours.'], pull: ['Implosion', 3, 'It ends by sucking everything in and blowing it up.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'repel', x: p.x, y: p.y, r: 230, life: 4, src: p, follow: 1, flip: m('flip'), pull: m('pull') }); },
  },
  spring: {
    n: 'Portable Pad', r: 0, cd: 8, d: 'Drop a jump pad that launches you and flings enemies.', mods: ['twin', 'surge'],
    ev: { burst: ['Claymore Pad', 2, 'Each launch also explodes.'], three: ['Pad Carpet', 1, 'Drops three pads at once.'] },
    cast(w, p, ax, ay, m) { for (const o of m('three') ? [-90, 0, 90] : [0]) w.zone({ k: 'pad', x: p.x + o, y: p.y + 10, r: 26, life: 12, src: p, burst: m('burst'), fall: 1 }); },
  },
  mines: {
    n: 'Sticky Mines', r: 1, cd: 8, d: 'Scatter three mines that stick where they land.', mods: ['twin', 'echo'],
    ev: { home: ['Crawlers', 3, 'The mines grow legs and chase enemies.'], frost: ['Cryo Mines', 2, 'The mines freeze everything they hit.'] },
    cast(w, p, ax, ay, m) { for (let i = -1; i < 2; i++) w.zone({ k: 'mine', x: p.x, y: p.y, vx: ax * 500 + i * 240, vy: ay * 500 - 200, r: 12, life: 14, src: p, dmg: 34, home: m('home'), frost: m('frost') }); },
  },
  rewind: {
    n: 'Rewind', r: 3, cd: 14, d: 'Jump back to where you were 3 seconds ago, with the health you had then.', mods: ['guard', 'fx:time'],
    ev: { clone: ['Paradox', 2, 'You leave behind an explosive copy of yourself.'], cd: ['Do-Over', 4, 'Your other abilities are ready again.'] },
    cast(w, p, ax, ay, m) {
      const h = p.hist[0]; if (!h) return;
      w.fx('tele', p.x, p.y, '#ffd166');
      if (m('clone')) w.zone({ k: 'clone', x: p.x, y: p.y, vx: 0, vy: 0, r: 20, life: 2, src: p, taunt: 1, boom: 45, dmg: 10 });
      p.x = h[0]; p.y = h[1]; p.hp = Math.max(p.hp, h[2]); p.vx = p.vy = 0; p.slings = p.maxSlings; p.inv = Math.max(p.inv, .4);
      if (m('cd')) p.abil.forEach(a => { if (a.id !== 'rewind') a.cd = 0; });
      w.fx('tele', p.x, p.y, '#ffd166');
    },
  },
  comet: {
    n: 'Comet', r: 3, cd: 11, d: 'Become a burning comet and fly wherever you point for 2 seconds.', mods: ['guard', 'refuel'],
    ev: { rain: ['Comet Tail', 3, 'Small meteors rain down behind you.'], long: ['Eternal Comet', 3, 'Every kill keeps you flying another 0.7 seconds.'] },
    cast(w, p) { p.flyT = 2; w.fx('ring', p.x, p.y, 160, '#ff9a3d'); },
  },
  tornado: {
    n: 'Tornado', r: 2, cd: 10, d: 'Send out a tornado that scoops up enemies.', mods: ['reap', 'fx:missile'],
    ev: { fire: ['Firenado', 3, 'It is on fire, and so is everyone inside.'], two: ['Crosswinds', 2, 'A second one goes the other way, and touching either throws you upward.'] },
    cast(w, p, ax, ay, m) { for (const d of m('two') ? [1, -1] : [1]) w.zone({ k: 'tornado', x: p.x, y: p.y, vx: (ax < 0 ? -1 : 1) * d * 330, r: 95, life: 4, src: p, dmg: 11, burn: m('fire'), ride: m('two') }); },
  },
  laser: {
    n: 'Sky Laser', r: 4, cd: 18, d: 'Call down an orbital laser that hunts enemies for 3 seconds.', mods: ['surge', 'reap'],
    ev: { wide: ['Solar Flare', 3, 'The beam is twice as wide and sets everything on fire.'], two: ['Binary Star', 4, 'A second laser hunts a different target.'] },
    cast(w, p, ax, ay, m) { for (let i = 0; i < (m('two') ? 2 : 1); i++) w.zone({ k: 'laser', x: p.x + (i ? -1 : 1) * (ax < 0 ? -160 : 160), y: p.y, r: m('wide') ? 84 : 42, life: 3.2, src: p, dmg: 95, n: i, burn: m('wide') }); w.fx('tstop', p.x, p.y); },
  },
  crush: {
    n: 'Big Crunch', r: 2, cd: 10, d: 'Yank every enemy near your target into one point and crush them together.', mods: ['refuel', 'fx:shock'],
    ev: { far: ['Long Arms', 2, 'Reaches half as far again and swallows enemy shots.'], twice: ['Double Crunch', 3, 'It opens up and crunches a second time.'] },
    cast(w, p, ax, ay, m) { const d = w.clearRay(p, ax, ay, 240); w.zone({ k: 'crush', x: p.x + ax * d, y: p.y + ay * d, r: m('far') ? 600 : 400, life: .8, src: p, dmg: 44, n: m('twice') ? 1 : 0, eat: m('far') }); },
  },
  toss: {
    n: 'Living Ammo', r: 2, cd: 5, d: 'Grab the nearest enemy and throw it. It wrecks whatever it hits.', mods: ['twin', 'reap'],
    ev: { boom: ['Live Grenade', 2, 'The thrown enemy explodes on impact.'], three: ['Armful', 3, 'Grab and throw up to three at once.'] },
    cast(w, p, ax, ay, m) {
      const l = w.near(p.team, p.x, p.y, 330).filter(e => !e.isP && !e.boss).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)).slice(0, m('three') ? 3 : 1);
      if (!l.length) w.shoot({ k: 'ball', x: p.x, y: p.y, vx: ax * 1700, vy: ay * 1700, r: 18, dmg: 30, ex: m('boom') ? 130 : 0, src: p, life: 1.5 });
      l.forEach((e, i) => {
        const a = Math.atan2(ay, ax) + (i ? (i === 1 ? -.24 : .24) : 0), c = Math.cos(a), s = Math.sin(a), r = p.s + e.s + 4;
        if (!w.hits(p.x + c * r, p.y + s * r, e.s)) { w.fx('tele', e.x, e.y, '#ffd166'); e.x = p.x + c * r; e.y = p.y + s * r; }
        e.vx = c * 1900; e.vy = s * 1900; e.kbT = 1.4; e.by = p; e.slamX = 3; e.tossT = 1.4; e.tossB = m('boom'); e.ramT = w.t + .5;
      });
      w.fx('sling', p.x, p.y, ax, ay, 1);
    },
  },
  spin: {
    n: 'Top Spin', r: 1, cd: 8, d: 'Spin like a top for 2.5 seconds: you hover, shred everything close and bat shots away.', mods: ['guard', 'refuel'],
    ev: { pull: ['Blender', 2, 'The spin drags enemies into the blades.'], rel: ['Shrapnel Top', 2, 'It ends by flinging twelve star shards outward.'] },
    cast(w, p, ax, ay, m) { p.spinT = 2.5; p.vy = Math.min(p.vy, -260); w.zone({ k: 'spin', x: p.x, y: p.y, r: 105, life: 2.5, src: p, dmg: 13, follow: 1, pull: m('pull'), rel: m('rel') }); },
  },
  snow: {
    n: 'Avalanche', r: 2, cd: 11, d: 'Roll out four snowballs that grow, flatten enemies and freeze them.', mods: ['echo', 'fx:spike'],
    ev: { big: ['Snow Boulder', 3, 'One gigantic snowball instead. Nothing stops it.'], nova: ['Cold Snap', 2, 'The snowballs burst in a frost nova.'] },
    cast(w, p, ax, ay, m) { const dir = ax < 0 ? -1 : 1, n = m('big') ? 1 : 4; for (let i = 0; i < n; i++) w.shoot({ k: 'snow', x: p.x, y: p.y, vx: dir * (n > 1 ? 380 + i * 130 : 560) + p.vx * .2, vy: -260 - i * 90, g: 1700, r: n > 1 ? 18 : 42, dmg: n > 1 ? 20 : 46, prc: 99, src: p, life: 4, roll: 1, frz: 1.2, nova: m('nova') ? 1 : 0 }); },
  },
  rocket: {
    n: 'Rocket Boots', r: 1, cd: 13, d: 'For 4 seconds slings are free and each one blasts the ground behind you.', mods: ['guard', 'fx:missile'],
    ev: { bomb: ['Carpet Bomber', 2, 'Every rocket sling drops two homing missiles.'], hover: ['Hover Mode', 2, 'You barely fall while the boots burn.'] },
    cast(w, p) { p.rockT = 4; p.freeT = Math.max(p.freeT, 4); w.fx('ring', p.x, p.y, 130, '#ff9a3d'); },
  },
  bumper: {
    n: 'Bumper Mode', r: 2, cd: 13, d: 'For 6 seconds you bounce off everything, faster every time, and each bounce shoves enemies back.', mods: ['guard', 'fx:star'],
    ev: { zap: ['Tesla Bumpers', 3, 'Each bounce fires chain lightning.'], disc: ['Tilt', 3, 'Each bounce spits out a ricochet disc.'] },
    cast(w, p) { p.bumpT = 6; if (hyp(p.vx, p.vy) < 600) { p.vy = -780; p.ground = false; } w.fx('ring', p.x, p.y, 160, '#ff8ad6'); },
  },
  leech: {
    n: 'Life Leech', r: 2, cd: 12, d: 'Tether the 3 nearest enemies for 3.5 seconds and drain their life into yours.', mods: ['reap', 'guard'],
    ev: { bar: ['Blood Bank', 2, 'Drained life above full becomes a barrier.'], all: ['Parasite Web', 3, 'Tethers every enemy in range and slows them.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'leech', x: p.x, y: p.y, r: 400, life: 3.5, src: p, dmg: 4.5, follow: 1, all: m('all'), bar: m('bar') }); },
  },
  shrink: {
    n: 'Shrink Ray', r: 2, cd: 8, d: 'Shrink every enemy in front of you. Tiny enemies are weak, slow and easy to flatten.', mods: ['twin', 'reap'],
    ev: { boss: ['Big Game', 3, 'Works on bosses too: it strips 10% of their health.'], pop: ['Contagious Shrinking', 3, 'A tiny enemy that dies shrinks everyone near it.'] },
    cast(w, p, ax, ay, m) {
      w.beam(p.x, p.y, ax, ay, 4, p, { w: 26 });
      for (const e of w.near(p.team, p.x, p.y, 640)) { const [a, b] = norm(e.x - p.x, e.y - p.y); if (a * ax + b * ay < .84) continue; if (e.isP) w.status(e, 'slow', 5, p); else if (e.boss) { if (m('boss')) w.hurt(e, e.maxhp * .1, null); } else w.shrink(e, p, m('pop')); }
    },
  },
  saw: {
    n: 'Runaway Saw', r: 1, cd: 7, d: 'Release a saw that races along the floor, turning at walls, for 7 seconds.', mods: ['twin', 'echo'],
    ev: { grow: ['Hungry Saw', 2, 'It grows with every enemy it cuts.'], two: ['Both Ways', 1, 'A second saw runs in the other direction.'] },
    cast(w, p, ax, ay, m) { for (const d of m('two') ? [1, -1] : [1]) w.zone({ k: 'saw', x: p.x, y: p.y, vx: (ax < 0 ? -1 : 1) * d * 540, vy: ay * 400, r: 24, life: 7, src: p, dmg: 19, grow: m('grow') }); },
  },
  mind: {
    n: 'Mind Control', r: 3, cd: 16, d: 'Take over the two nearest enemies. They fight for you for 14 seconds, then drop dead.', mods: ['reap', 'fx:heal'],
    ev: { mob: ['Mob Mentality', 3, 'Takes over five enemies at once.'], boom: ['Sleeper Agents', 2, 'Your puppets explode when they drop.'] },
    cast(w, p, ax, ay, m) {
      const l = w.near(p.team, p.x, p.y, 750).filter(e => !e.isP && !e.boss).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)).slice(0, m('mob') ? 5 : 2); if (!l.length) return false;
      for (const e of l) { e.team = p.team; e.src = p; e.ttl = 14; e.boom = m('boom'); e.pile = 0; e.lunge = 0; e.tele = 0; e.hp = e.maxhp; w.fx('tie', p.x, p.y, e.x, e.y, '#5dffa0'); w.fx('tele', e.x, e.y, '#5dffa0'); } w.foeC = null;
    },
  },
  potato: {
    n: 'Hot Potato', r: 2, cd: 7, d: 'Stick a bomb on an enemy. If it dies first, the bomb hops to the next one and gets stronger.', mods: ['twin', 'echo'],
    ev: { two: ['Double Potato', 2, 'Sticks bombs on two enemies.'], pass: ['Pass It On', 3, 'After blowing up, the bomb jumps to one more enemy.'] },
    cast(w, p, ax, ay, m) { const l = w.aimed(p, ax, ay, 850, m('two') ? 2 : 1); if (!l.length) return false; for (const e of l) { w.fx('tie', p.x, p.y, e.x, e.y, '#ff9a3d'); w.zone({ k: 'potato', x: e.x, y: e.y, r: 15, life: 2.8, src: p, dmg: 50, tgt: e, pass: m('pass') ? 1 : 0 }); } },
  },
  swing: {
    n: 'Swing Line', r: 1, cd: 6, d: 'Throw a rope and swing from it for 4 seconds, even from thin air. A sling lets go.', mods: ['twin', 'guard'],
    ev: { cut: ['Razor Wire', 2, 'The rope slices every enemy it sweeps through.'], whip: ['Whiplash', 2, 'Letting go of the rope is always an overcharged sling.'] },
    cast(w, p, ax, ay) {
      if (ay > -.3) [ax, ay] = norm(ax < 0 ? -.7 : .7, -.7); const far = w.ray(p.x, p.y, ax, ay, 640), d = far < 630 ? far : 440, v = Math.max(hyp(p.vx, p.vy) * 1.15, 700), dir = (Math.abs(p.vx) > 120 ? p.vx : ax) < 0 ? -1 : 1;
      p.rx = p.x + ax * d; p.ry = p.y + ay * d; p.rl = Math.max(110, d - 12); p.ropeT = 4; p.vx = -ay * dir * v; p.vy = Math.abs(ax) * (ax * dir > 0 ? 1 : -1) * v * .5; p.ground = false; p.slings = p.maxSlings; w.fx('tie', p.x, p.y, p.rx, p.ry, '#ffe9b8'); w.fx('spark', p.rx, p.ry, '#ffe9b8', 10);
    },
  },
  yoyo: {
    n: 'Killer Yo-Yo', r: 1, cd: 6, d: 'Flick out a heavy yo-yo that hangs in place, grinds enemies up, then snaps back.', mods: ['echo', 'reap'],
    ev: { big: ['Walk the Dog', 2, 'A giant yo-yo that drags enemies into it.'], two: ['Two-Handed', 2, 'Throws a second yo-yo behind you.'] },
    cast(w, p, ax, ay, m) { for (const s of m('two') ? [1, -1] : [1]) { const d = w.clearRay(p, ax * s, ay * s, s > 0 ? clamp(hyp(p.cx - p.x, p.cy - p.y), 180, 380) : 260); w.zone({ k: 'yoyo', x: p.x, y: p.y, tx: p.x + ax * s * d, ty: p.y + ay * s * d, x2: p.x, y2: p.y, r: m('big') ? 58 : 32, life: 2.6, src: p, dmg: 8, big: m('big') }); } },
  },
  shark: {
    n: 'Land Shark', r: 3, cd: 13, d: 'A square shark swims through the ground for 8 seconds and leaps up to bite enemies.', mods: ['reap', 'fx:frost'],
    ev: { two: ['Feeding Frenzy', 3, 'Two sharks hunt together.'], eat: ['Shared Meal', 2, 'Every bite heals you.'] },
    cast(w, p, ax, ay, m) { const y = p.y + w.ray(p.x, p.y, 0, 1, 900); for (let i = 0; i < (m('two') ? 2 : 1); i++) w.zone({ k: 'shark', x: p.x + i * 90, y, y2: y, r: 36, life: 8, src: p, dmg: 34, tk: .3 + i * .4, eat: m('eat') }); },
  },
  piano: {
    n: 'Grand Piano', r: 2, cd: 8, d: 'Drop a grand piano on the enemy you aim at. It flattens everything under it.', mods: ['twin', 'fx:shock'],
    ev: { notes: ['Swan Song', 2, 'The wreck bursts into eight homing notes.'], two: ['Duet', 3, 'A second piano drops on another enemy.'] },
    cast(w, p, ax, ay, m) { const l = w.aimed(p, ax, ay, 950, m('two') ? 2 : 1); if (!l.length) l.push({ x: p.cx, y: p.cy, none: 1 }); l.forEach((e, i) => w.after(i * .25, () => w.zone({ k: 'piano', x: e.x, y: Math.max(40, e.y - 540), y2: e.y, vy: 120, r: 56, life: 3, src: p, dmg: 64, tgt: e.none ? null : e, notes: m('notes') }))); },
  },
  bees: {
    n: 'Bee Grenade', r: 1, cd: 7, d: 'Throw a hive. It bursts into eight angry bees that hunt enemies down.', mods: ['twin', 'echo'],
    ev: { honey: ['Honey Trap', 2, 'The hive leaves a sticky puddle that holds enemies in place.'], queen: ['Queen Bee', 3, 'Fourteen bees that live twice as long.'] },
    cast(w, p, ax, ay, m) { w.shoot({ k: 'hive', x: p.x, y: p.y, vx: ax * 1050, vy: ay * 1050 - 160, g: 1300, r: 15, dmg: 14, src: p, life: 3, bees: m('queen') ? 14 : 8, queen: m('queen'), honey: m('honey') }); },
  },
  smoke: {
    n: 'Smoke Bomb', r: 1, cd: 10, d: 'Vanish in a cloud for 5 seconds. Enemies cannot find you inside it, and rams from the smoke deal triple damage.', mods: ['refuel', 'surge'],
    ev: { gas: ['Mustard Gas', 2, 'The smoke eats away at enemies inside.'], cloak: ['Walking Cloud', 3, 'The cloud follows you.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'smoke', x: p.x, y: p.y, r: m('cloak') ? 170 : 225, life: 5, src: p, dmg: 6, gas: m('gas'), blue: m('gas') ? 1 : 0, follow: m('cloak') ? 1 : 0 }); w.fx('ring', p.x, p.y, 200, '#d9d2f0'); },
  },
  breath: {
    n: 'Dragon Breath', r: 2, cd: 9, d: 'Breathe a cone of fire wherever you aim for 2.5 seconds.', mods: ['guard', 'reap'],
    ev: { ice: ['Frost Dragon', 3, 'You breathe a blizzard that freezes enemies solid.'], long: ['Elder Dragon', 3, 'Reaches almost twice as far and burns up enemy shots.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'breath', x: p.x, y: p.y, a: Math.atan2(ay, ax), r: m('long') ? 520 : 300, life: 2.5, src: p, dmg: 7, follow: 1, blue: m('ice') ? 1 : 0, eat: m('long') }); },
  },
  jelly: {
    n: 'Jelly Cube', r: 1, cd: 9, d: 'Drop a giant jelly cube. You bounce off it with every sling refilled. Enemies get stuck inside.', mods: ['surge', 'twin'],
    ev: { sour: ['Sour Jelly', 2, 'The jelly dissolves whoever is stuck in it.'], split: ['Jelly Babies', 2, 'It splits into three small cubes when it melts.'] },
    cast(w, p, ax, ay, m) { const d = w.clearRay(p, ax, ay, 150); w.zone({ k: 'jelly', x: p.x + ax * d, y: p.y + ay * d, r: 66, life: 9, src: p, dmg: m('sour') ? 34 : 9, split: m('split'), blue: m('sour') ? 1 : 0 }); p.jelT = .35; },
  },
  slots: {
    n: 'Random Rumble', r: 3, cd: 9, d: 'Three random powers go off at once. Two of the same hit harder. Three of the same hit hardest and drop power-ups.', mods: ['echo', 'reap'],
    ev: { reel: ['Extra Random', 3, 'One more random power every time.'], house: ['Random Gift', 3, 'Always drops a random power-up too.'] },
    cast(w, p, ax, ay, m) {
      const L = ['blast', 'missile', 'gold', 'frost', 'heal', 'meteor'], n = m('reel') ? 4 : 3, l = Array.from({ length: n }, () => randi(0, 5)); w.zone({ k: 'slots', x: p.x, y: p.y, r: n, life: 1.7, src: p, follow: 1, n: l.reduce((a, v) => a * 6 + v, 0) });
      w.after(.8, () => { if (p.dead) return; for (const i of new Set(l)) { const c = l.filter(v => v === i).length; EFFECTS[L[i]].f(w, p, p.x, p.y, ax, ay, [0, .9, 1.7, 3, 4][c], c > 1); if (c > 2) { w.fx('text', p.x, p.y - 80, 'Triple!', '#ffd166'); w.dropPick(p.x - 40, p.y - 40); w.dropPick(p.x + 40, p.y - 40); } } if (m('house')) w.dropPick(p.x, p.y - 50); });
    },
  },
  cannon: {
    n: 'Human Cannonball', r: 2, cd: 7, d: 'Fire yourself in a dead straight line, untouchable, and explode on the first thing you hit.', mods: ['refuel', 'surge'],
    ev: { again: ['Encore', 3, 'After each hit you fire yourself at the next enemy, up to three more times.'], big: ['Big Bang Theory', 3, 'The explosion is half as wide again and much stronger.'] },
    cast(w, p, ax, ay, m) { p.cannT = .9; p.cannN = m('again') ? 3 : 0; p.cannB = m('big'); p.cvx = p.vx = ax * 1650; p.cvy = p.vy = ay * 1650; p.ground = false; p.ropeT = p.dashT = p.slamT = 0; p.inv = Math.max(p.inv, 1); w.fx('boom', p.x, p.y, 90, '#ffd166'); },
  },
  polar: {
    n: 'Polarity', r: 2, cd: 9, d: 'Magnetise every enemy near you. They pair up and slam into each other.', mods: ['reap', 'fx:chain'],
    ev: { boom: ['Critical Mass', 3, 'Each pair explodes when it meets.'], stick: ['Stuck Together', 2, 'The pairs stay stunned for 3 seconds.'] },
    cast(w, p, ax, ay, m) {
      const l = w.near(p.team, p.x, p.y, 950).filter(e => !e.isP && !e.boss).slice(0, 16); if (!l.length) return false; w.fx('ring', p.x, p.y, 300, '#6fb7ff');
      while (l.length > 1) { const a = l.shift(); let j = 0; l.forEach((q, i) => { if (hyp(q.x - a.x, q.y - a.y) < hyp(l[j].x - a.x, l[j].y - a.y)) j = i; }); w.zone({ k: 'polar', x: a.x, y: a.y, r: 20, life: 1.5, src: p, dmg: 36, e1: a, e2: l.splice(j, 1)[0], boom: m('boom'), stick: m('stick') }); }
      if (l.length) { w.hurt(l[0], 24, p); w.kb(l[0], ...norm(p.x - l[0].x, p.y - l[0].y), 1100, p); }
    },
  },
  plant: {
    n: 'Man-Eater', r: 2, cd: 11, d: 'Plant a hungry flower that bites enemies for 14 seconds and grows with every meal.', mods: ['twin', 'fx:acid'],
    ev: { spit: ['Spitting Bloom', 2, 'It spits acid at enemies it cannot reach.'], seed: ['Perennial', 2, 'When it wilts, three seedlings sprout.'] },
    cast(w, p, ax, ay, m) { const d = w.clearRay(p, ax, ay, 90); w.zone({ k: 'plant', x: p.x + ax * d, y: p.y + ay * d, r: 26, life: 14, src: p, dmg: 32, fall: 1, spit: m('spit'), seed: m('seed') }); },
  },
  ufo: {
    n: 'Abduction', r: 3, cd: 14, d: 'Call a UFO for 7 seconds. It beams enemies up and drops them from great height.', mods: ['reap', 'guard'],
    ev: { big: ['Mothership', 3, 'A beam twice as wide.'], probe: ['Souvenirs', 3, 'Dropped enemies often lose a power-up.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'ufo', x: p.x, y: p.y - 240, r: m('big') ? 130 : 66, life: 7, src: p, dmg: 7, probe: m('probe') }); },
  },
  disco: {
    n: 'Disco Ball', r: 3, cd: 14, d: 'Hang up a disco ball. For 6 seconds enemies can only dance, and every beat hurts them.', mods: ['refuel', 'fx:star'],
    ev: { beam: ['Light Show', 3, 'Every beat, lasers hit the three nearest dancers.'], finale: ['Drop the Bass', 3, 'The last beat is an enormous explosion.'] },
    cast(w, p, ax, ay, m) { w.zone({ k: 'disco', x: p.x, y: p.y - w.clearRay(p, 0, -1, 110), r: 340, life: 6, src: p, dmg: 6, beam: m('beam'), fin: m('finale') }); },
  },
  pinata: {
    n: 'Piñata', r: 2, cd: 9, d: 'Turn an enemy into a helpless piñata. Every hit knocks out coins, and breaking it drops a power-up.', mods: ['twin', 'reap'],
    ev: { candy: ['Candy Bomb', 2, 'It bursts into a storm of coins.'], party: ['Birthday Party', 3, 'Turns three enemies at once.'] },
    cast(w, p, ax, ay, m) { const l = w.aimed(p, ax, ay, 750, m('party') ? 3 : 1); if (!l.length) return false; for (const e of l) { w.fx('tele', e.x, e.y, '#ff8ad6'); w.fx('tie', p.x, p.y, e.x, e.y, '#ff8ad6'); w.status(e, 'stun', 6, p); if (!e.isP) { e.pin = 1; e.pinC = m('candy'); } } },
  },
  overtime: {
    n: 'Double Time', r: 2, cd: 15, d: 'For 8 seconds every kill takes 10 seconds off your next upgrade instead of 5.', mods: ['surge', 'fx:shock'],
    ev: { cash: ['Time Is Money', 3, 'Casting it takes 5 seconds off right away.'], rush: ['Rush Hour', 2, 'Your slings are free while it lasts.'] },
    cast(w, p, ax, ay, m) { p.dblT = 8; if (m('cash')) w.cut += 5; if (m('rush')) p.freeT = Math.max(p.freeT, 8); w.fx('ring', p.x, p.y, 170, '#ffd166'); w.fx('text', p.x, p.y - 60, 'Double time', '#ffd166'); },
  },
  sword: {
    n: "Giant's Sword", r: 2, cd: 5, d: 'Swing a sword four times your size. It cuts everything around you and bats shots back.', mods: ['refuel', 'reap'],
    ev: { back: ['Backswing', 2, 'It swings straight back the other way.'], wave: ['Sword Wave', 3, 'Each swing throws a cutting wave across the map.'] },
    cast(w, p, ax, ay, m) {
      const go = dir => { if (p.dead) return; const [x, y] = w.aimDir(p); w.zone({ k: 'sword', x: p.x, y: p.y, a0: Math.atan2(y, x), a: Math.atan2(y, x) - 2.1 * dir, dir, r: 245, life: .36, src: p, dmg: 44, follow: 1, h: [] }); w.fx('swing', p.x, p.y, x < 0 ? -1 : 1); if (m('wave')) w.shoot({ k: 'crescent', x: p.x, y: p.y, vx: x * 1150, vy: y * 1150, r: 36, dmg: 26, prc: 99, ghost: 1, src: p, life: .9 }); };
      go(ax < 0 ? -1 : 1); if (m('back')) w.after(.42, () => go(ax < 0 ? 1 : -1));
    },
  },
  mole: {
    n: 'Mole Hole', r: 2, cd: 8, d: 'Dig in, then burst out of the ground under the nearest enemy and launch everyone there.', mods: ['guard', 'refuel'],
    ev: { three: ['Whack-a-Mole', 3, 'You pop up three times under different enemies.'], sink: ['Sinkhole', 2, 'The hole you leave behind sucks enemies in.'] },
    cast(w, p, ax, ay, m) {
      let last = null; const dig = k => {
        p.digT = .5; p.ropeT = p.cannT = 0; p.inv = Math.max(p.inv, 1); w.fx('break', p.x, p.y + p.s); if (m('sink')) w.zone({ k: 'hole', x: p.x, y: p.y, r: 210, life: 1.3, src: p, dmg: 11 });
        w.after(.42, () => {
          if (p.dead) return; const ox = p.x, oy = p.y, t = w.nearest(p.team, p.x, p.y, 1200, last); last = t; if (t) { p.x = t.x; p.y = t.y; for (let q = 0; q < 6 && w.hits(p.x, p.y, p.s); q++) p.y -= 8; if (w.hits(p.x, p.y, p.s)) { p.x = ox; p.y = oy; } } else { const d = w.clearRay(p, ax, ay, 420); p.x += ax * d; p.y += ay * d; }
          p.digT = 0; w.blast(p.x, p.y + 10, 190, 36, p, { c: '#d8b48a' }); w.fx('break', p.x, p.y + p.s); for (const e of w.near(p.team, p.x, p.y, 190)) if (!e.isP && !e.boss) { e.vy = -1250 / Math.sqrt(e.m); e.kbT = 1.2; e.slamX = 2; e.by = p; } p.vx = 0; p.vy = -720; p.slings = p.maxSlings;
          if (k > 1) w.after(.2, () => { if (!p.dead) dig(k - 1); });
        });
      }; dig(m('three') ? 3 : 1);
    },
  },
};

// ---- Core upgrades: [id, name, rarity, category, description, required ids]
const CORE = [
  ['third', 'Third Sling', 3, 'sling', 'You can sling a third time before touching ground.'],
  ['dash', 'Dash Protocol', 2, 'sling', 'Your last air sling becomes an instant straight dash that ignores gravity.', ['third']],
  ['dashfire', 'Afterburner', 2, 'sling', 'Your dash leaves a line of fire hanging in the air.', ['dash']],
  ['dashphase', 'Phantom Dash', 3, 'sling', 'Nothing can hurt you while you dash.', ['dash']],
  ['dashreset', 'Razor Reset', 3, 'sling', 'Hitting an enemy with your dash gives the dash back.', ['dash']],
  ['dashwall', 'Phase Through', 4, 'sling', 'Your dash passes straight through walls.', ['dashphase']],
  ['fourth', 'Fourth Sling', 4, 'sling', 'One more. A fourth sling in the air.', ['third']],
  ['dash2', 'Double Dash', 3, 'sling', 'Your last two air slings are both dashes.', ['dash', 'fourth']],
  ['perpetual', 'Perpetual Motion', 5, 'sling', 'Kills refill every sling, and slings cost nothing for 3 seconds after.', ['fourth']],
  ['feather', 'Featherflick', 1, 'sling', 'Weak slings (under 35% power) are free.'],
  ['recoil', 'Recoil', 2, 'sling', 'Every sling fires a shotgun blast out behind you.'],
  ['recoil2', 'Double Barrel', 3, 'sling', 'The recoil blast has twice the pellets. They pierce and ignite.', ['recoil']],
  ['moon', 'Moon Boots', 1, 'sling', 'Gravity pulls you barely more than half as hard.'],
  ['anvil', 'Anvil Drop', 2, 'sling', 'Slinging downward turns you into an anvil: far faster, with a shockwave on landing.'],
  ['anvil2', 'Tectonic Anvil', 3, 'sling', 'The anvil shockwave bounces every grounded enemy nearby into the ceiling.', ['anvil']],
  ['sonic', 'Slipstream', 2, 'sling', 'While supersonic you leave a slicing trail behind you.'],
  ['sonic2', 'Sonic Boom', 3, 'sling', 'Breaking the sound barrier sets off a huge boom.', ['sonic']],
  ['after', 'Afterimage', 2, 'sling', 'Half a second after each sling, your afterimage flies the same path and rams enemies.'],
  ['after2', 'Unstable Image', 3, 'sling', 'Afterimages explode at the end of their flight.', ['after']],
  ['entangled', 'Entangled Square', 5, 'sling', 'A second you exists from now on. It copies every sling and rams on its own.'],

  ['rubber', 'Rubber Soul', 1, 'wall', 'Wall bounces speed you up instead of slowing you down.'],
  ['pinball', 'Pinball', 2, 'wall', 'Each wall bounce in a row adds 15% damage until you land.', ['rubber']],
  ['multiball', 'Multiball', 3, 'wall', 'Every fifth bounce in a row launches three ricochet discs.', ['pinball']],
  ['bank', 'Bank Shot', 2, 'wall', 'Bounces curve you toward the nearest enemy.', ['rubber']],
  ['gecko', 'Gecko Grip', 0, 'wall', 'Charge while touching a wall and you hang there without draining focus.'],
  ['castle', 'Bouncy Castle', 2, 'wall', 'Floors bounce you as well, and those bounces count as wall bounces.'],
  ['skim', 'Skipping Stone', 1, 'wall', 'You skip off water, lava and acid unharmed once every 2 seconds.'],
  ['skim2', 'Splash Damage', 2, 'wall', 'Skipping throws liquid shrapnel at nearby enemies.', ['skim']],
  ['demo', 'Demolition Square', 2, 'wall', 'Fast hits shatter crumbling blocks into shrapnel, and you fly straight through.'],
  ['wallmine', 'Parting Gift', 2, 'wall', 'Every wall bounce plants a sticky mine.'],
  ['corner', 'Corner Pocket', 4, 'wall', 'Bounce twice within half a second: 2 seconds untouchable, next sling overcharged.'],

  ['quick', 'Quickdraw', 1, 'charge', 'You overcharge twice as fast.'],
  ['hyper', 'Hypercharge', 3, 'charge', 'Keep holding for a third stage: a sling so fast it leaves explosions behind.', ['quick']],
  ['bullet', 'Bullet Time', 2, 'charge', 'Charging slows you even more, and focus lasts twice as long.'],
  ['zen', 'Zen', 2, 'charge', 'You heal while charging in slow motion.', ['bullet']],
  ['eagle', 'Eagle Eye', 1, 'charge', 'See your full path including bounces. Slings bend slightly toward enemies.'],
  ['coil', 'Static Coil', 2, 'charge', 'While you charge, enemy shots close to you fizzle and refund focus.'],
  ['inhale', 'Inhale', 2, 'charge', 'Charging pulls enemies and power-ups toward you.'],
  ['inhale2', 'Exhale', 3, 'charge', 'Releasing blasts everything you pulled in the opposite way.', ['inhale']],
  ['overflow', 'Overflow', 4, 'charge', 'Overcharged slings are free.'],

  ['ram', 'Battering Ram', 2, 'impact', 'The faster you fly, the harder you hit: up to double damage.'],
  ['bowling', 'Bowling', 1, 'impact', 'Enemies you knock away damage every enemy they crash into.'],
  ['bowling2', 'Strike!', 2, 'impact', 'Knocked enemies explode when they hit a wall or another enemy.', ['bowling']],
  ['exec', 'Finisher', 2, 'impact', 'Ramming anything below 30% health destroys it outright.'],
  ['drill', 'Drillhead', 2, 'impact', 'You fly straight through enemies without losing speed.'],
  ['upper', 'Uppercut', 1, 'impact', 'Ramming from below sends enemies sky-high for triple fall damage.'],
  ['stomp', 'Stomp', 1, 'impact', 'Landing on an enemy deals double damage and launches you back up.'],
  ['stomp2', 'Head Hopper', 3, 'impact', 'Every stomp in a row without landing doubles again.', ['stomp']],
  ['crit', 'Lucky Corner', 2, 'impact', 'One hit in five deals triple damage.'],
  ['jackpot', 'Jackpot', 3, 'impact', 'Critical hits can knock a power-up out of the enemy.', ['crit']],
  ['chill', 'Cold Shoulder', 2, 'impact', 'Ramming an enemy freezes it.'],
  ['shatter', 'Ice Breaker', 3, 'impact', 'Ramming a frozen enemy triples the damage and sprays ice shards.', ['chill']],
  ['volt', 'Static Charge', 2, 'impact', 'Flying builds up charge. Your next hit releases it as chain lightning.'],
  ['volt2', 'Ball Lightning', 3, 'impact', 'A full charge also leaves a thundercloud.', ['volt']],

  ['molten', 'Molten Core', 2, 'element', 'While supersonic you ignite enemies and lava cannot hurt you.'],
  ['lavaborn', 'Lava Born', 3, 'element', 'Lava heals you and overcharges your next sling.', ['molten']],
  ['acidblood', 'Acid Blood', 2, 'element', 'Acid cannot hurt you, and your rams melt enemies.'],
  ['acid2', 'Caustic Wake', 3, 'element', 'You drip acid wherever you fly fast.', ['acidblood']],
  ['hydro', 'Hydro Engine', 1, 'element', 'Leaving water refills your slings and makes the next one overcharged.'],

  ['quickguard', 'Quick Guard', 2, 'shield', 'Shield cooldown drops from 5 seconds to 3.5.'],
  ['mirrorsh', 'Mirror Shield', 1, 'shield', 'Your shield sends shots back at whoever fired them, at double damage.'],
  ['prism', 'Prism', 3, 'shield', 'Reflected shots split into five.', ['mirrorsh']],
  ['thorn', 'Thorn Shield', 1, 'shield', 'Enemies that touch your shield take heavy damage.'],
  ['parry', 'Perfect Parry', 3, 'shield', 'Block within a quarter second of raising the shield and it is ready again.'],
  ['slingguard', 'Sling Guard', 2, 'shield', 'Overcharged slings shield you at the start of the flight.'],
  ['autoaegis', 'Guardian Angel', 4, 'shield', 'Your shield raises itself when a hit would kill you. Recharges in 25 seconds.'],
  ['twinsh', 'Twin Shield', 3, 'shield', 'Your shield holds two charges.'],
  ['bash', 'Shield Bash', 2, 'shield', 'Raising your shield also launches you toward your cursor.'],
  ['bash2', 'Battering Shield', 3, 'shield', 'A shield bash sends a shockwave ahead of you.', ['bash']],
  ['absorb', 'Absorb', 1, 'shield', 'Every danger your shield bounces heals you by 10.'],

  ['phoenix', 'Phoenix', 4, 'heart', 'The first time you die, you explode and come back.'],
  ['rebirth', 'Eternal Flame', 5, 'heart', 'Every 25 kills relight your Phoenix.', ['phoenix']],
  ['vamp', 'Vampire Square', 2, 'heart', 'Ram kills heal you.'],
  ['frenzy', 'Blood Frenzy', 3, 'heart', 'Healing past full becomes a barrier, and kills speed up your cooldowns.', ['vamp']],
  ['glass', 'Glass Cannon', 3, 'heart', 'Half your health, double your damage.'],
  ['tiny', 'Pocket Square', 1, 'heart', 'You are 30% smaller and sling 12% faster.'],
  ['berserk', 'Berserker', 2, 'heart', 'The lower your health, the more damage you deal, up to double.'],
  ['adrenaline', 'Adrenaline', 2, 'heart', 'Taking a hit gives you 2 seconds of free slings.'],
  ['colossus', 'Big Square', 3, 'heart', 'Double health, 25% bigger, and you shove enemies just by touching them.'],
  ['souls', 'Soul Harvest', 2, 'heart', 'Kills leave a soul. Ten souls go off as a nova.'],
  ['souls2', 'Soul Guard', 3, 'heart', 'Collected souls orbit you and burn enemies.', ['souls']],

  ['magnet', 'Magnetism', 1, 'gear', 'Power-ups fly to you and last twice as long.'],
  ['alchemy', 'Alchemy', 2, 'gear', 'Every power-up also gives you a second random one.', ['magnet']],
  ['rift', 'Riftwalker', 1, 'gear', 'You leave portals at supersonic speed and untouchable for a second.'],
  ['padm', 'Pad Master', 1, 'gear', 'Jump pads throw you further, refill your slings and shock nearby enemies.'],
  ['trapm', 'Trap Master', 1, 'gear', 'Traps and hazards hurt enemies four times as much.'],
  ['trapm2', 'Turncoat Traps', 2, 'gear', 'Every 8 seconds the first trap that hits you explodes instead of hurting you.', ['trapm']],
  ['overclock', 'Overclock', 2, 'gear', 'All your abilities recharge 40% faster.'],
  ['overclock2', 'Overload', 3, 'gear', 'Using an ability gives you a sling and a burst of lightning.', ['overclock']],
  ['fortune', "Fortune's Favour", 4, 'gear', 'From now on you choose from 7 upgrades, with better odds of rare ones.'],

  ['airbrake', 'Air Brake', 1, 'sling', 'Start charging in mid-air and you stop dead, once per flight.'],
  ['slide', 'Power Slide', 1, 'sling', 'Fast landings turn into a slide that keeps your speed and knocks enemies over.'],
  ['momentum', 'Momentum Bank', 2, 'sling', 'A third of the speed you already have is added to your next sling.'],
  ['momentum2', 'Compound Interest', 4, 'sling', 'Each sling in the same direction as the last is 15% faster, up to 60%.', ['momentum']],
  ['lastcall', 'Last Call', 3, 'sling', 'Your last sling in the air always comes out overcharged.'],
  ['split', 'Split Personality', 3, 'sling', 'Overcharged slings send two ghost copies of you flying off to the sides.'],
  ['wallkick', 'Wall Kick', 1, 'wall', 'Slings are free for a third of a second after a wall bounce.'],
  ['wallquake', 'Wallquake', 2, 'wall', 'Hard wall bounces send out a tremor that stuns enemies.'],
  ['spikeproof', 'Thick Skin', 2, 'wall', 'Spikes no longer hurt you. They bounce you like a wall.'],
  ['spikethief', 'Spike Thief', 3, 'wall', 'Bouncing off spikes rips some loose and fires them at enemies.', ['spikeproof']],
  ['pressure', 'Pressure Cooker', 2, 'charge', 'The longer you charge, the bigger the explosion when you let go.'],
  ['lockon', 'Lock-On', 3, 'charge', 'Overcharged slings lock on to the enemy you aim near and curve into it.'],
  ['patience', 'Patience', 1, 'charge', 'Charging on the ground builds a barrier of up to 40.'],
  ['cleave', 'Cleave', 1, 'impact', 'Rams also hit every enemy standing next to your target.'],
  ['bounty', 'Bounty Hunter', 2, 'impact', 'Every 8 seconds an enemy is marked. It takes extra damage and always drops a power-up.'],
  ['bounty2', 'Most Wanted', 3, 'impact', 'Destroying a marked enemy resets all your abilities and heals you.', ['bounty']],
  ['skewer', 'Skewer', 3, 'impact', 'Overcharged rams pin the enemy to you, then crush it on the next thing you hit.'],
  ['crescendo', 'Crescendo', 2, 'impact', 'Every kill in your combo adds 4% damage, up to double.'],
  ['finale', 'Grand Finale', 3, 'impact', 'Every 12th kill of a combo sets off a gigantic explosion.', ['crescendo']],
  ['slayer', 'Giant Slayer', 2, 'impact', 'Double damage to brutes, knights and bosses.'],
  ['bones', 'Bone Collector', 2, 'impact', 'Destroyed skeletons give you bones, up to six. Your next sling throws them all.'],
  ['infect', 'Patient Zero', 3, 'impact', 'One in four zombies you destroy gets back up and fights for you.'],
  ['snowangel', 'Snow Angel', 2, 'element', 'Hard landings freeze every enemy standing close to you.'],
  ['cannonball', 'Cannonball', 1, 'element', 'Plunging into any liquid throws up a wave that smashes enemies nearby.'],
  ['lastgasp', 'Shield Burst', 2, 'shield', 'When your shield runs out it explodes.'],
  ['slipshield', 'Slipshield', 1, 'shield', 'Raising your shield refills all your slings.'],
  ['reactive', 'Reactive Armour', 2, 'shield', 'Every 12 seconds, the next hit is ignored completely.'],
  ['secondwind', 'Second Wind', 1, 'heart', 'After 5 seconds without being hurt you heal more than three times as fast.'],
  ['reroll', 'Loaded Dice', 2, 'gear', 'Once per choice you can swap all the cards for new ones.'],
  ['twofer', 'Two for One', 5, 'gear', 'Every second choice also gives you one of the cards you left behind.'],

  // Fusions: two upgrades you own combine into something new
  ['frostfire', 'Frostfire', 3, 'fusion', 'Burning a frozen enemy makes it burst in scalding steam.', ['chill', 'molten']],
  ['thunderwall', 'Thunderwall', 3, 'fusion', 'Every wall bounce fully charges your static.', ['rubber', 'volt']],
  ['juggler', 'Juggler', 3, 'fusion', 'Ramming an enemy that is in the air deals double damage and refills every sling.', ['upper', 'stomp']],
  ['poltergeist', 'Poltergeist', 3, 'fusion', 'In Ghost Form your rams still land, at triple damage.', ['a:ghost', 'drill']],
  ['faraday', 'Faraday Cage', 3, 'fusion', 'Raising your shield lets off a huge burst of chain lightning.', ['volt', 'thorn']],
  ['icecomet', 'Ice Comet', 4, 'fusion', 'As a comet you freeze every enemy you pass.', ['a:comet', 'chill']],
  ['hitrun', 'Hit and Run', 4, 'fusion', 'Every enemy you dash through explodes a moment later.', ['dash', 'bowling2']],
  ['bloodmoon', 'Blood Moon', 3, 'fusion', 'Below half health, every ram heals you.', ['vamp', 'berserk']],
  ['boomstick', 'Boomstick', 3, 'fusion', 'Overcharged slings fire the recoil blast in every direction.', ['recoil', 'quick']],
  ['minelayer', 'Minelayers', 3, 'fusion', 'Your drones drop sticky mines as they fly.', ['a:drones', 'wallmine']],
  ['horizon', 'Event Horizon', 4, 'fusion', 'Anvil landings tear open a black hole.', ['anvil', 'inhale']],
  ['skipshot', 'Meteor Skip', 3, 'fusion', 'Skipping off a liquid calls down two meteors.', ['skim', 'molten']],
  ['ballet', 'Bullet Ballet', 4, 'fusion', 'Shots that fizzle while you charge are fired back when you let go.', ['bullet', 'coil']],
  ['wrecker', 'Wrecking Crew', 4, 'fusion', 'Rams never slow you down, and hard bounces shake the whole room.', ['colossus', 'ram']],
  ['pocket', 'Pocket Rocket', 3, 'fusion', 'You go supersonic much sooner, and supersonic rams deal 40% more.', ['tiny', 'sonic']],
  ['firebird', 'Firebird', 5, 'fusion', 'When Phoenix brings you back, you fly as a comet for 5 seconds.', ['phoenix', 'dashfire']],
  ['goldparry', 'Golden Parry', 3, 'fusion', 'A perfect parry always knocks loose a power-up and turns nearby enemies to gold.', ['parry', 'crit']],
  ['reactor', 'Chain Reactor', 4, 'fusion', 'Using one ability takes 3 seconds off the others.', ['overclock2', 'frenzy']],
  ['absolute', 'Absolute Zero', 4, 'fusion', 'Reaching a full overcharge freezes everything around you.', ['shatter', 'quick']],
  ['exposure', 'Triple Exposure', 4, 'fusion', 'Every sling leaves three afterimages instead of one.', ['after', 'third']],
];

// ---- Build the full list ----------------------------------------------------------------
const UPS = [], UP = {};
function addUp(u) { u.i = UPS.length; UPS.push(u); UP[u.id] = u; }
for (const [id, n, r, cat, d, req] of CORE) addUp({ id, n, r, kind: 'core', icon: cat, d, req: req || [], tag: { sling: 'Sling', wall: 'Bounce', charge: 'Charge', impact: 'Impact', element: 'Element', shield: 'Shield', heart: 'Body', gear: 'Gear', fusion: 'Fusion' }[cat], need: { rift: 'portal', padm: 'pad', skim: 'liquid', skim2: 'liquid', hydro: 'liquid', cannonball: 'liquid', skipshot: 'liquid' }[id] });
Object.assign(ABIL, ARSENAL);
for (const id in ABIL) {
  const a = ABIL[id];
  addUp({ id: 'a:' + id, n: a.n, r: a.r, kind: 'active', icon: id, d: a.d, req: [], tag: `Ability, ${a.cd}s`, ab: id });
  for (const k in a.ev) addUp({ id: `a:${id}:${k}`, n: a.ev[k][0], r: a.ev[k][1], kind: 'evo', icon: id, d: a.ev[k][2], req: ['a:' + id], tag: 'Evolves ' + a.n, ab: id });
  for (const k of a.mods) {
    const fx = k.startsWith('fx:') && EFFECTS[k.slice(3)];
    const m = fx ? [fx.n, `Casting it will also ${fx.d}.`, 2] : MODS[k];
    addUp({ id: `a:${id}:${k}`, n: `${m[0]} ${a.n}`, r: m[2], kind: 'evo', icon: id, d: m[1], req: ['a:' + id], tag: 'Evolves ' + a.n, ab: id });
  }
}
for (const t in TRIGGERS) for (const e in EFFECTS) {
  const tr = TRIGGERS[t], ef = EFFECTS[e], r = clamp(Math.round((tr.r + ef.r) * .75), 0, 4);
  addUp({ id: `r:${t}:${e}`, n: `${tr.n} ${ef.n}`, r, kind: 'react', icon: e, d: `${tr.d}, ${ef.d}.`, req: [], tag: 'Reaction', need: tr.need, tr: t, ef: e });
}
for (const t in TRIGGERS) for (const e in EFFECTS) {
  const tr = TRIGGERS[t], ef = EFFECTS[e], b = UP[`r:${t}:${e}`];
  addUp({ id: `r:${t}:${e}:evo`, n: `${tr.n} ${ef.en}`, r: Math.min(5, b.r + 1), kind: 'evo', icon: e, d: `${b.n} evolves: ${ef.ed}.`, req: [b.id], tag: 'Evolves ' + b.n, need: tr.need, tr: t, ef: e });
}

// ---- Offers and applying ---------------------------------------------------------------
function canTake(p, u, feat) {
  if (p.up[u.id]) return false;
  if (u.need === 'ability' ? !p.abil.length : u.need && feat && !feat[u.need]) return false;
  if (u.kind === 'active' && p.abil.length >= 3) return false;
  return u.req.every(r => p.up[r]);
}
function makeOffers(p, feat, minutes = 1) {
  const n = p.up.fortune ? 7 : 5, luck = (p.up.fortune ? .5 : 0) + Math.min(.5, minutes * .05), out = [];
  const pool = UPS.filter(u => canTake(p, u, feat));
  const isEvo = u => u.kind === 'evo' || (u.kind === 'core' && u.req.length);
  const groups = { evo: pool.filter(isEvo), active: pool.filter(u => u.kind === 'active'), core: pool.filter(u => u.kind === 'core' && !u.req.length), react: pool.filter(u => u.kind === 'react') };
  const w = { evo: 34, active: p.abil.length ? 14 : 26, core: 24, react: 26 };
  for (let guard = 0; out.length < n && guard < 300; guard++) {
    const ks = Object.keys(groups).filter(k => groups[k].length);
    if (!ks.length) break;
    let x = rand(ks.reduce((s, k) => s + w[k], 0)), k = ks[0];
    for (const q of ks) if ((x -= w[q]) <= 0) { k = q; break; }
    const g = groups[k], wt = u => u.icon === 'fusion' ? 60 : RAR[u.r].w * (1 + luck * u.r); // both parents are hard to get, so a fusion shows up soon after
    let y = rand(g.reduce((s, u) => s + wt(u), 0)), u = g[0];
    for (const q of g) if ((y -= wt(q)) <= 0) { u = q; break; }
    if (out.includes(u) || out.some(o => o.icon === u.icon && o.kind === u.kind && u.kind !== 'core')) continue;
    out.push(u);
  }
  return out.map(u => u.id);
}
function giveUpgrade(w, p, id) {
  const u = UP[id];
  if (!u || p.up[id]) return;
  p.up[id] = 1; p.upList.push(id); p.upVer++;
  if (u.kind === 'active') p.abil.push({ id: u.ab, cd: 0, n: 1 });
  if (u.tr) {
    const list = p.react[u.tr] || (p.react[u.tr] = []), r = list.find(q => q.ef === u.ef);
    if (r) r.evo = true; else list.push({ ef: u.ef, evo: false, next: 0 });
  }
  if (id.endsWith(':twin')) { const a = p.abil.find(q => q.id === u.ab); if (a) { a.n = 2; a.cd = 0; } }
  if (id === 'phoenix') p.phoenix = 1;
  if (id === 'twinsh') p.shN = 2;
  const old = p.maxhp;
  w.recalc(p);
  if (p.maxhp > old) p.hp += p.maxhp - old;
  p.hp = Math.min(p.hp, p.maxhp);
}
