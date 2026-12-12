import assert from 'node:assert/strict';
import test from 'node:test';
import { rateGame, titleFor } from '../src/rating.ts';
import { recordGame } from '../src/storage/recordGame.ts';

test('Elo accounts for opponent strength, draws, minimum rating and title thresholds', () => {
  assert.equal(rateGame(500, 500, 'draw'), 500);
  assert.equal(rateGame(500, 500, 'win'), 512);
  assert.equal(rateGame(500, 500, 'loss'), 488);
  assert.ok(rateGame(500, 800, 'win') > 512);
  assert.ok(rateGame(500, 800, 'draw') > 500);
  assert.equal(rateGame(100, 100, 'loss'), 100);
  assert.equal(titleFor(499), 'Squire');
  assert.equal(titleFor(500), 'Knight');
  assert.equal(titleFor(2400), 'Legend');
});

const start = { profile: { estimatedElo: 490 }, games: [], botProgress: {}, friends: [] };
const match = { mode: 'bot', id: 'a', botId: 'a', opponentElo: 490, result: 'win' };

test('reviewing a game keeps the original rating change and only counts it once', () => {
  const won = recordGame(start, match);
  const lost = recordGame(won, { ...match, result: 'loss', id: 'b' });
  const reviewed = recordGame(lost, { ...match, accuracy: 85 });
  assert.equal(reviewed.profile.estimatedElo, lost.profile.estimatedElo);
  assert.equal(reviewed.botProgress.a.wins, 1);
  assert.equal(reviewed.games[1].eloAfter, 502);
  assert.equal(reviewed.games[1].accuracy, 85);
  assert.equal(reviewed.games.length, 2);
});

test('casual 1v1 does not affect training Elo', () => {
  const casual = recordGame(start, { ...match, mode: 'local_1v1' });
  assert.equal(casual.profile.estimatedElo, 490);
  assert.equal(casual.games[0].eloAfter, undefined);
});
