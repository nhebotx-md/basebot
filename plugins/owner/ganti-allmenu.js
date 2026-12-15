'use strict';

// Port ganti-Shon-allmenu.js ShooNhee-md: ganti gambar thumbnail allmenu
// (assets/images/MuseBot-allmenu.jpg) dengan membalas gambar.
// Di basebot hanya reply gambar yang didukung (ctx.quoted.download).
const fs = require('node:fs');
const path = require('node:path');

const TARGET = path.join(__dirname, '..', '..', 'assets', 'images', 'MuseBot-allmenu.jpg');

module.exports = {
  name: 'ganti-allmenu',
  commands: ['ganti-allmenu'],
  category: 'owner',
  description: 'Ganti gambar MuseBot-allmenu.jpg (thumbnail allmenu)',
  usage: '.ganti-allmenu (reply gambar)',
  permissions: { ownerOnly: true },
  async execute(ctx) {
    const isImage = typeof ctx.mime === 'string' && ctx.mime.startsWith('image/');
    if (!isImage || !ctx.quoted || typeof ctx.quoted.download !== 'function') {
      await ctx.reply(
        '🖼️ *ɢᴀɴᴛɪ MuseBot-ᴀʟʟᴍᴇɴᴜ.ᴊᴘɢ*\n\n> Kirim/reply gambar untuk mengganti\n> File: assets/images/MuseBot-allmenu.jpg'
      );
      return;
    }
    try {
      const buffer = await ctx.quoted.download();
      if (!buffer || !buffer.length) {
        await ctx.reply('❌ Gagal mendownload gambar');
        return;
      }
      fs.mkdirSync(path.dirname(TARGET), { recursive: true });
      fs.writeFileSync(TARGET, buffer);
      await ctx.reply('✅ *ʙᴇʀʜᴀsɪʟ*\n\n> Gambar MuseBot-allmenu.jpg telah diganti');
    } catch {
      await ctx.reply('❌ Gagal mengganti gambar, coba lagi.');
    }
  }
};
