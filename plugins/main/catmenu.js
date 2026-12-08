'use strict';

module.exports = {
  name: 'muse-catmenu',
  // Alias ShooNhee-md (menucat, mc, cat, category) ditangani menu service
  // lewat canHandle, bukan didaftarkan di sini.
  commands: ['catmenu'],
  category: 'main',
  description: 'Menampilkan commands dalam kategori tertentu',
  usage: '.catmenu <kategori>',
  permissions: {},
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.execute !== 'function') {
      await ctx.reply('Menu service MUSE-MD belum siap. Silakan restart bot atau periksa log startup.');
      return;
    }
    await service.execute(ctx);
  }
};
