import hashes from './code-hashes.json' with { type: 'json' };
import type { PremiumPlan } from '../config/pricing';

export async function lookupCode(input: string): Promise<PremiumPlan | null> {
  const normalized = input.replace(/[\s-]/g, '').toUpperCase();
  if (!/^KF[A-HJ-NP-Z2-9]{20}$/.test(normalized)) return null;

  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const tiers: PremiumPlan[] = ['plus', 'pro', 'royal'];
  return tiers.find(plan => hashes[plan].includes(hash)) ?? null;
}
