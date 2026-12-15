'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {
  createLogger,
  stripAnsi,
  visibleWidth,
  fitVisible,
  autoColorEnabled
} = require('../../../src/core/logging/logger.service');

function fixture(options = {}) {
  const lines = [];
  const logger = createLogger({
    format: 'pretty',
    colors: false,
    sink: { log: line => lines.push(line) },
    clock: () => new Date('2026-12-15T02:03:04Z'),
    ...options
  });
  return { lines, logger };
}

function demonstrate(logger) {
  logger.startup({ name: 'MUSE-MD 🚀', prefix: ['.', '!'] });
  logger.banner({ name: 'Basebot' });
  logger.stage('DATABASE', 'Penyimpanan JSON siap');
  logger.plugins({
    loaded: 2,
    discovered: 2,
    commands: 2,
    plugins: ['hello', 'goodbye'],
    categories: { group: 2 }
  });
  logger.connection('open', { credentialsRegistered: true, pendingNotifications: false });
  logger.info('Selamat datang', { phoneNumber: '628987654321', groupName: 'Secret group' });
  logger.message({ chatType: 'group', mtype: 'imageMessage', pushName: 'Secret user', body: 'Secret body' });
  logger.activity({ command: 'welcome', prefix: '!', scope: 'group', reference: 'ABCD1234', durationMs: 42 });
  logger.errorReference({ reference: 'FEED0001', error: new Error('token=hidden ' + 'x'.repeat(110)) });
  logger.errorBox('Gagal', 'Authorization: Bearer abc321');
  logger.createBanner(['test']);
  logger.divider();
  logger.shutdown({ signal: 'SIGINT', durationMs: 32 });
}

test('terminal fits narrow and wide screens, with intact ANSI sequences and references', () => {
  for (const columns of [24, 32, 38, 48, 60, 80, 100]) {
    const plain = fixture({ columns });
    const color = fixture({ columns, colors: true });
    demonstrate(plain.logger);
    demonstrate(color.logger);
    assert.deepEqual(
      color.lines.map(line => stripAnsi(line).replace('cols · ANSI', 'cols · MONO')),
      plain.lines
    );
    for (const line of plain.lines) {
      assert.ok(visibleWidth(line) <= columns, line);
      assert.doesNotMatch(line, /[\x1b\r\n]/);
    }
    const terminal = plain.lines.join('\n');
    assert.doesNotMatch(terminal, /Secret|628987654321|hidden|abc321/);
    assert.match(terminal, /REF FEED0001/);
    if (columns >= 32) {
      assert.match(terminal, /!welcome/);
      assert.match(terminal, /#ABCD1234/);
      assert.match(terminal, /42ms/);
    }
  }
});

test('message and activity are single rows on normal screens, time uses configured timezone', () => {
  const { logger, lines } = fixture({ timezone: 'Asia/Makassar', columns: 80 });
  logger.message({ chatType: 'newsletter', messageType: 'videoMessage' });
  logger.message({ chatType: 'private', messageType: 'conversation', isPremium: true });
  logger.activity({ prefix: '/', command: 'level', reference: 'ABCDEF01', durationMs: 17 });
  assert.equal(lines.length, 3);
  assert.match(lines[0], /10:03:04.*CHANNEL.*VIDEO/);
  assert.match(lines[1], /PRIVATE.*TEXT.*PREMIUM/);
  assert.match(lines[2], /\/level.*17ms.*ABCDEF01/);
});

test('JSON mode has no dashboard or color escape codes and mirrors the JSONL file', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'basebot-log-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const { lines, logger } = fixture({
    format: 'json',
    colors: true,
    file: { directory, filename: 'test.jsonl' }
  });
  demonstrate(logger);
  await logger.close();
  const disk = await fs.readFile(path.join(directory, 'test.jsonl'), 'utf8');
  assert.doesNotMatch(disk, /Secret|628987654321|hidden|abc321|\\u001b/);
  assert.deepEqual(disk.trimEnd().split('\n'), lines);
  const records = lines.map(line => JSON.parse(line));
  assert.equal(records[0].message, 'Runtime startup.');
  const failure = records.find(entry => entry.data?.kind === 'plugin-error');
  assert.equal(failure.data.reference, 'FEED0001');
  assert.match(failure.data.error.message, /\[REDACTED\]/);
});

test('warning and silent thresholds cover stage, connection, banner and shutdown', () => {
  const silent = fixture({ level: 'silent' });
  demonstrate(silent.logger);
  assert.deepEqual(silent.lines, []);
  const { logger, lines } = fixture({ level: 'warn', format: 'json' });
  logger.startup({});
  logger.stage('STORAGE', 'read only', 'warn');
  logger.connection('disconnected');
  logger.stage('DATABASE', 'failed', 'error');
  logger.shutdown();
  assert.deepEqual(
    lines.map(line => JSON.parse(line).level),
    ['WARN', 'WARN', 'ERROR']
  );
});

test('wide and combined glyphs are never split and non-TTY color defaults are respected', () => {
  assert.equal(visibleWidth('界👩‍💻e\u0301'), 5);
  assert.equal(stripAnsi(fitVisible('\x1b[31m界👩‍💻xx\x1b[0m', 5)), '界👩‍💻…');
  assert.equal(autoColorEnabled(false, {}), false);
  assert.equal(autoColorEnabled(true, { NO_COLOR: '1' }), false);
  assert.equal(autoColorEnabled(true, { TERM: 'dumb' }), false);
});
