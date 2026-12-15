'use strict';
const handler = require('./handlers/idgc.cjs');
const plugin = {
  ...handler,
  name: 'tools-idgc',
  commands: ['idgc'],
  category: 'tools'
};
module.exports = plugin;
