'use strict';

module.exports = {
  name: 'setcatmenu',
  commands: ['setcatmenu'],
  category: 'owner',
  description: 'Mengatur variant tampilan menucat — picker teks bernomor (v1-v6).',
  usage: '.setcatmenu [nomor 1-6 | v1-v6 | nama varian]',
  permissions: { ownerOnly: true },
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.setTheme !== 'function') {
      await ctx.reply('Menu theme service belum tersedia. Periksa bootstrap MUSE-MD.');
      return;
    }
    await ctx.reply(await service.setTheme(ctx, 'category'));
  }
};
