'use strict';

// Local demonstration only. Does not open a socket, read credentials or write log files.
const { createLogger } = require('../src/core/logging/logger.service');
const { version } = require('../package.json');
const logger = createLogger({
  format: 'pretty',
  colors: process.argv.includes('--color') ? true : undefined,
  columns: Number(process.argv[2]) || undefined
});

logger.startup({ name: 'MUSE-MD', version, mode: 'public', prefix: ['.', '!'], timezone: 'Asia/Jakarta' });
logger.stage('DATABASE', 'Penyimpanan JSON siap');
const plugins = [
  'account-level',
  'account-profile',
  'group-leave',
  'group-leveling',
  'group-welcome',
  'muse-allmenu',
  'muse-catmenu',
  'muse-menu'
];
logger.plugins({
  discovered: 8,
  loaded: 8,
  active: 8,
  commands: 8,
  skipped: 0,
  categories: { group: 3, main: 3, account: 2 },
  plugins
});
logger.stage('JOB QUEUE', '20 paralel · kapasitas 100');
logger.stage('PLUGIN WATCHER', 'Muat ulang otomatis aktif');
logger.stage('RUNTIME', 'Menyiapkan koneksi WhatsApp', 'running');
logger.stage('RUNTIME', 'Inisialisasi selesai dalam 324 ms');
logger.connection('connecting', { step: 'Handshake WhatsApp' });
logger.connection('open', { credentialsRegistered: true, pendingNotifications: false });
logger.message({ chatType: 'group', mtype: 'conversation', isAdmin: true, device: 'WhatsApp' });
logger.activity({
  command: 'welcome',
  plugin: 'group-welcome',
  category: 'group',
  scope: 'group',
  durationMs: 42,
  reference: 'F19D0A73'
});
logger.message({ chatType: 'private', mtype: 'imageMessage', isOwner: true, device: 'WhatsApp' });
logger.message({ chatType: 'newsletter', mtype: 'videoMessage', device: 'WhatsApp' });
logger.warn('Respons layanan lambat.', { durationMs: 2350, attempt: 2 });
logger.errorReference({
  reference: 'D4F83E71',
  plugin: 'sample-provider',
  command: 'sample',
  stage: 'execute',
  scope: 'private',
  error: new Error('Layanan tidak merespons dalam 15 detik.')
});
logger.shutdown({ signal: 'SIGINT', durationMs: 86 });
