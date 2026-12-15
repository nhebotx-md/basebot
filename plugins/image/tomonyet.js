'use strict';
const handler = require('./handlers/ai-image-transform.cjs');
const plugin = {
  ...handler,
  name: 'image-tomonyet',
  commands: ['tomonyet'],
  category: 'image'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
