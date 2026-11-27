// Server verification covers the stored chain. Demonstrations use a separate local copy.
const DS_AUDIT = {
  async getChain() { return apiFetch('/api/admin/audit'); },
  async verifyChain() { return apiFetch('/api/admin/audit/verify'); },
  async sha256(value) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  },
  canonical(entry) {
    return JSON.stringify([entry.id, entry.timestamp, entry.actor, entry.role, entry.action, entry.details]);
  },
  async demonstration(entries) {
    const copy = entries.slice(-5).map(entry => ({ ...entry }));
    let previous = '0'.repeat(64);
    for (const entry of copy) {
      entry.prevHash = previous;
      entry.hash = await this.sha256(previous + this.canonical(entry));
      previous = entry.hash;
    }
    if (copy.length) copy[0].details = 'Changed metadata in disposable demonstration copy';
    for (const entry of copy) {
      const computed = await this.sha256(entry.prevHash + this.canonical(entry));
      if (computed !== entry.hash) return { valid: false, entries: copy, brokenId: entry.id };
    }
    return { valid: true, entries: copy };
  }
};
