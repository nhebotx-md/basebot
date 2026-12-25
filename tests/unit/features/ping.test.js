'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { loadConfig } = require('../../../src/config/config-loader');
const { PluginRegistry } = require('../../../src/core/plugins/plugin-registry');
const { ProviderManager } = require('../../../src/integrations/providers/provider-manager.service');
const {
  collectPing,
  pingCaption,
  createNetworkLookup,
  whatsappRtt
} = require('../../../src/features/ping/ping.service');
const {
  capacity,
  diskSpace,
  folderSize,
  createFolderCache,
  bytes
} = require('../../../src/features/ping/ping-storage');
const { renderPingSvg } = require('../../../src/features/ping/ping-card');
const plugin = require('../../../plugins/main/ping');

test('RTT measures a successful WhatsApp query and never substitutes local timing for a failure', async () => {
  let time = 50;
  const client = {
    async query(node, timeout) {
      assert.equal(node.attrs.xmlns, 'w:p');
      assert.equal(node.attrs.to, '@s.whatsapp.net');
      assert.equal(node.content[0].tag, 'ping');
      assert.equal(timeout, 4000);
      time += 37;
      return { attrs: { type: 'result' } };
    }
  };
  assert.equal(await whatsappRtt(client, () => time), 37);
  assert.equal(await whatsappRtt({ query: async () => ({ attrs: { type: 'error' } }) }), null);
  assert.equal(
    await whatsappRtt({
      query: async () => {
        throw new Error('network down');
      }
    }),
    null
  );
  assert.equal(await whatsappRtt({}), null);
});

test('network lookup only returns ASN and organization, coalesces calls and expires', async () => {
  let now = 0;
  let calls = 0;
  const lookup = createNetworkLookup(
    async () => {
      calls++;
      return {
        ok: true,
        buffer: Buffer.from(JSON.stringify({ org: 'AS64500 A & B', ip: '192.0.2.4', city: 'Secret' }))
      };
    },
    () => now
  );
  const [data] = await Promise.all([lookup(), lookup()]);
  assert.deepEqual(data, { name: 'A & B', asn: 'AS64500', at: 0 });
  await lookup();
  assert.equal(calls, 1);
  now = 60001;
  await lookup();
  assert.equal(calls, 2);
  const offline = createNetworkLookup(async () => {
    throw new Error('offline');
  });
  assert.equal((await offline()).name, undefined);
  assert.equal(loadConfig({}, { pingIsp: false }).pingIsp, false);
});

test('RAM and disk distinguish reserved blocks and unavailable values', async () => {
  assert.deepEqual(capacity(100, 40, 30), { used: 60, available: 30, percent: 60, total: 100 });
  assert.equal(capacity(0, 0), null);
  assert.equal(bytes(null), '—');
  assert.equal(bytes(2 ** 30), '1.00 GiB');
  assert.equal(await diskSpace(path.join(os.tmpdir(), 'missing-' + process.pid, 'missing')), null);
});

test('folder totals ignore symlinks and duplicate hardlinks and share one scan', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ping-disk-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, 'sub'));
  const file = path.join(dir, 'sub', 'file');
  await fs.writeFile(file, 'test');
  await fs.link(file, path.join(dir, 'copy'));
  await fs.symlink(dir, path.join(dir, 'cycle'), 'dir');
  let calls = 0;
  const scan = createFolderCache(
    () => {
      calls++;
      return folderSize(dir);
    },
    () => 0
  );
  const [result] = await Promise.all([scan(), scan()]);
  assert.deepEqual(result, { size: 4, partial: false, at: 0 });
  await scan();
  assert.equal(calls, 1);
});

test('live provider is distinct from earlier provider, errors and IPs are not forwarded', async () => {
  let now = 1000;
  const manager = new ProviderManager({ clock: () => now });
  await manager.run('One', async () => {
    now += 105;
  });
  const task = manager.run('One', async () => {
    now += 67;
  });
  const rows = manager.status();
  assert.equal(rows[0].averageDurationMs, 105);
  assert.equal(rows[0].inFlight, 1);
  await task;
  const data = await collectPing(
    {
      config: { botName: '<BOT>', pingIsp: false },
      services: {
        downloaders: {
          providerStatus: () => [
            ...rows,
            {
              name: 'Two',
              successes: 1,
              failures: 0,
              attempts: 1,
              averageDurationMs: 5,
              lastSuccessAt: new Date().toISOString(),
              lastError: 'secret'
            }
          ]
        }
      }
    },
    () => {
      throw new Error('disabled lookup should never run');
    }
  );
  assert.equal(data.providers[0].name, 'One');
  assert.match(pingCaption(data), /Sedang aktif · One/);
  assert.doesNotMatch(pingCaption(data), /secret/);
  const svg = renderPingSvg({ ...data, ram: null, disk: null });
  assert.ok(svg.includes('&lt;BOT&gt;'));
  assert.doesNotMatch(svg, /NaN|undefined|<BOT>/);
  assert.ok(svg.includes('Tanpa data'));
});

test('ping is a standalone main command with PNG and readable text fallback', async () => {
  const registry = new PluginRegistry();
  registry.register(plugin);
  assert.equal(registry.getByCommand('ping').category, 'main');
  const ctx = {
    client: { query: async () => ({ attrs: { type: 'result' } }) },
    services: {
      health: {
        getReport: () => ({ whatsapp: { state: 'open' }, plugins: { enabled: 8, total: 9, commands: 8 } })
      }
    },
    config: { pingIsp: false },
    chat: 'test@g.us'
  };
  let result;
  await plugin.execute({
    ...ctx,
    sendMessage: async (id, payload) => {
      result = payload;
    }
  });
  assert.equal(result.image.readUInt32BE(16), 1200);
  assert.equal(result.image.readUInt32BE(20), 1328);
  assert.match(result.caption, /Belum ada aktivitas/);
  await plugin.execute({
    ...ctx,
    sendMessage: async () => {
      throw new Error('no media');
    },
    reply: text => {
      result = text;
    }
  });
  assert.match(result, /Folder bot/);
  assert.match(result, /RAM sistem/);
  assert.match(result, /Disk sistem/);
  assert.match(result, /8\/9/);
});

test('Fable status card scales live metrics and marks missing measurements', () => {
  const fixture = {
    name: '<BOT>',
    state: 'close',
    ping: 2300,
    isp: 'Provider & Network with a very long name',
    asn: 'AS12345',
    time: '09:30:00',
    uptime: '12 hari 23j 59m 59dtk',
    cpu: 287.5,
    cores: 128,
    rss: 3219,
    heap: 1024,
    heapTotal: 4096,
    loop: 104.6,
    plugins: { enabled: 700, total: 800, commands: 903 },
    jobs: { queued: 200, active: 20 },
    database: 'Gangguan',
    retries: 3,
    ram: { used: 98, total: 100, available: 2, percent: 98 },
    disk: { used: 100, total: 100, available: 0, percent: 100 },
    folderText: '408 MiB',
    providers: [{ name: 'Provider <test>', active: 1 }],
    adapter: 'Shonhe Baileys 0.1.0',
    platform: 'linux / x64',
    node: 'v24.24.0'
  };
  const svg = renderPingSvg(fixture);
  assert.match(svg, /2400 ms/);
  assert.match(svg, /300%/);
  assert.match(svg, /125 ms/);
  assert.match(svg, /700\/800/);
  assert.match(svg, /AS12345/);
  assert.match(svg, /98%/);
  assert.match(svg, /Gangguan/);
  assert.match(svg, /Terputus/);
  assert.doesNotMatch(svg, /NaN|undefined|<BOT>|<test>/);
  const missing = renderPingSvg({
    ...fixture,
    ping: null,
    cpu: null,
    loop: null,
    ram: null,
    disk: null,
    plugins: {},
    jobs: {},
    state: 'unknown'
  });
  assert.match(missing, /Tanpa data/);
  assert.match(missing, /Tidak tersedia/);
  assert.doesNotMatch(missing, /NaN|undefined|width="-/);
});
