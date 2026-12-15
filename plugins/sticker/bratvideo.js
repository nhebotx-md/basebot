'use strict';
const handler = require('./handlers/sticker-api.cjs');
const plugin = {
  ...handler,
  name: 'sticker-bratvideo',
  commands: ['bratvideo'],
  category: 'sticker'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
