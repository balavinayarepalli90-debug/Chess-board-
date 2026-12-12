import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  type FeatureKey, type Plan, type PremiumPlan,
  FREE_DAILY_LIMITS, hasBot, hasFeature, includesPlan,
} from '../config/pricing';
import { getLocalDateString, useChessStore } from '../storage/store';
import type { BotProfile } from '../types/chess';
import { lookupCode } from './codes';

interface EntitlementsContextValue {
  plan: Plan;
  isPro: boolean;
  canPlayBot: (bot: BotProfile) => boolean;
  canUseFeature: (key: FeatureKey) => boolean;
  remainingDailyReviews: number;
  remainingDailyPuzzles: number;
  consumeDailyQuota: (type: 'reviews' | 'puzzles') => boolean;
  upgradeModalOpen: boolean;
  upgradeTriggerFeature: FeatureKey | null;
  openUpgradeModal: (triggerFeature?: FeatureKey) => void;
  closeUpgradeModal: () => void;
  redeemCode: (code: string) => Promise<PremiumPlan | null>;
}

const EntitlementsContext = createContext<EntitlementsContextValue | null>(null);

export const EntitlementsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { store, updateSubscription } = useChessStore();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeTriggerFeature, setUpgradeTriggerFeature] = useState<FeatureKey | null>(null);

  const { plan, dailyUsage } = store.subscription;
  const canPlayBot = useCallback((bot: BotProfile) => hasBot(plan, bot), [plan]);
  const canUseFeature = useCallback((key: FeatureKey) => hasFeature(plan, key), [plan]);
  const unlimitedReviews = canUseFeature('unlimited_reviews');
  const reviewsUsed = dailyUsage.date === getLocalDateString() ? dailyUsage.reviewsUsed : 0;
  const remainingDailyReviews = unlimitedReviews
    ? Infinity
    : Math.max(0, FREE_DAILY_LIMITS.reviews - reviewsUsed);

  const consumeDailyQuota = useCallback(
    (type: 'reviews' | 'puzzles'): boolean => {
      if (type === 'puzzles' || unlimitedReviews) return true;
      const date = getLocalDateString();
      const used = dailyUsage.date === date ? dailyUsage.reviewsUsed : 0;
      if (used >= FREE_DAILY_LIMITS.reviews) return false;
      updateSubscription(prev => ({
        ...prev,
        dailyUsage: { date, reviewsUsed: used + 1, puzzlesUsed: 0 },
      }));
      return true;
    },
    [unlimitedReviews, dailyUsage, updateSubscription]
  );

  const openUpgradeModal = useCallback((triggerFeature?: FeatureKey) => {
    setUpgradeTriggerFeature(triggerFeature ?? null);
    setUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setUpgradeModalOpen(false);
    setUpgradeTriggerFeature(null);
  }, []);

  const redeemCode = useCallback(async (code: string) => {
    const tier = await lookupCode(code);
    if (!tier) return null;
    updateSubscription(prev => includesPlan(prev.plan, tier)
      ? prev
      : { ...prev, plan: tier, billingCycle: null, trialEndsAt: null }
    );
    return tier;
  }, [updateSubscription]);

  return React.createElement(
    EntitlementsContext.Provider,
    {
      value: {
        plan,
        isPro: includesPlan(plan, 'pro'),
        canPlayBot,
        canUseFeature,
        remainingDailyReviews,
        remainingDailyPuzzles: Infinity,
        consumeDailyQuota,
        upgradeModalOpen,
        upgradeTriggerFeature,
        openUpgradeModal,
        closeUpgradeModal,
        redeemCode,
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
