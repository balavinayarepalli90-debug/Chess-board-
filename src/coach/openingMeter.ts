import { Chess } from 'chess.js';
import { PieceColor } from '../types/chess';

export interface OpeningMeterStatus {
  centerControl: boolean;
  minorPiecesDeveloped: number; // out of 4
  kingCastled: boolean;
  score: number; // 0 to 3
}

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);

export function computeOpeningMeter(pgn: string, color: PieceColor): OpeningMeterStatus {
  const chess = new Chess();
  try {
    if (pgn.trim()) chess.loadPgn(pgn);
  } catch {
    return { centerControl: false, minorPiecesDeveloped: 0, kingCastled: false, score: 0 };
  }

  const history = chess.history({ verbose: true });
  let centerControl = false;
  let kingCastled = false;
  const developedFrom = new Set<string>();

  for (const m of history) {
    if (m.color !== color) continue;
    if (m.piece === 'p' && CENTER_SQUARES.has(m.to)) {
      centerControl = true;
    }
    if (m.flags.includes('k') || m.flags.includes('q')) {
      kingCastled = true;
    }
    if (m.piece === 'n' || m.piece === 'b') {
      const homeRank = color === 'w' ? '1' : '8';
      if (m.from[1] === homeRank) {
        developedFrom.add(m.from);
      }
    }
  }

  const minorPiecesDeveloped = developedFrom.size;
  const score =
    (centerControl ? 1 : 0) + (minorPiecesDeveloped >= 2 ? 1 : 0) + (kingCastled ? 1 : 0);

  return {
    centerControl,
    minorPiecesDeveloped,
    kingCastled,
    score,
  };
}
