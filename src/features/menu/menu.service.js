'use strict';

// Menu service basebot dengan tampilan gaya ShooNhee-md.
// Teks menu dirender modul shoonhee-menu.js (port dari plugins/main/menu.js,
// allmenu.js, dan menucat.js repo nhebotx-md/ShooNhee-md); data kategori/
// command selalu diambil dari registry plugin basebot.
//
// TIDAK ADA sistem varian/pemilihan versi (dihapus 2026-12-09 atas
// keputusan user): .menu, .menucat/.catmenu, dan .allmenu masing-masing
// hanya punya SATU tampilan standar:
//   .menu    → gambar + caption + contextInfo, fallback teks bila upload gagal
//   .menucat → teks + contextInfo
//   .allmenu → gambar + caption + contextInfo, fallback teks bila upload gagal
// Command .setmenu/.setcatmenu/.setallmenu dan varian poll/dokumen/kontak
// sudah dihapus. Yang tersisa dari preferensi menu hanyalah toggle audio
// menu (.aktifaudiomenu), yang disimpan di database (plugins.menuPreferences).

const { validatePermission } = require('../../core/security/permission-manager');
const {
  sortCategories,
  buildMenuText,
  renderAllMenuText,
  renderCategoryIndexText,
  renderCategoryDetailText,
  renderCategoryNotFound,
  renderAccessDenied,
  renderEmptyCategory,
  buildContextInfo,
  loadMenuAssets,
  pickSymbolSet,
  getTimeGreeting
} = require('./shoonhee-menu');

const CATEGORY_LAYOUTS = Object.freeze({
  owner: 'control',
  system: 'control',
  panel: 'control',
  vps: 'control',
  tools: 'directory',
  download: 'media',
  downloader: 'media',
  media: 'media',
  sticker: 'media',
  ai: 'assistant',
  search: 'assistant',
  tts: 'assistant',
  image: 'media',
  account: 'community',
  group: 'community',
  user: 'community',
  fun: 'community',
  game: 'community',
  religi: 'editorial',
  islamic: 'editorial',
  news: 'editorial',
  anime: 'editorial'
});

function normalizeCategory(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('id-ID')
    .replace(/\s+/g, '-');
}
function cleanLabel(value, fallback = '-') {
  const text = String(value || fallback)
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return (text || fallback).slice(0, 64);
}
function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return [days ? days + ' hari' : '', hours ? hours + 'j' : '', minutes ? minutes + 'm' : '', secs + 'dtk']
    .filter(Boolean)
    .join(' ');
}
function dateParts(timeZone, now = new Date()) {
  const options = { timeZone: timeZone || 'Asia/Jakarta' };
  try {
    return {
      time: new Intl.DateTimeFormat('id-ID', {
        ...options,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).format(now),
      date: new Intl.DateTimeFormat('id-ID', {
        ...options,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(now)
    };
  } catch {
    return { time: now.toISOString().slice(11, 16), date: now.toISOString().slice(0, 10) };
  }
}
function hourAt(timeZone, now) {
  try {
    return Number(
      new Intl.DateTimeFormat('id-ID', {
        timeZone: timeZone || 'Asia/Jakarta',
        hour: '2-digit',
        hourCycle: 'h23'
      }).format(now)
    );
  } catch {
    return now.getHours();
  }
}
function titleCase(value) {
  return String(value || '').toLocaleUpperCase('id-ID');
}
function categoryTitle(category) {
  const layout = CATEGORY_LAYOUTS[category.slug] || 'directory';
  const labels = {
    control: 'CONTROL CENTER',
    media: 'STUDIO',
    assistant: 'DESK',
    community: 'HUB',
    editorial: 'EDITORIAL',
    directory: 'DIRECTORY'
  };
  return titleCase(category.label) + ' ' + (labels[layout] || labels.directory);
}
function countCommands(categories) {
  return categories.reduce(
    (total, category) =>
      total +
      category.plugins.reduce((count, plugin) => count + Math.max(1, (plugin.commands || []).length), 0),
    0
  );
}

// Alias command menu ala ShooNhee-md. Alias-alias ini TIDAK didaftarkan
// di plugin (basebot mewajibkan satu command per plugin), melainkan
// ditangani di sini lewat canHandle — dispatcher memeriksa menu service
// sebelum lookup plugin, jadi .menucat/.mc/.m/.am/dll tetap jalan.
const MENU_COMMANDS = ['menu', 'help', 'bantuan', 'commands', 'm'];
const CATMENU_COMMANDS = ['catmenu', 'menucat', 'mc', 'cat', 'category'];
const ALLMENU_COMMANDS = ['allmenu', 'fullmenu', 'am', 'allcommand', 'semua'];

function resolveMenuCommand(command) {
  if (MENU_COMMANDS.includes(command)) return 'menu';
  if (CATMENU_COMMANDS.includes(command)) return 'catmenu';
  if (ALLMENU_COMMANDS.includes(command)) return 'allmenu';
  return null;
}

function createMenuService({
  registry,
  config,
  database = null,
  version = '0.0.0',
  startedAt = Date.now(),
  clock = () => new Date(),
  loadAssets = loadMenuAssets
}) {
  if (!registry || typeof registry.list !== 'function')
    throw new TypeError('MenuService membutuhkan PluginRegistry.');
  if (!config) throw new TypeError('MenuService membutuhkan konfigurasi.');
  const savedPreferences = database?.read?.('plugins')?.menuPreferences || {};
  const preferences = {
    audioMenu: savedPreferences.audioMenu !== false
  };

  function getVisiblePlugins(ctx) {
    const internalMenuPlugins = new Set(['muse-menu', 'muse-catmenu', 'muse-allmenu']);
    return registry
      .list({ includeDisabled: false })
      .filter(plugin => !internalMenuPlugins.has(plugin.name))
      .filter(plugin => validatePermission(plugin, ctx).allowed);
  }
  function getCategories(ctx) {
    const groups = new Map();
    for (const plugin of getVisiblePlugins(ctx)) {
      const slug = normalizeCategory(plugin.category);
      if (!slug) continue;
      if (!groups.has(slug)) groups.set(slug, { slug, label: cleanLabel(plugin.category), plugins: [] });
      groups.get(slug).plugins.push(plugin);
    }
    return sortCategories([...groups.values()], { isOwner: Boolean(ctx.isOwner) });
  }

  function getRole(ctx) {
    if (ctx.isOwner) return { role: 'Owner', emoji: '👑' };
    if (ctx.userRole === 'premium') return { role: 'Premium', emoji: '💎' };
    return { role: 'User', emoji: '👤' };
  }
  function getPrefix(ctx) {
    if (typeof ctx.prefix === 'string' && ctx.prefix) return ctx.prefix;
    return Array.isArray(config.prefix) ? config.prefix[0] || '.' : String(config.prefix || '.');
  }
  function getBotName() {
    return cleanLabel(config.botName, 'MUSE-MD');
  }
  function getOwnerName() {
    return cleanLabel(config.ownerName, '-');
  }

  function menuContextInfo(ctx, { thumbBuffer, title, body, renderLargerThumbnail = false } = {}) {
    return buildContextInfo({
      botName: getBotName(),
      sender: ctx.sender,
      thumbBuffer,
      title,
      body,
      renderLargerThumbnail
    });
  }

  async function persistPreferences(patch) {
    if (database?.update) {
      await database.update('plugins', state => {
        state.menuPreferences = { ...(state.menuPreferences || {}), ...patch };
      });
    }
    Object.assign(preferences, patch);
  }

  // Toggle audio menu ala aktifaudiomenu ShooNhee-md.
  async function setAudioMenu(ctx) {
    if (!ctx.isOwner)
      return '╭━━━━━━━━〔 ACCESS DENIED 〕\n│ Command *.aktifaudiomenu* hanya dapat digunakan owner bot.\n╰━━━━━━━━━━━━━━━━━━━━━━━━';
    const option = String((ctx.args || [])[0] || '')
      .trim()
      .toLowerCase();
    const prefix = getPrefix(ctx);
    if (!option) {
      return `🔊 *ᴀᴜᴅɪᴏ ᴍᴇɴᴜ sᴇᴛᴛɪɴɢ*\n\n> Status: *${preferences.audioMenu ? '✅ Aktif' : '❌ Nonaktif'}*\n\n*Cara pakai:*\n> \`${prefix}aktifaudiomenu ya\` - Aktifkan audio\n> \`${prefix}aktifaudiomenu gak\` - Nonaktifkan audio`;
    }
    if (['ya', 'on', '1', 'aktif'].includes(option)) {
      if (preferences.audioMenu) return '⚠️ Audio menu sudah aktif!';
      await persistPreferences({ audioMenu: true });
      return '✅ Audio menu *diaktifkan*!\n\n> Sekarang ketika ada yang ketik `.menu`, audio akan muncul.';
    }
    if (['gak', 'off', '0', 'nonaktif'].includes(option)) {
      if (!preferences.audioMenu) return '⚠️ Audio menu sudah nonaktif!';
      await persistPreferences({ audioMenu: false });
      return '❌ Audio menu *dinonaktifkan*!\n\n> Sekarang `.menu` tidak akan ada audio.';
    }
    return '❌ Opsi tidak valid!\n\nGunakan: `ya` atau `gak`';
  }

  function renderMenu(ctx) {
    const categories = getCategories(ctx);
    const now = clock();
    const { time, date } = dateParts(config.timezone, now);
    const { role, emoji } = getRole(ctx);
    const prefix = getPrefix(ctx);
    return buildMenuText({
      botName: getBotName(),
      version: cleanLabel(version),
      mode: config.publicMode ? 'PUBLIC' : 'SELF',
      prefix,
      uptime: formatUptime((now.getTime() - startedAt) / 1000),
      ownerName: getOwnerName(),
      pushname: cleanLabel(ctx.pushname, 'Pengguna'),
      role,
      roleEmoji: emoji,
      time,
      date,
      greeting: getTimeGreeting(hourAt(config.timezone, now)),
      categories,
      totalCommands: countCommands(categories)
    });
  }

  function renderPluginHelp(ctx, command) {
    const requested = String(command || '')
      .trim()
      .toLocaleLowerCase('id-ID');
    const plugin = registry.getByCommand?.(requested);
    if (!plugin || !validatePermission(plugin, ctx).allowed) return null;
    const prefix = getPrefix(ctx);
    const commands = (plugin.commands || []).map(item => prefix + item);
    const s = pickSymbolSet(0);
    return [
      `${s.tl}${s.h}${s.h}〔 FEATURE GUIDE 〕${s.h}${s.h}${s.tr}`,
      `${s.v} FEATURE : *${cleanLabel(plugin.name)}*`,
      `${s.v} CATEGORY: *${cleanLabel(plugin.category)}*`,
      `${s.v} COMMAND : ${commands.map(item => '*' + item + '*').join(' · ')}`,
      `${s.v}`,
      `${s.v} ${cleanLabel(plugin.description, 'Tidak ada deskripsi tambahan.')}`,
      `${s.v} USAGE   : ${cleanLabel(plugin.usage, prefix + requested)}`,
      `${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}`
    ].join('\n');
  }

  function renderCategory(ctx, { detailed = false, categoryAlias = false } = {}) {
    const prefix = getPrefix(ctx);
    const requested = normalizeCategory((ctx.args || [])[0] || (categoryAlias ? ctx.command : ''));
    const categories = getCategories(ctx);
    if (!requested) {
      return renderCategoryIndexText({ categories, prefix, symbolSetIndex: 0 });
    }
    const category = categories.find(item => item.slug === requested);
    if (!category) {
      if (requested === 'owner' && !ctx.isOwner) return renderAccessDenied({ symbolSetIndex: 0 });
      return renderCategoryNotFound({ prefix, categoryArg: requested, symbolSetIndex: 0 });
    }
    const selectedCommand = String((ctx.args || [])[1] || '')
      .trim()
      .toLowerCase();
    if (selectedCommand) {
      const selectedPlugin = category.plugins.find(
        plugin => (plugin.commands || []).includes(selectedCommand) || plugin.name === selectedCommand
      );
      if (!selectedPlugin)
        return 'Fitur *' + selectedCommand + '* tidak ditemukan di kategori *' + category.slug + '*.';
      return renderPluginHelp(ctx, (selectedPlugin.commands || [])[0]) || 'Panduan fitur tidak tersedia.';
    }
    if (detailed) {
      const s = pickSymbolSet(0);
      const plugins = [...category.plugins].sort((a, b) => a.name.localeCompare(b.name, 'id'));
      const lines = [
        `${s.tl}${s.h}${s.h}〔 ${category.emoji} *${categoryTitle(category)}* 〕${s.h}${s.h}${s.tr}`
      ];
      for (const plugin of plugins) {
        const commands = (plugin.commands || []).filter(Boolean);
        lines.push(` ${s.v} *${cleanLabel(plugin.name)}*`);
        if (commands.length)
          lines.push(` ${s.v} Command: ${commands.map(item => prefix + item).join(' | ')}`);
        if (plugin.description) lines.push(` ${s.v} Fungsi: ${cleanLabel(plugin.description)}`);
        if (plugin.usage) lines.push(` ${s.v} Pakai: ${cleanLabel(plugin.usage)}`);
      }
      if (!plugins.length) lines.push(` ${s.v} Belum ada plugin aktif di kategori ini.`);
      lines.push(`${s.bl}${s.dash}${s.dash}${s.teeB}${s.dash}${s.dash}${s.br}`);
      return lines.join('\n');
    }
    if (!category.commands.length) return renderEmptyCategory({ category: category.slug, symbolSetIndex: 0 });
    return renderCategoryDetailText({ category, prefix, symbolSetIndex: 0 });
  }

  function renderAllMenu(ctx) {
    const categories = getCategories(ctx);
    const prefix = getPrefix(ctx);
    const { role, emoji } = getRole(ctx);
    const now = clock();
    const totalFeatures = countCommands(categories);
    const output = renderAllMenuText({
      botName: getBotName(),
      ownerName: getOwnerName(),
      pushname: cleanLabel(ctx.pushname, 'Pengguna'),
      role,
      roleEmoji: emoji,
      greeting: getTimeGreeting(hourAt(config.timezone, now)),
      totalFeatures,
      categories,
      prefix,
      symbolSetIndex: 0
    });
    if (output.length <= 1800) return output;
    const READ_MORE_THRESHOLD = 1800;
    const READ_MORE_MARKER = '\u200e'.repeat(4001);
    let splitAt = output.indexOf('\n\n', READ_MORE_THRESHOLD);
    let separatorLength = 2;
    if (splitAt < 0) {
      splitAt = output.indexOf('\n', READ_MORE_THRESHOLD);
      separatorLength = 1;
    }
    if (splitAt < 0) return output;
    return (
      output.slice(0, splitAt) + '\n' + READ_MORE_MARKER + '\n' + output.slice(splitAt + separatorLength)
    );
  }

  async function maybePlayMenuAudio(ctx, deliveredViaSend, audioBuffer) {
    if (!deliveredViaSend || !preferences.audioMenu || !audioBuffer) return;
    if (typeof ctx.sendMessage !== 'function') return;
    try {
      await ctx.sendMessage(ctx.chat, { audio: audioBuffer, mimetype: 'audio/mpeg' });
    } catch {
      // Audio menu bersifat kosmetik; kegagalan tidak boleh menggagalkan menu.
    }
  }

  // Kirim menu sebagai media (gambar); bila upload media ke CDN WhatsApp
  // gagal — mis. rantai sertifikat TLS perantara ditolak di jaringan ini —
  // kirim teks yang sama supaya menu tetap sampai dan plugin tidak berakhir
  // sebagai error. Mengembalikan true bila menu terkirim.
  async function sendMenuMediaOrText(ctx, sendMedia, text, contextInfo) {
    if (typeof ctx.sendMessage !== 'function') {
      await ctx.reply(text);
      return true;
    }
    try {
      await sendMedia();
      return true;
    } catch {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
      return true;
    }
  }

  // Satu-satunya tampilan .menu: gambar + caption + contextInfo.
  async function deliverMenu(ctx) {
    const text = renderMenu(ctx);
    const { imageBuffer, thumbBuffer, audioBuffer } = loadAssets();
    const contextInfo = menuContextInfo(ctx, {
      thumbBuffer,
      title: getBotName(),
      body: 'BOT WHATSAPP MULTI DEVICE'
    });
    let deliveredViaSend = false;
    if (typeof ctx.sendMessage !== 'function') {
      await ctx.reply(text);
    } else if (imageBuffer) {
      deliveredViaSend = await sendMenuMediaOrText(
        ctx,
        () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }),
        text,
        contextInfo
      );
    } else {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
      deliveredViaSend = true;
    }
    await maybePlayMenuAudio(ctx, deliveredViaSend, audioBuffer);
  }

  // Satu-satunya tampilan .menucat/.catmenu: teks + contextInfo.
  async function deliverCategory(ctx) {
    const text = renderCategory(ctx);
    const { thumbBuffer } = loadAssets();
    const contextInfo = menuContextInfo(ctx, { thumbBuffer, title: 'Kategori Menu', body: getBotName() });
    if (typeof ctx.sendMessage !== 'function') {
      await ctx.reply(text);
    } else {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
    }
  }

  // Satu-satunya tampilan .allmenu: gambar + caption + contextInfo.
  async function sendAllMenu(ctx) {
    const text = renderAllMenu(ctx);
    const { imageBuffer, thumbBuffer, allmenuThumbBuffer } = loadAssets();
    const thumb = thumbBuffer || allmenuThumbBuffer;
    const contextInfo = menuContextInfo(ctx, {
      thumbBuffer: thumb,
      title: getBotName(),
      body: 'Owner: ' + getOwnerName(),
      renderLargerThumbnail: true
    });
    if (typeof ctx.sendMessage !== 'function') {
      await ctx.reply(text);
    } else if (imageBuffer) {
      await sendMenuMediaOrText(
        ctx,
        () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }),
        text,
        contextInfo
      );
    } else {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
    }
  }

  return Object.freeze({
    canHandle(command) {
      if (registry.getByCommand?.(command)) return false;
      if (resolveMenuCommand(command)) return true;
      return registry
        .list({ includeDisabled: true })
        .some(plugin => normalizeCategory(plugin.category) === command);
    },
    async execute(ctx) {
      const menu = resolveMenuCommand(ctx.command);
      if (!menu) {
        await ctx.reply(renderCategory(ctx, { detailed: true, categoryAlias: true }));
      } else if (menu === 'catmenu') {
        await deliverCategory(ctx);
      } else if (menu === 'allmenu') {
        await sendAllMenu(ctx);
      } else if (['help', 'bantuan', 'commands', 'm'].includes(ctx.command) && (ctx.args || []).length) {
        await ctx.reply(
          renderPluginHelp(ctx, ctx.args[0]) || 'Fitur tidak ditemukan atau tidak tersedia untuk akun ini.'
        );
      } else {
        await deliverMenu(ctx);
      }
      return { handled: true, command: ctx.command };
    },
    renderMenu,
    renderCategory,
    renderAllMenu,
    renderPluginHelp,
    getCategories,
    setAudioMenu,
    sendAllMenu,
    deliverMenu,
    deliverCategory,
    preferences
  });
}

module.exports = {
  createMenuService,
  resolveMenuCommand,
  normalizeCategory,
  formatUptime,
  CATEGORY_LAYOUTS
};
