'use strict';
const handler = require('./handlers/bocchi.cjs');
const plugin = {
  ...handler,
  name: 'ai-bocci',
  commands: ['bocci'],
  category: 'ai'
};
module.exports = plugin;
