'use strict';

// Port aktifaudiomenu.js ShooNhee-md: toggle audio yang diputar setelah .menu.

module.exports = {
  name: 'aktifaudiomenu',
  commands: ['aktifaudiomenu'],
  category: 'owner',
  description: 'Toggle audio saat menampilkan menu',
  usage: '.aktifaudiomenu ya/gak',
  permissions: { ownerOnly: true },
  async execute(ctx) {
    const service = ctx.registry?.menuService;
    if (!service || typeof service.setAudioMenu !== 'function') {
      await ctx.reply('Menu theme service belum tersedia. Periksa bootstrap MUSE-MD.');
      return;
    }
    await ctx.reply(await service.setAudioMenu(ctx));
  }
};
