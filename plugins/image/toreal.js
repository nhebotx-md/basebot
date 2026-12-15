'use strict';
const handler = require('./handlers/ai-image-transform.cjs');
const plugin = {
  ...handler,
  name: 'image-toreal',
  commands: ['toreal'],
  category: 'image'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
