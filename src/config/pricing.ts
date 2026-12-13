import { SubscriptionTier } from '../types/chess';

export type { SubscriptionTier };

export const TIER_ORDER: readonly SubscriptionTier[] = [
  'free',
  'tactician',
  'master',
  'sovereign',
] as const;

export function getTierIndex(tier: SubscriptionTier): number {
  const idx = TIER_ORDER.indexOf(tier);
  return idx >= 0 ? idx : 0;
}

export function tierSatisfies(
  currentTier: SubscriptionTier,
  minTier: SubscriptionTier
): boolean {
  return getTierIndex(currentTier) >= getTierIndex(minTier);
}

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

export interface TierPalette {
  bg: string;
  surface: string;
  accent: string;
  accentSecondary: string;
  badgeText: string;
}

export interface TierDailyQuotas {
  reviews: number;      // Infinity when unlimited
  puzzles: number;      // Infinity when unlimited
  hintsPerGame: number; // Infinity when unlimited
}

export interface TierConfig {
  id: SubscriptionTier;
  rank: number;
  name: string;
  shortName: string;
  badgeLabel: string;
  tagline: string;
  monthlyPrice: string;
  yearlyPrice: string;
  yearlySavings?: string;
  palette: TierPalette;
  boardThemeIds: readonly string[];
  botUnlockCount: number;
  maxRoadwayZone: 1 | 2 | 3 | 4;
  dailyQuotas: TierDailyQuotas;
  perks: readonly string[];
}

export const TIER_CONFIGS: Record<SubscriptionTier, TierConfig> = {
  free: {
    id: 'free',
    rank: 0,
    name: 'Club — Free',
    shortName: 'Club',
    badgeLabel: 'CLUB',
    tagline: 'Clean Studio · Matte Slate with full core chess academy',
    monthlyPrice: '$0',
    yearlyPrice: '$0',
    palette: {
      bg: '#0B101B',
      surface: '#131B2B',
      accent: '#3B82F6',
      accentSecondary: '#38BDF8',
      badgeText: '#E2E8F0',
    },
    boardThemeIds: ['emerald', 'wood'],
    botUnlockCount: 6,
    maxRoadwayZone: 1,
    dailyQuotas: {
      reviews: 3,
      puzzles: 15,
      hintsPerGame: 3,
    },
    perks: [
      '6 Elo-calibrated bots (250–1000 Elo) with live dialogue',
      'Zone 1 Puzzle Roadway (Cobblestone Courtyard, Steps 1–7)',
      'Unlimited online 1v1, local pass-and-play & Friend challenges',
      'Full Elo rating engine & 12-tier Chess Titles ladder',
      'Live Coach basics, Blunder Guard & 3 daily post-game reviews',
      '2 classic board themes & offline QR sharing for site, friends & 1v1',
    ],
  },
  tactician: {
    id: 'tactician',
    rank: 1,
    name: 'Tactician — Tier 1',
    shortName: 'Tactician',
    badgeLabel: 'TACTICIAN',
    tagline: 'Frosted Ocean Glass · Deep tactical vision & Zone 2 Harbor',
    monthlyPrice: '$4.99',
    yearlyPrice: '$39.99',
    yearlySavings: 'Save 33%',
    palette: {
      bg: '#071318',
      surface: '#0E222C',
      accent: '#14B8A6',
      accentSecondary: '#2DD4BF',
      badgeText: '#CCFBF1',
    },
    boardThemeIds: ['emerald', 'wood', 'walnut', 'oceanic'],
    botUnlockCount: 7,
    maxRoadwayZone: 2,
    dailyQuotas: {
      reviews: 10,
      puzzles: Number.POSITIVE_INFINITY,
      hintsPerGame: Number.POSITIVE_INFINITY,
    },
    perks: [
      'Oceanic Glass UI theme + 2 additional board themes',
      'Unlocks Sharp Nadia (1300 Elo) & extended tactical banter pack',
      'Zone 2 Puzzle Roadway (Harbor Lighthouse, Steps 8–14) & unlimited puzzles',
      'Unlimited 2-step Live Coach hints, Danger Radar & Opening Meter',
      '10 daily post-game reviews & Fix Your Mistakes personal puzzle deck',
      'Switchable UI theme across unlocked tiers',
    ],
  },
  master: {
    id: 'master',
    rank: 2,
    name: 'Master — Tier 2',
    shortName: 'Master',
    badgeLabel: 'MASTER',
    tagline: 'Royal Amethyst Satin · Unlimited analysis & Zone 3 Citadel',
    monthlyPrice: '$8.99',
    yearlyPrice: '$69.99',
    yearlySavings: 'Save 35%',
    palette: {
      bg: '#0E0A1A',
      surface: '#19122B',
      accent: '#8B5CF6',
      accentSecondary: '#F59E0B',
      badgeText: '#EDE9FE',
    },
    boardThemeIds: ['emerald', 'wood', 'walnut', 'oceanic', 'amethyst', 'mahogany'],
    botUnlockCount: 8,
    maxRoadwayZone: 3,
    dailyQuotas: {
      reviews: Number.POSITIVE_INFINITY,
      puzzles: Number.POSITIVE_INFINITY,
      hintsPerGame: Number.POSITIVE_INFINITY,
    },
    perks: [
      'Royal Amethyst & Gold UI theme + Amethyst Dusk & Mahogany boards',
      'Unlocks Master Aria (1600 Elo) & rival post-game breakdown quotes',
      'Zone 3 Puzzle Roadway (Alpine Citadel, Steps 15–21) + Boss retry shield',
      'Unlimited post-game reviews, Multi-PV top-3 lines & Analysis Sandbox',
      'Opening Trainer, Endgame Drills, Daily Warm-Up & Mistake Tracker',
      'Switchable UI theme across Club, Tactician & Master',
    ],
  },
  sovereign: {
    id: 'sovereign',
    rank: 3,
    name: 'Sovereign — Tier 3',
    shortName: 'Sovereign',
    badgeLabel: 'SOVEREIGN',
    tagline: 'Obsidian & Molten Gold · Full 28-step Spire & Grandmaster bots',
    monthlyPrice: '$14.99',
    yearlyPrice: '$119.99',
    yearlySavings: 'Save 33%',
    palette: {
      bg: '#08080A',
      surface: '#141210',
      accent: '#EAB308',
      accentSecondary: '#E11D48',
      badgeText: '#FEF08A',
    },
    boardThemeIds: [
      'emerald',
      'wood',
      'walnut',
      'obsidian',
      'oceanic',
      'amethyst',
      'mahogany',
      'ivory',
    ],
    botUnlockCount: 10,
    maxRoadwayZone: 4,
    dailyQuotas: {
      reviews: Number.POSITIVE_INFINITY,
      puzzles: Number.POSITIVE_INFINITY,
      hintsPerGame: Number.POSITIVE_INFINITY,
    },
    perks: [
      'Obsidian & Molten Gold UI with rotating gold-foil crown frame',
      'All 10 bots including Grandmaster Rex (2000) & Sovereign Aurelia (2450)',
      'All 4 Puzzle Roadway biomes (Astral Spire, Steps 22–28)',
      'All 8 luxury board themes unlocked',
      'Max-depth engine diagnostics, Sovereign Milestone Share Cards & Gift QR',
      'Switch freely between all 4 Crownline UI themes anytime',
    ],
  },
};

export const TIER_LIST: readonly TierConfig[] = TIER_ORDER.map((id) => TIER_CONFIGS[id]);

export const FEATURE_MIN_TIER: Record<FeatureKey, SubscriptionTier> = {
  pro_bots: 'tactician',
  danger_radar: 'tactician',
  unlimited_hints: 'tactician',
  opening_meter: 'tactician',
  personal_puzzles: 'tactician',
  pro_themes: 'tactician',
  unlimited_reviews: 'master',
  mistake_tracker: 'master',
  opening_trainer: 'master',
  endgame_drills: 'master',
  daily_warmup: 'master',
  analysis_sandbox: 'master',
};

// Backward-compatible exports for existing UI callers (preserved until M6)
export const FREE_DAILY_LIMITS = {
  reviews: TIER_CONFIGS.free.dailyQuotas.reviews,
  puzzles: TIER_CONFIGS.free.dailyQuotas.puzzles,
  hintsPerGame: TIER_CONFIGS.free.dailyQuotas.hintsPerGame,
} as const;

export const PRICING = {
  monthlyPrice: TIER_CONFIGS.tactician.monthlyPrice,
  yearlyPrice: TIER_CONFIGS.tactician.yearlyPrice,
  yearlySavings: TIER_CONFIGS.tactician.yearlySavings ?? 'Save 33%',
  stripeMonthlyUrl: import.meta.env.VITE_STRIPE_MONTHLY_URL as string | undefined,
  stripeYearlyUrl: import.meta.env.VITE_STRIPE_YEARLY_URL as string | undefined,
};

export const FEATURE_COMPARISON: Array<{
  label: string;
  free: string;
  pro: string;
  tactician?: string;
  master?: string;
  sovereign?: string;
}> = [
  {
    label: 'Online 1v1 & Local Pass-and-Play',
    free: 'Unlimited',
    pro: 'Unlimited',
    tactician: 'Unlimited',
    master: 'Unlimited',
    sovereign: 'Unlimited',
  },
  {
    label: 'Friend System, Codes & H2H History',
    free: 'Included',
    pro: 'Included',
    tactician: 'Included',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Elo-Calibrated Bots',
    free: '6 Bots (250–1000 Elo)',
    pro: 'All Bots (up to 2450 GM)',
    tactician: '7 Bots (up to 1300)',
    master: '8 Bots (up to 1600)',
    sovereign: 'All 10 Bots (up to 2450)',
  },
  {
    label: 'Puzzle Roadway Biomes',
    free: 'Zone 1 (Steps 1–7)',
    pro: 'Zones 2–4 (up to 28 steps)',
    tactician: 'Zones 1–2 (Steps 1–14)',
    master: 'Zones 1–3 (Steps 1–21)',
    sovereign: 'All 4 Zones (Steps 1–28)',
  },
  {
    label: 'Live Move Grading & Blunder Guard',
    free: 'Included',
    pro: 'Included',
    tactician: 'Included',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Smart Hints in Bot Games',
    free: '3 per game',
    pro: 'Unlimited 2-Step Hints',
    tactician: 'Unlimited',
    master: 'Unlimited',
    sovereign: 'Unlimited',
  },
  {
    label: 'Danger Radar & Opening Meter',
    free: '—',
    pro: 'Included',
    tactician: 'Included',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Post-Game Reviews',
    free: '3 per day',
    pro: '10/day – Unlimited',
    tactician: '10 per day',
    master: 'Unlimited + Mistake Tracker',
    sovereign: 'Unlimited + Max-Depth',
  },
  {
    label: 'Starter Puzzle Packs',
    free: '15 per day',
    pro: 'Unlimited',
    tactician: 'Unlimited',
    master: 'Unlimited',
    sovereign: 'Unlimited',
  },
  {
    label: 'Fix Your Mistakes Auto-Puzzle Deck',
    free: '—',
    pro: 'Included',
    tactician: 'Included',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Opening Trainer, Endgame Drills & Warm-Up',
    free: '—',
    pro: 'Included',
    tactician: '—',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Analysis Sandbox & PGN Export',
    free: '—',
    pro: 'Included',
    tactician: '—',
    master: 'Included',
    sovereign: 'Included',
  },
  {
    label: 'Adaptive UI & Board Themes',
    free: 'Club Slate · 2 Boards',
    pro: 'Up to Sovereign Gold · 8 Boards',
    tactician: 'Oceanic Glass · 4 Boards',
    master: 'Royal Amethyst · 6 Boards',
    sovereign: 'Obsidian Gold · All 8 Boards',
  },
];
