// renderer.js - runs in the browser window, talks to the main process only
// through the safe `window.gamesaver` bridge exposed by preload.js.
// Depends on i18n.js being loaded first (provides t(), setLang(), applyLanguageToDOM()).

const state = {
  peers: [],
  myGames: [],
  selectedPeerId: null,
  selectedPeerName: null,
  activeTransfer: null, // { gameName, bytes, total, direction }
  pendingReportPeer: null, // { id, name } while report modal is open
  appInitialized: false,
};

const LANG_STORAGE_KEY = 'gsc-lang';

// ---------- helpers ----------

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  const gb = bytes / (1024 ** 3);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 ** 2);
  return `${mb.toFixed(0)} MB`;
}

function el(html) {
  const div = document.createElement('div');
  div.innerHTML = html.trim();
  return div.firstElementChild;
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

// ---------- language picker ----------

document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => chooseLanguage(btn.dataset.lang));
});
document.getElementById('langToggleBtn').addEventListener('click', () => {
  document.getElementById('languageOverlay').classList.add('visible');
});

async function chooseLanguage(lang) {
  setLang(lang);
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  window.gamesaver.setLanguagePref(lang);
  applyLanguageToDOM();
  document.getElementById('languageOverlay').classList.remove('visible');
  document.getElementById('appShell').style.display = 'flex';

  // Re-render any already-populated dynamic sections so they pick up the new language.
  if (state.appInitialized) {
    renderDeviceList();
    renderPeerGames();
    renderMyGames();
    renderChatHeader();
    renderActiveTransfer();
    const status = await window.gamesaver.getLicenseStatus();
    renderLicenseStatus(status);
    updatePriceLabels(await window.gamesaver.getPrice());
  } else {
    await initApp();
  }
}

// ---------- navigation ----------

document.querySelectorAll('.nav-btn[data-screen]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn[data-screen]').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    btn.classList.add('active');
    const screen = btn.dataset.screen;
    document.getElementById(`screen-${screen}`).classList.add('active');
    document.getElementById('screenTitle').textContent = t(`screen_title_${screen}`);
  });
});

// ---------- radar / devices / games (screen 1) ----------

function renderRadarBlips() {
  const container = document.getElementById('radarBlips');
  container.innerHTML = '';
  const positions = [
    { top: '22%', left: '60%' }, { top: '65%', left: '28%' }, { top: '38%', left: '14%' },
    { top: '18%', left: '30%' }, { top: '70%', left: '65%' }, { top: '45%', left: '80%' },
  ];
  state.peers.forEach((peer, i) => {
    const pos = positions[i % positions.length];
    const blip = el(`<div class="blip" style="top:${pos.top}; left:${pos.left};"></div>`);
    container.appendChild(blip);
  });
}

function renderDeviceList() {
  const container = document.getElementById('deviceList');
  document.getElementById('deviceCount').textContent = state.peers.length;
  document.getElementById('statPeerCount').textContent = state.peers.length;

  if (state.peers.length === 0) {
    container.innerHTML = `<p class="empty-hint">${t('empty_no_devices')}</p>`;
    return;
  }
  container.innerHTML = '';
  state.peers.forEach((peer) => {
    const gamesCount = peer.games.length;
    const item = el(`
      <div class="device-item" data-peer-id="${peer.id}">
        <div class="device-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#00FF9C" stroke-width="2">
            <rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>
          </svg>
        </div>
        <div class="device-info" tabindex="0">
          <div class="device-name">${escapeHtml(peer.name)}</div>
          <div class="device-meta"><span class="dist">${escapeHtml(peer.ip)}</span> · ${gamesCount} ${t('games_available_suffix')}</div>
        </div>
        <div class="device-actions">
          <button class="icon-btn" title="${t('report_btn')}" data-action="report">⚑</button>
          <button class="icon-btn" title="${t('block_btn')}" data-action="block">⛔</button>
        </div>
      </div>
    `);
    item.querySelector('.device-info').addEventListener('click', () => {
      state.selectedPeerId = peer.id;
      state.selectedPeerName = peer.name;
      document.querySelector('[data-screen="chat"]').click();
      renderChatHeader();
    });
    item.querySelector('[data-action="report"]').addEventListener('click', (e) => {
      e.stopPropagation();
      openReportModal(peer.id, peer.name);
    });
    item.querySelector('[data-action="block"]').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm(t('block_confirm', { name: peer.name }))) {
        await window.gamesaver.blockPeer(peer.id, peer.name);
      }
    });
    container.appendChild(item);
  });
}

function renderPeerGames() {
  const container = document.getElementById('peerGamesList');
  const allGames = [];
  state.peers.forEach((peer) => {
    peer.games.forEach((g) => allGames.push({ ...g, peerId: peer.id, peerName: peer.name }));
  });

  if (allGames.length === 0) {
    container.innerHTML = `<p class="empty-hint">${t('empty_no_peer_games')}</p>`;
    return;
  }
  container.innerHTML = '';
  allGames.forEach((game) => {
    const card = el(`
      <div class="game-card">
        <div class="game-thumb">${escapeHtml(initials(game.name))}</div>
        <div class="game-body">
          <div class="game-name">${escapeHtml(game.name)}</div>
          <div class="game-meta"><span>${t('game_from')}: ${escapeHtml(game.peerName)}</span><span class="size">${formatBytes(game.sizeBytes)}</span></div>
          <button class="send-btn">${t('start_transfer_btn')}</button>
        </div>
      </div>
    `);
    card.querySelector('.send-btn').addEventListener('click', async (e) => {
      e.target.disabled = true;
      e.target.textContent = t('requesting_btn');
      const res = await window.gamesaver.requestGame(game.peerId, game.id);
      if (!res.ok) {
        alert(res.error || t('err_generic'));
        e.target.disabled = false;
        e.target.textContent = t('start_transfer_btn');
      } else {
        e.target.textContent = t('request_sent_btn');
      }
    });
    container.appendChild(card);
  });
}

function renderMyGames() {
  const container = document.getElementById('myGamesList');
  if (state.myGames.length === 0) {
    container.innerHTML = `<p class="empty-hint">${t('empty_no_my_games')}</p>`;
    return;
  }
  container.innerHTML = '';
  state.myGames.forEach((game) => {
    const card = el(`
      <div class="game-card">
        <div class="game-thumb">${escapeHtml(initials(game.name))}</div>
        <div class="game-body">
          <div class="game-name">${escapeHtml(game.name)}</div>
          <div class="game-meta"><span>${formatBytes(game.sizeBytes)}</span></div>
          <button class="remove-btn">${t('remove_share_btn')}</button>
        </div>
      </div>
    `);
    card.querySelector('.remove-btn').addEventListener('click', async () => {
      await window.gamesaver.removeGame(game.id);
      await refreshMyGames();
    });
    container.appendChild(card);
  });
}

function initials(name) {
  return name.slice(0, 10);
}

document.getElementById('addFolderBtn').addEventListener('click', async () => {
  const game = await window.gamesaver.addGameFolder();
  if (game) await refreshMyGames();
});

async function refreshMyGames() {
  state.myGames = await window.gamesaver.listGames();
  renderMyGames();
}

// ---------- blocked devices modal ----------

document.getElementById('showBlockedBtn').addEventListener('click', async () => {
  await renderBlockedList();
  document.getElementById('blockedModalOverlay').classList.add('visible');
});
document.getElementById('closeBlockedModalBtn').addEventListener('click', () => {
  document.getElementById('blockedModalOverlay').classList.remove('visible');
});

async function renderBlockedList() {
  const blocked = await window.gamesaver.listBlocked();
  const container = document.getElementById('blockedList');
  if (blocked.length === 0) {
    container.innerHTML = `<p class="empty-hint">${t('empty_no_blocked')}</p>`;
    return;
  }
  container.innerHTML = '';
  blocked.forEach((b) => {
    const row = el(`
      <div class="blocked-item">
        <span class="name">${escapeHtml(b.name)}</span>
        <button class="ghost-btn" data-id="${b.id}">${t('unblock_btn')}</button>
      </div>
    `);
    row.querySelector('button').addEventListener('click', async () => {
      await window.gamesaver.unblockPeer(b.id);
      await renderBlockedList();
    });
    container.appendChild(row);
  });
}

// ---------- report modal ----------

function openReportModal(peerId, peerName) {
  state.pendingReportPeer = { id: peerId, name: peerName };
  document.getElementById('reportReasonInput').value = '';
  document.getElementById('reportModalOverlay').classList.add('visible');
}
document.getElementById('cancelReportBtn').addEventListener('click', () => {
  document.getElementById('reportModalOverlay').classList.remove('visible');
  state.pendingReportPeer = null;
});
document.getElementById('submitReportBtn').addEventListener('click', async () => {
  if (!state.pendingReportPeer) return;
  const reason = document.getElementById('reportReasonInput').value.trim();
  await window.gamesaver.reportPeer(state.pendingReportPeer.id, state.pendingReportPeer.name, reason);
  document.getElementById('reportModalOverlay').classList.remove('visible');
  if (state.selectedPeerId === state.pendingReportPeer.id) {
    state.selectedPeerId = null;
    state.selectedPeerName = null;
    renderChatHeader();
  }
  state.pendingReportPeer = null;
});

// ---------- chat + transfer screen (screen 2) ----------

function renderChatHeader() {
  const peer = state.peers.find((p) => p.id === state.selectedPeerId);
  const messagesEl = document.getElementById('chatMessages');
  const actionsEl = document.getElementById('chatPeerActions');

  if (!peer) {
    messagesEl.innerHTML = `<p class="empty-hint">${t('chat_select_hint')}</p>`;
    actionsEl.style.display = 'none';
    return;
  }
  actionsEl.style.display = 'flex';
  if (!messagesEl.dataset.initialized || messagesEl.dataset.peerId !== peer.id) {
    messagesEl.innerHTML = `<p class="empty-hint">${t('chat_started_with', { name: escapeHtml(peer.name) })}</p>`;
    messagesEl.dataset.initialized = '1';
    messagesEl.dataset.peerId = peer.id;
  }
}

document.getElementById('reportPeerBtn').addEventListener('click', () => {
  if (state.selectedPeerId) openReportModal(state.selectedPeerId, state.selectedPeerName);
});
document.getElementById('blockPeerBtn').addEventListener('click', async () => {
  if (!state.selectedPeerId) return;
  if (confirm(t('block_confirm', { name: state.selectedPeerName }))) {
    await window.gamesaver.blockPeer(state.selectedPeerId, state.selectedPeerName);
    state.selectedPeerId = null;
    state.selectedPeerName = null;
    renderChatHeader();
  }
});

function appendChatBubble(text, direction) {
  const messagesEl = document.getElementById('chatMessages');
  const bubble = el(`<div style="margin:6px 0; padding:8px 12px; border-radius:10px; max-width:75%; font-size:13px; ${
    direction === 'outgoing'
      ? 'margin-left:auto; background:rgba(0,255,156,0.12); color:var(--text);'
      : 'background:var(--card-edge);'
  }">${escapeHtml(text)}</div>`);
  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

document.getElementById('chatSendBtn').addEventListener('click', sendChatMessage);
document.getElementById('chatInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendChatMessage();
});

async function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text || !state.selectedPeerId) return;
  input.value = '';
  const res = await window.gamesaver.sendChat(state.selectedPeerId, text);
  if (res.ok) appendChatBubble(text, 'outgoing');
  else alert(res.error);
}

function renderActiveTransfer() {
  const container = document.getElementById('activeTransfer');
  const trn = state.activeTransfer;
  if (!trn) {
    container.innerHTML = `<p class="empty-hint">${t('no_active_transfer')}</p>`;
    return;
  }
  const pct = trn.total ? Math.min(100, Math.round((trn.bytes / trn.total) * 100)) : 0;
  container.innerHTML = `
    <div class="game-name" style="margin-bottom:8px;">${escapeHtml(trn.gameName)}</div>
    <div style="font-size:12px; color:var(--text-dim); margin-bottom:8px;">${trn.direction === 'incoming' ? t('receiving_label') : t('sending_label')}</div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
    <div class="progress-stats"><span>${formatBytes(trn.bytes)} / ${formatBytes(trn.total)}</span><span>${pct}%</span></div>
  `;
}

// ---------- wallet screen (screen 3) ----------

function renderLicenseStatus(status) {
  const countdown = document.getElementById('trialCountdown');
  const lockOverlay = document.getElementById('lockOverlay');
  const sidebarBadge = document.getElementById('sidebarTrialBadge');

  document.getElementById('sharePointsValue').textContent = status.sharePoints;

  if (status.mode === 'activated') {
    countdown.textContent = t('trial_activated', { days: status.daysRemaining });
    countdown.classList.add('rgb');
    countdown.style.color = '';
    sidebarBadge.textContent = t('badge_activated');
    lockOverlay.classList.remove('visible');
  } else if (status.mode === 'trial') {
    countdown.textContent = t('trial_days_remaining', { days: status.daysRemaining });
    countdown.classList.toggle('rgb', status.daysRemaining > 2);
    countdown.style.color = status.daysRemaining <= 2 ? 'var(--red)' : '';
    sidebarBadge.textContent = `${status.daysRemaining}${t('badge_days_suffix')}`;
    lockOverlay.classList.remove('visible');
  } else {
    countdown.classList.remove('rgb');
    countdown.textContent = t('trial_expired');
    countdown.style.color = 'var(--red)';
    sidebarBadge.textContent = t('badge_locked');
    lockOverlay.classList.add('visible');
  }
}

async function handleActivate(codeInputId, messageId) {
  const input = document.getElementById(codeInputId);
  const msgEl = document.getElementById(messageId);
  const code = input.value.trim();
  if (!code) return;
  const res = await window.gamesaver.activateCode(code);
  if (res.ok) {
    msgEl.textContent = t('activation_success');
    msgEl.className = 'activation-message ok';
    const status = await window.gamesaver.getLicenseStatus();
    renderLicenseStatus(status);
  } else {
    msgEl.textContent = res.error;
    msgEl.className = 'activation-message error';
  }
}

document.getElementById('activateBtn').addEventListener('click', () => handleActivate('activationCodeInput', 'activationMessage'));
document.getElementById('lockActivateBtn').addEventListener('click', () => handleActivate('lockActivationInput', 'lockActivationMessage'));

function updatePriceLabels(price) {
  document.getElementById('priceTag').textContent = t('price_per_month', { price: price.M });
  document.getElementById('lockPriceTag').textContent = t('price_per_month_short', { price: price.M });
}

// ---------- wire up live events from the main process ----------

window.gamesaver.onPeersChanged((peers) => {
  state.peers = peers;
  renderRadarBlips();
  renderDeviceList();
  renderPeerGames();
  if (state.selectedPeerId && !peers.find((p) => p.id === state.selectedPeerId)) {
    state.selectedPeerId = null;
    state.selectedPeerName = null;
    if (document.getElementById('screen-chat').classList.contains('active')) renderChatHeader();
  }
});

window.gamesaver.onChatMessage((msg) => {
  if (msg.fromId === state.selectedPeerId) {
    appendChatBubble(msg.text, 'incoming');
  }
});

window.gamesaver.onIncomingStart((info) => {
  state.activeTransfer = { gameName: info.gameName, bytes: 0, total: info.totalSize, direction: 'incoming' };
  renderActiveTransfer();
  document.querySelector('[data-screen="chat"]').click();
});
window.gamesaver.onIncomingProgress((info) => {
  state.activeTransfer = { gameName: info.gameName, bytes: info.bytesReceivedTotal, total: info.totalSize, direction: 'incoming' };
  renderActiveTransfer();
  if (info.done) setTimeout(() => { state.activeTransfer = null; renderActiveTransfer(); }, 2500);
});

window.gamesaver.onOutgoingStart((info) => {
  state.activeTransfer = { gameName: info.gameName, bytes: 0, total: 0, direction: 'outgoing' };
  renderActiveTransfer();
});
window.gamesaver.onOutgoingProgress((info) => {
  state.activeTransfer = { gameName: state.activeTransfer?.gameName || '', bytes: info.bytesSentTotal, total: info.totalSize, direction: 'outgoing' };
  renderActiveTransfer();
  if (info.done) setTimeout(() => { state.activeTransfer = null; renderActiveTransfer(); }, 2500);
});
window.gamesaver.onOutgoingError((info) => alert(t('err_transfer_failed', { error: info.error })));

window.gamesaver.onLicenseChanged((status) => renderLicenseStatus(status));

// ---------- initial load ----------

async function initApp() {
  state.appInitialized = true;

  document.getElementById('statDeviceName').textContent = await window.gamesaver.getHostname();

  state.peers = await window.gamesaver.getPeers();
  renderRadarBlips();
  renderDeviceList();
  renderPeerGames();

  await refreshMyGames();
  renderActiveTransfer();

  const status = await window.gamesaver.getLicenseStatus();
  renderLicenseStatus(status);

  const walletNumber = await window.gamesaver.getWalletNumber();
  const walletEl = document.getElementById('walletNumber');
  walletEl.textContent = walletNumber;
  document.getElementById('copyWalletNumberBtn').addEventListener('click', () => {
    navigator.clipboard.writeText(walletNumber);
    const btn = document.getElementById('copyWalletNumberBtn');
    const original = btn.textContent;
    btn.textContent = t('copied_label');
    setTimeout(() => { btn.textContent = original; }, 1500);
  });

  updatePriceLabels(await window.gamesaver.getPrice());
}

// Entry point: check for a saved language preference. If found, skip the
// picker and go straight into the app; otherwise the picker (visible by
// default in the HTML) waits for the user to tap a language button.
(function bootstrap() {
  const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
  if (savedLang) {
    setLang(savedLang);
    applyLanguageToDOM();
    window.gamesaver.setLanguagePref(savedLang);
    document.getElementById('languageOverlay').classList.remove('visible');
    document.getElementById('appShell').style.display = 'flex';
    initApp();
  }
  // else: language picker stays visible, chooseLanguage() takes over on click.
})();
