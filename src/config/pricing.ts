export type FeatureKey =
  | 'pro_bots'
  | 'danger_radar'
  | 'unlimited_hints'
  | 'opening_meter'
  | 'unlimited_reviews'
  | 'mistake_tracker'
  | 'personal_puzzles'
  | 'opening_trainer'
  | 'endgame_drills'
  | 'daily_warmup'
  | 'analysis_sandbox'
  | 'pro_themes';

export const FREE_DAILY_LIMITS = {
  reviews: 3,
  puzzles: 15,
  hintsPerGame: 3,
} as const;

export const PRICING = {
  monthlyPrice: '$4.99',
  yearlyPrice: '$39.99',
  yearlySavings: 'Save 33%',
  stripeMonthlyUrl: import.meta.env.VITE_STRIPE_MONTHLY_URL as string | undefined,
  stripeYearlyUrl: import.meta.env.VITE_STRIPE_YEARLY_URL as string | undefined,
};

export const FEATURE_COMPARISON: Array<{
  label: string;
  free: string;
  pro: string;
}> = [
  { label: 'Online 1v1 & Local Pass-and-Play', free: 'Unlimited', pro: 'Unlimited' },
  { label: 'Friend System, Codes & H2H History', free: 'Included', pro: 'Included' },
  { label: 'Elo-Calibrated Bots', free: '6 Bots (250–1000 Elo)', pro: 'All 9 Bots (up to 2000+)' },
  { label: 'Live Move Grading & Blunder Guard', free: 'Included', pro: 'Included' },
  { label: 'Smart Hints in Bot Games', free: '3 per game', pro: 'Unlimited 2-Step Hints' },
  { label: 'Danger Radar & Opening Meter', free: '—', pro: 'Included' },
  { label: 'Post-Game Reviews', free: '3 per day', pro: 'Unlimited + Mistake Tracker' },
  { label: 'Starter Puzzle Packs', free: '15 per day', pro: 'Unlimited' },
  { label: 'Fix Your Mistakes Auto-Puzzle Deck', free: '—', pro: 'Included' },
  { label: 'Opening Trainer, Endgame Drills & Warm-Up', free: '—', pro: 'Included' },
  { label: 'Analysis Sandbox & PGN Export', free: '—', pro: 'Included' },
  { label: 'Board Themes', free: 'Emerald & Classic Wood', pro: '+ Dark Walnut & Obsidian' },
];
