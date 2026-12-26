'use strict';
// Tile codes
const E = 0, SOLID = 1, ICE = 2, CRUMBLE = 3, PLAT = 4, WATER = 5, LAVA = 6, ACID = 7,
  SPU = 8, SPD = 9, SPR = 10, SPL = 11, TICE = 12, RUBBER = 13;
const SOLIDS = new Set([SOLID, ICE, CRUMBLE, TICE, RUBBER]);
const isSolid = t => SOLIDS.has(t);
const isLiquid = t => t === WATER || t === LAVA || t === ACID;
const isSpike = t => t >= SPU && t <= SPL;

// Themes: sky = gradient stops, tile = [top, bottom], rim = lit edge, far/near = silhouettes
const THEMES = {
  neon: { sky: ['#1b0b3a', '#4a1766', '#c2377a', '#ff9a62'], tile: ['#3b2a6b', '#170f38'], rim: '#ff7ad1', far: '#6a2b7d', near: '#2c1150', sil: 'city', weather: 'dust', dust: '#ffb3e6' },
  peak: { sky: ['#0d2149', '#2b62a8', '#8cc4ea', '#f7e6ef'], tile: ['#5f86b8', '#1f3764'], rim: '#ffffff', far: '#7fa9d6', near: '#3d6299', sil: 'mountain', weather: 'snow', snow: 1, dust: '#ffffff' },
  magma: { sky: ['#180509', '#4b0e12', '#a72a12', '#ff8a2b'], tile: ['#5b3038', '#1c0b12'], rim: '#ffa24d', far: '#6b1a18', near: '#2a090d', sil: 'mountain', weather: 'ember', dust: '#ff9a3d' },
  toxic: { sky: ['#06201f', '#0d4a3f', '#2f8f4e', '#cbe86b'], tile: ['#3f5a5c', '#10201f'], rim: '#c8ff5e', far: '#1c6650', near: '#0a2f2b', sil: 'factory', weather: 'dust', dust: '#c8ff5e' },
  temple: { sky: ['#062a4a', '#0a5f86', '#26a9a5', '#d8f2b8'], tile: ['#4d8a86', '#12374a'], rim: '#c9ffe1', far: '#258790', near: '#0b4560', sil: 'pillars', weather: 'dust', grass: '#57c98a', dust: '#d6fff0' },
  glacier: { sky: ['#04122e', '#0c3a6b', '#1f86b5', '#a5f0ec'], tile: ['#4aa3cc', '#103a68'], rim: '#e4fdff', far: '#1b6a9b', near: '#0a3560', sil: 'crystal', weather: 'snow', snow: 1, dust: '#c9f6ff' },
  grave: { sky: ['#0d0f2b', '#2a2458', '#5a4a86', '#b7a0c4'], tile: ['#4a4763', '#17152b'], rim: '#b9f5a6', far: '#433a70', near: '#1c1a3b', sil: 'graves', weather: 'fog', grass: '#6e8f5a', dust: '#b9f5a6', moon: 1 },
  sky: { sky: ['#2c5fd0', '#5fa8f2', '#b9e2fb', '#fff1cf'], tile: ['#b98563', '#5d3b52'], rim: '#e9ffb5', far: '#cfeafc', near: '#94c8f2', sil: 'clouds', weather: 'dust', grass: '#6ccf6a', dust: '#ffffff' },
  aurora: { sky: ['#050b24', '#0f2350', '#2b4a8c', '#7a7fd0'], tile: ['#6a7bb8', '#1d2450'], rim: '#dff4ff', far: '#33529a', near: '#142456', sil: 'castle', weather: 'snow', snow: 1, aurora: 1, dust: '#e6f0ff' },
  rift: { sky: ['#07060f', '#1a1038', '#42206e', '#1f7a8c'], tile: ['#4b3f7f', '#120d2b'], rim: '#6ff7ff', far: '#38206a', near: '#150c33', sil: 'crystal', weather: 'stars', dust: '#6ff7ff' },
  canyon: { sky: ['#3a1c5a', '#a03e63', '#f0885a', '#ffe0a3'], tile: ['#c46a4a', '#5a2440'], rim: '#ffe3a8', far: '#c0596a', near: '#6f2c52', sil: 'mesa', weather: 'dust', dust: '#ffd59a' },
  factory: { sky: ['#101a2c', '#2b4460', '#7391a8', '#dbe7ea'], tile: ['#5c6b7c', '#1c2635'], rim: '#ffffff', far: '#4f6b84', near: '#22364c', sil: 'factory', weather: 'blizzard', snow: 1, dust: '#ffffff' },
};

class MapB {
  constructor(id, name, theme, w, h, sym) {
    Object.assign(this, {
      id, name, theme, w, h, sym, tiles: new Uint8Array(w * h), saws: [], lasers: [], pads: [], portals: [],
      fallers: [], winds: [], spawns: [], pups: [], foes: [], checks: [], goal: null, grav: 1, openBottom: false, blurb: '',
    });
  }
  set(x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = t; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? E : this.tiles[y * this.w + x]; }
  raw(x, y, w, h, t) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, t); }
  fill(x, y, w, h, t = SOLID) {
    this.raw(x, y, w, h, t);
    if (this.sym) this.raw(this.w - x - w, y, w, h, t === SPR ? SPL : t === SPL ? SPR : t);
    return this;
  }
  box(floor = 4) { const s = this.sym; this.sym = 0; this.fill(0, 0, this.w, 2).fill(0, 0, 2, this.h).fill(this.w - 2, 0, 2, this.h).fill(0, this.h - floor, this.w, floor); this.sym = s; return this; }
  plat(x, y, w) { return this.fill(x, y, w, 1, PLAT); }
  crumble(x, y, w, h = 1) { return this.fill(x, y, w, h, CRUMBLE); }
  mir(x) { return this.w - 1 - x; }
  both(f) { f(false); if (this.sym) f(true); return this; }
  saw(x, y, x2, y2, r = 34, spd = 220) { return this.both(m => this.saws.push({ x: (m ? this.w - x : x) * T, y: y * T, x2: (m ? this.w - x2 : x2) * T, y2: y2 * T, r, spd })); }
  laser(x, y, x2, y2, on = 1.6, off = 2, ph = 0) { return this.both(m => this.lasers.push({ x: (m ? this.w - x : x) * T, y: y * T, x2: (m ? this.w - x2 : x2) * T, y2: y2 * T, on, off, ph: ph + (m ? .9 : 0) })); }
  // dir: 'u','l','r' = which way the pad throws you
  pad(x, y, dir = 'u', pow = 1750) {
    return this.both(m => this.pads.push({ x: ((m ? this.mir(x) : x) + .5) * T, y: (y + .5) * T, dir: m ? { u: 'u', l: 'r', r: 'l' }[dir] : dir, pow }));
  }
  portal(x, y, x2, y2, c = '#6ff7ff') { this.portals.push({ x: (x + .5) * T, y: (y + .5) * T, x2: (x2 + .5) * T, y2: (y2 + .5) * T, c }); return this; }
  portalM(x, y, c) { return this.portal(x, y, this.mir(x), y, c); }
  faller(x, y, w = 1) { return this.both(m => { for (let i = 0; i < w; i++) this.fallers.push({ x: ((m ? this.mir(x + i) : x + i) + .5) * T, y: (y + .5) * T }); }); }
  wind(x, y, w, h, fx, fy) { return this.both(m => this.winds.push({ x: (m ? this.w - x - w : x) * T, y: y * T, w: w * T, h: h * T, fx: m ? -fx : fx, fy })); }
  pup(x, y) { return this.both(m => this.pups.push({ x: ((m ? this.mir(x) : x) + .5) * T, y: (y + .5) * T })); }
  spawn(x, y) { this.spawns.push({ x: (x + .5) * T, y: (y + .5) * T }); if (this.sym) this.spawns.push({ x: (this.mir(x) + .5) * T, y: (y + .5) * T }); return this; }
  foe(x, y, k) { this.foes.push({ x: (x + .5) * T, y: (y + .5) * T, k }); return this; }
  done() {
    // Floor spots where enemies can stand safely
    this.floor = [];
    for (let y = 2; y < this.h; y++) for (let x = 2; x < this.w - 2; x++) {
      const t = this.get(x, y);
      if ((t === SOLID || t === ICE || t === PLAT) && !this.get(x, y - 1) && !this.get(x, y - 2) && !this.get(x - 1, y - 1) && !this.get(x + 1, y - 1)) this.floor.push([(x + .5) * T, y * T]);
    }
    // Merge liquid tiles into rectangles so each pool has one smooth surface
    this.pools = [];
    const seen = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const t = this.get(x, y);
      if (!isLiquid(t) || seen[y * this.w + x]) continue;
      let w = 1, h = 1;
      while (this.get(x + w, y) === t && !seen[y * this.w + x + w]) w++;
      for (; ; h++) { let ok = y + h < this.h; for (let i = 0; ok && i < w; i++) ok = this.get(x + i, y + h) === t; if (!ok) break; }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) seen[(y + j) * this.w + x + i] = 1;
      this.pools.push({ x: x * T, y: y * T, w: w * T, h: h * T, t, top: this.get(x, y - 1) !== t });
    }
    // Deep pools are split into several rectangles; share one colour gradient between them
    for (const p of this.pools) { let y = p.y / T; while (this.get(p.x / T, y - 1) === p.t) y--; p.gy = y * T; }
    for (const p of this.pools) p.gb = Math.max(...this.pools.filter(q => q.t === p.t && q.gy === p.gy).map(q => q.y + q.h));
    this.feat = { pad: this.pads.length > 0, portal: this.portals.length > 0, liquid: this.pools.length > 0 };
    return this;
  }
}

const ARENAS = [
  ['rooftops', 'Neon Rooftops', 'neon', 'Pads, rubber walls and an acid gutter.', b => b.box()
    .fill(12, 32, 6, 3, ACID).fill(28, 30, 4, 2).fill(2, 25, 5, 1).fill(11, 26, 7, 1).fill(22, 24, 5, 1).plat(28, 20, 4)
    .crumble(8, 20, 5).fill(17, 14, 6, 1).fill(2, 14, 5, 1).fill(29, 12, 3, 1).fill(21, 15, 1, 4, RUBBER).fill(12, 27, 1, 2, RUBBER)
    .plat(9, 9, 6).fill(24, 7, 4, 1).fill(17, 13, 3, 1, SPU).pad(9, 31).pad(24, 23).pad(2, 20, 'r', 1500).saw(21, 30.5, 27, 30.5).saw(29, 17, 29, 21, 28, 160)
    .laser(7, 26, 7, 32, 1.4, 2.4).portalM(4, 11, '#ff7ad1').pup(31, 18).pup(12, 8).pup(14, 24).pup(4, 23).spawn(3, 30)],
  ['peak', 'Frostbite Peak', 'peak', 'Slippery slopes, icicles and a freezing lake.', b => b.box()
    .fill(2, 31, 10, 1, ICE).fill(24, 31, 8, 1, ICE).fill(26, 28, 6, 3, SOLID).fill(26, 27, 6, 1, ICE).fill(29, 24, 3, 3, SOLID).fill(29, 23, 3, 1, ICE)
    .fill(13, 32, 9, 3, WATER).fill(5, 25, 7, 1, ICE).fill(15, 22, 7, 1, ICE).crumble(24, 18, 5).fill(2, 18, 6, 1, ICE).fill(11, 14, 6, 1, ICE).fill(21, 11, 6, 1, ICE)
    .plat(29, 14, 3).plat(4, 9, 5).faller(16, 2, 2).faller(13, 15, 2).faller(24, 12, 2).faller(8, 26, 2).faller(30, 2, 2).fill(17, 21, 2, 1, SPU)
    .pad(23, 31).pad(2, 24, 'r', 1500).wind(2, 3, 30, 6, 260, 0).saw(13, 30, 21, 30, 30, 260).pup(31, 21).pup(18, 27).pup(6, 7).pup(13, 12).spawn(5, 29)],
  ['magma', 'Magma Foundry', 'magma', 'A lava floor. Keep moving or cook.', b => b.box()
    .fill(8, 31, 18, 4, LAVA).fill(29, 29, 3, 3).fill(2, 30, 6, 2).fill(12, 29, 4, 6).fill(20, 27, 4, 1).crumble(16, 25, 4).fill(8, 22, 5, 1).fill(2, 24, 3, 1)
    .fill(27, 21, 5, 1).crumble(20, 18, 5).fill(13, 15, 5, 1).fill(2, 16, 5, 1).fill(28, 13, 4, 1).plat(20, 9, 6).fill(8, 9, 5, 1)
    .fill(29, 12, 1, 1, SPU).saw(17, 22, 25, 22).saw(9, 14.5, 9, 20, 30, 240).laser(27, 22, 27, 29, 1.5, 2).laser(13, 2, 13, 9, 1.2, 2.6, 1)
    .faller(22, 2, 2).faller(29, 14, 1).pad(5, 29).pad(13, 28).pad(31, 28).pup(31, 19).pup(22, 25).pup(15, 13).pup(10, 7).spawn(4, 28)],
  ['toxic', 'Toxic Labs', 'toxic', 'Acid vats, laser grids and short portals.', b => b.box()
    .fill(5, 32, 5, 3, ACID).fill(16, 29, 1, 3).fill(24, 29, 1, 3).fill(17, 29, 7, 3, ACID).fill(28, 26, 4, 1).fill(2, 27, 3, 1).fill(8, 25, 6, 1).fill(19, 22, 6, 1)
    .fill(14, 17, 2, 6).fill(2, 20, 6, 1).crumble(27, 18, 5).fill(20, 14, 5, 1).fill(6, 13, 6, 1).plat(28, 10, 4).fill(16, 8, 5, 1)
    .fill(16, 17, 1, 4, SPR).laser(11, 26, 11, 32, 1.3, 1.9).laser(22, 15, 22, 22, 1.3, 2.2, .7).laser(4, 14, 4, 20, 1.6, 2.4, 1.4).laser(28, 27, 28, 32, 1.2, 2)
    .saw(17, 28, 24, 28, 28, 200).pad(12, 31).pad(26, 31).pad(9, 24).portalM(3, 17, '#c8ff5e').portal(18, 6, 45, 6, '#ff7ad1').pup(31, 24).pup(22, 20).pup(8, 11).pup(20, 27).spawn(3, 30)],
  ['temple', 'Sunken Temple', 'temple', 'Half the arena is underwater. Swim and strike.', b => b.box(3)
    .fill(2, 25, 30, 8, WATER).fill(2, 31, 8, 2).fill(14, 29, 5, 4).fill(24, 31, 4, 2).fill(30, 24, 2, 9).fill(6, 24, 6, 1).crumble(17, 24, 6)
    .fill(26, 19, 6, 1).fill(12, 18, 6, 1).fill(2, 17, 5, 1).fill(21, 13, 2, 6).fill(9, 11, 6, 1).plat(26, 12, 6).fill(18, 7, 5, 1).fill(14, 28, 3, 1, SPU).fill(24, 30, 3, 1, SPU)
    .saw(10, 27.5, 22, 27.5, 32, 180).saw(28, 23, 28, 29, 28, 180).faller(14, 12, 1).faller(28, 2, 2).pad(31, 23).pad(2, 23, 'r', 1500).pad(15, 17).portalM(4, 28, '#7dffcf')
    .pup(20, 29).pup(31, 17).pup(11, 9).pup(28, 10).spawn(8, 22)],
  ['glacier', 'Glacier Caverns', 'glacier', 'A frozen cave where the ceiling fights back.', b => b.box()
    .fill(2, 2, 6, 3).fill(12, 2, 5, 4).fill(22, 2, 4, 3).fill(30, 2, 2, 5).fill(2, 31, 7, 1, ICE).fill(9, 28, 5, 4, SOLID).fill(9, 27, 5, 1, ICE).fill(18, 32, 7, 3, WATER)
    .fill(28, 30, 4, 2, SOLID).fill(28, 29, 4, 1, ICE).fill(18, 25, 6, 1, ICE).crumble(26, 22, 6).fill(2, 22, 6, 1, ICE).fill(11, 19, 5, 1, ICE).fill(19, 16, 5, 1, ICE)
    .fill(2, 14, 4, 1, ICE).fill(28, 14, 4, 1, ICE).fill(9, 11, 6, 1, ICE).plat(21, 9, 5).fill(12, 6, 5, 1, SPD).fill(22, 5, 4, 1, SPD).fill(15, 28, 3, 4, SOLID)
    .faller(4, 5, 2).faller(19, 2, 2).faller(12, 20, 2).faller(29, 15, 2).faller(20, 17, 2).saw(19, 30.5, 25, 30.5).pad(26, 31).pad(2, 13, 'r', 1500).pad(12, 26)
    .portalM(3, 19, '#a5f0ec').pup(31, 12).pup(21, 23).pup(4, 11).pup(12, 9).spawn(5, 29)],
  ['grave', 'Graveyard Shift', 'grave', 'The dead rise quicker here.', b => b.box()
    .fill(7, 29, 2, 3).fill(16, 30, 2, 2).fill(24, 28, 3, 4).fill(10, 32, 4, 2, ACID).fill(28, 24, 4, 1).fill(2, 24, 6, 1).fill(11, 23, 8, 1).crumble(21, 20, 5)
    .fill(4, 16, 6, 1).fill(14, 15, 5, 1).fill(27, 15, 5, 1).plat(20, 10, 6).plat(8, 9, 5).fill(27, 16, 5, 1, SPD).fill(20, 31, 3, 1, SPU).fill(13, 22, 2, 1, SPU)
    .saw(9, 21, 19, 21, 30, 190).faller(30, 2, 2).faller(15, 16, 1).faller(6, 17, 1).pad(15, 31).pad(29, 31).pad(3, 23).portalM(5, 13, '#b9f5a6').pup(31, 21).pup(17, 13).pup(10, 7).pup(23, 8).spawn(3, 30)],
  ['islands', 'Sky Islands', 'sky', 'No floor. Knock them off the edge.', b => {
    b.openBottom = true;
    b.fill(4, 29, 8, 2).fill(5, 31, 6, 2).fill(7, 33, 2, 1).fill(27, 30, 5, 2).fill(29, 32, 3, 2).fill(17, 26, 5, 1).fill(18, 27, 3, 1).crumble(12, 22, 4).crumble(24, 23, 4)
      .fill(2, 20, 6, 1).fill(3, 21, 4, 1).fill(17, 17, 6, 1).fill(18, 18, 4, 1).fill(28, 17, 4, 1).fill(8, 13, 6, 1).fill(9, 14, 4, 1).plat(22, 11, 6).fill(29, 8, 3, 1).plat(2, 9, 4)
      .fill(19, 16, 2, 1, SPU).saw(13, 28, 25, 28, 34, 260).saw(15, 12, 15, 20, 28, 220).pad(10, 28).pad(28, 29).pad(3, 19).pad(20, 25).wind(13, 28, 14, 8, 0, -2600)
      .portalM(5, 17, '#fff1a8').pup(31, 15).pup(19, 24).pup(10, 11).pup(25, 9).spawn(7, 27);
  }],
  ['aurora', 'Aurora Citadel', 'aurora', 'A snowbound castle lit by the northern lights.', b => b.box()
    .fill(2, 31, 30, 1, ICE).fill(10, 25, 3, 6).fill(9, 24, 5, 1, ICE).fill(22, 27, 3, 4).fill(21, 26, 5, 1, ICE).fill(29, 21, 3, 1, ICE).crumble(15, 22, 5).fill(2, 19, 6, 1, ICE)
    .fill(21, 16, 4, 1, ICE).fill(11, 15, 5, 1, ICE).fill(12, 10, 2, 5).fill(28, 12, 4, 1, ICE).plat(18, 9, 6).fill(2, 9, 5, 1, ICE).fill(14, 31, 3, 1, SPU).fill(29, 13, 3, 1, SPD)
    .laser(13, 24, 13, 15, 1.4, 2.2).laser(26, 26, 38, 26, 1.2, 2.8, .4).saw(17, 30.5, 21, 30.5, 30, 160).saw(17, 13, 27, 13, 30, 260).faller(4, 10, 2).faller(23, 17, 1).faller(30, 2, 2)
    .pad(7, 30).pad(27, 30).pad(23, 25).portalM(3, 16, '#a7b8ff').wind(2, 3, 30, 5, -240, 0).pup(31, 19).pup(17, 20).pup(4, 7).pup(21, 7).pup(31, 28).spawn(4, 29)],
  ['rift', 'Rift Nexus', 'rift', 'Low gravity, eight linked portals.', b => {
    b.grav = .6;
    b.box().fill(6, 27, 6, 1).fill(17, 29, 2, 3).fill(24, 25, 8, 1).fill(2, 21, 4, 1).fill(12, 20, 6, 1).fill(22, 17, 3, 3, RUBBER).fill(29, 17, 3, 1).fill(8, 13, 5, 1).fill(18, 11, 6, 1)
      .plat(28, 8, 4).fill(2, 9, 4, 1).fill(20, 32, 5, 3, ACID).fill(20, 12, 2, 1, SPD).saw(14, 24, 14, 16, 30, 200).saw(26, 23, 26, 13, 30, 220).laser(6, 28, 6, 32, 1.4, 2)
      .portalM(3, 6, '#6ff7ff').portal(4, 29, 59, 17, '#ff7ad1').portal(59, 29, 4, 17, '#ffd166').portal(27, 29, 36, 5, '#8dff9c').pad(14, 31).pad(26, 24).pup(31, 15).pup(15, 18).pup(10, 11).pup(21, 9).spawn(9, 25);
  }],
  ['canyon', 'Crumble Canyon', 'canyon', 'Almost nothing here stays solid.', b => b.box()
    .fill(9, 32, 7, 3, LAVA).fill(27, 32, 5, 3, LAVA).crumble(10, 27, 5).crumble(26, 27, 6).fill(18, 26, 5, 6).crumble(18, 25, 5).crumble(2, 24, 5).crumble(9, 20, 6).fill(20, 19, 4, 1).crumble(27, 20, 5)
    .crumble(2, 15, 6).fill(13, 13, 4, 1).crumble(20, 12, 5).crumble(29, 13, 3).plat(6, 8, 5).crumble(16, 7, 5).fill(20, 18, 1, 1, SPU).faller(5, 2, 2).faller(14, 14, 2).faller(21, 20, 2).faller(28, 2, 2).faller(11, 2, 1)
    .saw(16, 22, 25, 22, 32, 240).pad(6, 31).pad(24, 31).pad(22, 18).portalM(3, 12, '#ffd59a').pup(31, 18).pup(12, 25).pup(15, 11).pup(20, 23).spawn(4, 30)],
  ['factory', 'Blizzard Works', 'factory', 'Saws, crosswinds and a frozen assembly line.', b => b.box()
    .fill(2, 31, 30, 1, ICE).fill(6, 27, 5, 1).fill(15, 28, 1, 3).fill(20, 25, 6, 1, ICE).fill(29, 28, 3, 3).fill(2, 22, 4, 1).fill(10, 21, 6, 1, ICE).fill(28, 21, 4, 1).fill(20, 16, 5, 1).fill(6, 15, 5, 1, ICE)
    .crumble(28, 14, 4).fill(14, 10, 6, 1).plat(24, 9, 5).plat(2, 10, 3).fill(12, 11, 1, 5, RUBBER).fill(22, 31, 3, 1, SPU)
    .saw(11, 29.5, 15, 29.5, 34, 200).saw(20, 23.5, 27, 23.5, 34, 300).saw(9, 19, 17, 19, 30, 260).saw(20, 14, 26, 14, 34, 280).laser(27, 26, 27, 31, 1.3, 2.1).laser(4, 11, 4, 22, 1.2, 2.8, .8)
    .wind(2, 23, 30, 4, 420, 0).wind(2, 12, 30, 4, -420, 0).faller(17, 11, 2).faller(30, 2, 2).faller(7, 2, 2).pad(18, 30).pad(8, 26).pad(2, 21, 'r', 1500).portalM(3, 8, '#dbe7ea').pup(31, 19).pup(22, 14).pup(13, 19).pup(17, 8).spawn(5, 29)],
];
function buildArena(id) {
  const a = ARENAS.find(m => m[0] === id) || ARENAS[0];
  const b = new MapB(a[0], a[1], a[2], 64, 36, true);
  b.blurb = a[3];
  a[4](b);
  return b.done();
}

// ---- Rush: a race course stitched from hand-made sections -------------------------------
const FY = 25; // course floor row
const CHUNKS = {
  spikes(b, x, r) {
    b.fill(x, FY, 18, 8).fill(x + 4, FY - 1, 2, 1, SPU).fill(x + 10, FY - 1, 3, 1, SPU).fill(x + 7, FY - 6, 4, 1);
    b.pup(x + 9, FY - 8).foe(x + 15, FY - 1, r() < .5 ? 'walker' : 'archer'); return 18;
  },
  lava(b, x, r) {
    b.fill(x, FY, 3, 8).fill(x + 3, FY + 1, 16, 7, LAVA).fill(x + 19, FY, 3, 8);
    b.crumble(x + 5, FY - 2, 3).crumble(x + 10, FY - 4, 3).crumble(x + 15, FY - 2, 3);
    if (r() < .6) b.saw(x + 9, FY - 1, x + 14, FY - 1, 30, 180);
    return 22;
  },
  wall(b, x) {
    b.fill(x, FY, 16, 8).fill(x + 7, 12, 3, FY - 12).fill(x + 6, 17, 1, 3, SPL).pad(x + 4, FY - 1).fill(x + 2, 17, 2, 1);
    b.foe(x + 13, FY - 1, 'walker').foe(x + 8, 11, 'archer'); return 16;
  },
  acid(b, x, r) {
    b.fill(x, FY, 2, 8).fill(x + 2, FY + 1, 16, 7, ACID).fill(x + 18, FY, 2, 8).plat(x + 4, FY - 3, 3).plat(x + 10, FY - 5, 3).plat(x + 15, FY - 2, 2);
    b.saw(x + 8.5, FY - 7, x + 8.5, FY, 30, 200).foe(x + 11, FY - 6, r() < .5 ? 'archer' : 'bomber'); return 20;
  },
  water(b, x) {
    b.fill(x, FY, 2, 8).fill(x + 2, FY, 16, 8, WATER).fill(x + 2, FY + 7, 16, 1).fill(x + 18, FY, 2, 8).fill(x + 9, FY - 12, 2, 16).fill(x + 2, FY + 6, 7, 1, SPU);
    b.pup(x + 10, FY + 5); return 20;
  },
  lasers(b, x) {
    b.fill(x, FY, 20, 8).fill(x + 2, FY - 8, 16, 2);
    for (let i = 0; i < 4; i++) b.laser(x + 4 + i * 4, FY - 6, x + 4 + i * 4, FY, 1.1, 1.5, i * .65);
    b.foe(x + 18, FY - 1, 'walker'); return 20;
  },
  icicles(b, x) {
    b.fill(x, FY, 20, 8).fill(x + 2, FY - 1 + 1, 16, 1, ICE).fill(x + 2, 13, 16, 2);
    for (let i = 0; i < 5; i++) b.faller(x + 4 + i * 3, 15);
    b.foe(x + 10, FY - 1, 'walker').foe(x + 17, FY - 1, 'runner'); return 20;
  },
  portal(b, x) {
    b.fill(x, FY, 20, 8).fill(x + 8, 0, 4, FY).portal(x + 4, FY - 7, x + 15, FY - 5, '#6ff7ff').plat(x + 2, FY - 4, 4).fill(x + 7, FY - 9, 1, 3, SPL);
    b.foe(x + 17, FY - 1, 'archer'); return 20;
  },
  pinball(b, x) {
    b.fill(x, FY, 3, 8).fill(x + 3, FY + 6, 14, 2).fill(x + 3, FY + 5, 14, 1, SPU).fill(x + 17, FY, 3, 8);
    b.fill(x + 5, FY - 4, 1, 5, RUBBER).fill(x + 10, FY - 8, 1, 5, RUBBER).fill(x + 14, FY - 3, 1, 5, RUBBER).pup(x + 12, FY - 7); return 20;
  },
  gaps(b, x) {
    b.fill(x, FY, 5, 8).fill(x + 10, FY - 4, 4, 1).fill(x + 19, FY, 5, 8).pad(x + 4, FY - 1).pad(x + 13, FY - 5).foe(x + 11, FY - 5, 'archer').foe(x + 21, FY - 1, 'walker'); return 24;
  },
  gale(b, x) {
    b.fill(x, FY, 3, 8).fill(x + 3, FY + 7, 15, 1).fill(x + 18, FY, 4, 8).wind(x + 3, FY - 14, 15, 21, 0, -2500).saw(x + 6, FY - 6, x + 15, FY - 6, 34, 260).fill(x + 3, FY + 6, 15, 1, SPU).pup(x + 10, FY - 10); return 22;
  },
  towers(b, x) {
    b.fill(x, FY, 22, 8).fill(x + 4, FY - 4, 3, 4).fill(x + 10, FY - 8, 3, 8).fill(x + 16, FY - 5, 3, 5).fill(x + 7, FY - 1, 3, 1, SPU).fill(x + 13, FY - 1, 3, 1, SPU);
    b.foe(x + 5, FY - 5, 'archer').foe(x + 11, FY - 9, 'knight').foe(x + 17, FY - 6, 'bomber'); return 22;
  },
  crypt(b, x) {
    b.fill(x, FY, 22, 8).fill(x + 3, FY - 6, 7, 1).fill(x + 12, FY - 6, 7, 1).saw(x + 4, FY - 3.4, x + 18, FY - 3.4, 30, 260);
    b.foe(x + 6, FY - 1, 'walker').foe(x + 9, FY - 1, 'runner').foe(x + 15, FY - 1, 'bloater').foe(x + 15, FY - 7, 'archer'); return 22;
  },
};
const COURSES = [
  ['First Flight', 'canyon', 7, 9], ['Snow Line', 'peak', 21, 11], ['Rooftop Sprint', 'neon', 33, 13], ['Melt Run', 'magma', 48, 14],
  ['Deep Freeze', 'glacier', 52, 16], ['Drowned Road', 'temple', 67, 17], ['Fume Alley', 'toxic', 71, 18], ['Northern Lights', 'aurora', 88, 20],
  ['Bone Highway', 'grave', 93, 22], ['Whiteout', 'factory', 104, 24],
];
function buildCourse(n) {
  const [name, theme, seed, count] = COURSES[clamp(n, 0, COURSES.length - 1)], r = rng(seed * 7919);
  const keys = Object.keys(CHUNKS), order = [];
  let bag = [];
  while (order.length < count) {
    if (!bag.length) bag = keys.slice().sort(() => r() - .5);
    const k = bag.pop();
    if (k !== order[order.length - 1]) order.push(k);
  }
  const b = new MapB('course' + n, name, theme, 12 + count * 26 + 20, 33, false);
  b.course = n;
  b.openBottom = true;
  b.fill(0, 0, b.w, 2).fill(0, 0, 2, b.h).fill(2, FY, 10, 8).spawn(5, FY - 2);
  let x = 12;
  order.forEach((k, i) => {
    x += CHUNKS[k](b, x, r);
    if (i % 3 === 2 && i < count - 1) { b.fill(x, FY, 6, 8); b.checks.push({ x: (x + 2.5) * T, y: (FY - .5) * T }); x += 6; }
  });
  b.fill(x, FY, 12, 8).fill(x + 11, 0, 3, FY + 8);
  b.goal = { x: (x + 6.5) * T, y: (FY - 2.2) * T };
  // Trim the unused right side
  const w = x + 14, t = new Uint8Array(w * b.h);
  for (let j = 0; j < b.h; j++) for (let i = 0; i < w; i++) t[j * w + i] = b.tiles[j * b.w + i];
  b.w = w; b.tiles = t;
  return b.done();
}
const getMap = id => typeof id === 'string' && id.startsWith('course') ? buildCourse(+id.slice(6)) : buildArena(id);
