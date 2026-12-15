'use strict';
const handler = require('./handlers/transactions.cjs');
const plugin = {
  ...handler,
  name: 'finance-expense',
  commands: ['expense'],
  category: 'finance'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
