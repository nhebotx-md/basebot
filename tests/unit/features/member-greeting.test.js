'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Transformer } = require('@napi-rs/image');
const { DatabaseService } = require('../../../src/core/database/database.service');
const { GroupService } = require('../../../src/core/database/group.service');
const { PluginRegistry } = require('../../../src/core/plugins/plugin-registry');
const { CommandDispatcher } = require('../../../src/core/messaging/command-dispatcher');
const { createBaileysEventDispatcher } = require('../../../src/core/events/event-dispatcher');
const { renderMemberSvg, THEMES } = require('../../../src/features/greetings/member-card');
const { validatePermission } = require('../../../src/core/security/permission-manager');

const chat = '1@g.us';
const sender = '123@s.whatsapp.net';
const logger = { info() {}, warn() {}, error() {} };

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'basebot-greeting-'));
  const database = await new DatabaseService({ directory, logger }).init();
  t.after(async () => {
    await database.close();
    await fs.rm(directory, { recursive: true, force: true });
  });
  const registry = new PluginRegistry({ logger });
  for (const cmd of [
    'welcome',
    'leave',
    'welcome-status',
    'leave-status',
    'welcome-model',
    'leave-model',
    'welcome-preview',
    'leave-preview'
  ]) {
    registry.register(require('../../../plugins/group/' + cmd));
  }
  const groups = new GroupService({ database });
  registry.groupService = groups;
  registry.userService = { getProfile: async () => ({ name: 'Nhe', groupPhoto: false }) };
  const sent = [];
  const config = { welcomeEnabled: true };
  const client = {
    user: { id: '999:2@s.whatsapp.net', lid: '88@lid' },
    groupMetadata: async () => ({ subject: 'Grup & Tes', participants: [{}] }),
    sendMessage: async (id, content) => sent.push({ id, ...content })
  };
  const dispatcher = new CommandDispatcher({ registry, logger });
  const events = createBaileysEventDispatcher({ dispatcher, registry, config, logger });
  async function emit(action, participants = [sender]) {
    const results = await events.dispatch(client, 'group-participants.update', {
      id: chat,
      action,
      participants,
      author: '456@s.whatsapp.net'
    });
    assert.ok(results.every(result => result.ok));
  }
  async function run(command, args, overrides = {}) {
    const ctx = {
      services: { groups, users: registry.userService },
      config,
      sender,
      client,
      logger,
      command,
      args,
      prefix: '.',
      chat,
      isGroup: true,
      isGroupAdmin: true,
      isRegistered: true,
      reply: text => text,
      ...overrides
    };
    return registry.getByCommand(command).execute(ctx);
  }
  return { database, registry, groups, config, client, sent, run, emit };
}

test('all 24 cards render at 1200 by 480 and treat supplied names as text', async () => {
  for (const kind of ['welcome', 'leave']) {
    for (const theme of THEMES) {
      const svg = renderMemberSvg({ kind, theme, name: 'A&B', subject: '<tag>', count: 10 });
      assert.ok(svg.includes('A&amp;B') && svg.includes('&lt;tag&gt;'));
      const png = await Transformer.fromSvg(svg).png();
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 480]);
    }
  }
});

test('only admins and owners can change settings, with separate choices per group', async t => {
  const { registry, groups, run } = await fixture(t);
  for (const command of ['welcome', 'leave']) {
    const plugin = registry.getByCommand(command);
    assert.equal(validatePermission(plugin, { isGroup: true, isRegistered: true }).allowed, false);
    assert.equal(validatePermission(plugin, { isGroup: false, isOwner: true }).allowed, false);
    await run(command, ['on'], { isGroupAdmin: false });
  }
  assert.equal(await groups.getGroup(chat), null);
  await run('welcome', ['on', 'tiket']);
  await run('leave', ['on', 'senja'], { isGroupAdmin: false, isOwner: true });
  await run('welcome', ['model', 'orbit'], { chat: '2@g.us' });
  const status = await run('welcome-status', ['off']);
  assert.match(status, /Welcome\* · aktif · tiket/);
  assert.doesNotMatch(status, /Leave/);
  const leaveStatus = await run('leave-status', []);
  assert.match(leaveStatus, /Leave\* · aktif · senja/);
  assert.doesNotMatch(leaveStatus, /Welcome/);
  assert.equal((await groups.getGroup('2@g.us')).settings.welcome, false);
  await run('welcome', ['off']);
  assert.equal((await groups.getGroup(chat)).settings.leave, true);
});

test('preview and invalid arguments never change stored settings', async t => {
  const { groups, sent, run } = await fixture(t);
  await run('welcome', ['preview', 'tiket']);
  await run('leave', ['on', 'invalid']);
  assert.ok(Buffer.isBuffer(sent[0].image));
  assert.match(sent[0].caption, /Pratinjau welcome · tiket/);
  assert.equal(await groups.getGroup(chat), null);
});

test('events honor switches, ignore the bot and duplicates, and preserve admin announcements', async t => {
  const { groups, config, client, emit, run, sent } = await fixture(t);
  await groups.recordMessage(chat);
  await emit('add');
  await emit('remove');
  assert.equal(sent.length, 0);
  await run('welcome', ['on']);
  let photos = 0;
  client.profilePictureUrl = () => {
    photos++;
  };
  await emit('add', [client.user.id, { id: client.user.lid }, sender, { id: sender }]);
  await emit('remove');
  assert.equal(sent.length, 1);
  assert.equal(photos, 0);
  assert.deepEqual(sent[0].mentions, [sender]);
  assert.match(sent[0].caption, /Selamat datang @123/);
  await run('leave', ['on']);
  await emit('remove', [{ id: '55@lid', phoneNumber: sender }]);
  assert.deepEqual(sent[1].mentions, ['55@lid']);
  assert.match(sent[1].caption, /Sampai jumpa/);
  await emit('promote');
  await emit('demote');
  assert.match(sent[2].text, /menjadikan/);
  assert.match(sent[3].text, /mencabut/);
  config.welcomeEnabled = false;
  await emit('add');
  await emit('remove');
  assert.equal(sent.length, 4);
});

test('legacy groups retain their departure switch when welcome changes', async t => {
  const { database, groups, run, emit, sent } = await fixture(t);
  await database.update('groups', data => {
    data[chat] = { settings: { welcome: true, antiLink: true } };
  });
  await run('welcome', ['off']);
  await emit('remove');
  assert.equal(sent.length, 1);
  assert.equal((await groups.getGroup(chat)).settings.antiLink, true);
});

test('missing metadata and rejected media fall back to text for each member', async t => {
  const { client, run, emit, sent } = await fixture(t);
  await run('welcome', ['on']);
  client.groupMetadata = async () => {
    throw new Error('unavailable');
  };
  client.sendMessage = async (id, content) => {
    if (content.image) throw new Error('upload failed');
    sent.push(content);
  };
  await emit('add', [sender, '777@s.whatsapp.net']);
  assert.equal(sent.length, 2);
  assert.match(sent[1].text, /@777/);
});

test('group shortcuts stay separate in catmenu and only main commands subscribe to events', async t => {
  const { registry, run, groups, sent } = await fixture(t);
  const { createMenuService } = require('../../../src/features/menu/menu.service');
  const menu = createMenuService({ registry, config: { prefix: '.' } });
  const ctx = { args: ['group'], isGroup: true, isGroupAdmin: true, isRegistered: true };
  const output = menu.renderCategory(ctx);
  for (const kind of ['welcome', 'leave']) {
    for (const suffix of ['', '-model', '-preview', '-status']) {
      const command = kind + suffix;
      const plugin = registry.getByCommand(command);
      assert.equal(plugin.category, 'group');
      assert.deepEqual(plugin.commands, [command]);
      assert.ok(output.includes('.' + command));
      assert.equal(validatePermission(plugin, { ...ctx, isGroupAdmin: false }).allowed, false);
    }
    await run(kind + '-model', ['tiket']);
    await run(kind + '-preview', ['senja']);
    const settings = (await groups.getGroup(chat)).settings;
    assert.equal(settings[kind + 'Theme'], 'tiket');
    assert.equal(settings[kind], false);
  }
  assert.equal(sent.length, 2);
  assert.equal(registry.getByEvent('group-participants.update').length, 2);
});

test('nine new interactive rows select exactly the intended independent model', async t => {
  const { groups, sent, run } = await fixture(t);
  const sendMessage = async (_chat, content) => sent.push(content);
  await run('welcome-model', [], { sendMessage });
  const sections = sent[0].buttons[0].sections;
  assert.deepEqual(
    sections.map(s => s.title),
    ['ASTRA', 'FABLE', 'CARBON']
  );
  const rows = sections.flatMap(s => s.rows);
  assert.equal(rows.length, 9);
  for (const row of rows) {
    const [, model] = row.id.split(' ');
    await run('welcome-model', [model]);
    assert.equal((await groups.getGroup(chat)).settings.welcomeTheme, model);
    await run('leave-model', [model]);
    assert.equal((await groups.getGroup(chat)).settings.leaveTheme, model);
  }
  assert.equal((await groups.getGroup(chat)).settings.welcome, false);
  const fallback = await run('leave-model', [], {
    sendMessage: async () => {
      throw Error('transport');
    }
  });
  assert.match(fallback, /carbon3/);
  assert.match(fallback, /orbit, senja, tiket/);
});

test('new templates use real photo bytes, escaped dynamic text and tracked ordinal', async () => {
  const photo = await Transformer.fromSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="red"/></svg>'
  ).jpeg();
  for (const kind of ['welcome', 'leave']) {
    for (const theme of THEMES.slice(3)) {
      const svg = renderMemberSvg({
        kind,
        theme,
        name: 'Arka & <x>',
        subject: 'Grup & <tes>',
        photo,
        count: 1000,
        ordinal: 27
      });
      assert.match(svg, /Arka &amp; &lt;x&gt;/);
      assert.match(svg, /Grup &amp; &lt;tes&gt;/);
      assert.match(svg, /Urutan tercatat #27/);
      assert.match(svg, /1000/);
      assert.match(svg, /data:image\/jpeg;base64,/);
      assert.doesNotMatch(svg, /\{\{/);
      const png = await Transformer.fromSvg(svg).png();
      assert.equal(png.readUInt32BE(16), 1200);
      assert.equal(png.readUInt32BE(20), 480);
    }
  }
});

test('member ordinals survive rejoin, are unique per group and do not invent old history', async t => {
  const { groups, emit } = await fixture(t);
  const second = '777@s.whatsapp.net';
  assert.equal(await groups.memberOrdinal(chat, sender), null);
  await emit('add', [sender, second, sender]);
  assert.equal(await groups.memberOrdinal(chat, sender), 1);
  assert.equal(await groups.memberOrdinal(chat, second), 2);
  await emit('add', [sender]);
  assert.equal(await groups.memberOrdinal(chat, sender), 1);
  assert.equal(await groups.memberOrdinal(chat, '888@s.whatsapp.net'), null);
  assert.equal(await groups.memberOrdinal('2@g.us', second, true), 1);
});
