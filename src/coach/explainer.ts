import { Chess, Square } from 'chess.js';
import { MistakeCategory, MoveGrade, PieceColor, PieceType } from '../types/chess';

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

/**
 * Returns squares of `color` pieces that are currently attacked by the opponent
 * and NOT defended by any friendly piece (ignoring kings for simplicity).
 */
export function findUndefendedAttackedSquares(fen: string, color: PieceColor): string[] {
  const chess = new Chess(fen);
  const opponent: PieceColor = color === 'w' ? 'b' : 'w';
  const board = chess.board();
  const vulnerable: string[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color || piece.type === 'k') continue;
      const sq = `${FILES[c]}${RANKS[r]}` as Square;
      const isAttacked = chess.isAttacked(sq, opponent);
      if (!isAttacked) continue;

      // Check if defended by own side: temporarily remove or check attackers
      const isDefended = chess.isAttacked(sq, color);
      if (!isDefended) {
        vulnerable.push(sq);
      }
    }
  }
  return vulnerable;
}

/**
 * Returns squares of opponent pieces that are currently completely undefended
 * and can be captured legally on the current turn.
 */
export function findFreeOpponentPieces(fen: string, attackerColor: PieceColor): string[] {
  const chess = new Chess(fen);
  if (chess.turn() !== attackerColor) return [];
  const opponent: PieceColor = attackerColor === 'w' ? 'b' : 'w';
  const moves = chess.moves({ verbose: true }).filter((m) => m.captured);
  const freeSquares = new Set<string>();

  for (const m of moves) {
    const targetSq = m.to as Square;
    const targetPiece = chess.get(targetSq);
    if (!targetPiece || targetPiece.color !== opponent) continue;
    const defended = chess.isAttacked(targetSq, opponent);
    if (!defended) {
      freeSquares.add(targetSq);
    }
  }
  return Array.from(freeSquares);
}

export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  try {
    const c = new Chess(fen);
    const m = c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : 'q',
    });
    return m?.san ?? uci;
  } catch {
    return uci;
  }
}

export function explainMovePlainEnglish(params: {
  fenBefore: string;
  fenAfter: string;
  san: string;
  from: string;
  to: string;
  color: PieceColor;
  grade: MoveGrade;
  bestMoveUci: string;
  mateBefore: number | null;
  mateAfter: number | null;
  moveNumber: number;
}): {
  explanation: string;
  mistakeCategory?: MistakeCategory;
  isOpeningPrincipleGood?: string;
} {
  const {
    fenBefore,
    fenAfter,
    san,
    from,
    to,
    color,
    grade,
    bestMoveUci,
    mateBefore,
    mateAfter,
    moveNumber,
  } = params;

  const beforeChess = new Chess(fenBefore);
  const afterChess = new Chess(fenAfter);
  const movedPiece = afterChess.get(to as Square);
  const bestSan = uciToSan(fenBefore, bestMoveUci);
  const opp: PieceColor = color === 'w' ? 'b' : 'w';

  // 1. Check for checkmate delivered
  if (afterChess.isCheckmate()) {
    return { explanation: `Checkmate with ${san}. Clean finish.` };
  }

  // 2. Check if player walked into forced checkmate
  const opponentMatesAfter =
    mateAfter !== null && ((color === 'w' && mateAfter < 0) || (color === 'b' && mateAfter > 0));
  if (grade === 'blunder' && opponentMatesAfter) {
    return {
      explanation: `Blunder: ${san} allows forced checkmate in ${Math.abs(mateAfter!)}. ${
        bestSan ? `${bestSan} kept your King safe.` : ''
      }`,
      mistakeCategory: 'king_safety',
    };
  }

  // 3. Check if player missed a forced Mate in 1 or 2
  const hadMate =
    mateBefore !== null &&
    ((color === 'w' && mateBefore > 0 && mateBefore <= 2) ||
      (color === 'b' && mateBefore < 0 && mateBefore >= -2));
  if (hadMate && (grade === 'blunder' || grade === 'mistake')) {
    return {
      explanation: `Missed checkmate: You had mate in ${Math.abs(mateBefore!)} with ${bestSan}.`,
      mistakeCategory: 'missed_mate',
    };
  }

  // 4. For Mistakes / Blunders, inspect hanging pieces or missed free captures
  if (grade === 'blunder' || grade === 'mistake') {
    const hangingNow = findUndefendedAttackedSquares(fenAfter, color);
    if (hangingNow.includes(to) && movedPiece) {
      return {
        explanation: `${grade === 'blunder' ? 'Blunder' : 'Mistake'}: Your ${PIECE_NAMES[movedPiece.type]} on ${to} is undefended and can be captured for free.${
          bestSan ? ` Try ${bestSan} instead.` : ''
        }`,
        mistakeCategory: 'hanging_piece',
      };
    }

    if (hangingNow.length > 0) {
      const sq = hangingNow[0] as Square;
      const p = afterChess.get(sq);
      if (p) {
        return {
          explanation: `${grade === 'blunder' ? 'Blunder' : 'Mistake'}: Your ${PIECE_NAMES[p.type]} on ${sq} is left undefended.${
            bestSan ? ` ${bestSan} was safer.` : ''
          }`,
          mistakeCategory: 'hanging_piece',
        };
      }
    }

    // Did they miss capturing an undefended opponent piece?
    const freeBefore = findFreeOpponentPieces(fenBefore, color);
    if (freeBefore.length > 0 && bestMoveUci && freeBefore.includes(bestMoveUci.slice(2, 4))) {
      const targetSq = bestMoveUci.slice(2, 4) as Square;
      const targetPiece = beforeChess.get(targetSq);
      if (targetPiece) {
        return {
          explanation: `Missed opportunity: Opponent's ${PIECE_NAMES[targetPiece.type]} on ${targetSq} was undefended (${bestSan} wins it for free).`,
          mistakeCategory: 'missed_capture',
        };
      }
    }

    return {
      explanation: `${grade === 'blunder' ? 'Blunder' : 'Mistake'}: ${san} loses material or allows a tactic.${
        bestSan ? ` ${bestSan} was much stronger.` : ''
      }`,
      mistakeCategory: 'tactical_oversight',
    };
  }

  // 5. Inaccuracy
  if (grade === 'inaccuracy') {
    if (moveNumber <= 10 && !san.startsWith('O-O')) {
      return {
        explanation: `Playable move, though ${bestSan || 'developing a piece or castling'} keeps better control of the board.`,
      };
    }
    return {
      explanation: `Slightly passive. ${bestSan ? `${bestSan} was more active.` : 'Look for more active squares.'}`,
    };
  }

  // 6. Positive moves (Brilliant, Best, Great, Good)
  if (san === 'O-O' || san === 'O-O-O') {
    return {
      explanation: 'Strong move. You castled early and tucked your King away safely.',
      isOpeningPrincipleGood: `Castled early on move ${moveNumber}`,
    };
  }

  const capturedPiece = beforeChess.get(to as Square);
  if (capturedPiece && capturedPiece.color === opp) {
    const val = PIECE_VALUES[capturedPiece.type];
    if (val >= 3) {
      return {
        explanation: `${grade === 'brilliant' ? 'Brilliant' : 'Good'} capture — you won the ${PIECE_NAMES[capturedPiece.type]} on ${to}.`,
        isOpeningPrincipleGood: `Won a ${PIECE_NAMES[capturedPiece.type]} on move ${moveNumber}`,
      };
    }
  }

  if (moveNumber <= 8 && movedPiece) {
    if (movedPiece.type === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(to)) {
      return {
        explanation: 'Good move. Claiming the center opens lines for your Bishops and Queen.',
        isOpeningPrincipleGood: `Controlled the center with ${san}`,
      };
    }
    if ((movedPiece.type === 'n' || movedPiece.type === 'b') && from !== to) {
      return {
        explanation: `Solid development. Bringing your ${PIECE_NAMES[movedPiece.type]} out early builds an active position.`,
        isOpeningPrincipleGood: `Developed ${PIECE_NAMES[movedPiece.type]} with ${san}`,
      };
    }
  }

  if (grade === 'brilliant') {
    return { explanation: `Brilliant tactic with ${san} — creates a decisive advantage.` };
  }
  if (grade === 'great') {
    return { explanation: `Great find. ${san} was the key move to hold or press your advantage.` };
  }
  if (grade === 'best') {
    return { explanation: `Best move in the position. Keeps your pieces coordinated and safe.` };
  }
  return { explanation: `Solid, playable move that keeps your position healthy.` };
}
