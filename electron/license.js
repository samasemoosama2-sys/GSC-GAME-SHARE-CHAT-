// license.js
// Handles the 7-day free trial, activation codes, and the "share points" reward system.
//
// IMPORTANT HONESTY NOTE (read this):
// Activation codes are validated entirely on the user's own machine (no server call).
// That means this scheme stops casual users, but it is not secure against someone who
// is willing to reverse-engineer the app - they could patch out the check or compute
// their own valid codes if they extract SECRET_KEY below. For real revenue protection
// you'd eventually want a small server endpoint that checks codes against a database
// you control, instead of (or in addition to) this offline check. This file gives you
// a working V1 you can ship today; treat it as a starting point, not a vault.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TRIAL_DAYS = 7;

// Change this to your own secret before shipping. Keep the SAME secret between
// this file and keygen.js, since keygen.js is what generates codes for you to sell.
const SECRET_KEY = 'change-this-to-a-long-random-secret-before-you-ship';

const TIER_DAYS = {
  M: 30,  // "month" code
  Y: 365, // "year" code
};

// Vodafone Cash number, base64-encoded so it doesn't sit as plain, bot-scrapable
// text in the source. This only stops casual automated scraping of the GitHub
// repo - anyone running the actual app will still see the real number on the
// Wallet screen, since that's the whole point (users need it to pay you).
// To change the number: run  `node -e "console.log(Buffer.from('NEW_NUMBER').toString('base64'))"`
// and paste the result below.
const WALLET_NUMBER_B64 = 'MDEwMTY5NTMxNTc=';

function getWalletNumber() {
  return Buffer.from(WALLET_NUMBER_B64, 'base64').toString('utf8');
}

class License {
  constructor({ storePath }) {
    this.storePath = storePath;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.storePath, 'utf8');
      return JSON.parse(raw);
    } catch (_) {
      const fresh = {
        installDate: Date.now(),
        activated: false,
        activationCode: null,
        expiryDate: null,
        sharePoints: 0,
      };
      this._saveState(fresh);
      return fresh;
    }
  }

  _saveState(state) {
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    fs.writeFileSync(this.storePath, JSON.stringify(state, null, 2));
  }

  _save() {
    this._saveState(this.state);
  }

  getStatus() {
    const now = Date.now();
    const trialMsRemaining = this.state.installDate + TRIAL_DAYS * 86400000 - now;
    const trialDaysRemaining = Math.max(0, Math.ceil(trialMsRemaining / 86400000));

    let isLocked;
    let daysRemaining;
    let mode;

    if (this.state.activated && this.state.expiryDate && this.state.expiryDate > now) {
      isLocked = false;
      mode = 'activated';
      daysRemaining = Math.ceil((this.state.expiryDate - now) / 86400000);
    } else if (trialMsRemaining > 0) {
      isLocked = false;
      mode = 'trial';
      daysRemaining = trialDaysRemaining;
    } else {
      isLocked = true;
      mode = 'expired';
      daysRemaining = 0;
    }

    return {
      isLocked,
      mode, // 'trial' | 'activated' | 'expired'
      daysRemaining,
      sharePoints: this.state.sharePoints,
    };
  }

  // Validates a code of the form  TIER-XXXXXX-SIGNATURE  e.g.  M-8F2K9Q-A1B2C3D4
  activateCode(rawCode) {
    const code = String(rawCode).trim().toUpperCase();
    const parts = code.split('-');
    if (parts.length !== 3) return { ok: false, error: 'صيغة الكود غير صحيحة' };

    const [tier, random, signature] = parts;
    if (!TIER_DAYS[tier]) return { ok: false, error: 'كود غير معروف' };

    const expected = signFor(tier, random);
    if (expected !== signature) return { ok: false, error: 'الكود غير صالح' };

    const now = Date.now();
    const baseTime = this.state.activated && this.state.expiryDate > now ? this.state.expiryDate : now;
    this.state.activated = true;
    this.state.activationCode = code;
    this.state.expiryDate = baseTime + TIER_DAYS[tier] * 86400000;
    this._save();

    return { ok: true, expiryDate: this.state.expiryDate };
  }

  addSharePoints(amount) {
    this.state.sharePoints += amount;
    this._save();
    return this.state.sharePoints;
  }
}

function signFor(tier, random) {
  return crypto
    .createHmac('sha256', SECRET_KEY)
    .update(`${tier}:${random}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
}

module.exports = { License, TIER_DAYS, signFor, SECRET_KEY, getWalletNumber };
