'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../../../plugins/message/ujirich');
const { validatePermission } = require('../../../src/core/security/permission-manager');
function fixture(args = [], overrides = {}) {
  const sent = [],
    replies = [];
  return {
    sent,
    replies,
    ctx: {
      isOwner: true,
      isPrivate: true,
      isRegistered: true,
      chat: '123@s.whatsapp.net',
      args,
      prefix: '.',
      client: {
        whatsappAdapter: { version: '0.1.1-beta.1' },
        sendRichHtml: async (...params) => {
          sent.push(params);
          return { key: { id: 'demo-id' } };
        }
      },
      reply: async reply => replies.push(reply),
      ...overrides
    }
  };
}
test('owner private only, rejects direct execution by other users', async () => {
  assert.equal(
    validatePermission(plugin, { isOwner: false, isPrivate: true, isRegistered: true }).allowed,
    false
  );
  const x = fixture([], { isOwner: false });
  await plugin.execute(x.ctx);
  assert.equal(x.sent.length, 0);
});
test('counter and canvas send exactly once; text control does not send rich', async () => {
  for (const mode of ['counter', 'canvas', 'teks']) {
    const x = fixture([mode]);
    await plugin.execute(x.ctx);
    assert.equal(x.sent.length, mode === 'teks' ? 0 : 1);
    if (mode === 'canvas') {
      assert.equal(x.sent[0][1].trusted, true);
      assert.match(x.sent[0][1].html, /<canvas/);
    }
    if (mode !== 'teks') assert.equal(x.sent[0][1].requested, true);
    assert.match(x.replies[0], /0.1.1-beta.1/);
  }
});
test('stable version and transport failure report without retry', async () => {
  let x = fixture([], { client: { whatsappAdapter: { version: '0.1.0' } } });
  await plugin.execute(x.ctx);
  assert.match(x.replies[0], /belum tersedia/);
  let attempts = 0;
  x = fixture([], {
    client: {
      sendRichHtml: async () => {
        attempts++;
        throw new Error('ambiguous');
      }
    }
  });
  await plugin.execute(x.ctx);
  assert.equal(attempts, 1);
  assert.match(x.replies[0], /Tidak dikirim ulang/);
});
