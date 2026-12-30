// Headless checks: node tests/sim.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(process.env.SLING_ROOT || path.join(__dirname, '..'), 'js');
const src = ['util', 'maps', 'arsenal', 'upgrades', 'foes', 'foes2', 'world', 'havoc', 'bot', 'net'].map(f => fs.readFileSync(path.join(root, f + '.js'), 'utf8')).join('\n');
const body = fs.readFileSync(path.join(root, '..', 'tests', 'sim.body.js'), 'utf8');
vm.runInNewContext(src + '\n' + body, { console, assert, src: src + fs.readFileSync(path.join(root, 'main.js'), 'utf8'), process, performance, setTimeout, clearTimeout });
