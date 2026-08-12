const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gamesaver', {
  getHostname: () => ipcRenderer.invoke('system:get-hostname'),

  // Discovery
  getPeers: () => ipcRenderer.invoke('discovery:get-peers'),
  onPeersChanged: (cb) => ipcRenderer.on('discovery:peers-changed', (_e, peers) => cb(peers)),

  // Games library (this PC's shared folders)
  listGames: () => ipcRenderer.invoke('games:list'),
  addGameFolder: () => ipcRenderer.invoke('games:add-folder'),
  removeGame: (id) => ipcRenderer.invoke('games:remove', id),

  // Transfers
  requestGame: (peerId, gameId) => ipcRenderer.invoke('transfer:request', { peerId, gameId }),
  onIncomingStart: (cb) => ipcRenderer.on('transfer:incoming-start', (_e, info) => cb(info)),
  onIncomingProgress: (cb) => ipcRenderer.on('transfer:progress', (_e, info) => cb(info)),
  onOutgoingStart: (cb) => ipcRenderer.on('transfer:outgoing-start', (_e, info) => cb(info)),
  onOutgoingProgress: (cb) => ipcRenderer.on('transfer:outgoing-progress', (_e, info) => cb(info)),
  onOutgoingError: (cb) => ipcRenderer.on('transfer:outgoing-error', (_e, info) => cb(info)),
  openDownloadsFolder: () => ipcRenderer.invoke('shell:open-downloads'),

  // Chat
  sendChat: (peerId, text) => ipcRenderer.invoke('chat:send', { peerId, text }),
  onChatMessage: (cb) => ipcRenderer.on('chat:message', (_e, msg) => cb(msg)),

  // Moderation (block / report)
  listBlocked: () => ipcRenderer.invoke('moderation:list-blocked'),
  blockPeer: (peerId, peerName) => ipcRenderer.invoke('moderation:block', { peerId, peerName }),
  unblockPeer: (peerId) => ipcRenderer.invoke('moderation:unblock', peerId),
  reportPeer: (peerId, peerName, reason) => ipcRenderer.invoke('moderation:report', { peerId, peerName, reason }),

  // Language preference (kept in sync with main process for native notifications)
  setLanguagePref: (lang) => ipcRenderer.invoke('settings:set-language', lang),
  getLanguagePref: () => ipcRenderer.invoke('settings:get-language'),

  // License / trial
  getLicenseStatus: () => ipcRenderer.invoke('license:get-status'),
  getWalletNumber: () => ipcRenderer.invoke('license:get-wallet-number'),
  getPrice: () => ipcRenderer.invoke('license:get-price'),
  activateCode: (code) => ipcRenderer.invoke('license:activate', code),
  onLicenseChanged: (cb) => ipcRenderer.on('license:status-changed', (_e, status) => cb(status)),
});
