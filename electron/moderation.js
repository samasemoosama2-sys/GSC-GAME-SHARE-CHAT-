// moderation.js
// Lets the user block a peer device (hides it, refuses its chat/transfer requests)
// and file a local report. There is no central server in this app, so "report"
// records the incident on this PC only (for the user's own reference) and
// automatically blocks the device too - it does not notify anyone else.

const fs = require('fs');
const path = require('path');

class Moderation {
  constructor({ blockedPath, reportsPath }) {
    this.blockedPath = blockedPath;
    this.reportsPath = reportsPath;
    this.blocked = this._load(blockedPath); // [{ id, name, blockedAt }]
    this.reports = this._load(reportsPath); // [{ id, name, reason, reportedAt }]
  }

  _load(filePath) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (_) {
      return [];
    }
  }

  _save(filePath, data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }

  isBlocked(peerId) {
    return this.blocked.some((b) => b.id === peerId);
  }

  block(peerId, peerName) {
    if (this.isBlocked(peerId)) return;
    this.blocked.push({ id: peerId, name: peerName, blockedAt: Date.now() });
    this._save(this.blockedPath, this.blocked);
  }

  unblock(peerId) {
    this.blocked = this.blocked.filter((b) => b.id !== peerId);
    this._save(this.blockedPath, this.blocked);
  }

  listBlocked() {
    return this.blocked;
  }

  report(peerId, peerName, reason) {
    this.reports.push({ id: peerId, name: peerName, reason: reason || '', reportedAt: Date.now() });
    this._save(this.reportsPath, this.reports);
    this.block(peerId, peerName); // reporting also blocks, same as most apps
  }

  // Filters a peer list down to only non-blocked peers - use before sending to the UI.
  filterPeers(peers) {
    return peers.filter((p) => !this.isBlocked(p.id));
  }
}

module.exports = { Moderation };
