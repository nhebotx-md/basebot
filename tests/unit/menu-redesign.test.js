'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMenuService } = require('../../src/core/messaging/menu.service');

const feature = {
  name: 'sample-tool',
  category: 'tools',
  commands: ['sample', 'sample2'],
  description: 'Contoh fitur untuk pengujian.',
  usage: '.sample',
  permissions: {}
};

function fixture() {
  const menuPlugins = [
    { name: 'muse-menu', category: 'main', commands: ['menu'] },
    { name: 'muse-catmenu', category: 'main', commands: ['catmenu'] },
    { name: 'muse-allmenu', category: 'main', commands: ['allmenu'] }
  ];
  const plugins = [...menuPlugins, feature];
  const registry = {
    list: () => plugins,
    getByCommand: command => plugins.find(plugin => plugin.commands.includes(command))
  };
  const service = createMenuService({
    registry,
    config: { botName: 'MUSE-MD', prefix: '.', publicMode: true, timezone: 'Asia/Jakarta' },
    version: '2.0.0'
  });
  registry.menuService = service;
  const replies = [];
  const sends = [];
  const ctx = {
    command: 'allmenu', args: [], prefix: '.', pushname: 'Tester',
    isOwner: false, isGroupAdmin: false, isGroup: false, isPrivate: true,
    userRole: 'user', registry,
    reply: async value => replies.push(value),
    sendMessage: async (...args) => sends.push(args)
  };
  return { registry, service, ctx, replies, sends };
}

test('menu commands are routed to their plugin wrappers when registered', () => {
  const { service } = fixture();
  assert.equal(service.canHandle('menu'), false);
  assert.equal(service.canHandle('catmenu'), false);
  assert.equal(service.canHandle('allmenu'), false);
  assert.equal(service.canHandle('help'), true);
  // Alias ShooNhee-md (menucat, am, ...) ditangani menu service karena
  // tidak terdaftar sebagai command plugin (satu command per plugin).
  assert.equal(service.canHandle('menucat'), true);
  assert.equal(service.canHandle('am'), true);
  assert.equal(service.canHandle('m'), true);
});

test('allmenu only renders accessible commands grouped by category', () => {
  const { service, ctx } = fixture();
  const output = service.renderAllMenu(ctx);
  assert.match(output, /TOOLS/);
  assert.match(output, /\.sample/);
  assert.match(output, /\.sample2/);
  assert.match(output, /Total Fitur/);
  assert.match(output, /KETERANGAN/);
  assert.match(output, /Ⓞ = Owner Only/);
  assert.doesNotMatch(output, /muse-menu|muse-catmenu|muse-allmenu/);
  assert.doesNotMatch(output, /sample-tool|Contoh fitur|Pakai\s*:|Fungsi\s*:/);
});

test('menu command plugins delegate to the shared menu service', async () => {
  const { ctx, replies, service } = fixture();
  const menu = require('../../plugins/main/menu');
  const catmenu = require('../../plugins/main/catmenu');
  const allmenu = require('../../plugins/main/allmenu');
  assert.equal(menu.commands[0], 'menu');
  assert.equal(catmenu.commands[0], 'catmenu');
  assert.equal(allmenu.commands[0], 'allmenu');
  ctx.sendMessage = undefined;
  ctx.command = 'menu';
  await menu.execute(ctx);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(replies[0], /ᴅᴀꜰᴛᴀʀ ᴍᴇɴᴜ/);
  ctx.command = 'catmenu';
  ctx.args = ['tools'];
  await catmenu.execute(ctx);
  assert.equal(replies.length, 2);
  assert.match(replies[1], /TOOLS/);
  assert.match(replies[1], /\.sample/);
});

test('allmenu plugin renders the full ShooNhee directory as one message', async () => {
  const { ctx, replies } = fixture();
  ctx.sendMessage = undefined;
  const allmenu = require('../../plugins/main/allmenu');
  await allmenu.execute(ctx);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /TOOLS/);
  assert.match(replies[0], /\.sample/);
  assert.doesNotMatch(replies[0], /Contoh fitur|Pakai\s*:|sample-tool/);
});

// WhatsApp read-more keeps the full directory in one message instead of spamming multiple replies.
test('allmenu inserts WhatsApp read-more marker when the directory is long', () => {
  const { service, ctx, registry } = fixture();
  const manyFeatures = Array.from({ length: 180 }, (_, index) => ({
    name: 'long-feature-' + index,
    category: index % 2 ? 'media' : 'tools',
    commands: ['longcommand' + index],
    permissions: {}
  }));
  registry.list = () => [
    { name: 'muse-menu', category: 'main', commands: ['menu'] },
    { name: 'muse-catmenu', category: 'main', commands: ['catmenu'] },
    { name: 'muse-allmenu', category: 'main', commands: ['allmenu'] },
    ...manyFeatures
  ];
  const output = service.renderAllMenu(ctx);
  assert.ok(output.includes('\u200e'.repeat(4001)));
  assert.match(output, /\.longcommand179/);
});

test('menu variants v1-v5 persist independently and share the ShooNhee text', async () => {
  const { service, ctx } = fixture();
  ctx.isOwner = true;
  const texts = [];
  for (const variant of ['v1', 'v2', 'v3', 'v4', 'v5']) {
    ctx.args = [variant];
    await service.setTheme(ctx, 'menu');
    assert.equal(service.preferences.menuTheme, variant);
    texts.push(service.renderMenu(ctx));
  }
  assert.equal(new Set(texts).size, 1);
  assert.match(texts[0], /ʙᴏᴛ ɪɴꜰᴏ/);
});

test('setcatmenu v1-v4 persist independently and share the category text', async () => {
  const { service, ctx } = fixture();
  ctx.isOwner = true;
  ctx.command = 'catmenu';
  const texts = [];
  for (const variant of ['v1', 'v2', 'v3', 'v4']) {
    ctx.args = [variant];
    await service.setTheme(ctx, 'category');
    assert.equal(service.preferences.categoryTheme, variant);
    ctx.args = ['tools'];
    texts.push(service.renderCategory(ctx));
  }
  assert.equal(new Set(texts).size, 1);
  assert.match(texts[0], /TOOLS/);
});

test('setmenu, setcatmenu and setallmenu preferences remain independent', async () => {
  const { service, ctx } = fixture();
  ctx.isOwner = true;
  ctx.args = ['v2'];
  await service.setTheme(ctx, 'menu');
  ctx.args = ['v4'];
  await service.setTheme(ctx, 'category');
  ctx.args = ['v5'];
  await service.setTheme(ctx, 'allmenu');
  assert.equal(service.preferences.menuTheme, 'v2');
  assert.equal(service.preferences.categoryTheme, 'v4');
  assert.equal(service.preferences.allmenuVariant, 'v5');
});
