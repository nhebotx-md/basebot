'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMenuService } = require('../../src/core/messaging/menu.service');

const commands = [
  'tobotak', 'tochibi', 'tofunk', 'tofigura', 'tofigurav2', 'tofigurav3',
  'toghibli', 'tohijab', 'tojapanese', 'tojepang'
];

function createFixture() {
  const plugins = commands.map(command => ({
      name: 'image-' + command,
      category: 'image',
      commands: [command],
      description: 'Mengubah foto menjadi berbagai gaya visual.',
      usage: '.' + command
    }));
  const otherPlugins = [
    {
      name: 'brat-foto',
      category: 'sticker',
      commands: ['bratfoto'],
      description: 'Membuat sticker Brat dari foto.',
      usage: '.bratfoto'
    },
    {
      name: 'facebook-downloader',
      category: 'downloader',
      commands: ['fb'],
      description: 'Mengunduh video Facebook.',
      usage: '.fb <url>'
    }
  ];
  plugins.push(...otherPlugins);
  const registry = {
    list() { return plugins; },
    getByCommand(command) {
      return plugins.find(plugin => plugin.commands.includes(command)) || null;
    }
  };
  const database = {
    read() { return { menuPreferences: { menuTheme: 'v2', categoryTheme: 'v2' } }; }
  };
  const service = createMenuService({
    registry,
    config: { prefix: '.', timezone: 'Asia/Jakarta', botName: 'MUSE-MD', publicMode: true },
    database
  });
  const ctx = {
    isOwner: true,
    isGroup: false,
    isPrivate: true,
    isGroupAdmin: false,
    isBotAdmin: false,
    isRegistered: true,
    userRole: 'user',
    userAccess: {},
    prefix: '.',
    pushname: 'Tester',
    chat: '6280000000000@s.whatsapp.net',
    args: []
  };
  return { service, ctx };
}

// Gaya ShooNhee-md: .catmenu <kategori> menampilkan daftar command
// (bukan nama plugin) di dalam satu kotak kategori.
test('category directory lists commands in ShooNhee style', () => {
  const { service, ctx } = createFixture();
  ctx.args = ['image'];
  const output = service.renderCategory(ctx);

  assert.match(output, /IMAGE/);
  for (const command of commands) assert.ok(output.includes('.' + command), 'missing command in category directory: ' + command);
  assert.doesNotMatch(output, /image-tobotak|Mengubah foto menjadi berbagai gaya visual/);
  assert.doesNotMatch(output, /Fungsi\s*:|Pakai\s*:|Command:/);
  assert.match(output, /Total: `10` commands/);
});

test('main menu shows plugin and command counts for new categories', () => {
  const { service, ctx } = createFixture();
  const output = service.renderMenu(ctx);

  assert.match(output, /ᴍᴇɴᴜᴄᴀᴛ ɪᴍᴀɢᴇ/);
  assert.match(output, /12 Commands/);
  assert.match(output, /ᴍᴇɴᴜᴄᴀᴛ sᴛɪᴄᴋᴇʀ/);
  assert.match(output, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ/);
});

test('category directory stays textual and lists each command once', async () => {
  const { service, ctx } = createFixture();
  const replies = [];
  ctx.command = 'catmenu';
  ctx.args = ['image'];
  ctx.reply = async message => replies.push(message);

  await service.execute(ctx);

  assert.equal(replies.length, 1);
  assert.match(replies[0], /\.tobotak/);
  assert.doesNotMatch(replies[0], /image-tobotak|Mengubah foto menjadi berbagai gaya visual/);
});
