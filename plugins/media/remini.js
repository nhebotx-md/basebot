'use strict';
const handler = require('./handlers/image-enhancer.cjs');
const plugin = {
  ...handler,
  name: 'media-remini',
  commands: ['remini'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
