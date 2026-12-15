'use strict';

const { collectPing, pingCaption } = require('../../src/features/ping/ping.service');
const { renderPingSvg } = require('../../src/features/ping/ping-card');

module.exports = {
  name: 'main-ping',
  commands: ['ping'],
  category: 'main',
  description: 'Ukur ping WhatsApp dan lihat jaringan, statistik bot, serta provider unduhan.',
  usage: '.ping',
  permissions: {},
  async execute(ctx) {
    const data = await collectPing(ctx);
    const caption = pingCaption(data);
    try {
      const { Transformer } = require('@napi-rs/image');
      const image = await Transformer.fromSvg(renderPingSvg(data)).png();
      await ctx.sendMessage(ctx.chat, { image, caption });
    } catch {
      ctx.logger?.warn?.('Kartu ping gagal dikirim. Menggunakan teks.');
      await ctx.reply(pingCaption(data, true));
    }
  }
};
