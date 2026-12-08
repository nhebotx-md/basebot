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
const { getMenuPollMap, registerMenuPoll } = require('./menu-poll');

const CATEGORY_LAYOUTS = Object.freeze({
  owner: 'control', system: 'control', panel: 'control', vps: 'control', tools: 'directory',
  download: 'media', downloader: 'media', media: 'media', sticker: 'media',
  ai: 'assistant', search: 'assistant', tts: 'assistant', image: 'media', account: 'community',
  group: 'community', user: 'community', fun: 'community', game: 'community',
  religi: 'editorial', islamic: 'editorial', news: 'editorial', anime: 'editorial'
});

// Varian tampilan ala setmenu/setmenucat/setallmenu ShooNhee-md.
// v2 adalah default di ketiga perintah (sesuai label "default" di ShooNhee).
// v1-v5 mengikuti ShooNhee; v6+ adalah kreasi basebot yang HANYA memakai
// tipe pesan yang terbukti andal di WhatsApp biasa (riset kompatibilitas
// 2026-12-08): teks, gambar+caption, dokumen, video/GIF, poll, kartu
// kontak. Varian interaktif ShooNhee (single_select/nativeFlow/carousel/
// viewOnce, v5 menu / v4 kategori / v4-v5 allmenu) dipertahankan apa adanya
// demi kompatibilitas, tapi deskripsinya jujur menyebut tidak andal di
// WhatsApp biasa — dan pengirimannya selalu fallback ke teks.
// v5 allmenu di ShooNhee bernama "NativeFlow", tapi transport basebot
// untuk v5 itu teks polos + contextInfo, jadi namanya diluruskan.
const MENU_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple', emoji: '🖼️', desc: 'Gambar biasa tanpa contextInfo' }),
  v2: Object.freeze({ name: 'Standard', emoji: '⭐', desc: 'Gambar + contextInfo lengkap (default)' }),
  v3: Object.freeze({ name: 'Document', emoji: '📄', desc: 'Dokumen + thumbnail + contextInfo' }),
  v4: Object.freeze({ name: 'Video', emoji: '🎬', desc: 'Video + contextInfo (fallback gambar bila video tidak ada)' }),
  v5: Object.freeze({ name: 'Button', emoji: '🔘', desc: 'Daftar interaktif pilih kategori — tidak andal di WA biasa, otomatis jadi teks' }),
  v6: Object.freeze({ name: 'Poll', emoji: '🗳️', desc: 'Poll pilih kategori — vote, bot balas detail kategori' }),
  v7: Object.freeze({ name: 'Dokumen Teks', emoji: '📝', desc: 'Menu sebagai file .txt + caption' }),
  v8: Object.freeze({ name: 'Kontak Owner', emoji: '📇', desc: 'Teks menu + kartu kontak owner' })
});
const CATEGORY_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple Text', emoji: '📝', desc: 'Teks biasa tanpa contextInfo' }),
  v2: Object.freeze({ name: 'Context + Newsletter', emoji: '🖼️', desc: 'Teks + contextInfo (default)' }),
  v3: Object.freeze({ name: 'Image + Caption', emoji: '📸', desc: 'Gambar + caption + contextInfo' }),
  v4: Object.freeze({ name: 'Interactive Button', emoji: '🔘', desc: 'Daftar interaktif pilih command — tidak andal di WA biasa, otomatis jadi teks' }),
  v5: Object.freeze({ name: 'Poll', emoji: '🗳️', desc: 'Poll pilih command — vote, bot balas panduan fitur' }),
  v6: Object.freeze({ name: 'Dokumen Teks', emoji: '📝', desc: 'Detail kategori sebagai file .txt' })
});
const ALLMENU_VARIANTS = Object.freeze({
  v1: Object.freeze({ name: 'Simple Text', emoji: '📝', desc: 'Teks biasa tanpa gambar/contextInfo' }),
  v2: Object.freeze({ name: 'Image + Context', emoji: '🖼️', desc: 'Gambar + contextInfo lengkap (default)' }),
  v3: Object.freeze({ name: 'Document', emoji: '📄', desc: 'Dokumen + thumbnail + contextInfo' }),
  v4: Object.freeze({ name: 'Interactive Button', emoji: '🔘', desc: 'Daftar interaktif pilih kategori — tidak andal di WA biasa, otomatis jadi teks' }),
  v5: Object.freeze({ name: 'Teks + Thumbnail', emoji: '✨', desc: 'Teks + contextInfo thumbnail besar' }),
  v6: Object.freeze({ name: 'Poll', emoji: '🗳️', desc: 'Poll pilih kategori — vote, bot balas detail kategori' }),
  v7: Object.freeze({ name: 'Dokumen Teks', emoji: '📝', desc: 'Allmenu sebagai file .txt' })
});
const MENU_THEMES = Object.freeze(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']);
const themeVersions = Object.freeze({ v1: 'simple', v2: 'standard', v3: 'document', v4: 'video', v5: 'button', v6: 'poll', v7: 'text-document', v8: 'owner-contact' });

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
    const internalMenuPlugins = new Set(['muse-menu', 'muse-catmenu', 'muse-allmenu', 'menu-poll-vote']);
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

  // Ketiga picker .setmenu/.setcatmenu/.setallmenu sengaja dibuat BERBEDA
  // visualnya (bingkai, emoji, penomoran, intro, contoh coba) karena keluhan
  // sebelumnya: ketiganya tampil identik. Picker WAJIB teks bernomor —
  // daftar interaktif (single_select/nativeFlow/viewOnce) terbukti tidak
  // tampil andal di WhatsApp biasa (riset kompatibilitas 2026-12-08).
  // Pemilihan bisa dengan nama varian (.setmenu v3), nomor (.setmenu 3),
  // atau nama tampilannya (.setmenu poll).
  const NUMBER_GLYPHS = Object.freeze({
    plain: ['1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.'],
    keycap: ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'],
    circled: ['⓵', '⓶', '⓷', '⓸', '⓹', '⓺', '⓻', '⓼']
  });
  const VARIANT_SETS = Object.freeze({
    menu: Object.freeze({
      key: 'menuTheme', label: 'ᴍᴇɴᴜ', command: 'setmenu', variants: MENU_VARIANTS,
      picker: Object.freeze({
        emoji: '🎨', title: 'sᴇᴛ ᴍᴇɴᴜ', frame: 'box', numbers: 'plain',
        intro: 'Atur tampilan menu utama (.menu)',
        tryCommand: '.menu'
      })
    }),
    category: Object.freeze({
      key: 'categoryTheme', label: 'ᴍᴇɴᴜᴄᴀᴛ', command: 'setcatmenu', variants: CATEGORY_VARIANTS,
      picker: Object.freeze({
        emoji: '📂', title: 'sᴇᴛ ᴍᴇɴᴜᴄᴀᴛ', frame: 'double', numbers: 'keycap',
        intro: 'Atur tampilan detail kategori (.menucat <kategori>)',
        tryCommand: '.menucat tools'
      })
    }),
    allmenu: Object.freeze({
      key: 'allmenuVariant', label: 'ᴀʟʟᴍᴇɴᴜ', command: 'setallmenu', variants: ALLMENU_VARIANTS,
      picker: Object.freeze({
        emoji: '📋', title: 'sᴇᴛ ᴀʟʟᴍᴇɴᴜ', frame: 'heavy', numbers: 'circled',
        intro: 'Atur tampilan daftar semua command (.allmenu)',
        tryCommand: '.allmenu'
      })
    })
  });
  const PICKER_FRAMES = Object.freeze({
    box: Object.freeze({ tl: '╭━━━〔 ', tr: ' 〕━━━╮', v: '│', bl: '╰', br: '╯', h: '━' }),
    double: Object.freeze({ tl: '┏━━━〔 ', tr: ' 〕━━━┓', v: '┃', bl: '┗', br: '┛', h: '━' }),
    heavy: Object.freeze({ tl: '╔═══〔 ', tr: ' 〕═══╗', v: '║', bl: '╚', br: '╝', h: '═' })
  });

  function renderVariantPicker(set) {
    const picker = set.picker;
    const frame = PICKER_FRAMES[picker.frame];
    const current = preferences[set.key];
    const prefix = getPrefix({});
    const entries = Object.entries(set.variants);
    const nameExample = entries.map(([, info]) => info.name.toLowerCase()).find(name => !name.includes(' ')) || entries[0][1].name.toLowerCase();
    const width = 24;
    const lines = [
      `${frame.tl}${picker.emoji} *${picker.title}*${frame.tr}`,
      `${frame.v} ${picker.intro}`,
      `${frame.v}`,
      `${frame.v} Varian aktif: *${current.toUpperCase()} — ${set.variants[current].name}* ${set.variants[current].emoji}`,
      `${frame.v}`
    ];
    const glyphs = NUMBER_GLYPHS[picker.numbers];
    entries.forEach(([key, info], index) => {
      const active = key === current ? ' ✓ AKTIF' : '';
      lines.push(`${frame.v} ${glyphs[index]} ${info.emoji} *${key.toUpperCase()} — ${info.name}*${active}`);
      lines.push(`${frame.v}    _${info.desc}_`);
    });
    lines.push(`${frame.v}`);
    lines.push(`${frame.bl}${frame.h.repeat(width)}${frame.br}`);
    lines.push(`Ketik *${prefix}${set.command} <nomor>* — contoh: *${prefix}${set.command} ${entries.length > 5 ? '6' : '2'}*`);
    lines.push(`Atau pakai nama varian: *${prefix}${set.command} ${nameExample}*`);
    return lines.join('\n');
  }

  function renderVariantConfirmation(set, key, info) {
    return [
      `✅ *${set.label} ᴠᴀʀɪᴀɴᴛ ᴅɪᴜʙᴀʜ*`,
      '',
      `> ${info.emoji} *${key.toUpperCase()} — ${info.name}*`,
      `> _${info.desc}_`,
      '',
      `> Coba: *${set.picker.tryCommand}*`
    ].join('\n');
  }

  async function setTheme(ctx, type) {
    const set = VARIANT_SETS[type] || VARIANT_SETS.menu;
    if (!ctx.isOwner) return '╭━━━━━━━━〔 ACCESS DENIED 〕\n│ Command *.' + set.command + '* hanya dapat digunakan owner bot.\n╰━━━━━━━━━━━━━━━━━━━━━━━━';
    let requested = String((ctx.args || [])[0] || '').trim().toLowerCase();
    const current = preferences[set.key];
    if (!requested) return renderVariantPicker(set);
    if (/^\d+$/.test(requested)) requested = 'v' + requested;
    let selectedKey = Object.hasOwn(set.variants, requested) ? requested : null;
    if (!selectedKey) {
      selectedKey = Object.keys(set.variants).find(key => set.variants[key].name.toLowerCase() === requested) || null;
    }
    if (!selectedKey) {
      const keys = Object.keys(set.variants);
      return `${set.picker.emoji} Variant tidak valid. Pilihan tersedia: *${keys.join(', ')}*.\nContoh: *${getPrefix(ctx)}${set.command} ${keys[1]}* atau *${getPrefix(ctx)}${set.command} 2*.`;
    }
    await persistPreferences({ [set.key]: selectedKey });
    return renderVariantConfirmation(set, selectedKey, set.variants[selectedKey]);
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

  // Kirim poll pilih-kategori / pilih-command. Poll adalah pengganti
  // interaktif yang andal di WhatsApp biasa (riset 2026-12-08): vote masuk
  // lewat event 'messages.update' dan dijawab plugins/main/menu-poll.js.
  // Mengembalikan true bila poll terkirim dan terdaftar; false bila tidak
  // bisa (tanpa client, opsi > 12, atau pengiriman gagal) — pemanggil lalu
  // fallback ke teks biasa.
  async function sendMenuPoll(ctx, { kind, question, options }) {
    const map = getMenuPollMap(ctx.client);
    if (!map || !options.length || options.length > 12) return false;
    if (typeof ctx.sendMessage !== 'function') return false;
    const values = options.map(option => String(option.label || '').slice(0, 100));
    if (values.some(value => !value)) return false;
    try {
      const sent = await ctx.sendMessage(ctx.chat, {
        poll: { name: String(question || 'Pilih salah satu').slice(0, 300), values, selectableCount: 1 }
      });
      const messageId = sent?.key?.id;
      if (!messageId || !sent?.message) return false;
      return registerMenuPoll(map, {
        chat: sent.key.remoteJid || ctx.chat,
        id: messageId,
        message: sent,
        menuPoll: { kind, options, prefix: getPrefix(ctx) }
      });
    } catch {
      return false;
    }
  }

  function categoryPollOptions(ctx) {
    return getCategories(ctx).map(category => ({
      label: `${category.emoji || '📁'} ${cleanLabel(category.label, category.slug)}`.slice(0, 100),
      action: { type: 'category', slug: category.slug }
    }));
  }

  // Kirim teks menu sebagai file .txt (dokumen). Upload dokumen memakai
  // jalur yang sama dengan media lain, jadi tetap lewat sendMenuMediaOrText
  // agar gagal upload jatuh ke teks biasa.
  async function sendMenuTextDocument(ctx, { text, fileName, caption, contextInfo, thumbBuffer }) {
    return sendMenuMediaOrText(ctx, () => ctx.sendMessage(ctx.chat, {
      document: Buffer.from(text, 'utf8'),
      mimetype: 'text/plain',
      fileName,
      caption,
      ...(thumbBuffer ? { jpegThumbnail: thumbBuffer } : {}),
      contextInfo
    }), text, contextInfo);
  }

  // Kirim kartu kontak owner (vCard). Opsi tambahan varian Kontak Owner;
  // kegagalan mengirim kartu tidak boleh menggagalkan menu teks.
  async function sendOwnerContactCard(ctx) {
    const ownerNumber = (config.owners || [])[0];
    if (!ownerNumber || typeof ctx.sendMessage !== 'function') return false;
    const ownerName = getOwnerName();
    const vcard = [
      'BEGIN:VCARD', 'VERSION:3.0',
      `N:${ownerName};;;;`,
      `FN:${ownerName}`,
      `TEL;TYPE=CELL;waid=${ownerNumber}:+${ownerNumber}`,
      'END:VCARD'
    ].join('\n');
    try {
      await ctx.sendMessage(ctx.chat, { contacts: { displayName: ownerName, contacts: [{ vcard }] } });
      return true;
    } catch {
      return false;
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
    } else if (variant === 'v6') {
      const sent = await sendMenuPoll(ctx, {
        kind: 'menu',
        question: `Pilih kategori — ${getBotName()}`,
        options: categoryPollOptions(ctx)
      });
      if (sent) {
        deliveredViaSend = true;
      } else {
        await ctx.sendMessage(ctx.chat, { text, contextInfo });
        deliveredViaSend = true;
      }
    } else if (variant === 'v7') {
      deliveredViaSend = await sendMenuTextDocument(ctx, {
        text,
        fileName: `${toSmallCaps(getBotName())}-menu.txt`,
        caption: `Daftar menu ${getBotName()} — buka file untuk melihat semua kategori dan command.`,
        contextInfo, thumbBuffer
      });
    } else if (variant === 'v8') {
      await ctx.sendMessage(ctx.chat, { text, contextInfo });
      deliveredViaSend = true;
      await sendOwnerContactCard(ctx);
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
    } else if (variant === 'v5') {
      const requested = normalizeCategory((ctx.args || [])[0]);
      const categories = getCategories(ctx);
      let options;
      let kind;
      let question;
      if (!requested) {
        options = categoryPollOptions(ctx);
        kind = 'menu';
        question = `Pilih kategori — ${getBotName()}`;
      } else {
        const category = categories.find(item => item.slug === requested);
        if (!category) {
          await ctx.reply(text);
          return;
        }
        const prefix = getPrefix(ctx);
        const seen = new Set();
        options = [];
        for (const plugin of category.plugins) {
          for (const command of (plugin.commands || [])) {
            if (!command || seen.has(command)) continue;
            seen.add(command);
            options.push({ label: `${prefix}${command}`, action: { type: 'command', command } });
          }
        }
        kind = 'category';
        question = `Pilih command — ${requested}`;
      }
      const sent = await sendMenuPoll(ctx, { kind, question, options });
      if (!sent) await ctx.sendMessage(ctx.chat, { text, contextInfo });
    } else if (variant === 'v6') {
      const requested = normalizeCategory((ctx.args || [])[0]);
      const fileName = requested
        ? `${toSmallCaps(getBotName())}-menucat-${requested}.txt`
        : `${toSmallCaps(getBotName())}-menucat.txt`;
      await sendMenuTextDocument(ctx, {
        text, fileName,
        caption: `Detail kategori ${getBotName()} — buka file untuk melihat daftar command.`,
        contextInfo, thumbBuffer
      });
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
    } else if (variant === 'v6') {
      const sent = await sendMenuPoll(ctx, {
        kind: 'menu',
        question: `Pilih kategori — ${getBotName()}`,
        options: categoryPollOptions(ctx)
      });
      if (!sent) await ctx.sendMessage(ctx.chat, { text, contextInfo });
    } else if (variant === 'v7') {
      await sendMenuTextDocument(ctx, {
        text,
        fileName: `${toSmallCaps(getBotName())}-allmenu.txt`,
        caption: `Daftar semua command ${getBotName()} — buka file untuk melihat semuanya.`,
        contextInfo, thumbBuffer: thumb
      });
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
