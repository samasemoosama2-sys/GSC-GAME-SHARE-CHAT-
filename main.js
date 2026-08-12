const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const os = require('os');
const { Discovery } = require('./electron/discovery');
const { TransferServer, sendGame } = require('./electron/transfer');
const { GamesLibrary } = require('./electron/gamesLibrary');
const { License, getWalletNumber, PRICE_EGP } = require('./electron/license');
const { Moderation } = require('./electron/moderation');
const { Settings } = require('./electron/settings');

let mainWindow;
let discovery;
let transferServer;
let gamesLibrary;
let license;
let moderation;
let settings;

const userDataPath = app.getPath('userData');
const downloadsRoot = path.join(app.getPath('downloads'), 'GSC');

async function bootstrapBackend() {
  gamesLibrary = new GamesLibrary({ configPath: path.join(userDataPath, 'shared-games.json') });
  license = new License({ storePath: path.join(userDataPath, 'license.json') });
  moderation = new Moderation({
    blockedPath: path.join(userDataPath, 'blocked.json'),
    reportsPath: path.join(userDataPath, 'reports.json'),
  });
  settings = new Settings({ storePath: path.join(userDataPath, 'settings.json') });

  transferServer = new TransferServer({ destinationRoot: downloadsRoot });
  const transferPort = await transferServer.start();

  transferServer.on('incoming-start', (info) => {
    mainWindow?.webContents.send('transfer:incoming-start', info);
  });
  transferServer.on('progress', (info) => {
    mainWindow?.webContents.send('transfer:progress', info);
  });

  discovery = new Discovery({
    transferPort,
    getSharedGames: () => gamesLibrary.listForAdvertising(),
  });
  discovery.on('peers-changed', (peers) => {
    mainWindow?.webContents.send('discovery:peers-changed', moderation.filterPeers(peers));
  });

  // Someone on the network wants a game we're sharing - push it to them
  // (unless we've blocked them).
  discovery.on('transfer-requested', async (req) => {
    if (moderation.isBlocked(req.requesterId)) return;

    const folderPath = gamesLibrary.getFolderPathById(req.gameId);
    const gameMeta = gamesLibrary.list().find((g) => g.id === req.gameId);
    if (!folderPath || !gameMeta) return; // we don't have this game (anymore)

    mainWindow?.webContents.send('transfer:outgoing-start', {
      gameName: gameMeta.name,
      requesterName: req.requesterName,
    });

    try {
      await sendGame(
        {
          host: req.requesterIp,
          port: req.requesterTransferPort,
          gameName: gameMeta.name,
          gamePath: folderPath,
          senderName: os.hostname(),
        },
        (progress) => {
          mainWindow?.webContents.send('transfer:outgoing-progress', {
            peerId: req.requesterId,
            gameId: req.gameId,
            ...progress,
          });
        }
      );
      license.addSharePoints(10);
      mainWindow?.webContents.send('license:status-changed', license.getStatus());
    } catch (err) {
      mainWindow?.webContents.send('transfer:outgoing-error', { error: String(err.message || err) });
    }
  });

  discovery.on('chat-message', (msg) => {
    if (moderation.isBlocked(msg.fromId)) return;
    mainWindow?.webContents.send('chat:message', msg);
  });

  discovery.start();

  // Check once a minute whether the trial just expired, and nudge the user
  // once (not on every check) with a native OS notification to go pay.
  setInterval(() => {
    const status = license.getStatus();
    if (status.mode === 'expired' && !license.hasNotifiedExpired()) {
      license.markExpiredNotified();
      if (Notification.isSupported()) {
        const lang = settings.getLanguage();
        const notif = lang === 'en'
          ? {
              title: 'GSC - Free Trial Ended',
              body: `Subscribe for ${PRICE_EGP.M} EGP/month via Vodafone Cash ${getWalletNumber()} to keep saving your data package.`,
            }
          : {
              title: 'GSC - انتهت الفترة التجريبية',
              body: `اشترك بـ ${PRICE_EGP.M} جنيه شهريًا على فودافون كاش ${getWalletNumber()} عشان تكمل توفير باقتك.`,
            };
        new Notification(notif).show();
      }
      mainWindow?.webContents.send('license:status-changed', license.getStatus());
    }
  }, 60000);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#0B0C10',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(async () => {
  await bootstrapBackend();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  discovery?.stop();
  transferServer?.stop();
  if (process.platform !== 'darwin') app.quit();
});

// ---------- IPC handlers ----------

ipcMain.handle('discovery:get-peers', () => moderation.filterPeers(discovery.getPeerList()));
ipcMain.handle('system:get-hostname', () => os.hostname());

ipcMain.handle('settings:get-language', () => settings.getLanguage());
ipcMain.handle('settings:set-language', (_evt, lang) => {
  settings.setLanguage(lang);
  return { ok: true };
});

ipcMain.handle('moderation:list-blocked', () => moderation.listBlocked());
ipcMain.handle('moderation:block', (_evt, { peerId, peerName }) => {
  moderation.block(peerId, peerName);
  mainWindow?.webContents.send('discovery:peers-changed', moderation.filterPeers(discovery.getPeerList()));
  return { ok: true };
});
ipcMain.handle('moderation:unblock', (_evt, peerId) => {
  moderation.unblock(peerId);
  return { ok: true };
});
ipcMain.handle('moderation:report', (_evt, { peerId, peerName, reason }) => {
  moderation.report(peerId, peerName, reason);
  mainWindow?.webContents.send('discovery:peers-changed', moderation.filterPeers(discovery.getPeerList()));
  return { ok: true };
});

ipcMain.handle('games:list', () => gamesLibrary.list());

ipcMain.handle('games:add-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  if (result.canceled || result.filePaths.length === 0) return null;
  return gamesLibrary.addFolder(result.filePaths[0]);
});

ipcMain.handle('games:remove', (_evt, id) => {
  gamesLibrary.removeFolder(id);
  return true;
});

// The user clicked "Send Now" on a game a PEER is sharing - this asks that peer
// to push the game to us. The actual push happens on the peer's side via the
// 'transfer-requested' handler above; we just fire the request here.
ipcMain.handle('transfer:request', (_evt, { peerId, gameId }) => {
  const peer = discovery.getPeerList().find((p) => p.id === peerId);
  if (!peer) return { ok: false, error: 'الجهاز غير متصل حالياً' };
  discovery.requestTransfer(peer, gameId);
  return { ok: true };
});

ipcMain.handle('chat:send', (_evt, { peerId, text }) => {
  const peer = discovery.getPeerList().find((p) => p.id === peerId);
  if (!peer) return { ok: false, error: 'الجهاز غير متصل حالياً' };
  discovery.sendChatMessage(peer, text);
  return { ok: true };
});

ipcMain.handle('license:get-status', () => license.getStatus());
ipcMain.handle('license:get-wallet-number', () => getWalletNumber());
ipcMain.handle('license:get-price', () => PRICE_EGP);

ipcMain.handle('license:activate', (_evt, code) => license.activateCode(code));

ipcMain.handle('shell:open-downloads', () => {
  shell.openPath(downloadsRoot);
});
