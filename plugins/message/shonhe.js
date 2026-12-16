'use strict';

module.exports = {
  name: 'shonhe',
  commands: ['shonhe'],
  category: 'message',
  permissions: { privateOnly: true },
  description: 'Uji menu Shonhe lewat socket Basebot yang sudah terhubung.',
  usage: '.shonhe tombol|list|select|teks',
  async execute(ctx) {
    const [mode, arg, extra] = String(ctx.text || '')
      .trim()
      .split(/\s+/);
    if (!['tombol', 'list', 'select', 'teks'].includes(mode) || extra || (arg && arg !== 'ok')) {
      return ctx.reply('Pakai ' + ctx.prefix + 'shonhe tombol, list, select, atau teks.');
    }
    if (arg === 'ok') return ctx.reply('Pilihan diterima: ' + mode + '.');
    if (mode === 'teks') return ctx.reply('Kontrol: teks biasa Basebot tampil.');
    const id = ctx.prefix + 'shonhe ' + mode + ' ok';
    const text = 'Shonhe Baileys ' + (ctx.client.whatsappAdapter?.version || '') + ' • ' + mode;
    const button = { text: 'Konfirmasi tes', id };
    const sections = [{ title: 'Uji Shonhe', rows: [{ title: button.text, id }] }];
    const content =
      mode === 'tombol'
        ? { text, buttons: [button] }
        : mode === 'list'
          ? { text, title: 'Daftar uji', buttonText: 'Buka daftar', sections }
          : { text, nativeFlow: [{ text: 'Pilih opsi', sections }] };
    await ctx.client.sendMessage(ctx.chat, content, { quoted: ctx.m.raw });
  }
};
