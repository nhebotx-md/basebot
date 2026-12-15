'use strict';
const handler = require('./handlers/sticker-watermark.cjs');
const plugin = {
  ...handler,
  name: 'sticker-wm',
  commands: ['wm'],
  category: 'sticker'
};
module.exports = plugin;
