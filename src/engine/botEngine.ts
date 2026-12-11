import { Chess, Move } from 'chess.js';
import { BotProfile } from '../types/chess';
import { EngineLine, getBotEngine } from './StockfishClient';
import { pickHumanBookMove } from './humanBook';

const PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5']);

function pickWeightedIndex(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 0;
}

/**
 * Scores a move for "human plausibility" when a beginner/club bot makes a human slip.
 * Real humans rarely shuffle their King or push random edge pawns; they prefer
 * forward piece moves, captures, checks, castling, and central pushes.
 */
function scoreHumanPlausibility(m: Move): number {
  let score = 10;
  if (m.captured) {
    score += 25 + (PIECE_VALUE[m.captured] ?? 1) * 4;
  }
  if (m.san.includes('+')) score += 16; // Beginners love giving checks
  if (m.flags.includes('k') || m.flags.includes('q')) score += 22; // Castling feels natural
  if (CENTER_SQUARES.has(m.to)) score += 14;
  if (m.piece === 'n' || m.piece === 'b') score += 10; // Developing minor pieces
  if (m.piece === 'p' && (m.to[0] === 'a' || m.to[0] === 'h')) score -= 6; // Fewer random edge pawn pushes
  if (m.piece === 'k' && !m.flags.includes('k') && !m.flags.includes('q')) score -= 12; // Avoid random king walks
  return Math.max(1, score);
}

/**
 * Picks a realistic human-like slip instead of a totally random legal move.
 * Avoids throwing away forced Mate in 1 at >= 500 Elo and strongly prefers
 * plausible aggressive, developing, or capturing moves.
 */
function pickHumanSlipMove(chess: Chess, legal: Move[], bot: BotProfile): string {
  // At 500+ Elo, humans almost always spot Mate in 1
  if (bot.elo >= 500) {
    const mateIn1 = legal.find((m) => m.san.includes('#'));
    if (mateIn1) return `${mateIn1.from}${mateIn1.to}${mateIn1.promotion ?? ''}`;
  }

  // At 350+ Elo, humans almost always take a completely free Queen/Rook
  if (bot.elo >= 350) {
    const bigFreeCapture = legal.find((m) => m.captured === 'q' || m.captured === 'r');
    if (bigFreeCapture && Math.random() < 0.78) {
      return `${bigFreeCapture.from}${bigFreeCapture.to}${bigFreeCapture.promotion ?? ''}`;
    }
  }

  const scored = legal.map((m) => ({
    move: m,
    weight: scoreHumanPlausibility(m),
  }));
  // Keep top plausible human candidates so the bot never looks like a random mover
  scored.sort((a, b) => b.weight - a.weight);
  const topPool = scored.slice(0, Math.min(8, scored.length));
  const idx = pickWeightedIndex(topPool.map((x) => x.weight));
  const pick = topPool[idx].move;
  return `${pick.from}${pick.to}${pick.promotion ?? ''}`;
}

/**
 * Selects from Stockfish MultiPV lines with human-like Elo centipawn tolerance.
 * Avoids huge unforced Queen drops for 650+ bots while keeping lower bots beatable.
 */
function pickHumanEngineLine(lines: EngineLine[], bot: BotProfile, side: 'w' | 'b'): string {
  if (lines.length === 1) return lines[0].firstMove;

  const topCp = side === 'w' ? lines[0].cp : -lines[0].cp;
  // Max acceptable eval drop for a "natural" human inaccuracy at this Elo
  const maxSlipCp =
    bot.elo <= 350
      ? 420
      : bot.elo <= 500
      ? 280
      : bot.elo <= 650
      ? 190
      : bot.elo <= 800
      ? 140
      : bot.elo <= 1000
      ? 95
      : bot.elo <= 1300
      ? 55
      : 25;

  const plausible = lines.filter((line, idx) => {
    if (idx === 0) return true;
    const lineCp = side === 'w' ? line.cp : -line.cp;
    return topCp - lineCp <= maxSlipCp;
  });

  const weights = bot.pvWeights.slice(0, plausible.length);
  const chosenIdx = pickWeightedIndex(weights);
  return plausible[chosenIdx]?.firstMove || lines[0].firstMove;
}

export async function chooseBotMove(fen: string, bot: BotProfile): Promise<string | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;

  const startTime = performance.now();
  let chosenUci: string | null = null;
  let isInstantBookOrRecapture = false;

  // 1. Check Elo-calibrated human opening book first (first ~4 moves feel completely human)
  const bookMove = pickHumanBookMove(fen, bot.elo);
  if (bookMove) {
    chosenUci = bookMove;
    isInstantBookOrRecapture = true;
  } else if (bot.blunderRate > 0 && Math.random() < bot.blunderRate && legal.length > 1) {
    // 2. Human-like slip (plausible developing/attacking move rather than random nonsense)
    chosenUci = pickHumanSlipMove(chess, legal, bot);
  } else {
    // 3. Stockfish MultiPV selection filtered by human Elo centipawn tolerance
    try {
      const engine = getBotEngine();
      const result = await engine.search(fen, {
        depth: bot.depth,
        multiPv: bot.multiPv,
        skillLevel: bot.skillLevel,
      });

      if (result.lines.length > 0) {
        chosenUci = pickHumanEngineLine(result.lines, bot, chess.turn());
      } else if (result.bestMove) {
        chosenUci = result.bestMove;
      }
    } catch {
      chosenUci = pickHumanSlipMove(chess, legal, bot);
    }
  }

  // Natural, fast human thinking rhythm:
  // Opening book & obvious single-legal moves are crisp (~110-160ms);
  // normal middlegame decisions take ~140-260ms so it feels alive yet snappy.
  const minMs = isInstantBookOrRecapture || legal.length === 1 ? 90 : bot.minDelayMs;
  const maxMs = isInstantBookOrRecapture || legal.length === 1 ? 160 : bot.maxDelayMs;
  const targetDelay = minMs + Math.random() * Math.max(0, maxMs - minMs);
  const elapsed = performance.now() - startTime;
  if (elapsed < targetDelay) {
    await new Promise((res) => window.setTimeout(res, targetDelay - elapsed));
  }

  return chosenUci;
}
