import { createHash, randomInt } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [tier, destination, amount = '1'] = process.argv.slice(2);
const count = Number(amount);
const tiers = ['plus', 'pro', 'royal'];
if (![...tiers, 'all'].includes(tier) || !destination || !Number.isSafeInteger(count) || count < 1) {
  throw new Error('Usage: node scripts/issue-codes.mjs <plus|pro|royal|all> <new private file outside repository> [count per tier]');
}

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(realpathSync(dirname(destination)), basename(destination));
const pathFromRoot = relative(realpathSync(root), output);
if (!pathFromRoot.startsWith('..' + sep) && !isAbsolute(pathFromRoot)) {
  throw new Error('Choose a private destination outside the repository.');
}

const manifest = join(root, 'src/billing/code-hashes.json');
const hashes = JSON.parse(readFileSync(manifest, 'utf8'));
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const lines = ['Knightfall membership codes · private', 'Keep codes for reactivation. Each code is reusable.', ''];

for (const plan of tier === 'all' ? tiers : [tier]) {
  for (let i = 0; i < count; i++) {
    const token = Array.from({ length: 20 }, () => alphabet[randomInt(alphabet.length)]).join('');
    const hash = createHash('sha256').update('KF' + token).digest('hex');
    hashes[plan].push(hash);
    lines.push(`${plan.toUpperCase()}\tKF-${token.match(/.{5}/g).join('-')}`);
  }
}

// Never overwrite an earlier batch or print codes in CI / terminal logs.
writeFileSync(output, lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
writeFileSync(manifest, JSON.stringify(hashes, null, 2) + '\n');
console.log('Private codes saved. Commit src/billing/code-hashes.json and redeploy to enable them.');
