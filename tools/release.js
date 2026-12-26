// The one way to publish: npm run release          (npm run release -- --dry does everything except sending)
// Builds arena/, checks the exact commit in a clean copy, pushes main and compares the commit on GitHub.
const { execFileSync, spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..'), dry = process.argv.includes('--dry'), git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const stop = s => { console.error('\nNot published. ' + s); process.exit(1); };
require('./build-arena').build(root);
const dirty = git('status', '--porcelain'); if (dirty) stop('Commit these files first (arena/ has just been rebuilt):\n' + dirty);
git('fetch', 'origin'); if (git('merge-base', 'HEAD', 'origin/main') !== git('rev-parse', 'origin/main')) stop('GitHub has newer commits. Merge origin/main first.');
const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'sling-')), run = (...a) => { console.log('\n> ' + a.map(f => path.basename(f)).join(' ')); return spawnSync(process.execPath, a, { stdio: 'inherit', env: { ...process.env, SLING_ROOT: copy } }).status === 0; };
try {
  execFileSync('git', ['clone', '-q', '--no-hardlinks', root, copy]); console.log('Checking commit ' + git('rev-parse', '--short', 'HEAD') + ' in a clean copy');
  for (const t of ['sim.test.js', 'arena.test.js']) if (!run(path.join(root, 'tests', t))) stop('Failed: tests/' + t);
} finally { fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5 }); }
if (dry) { console.log('\nAll checks passed. Nothing was sent (--dry).'); process.exit(0); }
execFileSync('git', ['push', 'origin', 'HEAD:refs/heads/main'], { cwd: root, stdio: 'inherit' });
const here = git('rev-parse', 'HEAD'), there = git('ls-remote', 'origin', 'refs/heads/main').split(/\s/)[0]; if (here !== there) stop('GitHub shows another commit: ' + there);
console.log('\nPublished ' + here);
