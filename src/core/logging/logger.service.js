'use strict';

const { RotatingFileLog } = require('./rotating-file-log.service');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: Infinity };
const SECRET_KEY =
  /(?:token|secret|password|passwd|api.?key|pairing.?code|authorization|cookie)|^(?:me|jid|remotejid|subject|groupname|chatid|participant|participantjid|phone|phonenumber|pushname|sender|chat)$/i;
const SECRET_TEXT =
  /(\b(?:authorization|cookie|set-cookie|x-api-key|api[_-]?key|apikey|key|token|secret|password|pairing[_-]?code)\b["']?\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^&\s,;]+)/gi;
const {
  ANSI,
  autoColorEnabled,
  colorize,
  createLayout,
  fitVisible,
  getPanelWidth,
  pad,
  stripAnsi,
  terminalWidth,
  visibleWidth,
  wrapText
} = require('./terminal-layout');

const LEVEL_STYLE = {
  debug: ['DEBUG', ANSI.gray],
  info: ['INFO', ANSI.blue],
  success: ['SUCCESS', ANSI.green],
  warn: ['WARN', ANSI.yellow],
  error: ['ERROR', ANSI.red],
  system: ['SYSTEM', ANSI.violet]
};
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const TYPE_MAP = {
  imageMessage: ['IMAGE', ANSI.green],
  videoMessage: ['VIDEO', ANSI.blue],
  audioMessage: ['AUDIO', ANSI.violet],
  stickerMessage: ['STICKER', ANSI.yellow],
  documentMessage: ['DOCUMENT', ANSI.red],
  contactMessage: ['CONTACT', ANSI.violet],
  locationMessage: ['LOCATION', ANSI.green],
  liveLocationMessage: ['LIVE LOCATION', ANSI.green],
  viewOnceMessageV2: ['VIEW ONCE', ANSI.orange],
  extendedTextMessage: ['TEXT', ANSI.gray],
  conversation: ['TEXT', ANSI.gray],
  interactiveResponseMessage: ['INTERACTIVE', ANSI.teal],
  pollCreationMessage: ['POLL', ANSI.orange],
  reactionMessage: ['REACTION', ANSI.pink]
};

function sanitizeText(value) {
  return String(value)
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(CONTROL_CHARS, '')
    .replace(/(\bauthorization\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^,;\r\n]+)/gi, '$1[REDACTED]')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/\bBasic\s+[^\s,;]+/gi, 'Basic [REDACTED]')
    .replace(SECRET_TEXT, '$1[REDACTED]');
}

function redact(value, key = '', seen = new WeakSet(), depth = 0) {
  if (SECRET_KEY.test(key)) return '[REDACTED]';
  if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'number')
    return value;
  if (Buffer.isBuffer(value)) return '[Buffer ' + value.length + ' bytes]';
  if (value instanceof Error) {
    const safe = { name: sanitizeText(value.name), message: sanitizeText(value.message) };
    if (value.code !== undefined) safe.code = redact(value.code, 'code', seen, depth + 1);
    if (value.statusCode !== undefined) safe.statusCode = value.statusCode;
    // Pesan agregat provider (mis. kegagalan TikTok: TikWM | Soclip | legacy)
    // disimpan di properti custom error; tanpa ini diagnosis di log hilang.
    if (Array.isArray(value.providerErrors)) {
      safe.providerErrors = value.providerErrors
        .filter(item => typeof item === 'string')
        .map(item => sanitizeText(item).slice(0, 240))
        .slice(0, 20);
    }
    if (value.stack) safe.stack = sanitizeText(value.stack).split('\n').slice(0, 16).join('\n');
    return safe;
  }
  if (typeof value === 'string') return sanitizeText(value);
  if (typeof value !== 'object') return sanitizeText(value);
  if (depth >= 8) return '[MaxDepth]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 100).map(item => redact(item, '', seen, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 100)
      .map(([childKey, childValue]) => [childKey, redact(childValue, childKey, seen, depth + 1)])
  );
}

function terminalEnvironment(env = process.env, platform = process.platform, arch = process.arch) {
  const termux = Boolean(
    env.TERMUX_VERSION || /(?:^|\/)com\.termux\/files\/usr\/?$/i.test(String(env.PREFIX || ''))
  );
  const terminalName = termux ? 'Termux' : env.TERM_PROGRAM || env.TERM || 'Terminal';
  const color = !autoColorEnabled(true, env) ? 'MONOCHROME' : termux ? '24-BIT COLOR' : 'ANSI COLOR';
  return {
    termux,
    platform: termux ? 'Android / Termux' : platform + ' / ' + arch,
    terminal: sanitizeText(terminalName).slice(0, 30),
    color
  };
}
function clip(value, max = 68) {
  const text = sanitizeText(value)
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  return fitVisible(text, max);
}
function shortTime(date, timezone = 'Asia/Jakarta') {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: timezone,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(date);
  }
}
function display(value) {
  if (value && typeof value === 'object') {
    if (value.message) return display(value.message);
    return JSON.stringify(value);
  }
  return sanitizeText(value)
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
}

function createLogger({
  level = 'info',
  sink = console,
  component = 'MUSE-MD',
  format = 'json',
  colors,
  clock = () => new Date(),
  timezone = 'Asia/Jakarta',
  file = null,
  columns
} = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;
  const pretty = format === 'pretty';
  const colorEnabled = colors ?? autoColorEnabled(sink === console && process.stdout.isTTY);
  const fileTransport = file ? new RotatingFileLog(file) : null;
  const pluginDiscovery = new Map();
  const logger = {};
  let commandPrefix = '.';
  let timeFormat;
  try {
    timeFormat = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      timeStyle: 'medium',
      hourCycle: 'h23'
    });
  } catch {
    timeFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hourCycle: 'h23' });
  }

  function writeLine(line, method = 'log') {
    const writer = typeof sink[method] === 'function' ? sink[method] : sink.log;
    if (typeof writer === 'function') writer.call(sink, line);
  }

  function view() {
    return createLayout({ write: writeLine, columns, colors: colorEnabled });
  }

  function persistRecord(name, message, meta) {
    const entry = {
      timestamp: clock().toISOString(),
      level: name.toUpperCase(),
      component: sanitizeText(component),
      pid: process.pid,
      message: sanitizeText(message)
    };
    if (meta !== undefined) entry.data = redact(meta);
    fileTransport?.write(entry);
    return entry;
  }

  // JSON, JSONL and the terminal use the same redacted record and timestamp.
  function record(name, message, meta, render) {
    if ((LEVELS[name] ?? LEVELS.info) < threshold) return;
    const entry = persistRecord(name, message, meta);
    const method = ['success', 'system'].includes(name) ? 'info' : name;
    if (!pretty) return writeLine(JSON.stringify(entry), method);
    const v = view();
    const time = timeFormat.format(new Date(entry.timestamp));
    if (render) return render(v, entry.data, time, entry);
    const [label, color] = LEVEL_STYLE[name];
    const source = component !== 'MUSE-MD' ? '[' + clip(entry.component, 18) + '] ' : '';
    const { detail, room } = v.event(time, label, color, source + display(entry.message), {
      method,
      wrap: true
    });
    if (entry.data === undefined) return;
    const fields =
      entry.data && typeof entry.data === 'object' && !Array.isArray(entry.data)
        ? Object.entries(entry.data).filter(([, value]) => value !== undefined)
        : [['data', entry.data]];
    let row = '';
    for (const [key, value] of fields.slice(0, 6)) {
      const field = v.dim(clip(key, 24) + '=') + clip(display(value), room);
      if (row && visibleWidth(row + '  ' + field) > room) {
        detail(row);
        row = '';
      }
      row += (row ? '  ' : '') + field;
    }
    if (row) detail(row);
    if (fields.length > 6) detail(v.dim('+' + (fields.length - 6) + ' metadata'));
  }

  for (const name of ['debug', 'info', 'warn', 'error']) {
    logger[name] = (message, meta) => record(name, message, meta);
  }
  for (const name of ['success', 'system']) {
    logger[name] = (label, detail = '', meta) =>
      record(name, detail ? clip(label, 48) + ': ' + detail : label, meta);
  }
  logger.tag = (label, message, detail = '') =>
    record('info', '[' + clip(label, 24) + '] ' + message + (detail ? ' ' + detail : ''));

  logger.startup = (info = {}) => {
    const terminal = terminalEnvironment();
    const details = {
      name: info.name || 'MUSE-MD',
      version: info.version || '0.0.0',
      node: info.node || process.version,
      mode: info.mode || 'public',
      prefix: info.prefix || '.',
      timezone: info.timezone || timezone,
      logLevel: info.logLevel || level,
      fileLogEnabled: Boolean(fileTransport)
    };
    commandPrefix = clip(Array.isArray(details.prefix) ? details.prefix[0] || '.' : details.prefix, 8);
    record('system', 'Runtime startup.', details, (v, data, time) => {
      const name = clip(data.name, 30).toUpperCase() + '  v' + clip(data.version, 16);
      const mode = clip(data.mode, 12).toUpperCase();
      const prefix = Array.isArray(data.prefix) ? data.prefix.join(' ') : data.prefix;
      const colorMode = colorEnabled ? 'ANSI' : 'MONO';
      v.panel(name, 'INITIALIZING', ANSI.teal, ({ row, field, pair }) => {
        pair(
          field('ENGINE', 'Node.js ' + clip(data.node, 18), ANSI.teal),
          field('PLATFORM', terminal.platform)
        );
        pair(
          field('MODE', mode, mode === 'PUBLIC' ? ANSI.green : ANSI.yellow),
          field('PREFIX', clip(prefix, 20))
        );
        pair(field('TIMEZONE', clip(data.timezone, 28)), field('LOCAL TIME', time));
        pair(
          field('TERMINAL', clip(terminal.terminal, 18)),
          field('DISPLAY', v.width + ' cols · ' + colorMode)
        );
        pair(
          field('LOG LEVEL', clip(data.logLevel, 10).toUpperCase()),
          field('FILE LOG', data.fileLogEnabled ? 'JSONL · ROTATION' : 'OFF')
        );
        row(v.dim('PID ' + process.pid + '  /  WhatsApp Bot'));
      });
    });
  };

  logger.banner = (info = {}) => {
    const { name, version, mode, node, prefix } = info;
    record('system', 'Runtime banner.', { name, version, mode, node, prefix }, (v, data) => {
      v.panel(clip(data.name || 'MUSE-MD', 30), clip(data.version || '', 16), ANSI.teal, ({ row, field }) => {
        row(field('ENGINE', 'Node.js ' + clip(data.node || process.version, 20)));
        row(
          field('MODE', clip(data.mode || 'public', 16).toUpperCase() + ' · ' + clip(data.prefix || '.', 16))
        );
      });
    });
  };

  logger.plugin = (name, category = 'general') => {
    if (threshold > LEVELS.info) return;
    const plugin = clip(name, 48);
    if (!plugin) return;
    const group = clip(category || 'general', 24);
    pluginDiscovery.set(plugin, group);
    if (fileTransport) persistRecord('info', 'Plugin discovered.', { plugin, category: group });
  };

  logger.plugins = (summary = {}) => {
    const names = Array.isArray(summary.plugins) ? summary.plugins : [];
    // redact() caps arrays at 100. Take the tail before that limit for the live preview.
    const preview = (names.length > 10 ? [...names.slice(0, 8), ...names.slice(-2)] : names).map(name =>
      clip(name, 24)
    );
    record('info', 'Plugin registry siap.', summary, (v, data) => {
      const { loaded = 0, discovered = 0, skipped = 0, commands = 0 } = data;
      const active = data.active ?? (names.length || loaded);
      const healthy = !skipped && active > 0;
      const status = skipped ? skipped + ' SKIPPED' : healthy ? 'ALL READY' : 'NO ACTIVE PLUGINS';
      const counts = new Map();
      for (const category of pluginDiscovery.values()) counts.set(category, (counts.get(category) || 0) + 1);
      const groups = Object.entries(data.categories || Object.fromEntries(counts)).sort(
        (a, b) => b[1] - a[1]
      );
      v.panel(
        'PLUGIN REGISTRY',
        status,
        healthy ? ANSI.green : ANSI.yellow,
        ({ row, field, pair, inner }) => {
          pair(
            field('PLUGINS', loaded + ' / ' + discovered + ' loaded'),
            field('COMMANDS', commands + ' registered', ANSI.teal)
          );
          const categories = groups
            .slice(0, 3)
            .map(([key, n]) => clip(key, 14) + ' ' + n)
            .join(' · ');
          pair(field('ACTIVE', active + ' modules'), field('CATEGORIES', String(groups.length)));
          if (categories && inner >= 50) row(field('TOP', categories, ANSI.gray));
          const visible =
            inner >= 50 ? preview : [...new Set([...preview.slice(0, 2), ...preview.slice(-1)])];
          let line = '';
          for (const plugin of visible) {
            if (line && visibleWidth(line + ' · ' + plugin) > inner) {
              row(v.dim(line));
              line = '';
            }
            line += (line ? ' · ' : '') + plugin;
          }
          if (line) row(v.dim(line));
          if (names.length > visible.length)
            row(v.dim('+' + (names.length - visible.length) + ' additional modules hidden'));
        }
      );
    });
    if (summary.skipped && threshold === LEVELS.warn)
      record('warn', 'Sebagian plugin tidak aktif.', { skipped: summary.skipped });
  };

  logger.stage = (label, detail = '', status = 'success') => {
    const styles = {
      success: ['system', 'SUCCESS', ANSI.green],
      running: ['system', 'RUNNING', ANSI.yellow],
      warn: ['warn', 'WARNING', ANSI.yellow],
      error: ['error', 'FAILED', ANSI.red],
      info: ['system', 'INFO', ANSI.teal]
    };
    const key = String(status).toLowerCase();
    const [name, state, color] = Object.hasOwn(styles, key) ? styles[key] : styles.info;
    const stage = clip(label, 48);
    const description = clip(detail, 130);
    record(
      name,
      stage + (description ? ' · ' + description : ''),
      { stage, status: state },
      (v, data, time) => {
        const left = v.paint(ANSI.white, stage, true);
        const body = description ? left + v.gap + v.dim(description) : left;
        v.event(
          time,
          state,
          color,
          room => (visibleWidth(body) <= room ? [body] : [left, ...wrapText(description, room).map(v.dim)]),
          { method: name === 'system' ? 'info' : name }
        );
      }
    );
  };

  logger.connection = (status, details = {}) => {
    const states = {
      open: ['CONNECTED', ANSI.green],
      connected: ['CONNECTED', ANSI.green],
      connecting: ['CONNECTING', ANSI.yellow],
      closing: ['CLOSING', ANSI.yellow],
      close: ['DISCONNECTED', ANSI.red],
      disconnected: ['DISCONNECTED', ANSI.red]
    };
    const state = String(status).toLowerCase();
    const [label, color] = Object.hasOwn(states, state) ? states[state] : ['CONNECTION', ANSI.blue];
    const name = label === 'DISCONNECTED' ? 'warn' : 'info';
    record(name, 'WhatsApp ' + label.toLowerCase() + '.', { status, ...details }, (v, data, time) => {
      const { detail, room } = v.event(time, 'WHATSAPP', color, v.paint(color, '● ' + label, true), {
        method: name
      });
      const parts = Object.entries(data).filter(
        ([key, value]) =>
          key !== 'status' && !(key === 'error' && data.errorMessage) && value != null && value !== ''
      );
      const labels = {
        credentialsRegistered: 'Session',
        pendingNotifications: 'Pending',
        statusCode: 'Code',
        reason: 'Reason',
        step: 'Stage'
      };
      for (const [key, value] of parts) {
        const title = labels[key] || clip(key, 24);
        const text =
          key === 'credentialsRegistered' ? (value ? 'registered' : 'unregistered') : display(value);
        for (const line of wrapText(title + ' · ' + text, room)) detail(v.dim(line));
      }
    });
  };

  logger.activity = (info = {}) => {
    record('info', 'Command selesai.', info, (v, data, time) => {
      const cmd = clip(data.prefix ?? commandPrefix, 8) + clip(data.command || 'unknown', 40);
      const scope = clip(data.scope || 'chat', 12).toUpperCase();
      const elapsed = Number.isFinite(data.durationMs) ? Math.max(0, data.durationMs) + 'ms' : '';
      const ref = data.reference ? '#' + clip(data.reference, 14) : '';
      const tail = [elapsed, ref].filter(Boolean).join('  ');
      const plugin = clip(data.plugin || 'plugin', 28);
      const where = data.category ? plugin + ' [' + clip(data.category, 18) + ']' : plugin;
      v.event(time, 'COMMAND', ANSI.violet, room => {
        const title = v.paint(ANSI.white, cmd, true);
        const result = v.paint(ANSI.green, elapsed) + (ref ? '  ' + v.dim(ref) : '');
        const full = title + '  ' + v.dim(where) + '  ' + scope + '  ' + result;
        const short = title + '  ' + scope + '  ' + result;
        if (visibleWidth(full) <= room) return [full];
        if (visibleWidth(short) <= room) return [short];
        const first = visibleWidth(cmd + '  ' + scope) <= room ? title + '  ' + scope : title;
        return [first, ...(visibleWidth(result) <= room ? [result] : wrapText(tail, room))];
      });
    });
  };

  logger.message = (info = {}) => {
    const group = info.chatType === 'group' || info.isGroup;
    const channel = info.chatType === 'newsletter' || info.isNewsletter;
    const role = info.isOwner
      ? 'OWNER'
      : info.isPartner
        ? 'PARTNER'
        : info.isPremium
          ? 'PREMIUM'
          : info.isAdmin
            ? 'ADMIN'
            : 'MEMBER';
    const chatType = channel ? 'newsletter' : group ? 'group' : 'private';
    const data = {
      chatType,
      messageType: info.messageType || info.mtype || 'unknown',
      hasText: Boolean(info.hasText),
      role
    };
    record('info', 'Pesan WhatsApp diterima.', data, (v, safe, time) => {
      const [type, color] = Object.hasOwn(TYPE_MAP, safe.messageType)
        ? TYPE_MAP[safe.messageType]
        : ['MESSAGE', ANSI.gray];
      const scope = channel ? 'CHANNEL' : group ? 'GROUP' : 'PRIVATE';
      const content = v.paint(color, type) + (v.width < 39 ? ' ' : v.gap) + role;
      const device = v.width >= 70 && info.device ? v.gap + v.dim(clip(info.device, 20)) : '';
      v.event(time, scope, channel ? ANSI.yellow : group ? ANSI.teal : ANSI.pink, content + device);
    });
  };

  // Preserve the JSONL reference consumed by .logref and error reports.
  logger.errorReference = (details = {}) => {
    if (LEVELS.error < threshold) return null;
    const reference = String(details.reference || '')
      .trim()
      .toUpperCase();
    if (!/^[0-9A-F]{8}$/.test(reference)) return null;
    const errorData =
      details.error instanceof Error || (details.error && typeof details.error === 'object')
        ? redact(details.error)
        : { name: 'Error', message: sanitizeText(details.error ?? 'Unknown error') };
    const data = {
      kind: 'plugin-error',
      reference,
      plugin: clip(details.plugin || 'unknown', 64),
      command: clip(details.command || '-', 40),
      stage: clip(details.stage || 'execute', 24),
      ...(details.scope ? { scope: clip(details.scope, 16) } : {}),
      error: errorData
    };
    record('error', 'Plugin gagal saat dieksekusi.', data, (v, safe, time) => {
      v.panel(
        'ERROR  /  ' + time,
        'REF ' + reference,
        ANSI.red,
        ({ row, field, pair, inner }) => {
          pair(field('PLUGIN', safe.plugin), field('COMMAND', safe.command));
          row(field('STAGE', [safe.stage, safe.scope].filter(Boolean).join(' · ')));
          const detail = display(safe.error.name || 'Error') + ' · ' + display(safe.error.message || '');
          for (const line of wrapText(detail, inner)) row(v.paint(ANSI.red, line));
        },
        'error'
      );
    });
    return reference;
  };

  logger.errorBox = (title, message) => {
    record('error', title, { detail: message }, (v, data, time, entry) => {
      v.panel(
        'ERROR  /  ' + time,
        '',
        ANSI.red,
        ({ row, inner }) => {
          for (const line of wrapText(display(entry.message), inner)) row(v.paint(ANSI.red, line, true));
          for (const line of wrapText(display(data.detail), inner)) row(line);
        },
        'error'
      );
    });
  };

  logger.shutdown = (details = {}) => {
    const metadata = {
      signal: details.signal || 'MANUAL',
      status: details.status || 'CLEAN EXIT',
      durationMs: details.durationMs
    };
    record('system', 'MUSE-MD shutdown completed.', metadata, (v, data, time) => {
      const status = clip(data.status, 30);
      v.panel(
        'SHUTDOWN  /  ' + time,
        status,
        status === 'CLEAN EXIT' ? ANSI.green : ANSI.yellow,
        ({ pair, field }) => {
          const duration = Number.isFinite(data.durationMs) ? data.durationMs + ' ms' : '—';
          pair(field('SIGNAL', clip(data.signal, 24)), field('DURATION', duration));
        }
      );
    });
  };
  logger.divider = () => {
    if (!pretty || threshold > LEVELS.info) return;
    const v = view();
    v.line(v.rule('─'.repeat(v.width)));
  };
  logger.createBanner = lines => {
    const values = Array.isArray(lines) ? lines.map(line => clip(line, 100)) : [];
    record('system', 'Banner.', { lines: values }, (v, data) => {
      for (const line of createBanner(data.lines, v.width).split('\n')) v.line(line);
    });
  };
  logger.getTimestamp = () => shortTime(clock(), timezone);
  logger.fileStatus = () => fileTransport?.status() || { enabled: false, closed: true };
  logger.flush = async () => fileTransport?.flush();
  logger.close = async () => fileTransport?.close();

  return Object.freeze(logger);
}

function createBanner(lines, columns) {
  const values = Array.isArray(lines) ? lines.map(line => clip(line, 100)) : [];
  const width = Math.max(0, Math.min(terminalWidth(columns) - 4, Math.max(24, ...values.map(visibleWidth))));
  return [
    '╭' + '─'.repeat(width + 2) + '╮',
    ...values.map(line => '│ ' + pad(line, width) + ' │'),
    '╰' + '─'.repeat(width + 2) + '╯'
  ].join('\n');
}
function getTimestamp(timezone = 'Asia/Jakarta', date = new Date()) {
  return shortTime(date, timezone);
}
function divider(sink = console) {
  const writer = typeof sink.log === 'function' ? sink.log : () => {};
  writer.call(
    sink,
    colorize(
      autoColorEnabled(sink === console && process.stdout.isTTY),
      ANSI.border,
      '  ' + '─'.repeat(Math.max(12, Math.min(terminalWidth() - 4, 76)))
    )
  );
}
const theme = Object.freeze({
  primary: ANSI.violet,
  secondary: ANSI.teal,
  accent: ANSI.yellow,
  text: ANSI.white,
  dim: ANSI.gray,
  success: ANSI.green,
  error: ANSI.red,
  warning: ANSI.yellow,
  info: ANSI.blue,
  debug: ANSI.gray,
  border: ANSI.border,
  tag: ANSI.violet,
  pink: ANSI.pink,
  orange: ANSI.orange,
  lime: ANSI.lime
});
const c = Object.freeze(
  Object.fromEntries(
    Object.entries({
      green: ANSI.green,
      purple: ANSI.violet,
      white: ANSI.white,
      gray: ANSI.gray,
      red: ANSI.red,
      yellow: ANSI.yellow,
      cyan: ANSI.teal,
      blue: ANSI.blue,
      magenta: ANSI.pink,
      orange: ANSI.orange,
      lime: ANSI.lime
    }).map(([name, code]) => [name, value => colorize(autoColorEnabled(), code, value)])
  )
);

module.exports = {
  createLogger,
  redact,
  sanitizeText,
  stripAnsi,
  visibleWidth,
  terminalWidth,
  getPanelWidth,
  terminalEnvironment,
  autoColorEnabled,
  fitVisible,
  clip,
  createBanner,
  getTimestamp,
  divider,
  theme,
  c
};
