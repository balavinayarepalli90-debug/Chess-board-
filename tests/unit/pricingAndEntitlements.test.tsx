import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { act } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import {
  TIER_CONFIGS,
  TIER_LIST,
  TIER_ORDER,
  getTierIndex,
  tierSatisfies,
} from '../../src/config/pricing';
import { StoreProvider } from '../../src/storage/store';
import {
  EntitlementsContextValue,
  EntitlementsProvider,
  useEntitlements,
} from '../../src/billing/useEntitlements';

describe('4-tier pricing configuration', () => {
  it('defines all 4 tiers in ascending rank order with complete metadata', () => {
    expect(TIER_ORDER).toEqual(['free', 'tactician', 'master', 'sovereign']);
    expect(TIER_LIST).toHaveLength(4);

    for (let i = 0; i < TIER_ORDER.length; i++) {
      const id = TIER_ORDER[i];
      const cfg = TIER_CONFIGS[id];
      expect(cfg.id).toBe(id);
      expect(cfg.rank).toBe(i);
      expect(cfg.perks.length).toBeGreaterThanOrEqual(5);
      expect(cfg.palette.bg).toMatch(/^#/);
      expect(cfg.palette.accent).toMatch(/^#/);
      expect(cfg.maxRoadwayZone).toBe(i + 1);
    }

    // Free tier remains genuinely strong
    expect(TIER_CONFIGS.free.botUnlockCount).toBe(6);
    expect(TIER_CONFIGS.free.maxRoadwayZone).toBe(1);
    expect(TIER_CONFIGS.free.boardThemeIds.length).toBeGreaterThanOrEqual(2);
    expect(TIER_CONFIGS.free.dailyQuotas.reviews).toBeGreaterThanOrEqual(3);
    expect(TIER_CONFIGS.free.dailyQuotas.puzzles).toBeGreaterThanOrEqual(15);
  });

  it('evaluates tierSatisfies and getTierIndex accurately', () => {
    expect(getTierIndex('free')).toBe(0);
    expect(getTierIndex('tactician')).toBe(1);
    expect(getTierIndex('master')).toBe(2);
    expect(getTierIndex('sovereign')).toBe(3);

    expect(tierSatisfies('free', 'free')).toBe(true);
    expect(tierSatisfies('free', 'tactician')).toBe(false);
    expect(tierSatisfies('master', 'tactician')).toBe(true);
    expect(tierSatisfies('master', 'sovereign')).toBe(false);
    expect(tierSatisfies('sovereign', 'sovereign')).toBe(true);
  });
});

describe('EntitlementsProvider & useEntitlements', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.tier;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderEntitlements(): { getCurrent: () => EntitlementsContextValue } {
    let latest: EntitlementsContextValue | null = null;
    const Probe: React.FC = () => {
      latest = useEntitlements();
      return null;
    };

    act(() => {
      root.render(
        React.createElement(
          StoreProvider,
          null,
          React.createElement(EntitlementsProvider, null, React.createElement(Probe))
        )
      );
    });

    return {
      getCurrent: () => {
        if (!latest) throw new Error('Entitlements not mounted');
        return latest;
      },
    };
  }

  it('starts new users on free tier and syncs document.documentElement.dataset.tier', () => {
    const { getCurrent } = renderEntitlements();
    const ent = getCurrent();

    expect(ent.tier).toBe('free');
    expect(ent.activeThemeTier).toBe('free');
    expect(ent.unlockedTiers).toEqual(['free']);
    expect(ent.isPro).toBe(false);
    expect(ent.hasTier('free')).toBe(true);
    expect(ent.hasTier('tactician')).toBe(false);
    expect(ent.remainingDailyReviews).toBe(3);
    expect(ent.remainingDailyPuzzles).toBe(15);
    expect(document.documentElement.dataset.tier).toBe('free');
  });

  it('rejects switching to an un-unlocked theme tier', () => {
    const { getCurrent } = renderEntitlements();

    act(() => {
      getCurrent().setActiveThemeTier('sovereign');
    });

    expect(getCurrent().activeThemeTier).toBe('free');
    expect(document.documentElement.dataset.tier).toBe('free');
  });

  it('upgrades tier, DOM dataset.tier, and entitlements on valid redeemCode and allows switching unlocked themes', () => {
    const { getCurrent } = renderEntitlements();

    let result;
    act(() => {
      result = getCurrent().redeemCode('CRWN-MSTR-2026');
    });

    expect(result).toMatchObject({
      valid: true,
      tier: 'master',
      normalizedCode: 'CRWN-MSTR-2026',
    });

    const afterMaster = getCurrent();
    expect(afterMaster.tier).toBe('master');
    expect(afterMaster.activeThemeTier).toBe('master');
    expect(afterMaster.isPro).toBe(true);
    expect(afterMaster.hasTier('tactician')).toBe(true);
    expect(afterMaster.hasTier('master')).toBe(true);
    expect(afterMaster.hasTier('sovereign')).toBe(false);
    expect(afterMaster.remainingDailyReviews).toBe(Number.POSITIVE_INFINITY);
    expect(afterMaster.maxRoadwayZone).toBe(3);
    expect(document.documentElement.dataset.tier).toBe('master');

    // Switch theme down to tactician (unlocked) -> succeeds
    act(() => {
      getCurrent().setActiveThemeTier('tactician');
    });
    expect(getCurrent().activeThemeTier).toBe('tactician');
    expect(document.documentElement.dataset.tier).toBe('tactician');

    // Attempt switch to sovereign (not yet unlocked) -> ignored
    act(() => {
      getCurrent().setActiveThemeTier('sovereign');
    });
    expect(getCurrent().activeThemeTier).toBe('tactician');
    expect(document.documentElement.dataset.tier).toBe('tactician');

    // Re-redeeming same code is rejected
    let dupResult;
    act(() => {
      dupResult = getCurrent().redeemCode('crwn-mstr-2026');
    });
    expect(dupResult).toMatchObject({ valid: false, reason: 'already_redeemed' });
  });

  it('enforces daily quotas on Free tier and consumes them accurately', () => {
    const { getCurrent } = renderEntitlements();

    for (let i = 0; i < 3; i++) {
      let ok = false;
      act(() => {
        ok = getCurrent().consumeDailyQuota('reviews');
      });
      expect(ok).toBe(true);
    }

    expect(getCurrent().remainingDailyReviews).toBe(0);

    let fourth = true;
    act(() => {
      fourth = getCurrent().consumeDailyQuota('reviews');
    });
    expect(fourth).toBe(false);
  });
});
