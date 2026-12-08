'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  toSmallCaps, toMonoUpperBold, getTimeGreeting, pickSymbolSet,
  sortCategories, buildMenuText, renderAllMenuText,
  renderCategoryIndexText, renderCategoryDetailText,
  renderCategoryNotFound, renderAccessDenied, loadMenuAssets
} = require('../../src/core/messaging/shoonhee-menu');

test('toSmallCaps and toMonoUpperBold convert text to ShooNhee glyphs', () => {
  assert.equal(toSmallCaps('menucat tools'), 'ᴍᴇɴᴜᴄᴀᴛ ᴛᴏᴏʟs');
  assert.equal(toMonoUpperBold('kategori'), '𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜');
});

test('getTimeGreeting follows the ShooNhee day parts', () => {
  assert.equal(getTimeGreeting(6), 'Selamat Pagi 🌅');
  assert.equal(getTimeGreeting(12), 'Selamat Siang ☀️');
  assert.equal(getTimeGreeting(16), 'Selamat Sore 🌇');
  assert.equal(getTimeGreeting(21), 'Selamat Malam 🌙');
});

test('pickSymbolSet is deterministic by index', () => {
  assert.equal(pickSymbolSet(0).name, 'box-premium');
  assert.equal(pickSymbolSet(5).name, 'box-premium');
  assert.equal(pickSymbolSet(1).name, 'round-soft');
});

test('sortCategories follows ShooNhee priority and hides owner for non-owners', () => {
  const categories = [
    { slug: 'tools', label: 'tools', plugins: [{ name: 'a', commands: ['a'] }] },
    { slug: 'owner', label: 'owner', plugins: [{ name: 'b', commands: ['b'] }] },
    { slug: 'main', label: 'main', plugins: [{ name: 'c', commands: ['c'] }] },
    { slug: 'empty', label: 'empty', plugins: [] }
  ];
  const visible = sortCategories(categories, { isOwner: false });
  assert.deepEqual(visible.map(item => item.slug), ['main', 'tools']);
  assert.equal(visible[1].emoji, '🛠️');
  const ownerVisible = sortCategories(categories, { isOwner: true });
  assert.equal(ownerVisible[0].slug, 'owner');
});

test('buildMenuText renders the ShooNhee BOT INFO / USER INFO panels', () => {
  const text = buildMenuText({
    botName: 'MUSE-MD', version: '2.0.0', mode: 'PUBLIC', prefix: '.',
    uptime: '1j 1m 1dtk', ownerName: 'NheExplainer', pushname: 'Tester',
    role: 'User', roleEmoji: '👤', time: '09:57', date: 'Rabu, 18 November 2026',
    greeting: 'Selamat Pagi 🌅',
    categories: [{ slug: 'tools', emoji: '🛠️' }],
    totalCommands: 12
  });
  assert.match(text, /Hai \*@Tester\* 🪸/);
  assert.match(text, /ʙᴏᴛ ɪɴꜰᴏ/);
  assert.match(text, /ᴜsᴇʀ ɪɴꜰᴏ/);
  assert.match(text, /ᴅᴀꜰᴛᴀʀ ᴍᴇɴᴜ/);
  assert.match(text, /ᴍᴇɴᴜᴄᴀᴛ ᴛᴏᴏʟs/);
  assert.match(text, /12 Commands/);
});

test('renderAllMenuText renders header, legend and boxed category sections', () => {
  const text = renderAllMenuText({
    botName: 'MUSE-MD', ownerName: 'NheExplainer', pushname: 'Tester',
    role: 'User', roleEmoji: '👤', greeting: 'Selamat Pagi 🌅',
    totalFeatures: 3, prefix: '.',
    categories: [{
      slug: 'tools', label: 'tools', emoji: '🛠️',
      plugins: [{ name: 'sample-tool', commands: ['sample'], permissions: {} }]
    }]
  });
  assert.match(text, /MUSE-MD/);
  assert.match(text, /Total Fitur: `3` cmds/);
  assert.match(text, /Ⓞ = Owner Only/);
  assert.match(text, /TOOLS/);
  assert.match(text, /\*\.sample\*/);
  assert.match(text, /ᴅᴇᴠᴇʟᴏᴘᴇʀ: NheExplainer/);
});

test('menucat renderers cover index, detail, not-found and access-denied', () => {
  const categories = [{ slug: 'tools', label: 'tools', emoji: '🛠️', commands: ['sample', 'sample2'] }];
  assert.match(renderCategoryIndexText({ categories, prefix: '.' }), /𝗗𝗔𝗙𝗧𝗔𝗥 𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜/);
  assert.match(renderCategoryIndexText({ categories, prefix: '.' }), /TOOLS `2` cmds/);
  const detail = renderCategoryDetailText({ category: categories[0], prefix: '.' });
  assert.match(detail, /\.sample2/);
  assert.match(detail, /Total: `2` commands/);
  assert.match(renderCategoryNotFound({ prefix: '.', categoryArg: 'nope' }), /𝗞𝗔𝗧𝗘𝗚𝗢𝗥𝗜 𝗧𝗜𝗗𝗔𝗞 𝗗𝗜𝗧𝗘𝗠𝗨𝗞𝗔𝗡/);
  assert.match(renderAccessDenied({}), /𝗔𝗞𝗦𝗘𝗦 𝗗𝗜𝗧𝗢𝗟𝗔𝗞/);
});

test('menu assets load from the repo assets directory', () => {
  const assets = loadMenuAssets();
  assert.ok(Buffer.isBuffer(assets.imageBuffer));
  assert.ok(Buffer.isBuffer(assets.thumbBuffer));
  assert.ok(Buffer.isBuffer(assets.allmenuThumbBuffer));
  assert.ok(Buffer.isBuffer(assets.audioBuffer));
  assert.ok(Buffer.isBuffer(assets.videoBuffer));
});
