'use strict';
const handler = require('./handlers/sticker-api.cjs');
const plugin = {
  ...handler,
  name: 'sticker-brat',
  commands: ['brat'],
  category: 'sticker'
};
module.exports = plugin;
