'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMenuService } = require('../../../src/features/menu/menu.service');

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
    command: 'allmenu',
    args: [],
    prefix: '.',
    pushname: 'Tester',
    isOwner: false,
    isGroupAdmin: false,
    isGroup: false,
    isPrivate: true,
    userRole: 'user',
    registry,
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
  assert.match(output, /2 perintah\* · 1 kategori/);
  assert.match(output, /SEMUA PERINTAH/);
  assert.doesNotMatch(output, /Ⓞ Pemilik/);
  const original = ctx.registry.list();
  ctx.registry.list = () => [
    ...original,
    { ...feature, name: 'secret', category: 'owner', commands: ['secret'], permissions: { ownerOnly: true } }
  ];
  assert.doesNotMatch(service.renderAllMenu(ctx), /secret|Ⓞ Pemilik/);
  const owner = service.renderAllMenu({ ...ctx, isOwner: true });
  assert.match(owner, /\.secret/);
  assert.match(owner, /Ⓞ Pemilik/);
  assert.doesNotMatch(output, /muse-menu|muse-catmenu|muse-allmenu/);
  assert.doesNotMatch(output, /sample-tool|Contoh fitur|Pakai\s*:|Fungsi\s*:/);
});

test('menu command plugins delegate to the shared menu service', async () => {
  const { ctx, replies, service } = fixture();
  const menu = require('../../../plugins/main/menu');
  const catmenu = require('../../../plugins/main/catmenu');
  const allmenu = require('../../../plugins/main/allmenu');
  assert.equal(menu.commands[0], 'menu');
  assert.equal(catmenu.commands[0], 'catmenu');
  assert.equal(allmenu.commands[0], 'allmenu');
  ctx.sendMessage = undefined;
  ctx.command = 'menu';
  await menu.execute(ctx);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /INFO BOT/);
  assert.match(replies[0], /KATEGORI ·/);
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
  const allmenu = require('../../../plugins/main/allmenu');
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

test('.menu, .catmenu and .allmenu each render one fixed standard display', () => {
  const { service, ctx } = fixture();
  // Tidak ada lagi sistem varian: ketiganya selalu memakai tampilan standar
  // yang sama di setiap pemanggilan.
  const menuText = service.renderMenu(ctx);
  assert.match(menuText, /INFO BOT/);
  assert.equal(service.renderMenu(ctx), menuText);

  ctx.command = 'catmenu';
  ctx.args = ['tools'];
  const categoryText = service.renderCategory(ctx);
  assert.match(categoryText, /TOOLS/);
  assert.equal(service.renderCategory(ctx), categoryText);

  ctx.command = 'allmenu';
  ctx.args = [];
  const allmenuText = service.renderAllMenu(ctx);
  assert.match(allmenuText, /TOOLS/);
  assert.equal(service.renderAllMenu(ctx), allmenuText);
});
