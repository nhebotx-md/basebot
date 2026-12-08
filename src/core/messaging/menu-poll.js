'use strict';

// Poll menu: state bersama antara menu.service.js (mengirim poll) dan
// plugins/main/menu-poll.js (membalas vote).
//
// Vote masuk lewat event Baileys 'messages.update' sebagai pollUpdates.
// Pilihan vote berupa hash sha256 dari nama opsi, jadi agregasi HARUS lewat
// Baileys getAggregateVotesInPollMessage (bukan membaca selectedOptions
// mentah). Author vote dihitung sama seperti Baileys getKeyAuthor agar
// cocok dengan daftar voters hasil agregasi.
//
// Poll adalah pengganti interaktif yang andal di WhatsApp biasa (riset
// kompatibilitas 2026-12-08): native single_select/nativeFlow/carousel
// tidak tampil andal di sana, sedangkan poll tampil di Android/iOS/Web.

const MENU_POLL_MAP_PROPERTY = '__museMenuPolls';
const MAX_STORED_MENU_POLLS = 200;

function pollKey(chat, id) {
  return `${chat || ''}:${id || ''}`;
}

function getMenuPollMap(client) {
  if (!client || typeof client !== 'object') return null;
  if (!(client[MENU_POLL_MAP_PROPERTY] instanceof Map)) client[MENU_POLL_MAP_PROPERTY] = new Map();
  return client[MENU_POLL_MAP_PROPERTY];
}

function registerMenuPoll(map, entry) {
  if (!map || !entry?.id || !entry?.message || !entry?.menuPoll) return false;
  const key = pollKey(entry.chat, entry.id);
  if (map.has(key)) map.delete(key);
  map.set(key, { ...entry, updates: new Map(), replied: new Map() });
  while (map.size > MAX_STORED_MENU_POLLS) map.delete(map.keys().next().value);
  return true;
}

// Author update vote, dengan logika yang sama seperti Baileys getKeyAuthor:
// fromMe -> id bot sendiri, selain itu participantAlt/remoteJidAlt/
// participant/remoteJid.
function pollUpdateAuthor(update, meId) {
  const key = update?.pollUpdateMessageKey;
  if (!key) return '';
  if (key.fromMe) return meId || '';
  return key.participantAlt || key.remoteJidAlt || key.participant || key.remoteJid || '';
}

// Gabungkan pollUpdates baru ke penyimpanan poll: satu author hanya punya
// satu vote terakhir; vote yang ditarik (selectedOptions kosong) menghapus
// vote author itu (dan jawaban bot untuknya, supaya vote ulang dibalas lagi).
function collectMenuPollUpdates(stored, updates, meId) {
  if (!stored || !Array.isArray(updates)) return;
  if (!(stored.updates instanceof Map)) stored.updates = new Map();
  if (!(stored.replied instanceof Map)) stored.replied = new Map();
  for (const update of updates) {
    if (!update || typeof update !== 'object') continue;
    const author = pollUpdateAuthor(update, meId);
    if (!author) continue;
    if (update.vote?.selectedOptions?.length) {
      if (stored.updates.has(author)) stored.updates.delete(author);
      stored.updates.set(author, update);
    } else {
      stored.updates.delete(author);
      stored.replied.delete(author);
    }
  }
}

// Opsi dengan voter terbanyak dari hasil agregasi Baileys
// (getAggregateVotesInPollMessage). Mengabaikan 'Unknown' dan opsi tanpa voter.
function topVotedOption(results) {
  if (!Array.isArray(results)) return null;
  let best = null;
  for (const option of results) {
    if (!option || typeof option.name !== 'string' || option.name === 'Unknown') continue;
    const voters = Array.isArray(option.voters) ? option.voters : [];
    if (!voters.length) continue;
    if (!best || voters.length > best.voters.length) best = { name: option.name, voters };
  }
  return best;
}

// Opsi yang dipilih satu voter tertentu dari hasil agregasi, atau null.
function findVoterOption(results, voter) {
  if (!Array.isArray(results) || !voter) return null;
  for (const option of results) {
    if (!option || typeof option.name !== 'string' || option.name === 'Unknown') continue;
    if (Array.isArray(option.voters) && option.voters.includes(voter)) return { name: option.name, voters: option.voters };
  }
  return null;
}

module.exports = {
  MENU_POLL_MAP_PROPERTY, MAX_STORED_MENU_POLLS,
  pollKey, getMenuPollMap, registerMenuPoll,
  pollUpdateAuthor, collectMenuPollUpdates,
  topVotedOption, findVoterOption
};
