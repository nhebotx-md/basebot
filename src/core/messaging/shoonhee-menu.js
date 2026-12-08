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
  owner: '👑', main: '🏠', utility: '🔧', fun: '🎮', group: '👥',
  download: '📥', downloader: '📥', search: '🔍', tools: '🛠️',
  sticker: '🖼️', ai: '🤖', game: '🎯', media: '🎬', info: 'ℹ️',
  religi: '☪️', islamic: '☪️', panel: '🖥️', user: '📊', linode: '☁️',
  random: '🎲', canvas: '🎨', vps: '🌊', store: '🏪', premium: '💎',
  convert: '🔄', economy: '💰', cek: '📋', ephoto: '🎨', jpm: '📢',
  pushkontak: '📱', system: '◈', account: '♙', image: '▧', anime: '✿',
  finance: '＄', news: '▤', rpg: '⚔', tts: '♫'
});

// Urutan tampil kategori (ShooNhee-md CATEGORY_PRIORITY / CATEGORY_ORDER),
// kategori basebot yang tidak ada di daftar ShooNhee diletakkan di akhir.
const CATEGORY_ORDER = Object.freeze([
  'owner', 'main', 'utility', 'tools', 'fun', 'game', 'download',
  'downloader', 'search', 'sticker', 'media', 'ai', 'group', 'religi',
  'islamic', 'info', 'cek', 'economy', 'user', 'canvas', 'random',
  'premium', 'ephoto', 'jpm', 'pushkontak', 'panel', 'store', 'system',
  'account', 'image', 'anime', 'finance', 'news', 'convert', 'rpg', 'tts', 'vps'
]);

// Lima set simbol estetika allmenu/menucat ShooNhee-md (dipilih acak di sana).
// Di basebot set pertama (box-premium) dipakai sebagai default agar tampilan
// konsisten; pemanggil boleh memilih set lain lewat symbolSetIndex.
const SYMBOL_SETS = Object.freeze([
  Object.freeze({
    name: 'box-premium', tl: '╔', tr: '╗', bl: '╚', br: '╝',
    h: '═', v: '║', sepL: '╟', sepR: '╢', sepH: '─',
    teeL: '╠', teeB: '╩', bullet: '◈', arrow: '▸', diamond: '◆', star: '✦',
    bracketL: '❰', bracketR: '❱', dash: '─', dot: '•', marker: '◆'
  }),
  Object.freeze({
    name: 'round-soft', tl: '╭', tr: '╮', bl: '╰', br: '╯',
    h: '─', v: '│', sepL: '├', sepR: '┤', sepH: '─',
    teeL: '├', teeB: '┴', bullet: '⦿', arrow: '▸', diamond: '◆', star: '✦',
    bracketL: '❬', bracketR: '❭', dash: '─', dot: '•', marker: '◆'
  }),
  Object.freeze({
    name: 'heavy-block', tl: '▛', tr: '▜', bl: '▙', br: '▟',
    h: '▀', v: '▌', sepL: '▌', sepR: '▐', sepH: '▄',
    teeL: '▌', teeB: '▀', bullet: '◉', arrow: '▻', diamond: '◈', star: '✶',
    bracketL: '❰', bracketR: '❱', dash: '▀', dot: '·', marker: '◈'
  }),
  Object.freeze({
    name: 'geo-future', tl: '◤', tr: '◥', bl: '◣', br: '◢',
    h: '━', v: '┃', sepL: '┣', sepR: '┫', sepH: '━',
    teeL: '┣', teeB: '┻', bullet: '●', arrow: '→', diamond: '◆', star: '✷',
    bracketL: '〈', bracketR: '〉', dash: '━', dot: '·', marker: '◆'
  }),
  Object.freeze({
    name: 'elegant-thin', tl: '╓', tr: '╖', bl: '╙', br: '╜',
    h: '─', v: '│', sepL: '├', sepR: '┤', sepH: '─',
    teeL: '├', teeB: '└', bullet: '⬡', arrow: '▹', diamond: '◊', star: '✧',
    bracketL: '❮', bracketR: '❯', dash: '─', dot: '·', marker: '◊'
  })
]);

function pickSymbolSet(index) {
  if (Number.isInteger(index)) return SYMBOL_SETS[((index % SYMBOL_SETS.length) + SYMBOL_SETS.length) % SYMBOL_SETS.length];
  return SYMBOL_SETS[Math.floor(Math.random() * SYMBOL_SETS.length)];
}

// Simbol premium acak ala menu.js ShooNhee-md (dipakai sebagai penutup panel).
const PREMIUM_SYMBOLS = Object.freeze([
  '⭔', '⌬', '〆', '»', '✧', '✪', '✹', '✦', '♢', '✯',
  '❖', '◆', '★', '⊗', '⊕', '⊙', '⌖', '⌕', '⌘', '⌙',
  '⌝', '⌞', '⎈', '⎯', '⎱', '⟊', '⟐', '⟫', '⟁', '⬣'
]);

const SMALL_CAPS_MAP = Object.freeze({
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
  j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
  s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
});

function toSmallCaps(text) {
  return String(text || '').toLowerCase().split('').map(char => SMALL_CAPS_MAP[char] || char).join('');
}

const BOLD_UPPER_MAP = Object.freeze({
  A: '𝗔', B: '𝗕', C: '𝗖', D: '𝗗', E: '𝗘', F: '𝗙', G: '𝗚', H: '𝗛',
  I: '𝗜', J: '𝗝', K: '𝗞', L: '𝗟', M: '𝗠', N: '𝗡', O: '𝗢', P: '𝗣',
  Q: '𝗤', R: '𝗥', S: '𝗦', T: '𝗧', U: '𝗨', V: '𝗩', W: '𝗪', X: '𝗫',
  Y: '𝗬', Z: '𝗭'
});

function toMonoUpperBold(text) {
  return String(text || '').toUpperCase().split('').map(char => BOLD_UPPER_MAP[char] || char).join('');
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
  if (permissions.ownerOnly === true || String(plugin.category || '').toLowerCase() === 'owner') symbols.push('Ⓞ');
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

// ── .menu — buildMenuText ShooNhee-md ──────────────────────────────────────
// Panel BOT INFO + USER INFO + daftar kategori berisi tautan .menucat.
function buildMenuText({
  botName, version, mode, prefix, uptime, ownerName, pushname,
  role, roleEmoji, time, date, greeting, categories, totalCommands,
  symbol = PREMIUM_SYMBOLS[0]
} = {}) {
  const name = botName || 'MUSE-MD';
  const greetEmoji = greetingEmoji(greeting);
  const panelClose = '╰' + '─'.repeat(16) + symbol;
  const infoLine = (emoji, label, value) =>
    `*│* ${emoji} ${toSmallCaps(label).padEnd(9, ' ')}: *${value}*`;

  let text =
    `Hai *@${pushname || 'User'}* 🪸\n\n` +
    `Aku ${name}, bot WhatsApp yang siap bantu kamu.\n\n` +
    `Kamu bisa pakai aku buat cari info, ambil data, atau bantu hal-hal ` +
    `sederhana langsung lewat WhatsApp — praktis tanpa ribet.`;

  text +=
    `\n\n╭─〔 🤖 *ʙᴏᴛ ɪɴꜰᴏ* 〕\n` +
    `${infoLine(greetEmoji, 'nama', name)}\n` +
    `${infoLine('🔑', 'versi', 'v' + (version || '2.0.0'))}\n` +
    `${infoLine('⚙️', 'mode', String(mode || 'PUBLIC').toUpperCase())}\n` +
    `${infoLine('🧶', 'prefix', '[ ' + (prefix || '.') + ' ]')}\n` +
    `${infoLine('⏱', 'uptime', uptime || '-')}\n` +
    `${infoLine('👥', 'total', totalCommands + ' Commands')}\n` +
    `${infoLine('🏷', 'kategori', categories.length + ' Kategori')}\n` +
    `${infoLine('👑', 'owner', ownerName || '-')}\n` +
    `${panelClose}\n\n`;

  text +=
    `╭─〔 👤 *ᴜsᴇʀ ɪɴꜰᴏ* 〕\n` +
    `${infoLine('🙋', 'nama', pushname || 'User')}\n` +
    `${infoLine('🎭', 'role', roleEmoji + ' ' + (role || 'User'))}\n` +
    `${infoLine('🕒', 'waktu', (time || '--:--') + ' WIB')}\n` +
    `${infoLine('📅', 'tanggal', date || '-')}\n` +
    `${panelClose}\n\n`;

  text += `📂 *ᴅᴀꜰᴛᴀʀ ᴍᴇɴᴜ*\n`;
  for (const category of categories) {
    text += `- \`${symbol}\` ${prefix || '.'}${toSmallCaps('menucat ' + category.slug)} ${category.emoji}\n`;
  }
  return text;
}

// ── .allmenu — renderHeader + renderLegend + renderCategorySection + footer ──
function renderAllMenuText({
  botName, ownerName, pushname, role, roleEmoji, greeting,
  totalFeatures, categories, prefix, symbolSetIndex = 0
} = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  const name = botName || 'MUSE-MD';
  const year = new Date().getFullYear();

  let text =
    `${s.tl}${s.h}${s.h}${s.marker} *${name}* ${s.marker}${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.star} ${greeting}, *@${pushname || 'User'}* ${s.v.padStart(2)}\n` +
    `${s.v} ${roleEmoji} Role: \`${role || 'User'}\` ${s.v.padStart(2)}\n` +
    `${s.v} ${s.diamond} Total Fitur: \`${totalFeatures}\` cmds ${s.v.padStart(2)}\n` +
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}\n\n` +
    `Aku ${name}, bot WhatsApp yang siap bantu kamu.\n` +
    `Kamu bisa pakai aku buat cari info, ambil data, atau bantu hal-hal sederhana langsung lewat WhatsApp ${s.bullet} praktis tanpa ribet.\n\n`;

  text +=
    `${s.tl}${s.h}${s.h}〔 *KETERANGAN* 〕${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.dot} Ⓞ = Owner Only${s.v.padStart(2)}\n` +
    `${s.v} ${s.dot} Ⓐ = Admin Only${s.v.padStart(2)}\n` +
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}\n\n`;

  for (const category of categories) {
    const label = String(category.label || category.slug).toUpperCase();
    text += `${s.tl}${s.h}${s.h}〔 ${category.emoji} *${label}* 〕${s.h}${s.h}${s.tr}\n`;
    for (const plugin of [...category.plugins].sort((a, b) => a.name.localeCompare(b.name, 'id'))) {
      for (const command of pluginCommands(plugin)) {
        text += ` ${s.v} ${s.bullet} *${prefix || '.'}${command}*${commandSymbols(plugin)}\n`;
      }
    }
    text += `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}\n\n`;
  }

  text += `_© ${name} | ${year}_\n_ᴅᴇᴠᴇʟᴏᴘᴇʀ: ${ownerName || '-'}_`;
  return text;
}

// ── .menucat / .catmenu — renderCategoryList / renderCommandList ───────────
function renderCategoryIndexText({ categories, prefix, symbolSetIndex = 0 } = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  const header =
    `${s.tl}${s.h}${s.h}${s.marker} *${toMonoUpperBold('DAFTAR KATEGORI')}* ${s.marker}${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.arrow} Ketik \`${prefix || '.'}menucat <kategori>\`${s.v.padStart(2)}\n`;
  const divider = `${s.teeL}${s.sepH}${s.sepH}〔 *${toMonoUpperBold('KATEGORI')}* 〕${s.sepH}${s.sepH}${s.marker}\n`;
  const bodyLines = categories.map(category =>
    ` ${s.v} ${category.emoji} ${String(category.label || category.slug).toUpperCase()} \`${category.commands.length}\` cmds`);
  const footer =
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}\n\n` +
    `${s.star} _Contoh: \`${prefix || '.'}menucat tools\`_`;
  return header + '\n' + divider + bodyLines.join('\n') + '\n' + footer;
}

function renderCategoryDetailText({ category, prefix, symbolSetIndex = 0 } = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  const label = String(category.label || category.slug).toUpperCase();
  const header = `${s.tl}${s.h}${s.h}〔 ${category.emoji} *${label}* 〕${s.h}${s.h}${s.tr}\n`;
  const bodyLines = category.commands.map(command => ` ${s.v} \`${(prefix || '.')}${command}\``);
  const footer =
    `\n${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}\n` +
    `${s.star} Total: \`${category.commands.length}\` commands`;
  return header + bodyLines.join('\n') + footer;
}

function renderCategoryNotFound({ prefix, categoryArg, symbolSetIndex = 0 } = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  return (
    `${s.tl}${s.h}${s.h}${s.marker} *${toMonoUpperBold('KATEGORI TIDAK DITEMUKAN')}* ${s.marker}${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.dot} Kategori \`${categoryArg}\` tidak tersedia.${s.v.padStart(2)}\n` +
    `${s.v} ${s.dot} Ketik \`${prefix || '.'}menucat\` untuk melihat daftar.${s.v.padStart(2)}\n` +
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}`
  );
}

function renderAccessDenied({ symbolSetIndex = 0 } = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  return (
    `${s.tl}${s.h}${s.h}${s.marker} *${toMonoUpperBold('AKSES DITOLAK')}* ${s.marker}${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.dot} Kategori ini hanya untuk owner.${s.v.padStart(2)}\n` +
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}`
  );
}

function renderEmptyCategory({ category, symbolSetIndex = 0 } = {}) {
  const s = pickSymbolSet(symbolSetIndex);
  return (
    `${s.tl}${s.h}${s.h}${s.marker} *${toMonoUpperBold('KATEGORI KOSONG')}* ${s.marker}${s.h}${s.h}${s.tr}\n` +
    `${s.v} ${s.dot} Kategori \`${category}\` tidak memiliki command.${s.v.padStart(2)}\n` +
    `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}`
  );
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
  CATEGORY_EMOJIS, CATEGORY_ORDER, SYMBOL_SETS, PREMIUM_SYMBOLS,
  pickSymbolSet, toSmallCaps, toMonoUpperBold, getTimeGreeting, greetingEmoji,
  pluginCommands, commandSymbols, sortCategories,
  buildMenuText, renderAllMenuText,
  renderCategoryIndexText, renderCategoryDetailText,
  renderCategoryNotFound, renderAccessDenied, renderEmptyCategory,
  buildContextInfo, loadMenuAsset, loadMenuAssets
};
