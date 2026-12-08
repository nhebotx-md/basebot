'use strict';

module.exports = {
  name: 'setallmenu',
  commands: ['setallmenu'],
  category: 'owner',
  description: 'Mengatur variant tampilan allmenu',
  usage: '.setallmenu v1|v2|v3|v4|v5',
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
