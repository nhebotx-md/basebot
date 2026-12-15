'use strict';
const handler = require('./handlers/sticker-watermark.cjs');
const plugin = {
  ...handler,
  name: 'sticker-swm',
  commands: ['swm'],
  category: 'sticker'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
