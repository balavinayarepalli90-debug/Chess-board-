import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { FeatureKey, FREE_DAILY_LIMITS } from '../config/pricing';
import { getLocalDateString, useChessStore } from '../storage/store';

interface EntitlementsContextValue {
  isPro: boolean;
  canUseFeature: (key: FeatureKey) => boolean;
  remainingDailyReviews: number; // Infinity when Pro
  remainingDailyPuzzles: number; // Infinity when Pro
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
  const { store, updateSubscription } = useChessStore();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeTriggerFeature, setUpgradeTriggerFeature] = useState<FeatureKey | null>(null);

  const isPro = useMemo(() => {
    if (store.subscription.plan === 'pro') return true;
    if (store.subscription.trialEndsAt) {
      return new Date(store.subscription.trialEndsAt).getTime() > Date.now();
    }
    return false;
  }, [store.subscription]);

  const today = getLocalDateString();
  const reviewsUsedToday =
    store.subscription.dailyUsage.date === today ? store.subscription.dailyUsage.reviewsUsed : 0;
  const puzzlesUsedToday =
    store.subscription.dailyUsage.date === today ? store.subscription.dailyUsage.puzzlesUsed : 0;

  const remainingDailyReviews = isPro
    ? Number.POSITIVE_INFINITY
    : Math.max(0, FREE_DAILY_LIMITS.reviews - reviewsUsedToday);

  const remainingDailyPuzzles = isPro
    ? Number.POSITIVE_INFINITY
    : Math.max(0, FREE_DAILY_LIMITS.puzzles - puzzlesUsedToday);

  const canUseFeature = useCallback(
    (_key: FeatureKey): boolean => {
      return isPro;
    },
    [isPro]
  );

  const consumeDailyQuota = useCallback(
    (type: 'reviews' | 'puzzles'): boolean => {
      if (isPro) return true;
      const nowDate = getLocalDateString();
      const used =
        store.subscription.dailyUsage.date === nowDate
          ? type === 'reviews'
            ? store.subscription.dailyUsage.reviewsUsed
            : store.subscription.dailyUsage.puzzlesUsed
          : 0;
      const limit = type === 'reviews' ? FREE_DAILY_LIMITS.reviews : FREE_DAILY_LIMITS.puzzles;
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
    [isPro, store.subscription.dailyUsage, updateSubscription]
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
      updateSubscription((prev) => ({
        ...prev,
        plan: 'pro',
        billingCycle: cycle,
        trialEndsAt: trialEnd,
      }));
      setUpgradeModalOpen(false);
    },
    [updateSubscription]
  );

  const toggleDemoPlan = useCallback(() => {
    updateSubscription((prev) => ({
      ...prev,
      plan: prev.plan === 'pro' ? 'free' : 'pro',
      billingCycle: prev.plan === 'pro' ? null : 'yearly',
      trialEndsAt: null,
    }));
  }, [updateSubscription]);

  return React.createElement(
    EntitlementsContext.Provider,
    {
      value: {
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
