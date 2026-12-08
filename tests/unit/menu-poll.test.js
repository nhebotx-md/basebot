'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  getMenuPollMap, registerMenuPoll, pollKey,
  collectMenuPollUpdates, topVotedOption, findVoterOption
} = require('../../src/core/messaging/menu-poll');
const menuPollPlugin = require('../../plugins/main/menu-poll');

const CHAT = '120363000000000000@g.us';
const VOTER = '6281111111111@s.whatsapp.net';
const VOTER2 = '6282222222222@s.whatsapp.net';

// Hash persis seperti Baileys getAggregateVotesInPollMessage:
// sha256(...).digest().toString() — Buffer.toString() default UTF-8,
// BUKAN hex. Vote asli WhatsApp membawa string itu di selectedOptions.
function voteHash(optionName) {
  return crypto.createHash('sha256').update(Buffer.from(optionName)).digest().toString();
}

function makePollMessage(optionNames) {
  return {
    key: { id: 'POLL1', remoteJid: CHAT },
    message: {
      pollCreationMessage: {
        name: 'Pilih kategori',
        options: optionNames.map(name => ({ optionName: name }))
      }
    }
  };
}

function makeUpdate(voter, optionName) {
  return {
    key: { id: 'POLL1', remoteJid: CHAT },
    update: {
      pollUpdates: optionName === null ? [{
        pollUpdateMessageKey: { participant: voter, remoteJid: CHAT, id: 'POLL1' },
        vote: { selectedOptions: [] }
      }] : [{
        pollUpdateMessageKey: { participant: voter, remoteJid: CHAT, id: 'POLL1' },
        vote: { selectedOptions: [voteHash(optionName)] }
      }]
    }
  };
}

function registerTestPoll(client, options) {
  const map = getMenuPollMap(client);
  const message = makePollMessage(options.map(option => option.label));
  const stored = {
    chat: CHAT,
    id: 'POLL1',
    message,
    menuPoll: { kind: 'menu', prefix: '.', options }
  };
  assert.equal(registerMenuPoll(map, stored), true);
  return map.get(pollKey(CHAT, 'POLL1'));
}

test('menu poll state is stored per client and bounded', () => {
  const client = {};
  const map = getMenuPollMap(client);
  assert.ok(map instanceof Map);
  assert.equal(getMenuPollMap(client), map);
  assert.equal(getMenuPollMap(null), null);
  assert.equal(getMenuPollMap(undefined), null);
  const stored = registerTestPoll(client, [
    { label: '📥 download', action: { type: 'category', slug: 'download' } }
  ]);
  assert.ok(stored.updates instanceof Map);
  assert.ok(stored.replied instanceof Map);
  assert.equal(registerMenuPoll(map, { id: 'X' }), false);
});

test('collectMenuPollUpdates keeps only the latest vote per author', () => {
  const client = {};
  const stored = registerTestPoll(client, [
    { label: '📥 download', action: { type: 'category', slug: 'download' } },
    { label: '🔧 utility', action: { type: 'category', slug: 'utility' } }
  ]);
  collectMenuPollUpdates(stored, makeUpdate(VOTER, '📥 download').update.pollUpdates);
  assert.equal(stored.updates.size, 1);
  collectMenuPollUpdates(stored, makeUpdate(VOTER, '🔧 utility').update.pollUpdates);
  assert.equal(stored.updates.size, 1);
  assert.equal(stored.updates.get(VOTER).vote.selectedOptions[0], voteHash('🔧 utility'));
  collectMenuPollUpdates(stored, makeUpdate(VOTER, null).update.pollUpdates);
  assert.equal(stored.updates.size, 0);
});

test('topVotedOption and findVoterOption ignore Unknown and empty options', () => {
  assert.equal(topVotedOption([]), null);
  assert.equal(topVotedOption([{ name: 'Unknown', voters: ['a'] }]), null);
  assert.equal(
    topVotedOption([
      { name: 'A', voters: ['a'] },
      { name: 'B', voters: ['a', 'b'] }
    ]).name,
    'B'
  );
  assert.equal(findVoterOption([{ name: 'A', voters: ['a'] }], 'b'), null);
  assert.equal(findVoterOption([{ name: 'A', voters: ['a'] }], 'a').name, 'A');
});

test('menu poll vote replies with the category detail once per voter', async () => {
  const client = { user: { id: 'bot@s.whatsapp.net' } };
  const stored = registerTestPoll(client, [
    { label: '📥 download', action: { type: 'category', slug: 'download' } },
    { label: '🔧 utility', action: { type: 'category', slug: 'utility' } }
  ]);
  const replies = [];
  const menuService = {
    renderCategory: fakeCtx => `DETAIL:${fakeCtx.args[0]}`,
    renderPluginHelp: () => null
  };
  const ctx = {
    client,
    registry: { menuService },
    reply: async text => replies.push(text)
  };
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, '📥 download'));
  assert.deepEqual(replies, ['DETAIL:download']);
  // Vote yang sama dari voter yang sama tidak dibalas lagi.
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, '📥 download'));
  assert.deepEqual(replies, ['DETAIL:download']);
  // Voter mengganti pilihan: dibalas lagi dengan pilihan baru.
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, '🔧 utility'));
  assert.deepEqual(replies, ['DETAIL:download', 'DETAIL:utility']);
  // Voter lain memilih: dibalas juga.
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER2, '📥 download'));
  assert.deepEqual(replies, ['DETAIL:download', 'DETAIL:utility', 'DETAIL:download']);
  // Vote ditarik lalu dipilih lagi: dibalas lagi.
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, null));
  assert.equal(replies.length, 3);
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, '📥 download'));
  assert.equal(replies.length, 4);
  assert.equal(replies[3], 'DETAIL:download');
  assert.equal(stored.updates.size, 2);
});

test('menu poll vote for a command replies with the feature guide', async () => {
  const client = { user: { id: 'bot@s.whatsapp.net' } };
  registerTestPoll(client, [
    { label: '.ping', action: { type: 'command', command: 'ping' } }
  ]);
  const replies = [];
  const menuService = {
    renderCategory: () => 'DETAIL',
    renderPluginHelp: (fakeCtx, command) => `HELP:${command}`
  };
  const ctx = {
    client,
    registry: { menuService },
    reply: async text => replies.push(text)
  };
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, '.ping'));
  assert.deepEqual(replies, ['HELP:ping']);
});

test('menu poll handler ignores polls that are not menu polls', async () => {
  const client = { user: { id: 'bot@s.whatsapp.net' } };
  const map = getMenuPollMap(client);
  map.set(pollKey(CHAT, 'POLL1'), {
    message: makePollMessage(['Yes', 'No']),
    updates: new Map(),
    replied: new Map()
  });
  const replies = [];
  const ctx = {
    client,
    registry: { menuService: { renderCategory: () => 'DETAIL', renderPluginHelp: () => 'HELP' } },
    reply: async text => replies.push(text)
  };
  await menuPollPlugin.onEvent(ctx, makeUpdate(VOTER, 'Yes'));
  assert.deepEqual(replies, []);
});

test('menupoll command explains that polls are answered by voting', async () => {
  const replies = [];
  await menuPollPlugin.execute({ reply: async text => replies.push(text) });
  assert.match(replies[0], /dijawab dengan vote/);
  assert.match(replies[0], /\.menu/);
});
