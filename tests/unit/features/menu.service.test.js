'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createMenuService,
  normalizeCategory,
  formatUptime
} = require('../../../src/features/menu/menu.service');
const {
  CommandDispatcher,
  commandSimilarity,
  findCommandSuggestions
} = require('../../../src/core/messaging/command-dispatcher');

const { loadMenuAssets } = require('../../../src/features/menu/shoonhee-menu');
// Audio pribadi bersifat opsional dan tidak ikut di repositori.
const withAudio = () => ({ ...loadMenuAssets(), audioBuffer: Buffer.from('audio uji') });
const plugins = [
  {
    name: 'yt-download',
    category: 'download',
    commands: ['ytmp4', 'ytv'],
    description: 'Unduh video dari YouTube.',
    usage: '.ytmp4 <url>',
    permissions: {}
  },
  {
    name: 'owner-tools',
    category: 'owner',
    commands: ['setmode'],
    description: 'Mengubah mode bot.',
    usage: '.setmode public',
    permissions: {}
  },
  {
    name: 'ping',
    category: 'utility',
    commands: ['ping'],
    description: 'Memeriksa respons bot.',
    usage: '.ping',
    permissions: {}
  },
  {
    name: 'assistant',
    category: 'ai',
    commands: ['ask'],
    description: 'Asisten AI.',
    usage: '.ask pertanyaan',
    permissions: {}
  },
  {
    name: 'group-tools',
    category: 'group',
    commands: ['tagall'],
    description: 'Mengelola anggota grup.',
    usage: '.tagall',
    permissions: {}
  }
];

function createContext(overrides = {}) {
  const replies = [];
  const sends = [];
  return {
    ctx: {
      command: 'menu',
      args: [],
      prefix: '.',
      pushname: 'Pengguna Uji',
      isOwner: false,
      isGroupAdmin: false,
      isGroup: false,
      isPrivate: true,
      publicMode: true,
      sender: 'user@s.whatsapp.net',
      chat: 'user@s.whatsapp.net',
      reply: async value => replies.push(value),
      sendMessage: async (...args) => sends.push(args),
      ...overrides
    },
    replies,
    sends
  };
}

function createRegistry() {
  return {
    list: ({ includeDisabled } = {}) => (includeDisabled ? plugins : plugins),
    getByCommand: command => plugins.find(plugin => plugin.commands.includes(String(command).toLowerCase()))
  };
}

const config = {
  botName: 'ShoNhe',
  ownerName: 'Owner MUSE-MD',
  prefix: '.',
  publicMode: true,
  timezone: 'Asia/Jakarta'
};

test('normalizeCategory handles case and spaces', () => {
  assert.equal(normalizeCategory('AI Tools'), 'ai-tools');
});

test('formatUptime formats process uptime', () => {
  assert.equal(formatUptime(3661), '1j 1m 1dtk');
});

test('menu has no variant system: one fixed standard display per command', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  // Tidak ada lagi setTheme / varian / pemilihan versi.
  assert.equal(typeof service.setTheme, 'undefined');
  assert.equal(typeof service.getNextTheme, 'undefined');
  assert.equal(service.themes, undefined);
  assert.deepEqual(service.preferences, { audioMenu: true });

  // .menu selalu gambar + caption + contextInfo.
  const menu = createContext({ command: 'menu' });
  await service.execute(menu.ctx);
  assert.equal(menu.sends.length, 2);
  assert.ok(Buffer.isBuffer(menu.sends[0][1].image));
  assert.match(menu.sends[0][1].caption, /INFO BOT/);
  assert.ok(menu.sends[0][1].contextInfo);

  // .catmenu selalu teks + contextInfo.
  const category = createContext({ command: 'catmenu', args: ['download'] });
  await service.execute(category.ctx);
  assert.equal(category.sends.length, 1);
  assert.match(category.sends[0][1].text, /DOWNLOAD/);
  assert.ok(category.sends[0][1].contextInfo);

  // .allmenu selalu gambar + caption + contextInfo.
  const allmenu = createContext({ command: 'allmenu' });
  await service.execute(allmenu.ctx);
  assert.equal(allmenu.sends.length, 1);
  assert.ok(Buffer.isBuffer(allmenu.sends[0][1].image));
  assert.match(allmenu.sends[0][1].caption, /SEMUA PERINTAH/);
  assert.ok(allmenu.sends[0][1].contextInfo);

  // Pemanggilan berulang memakai tampilan yang sama (tidak ada rotasi).
  const menuAgain = createContext({ command: 'menu' });
  await service.execute(menuAgain.ctx);
  assert.equal(menuAgain.sends[0][1].caption, menu.sends[0][1].caption);
});

test('.menu sends image + contextInfo without interactive messages', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const { ctx, replies, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  // Gambar menu + lampiran audio menu (aktifaudiomenu aktif secara default).
  assert.equal(sends.length, 2);
  assert.ok(Buffer.isBuffer(sends[0][1].image));
  assert.match(sends[0][1].caption, /INFO BOT/);
  assert.match(sends[0][1].caption, /\.catmenu download/);
  assert.ok(sends[0][1].contextInfo);
  assert.ok(Buffer.isBuffer(sends[1][1].audio));
});

test('.menu falls back to plain text when sendMessage is unavailable', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const replies = [];
  const { ctx } = createContext({
    command: 'menu',
    sendMessage: undefined,
    reply: async value => replies.push(value)
  });
  await service.execute(ctx);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /INFO BOT/);
  assert.match(replies[0], /\.catmenu download/);
});

test('.menu falls back to text when media upload to WhatsApp CDN fails', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const sends = [];
  const failingSend = async (_chat, content) => {
    if (content && (content.image || content.document || content.video || content.audio)) {
      throw new Error('Media upload failed on all hosts');
    }
    sends.push(content);
  };
  const { ctx } = createContext({ command: 'menu', sendMessage: failingSend });
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  assert.match(sends[0].text, /INFO BOT/);
  assert.match(sends[0].text, /\.catmenu download/);
  assert.ok(sends[0].contextInfo);
});

test('.allmenu falls back to text when media upload to WhatsApp CDN fails', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const sends = [];
  const failingSend = async (_chat, content) => {
    if (content && (content.image || content.document || content.video || content.audio)) {
      throw new Error('Media upload failed on all hosts');
    }
    sends.push(content);
  };
  const { ctx } = createContext({ command: 'allmenu', sendMessage: failingSend });
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  assert.match(sends[0].text, /SEMUA PERINTAH/);
  assert.match(sends[0].text, /\.ping/);
  assert.ok(sends[0].contextInfo);
});

test('.catmenu sends text + contextInfo', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const index = createContext({ command: 'catmenu', args: [] });
  await service.execute(index.ctx);
  assert.equal(index.replies.length, 0);
  assert.equal(index.sends.length, 1);
  assert.match(index.sends[0][1].text, /KATEGORI ·/);
  assert.ok(index.sends[0][1].contextInfo);
  const category = createContext({ command: 'catmenu', args: ['download'] });
  await service.execute(category.ctx);
  assert.equal(category.replies.length, 0);
  assert.equal(category.sends.length, 1);
  assert.match(category.sends[0][1].text, /DOWNLOAD/);
  assert.match(category.sends[0][1].text, /\.ytmp4/);
  assert.doesNotMatch(category.sends[0][1].text, /Unduh video dari YouTube/);
});

test('.menu builds categories from active registry plugins and hides owner-only categories', async () => {
  const { ctx, replies, sends } = createContext();
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0',
    startedAt: Date.now() - 60000
  });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  assert.equal(sends.length, 2);
  const caption = sends[0][1].caption;
  assert.match(caption, /ShoNhe/);
  assert.doesNotMatch(caption, /modules|modul|description|fungsi/i);
  assert.match(caption, /\.catmenu download/);
  assert.match(caption, /\.catmenu utility/);
  assert.match(caption, /\.catmenu ai/);
  assert.doesNotMatch(caption, /\.catmenu owner/);
  assert.doesNotMatch(caption, /\.catmenu group/);
  assert.match(caption, /Pengguna Uji/);

  const groupMember = createContext({ isGroup: true, isPrivate: false, isGroupAdmin: false });
  const memberMenu = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0',
    startedAt: Date.now() - 60000
  });
  const memberOutput = memberMenu.renderMenu(groupMember.ctx);
  assert.doesNotMatch(memberOutput, /\.catmenu group/);

  const groupAdmin = createContext({ isGroup: true, isPrivate: false, isGroupAdmin: true });
  const adminMenu = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0',
    startedAt: Date.now() - 60000
  });
  const adminOutput = adminMenu.renderMenu(groupAdmin.ctx);
  assert.match(adminOutput, /\.catmenu group/);
  assert.doesNotMatch(adminOutput, /\.catmenu owner/);
});

test('.catmenu <category> lists its commands in ShooNhee style', async () => {
  const { ctx, replies, sends } = createContext({ command: 'catmenu', args: ['download'] });
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  assert.equal(sends.length, 1);
  const text = sends[0][1].text;
  assert.match(text, /DOWNLOAD/);
  assert.match(text, /\.ytmp4/);
  assert.match(text, /\.ytv/);
  assert.match(text, /DOWNLOAD · 2/);
  assert.doesNotMatch(text, /Unduh video dari YouTube|Command:|Fungsi\s*:|Pakai\s*:|FEATURE GUIDE/);
});

test('.group opens the detailed guide for every plugin in the selected category', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  const { ctx, replies } = createContext({
    command: 'group',
    isGroup: true,
    isPrivate: false,
    isGroupAdmin: true
  });
  assert.equal(service.canHandle('group'), true);
  await service.execute(ctx);
  assert.match(replies[0], /GROUP HUB/);
  assert.match(replies[0], /Command:/);
  assert.match(replies[0], /Fungsi\s*:/);
  assert.match(replies[0], /Pakai\s*:/);
  assert.match(replies[0], /\.tagall/);
});

test('.catmenu renders one ShooNhee-styled section per category', () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const assistant = service.renderCategory(createContext({ command: 'catmenu', args: ['ai'] }).ctx);
  const community = service.renderCategory(
    createContext({
      command: 'catmenu',
      args: ['group'],
      isGroup: true,
      isPrivate: false,
      isGroupAdmin: true
    }).ctx
  );
  const utility = service.renderCategory(createContext({ command: 'catmenu', args: ['utility'] }).ctx);
  assert.equal(new Set([assistant, community, utility]).size, 3);
  assert.match(assistant, /🤖/);
  assert.match(assistant, /AI · 1/);
  assert.match(community, /👥/);
  assert.match(community, /GROUP · 1/);
  assert.match(utility, /🔧/);
  assert.match(utility, /UTILITY · 1/);
});

test('.catmenu exposes owner-only plugins to the owner only', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  const member = createContext({ command: 'catmenu', args: ['owner'] });
  await service.execute(member.ctx);
  assert.match(member.sends[0][1].text, /AKSES DITOLAK/);

  const owner = createContext({ command: 'catmenu', args: ['owner'], isOwner: true });
  await service.execute(owner.ctx);
  assert.match(owner.sends[0][1].text, /OWNER/);
  assert.match(owner.sends[0][1].text, /\.setmode/);

  const ownerGuide = createContext({ command: 'owner', isOwner: true });
  await service.execute(ownerGuide.ctx);
  assert.match(ownerGuide.replies[0], /\.setmode/);
  assert.match(ownerGuide.replies[0], /Mengubah mode bot/);
});

test('.menu and .catmenu share a consistent framed information hierarchy', () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0',
    clock: () => new Date('2026-11-15T12:00:00Z')
  });
  const menu = service.renderMenu(createContext().ctx);
  const category = service.renderCategory(createContext({ command: 'catmenu', args: ['download'] }).ctx);
  assert.match(menu, /INFO BOT/);
  assert.match(menu, /Pengguna Uji/);
  assert.match(menu, /KATEGORI ·/);
  assert.match(menu, /User/);
  assert.match(menu, /\.catmenu download/);
  assert.match(category, /DOWNLOAD/);
  assert.match(category, /\.ytmp4/);
  assert.doesNotMatch(category, /Unduh video dari YouTube|Command:|Fungsi\s*:|Pakai\s*:|FEATURE GUIDE/);
});

test('.catmenu category index and unknown category use the same frame language', () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  const index = service.renderCategory(createContext({ command: 'catmenu' }).ctx);
  const missing = service.renderCategory(createContext({ command: 'catmenu', args: ['not-real'] }).ctx);
  assert.match(index, /KATEGORI ·/);
  assert.match(index, /\.allmenu/);
  assert.match(index, /\.catmenu download/);
  assert.match(missing, /KATEGORI TIDAK DITEMUKAN/);
  assert.match(missing, /tidak tersedia/);
});

test('dispatcher handles built-in menu commands before plugin lookup', async () => {
  let executed = false;
  const dispatcher = new CommandDispatcher({
    registry: {
      getByCommand() {
        throw new Error('plugin lookup should not run for built-in menu');
      }
    },
    menuService: {
      canHandle: command => command === 'menu',
      execute: async () => {
        executed = true;
      }
    },
    rateLimit: 0
  });
  const { ctx } = createContext({ command: 'menu', m: { id: 'menu-test-message' } });
  const result = await dispatcher.dispatch(ctx);
  assert.equal(executed, true);
  assert.equal(result.builtin, true);
});

test('.help uses the same core menu renderer as .menu', async () => {
  const { ctx, sends } = createContext({ command: 'help' });
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  assert.equal(service.canHandle('help'), true);
  await service.execute(ctx);
  assert.match(sends[0][1].caption, /INFO BOT/);
  assert.match(sends[0][1].caption, /ShoNhe/);
});

test('.help <command> shows plugin guidance only when requested', async () => {
  const { ctx, replies } = createContext({ command: 'help', args: ['ytmp4'] });
  const service = createMenuService({ registry: createRegistry(), config });
  await service.execute(ctx);
  assert.match(replies[0], /FEATURE GUIDE/);
  assert.match(replies[0], /\.ytmp4/);
  assert.match(replies[0], /\.ytv/);
  assert.match(replies[0], /Unduh video dari YouTube/);
  assert.match(replies[0], /\.ytmp4 <url>/);
});

test('command similarity ranks typo corrections and respects user permissions', () => {
  assert.ok(commandSimilarity('stiker', 'sticker') > 0.7);
  const suggestions = findCommandSuggestions('ytmpp4', createRegistry(), createContext().ctx);
  assert.ok(suggestions.some(item => item.command === 'ytmp4'));
  const hidden = findCommandSuggestions('setmod', createRegistry(), createContext().ctx);
  assert.equal(
    hidden.some(item => item.command === 'setmode'),
    false
  );
});

test('.menu and .catmenu keep directory views concise while .help exposes plugin details', () => {
  const service = createMenuService({ registry: createRegistry(), config });
  const menu = service.renderMenu(createContext().ctx);
  const category = service.renderCategory(createContext({ command: 'catmenu', args: ['download'] }).ctx);
  assert.doesNotMatch(menu, /root@muse-md|catalog --|exit 0|modules loaded/i);
  assert.doesNotMatch(menu, /Unduh video dari YouTube|\\.ytv|<url>/);
  assert.match(category, /\.ytmp4/);
  assert.doesNotMatch(category, /Unduh video dari YouTube|\.ytmp4 <url>/);
  const help = service.renderPluginHelp(createContext().ctx, 'ytmp4');
  assert.match(help, /Unduh video dari YouTube/);
  assert.match(help, /\.ytv/);
  assert.match(help, /\.ytmp4 <url>/);
});

test('.catmenu <category> <command> opens contextual plugin guidance', async () => {
  const { ctx, replies, sends } = createContext({ command: 'catmenu', args: ['download', 'ytmp4'] });
  const service = createMenuService({ registry: createRegistry(), config });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  assert.match(sends[0][1].text, /FEATURE GUIDE/);
  assert.match(sends[0][1].text, /\.ytmp4/);
  assert.match(sends[0][1].text, /\.ytv/);
  assert.match(sends[0][1].text, /Unduh video dari YouTube/);
});

test('dispatcher replies with a permission-safe typo correction', async () => {
  const { ctx, replies } = createContext({ command: 'ytmpp4', args: [], m: { id: 'typo-test' } });
  const dispatcher = new CommandDispatcher({ registry: createRegistry(), rateLimit: 0 });
  const result = await dispatcher.dispatch(ctx);
  assert.equal(result.reason, 'unknown-command');
  assert.ok(result.suggestions.includes('ytmp4'));
  assert.match(replies[0], /Mungkin maksudmu/);
  assert.match(replies[0], /\.ytmp4/);
});

test('.menucat alias routes to the category menu like .catmenu', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  assert.equal(service.canHandle('menucat'), true);
  assert.equal(service.canHandle('mc'), true);
  assert.equal(service.canHandle('cat'), true);
  const { ctx, sends } = createContext({ command: 'menucat', args: ['download'] });
  await service.execute(ctx);
  assert.match(sends[0][1].text, /DOWNLOAD/);
  assert.match(sends[0][1].text, /\.ytmp4/);
});

test('.am alias routes to the allmenu directory like .allmenu', async () => {
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    version: '2.0.0'
  });
  assert.equal(service.canHandle('am'), true);
  assert.equal(service.canHandle('fullmenu'), true);
  const { ctx, sends } = createContext({ command: 'am' });
  await service.execute(ctx);
  assert.match(sends[0][1].caption, /DOWNLOAD/);
  assert.match(sends[0][1].caption, /\.ytmp4/);
});

test('.aktifaudiomenu toggles the menu audio appendix', async () => {
  const state = { plugins: {} };
  const database = {
    read: () => structuredClone(state.plugins),
    update: async (_collection, updater) => {
      await updater(state.plugins);
    }
  };
  const service = createMenuService({
    registry: createRegistry(),
    config,
    loadAssets: withAudio,
    database,
    version: '2.0.0'
  });
  const off = createContext({ args: ['gak'], isOwner: true });
  assert.match(await service.setAudioMenu(off.ctx), /dinonaktifkan/);
  assert.equal(service.preferences.audioMenu, false);
  assert.equal(state.plugins.menuPreferences.audioMenu, false);
  const { ctx, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  assert.ok(Buffer.isBuffer(sends[0][1].image));
  const on = createContext({ args: ['ya'], isOwner: true });
  assert.match(await service.setAudioMenu(on.ctx), /diaktifkan/);
  assert.equal(service.preferences.audioMenu, true);
});
