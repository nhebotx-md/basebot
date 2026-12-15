'use strict';
const handler = require('./handlers/transactions.cjs');
const plugin = {
  ...handler,
  name: 'finance-income',
  commands: ['income'],
  category: 'finance'
};
module.exports = plugin;
