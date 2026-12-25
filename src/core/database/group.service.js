'use strict';

const { createHash } = require('node:crypto');

class GroupService {
  constructor({ database, clock = Date.now } = {}) {
    if (!database) throw new TypeError('GroupService membutuhkan DatabaseService.');
    this.database = database;
    this.clock = clock;
  }

  async recordMessage(id, { subject } = {}) {
    if (!id) return null;
    const now = new Date(this.clock()).toISOString();
    const result = await this.database.update('groups', groups => {
      const group = groups[id] || {
        id,
        subject: '',
        settings: { welcome: false, leave: false, antiLink: false },
        stats: { messages: 0, membersJoined: 0, membersLeft: 0 },
        createdAt: now,
        updatedAt: now
      };
      if (subject) group.subject = String(subject).slice(0, 100);
      group.stats ||= { messages: 0, membersJoined: 0, membersLeft: 0 };
      group.stats.messages = (Number(group.stats.messages) || 0) + 1;
      group.updatedAt = now;
      groups[id] = group;
      return groups;
    });
    return result[id];
  }

  async getGroup(id) {
    if (!id) return null;
    return this.database.read('groups')[id] || null;
  }

  // Number only first observed arrivals. Existing members' historical order
  // is unavailable; never infer it from the current population.
  async memberOrdinal(id, identity, joined = false) {
    if (!id || !identity) return null;
    const key = createHash('sha256').update(String(identity)).digest('hex');
    if (!joined) return (await this.getGroup(id))?.greetingOrder?.members?.[key] ?? null;
    const now = new Date(this.clock()).toISOString();
    const result = await this.database.update('groups', groups => {
      const group = groups[id] || {
        id,
        subject: '',
        settings: { welcome: false, leave: false, antiLink: false },
        stats: { messages: 0, membersJoined: 0, membersLeft: 0 },
        createdAt: now,
        updatedAt: now
      };
      const order = (group.greetingOrder ||= { next: 1, members: {} });
      if (!Object.hasOwn(order.members, key)) order.members[key] = order.next++;
      group.updatedAt = now;
      groups[id] = group;
      return groups;
    });
    return result[id].greetingOrder.members[key];
  }

  async updateSettings(id, patch) {
    if (!id || !patch || typeof patch !== 'object' || Array.isArray(patch))
      throw new TypeError('ID grup dan perubahan pengaturan wajib valid.');
    const now = new Date(this.clock()).toISOString();
    const result = await this.database.update('groups', groups => {
      const group = groups[id] || {
        id,
        subject: '',
        settings: { welcome: false, leave: false, antiLink: false },
        stats: { messages: 0, membersJoined: 0, membersLeft: 0 },
        createdAt: now,
        updatedAt: now
      };
      // Preserve the old combined switch before an independent welcome change.
      if ('welcome' in patch && group.settings?.leave == null) {
        group.settings = { ...group.settings, leave: group.settings?.welcome === true };
      }
      group.settings = { ...group.settings, ...patch };
      group.updatedAt = now;
      groups[id] = group;
      return groups;
    });
    return result[id];
  }
}

module.exports = { GroupService };
