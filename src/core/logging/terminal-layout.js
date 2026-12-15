'use strict';

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  teal: '\x1b[38;2;58;217;226m',
  blue: '\x1b[38;2;96;165;250m',
  violet: '\x1b[38;2;178;146;255m',
  green: '\x1b[38;2;52;211;153m',
  yellow: '\x1b[38;2;251;191;36m',
  red: '\x1b[38;2;248;113;113m',
  gray: '\x1b[38;2;156;163;175m',
  white: '\x1b[38;2;248;250;252m',
  pink: '\x1b[38;2;244;114;182m',
  orange: '\x1b[38;2;251;146;60m',
  lime: '\x1b[38;2;163;230;53m',
  border: '\x1b[38;2;83;104;130m'
};

const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });

function stripAnsi(value) {
  return String(value).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
}

function cellWidth(cluster) {
  if (/^[\p{Mark}\p{Cf}]+$/u.test(cluster)) return 0;
  return /[\p{Emoji_Presentation}\uFE0F\u20E3\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]/u.test(
    cluster
  )
    ? 2
    : 1;
}

function visibleWidth(value) {
  const text = stripAnsi(value);
  if (/^[\x20-\x7E]*$/.test(text)) return text.length;
  let width = 0;
  for (const { segment } of segmenter.segment(text)) width += cellWidth(segment);
  return width;
}

// Never split a grapheme or an ANSI sequence. Reset any open color after truncation.
function fitVisible(value, width) {
  if (width < 1) return '';
  const text = String(value);
  if (visibleWidth(text) <= width) return text;
  let out = '';
  let used = 0;
  for (const part of text.split(/(\x1b\[[0-9;]*m)/)) {
    if (part.startsWith('\x1b[')) {
      out += part;
      continue;
    }
    for (const { segment } of segmenter.segment(part)) {
      used += cellWidth(segment);
      if (used >= width) return out + '…' + (out.includes('\x1b') ? ANSI.reset : '');
      out += segment;
    }
  }
  return out;
}

function pad(value, width) {
  const fitted = fitVisible(value, width);
  return fitted + ' '.repeat(Math.max(0, width - visibleWidth(fitted)));
}

function wrapText(value, width) {
  width = Math.max(2, width);
  const lines = [];
  let line = '';
  for (const word of String(value).trim().split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (visibleWidth(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    let used = 0;
    for (const { segment } of segmenter.segment(word)) {
      const size = cellWidth(segment);
      if (used + size > width) {
        lines.push(line);
        line = '';
        used = 0;
      }
      line += segment;
      used += size;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function terminalWidth(input = process.stdout.columns) {
  const columns = Number(input);
  if (!Number.isFinite(columns) || columns <= 0) return 80;
  return Math.min(100, Math.max(1, columns));
}
function getPanelWidth(maximum = 72, padding = 4, columns = process.stdout.columns) {
  return Math.max(1, Math.min(maximum, terminalWidth(columns) - padding));
}
function autoColorEnabled(isTerminal = process.stdout.isTTY, env = process.env) {
  const noColor = env.NO_COLOR !== undefined && String(env.NO_COLOR) !== '';
  return Boolean(isTerminal && !noColor && String(env.TERM || '').toLowerCase() !== 'dumb');
}
function colorize(enabled, color, value, bold = false) {
  const text = String(value);
  if (!enabled) return text;
  return (bold ? ANSI.bold : '') + color + text + ANSI.reset;
}

function createLayout({ columns, colors, write }) {
  // Re-evaluate the terminal size for each event so rotation/resizing takes effect.
  const width = terminalWidth(columns);
  const paint = (color, value, bold) => colorize(colors, color, value, bold);
  const dim = value => paint(ANSI.gray, value);
  const rule = value => paint(ANSI.border, value);
  const line = (text, method) => write(fitVisible(text, width), method);
  const gap = rule('  ·  ');

  function panel(title, status, accent, draw, method = 'log') {
    const margin = width >= 60 ? '  ' : '';
    const inner = Math.max(1, width - margin.length * 2 - 4);
    const row = content => line(margin + rule('│ ') + pad(content, inner) + rule(' │'), method);
    const border = (l, r) => line(margin + rule(l + '─'.repeat(inner + 2) + r), method);
    const divider = () => border('├', '┤');
    function field(label, value, color = ANSI.white) {
      return dim(pad(label, 10)) + ' ' + paint(color, value);
    }
    function pair(left, right) {
      const split = Math.floor((inner - 3) / 2);
      if (inner >= 63 && visibleWidth(left) <= split && visibleWidth(right) <= inner - split - 3) {
        row(pad(left, split) + rule(' │ ') + right);
      } else {
        row(left);
        row(right);
      }
    }
    border('╭', '╮');
    const mark =
      accent === ANSI.teal && inner >= 52
        ? paint(ANSI.blue, '▌') + paint(ANSI.violet, '▌') + paint(ANSI.teal, '▌ ')
        : paint(accent, '▌ ');
    const heading = mark + paint(ANSI.white, title, true);
    const badge = paint(accent, status, true);
    if (visibleWidth(heading) + visibleWidth(status) + 2 > inner) {
      row(heading);
      if (status) row(badge);
    } else row(pad(heading, inner - visibleWidth(status)) + badge);
    divider();
    draw({ row, field, pair, divider, inner });
    border('╰', '╯');
  }

  // Align event types and wrap long details underneath the same message.
  function event(time, label, color, body, { method = 'log', wrap = false } = {}) {
    const compact = width < 50;
    const stamp = width < 32 ? '' : dim(time) + (compact ? ' ' : '  ');
    const prefix = stamp + paint(color, pad(label, compact ? 9 : 10), true) + rule('│ ');
    const indent = ' '.repeat(visibleWidth(prefix) - 2) + rule('│ ');
    const room = Math.max(2, width - visibleWidth(prefix));
    const parts = typeof body === 'function' ? body(room) : wrap ? wrapText(body, room) : [body];
    line(prefix + (parts.shift() || ''), method);
    for (const part of parts) line(indent + part, method);
    return { room, detail: text => line(indent + text, method) };
  }

  return { width, paint, dim, rule, line, gap, panel, event };
}

module.exports = {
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
};
