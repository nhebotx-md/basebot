'use strict';
const handler = require('./handlers/sticker-api.cjs');
const plugin = {
  ...handler,
  name: 'sticker-bratvid',
  commands: ['bratvid'],
  category: 'sticker'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
