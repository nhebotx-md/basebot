'use strict';
const handler = require('./handlers/sticker.cjs');
const plugin = {
  ...handler,
  name: 'sticker-sticker',
  commands: ['sticker'],
  category: 'sticker'
};
module.exports = plugin;
