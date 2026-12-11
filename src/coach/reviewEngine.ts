import { Chess } from 'chess.js';
import {
  MistakeCategory,
  MoveAnnotation,
  PersonalPuzzle,
  PieceColor,
} from '../types/chess';
import { getCoachEngine } from '../engine/StockfishClient';
import { classifyMove, computeAccuracy, estimateGameElo } from './grader';
import { explainMovePlainEnglish, uciToSan } from './explainer';

export interface FullGameReview {
  annotations: MoveAnnotation[];
  accuracy: number;
  estimatedGameElo: number;
  strengths: Array<{ moveNumber: number; ply: number; text: string }>;
  keyMistakes: MoveAnnotation[];
  mistakeCategories: Partial<Record<MistakeCategory, number>>;
  extractedPuzzles: PersonalPuzzle[];
}

export async function analyzeFullGame(params: {
  pgn: string;
  playerColor: PieceColor;
  opponentElo?: number;
  sourceGameId: string;
  depth?: number;
  onProgress?: (current: number, total: number) => void;
}): Promise<FullGameReview> {
  const { pgn, playerColor, opponentElo = 350, sourceGameId, depth = 9, onProgress } = params;

  const source = new Chess();
  if (pgn.trim()) {
    source.loadPgn(pgn);
  }
  const moves = source.history({ verbose: true });

  const replay = new Chess();
  const engine = getCoachEngine();
  const annotations: MoveAnnotation[] = [];
  const mistakeCategories: Partial<Record<MistakeCategory, number>> = {};
  const extractedPuzzles: PersonalPuzzle[] = [];

  let prevCp = 20;
  let prevMate: number | null = null;
  let prevBestUci = '';

  // Evaluate starting position
  if (moves.length > 0) {
    try {
      const initEval = await engine.search(replay.fen(), { depth: Math.min(depth, 8), multiPv: 2 });
      prevCp = initEval.cp;
      prevMate = initEval.mate;
      prevBestUci = initEval.bestMove;
    } catch {
      // keep defaults
    }
  }

  for (let i = 0; i < moves.length; i++) {
    onProgress?.(i + 1, moves.length);
    const m = moves[i];
    const fenBefore = replay.fen();
    const bestMoveBefore = prevBestUci;
    const cpBefore = prevCp;
    const mateBefore = prevMate;

    replay.move(m);
    const fenAfter = replay.fen();
    const uci = `${m.from}${m.to}${m.promotion ?? ''}`;
    const moveNumber = Math.floor(i / 2) + 1;

    let cpAfter = cpBefore;
    let mateAfter: number | null = null;
    let nextBestUci = '';

    if (replay.isCheckmate()) {
      const winnerIsWhite = replay.turn() === 'b';
      cpAfter = winnerIsWhite ? 10000 : -10000;
      mateAfter = winnerIsWhite ? 0 : 0;
    } else if (!replay.isGameOver()) {
      try {
        const res = await engine.search(fenAfter, { depth, multiPv: 1 });
        cpAfter = res.cp;
        mateAfter = res.mate;
        nextBestUci = res.bestMove;
      } catch {
        // keep prior eval if interrupted
      }
    }

    const { grade, pawnLoss } = classifyMove({
      evalBeforeWhiteCp: cpBefore,
      evalAfterWhiteCp: cpAfter,
      mateBefore,
      mateAfter,
      color: m.color,
      playedUci: uci,
      bestMoveUci: bestMoveBefore,
    });

    const explained = explainMovePlainEnglish({
      fenBefore,
      fenAfter,
      san: m.san,
      from: m.from,
      to: m.to,
      color: m.color,
      grade,
      bestMoveUci: bestMoveBefore,
      mateBefore,
      mateAfter,
      moveNumber,
    });

    const ann: MoveAnnotation = {
      moveNumber,
      ply: i + 1,
      color: m.color,
      san: m.san,
      uci,
      from: m.from,
      to: m.to,
      fenBefore,
      fenAfter,
      evalBeforeCp: cpBefore,
      evalAfterCp: cpAfter,
      mateBefore,
      mateAfter,
      bestMoveUci: bestMoveBefore,
      bestMoveSan: uciToSan(fenBefore, bestMoveBefore),
      pawnLoss,
      grade,
      explanation: explained.explanation,
      mistakeCategory: explained.mistakeCategory,
      isOpeningPrincipleGood: explained.isOpeningPrincipleGood,
    };

    annotations.push(ann);

    if (m.color === playerColor) {
      if (explained.mistakeCategory) {
        mistakeCategories[explained.mistakeCategory] =
          (mistakeCategories[explained.mistakeCategory] ?? 0) + 1;
      }
      if (
        (grade === 'blunder' ||
          grade === 'mistake' ||
          (grade === 'inaccuracy' && pawnLoss >= 0.6 && extractedPuzzles.length < 3)) &&
        bestMoveBefore.length >= 4
      ) {
        extractedPuzzles.push({
          id: `pz-${sourceGameId}-${i + 1}`,
          fen: fenBefore,
          solutionUci: [bestMoveBefore],
          theme:
            explained.mistakeCategory === 'hanging_piece'
              ? 'Save Undefended Piece'
              : explained.mistakeCategory === 'missed_capture'
              ? 'Capture Free Piece'
              : explained.mistakeCategory === 'missed_mate'
              ? 'Find Checkmate'
              : grade === 'inaccuracy'
              ? 'Find the Stronger Move'
              : 'Fix Game Mistake',
          explanation: explained.explanation,
          sourceGameId,
          solvedCount: 0,
          lastAttempt: null,
          createdAt: new Date().toISOString(),
        });
      }
    }

    prevCp = cpAfter;
    prevMate = mateAfter;
    prevBestUci = nextBestUci;
  }

  const accuracy = computeAccuracy(annotations, playerColor);
  const estimatedGameElo = estimateGameElo(accuracy, opponentElo);

  const playerMoves = annotations.filter((a) => a.color === playerColor);
  const strengths: Array<{ moveNumber: number; ply: number; text: string }> = [];

  for (const a of playerMoves) {
    if (a.isOpeningPrincipleGood && strengths.length < 4) {
      strengths.push({ moveNumber: a.moveNumber, ply: a.ply, text: a.isOpeningPrincipleGood });
    } else if ((a.grade === 'brilliant' || a.grade === 'great') && strengths.length < 4) {
      strengths.push({
        moveNumber: a.moveNumber,
        ply: a.ply,
        text: `${a.grade === 'brilliant' ? 'Brilliant' : 'Great'} move ${a.san} on move ${a.moveNumber}`,
      });
    }
  }
  const bestCount = playerMoves.filter((a) => a.grade === 'best' || a.grade === 'brilliant').length;
  if (bestCount >= 3 && strengths.length < 4) {
    strengths.push({
      moveNumber: playerMoves[0]?.moveNumber ?? 1,
      ply: playerMoves[0]?.ply ?? 1,
      text: `Played ${bestCount} engine-top moves across the match`,
    });
  }

  const keyMistakes = playerMoves
    .filter((a) => a.grade === 'blunder' || a.grade === 'mistake')
    .sort((a, b) => b.pawnLoss - a.pawnLoss)
    .slice(0, 5);

  return {
    annotations,
    accuracy,
    estimatedGameElo,
    strengths,
    keyMistakes,
    mistakeCategories,
    extractedPuzzles: extractedPuzzles.slice(0, 6),
  };
}
