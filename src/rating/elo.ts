export type TitleCode =
  | 'INI'
  | 'SQR'
  | 'TAC'
  | 'KNE'
  | 'CLB'
  | 'STR'
  | 'VNG'
  | 'CM'
  | 'NM'
  | 'FM'
  | 'IM'
  | 'GM';

export interface ChessTitle {
  code: TitleCode;
  name: string;
  minElo: number;
  maxElo: number | null; // null for 2400+ GM
  badgeColor: string;
  emblem: string;
}

export interface EloUpdateResult {
  oldElo: number;
  newElo: number;
  delta: number;
  kFactor: number;
  oldTitle: ChessTitle;
  newTitle: ChessTitle;
  promoted: boolean;
}

export interface NextTitleProgress {
  current: ChessTitle;
  next: ChessTitle | null;
  eloNeeded: number;
  progressPct: number;
}

export const STARTING_ELO = 329;
export const RATING_FLOOR = 100;

export const CHESS_TITLES: readonly ChessTitle[] = [
  {
    code: 'INI',
    name: 'Initiate',
    minElo: 0,
    maxElo: 399,
    badgeColor: '#CD7F32',
    emblem: 'Bronze Shield',
  },
  {
    code: 'SQR',
    name: 'Squire',
    minElo: 400,
    maxElo: 599,
    badgeColor: '#94A3B8',
    emblem: 'Iron Spur',
  },
  {
    code: 'TAC',
    name: 'Tactician',
    minElo: 600,
    maxElo: 799,
    badgeColor: '#D97706',
    emblem: 'Copper Compass',
  },
  {
    code: 'KNE',
    name: 'Knight-Errant',
    minElo: 800,
    maxElo: 999,
    badgeColor: '#CBD5E1',
    emblem: 'Silver Lance',
  },
  {
    code: 'CLB',
    name: 'Club Player',
    minElo: 1000,
    maxElo: 1199,
    badgeColor: '#10B981',
    emblem: 'Emerald Crest',
  },
  {
    code: 'STR',
    name: 'Strategist',
    minElo: 1200,
    maxElo: 1399,
    badgeColor: '#3B82F6',
    emblem: 'Cobalt Rook',
  },
  {
    code: 'VNG',
    name: 'Vanguard',
    minElo: 1400,
    maxElo: 1599,
    badgeColor: '#14B8A6',
    emblem: 'Teal Spear',
  },
  {
    code: 'CM',
    name: 'Candidate Master',
    minElo: 1600,
    maxElo: 1799,
    badgeColor: '#8B5CF6',
    emblem: 'Amethyst Banner',
  },
  {
    code: 'NM',
    name: 'National Master',
    minElo: 1800,
    maxElo: 1999,
    badgeColor: '#7C3AED',
    emblem: 'Royal Violet Crown',
  },
  {
    code: 'FM',
    name: 'FIDE Master',
    minElo: 2000,
    maxElo: 2199,
    badgeColor: '#F59E0B',
    emblem: 'Gold Laurel',
  },
  {
    code: 'IM',
    name: 'International Master',
    minElo: 2200,
    maxElo: 2399,
    badgeColor: '#E11D48',
    emblem: 'Crimson & Gold Crest',
  },
  {
    code: 'GM',
    name: 'Grandmaster',
    minElo: 2400,
    maxElo: null,
    badgeColor: '#FACC15',
    emblem: 'Sovereign Gold Crown',
  },
] as const;

export function getKFactor(playerElo: number, ratedGamesPlayed: number): number {
  const safePlayerElo = Number.isFinite(playerElo) ? playerElo : STARTING_ELO;
  const safeRatedGames = Number.isFinite(ratedGamesPlayed)
    ? Math.max(0, Math.floor(ratedGamesPlayed))
    : 0;
  if (safeRatedGames < 30) return 40;
  if (safePlayerElo < 1200) return 32;
  if (safePlayerElo < 2000) return 24;
  return 16;
}

export function getExpectedScore(playerElo: number, opponentElo: number): number {
  const safePlayerElo = Number.isFinite(playerElo) ? playerElo : STARTING_ELO;
  const safeOpponentElo = Number.isFinite(opponentElo) ? opponentElo : STARTING_ELO;
  return 1 / (1 + Math.pow(10, (safeOpponentElo - safePlayerElo) / 400));
}

export function getTitleForElo(elo: number): ChessTitle {
  if (!Number.isFinite(elo) || elo < 0) {
    return CHESS_TITLES[0];
  }
  const rounded = Math.floor(elo);
  for (const title of CHESS_TITLES) {
    if (rounded >= title.minElo && (title.maxElo === null || rounded <= title.maxElo)) {
      return title;
    }
  }
  return CHESS_TITLES[CHESS_TITLES.length - 1];
}

export function getNextTitleProgress(elo: number): NextTitleProgress {
  const safeElo = Number.isFinite(elo) ? Math.max(0, elo) : 0;
  const current = getTitleForElo(safeElo);
  const currentIdx = CHESS_TITLES.findIndex((t) => t.code === current.code);
  const next =
    currentIdx >= 0 && currentIdx < CHESS_TITLES.length - 1
      ? CHESS_TITLES[currentIdx + 1]
      : null;

  if (!next) {
    return {
      current,
      next: null,
      eloNeeded: 0,
      progressPct: 100,
    };
  }

  const span = next.minElo - current.minElo;
  const eloNeeded = Math.max(0, Math.ceil(next.minElo - safeElo));
  const rawPct = span > 0 ? ((safeElo - current.minElo) / span) * 100 : 100;
  const progressPct = Math.max(0, Math.min(100, Math.round(rawPct * 100) / 100));

  return {
    current,
    next,
    eloNeeded,
    progressPct,
  };
}

export function calculateEloUpdate(
  playerElo: number,
  opponentElo: number,
  score: 0 | 0.5 | 1,
  ratedGamesPlayed: number
): EloUpdateResult {
  const safePlayerElo = Number.isFinite(playerElo) ? playerElo : STARTING_ELO;
  const safeOpponentElo = Number.isFinite(opponentElo) ? opponentElo : STARTING_ELO;
  const safeRatedGames = Number.isFinite(ratedGamesPlayed)
    ? Math.max(0, Math.floor(ratedGamesPlayed))
    : 0;
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : 0.5;

  const kFactor = getKFactor(safePlayerElo, safeRatedGames);
  const expected = getExpectedScore(safePlayerElo, safeOpponentElo);
  const rawNewElo = Math.round(safePlayerElo + kFactor * (safeScore - expected));
  const newElo = Math.max(RATING_FLOOR, rawNewElo);
  const delta = newElo - safePlayerElo;

  const oldTitle = getTitleForElo(safePlayerElo);
  const newTitle = getTitleForElo(newElo);
  const oldIdx = CHESS_TITLES.findIndex((t) => t.code === oldTitle.code);
  const newIdx = CHESS_TITLES.findIndex((t) => t.code === newTitle.code);
  const promoted = newIdx > oldIdx;

  return {
    oldElo: safePlayerElo,
    newElo,
    delta,
    kFactor,
    oldTitle,
    newTitle,
    promoted,
  };
}
