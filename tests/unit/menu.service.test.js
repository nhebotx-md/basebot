'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMenuService, normalizeCategory, formatUptime, MENU_THEMES } = require('../../src/core/messaging/menu.service');
const { CommandDispatcher, commandSimilarity, findCommandSuggestions } = require('../../src/core/messaging/command-dispatcher');

const plugins = [
  { name: 'yt-download', category: 'download', commands: ['ytmp4', 'ytv'], description: 'Unduh video dari YouTube.', usage: '.ytmp4 <url>', permissions: {} },
  { name: 'owner-tools', category: 'owner', commands: ['setmode'], description: 'Mengubah mode bot.', usage: '.setmode public', permissions: {} },
  { name: 'ping', category: 'utility', commands: ['ping'], description: 'Memeriksa respons bot.', usage: '.ping', permissions: {} },
  { name: 'assistant', category: 'ai', commands: ['ask'], description: 'Asisten AI.', usage: '.ask pertanyaan', permissions: {} },
  { name: 'group-tools', category: 'group', commands: ['tagall'], description: 'Mengelola anggota grup.', usage: '.tagall', permissions: {} }
];

function createContext(overrides = {}) {
  const replies = [];
  const sends = [];
  return {
    ctx: {
      command: 'menu', args: [], prefix: '.', pushname: 'Pengguna Uji',
      isOwner: false, isGroupAdmin: false, isGroup: false, isPrivate: true,
      publicMode: true, sender: 'user@s.whatsapp.net', chat: 'user@s.whatsapp.net',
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
    list: ({ includeDisabled } = {}) => includeDisabled ? plugins : plugins,
    getByCommand: command => plugins.find(plugin => plugin.commands.includes(String(command).toLowerCase()))
  };
}

const config = { botName: 'ShoNhe', ownerName: 'Owner MUSE-MD', prefix: '.', publicMode: true, timezone: 'Asia/Jakarta' };

test('normalizeCategory handles case and spaces', () => {
  assert.equal(normalizeCategory('AI Tools'), 'ai-tools');
});

test('formatUptime formats process uptime', () => {
  assert.equal(formatUptime(3661), '1j 1m 1dtk');
});

test('.menu keeps the manually selected variant and never rotates automatically', async () => {
  const state = { plugins: {} };
  const database = {
    read: () => structuredClone(state.plugins),
    update: async (_collection, updater) => { await updater(state.plugins); }
  };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const selected = createContext({ args: ['v4'], isOwner: true });
  assert.match(await service.setTheme(selected.ctx, 'menu'), /ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
  assert.match(await service.setTheme(selected.ctx, 'menu'), /V4/);
  assert.equal(service.preferences.menuTheme, 'v4');
  assert.equal(state.plugins.menuPreferences.menuTheme, 'v4');

  const { ctx, replies } = createContext({ sendMessage: undefined });
  for (let index = 0; index < 5; index += 1) await service.execute(ctx);
  assert.equal(replies.length, 5);
  assert.ok(replies.every(output => output.includes('ʙᴏᴛ ɪɴꜰᴏ')));
  assert.ok(replies.every(output => output.includes('Pengguna Uji')));
  assert.equal(service.getNextTheme(), 'v4');
  assert.equal(service.preferences.menuTheme, 'v4');
});

test('menu variants v1-v8 deliver the same ShooNhee text through different transports', async () => {
  const texts = new Set();
  for (const variant of MENU_THEMES) {
    const database = { read: () => ({ menuPreferences: { menuTheme: variant } }) };
    const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
    texts.add(service.renderMenu(createContext().ctx));
    const { ctx, replies, sends } = createContext({ command: 'menu' });
    await service.execute(ctx);
    assert.equal(replies.length, 0);
    assert.ok(sends.length >= 1);
    const first = sends[0][1];
    if (variant === 'v1') {
      assert.ok(Buffer.isBuffer(first.image));
      assert.equal(first.contextInfo, undefined);
    }
    if (variant === 'v2') {
      assert.ok(Buffer.isBuffer(first.image));
      assert.match(first.caption, /ʙᴏᴛ ɪɴꜰᴏ/);
      assert.ok(first.contextInfo);
    }
    if (variant === 'v3') {
      assert.ok(Buffer.isBuffer(first.document));
      assert.equal(first.mimetype, 'image/png');
    }
    if (variant === 'v4') {
      assert.ok(Buffer.isBuffer(first.video));
      assert.equal(first.gifPlayback, true);
    }
    if (variant === 'v5') assert.ok(first.buttons);
  }
  assert.equal(texts.size, 1);
});

test('category variants v1-v4 deliver the same text through different transports', async () => {
  for (const variant of ['v1', 'v2', 'v3', 'v4']) {
    const database = { read: () => ({ menuPreferences: { categoryTheme: variant } }) };
    const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
    const { ctx, replies, sends } = createContext({ command: 'catmenu', args: ['download'] });
    await service.execute(ctx);
    if (variant === 'v1') {
      assert.equal(replies.length, 1);
      assert.equal(sends.length, 0);
      assert.match(replies[0], /DOWNLOAD/);
      assert.match(replies[0], /\.ytmp4/);
    }
    if (variant === 'v2') {
      assert.equal(replies.length, 0);
      assert.equal(sends.length, 1);
      assert.match(sends[0][1].text, /DOWNLOAD/);
      assert.ok(sends[0][1].contextInfo);
    }
    if (variant === 'v3') {
      assert.equal(sends.length, 1);
      assert.ok(Buffer.isBuffer(sends[0][1].image));
      assert.match(sends[0][1].caption, /DOWNLOAD/);
    }
    if (variant === 'v4') assert.ok(sends[0][1].buttons);
  }
});

test('menu variant settings are owner-only, independent, and persistent', async () => {
  const state = { plugins: {} };
  const database = {
    read: () => structuredClone(state.plugins),
    update: async (_collection, updater) => { await updater(state.plugins); }
  };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const denied = createContext({ args: ['v2'] });
  assert.match(await service.setTheme(denied.ctx, 'menu'), /hanya dapat digunakan owner/);
  assert.equal(service.preferences.menuTheme, 'v2');

  const ownerMain = createContext({ args: ['v3'], isOwner: true });
  assert.match(await service.setTheme(ownerMain.ctx, 'menu'), /V3/);
  assert.equal(service.preferences.menuTheme, 'v3');
  assert.equal(state.plugins.menuPreferences.menuTheme, 'v3');

  const ownerCategory = createContext({ args: ['v4'], isOwner: true });
  assert.match(await service.setTheme(ownerCategory.ctx, 'category'), /V4/);
  assert.equal(service.preferences.categoryTheme, 'v4');
  assert.equal(state.plugins.menuPreferences.categoryTheme, 'v4');
  assert.equal(service.preferences.menuTheme, 'v3');

  const ownerAllmenu = createContext({ args: ['v5'], isOwner: true });
  assert.match(await service.setTheme(ownerAllmenu.ctx, 'allmenu'), /V5/);
  assert.equal(service.preferences.allmenuVariant, 'v5');
  assert.equal(state.plugins.menuPreferences.allmenuVariant, 'v5');

  const invalid = createContext({ args: ['v9'], isOwner: true });
  assert.match(await service.setTheme(invalid.ctx, 'menu'), /Variant tidak valid/);
});

test('setmenu, setcatmenu and setallmenu pickers look different from each other', async () => {
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
  const menuPicker = await service.setTheme(createContext({ args: [], isOwner: true }).ctx, 'menu');
  const catPicker = await service.setTheme(createContext({ args: [], isOwner: true }).ctx, 'category');
  const allPicker = await service.setTheme(createContext({ args: [], isOwner: true }).ctx, 'allmenu');
  assert.notEqual(menuPicker, catPicker);
  assert.notEqual(menuPicker, allPicker);
  assert.notEqual(catPicker, allPicker);
  // Masing-masing punya bingkai, emoji, penomoran, dan intro sendiri.
  assert.match(menuPicker, /╭━━━〔 🎨 \*sᴇᴛ ᴍᴇɴᴜ\* 〕━━━╮/);
  assert.match(menuPicker, /1\. 🖼️ \*V1 — Simple\*/);
  assert.match(menuPicker, /V6 — Poll/);
  assert.match(menuPicker, /Ketik \*\.setmenu <nomor>\*/);
  assert.match(catPicker, /┏━━━〔 📂 \*sᴇᴛ ᴍᴇɴᴜᴄᴀᴛ\* 〕━━━┓/);
  assert.match(catPicker, /1️⃣ 📝 \*V1 — Simple Text\*/);
  assert.match(catPicker, /V5 — Poll/);
  assert.match(catPicker, /Ketik \*\.setcatmenu <nomor>\*/);
  assert.match(allPicker, /╔═══〔 📋 \*sᴇᴛ ᴀʟʟᴍᴇɴᴜ\* 〕═══╗/);
  assert.match(allPicker, /⓵ 📝 \*V1 — Simple Text\*/);
  assert.match(allPicker, /V6 — Poll/);
  assert.match(allPicker, /Ketik \*\.setallmenu <nomor>\*/);
  // Tidak ada daftar interaktif di picker mana pun.
  for (const picker of [menuPicker, catPicker, allPicker]) {
    assert.doesNotMatch(picker, /single_select|nativeFlow|viewOnce/i);
  }
});

test('setTheme accepts numbers and variant names, with distinct confirmations', async () => {
  const state = { plugins: {} };
  const database = {
    read: () => structuredClone(state.plugins),
    update: async (_collection, updater) => { await updater(state.plugins); }
  };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const byNumber = await service.setTheme(createContext({ args: ['6'], isOwner: true }).ctx, 'menu');
  assert.match(byNumber, /ᴍᴇɴᴜ ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
  assert.match(byNumber, /V6 — Poll/);
  assert.match(byNumber, /Coba: \*\.menu\*/);
  assert.equal(service.preferences.menuTheme, 'v6');
  const byName = await service.setTheme(createContext({ args: ['poll'], isOwner: true }).ctx, 'category');
  assert.match(byName, /ᴍᴇɴᴜᴄᴀᴛ ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
  assert.match(byName, /V5 — Poll/);
  assert.match(byName, /Coba: \*\.menucat tools\*/);
  assert.equal(service.preferences.categoryTheme, 'v5');
  const byNumberAll = await service.setTheme(createContext({ args: ['7'], isOwner: true }).ctx, 'allmenu');
  assert.match(byNumberAll, /ᴀʟʟᴍᴇɴᴜ ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
  assert.match(byNumberAll, /V7 — Dokumen Teks/);
  assert.match(byNumberAll, /Coba: \*\.allmenu\*/);
  assert.equal(service.preferences.allmenuVariant, 'v7');
  const invalid = await service.setTheme(createContext({ args: ['v99'], isOwner: true }).ctx, 'menu');
  assert.match(invalid, /Variant tidak valid/);
  assert.match(invalid, /v1, v2, v3, v4, v5, v6, v7, v8/);
});

test('menu v6 sends a category poll and registers it for vote replies', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v6', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const client = {};
  const sends = [];
  const sentMessage = {
    key: { id: 'POLL1', remoteJid: 'user@s.whatsapp.net' },
    message: { pollCreationMessage: { name: 'Pilih kategori', options: [] } }
  };
  const ctx = {
    command: 'menu', args: [], prefix: '.', pushname: 'Pengguna Uji',
    isOwner: false, isGroupAdmin: false, isGroup: false, isPrivate: true,
    publicMode: true, sender: 'user@s.whatsapp.net', chat: 'user@s.whatsapp.net',
    client,
    reply: async () => {},
    sendMessage: async (...args) => { sends.push(args); return sentMessage; }
  };
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  const poll = sends[0][1].poll;
  assert.ok(poll);
  assert.equal(poll.selectableCount, 1);
  assert.match(poll.name, /Pilih kategori/);
  assert.ok(poll.values.some(value => value.includes('download')));
  assert.ok(poll.values.length <= 12);
  const stored = client.__museMenuPolls.get('user@s.whatsapp.net:POLL1');
  assert.ok(stored);
  assert.equal(stored.menuPoll.kind, 'menu');
  assert.equal(stored.menuPoll.options[0].action.type, 'category');
});

test('menu v6 falls back to text when there is no client to track the poll', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v6', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const { ctx, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  assert.match(sends[0][1].text, /ʙᴏᴛ ɪɴꜰᴏ/);
});

test('menu v7 sends the menu as a .txt document and falls back to text on upload failure', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v7', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const ok = createContext({ command: 'menu' });
  await service.execute(ok.ctx);
  assert.equal(ok.sends.length, 1);
  assert.ok(Buffer.isBuffer(ok.sends[0][1].document));
  assert.equal(ok.sends[0][1].mimetype, 'text/plain');
  assert.match(ok.sends[0][1].fileName, /-menu\.txt$/);
  assert.match(ok.sends[0][1].document.toString('utf8'), /ʙᴏᴛ ɪɴꜰᴏ/);

  const fallback = [];
  const failing = createContext({
    command: 'menu',
    sendMessage: async (_chat, content) => {
      if (content?.document) throw new Error('Media upload failed on all hosts');
      fallback.push(content);
    }
  });
  await service.execute(failing.ctx);
  assert.equal(fallback.length, 1);
  assert.match(fallback[0].text, /ʙᴏᴛ ɪɴꜰᴏ/);
});

test('menu v8 sends text plus the owner contact card when an owner number is configured', async () => {
  const ownerConfig = { ...config, owners: ['6281234567890'] };
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v8', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config: ownerConfig, database, version: '2.0.0' });
  const { ctx, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(sends.length, 2);
  assert.match(sends[0][1].text, /ʙᴏᴛ ɪɴꜰᴏ/);
  const vcard = sends[1][1].contacts.contacts[0].vcard;
  assert.match(vcard, /6281234567890/);
  assert.match(vcard, /BEGIN:VCARD/);
  assert.equal(sends[1][1].contacts.displayName, 'Owner MUSE-MD');
});

test('menu v8 sends only text when no owner number is configured', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v8', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const { ctx, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(sends.length, 1);
  assert.match(sends[0][1].text, /ʙᴏᴛ ɪɴꜰᴏ/);
});

test('catmenu v5 polls commands of a category and v6 sends a .txt document', async () => {
  const database = { read: () => ({ menuPreferences: { categoryTheme: 'v5', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const client = {};
  const sends = [];
  const sentMessage = {
    key: { id: 'POLL2', remoteJid: 'user@s.whatsapp.net' },
    message: { pollCreationMessage: { name: 'Pilih command', options: [] } }
  };
  const pollCtx = createContext({
    command: 'catmenu', args: ['download'], client,
    sendMessage: async (...args) => { sends.push(args); return sentMessage; }
  });
  await service.execute(pollCtx.ctx);
  assert.equal(sends.length, 1);
  assert.ok(sends[0][1].poll);
  assert.ok(sends[0][1].poll.values.includes('.ytmp4'));
  assert.ok(sends[0][1].poll.values.includes('.ytv'));
  const stored = client.__museMenuPolls.get('user@s.whatsapp.net:POLL2');
  assert.equal(stored.menuPoll.kind, 'category');

  const docDb = { read: () => ({ menuPreferences: { categoryTheme: 'v6', audioMenu: false } }) };
  const docService = createMenuService({ registry: createRegistry(), config, database: docDb, version: '2.0.0' });
  const doc = createContext({ command: 'catmenu', args: ['download'] });
  await docService.execute(doc.ctx);
  assert.equal(doc.sends.length, 1);
  assert.equal(doc.sends[0][1].mimetype, 'text/plain');
  assert.match(doc.sends[0][1].fileName, /menucat-download\.txt$/);
});

test('allmenu v6 polls categories and v7 sends a .txt document', async () => {
  const database = { read: () => ({ menuPreferences: { allmenuVariant: 'v6', audioMenu: false } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const client = {};
  const sends = [];
  const sentMessage = {
    key: { id: 'POLL3', remoteJid: 'user@s.whatsapp.net' },
    message: { pollCreationMessage: { name: 'Pilih kategori', options: [] } }
  };
  const pollCtx = createContext({
    command: 'allmenu', client,
    sendMessage: async (...args) => { sends.push(args); return sentMessage; }
  });
  await service.execute(pollCtx.ctx);
  assert.equal(sends.length, 1);
  assert.ok(sends[0][1].poll);
  assert.ok(sends[0][1].poll.values.some(value => value.includes('download')));

  const docDb = { read: () => ({ menuPreferences: { allmenuVariant: 'v7', audioMenu: false } }) };
  const docService = createMenuService({ registry: createRegistry(), config, database: docDb, version: '2.0.0' });
  const doc = createContext({ command: 'allmenu' });
  await docService.execute(doc.ctx);
  assert.equal(doc.sends.length, 1);
  assert.equal(doc.sends[0][1].mimetype, 'text/plain');
  assert.match(doc.sends[0][1].fileName, /-allmenu\.txt$/);
});

test('setmenu, setcatmenu and setallmenu are standalone owner plugins routed through the registry', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  registry.menuService = service;
  const setmenu = require('../../plugins/owner/setmenu');
  const setcatmenu = require('../../plugins/owner/setcatmenu');
  const setallmenu = require('../../plugins/owner/setallmenu');
  assert.equal(setmenu.commands[0], 'setmenu');
  assert.equal(setcatmenu.commands[0], 'setcatmenu');
  assert.equal(setallmenu.commands[0], 'setallmenu');
  assert.equal(setmenu.permissions.ownerOnly, true);
  assert.equal(setcatmenu.permissions.ownerOnly, true);
  assert.equal(setallmenu.permissions.ownerOnly, true);

  for (const [plugin, command, args, key, expected] of [
    [setmenu, 'setmenu', ['v2'], 'menuTheme', 'v2'],
    [setcatmenu, 'setcatmenu', ['v4'], 'categoryTheme', 'v4'],
    [setallmenu, 'setallmenu', ['v5'], 'allmenuVariant', 'v5']
  ]) {
    const { ctx, replies } = createContext({ command, args, isOwner: true, registry });
    await plugin.execute(ctx);
    assert.equal(service.preferences[key], expected);
    assert.match(replies[0], /ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
  }
});

test('.menu v2 sends image + contextInfo without interactive messages', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v2' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const { ctx, replies, sends } = createContext({ command: 'menu' });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  // Gambar menu + lampiran audio menu (aktifaudiomenu aktif secara default).
  assert.equal(sends.length, 2);
  assert.ok(Buffer.isBuffer(sends[0][1].image));
  assert.match(sends[0][1].caption, /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(sends[0][1].caption, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
  assert.ok(sends[0][1].contextInfo);
  assert.ok(Buffer.isBuffer(sends[1][1].audio));
});

test('.menu v2 remains usable when no interactive-list transport is available', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v2' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const replies = [];
  const { ctx } = createContext({ command: 'menu', sendMessage: undefined, reply: async value => replies.push(value) });
  await service.execute(ctx);
  assert.equal(replies.length, 1);
  assert.match(replies[0], /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(replies[0], /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
});

test('.menu v2 falls back to text when media upload to WhatsApp CDN fails', async () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v2' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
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
  assert.match(sends[0].text, /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(sends[0].text, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
  assert.ok(sends[0].contextInfo);
});

test('.allmenu v2 falls back to text when media upload to WhatsApp CDN fails', async () => {
  const database = { read: () => ({ menuPreferences: { allmenuVariant: 'v2' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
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
  assert.match(sends[0].text, /KETERANGAN/);
  assert.match(sends[0].text, /\.ping/);
  assert.ok(sends[0].contextInfo);
});

test('.catmenu v2 sends text + contextInfo', async () => {
  const database = { read: () => ({ menuPreferences: { categoryTheme: 'v2' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
  const index = createContext({ command: 'catmenu', args: [] });
  await service.execute(index.ctx);
  assert.equal(index.replies.length, 0);
  assert.equal(index.sends.length, 1);
  assert.match(index.sends[0][1].text, /𝗗𝗔𝗙𝗧𝗔𝗥 𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜/);
  assert.ok(index.sends[0][1].contextInfo);
  const category = createContext({ command: 'catmenu', args: ['download'] });
  await service.execute(category.ctx);
  assert.equal(category.replies.length, 0);
  assert.equal(category.sends.length, 1);
  assert.match(category.sends[0][1].text, /DOWNLOAD/);
  assert.match(category.sends[0][1].text, /\.ytmp4/);
  assert.doesNotMatch(category.sends[0][1].text, /Unduh video dari YouTube/);
});

test('.setmenu and .setcatmenu remain plain theme-setting commands', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  registry.menuService = service;
  const setmenu = require('../../plugins/owner/setmenu');
  const setcatmenu = require('../../plugins/owner/setcatmenu');

  for (const [plugin, command, args, key, expected] of [
    [setmenu, 'setmenu', ['v2'], 'menuTheme', 'v2'],
    [setcatmenu, 'setcatmenu', ['v2'], 'categoryTheme', 'v2']
  ]) {
    const { ctx, replies, sends } = createContext({ command, args, isOwner: true, registry });
    await plugin.execute(ctx);
    assert.equal(service.preferences[key], expected);
    assert.match(replies[0], /ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ/);
    assert.equal(sends.length, 0);
  }
});

test('menu variant preferences are restored from database on service recreation', () => {
  const database = { read: () => ({ menuPreferences: { menuTheme: 'v3', categoryTheme: 'v1' } }) };
  const service = createMenuService({ registry: createRegistry(), config, database });
  assert.equal(service.preferences.menuTheme, 'v3');
  assert.equal(service.preferences.categoryTheme, 'v1');
  assert.match(service.renderMenu(createContext().ctx), /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(service.renderCategory(createContext({ command: 'catmenu', args: ['download'] }).ctx), /DOWNLOAD/);
});

test('.menu builds categories from active registry plugins and hides owner-only categories', async () => {
  const { ctx, replies, sends } = createContext();
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0', startedAt: Date.now() - 60000 });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  assert.equal(sends.length, 2);
  const caption = sends[0][1].caption;
  assert.match(caption, /ShoNhe/);
  assert.doesNotMatch(caption, /modules|modul|description|fungsi/i);
  assert.match(caption, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
  assert.match(caption, /ᴍᴇɴᴜᴄᴀᴛ ᴜᴛɪʟɪᴛʏ/);
  assert.match(caption, /ᴍᴇɴᴜᴄᴀᴛ ᴀɪ/);
  assert.doesNotMatch(caption, /ᴍᴇɴᴜᴄᴀᴛ ᴏᴡɴᴇʀ/);
  assert.doesNotMatch(caption, /ᴍᴇɴᴜᴄᴀᴛ ɢʀᴏᴜᴘ/);
  assert.match(caption, /Pengguna Uji/);

  const groupMember = createContext({ isGroup: true, isPrivate: false, isGroupAdmin: false });
  const memberMenu = createMenuService({ registry: createRegistry(), config, version: '2.0.0', startedAt: Date.now() - 60000 });
  const memberOutput = memberMenu.renderMenu(groupMember.ctx);
  assert.doesNotMatch(memberOutput, /ᴍᴇɴᴜᴄᴀᴛ ɢʀᴏᴜᴘ/);

  const groupAdmin = createContext({ isGroup: true, isPrivate: false, isGroupAdmin: true });
  const adminMenu = createMenuService({ registry: createRegistry(), config, version: '2.0.0', startedAt: Date.now() - 60000 });
  const adminOutput = adminMenu.renderMenu(groupAdmin.ctx);
  assert.match(adminOutput, /ᴍᴇɴᴜᴄᴀᴛ ɢʀᴏᴜᴘ/);
  assert.doesNotMatch(adminOutput, /ᴍᴇɴᴜᴄᴀᴛ ᴏᴡɴᴇʀ/);
});

test('.catmenu <category> lists its commands in ShooNhee style', async () => {
  const { ctx, replies, sends } = createContext({ command: 'catmenu', args: ['download'] });
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
  await service.execute(ctx);
  assert.equal(replies.length, 0);
  assert.equal(sends.length, 1);
  const text = sends[0][1].text;
  assert.match(text, /DOWNLOAD/);
  assert.match(text, /\.ytmp4/);
  assert.match(text, /\.ytv/);
  assert.match(text, /Total: `2` commands/);
  assert.doesNotMatch(text, /Unduh video dari YouTube|Command:|Fungsi\s*:|Pakai\s*:|FEATURE GUIDE/);
});

test('.group opens the detailed guide for every plugin in the selected category', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  const { ctx, replies } = createContext({ command: 'group', isGroup: true, isPrivate: false, isGroupAdmin: true });
  assert.equal(service.canHandle('group'), true);
  await service.execute(ctx);
  assert.match(replies[0], /GROUP HUB/);
  assert.match(replies[0], /Command:/);
  assert.match(replies[0], /Fungsi\s*:/);
  assert.match(replies[0], /Pakai\s*:/);
  assert.match(replies[0], /\.tagall/);
});

test('.catmenu renders one ShooNhee-styled section per category', () => {
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
  const assistant = service.renderCategory(createContext({ command: 'catmenu', args: ['ai'] }).ctx);
  const community = service.renderCategory(createContext({ command: 'catmenu', args: ['group'], isGroup: true, isPrivate: false, isGroupAdmin: true }).ctx);
  const utility = service.renderCategory(createContext({ command: 'catmenu', args: ['utility'] }).ctx);
  assert.equal(new Set([assistant, community, utility]).size, 3);
  assert.match(assistant, /🤖/);
  assert.match(assistant, /\*AI\*/);
  assert.match(community, /👥/);
  assert.match(community, /\*GROUP\*/);
  assert.match(utility, /🔧/);
  assert.match(utility, /\*UTILITY\*/);
});

test('.catmenu exposes owner-only plugins to the owner only', async () => {
  const registry = createRegistry();
  const service = createMenuService({ registry, config, version: '2.0.0' });
  const member = createContext({ command: 'catmenu', args: ['owner'] });
  await service.execute(member.ctx);
  assert.match(member.sends[0][1].text, /𝗔𝗞𝗦𝗘𝗦 𝗗𝗜𝗧𝗢𝗟𝗔𝗞/);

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
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0', clock: () => new Date('2026-11-15T12:00:00Z') });
  const menu = service.renderMenu(createContext().ctx);
  const category = service.renderCategory(createContext({ command: 'catmenu', args: ['download'] }).ctx);
  assert.match(menu, /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(menu, /ᴜsᴇʀ ɪɴꜰᴏ/);
  assert.match(menu, /ᴅᴀꜰᴛᴀʀ ᴍᴇɴᴜ/);
  assert.match(menu, /User/);
  assert.match(menu, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
  assert.match(category, /DOWNLOAD/);
  assert.match(category, /\.ytmp4/);
  assert.doesNotMatch(category, /Unduh video dari YouTube|Command:|Fungsi\s*:|Pakai\s*:|FEATURE GUIDE/);
});

test('.catmenu category index and unknown category use the same frame language', () => {
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
  const index = service.renderCategory(createContext({ command: 'catmenu' }).ctx);
  const missing = service.renderCategory(createContext({ command: 'catmenu', args: ['not-real'] }).ctx);
  assert.match(index, /𝗗𝗔𝗙𝗧𝗔𝗥 𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜/);
  assert.match(index, /𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜/);
  assert.match(index, /menucat tools/);
  assert.match(missing, /𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜 𝗧𝗜𝗗𝗔𝗞 𝗗𝗜𝗧𝗘𝗠𝗨𝗞𝗔𝗡/);
  assert.match(missing, /tidak tersedia/);
});

test('dispatcher handles built-in menu commands before plugin lookup', async () => {
  let executed = false;
  const dispatcher = new CommandDispatcher({
    registry: { getByCommand() { throw new Error('plugin lookup should not run for built-in menu'); } },
    menuService: {
      canHandle: command => command === 'menu',
      execute: async () => { executed = true; }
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
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
  assert.equal(service.canHandle('help'), true);
  await service.execute(ctx);
  assert.match(sends[0][1].caption, /ʙᴏᴛ ɪɴꜰᴏ/);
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
  assert.equal(hidden.some(item => item.command === 'setmode'), false);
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

test('menu variants share the same ShooNhee system information', () => {
  const fixedNow = new Date('2026-11-18T02:57:53.000Z');
  const service = createMenuService({
    registry: createRegistry(),
    config,
    version: '2.0.0',
    startedAt: fixedNow.getTime() - 3661_000,
    clock: () => fixedNow
  });
  for (const variant of MENU_THEMES) {
    const output = service.renderMenu(createContext().ctx);
    assert.match(output, /Pengguna Uji/);
    assert.match(output, /PUBLIC/);
    assert.match(output, /WIB/);
    assert.match(output, /ᴜᴘᴛɪᴍᴇ/);
    assert.match(output, /1j 1m 1dtk/);
    assert.match(output, /4 Commands/);
    assert.match(output, /ᴍᴇɴᴜᴄᴀᴛ ᴅᴏᴡɴʟᴏᴀᴅ/);
  }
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
  const service = createMenuService({ registry: createRegistry(), config, version: '2.0.0' });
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
    update: async (_collection, updater) => { await updater(state.plugins); }
  };
  const service = createMenuService({ registry: createRegistry(), config, database, version: '2.0.0' });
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
