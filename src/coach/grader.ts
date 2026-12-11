import { MoveAnnotation, MoveGrade, PieceColor } from '../types/chess';

/**
 * Normalize centipawn score to the perspective of the moving side.
 */
export function evalForSide(cpWhite: number, color: PieceColor): number {
  return color === 'w' ? cpWhite : -cpWhite;
}

/**
 * Classify a move using the exact thresholds specified:
 * - Brilliant (!!): winning tactic/sacrifice with <= 0.15 pawn loss
 * - Best (★): <= 0.15 pawn loss
 * - Great (!): only strong move in critical spot (gap to 2nd best >= 1.50 pawns)
 * - Good (✓): 0.16 – 0.50 pawn loss
 * - Inaccuracy (?!): 0.51 – 1.20 pawn loss
 * - Mistake (?): 1.21 – 2.49 pawn loss
 * - Blunder (??): >= 2.50 pawn loss or allows forced mate
 */
export function classifyMove(params: {
  evalBeforeWhiteCp: number;
  evalAfterWhiteCp: number;
  mateBefore: number | null;
  mateAfter: number | null;
  color: PieceColor;
  playedUci: string;
  bestMoveUci: string;
  secondBestGapCp?: number;
  isSacrifice?: boolean;
}): { grade: MoveGrade; pawnLoss: number } {
  const {
    evalBeforeWhiteCp,
    evalAfterWhiteCp,
    mateBefore,
    mateAfter,
    color,
    playedUci,
    bestMoveUci,
    secondBestGapCp = 0,
    isSacrifice = false,
  } = params;

  const beforeSide = evalForSide(evalBeforeWhiteCp, color);
  const afterSide = evalForSide(evalAfterWhiteCp, color);

  // Check if player walked into forced checkmate against them
  const opponentMatesAfter =
    mateAfter !== null && ((color === 'w' && mateAfter < 0) || (color === 'b' && mateAfter > 0));
  const opponentMatedBefore =
    mateBefore !== null && ((color === 'w' && mateBefore < 0) || (color === 'b' && mateBefore > 0));

  if (opponentMatesAfter && !opponentMatedBefore) {
    return { grade: 'blunder', pawnLoss: 9.0 };
  }

  // Check if player missed a forced mate in 1–2
  const playerHadForcedMate =
    mateBefore !== null &&
    ((color === 'w' && mateBefore > 0 && mateBefore <= 2) ||
      (color === 'b' && mateBefore < 0 && mateBefore >= -2));
  const playerStillHasMate =
    mateAfter !== null && ((color === 'w' && mateAfter > 0) || (color === 'b' && mateAfter < 0));

  if (playerHadForcedMate && !playerStillHasMate) {
    return { grade: 'blunder', pawnLoss: 5.0 };
  }

  const rawLossCp = Math.max(0, beforeSide - afterSide);
  const pawnLoss = Number((rawLossCp / 100).toFixed(2));
  const isTopMove = bestMoveUci !== '' && playedUci.startsWith(bestMoveUci.slice(0, 4));

  if (isTopMove && isSacrifice && afterSide >= 120) {
    return { grade: 'brilliant', pawnLoss: 0 };
  }
  if ((isTopMove || pawnLoss <= 0.15) && secondBestGapCp >= 150) {
    return { grade: 'great', pawnLoss: Math.min(pawnLoss, 0.15) };
  }
  if (isTopMove || pawnLoss <= 0.15) {
    return { grade: 'best', pawnLoss: Math.min(pawnLoss, 0.15) };
  }
  if (pawnLoss <= 0.5) {
    return { grade: 'good', pawnLoss };
  }
  if (pawnLoss <= 1.2) {
    return { grade: 'inaccuracy', pawnLoss };
  }
  if (pawnLoss <= 2.49) {
    return { grade: 'mistake', pawnLoss };
  }
  return { grade: 'blunder', pawnLoss };
}

export function computeAccuracy(annotations: MoveAnnotation[], playerColor: PieceColor): number {
  const mine = annotations.filter((a) => a.color === playerColor);
  if (mine.length === 0) return 100;
  const scoreSum = mine.reduce((sum, m) => {
    const moveAcc = Math.max(0, 100 - m.pawnLoss * 24);
    return sum + moveAcc;
  }, 0);
  return Math.max(10, Math.min(100, Math.round(scoreSum / mine.length)));
}

export function estimateGameElo(accuracy: number, opponentElo = 350): number {
  const base = Math.round(150 + accuracy * 14);
  return Math.max(200, Math.min(2200, Math.round((base + opponentElo * 0.35) / 1.35)));
}
