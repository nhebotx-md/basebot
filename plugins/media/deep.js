'use strict';
const handler = require('./handlers/voicechanger.cjs');
const plugin = {
  ...handler,
  name: 'media-deep',
  commands: ['deep'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
