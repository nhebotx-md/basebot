'use strict';

module.exports = {
  name: 'muse-menu',
  // Alias ShooNhee-md (help, bantuan, commands, m) ditangani menu service
  // lewat canHandle, bukan didaftarkan di sini (satu command per plugin).
  commands: ['menu'],
  category: 'main',
  description: 'Menampilkan menu utama bot',
  usage: '.menu',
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
