'use strict';
const handler = require('./handlers/facebook.cjs');
const plugin = {
  ...handler,
  name: 'downloader-fb',
  commands: ['fb'],
  category: 'downloader'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
