'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { DatabaseService } = require('../../../src/core/database/database.service');
const { UserService } = require('../../../src/core/database/user.service');
const { GroupService } = require('../../../src/core/database/group.service');
const { progress, renderLevelSvg, THEMES } = require('../../../src/features/leveling/level-card');
const { avatar, sendLevelCard } = require('../../../src/features/leveling/level.service');
const { PluginRegistry } = require('../../../src/core/plugins/plugin-registry');
const { validatePermission } = require('../../../src/core/security/permission-manager');
const level = require('../../../plugins/account/level');
const leveling = require('../../../plugins/group/leveling');

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'basebot-level-'));
  const database = await new DatabaseService({ directory }).init();
  t.after(async () => {
    await database.close();
    await fs.rm(directory, { recursive: true, force: true });
  });
  return { database, users: new UserService({ database }), groups: new GroupService({ database }) };
}

test('legacy XP survives, concurrent messages earn only one bonus, coins stay separate', async t => {
  const { users, database } = await fixture(t);
  await database.update('users', data => {
    data.a = { exp: 95, coins: 40 };
  });
  const results = await Promise.all(
    ['a1', 'a2'].map(messageId => users.recordMessageProgress('a', { messageId }))
  );
  assert.deepEqual(
    results.map(item => item.levelUp),
    [{ from: 1, bonus: 25 }, null]
  );
  const profile = await users.getProfile('a');
  assert.equal(profile.coins, 40);
  assert.deepEqual(progress(profile), {
    level: 2,
    xp: 100,
    current: 0,
    required: 300,
    remaining: 300,
    points: 26,
    tier: 'Pemula'
  });
});

test('no XP for ineligible messages or immediate replay, including zero cooldown', async t => {
  const { database } = await fixture(t);
  const users = new UserService({ database, expCooldownMs: 0 });
  assert.equal((await users.recordMessage('a', { earn: false })).points, 0);
  await users.recordMessage('a', { messageId: 'same' });
  assert.equal((await users.recordMessage('a', { messageId: 'same' })).points, 1);
  assert.equal((await users.recordMessage('a', { messageId: 'new' })).exp, 10);
});

test('themes escape user data, render PNGs and handle missing photos', async () => {
  const { Transformer } = require('@napi-rs/image');
  for (const levelTheme of THEMES) {
    const svg = renderLevelSvg({ name: '<x>&', exp: 8100, levelTheme });
    assert.ok(svg.includes('&lt;x&gt;&amp;'));
    assert.ok(svg.includes('Ahli'));
    assert.ok(!svg.includes('<image'));
    const png = await Transformer.fromSvg(svg).png();
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 460);
  }
});

test('group photos require opt-in and inaccessible avatars fall back safely', async () => {
  let calls = 0;
  const ctx = {
    isGroup: true,
    client: {
      profilePictureUrl() {
        calls++;
        throw new Error('private');
      }
    }
  };
  assert.equal(await avatar(ctx, {}), null);
  assert.equal(calls, 0);
  assert.equal(await avatar(ctx, { groupPhoto: true }), null);
  assert.equal(calls, 1);
  let reply;
  await sendLevelCard(
    {
      ...ctx,
      sendMessage: async () => {
        throw new Error('offline');
      },
      reply: text => {
        reply = text;
      }
    },
    { exp: 100 },
    { from: 1, bonus: 25 }
  );
  assert.match(reply, /1 → 2/);
  assert.match(reply, /25 poin/);
});

test('level preferences persist and only group admins or owners can enable notifications', async t => {
  const services = await fixture(t);
  const registry = new PluginRegistry();
  registry.register(level);
  registry.register(leveling);
  const ctx = {
    services,
    sender: 'a',
    chat: 'test@g.us',
    isGroup: true,
    isRegistered: true,
    reply() {},
    sendMessage() {},
    args: ['senja']
  };
  await level.execute(ctx);
  await level.execute({ ...ctx, args: ['foto', 'on'] });
  const user = await services.users.getProfile('a');
  assert.equal(user.levelTheme, 'senja');
  assert.equal(user.groupPhoto, true);
  assert.equal(validatePermission(leveling, ctx).allowed, false);
  assert.equal(validatePermission(leveling, { ...ctx, isGroupAdmin: true }).allowed, true);
  assert.equal(validatePermission(leveling, { ...ctx, isOwner: true }).allowed, true);
  await leveling.execute({ ...ctx, isGroupAdmin: true, args: ['on'] });
  assert.equal((await services.groups.getGroup(ctx.chat)).settings.levelNotifications, true);
});

test('live messages trigger a single level card, history and group defaults stay quiet', async t => {
  const { createMessagesUpsertHandler } = require('../../../src/core/events/messages-upsert');
  const { users, groups } = await fixture(t);
  const sender = '628111@s.whatsapp.net';
  const group = '123@g.us';
  const sent = [];
  const client = {
    user: { id: '628222@s.whatsapp.net' },
    sendMessage: (jid, data) => sent.push({ jid, data })
  };
  const registry = {
    userService: users,
    groupService: groups,
    downloaderService: {},
    getByCommand: () => level
  };
  const handler = createMessagesUpsertHandler({
    registry,
    config: { prefix: '.', owners: [], paths: { temp: os.tmpdir() } },
    logger: {
      warn() {},
      error(message, { error }) {
        throw error;
      }
    },
    dispatcher: { dispatch: ctx => ctx.command === 'level' && level.execute(ctx) }
  });
  const send = (id, type, chat, body = 'halo') =>
    handler(client, {
      type,
      messages: [
        {
          key: { id, remoteJid: chat, participant: sender },
          message: { conversation: body },
          pushName: 'Nhe'
        }
      ]
    });
  await users.addExp(sender, 95);
  await send('history', 'append', sender);
  assert.equal((await users.getProfile(sender)).exp, 95);
  await send('first', 'notify', sender, '.level');
  assert.equal(sent.length, 1);
  assert.match(sent[0].data.caption, /1 → 2/);
  await users.database.update('users', data => {
    data[sender].exp = 395;
    data[sender].lastExpAt = 0;
  });
  await send('second', 'notify', group);
  assert.equal(sent.length, 1);
  await groups.updateSettings(group, { levelNotifications: true });
  await users.database.update('users', data => {
    data[sender].exp = 895;
    data[sender].lastExpAt = 0;
  });
  await send('third', 'notify', group);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].jid, group);
  assert.match(sent[1].data.caption, /3 → 4/);
});

test('a permitted WhatsApp photo is embedded as a cropped JPEG', async t => {
  const { Transformer } = require('@napi-rs/image');
  const buffer = await Transformer.fromSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="75"><rect width="50" height="75" fill="red"/></svg>'
  ).jpeg(90);
  t.mock.method(require('../../../src/core/security/safe-url'), 'fetchPublic', async () => ({
    ok: true,
    buffer
  }));
  const ctx = {
    isGroup: true,
    sender: 'a',
    client: { profilePictureUrl: async () => 'https://example.org/avatar.jpg' }
  };
  const photo = await avatar(ctx, { groupPhoto: true });
  const { width, height } = await new Transformer(photo).metadata();
  assert.deepEqual([width, height], [320, 320]);
  assert.match(renderLevelSvg({ name: 'Nhe' }, photo), /data:image\/jpeg;base64,/);
});
