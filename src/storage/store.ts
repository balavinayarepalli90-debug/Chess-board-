import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  BoardThemeId,
  ChessCoachStore,
  FriendRecord,
  MilestoneRecord,
  PersonalPuzzle,
  RatingHistoryPoint,
  RedeemedCodeRecord,
  RoadwayNodeRecord,
  StoredGame,
  SubscriptionState,
  SubscriptionTier,
  UserProfile,
} from '../types/chess';
import { soundEngine } from '../audio/sound';
import { calculateEloUpdate, RATING_FLOOR, STARTING_ELO } from '../rating/elo';
import { getTierIndex, TIER_ORDER } from '../config/pricing';
import { RedeemValidationResult, validateRedeemCode } from '../billing/redeemCodes';

export const STORAGE_KEY = 'chess_coach_v1';

const VALID_BOARD_THEMES: readonly BoardThemeId[] = ['emerald', 'wood', 'walnut', 'obsidian'];

function isValidTier(value: unknown): value is SubscriptionTier {
  return typeof value === 'string' && (TIER_ORDER as readonly string[]).includes(value);
}

function isValidBoardTheme(value: unknown): value is BoardThemeId {
  return typeof value === 'string' && (VALID_BOARD_THEMES as readonly string[]).includes(value);
}

function getCumulativeTiersUpTo(tier: SubscriptionTier): SubscriptionTier[] {
  const maxIdx = getTierIndex(tier);
  return TIER_ORDER.slice(0, maxIdx + 1) as SubscriptionTier[];
}

function normalizeUnlockedTiers(
  tiers: readonly SubscriptionTier[],
  ensureTier: SubscriptionTier
): SubscriptionTier[] {
  const set = new Set<SubscriptionTier>(['free', ensureTier]);
  for (const t of tiers) {
    if (isValidTier(t)) set.add(t);
  }
  return TIER_ORDER.filter((t) => set.has(t));
}

function getHighestTier(tiers: readonly SubscriptionTier[]): SubscriptionTier {
  let highest: SubscriptionTier = 'free';
  for (const t of tiers) {
    if (getTierIndex(t) > getTierIndex(highest)) {
      highest = t;
    }
  }
  return highest;
}

export function getLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'CB-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function friendCodeToPeerId(friendCode: string): string {
  return `chessboard-user-${friendCode.toUpperCase().replace(/[^A-Z0-9-]/g, '')}`;
}

export function createDefaultStore(): ChessCoachStore {
  const today = getLocalDateString();
  const nowIso = new Date().toISOString();
  return {
    profile: {
      displayName: 'Player',
      friendCode: generateFriendCode(),
      estimatedElo: STARTING_ELO,
      ratedGamesPlayed: 0,
      boardTheme: 'emerald',
      autoQueen: false,
      soundEnabled: true,
      trainingAids: {
        coachMode: true,
        blunderGuard: true,
        dangerRadar: false,
        cctChecklist: false,
        openingMeter: false,
      },
    },
    friends: [],
    subscription: {
      plan: 'free',
      tier: 'free',
      unlockedTiers: ['free'],
      activeThemeTier: 'free',
      redeemedCodes: [],
      redeemedHistory: [],
      billingCycle: null,
      trialEndsAt: null,
      dailyUsage: {
        date: today,
        reviewsUsed: 0,
        puzzlesUsed: 0,
      },
    },
    games: [],
    personalPuzzles: [],
    botProgress: {},
    dailyWarmup: {
      streak: 0,
      lastCompletedDate: null,
      todayDate: today,
      stepsCompleted: {
        blunderPuzzles: false,
        tacticsDrill: false,
        coachGame: false,
      },
    },
    ratingHistory: [
      {
        date: nowIso,
        elo: STARTING_ELO,
        delta: 0,
        source: 'initial',
      },
    ],
    roadwayProgress: {},
    milestones: [],
  };
}

export function migrateStore(raw: unknown): ChessCoachStore {
  const defaults = createDefaultStore();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const parsed = raw as Record<string, unknown>;
  const today = getLocalDateString();

  // Profile
  const rawProfile =
    parsed.profile && typeof parsed.profile === 'object' && !Array.isArray(parsed.profile)
      ? (parsed.profile as Record<string, unknown>)
      : {};
  const rawAids =
    rawProfile.trainingAids &&
    typeof rawProfile.trainingAids === 'object' &&
    !Array.isArray(rawProfile.trainingAids)
      ? (rawProfile.trainingAids as Record<string, unknown>)
      : {};

  const games: StoredGame[] = Array.isArray(parsed.games)
    ? (parsed.games.filter((g) => g && typeof g === 'object' && typeof (g as StoredGame).id === 'string') as StoredGame[])
    : [];

  const estimatedElo =
    typeof rawProfile.estimatedElo === 'number' && Number.isFinite(rawProfile.estimatedElo)
      ? Math.max(RATING_FLOOR, Math.round(rawProfile.estimatedElo))
      : defaults.profile.estimatedElo;

  const inferredRatedGames = games.filter(
    (g) => (g.mode === 'bot' || g.mode === 'online_1v1') && (g.moveCount ?? 0) >= 4
  ).length;

  const ratedGamesPlayed =
    typeof rawProfile.ratedGamesPlayed === 'number' &&
    Number.isFinite(rawProfile.ratedGamesPlayed) &&
    rawProfile.ratedGamesPlayed >= 0
      ? Math.floor(rawProfile.ratedGamesPlayed)
      : inferredRatedGames;

  const profile: UserProfile = {
    displayName:
      typeof rawProfile.displayName === 'string' && rawProfile.displayName.trim().length > 0
        ? rawProfile.displayName
        : defaults.profile.displayName,
    friendCode:
      typeof rawProfile.friendCode === 'string' && rawProfile.friendCode.trim().length > 0
        ? rawProfile.friendCode
        : defaults.profile.friendCode,
    estimatedElo,
    ratedGamesPlayed,
    boardTheme: isValidBoardTheme(rawProfile.boardTheme)
      ? rawProfile.boardTheme
      : defaults.profile.boardTheme,
    autoQueen:
      typeof rawProfile.autoQueen === 'boolean'
        ? rawProfile.autoQueen
        : defaults.profile.autoQueen,
    soundEnabled:
      typeof rawProfile.soundEnabled === 'boolean'
        ? rawProfile.soundEnabled
        : defaults.profile.soundEnabled,
    trainingAids: {
      coachMode:
        typeof rawAids.coachMode === 'boolean'
          ? rawAids.coachMode
          : defaults.profile.trainingAids.coachMode,
      blunderGuard:
        typeof rawAids.blunderGuard === 'boolean'
          ? rawAids.blunderGuard
          : defaults.profile.trainingAids.blunderGuard,
      dangerRadar:
        typeof rawAids.dangerRadar === 'boolean'
          ? rawAids.dangerRadar
          : defaults.profile.trainingAids.dangerRadar,
      cctChecklist:
        typeof rawAids.cctChecklist === 'boolean'
          ? rawAids.cctChecklist
          : defaults.profile.trainingAids.cctChecklist,
      openingMeter:
        typeof rawAids.openingMeter === 'boolean'
          ? rawAids.openingMeter
          : defaults.profile.trainingAids.openingMeter,
    },
  };

  // Subscription (safe v1 -> v2 migration without auto-granting Pro to new users)
  const rawSub =
    parsed.subscription &&
    typeof parsed.subscription === 'object' &&
    !Array.isArray(parsed.subscription)
      ? (parsed.subscription as Record<string, unknown>)
      : {};

  const rawDailyUsage =
    rawSub.dailyUsage &&
    typeof rawSub.dailyUsage === 'object' &&
    !Array.isArray(rawSub.dailyUsage)
      ? (rawSub.dailyUsage as Record<string, unknown>)
      : null;

  const dailyUsage =
    rawDailyUsage && rawDailyUsage.date === today
      ? {
          date: today,
          reviewsUsed:
            typeof rawDailyUsage.reviewsUsed === 'number' && Number.isFinite(rawDailyUsage.reviewsUsed)
              ? Math.max(0, rawDailyUsage.reviewsUsed)
              : 0,
          puzzlesUsed:
            typeof rawDailyUsage.puzzlesUsed === 'number' && Number.isFinite(rawDailyUsage.puzzlesUsed)
              ? Math.max(0, rawDailyUsage.puzzlesUsed)
              : 0,
        }
      : { date: today, reviewsUsed: 0, puzzlesUsed: 0 };

  let migratedTier: SubscriptionTier = 'free';
  if (isValidTier(rawSub.tier)) {
    migratedTier = rawSub.tier;
  } else if (rawSub.plan === 'pro') {
    migratedTier = 'tactician';
  }

  const rawUnlocked = Array.isArray(rawSub.unlockedTiers)
    ? rawSub.unlockedTiers.filter(isValidTier)
    : [];
  const unlockedTiers = normalizeUnlockedTiers(rawUnlocked, migratedTier);
  const highestTier = getHighestTier(unlockedTiers);

  const activeThemeTier: SubscriptionTier =
    isValidTier(rawSub.activeThemeTier) && unlockedTiers.includes(rawSub.activeThemeTier)
      ? rawSub.activeThemeTier
      : highestTier;

  const redeemedCodes: string[] = Array.isArray(rawSub.redeemedCodes)
    ? rawSub.redeemedCodes.filter((c): c is string => typeof c === 'string' && c.length > 0)
    : [];

  const redeemedHistory: RedeemedCodeRecord[] = Array.isArray(rawSub.redeemedHistory)
    ? (rawSub.redeemedHistory.filter(
        (r) => r && typeof r === 'object' && typeof (r as RedeemedCodeRecord).code === 'string'
      ) as RedeemedCodeRecord[])
    : [];

  const billingCycle =
    rawSub.billingCycle === 'monthly' || rawSub.billingCycle === 'yearly'
      ? rawSub.billingCycle
      : null;

  const trialEndsAt = typeof rawSub.trialEndsAt === 'string' ? rawSub.trialEndsAt : null;

  const subscription: SubscriptionState = {
    plan: highestTier === 'free' ? 'free' : 'pro',
    tier: highestTier,
    unlockedTiers,
    activeThemeTier,
    redeemedCodes,
    redeemedHistory,
    billingCycle,
    trialEndsAt,
    dailyUsage,
  };

  // Daily warmup
  const rawWarmup =
    parsed.dailyWarmup &&
    typeof parsed.dailyWarmup === 'object' &&
    !Array.isArray(parsed.dailyWarmup)
      ? (parsed.dailyWarmup as Record<string, unknown>)
      : null;

  const rawSteps =
    rawWarmup?.stepsCompleted &&
    typeof rawWarmup.stepsCompleted === 'object' &&
    !Array.isArray(rawWarmup.stepsCompleted)
      ? (rawWarmup.stepsCompleted as Record<string, unknown>)
      : {};

  const dailyWarmup =
    rawWarmup && rawWarmup.todayDate === today
      ? {
          streak:
            typeof rawWarmup.streak === 'number' && Number.isFinite(rawWarmup.streak)
              ? Math.max(0, rawWarmup.streak)
              : 0,
          lastCompletedDate:
            typeof rawWarmup.lastCompletedDate === 'string' ? rawWarmup.lastCompletedDate : null,
          todayDate: today,
          stepsCompleted: {
            blunderPuzzles: Boolean(rawSteps.blunderPuzzles),
            tacticsDrill: Boolean(rawSteps.tacticsDrill),
            coachGame: Boolean(rawSteps.coachGame),
          },
        }
      : {
          streak:
            typeof rawWarmup?.streak === 'number' && Number.isFinite(rawWarmup.streak)
              ? Math.max(0, rawWarmup.streak)
              : 0,
          lastCompletedDate:
            typeof rawWarmup?.lastCompletedDate === 'string' ? rawWarmup.lastCompletedDate : null,
          todayDate: today,
          stepsCompleted: {
            blunderPuzzles: false,
            tacticsDrill: false,
            coachGame: false,
          },
        };

  // Rating history
  const rawHistory = Array.isArray(parsed.ratingHistory)
    ? (parsed.ratingHistory.filter(
        (h) =>
          h &&
          typeof h === 'object' &&
          typeof (h as RatingHistoryPoint).elo === 'number' &&
          Number.isFinite((h as RatingHistoryPoint).elo)
      ) as RatingHistoryPoint[])
    : [];

  const ratingHistory: RatingHistoryPoint[] =
    rawHistory.length > 0
      ? rawHistory
      : [
          {
            date: new Date().toISOString(),
            elo: profile.estimatedElo,
            delta: 0,
            source: 'initial',
          },
        ];

  // Roadway progress
  const roadwayProgress: Record<string, RoadwayNodeRecord> = {};
  if (
    parsed.roadwayProgress &&
    typeof parsed.roadwayProgress === 'object' &&
    !Array.isArray(parsed.roadwayProgress)
  ) {
    for (const [nodeId, entry] of Object.entries(
      parsed.roadwayProgress as Record<string, unknown>
    )) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        const rawStars = typeof rec.stars === 'number' ? rec.stars : 1;
        const clampedStars: 1 | 2 | 3 = rawStars >= 3 ? 3 : rawStars === 2 ? 2 : 1;
        roadwayProgress[nodeId] = {
          completed: Boolean(rec.completed),
          stars: clampedStars,
          attempts:
            typeof rec.attempts === 'number' && Number.isFinite(rec.attempts)
              ? Math.max(1, Math.floor(rec.attempts))
              : 1,
          ...(typeof rec.bestTimeMs === 'number' && Number.isFinite(rec.bestTimeMs)
            ? { bestTimeMs: rec.bestTimeMs }
            : {}),
        };
      }
    }
  }

  // Milestones
  const milestones: MilestoneRecord[] = Array.isArray(parsed.milestones)
    ? (parsed.milestones.filter(
        (m) => m && typeof m === 'object' && typeof (m as MilestoneRecord).id === 'string'
      ) as MilestoneRecord[])
    : [];

  const botProgress =
    parsed.botProgress &&
    typeof parsed.botProgress === 'object' &&
    !Array.isArray(parsed.botProgress)
      ? (parsed.botProgress as ChessCoachStore['botProgress'])
      : {};

  return {
    profile,
    friends: Array.isArray(parsed.friends) ? (parsed.friends as FriendRecord[]) : [],
    subscription,
    games,
    personalPuzzles: Array.isArray(parsed.personalPuzzles)
      ? (parsed.personalPuzzles as PersonalPuzzle[])
      : [],
    botProgress,
    dailyWarmup,
    ratingHistory,
    roadwayProgress,
    milestones,
  };
}

export function loadStore(): ChessCoachStore {
  try {
    if (typeof localStorage === 'undefined') return createDefaultStore();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStore();
    const parsed: unknown = JSON.parse(raw);
    return migrateStore(parsed);
  } catch {
    return createDefaultStore();
  }
}

export function saveStore(store: ChessCoachStore): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyGameRecord(prev: ChessCoachStore, game: StoredGame): ChessCoachStore {
  const existingIdx = prev.games.findIndex((g) => g.id === game.id);

  // CRITICAL: Updating an already-saved game (e.g., ReviewView attaching analysis)
  // must NEVER re-apply Elo, ratedGamesPlayed, ratingHistory, botProgress, friends, or milestones.
  if (existingIdx >= 0) {
    const nextGames = prev.games.map((g, i) => (i === existingIdx ? { ...g, ...game } : g));
    return {
      ...prev,
      games: nextGames,
    };
  }

  // New game: update bot progress
  const nextBotProgress = { ...prev.botProgress };
  if (game.mode === 'bot' && game.botId) {
    const curr = nextBotProgress[game.botId] ?? { wins: 0, draws: 0, losses: 0 };
    nextBotProgress[game.botId] = {
      wins: curr.wins + (game.result === 'win' ? 1 : 0),
      draws: curr.draws + (game.result === 'draw' ? 1 : 0),
      losses: curr.losses + (game.result === 'loss' ? 1 : 0),
    };
  }

  // Update friend head-to-head stats
  const nextFriends = prev.friends.map((f) => {
    if (game.friendCode && f.friendCode.toUpperCase() === game.friendCode.toUpperCase()) {
      return {
        ...f,
        wins: f.wins + (game.result === 'win' ? 1 : 0),
        draws: f.draws + (game.result === 'draw' ? 1 : 0),
        losses: f.losses + (game.result === 'loss' ? 1 : 0),
        lastPlayedAt: game.date,
      };
    }
    return f;
  });

  // Rated Elo calculation (skip local pass-and-play, explicitly unrated, and aborted games < 4 plies)
  const inferredSource =
    game.source ??
    (game.mode === 'bot' ? 'bot' : game.mode === 'online_1v1' ? 'multiplayer' : 'local');
  const isRatedEligible =
    (inferredSource === 'bot' || inferredSource === 'multiplayer') &&
    game.rated !== false &&
    game.moveCount >= 4;

  let nextElo = prev.profile.estimatedElo;
  let nextRatedGamesPlayed = prev.profile.ratedGamesPlayed;
  let nextRatingHistory = prev.ratingHistory;
  let nextMilestones = prev.milestones;
  let enrichedGame: StoredGame = game;

  if (isRatedEligible) {
    const score: 0 | 0.5 | 1 =
      game.result === 'win' ? 1 : game.result === 'draw' ? 0.5 : 0;
    const opponentElo =
      typeof game.opponentElo === 'number' && Number.isFinite(game.opponentElo)
        ? game.opponentElo
        : prev.profile.estimatedElo;

    const update = calculateEloUpdate(
      prev.profile.estimatedElo,
      opponentElo,
      score,
      prev.profile.ratedGamesPlayed
    );

    nextElo = update.newElo;
    nextRatedGamesPlayed = prev.profile.ratedGamesPlayed + 1;

    const historyPoint: RatingHistoryPoint = {
      date: game.date,
      elo: update.newElo,
      delta: update.delta,
      gameId: game.id,
      opponent: game.opponentName,
      source: inferredSource === 'bot' ? 'bot' : 'multiplayer',
    };
    nextRatingHistory = [...prev.ratingHistory, historyPoint].slice(-200);

    enrichedGame = {
      ...game,
      rated: true,
      eloBefore: update.oldElo,
      eloAfter: update.newElo,
      eloDelta: update.delta,
    };

    if (update.promoted) {
      const promoMilestone: MilestoneRecord = {
        id: `ms-promo-${game.id}-${update.newTitle.code}`,
        type: 'title_promotion',
        title: `Promoted to ${update.newTitle.name}`,
        description: `Reached ${update.newElo} Elo and earned the ${update.newTitle.name} (${update.newTitle.code}) title.`,
        date: game.date,
        elo: update.newElo,
        titleCode: update.newTitle.code,
      };
      nextMilestones = [promoMilestone, ...prev.milestones].slice(0, 100);
    }
  }

  const nextGames = [enrichedGame, ...prev.games].slice(0, 100);

  return {
    ...prev,
    profile: {
      ...prev.profile,
      estimatedElo: nextElo,
      ratedGamesPlayed: nextRatedGamesPlayed,
    },
    botProgress: nextBotProgress,
    friends: nextFriends,
    games: nextGames,
    ratingHistory: nextRatingHistory,
    milestones: nextMilestones,
  };
}

export function applyRedeemCode(
  prev: ChessCoachStore,
  rawCode: string
): { nextStore: ChessCoachStore; result: RedeemValidationResult } {
  const result = validateRedeemCode(rawCode, prev.subscription.redeemedCodes);
  if (!result.valid || !result.tier || result.tier === 'free') {
    return { nextStore: prev, result };
  }

  const unlockedFromCode = getCumulativeTiersUpTo(result.tier);
  const nextUnlocked = normalizeUnlockedTiers(
    [...prev.subscription.unlockedTiers, ...unlockedFromCode],
    result.tier
  );
  const highestTier = getHighestTier(nextUnlocked);
  const nowIso = new Date().toISOString();

  const historyEntry: RedeemedCodeRecord = {
    code: result.normalizedCode,
    tier: result.tier,
    redeemedAt: nowIso,
    label: result.label,
  };

  const tierMilestone: MilestoneRecord = {
    id: `ms-tier-${result.normalizedCode}-${Date.now()}`,
    type: 'tier_unlock',
    title: `Unlocked ${result.tier.charAt(0).toUpperCase() + result.tier.slice(1)} Tier`,
    description: result.label
      ? `Activated ${result.label} (${result.normalizedCode}).`
      : `Redeemed code ${result.normalizedCode}.`,
    date: nowIso,
  };

  return {
    result,
    nextStore: {
      ...prev,
      subscription: {
        ...prev.subscription,
        plan: 'pro',
        tier: highestTier,
        unlockedTiers: nextUnlocked,
        activeThemeTier: result.tier,
        redeemedCodes: [...prev.subscription.redeemedCodes, result.normalizedCode],
        redeemedHistory: [historyEntry, ...(prev.subscription.redeemedHistory ?? [])],
      },
      milestones: [tierMilestone, ...prev.milestones].slice(0, 100),
    },
  };
}

export function applyRoadwayProgress(
  prev: ChessCoachStore,
  nodeId: string,
  result: { stars: 1 | 2 | 3; timeMs?: number }
): ChessCoachStore {
  const existing = prev.roadwayProgress[nodeId];
  const bestStars = existing
    ? (Math.max(existing.stars, result.stars) as 1 | 2 | 3)
    : result.stars;
  const bestTimeMs =
    typeof result.timeMs === 'number' && Number.isFinite(result.timeMs)
      ? existing?.bestTimeMs !== undefined
        ? Math.min(existing.bestTimeMs, result.timeMs)
        : result.timeMs
      : existing?.bestTimeMs;

  return {
    ...prev,
    roadwayProgress: {
      ...prev.roadwayProgress,
      [nodeId]: {
        completed: true,
        stars: bestStars,
        attempts: (existing?.attempts ?? 0) + 1,
        ...(bestTimeMs !== undefined ? { bestTimeMs } : {}),
      },
    },
  };
}

export interface StoreContextValue {
  store: ChessCoachStore;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateTrainingAids: (patch: Partial<UserProfile['trainingAids']>) => void;
  setBoardTheme: (theme: BoardThemeId) => void;
  updateSubscription: (updater: (prev: SubscriptionState) => SubscriptionState) => void;
  redeemSubscriptionCode: (rawCode: string) => RedeemValidationResult;
  setActiveThemeTier: (tier: SubscriptionTier) => void;
  saveGame: (game: StoredGame) => void;
  recordGame: (game: StoredGame) => void;
  addPersonalPuzzles: (puzzles: PersonalPuzzle[]) => void;
  markPersonalPuzzleAttempt: (puzzleId: string, solved: boolean) => void;
  addFriend: (friendCode: string, name: string, note?: string) => FriendRecord | null;
  updateFriendNote: (friendId: string, note: string) => void;
  removeFriend: (friendId: string) => void;
  recordFriendGameResult: (friendCode: string, result: 'win' | 'draw' | 'loss') => void;
  completeWarmupStep: (step: 'blunderPuzzles' | 'tacticsDrill' | 'coachGame') => void;
  recordRoadwayProgress: (nodeId: string, result: { stars: 1 | 2 | 3; timeMs?: number }) => void;
  addMilestone: (milestone: MilestoneRecord) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<ChessCoachStore>(() => loadStore());
  const storeRef = useRef<ChessCoachStore>(store);
  storeRef.current = store;

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    soundEngine.setEnabled(store.profile.soundEnabled);
  }, [store.profile.soundEnabled]);

  // Check daily reset if tab stays open across midnight
  useEffect(() => {
    const interval = window.setInterval(() => {
      const today = getLocalDateString();
      setStore((prev) => {
        if (prev.subscription.dailyUsage.date === today && prev.dailyWarmup.todayDate === today) {
          return prev;
        }
        return {
          ...prev,
          subscription: {
            ...prev.subscription,
            dailyUsage: { date: today, reviewsUsed: 0, puzzlesUsed: 0 },
          },
          dailyWarmup: {
            ...prev.dailyWarmup,
            todayDate: today,
            stepsCompleted: { blunderPuzzles: false, tacticsDrill: false, coachGame: false },
          },
        };
      });
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setStore((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const updateTrainingAids = useCallback((patch: Partial<UserProfile['trainingAids']>) => {
    setStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        trainingAids: { ...prev.profile.trainingAids, ...patch },
      },
    }));
  }, []);

  const setBoardTheme = useCallback((boardTheme: BoardThemeId) => {
    setStore((prev) => ({
      ...prev,
      profile: { ...prev.profile, boardTheme },
    }));
  }, []);

  const updateSubscription = useCallback(
    (updater: (prev: SubscriptionState) => SubscriptionState) => {
      setStore((prev) => ({
        ...prev,
        subscription: updater(prev.subscription),
      }));
    },
    []
  );

  const redeemSubscriptionCode = useCallback((rawCode: string): RedeemValidationResult => {
    const { nextStore, result } = applyRedeemCode(storeRef.current, rawCode);
    if (result.valid) {
      storeRef.current = nextStore;
      setStore(nextStore);
    }
    return result;
  }, []);

  const setActiveThemeTier = useCallback((tier: SubscriptionTier) => {
    setStore((prev) => {
      if (!prev.subscription.unlockedTiers.includes(tier)) {
        return prev;
      }
      if (prev.subscription.activeThemeTier === tier) {
        return prev;
      }
      return {
        ...prev,
        subscription: {
          ...prev.subscription,
          activeThemeTier: tier,
        },
      };
    });
  }, []);

  const saveGame = useCallback((game: StoredGame) => {
    setStore((prev) => applyGameRecord(prev, game));
  }, []);

  const addPersonalPuzzles = useCallback((puzzles: PersonalPuzzle[]) => {
    if (puzzles.length === 0) return;
    setStore((prev) => {
      const existingFens = new Set(prev.personalPuzzles.map((p) => p.fen));
      const fresh = puzzles.filter((p) => !existingFens.has(p.fen));
      if (fresh.length === 0) return prev;
      return {
        ...prev,
        personalPuzzles: [...fresh, ...prev.personalPuzzles].slice(0, 120),
      };
    });
  }, []);

  const markPersonalPuzzleAttempt = useCallback((puzzleId: string, solved: boolean) => {
    setStore((prev) => ({
      ...prev,
      personalPuzzles: prev.personalPuzzles.map((p) =>
        p.id === puzzleId
          ? {
              ...p,
              solvedCount: p.solvedCount + (solved ? 1 : 0),
              lastAttempt: new Date().toISOString(),
            }
          : p
      ),
    }));
  }, []);

  const addFriend = useCallback(
    (rawCode: string, rawName: string, note = ''): FriendRecord | null => {
      const cleaned = rawCode.trim().toUpperCase();
      if (!cleaned || cleaned === store.profile.friendCode.toUpperCase()) return null;
      const existing = store.friends.find((f) => f.friendCode.toUpperCase() === cleaned);
      if (existing) return existing;

      const record: FriendRecord = {
        id: `fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        friendCode: cleaned,
        peerId: friendCodeToPeerId(cleaned),
        name: rawName.trim() || cleaned,
        note: note.trim(),
        wins: 0,
        draws: 0,
        losses: 0,
        lastPlayedAt: null,
      };
      setStore((prev) => ({
        ...prev,
        friends: [record, ...prev.friends],
      }));
      return record;
    },
    [store.friends, store.profile.friendCode]
  );

  const updateFriendNote = useCallback((friendId: string, note: string) => {
    setStore((prev) => ({
      ...prev,
      friends: prev.friends.map((f) => (f.id === friendId ? { ...f, note } : f)),
    }));
  }, []);

  const removeFriend = useCallback((friendId: string) => {
    setStore((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f.id !== friendId),
    }));
  }, []);

  const recordFriendGameResult = useCallback(
    (friendCode: string, result: 'win' | 'draw' | 'loss') => {
      const upper = friendCode.toUpperCase();
      setStore((prev) => ({
        ...prev,
        friends: prev.friends.map((f) =>
          f.friendCode.toUpperCase() === upper
            ? {
                ...f,
                wins: f.wins + (result === 'win' ? 1 : 0),
                draws: f.draws + (result === 'draw' ? 1 : 0),
                losses: f.losses + (result === 'loss' ? 1 : 0),
                lastPlayedAt: new Date().toISOString(),
              }
            : f
        ),
      }));
    },
    []
  );

  const completeWarmupStep = useCallback(
    (step: 'blunderPuzzles' | 'tacticsDrill' | 'coachGame') => {
      const today = getLocalDateString();
      setStore((prev) => {
        const nextSteps = { ...prev.dailyWarmup.stepsCompleted, [step]: true };
        const allDone =
          nextSteps.blunderPuzzles && nextSteps.tacticsDrill && nextSteps.coachGame;
        const alreadyCounted = prev.dailyWarmup.lastCompletedDate === today;
        return {
          ...prev,
          dailyWarmup: {
            todayDate: today,
            stepsCompleted: nextSteps,
            streak: allDone && !alreadyCounted ? prev.dailyWarmup.streak + 1 : prev.dailyWarmup.streak,
            lastCompletedDate: allDone ? today : prev.dailyWarmup.lastCompletedDate,
          },
        };
      });
    },
    []
  );

  const recordRoadwayProgress = useCallback(
    (nodeId: string, result: { stars: 1 | 2 | 3; timeMs?: number }) => {
      setStore((prev) => applyRoadwayProgress(prev, nodeId, result));
    },
    []
  );

  const addMilestone = useCallback((milestone: MilestoneRecord) => {
    setStore((prev) => ({
      ...prev,
      milestones: [milestone, ...prev.milestones].slice(0, 100),
    }));
  }, []);

  return React.createElement(
    StoreContext.Provider,
    {
      value: {
        store,
        updateProfile,
        updateTrainingAids,
        setBoardTheme,
        updateSubscription,
        redeemSubscriptionCode,
        setActiveThemeTier,
        saveGame,
        recordGame: saveGame,
        addPersonalPuzzles,
        markPersonalPuzzleAttempt,
        addFriend,
        updateFriendNote,
        removeFriend,
        recordFriendGameResult,
        completeWarmupStep,
        recordRoadwayProgress,
        addMilestone,
      },
    },
    children
  );
};

export function useChessStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useChessStore must be used within StoreProvider');
  return ctx;
}

export const useStore = useChessStore;
