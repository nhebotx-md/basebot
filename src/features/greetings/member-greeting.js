'use strict';

const { normalizeIdentity } = require('../../core/security/permission-manager');
const { THEMES, renderMemberSvg } = require('./member-card');
const { DESIGNS } = require('./designs');
const { avatar } = require('../leveling/level.service');

function preferences(settings = {}) {
  const theme = (key, fallback) => (THEMES.includes(settings[key]) ? settings[key] : fallback);
  return {
    welcome: settings.welcome === true,
    // Older groups had one switch covering both arrivals and departures.
    leave: (settings.leave ?? settings.welcome) === true,
    welcomeTheme: theme('welcomeTheme', 'orbit'),
    leaveTheme: theme('leaveTheme', 'senja')
  };
}

async function groupInfo(ctx, id, saved) {
  let data;
  try {
    data = ctx.groupMetadata || (await ctx.client.groupMetadata(id));
  } catch {
    /* A cached subject still works if the bot cannot fetch metadata. */
  }
  return {
    subject: data?.subject || saved?.subject || 'Grup WhatsApp',
    count: data?.participants?.length ?? data?.size
  };
}

async function sendCard(ctx, chat, data, caption, mentions = []) {
  try {
    const { Transformer } = require('@napi-rs/image');
    const image = await Transformer.fromSvg(renderMemberSvg(data)).png();
    await ctx.client.sendMessage(chat, { image, caption, mentions });
  } catch {
    ctx.logger?.warn?.('Pengiriman kartu grup gagal. Mencoba pesan teks.');
    await ctx.client.sendMessage(chat, { text: caption, mentions });
  }
}

async function configureGreeting(ctx, kind) {
  if (!ctx.isGroup || !(ctx.isGroupAdmin || ctx.isOwner)) {
    return ctx.reply('Hanya admin grup atau pemilik bot yang bisa mengatur kartu di grup.');
  }
  const groups = ctx.services?.groups;
  if (!groups) return ctx.reply('Layanan grup belum tersedia.');
  const cmd = (ctx.prefix || '.') + kind;
  const key = kind + 'Theme';
  const args = (ctx.args || []).map(v => v.toLowerCase());
  const [action = 'status', model] = args;
  const profile = await groups.getGroup(ctx.chat);
  let prefs = preferences(profile?.settings);
  const help = [
    '*Pilih model ' + kind + '*',
    ...Object.entries(DESIGNS).map(([id, name]) => `• ${id}  |  ${name}`),
    'Klasik: orbit, senja, tiket',
    'Model saat ini: ' + prefs[key],
    'Pilih → ' + cmd + '-model carbon3',
    'Coba → ' + cmd + '-preview carbon3',
    'Aktifkan → ' + cmd + ' on',
    'Matikan → ' + cmd + ' off'
  ].join('\n');
  if (action === 'model' && !model && args.length === 1) {
    const sections = ['astra', 'fable', 'carbon'].map(group => ({
      title: group.toUpperCase(),
      rows: Object.entries(DESIGNS)
        .filter(([id]) => id.startsWith(group))
        .map(([id, name]) => ({
          title: name,
          description: id === prefs[key] ? 'Model aktif' : 'Pilih ' + id,
          id: cmd + '-model ' + id
        }))
    }));
    if (typeof ctx.sendMessage === 'function') {
      try {
        return await ctx.sendMessage(ctx.chat, {
          text: help,
          footer: 'BASEBOT • Group Cards',
          buttons: [{ text: 'Pilih desain', sections }]
        });
      } catch {
        /* Text always works if the interactive transport fails. */
      }
    }
    return ctx.reply(help);
  }
  if (
    args.length > 2 ||
    (model && (!['on', 'model', 'preview'].includes(action) || !THEMES.includes(model)))
  ) {
    return ctx.reply(help);
  }
  if (action === 'preview') {
    const theme = model || prefs[key];
    const info = await groupInfo(ctx, ctx.chat, profile);
    const user = await ctx.services.users?.getProfile(ctx.sender);
    const photo = await avatar(ctx, user || {});
    const caption = `*Pratinjau ${kind} · ${theme}*\nPengaturan tidak berubah. Untuk mengaktifkan, ketik ${cmd} on ${theme}`;
    return sendCard(
      ctx,
      ctx.chat,
      {
        ...info,
        kind,
        theme,
        name: ctx.pushname || user?.name,
        photo,
        ordinal:
          typeof ctx.services.groups.memberOrdinal === 'function'
            ? await ctx.services.groups.memberOrdinal(ctx.chat, ctx.sender)
            : null
      },
      caption
    );
  }
  const patch = {};
  if (action === 'on' || action === 'off') {
    patch[kind] = action === 'on';
    if (model) patch[key] = model;
  } else if (action === 'model' && model) {
    patch[key] = model;
  } else if (action !== 'status') {
    return ctx.reply(help);
  }
  if (Object.keys(patch).length) {
    const updated = await groups.updateSettings(ctx.chat, patch);
    prefs = preferences(updated.settings);
  }
  const state = flag => (flag ? 'aktif' : 'nonaktif');
  return ctx.reply(
    [
      `*${kind === 'welcome' ? 'Welcome' : 'Leave'}* · ${state(prefs[kind])} · ${prefs[key]}`,
      ctx.config?.welcomeEnabled === false &&
        'Notifikasi otomatis dimatikan secara global (welcomeEnabled: false).',
      'Lihat pilihan → ' + cmd + '-model'
    ]
      .filter(Boolean)
      .join('\n')
  );
}

async function handleParticipants(ctx, event, kind) {
  const id = event.id;
  if (!id?.endsWith('@g.us') || !Array.isArray(event.participants) || ctx.config?.welcomeEnabled === false)
    return;
  const saved = await ctx.services?.groups?.getGroup(id);
  const settings = preferences(saved?.settings);
  if (!settings[kind] && event.action !== 'add') return;
  const info = await groupInfo(ctx, id, saved);
  const normalize = jid => normalizeIdentity(jid, ctx.client.decodeJid);
  const botIds = new Set([ctx.client.user?.id, ctx.client.user?.lid].map(normalize).filter(Boolean));
  const seen = new Set();
  for (const item of event.participants) {
    const jid = normalize(typeof item === 'string' ? item : item?.id || item?.phoneNumber || item?.lid);
    if (!jid || botIds.has(jid)) continue;
    try {
      const candidates = [jid, item?.phoneNumber, item?.lid].filter(Boolean);
      const primary = (await ctx.services.identity?.resolveBest(candidates)) || jid;
      if (candidates.some(value => botIds.has(normalize(value))) || botIds.has(primary) || seen.has(primary))
        continue;
      seen.add(primary);
      const ordinal =
        event.action === 'add' || event.action === 'remove'
          ? await ctx.services?.groups?.memberOrdinal?.(id, primary, event.action === 'add')
          : null;
      if (!settings[kind]) continue;
      const tag = '@' + jid.split('@')[0];
      if (event.action === 'promote' || event.action === 'demote') {
        const actor = normalize(event.author);
        if (!actor) continue;
        const by = '@' + actor.split('@')[0];
        const text =
          event.action === 'promote'
            ? `${by} menjadikan ${tag} admin grup *${info.subject}*.`
            : `${by} mencabut status admin ${tag} di grup *${info.subject}*.`;
        await ctx.client.sendMessage(id, { text, mentions: [actor, jid] });
        continue;
      }
      let user;
      try {
        user = await ctx.services.users?.getProfile(primary);
      } catch {
        /* An unknown participant can still receive a generic card. */
      }
      const name = [user?.name, item?.notify, item?.pushName].find(
        value => typeof value === 'string' && value.trim() && !/^(No Name|Pengguna)$/i.test(value)
      );
      const photo = await avatar({ client: ctx.client, sender: primary, isGroup: true }, user || {});
      const caption =
        kind === 'welcome'
          ? `Selamat datang ${tag} di *${info.subject}*!`
          : `Sampai jumpa, ${tag}! Terima kasih sudah menjadi bagian dari *${info.subject}*.`;
      await sendCard(
        ctx,
        id,
        { ...info, name, kind, theme: settings[kind + 'Theme'], photo, ordinal },
        caption,
        [jid]
      );
    } catch {
      ctx.logger?.warn?.('Notifikasi satu anggota gagal. Melanjutkan peserta berikutnya.');
    }
  }
}

// Only the two main commands subscribe to participant events.
function greetingShortcut(kind, action) {
  const command = kind + '-' + action;
  const title = kind === 'welcome' ? 'sambutan' : 'perpisahan';
  const description = {
    status: 'Lihat status dan tema kartu ',
    model: 'Lihat atau pilih tema kartu ',
    preview: 'Coba tampilan kartu '
  }[action];
  return {
    name: 'group-' + command,
    commands: [command],
    category: 'group',
    description: description + title + ' grup.',
    usage: '.' + command + (action === 'status' ? '' : ' [model]'),
    permissions: { groupOnly: true, adminOnly: true },
    execute(ctx) {
      const args = action === 'status' ? [action] : [action, ...(ctx.args || [])];
      return configureGreeting({ ...ctx, args }, kind);
    }
  };
}

module.exports = { configureGreeting, handleParticipants, greetingShortcut };
