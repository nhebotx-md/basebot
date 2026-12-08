'use strict';

module.exports = {
  name: 'muse-allmenu',
  // Alias ShooNhee-md (fullmenu, am, allcommand, semua) ditangani menu
  // service lewat canHandle, bukan didaftarkan di sini.
  commands: ['allmenu'],
  category: 'main',
  description: 'Menampilkan semua command lengkap per kategori',
  usage: '.allmenu',
  permissions: {},
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.renderAllMenu !== 'function') {
      await ctx.reply('Menu service MUSE-MD belum siap. Silakan restart bot atau periksa log startup.');
      return;
    }
    if (typeof service.sendAllMenu === 'function') {
      await service.sendAllMenu(ctx);
      return;
    }
    await ctx.reply(service.renderAllMenu(ctx));
  }
};
