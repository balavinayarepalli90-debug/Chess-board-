import { rateGame } from '../rating.ts';
import type { ChessCoachStore, StoredGame } from '../types/chess.ts';

export function recordGame(store: ChessCoachStore, game: StoredGame): ChessCoachStore {
  // A review adds analysis to the same game. Keep the original rating snapshot
  // and don't credit a second result to either player.
  if (store.games.some(g => g.id === game.id)) {
    return {
      ...store,
      games: store.games.map(g => g.id === game.id ? { ...g, ...game } : g),
    };
  }

  let saved = game;
  let { profile, botProgress, friends } = store;
  const score = (record: { wins: number; draws: number; losses: number }) => ({
    wins: record.wins + Number(game.result === 'win'),
    draws: record.draws + Number(game.result === 'draw'),
    losses: record.losses + Number(game.result === 'loss'),
  });

  if (game.mode === 'bot') {
    if (game.botId) {
      const previous = botProgress[game.botId] ?? { wins: 0, draws: 0, losses: 0 };
      botProgress = { ...botProgress, [game.botId]: score(previous) };
    }
    if (game.opponentElo) {
      const eloBefore = profile.estimatedElo;
      const eloAfter = rateGame(eloBefore, game.opponentElo, game.result);
      saved = { ...game, eloBefore, eloAfter };
      profile = { ...profile, estimatedElo: eloAfter };
    }
  } else if (game.friendCode) {
    friends = friends.map(f => f.friendCode.toUpperCase() === game.friendCode?.toUpperCase()
      ? { ...f, ...score(f), lastPlayedAt: game.date }
      : f);
  }

  return { ...store, profile, botProgress, friends, games: [saved, ...store.games].slice(0, 100) };
}
