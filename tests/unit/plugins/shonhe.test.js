'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const plugin = require('../../../plugins/message/shonhe');
const { getMessageText } = require('../../../src/core/messaging/normalize-message');

const jid = '15550100100@s.whatsapp.net';
const incoming = {
  key: { remoteJid: jid, fromMe: false, id: 'INCOMING' },
  message: { conversation: '!shonhe' }
};

for (const [mode, kind] of [
  ['tombol', 'buttonsMessage'],
  ['list', 'listMessage'],
  ['select', 'interactiveMessage']
]) {
  test('shonhe ' + mode + ' encodes and decodes its choice using the existing adapter', async () => {
    const { generateWAMessageContent, proto } = await import('@itsliaaa/baileys');
    let out;
    const client = {
      async sendMessage(dest, payload, options) {
        assert.equal(dest, jid);
        assert.equal(options.quoted, incoming);
        const message = await generateWAMessageContent(payload, { jid });
        out = proto.Message.decode(proto.Message.encode(message).finish());
        return { key: { remoteJid: jid, fromMe: true, id: 'OUTGOING' } };
      }
    };
    const ctx = { client, prefix: '!', chat: jid, m: { raw: incoming }, text: mode };
    await plugin.execute(ctx);
    const content = out[kind];
    assert.ok(content);
    let received;
    if (mode === 'tombol') {
      received = { buttonsResponseMessage: { selectedButtonId: content.buttons[0].buttonId } };
    } else if (mode === 'list') {
      received = {
        listResponseMessage: { singleSelectReply: { selectedRowId: content.sections[0].rows[0].rowId } }
      };
    } else {
      const b = content.nativeFlowMessage.buttons[0];
      assert.equal(b.name, 'single_select');
      const id = JSON.parse(b.buttonParamsJson).sections[0].rows[0].id;
      received = {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id }) } }
      };
    }
    const parsed = getMessageText(received);
    assert.equal(parsed, '!shonhe ' + mode + ' ok');
    let reply;
    await plugin.execute({ ...ctx, text: parsed.slice('!shonhe '.length), reply: text => (reply = text) });
    assert.match(reply, /Pilihan diterima/);
  });
}

test('shonhe runs in private chat and has a standalone text control', async () => {
  assert.deepEqual(plugin.permissions, { privateOnly: true });
  let reply;
  await plugin.execute({ prefix: '.', text: 'teks', reply: text => (reply = text) });
  assert.match(reply, /teks biasa/);
});
