import { SubscriptionTier } from '../types/chess';

export type PaidTier = Exclude<SubscriptionTier, 'free'>;

export interface RedeemValidationResult {
  valid: boolean;
  tier?: SubscriptionTier;
  normalizedCode: string;
  reason?: 'invalid_format' | 'invalid_checksum' | 'unknown_code' | 'already_redeemed';
  label?: string;
}

export const DEMO_REDEEM_CODES: Readonly<
  Record<string, { tier: PaidTier; label: string }>
> = {
  'CRWN-TACT-2026': {
    tier: 'tactician',
    label: 'Tactician Demo Pass',
  },
  'CRWN-MSTR-2026': {
    tier: 'master',
    label: 'Master Demo Pass',
  },
  'CRWN-SVRN-2026': {
    tier: 'sovereign',
    label: 'Sovereign Demo Pass',
  },
};

const CODE_FORMAT_REGEX = /^CRWN-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CHECKSUM_SALT = 'CROWNLINE_REDEEM_SALT_V1_2026';

const TIER_CHAR_TO_TIER: Readonly<Record<string, PaidTier>> = {
  T: 'tactician',
  M: 'master',
  S: 'sovereign',
};

const TIER_TO_CHAR: Readonly<Record<PaidTier, string>> = {
  tactician: 'T',
  master: 'M',
  sovereign: 'S',
};

const TIER_LABELS: Readonly<Record<PaidTier, string>> = {
  tactician: 'Tactician Access Pass',
  master: 'Master Access Pass',
  sovereign: 'Sovereign Access Pass',
};

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function encodeBase32(value: number, length: number): string {
  let v = value >>> 0;
  let out = '';
  for (let i = 0; i < length; i++) {
    out = BASE32_ALPHABET[v & 31] + out;
    v = v >>> 5;
  }
  return out;
}

function computeChecksum4(prefixAndPayload: string): string {
  const h1 = fnv1a32(`${CHECKSUM_SALT}::${prefixAndPayload}`);
  const h2 = fnv1a32(`${prefixAndPayload}::${CHECKSUM_SALT}`);
  const combined = (h1 ^ (h2 >>> 11)) >>> 0;
  return encodeBase32(combined, 4);
}

export function normalizeRedeemCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[\s_]+/g, '');
  const alnumOnly = cleaned.replace(/-/g, '');
  if (/^[A-Z0-9]{12}$/.test(alnumOnly)) {
    return `${alnumOnly.slice(0, 4)}-${alnumOnly.slice(4, 8)}-${alnumOnly.slice(8, 12)}`;
  }
  return cleaned.replace(/-+/g, '-').replace(/^-|-$/g, '');
}

export function generateChecksumCode(tier: PaidTier, seed: string): string {
  const tierChar = TIER_TO_CHAR[tier];
  const seedHash = fnv1a32(`${CHECKSUM_SALT}::SEED::${tier}::${seed.trim().toUpperCase()}`);
  const seed3 = encodeBase32(seedHash, 3);
  const middle = `${tierChar}${seed3}`;
  const checksum = computeChecksum4(`CRWN-${middle}`);
  return `CRWN-${middle}-${checksum}`;
}

export function validateRedeemCode(
  raw: string,
  alreadyRedeemed: readonly string[] = []
): RedeemValidationResult {
  const normalizedCode = normalizeRedeemCode(raw);

  if (!CODE_FORMAT_REGEX.test(normalizedCode)) {
    return {
      valid: false,
      normalizedCode,
      reason: 'invalid_format',
    };
  }

  const redeemedSet = new Set(alreadyRedeemed.map((code) => normalizeRedeemCode(code)));
  if (redeemedSet.has(normalizedCode)) {
    return {
      valid: false,
      normalizedCode,
      reason: 'already_redeemed',
    };
  }

  const demoMatch = DEMO_REDEEM_CODES[normalizedCode];
  if (demoMatch) {
    return {
      valid: true,
      tier: demoMatch.tier,
      normalizedCode,
      label: demoMatch.label,
    };
  }

  const [, middle, providedChecksum] = normalizedCode.split('-');
  const tierChar = middle[0];
  const tier = TIER_CHAR_TO_TIER[tierChar];

  if (!tier) {
    return {
      valid: false,
      normalizedCode,
      reason: 'unknown_code',
    };
  }

  const expectedChecksum = computeChecksum4(`CRWN-${middle}`);
  if (providedChecksum !== expectedChecksum) {
    return {
      valid: false,
      normalizedCode,
      reason: 'invalid_checksum',
    };
  }

  return {
    valid: true,
    tier,
    normalizedCode,
    label: TIER_LABELS[tier],
  };
}
