import type { BotProfile } from '../types/chess';

export const PLANS = ['free', 'plus', 'pro', 'royal'] as const;
export type Plan = typeof PLANS[number];
export type PremiumPlan = Exclude<Plan, 'free'>;

export const FREE_DAILY_LIMITS = {
  reviews: 3,
  hintsPerGame: 3,
} as const;

export const PLAN_NAMES = { free: 'Free', plus: 'Plus', pro: 'Pro', royal: 'Royal' } as const;

// Keep the lock message and the actual access check on the same tier.
export const FEATURES = {
  unlimited_hints: { plan: 'plus', label: 'Unlimited hints' },
  unlimited_reviews: { plan: 'plus', label: 'Unlimited reviews' },
  opening_meter: { plan: 'plus', label: 'Opening Meter' },
  danger_radar: { plan: 'plus', label: 'Danger Radar' },
  pro_bots: { plan: 'pro', label: 'Nadia and Aria' },
  mistake_tracker: { plan: 'pro', label: 'Mistake Tracker' },
  personal_puzzles: { plan: 'pro', label: 'Personal puzzles' },
  opening_trainer: { plan: 'pro', label: 'Opening Trainer' },
  endgame_drills: { plan: 'pro', label: 'Endgame drills' },
  daily_warmup: { plan: 'pro', label: 'Daily warm-up' },
  analysis_sandbox: { plan: 'pro', label: 'Analysis sandbox' },
  pro_themes: { plan: 'pro', label: 'Premium board themes' },
  royal_bot: { plan: 'royal', label: 'Grandmaster Rex' },
} as const satisfies Record<string, { plan: PremiumPlan; label: string }>;

export type FeatureKey = keyof typeof FEATURES;

export function includesPlan(plan: Plan, required: Plan): boolean {
  return PLANS.indexOf(plan) >= PLANS.indexOf(required);
}

export function hasFeature(plan: Plan, key: FeatureKey): boolean {
  return includesPlan(plan, FEATURES[key].plan);
}

export function hasBot(plan: Plan, bot: BotProfile): boolean {
  if (bot.id === 'grandmaster-rex') return hasFeature(plan, 'royal_bot');
  return includesPlan(plan, bot.tier);
}
