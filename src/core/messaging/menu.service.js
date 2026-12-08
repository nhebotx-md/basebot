'use strict';

// Menu service basebot dengan tampilan gaya ShooNhee-md.
// Teks menu dirender modul shoonhee-menu.js (port dari plugins/main/menu.js,
// allmenu.js, dan menucat.js repo nhebotx-md/ShooNhee-md, varian default v2);
// data kategori/command selalu diambil dari registry plugin basebot.
// Varian tampilan dipilih owner lewat .setmenu / .setcatmenu / .setallmenu
// dan disimpan di database (plugins.menuPreferences).

const os = require('node:os');
const { validatePermission } = require('../security/permission-manager');
const {
  sortCategories, buildMenuText, renderAllMenuText,
  renderCategoryIndexText, renderCategoryDetailText,
  renderCategoryNotFound, renderAccessDenied, renderEmptyCategory,
  buildContextInfo, loadMenuAssets, pickSymbolSet,
  getTimeGreeting, toSmallCaps
} = require('./shoonhee-menu');

const CATEGORY_LAYOUTS = Object.freeze({
  owner: 'control', system: 'control', panel: 'control', vps: 'control', tools: 'directory',
  download: 'media', downloader: 'media', media: 'media', sticker: 'media',
  ai: 'assistant', search: 'assistant', tts: 'assistant', image: 'media', account: 'community',
  group: 'community', user: 'community', fun: 'community', game: 'community',
  religi: 'editorial', islamic: 'editorial', news: 'editorial', anime: 'editorial'
});

// Varian tampilan ala setmenu/setmenucat/setallmenu ShooNhee-md.
// v2 adalah default di ketiga perintah (sesuai label "default" di ShooNhee).
const MENU_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple', desc: 'Gambar biasa tanpa contextInfo' }),
  v2: Object.freeze({ name: 'Standard', desc: 'Gambar + contextInfo lengkap (default)' }),
  v3: Object.freeze({ name: 'Document', desc: 'Dokumen + thumbnail + contextInfo' }),
  v4: Object.freeze({ name: 'Video', desc: 'Video + contextInfo (fallback gambar bila video tidak ada)' }),
  v5: Object.freeze({ name: 'Button', desc: 'Daftar interaktif pilih kategori' })
});
const CATEGORY_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple Text', desc: 'Teks biasa tanpa contextInfo' }),
  v2: Object.freeze({ name: 'Context + Newsletter', desc: 'Teks + contextInfo + externalAdReply (default)' }),
  v3: Object.freeze({ name: 'Image + Caption', desc: 'Gambar + caption + contextInfo' }),
  v4: Object.freeze({ name: 'Interactive Button', desc: 'Daftar interaktif pilih command' })
});
const ALLMENU_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple Text', desc: 'Teks biasa tanpa gambar/contextInfo' }),
  v2: Object.freeze({ name: 'Image + Context', desc: 'Gambar + contextInfo lengkap (default)' }),
  v3: Object.freeze({ name: 'Document', desc: 'Dokumen + thumbnail + contextInfo' }),
  v4: Object.freeze({ name: 'Interactive Button', desc: 'Daftar interaktif pilih kategori' }),
  v5: Object.freeze({ name: 'NativeFlow', desc: 'Teks + contextInfo thumbnail besar' })
});
const MENU_THEMES = Object.freeze(['v1', 'v2', 'v3', 'v4', 'v5']);
const themeVersions = Object.freeze({ v1: 'simple', v2: 'standard', v3: 'document', v4: 'video', v5: 'button' });

function normalizeCategory(value) {
  return String(value || '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g, '-');
}
function cleanLabel(value, fallback = '-') {
  const text = String(value || fallback).replace(/[\r\n\t]/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (text || fallback).slice(0, 64);
}
function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return [days ? days + ' hari' : '', hours ? hours + 'j' : '', minutes ? minutes + 'm' : '', secs + 'dtk'].filter(Boolean).join(' ');
}
function dateParts(timeZone, now = new Date()) {
  const options = { timeZone: timeZone || 'Asia/Jakarta' };
  try {
    return {
      time: new Intl.DateTimeFormat('id-ID', { ...options, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now),
      date: new Intl.DateTimeFormat('id-ID', { ...options, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
    };
  } catch {
    return { time: now.toISOString().slice(11, 16), date: now.toISOString().slice(0, 10) };
  }
}
function hourAt(timeZone, now) {
  try {
    return Number(new Intl.DateTimeFormat('id-ID', { timeZone: timeZone || 'Asia/Jakarta', hour: '2-digit', hourCycle: 'h23' }).format(now));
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
    control: 'CONTROL CENTER', media: 'STUDIO', assistant: 'DESK',
    community: 'HUB', editorial: 'EDITORIAL', directory: 'DIRECTORY'
  };
  return titleCase(category.label) + ' ' + (labels[layout] || labels.directory);
}
function formatMemory(bytes) {
  const value = Math.max(0, Number(bytes) || 0) / (1024 ** 3);
  return value.toFixed(2) + ' GB';
}
function clockAt(timeZone, now) {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).format(now);
  } catch {
    return '--:--:--';
  }
}
function countCommands(categories) {
  return categories.reduce((total, category) => total + category.plugins.reduce((count, plugin) => count + Math.max(1, (plugin.commands || []).length), 0), 0);
}
function getSystemInfo(now, timeZone, uptime, featureCount) {
  const totalMemory = os.totalmem();
  const usedMemory = Math.max(0, totalMemory - os.freemem());
  const date = dateParts(timeZone || 'Asia/Jakarta', now).date;
  const platform = process.env.ANDROID_ROOT ? 'android' : process.platform;
  return {
    wib: clockAt('Asia/Jakarta', now),
    wita: clockAt('Asia/Makassar', now),
    wit: clockAt('Asia/Jayapura', now),
    date,
    uptime,
    os: platform,
    ram: formatMemory(usedMemory) + ' / ' + formatMemory(totalMemory),
    featureCount
  };
}

function createMenuService({ registry, config, database = null, version = '0.0.0', startedAt = Date.now(), clock = () => new Date() }) {
  if (!registry || typeof registry.list !== 'function') throw new TypeError('MenuService membutuhkan PluginRegistry.');
  if (!config) throw new TypeError('MenuService membutuhkan konfigurasi.');
  const savedPreferences = database?.read?.('plugins')?.menuPreferences || {};
  const validVariant = (value, variants, fallback) =>
    Object.hasOwn(variants, value) ? value : fallback;
  const preferences = {
    menuTheme: validVariant(savedPreferences.menuTheme, MENU_VARIANTS, 'v2'),
    categoryTheme: validVariant(savedPreferences.categoryTheme, CATEGORY_VARIANTS, 'v2'),
    allmenuVariant: validVariant(savedPreferences.allmenuVariant, ALLMENU_VARIANTS, 'v2'),
    audioMenu: savedPreferences.audioMenu !== false
  };

  function getVisiblePlugins(ctx) {
    const internalMenuPlugins = new Set(['muse-menu', 'muse-catmenu', 'muse-allmenu']);
    return registry.list({ includeDisabled: false })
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
  function getNextTheme() { return preferences.menuTheme; }

  function getRole(ctx) {
    if (ctx.isOwner) return { role: 'Owner', emoji: '👑' };
    if (ctx.userRole === 'premium') return { role: 'Premium', emoji: '💎' };
    return { role: 'User', emoji: '👤' };
  }
  function getPrefix(ctx) {
    if (typeof ctx.prefix === 'string' && ctx.prefix) return ctx.prefix;
    return Array.isArray(config.prefix) ? (config.prefix[0] || '.') : String(config.prefix || '.');
  }
  function getBotName() { return cleanLabel(config.botName, 'MUSE-MD'); }
  function getOwnerName() { return cleanLabel(config.ownerName, '-'); }

  function menuContextInfo(ctx, { thumbBuffer, title, body, renderLargerThumbnail = false } = {}) {
    return buildContextInfo({
      botName: getBotName(), sender: ctx.sender, thumbBuffer,
      title, body, renderLargerThumbnail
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

  const VARIANT_SETS = Object.freeze({
    menu: Object.freeze({ key: 'menuTheme', label: 'MENU', command: 'setmenu', variants: MENU_VARIANTS }),
    category: Object.freeze({ key: 'categoryTheme', label: 'MENUCAT', command: 'setcatmenu', variants: CATEGORY_VARIANTS }),
    allmenu: Object.freeze({ key: 'allmenuVariant', label: 'ALLMENU', command: 'setallmenu', variants: ALLMENU_VARIANTS })
  });

  async function setTheme(ctx, type) {
    const set = VARIANT_SETS[type] || VARIANT_SETS.menu;
    if (!ctx.isOwner) return '╭━━━━━━━━〔 ACCESS DENIED 〕\n│ Command *.' + set.command + '* hanya dapat digunakan owner bot.\n╰━━━━━━━━━━━━━━━━━━━━━━━━';
    const requested = String((ctx.args || [])[0] || '').trim().toLowerCase();
    const current = preferences[set.key];
    if (!requested) {
      const lines = [
        `🎨 *sᴇᴛ ${set.label} ᴠᴀʀɪᴀɴᴛ*`, '',
        `> Variant aktif: *${current.toUpperCase()}*`,
        `> _${set.variants[current].name}_`, ''
      ];
      for (const [key, info] of Object.entries(set.variants)) {
        lines.push(`> *${key.toUpperCase()}*${key === current ? ' ✓' : ''} — _${info.desc}_`);
      }
      lines.push('', `Gunakan *${getPrefix(ctx)}${set.command} v1* dst.`);
      return lines.join('\n');
    }
    const selected = set.variants[requested];
    if (!selected) {
      return 'Variant tidak valid. Pilihan tersedia: *' + Object.keys(set.variants).join(', ') + '*.\nContoh: *' + getPrefix(ctx) + set.command + ' ' + Object.keys(set.variants)[0] + '*';
    }
    await persistPreferences({ [set.key]: requested });
    return `✅ *${set.label} ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ*\n\n> *${requested.toUpperCase()} — ${selected.name}*\n> _${selected.desc}_`;
  }

  // Toggle audio menu ala aktifaudiomenu ShooNhee-md.
  async function setAudioMenu(ctx) {
    if (!ctx.isOwner) return '╭━━━━━━━━〔 ACCESS DENIED 〕\n│ Command *.aktifaudiomenu* hanya dapat digunakan owner bot.\n╰━━━━━━━━━━━━━━━━━━━━━━━━';
    const option = String((ctx.args || [])[0] || '').trim().toLowerCase();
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
      role, roleEmoji: emoji,
      time, date,
      greeting: getTimeGreeting(hourAt(config.timezone, now)),
      categories,
      totalCommands: countCommands(categories)
    });
  }

  function renderPluginHelp(ctx, command) {
    const requested = String(command || '').trim().toLocaleLowerCase('id-ID');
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
    const selectedCommand = String((ctx.args || [])[1] || '').trim().toLowerCase();
    if (selectedCommand) {
      const selectedPlugin = category.plugins.find(plugin => (plugin.commands || []).includes(selectedCommand) || plugin.name === selectedCommand);
      if (!selectedPlugin) return 'Fitur *' + selectedCommand + '* tidak ditemukan di kategori *' + category.slug + '*.';
      return renderPluginHelp(ctx, (selectedPlugin.commands || [])[0]) || 'Panduan fitur tidak tersedia.';
    }
    if (detailed) {
      const s = pickSymbolSet(0);
      const plugins = [...category.plugins].sort((a, b) => a.name.localeCompare(b.name, 'id'));
      const lines = [`${s.tl}${s.h}${s.h}〔 ${category.emoji} *${categoryTitle(category)}* 〕${s.h}${s.h}${s.tr}`];
      for (const plugin of plugins) {
        const commands = (plugin.commands || []).filter(Boolean);
        lines.push(` ${s.v} *${cleanLabel(plugin.name)}*`);
        if (commands.length) lines.push(` ${s.v} Command: ${commands.map(item => prefix + item).join(' | ')}`);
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

  async function sendInteractiveList(ctx, { text, buttonText, sectionTitle, rows, fallback }) {
    if (typeof ctx.sendMessage !== 'function' || !rows.length || rows.length > 10) {
      await ctx.reply(fallback);
      return false;
    }
    try {
      await ctx.sendMessage(ctx.chat, {
        text,
        footer: getBotName(),
        buttons: [{
          text: buttonText,
          sections: [{ title: sectionTitle, rows }]
        }]
      });
      return true;
    } catch {
      await ctx.reply(fallback);
      return false;
    }
  }

  async function sendInteractiveMainMenu(ctx) {
    const categories = getCategories(ctx);
    const prefix = getPrefix(ctx);
    const rows = categories.map(category => ({
      title: cleanLabel(category.label, 'Kategori').slice(0, 24),
      description: cleanLabel(category.plugins.length + ' plugin / ' + category.plugins.reduce((total, plugin) => total + Math.max(1, (plugin.commands || []).length), 0) + ' command', 'Buka kategori'),
      id: prefix + 'menucat ' + category.slug
    }));
    const now = clock();
    const uptime = formatUptime((now.getTime() - startedAt) / 1000);
    const featureCount = countCommands(categories);
    const system = getSystemInfo(now, config.timezone, uptime, featureCount);
    const text = [
      '┌─ [ 👤 USER INFO]',
      '│ ◈ Nama: ' + cleanLabel(ctx.pushname, 'Pengguna'),
      '│ ◈ Status: ' + (ctx.isOwner ? 'OWNER' : ctx.isGroupAdmin ? 'GROUP ADMIN' : 'MEMBER'),
      '│ ◈ Mode: ' + (config.publicMode ? 'PUBLIC' : 'SELF'),
      '│ ◈ Prefix: ' + prefix,
      '│ ◈ Versi: v' + cleanLabel(version),
      '└──────────────',
      '',
      '┌─ [ SYSTEM INFO]',
      '│ ◈ WIB: ' + system.wib,
      '│ ◈ WITA: ' + system.wita,
      '│ ◈ WIT: ' + system.wit,
      '│ ◈ Tanggal: ' + system.date,
      '│ ◈ Uptime: ' + system.uptime,
      '│ ◈ OS: ' + system.os,
      '│ ◈ RAM: ' + system.ram,
      '│ ◈ Fitur: ' + system.featureCount + ' Command',
      '└──────────────',
      '',
      '',
      getBotName() + ' SYSTEM DASHBOARD',
      'Pilih kategori melalui daftar interaktif di bawah.'
    ].join('\n');
    return sendInteractiveList(ctx, {
      text,
      buttonText: 'Pilih kategori',
      sectionTitle: 'Kategori fitur',
      rows,
      fallback: renderMenu(ctx)
    });
  }

  async function sendInteractiveCategoryMenu(ctx) {
    const prefix = getPrefix(ctx);
    const categories = getCategories(ctx);
    const requested = normalizeCategory((ctx.args || [])[0]);
    if (!requested) {
      const rows = categories.map(category => ({
        title: cleanLabel(category.label, 'Kategori').slice(0, 24),
        description: cleanLabel(category.plugins.length + ' fitur tersedia', 'Buka kategori', 72),
        id: prefix + 'menucat ' + category.slug
      }));
      return sendInteractiveList(ctx, {
        text: '┌─ CATEGORY DIRECTORY\n├─ SELECT CATEGORY\nPilih kategori yang ingin dibuka.',
        buttonText: 'Pilih kategori',
        sectionTitle: 'Kategori',
        rows,
        fallback: renderCategory(ctx)
      });
    }
    const category = categories.find(item => item.slug === requested);
    if (!category) {
      await ctx.reply(renderCategory(ctx));
      return false;
    }
    const plugins = [...category.plugins].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    const rows = plugins.map(plugin => ({
      title: cleanLabel(plugin.name, 'Fitur').slice(0, 24),
      id: prefix + ((plugin.commands || [])[0] || plugin.name)
    }));
    return sendInteractiveList(ctx, {
      text: '┌─ ' + categoryTitle(category) + '\n├─ FEATURE DIRECTORY\nPilih fitur untuk menjalankannya.',
      buttonText: 'Pilih fitur',
      sectionTitle: cleanLabel(category.label, 'Fitur'),
      rows,
      fallback: renderCategory(ctx)
    });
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
      role, roleEmoji: emoji,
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
    return output.slice(0, splitAt) + '\n' + READ_MORE_MARKER + '\n' + output.slice(splitAt + separatorLength);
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

  // Kirim menu sebagai media (gambar/dokumen/video); bila upload media ke
  // CDN WhatsApp gagal — mis. rantai sertifikat TLS perantara ditolak di
  // jaringan ini — kirim teks yang sama supaya menu tetap sampai dan plugin
  // tidak berakhir sebagai error. Mengembalikan true bila menu terkirim.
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

  async function deliverMenu(ctx) {
    const text = renderMenu(ctx);
    const variant = preferences.menuTheme;
    const { imageBuffer, thumbBuffer, audioBuffer, videoBuffer } = loadMenuAssets();
    const contextInfo = menuContextInfo(ctx, {
      thumbBuffer, title: getBotName(), body: 'BOT WHATSAPP MULTI DEVICE'
    });
    const canSend = typeof ctx.sendMessage === 'function';
    let deliveredViaSend = false;
    if (variant === 'v5') {
      deliveredViaSend = await sendInteractiveMainMenu(ctx);
    } else if (!canSend) {
      await ctx.reply(text);
    } else if (variant === 'v1') {
      if (imageBuffer) {
        deliveredViaSend = await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text }), text);
      } else await ctx.reply(text);
    } else if (variant === 'v3') {
      if (imageBuffer) {
        const docContextInfo = menuContextInfo(ctx, { thumbBuffer, title: getBotName(), body: 'BOT WHATSAPP MULTI DEVICE', renderLargerThumbnail: true });
        deliveredViaSend = await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, {
          document: imageBuffer,
          mimetype: 'image/png',
          fileName: 'ɴᴏ ᴘᴀɪɴ ɴᴏ ɢᴀɪɴ',
          caption: text,
          jpegThumbnail: thumbBuffer,
          contextInfo: docContextInfo
        }), text, docContextInfo);
      } else await ctx.reply(text);
    } else if (variant === 'v4') {
      if (videoBuffer) {
        try {
          await ctx.sendMessage(ctx.chat, { video: videoBuffer, caption: text, gifPlayback: true, contextInfo });
          deliveredViaSend = true;
        } catch {
          if (imageBuffer) {
            deliveredViaSend = await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }), text, contextInfo);
          } else {
            await ctx.sendMessage(ctx.chat, { text, contextInfo });
            deliveredViaSend = true;
          }
        }
      } else if (imageBuffer) {
        deliveredViaSend = await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }), text, contextInfo);
      } else await ctx.reply(text);
    } else {
      // v2 Standard (default): gambar + contextInfo lengkap.
      if (imageBuffer) {
        deliveredViaSend = await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }), text, contextInfo);
      } else {
        await ctx.sendMessage(ctx.chat, { text, contextInfo });
        deliveredViaSend = true;
      }
    }
    await maybePlayMenuAudio(ctx, deliveredViaSend, audioBuffer);
  }

  async function deliverCategory(ctx) {
    const text = renderCategory(ctx);
    const variant = preferences.categoryTheme;
    const { imageBuffer, thumbBuffer } = loadMenuAssets();
    const contextInfo = menuContextInfo(ctx, { thumbBuffer, title: 'Kategori Menu', body: getBotName() });
    const canSend = typeof ctx.sendMessage === 'function';
    if (variant === 'v4') {
      await sendInteractiveCategoryMenu(ctx);
    } else if (variant === 'v1' || !canSend) {
      await ctx.reply(text);
    } else if (variant === 'v3') {
      if (imageBuffer) await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }), text, contextInfo);
      else await ctx.reply(text);
    } else {
      // v2 (default): teks + contextInfo.
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
    }
  }

  async function sendAllMenu(ctx) {
    const text = renderAllMenu(ctx);
    const variant = preferences.allmenuVariant;
    const { imageBuffer, thumbBuffer, allmenuThumbBuffer } = loadMenuAssets();
    const thumb = thumbBuffer || allmenuThumbBuffer;
    const contextInfo = menuContextInfo(ctx, {
      thumbBuffer: thumb, title: getBotName(),
      body: 'Owner: ' + getOwnerName(), renderLargerThumbnail: true
    });
    const canSend = typeof ctx.sendMessage === 'function';
    if (variant === 'v4') {
      const categories = getCategories(ctx);
      const prefix = getPrefix(ctx);
      const rows = categories.map(category => ({
        title: `${category.emoji} ${String(category.label || category.slug).toUpperCase()}`,
        description: `${category.commands.length} commands`,
        id: `${prefix}menucat ${category.slug}`
      }));
      await sendInteractiveList(ctx, {
        text, buttonText: '◈ ᴘɪʟɪʜ ᴋᴀᴛᴇɢᴏʀɪ', sectionTitle: '❰ DAFTAR KATEGORI ❱',
        rows, fallback: text
      });
    } else if (variant === 'v1' || !canSend) {
      await ctx.reply(text);
    } else if (variant === 'v3') {
      if (imageBuffer) {
        await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, {
          document: imageBuffer,
          mimetype: 'application/pdf',
          fileName: `${toSmallCaps(getBotName())} — allmenu`,
          caption: text,
          jpegThumbnail: thumb,
          contextInfo
        }), text, contextInfo);
      } else await ctx.reply(text);
    } else if (variant === 'v5') {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
    } else {
      // v2 (default): gambar + contextInfo lengkap.
      if (imageBuffer) await sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, { image: imageBuffer, caption: text, contextInfo }), text, contextInfo);
      else await ctx.sendMessage(ctx.chat, { text, contextInfo });
    }
  }

  // Alias command menu ala ShooNhee-md. Alias-alias ini TIDAK didaftarkan
  // di plugin (basebot mewajibkan satu command per plugin), melainkan
  // ditangani di sini lewat canHandle — dispatcher memeriksa menu service
  // sebelum lookup plugin, jadi .menucat/.mc/.m/.am/dll tetap jalan.
  const MENU_COMMANDS = ['menu', 'help', 'bantuan', 'commands', 'm'];
  const CATMENU_COMMANDS = ['catmenu', 'menucat', 'mc', 'cat', 'category'];
  const ALLMENU_COMMANDS = ['allmenu', 'fullmenu', 'am', 'allcommand', 'semua'];

  return Object.freeze({
    canHandle(command) {
      if (registry.getByCommand?.(command)) return false;
      if (MENU_COMMANDS.includes(command)) return true;
      if (CATMENU_COMMANDS.includes(command)) return true;
      if (ALLMENU_COMMANDS.includes(command)) return true;
      return registry.list({ includeDisabled: true }).some(plugin => normalizeCategory(plugin.category) === command);
    },
    async execute(ctx) {
      const categoryAlias = ![...MENU_COMMANDS, ...CATMENU_COMMANDS, ...ALLMENU_COMMANDS].includes(ctx.command);
      if (categoryAlias) {
        await ctx.reply(renderCategory(ctx, { detailed: true, categoryAlias: true }));
      } else if (CATMENU_COMMANDS.includes(ctx.command)) {
        await deliverCategory(ctx);
      } else if (ALLMENU_COMMANDS.includes(ctx.command)) {
        await sendAllMenu(ctx);
      } else if (['help', 'bantuan', 'commands', 'm'].includes(ctx.command) && (ctx.args || []).length) {
        await ctx.reply(renderPluginHelp(ctx, ctx.args[0]) || 'Fitur tidak ditemukan atau tidak tersedia untuk akun ini.');
      } else {
        await deliverMenu(ctx);
      }
      return { handled: true, command: ctx.command };
    },
    renderMenu, renderCategory, renderAllMenu, renderPluginHelp,
    getCategories, getNextTheme, setTheme, setAudioMenu, sendAllMenu,
    deliverMenu, deliverCategory,
    themes: MENU_THEMES, themeVersions, preferences
  });
}

module.exports = {
  createMenuService, normalizeCategory, formatUptime,
  MENU_THEMES, MENU_VARIANTS, CATEGORY_VARIANTS, ALLMENU_VARIANTS,
  themeVersions, CATEGORY_LAYOUTS
};
