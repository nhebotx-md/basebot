'use strict';
const handler = require('./handlers/voicechanger.cjs');
const plugin = {
  ...handler,
  name: 'media-blown',
  commands: ['blown'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
