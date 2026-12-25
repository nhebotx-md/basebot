'use strict';

const { bytes } = require('./ping-storage');

const lime = '#C6FF43';
const lavender = '#CCA8FF';
const muted = '#A79FB3';
const amber = '#FFCF78';
const red = '#FF8895';

function short(value, limit = 50) {
  const s = Array.from(String(value ?? '—').replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, ''));
  return s.length > limit ? s.slice(0, limit - 1).join('') + '…' : s.join('');
}

function esc(value) {
  return short(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function fit(value, width, base) {
  const units = Array.from(short(value)).reduce(
    (n, c) => n + (/[MW@%]/.test(c) ? 1 : /[ilI1 ., :]/.test(c) ? 0.39 : /[A-Z0-9]/.test(c) ? 0.74 : 0.65),
    0
  );
  return Math.min(base, Math.floor(width / Math.max(1, units)));
}

function number(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function metric(value) {
  return number(value) ?? '—';
}

function span(value, max, width) {
  return value == null || max == null || max <= 0
    ? 0
    : Math.round(width * Math.max(0, Math.min(1, value / max)));
}

function bar(x, y, width, height, value, max, paint) {
  const w = span(value, max, width);
  return w
    ? `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="${height / 2}" fill="${paint}"/>`
    : '';
}

function capacity(info, accent, paint) {
  const percent = number(info?.percent);
  return {
    percent: percent == null ? null : Math.min(100, percent),
    color: percent == null ? muted : percent >= 90 ? amber : accent,
    paint: percent >= 90 ? amber : paint,
    label: percent == null ? '—' : Math.min(100, percent) + '%',
    text: info ? bytes(info.used) + ' / ' + bytes(info.total) : 'Tidak tersedia'
  };
}

function renderPingSvg(d) {
  const name = short(d.name, 22);
  const uptime = short(d.uptime, 31);
  const connected = d.state === 'open' || d.state === 'connected';
  const status = connected ? 'Terhubung' : d.state === 'unknown' ? 'Tak diketahui' : 'Terputus';
  const statusColor = connected ? lime : amber;
  const ping = number(d.ping);
  const latencyText = ping == null ? 'Tanpa data' : String(ping);
  const latencyMax = Math.max(200, Math.ceil((ping ?? 0) / 200) * 200);
  const latencyColor = ping == null ? muted : ping < 100 ? lime : ping < 250 ? amber : red;
  const latencyPaint = latencyColor === lime ? 'url(#barLime)' : latencyColor;
  const asn = d.asn ? ' · ' + short(d.asn, 15) : '';
  const isp = 'ISP ' + short(d.isp ?? 'Tidak tersedia', Math.max(16, 45 - asn.length)) + asn;
  const cpu = number(d.cpu);
  const cpuText = cpu == null ? '—' : cpu + '%';
  const cpuMax = Math.max(100, Math.ceil((cpu ?? 0) / 100) * 100);
  const coreText = metric(d.cores) + ' inti';
  const rss = number(d.rss) == null ? '—' : d.rss + ' MiB';
  const heap = 'Heap ' + metric(d.heap) + ' / ' + metric(d.heapTotal) + ' MiB';
  const loop = number(d.loop);
  const loopText = loop == null ? '—' : String(loop);
  const loopMax = Math.max(25, Math.ceil((loop ?? 0) / 25) * 25);
  const plugins = d.plugins || {};
  const jobs = d.jobs || {};
  const pluginText = metric(plugins.enabled) + '/' + metric(plugins.total);
  const queueText = String(metric(jobs.queued));
  const database = short(d.database, 16);
  const dbColor = database === 'Siap' ? lime : database === 'Gangguan' ? red : muted;
  const ram = capacity(d.ram, lime, 'url(#barLime)');
  const disk = capacity(d.disk, lavender, 'url(#barLav)');
  const providers = d.providers || [];
  const active = providers.filter(p => p.active).length;
  const providerLabel = active
    ? 'PROVIDER AKTIF'
    : providers.length
      ? 'TERAKHIR DIPAKAI'
      : 'PROVIDER UNDUHAN';
  const providerName = short(
    providers.length ? providers[0].name + (active > 1 ? ' +' + (active - 1) : '') : 'Belum ada aktivitas',
    34
  );
  const adapter = short(d.adapter, 32);
  const platform = short(d.platform, 30);
  const node = 'Node.js ' + short(d.node, 24);

  // Fable 5.2 visual design, adapted to real-time data. The intrinsic 300×332 SVG
  // is rasterized by @napi-rs/image at 4× to 1200×1328.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="332" viewBox="0 0 1200 1328" role="img" aria-label="Kartu status BASEBOT ${esc(name)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#171220"/>
      <stop offset="0.55" stop-color="#100D17"/>
      <stop offset="1" stop-color="#0B0910"/>
    </linearGradient>
    <radialGradient id="glowLime" cx="0.08" cy="0.96" r="0.62">
      <stop offset="0" stop-color="#C6FF43" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#C6FF43" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowLav" cx="0.94" cy="0.02" r="0.58">
      <stop offset="0" stop-color="#CCA8FF" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#CCA8FF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="card" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#1D1827"/>
      <stop offset="1" stop-color="#15111D"/>
    </linearGradient>
    <linearGradient id="cardHi" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#211B2C"/>
      <stop offset="1" stop-color="#15111D"/>
    </linearGradient>
    <linearGradient id="barLime" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#B6F531"/>
      <stop offset="1" stop-color="#D9FF7E"/>
    </linearGradient>
    <linearGradient id="barLav" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#B78EFF"/>
      <stop offset="1" stop-color="#E2CDFF"/>
    </linearGradient>
    <pattern id="dots" width="38" height="38" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="#FFFFFF" opacity="0.05"/>
    </pattern>
  </defs>

  <!-- Background -->
  <rect x="0" y="0" width="1200" height="1328" fill="url(#bg)"/>
  <rect x="0" y="0" width="1200" height="1328" fill="url(#glowLime)"/>
  <rect x="0" y="0" width="1200" height="1328" fill="url(#glowLav)"/>
  <rect x="0" y="0" width="1200" height="1328" fill="url(#dots)"/>

  <!-- Decorative geometry -->
  <circle cx="1040" cy="150" r="140" fill="none" stroke="#CCA8FF" stroke-opacity="0.07" stroke-width="2"/>
  <circle cx="1040" cy="150" r="100" fill="none" stroke="#CCA8FF" stroke-opacity="0.05" stroke-width="2"/>
  <circle cx="120" cy="1225" r="95" fill="none" stroke="#C6FF43" stroke-opacity="0.05" stroke-width="2"/>
  <rect x="56" y="0" width="96" height="6" fill="#C6FF43"/>

  <!-- Header -->
  <circle cx="66" cy="76" r="7" fill="#C6FF43"/>
  <text x="86" y="85" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" letter-spacing="6" fill="#F6F4F9">BASEBOT</text>
  <text x="1144" y="64" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" letter-spacing="2.5" fill="#9A92A8">WAKTU</text>
  <text x="1144" y="98" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="bold" letter-spacing="2" fill="#F6F4F9">${esc(short(d.time, 20))}</text>

  <!-- Title block -->
  <text x="56" y="140" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="4" fill="#C6FF43">STATUS BOT</text>
  <text x="52" y="224" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(name, 740, 88)}" font-weight="bold" letter-spacing="-2" fill="#F7F5FA">${esc(name)}</text>

  <!-- Status pill -->
  <rect x="840" y="152" width="304" height="84" rx="42" fill="${statusColor}" fill-opacity="0.12" stroke="${statusColor}" stroke-opacity="0.55" stroke-width="2"/>
  <circle cx="884" cy="194" r="18" fill="${statusColor}" opacity="0.18"/>
  <circle cx="884" cy="194" r="9" fill="${statusColor}"/>
  <text x="908" y="205" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(status, 208, 30)}" font-weight="bold" fill="${statusColor}">${esc(status)}</text>

  <line x1="56" y1="256" x2="1144" y2="256" stroke="#2B2435" stroke-width="1.5"/>

  <!-- Uptime card -->
  <rect x="56" y="278" width="556" height="190" rx="28" fill="url(#cardHi)" stroke="#2C2537" stroke-width="1.5"/>
  <circle cx="536" cy="384" r="50" fill="none" stroke="#CCA8FF" stroke-opacity="0.16" stroke-width="2"/>
  <circle cx="536" cy="384" r="30" fill="none" stroke="#C6FF43" stroke-opacity="0.14" stroke-width="2"/>
  <rect x="88" y="306" width="6" height="56" rx="3" fill="#C6FF43"/>
  <text x="112" y="324" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" letter-spacing="3" fill="#A79FB3">UPTIME</text>
  <text x="88" y="404" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(uptime, 410, 54)}" font-weight="bold" fill="#F7F5FA">${esc(uptime)}</text>
  <text x="88" y="440" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="19" fill="#9A92A8">sejak proses berjalan</text>

  <!-- Latency card -->
  <rect x="636" y="278" width="508" height="190" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="664" y="316" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" letter-spacing="3" fill="#A79FB3">LATENSI WHATSAPP</text>
  <text x="664" y="384" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(latencyText, 400, 54)}" font-weight="bold" fill="${latencyColor}">${esc(latencyText)}${ping == null ? '' : '<tspan font-size="30" fill="#CCA8FF" dx="8">ms</tspan>'}</text>
  <rect x="664" y="402" width="452" height="9" rx="4.5" fill="#2E2738"/>
  ${bar(664, 402, 452, 9, ping, latencyMax, latencyPaint)}
  ${ping == null ? '' : `<circle cx="${664 + span(ping, latencyMax, 452)}" cy="406.5" r="9" fill="#F7F5FA" stroke="${latencyColor}" stroke-width="3"/>`}
  <text x="664" y="434" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="15" fill="#7C7489">0</text>
  <text x="890" y="434" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="15" fill="#7C7489">${latencyMax / 2}</text>
  <text x="1116" y="434" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="15" fill="#7C7489">${latencyMax} ms</text>
  <text x="664" y="458" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(isp, 452, 18)}" fill="#CCA8FF">${esc(isp)}</text>

  <!-- CPU card -->
  <rect x="56" y="484" width="349" height="196" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="84" y="522" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">CPU PROSES</text>
  <text x="84" y="596" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(cpuText, 188, 52)}" font-weight="bold" fill="#F7F5FA">${esc(cpuText)}</text>
  <text x="377" y="594" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(coreText, 100, 24)}" fill="#CCA8FF">${esc(coreText)}</text>
  <rect x="84" y="630" width="293" height="10" rx="5" fill="#2E2738"/>
  ${bar(84, 630, 293, 10, cpu, cpuMax, 'url(#barLime)')}
  <text x="84" y="666" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" fill="#7C7489">0</text>
  <text x="377" y="666" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" fill="#7C7489">${cpuMax}%</text>

  <!-- Bot RAM card -->
  <rect x="425" y="484" width="349" height="196" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="453" y="522" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">RAM BOT · RSS</text>
  <text x="453" y="596" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(rss, 293, 52)}" font-weight="bold" fill="#F7F5FA">${esc(rss)}</text>
  <text x="453" y="634" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(heap, 293, 19)}" fill="#CCA8FF">${esc(heap)}</text>
  <rect x="453" y="646" width="293" height="9" rx="4.5" fill="#2E2738"/>
  ${bar(453, 646, 293, 9, number(d.heap), number(d.heapTotal), 'url(#barLav)')}

  <!-- Event loop card -->
  <rect x="794" y="484" width="349" height="196" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="822" y="522" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">EVENT LOOP · P95</text>
  <text x="822" y="596" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(loopText, 225, 52)}" font-weight="bold" fill="#F7F5FA">${esc(loopText)}${loop == null ? '' : '<tspan font-size="28" fill="#CCA8FF" dx="8">ms</tspan>'}</text>
  <rect x="822" y="630" width="293" height="10" rx="5" fill="#2E2738"/>
  ${bar(822, 630, 293, 10, loop, loopMax, 'url(#barLime)')}
  <text x="822" y="666" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" fill="#7C7489">0</text>
  <text x="1115" y="666" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" fill="#7C7489">${loopMax} ms</text>

  <!-- Plugin card -->
  <rect x="56" y="696" width="349" height="166" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="84" y="734" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">PLUGIN AKTIF</text>
  <text x="84" y="798" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(pluginText, 293, 50)}" font-weight="bold" fill="#C6FF43">${esc(pluginText)}</text>
  <rect x="84" y="816" width="293" height="10" rx="5" fill="#2E2738"/>
  ${bar(84, 816, 293, 10, number(plugins.enabled), number(plugins.total), 'url(#barLime)')}
  <text x="84" y="848" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="20" fill="#9A92A8">${esc(metric(plugins.commands))} perintah</text>

  <!-- Queue card -->
  <rect x="425" y="696" width="349" height="166" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="453" y="734" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">ANTREAN</text>
  <text x="453" y="806" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(queueText, 293, 64)}" font-weight="bold" fill="#C6FF43">${esc(queueText)}</text>
  <text x="453" y="848" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="20" fill="#9A92A8">${esc(metric(jobs.active))} tugas aktif</text>

  <!-- Database card -->
  <rect x="794" y="696" width="349" height="166" rx="28" fill="url(#card)" stroke="${dbColor}" stroke-opacity="0.28" stroke-width="1.5"/>
  <text x="822" y="734" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">DATABASE</text>
  <text x="822" y="800" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(database, 290, 52)}" font-weight="bold" fill="${dbColor}">${esc(database)}</text>
  <text x="822" y="848" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="20" fill="#9A92A8">${esc(metric(d.retries))} koneksi ulang</text>
  <circle cx="1102" cy="722" r="18" fill="${dbColor}" fill-opacity="0.12" stroke="${dbColor}" stroke-opacity="0.55" stroke-width="2"/>
  ${database === 'Siap' ? '<path d="M1093 722 l6 6 l12 -12" fill="none" stroke="#C6FF43" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' : `<path d="M1102 712v13m0 6v1" stroke="${dbColor}" stroke-width="3.5" stroke-linecap="round"/>`}

  <!-- System RAM card -->
  <rect x="56" y="878" width="1088" height="132" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="84" y="914" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">RAM SISTEM</text>
  <text x="84" y="962" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(ram.text, 515, 36)}" font-weight="bold" fill="#F7F5FA">${esc(ram.text)}</text>
  <text x="84" y="994" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="19" fill="#9A92A8">tersedia <tspan fill="#CCA8FF">${esc(bytes(d.ram?.available))}</tspan></text>
  <text x="1116" y="958" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="42" font-weight="bold" fill="${ram.color}">${esc(ram.label)}</text>
  <rect x="620" y="974" width="496" height="12" rx="6" fill="#2E2738"/>
  ${bar(620, 974, 496, 12, ram.percent, 100, ram.paint)}

  <!-- Disk card -->
  <rect x="56" y="1026" width="1088" height="132" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <text x="84" y="1062" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="bold" letter-spacing="2.5" fill="#A79FB3">DISK SISTEM</text>
  <text x="84" y="1110" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(disk.text, 515, 36)}" font-weight="bold" fill="#F7F5FA">${esc(disk.text)}</text>
  <text x="84" y="1142" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="19" fill="#9A92A8">folder bot <tspan fill="#CCA8FF">${esc(short(d.folderText, 38))}</tspan></text>
  <text x="1116" y="1106" text-anchor="end" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="42" font-weight="bold" fill="${disk.color}">${esc(disk.label)}</text>
  <rect x="620" y="1122" width="496" height="12" rx="6" fill="#2E2738"/>
  ${bar(620, 1122, 496, 12, disk.percent, 100, disk.paint)}

  <!-- Footer meta -->
  <rect x="56" y="1174" width="1088" height="124" rx="28" fill="url(#card)" stroke="#2C2537" stroke-width="1.5"/>
  <line x1="448" y1="1200" x2="448" y2="1272" stroke="#2B2435" stroke-width="1.5"/>
  <line x1="800" y1="1200" x2="800" y2="1272" stroke="#2B2435" stroke-width="1.5"/>

  <text x="88" y="1208" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" letter-spacing="2.5" fill="#9A92A8">${providerLabel}</text>
  <text x="88" y="1250" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(providerName, 335, 24)}" font-weight="bold" fill="#F7F5FA">${esc(providerName)}</text>

  <text x="476" y="1208" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" letter-spacing="2.5" fill="#9A92A8">ADAPTER</text>
  <text x="476" y="1250" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(adapter, 300, 24)}" font-weight="bold" fill="#F7F5FA">${esc(adapter)}</text>

  <text x="828" y="1208" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" letter-spacing="2.5" fill="#9A92A8">PLATFORM</text>
  <text x="828" y="1240" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(platform, 285, 22)}" font-weight="bold" fill="#F7F5FA">${esc(platform)}</text>
  <text x="828" y="1270" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fit(node, 285, 20)}" fill="#CCA8FF">${esc(node)}</text>
</svg>`;
}

module.exports = { renderPingSvg };
