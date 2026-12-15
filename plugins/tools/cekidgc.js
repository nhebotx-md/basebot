'use strict';
const handler = require('./handlers/idgc.cjs');
const plugin = {
  ...handler,
  name: 'tools-cekidgc',
  commands: ['cekidgc'],
  category: 'tools'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
