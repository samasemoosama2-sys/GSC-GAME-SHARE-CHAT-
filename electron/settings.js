// settings.js - small persisted key/value store for app-wide preferences
// (currently just the chosen UI language, used so native OS notifications
// fired from the main process can match what the user picked in the UI).

const fs = require('fs');
const path = require('path');

class Settings {
  constructor({ storePath }) {
    this.storePath = storePath;
    this.state = this._load();
  }

  _load() {
    try {
      return JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
    } catch (_) {
      return { language: 'ar' };
    }
  }

  _save() {
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    fs.writeFileSync(this.storePath, JSON.stringify(this.state, null, 2));
  }

  getLanguage() {
    return this.state.language || 'ar';
  }

  setLanguage(lang) {
    this.state.language = lang === 'en' ? 'en' : 'ar';
    this._save();
  }
}

module.exports = { Settings };
