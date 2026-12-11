import { Chess } from 'chess.js';

/**
 * Lightweight human opening book keyed by board-placement + side-to-move FEN prefix.
 * Grouped by Elo range so 250-500 Elo bots play real beginner openings,
 * 650-1000 play solid club openings, and 1300+ play principled mainlines.
 */
interface BookEntry {
  move: string; // SAN or UCI
  minElo: number;
  maxElo: number;
  weight: number;
}

const HUMAN_BOOK: Record<string, BookEntry[]> = {
  // Starting position (White move 1)
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': [
    { move: 'e2e4', minElo: 200, maxElo: 2200, weight: 55 },
    { move: 'd2d4', minElo: 200, maxElo: 2200, weight: 32 },
    { move: 'g1f3', minElo: 600, maxElo: 2200, weight: 8 },
    { move: 'c2c4', minElo: 900, maxElo: 2200, weight: 5 },
  ],

  // After 1. e4 (Black move 1)
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': [
    { move: 'e7e5', minElo: 200, maxElo: 2200, weight: 50 },
    { move: 'c7c5', minElo: 600, maxElo: 2200, weight: 22 },
    { move: 'c7c6', minElo: 500, maxElo: 2200, weight: 14 },
    { move: 'e7e6', minElo: 500, maxElo: 2200, weight: 10 },
    { move: 'd7d5', minElo: 250, maxElo: 900, weight: 12 },
    { move: 'd7d6', minElo: 250, maxElo: 700, weight: 8 },
  ],

  // After 1. d4 (Black move 1)
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': [
    { move: 'd7d5', minElo: 200, maxElo: 2200, weight: 55 },
    { move: 'g8f6', minElo: 600, maxElo: 2200, weight: 30 },
    { move: 'e7e6', minElo: 350, maxElo: 1400, weight: 12 },
    { move: 'c7c5', minElo: 900, maxElo: 2200, weight: 8 },
  ],

  // After 1. e4 e5 (White move 2)
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': [
    { move: 'g1f3', minElo: 200, maxElo: 2200, weight: 62 },
    { move: 'f1c4', minElo: 200, maxElo: 1100, weight: 18 },
    { move: 'b1c3', minElo: 250, maxElo: 1500, weight: 14 },
    { move: 'd1h5', minElo: 200, maxElo: 500, weight: 10 }, // Classic beginner early Queen
  ],

  // After 1. e4 e5 2. Nf3 (Black move 2)
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': [
    { move: 'b8c6', minElo: 200, maxElo: 2200, weight: 68 },
    { move: 'g8f6', minElo: 500, maxElo: 2200, weight: 18 },
    { move: 'd7d6', minElo: 200, maxElo: 900, weight: 14 },
    { move: 'f8d6', minElo: 200, maxElo: 450, weight: 8 }, // Beginner pawn-blocking defense
  ],

  // After 1. e4 e5 2. Nf3 Nc6 (White move 3)
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': [
    { move: 'f1c4', minElo: 200, maxElo: 2200, weight: 52 }, // Italian Game
    { move: 'f1b5', minElo: 800, maxElo: 2200, weight: 28 }, // Ruy Lopez
    { move: 'b1c3', minElo: 250, maxElo: 1200, weight: 18 }, // Four Knights
    { move: 'd2d4', minElo: 600, maxElo: 2200, weight: 14 }, // Scotch
  ],

  // After 1. e4 e5 2. Nf3 Nc6 3. Bc4 (Black move 3)
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': [
    { move: 'f8c5', minElo: 200, maxElo: 2200, weight: 48 }, // Giuoco Piano
    { move: 'g8f6', minElo: 400, maxElo: 2200, weight: 40 }, // Two Knights
    { move: 'd7d6', minElo: 200, maxElo: 800, weight: 14 },
    { move: 'h7h6', minElo: 200, maxElo: 500, weight: 8 }, // Classic beginner h6
  ],

  // After 1. d4 d5 (White move 2)
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': [
    { move: 'c1f4', minElo: 250, maxElo: 1800, weight: 38 }, // London System
    { move: 'c2c4', minElo: 500, maxElo: 2200, weight: 42 }, // Queen's Gambit
    { move: 'g1f3', minElo: 200, maxElo: 1600, weight: 16 },
    { move: 'b1c3', minElo: 200, maxElo: 700, weight: 12 },
  ],

  // After 1. d4 d5 2. Bf4 (Black move 2 — London)
  'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b': [
    { move: 'g8f6', minElo: 250, maxElo: 2200, weight: 55 },
    { move: 'c8f5', minElo: 350, maxElo: 1600, weight: 22 },
    { move: 'c7c5', minElo: 800, maxElo: 2200, weight: 20 },
    { move: 'b8c6', minElo: 200, maxElo: 700, weight: 15 },
  ],

  // After 1. d4 d5 2. c4 (Black move 2 — QG)
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': [
    { move: 'e7e6', minElo: 350, maxElo: 2200, weight: 50 }, // QGD
    { move: 'c7c6', minElo: 600, maxElo: 2200, weight: 26 }, // Slav
    { move: 'd5c4', minElo: 200, maxElo: 1400, weight: 22 }, // QGA
  ],

  // After 1. e4 c5 (White move 2 — Sicilian)
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': [
    { move: 'g1f3', minElo: 300, maxElo: 2200, weight: 65 },
    { move: 'b1c3', minElo: 250, maxElo: 1800, weight: 22 },
    { move: 'f1c4', minElo: 200, maxElo: 800, weight: 15 },
  ],

  // After 1. e4 c6 (White move 2 — Caro-Kann)
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w': [
    { move: 'd2d4', minElo: 300, maxElo: 2200, weight: 70 },
    { move: 'b1c3', minElo: 250, maxElo: 1600, weight: 20 },
    { move: 'g1f3', minElo: 200, maxElo: 1200, weight: 12 },
  ],
};

function getBookKey(fen: string): string {
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]}`;
}

export function pickHumanBookMove(fen: string, elo: number): string | null {
  const key = getBookKey(fen);
  const candidates = HUMAN_BOOK[key];
  if (!candidates || candidates.length === 0) return null;

  const eligible = candidates.filter((c) => elo >= c.minElo && elo <= c.maxElo);
  if (eligible.length === 0) return null;

  // Validate legality against chess.js
  const chess = new Chess(fen);
  const legal = eligible.filter((c) => {
    try {
      const test = new Chess(fen);
      return Boolean(
        test.move({
          from: c.move.slice(0, 2),
          to: c.move.slice(2, 4),
          promotion: c.move.length > 4 ? c.move[4] : 'q',
        })
      );
    } catch {
      return false;
    }
  });
  if (legal.length === 0) return null;

  const total = legal.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of legal) {
    r -= item.weight;
    if (r <= 0) return item.move;
  }
  return legal[0].move;
}
