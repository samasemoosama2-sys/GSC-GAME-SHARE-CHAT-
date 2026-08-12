# GSC: GAME SHARE & CHAT

Share game files over your local network instead of everyone re-downloading them from
the internet. Real UDP device discovery, real TCP file transfer, a 7-day trial with
offline activation codes, and a basic chat channel — all in one Electron app.

## What actually works right now

- **Radar screen** — discovers other GSC: GAME SHARE & CHAT instances on the same LAN (UDP
  broadcast), shows their shared games, lets you share a folder from your own PC.
- **Transfer** — click "ابدأ النقل" on a peer's game and it streams to you over a
  direct TCP connection, byte-for-byte (tested with binary files, verified with
  SHA-256 hashing during development).
- **Chat** — simple LAN text messaging to a selected peer.
- **Wallet screen** — 7-day free trial tracked locally, then locks until you enter
  an activation code. You generate codes yourself with `keygen.js` and sell them
  however you like (Vodafone Cash, etc.) — no backend server required.
- **Bilingual (Arabic / English)** — first launch shows a language picker; the
  choice is remembered, and there's a 🌐 button in the sidebar to switch anytime.
- **Block & Report** — every device in the radar list and chat header has block
  (⛔) and report (⚑) buttons. Reporting also blocks automatically. There's no
  central server, so this only affects your own PC's local view of the network.
- **Shield screen** — a data-package gauge you set manually, plus toggle switches
  for blocking Windows Update / background app updates. These toggles are UI-only
  right now (see "What's not wired up yet" below).

## Running it

You'll need [Node.js](https://nodejs.org) installed (which includes npm).

```bash
cd gamesaver-pc
npm install
npm start
```

Run it on two PCs on the same Wi-Fi/LAN to see them find each other on the radar.

## Generating activation codes to sell

```bash
node keygen.js M          # one 30-day code
node keygen.js Y 5        # five 365-day codes
```

**Before you ship this to real users**, open `electron/license.js` and change
`SECRET_KEY` to your own long random string. Keep that same secret in sync with
whatever machine you run `keygen.js` on — if someone gets your `SECRET_KEY` out of
the shipped app, they can mint their own free codes. See the honesty note at the
top of `electron/license.js` for the full picture on this: offline validation
stops casual users, not a determined reverse-engineer. If this becomes a serious
revenue source, add a small server-side check later.

Also update the Vodafone Cash number in `src/index.html` (search for
`فودافون كاش`) to your real number before distributing the app.

## Packaging a real .exe installer

```bash
npm run dist
```

This uses `electron-builder` (already in `devDependencies`) to produce a Windows
installer in a `dist/` folder. You'll want to run this step on a Windows machine,
or set up cross-compilation — see the
[electron-builder docs](https://www.electron.build/) for details, since a couple
of Windows-specific build tools depend on your OS.

## What's not wired up yet (be aware before promising these to users)

- **Windows Update / background-app toggles**: currently just remember on/off in
  the UI. Actually pausing Windows Update requires either running the app
  elevated (as Administrator) or a signed helper service, and touches a system-wide
  setting that affects the whole PC, not just this app — worth handling carefully
  and testing thoroughly rather than shipping silently. A safer real
  implementation is the registry key Windows already uses for "Pause updates"
  (`HKLM\SOFTWARE\Microsoft\WindowsUpdate\UX\Settings`), set via PowerShell,
  requiring admin rights.
- **Firewall**: Windows will likely prompt to allow GSC: GAME SHARE & CHAT through the
  firewall the first time it runs (needed for UDP discovery + TCP transfer).
  That's expected — the user has to click "Allow."
- **NAT/VPN edge cases**: this only works when devices are genuinely on the same
  local subnet (same Wi-Fi/router). It won't discover devices across different
  networks, behind a VPN, or on guest-isolated Wi-Fi (many public/office Wi-Fi
  networks block device-to-device traffic on purpose).

## Project structure

```
gamesaver-pc/
├── main.js              # Electron main process, wires everything together
├── preload.js           # safe bridge exposed to the UI as window.gamesaver
├── keygen.js             # run manually to generate codes you sell
├── electron/
│   ├── discovery.js      # UDP peer discovery + chat + transfer-request signaling
│   ├── transfer.js       # TCP file/folder transfer engine
│   ├── gamesLibrary.js   # tracks which folders you're sharing
│   └── license.js        # trial countdown + activation codes + share points
└── src/
    ├── index.html         # 4 screens (radar / shield / chat / wallet)
    ├── styles.css
    └── renderer.js        # UI logic, talks to main process via window.gamesaver
```
