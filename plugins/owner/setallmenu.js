'use strict';

module.exports = {
  name: 'setallmenu',
  commands: ['setallmenu'],
  category: 'owner',
  description: 'Mengatur variant tampilan allmenu — picker teks bernomor (v1-v7).',
  usage: '.setallmenu [nomor 1-7 | v1-v7 | nama varian]',
  permissions: { ownerOnly: true },
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.setTheme !== 'function') {
      await ctx.reply('Menu theme service belum tersedia. Periksa bootstrap MUSE-MD.');
      return;
    }
    await ctx.reply(await service.setTheme(ctx, 'allmenu'));
  }
};
