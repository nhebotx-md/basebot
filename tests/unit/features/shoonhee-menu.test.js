'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  toSmallCaps,
  toMonoUpperBold,
  getTimeGreeting,
  pickSymbolSet,
  sortCategories,
  buildMenuText,
  renderAllMenuText,
  renderCategoryIndexText,
  renderCategoryDetailText,
  renderCategoryNotFound,
  renderAccessDenied,
  loadMenuAssets
} = require('../../../src/features/menu/shoonhee-menu');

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
  assert.deepEqual(
    visible.map(item => item.slug),
    ['main', 'tools']
  );
  assert.equal(visible[1].emoji, '🛠️');
  const ownerVisible = sortCategories(categories, { isOwner: true });
  assert.equal(ownerVisible[0].slug, 'owner');
});

test('buildMenuText renders the main menu with copyable commands', () => {
  const text = buildMenuText({
    botName: 'MUSE-MD',
    version: '2.0.0',
    mode: 'PUBLIC',
    prefix: '.',
    uptime: '1j 1m 1dtk',
    ownerName: 'NheExplainer',
    pushname: 'Tester',
    role: 'User',
    roleEmoji: '👤',
    time: '09:57',
    date: 'Rabu, 18 November 2026',
    greeting: 'Selamat Pagi 🌅',
    categories: [{ slug: 'tools', emoji: '🛠️', commands: ['sample'] }],
    totalCommands: 1
  });
  assert.ok(text.includes('Selamat Pagi 🌅, *Tester*!'));
  assert.ok(text.includes('*INFO BOT*'));
  assert.ok(text.includes('*1 perintah*'));
  assert.ok(text.includes('`.catmenu tools` · 1'));
  assert.ok(text.includes('`.allmenu`'));
});

test('renderAllMenuText renders header, legend and boxed category sections', () => {
  const text = renderAllMenuText({
    botName: 'MUSE-MD',
    ownerName: 'NheExplainer',
    pushname: 'Tester',
    role: 'User',
    roleEmoji: '👤',
    greeting: 'Selamat Pagi 🌅',
    totalFeatures: 1,
    prefix: '.',
    categories: [
      {
        slug: 'tools',
        label: 'tools',
        emoji: '🛠️',
        plugins: [{ name: 'sample-tool', commands: ['sample'], permissions: { adminOnly: true } }]
      }
    ]
  });
  assert.match(text, /MUSE-MD/);
  assert.ok(text.includes('*1 perintah* · 1 kategori'));
  assert.ok(text.includes('Ⓐ Admin grup'));
  assert.ok(text.includes('TOOLS · 1'));
  assert.ok(text.includes('`.sample` Ⓐ'));
  assert.ok(text.includes('Pemilik · NheExplainer'));
});

test('menucat renderers cover index, detail, not-found and access-denied', () => {
  const categories = [{ slug: 'tools', label: 'tools', emoji: '🛠️', commands: ['sample', 'sample2'] }];
  assert.match(renderCategoryIndexText({ categories, prefix: '.' }), /KATEGORI · 1/);
  assert.match(renderCategoryIndexText({ categories, prefix: '.' }), /catmenu tools` · 2/);
  const detail = renderCategoryDetailText({ category: categories[0], prefix: '.' });
  assert.match(detail, /\.sample2/);
  assert.match(detail, /TOOLS · 2/);
  assert.match(renderCategoryNotFound({ prefix: '.', categoryArg: 'nope' }), /KATEGORI TIDAK DITEMUKAN/);
  assert.match(renderAccessDenied({}), /AKSES DITOLAK/);
});

test('custom prefix and category sections match across menus', () => {
  const category = { slug: 'ai', commands: ['z', 'a', 'a'] };
  const data = { prefix: '!', categories: [category], category };
  const detail = renderCategoryDetailText(data);
  assert.ok(renderAllMenuText(data).includes(detail.split('\n\n')[0]));
  assert.ok(detail.includes('`!a`\n│ `!z`'));
  assert.ok(buildMenuText(data).includes('`!catmenu ai`'));
  assert.ok(renderCategoryIndexText(data).includes('`!catmenu ai`'));
  assert.ok(renderAllMenuText({ categories: [] }).includes('Belum ada perintah'));
});

test('menu assets load from the repo assets directory', () => {
  const assets = loadMenuAssets();
  assert.ok(Buffer.isBuffer(assets.imageBuffer));
  assert.ok(Buffer.isBuffer(assets.thumbBuffer));
  assert.ok(Buffer.isBuffer(assets.allmenuThumbBuffer));
  for (const [key, file] of [
    ['audioBuffer', 'audio/ShooNhee.mp3'],
    ['videoBuffer', 'video/ShooNhee.mp4']
  ]) {
    const fs = require('node:fs');
    const path = 'assets/' + file;
    assert.deepEqual(assets[key], fs.existsSync(path) ? fs.readFileSync(path) : null);
  }
});
