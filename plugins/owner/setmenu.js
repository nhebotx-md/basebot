'use strict';

module.exports = {
  name: 'setmenu',
  commands: ['setmenu'],
  category: 'owner',
  description: 'Mengatur variant tampilan menu utama — picker teks bernomor (v1-v8).',
  usage: '.setmenu [nomor 1-8 | v1-v8 | nama varian]',
  permissions: { ownerOnly: true },
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.setTheme !== 'function') {
      await ctx.reply('Menu theme service belum tersedia. Periksa bootstrap MUSE-MD.');
      return;
    }
    await ctx.reply(await service.setTheme(ctx, 'menu'));
  }
};
