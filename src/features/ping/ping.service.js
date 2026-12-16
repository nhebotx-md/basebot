'use strict';

const { storageSnapshot, bytes } = require('./ping-storage');
const os = require('node:os');
const { setTimeout: wait } = require('node:timers/promises');
const { fetchPublic } = require('../../core/security/safe-url');

async function bounded(task, ms) {
  let timer;
  try {
    return await Promise.race([
      task(),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(null), ms);
      })
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function whatsappRtt(client, now = () => performance.now()) {
  if (typeof client?.query !== 'function' || client.ws?.isOpen === false) return null;
  const start = now();
  // Same IQ packet as the keepalive in the active Shonhe transport. query assigns a unique id.
  const result = await bounded(
    () =>
      client.query(
        {
          tag: 'iq',
          attrs: { to: '@s.whatsapp.net', type: 'get', xmlns: 'w:p' },
          content: [{ tag: 'ping', attrs: {} }]
        },
        4000
      ),
    4200
  );
  if (result?.attrs?.type !== 'result') return null;
  return Math.max(0, Math.round(now() - start));
}

function createNetworkLookup(fetch = fetchPublic, now = Date.now) {
  let cached;
  let pending;
  return async function network() {
    if (cached && now() - cached.at < 60000) return cached;
    if (!pending) {
      pending = bounded(async () => {
        const response = await fetch('https://ipinfo.io/json', { timeoutMs: 2200, maxBytes: 16384 });
        if (!response.ok) return null;
        const { org } = JSON.parse(response.buffer.toString('utf8'));
        const match = typeof org === 'string' && org.match(/^(AS\d{1,10})\s+([^\r\n]+)$/i);
        if (!match || /\d+\.\d+\.\d+\.\d+|:|@/.test(match[2])) return null;
        const name = match[2]
          .replace(/[^\p{L}\p{N} &.,()'-]/gu, '')
          .trim()
          .slice(0, 80);
        return name ? { name, asn: match[1].toUpperCase() } : null;
      }, 2600).then(value => {
        cached = { ...value, at: now() };
        pending = null;
        return cached;
      });
    }
    return pending;
  };
}

const lookup = createNetworkLookup();

function providerSummary(rows) {
  const providers = rows
    .map(row => ({
      name: String(row.name).slice(0, 42),
      success: row.successes,
      failed: row.failures,
      active: row.inFlight ?? Math.max(0, row.attempts - row.successes - row.failures),
      average: row.averageDurationMs,
      cooldown: Math.ceil(row.cooldownRemainingMs / 1000),
      last: Math.max(Date.parse(row.lastSuccessAt) || 0, Date.parse(row.lastFailureAt) || 0)
    }))
    .sort((a, b) => b.active - a.active || b.last - a.last);
  return providers;
}

function uptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  return (
    (days ? days + ' hari ' : '') +
    hours +
    'j ' +
    (Math.floor(seconds / 60) % 60) +
    'm ' +
    Math.floor(seconds % 60) +
    'dtk'
  );
}

function botCpuSample() {
  const start = performance.now();
  const before = process.cpuUsage();
  return wait(150).then(() => {
    const { user, system } = process.cpuUsage(before);
    return Math.round((user + system) / (performance.now() - start) / 10) / 10;
  });
}

async function collectPing(ctx, network = lookup) {
  const [ping, isp, cpu, storage] = await Promise.all([
    whatsappRtt(ctx.client),
    ctx.config?.pingIsp === false ? { name: 'Dinonaktifkan' } : network(),
    botCpuSample(),
    storageSnapshot()
  ]);
  let report = {};
  try {
    report = ctx.services?.health?.getReport?.() || {};
  } catch {
    /* Partial stats on restricted hosts. */
  }
  const ram = process.memoryUsage();
  const runtime = report.runtime || {};
  const providers = providerSummary(ctx.services?.downloaders?.providerStatus?.() || []);
  const at = new Date();
  let time;
  try {
    time = at.toLocaleTimeString('en-GB', { timeZone: ctx.config?.timezone || 'Asia/Jakarta' });
  } catch {
    time = at.toISOString().slice(11, 19) + ' UTC';
  }
  let cores;
  try {
    cores = os.availableParallelism();
  } catch {
    cores = null;
  }
  return {
    ping,
    time,
    cpu,
    cores,
    providers,
    ...storage,
    name: ctx.config?.botName || 'MUSE-MD',
    isp: isp?.name || 'Tidak tersedia',
    asn: isp?.asn || '',
    age: isp?.asn ? Math.max(0, Math.floor((at.getTime() - isp.at) / 1000)) : null,
    uptime: uptime(runtime.processUptimeSeconds ?? process.uptime()),
    platform: (runtime.platform || process.platform) + ' / ' + (runtime.arch || process.arch),
    node: runtime.node || process.version,
    adapter: ctx.client?.whatsappAdapter
      ? ctx.client.whatsappAdapter.label + ' ' + ctx.client.whatsappAdapter.version
      : 'Adapter tidak diketahui',
    state: report.whatsapp?.state ?? (ping != null ? 'open' : 'unknown'),
    retries: report.whatsapp?.reconnectAttempts,
    rss: Math.round(ram.rss / 1048576),
    heap: Math.round(ram.heapUsed / 1048576),
    heapTotal: Math.round(ram.heapTotal / 1048576),
    external: bytes(ram.external),
    loop: report.eventLoopDelay?.p95Ms,
    database: report.database?.ready == null ? '—' : report.database.ready ? 'Siap' : 'Gangguan',
    jobs: report.jobs || {},
    plugins: report.plugins || {}
  };
}

function pingCaption(d, full = false) {
  const active = d.providers.filter(p => p.active);
  const last = d.providers.find(p => p.last);
  const lines = [
    `*${d.name} · Ping WhatsApp*  ${d.ping == null ? 'Tidak terukur' : d.ping + ' ms'}`,
    `Jaringan keluar · ${d.isp}${d.asn ? ' (' + d.asn + ') · ' + d.age + ' dtk lalu' : ''}`,
    `${d.adapter} · ${d.platform} · Node.js ${d.node}`,
    `Koneksi ulang · ${d.retries ?? '—'}   |   Database · ${d.database}`,
    `Tugas · ${d.jobs.active ?? '—'} aktif, ${d.jobs.queued ?? '—'} antre, ${d.jobs.completed ?? '—'} selesai, ${d.jobs.failed ?? '—'} gagal`
  ];
  const capacity = info =>
    info
      ? `${bytes(info.used)} / ${bytes(info.total)} · tersedia ${bytes(info.available)}`
      : 'Tidak tersedia';
  lines.push(
    '',
    '*Memori dan penyimpanan*',
    `RAM proses · ${d.rss} MiB RSS · eksternal ${d.external}`,
    'RAM sistem · ' + capacity(d.ram),
    'Disk sistem · ' + capacity(d.disk),
    'Folder bot · ' + d.folderText
  );
  if (full)
    lines.push(
      `WhatsApp · ${d.state} · Uptime ${d.uptime}`,
      `CPU proses · ${d.cpu}% · ${d.cores ?? '—'} inti tersedia`,
      `Heap ${d.heap}/${d.heapTotal} MiB`,
      `Event loop p95 · ${d.loop ?? '—'} ms`,
      `Plugin · ${d.plugins.enabled ?? '—'}/${d.plugins.total ?? '—'} · ${d.plugins.commands ?? '—'} perintah`
    );
  lines.push('', '*Provider unduhan sejak bot dimulai*');
  if (!d.providers.length) lines.push('Belum ada aktivitas unduhan.');
  else {
    lines.push(
      active.length
        ? 'Sedang aktif · ' + active.map(p => p.name).join(', ')
        : 'Terakhir dipakai · ' + (last?.name || '—')
    );
    for (const p of d.providers) {
      const avg = p.success + p.failed ? ' · rata-rata ' + p.average + ' ms' : '';
      const status = p.cooldown ? ' · jeda ' + p.cooldown + ' dtk' : '';
      lines.push(`• ${p.name} · ${p.success} sukses, ${p.failed} gagal${avg}${status}`);
    }
  }
  return lines.join('\n');
}

module.exports = { collectPing, pingCaption, createNetworkLookup, whatsappRtt, providerSummary };
