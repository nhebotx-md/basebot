'use strict';
const handler = require('./handlers/voicechanger.cjs');
const plugin = {
  ...handler,
  name: 'media-fat',
  commands: ['fat'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
