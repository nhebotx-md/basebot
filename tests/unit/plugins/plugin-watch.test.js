'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs/promises'),
  fsSync = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { PluginWatchService } = require('../../../src/core/plugins/plugin-watch.service');
test('watcher installs recursive directory watchers and closes them', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'muse-md-watch-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, 'nested'));
  const fake = {
    readdirSync: (p, o) => fsSync.readdirSync(p, o),
    watch() {
      return { on() {}, close() {} };
    }
  };
  const s = new PluginWatchService({
    manager: { reload: () => ({ success: true, loaded: 1 }) },
    directory: dir,
    fsApi: fake
  });
  s.start();
  assert.equal(s.status().watchingDirectories, 2);
  s.close();
  assert.equal(s.status().enabled, false);
});
test('watcher debounces JavaScript changes and records reload results', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'muse-md-watch-event-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  let calls = 0;
  const s = new PluginWatchService({
    manager: {
      reload: () => {
        calls++;
        return { success: true, loaded: 3 };
      }
    },
    directory: dir,
    debounceMs: 150
  });
  s.start();
  s.onChange('change', 'alpha.js');
  await new Promise(r => setTimeout(r, 250));
  assert.equal(calls, 1);
  assert.equal(s.status().reloads, 1);
  s.close();
});

test('watcher menerima perubahan handler cjs tanpa memantau dokumen', t => {
  const watcher = new PluginWatchService({
    manager: { reload() {} },
    directory: 'plugins',
    fsApi: { readdirSync: () => [], watch: () => ({ close() {} }) }
  });
  t.after(() => watcher.close());
  watcher.start();
  watcher.onChange('change', 'README.md');
  assert.equal(watcher.status().pending, false);
  watcher.onChange('change', 'reply.cjs');
  assert.equal(watcher.status().pending, true);
});
