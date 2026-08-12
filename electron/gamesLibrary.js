// gamesLibrary.js
// Tracks which folders on this PC the user has chosen to share with nearby devices.
// Each shared folder = one "game" advertised over the network.

const fs = require('fs');
const path = require('path');

class GamesLibrary {
  constructor({ configPath }) {
    this.configPath = configPath;
    this.games = this._load(); // [{ id, name, folderPath, sizeBytes }]
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      return JSON.parse(raw);
    } catch (_) {
      return [];
    }
  }

  _save() {
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(this.games, null, 2));
  }

  addFolder(folderPath) {
    const name = path.basename(folderPath);
    const sizeBytes = this._folderSize(folderPath);
    const id = `${name}-${Date.now()}`;
    const game = { id, name, folderPath, sizeBytes };
    this.games.push(game);
    this._save();
    return game;
  }

  removeFolder(id) {
    this.games = this.games.filter((g) => g.id !== id);
    this._save();
  }

  list() {
    return this.games;
  }

  // What we broadcast over the network - no local file paths leak to peers.
  listForAdvertising() {
    return this.games.map((g) => ({
      id: g.id,
      name: g.name,
      sizeBytes: g.sizeBytes,
    }));
  }

  getFolderPathById(id) {
    const game = this.games.find((g) => g.id === id);
    return game ? game.folderPath : null;
  }

  _folderSize(folderPath) {
    let total = 0;
    const stat = fs.statSync(folderPath);
    if (stat.isFile()) return stat.size;

    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) total += fs.statSync(full).size;
      }
    };
    walk(folderPath);
    return total;
  }
}

module.exports = { GamesLibrary };
