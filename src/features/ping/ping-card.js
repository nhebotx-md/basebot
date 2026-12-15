'use strict';

const { bytes } = require('./ping-storage');

const white = '#f1f6ff';
const muted = '#a4b8cf';
const mint = '#50efcb';
const purple = '#bfa4ff';
const amber = '#ffce79';

function text(x, y, value, size, fill = white, weight = 700, anchor = 'start', limit = 50) {
  const chars = Array.from(String(value ?? '—').replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, ''));
  const str = chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
  const safe = str.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${safe}</text>`;
}

function box(x, y, w, h) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="#112137" stroke="#233752" stroke-width="2"/>`;
}

function gauge(ms) {
  const color = ms == null ? muted : ms < 100 ? mint : ms < 250 ? amber : '#ff8895';
  const ticks = Array.from({ length: 51 }, (_, i) => {
    const lit = ms != null && i <= Math.min(50, ms / 10);
    return `<path d="M0 -147v23" transform="rotate(${-125 + i * 5})" stroke="${lit ? color : '#31465f'}" stroke-width="7" stroke-linecap="round"/>`;
  }).join('');
  return `<g transform="translate(248 351)">${ticks}
    ${text(0, 15, ms == null ? '—' : ms, ms > 999 ? 67 : 84, color, 700, 'middle')}
    ${text(0, 65, ms == null ? 'Tanpa data' : 'ms', 32, muted, 400, 'middle')}
    ${text(-125, 132, '0', 25, muted, 400, 'middle')}
    ${text(125, 132, '500+', 25, muted, 400, 'middle')}</g>`;
}

function meter(x, title, info, footer) {
  const color = info?.percent >= 90 ? amber : mint;
  const percent = info ? info.percent + '%' : '—';
  const value = info ? bytes(info.used) + ' / ' + bytes(info.total) : 'Tidak tersedia';
  const width = info ? Math.round((488 * info.percent) / 100) : 0;
  return (
    box(x, 939, 546, 223) +
    text(x + 28, 986, title, 29, muted) +
    text(x + 517, 986, percent, 31, color, 700, 'end') +
    text(x + 28, 1041, value, value.length > 22 ? 30 : 36) +
    `<rect x="${x + 28}" y="1065" width="488" height="13" rx="6" fill="#334b68"/>` +
    (width ? `<rect x="${x + 28}" y="1065" width="${width}" height="13" rx="6" fill="${color}"/>` : '') +
    text(x + 28, 1131, footer, 26, muted, 400)
  );
}

function renderPingSvg(d) {
  const connected = d.state === 'open' || d.state === 'connected';
  const status = connected ? 'Terhubung' : d.state === 'unknown' ? 'Tak diketahui' : 'Belum terhubung';
  const provider = d.providers[0];
  const active = d.providers.filter(p => p.active).length;
  const providerLabel = active ? 'PROVIDER AKTIF' : provider ? 'TERAKHIR DIPAKAI' : 'PROVIDER UNDUHAN';
  const providerName = provider
    ? provider.name + (active > 1 ? ' +' + (active - 1) : '')
    : 'Belum ada aktivitas';
  const stats = [
    ['CPU proses', d.cpu + '%', (d.cores ?? '—') + ' inti tersedia'],
    ['RAM bot (RSS)', d.rss + ' MiB', 'Heap ' + d.heap + '/' + d.heapTotal + ' MiB'],
    ['Event loop', d.loop == null ? '—' : d.loop + ' ms', 'Persentil 95'],
    [
      'Plugin aktif',
      (d.plugins.enabled ?? '—') + ' / ' + (d.plugins.total ?? '—'),
      (d.plugins.commands ?? '—') + ' perintah'
    ],
    ['Antrean', String(d.jobs.queued ?? '—'), (d.jobs.active ?? '—') + ' tugas aktif'],
    ['Database', d.database, (d.retries ?? '—') + ' koneksi ulang']
  ];
  const cards = stats
    .map(([title, value, sub], i) => {
      const x = 42 + (i % 3) * 380;
      const y = 565 + Math.floor(i / 3) * 186;
      return (
        box(x, y, 356, 164) +
        text(x + 26, y + 43, title, 28, muted, 400) +
        text(x + 26, y + 98, value, value.length > 10 ? 32 : 42) +
        text(x + 26, y + 138, sub, 25, muted, 400)
      );
    })
    .join('');
  const networkSize = Math.min(42, Math.floor(570 / Math.max(1, Math.min(d.isp.length, 28) * 0.75)));
  // @napi-rs/image renders SVG at 4x intrinsic dimensions.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="332" viewBox="0 0 1200 1328" font-family="DejaVu Sans, Arial, sans-serif">
    <rect width="1200" height="1328" fill="#081525"/>
    <path d="M46 70h18l12 -26 21 52 12 -26h22" fill="none" stroke="${mint}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>
    ${text(155, 84, d.name, 44, white, 700, 'start', 19)}
    ${text(1154, 79, d.time, 31, muted, 400, 'end')}
    ${box(42, 130, 1116, 408)}
    ${gauge(d.ping)}
    ${text(248, 171, 'PING WHATSAPP', 26, white, 700, 'middle')}
    <path d="M454 177V490" stroke="#304761" stroke-width="2"/>
    <circle cx="515" cy="203" r="10" fill="${connected ? mint : amber}"/>
    ${text(542, 214, status, 32, connected ? mint : amber)}
    ${text(504, 291, 'JARINGAN KELUAR', 25, muted)}
    ${text(504, 348, d.isp, networkSize, white, 700, 'start', 28)}
    ${text(504, 391, d.asn || 'ASN tidak tersedia', 29, purple)}
    ${text(504, 481, 'Uptime  ·  ' + d.uptime, 32, white, 400)}
    ${cards}
    ${meter(42, 'RAM SISTEM', d.ram, 'Tersedia  ·  ' + bytes(d.ram?.available))}
    ${meter(612, 'DISK SISTEM', d.disk, 'Folder bot  ·  ' + d.folderText)}
    <rect x="42" y="1186"  width="1116" height="116" rx="25" fill="#201f40"/>
    ${text(70, 1234, providerLabel, 25, purple)}
    ${text(70, 1276, providerName, 31, white, 700, 'start', 30)}
    ${text(1123, 1236, 'ADAPTER WHATSAPP', 24, purple, 700, 'end')}
    ${text(1123, 1275, d.adapter, 29, white, 700, 'end')}
  </svg>`;
}

module.exports = { renderPingSvg };
