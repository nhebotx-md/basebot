'use strict';
const handler = require('./handlers/play.cjs');
const plugin = {
  ...handler,
  name: 'downloader-play',
  commands: ['play'],
  category: 'downloader'
};
module.exports = plugin;
