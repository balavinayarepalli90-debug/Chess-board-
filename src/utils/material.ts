import { Chess } from 'chess.js';
import { PieceColor, PieceType } from '../types/chess';

const STARTING_COUNTS: Record<Exclude<PieceType, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const PIECE_VALUES: Record<Exclude<PieceType, 'k'>, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

const DISPLAY_ORDER: Array<Exclude<PieceType, 'k'>> = ['q', 'r', 'b', 'n', 'p'];

export interface MaterialSummary {
  /** Pieces captured BY white (i.e. missing black pieces) */
  capturedByWhite: Array<Exclude<PieceType, 'k'>>;
  /** Pieces captured BY black (i.e. missing white pieces) */
  capturedByBlack: Array<Exclude<PieceType, 'k'>>;
  /** Positive means White is ahead; negative means Black is ahead */
  whiteAdvantage: number;
  blackAdvantage: number;
}

export function computeMaterialFromFen(fen: string): MaterialSummary {
  const onBoard: Record<PieceColor, Record<Exclude<PieceType, 'k'>, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  try {
    const chess = new Chess(fen);
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'k') {
          onBoard[p.color][p.type] += 1;
        }
      }
    }
  } catch {
    // fallback to empty diff
    return { capturedByWhite: [], capturedByBlack: [], whiteAdvantage: 0, blackAdvantage: 0 };
  }

  const capturedByWhite: Array<Exclude<PieceType, 'k'>> = [];
  const capturedByBlack: Array<Exclude<PieceType, 'k'>> = [];

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const pt of DISPLAY_ORDER) {
    whiteMaterial += onBoard.w[pt] * PIECE_VALUES[pt];
    blackMaterial += onBoard.b[pt] * PIECE_VALUES[pt];

    const missingBlack = Math.max(0, STARTING_COUNTS[pt] - onBoard.b[pt]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(pt);

    const missingWhite = Math.max(0, STARTING_COUNTS[pt] - onBoard.w[pt]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(pt);
  }

  const diff = whiteMaterial - blackMaterial;
  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: diff > 0 ? diff : 0,
    blackAdvantage: diff < 0 ? -diff : 0,
  };
}
