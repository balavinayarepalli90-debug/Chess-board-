import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  BoardThemeId,
  ChessCoachStore,
  FriendRecord,
  PersonalPuzzle,
  StoredGame,
  SubscriptionState,
  UserProfile,
} from '../types/chess';
import { soundEngine } from '../audio/sound';
import { recordGame } from './recordGame';
import { BOARD_THEMES } from '../config/themes';

const STORAGE_KEY = 'chess_coach_v1';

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

function createDefaultStore(): ChessCoachStore {
  const today = getLocalDateString();
  return {
    profile: {
      displayName: 'Player',
      friendCode: generateFriendCode(),
      estimatedElo: 329,
      boardTheme: 'moonlight',
      autoQueen: false,
      soundEnabled: true,
      trainingAids: {
        coachMode: true,
        blunderGuard: true,
        dangerRadar: true,
        cctChecklist: false,
        openingMeter: true,
      },
    },
    friends: [],
    subscription: {
      plan: 'free',
      codeVersion: 1,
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
  };
}

function loadStore(): ChessCoachStore {
  const defaults = createDefaultStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ChessCoachStore>;
    const today = getLocalDateString();

    const dailyUsage =
      parsed.subscription?.dailyUsage?.date === today
        ? parsed.subscription.dailyUsage
        : { date: today, reviewsUsed: 0, puzzlesUsed: 0 };

    const dailyWarmup =
      parsed.dailyWarmup?.todayDate === today
        ? parsed.dailyWarmup
        : {
            streak: parsed.dailyWarmup?.streak ?? 0,
            lastCompletedDate: parsed.dailyWarmup?.lastCompletedDate ?? null,
            todayDate: today,
            stepsCompleted: {
              blunderPuzzles: false,
              tacticsDrill: false,
              coachGame: false,
            },
          };

    // Older builds granted every installation a demo Pro plan, without a code.
    const subscription = parsed.subscription?.codeVersion === 1
      ? parsed.subscription : defaults.subscription;
    const theme = BOARD_THEMES[parsed.profile?.boardTheme ?? defaults.profile.boardTheme];
    const canUseTheme = theme?.tier === 'free' || ['pro', 'royal'].includes(subscription.plan);

    return {
      profile: {
        ...defaults.profile,
        ...parsed.profile,
        boardTheme: canUseTheme && theme ? theme.id : defaults.profile.boardTheme,
        trainingAids: {
          ...defaults.profile.trainingAids,
          ...(parsed.profile?.trainingAids ?? {}),
        },
      },
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      subscription: {
        ...defaults.subscription,
        ...subscription,
        dailyUsage,
      },
      games: Array.isArray(parsed.games) ? parsed.games : [],
      personalPuzzles: Array.isArray(parsed.personalPuzzles) ? parsed.personalPuzzles : [],
      botProgress: parsed.botProgress ?? {},
      dailyWarmup,
    };
  } catch {
    return defaults;
  }
}

interface StoreContextValue {
  store: ChessCoachStore;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateTrainingAids: (patch: Partial<UserProfile['trainingAids']>) => void;
  setBoardTheme: (theme: BoardThemeId) => void;
  updateSubscription: (updater: (prev: SubscriptionState) => SubscriptionState) => void;
  saveGame: (game: StoredGame) => void;
  addPersonalPuzzles: (puzzles: PersonalPuzzle[]) => void;
  markPersonalPuzzleAttempt: (puzzleId: string, solved: boolean) => void;
  addFriend: (friendCode: string, name: string, note?: string) => FriendRecord | null;
  updateFriendNote: (friendId: string, note: string) => void;
  removeFriend: (friendId: string) => void;
  recordFriendGameResult: (friendCode: string, result: 'win' | 'draw' | 'loss') => void;
  completeWarmupStep: (step: 'blunderPuzzles' | 'tacticsDrill' | 'coachGame') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<ChessCoachStore>(() => loadStore());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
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

  const saveGame = useCallback((game: StoredGame) => {
    setStore(prev => recordGame(prev, game));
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

  return React.createElement(
    StoreContext.Provider,
    {
      value: {
        store,
        updateProfile,
        updateTrainingAids,
        setBoardTheme,
        updateSubscription,
        saveGame,
        addPersonalPuzzles,
        markPersonalPuzzleAttempt,
        addFriend,
        updateFriendNote,
        removeFriend,
        recordFriendGameResult,
        completeWarmupStep,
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
