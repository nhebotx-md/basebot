'use strict';

const { DESIGNS, renderDesign } = require('./designs');
const THEMES = Object.freeze(['orbit', 'senja', 'tiket', ...Object.keys(DESIGNS)]);

function clean(value, limit) {
  const chars = Array.from(
    String(value || '')
      .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, '')
      .trim()
  );
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
}

function label(x, y, value, size, color, width = 0, anchor = 'start', weight = 700) {
  // Approximate glyph widths conservatively for long names and CJK characters.
  const units = Array.from(value).reduce(
    (n, c) => n + (/[WM@%]|[^\x00-\xff]/.test(c) ? 1.1 : /[ iltI.]/.test(c) ? 0.4 : 0.8),
    0
  );
  const fontSize = width ? Math.min(size, Math.floor(width / Math.max(1, units))) : size;
  const safe = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${fontSize}" font-weight="${weight}" fill="${color}">${safe}</text>`;
}

function portrait(data, x, y, r, color, bg) {
  const { photo, name } = data;
  const initial = Array.from(name)[0];
  const content = photo?.length
    ? `<image x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#face)" xlink:href="data:image/jpeg;base64,${photo.toString('base64')}"/>`
    : initial && /\p{L}/u.test(initial)
      ? label(0, r * 0.38, initial.toUpperCase(), r * 1.08, color, r * 1.6, 'middle')
      : `<circle cy="${-r * 0.26}" r="${r * 0.32}" fill="${color}"/><path d="M${-r * 0.6} ${r * 0.55}a${r * 0.6} ${r * 0.5} 0 0 1 ${r * 1.2} 0Z" fill="${color}"/>`;
  return `<g transform="translate(${x} ${y})"><defs><clipPath id="face"><circle r="${r}"/></clipPath></defs>
    <circle r="${r + 7}" fill="${bg}" stroke="${color}" stroke-width="6"/>${content}</g>`;
}

function sky(top, bottom) {
  return `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
    <rect width="1200" height="480" fill="url(#sky)"/>`;
}

function stars() {
  return Array.from(
    { length: 96 },
    (_, i) =>
      `<circle cx="${(i * 457) % 1200}" cy="${(i * i * 73) % 480}" r="${i % 9 ? 1.4 : 2.7}" fill="#ffffff" opacity=".55"/>`
  ).join('');
}

function orbit(data) {
  const { join, title, display, subject, members } = data;
  const accent = join ? '#73ffdc' : '#ffbcf0';
  const glow = join ? '#2367de' : '#a336d4';
  return (
    sky('#070c26', '#151347') +
    stars() +
    `
    <defs>
      <radialGradient id="nebula"><stop stop-color="${glow}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="rim" x2="0" y2="1"><stop stop-color="${accent}"/><stop offset=".08" stop-color="${glow}"/><stop offset=".45" stop-color="#110f3f"/></linearGradient>
    </defs>
    <circle cx="943" cy="205" r="415" fill="url(#nebula)"/>
    <ellipse cx="968" cy="708" rx="885" ry="321" fill="url(#rim)" transform="rotate(-9 968 708)"/>
    <g transform="rotate(-32 927 231)" fill="none" stroke="${accent}">
      <ellipse cx="927" cy="231" rx="295" ry="114" stroke-width="3"/>
      <ellipse cx="927" cy="231" rx="332" ry="145" opacity=".4" stroke-width="2"/>
      <circle cx="632" cy="231" r="9" fill="${accent}"/>
      <circle cx="927" cy="231" r="179" stroke-dasharray="3 12" stroke-width="7"/>
    </g>
    ${portrait(data, 927, 231, 150, accent, '#121d46')}
    <path d="M63 66h28m-14 -14v28" stroke="${accent}" stroke-width="6" transform="rotate(45 77 66)"/>
    ${label(112, 77, subject, 34, accent, 555)}
    ${label(58, 194, title, 76, '#fff', 640)}
    ${label(62, 279, display, 60, accent, 605)}
    <path d="M65 333H534" stroke="#ffffff" opacity=".35" stroke-width="2"/>
    ${label(65, 400, members, 31, '#e1e6ff', 525, 'start', 400)}`
  );
}

function senja(data) {
  const { join, title, display, subject, members } = data;
  const light = join ? '#fff1bd' : '#ffdfbb';
  const trees = Array.from(
    { length: 30 },
    (_, i) =>
      `<path transform="translate(${i * 42} 480) scale(${0.48 + ((i * 7) % 11) / 9})" d="M-32 0L-13 -24h-11L-9 -48h-8L0 -89l17 41H9l15 24H13L32 0" fill="#211932"/>`
  ).join('');
  return (
    sky(join ? '#ffb786' : '#554593', join ? '#ff7195' : '#fa8d7a') +
    (join ? '' : stars()) +
    `
    <circle cx="245" cy="227" r="204" fill="${light}" opacity=".23"/>
    <circle cx="245" cy="227" r="176" fill="${light}"/>
    <path d="M0 181L135 234 370 167 510 261 714 171 856 212 1080 140 1200 182V480H0Z" fill="${join ? '#d35d66' : '#8d527d'}"/>
    <path d="M0 203L270 316 535 215 640 260 735 215 844 251 1200 181V480H0Z" fill="#813855"/>
    <path d="M0 305L149 333 396 266 759 271 1200 212V480H0Z" fill="#482341"/>
    <path d="M0 346Q152 395 405 300T1200 285V480H0Z" fill="#301f3c"/>
    ${trees}
    <g stroke="${join ? '#451a36' : light}" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M53 91q21 -5 33 10q7 -19 30 -21 M116 49q14 0 22 9q5 -12 21 -12 M392 75q16 0 24 12q10 -18 25 -15"/>
    </g>
    ${portrait(data, 245, 227, 144, '#fff5de', '#842f50')}
    ${label(493, 95, title, 70, join ? '#411733' : '#fff5de', 666)}
    ${label(497, 154, subject, 34, join ? '#411733' : '#fff5de', 645)}
    ${label(495, 329, display, 62, '#fff8ee', 645)}
    ${label(498, 394, members, 32, light, 610, 'start', 400)}`
  );
}

function tiket(data) {
  const { join, display, subject, members } = data;
  const ink = join ? '#123e40' : '#422343';
  const accent = join ? '#beef89' : '#ff9578';
  const barcode = Array.from(
    { length: 39 },
    (_, i) => `<rect x="${946 + i * 5}" y="297" width="${((i * 7) % 4) + 1}" height="70" fill="${ink}"/>`
  ).join('');
  return `<rect width="1200" height="480" fill="${ink}"/>
    <rect x="28" y="28" width="1144" height="424" rx="38" fill="#fff6df"/>
    <path d="M906 28h228q38 0 38 38v348q0 38 -38 38H906Z" fill="${accent}"/>
    <path stroke="${ink}" stroke-width="4" stroke-dasharray="10 10" d="M906 44V436"/>
    <circle cx="906" cy="28" r="22" fill="${ink}"/><circle cx="906" cy="452" r="22" fill="${ink}"/>
    ${portrait(data, 204, 240, 125, ink, accent)}
    ${label(380, 121, subject, 33, ink, 480)}
    <path d="M380 151H850" stroke="${ink}" stroke-width="2"/>
    ${label(376, 242, join ? 'WELCOME' : 'GOODBYE', 80, ink, 484)}
    ${label(380, 313, display, 49, ink, 485)}
    ${label(380, 391, members, 30, ink, 460, 'start', 400)}
    <g transform="translate(1039 142) rotate(${join ? 24 : -28})" fill="${ink}">
      <path d="M-83 9l2 -13 29 4 33 -8 -34 -60 18 -3 59 53 43 -8q43 -4 14 17L-2 17l-54 8Z"/>
    </g>
    ${label(1039, 257, join ? 'MASUK' : 'KELUAR', 34, ink, 200, 'middle')}
    ${barcode}`;
}

function renderMemberSvg({ kind, theme, name, subject, count, photo, ordinal }) {
  const join = kind === 'welcome';
  const data = {
    join,
    photo,
    name: clean(name, 20),
    subject: clean(subject, 28) || 'Grup WhatsApp',
    title: join ? 'Selamat datang' : 'Sampai jumpa',
    members: Number.isInteger(count) && count >= 0 ? count + ' anggota' : 'Komunitas WhatsApp'
  };
  data.display = data.name || (join ? 'Anggota baru' : 'Terima kasih!');
  if (Object.hasOwn(DESIGNS, theme)) return renderDesign(theme, data, count, ordinal);
  const body = theme === 'senja' ? senja(data) : theme === 'tiket' ? tiket(data) : orbit(data);
  // @napi-rs/image 1.16 renders the intrinsic dimensions at 4x.
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300" height="120" viewBox="0 0 1200 480" font-family="DejaVu Sans, Arial, sans-serif">${body}</svg>`;
}

module.exports = { THEMES, renderMemberSvg };
