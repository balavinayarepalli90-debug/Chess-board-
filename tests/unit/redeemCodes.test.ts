import { describe, it, expect } from 'vitest';
import {
  DEMO_REDEEM_CODES,
  generateChecksumCode,
  normalizeRedeemCode,
  validateRedeemCode,
} from '../../src/billing/redeemCodes';

describe('Redeem code engine', () => {
  it('normalizes whitespace, lowercase, underscores, and missing hyphens', () => {
    expect(normalizeRedeemCode('  crwn-tact-2026  ')).toBe('CRWN-TACT-2026');
    expect(normalizeRedeemCode('crwntact2026')).toBe('CRWN-TACT-2026');
    expect(normalizeRedeemCode('crwn_mstr_2026')).toBe('CRWN-MSTR-2026');
    expect(normalizeRedeemCode(' crwn  svrn  2026 ')).toBe('CRWN-SVRN-2026');
  });

  it('validates all 3 built-in demo codes', () => {
    expect(Object.keys(DEMO_REDEEM_CODES)).toHaveLength(3);

    const tact = validateRedeemCode('crwn-tact-2026', []);
    expect(tact.valid).toBe(true);
    expect(tact.tier).toBe('tactician');
    expect(tact.normalizedCode).toBe('CRWN-TACT-2026');
    expect(tact.label).toBe('Tactician Demo Pass');

    const mstr = validateRedeemCode('CRWNMSTR2026', []);
    expect(mstr.valid).toBe(true);
    expect(mstr.tier).toBe('master');
    expect(mstr.normalizedCode).toBe('CRWN-MSTR-2026');

    const svrn = validateRedeemCode('  crwn-svrn-2026 ', []);
    expect(svrn.valid).toBe(true);
    expect(svrn.tier).toBe('sovereign');
    expect(svrn.normalizedCode).toBe('CRWN-SVRN-2026');
  });

  it('round-trips generateChecksumCode for all 3 paid tiers deterministically', () => {
    const tiers = ['tactician', 'master', 'sovereign'] as const;
    const expectedPrefix = { tactician: 'T', master: 'M', sovereign: 'S' } as const;

    for (const tier of tiers) {
      const code1 = generateChecksumCode(tier, 'crownline-gift-01');
      const code2 = generateChecksumCode(tier, 'crownline-gift-01');
      expect(code1).toBe(code2);
      expect(code1).toMatch(/^CRWN-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      expect(code1.split('-')[1][0]).toBe(expectedPrefix[tier]);

      const validation = validateRedeemCode(code1, []);
      expect(validation.valid).toBe(true);
      expect(validation.tier).toBe(tier);
      expect(validation.normalizedCode).toBe(code1);
    }
  });

  it('rejects single-character tampering with invalid_checksum', () => {
    const validCode = generateChecksumCode('master', 'tamper-test-42');
    const parts = validCode.split('-');
    // Flip last character of checksum
    const lastChar = parts[2][3];
    const replacement = lastChar === 'A' ? 'B' : 'A';
    const tamperedChecksum = `${parts[0]}-${parts[1]}-${parts[2].slice(0, 3)}${replacement}`;

    const res1 = validateRedeemCode(tamperedChecksum, []);
    expect(res1.valid).toBe(false);
    expect(res1.reason).toBe('invalid_checksum');

    // Flip a seed character in middle block (keep tier prefix 'M')
    const seedChar = parts[1][2];
    const seedReplacement = seedChar === 'X' ? 'Y' : 'X';
    const tamperedMiddle = `${parts[0]}-${parts[1][0]}${parts[1][1]}${seedReplacement}${parts[1][3]}-${parts[2]}`;

    const res2 = validateRedeemCode(tamperedMiddle, []);
    expect(res2.valid).toBe(false);
    expect(res2.reason).toBe('invalid_checksum');
  });

  it('rejects unknown tier prefixes with unknown_code', () => {
    const res = validateRedeemCode('CRWN-X999-ABCD', []);
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('unknown_code');
  });

  it('rejects malformed codes with invalid_format', () => {
    for (const bad of ['', '   ', 'CRWN-123', 'ABCD-T123-4567', 'CRWN-T123-45678', 'CRWN-T12!-4567']) {
      const res = validateRedeemCode(bad, []);
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('invalid_format');
    }
  });

  it('rejects duplicate redemptions case-insensitively with already_redeemed', () => {
    const res1 = validateRedeemCode('crwn-tact-2026', ['CRWN-TACT-2026']);
    expect(res1.valid).toBe(false);
    expect(res1.reason).toBe('already_redeemed');

    const generated = generateChecksumCode('sovereign', 'dup-check');
    const res2 = validateRedeemCode(generated.toLowerCase(), [generated]);
    expect(res2.valid).toBe(false);
    expect(res2.reason).toBe('already_redeemed');
  });
});
