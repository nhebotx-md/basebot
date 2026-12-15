'use strict';
const handler = require('./handlers/planning.cjs');
const plugin = {
  ...handler,
  name: 'finance-finance',
  commands: ['finance'],
  category: 'finance'
};
module.exports = plugin;
