import { describe, it, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY,
  applyGameRecord,
  applyRedeemCode,
  applyRoadwayProgress,
  createDefaultStore,
  loadStore,
  migrateStore,
  saveStore,
} from '../../src/storage/store';
import { StoredGame } from '../../src/types/chess';

function makeGame(overrides: Partial<StoredGame> = {}): StoredGame {
  return {
    id: `game-${Math.random().toString(36).slice(2, 8)}`,
    date: '2026-12-12T12:00:00.000Z',
    mode: 'bot',
    opponentName: 'Rookie Ray',
    opponentElo: 350,
    botId: 'rookie-ray',
    playerColor: 'w',
    result: 'win',
    termination: 'Checkmate',
    timeControlLabel: 'Untimed',
    pgn: '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#',
    mistakeCategories: {},
    moveCount: 7,
    ...overrides,
  };
}

describe('Crownline store & migration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates a clean default store on free tier with 329 Elo and seeded ratingHistory', () => {
    const store = createDefaultStore();
    expect(store.profile.estimatedElo).toBe(329);
    expect(store.profile.ratedGamesPlayed).toBe(0);
    expect(store.subscription.tier).toBe('free');
    expect(store.subscription.plan).toBe('free');
    expect(store.subscription.unlockedTiers).toEqual(['free']);
    expect(store.subscription.activeThemeTier).toBe('free');
    expect(store.subscription.redeemedCodes).toEqual([]);
    expect(store.ratingHistory).toHaveLength(1);
    expect(store.ratingHistory[0].elo).toBe(329);
    expect(store.ratingHistory[0].source).toBe('initial');
    expect(store.roadwayProgress).toEqual({});
    expect(store.milestones).toEqual([]);
  });

  it('never auto-grants Pro to brand-new users on loadStore', () => {
    const loaded = loadStore();
    expect(loaded.subscription.tier).toBe('free');
    expect(loaded.subscription.plan).toBe('free');
    expect(localStorage.getItem('chess_coach_pro_granted_v1')).toBeNull();
  });

  it('safely migrates legacy v1 chess_coach_v1 payloads preserving games, friends, Elo, and personalPuzzles', () => {
    const legacyV1 = {
      profile: {
        displayName: 'Bala',
        friendCode: 'CB-7777',
        estimatedElo: 540,
        boardTheme: 'walnut',
        autoQueen: true,
        soundEnabled: false,
        trainingAids: {
          coachMode: true,
          blunderGuard: true,
          dangerRadar: true,
          cctChecklist: false,
          openingMeter: true,
        },
      },
      friends: [
        {
          id: 'fr-1',
          friendCode: 'CB-ABCD',
          peerId: 'chessboard-user-CB-ABCD',
          name: 'Alex',
          note: 'Club rival',
          wins: 2,
          draws: 1,
          losses: 0,
          lastPlayedAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      subscription: {
        plan: 'pro',
        billingCycle: 'yearly',
        trialEndsAt: null,
        dailyUsage: { date: '2020-01-01', reviewsUsed: 5, puzzlesUsed: 20 },
      },
      games: [makeGame({ id: 'legacy-g1', moveCount: 12 })],
      personalPuzzles: [
        {
          id: 'pp-1',
          fen: '8/8/8/8/8/8/8/4K2k w - - 0 1',
          solutionUci: ['e1d1'],
          theme: 'king_safety',
          explanation: 'Keep king active',
          sourceGameId: 'legacy-g1',
          solvedCount: 1,
          lastAttempt: null,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      botProgress: { 'rookie-ray': { wins: 3, draws: 0, losses: 1 } },
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyV1));
    const migrated = loadStore();

    expect(migrated.profile.displayName).toBe('Bala');
    expect(migrated.profile.estimatedElo).toBe(540);
    expect(migrated.profile.ratedGamesPlayed).toBe(1);
    expect(migrated.friends).toHaveLength(1);
    expect(migrated.games).toHaveLength(1);
    expect(migrated.personalPuzzles).toHaveLength(1);
    expect(migrated.botProgress['rookie-ray'].wins).toBe(3);

    // Legacy plan: 'pro' migrates cleanly to tactician
    expect(migrated.subscription.tier).toBe('tactician');
    expect(migrated.subscription.plan).toBe('pro');
    expect(migrated.subscription.unlockedTiers).toEqual(['free', 'tactician']);
    expect(migrated.subscription.activeThemeTier).toBe('tactician');

    // Seeded ratingHistory uses preserved Elo
    expect(migrated.ratingHistory).toHaveLength(1);
    expect(migrated.ratingHistory[0].elo).toBe(540);
    expect(migrated.roadwayProgress).toEqual({});
    expect(migrated.milestones).toEqual([]);
  });

  it('handles corrupted or partial localStorage payloads without throwing', () => {
    expect(migrateStore(null).profile.estimatedElo).toBe(329);
    expect(migrateStore('not-an-object').subscription.tier).toBe('free');
    expect(migrateStore({ profile: null, games: 'corrupt', subscription: 42 }).games).toEqual([]);

    localStorage.setItem(STORAGE_KEY, '{broken json');
    const recovered = loadStore();
    expect(recovered.profile.estimatedElo).toBe(329);
    expect(recovered.subscription.tier).toBe('free');
  });

  it('updates Elo, ratedGamesPlayed, ratingHistory, and emits a promotion milestone on title cross', () => {
    const base = createDefaultStore();
    const nearPromo = {
      ...base,
      profile: { ...base.profile, estimatedElo: 390, ratedGamesPlayed: 4 },
    };

    const game = makeGame({ id: 'promo-game-1', opponentElo: 420, result: 'win', moveCount: 16 });
    const next = applyGameRecord(nearPromo, game);

    expect(next.profile.estimatedElo).toBeGreaterThanOrEqual(400);
    expect(next.profile.ratedGamesPlayed).toBe(5);
    expect(next.ratingHistory).toHaveLength(2);
    expect(next.ratingHistory[1].gameId).toBe('promo-game-1');
    expect(next.ratingHistory[1].elo).toBe(next.profile.estimatedElo);
    expect(next.milestones).toHaveLength(1);
    expect(next.milestones[0].type).toBe('title_promotion');
    expect(next.milestones[0].titleCode).toBe('SQR');
  });

  it('skips Elo updates for aborted games with moveCount < 4', () => {
    const base = createDefaultStore();
    const aborted = makeGame({ id: 'abort-1', moveCount: 3, result: 'loss' });
    const next = applyGameRecord(base, aborted);

    expect(next.profile.estimatedElo).toBe(329);
    expect(next.profile.ratedGamesPlayed).toBe(0);
    expect(next.ratingHistory).toHaveLength(1);
    expect(next.games).toHaveLength(1);
  });

  it('does NOT double-count Elo, botProgress, or ratingHistory when re-saving an existing game id (ReviewView)', () => {
    const base = createDefaultStore();
    const game = makeGame({ id: 'review-target-1', opponentElo: 350, result: 'win', moveCount: 20 });

    const afterSave = applyGameRecord(base, game);
    const eloAfterFirst = afterSave.profile.estimatedElo;
    expect(eloAfterFirst).toBe(350);
    expect(afterSave.profile.ratedGamesPlayed).toBe(1);
    expect(afterSave.botProgress['rookie-ray'].wins).toBe(1);
    expect(afterSave.ratingHistory).toHaveLength(2);

    // Simulate ReviewView saving accuracy & mistakeCategories onto the same game.id
    const afterReview = applyGameRecord(afterSave, {
      ...game,
      accuracy: 88.5,
      estimatedGameElo: 620,
      mistakeCategories: { hanging_piece: 1 },
    });

    expect(afterReview.profile.estimatedElo).toBe(eloAfterFirst);
    expect(afterReview.profile.ratedGamesPlayed).toBe(1);
    expect(afterReview.botProgress['rookie-ray'].wins).toBe(1);
    expect(afterReview.ratingHistory).toHaveLength(2);
    expect(afterReview.games).toHaveLength(1);
    expect(afterReview.games[0].accuracy).toBe(88.5);
  });

  it('persists roadwayProgress keeping highest stars and fastest bestTimeMs', () => {
    let store = createDefaultStore();
    store = applyRoadwayProgress(store, 'node-1', { stars: 2, timeMs: 14000 });
    expect(store.roadwayProgress['node-1']).toEqual({
      completed: true,
      stars: 2,
      attempts: 1,
      bestTimeMs: 14000,
    });

    // Second attempt: fewer stars, slower time -> keeps best stars (2) and best time (14000)
    store = applyRoadwayProgress(store, 'node-1', { stars: 1, timeMs: 19000 });
    expect(store.roadwayProgress['node-1']).toEqual({
      completed: true,
      stars: 2,
      attempts: 2,
      bestTimeMs: 14000,
    });

    // Third attempt: 3 stars, faster time -> upgrades both
    store = applyRoadwayProgress(store, 'node-1', { stars: 3, timeMs: 9500 });
    expect(store.roadwayProgress['node-1']).toEqual({
      completed: true,
      stars: 3,
      attempts: 3,
      bestTimeMs: 9500,
    });

    saveStore(store);
    const reloaded = loadStore();
    expect(reloaded.roadwayProgress['node-1']).toEqual(store.roadwayProgress['node-1']);
  });

  it('applies redeem codes cleanly and records tier_unlock milestone', () => {
    const base = createDefaultStore();
    const { nextStore, result } = applyRedeemCode(base, 'CRWN-SVRN-2026');
    expect(result.valid).toBe(true);
    expect(nextStore.subscription.tier).toBe('sovereign');
    expect(nextStore.subscription.unlockedTiers).toEqual([
      'free',
      'tactician',
      'master',
      'sovereign',
    ]);
    expect(nextStore.subscription.activeThemeTier).toBe('sovereign');
    expect(nextStore.subscription.redeemedCodes).toEqual(['CRWN-SVRN-2026']);
    expect(nextStore.milestones[0]?.type).toBe('tier_unlock');
  });
});
