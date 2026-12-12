import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEATURES, PLANS, hasBot, hasFeature, includesPlan } from '../src/config/pricing.ts';
import { BOT_PROFILES } from '../src/config/bots.ts';
import { lookupCode } from '../src/billing/codes.ts';

const tiers = ['free', 'plus', 'pro', 'royal'];
assert.deepEqual(PLANS, tiers);
const plusFeatures = ['unlimited_hints', 'unlimited_reviews', 'opening_meter', 'danger_radar'];
for (const [index, plan] of tiers.entries()) {
  for (const key of Object.keys(FEATURES)) {
    const min = plusFeatures.includes(key) ? 1 : key === 'royal_bot' ? 3 : 2;
    assert.equal(hasFeature(plan, key), index >= min, `${plan}: ${key}`);
  }
  assert.equal(BOT_PROFILES.filter(bot => hasBot(plan, bot)).length, [6, 6, 8, 9][index]);
  for (const bot of BOT_PROFILES) {
    const min = bot.id === 'grandmaster-rex' ? 3 : ['sharp-nadia', 'master-aria'].includes(bot.id) ? 2 : 0;
    assert.equal(hasBot(plan, bot), index >= min, `${plan}: ${bot.id}`);
  }
  for (const [otherIndex, other] of tiers.entries()) {
    assert.equal(includesPlan(plan, other), index >= otherIndex);
  }
}

assert.equal(await lookupCode(''), null);
assert.equal(await lookupCode('royal'), null);
assert.equal(await lookupCode('KF' + 'A'.repeat(20)), null);
console.log('Feature gates, bot access, tier order and invalid codes passed.');

// Optional: validate an actual batch locally without logging any code.
if (process.argv[2]) {
  const lines = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).slice(3);
  assert.ok(lines.length, 'Missing codes');
  const seen = new Set();
  for (const line of lines) {
    const [label, code] = line.split('\t');
    const plan = label.toLowerCase();
    assert.ok(tiers.slice(1).includes(plan) && code, 'Malformed entry');
    assert.ok(!seen.has(code), 'Duplicate code');
    seen.add(code);
    assert.equal(await lookupCode(code), plan);
    assert.equal(await lookupCode(code.toLowerCase().replaceAll('-', ' ')), plan);
    assert.equal(await lookupCode(code + 'X'), null);
  }
  console.log(`Verified ${seen.size} codes and their plan assignments.`);
}
