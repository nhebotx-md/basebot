'use strict';
const handler = require('./handlers/planning.cjs');
const plugin = {
  ...handler,
  name: 'finance-paygoal',
  commands: ['paygoal'],
  category: 'finance'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
