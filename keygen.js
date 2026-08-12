// keygen.js
// Run this yourself (NOT shipped inside the app) to generate activation codes to sell.
//
// Usage:
//   node keygen.js M        -> generates one 30-day code
//   node keygen.js Y        -> generates one 365-day code
//   node keygen.js M 20     -> generates twenty 30-day codes
//
// This MUST use the exact same SECRET_KEY as electron/license.js, or codes won't validate.

const crypto = require('crypto');
const { TIER_DAYS, signFor } = require('./electron/license');

function randomBlock() {
  return crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
}

function generateCode(tier) {
  if (!TIER_DAYS[tier]) throw new Error(`Unknown tier "${tier}". Use M or Y.`);
  const random = randomBlock();
  const signature = signFor(tier, random);
  return `${tier}-${random}-${signature}`;
}

const [, , tierArg, countArg] = process.argv;
const tier = (tierArg || 'M').toUpperCase();
const count = parseInt(countArg || '1', 10);

if (!TIER_DAYS[tier]) {
  console.error('Tier must be "M" (30 days) or "Y" (365 days). Example: node keygen.js M 5');
  process.exit(1);
}

console.log(`Generating ${count} code(s) for tier "${tier}" (${TIER_DAYS[tier]} days each):\n`);
for (let i = 0; i < count; i++) {
  console.log(generateCode(tier));
}
