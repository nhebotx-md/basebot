'use strict';

// Renderer tampilan menu gaya ShooNhee-md, diadaptasi ke arsitektur basebot.
// Modul ini murni: semua teks dirender dari data kategori registry basebot
// ({ slug, label, plugins }) — tidak ada daftar command yang di-hardcode.
// Sumber tampilan: plugins/main/menu.js, allmenu.js, dan menucat.js dari
// repo nhebotx-md/ShooNhee-md (tampilan standar di masing-masing file).
// Sistem varian/pemilihan versi sudah dihapus (2026-12-09): modul ini hanya
// merender satu tampilan standar per perintah.

const fs = require('node:fs');
const path = require('node:path');

// Emoji per kategori (ShooNhee-md), ditambah kategori yang hanya ada di basebot.
const CATEGORY_EMOJIS = Object.freeze({
  owner: '👑',
  main: '🏠',
  utility: '🔧',
  fun: '🎮',
  group: '👥',
  download: '📥',
  downloader: '📥',
  search: '🔍',
  tools: '🛠️',
  sticker: '🖼️',
  ai: '🤖',
  game: '🎯',
  media: '🎬',
  info: 'ℹ️',
  religi: '☪️',
  islamic: '☪️',
  panel: '🖥️',
  user: '📊',
  linode: '☁️',
  random: '🎲',
  canvas: '🎨',
  vps: '🌊',
  store: '🏪',
  premium: '💎',
  convert: '🔄',
  economy: '💰',
  cek: '📋',
  ephoto: '🎨',
  jpm: '📢',
  pushkontak: '📱',
  system: '◈',
  account: '♙',
  image: '▧',
  anime: '✿',
  finance: '＄',
  news: '▤',
  rpg: '⚔',
  tts: '♫'
});

// Urutan tampil kategori (ShooNhee-md CATEGORY_PRIORITY / CATEGORY_ORDER),
// kategori basebot yang tidak ada di daftar ShooNhee diletakkan di akhir.
const CATEGORY_ORDER = Object.freeze([
  'owner',
  'main',
  'utility',
  'tools',
  'fun',
  'game',
  'download',
  'downloader',
  'search',
  'sticker',
  'media',
  'ai',
  'group',
  'religi',
  'islamic',
  'info',
  'cek',
  'economy',
  'user',
  'canvas',
  'random',
  'premium',
  'ephoto',
  'jpm',
  'pushkontak',
  'panel',
  'store',
  'system',
  'account',
  'image',
  'anime',
  'finance',
  'news',
  'convert',
  'rpg',
  'tts',
  'vps'
]);

// Lima set simbol estetika allmenu/menucat ShooNhee-md (dipilih acak di sana).
// Di basebot set pertama (box-premium) dipakai sebagai default agar tampilan
// konsisten; pemanggil boleh memilih set lain lewat symbolSetIndex.
const SYMBOL_SETS = Object.freeze([
  Object.freeze({
    name: 'box-premium',
    tl: '╔',
    tr: '╗',
    bl: '╚',
    br: '╝',
    h: '═',
    v: '║',
    sepL: '╟',
    sepR: '╢',
    sepH: '─',
    teeL: '╠',
    teeB: '╩',
    bullet: '◈',
    arrow: '▸',
    diamond: '◆',
    star: '✦',
    bracketL: '❰',
    bracketR: '❱',
    dash: '─',
    dot: '•',
    marker: '◆'
  }),
  Object.freeze({
    name: 'round-soft',
    tl: '╭',
    tr: '╮',
    bl: '╰',
    br: '╯',
    h: '─',
    v: '│',
    sepL: '├',
    sepR: '┤',
    sepH: '─',
    teeL: '├',
    teeB: '┴',
    bullet: '⦿',
    arrow: '▸',
    diamond: '◆',
    star: '✦',
    bracketL: '❬',
    bracketR: '❭',
    dash: '─',
    dot: '•',
    marker: '◆'
  }),
  Object.freeze({
    name: 'heavy-block',
    tl: '▛',
    tr: '▜',
    bl: '▙',
    br: '▟',
    h: '▀',
    v: '▌',
    sepL: '▌',
    sepR: '▐',
    sepH: '▄',
    teeL: '▌',
    teeB: '▀',
    bullet: '◉',
    arrow: '▻',
    diamond: '◈',
    star: '✶',
    bracketL: '❰',
    bracketR: '❱',
    dash: '▀',
    dot: '·',
    marker: '◈'
  }),
  Object.freeze({
    name: 'geo-future',
    tl: '◤',
    tr: '◥',
    bl: '◣',
    br: '◢',
    h: '━',
    v: '┃',
    sepL: '┣',
    sepR: '┫',
    sepH: '━',
    teeL: '┣',
    teeB: '┻',
    bullet: '●',
    arrow: '→',
    diamond: '◆',
    star: '✷',
    bracketL: '〈',
    bracketR: '〉',
    dash: '━',
    dot: '·',
    marker: '◆'
  }),
  Object.freeze({
    name: 'elegant-thin',
    tl: '╓',
    tr: '╖',
    bl: '╙',
    br: '╜',
    h: '─',
    v: '│',
    sepL: '├',
    sepR: '┤',
    sepH: '─',
    teeL: '├',
    teeB: '└',
    bullet: '⬡',
    arrow: '▹',
    diamond: '◊',
    star: '✧',
    bracketL: '❮',
    bracketR: '❯',
    dash: '─',
    dot: '·',
    marker: '◊'
  })
]);

function pickSymbolSet(index) {
  if (Number.isInteger(index))
    return SYMBOL_SETS[((index % SYMBOL_SETS.length) + SYMBOL_SETS.length) % SYMBOL_SETS.length];
  return SYMBOL_SETS[Math.floor(Math.random() * SYMBOL_SETS.length)];
}

// Simbol premium acak ala menu.js ShooNhee-md (dipakai sebagai penutup panel).
const PREMIUM_SYMBOLS = Object.freeze([
  '⭔',
  '⌬',
  '〆',
  '»',
  '✧',
  '✪',
  '✹',
  '✦',
  '♢',
  '✯',
  '❖',
  '◆',
  '★',
  '⊗',
  '⊕',
  '⊙',
  '⌖',
  '⌕',
  '⌘',
  '⌙',
  '⌝',
  '⌞',
  '⎈',
  '⎯',
  '⎱',
  '⟊',
  '⟐',
  '⟫',
  '⟁',
  '⬣'
]);

const SMALL_CAPS_MAP = Object.freeze({
  a: 'ᴀ',
  b: 'ʙ',
  c: 'ᴄ',
  d: 'ᴅ',
  e: 'ᴇ',
  f: 'ꜰ',
  g: 'ɢ',
  h: 'ʜ',
  i: 'ɪ',
  j: 'ᴊ',
  k: 'ᴋ',
  l: 'ʟ',
  m: 'ᴍ',
  n: 'ɴ',
  o: 'ᴏ',
  p: 'ᴘ',
  q: 'ǫ',
  r: 'ʀ',
  s: 's',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ'
});

function toSmallCaps(text) {
  return String(text || '')
    .toLowerCase()
    .split('')
    .map(char => SMALL_CAPS_MAP[char] || char)
    .join('');
}

const BOLD_UPPER_MAP = Object.freeze({
  A: '𝗔',
  B: '𝗕',
  C: '𝗖',
  D: '𝗗',
  E: '𝗘',
  F: '𝗙',
  G: '𝗚',
  H: '𝗛',
  I: '𝗜',
  J: '𝗝',
  K: '𝗞',
  L: '𝗟',
  M: '𝗠',
  N: '𝗡',
  O: '𝗢',
  P: '𝗣',
  Q: '𝗤',
  R: '𝗥',
  S: '𝗦',
  T: '𝗧',
  U: '𝗨',
  V: '𝗩',
  W: '𝗪',
  X: '𝗫',
  Y: '𝗬',
  Z: '𝗭'
});

function toMonoUpperBold(text) {
  return String(text || '')
    .toUpperCase()
    .split('')
    .map(char => BOLD_UPPER_MAP[char] || char)
    .join('');
}

// Sapaan waktu ala Shon-formatter.js ShooNhee-md (jam WIB).
function getTimeGreeting(hour) {
  const h = Number.isFinite(hour) ? hour : new Date().getHours();
  if (h >= 4 && h < 10) return 'Selamat Pagi 🌅';
  if (h >= 10 && h < 15) return 'Selamat Siang ☀️';
  if (h >= 15 && h < 18) return 'Selamat Sore 🌇';
  return 'Selamat Malam 🌙';
}

function greetingEmoji(greeting) {
  if (String(greeting).includes('Pagi')) return '🌅';
  if (String(greeting).includes('Siang')) return '☀️';
  if (String(greeting).includes('Sore')) return '🌇';
  return '🌙';
}

// Daftar command unik sebuah plugin (tanpa alias duplikat).
function pluginCommands(plugin) {
  return [...new Set((plugin.commands || []).filter(Boolean))];
}

// Simbol izin command ala allmenu.js ShooNhee-md — di basebot hanya ada
// ownerOnly dan adminOnly (lihat permission-manager).
function commandSymbols(plugin) {
  const symbols = [];
  const permissions = plugin.permissions || {};
  if (permissions.ownerOnly === true || String(plugin.category || '').toLowerCase() === 'owner')
    symbols.push('Ⓞ');
  if (permissions.adminOnly === true) symbols.push('Ⓐ');
  return symbols.length ? ' ' + symbols.join(' ') : '';
}

// Urutkan kategori mengikuti CATEGORY_ORDER, sembunyikan kategori owner
// untuk non-owner, dan buang kategori kosong — sama seperti ShooNhee-md.
function sortCategories(categories, { isOwner = false } = {}) {
  const sorted = [...(categories || [])].sort((a, b) => {
    const indexA = CATEGORY_ORDER.indexOf(a.slug);
    const indexB = CATEGORY_ORDER.indexOf(b.slug);
    return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
  });
  return sorted
    .filter(category => category.slug !== 'owner' || isOwner)
    .filter(category => (category.plugins || []).length > 0)
    .map(category => ({
      ...category,
      emoji: CATEGORY_EMOJIS[category.slug] || '📁',
      commands: [...new Set(category.plugins.flatMap(plugin => pluginCommands(plugin)))]
    }));
}

// Gunakan teks asli untuk perintah agar bisa disalin ke chat.
function cmd(prefix, value) {
  return '`' + (prefix || '.') + value + '`';
}

function panel(title, rows) {
  return ['╭─ ✦ *' + title + '*', ...rows.map(row => '│ ' + row), '╰────────────'].join('\n');
}

function directory(categories, prefix) {
  const rows = categories.map(
    ({ emoji, slug, commands }) =>
      `${emoji || '📁'} ${cmd(prefix, 'catmenu ' + slug)} · ${commands?.length ?? 0}`
  );
  return panel('KATEGORI · ' + rows.length, rows.length ? rows : ['Belum ada kategori yang tersedia.']);
}

function welcome({ botName, greeting, pushname, roleEmoji, role }, title) {
  return [
    `✦ *${botName || 'MUSE-MD'}*  /  *${title}*`,
    `${greeting || 'Halo'}, *${pushname || 'Pengguna'}*!`,
    `${roleEmoji || '👤'} ${role || 'User'}`
  ].join('\n');
}

function buildMenuText(data = {}) {
  const { version, mode, prefix, uptime, ownerName, time, date, categories = [], totalCommands } = data;
  return [
    welcome(data, 'MENU UTAMA'),
    panel('INFO BOT', [
      `Versi ${version || '2.0.0'} · ${mode || 'PUBLIC'} · Awalan ${cmd(prefix, '')}`,
      `Aktif selama ${uptime || '-'}`,
      `Pemilik · ${ownerName || '-'}`,
      `${date || '-'} · ${time || '--:--'}`
    ]),
    `*${totalCommands ?? 0} perintah* tersedia. Ketik salah satu perintah kategori di bawah ini.`,
    directory(categories, prefix),
    'Lihat semua perintah → ' + cmd(prefix, 'allmenu')
  ].join('\n\n');
}

function commandPanel(category, prefix) {
  const markers = new Map();
  for (const plugin of category.plugins || []) {
    for (const name of pluginCommands(plugin)) markers.set(name, commandSymbols(plugin));
  }
  const names = [...new Set(category.commands || markers.keys())].sort((a, b) => a.localeCompare(b, 'id'));
  const label = String(category.label || category.slug).toUpperCase();
  return panel(
    `${category.emoji || '📁'} ${label} · ${names.length}`,
    names.map(name => cmd(prefix, name) + (markers.get(name) || ''))
  );
}

function legend(text) {
  return [text.includes('Ⓞ') && 'Ⓞ Pemilik', text.includes('Ⓐ') && 'Ⓐ Admin grup']
    .filter(Boolean)
    .join('   ·   ');
}

function renderAllMenuText(data = {}) {
  const { categories = [], prefix, totalFeatures, ownerName } = data;
  const body = categories.map(category => commandPanel(category, prefix)).join('\n\n');
  return [
    welcome(data, 'SEMUA PERINTAH'),
    `*${totalFeatures ?? 0} perintah* · ${categories.length} kategori`,
    legend(body),
    body || 'Belum ada perintah yang tersedia.',
    'Panduan → ' + cmd(prefix, 'help <perintah>'),
    'Menu utama → ' + cmd(prefix, 'menu'),
    '_Pemilik · ' + (ownerName || '-') + '_'
  ]
    .filter(Boolean)
    .join('\n\n');
}

function renderCategoryIndexText({ categories = [], prefix } = {}) {
  return [
    directory(categories, prefix),
    'Angka di samping kategori menunjukkan jumlah perintah.',
    'Semua perintah → ' + cmd(prefix, 'allmenu'),
    'Menu utama → ' + cmd(prefix, 'menu')
  ].join('\n\n');
}

function renderCategoryDetailText({ category, prefix } = {}) {
  const body = commandPanel(category, prefix);
  return [
    body,
    legend(body),
    'Panduan → ' + cmd(prefix, 'help ' + (category.commands?.[0] || '<perintah>')),
    'Daftar kategori → ' + cmd(prefix, 'catmenu')
  ]
    .filter(Boolean)
    .join('\n\n');
}

function renderCategoryNotFound({ prefix, categoryArg } = {}) {
  return panel('KATEGORI TIDAK DITEMUKAN', [
    `Kategori “${categoryArg}” tidak tersedia.`,
    'Daftar kategori → ' + cmd(prefix, 'catmenu')
  ]);
}

function renderAccessDenied() {
  return panel('AKSES DITOLAK', ['Kategori ini khusus pemilik bot.']);
}

function renderEmptyCategory({ category } = {}) {
  return panel('KATEGORI KOSONG', [`Belum ada perintah di kategori “${category}”.`]);
}

// ── Context info menu ───────────────────────────────────────────────────────
// Dulu ala ShooNhee-md: isForwarded + forwardingScore 9999 + externalAdReply
// tanpa sourceUrl. Kombinasi itu dirender WhatsApp secara tidak konsisten:
// di WhatsApp Business muncul sebagai kartu "Diteruskan berkali-kali" dengan
// preview, di WhatsApp biasa pesannya tidak tampil. Karena itu contextInfo
// kini hanya berisi mention pengirim — menu tampil sebagai teks biasa yang
// sama di semua klien WhatsApp. Parameter title/body/thumb dipertahankan
// di signature supaya pemanggil lama tidak perlu diubah.
function buildContextInfo({ sender } = {}) {
  return {
    mentionedJid: sender ? [sender] : []
  };
}

// ── Aset menu ───────────────────────────────────────────────────────────────
// Dibaca dari root repo (bukan process.cwd, supaya tetap benar saat bot
// dijalankan systemd dengan WorkingDirectory berbeda). Mengembalikan null
// bila file tidak ada — pengirim lalu jatuh ke teks biasa.
function loadMenuAsset(...segments) {
  try {
    const fullPath = path.join(__dirname, '..', '..', '..', ...segments);
    return fs.existsSync(fullPath) ? fs.readFileSync(fullPath) : null;
  } catch {
    return null;
  }
}

function loadMenuAssets() {
  return {
    imageBuffer: loadMenuAsset('assets', 'images', 'MuseBot.jpg'),
    thumbBuffer: loadMenuAsset('assets', 'images', 'MuseBot-thumb.jpg'),
    // Thumbnail cadangan allmenu (dipakai ShooNhee-md di varian menu 11/12).
    allmenuThumbBuffer: loadMenuAsset('assets', 'images', 'MuseBot-allmenu.jpg'),
    audioBuffer: loadMenuAsset('assets', 'audio', 'ShooNhee.mp3'),
    videoBuffer: loadMenuAsset('assets', 'video', 'ShooNhee.mp4')
  };
}

module.exports = {
  CATEGORY_EMOJIS,
  CATEGORY_ORDER,
  SYMBOL_SETS,
  PREMIUM_SYMBOLS,
  pickSymbolSet,
  toSmallCaps,
  toMonoUpperBold,
  getTimeGreeting,
  greetingEmoji,
  pluginCommands,
  commandSymbols,
  sortCategories,
  buildMenuText,
  renderAllMenuText,
  renderCategoryIndexText,
  renderCategoryDetailText,
  renderCategoryNotFound,
  renderAccessDenied,
  renderEmptyCategory,
  buildContextInfo,
  loadMenuAsset,
  loadMenuAssets
};
