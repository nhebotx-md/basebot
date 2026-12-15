'use strict';
const handler = require('./handlers/transactions.cjs');
const plugin = {
  ...handler,
  name: 'finance-history',
  commands: ['history'],
  category: 'finance'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
