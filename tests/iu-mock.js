// LOCAL IMITATION of the IU Arena service, for tests only. It follows the published guide (v1) and refuses what the
// guide forbids. The real service may behave differently in ways the guide does not mention.
const accounts = new Map(), rooms = [], people = new Map(); let count = 0;
const page = () => {
  if (globalThis.IUArena) return; const h = {}, store = globalThis.__iuStore || {}, me = globalThis.__iuMe;
  const op = (...a) => globalThis.__iu(...a);
  globalThis.IUArena = {
    gameId: 'sling-test', playerId: me,
    storage: { getItem: k => k in store ? store[k] : null, setItem(k, v) { if (typeof v !== 'string') throw Error('text only'); store[k] = v; op('set', k, v); }, removeItem(k) { delete store[k]; op('set', k, null); } },
    on(t, f) { (h[t] = h[t] || []).push(f); }, join(o) { op('join', o || {}); }, leave() { op('leave'); },
    send(d) { op('send', null, JSON.stringify(d)); }, sendTo(id, d) { op('send', id, JSON.stringify(d)); },
    roomCode: () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('').toUpperCase(),
  };
  globalThis.__iuEvent = (t, m) => (h[t] || []).forEach(f => f(m));
};
const emit = (p, t, m) => { if (!p.off || t === 'offline') p.frame.evaluate(([t, m]) => globalThis.__iuEvent(t, m), [t, m]).catch(() => {}); };
const tell = r => r.in.forEach(p => emit(p, 'room', { self: p.id, players: r.in.map(q => ({ id: q.id })), host: r.in[0].id, mode: r.mode, limit: r.limit }));
const quit = p => { const r = p.room; p.room = null; if (!r) return; r.in = r.in.filter(q => q !== p); if (r.in.length) tell(r); else rooms.splice(rooms.indexOf(r), 1); };
const join = (p, o) => {
  if (!/^[a-z0-9_-]{1,32}$/.test(o.mode || 'x') || !(Number.isInteger(o.limit) && o.limit >= 2 && o.limit <= 16) || (o.code !== undefined && !/^[0-9A-F]{12}$/.test(o.code))) { p.faults.push('bad join ' + JSON.stringify(o)); return emit(p, 'roomError', { reason: 'options' }); }
  if (p.room) p.faults.push('joined twice'); quit(p);
  let r = rooms.find(r => r.mode === o.mode && r.code === o.code && (o.code || r.in.length < r.limit)); if (r && r.in.length >= r.limit) return emit(p, 'roomError', { reason: 'full' });
  if (!r) rooms.push(r = { mode: o.mode, code: o.code, limit: o.limit, in: [] }); r.in.push(p); p.room = r; tell(r);
};
// ctx: a Playwright context. id: the account. Progress is kept per account, like in IU
exports.attach = async (ctx, id) => {
  if (!accounts.has(id)) accounts.set(id, {}); const store = accounts.get(id), log = { faults: [], sent: 0, chars: 0, big: 0, from: 0 };
  await ctx.exposeBinding('__iu', ({ frame }, op, a, b) => {
    let p = people.get(frame); if (!p) people.set(frame, p = { id, frame, room: null, off: false, faults: log.faults, log, n: ++count, dup: false });
    if (op === 'set') { if (b === null) delete store[a]; else store[a] = b; if (Object.keys(store).length > 128 || JSON.stringify(store).length > 512 * 1024) log.faults.push('storage limit'); emit(p, 'saved', { rev: ++count }); }
    else if (op === 'join') join(p, a); else if (op === 'leave') quit(p);
    else if (op === 'send') { log.sent++; log.chars += b.length; log.big = Math.max(log.big, b.length); if (b.length > (a ? 65536 : 8192)) return void log.faults.push('message too long ' + b.length); if (!p.room || p.off) return; for (const q of p.room.in) if (q !== p && (!a || q.id === a)) { const m = { from: p.id, data: JSON.parse(b) }; emit(q, 'message', m); if (p.dup) emit(q, 'message', m); } }
  });
  await ctx.addInitScript(`globalThis.__iuMe=${JSON.stringify(id)};globalThis.__iuStore=${JSON.stringify(store)};(${page})()`);
  return log;
};
exports.store = id => accounts.get(id);
exports.person = frame => people.get(frame);
// gone: IU no longer lists the player. Otherwise the others only notice the silence
exports.drop = (frame, gone) => { const p = people.get(frame), r = p.room; emit(p, 'offline', {}); p.off = true; if (gone) { r.in = r.in.filter(q => q !== p); tell(r); } };
exports.restore = frame => { const p = people.get(frame), r = p.room; p.off = false; if (!r.in.includes(p)) r.in.push(p); tell(r); };
exports.move = r => { r.in.reverse(); tell(r); }; // IU names another host
exports.room = frame => people.get(frame).room;
exports.close = frame => { const p = people.get(frame); if (p) { quit(p); people.delete(frame); } };
