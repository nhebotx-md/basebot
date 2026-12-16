'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { createClientFactory } = require('../../../src/integrations/whatsapp/client');
const { collectPing } = require('../../../src/features/ping/ping.service');
const logger = { info() {}, debug() {}, warn() {}, error() {} };

test('installed Shonhe provides the real socket API, loads persisted auth and supplies the ping identity', async t => {
  const shonhe = await import('shonhe-baileys');
  const { name, version } = shonhe.shonheAdapter;
  assert.deepEqual([name, version], ['shonhe-baileys', '0.1.0']);
  assert.equal(shonhe.default, shonhe.makeWASocket);
  assert.throws(() => require.resolve('@itsliaaa/baileys'), { code: 'MODULE_NOT_FOUND' });

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shonhe-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const session = path.join(dir, 'session');
  const auth = await shonhe.useMultiFileAuthState(session);
  auth.state.creds.me = { id: '15550100100@s.whatsapp.net', name: 'Offline test' };
  auth.state.creds.registered = true;
  await auth.saveCreds();
  const file = path.join(session, 'creds.json');
  const creds = await fs.readFile(file, 'utf8');
  const events = [];
  const { WebSocketServer } = require('ws');
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  let client;
  t.after(async () => {
    try {
      await client?.destroy();
    } finally {
      for (const peer of server.clients) peer.terminate();
      server.close();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  let created = 0;
  const create = createClientFactory({
    config: { paths: { session, temp: path.join(dir, 'temp') }, logging: { baileysLevel: 'silent' } },
    logger: { ...logger, info: (_, info) => events.push(info) },
    dependencies: {
      baileys: {
        ...shonhe,
        makeWASocket(options) {
          created++;
          return shonhe.makeWASocket({
            ...options,
            waWebSocketUrl: 'ws://127.0.0.1:' + server.address().port
          });
        }
      }
    }
  });
  client = await create();
  assert.equal(created, 1);
  assert.equal(client.authState.creds.registered, true);
  assert.equal(client.user.id, auth.state.creds.me.id);
  assert.equal(await fs.readFile(file, 'utf8'), creds);
  assert.equal(typeof client.shone.preview, 'function');
  for (const method of [
    'groupMetadata',
    'groupParticipantsUpdate',
    'communityCreate',
    'newsletterMetadata',
    'newsletterReactMessage',
    'requestPairingCode',
    'sendMessage',
    'query'
  ])
    assert.equal(typeof client[method], 'function', method);
  assert.equal(client.whatsappAdapter, shonhe.shonheAdapter);
  assert.equal(events[0].adapter, 'Shonhe Baileys 0.1.0');
  const stats = await collectPing({
    client: { whatsappAdapter: client.whatsappAdapter },
    config: { pingIsp: false }
  });
  assert.equal(stats.adapter, 'Shonhe Baileys 0.1.0');
});

test('previous plugin message formats that are mapped encode without the itsliaaa package', async () => {
  const { generateWAMessageContent, proto } = await import('shonhe-baileys');
  const rows = [{ title: 'Menu', rows: [{ title: 'Tes', rowId: '!tes' }] }];
  const audio = Buffer.from('ID3offline-demo');
  const cases = [
    [{ text: 'tes', buttons: [{ text: 'Tes', id: '!tes' }] }, 'buttonsMessage'],
    [{ text: 'tes', sections: rows }, 'listMessage'],
    [
      { text: 'tes', nativeFlow: [{ text: 'Tes', sections: rows }], audioFooter: audio },
      'interactiveMessage'
    ],
    [{ text: 'tes', templateButtons: [{ text: 'Tes', id: '!tes' }] }, 'templateMessage'],
    [{ code: 'let a = 1;', language: 'js' }, 'extendedTextMessage'],
    [{ text: 'tes', externalAdReply: { title: 'Contoh', largeThumbnail: true } }, 'extendedTextMessage'],
    [{ raw: true, extendedTextMessage: { text: 'tes' } }, 'extendedTextMessage'],
    [{ text: 'tes', ephemeral: true }, 'ephemeralMessage'],
    [{ text: 'tes', viewOnceV2: true }, 'viewOnceMessageV2'],
    [{ pollResult: { name: 'tes', votes: [{ name: 'ya', voteCount: 2 }] } }, 'pollResultSnapshotMessage']
  ];
  for (const [content, kind] of cases) {
    const generated = await generateWAMessageContent(content, {
      jid: '15550100100@s.whatsapp.net',
      upload: async () => ({ mediaUrl: 'https://example.invalid/demo', directPath: '/offline-demo' })
    });
    const decoded = proto.Message.decode(proto.Message.encode(generated).finish());
    assert.ok(decoded[kind], kind);
    if (content.audioFooter) assert.ok(decoded.interactiveMessage.footer.audioMessage);
    if (content.externalAdReply)
      assert.equal(decoded.extendedTextMessage.contextInfo.externalAdReply.renderLargerThumbnail, true);
  }
});
