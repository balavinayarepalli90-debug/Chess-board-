import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import {
  FEATURE_MIN_TIER,
  FeatureKey,
  SubscriptionTier,
  TIER_CONFIGS,
  TierConfig,
  tierSatisfies,
} from '../config/pricing';
import { RedeemValidationResult } from './redeemCodes';
import { getLocalDateString, useChessStore } from '../storage/store';

export interface EntitlementsContextValue {
  // 4-tier Crownline API
  tier: SubscriptionTier;
  unlockedTiers: SubscriptionTier[];
  activeThemeTier: SubscriptionTier;
  setActiveThemeTier: (tier: SubscriptionTier) => void;
  redeemCode: (rawCode: string) => RedeemValidationResult;
  redeemedCodes: string[];
  hasTier: (minTier: SubscriptionTier) => boolean;
  tierConfig: TierConfig;
  maxRoadwayZone: 1 | 2 | 3 | 4;
  unlockedBoardThemes: readonly string[];
  botUnlockCount: number;
  dailyReviewLimit: number;
  dailyPuzzleLimit: number;
  hintsPerGameLimit: number;

  // Backward-compatible API
  isPro: boolean;
  canUseFeature: (key: FeatureKey) => boolean;
  remainingDailyReviews: number; // Infinity when unlimited
  remainingDailyPuzzles: number; // Infinity when unlimited
  consumeDailyQuota: (type: 'reviews' | 'puzzles') => boolean;
  upgradeModalOpen: boolean;
  upgradeTriggerFeature: FeatureKey | null;
  openUpgradeModal: (triggerFeature?: FeatureKey) => void;
  closeUpgradeModal: () => void;
  activateProDemo: (cycle?: 'monthly' | 'yearly') => void;
  toggleDemoPlan: () => void;
}

const EntitlementsContext = createContext<EntitlementsContextValue | null>(null);

export const EntitlementsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { store, updateSubscription, redeemSubscriptionCode, setActiveThemeTier } = useChessStore();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeTriggerFeature, setUpgradeTriggerFeature] = useState<FeatureKey | null>(null);

  const tier = store.subscription.tier;
  const unlockedTiers = store.subscription.unlockedTiers;
  const activeThemeTier = store.subscription.activeThemeTier;
  const redeemedCodes = store.subscription.redeemedCodes;
  const tierConfig = TIER_CONFIGS[tier];

  // Sync root data-tier attribute for 4-tier CSS custom properties
  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.tier = activeThemeTier;
    }
  }, [activeThemeTier]);

  const isPro = useMemo(() => {
    if (tier !== 'free') return true;
    if (store.subscription.plan === 'pro') return true;
    if (store.subscription.trialEndsAt) {
      return new Date(store.subscription.trialEndsAt).getTime() > Date.now();
    }
    return false;
  }, [tier, store.subscription.plan, store.subscription.trialEndsAt]);

  const hasTier = useCallback(
    (minTier: SubscriptionTier): boolean => {
      return tierSatisfies(tier, minTier);
    },
    [tier]
  );

  const today = getLocalDateString();
  const reviewsUsedToday =
    store.subscription.dailyUsage.date === today ? store.subscription.dailyUsage.reviewsUsed : 0;
  const puzzlesUsedToday =
    store.subscription.dailyUsage.date === today ? store.subscription.dailyUsage.puzzlesUsed : 0;

  const dailyReviewLimit = tierConfig.dailyQuotas.reviews;
  const dailyPuzzleLimit = tierConfig.dailyQuotas.puzzles;
  const hintsPerGameLimit = tierConfig.dailyQuotas.hintsPerGame;

  const remainingDailyReviews = Number.isFinite(dailyReviewLimit)
    ? Math.max(0, dailyReviewLimit - reviewsUsedToday)
    : Number.POSITIVE_INFINITY;

  const remainingDailyPuzzles = Number.isFinite(dailyPuzzleLimit)
    ? Math.max(0, dailyPuzzleLimit - puzzlesUsedToday)
    : Number.POSITIVE_INFINITY;

  const canUseFeature = useCallback(
    (key: FeatureKey): boolean => {
      const minTier = FEATURE_MIN_TIER[key];
      if (tierSatisfies(tier, minTier)) return true;
      // Preserve active trial access if trial is running on free tier
      if (tier === 'free' && isPro) return true;
      return false;
    },
    [tier, isPro]
  );

  const consumeDailyQuota = useCallback(
    (type: 'reviews' | 'puzzles'): boolean => {
      const limit = type === 'reviews' ? dailyReviewLimit : dailyPuzzleLimit;
      if (!Number.isFinite(limit)) return true;

      const nowDate = getLocalDateString();
      const used =
        store.subscription.dailyUsage.date === nowDate
          ? type === 'reviews'
            ? store.subscription.dailyUsage.reviewsUsed
            : store.subscription.dailyUsage.puzzlesUsed
          : 0;

      if (used >= limit) return false;

      updateSubscription((prev) => {
        const base =
          prev.dailyUsage.date === nowDate
            ? prev.dailyUsage
            : { date: nowDate, reviewsUsed: 0, puzzlesUsed: 0 };
        return {
          ...prev,
          dailyUsage: {
            ...base,
            reviewsUsed: type === 'reviews' ? base.reviewsUsed + 1 : base.reviewsUsed,
            puzzlesUsed: type === 'puzzles' ? base.puzzlesUsed + 1 : base.puzzlesUsed,
          },
        };
      });
      return true;
    },
    [dailyReviewLimit, dailyPuzzleLimit, store.subscription.dailyUsage, updateSubscription]
  );

  const openUpgradeModal = useCallback((triggerFeature?: FeatureKey) => {
    setUpgradeTriggerFeature(triggerFeature ?? null);
    setUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setUpgradeModalOpen(false);
    setUpgradeTriggerFeature(null);
  }, []);

  const activateProDemo = useCallback(
    (cycle: 'monthly' | 'yearly' = 'yearly') => {
      const trialEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      updateSubscription((prev) => {
        const nextUnlocked = prev.unlockedTiers.includes('tactician')
          ? prev.unlockedTiers
          : (['free', 'tactician', ...prev.unlockedTiers.filter((t) => t !== 'free' && t !== 'tactician')] as SubscriptionTier[]);
        const nextTier: SubscriptionTier = prev.tier === 'free' ? 'tactician' : prev.tier;
        return {
          ...prev,
          plan: 'pro',
          tier: nextTier,
          unlockedTiers: nextUnlocked,
          activeThemeTier: prev.activeThemeTier === 'free' ? nextTier : prev.activeThemeTier,
          billingCycle: cycle,
          trialEndsAt: trialEnd,
        };
      });
      setUpgradeModalOpen(false);
    },
    [updateSubscription]
  );

  const toggleDemoPlan = useCallback(() => {
    updateSubscription((prev) => {
      const currentlyPaid = prev.tier !== 'free' || prev.plan === 'pro';
      if (currentlyPaid) {
        return {
          ...prev,
          plan: 'free',
          tier: 'free',
          unlockedTiers: ['free'],
          activeThemeTier: 'free',
          billingCycle: null,
          trialEndsAt: null,
        };
      }
      return {
        ...prev,
        plan: 'pro',
        tier: 'tactician',
        unlockedTiers: ['free', 'tactician'],
        activeThemeTier: 'tactician',
        billingCycle: 'yearly',
        trialEndsAt: null,
      };
    });
  }, [updateSubscription]);

  return React.createElement(
    EntitlementsContext.Provider,
    {
      value: {
        tier,
        unlockedTiers,
        activeThemeTier,
        setActiveThemeTier,
        redeemCode: redeemSubscriptionCode,
        redeemedCodes,
        hasTier,
        tierConfig,
        maxRoadwayZone: tierConfig.maxRoadwayZone,
        unlockedBoardThemes: tierConfig.boardThemeIds,
        botUnlockCount: tierConfig.botUnlockCount,
        dailyReviewLimit,
        dailyPuzzleLimit,
        hintsPerGameLimit,
        isPro,
        canUseFeature,
        remainingDailyReviews,
        remainingDailyPuzzles,
        consumeDailyQuota,
        upgradeModalOpen,
        upgradeTriggerFeature,
        openUpgradeModal,
        closeUpgradeModal,
        activateProDemo,
        toggleDemoPlan,
      },
    },
    children
  );
};

export function useEntitlements(): EntitlementsContextValue {
  const ctx = useContext(EntitlementsContext);
  if (!ctx) throw new Error('useEntitlements must be used within EntitlementsProvider');
  return ctx;
}
