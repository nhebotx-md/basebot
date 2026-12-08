'use strict';

// Penjawab vote poll menu (.menu v6, .menucat v5, .allmenu v6).
// BUKAN perintah untuk diketik pengguna: poll dijawab dengan vote, dan
// plugin ini hanya mendengarkan event 'messages.update' lalu membalas
// detail kategori / panduan fitur sesuai pilihan vote.
// Satu voter dibalas sekali per pilihan; bila ia mengganti vote, bot
// membalas lagi dengan pilihan barunya; bila vote ditarik, balasan
// berikutnya dihitung ulang dari vote yang masih ada.

const {
  getMenuPollMap, pollKey, pollUpdateAuthor,
  collectMenuPollUpdates, findVoterOption
} = require('../../src/core/messaging/menu-poll');

function normalizeEventEntries(event) {
  if (Array.isArray(event)) return event;
  if (Array.isArray(event?.messages)) return event.messages;
  return event && typeof event === 'object' ? [event] : [];
}

async function replyForMenuPollVote(ctx, stored, optionName) {
  const menuService = ctx.registry?.menuService;
  const option = (stored.menuPoll?.options || []).find(item => item.label === optionName);
  if (!option?.action || !menuService) return false;
  const prefix = stored.menuPoll?.prefix || '.';
  if (option.action.type === 'category') {
    const fakeCtx = { ...ctx, command: 'menucat', args: [option.action.slug], prefix };
    const text = menuService.renderCategory(fakeCtx);
    if (!text) return false;
    await ctx.reply(text);
    return true;
  }
  if (option.action.type === 'command') {
    const fakeCtx = { ...ctx, command: 'help', args: [option.action.command], prefix };
    const text = menuService.renderPluginHelp(fakeCtx, option.action.command)
      || `Fitur *${prefix}${option.action.command}* — ketik *${prefix}${option.action.command}* untuk menjalankannya.`;
    await ctx.reply(text);
    return true;
  }
  return false;
}

module.exports = {
  name: 'menu-poll-vote',
  commands: ['menupoll'],
  category: 'main',
  description: 'Internal: membalas vote pada poll menu (varian Poll).',
  usage: '.menupoll',
  permissions: {},
  events: ['messages.update'],

  async execute(ctx) {
    await ctx.reply('Poll menu dijawab dengan vote, bukan perintah.\nKirim *.menu* (varian Poll), lalu vote salah satu kategori di poll-nya.');
  },

  async onEvent(ctx, event) {
    const map = getMenuPollMap(ctx.client);
    if (!map) return;
    const meId = ctx.client?.user?.id;
    const { getAggregateVotesInPollMessage } = await import('@itsliaaa/baileys');
    for (const entry of normalizeEventEntries(event)) {
      const key = entry?.key;
      if (!key?.id) continue;
      const stored = map.get(pollKey(key.remoteJid, key.id));
      if (!stored?.menuPoll) continue;
      const updates = entry.update?.pollUpdates;
      if (!Array.isArray(updates)) continue;
      collectMenuPollUpdates(stored, updates, meId);
      const results = getAggregateVotesInPollMessage(
        { message: stored.message.message, pollUpdates: [...stored.updates.values()] },
        meId
      );
      for (const update of updates) {
        const author = pollUpdateAuthor(update, meId);
        if (!author || author === meId) continue;
        const chosen = findVoterOption(results, author);
        if (!chosen) {
          stored.replied.delete(author);
          continue;
        }
        if (stored.replied.get(author) === chosen.name) continue;
        stored.replied.set(author, chosen.name);
        try {
          await replyForMenuPollVote(ctx, stored, chosen.name);
        } catch {
          // Balasan gagal (mis. chat tidak lagi bisa ditulis): izinkan
          // vote berikutnya dari voter yang sama mencoba lagi.
          stored.replied.delete(author);
        }
      }
    }
  }
};
