'use strict';
const handler = require('./handlers/image-enhancer.cjs');
const plugin = {
  ...handler,
  name: 'media-hdr',
  commands: ['hdr'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
