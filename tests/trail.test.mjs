// node --test tests/trail.test.mjs (Node 22.18+)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { STARTER_PUZZLES } from '../src/puzzles/starterPacks.ts';
import { TRAIL, getTrailProgress, recordPuzzleSolve } from '../src/puzzles/trail.ts';
import { OPENING_LINES } from '../src/puzzles/openings.ts';

test('each starter puzzle appears exactly once on the trail', () => {
  assert.deepEqual(TRAIL.map(p => p.id).sort(), STARTER_PUZZLES.map(p => p.id).sort());
  assert.equal(new Set(TRAIL.map(p => p.id)).size, TRAIL.length);
});

for (const stage of TRAIL) {
  test(`${stage.id}: ${stage.goal}`, () => {
    const board = new Chess(stage.fen);
    const side = board.turn();
    const other = side === 'w' ? 'b' : 'w';
    const enemy = board.board().flat().filter(p => p?.color === other);
    const king = enemy.find(p => p.type === 'k');
    assert.ok(!board.isAttacked(king.square, side), 'opposing king must not start in check');
    const [first, reply, finish] = stage.solutionUci;
    const mates = () => board.moves({ verbose: true }).filter(m => m.san.endsWith('#')).map(m => m.lan);
    if (stage.packId === 'mate_in_2') {
      assert.deepEqual(mates(), []);
      const winningMoves = board.moves({ verbose: true }).filter(move => {
        board.move(move);
        const replies = board.moves();
        const forced = replies.length && replies.every(r => {
          board.move(r);
          const win = mates().length > 0;
          board.undo();
          return win;
        });
        board.undo();
        return forced;
      });
      assert.deepEqual(winningMoves.map(m => m.lan), [first]);
      board.move(first);
      assert.deepEqual(board.moves({ verbose: true }).map(m => m.lan), [reply]);
      board.move(reply);
      assert.deepEqual(mates(), [finish]);
      board.move(finish);
      assert.ok(board.isCheckmate());
      return;
    }
    if (stage.packId === 'mate_in_1') assert.deepEqual(mates(), [first]);
    assert.equal(stage.solutionUci.length, 1);
    const move = board.move(first);
    const attacks = square => board.attackers(square, side).includes(move.to);
    if (stage.packId === 'free_piece' || stage.packId === 'save_piece') {
      if (stage.packId === 'free_piece') assert.ok(move.captured);
      if (stage.packId === 'save_piece') {
        assert.ok(new Chess(stage.fen).isAttacked(move.from, other));
        assert.ok(move.captured === 'r' || attacks('d4'));
      }
      assert.ok(!board.isAttacked(move.to, other));
    }
    if (stage.packId === 'forks_pins') {
      if (stage.id === 'fpk-3') {
        assert.ok(move.captured === 'q' && board.inCheck());
      } else if (stage.id === 'fpk-4') {
        assert.ok(attacks('c6'));
        assert.deepEqual(board.moves({ square: 'c6' }), []);
      } else {
        assert.ok(attacks(king.square));
        assert.ok(enemy.some(p => ['r', 'q'].includes(p.type) && attacks(p.square)));
        assert.ok(!board.moves({ verbose: true }).some(m => m.to === move.to));
      }
    }
  });
}

test('opening trainer lines are playable', () => {
  for (const line of OPENING_LINES) {
    const board = new Chess();
    for (const move of line.movesUci) assert.equal(board.move(move).lan, move);
  }
});

test('only sequential solves unlock levels; replays count once per local day', async t => {
  let value = 'invalid';
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => value, setItem: (_, data) => { value = data; } },
  });
  t.after(() => { delete globalThis.localStorage; });
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 1, 3, 23, 59).getTime() });
  assert.equal(getTrailProgress().solved, 0);
  assert.equal(recordPuzzleSolve(1), 0);
  assert.equal(recordPuzzleSolve(0), 1);
  assert.equal(recordPuzzleSolve(0), 1);
  t.mock.timers.tick(120000);
  assert.equal(recordPuzzleSolve(), 1);
  const reloaded = await import('../src/puzzles/trail.ts?reload');
  assert.deepEqual(reloaded.getTrailProgress(), {
    solved: 1, total: TRAIL.length, nextTitle: TRAIL[1].title, dates: ['2026-02-03', '2026-02-04'],
  });
  for (let i = 1; i < TRAIL.length; i++) assert.equal(recordPuzzleSolve(i), i + 1);
  assert.equal(getTrailProgress().nextTitle, 'Trail complete');
  assert.equal(recordPuzzleSolve(0), TRAIL.length);
});
