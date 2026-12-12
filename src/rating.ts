import type { StoredGame } from './types/chess.ts';

export const TITLES = [
  { name: 'Squire', elo: 100 },
  { name: 'Knight', elo: 500 },
  { name: 'Sentinel', elo: 800 },
  { name: 'Guardian', elo: 1100 },
  { name: 'Champion', elo: 1400 },
  { name: 'Legend', elo: 1800 },
];

export function titleFor(elo: number) {
  return TITLES.reduce((title, rank) => elo >= rank.elo ? rank.name : title, TITLES[0].name);
}

export function rateGame(elo: number, opponent: number, result: StoredGame['result']) {
  const expected = 1 / (1 + 10 ** ((opponent - elo) / 400));
  const score = { win: 1, draw: 0.5, loss: 0 }[result];
  return Math.max(100, Math.round(elo + 24 * (score - expected)));
}

export function ratingChange(game: StoredGame) {
  if (game.eloBefore == null || game.eloAfter == null) return '';
  const delta = game.eloAfter - game.eloBefore;
  return `${delta > 0 ? '+' : ''}${delta} Elo`;
}
