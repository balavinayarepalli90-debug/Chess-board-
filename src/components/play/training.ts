import { Chess, type Move } from 'chess.js';
import { classifyMove } from '../../coach/grader';
import { explainMovePlainEnglish, uciToSan } from '../../coach/explainer';
import { getCoachEngine, type SearchResult } from '../../engine/StockfishClient';
import type { MoveAnnotation } from '../../types/chess';

export async function gradeMove(move: Move, ply: number, cached?: SearchResult): Promise<MoveAnnotation> {
  const engine = getCoachEngine();
  const before = cached ?? await engine.search(move.before, { depth: 7 });
  const after = await engine.search(move.after, { depth: 7 });
  const { grade, pawnLoss } = classifyMove({
    evalBeforeWhiteCp: before.cp, evalAfterWhiteCp: after.cp,
    mateBefore: before.mate, mateAfter: after.mate,
    color: move.color, playedUci: move.lan, bestMoveUci: before.bestMove,
  });
  const details = {
    moveNumber: Number(move.before.split(' ')[5]),
    color: move.color, from: move.from, to: move.to, san: move.san,
    fenBefore: move.before, fenAfter: move.after,
    bestMoveUci: before.bestMove, mateBefore: before.mate, mateAfter: after.mate, grade,
  };
  return {
    ...details, ply, uci: move.lan, pawnLoss,
    evalBeforeCp: before.cp, evalAfterCp: after.cp,
    bestMoveSan: uciToSan(move.before, before.bestMove),
    ...explainMovePlainEnglish(details),
  };
}

export function loadPractice(input: string) {
  const chess = new Chess();
  try {
    chess.load(input.trim());
  } catch {
    chess.loadPgn(input.trim());
    if (!chess.history().length) throw new Error('No moves in PGN');
  }
  if (chess.isGameOver()) throw new Error('Position is finished');
  chess.setHeader('Result', '*');
  return chess;
}
