'use strict';
const handler = require('./handlers/sticker-watermark.cjs');
const plugin = {
  ...handler,
  name: 'sticker-stickerwm',
  commands: ['stickerwm'],
  category: 'sticker'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
