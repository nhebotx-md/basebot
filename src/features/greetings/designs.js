'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DESIGNS = Object.freeze({
  astra1: 'Velocity Press',
  astra2: 'Quiet Archipelago',
  astra3: 'Petal Club Letterpress',
  fable1: 'Citrus Bloom',
  fable2: 'Lavender Halo',
  fable3: 'Ticket Grid',
  carbon1: 'Swiss Editorial Pass',
  carbon2: 'Botanical Solarpunk',
  carbon3: 'Modular Synth Console'
});

const templates = Object.fromEntries(
  Object.keys(DESIGNS).map(key => [
    key,
    fs.readFileSync(path.join(__dirname, 'designs', key + '.svg'), 'utf8')
  ])
);

const escape = value =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function renderDesign(theme, data, count, ordinal) {
  const initial =
    Array.from(data.name)
      .filter(c => /\p{L}/u.test(c))
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?';
  const values = {
    Y: data.join ? '0' : '480',
    INITIAL: initial,
    NAME: data.display,
    GREETING: data.title + ', ' + data.display,
    GROUP: data.subject,
    COUNT: Number.isSafeInteger(count) && count >= 0 ? count + ' anggota' : 'Jumlah belum diketahui',
    NUMBER: Number.isSafeInteger(count) && count >= 0 ? String(count) : '—',
    ORDINAL:
      Number.isSafeInteger(ordinal) && ordinal > 0 ? 'Urutan tercatat #' + ordinal : 'Urutan belum tercatat'
  };
  return templates[theme].replace(/\{\{([^}]+)\}\}/g, (_, token) => {
    const [type, field, size, width, radius] = token.split(':');
    if (type === 'PHOTO') {
      if (!Buffer.isBuffer(data.photo) || !data.photo.length) return '';
      const [x, y, r] = [Number(size), Number(width), Number(radius)];
      return `<defs><clipPath id="member-photo-${field}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath></defs><image x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#member-photo-${field})" xlink:href="data:image/jpeg;base64,${data.photo.toString('base64')}"/>`;
    }
    if (type === 'FIT') {
      const units = Array.from(values[field]).reduce(
        (n, c) => n + (/[WM@%]|[^\x00-\xff]/.test(c) ? 1.1 : /[ iltI.]/.test(c) ? 0.4 : 0.77),
        0
      );
      return String(Math.max(10, Math.min(Number(size), Math.floor(Number(width) / Math.max(1, units)))));
    }
    if (!Object.hasOwn(values, token)) throw new Error('Token desain tidak dikenal: ' + token);
    return escape(values[token]);
  });
}

module.exports = { DESIGNS, renderDesign };
