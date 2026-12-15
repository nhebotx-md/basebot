'use strict';
const handler = require('./handlers/image-enhancer.cjs');
const plugin = {
  ...handler,
  name: 'media-enhance',
  commands: ['enhance'],
  category: 'media'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
