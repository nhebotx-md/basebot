'use strict';

const { levelForExp } = require('../../core/database/user.service');

const TIERS = [
  [50, 'Legenda'],
  [30, 'Master'],
  [20, 'Elite'],
  [10, 'Ahli'],
  [5, 'Penjelajah'],
  [1, 'Pemula']
];
const THEMES = ['orbit', 'senja', 'arcade'];

function progress(profile) {
  const xp = Math.max(0, Number(profile.exp) || 0);
  const level = levelForExp(xp);
  const current = xp - 100 * (level - 1) ** 2;
  const next = 100 * level ** 2;
  return {
    level,
    xp,
    current,
    required: next - xp + current,
    remaining: next - xp,
    tier: TIERS.find(([min]) => level >= min)[1],
    points: Number(profile.points) || 0
  };
}

function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function text(x, y, size, value, color = '#ffffff', anchor = 'start', weight = 700) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeXml(value)}</text>`;
}

function gradient(a, b) {
  return `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="1200" height="460" fill="url(#sky)"/>`;
}

function stars() {
  return Array.from(
    { length: 86 },
    (_, i) =>
      `<circle cx="${(i * 457) % 1200}" cy="${(i * i * 73) % 450}" r="${i % 7 === 0 ? 2.8 : 1.3}" fill="#fff" opacity=".45"/>`
  ).join('');
}

function orbit() {
  const ticks = Array.from(
    { length: 60 },
    (_, i) =>
      `<path transform="rotate(${i * 6} 215 230)" d="M215 66v${i % 5 ? 6 : 14}" stroke="#69e8ff" stroke-width="3"/>`
  ).join('');
  return (
    gradient('#0b102d', '#122851') +
    stars() +
    `
    <defs><radialGradient id="halo"><stop stop-color="#1edde3"/><stop offset="1" stop-color="#188cae" stop-opacity="0"/></radialGradient></defs>
    <circle cx="215" cy="230" r="310" fill="url(#halo)"/>
    <g fill="none" stroke="#62e6ff">
      <circle cx="215" cy="230" r="185" opacity=".23"/>
      <ellipse cx="215" cy="230" rx="241" ry="86" transform="rotate(-41 215 230)" opacity=".55" stroke-width="2"/>
      <path d="M0 112L83 29H390 M1200 370l-70 70H875" opacity=".45" stroke-width="3"/>
      ${ticks}
    </g>
    <circle cx="356" cy="110" r="9" fill="#a2fbff"/>
    <path fill="#62e6ff" d="M1040 40h38l-22 22h-38zM1088 40h38l-22 22h-38zM1136 40h38l-22 22h-38z"/>`
  );
}

function senja() {
  const trees = Array.from(
    { length: 48 },
    (_, i) =>
      `<path transform="translate(${i * 26} 460) scale(${0.45 + ((i * 7) % 11) / 11})" d="M-26 0L-9 -24h-9L0 -62l18 38H9L26 0" fill="#301c3c"/>`
  ).join('');
  return (
    gradient('#ffbb79', '#ff726d') +
    `
    <circle cx="960" cy="177" r="157" fill="#ffe3a2" opacity=".48"/>
    <circle cx="960" cy="177" r="133" fill="#fff1bd"/>
    <path fill="#de6257" d="M0 346L310 295 461 328 717 198 825 254 960 206 1040 225 1200 124V460H0Z"/>
    <path fill="#90334b" d="M0 273L230 324 480 283 720 326 933 256 1000 280 1200 211V460H0Z"/>
    <path fill="#502341" d="M0 326L174 282 352 306 555 264 862 329 1200 270V460H0Z"/>
    <path fill="none" stroke="#4a2340" stroke-linecap="round" stroke-width="5" d="M746 67q17 0 26 12q8 -14 25 -16 M817 106q12 0 18 8q4 -9 17 -12 M1122 60q12 0 18 8q4 -9 17 -12"/>
    ${trees}`
  );
}

function arcade() {
  let grid = '';
  for (let x = -1800; x < 3100; x += 160) grid += `M600 258L${x} 460`;
  for (const y of [287, 299, 317, 341, 373, 416]) grid += `M0 ${y}H1200`;
  const buildings = Array.from(
    { length: 34 },
    (_, i) => `<rect x="${i * 36}" y="${245 - ((i * 31) % 84)}" width="34" height="125" fill="#21114b"/>`
  ).join('');
  return (
    gradient('#240c4a', '#ac30b3') +
    stars() +
    `
    <circle cx="1032" cy="170" r="132" fill="#ff689c"/>
    <path stroke="#752275" stroke-width="8" d="M894 126h276M894 152h276M894 178h276M894 204h276"/>
    ${buildings}
    <rect y="280" width="1200" height="180" fill="#170e39"/>
    <path d="${grid}" stroke="#8839bc" stroke-width="2" fill="none"/>
    <path fill="#fff068" d="M44 34h16v16h16v16H60v16H44V66H28V50h16zM1140 370h16v16h16v16h-16v16h-16v-16h-16v-16h16z"/>
    <rect x="72" y="87" width="286" height="286" rx="42" transform="rotate(45 215 230)" stroke="#fd70dd" stroke-width="8" fill="#23144c"/>`
  );
}

function renderLevelSvg(profile, photo, event = null) {
  const { level, tier, current, required, points } = progress(profile);
  const theme = THEMES.includes(profile.levelTheme) ? profile.levelTheme : 'orbit';
  const warm = theme === 'senja';
  const pixel = theme === 'arcade';
  const accent = warm ? '#ffe8a8' : pixel ? '#fff068' : '#77f8ec';
  const ink = warm ? '#431d36' : '#ffffff';
  const name = Array.from(
    String(profile.name || 'Pengguna')
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .trim()
  );
  const label = name.length > 16 ? name.slice(0, 15).join('') + '…' : name.join('');
  const xp = `${current} / ${required} XP`;
  const bar = Math.round((680 * current) / required);
  const avatar = photo?.length
    ? `<image x="81" y="96" width="268" height="268" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/jpeg;base64,${photo.toString('base64')}"/>`
    : text(215, 265, 102, (name[0] || '?').toUpperCase(), accent, 'middle');
  const title = event ? `NAIK LEVEL   /   ${event.from} → ${level}` : 'PROFIL LEVEL';
  const score = event ? `+${event.bonus} POIN BONUS` : `${points} POIN`;
  // Transformer.fromSvg renders at 4x the intrinsic dimensions.
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300" height="115" viewBox="0 0 1200 460" font-family="DejaVu Sans, Arial, sans-serif">
    <defs><clipPath id="face"><circle cx="215" cy="230" r="134"/></clipPath></defs>
    ${warm ? senja() : pixel ? arcade() : orbit()}
    <circle cx="215" cy="230" r="141" fill="#191b3e" stroke="${accent}" stroke-width="7"/>
    ${avatar}
    ${text(432, 79, 30, title, warm ? ink : accent)}
    ${text(430, 164, Math.min(71, Math.floor(460 / Math.max(label.length, 1))), label, ink)}
    ${text(432, 227, 35, tier, ink)}
    ${pixel ? '<rect x="920" y="108" width="235" height="138" fill="#321450" stroke="#ff88df" stroke-width="4"/>' : ''}
    ${text(1130, 219, level > 999 ? 52 : level > 99 ? 86 : 116, String(level).padStart(2, '0'), pixel ? '#fffbd9' : warm ? '#321738' : accent, 'end')}
    <rect x="408" y="274" width="750" height="138" rx="${pixel ? 4 : 23}" fill="${warm ? '#381e38' : '#0b1028'}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
    ${text(443, 331, 29, xp)}
    ${text(1123, 331, 29, score, accent, 'end')}
    <rect x="443" y="359" width="680" height="18" rx="${pixel ? 0 : 9}" fill="#44405e"/>
    ${bar ? `<rect x="443" y="359" width="${bar}" height="18" rx="${pixel ? 0 : 9}" fill="${accent}"/>` : ''}
  </svg>`;
}

module.exports = { renderLevelSvg, progress, THEMES, TIERS };
