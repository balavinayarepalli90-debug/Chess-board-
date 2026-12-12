import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import {
  ArrowLeftRight, ChevronDown, Clock3, Flag, FlipVertical, Lightbulb, MessageCircle,
  MessageCircleOff, RotateCcw, SearchCheck, ShieldAlert, Swords, Trophy,
} from 'lucide-react';
import type { BoardArrow, MoveAnnotation, PieceColor, PieceType, StoredGame } from '../../types/chess';
import { BOT_PROFILES, TIME_CONTROLS } from '../../config/bots';
import { FREE_DAILY_LIMITS } from '../../config/pricing';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { Chessboard, type PremoveSpec } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';
import { StauntonPiece } from '../pieces/StauntonPieces';
import { BotSelectorModal, type MatchSetup } from './BotSelectorModal';
import { TrainingPanel } from './TrainingPanel';
import { MovePanel } from './MovePanel';
import { RivalVoice } from './RivalVoice';
import { conversation, playRival, portrait } from './rivals';
import { gradeMove } from './training';
import { getCoachEngine, type SearchResult } from '../../engine/StockfishClient';
import { findFreeOpponentPieces, findUndefendedAttackedSquares } from '../../coach/explainer';
import { computeOpeningMeter } from '../../coach/openingMeter';
import { soundEngine } from '../../audio/sound';
import { formatClockMs, useChessClock } from '../../multiplayer/useChessClock';
import { rateGame, titleFor } from '../../rating';
import './play.css';

interface PlayBotsViewProps {
  initialBotId?: string;
  onReviewGame: (game: StoredGame) => void;
}

const untimed = TIME_CONTROLS.find(tc => tc.id === 'untimed')!;

export function PlayBotsView({ initialBotId, onReviewGame }: PlayBotsViewProps) {
  const { canPlayBot } = useEntitlements();
  const initial = BOT_PROFILES.find(bot => bot.id === initialBotId && canPlayBot(bot)) ?? BOT_PROFILES[1];
  return <Table key={initial.id} initial={initial} onReviewGame={onReviewGame} />;
}

function Table({ initial, onReviewGame }: Pick<PlayBotsViewProps, 'onReviewGame'> & { initial: MatchSetup['bot'] }) {
  const { canPlayBot } = useEntitlements();
  const [match, setMatch] = useState<MatchSetup & { id: number; practice?: Chess }>({
    bot: initial, playerColor: 'w', timeControl: untimed, id: 0,
  });
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem('knightfall-mute-rivals') === 'true'; } catch { return false; }
  });

  function toggleMute() {
    setMuted(!muted);
    try { localStorage.setItem('knightfall-mute-rivals', String(!muted)); } catch { /* private browsing */ }
  }

  function start({ bot, playerColor, timeControl }: MatchSetup, practice?: Chess) {
    if (canPlayBot(bot)) setMatch({ bot, playerColor, timeControl, practice, id: match.id + 1 });
  }

  // A fresh instance also cancels any pending bot/coach work, even for a same-position rematch.
  return (
    <div className="rival-table">
      <Match key={match.id} {...match} start={start} onReviewGame={onReviewGame}
        muted={muted} toggleMute={toggleMute} />
    </div>
  );
}

interface MatchProps extends MatchSetup {
  practice?: Chess;
  start: (setup: MatchSetup, practice?: Chess) => void;
  muted: boolean;
  toggleMute: () => void;
  onReviewGame: PlayBotsViewProps['onReviewGame'];
}

interface Outcome {
  game: StoredGame;
  elo: number;
  change: number;
}

function Match({ bot, playerColor, timeControl, practice, start, muted, toggleMute, onReviewGame }: MatchProps) {
  const { store: { profile }, saveGame, completeWarmupStep } = useChessStore();
  const { canUseFeature, openUpgradeModal, upgradeModalOpen } = useEntitlements();
  const { coachMode, blunderGuard, dangerRadar, openingMeter } = profile.trainingAids;
  const unlimited = canUseFeature('unlimited_hints');
  const [selector, setSelector] = useState(false);
  const [chess] = useState(() => practice ?? new Chess());
  const [history, setHistory] = useState(() => chess.history({ verbose: true }));
  const [initialPly] = useState(history.length);
  const [orientation, setOrientation] = useState(playerColor);
  const [premove, setPremove] = useState<PremoveSpec | null>(null);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<{ fen: string; data: SearchResult }>();
  const [coachUnavailable, setCoachUnavailable] = useState(false);
  const [annotations, setAnnotations] = useState<MoveAnnotation[]>([]);
  const [grading, setGrading] = useState(false);
  const [guard, setGuard] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintStep, setHintStep] = useState(0);
  const [showBest, setShowBest] = useState<MoveAnnotation>();
  const [confirmResign, setConfirmResign] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const [reply, setReply] = useState<string[]>();
  const finished = useRef(false);
  const mounted = useRef(false);
  const turn = chess.turn();
  const fen = chess.fen();
  const opposingColor = playerColor === 'w' ? 'b' : 'w';
  const ply = viewPly ?? history.length;
  const last = history[ply - 1];
  const displayedFen = history[ply]?.before ?? fen;
  const live = !outcome && viewPly === null;
  const latest = annotations.at(-1);
  const best = evaluation?.fen === fen ? evaluation.data.bestMove : undefined;
  const setup = { bot, playerColor, timeControl };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const finish = useCallback((result: StoredGame['result'], termination: string) => {
    if (finished.current || !mounted.current) return;
    finished.current = true;
    const whiteWins = (result === 'win') === (playerColor === 'w');
    chess.setHeader('Result', result === 'draw' ? '1/2-1/2' : whiteWins ? '1-0' : '0-1');
    const name = profile.displayName.replace(/["\\\r\n]/g, ' ').trim() || 'Player';
    chess.setHeader('White', playerColor === 'w' ? name : bot.name);
    chess.setHeader('Black', playerColor === 'b' ? name : bot.name);
    chess.setHeader('Termination', termination);
    const game: StoredGame = {
      id: `bot-${Date.now()}`, date: new Date().toISOString(), mode: 'bot',
      opponentName: bot.name, opponentElo: bot.elo, botId: bot.id, playerColor,
      result, termination, timeControlLabel: timeControl.label,
      pgn: chess.pgn(), mistakeCategories: {}, moveCount: chess.history().length,
    };
    const before = profile.estimatedElo;
    const elo = practice ? before : rateGame(before, bot.elo, result);
    if (!practice) {
      saveGame(game);
      if (coachMode && game.moveCount) completeWarmupStep('coachGame');
    }
    soundEngine.play('gameover');
    setOutcome({ game, elo, change: elo - before });
    setPremove(null);
    setGuard(false);
    setGrading(false);
    setSelector(false);
    setReply(undefined);
    setViewPly(null);
  }, [bot, playerColor, chess, profile, timeControl, practice, saveGame, coachMode, completeWarmupStep]);

  const onFlag = useCallback((loser: PieceColor) => {
    const loneKing = chess.board().flat().every(p => !p || p.color === loser || p.type === 'k');
    finish(loneKing ? 'draw' : loser === playerColor ? 'loss' : 'win',
      loneKing ? 'Time out · insufficient material' : 'Time out');
  }, [finish, chess, playerColor]);

  const { whiteMs, blackMs, applyIncrement, getSnapshot, syncClocks } = useChessClock({
    timeControl, activeTurn: turn, running: !outcome && !grading && !guard, onFlag,
  });

  // The mutable Chess instance is authoritative. Only commit legal moves, once.
  const commit = useCallback((move: Move) => {
    setHistory(previous => [...previous, move]);
    setViewPly(null);
    setShowBest(undefined);
    setHintStep(0);
    setReply(undefined);
    if (move.color === playerColor) setConfirmResign(false);
    if (chess.isCheckmate()) {
      finish(move.color === playerColor ? 'win' : 'loss', 'Checkmate');
      return true;
    }
    if (chess.isDraw()) {
      finish('draw', chess.isStalemate() ? 'Stalemate' : chess.isThreefoldRepetition()
        ? 'Threefold repetition' : chess.isInsufficientMaterial() ? 'Insufficient material' : '50-move rule');
      return true;
    }
    soundEngine.play(move.san.startsWith('O-O') ? 'castle' : move.promotion ? 'promote'
      : chess.inCheck() ? 'check' : move.captured ? 'capture' : 'move');
    applyIncrement(move.color);
    return false;
  }, [chess, finish, playerColor, applyIncrement]);

  useEffect(() => {
    if (outcome || grading || guard || turn === playerColor) return;
    let active = true;
    playRival(chess, bot, history).then(lan => {
      if (active && !finished.current && chess.fen() === fen) commit(chess.move(lan));
    });
    return () => { active = false; };
  }, [bot, chess, history, turn, playerColor, commit, fen, guard, grading, outcome]);

  useEffect(() => {
    if (!coachMode || outcome || turn !== playerColor) return;
    let active = true;
    getCoachEngine().search(fen, { depth: 9 }).then(data => {
      if (active && chess.fen() === fen) {
        setEvaluation({ fen, data });
        setCoachUnavailable(false);
      }
    }).catch(() => { if (active) setCoachUnavailable(true); });
    return () => { active = false; };
  }, [chess, coachMode, fen, turn, outcome, playerColor]);

  const movePlayer = useCallback((from: string, to: string, promotion?: PieceType) => {
    if (finished.current || chess.turn() !== playerColor || viewPly !== null || guard || grading) return;
    let move: Move;
    try {
      move = chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return; // A queued premove may no longer be legal.
    }
    if (commit(move) || !coachMode) return;
    setGrading(true);
    gradeMove(move, history.length + 1, evaluation?.fen === move.before ? evaluation.data : undefined)
      .then(annotation => {
        if (finished.current || !mounted.current) return;
        setAnnotations(prev => [...prev, annotation]);
        if (annotation.grade === 'blunder') {
          soundEngine.play('blunder');
          if (blunderGuard) setGuard(true);
        } else if (annotation.grade === 'brilliant') soundEngine.play('brilliant');
      })
      .catch(() => setCoachUnavailable(true))
      .finally(() => setGrading(false));
  }, [chess, playerColor, viewPly, guard, grading, commit, coachMode, history.length, evaluation, blunderGuard]);

  useEffect(() => {
    if (!premove || turn !== playerColor || outcome || guard) return;
    setPremove(null);
    movePlayer(premove.from, premove.to, premove.promotion);
  }, [premove, turn, playerColor, outcome, guard, movePlayer]);

  const undoCount = guard ? 1 : 2;
  const canUndo = !outcome && !grading && (guard || playerColor === turn) && history.length >= initialPly + undoCount;
  function undo() {
    if (!canUndo) return;
    // Take back increments along with moves; keep time spent thinking.
    const snapshot = getSnapshot();
    for (let i = 0; i < undoCount; i++) {
      const side = chess.undo()?.color === 'w' ? 'whiteMs' : 'blackMs';
      snapshot[side] = Math.max(0, snapshot[side] - timeControl.incrementMs);
    }
    syncClocks(snapshot.whiteMs, snapshot.blackMs);
    const remaining = history.slice(0, -undoCount);
    setHistory(remaining);
    setAnnotations(prev => prev.filter(a => a.ply <= remaining.length));
    setPremove(null);
    setViewPly(null);
    setShowBest(undefined);
    setHintStep(0);
    setGuard(false);
    setReply(undefined);
  }

  const canHint = live && coachMode && turn === playerColor && !!best && hintStep < 2;
  const hintsLeft = Math.max(0, FREE_DAILY_LIMITS.hintsPerGame - hintsUsed);
  function hint() {
    if (!canHint) return;
    if (hintStep === 0) {
      if (!unlimited && !hintsLeft) return openUpgradeModal('unlimited_hints');
      setHintsUsed(n => n + 1);
    }
    setHintStep(hintStep + 1);
  }

  function view(index: number) {
    setShowBest(undefined);
    setPremove(null);
    setViewPly(index >= history.length ? null : Math.max(0, index));
  }

  useEffect(() => {
    function keyDown(e: KeyboardEvent) {
      if (selector || upgradeModalOpen || e.ctrlKey || e.metaKey || e.altKey ||
        (e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable]'))) return;
      switch (e.key.toLowerCase()) {
        case 'arrowleft': view(ply - 1); break;
        case 'arrowright': view(ply + 1); break;
        case 'arrowup': view(0); break;
        case 'arrowdown': view(history.length); break;
        case 'f': setOrientation(orientation === 'w' ? 'b' : 'w'); break;
        case 'h': hint(); break;
        default: return;
      }
      e.preventDefault();
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  });

  useEffect(() => {
    if (!confirmResign) return;
    const timer = setTimeout(() => setConfirmResign(false), 3500);
    return () => clearTimeout(timer);
  }, [confirmResign]);

  const radar = live && coachMode && dangerRadar && canUseFeature('danger_radar');
  const danger = useMemo(() => radar ? findUndefendedAttackedSquares(fen, playerColor) : [], [radar, fen, playerColor]);
  const free = useMemo(() => radar && bot.elo <= 500 ? findFreeOpponentPieces(fen, playerColor) : [], [radar, fen, playerColor, bot]);
  const showMeter = coachMode && openingMeter && canUseFeature('opening_meter') && history.length <= 20 && !practice;
  const meter = useMemo(() => showMeter ? computeOpeningMeter(chess.pgn(), playerColor) : null, [showMeter, chess, playerColor, fen]);
  const chat = useMemo(() => conversation(bot, playerColor, history.slice(initialPly), outcome?.game.result),
    [bot, playerColor, history, initialPly, outcome]);
  const arrow = showBest?.bestMoveUci ?? (live && hintStep === 2 ? best : undefined);
  const arrows: BoardArrow[] = coachMode && arrow ? [{ from: arrow.slice(0, 2), to: arrow.slice(2, 4), color: '#C89B54' }] : [];
  const grade = annotations.find(a => a.ply === ply);
  const badge = coachMode && grade ? { square: grade.to, grade: grade.grade } : null;
  const clock = (side: PieceColor) => {
    const ms = side === 'w' ? whiteMs : blackMs;
    const active = turn === side && !outcome && !guard && !grading;
    return timeControl.initialMs ? (
      <span className={`rv-clock ${active ? 'active' : ''} ${ms < 10000 ? 'low' : ''}`}>
        <Clock3 size={15} />{formatClockMs(ms)}
      </span>
    ) : null;
  };

  return (
    <div className="rv-layout">
      <section className="rv-chat" aria-label={`Chat with ${bot.name}`}>
        <img className="rv-portrait" src={portrait(bot)} alt="" />
        <div className="rv-intro">
          <button className="rv-name" onClick={() => setSelector(true)} title="Change opponent">
            {bot.name} <ChevronDown size={17} />
          </button>
          <div className="text-xs text-[var(--muted)]">
            <b className="text-[var(--accent)]">{bot.elo} Elo</b> · {bot.tagline}
          </div>
        </div>
        <button className="rv-icon" title={muted ? 'Unmute rival' : 'Mute rival'} aria-label={muted ? 'Unmute rival' : 'Mute rival'} onClick={toggleMute}>
          {muted ? <MessageCircleOff size={18} /> : <MessageCircle size={18} />}
        </button>
        {!muted && (
          <>
            <div className="rv-bubble" aria-live="polite">
              {reply && <strong>You: {reply[0]} </strong>}{reply?.[1] ?? chat.message}
            </div>
            <div className="rv-replies">
              {chat.replies.map(pair => (
                <button key={pair[0]} className="rv-btn" aria-pressed={reply?.[0] === pair[0]} onClick={() => setReply(pair)}>
                  {pair[0]}
                </button>
              ))}
              {profile.soundEnabled && <RivalVoice botId={bot.id} message={reply?.[1] ?? chat.message} />}
            </div>
          </>
        )}
      </section>

      <section className="rv-stage" aria-label="Bot game">
        <header className={`rv-player ${timeControl.initialMs ? '' : 'rv-untimed'}`}>
          <div className="rv-piece"><StauntonPiece color={opposingColor} type="k" /></div>
          <div className="min-w-0 flex-1">
            <strong className="rv-opponent">{bot.name}</strong>
            <span>{outcome ? outcome.game.termination : guard ? 'Waiting for you' : turn !== playerColor
              ? 'Thinking…' : history.length ? `Last move · ${history.at(-1)?.san}` : 'Ready to play'}</span>
          </div>
          {clock(opposingColor)}
          <button className="rv-btn" onClick={() => setSelector(true)}><ArrowLeftRight size={15} /> Change bot</button>
        </header>
        <div className="rv-board">
          {coachMode && viewPly === null && !outcome && (
            <div className="rv-eval">
              <EvalBar cp={evaluation?.data.cp ?? 20} mate={evaluation?.data.mate ?? null} orientation={orientation} />
            </div>
          )}
          <Chessboard
            fen={displayedFen} orientation={orientation} themeId={profile.boardTheme}
            interactive={live && !guard} allowedColors={[playerColor]} autoQueen={profile.autoQueen}
            lastMove={last ?? null} moveBadge={badge} arrows={arrows}
            dangerSquares={danger} hangingEnemySquares={free} hintSquare={live && coachMode && hintStep && best ? best.slice(0, 2) : null}
            allowPremove premove={premove} onPremoveChange={setPremove} onMove={movePlayer}
          />
        </div>
        <footer className="rv-player">
          <div className="rv-piece"><StauntonPiece color={playerColor} type="k" /></div>
          <div className="min-w-0 flex-1">
            <strong className="truncate">{profile.displayName} · {profile.estimatedElo} Elo</strong>
            <span>{practice ? 'Practice · Unrated' : titleFor(profile.estimatedElo)}</span>
          </div>
          {viewPly !== null ? <button className="rv-btn" onClick={() => view(history.length)}>Back to {outcome ? 'end' : 'live'}</button>
            : !outcome && (premove ? <button className="rv-btn" onClick={() => setPremove(null)}>Cancel premove</button>
            : turn === playerColor && <b className="rv-turn">{chess.inCheck() ? 'Check!' : 'Your turn'}</b>)}
          {clock(playerColor)}
        </footer>
        {guard && latest && (
          <div role="alert" className="rv-panel rv-guard">
            <h3><ShieldAlert size={18} />Blunder guard</h3>
            <p className="my-2 text-sm">{latest.explanation}</p>
            <button className="rv-btn rv-primary mr-2" onClick={undo}>Take back</button>
            <button className="rv-btn" onClick={() => setGuard(false)}>Play anyway</button>
          </div>
        )}
        {outcome && (
          <div className="rv-panel rv-outcome" role="status">
            <h3><Trophy size={19} />{outcome.game.result === 'win' ? 'You won!' : outcome.game.result === 'draw' ? 'Draw' : `${bot.name} won`}</h3>
            <p className="my-2 text-sm">
              {outcome.game.termination} · {practice ? 'Unrated' : <>
                {titleFor(outcome.elo)} · {outcome.elo} training Elo{' '}
                <strong className={outcome.change < 0 ? 'text-rose-300' : 'text-emerald-300'}>
                  ({outcome.change > 0 ? '+' : ''}{outcome.change})
                </strong>
              </>}
            </p>
            <div className="flex gap-2">
              {!practice && <button className="rv-btn rv-primary" onClick={() => onReviewGame(outcome.game)}><SearchCheck size={17} />Review match</button>}
              <button className="rv-btn" onClick={() => start(setup)}>{practice ? 'Play full game' : 'Rematch'}</button>
            </div>
          </div>
        )}
        <div className="rv-actions">
          <button disabled={!canUndo} onClick={undo}><RotateCcw />Undo</button>
          <button disabled={!canHint} title="Hint (H)" onClick={hint}><Lightbulb />
            {hintStep ? 'Show move' : `Hint${unlimited ? '' : ` (${hintsLeft})`}`}
          </button>
          <button title="Flip board (F)" onClick={() => setOrientation(orientation === 'w' ? 'b' : 'w')}><FlipVertical />Flip</button>
          <button onClick={() => setSelector(true)}><Swords />New game</button>
          <button disabled={!!outcome} className={confirmResign ? 'confirm' : ''}
            onClick={() => confirmResign ? finish('loss', 'Resignation') : setConfirmResign(true)}>
            <Flag />{confirmResign ? 'Sure?' : 'Resign'}
          </button>
        </div>
      </section>

      <aside className="rv-tools">
        <TrainingPanel annotation={latest} meter={meter} grading={grading} unavailable={coachUnavailable} fen={fen}
          onShowBest={annotation => { view(annotation.ply - 1); setShowBest(annotation); }} />
        <MovePanel moves={history} annotations={coachMode ? annotations : []} ply={ply} view={view}
          fen={displayedFen} game={chess} onLoad={game => start({ ...setup, timeControl: untimed }, game)} />
      </aside>

      {selector && <BotSelectorModal {...setup} inProgress={!outcome && history.length > initialPly}
        onClose={() => setSelector(false)} onSelect={start} />}
    </div>
  );
}
