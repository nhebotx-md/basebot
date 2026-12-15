'use strict';
const handler = require('./handlers/planning.cjs');
const plugin = {
  ...handler,
  name: 'finance-runrecurring',
  commands: ['runrecurring'],
  category: 'finance'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
