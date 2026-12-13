export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export type BoardThemeId = 'emerald' | 'wood' | 'walnut' | 'obsidian';

export type SubscriptionTier = 'free' | 'tactician' | 'master' | 'sovereign';

export type RoadwayBiome = 'courtyard' | 'harbor' | 'citadel' | 'spire';

export interface RoadwayNodeRecord {
  completed: boolean;
  stars: 1 | 2 | 3;
  attempts: number;
  bestTimeMs?: number;
}

export interface RatingHistoryPoint {
  date: string;
  elo: number;
  delta: number;
  gameId?: string;
  opponent?: string;
  source: 'initial' | 'bot' | 'online_1v1' | 'multiplayer';
}

export type MilestoneType =
  | 'title_promotion'
  | 'roadway_boss'
  | 'streak'
  | 'bot_victory'
  | 'tier_unlock';

export interface MilestoneRecord {
  id: string;
  type: MilestoneType;
  title: string;
  description: string;
  date: string;
  elo?: number;
  titleCode?: string;
}

export interface RedeemedCodeRecord {
  code: string;
  tier: Exclude<SubscriptionTier, 'free'>;
  redeemedAt: string;
  label?: string;
}

export type MoveGrade =
  | 'brilliant'
  | 'best'
  | 'great'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export type MistakeCategory =
  | 'hanging_piece'
  | 'missed_capture'
  | 'missed_mate'
  | 'king_safety'
  | 'tactical_oversight';

export interface TimeControl {
  id: string;
  label: string;
  category: 'bullet' | 'blitz' | 'rapid' | 'untimed';
  initialMs: number;
  incrementMs: number;
}

export interface BotProfile {
  id: string;
  name: string;
  elo: number;
  tagline: string;
  description: string;
  tier: 'free' | 'pro' | SubscriptionTier;
  skillLevel: number;
  depth: number;
  multiPv: number;
  /** Probability weights for picking PV1, PV2, PV3, PV4 */
  pvWeights: number[];
  /** Random blunder chance for very low Elos */
  blunderRate: number;
  minDelayMs: number;
  maxDelayMs: number;
}

export interface MoveAnnotation {
  moveNumber: number;
  ply: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number; // from white perspective
  evalAfterCp: number;  // from white perspective
  mateBefore: number | null;
  mateAfter: number | null;
  bestMoveUci: string;
  bestMoveSan?: string;
  pawnLoss: number;
  grade: MoveGrade;
  explanation: string;
  mistakeCategory?: MistakeCategory;
  isOpeningPrincipleGood?: string;
}

export interface StoredGame {
  id: string;
  date: string;
  mode: 'bot' | 'online_1v1' | 'local_1v1';
  source?: 'bot' | 'multiplayer' | 'local';
  opponentName: string;
  opponentElo?: number;
  botId?: string;
  friendId?: string;
  friendCode?: string;
  playerColor: PieceColor;
  result: 'win' | 'loss' | 'draw';
  termination: string;
  timeControlLabel: string;
  pgn: string;
  accuracy?: number;
  estimatedGameElo?: number;
  mistakeCategories: Partial<Record<MistakeCategory, number>>;
  moveCount: number;
  rated?: boolean;
  eloBefore?: number;
  eloAfter?: number;
  eloDelta?: number;
}

export interface PersonalPuzzle {
  id: string;
  fen: string;
  solutionUci: string[];
  theme: string;
  explanation: string;
  sourceGameId: string;
  solvedCount: number;
  lastAttempt: string | null;
  createdAt: string;
}

export interface StarterPuzzle {
  id: string;
  packId: 'free_piece' | 'mate_in_1' | 'mate_in_2' | 'forks_pins' | 'save_piece';
  title: string;
  rating: number;
  fen: string;
  solutionUci: string[];
  explanation: string;
  hintText: string;
}

export interface FriendRecord {
  id: string;
  friendCode: string;
  peerId: string;
  name: string;
  note: string;
  wins: number;
  draws: number;
  losses: number;
  lastPlayedAt: string | null;
}

export interface BotProgressEntry {
  wins: number;
  draws: number;
  losses: number;
}

export interface SubscriptionState {
  plan: 'free' | 'pro';
  tier: SubscriptionTier;
  unlockedTiers: SubscriptionTier[];
  activeThemeTier: SubscriptionTier;
  redeemedCodes: string[];
  redeemedHistory?: RedeemedCodeRecord[];
  billingCycle: 'monthly' | 'yearly' | null;
  trialEndsAt: string | null;
  dailyUsage: {
    date: string; // YYYY-MM-DD local
    reviewsUsed: number;
    puzzlesUsed: number;
  };
}

export interface UserProfile {
  displayName: string;
  friendCode: string;
  estimatedElo: number;
  ratedGamesPlayed: number;
  boardTheme: BoardThemeId;
  autoQueen: boolean;
  soundEnabled: boolean;
  trainingAids: {
    coachMode: boolean;
    blunderGuard: boolean;
    dangerRadar: boolean;
    cctChecklist: boolean;
    openingMeter: boolean;
  };
}

export interface DailyWarmupState {
  streak: number;
  lastCompletedDate: string | null;
  todayDate: string;
  stepsCompleted: {
    blunderPuzzles: boolean;
    tacticsDrill: boolean;
    coachGame: boolean;
  };
}

export interface ChessCoachStore {
  profile: UserProfile;
  friends: FriendRecord[];
  subscription: SubscriptionState;
  games: StoredGame[];
  personalPuzzles: PersonalPuzzle[];
  botProgress: Record<string, BotProgressEntry>;
  dailyWarmup: DailyWarmupState;
  ratingHistory: RatingHistoryPoint[];
  roadwayProgress: Record<string, RoadwayNodeRecord>;
  milestones: MilestoneRecord[];
}

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

export type AppTab =
  | 'home'
  | 'bots'
  | 'match1v1'
  | 'friends'
  | 'puzzles'
  | 'replay'
  | 'analysis'
  | 'progress'
  | 'more';
