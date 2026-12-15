'use strict';
const handler = require('./handlers/transactions.cjs');
const plugin = {
  ...handler,
  name: 'finance-transfer',
  commands: ['transfer'],
  category: 'finance'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
