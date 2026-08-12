// discovery.js
// Finds other GameSaver PC devices on the same local network using UDP broadcast.
// No internet access is used at any point - this only talks to the local subnet.

const dgram = require('dgram');
const os = require('os');
const crypto = require('crypto');
const EventEmitter = require('events');

const ANNOUNCE_PORT = 41234;       // UDP port every instance listens/broadcasts on
const ANNOUNCE_INTERVAL_MS = 3000; // how often we tell the network "I'm here"
const PEER_TIMEOUT_MS = 12000;     // forget a peer if we haven't heard from it in this long

class Discovery extends EventEmitter {
  constructor({ transferPort, getSharedGames }) {
    super();
    this.transferPort = transferPort;
    this.getSharedGames = getSharedGames; // function returning current game list to advertise
    this.deviceId = crypto.randomUUID();
    this.deviceName = os.hostname();
    this.peers = new Map(); // id -> { id, name, ip, transferPort, games, lastSeen }
    this.socket = null;
    this.announceTimer = null;
    this.cleanupTimer = null;
  }

  start() {
    this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    this.socket.on('message', (msg, rinfo) => this._handleMessage(msg, rinfo));
    this.socket.on('error', (err) => this.emit('error', err));

    this.socket.bind(ANNOUNCE_PORT, () => {
      this.socket.setBroadcast(true);
      this.announceTimer = setInterval(() => this._announce(), ANNOUNCE_INTERVAL_MS);
      this._announce(); // announce immediately on start
    });

    this.cleanupTimer = setInterval(() => this._pruneStalePeers(), 3000);
  }

  stop() {
    clearInterval(this.announceTimer);
    clearInterval(this.cleanupTimer);
    if (this.socket) {
      try { this.socket.close(); } catch (_) {}
    }
    this.peers.clear();
  }

  _announce() {
    const payload = JSON.stringify({
      type: 'gamesaver-announce',
      id: this.deviceId,
      name: this.deviceName,
      transferPort: this.transferPort,
      games: this.getSharedGames(),
    });
    const buf = Buffer.from(payload);

    // Broadcast on every non-internal IPv4 interface's broadcast address (255.255.255.255 as a fallback)
    const broadcastAddrs = this._getBroadcastAddresses();
    for (const addr of broadcastAddrs) {
      this.socket.send(buf, ANNOUNCE_PORT, addr, (err) => {
        if (err) this.emit('error', err);
      });
    }
  }

  _getBroadcastAddresses() {
    const interfaces = os.networkInterfaces();
    const addrs = new Set(['255.255.255.255']);
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          const broadcast = this._computeBroadcast(iface.address, iface.netmask);
          if (broadcast) addrs.add(broadcast);
        }
      }
    }
    return Array.from(addrs);
  }

  _computeBroadcast(address, netmask) {
    try {
      const addrParts = address.split('.').map(Number);
      const maskParts = netmask.split('.').map(Number);
      const broadcastParts = addrParts.map((part, i) => (part | (~maskParts[i] & 0xff)) & 0xff);
      return broadcastParts.join('.');
    } catch (_) {
      return null;
    }
  }

  _handleMessage(msg, rinfo) {
    let data;
    try {
      data = JSON.parse(msg.toString());
    } catch (_) {
      return; // not a message meant for us
    }

    if (data.type === 'gamesaver-announce') {
      if (data.id === this.deviceId) return;
      const existed = this.peers.has(data.id);
      this.peers.set(data.id, {
        id: data.id,
        name: data.name,
        ip: rinfo.address,
        transferPort: data.transferPort,
        games: data.games || [],
        lastSeen: Date.now(),
      });
      this.emit('peers-changed', this.getPeerList());
      if (!existed) this.emit('peer-joined', this.peers.get(data.id));
      return;
    }

    if (data.type === 'request-transfer' && data.targetId === this.deviceId) {
      this.emit('transfer-requested', {
        requesterId: data.requesterId,
        requesterName: data.requesterName,
        requesterIp: rinfo.address,
        requesterTransferPort: data.requesterTransferPort,
        gameId: data.gameId,
      });
      return;
    }

    if (data.type === 'chat-message' && data.targetId === this.deviceId) {
      this.emit('chat-message', {
        fromId: data.fromId,
        fromName: data.fromName,
        text: data.text,
        direction: 'incoming',
      });
    }
  }

  sendChatMessage(peer, text) {
    const payload = JSON.stringify({
      type: 'chat-message',
      targetId: peer.id,
      fromId: this.deviceId,
      fromName: this.deviceName,
      text,
    });
    this.socket.send(Buffer.from(payload), ANNOUNCE_PORT, peer.ip, (err) => {
      if (err) this.emit('error', err);
    });
  }

  // Ask a peer to push a specific game to us. peer must be an entry from getPeerList().
  requestTransfer(peer, gameId) {
    const payload = JSON.stringify({
      type: 'request-transfer',
      targetId: peer.id,
      requesterId: this.deviceId,
      requesterName: this.deviceName,
      requesterTransferPort: this.transferPort,
      gameId,
    });
    this.socket.send(Buffer.from(payload), ANNOUNCE_PORT, peer.ip, (err) => {
      if (err) this.emit('error', err);
    });
  }

  _pruneStalePeers() {
    const now = Date.now();
    let changed = false;
    for (const [id, peer] of this.peers) {
      if (now - peer.lastSeen > PEER_TIMEOUT_MS) {
        this.peers.delete(id);
        changed = true;
        this.emit('peer-left', id);
      }
    }
    if (changed) this.emit('peers-changed', this.getPeerList());
  }

  getPeerList() {
    return Array.from(this.peers.values()).sort((a, b) => a.name.localeCompare(b.name));
  }
}

module.exports = { Discovery };
