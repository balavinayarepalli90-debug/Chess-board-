import { Chess } from 'chess.js';
import { BotProfile } from '../types/chess';
import { getBotEngine } from './StockfishClient';

function pickWeightedIndex(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 0;
}

export async function chooseBotMove(fen: string, bot: BotProfile): Promise<string | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;

  const startTime = performance.now();
  let chosenUci: string | null = null;

  // For very low Elo bots, occasionally play a plausible non-optimal legal move
  if (bot.blunderRate > 0 && Math.random() < bot.blunderRate && legal.length > 1) {
    const nonMateMoves = legal.filter((m) => !m.san.includes('#'));
    const pool = nonMateMoves.length > 0 ? nonMateMoves : legal;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    chosenUci = `${pick.from}${pick.to}${pick.promotion ?? ''}`;
  } else {
    try {
      const engine = getBotEngine();
      const result = await engine.search(fen, {
        depth: bot.depth,
        multiPv: bot.multiPv,
        skillLevel: bot.skillLevel,
      });

      if (result.lines.length > 0) {
        const weights = bot.pvWeights.slice(0, result.lines.length);
        const idx = pickWeightedIndex(weights);
        chosenUci = result.lines[idx]?.firstMove || result.bestMove;
      } else if (result.bestMove) {
        chosenUci = result.bestMove;
      }
    } catch {
      // Fallback to simple heuristic if engine search was interrupted
      const captures = legal.filter((m) => m.captured);
      const pool = captures.length > 0 && Math.random() < 0.6 ? captures : legal;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      chosenUci = `${pick.from}${pick.to}${pick.promotion ?? ''}`;
    }
  }

  // Enforce natural 400–900ms thinking feel
  const targetDelay =
    bot.minDelayMs + Math.random() * Math.max(0, bot.maxDelayMs - bot.minDelayMs);
  const elapsed = performance.now() - startTime;
  if (elapsed < targetDelay) {
    await new Promise((res) => window.setTimeout(res, targetDelay - elapsed));
  }

  return chosenUci;
}
