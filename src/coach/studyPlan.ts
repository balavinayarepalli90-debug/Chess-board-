import { MistakeCategory, PieceColor } from '../types/chess';
import { FullGameReview } from './reviewEngine';
import { computeOpeningMeter } from './openingMeter';

export interface StudyVideo {
  title: string;
  channel: string;
  topic: string;
  reason: string;
  url: string;
}

export interface OpeningRecommendation {
  name: string;
  side: 'White' | 'Black';
  reason: string;
}

export interface TacticRecommendation {
  name: string;
  priority: 'High' | 'Medium';
  reason: string;
}

export interface PersonalizedStudyPlan {
  headline: string;
  focusAreas: Array<{ title: string; detail: string }>;
  tactics: TacticRecommendation[];
  openings: OpeningRecommendation[];
  youtubeVideos: StudyVideo[];
}

export function buildPersonalizedStudyPlan(params: {
  review: FullGameReview;
  pgn: string;
  playerColor: PieceColor;
  estimatedElo: number;
}): PersonalizedStudyPlan {
  const { review, pgn, playerColor, estimatedElo } = params;
  const cats = review.mistakeCategories;
  const openingMeter = computeOpeningMeter(pgn, playerColor);

  const hanging = cats.hanging_piece ?? 0;
  const missedCap = cats.missed_capture ?? 0;
  const missedMate = cats.missed_mate ?? 0;
  const kingSafety = cats.king_safety ?? 0;
  const tactical = cats.tactical_oversight ?? 0;

  const focusAreas: Array<{ title: string; detail: string }> = [];
  const tactics: TacticRecommendation[] = [];
  const youtubeVideos: StudyVideo[] = [];

  if (hanging > 0) {
    focusAreas.push({
      title: '1-Move Blunder Check (Stop Hanging Pieces)',
      detail: `You left pieces undefended ${hanging} time${hanging > 1 ? 's' : ''} in this match. Before every move, ask: "Is the square I am moving to protected, and did I leave another piece undefended?"`,
    });
    tactics.push({
      name: 'Hanging Piece Vision & Piece Defense',
      priority: 'High',
      reason: 'Eliminating 1-move blunders is the fastest way to jump from 300 to 700+ Elo.',
    });
    youtubeVideos.push({
      title: 'Building Habits (Episode 1 — 400 Elo Fundamentals)',
      channel: 'Chessbrah',
      topic: 'Eliminating Blunders & Simple Rules',
      reason: 'Teaches a strict, repeatable checklist to stop giving away free pieces.',
      url: 'https://www.youtube.com/results?search_query=Chessbrah+Building+Habits+Episode+1+400+Elo',
    });
  }

  if (missedCap > 0) {
    focusAreas.push({
      title: 'Scan for Free Opponent Pieces Every Turn',
      detail: `You missed ${missedCap} free capture${missedCap > 1 ? 's' : ''}. Each time your opponent moves, check what their last move attacked and whether the piece they moved is undefended.`,
    });
    tactics.push({
      name: 'Checks, Captures, and Threats (CCT) Scanning',
      priority: 'High',
      reason: 'Train yourself to look at every legal capture before choosing a quiet move.',
    });
    youtubeVideos.push({
      title: 'How To Win At Chess — Complete Beginner Guide',
      channel: 'GothamChess',
      topic: 'Board Vision & Free Pieces',
      reason: 'Breaks down Checks, Captures, and Attacks clearly for 300–800 Elo players.',
      url: 'https://www.youtube.com/results?search_query=GothamChess+How+To+Win+At+Chess+Beginner+Guide',
    });
  }

  if (!openingMeter.kingCastled || kingSafety > 0) {
    focusAreas.push({
      title: 'Castle Early & Protect Your King',
      detail: !openingMeter.kingCastled
        ? 'Your King stayed in the center during the opening. Aim to castle within your first 8–10 moves to avoid early tactical attacks.'
        : 'Watch for open files and diagonal checks aimed at your King before pushing pawns in front of your castled King.',
    });
    tactics.push({
      name: 'Back-Rank Awareness & King Safety',
      priority: 'High',
      reason: 'Keeps your King safe so you can attack without getting counter-mated.',
    });
    youtubeVideos.push({
      title: 'Beginner to Chess Master — Opening Principles & Castling',
      channel: 'ChessNetwork',
      topic: 'King Safety & Opening Structure',
      reason: 'Clear, calm walkthrough of why castling early and connecting rooks wins games.',
      url: 'https://www.youtube.com/results?search_query=ChessNetwork+Beginner+to+Chess+Master+Opening+Principles',
    });
  }

  if (missedMate > 0) {
    focusAreas.push({
      title: 'Convert Winning Positions with Checkmate Patterns',
      detail: `You missed ${missedMate} forced checkmate${missedMate > 1 ? 's' : ''}. Always check every forcing King check when your pieces are near the enemy King.`,
    });
    tactics.push({
      name: 'Mate in 1 & Mate in 2 Patterns',
      priority: 'High',
      reason: 'Recognize back-rank mates, Queen support mates, and ladder mates on sight.',
    });
    youtubeVideos.push({
      title: 'Essential Checkmate Patterns Every Beginner Must Know',
      channel: 'GothamChess',
      topic: 'Checkmate Patterns',
      reason: 'Covers the exact checkmate shapes that decide 90% of beginner games.',
      url: 'https://www.youtube.com/results?search_query=GothamChess+Checkmate+Patterns+Every+Beginner+Must+Know',
    });
  }

  if (tactical > 0 || tactics.length < 3) {
    tactics.push({
      name: 'Knight Forks, Bishop Pins & Rook Skewers',
      priority: tactical > 0 ? 'High' : 'Medium',
      reason: 'Simple 2-move double attacks win material consistently against 300–900 Elo opponents.',
    });
    youtubeVideos.push({
      title: 'Beginner Speedrun — Explaining Every Tactical Idea',
      channel: 'Daniel Naroditsky',
      topic: 'Tactics & Thought Process',
      reason: 'Grandmaster explains beginner-friendly tactical vision move-by-move.',
      url: 'https://www.youtube.com/results?search_query=Daniel+Naroditsky+Speedrun+Beginner+400+600+Elo',
    });
  }

  // Ensure at least 3 concrete focus areas
  if (focusAreas.length < 3) {
    if (!openingMeter.centerControl || openingMeter.minorPiecesDeveloped < 2) {
      focusAreas.push({
        title: 'Develop Knights & Bishops Before Moving Pieces Twice',
        detail: 'Claim the center with e4/d4 (or e5/d5), bring out both Knights and Bishops, and avoid early Queen raids.',
      });
    } else {
      focusAreas.push({
        title: 'Practice Clean Endgame Conversion',
        detail: 'When ahead in material, trade pieces (not pawns), activate your King, and convert with Queen+King or Two-Rook ladder mates.',
      });
    }
  }

  // Tailored opening recommendations
  const openings: OpeningRecommendation[] = [];
  if (playerColor === 'w') {
    openings.push({
      name: 'London System (1. d4, 2. Bf4, 3. e3)',
      side: 'White',
      reason: 'Low-theory, solid pyramid setup that prevents early blunders and gets your pieces out safely every game.',
    });
    openings.push({
      name: 'Italian Game (1. e4 e5 2. Nf3 Nc6 3. Bc4)',
      side: 'White',
      reason: 'Teaches classical center control, rapid development, early castling, and immediate pressure on f7.',
    });
  } else {
    openings.push({
      name: 'Caro-Kann Defense (1. e4 c6 2. d4 d5)',
      side: 'Black',
      reason: 'Solid, resilient reply to 1. e4 that avoids early scholar’s mate traps and gives clear plans.',
    });
    openings.push({
      name: 'Classical 1...e5 & Queen’s Gambit Declined (1. d4 d5)',
      side: 'Black',
      reason: 'Fights directly for the center and trains core opening principles without memorizing sharp traps.',
    });
  }

  // Add an opening-specific YouTube guide
  youtubeVideos.push({
    title:
      playerColor === 'w'
        ? 'Learn the London System & Italian Game in 10 Minutes'
        : 'Best Beginner Openings for Black (Caro-Kann & Solid e5)',
    channel: 'GothamChess',
    topic: 'Recommended Openings',
    reason: 'Simple opening setups tailored to your side so you reach safe middlegames every match.',
    url:
      playerColor === 'w'
        ? 'https://www.youtube.com/results?search_query=GothamChess+London+System+Italian+Game+Beginner'
        : 'https://www.youtube.com/results?search_query=GothamChess+Caro+Kann+Beginner+Opening+Black',
  });

  // Deduplicate videos by title
  const uniqueVideos = youtubeVideos.filter(
    (v, idx, arr) => arr.findIndex((x) => x.title === v.title) === idx
  );

  const headline =
    review.accuracy >= 80
      ? `Strong ${review.accuracy}% accuracy match (~${estimatedElo} Elo performance). Focus on sharpening 2-move tactics to push higher.`
      : review.accuracy >= 60
      ? `Solid ${review.accuracy}% accuracy match. Tightening up piece safety and free-capture vision will give you an immediate Elo jump.`
      : `Great learning game (${review.accuracy}% accuracy). Fixing just 2–3 one-move blunders per game will rapidly lift your rating.`;

  return {
    headline,
    focusAreas: focusAreas.slice(0, 3),
    tactics: tactics.slice(0, 4),
    openings,
    youtubeVideos: uniqueVideos.slice(0, 4),
  };
}
