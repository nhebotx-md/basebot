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
    const { attachItsliaaaMenus } = await import('shonhe-baileys');
    const id = ctx.prefix + 'shonhe ' + mode + ' ok';
    const sections = [{ title: 'Uji Shonhe', rows: [{ title: 'Konfirmasi tes', id }] }];
    const menu = { text: 'Shonhe beta.2 • ' + mode };
    if (mode === 'tombol') menu.buttons = [{ text: 'Konfirmasi tes', id }];
    else if (mode === 'list') Object.assign(menu, { buttonText: 'Buka daftar', sections });
    else menu.single_select = { title: 'Pilih opsi', sections };
    await attachItsliaaaMenus(ctx.client).send(ctx.chat, menu, { mode: 'native', quoted: ctx.m.raw });
  }
};
