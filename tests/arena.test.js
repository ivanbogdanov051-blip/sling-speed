// Checks the package for IU Arena in Chromium: node tests/arena.test.js [files launch progress parity online six]
// SLING_ROOT: folder to check (default: this project). SLING_ORIGINAL: folder with the original to compare with (default: the same one).
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), assert = require('assert'), { chromium } = require('playwright'), IU = require('./iu-mock');
const ROOT = process.env.SLING_ROOT || path.join(__dirname, '..'), ORIG = process.env.SLING_ORIGINAL || ROOT, ARENA = path.join(ROOT, 'arena'), SHOTS = path.join(__dirname, 'shots');
const only = process.argv.slice(2), sleep = ms => new Promise(r => setTimeout(r, ms)), text = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
let patience = 60000; // seven games on one computer need longer
const until = async (f, what, ms = patience) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { if (/closed/.test(e.message)) throw e; } if (v) return v; if (Date.now() - t > ms) throw Error('Timed out: ' + what); await sleep(80); } };
const say = (...a) => console.log('  ok ', ...a);

// ---- the two checks from IU's instructions, unchanged ----
async function checkParity(original, arena) {
  async function inspect(page) {
    const controls = await page.evaluate(() => Array.from(
      document.querySelectorAll('button,select,[role="button"]')
    ).filter(e => e.checkVisibility({visibilityProperty:true,opacityProperty:true}))
      .map(e => (e.id || e.getAttribute('aria-label') || e.innerText.trim()) +
        (e.options ? '/' + e.options.length : '') + (e.disabled ? '/disabled' : '')));
    // Observe live contexts without calling getContext() or changing the game.
    const cdp = await page.context().newCDPSession(page);
    const gl = [];
    try {
      for (const type of ['WebGLRenderingContext','WebGL2RenderingContext']) {
        const {result} = await cdp.send('Runtime.evaluate',{expression:'window.'+type+'?.prototype'});
        if (!result.objectId) continue;
        const {objects} = await cdp.send('Runtime.queryObjects',{prototypeObjectId:result.objectId});
        const list = await cdp.send('Runtime.callFunctionOn',{
          objectId:objects.objectId,returnByValue:true,
          functionDeclaration:'function(){return this.filter(g => !g.isContextLost() && g.canvas?.isConnected && g.canvas.checkVisibility({visibilityProperty:true,opacityProperty:true})).map(g => g.canvas.id || "canvas")}'
        });
        if (list.exceptionDetails) throw Error('Cannot inspect WebGL');
        gl.push(...list.result.value.map(id => type + '/' + id));
      }
    } finally { await cdp.detach(); }
    return [...gl,...controls];
  }
  const expected = await inspect(original), actual = await inspect(arena);
  if (!expected.length) throw Error('Add checks for this scene');
  const missing = expected.filter(key => {
    const i = actual.indexOf(key);
    if (i < 0) return true;
    actual.splice(i,1);
    return false;
  });
  if (missing.length) throw Error('Compare with original: ' + missing.join(', '));
}
async function checkLaunch(browser, html, touch) {
  const viewport = touch ? {width:390,height:844} : {width:1280,height:720}
  const ctx = await browser.newContext({viewport, hasTouch:touch, isMobile:touch, offline:true, serviceWorkers:'block'})
  try {
    const page = await ctx.newPage(), issues = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => issues.push(e.name))
    page.on('dialog', d => { issues.push('dialog'); d.dismiss().catch(()=>{}) })
    await ctx.route('**/*', route => { issues.push('external'); return route.abort() })
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><iframe sandbox="allow-scripts allow-pointer-lock" style="border:0;width:100vw;height:100vh"></iframe>')
    const [f] = await Promise.all([
      page.waitForEvent('framenavigated', {predicate: frame => frame.url()==='about:srcdoc'}),
      page.locator('iframe').evaluate((f, code) => { f.srcdoc = code }, html)
    ])
    await f.waitForLoadState()
    const state = () => f.evaluate(async () => {
      const value = await globalThis.IUArenaTest.state()
      if (!['string','number','boolean'].includes(typeof value)) throw Error('state')
      return String(value).slice(0,512)
    })
    const before = await state()
    const start = f.locator('[data-iu-start]').first()
    const r = await start.count() ? await start.boundingBox() : null
    const x = r ? r.x+r.width/2 : viewport.width/2
    const y = r ? r.y+r.height/2 : viewport.height/2
    if (touch) await page.touchscreen.tap(x,y)
    else { await page.mouse.click(x,y); await page.keyboard.press('ArrowRight') }
    await page.waitForTimeout(700)
    if (before === await state()) issues.push('input')
    if (await f.evaluate(() => document.documentElement.scrollWidth > innerWidth+5)) issues.push('width')
    if (issues.length) throw Error(viewport.width+' '+issues.join(', '))
  } finally { await ctx.close() }
}

// ---- helpers ----
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', png: 'image/png' };
const serve = dir => new Promise(done => { const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0, '127.0.0.1', () => done(s)); });
// The page as Arena builds it: one HTML text with everything inside
const inline = () => {
  const css = text(path.join(ARENA, 'style.css')).replace(/url\(([^)"']+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ARENA, f)).toString('base64')})`);
  return text(path.join(ARENA, 'index.html')).replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${text(path.join(ARENA, f))}</script>`);
};
const SIZES = [{ width: 1280, height: 720 }, { width: 390, height: 844 }];
const ctxFor = (b, size, touch = size.width < 500) => b.newContext({ viewport: size, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
// Opens the finished HTML in Arena's sandboxed frame, with the imitation of IU for the given account
async function openIU(b, html, id, size = SIZES[0]) {
  const ctx = await ctxFor(b, size), log = await IU.attach(ctx, id), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(Math.max(30000, patience)); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await ctx.route('**/*', r => { errors.push('external ' + r.request().url()); return r.abort(); });
  await page.setContent('<body style="margin:0"><iframe sandbox="allow-scripts allow-pointer-lock" style="border:0;width:100vw;height:100vh"></iframe>');
  const [f] = await Promise.all([page.waitForEvent('framenavigated', { predicate: q => q.url() === 'about:srcdoc' }), page.locator('iframe').evaluate((q, c) => { q.srcdoc = c; }, html)]); await f.waitForLoadState();
  return { ctx, page, f, log, errors, id, ev: (g, a) => f.evaluate(g, a), async close() { IU.close(f); await ctx.close(); } };
}

// ---- 1. what is in the package ----
function files() {
  const { build } = require(path.join(ROOT, 'tools', 'build-arena.js')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-')), list = build(ROOT, tmp);
  try { for (const f of list) assert(f.endsWith('.woff2') ? fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(path.join(ARENA, f))) : text(path.join(tmp, f)) === text(path.join(ARENA, f)), 'arena/ is out of date: ' + f + '. Run npm run build'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const have = fs.readdirSync(ARENA, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => path.relative(ARENA, path.join(d.parentPath, d.name)).replace(/\\/g, '/'));
  assert.deepStrictEqual(have.sort(), [...list].sort()); assert(have.length <= 96); for (const f of have) assert(/^[A-Za-z0-9._/-]+$/.test(f), f);
  for (const f of have.filter(f => /^js\//.test(f) && f !== 'js/arena.js')) assert(text(path.join(ARENA, f)) === text(path.join(ROOT, f)), f + ' differs from the site');
  const html = inline(), all = have.filter(f => /\.(js|html|css)$/.test(f)).map(f => text(path.join(ARENA, f))).join('\n'); assert(Buffer.byteLength(html) < 16 * 1048576);
  for (const re of [/\bfetch\s*\(/, /WebSocket|XMLHttpRequest|EventSource|sendBeacon/, /\bWorker\b/, /\beval\s*\(|new Function/, /\bimport\b\s*[({'"*]/, /<iframe|<form|<a /i, /window\.open|location\s*=|location\.(href|assign|replace)/, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, /rel="(manifest|preconnect|icon)/, /\basync\b[^\n]*<\/script|type="module"/, /\bPeer\b/]) assert(!re.test(all), 'not allowed in Arena: ' + re + ' ' + (all.match(re) || [''])[0]);
  say(`${have.length} files, ${(Buffer.byteLength(html) / 1048576).toFixed(2)} MB in one page; the game code is the same as on the site`);
}

// ---- 2. launch, one real round, sound, playing time ----
async function launch(b, plain) {
  const html = inline(); await checkLaunch(plain, html, false); await checkLaunch(plain, html, true); say('checkLaunch 1280x720 with a mouse, 390x844 with a finger');
  for (const size of SIZES) {
    const touch = size.width < 500, g = await openIU(b, html, 'solo' + size.width, size), timed = () => g.ev(() => document.documentElement.dataset.iuPlaying), st = () => g.ev(() => IUArenaTest.state()); assert.strictEqual(await until(timed, 'menu'), 'false');
    const press = async s => { const r = await g.f.locator(s).first().boundingBox(); if (touch) await g.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else await g.page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
    await press('[data-iu-start]'); await until(async () => await st() === 'play:0' && await g.ev(() => game.phase === 'play'), 'start'); assert.strictEqual(await timed(), 'true');
    // drag back and let go, like a player
    const [cx, cy] = [size.width / 2, size.height / 2], drag = async (dx, dy) => { if (!touch) { await g.page.mouse.move(cx, cy); await g.page.mouse.down(); await g.page.mouse.move(cx + dx, cy + dy, { steps: 6 }); await sleep(250); await g.page.mouse.up(); return; } const c = await g.ctx.newCDPSession(g.page), t = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] }); await t('touchStart', cx, cy); for (let i = 1; i <= 6; i++) await t('touchMove', cx + dx * i / 6, cy + dy * i / 6); await sleep(250); await t('touchEnd'); await c.detach(); };
    const x0 = await g.ev(() => game.w.players[0].x); await drag(-110, 60); await until(async () => await st() === 'play:1', 'a sling'); await until(async () => Math.abs(await g.ev(() => game.w.players[0].x) - x0) > 40, 'the square flies');
    if (!touch) { await g.page.keyboard.down('ArrowRight'); await sleep(300); await g.page.keyboard.up('ArrowRight'); await until(async () => await st() === 'play:2', 'keyboard sling'); await g.page.keyboard.press('Space'); }
    else await press('.slot.shield'); await until(() => g.ev(() => game.w.players[0].shT > 0 || game.w.players[0].shCd > 0), 'shield');
    assert.strictEqual(await g.ev(() => Snd.ac && Snd.ac.state), 'running'); assert((await g.ev(() => Object.keys(Snd.last))).length > 0, 'sounds are played');
    await press('#pauseBtn'); await until(async () => await timed() === 'false', 'pause stops the clock'); await g.f.getByText('Resume').click(); await until(async () => await timed() === 'true', 'resume');
    await g.ev(() => { game.nextUp = game.w.clock; }); await until(() => g.f.locator('#cards .card').first().isVisible(), 'upgrade cards'); await sleep(700); await press('#cards .card'); await until(() => g.ev(() => game.phase === 'play' && game.w.players[0].upList.length === 1), 'upgrade taken');
    await g.ev(() => { const w = game.w, p = w.players[0]; p.phoenix = 0; w.enemies = []; const i = setInterval(() => { if (p.dead || game.w !== w) clearInterval(i); else if (p.shT <= 0 && p.inv <= 0) w.hurtP(p, 999, null, {}); }, 50); });
    await until(async () => /^over/.test(await st()), 'the end').catch(async e => { throw Error(e.message + ' ' + JSON.stringify(await g.ev(() => { const p = game.w.players[0], f = performance.now(); return { state: IUArenaTest.state(), clock: game.w.clock, over: game.w.over, dead: p.dead, hp: p.hp, ups: p.upList, shield: p.shT, inv: p.inv, hold: game.hold, fps: game.fps, now: f }; }))); }); await until(async () => await timed() === 'false', 'the end stops the clock'); await until(() => g.f.getByText('Play again').isVisible(), 'result'); await g.f.getByText('Play again').click(); await until(async () => /^play:0/.test(await st()) && await timed() === 'true', 'second round');
    assert.deepStrictEqual(g.errors, []); assert.deepStrictEqual(g.log.faults, []); await g.close(); say(`${size.width}x${size.height}: start, slings, shield, sound, pause, upgrade, result, play again, playing time`);
  }
}

// ---- 3. progress ----
async function progress(b) {
  const html = inline(), dig = g => g.ev(() => IUArenaTest.progress()), KEY = 'progress.v1'; let a = await openIU(b, html, 'anna'); const blank = await dig(a);
  await a.f.locator('#modes button').nth(1).click(); await a.f.locator('#name').selectOption('Comet'); await a.f.locator('#skins button').nth(3).click(); await a.f.locator('[data-iu-start]').click(); await until(() => a.ev(() => game.phase === 'play'), 'play');
  await a.ev(() => { game.w.clock = 61.5; game.finish({ win: 0 }); game.finish({ win: 0 }); }); const saved = await a.ev(() => IUArenaTest.save()); assert.notStrictEqual(saved, blank); assert(/^rush/.test(saved) && /\|Comet\|3\|1\|61\.5\|/.test(saved), saved); await sleep(300); assert(await a.ev(() => Plat.rev > 0), 'IU confirmed');
  const other = await openIU(b, html, 'boris', SIZES[1]); assert.strictEqual(await dig(other), blank); await other.close();
  const phone = await openIU(b, html, 'anna', SIZES[1]); assert.strictEqual(await dig(phone), saved); say('saved, invisible to another account, back on another device before the first tap: ' + saved);
  // the phone sets a better time and turns the music down; then the old tab saves again
  await phone.ev(() => { Store.d.best['rush:course0'] = 50; Store.d.best['survival:peak'] = 90; Store.save(); Plat.flush(); }); await sleep(200);
  await a.ev(v => { IUArena.storage.setItem('progress.v1', v); Store.save(); Plat.flush(); }, IU.store('anna')[KEY]); await sleep(200); let d = JSON.parse(IU.store('anna')[KEY]); assert.strictEqual(d.best['rush:course0'], 50); assert.strictEqual(d.best['survival:peak'], 90); await a.close(); await phone.close(); say('an old tab does not take back newer records');
  IU.store('anna')[KEY] = JSON.stringify({ v: 1, best: { 'rush:course0': -5, 'x:y': 3, 'duel:peak': '9', 'survival:peak': 44 }, seen: { nope: 1, sling3: 1 }, name: 'some typed text', skin: 99, cfg: { mode: 'hack', arena: 7 }, set: { mus: 50 } });
  a = await openIU(b, html, 'anna'); d = await a.ev(() => Store.d); assert.deepStrictEqual(d.best, { 'survival:peak': 44 }); assert.strictEqual(d.name, 'Square'); assert.strictEqual(d.skin, 0); assert.strictEqual(d.cfg.mode, 'survival'); assert.strictEqual(d.set.mus, .45); assert(!d.seen.nope); assert.deepStrictEqual(a.errors, []); await a.close();
  IU.store('anna')[KEY] = '{broken'; a = await openIU(b, html, 'anna'); assert.strictEqual(await dig(a), blank); await sleep(150); assert.strictEqual(IU.store('anna')[KEY + '.damaged'], '{broken'); await a.close();
  const later = IU.store('anna')[KEY] = JSON.stringify({ v: 2, best: { 'survival:peak': 70 }, extra: 1 }); a = await openIU(b, html, 'anna'); await a.ev(() => { Store.save(); Plat.flush(); }); await sleep(150); assert.strictEqual(IU.store('anna')[KEY], later); await a.close(); say('wrong types, damaged text and a newer format are handled without losing the old data');
}

// ---- 4. the site next to the package ----
async function parity(b) {
  fs.mkdirSync(SHOTS, { recursive: true }); const s1 = await serve(ORIG), s2 = await serve(ARENA), url = s => `http://127.0.0.1:${s.address().port}/`;
  // colours of the game canvas on a 24x14 grid, taken right after a frame
  const grid = p => p.evaluate(() => new Promise(done => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = 24; c.height = 14; const x = c.getContext('2d'); x.drawImage(document.getElementById('cv'), 0, 0, 24, 14); done([...x.getImageData(0, 0, 24, 14).data]); })));
  const canvases = p => p.evaluate(() => [...document.querySelectorAll('canvas')].filter(c => c.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(c => [c.id || 'map picture', c.width, c.height].join(' ')));
  try {
    for (const size of SIZES) {
      const pages = []; for (const s of [s1, s2]) { const ctx = await ctxFor(b, size), page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); if (s === s2) await IU.attach(ctx, 'parity' + size.width); await page.goto(url(s)); pages.push(page); }
      const [o, a] = pages, both = f => Promise.all(pages.map(f)), ev = (f, x) => both(p => p.evaluate(f, x)); let n = 0; const worst = [0, ''];
      const scene = async (name, picture) => {
        await sleep(350);
        await both(p => p.screenshot({ path: path.join(SHOTS, `${size.width}-${String(n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}-${p === o ? 'site' : 'arena'}.png`) })); n++;
        await checkParity(o, a); assert.deepStrictEqual(await canvases(a), await canvases(o), name + ': canvases');
        if (picture) { const [g, h] = await both(grid), diff = g.reduce((s, v, i) => s + Math.abs(v - h[i]), 0) / g.length; if (diff > worst[0]) { worst[0] = diff; worst[1] = name; } assert(diff < picture, `${name}: the picture differs by ${diff.toFixed(1)}`); }
      };
      const play = async cfg => { await ev(c => { Store.d.taught = 1; game.launch(c); }, cfg); await both(p => until(() => p.evaluate(() => game.phase === 'play'), 'play')); await ev(() => { game.nextUp = 1e9; }); };
      // same place, same moment, then frozen: what is drawn must be the same
      const stage = (foes, ups) => ev(([foes, ups]) => { const w = game.w, p = w.players[0]; w.spawnOff = true; w.enemies = []; w.zones = []; w.projs = []; w.picks = []; Fx.clear(); p.x = w.pw * .3; p.y = w.ph * .5; p.vx = p.vy = 0; p.rot = 0; p.st.frz = p.st.stun = 0; game.r.cam.x = p.x; game.r.cam.y = p.y; p.cx = p.x + 260; p.cy = p.y; p.hp = 100; p.inv = 0; p.abil = []; p.up = {}; p.upList = []; ups.forEach(u => giveUpgrade(w, p, u)); foes.forEach((k, i) => { const e = w.addEnemy(k, p.x + (i % 2 ? -1 : 1) * (70 + 45 * i), p.y - 30 - (i % 3) * 40); if (e) { e.spawnT = 0; e.cd = 9; } }); w.t = 5; w.tt = 5; game.r.t = 5; game.r.aurT = undefined; game.paused = true; }, [foes, ups]);
      await sleep(600); for (const m of [0, 1, 2]) { await both(p => p.locator('#modes button').nth(m).click()); await scene('menu ' + ['survival', 'rush', 'duel'][m]); } await both(p => p.locator('#modes button').nth(0).click());
      for (const k of ['codex', 'help', 'settings']) { await both(p => p.locator(`[data-open=${k}]`).click()); await scene(k); if (k === 'settings') await both(p => p.locator('#panel').getByText('High', { exact: true }).click()); /* otherwise a busy computer lowers the resolution on one page only */ await both(p => p.locator('#panel .btn').last().click()); }
      for (const [i, id] of (await o.evaluate(() => ARENAS.map(q => q[0]))).entries()) { await play({ mode: 'survival', diff: 1, map: id, who: 'solo' }); await stage([], []); await scene('survival ' + id, 5); if (i === 0) { await ev(() => { game.paused = false; }); await ev(() => game.pause()); await scene('pause'); await ev(() => game.resume()); } }
      const kinds = await o.evaluate(() => Object.keys(ENEMY)), abil = await o.evaluate(() => Object.keys(ABIL)); assert.deepStrictEqual(await a.evaluate(() => [Object.keys(ENEMY), Object.keys(ABIL), UPS.map(u => u.id), COURSES.length, ARENAS.length]), await o.evaluate(() => [Object.keys(ENEMY), Object.keys(ABIL), UPS.map(u => u.id), COURSES.length, ARENAS.length]));
      for (let i = 0; i < kinds.length; i += 6) { await play({ mode: 'survival', diff: 1, map: 'rooftops', who: 'solo' }); await stage(kinds.slice(i, i + 6), []); await scene('enemies ' + i / 6, 5); }
      for (const l of [['storm', 'saw', 'ball'], ['volcano', 'kite', 'umbrella'], ['whale', 'merry', 'campfire']]) { await play({ mode: 'survival', diff: 1, map: 'glacier', who: 'solo' }); await stage(['brute', 'walker', 'archer'], l.map(q => 'a:' + q)); const made = await ev(() => { game.paused = false; for (let i = 0; i < 3; i++) game.act('a', i); game.w.players[0].abil.forEach(q => { q.cd = 0; q.n = 1; }); /* the buttons show seconds: same on both */ return [game.w.zones.map(z => z.k + z.n), game.w.projs.map(z => z.k), game.w.timers.length]; }); assert.deepStrictEqual(made[1], made[0]); await scene('abilities ' + l.join(' '), 60); /* lightning and sparks are random; what was made is compared exactly above */ } assert(abil.length > 200);
      await ev(() => { game.paused = false; game.nextUp = game.w.clock; }); await both(p => until(() => p.evaluate(() => game.phase === 'pick'), 'cards'));
      // cards are random: compare how many there are, then the control names after giving both pages the same offer
      const offer = await o.evaluate(() => game.pend.ids[0]); await a.evaluate(l => { game.pend.ids[0] = l; game.showPick(); }, offer); await scene('upgrade cards'); await both(p => p.locator('#cards .card').first().click()); await both(p => until(() => p.evaluate(() => game.phase === 'play'), 'after cards')); assert.deepStrictEqual(await a.evaluate(() => game.w.players[0].upList), await o.evaluate(() => game.w.players[0].upList)); await scene('after the upgrade');
      await ev(() => { game.w.clock = 40; game.finish({ win: -1 }); }); await sleep(1000); await scene('survival result');
      for (const i of [0, 4, 9]) { await play({ mode: 'rush', diff: 1, map: 'course' + i, who: 'solo' }); await stage([], []); await scene('rush course ' + i, 5); } await ev(() => { game.paused = false; game.w.clock = 50; game.w.won = true; }); await sleep(1100); await scene('rush result');
      await play({ mode: 'duel', diff: 1, map: 'peak', who: 'bot' }); await scene('duel with a bot'); await ev(() => { game.w.players[0].kos = 5; }); await sleep(1100); await scene('duel result'); await play({ mode: 'survival', diff: 1, map: 'temple', who: 'bot' }); await scene('co-op with a bot');
      await ev(() => { game.toMenu(); }); await both(p => p.locator('#online').click()); await scene('looking for a player');
      await both(p => p.getByText('Invite friends').click()); await sleep(300); let miss = ''; try { await scene('playing with a friend'); } catch (e) { miss = e.message; } assert.strictEqual(miss, 'Compare with original: Send the link again'); assert(await a.getByText('Copy the code').isVisible()); await both(p => p.screenshot({ path: path.join(SHOTS, `${size.width}-${n}-friend-${p === o ? 'site' : 'arena'}.png`) })); await ev(() => game.toMenu());
      assert.deepStrictEqual([o.errs, a.errs], [[], []]); for (const p of pages) await p.context().close(); say(`${size.width}x${size.height}: ${n} scenes match, largest picture difference ${worst[0].toFixed(1)} of 255 (${worst[1]}); one known difference: a code instead of a link for a friend`);
    }
  } finally { s1.close(); s2.close(); }
}

// ---- 5. online, against the local imitation of IU ----
async function online(b) {
  const html = inline(), both = (l, f) => Promise.all(l.map(f)), playing = g => until(() => g.ev(() => isOnline() && game.phase === 'play'), g.id + ' plays'), slings = g => g.ev(() => game.got);
  const role = (l, r) => (async () => { for (const g of l) if (await g.ev(() => game.role) === r) return g; })(), start = async (l, i) => { for (const g of l) { await g.ev(() => { Store.d.taught = 1; }); await g.f.locator('#modes button').nth(i).click(); await g.f.locator('#online').click(); } await both(l, playing); };
  // the way Arena checks it: single player first, then join in both windows
  let p = await openIU(b, html, 'p1'), q = await openIU(b, html, 'p2', SIZES[1]); await both([p, q], async g => { await g.f.locator('[data-iu-start]').click(); await until(() => g.ev(() => game.phase === 'play'), 'solo'); });
  assert(await p.ev(() => IUArenaTest.join())); assert(await q.ev(() => IUArenaTest.join())); for (const [x, y] of [[p, q], [q, p]]) { const n = await y.ev(() => IUArenaTest.received()); assert(await x.ev(() => IUArenaTest.send())); await until(async () => await y.ev(() => IUArenaTest.received()) > n, 'received'); }
  say('IUArenaTest: join from a single-player game, send, received in both directions'); await p.close(); await q.close();

  for (const [i, mode] of ['survival', 'rush', 'duel'].entries()) {
    p = await openIU(b, html, 'p1'); q = await openIU(b, html, 'p2', SIZES[1]); await start([p, q], i); const h = await role([p, q], 'host'), g = await role([p, q], 'guest'); assert(h && g); const t0 = Date.now(), s0 = [h.log.sent, g.log.sent];
    // the guest's sling moves its square on the host's screen
    await h.ev(() => { game.w.spawnOff = true; game.w.enemies = []; game.nextUp = 1e9; }); const x0 = await h.ev(() => game.w.players[1].x), n = await slings(h); IU.person(g.f).dup = true; const dir = await g.ev(() => game.w.players[1].x > game.w.pw / 2 ? -1 : 1); await g.ev(d => game.release(d * .8, -.6, .8), dir); await until(async () => Math.abs(await h.ev(() => game.w.players[1].x) - x0) > 60, 'the guest moves on the host'); await sleep(400); assert.strictEqual(await slings(h), n + 1, 'a repeated message is ignored'); IU.person(g.f).dup = false;
    await sleep(2500); await until(async () => { const l = await both([h, g], c => c.ev(() => game.w.players.map(p => [p.x, p.y]))); return l[0].every(([x, y], k) => Math.hypot(x - l[1][k][0], y - l[1][k][1]) < 60); }, 'both see both players in the same place'); const sec = (Date.now() - t0) / 1000, rate = [(h.log.sent - s0[0]) / sec, (g.log.sent - s0[1]) / sec];
    // both choose an upgrade; a repeated choice gives nothing extra
    await h.ev(() => { game.nextUp = game.w.clock; }); await both([h, g], c => until(() => c.f.locator('#cards .card').first().isVisible(), 'cards')); await sleep(700); IU.person(g.f).dup = true; await g.f.locator('#cards .card').first().click(); IU.person(g.f).dup = false; await h.f.locator('#cards .card').first().click(); await both([h, g], playing); await sleep(300); const ups = await h.ev(() => game.w.players.map(p => p.upList.length)); assert.deepStrictEqual(await g.ev(() => game.w.players.map(p => p.upList.length)), ups); assert.deepStrictEqual(ups, [1, 1]);
    // result on both sides, rematch by the host, the guest leaves
    await h.ev(m => { const w = game.w; if (m === 'duel') w.players[1].kos = 5; else if (m === 'rush') { w.clock = 33; w.won = true; } else game.finish({ win: -1 }); }, mode); await both([h, g], c => until(() => c.f.locator('#panel .stats').isVisible(), 'result')); if (mode === 'duel') assert(await g.f.getByText('You win the duel').isVisible());
    await h.f.locator('#panel .row button').first().click(); await both([h, g], playing); await g.ev(() => game.toMenu()); await until(() => h.ev(() => !isOnline() && !!game.w.players[1].ai), 'a bot takes over'); assert.strictEqual(IU.room(h.f), null);
    assert.deepStrictEqual([h.errors, g.errors, h.log.faults, g.log.faults], [[], [], [], []]); say(`${mode}: moves, repeated messages, upgrades, result, rematch, leaving; ${rate.map(r => r.toFixed(0)).join(' and ')} messages a second, longest ${Math.max(h.log.big, g.log.big)} characters`); assert(Math.max(...rate) < 24); await p.close(); await q.close();
  }

  // connection problems
  p = await openIU(b, html, 'p1'); q = await openIU(b, html, 'p2'); await start([p, q], 0); let h = await role([p, q], 'host'), g = await role([p, q], 'guest'); await h.ev(() => { game.w.spawnOff = true; game.w.enemies = []; game.nextUp = 1e9; });
  for (const [who, gone] of [[g, true], [g, false], [h, true], [h, false]]) {
    IU.drop(who.f, gone); await both([h, g], c => until(() => c.ev(() => !!game.hold), 'frozen')); await until(() => who.ev(() => document.documentElement.dataset.iuPlaying === 'false'), 'the clock stops'); const c0 = await h.ev(() => game.w.clock); await sleep(500); assert(Math.abs(await h.ev(() => game.w.clock) - c0) < .05, 'time stands still');
    await h.ev(() => { const w = game.w, i = w.tiles.findIndex(t => t === SOLID); w.tiles[i] = E; w.brk = i; }); const br = await h.ev(() => game.w.brk); IU.restore(who.f); await both([h, g], c => until(() => c.ev(() => !game.hold && game.phase === 'play'), 'goes on')); await until(() => g.ev(i => game.w.tiles[i] === E, br), 'missed changes arrive'); const n = await slings(h); await until(() => g.ev(() => game.w.players[1].slings > 0 && !game.w.players[1].dead), 'can sling'); await g.ev(() => game.release(.3, -.9, .5)); await until(async () => await slings(h) > n, 'actions arrive again');
  }
  say('connection lost and back, both players, listed by IU or not: frozen, then up to date'); assert.strictEqual(await h.ev(() => game.role), 'host'); assert.strictEqual(await g.ev(() => game.role), 'guest');
  IU.move(IU.room(h.f)); await sleep(400); assert.deepStrictEqual([await h.ev(() => [game.role, game.phase, game.hold]), await g.ev(() => [game.role, game.phase, game.hold])], [['host', 'play', ''], ['guest', 'play', '']]); IU.move(IU.room(h.f)); say('IU names another host in the middle of a match: it goes on');
  // the guest loses the connection while choosing, and gets the choice again
  await h.ev(() => { game.nextUp = game.w.clock; }); await until(() => g.f.locator('#cards .card').first().isVisible(), 'cards'); IU.drop(g.f, true); await until(() => g.ev(() => !!game.hold), 'frozen'); await sleep(300); IU.restore(g.f); await until(() => g.ev(() => !game.hold), 'back'); await sleep(700); await g.f.locator('#cards .card').first().click(); await h.f.locator('#cards .card').first().click(); await both([h, g], playing); assert.deepStrictEqual(await h.ev(() => game.w.players.map(p => p.upList.length)), [1, 1]);
  // the guest reloads the page and presses Play online again
  const gid = g.id; await g.ctx.close(); { const r = IU.room(h.f); r.in = r.in.filter(c => c.id !== gid); await h.ev(([t, m]) => __iuEvent(t, m), ['room', { self: h.id, players: [{ id: h.id }], host: h.id, mode: r.mode, limit: 2 }]); } g = await openIU(b, html, gid); await g.f.locator('#online').click(); await both([h, g], playing); await until(() => g.ev(() => game.w.players[1].upList.length === 1), 'gets its upgrades back'); say('reloading the page brings the guest back into the same match, with its upgrades');
  // gone for good
  await g.ctx.close(); IU.room(h.f).in = IU.room(h.f).in.filter(c => c.id !== gid); await until(() => h.ev(() => !!game.hold), 'waits'); await until(() => h.ev(() => !isOnline() && game.phase === 'play' && !!game.w.players[1].ai), 'a bot takes over', 40000); assert.deepStrictEqual(h.errors, []); await h.close(); say('nobody comes back: a bot takes over');

  // private rooms: two codes at once, a third player, a wrong code
  const l = []; for (const id of ['a1', 'a2', 'b1', 'b2', 'c1']) l.push(await openIU(b, html, id)); const codes = []; for (const i of [0, 2]) { await l[i].f.locator('#online').click(); await l[i].f.getByText('Invite friends').click(); codes.push((await l[i].f.locator('#roomCode').textContent())); } assert.notStrictEqual(codes[0], codes[1]);
  const type = async (g, code) => { if (!await g.f.locator('#codeIn').isVisible()) { await g.f.locator('#online').click(); await g.f.getByText('I have a code').click(); } await g.f.locator('#codeIn').fill(code); await g.f.locator('#panel .big').click(); };
  await type(l[1], '12'); assert(await l[1].f.getByText('A code has 12 characters').isVisible()); await type(l[1], codes[0].toLowerCase()); await type(l[3], codes[1]); await both(l.slice(0, 4), playing); assert.deepStrictEqual(await both(l.slice(0, 4), c => c.ev(() => [...Net.links.keys()].join())), ['a2', 'a1', 'b2', 'b1']);
  await type(l[4], codes[0]); await playing(l[4]); assert.strictEqual(await l[0].ev(() => game.w.players.length), 3); assert.strictEqual(await l[2].ev(() => game.w.players.length), 2); for (const c of l) { assert.deepStrictEqual([c.errors, c.log.faults], [[], []]); await c.close(); } say('two private rooms stay apart, a third friend joins the running game of the right one');
  // different modes are not mixed; the preview without IU says so
  p = await openIU(b, html, 'p1'); q = await openIU(b, html, 'p2'); await p.f.locator('#modes button').nth(0).click(); await p.f.locator('#online').click(); await q.f.locator('#modes button').nth(1).click(); await q.f.locator('#online').click(); await sleep(1500); assert.deepStrictEqual([await p.ev(() => game.phase), await q.ev(() => game.phase)], ['menu', 'menu']); await p.close(); await q.close(); say('players in different modes are not matched');
}

// ---- 6. six players in one game, against the same imitation ----
async function six(b) {
  patience = 180000; const html = inline(), SMALL = { width: 520, height: 320 }, all = (l, f) => Promise.all(l.map(f)), playing = g => until(() => g.ev(() => isOnline() && game.phase === 'play' && !game.hold), g.id + ' plays');
  const enter = async (id, mode = 0) => { const g = await openIU(b, html, id, SMALL); await g.ev(() => { Store.d.taught = 1; Store.d.set.q = 'low'; game.applySettings(); }); await g.f.locator('#modes button').nth(mode).click(); await g.f.locator('#online').click(); return g; };
  const names = g => g.ev(() => game.w.players.map(p => p.name)), same = async (l, what) => { const n = await names(l[0]); for (const g of l) await until(async () => JSON.stringify(await names(g)) === JSON.stringify(n), g.id + ': ' + what); return n; };
  const together = l => until(async () => { const p = await all(l, g => g.ev(() => game.w.players.map(p => [p.x, p.y]))); return p.every(a => a.length === p[0].length && a.every(([x, y], i) => Math.hypot(x - p[0][i][0], y - p[0][i][1]) < 90)); }, 'everyone sees everyone in the same place');
  const pickAll = async (h, l) => { await h.ev(() => { game.nextUp = game.w.clock; }); for (const g of l) { await until(() => g.f.locator('#cards .card').first().isVisible(), g.id + ' cards'); await sleep(120); await g.f.locator('#cards .card').first().click(); } await all(l, playing); };
  const quiet = h => h.ev(() => { game.w.spawnOff = true; game.w.enemies = []; game.w.picks = []; game.nextUp = 1e9; });
  // two start, the others come in one by one while the match runs
  const l = [await enter('s1'), await enter('s2')]; await all(l, playing); const h = l[0]; assert.strictEqual(await h.ev(() => game.role), 'host'); await quiet(h); await pickAll(h, l); await quiet(h);
  for (const id of ['s3', 's4', 's5', 's6']) { const g = await enter(id); await playing(g); l.push(g); }
  assert.deepStrictEqual(await same(l, 'names'), ['Square', 'Square 2', 'Square 3', 'Square 4', 'Square 5', 'Square 6']); assert.deepStrictEqual(await all(l, g => g.ev(() => game.me)), [0, 1, 2, 3, 4, 5]); assert.strictEqual(new Set(await h.ev(() => game.w.players.map(p => p.skin))).size, 6);
  const ups = g => g.ev(() => game.w.players.map(p => p.upList.join())); assert((await h.ev(() => game.w.players.map(p => p.upList.length))).every(n => n === 1), 'late players catch up'); for (const g of l) await until(async () => JSON.stringify(await ups(g)) === JSON.stringify(await ups(h)), 'upgrades'); await together(l); say('two start, four more join while the match runs: own names, colours and places, as many upgrades as the others');
  // everyone's sling moves the right square on every screen
  for (const [i, g] of l.entries()) { await until(() => g.ev(() => { const p = game.w.players[game.me]; return !p.dead && p.slings > 0; }), 'can sling'); const n = await h.ev(i => game.w.players[i].slingN, i); await g.ev(() => game.release(game.w.players[game.me].x > game.w.pw / 2 ? -.7 : .7, -.7, .7)); await until(async () => await h.ev(i => game.w.players[i].slingN, i) > n, g.id + ' slings on the host'); } await sleep(2500); await together(l);
  const s0 = l.map(g => g.log.sent), t0 = Date.now(); await h.ev(() => { game.w.spawnOff = false; game.w.clock = 400; }); await sleep(8000); const rate = l.map((g, i) => (g.log.sent - s0[i]) / (Date.now() - t0) * 1000); assert(Math.max(...rate) < 24, 'too many messages: ' + rate); say('all six move; ' + rate.map(r => r.toFixed(0)).join(', ') + ' messages a second, longest ' + Math.max(...l.map(g => g.log.big)) + ' characters'); await quiet(h); await h.ev(() => { for (const p of game.w.players) p.hp = p.maxhp; });
  // everyone chooses, only then it goes on
  const before = await h.ev(() => game.w.players.map(p => p.upList.length)); await pickAll(h, l); await quiet(h); await sleep(300); assert(await h.ev(b => game.w.players.every((p, i) => p.upList.length > b[i]), before)); for (const g of l) await until(async () => JSON.stringify(await ups(g)) === JSON.stringify(await ups(h)), 'upgrades after the choice'); say('six choose at once');
  // one loses the connection: the others go on, a bot helps out, then the place is given back
  IU.drop(l[2].f, true); await until(() => h.ev(() => !!game.w.players[2].ai), 'a bot stands in'); const c0 = await h.ev(() => game.w.clock); await until(async () => await h.ev(() => game.w.clock) > c0 + .5, 'the others go on'); assert(await h.ev(() => !game.hold && !!game.w.players[2].ai), 'a bot is still standing in'); IU.restore(l[2].f); await until(() => h.ev(() => !game.w.players[2].ai), 'back in its place'); await playing(l[2]); await quiet(h); await together(l); say('one connection is lost and comes back: nobody else has to wait');
  // a seventh finds no room here; one leaves, a bot takes over, and the next one to come takes that place with its upgrades
  const x = await enter('s7'); await sleep(1500); assert.strictEqual(await x.ev(() => game.phase), 'menu'); await x.close(); const had = (await ups(h))[4]; await l[4].ev(() => game.toMenu()); await until(async () => (await names(h))[4] === 'Square 5 (bot)', 'bot'); await same(l.filter(g => g !== l[4]), 'a bot takes over'); await l[4].close(); l[4] = await enter('s8'); await playing(l[4]); assert.strictEqual(await l[4].ev(() => game.me), 4); assert.strictEqual((await ups(l[4]))[4], had); await same(l, 'the new player'); assert(!(await names(h))[4].includes('bot')); say('a seventh waits elsewhere; a place that gets free goes to the next one');
  // results, somebody comes between two rounds, next round
  await l[5].close(); await until(() => h.ev(() => game.party.length === 4), 'five left', 40000).catch(() => {}); await h.ev(() => { game.w.players[3].score = 5000; game.finish({ win: -1 }); }); const five = l.slice(0, 5); await all(five, g => until(() => g.f.locator('#panel .table li').first().isVisible(), 'table')); assert.strictEqual(await l[1].f.locator('#panel .table li').count(), 6); assert(/5,000/.test(await l[1].f.locator('#panel .table li').first().textContent()));
  l[5] = await enter('s9'); await until(() => l[5].f.getByText('The next round starts soon').isVisible(), 'waits for the next round'); await h.f.getByText('Play again').click(); await all(l, playing); assert.strictEqual((await same(l, 'next round')).length, 6); assert((await h.ev(() => game.w.players.map(p => p.upList.length))).every(n => !n)); say('table of results, and the next round with somebody new');
  // the host leaves: the other five find each other again
  await h.ev(() => game.toMenu()); const rest = l.slice(1); await all(rest, g => until(() => g.ev(() => isOnline() && game.phase === 'play' && game.w.players.length === 5), g.id + ' plays again')); assert.strictEqual((await all(rest, g => g.ev(() => game.role))).filter(r => r === 'host').length, 1); say('the host leaves: the other five are together again in a new match');
  for (const g of l) { assert.deepStrictEqual([g.errors, g.log.faults], [[], []]); await g.close(); }
  // duel for three, private: a full room, everyone for themselves
  const d = [await enter('d1', 2)]; await d[0].f.getByText('Invite friends').click(); const code = await d[0].f.locator('#roomCode').textContent(), type = async g => { await g.f.getByText('I have a code').click(); await g.f.locator('#codeIn').fill(code); await g.f.locator('#panel .big').click(); };
  for (const id of ['d2', 'd3']) { const g = await enter(id, 2); await type(g); await playing(g); d.push(g); } await quiet(d[0]); assert.deepStrictEqual(await d[2].ev(() => game.w.players.map(p => p.team)), [0, 1, 2]); await d[1].ev(() => game.pause()); assert.strictEqual(await d[1].f.locator('#roomCode').textContent(), code); await d[1].ev(() => game.resume());
  for (let i = 0; i < 5; i++) await d[0].ev(() => { const w = game.w, [a, b, c] = w.players; for (const p of [b, a]) { p.dead = false; p.hp = 5; p.inv = p.shT = p.phoenix = 0; } if (c.kos < 5) w.hurtP(b, 99, c, {}); }); await all(d, g => until(() => g.f.locator('#panel .table li').first().isVisible(), 'duel result')); assert(await d[2].f.getByText('You win the duel').isVisible()); for (const g of d.slice(0, 2)) assert(await g.f.getByText('Square 3 wins').isVisible());
  for (const id of ['d4', 'd5', 'd6']) { const g = await enter(id, 2); await type(g); d.push(g); } await until(() => d[0].ev(() => game.party.length === 5), 'six in the room'); const e = await enter('d7', 2); await type(e); await until(() => e.f.getByText('This room is already full.').isVisible(), 'full'); await e.f.getByText('Try again').click(); await until(() => e.f.getByText('Try again').isVisible(), 'still full'); d.push(e);
  for (const g of d) { assert.deepStrictEqual([g.errors, g.log.faults], [[], []]); await g.close(); } say('duel for three with a code: the winner is named on every screen; the seventh friend is told the room is full');
}

(async () => {
  // checkLaunch runs in Chromium as it comes. The long scenarios use the graphics card, so that two games at once run at normal speed
  const t = Date.now(), plain = await chromium.launch(), b = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] }), want = n => !only.length || only.includes(n);
  try { for (const [n, f] of Object.entries({ files, launch, progress, parity, online, six })) if (want(n)) { console.log(n + (n === 'online' || n === 'six' ? ' (local imitation of IU, not the real service)' : '')); await f(b, plain); } console.log(`arena tests passed in ${Math.round((Date.now() - t) / 1000)} s`); }
  catch (e) { console.error('FAILED', e); process.exitCode = 1; } finally { await b.close(); await plain.close(); }
})();
