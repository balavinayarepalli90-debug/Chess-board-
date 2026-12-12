import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, ArrowRight, CheckCircle2, Lightbulb, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/sound';
import { PUZZLE_PACKS } from '../../puzzles/starterPacks';
import { getTrailProgress, recordPuzzleSolve, TRAIL } from '../../puzzles/trail';
import { useChessStore } from '../../storage/store';
import { Chessboard } from '../board/Chessboard';
import { TrailMap } from './TrailMap';

interface TrailProps {
  level: number | null;
  onSelect: (level: number | null) => void;
}

export function PuzzleTrail({ level, onSelect }: TrailProps) {
  if (level === null) return <TrailMap solved={getTrailProgress().solved} open={onSelect} />;
  return (
    <PuzzleStage
      key={level}
      stage={TRAIL[level]}
      level={level}
      onBack={() => onSelect(null)}
      onNext={() => onSelect(level + 1 < TRAIL.length ? level + 1 : null)}
    />
  );
}

export function StarterPacks() {
  const [pack, setPack] = useState<(typeof PUZZLE_PACKS)[number]>(PUZZLE_PACKS[0]);
  const [index, setIndex] = useState(0);
  const stages = TRAIL.filter(stage => stage.packId === pack.id);
  return (
    <PuzzleStage
      key={stages[index].id}
      stage={stages[index]}
      onNext={() => setIndex((index + 1) % stages.length)}
    >
      <h3>Starter packs · {index + 1} / {stages.length}</h3>
      <div className="trail-packs">
        {PUZZLE_PACKS.map(item => (
          <button type="button" key={item.id} aria-pressed={item === pack}
            onClick={() => { setPack(item); setIndex(0); }}>
            {item.label}
            <small>{item.subtitle}</small>
          </button>
        ))}
      </div>
    </PuzzleStage>
  );
}

interface StageProps {
  stage: (typeof TRAIL)[number];
  level?: number;
  onBack?: () => void;
  onNext: () => void;
  children?: React.ReactNode;
}

function PuzzleStage({ stage, level, onBack, onNext, children }: StageProps) {
  const { store, completeWarmupStep } = useChessStore();
  const [ply, setPly] = useState(0);
  const [hint, setHint] = useState(false);
  const [wrong, setWrong] = useState(false);
  const { solutionUci: line } = stage;
  const expected = line[ply];
  const done = ply === line.length;
  const replying = !done && ply % 2 === 1;
  const practice = level === undefined;
  const last = level === TRAIL.length - 1;

  const board = new Chess(stage.fen);
  const color = board.turn();
  for (const uci of line.slice(0, ply)) board.move(uci);
  const move = board.history({ verbose: true }).at(-1);

  useEffect(() => {
    if (!replying) return;
    const id = window.setTimeout(() => {
      soundEngine.play('move');
      setPly(ply + 1);
    }, 480);
    return () => window.clearTimeout(id);
  }, [replying, ply]);

  const play = (from: string, to: string, promo?: string) => {
    if (done || replying) return false;
    if (`${from}${to}${promo ?? ''}` !== expected) {
      soundEngine.play('blunder');
      setWrong(true);
      return false;
    }
    setWrong(false);
    setHint(false);
    setPly(ply + 1);
    if (ply + 1 === line.length) {
      soundEngine.play('brilliant');
      recordPuzzleSolve(level);
      completeWarmupStep('tacticsDrill');
    } else {
      soundEngine.play('move');
    }
    return true;
  };

  return (
    <div className="trail-stage">
      <header>
        {onBack && <button type="button" onClick={onBack}><ArrowLeft size={16} /> Trail</button>}
        <div>
          <small>{practice ? 'Practice' : `${stage.chapter.name} · Level ${level + 1}`}</small>
          <h2>{stage.title}</h2>
        </div>
      </header>
      <div className="trail-board">
        <div>
          <strong>{done ? 'Solved' : replying ? 'Opponent’s move' : `${color === 'w' ? 'White' : 'Black'} to move`}</strong>
          <span>{stage.rating} Elo</span>
        </div>
        <Chessboard
          fen={board.fen()}
          orientation={color}
          themeId={store.profile.boardTheme}
          allowedColors={[color]}
          interactive={!done && !replying}
          onMove={play}
          lastMove={move}
          arrows={hint && expected ? [{ from: expected.slice(0, 2), to: expected.slice(2, 4), color: '#7736dd' }] : []}
        />
      </div>
      <aside>
        <div aria-live="polite">
          {done ? (
            <>
              <h3><CheckCircle2 size={20} /> {last ? 'Trail complete!' : practice ? 'Correct!' : 'Level complete!'}</h3>
              <p>{stage.explanation}</p>
            </>
          ) : (
            <>
              <h3>{ply >= 2 ? 'Finish with checkmate.' : stage.goal}</h3>
              {wrong && <p className="trail-wrong">Not quite. Try another move.</p>}
              {hint && <p>{ply ? 'Follow the arrow to deliver the final check.' : stage.hintText}</p>}
              {replying && <p>Good move! Watch the reply.</p>}
              {ply >= 2 && <p>Forced reply: {move?.san}</p>}
            </>
          )}
        </div>
        <div className="trail-actions">
          {done ? (
            <button type="button" onClick={() => setPly(0)}><RotateCcw size={16} /> Replay</button>
          ) : (
            <button type="button" disabled={replying} onClick={() => setHint(!hint)}>
              <Lightbulb size={16} /> {hint ? 'Hide hint' : 'Hint'}
            </button>
          )}
          {(done || practice) && (
            <button type="button" className="trail-primary" onClick={onNext}>
              {practice ? 'Next puzzle' : last ? 'View trail' : 'Next level'} <ArrowRight size={16} />
            </button>
          )}
        </div>
        {children}
      </aside>
    </div>
  );
}
