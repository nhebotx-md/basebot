'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { catalog, locate, createPlugin } = require('../../../scripts/plugins');
const { reloadPluginsDetailed } = require('../../../src/core/plugins/plugin-loader');

function setup(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'basebot-plugins-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('cari menemukan file asli, handler alias, layanan menu dan kartu ping', () => {
  const directory = path.resolve('plugins');
  const registry = catalog(directory);
  const lookup = command => locate(directory, registry, command).map(line => line.split(path.sep).join('/'));
  assert.ok(lookup('tt').includes('plugins/downloader/handlers/download-tiktok.cjs'));
  assert.ok(lookup('mc').includes('plugins/main/catmenu.js'));
  assert.ok(lookup('welcome').includes('plugins/group/welcome.js'));
  assert.ok(lookup('ping').includes('src/features/ping/ping-card.js'));
  assert.throws(() => lookup('tidak-ada-di-bot'), /tidak ditemukan/);
});

test('buat menghasilkan plugin siap muat dan menjaga izin grup dan owner', async t => {
  const directory = setup(t);
  for (const category of ['tools', 'group', 'owner'])
    createPlugin(directory, catalog(directory), category, 'halo-' + category);
  const registry = catalog(directory);
  const replies = [];
  await registry.getByCommand('halo-tools').execute({ reply: text => replies.push(text) });
  assert.deepEqual(replies, ['Halo! Perintah halo-tools sudah aktif.']);
  assert.deepEqual(registry.getByCommand('halo-group').permissions, { groupOnly: true, adminOnly: true });
  assert.deepEqual(registry.getByCommand('halo-owner').permissions, { ownerOnly: true });
});

test('buat menolak benturan, nama tidak valid, symlink dan penimpaan file', t => {
  const directory = setup(t);
  const empty = catalog(directory);
  const file = createPlugin(directory, empty, 'tools', 'halo');
  const registry = catalog(directory);
  const create = (category, command) => createPlugin(directory, registry, category, command);
  for (const [category, command] of [
    ['tools', 'mc'],
    ['group', 'halo'],
    ['../', 'halo'],
    ['tools', '../cmd'],
    ['node_modules', 'uji'],
    ['tools', 'tools']
  ]) {
    assert.throws(() => create(category, command));
  }
  fs.symlinkSync(path.join(directory, 'tools'), path.join(directory, 'link'), 'dir');
  assert.throws(() => create('link', 'tes'), /direktori lokal/);
  fs.writeFileSync(file, 'data penting');
  assert.throws(() => createPlugin(directory, empty, 'tools', 'halo'), { code: 'EEXIST' });
  assert.equal(fs.readFileSync(file, 'utf8'), 'data penting');
});

test('reload memperbarui handler bersama sekali, tetap menjaga status dan registry bila file rusak', async t => {
  const directory = setup(t);
  const folder = path.join(directory, 'tools', 'handlers');
  fs.mkdirSync(folder, { recursive: true });
  const helper = path.join(folder, 'reply.cjs');
  fs.writeFileSync(helper, "module.exports = async () => 'awal';");
  for (const name of ['a', 'b']) {
    fs.writeFileSync(
      path.join(directory, 'tools', name + '.js'),
      `module.exports = { name:'${name}',commands:['${name}'],category:'tools', description:'contoh', usage:'.${name}',execute:require('./handlers/reply.cjs') };`
    );
  }
  const registry = catalog(directory);
  const reload = () =>
    reloadPluginsDetailed({ registry, directory, logger: { info() {}, warn() {}, error() {} } });
  registry.disable('b');
  const original = registry.get('a').execute;
  fs.writeFileSync(helper, "module.exports = async () => 'baru';");
  assert.equal(reload().success, true);
  const latest = registry.get('a').execute;
  assert.equal(await original(), 'awal');
  assert.equal(await latest(), 'baru');
  assert.equal(latest, registry.get('b').execute);
  assert.equal(registry.isEnabled('b'), false);
  fs.writeFileSync(helper, 'module.exports = ;');
  assert.equal(reload().success, false);
  assert.equal(registry.get('a').execute, latest);
  assert.equal(registry.isEnabled('b'), false);
});

test('import lama tetap mengarah ke modul yang sama', () => {
  assert.equal(
    require('../../../src/core/services/logger.service'),
    require('../../../src/core/logging/logger.service')
  );
  assert.equal(
    require('../../../src/core/messaging/menu.service'),
    require('../../../src/features/menu/menu.service')
  );
  assert.equal(
    require('../../../src/core/services/member-greeting'),
    require('../../../src/features/greetings/member-greeting')
  );
});
