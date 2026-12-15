'use strict';
const handler = require('./handlers/play.cjs');
const plugin = {
  ...handler,
  name: 'downloader-song',
  commands: ['song'],
  category: 'downloader'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
