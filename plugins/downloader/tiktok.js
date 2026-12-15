'use strict';
const handler = require('./handlers/download-tiktok.cjs');
const plugin = {
  ...handler,
  name: 'downloader-tiktok',
  commands: ['tiktok'],
  category: 'downloader'
};
module.exports = plugin;
