# Sling Speed

A 2D sling platformer in plain JavaScript (classic scripts, no framework, no bundler). `index.html` also works on a double-click.

## One game, two places

| Place | Entry | Players connect through | Progress |
|---|---|---|---|
| GitHub Pages (the author's site) | `index.html` | PeerJS, `js/site.js` | `localStorage`, key `slingspeed` |
| IU Arena | `arena/index.html` | IU rooms, `js/arena.js` | `IUArena.storage`, key `progress.v1` |

- `arena/` is generated. Never edit it by hand: change the sources and run `npm run build`.
- All game code is shared. Only `js/site.js` and `js/arena.js` may differ. Both define `Plat` and add `find()` to `Net`. Anything that depends on the place goes there, never into `if (arena)` checks elsewhere.
- No simplified graphics or missing modes for Arena.
- Not allowed in Arena's package: network requests, workers, links, CDN, manifest, eval. `tests/arena.test.js` checks this.
- Up to 6 players (`MAXP` in `js/net.js`). A match starts with two, others join while it runs and take a bot's place or a new one. The host sends every guest the same snapshot, holding only what has changed; a guest that misses one asks for `sync`. If the host leaves, the others are matched again and start over.
- In Arena IU may name another host. The match stays with the player who started it.
- Names that other players see are chosen from a list in Arena, not typed.
- When the message format changes, raise `NET_V` in `js/net.js`.
- When the format of saved progress changes, raise `v` in `js/arena.js` and keep reading the old one.
- IU's requirements: https://iuarena.org/students/studio/guide/v1/ru.md (last compared with version `666fc50923491973`). Read it again before every update.

## Enemies and destruction

- Enemies: `js/foes.js` and `js/foes2.js` (rules), `js/foeart.js` and `js/foeart2.js` (drawings). A new enemy needs an entry in `ENEMY`, `FOE_AI`, `SPAWN` and a drawing.
- `js/havoc.js`: blocks that break and grow back, crates and barrels (`w.props`), elites, hordes. `World.firm` lists what must never break.
- Change a block only with `World.put` or `setT`, so that the picture (`w.dirty`) is repainted. `w.map.tiles` is the original and never changes.
- Block messages to guests are `[index, tile]`. Codes below zero: -1 crumbling, -2 and -3 cracks, -4 cracks gone.
- `w.props` is separate from `w.enemies`: nothing aims at things. Hits that should reach them use `foesP`.

## Publishing

1. `npm install` once, and `npx playwright install chromium` if the browser is missing.
2. `npm run build`, then commit sources and `arena/` together.
3. `npm run release` rebuilds, tests that exact commit in a clean copy, pushes `main` and compares the commit on GitHub. `npm run release -- --dry` does everything except sending.

A bare `git push` skips the checks and can leave an old `arena/` on GitHub. Pages and Arena both take the new version from `main` by themselves.

## Tests

- `npm test` runs everything. `node tests/arena.test.js files launch progress parity online six` runs the named parts.
- `tests/sim.test.js` runs the rules, all upgrades, enemies, courses and bots without a browser.
- `tests/iu-mock.js` is a local imitation of IU, not the real service.
- `SLING_ORIGINAL=<folder>` compares Arena with another copy of the site, for example an older commit. Paired pictures go to `tests/shots/`.
