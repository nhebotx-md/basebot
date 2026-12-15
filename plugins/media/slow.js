'use strict';
const handler = require('./handlers/voicechanger.cjs');
const plugin = {
  ...handler,
  name: 'media-slow',
  commands: ['slow'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
