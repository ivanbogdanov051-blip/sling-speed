// Builds arena/ (the package for IU Arena) from the same sources as the site: node tools/build-arena.js
// Only packaging changes: js/arena.js replaces js/site.js and PeerJS; icons and the manifest are left out.
const fs = require('fs'), path = require('path');
exports.build = (root, out = path.join(root, 'arena')) => {
  const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
  let html = read('index.html');
  const cut = (what, re, to = '') => { if (!re.test(html)) throw Error('index.html has changed, cannot find: ' + what); html = html.replace(re, to); };
  cut('icon', /<link rel="icon"[^\n]*\n/); cut('manifest', /<link rel="manifest"[^\n]*\n/); cut('touch icon', /<link rel="apple-touch-icon"[^\n]*\n/);
  cut('app tags', /<meta name="(?:apple-)?mobile-web-app[^\n]*\n/g); cut('PeerJS', /<script src="vendor\/peerjs\.min\.js"><\/script>\n/); cut('site.js', /js\/site\.js/, 'js/arena.js');
  const css = read('style.css'), js = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), fonts = [...css.matchAll(/url\(([^)"']+)\)/g)].map(m => m[1]);
  const files = new Map([['index.html', html], ['style.css', css], ...js.map(f => [f, read(f)]), ...fonts.map(f => [f, fs.readFileSync(path.join(root, f))])]);
  fs.rmSync(out, { recursive: true, force: true });
  for (const [f, data] of files) { const to = path.join(out, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); }
  return [...files.keys()];
};
if (require.main === module) console.log('arena/: ' + exports.build(path.join(__dirname, '..')).length + ' files');
