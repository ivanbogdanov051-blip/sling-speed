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
      id, name, theme, w, h, sym, oy: 0, tiles: new Uint8Array(w * h), saws: [], lasers: [], pads: [], portals: [],
      fallers: [], winds: [], spawns: [], pups: [], foes: [], checks: [], goal: null, grav: 1, openBottom: false, blurb: '',
    });
  }
  set(x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = t; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? E : this.tiles[y * this.w + x]; }
  raw(x, y, w, h, t) { y += this.oy; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, t); }
  fill(x, y, w, h, t = SOLID) {
    this.raw(x, y, w, h, t);
    if (this.sym) this.raw(this.w - x - w, y, w, h, t === SPR ? SPL : t === SPL ? SPR : t);
    return this;
  }
  box(floor = 4) { const s = this.sym, o = this.oy; this.sym = 0; this.oy = 0; this.fill(0, 0, this.w, 2).fill(0, 0, 2, this.h).fill(this.w - 2, 0, 2, this.h).fill(0, this.h - floor, this.w, floor); this.sym = s; this.oy = o; return this; }
  plat(x, y, w) { return this.fill(x, y, w, 1, PLAT); }
  crumble(x, y, w, h = 1) { return this.fill(x, y, w, h, CRUMBLE); }
  mir(x) { return this.w - 1 - x; }
  both(f) { f(false); if (this.sym) f(true); return this; }
  saw(x, y, x2, y2, r = 34, spd = 220) { y += this.oy; y2 += this.oy; return this.both(m => this.saws.push({ x: (m ? this.w - x : x) * T, y: y * T, x2: (m ? this.w - x2 : x2) * T, y2: y2 * T, r, spd })); }
  laser(x, y, x2, y2, on = 1.6, off = 2, ph = 0) { y += this.oy; y2 += this.oy; return this.both(m => this.lasers.push({ x: (m ? this.w - x : x) * T, y: y * T, x2: (m ? this.w - x2 : x2) * T, y2: y2 * T, on, off, ph: ph + (m ? .9 : 0) })); }
  // dir: 'u','l','r' = which way the pad throws you
  pad(x, y, dir = 'u', pow = 1600) {
    y += this.oy;
    return this.both(m => this.pads.push({ x: ((m ? this.mir(x) : x) + .5) * T, y: (y + .5) * T, dir: m ? { u: 'u', l: 'r', r: 'l' }[dir] : dir, pow }));
  }
  portal(x, y, x2, y2, c = '#6ff7ff') { y += this.oy; y2 += this.oy; this.portals.push({ x: (x + .5) * T, y: (y + .5) * T, x2: (x2 + .5) * T, y2: (y2 + .5) * T, c }); return this; }
  portalM(x, y, c) { return this.portal(x, y, this.mir(x), y, c); }
  faller(x, y, w = 1) { y += this.oy; return this.both(m => { for (let i = 0; i < w; i++) this.fallers.push({ x: ((m ? this.mir(x + i) : x + i) + .5) * T, y: (y + .5) * T }); }); }
  wind(x, y, w, h, fx, fy) { y += this.oy; return this.both(m => this.winds.push({ x: (m ? this.w - x - w : x) * T, y: y * T, w: w * T, h: h * T, fx: m ? -fx : fx, fy })); }
  pup(x, y) { y += this.oy; return this.both(m => this.pups.push({ x: ((m ? this.mir(x) : x) + .5) * T, y: (y + .5) * T })); }
  spawn(x, y) { y += this.oy; this.spawns.push({ x: (x + .5) * T, y: (y + .5) * T }); if (this.sym) this.spawns.push({ x: (this.mir(x) + .5) * T, y: (y + .5) * T }); return this; }
  foe(x, y, k) { y += this.oy; this.foes.push({ x: (x + .5) * T, y: (y + .5) * T, k }); return this; }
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
    .saw(17, 28, 24, 28, 28, 200).pad(12, 31).pad(26, 31).pad(9, 24).portalM(3, 17, '#c8ff5e').portalM(18, 6, '#ff7ad1').pup(31, 24).pup(22, 20).pup(8, 11).pup(20, 27).spawn(3, 30)],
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
    .laser(13, 24, 13, 15, 1.4, 2.2).laser(26, 26, 32, 26, 1.2, 2.8, .4).saw(17, 30.5, 21, 30.5, 30, 160).saw(17, 13, 27, 13, 30, 260).faller(4, 10, 2).faller(23, 17, 1).faller(30, 2, 2)
    .pad(7, 30).pad(27, 30).pad(23, 25).portalM(3, 16, '#a7b8ff').wind(2, 3, 30, 5, -240, 0).pup(31, 19).pup(17, 20).pup(4, 7).pup(21, 7).pup(31, 28).spawn(4, 29)],
  ['rift', 'Rift Nexus', 'rift', 'Low gravity, eight linked portals.', b => {
    b.grav = .6;
    b.box().fill(6, 27, 6, 1).fill(17, 29, 2, 3).fill(24, 25, 8, 1).fill(2, 21, 4, 1).fill(12, 20, 6, 1).fill(22, 17, 3, 3, RUBBER).fill(29, 17, 3, 1).fill(8, 13, 5, 1).fill(18, 11, 6, 1)
      .plat(28, 8, 4).fill(2, 9, 4, 1).fill(20, 32, 5, 3, ACID).fill(20, 12, 2, 1, SPD).saw(14, 24, 14, 16, 30, 200).saw(26, 23, 26, 13, 30, 220).laser(6, 28, 6, 32, 1.4, 2)
      .portalM(3, 6, '#6ff7ff').portal(4, 29, 99, 17, '#ff7ad1').portal(99, 29, 4, 17, '#ffd166').portal(27, 29, 76, 5, '#8dff9c').pad(14, 31).pad(26, 24).pup(31, 15).pup(15, 18).pup(10, 11).pup(21, 9).spawn(9, 25);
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
// ---- The upper storey and the centre of each arena ------------------------------------------
// Coordinates count from the top left of the whole map: 0-1 is the ceiling, 48 the ground.
// Columns 2-31 of rows 2-17 are the upper storey, columns 32-51 the centre. Everything is mirrored.
const AW = 104, AH = 52, UP_ROWS = 16;
const EXT = {
  // A tower block with a street underneath and a rooftop garden of billboards
  rooftops: b => b.fill(44, 31, 8, 12).fill(34, 43, 5, 1).fill(40, 37, 4, 1).crumble(33, 37, 4).fill(35, 32, 5, 1).plat(40, 27, 4).fill(47, 26, 5, 1).fill(46, 20, 1, 6, RUBBER).plat(33, 22, 6).crumble(39, 17, 5)
    .fill(4, 12, 7, 1).fill(14, 9, 6, 1).plat(12, 14, 5).plat(22, 13, 6).fill(30, 10, 5, 1).fill(37, 6, 5, 1).fill(46, 12, 6, 1).plat(3, 7, 5).fill(24, 6, 2, 3, RUBBER).fill(49, 11, 3, 1, SPU)
    .fill(37, 48, 6, 3, ACID).pad(33, 47).pad(45, 30).pad(8, 11).pad(48, 47).saw(35, 29, 43, 29, 34, 240).saw(16, 6, 34, 6, 30, 280).laser(44, 45, 44, 47.9, 1.2, 2.4).laser(29, 13, 29, 17, 1.3, 2.2)
    .portalM(47, 23, '#ffd166').wind(47, 13, 5, 7, 0, -1500).pup(50, 24).pup(36, 41).pup(16, 7).pup(40, 4).pup(50, 46),
  // The summit: an ice pyramid with a frozen cave inside
  peak: b => b.fill(32, 47, 20, 1, ICE).fill(40, 43, 12, 1, ICE).fill(43, 39, 9, 4).fill(43, 38, 3, 1, ICE).fill(46, 34, 6, 5).fill(46, 33, 6, 1, ICE).fill(33, 41, 5, 1, ICE).fill(37, 35, 5, 1, ICE).crumble(32, 30, 5).fill(40, 28, 5, 1, ICE).plat(47, 27, 5)
    .fill(33, 23, 6, 1, ICE).fill(43, 21, 5, 1, ICE).fill(4, 13, 8, 1, ICE).fill(16, 10, 6, 1, ICE).plat(24, 14, 5).fill(30, 12, 6, 1, ICE).crumble(39, 14, 5).fill(48, 13, 4, 1, ICE).fill(38, 7, 6, 1, ICE).plat(7, 7, 5).fill(24, 6, 5, 1, ICE)
    .faller(41, 44, 2).faller(47, 44, 2).faller(17, 11, 2).faller(33, 13, 2).faller(41, 8, 1).faller(35, 24, 2).fill(39, 47, 2, 1, SPU).pad(35, 46).pad(44, 37).pad(6, 12).pad(50, 32)
    .wind(2, 2, 50, 4, 420, 0).wind(48, 14, 4, 12, 0, -1700).saw(42, 46, 51, 46, 30, 200).saw(26, 9, 38, 9, 32, 240).portalM(34, 38, '#cfe6ff').pup(50, 45).pup(51, 25).pup(26, 4).pup(41, 5).pup(18, 8),
  // The crucible: a hanging cauldron over a lava lake
  magma: b => b.fill(33, 47, 19, 4, LAVA).fill(35, 45, 4, 6).fill(43, 44, 3, 7).crumble(39, 41, 4).fill(46, 38, 2, 5).fill(48, 42, 4, 1).fill(48, 40, 4, 2, LAVA).fill(33, 38, 5, 1).fill(39, 33, 6, 1).plat(47, 33, 5).crumble(32, 29, 5).fill(41, 26, 5, 1).fill(48, 22, 4, 1)
    .fill(33, 20, 5, 1).fill(3, 12, 6, 1).fill(12, 14, 4, 1).fill(11, 8, 7, 1).plat(21, 11, 5).crumble(28, 14, 5).fill(35, 11, 6, 1).fill(45, 14, 3, 1).fill(44, 7, 8, 1).plat(26, 6, 5).fill(14, 7, 2, 1, SPU).fill(48, 6, 2, 1, SPU)
    .faller(50, 8, 2).faller(37, 12, 2).faller(41, 34, 2).saw(39, 30, 47, 30, 34, 220).saw(20, 8, 32, 8, 30, 240).laser(33, 21, 33, 28, 1.3, 2.4).pad(36, 44).pad(44, 43).pad(5, 11).pad(43, 25).portalM(35, 17, '#ff8a3d').pup(50, 31).pup(41, 31).pup(50, 20).pup(13, 6).pup(38, 9),
  // The reactor: a sealed core reached through portals and vents
  toxic: b => b.fill(33, 47, 18, 4, ACID).fill(36, 45, 4, 6).fill(47, 45, 5, 6).crumble(41, 44, 4).fill(33, 40, 6, 1).fill(43, 28, 2, 13).fill(45, 28, 7, 1).fill(45, 40, 7, 1).fill(43, 33, 2, 4, E).fill(47, 34, 5, 1).plat(35, 34, 6).fill(33, 29, 5, 1).fill(39, 24, 6, 1).plat(47, 23, 5).fill(33, 20, 4, 1)
    .fill(3, 13, 6, 1).fill(12, 10, 5, 1).plat(18, 14, 6).fill(21, 7, 6, 1).fill(28, 11, 3, 5).crumble(33, 13, 5).fill(41, 15, 5, 1).fill(38, 8, 6, 1).fill(48, 10, 4, 1).fill(48, 11, 4, 1, SPD).fill(3, 6, 5, 1)
    .laser(45, 32, 51.9, 32, 1.1, 2.4).laser(40, 25, 40, 33, 1.4, 2.1).laser(31, 13, 33, 13, 1.2, 2).saw(33, 43, 46, 43, 30, 220).saw(10, 7, 20, 7, 30, 220).pad(37, 44).pad(50, 44).pad(5, 12).pad(34, 28).pad(42, 14).portalM(46, 38, '#7df3ff').portalM(23, 5, '#ffd166').wind(31, 2, 7, 11, 0, -900)
    .pup(50, 38).pup(50, 30).pup(41, 22).pup(14, 8).pup(50, 8).pup(5, 4),
  // The great hall: a drowned nave with a dry bell tower
  temple: b => b.fill(32, 41, 20, 8, WATER).fill(36, 45, 4, 4).fill(44, 43, 2, 6).fill(48, 47, 4, 2).fill(46, 38, 6, 1).fill(33, 39, 6, 1).crumble(40, 36, 5).fill(35, 33, 4, 1).fill(46, 29, 2, 6).fill(48, 29, 4, 1).plat(40, 29, 5).fill(33, 26, 5, 1).fill(42, 23, 6, 1).crumble(34, 20, 5)
    .fill(3, 13, 6, 1).fill(3, 14, 2, 3).fill(12, 9, 6, 1).fill(13, 10, 1, 5).fill(16, 10, 1, 5).plat(20, 13, 6).fill(27, 9, 5, 1).fill(35, 13, 5, 1).fill(40, 8, 6, 1).fill(42, 9, 2, 6).fill(48, 14, 4, 1).plat(47, 5, 5).plat(4, 6, 5)
    .fill(37, 44, 2, 1, SPU).fill(49, 46, 3, 1, SPU).saw(33, 43, 43, 43, 32, 180).saw(39.5, 26, 39.5, 35, 28, 190).saw(20, 7, 26, 7, 30, 200).faller(50, 15, 2).faller(29, 10, 1).pad(34, 38).pad(50, 37).pad(5, 12).pad(43, 22).portalM(47, 45, '#ffe08a').wind(48, 15, 4, 13, 0, -1300)
    .pup(41, 46).pup(50, 35).pup(50, 27).pup(14, 7).pup(50, 3).pup(43, 6),
  // The heart of the glacier: a crystal chamber over a deep pool
  glacier: b => b.fill(34, 48, 18, 3, WATER).fill(33, 43, 5, 1, ICE).fill(41, 45, 3, 6).fill(41, 44, 3, 1, ICE).fill(47, 41, 5, 1, ICE).fill(38, 38, 5, 1, ICE).fill(48, 42, 4, 2, SPD).crumble(32, 34, 5).fill(43, 33, 4, 1, ICE).fill(48, 29, 4, 3).fill(48, 28, 4, 1, ICE).fill(36, 28, 5, 1, ICE).fill(42, 22, 6, 1, ICE).fill(32, 23, 5, 1, ICE)
    .fill(4, 13, 6, 1, ICE).fill(12, 9, 6, 1, ICE).plat(18, 14, 5).fill(24, 11, 5, 1, ICE).fill(33, 14, 6, 1, ICE).crumble(41, 11, 5).fill(48, 14, 4, 1, ICE).fill(30, 6, 7, 1, ICE).fill(47, 6, 5, 1, ICE).fill(9, 2, 4, 3).fill(20, 2, 3, 2).fill(40, 2, 4, 4).fill(40, 6, 4, 1, SPD)
    .faller(10, 5, 2).faller(21, 4, 1).faller(34, 15, 2).faller(44, 23, 2).faller(26, 12, 2).faller(50, 15, 2).faller(39, 39, 2).saw(34, 41, 46, 41, 30, 220).saw(30, 9, 39, 9, 30, 220).pad(35, 42).pad(42, 43).pad(6, 12).pad(50, 27).portalM(44, 30, '#8dff9c').wind(38, 15, 4, 12, 0, -1500)
    .pup(50, 39).pup(45, 31).pup(50, 25).pup(33, 4).pup(49, 4).pup(14, 7),
  // The mausoleum, with a crypt below and a belfry on top
  grave: b => b.fill(41, 35, 11, 2).fill(41, 37, 2, 5).fill(46, 41, 6, 1).fill(34, 45, 2, 3).fill(38, 46, 2, 2).fill(33, 40, 5, 1).crumble(35, 35, 5).fill(46, 29, 6, 1).fill(47, 30, 1, 2).plat(39, 30, 5).fill(33, 28, 4, 1).fill(40, 24, 5, 1).fill(48, 23, 4, 1).crumble(33, 21, 5)
    .fill(3, 13, 7, 1).plat(12, 14, 5).fill(14, 9, 6, 1).fill(22, 13, 5, 1).fill(29, 9, 6, 1).fill(36, 14, 5, 1).fill(43, 10, 3, 6).fill(46, 15, 6, 1).fill(48, 7, 4, 1).plat(5, 6, 6).plat(36, 5, 6).fill(24, 12, 2, 1, SPU).fill(48, 8, 4, 1, SPD).fill(43, 47, 3, 1, SPU)
    .saw(35, 32, 45, 32, 30, 220).saw(48, 38.5, 48, 40, 26, 60).saw(20, 6, 35, 6, 32, 260).faller(50, 24, 2).faller(31, 10, 2).pad(36, 47).pad(47, 47).pad(5, 12).pad(42, 34).portalM(50, 32, '#d58bff').pup(50, 39).pup(50, 27).pup(41, 22).pup(16, 7).pup(50, 13).pup(38, 3),
  // The mainland, with ruins above it and stepping stones below
  islands: b => b.fill(41, 38, 11, 2).fill(43, 40, 9, 2).fill(46, 42, 6, 2).fill(34, 44, 5, 1).fill(35, 45, 3, 1).crumble(39, 47, 4).fill(48, 47, 4, 1).fill(33, 36, 5, 1).fill(38, 31, 5, 1).fill(39, 32, 3, 1).fill(47, 32, 5, 1).plat(43, 27, 5).fill(33, 27, 5, 1).fill(34, 28, 3, 1).crumble(39, 22, 5)
    .fill(3, 14, 7, 1).fill(4, 15, 5, 1).fill(14, 11, 6, 1).fill(15, 12, 4, 1).plat(8, 8, 5).fill(22, 15, 4, 1).fill(27, 9, 6, 1).fill(28, 10, 4, 1).fill(36, 14, 6, 1).fill(37, 15, 4, 1).fill(48, 17, 4, 1).fill(44, 9, 8, 1).fill(46, 10, 6, 1).plat(18, 5, 5).plat(35, 5, 5)
    .fill(46, 37, 2, 1, SPU).fill(38, 13, 2, 1, SPU).saw(26, 12, 34, 12, 32, 260).saw(34, 40, 40, 40, 32, 220).saw(43, 20, 43, 30, 28, 220).pad(36, 43).pad(43, 37).pad(49, 46).pad(6, 13).pad(30, 8).wind(26, 44, 26, 8, 0, -2600).wind(20, 16, 6, 14, 0, -1500).portalM(46, 6, '#ff9ad8')
    .pup(50, 35).pup(50, 30).pup(45, 25).pup(10, 6).pup(37, 3).pup(50, 7).pup(50, 45),
  // The keep: throne room, battlements and a frozen moat
  aurora: b => b.fill(32, 47, 10, 1, ICE).fill(42, 48, 10, 3, WATER).fill(38, 40, 3, 7).fill(37, 39, 5, 1, ICE).fill(44, 42, 8, 1, ICE).fill(44, 32, 2, 7).fill(46, 32, 6, 1, ICE).fill(48, 37, 4, 1, ICE).crumble(34, 35, 5).fill(32, 30, 5, 1, ICE).plat(38, 28, 5).fill(45, 25, 5, 1, ICE).fill(33, 22, 6, 1, ICE)
    .fill(3, 13, 6, 1, ICE).fill(11, 14, 2, 3).fill(10, 13, 4, 1, ICE).fill(16, 9, 6, 1, ICE).plat(23, 13, 5).fill(30, 9, 3, 8).fill(29, 8, 5, 1, ICE).crumble(36, 13, 5).fill(43, 12, 9, 1, ICE).fill(43, 9, 2, 3).fill(47, 6, 5, 1, ICE).plat(6, 6, 5).plat(36, 5, 5).fill(45, 11, 3, 1, SPU)
    .fill(32, 41, 1, 2).laser(41, 40, 44, 40, 1.2, 2.3).laser(46, 33, 46, 37, 1.3, 2.2).saw(34, 45, 37, 45, 26, 130).saw(33, 18, 47, 18, 32, 260).faller(49, 33, 2).faller(47, 13, 2).faller(18, 10, 2).pad(35, 46).pad(39, 38).pad(5, 12).pad(47, 24).pad(31, 7).portalM(50, 35, '#ffd166').wind(48, 13, 4, 11, 0, -1500)
    .pup(50, 40).pup(50, 30).pup(35, 20).pup(18, 7).pup(50, 4).pup(38, 3),
  // The nexus: drifting platforms round a core of rubber
  rift: b => b.fill(33, 43, 7, 1).fill(44, 45, 2, 3).fill(47, 39, 5, 1).fill(38, 36, 6, 1).fill(48, 29, 4, 4, RUBBER).fill(33, 31, 5, 1).fill(40, 26, 5, 1).plat(47, 22, 5).fill(34, 21, 4, 1).fill(40, 48, 4, 3, ACID).fill(3, 12, 6, 1).fill(13, 14, 5, 1).fill(12, 7, 6, 1).fill(21, 10, 3, 3, RUBBER).plat(26, 14, 5)
    .fill(29, 6, 6, 1).fill(37, 12, 6, 1).fill(47, 14, 5, 1).fill(45, 6, 7, 1).fill(39, 11, 2, 1, SPU).fill(49, 38, 3, 1, SPU).saw(45, 24, 45, 36, 30, 220).saw(18, 4, 28, 4, 30, 220).saw(33, 28, 39, 28, 30, 200).laser(36, 37, 36, 43, 1.4, 2).laser(47, 7, 47, 14, 1.3, 2.4)
    .portalM(35, 40, '#8dff9c').portal(49, 26, 5, 9, '#ffd166').portal(54, 26, 98, 9, '#ff7ad1').portalM(31, 4, '#a7b8ff').pad(38, 47).pad(35, 30).pad(5, 11).pad(49, 13).pup(50, 36).pup(50, 20).pup(42, 24).pup(15, 5).pup(48, 4).pup(40, 9),
  // The ravine: rope-bridge rubble over lava
  canyon: b => b.fill(33, 48, 19, 3, LAVA).fill(37, 44, 4, 7).crumble(37, 43, 4).crumble(42, 41, 5).fill(48, 42, 4, 6).crumble(48, 41, 4).crumble(32, 38, 5).fill(39, 35, 4, 1).crumble(45, 33, 7).crumble(33, 30, 5).fill(41, 27, 5, 1).crumble(47, 23, 5).crumble(33, 22, 6)
    .crumble(3, 13, 6).fill(11, 10, 5, 1).crumble(17, 14, 5).crumble(20, 7, 6).fill(27, 12, 5, 1).crumble(34, 9, 6).fill(42, 14, 4, 1).crumble(47, 9, 5).plat(5, 6, 6).fill(13, 9, 1, 1, SPU).fill(43, 13, 2, 1, SPU).faller(29, 13, 2).faller(43, 28, 2).faller(41, 36, 1).faller(13, 11, 1).fill(49, 2, 3, 2).faller(50, 4, 2)
    .saw(33, 26, 45, 26, 32, 240).saw(22, 10, 32, 10, 30, 240).saw(42, 45, 47, 45, 28, 160).pad(38, 42).pad(50, 40).pad(29, 11).pad(42, 26).portalM(35, 19, '#ff9a5e').wind(46, 14, 6, 9, 0, -1400).pup(50, 31).pup(50, 21).pup(35, 36).pup(22, 5).pup(50, 7).pup(13, 7),
  // The press hall: conveyors of ice, stamping saws and vents
  factory: b => b.fill(32, 47, 20, 1, ICE).fill(35, 42, 6, 1).fill(44, 43, 2, 1).fill(46, 43, 6, 1, ICE).fill(48, 38, 4, 1).fill(33, 37, 5, 1, ICE).fill(40, 34, 5, 1).fill(47, 30, 5, 1, ICE).crumble(33, 31, 5).fill(39, 27, 5, 1).fill(48, 24, 4, 1).fill(33, 23, 5, 1, ICE).fill(45, 22, 1, 5, RUBBER)
    .fill(3, 13, 6, 1, ICE).fill(12, 10, 5, 1).plat(19, 14, 5).fill(20, 7, 6, 1, ICE).fill(27, 11, 5, 1).fill(35, 14, 5, 1, ICE).fill(34, 7, 6, 1).fill(43, 11, 4, 1).fill(48, 7, 4, 1, ICE).plat(4, 6, 5).fill(41, 47, 2, 1, SPU).fill(29, 10, 2, 1, SPU)
    .saw(33, 40, 43, 40, 34, 260).saw(40, 31, 51, 31.5, 34, 260).saw(33, 18, 48, 18, 34, 300).saw(18, 4, 33, 4, 34, 300).laser(42, 35, 42, 42, 1.2, 2.2).laser(32, 7, 32, 11, 1.2, 2.4).faller(49, 8, 2).faller(36, 8, 2).faller(49, 31, 2).pad(37, 46).pad(43, 46).pad(5, 12).pad(41, 33).pad(29, 36)
    .wind(33, 38, 19, 4, 420, 0).wind(2, 2, 50, 3, -420, 0).wind(46, 12, 6, 12, 0, -1500).portalM(50, 35, '#ff8a3d').pup(50, 41).pup(50, 28).pup(35, 21).pup(22, 5).pup(50, 5).pup(37, 12),
};
function buildArena(id) {
  const a = ARENAS.find(m => m[0] === id) || ARENAS[0];
  const b = new MapB(a[0], a[1], a[2], AW, AH, true);
  b.blurb = a[3];
  b.oy = UP_ROWS; a[4](b); b.oy = 0;
  // What used to hang from the old ceiling now hangs from a ledge of the upper storey
  for (const f of b.fallers) { const x = Math.floor(f.x / T), y = Math.floor(f.y / T); if (y === UP_ROWS + 2 && !b.get(x, y - 1)) for (let i = -1; i < 2; i++) if (!b.get(x + i, y - 1)) b.set(x + i, y - 1, SOLID); }
  EXT[id in EXT ? id : a[0]](b);
  return b.done();
}

// ---- Rush: a race course stitched from hand-made sections -------------------------------
const FY = 31; // course floor row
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
    b.fill(x, FY, 16, 8).fill(x + 7, FY - 12, 3, 12).fill(x + 6, FY - 8, 1, 3, SPL).pad(x + 4, FY - 1).fill(x + 2, FY - 7, 2, 1);
    b.foe(x + 13, FY - 1, 'walker').foe(x + 8, FY - 13, 'archer'); return 16;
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
    b.fill(x, FY, 20, 8).fill(x + 2, FY - 1 + 1, 16, 1, ICE).fill(x + 2, FY - 12, 16, 2);
    for (let i = 0; i < 5; i++) b.faller(x + 4 + i * 3, FY - 10);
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
  // The big ones
  shaft(b, x) {
    // Climb a chimney, then drop down the far side
    b.fill(x, FY, 28, 8).fill(x + 6, FY - 20, 2, 16).fill(x + 16, FY - 18, 2, 18).fill(x + 8, FY - 5, 3, 1).crumble(x + 13, FY - 9, 3).fill(x + 8, FY - 13, 3, 1).plat(x + 13, FY - 16, 3).pad(x + 12, FY - 1);
    b.fill(x + 18, FY - 12, 3, 1).fill(x + 23, FY - 6, 4, 1).fill(x + 8, FY - 14, 1, 1, SPU).pup(x + 14, FY - 18).foe(x + 24, FY - 7, 'archer').foe(x + 22, FY - 1, 'brute'); return 28;
  },
  lake(b, x, r) {
    // A wide lava lake with stepping stones and patrolling saws
    b.fill(x, FY, 3, 8).fill(x + 3, FY + 1, 34, 7, LAVA).fill(x + 37, FY, 3, 8).fill(x + 8, FY - 1, 3, 9).crumble(x + 13, FY - 4, 4).fill(x + 19, FY - 2, 4, 10).crumble(x + 25, FY - 5, 4).fill(x + 31, FY - 1, 3, 9);
    b.saw(x + 12, FY - 1, x + 18, FY - 1, 32, 200).saw(x + 24, FY - 2, x + 30, FY - 2, 32, 220).pad(x + 9, FY - 2).pup(x + 27, FY - 8).foe(x + 21, FY - 3, r() < .5 ? 'knight' : 'bomber'); return 40;
  },
  rapids(b, x) {
    // A canal whose current carries you along, with spiked gates to dive under
    b.fill(x, FY, 3, 8).fill(x + 3, FY, 32, 7, WATER).fill(x + 3, FY + 7, 32, 1).fill(x + 35, FY, 3, 8).wind(x + 3, FY, 32, 7, 700, 0);
    b.fill(x + 10, FY - 10, 2, 13).fill(x + 10, FY + 3, 2, 1, SPD).fill(x + 18, FY + 3, 3, 4).fill(x + 18, FY + 2, 3, 1, SPU).fill(x + 26, FY - 10, 2, 13).fill(x + 26, FY + 3, 2, 1, SPD).pup(x + 19, FY - 2); return 38;
  },
  fort(b, x) {
    // Two ways through: the guarded ground floor or the roof
    b.fill(x, FY, 34, 8).fill(x + 6, FY - 6, 22, 1).fill(x + 6, FY - 13, 2, 7).fill(x + 14, FY - 10, 6, 1).fill(x + 26, FY - 13, 2, 7).fill(x + 14, FY - 3, 1, 3).fill(x + 21, FY - 3, 1, 3).pad(x + 3, FY - 1).fill(x + 16, FY - 1, 3, 1, SPU);
    b.laser(x + 24, FY - 5, x + 24, FY, 1.2, 1.8).foe(x + 10, FY - 1, 'knight').foe(x + 17, FY - 11, 'archer').foe(x + 22, FY - 7, 'bomber').foe(x + 29, FY - 1, 'walker').foe(x + 31, FY - 1, 'runner').pup(x + 17, FY - 5); return 34;
  },
  skyway(b, x, r) {
    // Thin ledges and an updraft over a long spike pit
    b.fill(x, FY, 4, 8).fill(x + 4, FY + 7, 32, 1).fill(x + 4, FY + 6, 32, 1, SPU).fill(x + 36, FY, 4, 8).plat(x + 6, FY - 3, 4).plat(x + 13, FY - 6, 4).fill(x + 20, FY - 4, 4, 1).plat(x + 27, FY - 7, 4).plat(x + 32, FY - 3, 3);
    b.wind(x + 4, FY - 2, 32, 9, 0, -2400).saw(x + 17.5, FY - 11, x + 17.5, FY - 2, 30, 220).saw(x + 25.5, FY - 10, x + 25.5, FY - 2, 30, 200).foe(x + 21, FY - 5, r() < .5 ? 'archer' : 'knight').pup(x + 29, FY - 9); return 40;
  },
  slide(b, x) {
    // An icy staircase down into a cannon of side pads
    b.fill(x, FY, 34, 8).fill(x + 4, FY - 4, 6, 4).fill(x + 4, FY - 5, 6, 1, ICE).fill(x + 10, FY - 2, 5, 2).fill(x + 10, FY - 3, 5, 1, ICE).fill(x + 15, FY, 17, 1, ICE).pad(x + 16, FY - 1, 'r', 1500).fill(x + 22, FY - 9, 8, 1);
    for (let i = 0; i < 3; i++) b.faller(x + 23 + i * 3, FY - 8); b.foe(x + 26, FY - 1, 'brute').foe(x + 25, FY - 10, 'archer'); return 34;
  },
};
const COURSES = [
  ['First Flight', 'canyon', 7, 11], ['Snow Line', 'peak', 21, 14], ['Rooftop Sprint', 'neon', 33, 16], ['Melt Run', 'magma', 48, 18],
  ['Deep Freeze', 'glacier', 52, 20], ['Drowned Road', 'temple', 67, 22], ['Fume Alley', 'toxic', 71, 24], ['Northern Lights', 'aurora', 88, 26],
  ['Bone Highway', 'grave', 93, 28], ['Whiteout', 'factory', 104, 30],
];
function buildCourse(n) {
  const [name, theme, seed, count] = COURSES[clamp(n, 0, COURSES.length - 1)], r = rng(seed * 7919);
  const keys = Object.keys(CHUNKS), order = [];
  let bag = keys.filter(k => n || !['shaft', 'lake', 'rapids', 'fort', 'skyway'].includes(k)).sort(() => r() - .5); // the first course starts gently
  while (order.length < count) {
    if (!bag.length) bag = keys.slice().sort(() => r() - .5);
    const k = bag.pop();
    if (k !== order[order.length - 1]) order.push(k);
  }
  const b = new MapB('course' + n, name, theme, 12 + count * 44 + 20, FY + 8, false);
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
